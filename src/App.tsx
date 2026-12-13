import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { CompendiumDrawer } from './components/compendium/CompendiumDrawer';
import { ZoomControls } from './components/layout/ZoomControls';
import { CombatLogDrawer } from './components/log/CombatLogDrawer';
import { CompendiumDataModal } from './components/modals/CompendiumDataModal';
import { ContextMenu } from './components/modals/ContextMenu';
import { NotesModal } from './components/modals/NotesModal';
import { StatusModal } from './components/modals/StatusModal';
import { InitiativeShelf } from './components/shelf/InitiativeShelf';
import type { CharacterData } from './domain/types';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { useTrackerStore } from './state/useTrackerStore';
import { getGameSystem } from './systems/registry';

const Dice3DModal = lazy(() => import('./dice/Dice3DModal'));

type DragOverlayItem =
  | { kind: 'deck'; entry: CharacterData }
  | { kind: 'shelf'; entry: CharacterData }
  | { kind: 'turn-marker'; turnNumber: number };

export default function App() {
  const initialize = useTrackerStore((s) => s.initialize);
  const isCompendiumOpen = useTrackerStore((s) => s.isCompendiumOpen);
  const isLogOpen = useTrackerStore((s) => s.isLogOpen);
  const activeModal = useTrackerStore((s) => s.activeModal);
  const setActiveModal = useTrackerStore((s) => s.setActiveModal);
  const zoom = useTrackerStore((s) => s.zoom);
  const characters = useTrackerStore((s) => s.characters);
  const turnNumber = useTrackerStore((s) => s.turnNumber);
  const reorderShelf = useTrackerStore((s) => s.reorderShelf);
  const spawnEntryToShelf = useTrackerStore((s) => s.spawnEntryToShelf);
  const copyEntryToLibrary = useTrackerStore((s) => s.copyEntryToLibrary);
  const copyCompendiumToShelf = useTrackerStore((s) => s.copyCompendiumToShelf);
  const moveShelfToCompendium = useTrackerStore((s) => s.moveShelfToCompendium);
  const addLog = useTrackerStore((s) => s.addLog);
  const openLog = useTrackerStore((s) => s.openLog);

  const [dragOverlayItem, setDragOverlayItem] = useState<DragOverlayItem | null>(
    null,
  );

  useEffect(() => {
    void initialize();
  }, [initialize]);

  const triggerD20 = useCallback(() => {
    openLog();
    setActiveModal('dice3d');
  }, [openLog, setActiveModal]);

  const handleD20Complete = useCallback(
    (rolled: number) => {
      addLog({
        kind: 'roll',
        message: 'Rolled 1d20',
        roll: { expression: '1d20', total: rolled },
      });
    },
    [addLog],
  );

  const handleCloseDiceModal = useCallback(() => {
    setActiveModal('none');
  }, [setActiveModal]);

  useKeyboardShortcuts(triggerD20);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    }),
  );

  const handleDragStart = (event: DragStartEvent) => {
    const activeData = event.active.data.current as
      | {
          type:
            | 'shelf-character'
            | 'compendium-character'
            | 'reference-character'
            | 'turn-marker';
          characterId?: string;
          entry?: CharacterData;
        }
      | undefined;

    if (!activeData) return;

    if (activeData.type === 'reference-character' && activeData.entry) {
      setDragOverlayItem({ kind: 'deck', entry: activeData.entry });
    } else if (activeData.type === 'compendium-character' && activeData.characterId) {
      const entry = characters[activeData.characterId];
      if (entry) setDragOverlayItem({ kind: 'deck', entry });
    } else if (activeData.type === 'shelf-character' && activeData.characterId) {
      const entry = characters[activeData.characterId];
      if (entry) setDragOverlayItem({ kind: 'shelf', entry });
    } else if (activeData.type === 'turn-marker') {
      setDragOverlayItem({ kind: 'turn-marker', turnNumber });
    }
  };

  const handleDragCancel = () => {
    setDragOverlayItem(null);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setDragOverlayItem(null);
    const { active, over } = event;
    if (!over) return;

    const activeData = active.data.current as
      | {
          type:
            | 'shelf-character'
            | 'compendium-character'
            | 'reference-character'
            | 'turn-marker';
          characterId?: string;
          entry?: CharacterData;
        }
      | undefined;

    if (!activeData) return;

    const overId = String(over.id);

    // Dragging from a Read-Only Reference Pack -> drop on My Library tab to save, or on Shelf to spawn
    if (activeData.type === 'reference-character' && activeData.entry) {
      if (overId === 'my-library-tab-dropzone') {
        copyEntryToLibrary(activeData.entry);
        return;
      }
      if (
        overId === 'compendium-dropzone' ||
        overId.startsWith('comp-') ||
        overId.startsWith('ref-drag-')
      ) {
        return;
      }
      spawnEntryToShelf(
        activeData.entry,
        overId === 'shelf-dropzone' ? undefined : overId,
      );
      return;
    }

    // Dragging from My Library onto Shelf -> COPY into shelf
    if (activeData.type === 'compendium-character' && activeData.characterId) {
      if (
        overId === 'compendium-dropzone' ||
        overId === 'my-library-tab-dropzone' ||
        overId.startsWith('comp-') ||
        overId.startsWith('ref-drag-')
      ) {
        return;
      }
      copyCompendiumToShelf(
        activeData.characterId,
        overId === 'shelf-dropzone' ? undefined : overId,
      );
      return;
    }

    // Dragging from Shelf onto Compendium -> MOVE into My Library (never turn marker)
    if (
      activeData.type === 'shelf-character' &&
      activeData.characterId &&
      (overId === 'compendium-dropzone' ||
        overId === 'my-library-tab-dropzone' ||
        overId.startsWith('comp-') ||
        overId.startsWith('ref-drag-'))
    ) {
      moveShelfToCompendium(activeData.characterId);
      return;
    }

    // Reordering within the main Shelf
    if (
      (activeData.type === 'shelf-character' || activeData.type === 'turn-marker') &&
      overId !== 'shelf-dropzone' &&
      overId !== 'compendium-dropzone' &&
      overId !== 'my-library-tab-dropzone'
    ) {
      reorderShelf(String(active.id), overId);
    }
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragCancel={handleDragCancel}
      onDragEnd={handleDragEnd}
    >
      <div className="relative w-screen h-screen overflow-hidden bg-gray-100">
        <ZoomControls />

        {/* Main Scrollable Stage */}
        <main
          className={`absolute inset-0 overflow-y-auto transition-[padding-right,bottom] duration-300 ease-in-out ${
            isCompendiumOpen ? 'pr-[340px]' : 'pr-0'
          } ${isLogOpen ? 'bottom-[240px]' : 'bottom-0'}`}
        >
          <div
            style={{
              transform: `scale(${zoom})`,
              transformOrigin: 'top center',
            }}
            className="transition-transform duration-150 ease-out"
          >
            <InitiativeShelf />
          </div>
        </main>

        {/* Slide-out Compendium Drawer */}
        <CompendiumDrawer />

        {/* Slide-up Combat Log */}
        <CombatLogDrawer onTriggerD20={triggerD20} />

        {/* Modals & Context Menu */}
        <StatusModal />
        <NotesModal />
        <CompendiumDataModal />
        <ContextMenu />

        {/* Lazy-loaded 3D d20 Modal */}
        {activeModal === 'dice3d' && (
          <Suspense fallback={null}>
            <Dice3DModal
              mode="roll"
              onRollComplete={handleD20Complete}
              onClose={handleCloseDiceModal}
            />
          </Suspense>
        )}
      </div>

      {/* Floating ghost preview while dragging across shelf/compendium */}
      <DragOverlay dropAnimation={null}>
        {dragOverlayItem?.kind === 'deck' && (
          <div className="flex items-center gap-2 p-2.5 rounded-lg bg-white/95 border-2 border-blue-500 shadow-2xl w-72 pointer-events-none opacity-95 rotate-1">
            <div
              className={`w-9 h-9 rounded-md flex-shrink-0 flex items-center justify-center text-white text-xs font-bold ${dragOverlayItem.entry.bgColor}`}
            >
              {dragOverlayItem.entry.name.slice(0, 2).toUpperCase() || '?'}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-sm text-gray-900 truncate">
                  {dragOverlayItem.entry.name || 'Unnamed'}
                </span>
                <span
                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase ${getGameSystem(dragOverlayItem.entry.system).badgeClass}`}
                >
                  {getGameSystem(dragOverlayItem.entry.system).label}
                </span>
              </div>
              <div className="text-xs text-gray-600">
                HP {dragOverlayItem.entry.totalHp}
                {dragOverlayItem.entry.challenge.label
                  ? ` • ${getGameSystem(dragOverlayItem.entry.system).challengePrefix} ${dragOverlayItem.entry.challenge.label}`
                  : ''}
              </div>
            </div>
          </div>
        )}

        {dragOverlayItem?.kind === 'shelf' && (
          <div
            className={`w-40 min-h-64 rounded-md shadow-2xl ring-2 ring-blue-400 p-2 text-white flex flex-col items-center justify-center opacity-90 pointer-events-none ${dragOverlayItem.entry.bgColor}`}
          >
            <span className="font-bold text-lg text-center text-readable">
              {dragOverlayItem.entry.name || 'Unnamed'}
            </span>
            <span className="text-sm font-mono mt-1 text-readable">
              HP {dragOverlayItem.entry.hp} / {dragOverlayItem.entry.totalHp}
            </span>
          </div>
        )}

        {dragOverlayItem?.kind === 'turn-marker' && (
          <div className="flex items-end h-64 opacity-90 shadow-2xl pointer-events-none">
            <div className="w-4 h-full bg-gray-950 rounded-l-lg" />
            <div className="bg-gray-950 text-white p-2.5 rounded-r-lg min-w-16 text-center">
              <div className="text-xs font-semibold uppercase text-white/80">Turn</div>
              <span className="text-2xl font-mono">{dragOverlayItem.turnNumber}</span>
            </div>
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
