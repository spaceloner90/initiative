import { STATUS_SYMBOLS } from '../../domain/types';
import { useTrackerStore } from '../../state/useTrackerStore';

export function StatusModal() {
  const activeModal = useTrackerStore((s) => s.activeModal);
  const setActiveModal = useTrackerStore((s) => s.setActiveModal);
  const selectedIds = useTrackerStore((s) => s.selectedIds);
  const characters = useTrackerStore((s) => s.characters);
  const toggleStatusOnSelected = useTrackerStore((s) => s.toggleStatusOnSelected);

  if (activeModal !== 'status') return null;

  const selectedChars = selectedIds
    .map((id) => characters[id])
    .filter(Boolean);

  return (
    <div
      role="dialog"
      aria-label="Select a Status Effect"
      onClick={() => setActiveModal('none')}
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-xl shadow-2xl p-6 w-full max-w-md"
      >
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold text-gray-800">Select a Status Effect</h2>
          <button
            type="button"
            aria-label="Close status modal"
            onClick={() => setActiveModal('none')}
            className="text-gray-500 hover:text-gray-800 text-2xl leading-none cursor-pointer"
          >
            &times;
          </button>
        </div>

        <div className="grid grid-cols-4 gap-3">
          {STATUS_SYMBOLS.map((symbol, idx) => {
            const allHave =
              selectedChars.length > 0 &&
              selectedChars.every((c) => c.statuses.includes(symbol));
            const hotkey = idx < 10 ? (idx + 1) % 10 : null;

            return (
              <button
                key={symbol}
                type="button"
                aria-pressed={allHave}
                onClick={() => toggleStatusOnSelected(symbol)}
                className={`relative text-3xl p-4 rounded-lg transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  allHave
                    ? 'bg-blue-100 border-2 border-blue-500'
                    : 'bg-gray-50 hover:bg-gray-200 border-2 border-transparent'
                }`}
              >
                <span>{symbol}</span>
                {hotkey !== null && (
                  <span className="absolute bottom-1 right-1 text-[11px] font-mono bg-gray-700 text-white rounded px-1.5 py-0.5">
                    {hotkey}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
