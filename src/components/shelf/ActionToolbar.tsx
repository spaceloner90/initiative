import { Zap } from 'lucide-react';
import { useTrackerStore } from '../../state/useTrackerStore';

export function ActionToolbar() {
  const selectedIds = useTrackerStore((s) => s.selectedIds);
  const selectedZone = useTrackerStore((s) => s.selectedZone);
  const isHpHidden = useTrackerStore((s) => s.isHpHidden);
  const rollInitiatives = useTrackerStore((s) => s.rollInitiatives);
  const nextTurn = useTrackerStore((s) => s.nextTurn);
  const lastTurn = useTrackerStore((s) => s.lastTurn);
  const addBlankOrSelectedCharacter = useTrackerStore(
    (s) => s.addBlankOrSelectedCharacter,
  );
  const removeSelected = useTrackerStore((s) => s.removeSelected);
  const duplicateSelected = useTrackerStore((s) => s.duplicateSelected);
  const saveSelectedToLibrary = useTrackerStore((s) => s.saveSelectedToLibrary);
  const clearStatusesOnSelected = useTrackerStore((s) => s.clearStatusesOnSelected);
  const openNotesForSelection = useTrackerStore((s) => s.openNotesForSelection);
  const setActiveModal = useTrackerStore((s) => s.setActiveModal);
  const toggleHpHidden = useTrackerStore((s) => s.toggleHpHidden);
  const clearTracker = useTrackerStore((s) => s.clearTracker);

  const hasSelection = selectedIds.length > 0 && selectedZone !== null;
  const isShelf = hasSelection && selectedZone === 'shelf';
  const isLibrary = hasSelection && selectedZone === 'compendium';
  const isReference = hasSelection && selectedZone === 'reference';

  const canRemoveOrCopy = isShelf || isLibrary;
  const canEditStatuses = isShelf;
  const canOpenNotes = isShelf || isLibrary || isReference;
  const canSaveToLibrary = isShelf || isReference;

  return (
    <div className="mt-8 text-center space-y-4">
      {/* Roll Initiatives */}
      <div>
        <button
          type="button"
          onClick={rollInitiatives}
          className="inline-flex items-center gap-2 bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-bold py-3.5 px-8 rounded-lg shadow-xl hover:shadow-2xl hover:-translate-y-0.5 transition-all cursor-pointer"
        >
          <Zap className="w-5 h-5" />
          Roll Initiatives!
        </button>
      </div>

      {/* Main Turn & Add Actions */}
      <div className="flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={nextTurn}
          className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 px-5 rounded-lg shadow-md transition-colors cursor-pointer"
        >
          Next Turn (SPACE)
        </button>
        <button
          type="button"
          onClick={lastTurn}
          className="bg-amber-500 hover:bg-amber-600 text-white font-bold py-2.5 px-5 rounded-lg shadow-md transition-colors cursor-pointer"
        >
          Last Turn (BACKSPACE)
        </button>
        <button
          type="button"
          onClick={addBlankOrSelectedCharacter}
          className="bg-green-600 hover:bg-green-700 text-white font-bold py-2.5 px-5 rounded-lg shadow-md transition-colors cursor-pointer"
        >
          Add Character (A)
        </button>
      </div>

      {/* Selection-Contextual Actions */}
      <div className="flex flex-wrap justify-center gap-3">
        <button
          type="button"
          disabled={!canRemoveOrCopy}
          onClick={() => void removeSelected()}
          className={`font-bold py-2 px-4 rounded-lg shadow-md transition-all text-white ${
            canRemoveOrCopy
              ? 'bg-red-600 hover:bg-red-700 cursor-pointer'
              : 'bg-gray-400 opacity-50 cursor-not-allowed'
          }`}
        >
          Remove (DELETE)
        </button>
        <button
          type="button"
          disabled={!canRemoveOrCopy}
          onClick={duplicateSelected}
          className={`font-bold py-2 px-4 rounded-lg shadow-md transition-all text-white ${
            canRemoveOrCopy
              ? 'bg-teal-600 hover:bg-teal-700 cursor-pointer'
              : 'bg-gray-400 opacity-50 cursor-not-allowed'
          }`}
        >
          Copy (C)
        </button>
        <button
          type="button"
          disabled={!canEditStatuses}
          onClick={() => setActiveModal('status')}
          className={`font-bold py-2 px-4 rounded-lg shadow-md transition-all text-white ${
            canEditStatuses
              ? 'bg-purple-600 hover:bg-purple-700 cursor-pointer'
              : 'bg-gray-400 opacity-50 cursor-not-allowed'
          }`}
        >
          Add Status (S)
        </button>
        <button
          type="button"
          disabled={!canEditStatuses}
          onClick={clearStatusesOnSelected}
          className={`font-bold py-2 px-4 rounded-lg shadow-md transition-all text-white ${
            canEditStatuses
              ? 'bg-yellow-500 hover:bg-yellow-600 cursor-pointer'
              : 'bg-gray-400 opacity-50 cursor-not-allowed'
          }`}
        >
          Clear Statuses (X)
        </button>
        <button
          type="button"
          disabled={!canOpenNotes}
          onClick={openNotesForSelection}
          className={`font-bold py-2 px-4 rounded-lg shadow-md transition-all text-white ${
            canOpenNotes
              ? 'bg-indigo-600 hover:bg-indigo-700 cursor-pointer'
              : 'bg-gray-400 opacity-50 cursor-not-allowed'
          }`}
        >
          Notes (N)
        </button>
        <button
          type="button"
          disabled={!canSaveToLibrary}
          onClick={saveSelectedToLibrary}
          className={`font-bold py-2 px-4 rounded-lg shadow-md transition-all text-white ${
            canSaveToLibrary
              ? 'bg-sky-600 hover:bg-sky-700 cursor-pointer'
              : 'bg-gray-400 opacity-50 cursor-not-allowed'
          }`}
        >
          Save to Library
        </button>
      </div>

      {/* Utility Actions */}
      <div className="flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={toggleHpHidden}
          className={`text-white font-bold py-2 px-5 rounded-lg shadow-md transition-colors cursor-pointer ${
            isHpHidden
              ? 'bg-cyan-600 hover:bg-cyan-700'
              : 'bg-gray-600 hover:bg-gray-700'
          }`}
        >
          {isHpHidden ? 'Show HP' : 'Hide HP'}
        </button>
        <button
          type="button"
          onClick={() => {
            if (
              window.confirm(
                'Clear all characters from the initiative tracker? (My Library will not be affected.)',
              )
            ) {
              void clearTracker();
            }
          }}
          className="bg-red-800 hover:bg-red-900 text-white font-bold py-2 px-5 rounded-lg shadow-md transition-colors cursor-pointer"
        >
          Clear Tracker
        </button>
      </div>
    </div>
  );
}
