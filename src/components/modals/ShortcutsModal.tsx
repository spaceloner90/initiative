import { useTrackerStore } from '../../state/useTrackerStore';

const SHORTCUTS: Array<{ keys: string; desc: string }> = [
  { keys: 'Double-click', desc: 'Open Details / Stat Block for any card' },
  { keys: 'Space', desc: 'Next Turn' },
  { keys: 'Backspace', desc: 'Last Turn' },
  { keys: 'A', desc: 'Add blank character (or add selected deck card to Shelf)' },
  { keys: 'N / Enter', desc: 'Open / toggle Details Inspector for selected card' },
  { keys: 'S', desc: 'Open Status picker (Shelf selection; 0–9 toggles)' },
  { keys: 'X', desc: 'Clear statuses (Shelf selection)' },
  { keys: 'C', desc: 'Copy selected character(s) (Shelf or Library)' },
  { keys: 'Delete', desc: 'Remove selected character(s) (Shelf or Library)' },
  { keys: 'R', desc: 'Roll 3D d20' },
  { keys: '+ / -', desc: 'Zoom cards in / out' },
  { keys: 'Escape', desc: 'Close modal or clear selection' },
  { keys: '?', desc: 'Show this shortcuts reference' },
];

export function ShortcutsModal() {
  const activeModal = useTrackerStore((s) => s.activeModal);
  const setActiveModal = useTrackerStore((s) => s.setActiveModal);

  if (activeModal !== 'shortcuts') return null;

  return (
    <div
      role="dialog"
      aria-label="Keyboard Shortcuts"
      onClick={() => setActiveModal('none')}
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-xl shadow-2xl p-6 w-full max-w-md max-h-[85vh] flex flex-col"
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-gray-900">Keyboard Shortcuts</h2>
          <button
            type="button"
            aria-label="Close shortcuts"
            onClick={() => setActiveModal('none')}
            className="text-gray-500 hover:text-gray-800 text-2xl leading-none cursor-pointer"
          >
            &times;
          </button>
        </div>

        <div className="overflow-y-auto divide-y divide-gray-100 text-sm">
          {SHORTCUTS.map((s) => (
            <div key={s.keys} className="py-2 flex items-center justify-between gap-4">
              <span className="text-gray-700">{s.desc}</span>
              <kbd className="px-2 py-0.5 text-xs font-mono font-bold bg-gray-100 border border-gray-300 rounded text-gray-800 whitespace-nowrap">
                {s.keys}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
