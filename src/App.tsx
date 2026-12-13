import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { lazy, Suspense, useCallback, useEffect } from 'react';
import { CompendiumDrawer } from './components/compendium/CompendiumDrawer';
import { ZoomControls } from './components/layout/ZoomControls';
import { CombatLogDrawer } from './components/log/CombatLogDrawer';
import { CompendiumDataModal } from './components/modals/CompendiumDataModal';
import { ContextMenu } from './components/modals/ContextMenu';
import { NotesModal } from './components/modals/NotesModal';
import { StatusModal } from './components/modals/StatusModal';
import { InitiativeShelf } from './components/shelf/InitiativeShelf';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { useTrackerStore } from './state/useTrackerStore';

const Dice3DModal = lazy(() => import('./dice/Dice3DModal'));

export default function App() {
  const initialize = useTrackerStore((s) => s.initialize);
  const isCompendiumOpen = useTrackerStore((s) => s.isCompendiumOpen);
  const isLogOpen = useTrackerStore((s) => s.isLogOpen);
  const isLoadingPack = useTrackerStore((s) => s.isLoadingPack);
  const activeModal = useTrackerStore((s) => s.activeModal);
  const setActiveModal = useTrackerStore((s) => s.setActiveModal);
  const zoom = useTrackerStore((s) => s.zoom);
  const reorderShelf = useTrackerStore((s) => s.reorderShelf);
  const copyCompendiumToShelf = useTrackerStore((s) => s.copyCompendiumToShelf);
  const moveShelfToCompendium = useTrackerStore((s) => s.moveShelfToCompendium);
  const addLog = useTrackerStore((s) => s.addLog);
  const openLog = useTrackerStore((s) => s.openLog);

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

  // Activation distance avoids accidental drags when clicking cards or editing fields
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeData = active.data.current as
      | { type: 'shelf-character' | 'compendium-character' | 'turn-marker'; characterId?: string }
      | undefined;

    if (!activeData) return;

    const overId = String(over.id);

    // Dragging from Compendium onto Shelf -> COPY into shelf
    if (activeData.type === 'compendium-character' && activeData.characterId) {
      if (overId === 'compendium-dropzone' || overId.startsWith('comp-')) {
        return;
      }
      copyCompendiumToShelf(
        activeData.characterId,
        overId === 'shelf-dropzone' ? undefined : overId,
      );
      return;
    }

    // Dragging from Shelf onto Compendium -> MOVE into compendium (never the turn marker)
    if (
      activeData.type === 'shelf-character' &&
      activeData.characterId &&
      (overId === 'compendium-dropzone' || overId.startsWith('comp-'))
    ) {
      moveShelfToCompendium(activeData.characterId);
      return;
    }

    // Reordering within the main Shelf
    if (
      (activeData.type === 'shelf-character' || activeData.type === 'turn-marker') &&
      overId !== 'shelf-dropzone' &&
      overId !== 'compendium-dropzone'
    ) {
      reorderShelf(String(active.id), overId);
    }
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <div className="relative w-screen h-screen overflow-hidden bg-gray-100">
        <ZoomControls />

        {/* Main Scrollable Stage */}
        <main
          className={`absolute inset-0 overflow-y-auto transition-[padding-right,bottom] duration-300 ease-in-out ${
            isCompendiumOpen ? 'pr-[320px]' : 'pr-0'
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

        {/* Lazy-loaded 3D d20 Modal (roll or pack-loading spinner) */}
        {(activeModal === 'dice3d' || isLoadingPack) && (
          <Suspense fallback={null}>
            <Dice3DModal
              mode={isLoadingPack ? 'loading' : 'roll'}
              onRollComplete={handleD20Complete}
              onClose={handleCloseDiceModal}
            />
          </Suspense>
        )}
      </div>
    </DndContext>
  );
}
