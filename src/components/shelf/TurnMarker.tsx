import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useEffect, useState } from 'react';
import { TURN_MARKER_ID } from '../../domain/types';

interface TurnMarkerProps {
  turnNumber: number;
  onChangeTurn: (next: number) => void;
}

export function TurnMarker({ turnNumber, onChangeTurn }: TurnMarkerProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({
      id: TURN_MARKER_ID,
      data: { type: 'turn-marker' },
    });

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(turnNumber));

  useEffect(() => {
    if (!editing) setDraft(String(turnNumber));
  }, [turnNumber, editing]);

  const commit = () => {
    setEditing(false);
    const parsed = parseInt(draft, 10);
    onChangeTurn(Number.isNaN(parsed) || parsed < 1 ? 1 : parsed);
  };

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      data-testid="turn-marker"
      {...attributes}
      {...listeners}
      className={`flex items-end h-64 cursor-grab active:cursor-grabbing ${
        isDragging ? 'opacity-50' : ''
      }`}
    >
      <div className="w-4 h-full bg-gray-950 rounded-l-lg" />
      <div className="bg-gray-950 text-white p-2.5 rounded-r-lg shadow-lg min-w-16 text-center">
        <div className="text-xs font-semibold uppercase text-white/80 select-none">
          Turn
        </div>
        {editing ? (
          <input
            type="text"
            aria-label="Turn number"
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commit();
              } else if (e.key === 'Escape') {
                setEditing(false);
                setDraft(String(turnNumber));
              }
            }}
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            className="w-10 text-2xl font-mono text-center bg-gray-800 rounded outline-none ring-1 ring-white/70"
          />
        ) : (
          <span
            role="button"
            tabIndex={0}
            aria-label="Edit turn number"
            onClick={(e) => {
              e.stopPropagation();
              setEditing(true);
            }}
            className="text-2xl font-mono cursor-text px-1 rounded hover:bg-white/10"
          >
            {turnNumber}
          </span>
        )}
      </div>
    </div>
  );
}
