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
  const activeModal = useTrackerStore((s) => s.activeModal);
  const setActiveModal = useTrackerStore((s) => s.setActiveModal);
  const zoom = useTrackerStore((s) => s.zoom);
  const reorderShelf = useTrackerStore((s) => s.reorderShelf);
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

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    reorderShelf(String(active.id), String(over.id));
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
    </DndContext>
  );
}
