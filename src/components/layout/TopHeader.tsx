import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Dices,
  Eye,
  EyeOff,
  FileText,
  Keyboard,
  ListOrdered,
  MoreVertical,
  ScrollText,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { TURN_MARKER_ID } from '../../domain/types';
import { useTrackerStore } from '../../state/useTrackerStore';
import { ThemeSwitcher } from '../../theme/ThemeSwitcher';

interface TopHeaderProps {
  onTriggerD20: () => void;
}

export function TopHeader({ onTriggerD20 }: TopHeaderProps) {
  const turnNumber = useTrackerStore((s) => s.turnNumber);
  const shelfOrder = useTrackerStore((s) => s.shelfOrder);
  const characters = useTrackerStore((s) => s.characters);
  const isHpHidden = useTrackerStore((s) => s.isHpHidden);
  const isInspectorOpen = useTrackerStore((s) => s.isInspectorOpen);
  const isCompendiumOpen = useTrackerStore((s) => s.isCompendiumOpen);
  const isLogOpen = useTrackerStore((s) => s.isLogOpen);
  const zoom = useTrackerStore((s) => s.zoom);

  const nextTurn = useTrackerStore((s) => s.nextTurn);
  const lastTurn = useTrackerStore((s) => s.lastTurn);
  const setTurnNumber = useTrackerStore((s) => s.setTurnNumber);
  const rollInitiatives = useTrackerStore((s) => s.rollInitiatives);
  const toggleHpHidden = useTrackerStore((s) => s.toggleHpHidden);
  const toggleInspector = useTrackerStore((s) => s.toggleInspector);
  const toggleCompendium = useTrackerStore((s) => s.toggleCompendium);
  const toggleLog = useTrackerStore((s) => s.toggleLog);
  const clearTracker = useTrackerStore((s) => s.clearTracker);
  const zoomIn = useTrackerStore((s) => s.zoomIn);
  const zoomOut = useTrackerStore((s) => s.zoomOut);
  const setActiveModal = useTrackerStore((s) => s.setActiveModal);

  const [menuOpen, setMenuOpen] = useState(false);
  const [editingRound, setEditingRound] = useState(false);
  const [roundDraft, setRoundDraft] = useState(String(turnNumber));
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!editingRound) setRoundDraft(String(turnNumber));
  }, [turnNumber, editingRound]);

  useEffect(() => {
    if (!menuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onOutside);
    return () => window.removeEventListener('mousedown', onOutside);
  }, [menuOpen]);

  const commitRound = () => {
    setEditingRound(false);
    const parsed = parseInt(roundDraft, 10);
    setTurnNumber(Number.isNaN(parsed) || parsed < 1 ? 1 : parsed);
  };

  const handleRollInitiatives = () => {
    const hasProgress =
      turnNumber > 1 ||
      shelfOrder.some(
        (id) => id !== TURN_MARKER_ID && (characters[id]?.initiative ?? 0) !== 0,
      );
    if (
      hasProgress &&
      !window.confirm(
        'Roll new initiatives for everyone? This will overwrite current initiative values, re-sort the tracker, and reset to Round 1.',
      )
    ) {
      return;
    }
    rollInitiatives();
  };

  return (
    <header className="h-14 flex-shrink-0 t-header border-b px-2 sm:px-4 flex items-center justify-between gap-2 z-30 shadow-xs transition-colors">
      {/* Left: Round & Turn Controls */}
      <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
        {/* Editable Round Pill */}
        <div className="t-round-pill flex items-center rounded-lg px-2 sm:px-2.5 h-9 text-xs font-bold flex-shrink-0 shadow-xs">
          <span className="t-round-accent t-font-display tracking-wide mr-1 hidden sm:inline">Round</span>
          <span className="t-round-accent mr-1 sm:hidden">R</span>
          {editingRound ? (
            <input
              type="text"
              inputMode="numeric"
              aria-label="Round number"
              autoFocus
              value={roundDraft}
              onChange={(e) => setRoundDraft(e.target.value)}
              onBlur={commitRound}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitRound();
                } else if (e.key === 'Escape') {
                  setEditingRound(false);
                  setRoundDraft(String(turnNumber));
                }
              }}
              className="w-8 text-center font-mono text-sm bg-gray-800 rounded outline-none ring-1 ring-blue-400"
            />
          ) : (
            <button
              type="button"
              aria-label="Edit round number"
              onClick={() => setEditingRound(true)}
              className="font-mono text-sm px-1 rounded hover:bg-white/15 cursor-pointer"
            >
              {turnNumber}
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={lastTurn}
          title="Last Turn (Backspace)"
          aria-label="Last Turn"
          className="inline-flex items-center justify-center gap-1 bg-amber-500 hover:bg-amber-600 active:scale-95 text-white font-bold h-9 px-2 sm:px-3 rounded-lg text-xs sm:text-sm border border-amber-700/20 shadow-sm transition-all cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          <span className="hidden md:inline">Prev</span>
          <kbd
            aria-hidden="true"
            className="hidden xl:inline-flex items-center px-1 py-0.5 text-[10px] font-mono font-semibold leading-none rounded bg-black/20 text-white/90"
          >
            ⌫
          </kbd>
        </button>

        <button
          type="button"
          onClick={nextTurn}
          title="Next Turn (Space)"
          aria-label="Next Turn"
          className="t-btn-accent inline-flex items-center justify-center gap-1 font-bold h-9 px-2.5 sm:px-4 rounded-lg text-xs sm:text-sm border border-black/15 shadow-sm active:scale-95 transition-all cursor-pointer"
        >
          <span>Next</span>
          <span className="hidden sm:inline">Turn</span>
          <kbd
            aria-hidden="true"
            className="hidden xl:inline-flex items-center px-1 py-0.5 text-[10px] font-mono font-semibold leading-none rounded bg-black/20 text-white/90"
          >
            Space
          </kbd>
          <ChevronRight className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={handleRollInitiatives}
          title="Roll Initiatives for all characters and sort turn order"
          aria-label="Roll Initiatives"
          className="inline-flex items-center justify-center gap-1 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 active:scale-95 text-white font-bold h-9 px-2 sm:px-3.5 rounded-lg text-xs sm:text-sm border border-purple-900/25 shadow-sm transition-all cursor-pointer whitespace-nowrap"
        >
          <ListOrdered className="w-3.5 h-3.5 sm:w-4 sm:h-4 flex-shrink-0" />
          <span className="sm:hidden">Init</span>
          <span className="hidden sm:inline">Roll Init</span>
        </button>
      </div>

      {/* Right: Utility & Panel Toggles */}
      <div className="flex items-center gap-1 sm:gap-1.5 flex-shrink-0">
        <button
          type="button"
          onClick={toggleHpHidden}
          title={isHpHidden ? 'Show HP' : 'Hide HP (Damage Mode)'}
          aria-label={isHpHidden ? 'Show HP' : 'Hide HP'}
          className={`inline-flex items-center justify-center gap-1.5 h-9 px-2 sm:px-2.5 rounded-lg text-xs font-bold shadow-xs active:scale-95 transition-all cursor-pointer ${
            isHpHidden
              ? 'bg-cyan-600 hover:bg-cyan-500 text-white border border-cyan-800/25'
              : 't-btn-soft border'
          }`}
        >
          {isHpHidden ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
          <span className="hidden md:inline">{isHpHidden ? 'Show HP' : 'Hide HP'}</span>
        </button>

        <button
          type="button"
          onClick={onTriggerD20}
          title="Roll 3D d20 (R)"
          aria-label="Roll d20"
          className="t-accent-pill inline-flex items-center justify-center gap-1 h-9 px-2 sm:px-2.5 rounded-lg text-xs font-bold border border-current/30 shadow-xs hover:brightness-95 active:scale-95 transition-all cursor-pointer"
        >
          <Dices className="w-4 h-4" />
          <span className="hidden sm:inline">d20</span>
          <kbd
            aria-hidden="true"
            className="hidden xl:inline-flex items-center px-1 py-0.5 text-[10px] font-mono font-semibold leading-none rounded bg-current/10"
          >
            R
          </kbd>
        </button>

        {/* Desktop Panel Toggles */}
        <div className="hidden lg:flex items-center gap-1 pl-1.5 ml-1 border-l border-gray-200">
          <button
            type="button"
            onClick={toggleInspector}
            aria-pressed={isInspectorOpen}
            className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-bold shadow-xs active:scale-95 transition-all cursor-pointer ${
              isInspectorOpen
                ? 't-btn-accent border border-black/15'
                : 't-btn-soft border'
            }`}
          >
            <FileText className="w-4 h-4" />
            Details
          </button>
          <button
            type="button"
            onClick={toggleCompendium}
            aria-pressed={isCompendiumOpen}
            className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-bold shadow-xs active:scale-95 transition-all cursor-pointer ${
              isCompendiumOpen
                ? 't-round-pill border border-black/20'
                : 't-btn-soft border'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            Compendium
          </button>
          <button
            type="button"
            onClick={toggleLog}
            aria-pressed={isLogOpen}
            className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-bold shadow-xs active:scale-95 transition-all cursor-pointer ${
              isLogOpen
                ? 't-round-pill border border-black/20'
                : 't-btn-soft border'
            }`}
          >
            <ScrollText className="w-4 h-4" />
            Log
          </button>
        </div>

        {/* Overflow Menu */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            aria-label="More options"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
            className="t-btn-soft border shadow-xs active:scale-95 inline-flex items-center justify-center w-9 h-9 rounded-lg transition-all cursor-pointer"
          >
            <MoreVertical className="w-4 h-4" />
          </button>

          {menuOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-1.5 w-60 bg-white text-gray-900 rounded-xl shadow-xl border border-gray-200 py-1.5 z-50 text-sm"
            >
              {/* Swappable Theme & Widgets Picker */}
              <ThemeSwitcher />

              {/* Zoom controls (desktop shelf zoom) */}
              <div className="hidden sm:flex items-center justify-between px-3 py-1.5 border-b border-gray-100">
                <span className="text-xs font-semibold text-gray-500">Card Zoom</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Zoom out"
                    onClick={zoomOut}
                    className="p-1 rounded hover:bg-gray-100 text-gray-700 cursor-pointer"
                  >
                    <ZoomOut className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-mono font-semibold w-10 text-center">
                    {Math.round(zoom * 100)}%
                  </span>
                  <button
                    type="button"
                    aria-label="Zoom in"
                    onClick={zoomIn}
                    className="p-1 rounded hover:bg-gray-100 text-gray-700 cursor-pointer"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  setActiveModal('shortcuts');
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-left text-gray-700 hover:bg-gray-100 cursor-pointer"
              >
                <Keyboard className="w-4 h-4 text-gray-500" />
                Keyboard Shortcuts (?)
              </button>

              <div className="my-1 border-t border-gray-100" />

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  if (
                    window.confirm(
                      'Clear all characters from the initiative tracker? (My Library will not be affected.)',
                    )
                  ) {
                    void clearTracker();
                  }
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-left text-red-700 hover:bg-red-50 font-medium cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                Clear Tracker
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
