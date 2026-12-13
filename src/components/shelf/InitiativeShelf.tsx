import { useDroppable } from '@dnd-kit/core';
import { rectSortingStrategy, SortableContext } from '@dnd-kit/sortable';
import { useRef, useState, type MouseEvent } from 'react';
import { TURN_MARKER_ID } from '../../domain/types';
import { useTrackerStore } from '../../state/useTrackerStore';
import { ActionToolbar } from './ActionToolbar';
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
  const updateCharacterFields = useTrackerStore((s) => s.updateCharacterFields);
  const setTurnNumber = useTrackerStore((s) => s.setTurnNumber);
  const setContextMenu = useTrackerStore((s) => s.setContextMenu);
  const setActiveModal = useTrackerStore((s) => s.setActiveModal);

  const { setNodeRef: setDropRef, isOver } = useDroppable({
    id: 'shelf-dropzone',
  });

  const shelfRef = useRef<HTMLDivElement | null>(null);
  const [marquee, setMarquee] = useState<SelectionRect | null>(null);

  const handleMouseDown = (e: MouseEvent<HTMLDivElement>) => {
    // Only start marquee selection when clicking empty space inside the shelf
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('[data-card-id], [data-testid="turn-marker"], button, input')) {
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

  return (
    <div className="w-full max-w-6xl mx-auto px-4 py-8">
      <SortableContext items={shelfOrder} strategy={rectSortingStrategy}>
        <div
          ref={(node) => {
            setDropRef(node);
            shelfRef.current = node;
          }}
          onMouseDown={handleMouseDown}
          data-testid="initiative-shelf"
          className={`flex flex-wrap justify-center items-start gap-4 min-h-80 p-5 bg-white rounded-xl shadow-inner border-2 transition-colors ${
            isOver ? 'border-blue-400 bg-blue-50/30' : 'border-transparent'
          }`}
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
                onUpdate={updateCharacterFields}
                onContextMenu={(cardId, x, y) => {
                  if (!selectedIds.includes(cardId)) {
                    selectCard(cardId, 'shelf', false);
                  }
                  setContextMenu({ x, y });
                }}
                onOpenNotes={(cardId) => {
                  selectCard(cardId, 'shelf', false);
                  setActiveModal('notes');
                }}
              />
            );
          })}
        </div>
      </SortableContext>

      <ActionToolbar />

      {/* Drag-to-select marquee box */}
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
