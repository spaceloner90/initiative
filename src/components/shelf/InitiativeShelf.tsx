import { rectSortingStrategy, SortableContext } from '@dnd-kit/sortable';
import { Plus } from 'lucide-react';
import { useRef, useState, type MouseEvent } from 'react';
import { TURN_MARKER_ID } from '../../domain/types';
import { useTrackerStore } from '../../state/useTrackerStore';
import { ActiveTurnBannerWidget } from '../../theme/widgets/ActiveTurnBannerWidget';
import { CharacterCard } from './CharacterCard';
import { TurnMarker } from './TurnMarker';

interface SelectionRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export function InitiativeShelf() {
  const shelfOrder = useTrackerStore((s) => s.shelfOrder);
  const characters = useTrackerStore((s) => s.characters);
  const turnNumber = useTrackerStore((s) => s.turnNumber);
  const selectedIds = useTrackerStore((s) => s.selectedIds);
  const selectedZone = useTrackerStore((s) => s.selectedZone);
  const isHpHidden = useTrackerStore((s) => s.isHpHidden);

  const selectCard = useTrackerStore((s) => s.selectCard);
  const setSelection = useTrackerStore((s) => s.setSelection);
  const clearSelection = useTrackerStore((s) => s.clearSelection);
  const openInspector = useTrackerStore((s) => s.openInspector);
  const addBlankOrSelectedCharacter = useTrackerStore(
    (s) => s.addBlankOrSelectedCharacter,
  );
  const updateCharacterFields = useTrackerStore((s) => s.updateCharacterFields);
  const setTurnNumber = useTrackerStore((s) => s.setTurnNumber);
  const setContextMenu = useTrackerStore((s) => s.setContextMenu);
  const setActiveModal = useTrackerStore((s) => s.setActiveModal);

  const shelfRef = useRef<HTMLDivElement | null>(null);
  const [marquee, setMarquee] = useState<SelectionRect | null>(null);

  const handleMouseDown = (e: MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if (
      (e.target as HTMLElement).closest(
        '[data-card-id], [data-testid="turn-marker"], button, input',
      )
    ) {
      return;
    }

    const startX = e.clientX;
    const startY = e.clientY;
    const additive = e.shiftKey;
    const initialSelected = additive && selectedZone === 'shelf' ? [...selectedIds] : [];

    if (!additive) {
      clearSelection();
    }

    const onMouseMove = (moveEvent: globalThis.MouseEvent) => {
      const left = Math.min(startX, moveEvent.clientX);
      const top = Math.min(startY, moveEvent.clientY);
      const width = Math.abs(moveEvent.clientX - startX);
      const height = Math.abs(moveEvent.clientY - startY);

      if (width < 4 && height < 4) return;
      setMarquee({ left, top, width, height });

      if (!shelfRef.current) return;
      const box = { left, top, right: left + width, bottom: top + height };
      const hitIds = new Set<string>(initialSelected);

      const cardNodes = shelfRef.current.querySelectorAll<HTMLElement>('[data-card-id]');
      cardNodes.forEach((node) => {
        const rect = node.getBoundingClientRect();
        const intersects = !(
          box.right < rect.left ||
          box.left > rect.right ||
          box.bottom < rect.top ||
          box.top > rect.bottom
        );
        const cardId = node.dataset.cardId;
        if (intersects && cardId) {
          hitIds.add(cardId);
        }
      });

      setSelection(Array.from(hitIds), hitIds.size > 0 ? 'shelf' : null);
    };

    const onMouseUp = () => {
      setMarquee(null);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  };

  const handleInspectCard = (cardId: string) => {
    // Select card without toggling off, then open Details Inspector
    setSelection([cardId], 'shelf');
    openInspector();
  };

  return (
    <div className="w-full max-w-6xl mx-auto px-3 sm:px-5 py-4 sm:py-6 pb-28 lg:pb-24 space-y-4">
      {/* Swappable Encounter Pulse & Active Turn Banner */}
      <ActiveTurnBannerWidget />

      <SortableContext items={shelfOrder} strategy={rectSortingStrategy}>
        <div
          ref={shelfRef}
          onMouseDown={handleMouseDown}
          data-testid="initiative-shelf"
          className="t-shelf flex flex-col sm:flex-row sm:flex-wrap sm:justify-center items-stretch sm:items-start gap-2.5 sm:gap-4 min-h-64 p-3 sm:p-5 rounded-2xl shadow-sm border transition-colors"
        >
          {shelfOrder.map((id) => {
            if (id === TURN_MARKER_ID) {
              return (
                <TurnMarker
                  key={id}
                  turnNumber={turnNumber}
                  onChangeTurn={setTurnNumber}
                />
              );
            }
            const char = characters[id];
            if (!char) return null;
            const isSelected =
              selectedZone === 'shelf' && selectedIds.includes(char.id);

            return (
              <CharacterCard
                key={char.id}
                character={char}
                isSelected={isSelected}
                isHpHidden={isHpHidden}
                onSelect={(cardId, shift) => selectCard(cardId, 'shelf', shift)}
                onInspect={handleInspectCard}
                onUpdate={updateCharacterFields}
                onContextMenu={(cardId, x, y) => {
                  if (!selectedIds.includes(cardId)) {
                    selectCard(cardId, 'shelf', false);
                  }
                  setContextMenu({ x, y });
                }}
              />
            );
          })}
        </div>
      </SortableContext>

      {/* Clean Add Character CTA below shelf */}
      <div className="flex flex-col items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            // Explicitly add a blank character onto the shelf
            clearSelection();
            addBlankOrSelectedCharacter();
          }}
          className="inline-flex items-center gap-1.5 bg-green-600 hover:bg-green-700 text-white font-bold py-2.5 px-5 rounded-xl shadow-sm transition-colors cursor-pointer text-sm"
        >
          <Plus className="w-4 h-4" />
          Add Character
          <span className="hidden md:inline text-green-100 font-normal text-xs ml-0.5">
            (A)
          </span>
        </button>
        <div
          aria-label="Desktop keyboard shortcuts hint"
          className="hidden sm:flex items-center justify-center flex-wrap gap-x-2.5 gap-y-1 text-[11px] opacity-70 pt-1"
        >
          <span>
            <kbd className="px-1 py-0.5 font-mono text-[10px] rounded border border-current/25 bg-black/5">
              Space
            </kbd>{' '}
            Next
          </span>
          <span>
            <kbd className="px-1 py-0.5 font-mono text-[10px] rounded border border-current/25 bg-black/5">
              ⌫
            </kbd>{' '}
            Prev
          </span>
          <span>
            <kbd className="px-1 py-0.5 font-mono text-[10px] rounded border border-current/25 bg-black/5">
              Dbl-click
            </kbd>{' '}
            /{' '}
            <kbd className="px-1 py-0.5 font-mono text-[10px] rounded border border-current/25 bg-black/5">
              N
            </kbd>{' '}
            Details
          </span>
          <span>
            <kbd className="px-1 py-0.5 font-mono text-[10px] rounded border border-current/25 bg-black/5">
              S
            </kbd>{' '}
            Status
          </span>
          <span>
            <kbd className="px-1 py-0.5 font-mono text-[10px] rounded border border-current/25 bg-black/5">
              C
            </kbd>{' '}
            Copy
          </span>
          <span>
            <kbd className="px-1 py-0.5 font-mono text-[10px] rounded border border-current/25 bg-black/5">
              Del
            </kbd>{' '}
            Remove
          </span>
          <span>
            <kbd className="px-1 py-0.5 font-mono text-[10px] rounded border border-current/25 bg-black/5">
              Right-click
            </kbd>{' '}
            Style
          </span>
          <button
            type="button"
            onClick={() => setActiveModal('shortcuts')}
            className="inline-flex items-center gap-1 font-semibold underline decoration-dotted hover:opacity-100 cursor-pointer"
          >
            <kbd className="px-1 py-0.5 font-mono text-[10px] rounded border border-current/25 bg-black/5 no-underline">
              ?
            </kbd>{' '}
            All shortcuts
          </button>
        </div>
      </div>

      {/* Desktop marquee drag-to-select box */}
      {marquee && (
        <div
          style={{
            left: `${marquee.left}px`,
            top: `${marquee.top}px`,
            width: `${marquee.width}px`,
            height: `${marquee.height}px`,
          }}
          className="fixed border-2 border-blue-400 bg-blue-500/20 pointer-events-none z-50"
        />
      )}
    </div>
  );
}
