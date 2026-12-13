import {
  DndContext,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { lazy, Suspense, useCallback, useEffect } from 'react';
import { CompendiumDrawer } from './components/compendium/CompendiumDrawer';
import { DetailsInspector } from './components/inspector/DetailsInspector';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { ToastHost } from './components/layout/ToastHost';
import { TopHeader } from './components/layout/TopHeader';
import { CombatLogDrawer } from './components/log/CombatLogDrawer';
import { CompendiumDataModal } from './components/modals/CompendiumDataModal';
import { ShortcutsModal } from './components/modals/ShortcutsModal';
import { StatusModal } from './components/modals/StatusModal';
import { InitiativeShelf } from './components/shelf/InitiativeShelf';
import { SelectionActionBar } from './components/shelf/SelectionActionBar';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { useTrackerStore } from './state/useTrackerStore';
import { useTheme } from './theme/useTheme';

const Dice3DModal = lazy(() => import('./dice/Dice3DModal'));

export default function App() {
  useTheme();
  const initialize = useTrackerStore((s) => s.initialize);
  const mobileActiveTab = useTrackerStore((s) => s.mobileActiveTab);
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
    useSensor(TouchSensor, {
      activationConstraint: { delay: 140, tolerance: 8 },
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
      <div className="flex flex-col w-screen h-dvh overflow-hidden t-canvas transition-colors duration-200">
        {/* Global Top Encounter Bar */}
        <TopHeader onTriggerD20={triggerD20} />

        {/* Responsive Workspace Body */}
        <div className="flex-1 flex min-h-0 overflow-hidden relative">
          {/* Left Dockable Details Inspector (desktop) / Details Tab (mobile) */}
          <DetailsInspector />

          {/* Center Stage: Initiative Shelf + Desktop Bottom Combat Log */}
          <div
            className={`flex-1 flex flex-col min-w-0 h-full overflow-hidden ${
              mobileActiveTab === 'tracker' || mobileActiveTab === 'log'
                ? 'flex'
                : 'hidden lg:flex'
            }`}
          >
            <main
              className={`flex-1 overflow-y-auto min-h-0 ${
                mobileActiveTab === 'tracker' ? 'block' : 'hidden lg:block'
              }`}
            >
              <div
                style={
                  zoom !== 1
                    ? { transform: `scale(${zoom})`, transformOrigin: 'top center' }
                    : undefined
                }
                className="transition-transform duration-150 ease-out"
              >
                <InitiativeShelf />
              </div>
            </main>

            <CombatLogDrawer onTriggerD20={triggerD20} />
          </div>

          {/* Right Dockable Compendium (desktop) / Compendium Tab (mobile) */}
          <CompendiumDrawer />
        </div>

        {/* Floating Contextual Selection Action Bar */}
        <SelectionActionBar />

        {/* Non-blocking Roll & Cross-Tab Action Toast */}
        <ToastHost />

        {/* Mobile Bottom Navigation Bar (< lg) */}
        <MobileBottomNav />

        {/* Modals */}
        <StatusModal />
        <CompendiumDataModal />
        <ShortcutsModal />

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
