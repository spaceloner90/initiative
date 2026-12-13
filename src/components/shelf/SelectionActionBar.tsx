import {
  BookmarkPlus,
  Copy,
  Eraser,
  FileText,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useTrackerStore } from '../../state/useTrackerStore';

export function SelectionActionBar() {
  const selectedIds = useTrackerStore((s) => s.selectedIds);
  const selectedZone = useTrackerStore((s) => s.selectedZone);
  const characters = useTrackerStore((s) => s.characters);

  const addBlankOrSelectedCharacter = useTrackerStore(
    (s) => s.addBlankOrSelectedCharacter,
  );
  const openNotesForSelection = useTrackerStore((s) => s.openNotesForSelection);
  const setActiveModal = useTrackerStore((s) => s.setActiveModal);
  const clearStatusesOnSelected = useTrackerStore((s) => s.clearStatusesOnSelected);
  const duplicateSelected = useTrackerStore((s) => s.duplicateSelected);
  const saveSelectedToLibrary = useTrackerStore((s) => s.saveSelectedToLibrary);
  const removeSelected = useTrackerStore((s) => s.removeSelected);
  const clearSelection = useTrackerStore((s) => s.clearSelection);

  if (selectedIds.length === 0 || !selectedZone) return null;

  const isShelf = selectedZone === 'shelf';
  const isLibrary = selectedZone === 'compendium';
  const isReference = selectedZone === 'reference';

  const anyHasStatus =
    isShelf &&
    selectedIds.some((id) => (characters[id]?.statuses.length ?? 0) > 0);

  const zoneBadge = isShelf
    ? 'Shelf'
    : isLibrary
      ? 'Library'
      : 'Reference';

  return (
    <div
      role="toolbar"
      aria-label="Selected character actions"
      className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-35 max-w-[95vw] bg-gray-900/95 backdrop-blur-sm text-white rounded-2xl shadow-2xl border border-gray-700 px-3 py-2 flex items-center gap-1.5 sm:gap-2 flex-wrap justify-center"
    >
      {/* Focus badge */}
      <span className="inline-flex items-center gap-1 text-xs font-bold bg-gray-800 text-indigo-300 px-2.5 py-1.5 rounded-lg border border-gray-700 whitespace-nowrap">
        {selectedIds.length} {zoneBadge}
      </span>

      {/* Add to Shelf (for Library & Reference selections) */}
      {(isLibrary || isReference) && (
        <button
          type="button"
          onClick={addBlankOrSelectedCharacter}
          className="inline-flex items-center gap-1.5 bg-green-600 hover:bg-green-700 text-white text-xs font-bold px-3 min-h-[36px] rounded-lg transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Add to Shelf
        </button>
      )}

      {/* Details (valid for all 3 zones) */}
      <button
        type="button"
        onClick={openNotesForSelection}
        className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold px-3 min-h-[36px] rounded-lg transition-colors cursor-pointer"
      >
        <FileText className="w-3.5 h-3.5" />
        Details
      </button>

      {/* Statuses (Shelf only) */}
      {isShelf && (
        <button
          type="button"
          onClick={() => setActiveModal('status')}
          className="inline-flex items-center gap-1.5 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold px-3 min-h-[36px] rounded-lg transition-colors cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" />
          Status
        </button>
      )}

      {isShelf && anyHasStatus && (
        <button
          type="button"
          onClick={clearStatusesOnSelected}
          className="inline-flex items-center gap-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold px-3 min-h-[36px] rounded-lg transition-colors cursor-pointer"
        >
          <Eraser className="w-3.5 h-3.5" />
          Clear Status
        </button>
      )}

      {/* Copy (Shelf & Library only) */}
      {(isShelf || isLibrary) && (
        <button
          type="button"
          onClick={duplicateSelected}
          className="inline-flex items-center gap-1.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold px-3 min-h-[36px] rounded-lg transition-colors cursor-pointer"
        >
          <Copy className="w-3.5 h-3.5" />
          Copy
        </button>
      )}

      {/* Save to Library (Shelf & Reference only) */}
      {(isShelf || isReference) && (
        <button
          type="button"
          onClick={saveSelectedToLibrary}
          className="inline-flex items-center gap-1.5 bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold px-3 min-h-[36px] rounded-lg transition-colors cursor-pointer"
        >
          <BookmarkPlus className="w-3.5 h-3.5" />
          Save to Library
        </button>
      )}

      {/* Remove (Shelf & Library only) */}
      {(isShelf || isLibrary) && (
        <button
          type="button"
          onClick={() => void removeSelected()}
          className="inline-flex items-center gap-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-bold px-3 min-h-[36px] rounded-lg transition-colors cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Remove
        </button>
      )}

      {/* Clear Selection */}
      <button
        type="button"
        aria-label="Clear selection"
        onClick={clearSelection}
        className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition-colors cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
