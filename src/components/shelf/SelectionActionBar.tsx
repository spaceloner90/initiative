import {
  BookmarkPlus,
  Copy,
  Eraser,
  FileText,
  GripVertical,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { useTrackerStore } from '../../state/useTrackerStore';

function KeyHint({ children }: { children: string }) {
  return (
    <kbd
      aria-hidden="true"
      className="hidden lg:inline-flex items-center px-1 py-0.5 ml-0.5 text-[10px] font-mono font-semibold leading-none rounded bg-black/25 text-white/85 border border-white/15"
    >
      {children}
    </kbd>
  );
}

export function SelectionActionBar() {
  const selectedIds = useTrackerStore((s) => s.selectedIds);
  const selectedZone = useTrackerStore((s) => s.selectedZone);
  const characters = useTrackerStore((s) => s.characters);
  const isLogOpen = useTrackerStore((s) => s.isLogOpen);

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

  // Desktop-only drag offset (null = default docked centered position above log)
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const barRef = useRef<HTMLDivElement | null>(null);

  // Reset custom drag offset if viewport shrinks below desktop lg breakpoint
  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth < 1024) {
        setDragPos(null);
        return;
      }
      setDragPos((prev) => {
        if (!prev || !barRef.current) return prev;
        const rect = barRef.current.getBoundingClientRect();
        const maxX = Math.max(8, window.innerWidth - rect.width - 8);
        const maxY = Math.max(64, window.innerHeight - rect.height - 8);
        return {
          x: Math.min(Math.max(8, prev.x), maxX),
          y: Math.min(Math.max(64, prev.y), maxY),
        };
      });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const handleDragStart = (e: ReactMouseEvent<HTMLButtonElement>) => {
    if (e.button !== 0 || !barRef.current) return;
    e.preventDefault();
    e.stopPropagation();

    const rect = barRef.current.getBoundingClientRect();
    const offsetX = e.clientX - rect.left;
    const offsetY = e.clientY - rect.top;
    const width = rect.width;
    const height = rect.height;

    setIsDragging(true);

    const onMouseMove = (moveEvent: MouseEvent) => {
      const maxX = Math.max(8, window.innerWidth - width - 8);
      const maxY = Math.max(64, window.innerHeight - height - 8);
      const nextX = Math.min(Math.max(8, moveEvent.clientX - offsetX), maxX);
      const nextY = Math.min(Math.max(64, moveEvent.clientY - offsetY), maxY);
      setDragPos({ x: nextX, y: nextY });
    };

    const onMouseUp = () => {
      setIsDragging(false);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  };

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

  // Keep bar cleanly above CombatLogDrawer (210px) when open on desktop, and above MobileBottomNav on mobile
  const defaultPositionClass = isLogOpen
    ? 'bottom-20 lg:bottom-[226px] left-1/2 -translate-x-1/2'
    : 'bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2';

  return (
    <div
      ref={barRef}
      role="toolbar"
      aria-label="Selected character actions"
      data-log-offset={isLogOpen ? 'true' : 'false'}
      data-dragged={dragPos ? 'true' : 'false'}
      style={
        dragPos
          ? { left: `${dragPos.x}px`, top: `${dragPos.y}px` }
          : undefined
      }
      className={`fixed z-35 max-w-[95vw] bg-gray-900/95 backdrop-blur-sm text-white rounded-2xl shadow-2xl border border-gray-700 px-2.5 sm:px-3 py-2 flex items-center gap-1.5 sm:gap-2 flex-wrap justify-center ${
        dragPos ? '' : `${defaultPositionClass} transition-[bottom] duration-150`
      } ${isDragging ? 'ring-2 ring-indigo-400 select-none' : ''}`}
    >
      {/* Desktop-only drag handle (double-click to reset position) */}
      <button
        type="button"
        aria-label="Drag action bar"
        title="Drag to reposition • Double-click to reset position"
        onMouseDown={handleDragStart}
        onDoubleClick={() => setDragPos(null)}
        className="hidden lg:inline-flex items-center justify-center w-6 h-8 -ml-1 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 cursor-grab active:cursor-grabbing transition-colors"
      >
        <GripVertical className="w-4 h-4" />
      </button>

      {/* Focus badge */}
      <span className="inline-flex items-center gap-1 text-xs font-bold bg-gray-800 text-indigo-300 px-2.5 py-1.5 rounded-lg border border-gray-700 whitespace-nowrap">
        {selectedIds.length} {zoneBadge}
      </span>

      {/* Add to Shelf (for Library & Reference selections) */}
      {(isLibrary || isReference) && (
        <button
          type="button"
          title="Add to Shelf (A)"
          onClick={addBlankOrSelectedCharacter}
          className="inline-flex items-center gap-1.5 bg-green-600 hover:bg-green-700 text-white text-xs font-bold px-3 min-h-[36px] rounded-lg transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Add to Shelf
          <KeyHint>A</KeyHint>
        </button>
      )}

      {/* Details (valid for all 3 zones) */}
      <button
        type="button"
        title="Open Details Inspector (N or Enter)"
        onClick={openNotesForSelection}
        className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold px-3 min-h-[36px] rounded-lg transition-colors cursor-pointer"
      >
        <FileText className="w-3.5 h-3.5" />
        Details
        <KeyHint>N</KeyHint>
      </button>

      {/* Statuses (Shelf only) */}
      {isShelf && (
        <button
          type="button"
          title="Add or toggle status effect (S)"
          onClick={() => setActiveModal('status')}
          className="inline-flex items-center gap-1.5 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold px-3 min-h-[36px] rounded-lg transition-colors cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" />
          Status
          <KeyHint>S</KeyHint>
        </button>
      )}

      {isShelf && anyHasStatus && (
        <button
          type="button"
          title="Clear all statuses (X)"
          onClick={clearStatusesOnSelected}
          className="inline-flex items-center gap-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold px-3 min-h-[36px] rounded-lg transition-colors cursor-pointer"
        >
          <Eraser className="w-3.5 h-3.5" />
          Clear Status
          <KeyHint>X</KeyHint>
        </button>
      )}

      {/* Copy (Shelf & Library only) */}
      {(isShelf || isLibrary) && (
        <button
          type="button"
          title="Duplicate selected (C)"
          onClick={duplicateSelected}
          className="inline-flex items-center gap-1.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold px-3 min-h-[36px] rounded-lg transition-colors cursor-pointer"
        >
          <Copy className="w-3.5 h-3.5" />
          Copy
          <KeyHint>C</KeyHint>
        </button>
      )}

      {/* Save to Library (Shelf & Reference only) */}
      {(isShelf || isReference) && (
        <button
          type="button"
          title="Save a copy to My Library"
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
          title="Remove selected (Delete)"
          onClick={() => void removeSelected()}
          className="inline-flex items-center gap-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-bold px-3 min-h-[36px] rounded-lg transition-colors cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Remove
          <KeyHint>Del</KeyHint>
        </button>
      )}

      {/* Clear Selection */}
      <button
        type="button"
        aria-label="Clear selection"
        title="Clear selection (Esc)"
        onClick={clearSelection}
        className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition-colors cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
