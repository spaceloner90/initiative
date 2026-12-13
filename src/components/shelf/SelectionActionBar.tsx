import {
  BookmarkPlus,
  Copy,
  Eraser,
  FileText,
  GripVertical,
  Palette,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type TouchEvent as ReactTouchEvent,
} from 'react';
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

const ACTION_BTN_BASE =
  'inline-flex items-center gap-1.5 text-white text-xs font-bold px-2.5 sm:px-3 min-h-[36px] rounded-lg border border-white/15 shadow-sm transition-all cursor-pointer active:scale-95 active:brightness-95';

export function SelectionActionBar() {
  const selectedIds = useTrackerStore((s) => s.selectedIds);
  const selectedZone = useTrackerStore((s) => s.selectedZone);
  const characters = useTrackerStore((s) => s.characters);
  const isLogOpen = useTrackerStore((s) => s.isLogOpen);
  const mobileActiveTab = useTrackerStore((s) => s.mobileActiveTab);

  const addBlankOrSelectedCharacter = useTrackerStore(
    (s) => s.addBlankOrSelectedCharacter,
  );
  const openNotesForSelection = useTrackerStore((s) => s.openNotesForSelection);
  const openAppearanceForSelection = useTrackerStore(
    (s) => s.openAppearanceForSelection,
  );
  const setActiveModal = useTrackerStore((s) => s.setActiveModal);
  const clearStatusesOnSelected = useTrackerStore((s) => s.clearStatusesOnSelected);
  const duplicateSelected = useTrackerStore((s) => s.duplicateSelected);
  const saveSelectedToLibrary = useTrackerStore((s) => s.saveSelectedToLibrary);
  const removeSelected = useTrackerStore((s) => s.removeSelected);
  const clearSelection = useTrackerStore((s) => s.clearSelection);

  // User-dragged position (works on both desktop and mobile; null = default docked spot)
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const barRef = useRef<HTMLDivElement | null>(null);

  const clampPosition = (rawX: number, rawY: number, width: number, height: number) => {
    const isMobile = window.innerWidth < 1024;
    const minY = 60;
    const bottomReserve = isMobile ? 72 : 8;
    const maxX = Math.max(8, window.innerWidth - width - 8);
    const maxY = Math.max(minY, window.innerHeight - height - bottomReserve);
    return {
      x: Math.min(Math.max(8, rawX), maxX),
      y: Math.min(Math.max(minY, rawY), maxY),
    };
  };

  useEffect(() => {
    const onResize = () => {
      setDragPos((prev) => {
        if (!prev || !barRef.current) return prev;
        const rect = barRef.current.getBoundingClientRect();
        return clampPosition(prev.x, prev.y, rect.width, rect.height);
      });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const handleMouseDragStart = (e: ReactMouseEvent<HTMLButtonElement>) => {
    if (e.button !== 0 || !barRef.current) return;
    e.preventDefault();
    e.stopPropagation();

    const rect = barRef.current.getBoundingClientRect();
    const offsetX = e.clientX - rect.left;
    const offsetY = e.clientY - rect.top;
    const { width, height } = rect;

    setIsDragging(true);

    const onMouseMove = (moveEvent: MouseEvent) => {
      setDragPos(
        clampPosition(
          moveEvent.clientX - offsetX,
          moveEvent.clientY - offsetY,
          width,
          height,
        ),
      );
    };

    const onMouseUp = () => {
      setIsDragging(false);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  };

  const handleTouchDragStart = (e: ReactTouchEvent<HTMLButtonElement>) => {
    if (e.touches.length === 0 || !barRef.current) return;
    e.stopPropagation();

    const touch = e.touches[0];
    const rect = barRef.current.getBoundingClientRect();
    const offsetX = touch.clientX - rect.left;
    const offsetY = touch.clientY - rect.top;
    const { width, height } = rect;

    setIsDragging(true);

    const onTouchMove = (moveEvent: TouchEvent) => {
      if (moveEvent.touches.length === 0) return;
      moveEvent.preventDefault();
      const t = moveEvent.touches[0];
      setDragPos(
        clampPosition(t.clientX - offsetX, t.clientY - offsetY, width, height),
      );
    };

    const onTouchEnd = () => {
      setIsDragging(false);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
    };

    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd);
    window.addEventListener('touchcancel', onTouchEnd);
  };

  if (selectedIds.length === 0 || !selectedZone) return null;

  const isShelf = selectedZone === 'shelf';
  const isLibrary = selectedZone === 'compendium';
  const isReference = selectedZone === 'reference';

  // On mobile (< lg), only show the contextual bar on the tab matching the focused zone
  const mobileVisible =
    (isShelf && mobileActiveTab === 'tracker') ||
    ((isLibrary || isReference) && mobileActiveTab === 'compendium');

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
      data-mobile-visible={mobileVisible ? 'true' : 'false'}
      style={
        dragPos
          ? { left: `${dragPos.x}px`, top: `${dragPos.y}px` }
          : undefined
      }
      className={`${
        mobileVisible ? 'flex' : 'hidden lg:flex'
      } fixed z-35 max-w-[95vw] bg-gray-900/95 backdrop-blur-sm text-white rounded-2xl shadow-2xl border border-gray-600/80 px-2.5 sm:px-3 py-2 items-center gap-1.5 sm:gap-2 flex-wrap justify-center ${
        dragPos ? '' : `${defaultPositionClass} transition-[bottom] duration-150`
      } ${isDragging ? 'ring-2 ring-indigo-400 select-none shadow-indigo-500/20' : ''}`}
    >
      {/* Desktop & mobile drag handle (double-click to reset position) */}
      <button
        type="button"
        aria-label="Drag action bar"
        title="Drag to reposition • Double-click to reset position"
        onMouseDown={handleMouseDragStart}
        onTouchStart={handleTouchDragStart}
        onDoubleClick={() => setDragPos(null)}
        className="touch-none inline-flex items-center justify-center w-7 h-9 -ml-1 rounded-lg text-gray-300 hover:text-white hover:bg-gray-800 active:bg-gray-700 cursor-grab active:cursor-grabbing transition-colors"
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
          className={`${ACTION_BTN_BASE} bg-green-600 hover:bg-green-500`}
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
        className={`${ACTION_BTN_BASE} bg-indigo-600 hover:bg-indigo-500`}
      >
        <FileText className="w-3.5 h-3.5" />
        Details
        <KeyHint>N</KeyHint>
      </button>

      {/* Style / Appearance (touch-friendly replacement for right-click menu on Shelf & Library) */}
      {(isShelf || isLibrary) && (
        <button
          type="button"
          title="Change card color or portrait image"
          onClick={openAppearanceForSelection}
          className={`${ACTION_BTN_BASE} bg-slate-700 hover:bg-slate-600`}
        >
          <Palette className="w-3.5 h-3.5" />
          Style
        </button>
      )}

      {/* Statuses (Shelf only) */}
      {isShelf && (
        <button
          type="button"
          title="Add or toggle status effect (S)"
          onClick={() => setActiveModal('status')}
          className={`${ACTION_BTN_BASE} bg-purple-600 hover:bg-purple-500`}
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
          className={`${ACTION_BTN_BASE} bg-amber-600 hover:bg-amber-500`}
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
          className={`${ACTION_BTN_BASE} bg-teal-600 hover:bg-teal-500`}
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
          className={`${ACTION_BTN_BASE} bg-sky-600 hover:bg-sky-500`}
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
          className={`${ACTION_BTN_BASE} bg-red-600 hover:bg-red-500`}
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
        className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-gray-300 hover:text-white hover:bg-gray-800 active:scale-95 transition-all cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
