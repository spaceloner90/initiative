import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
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
      className={`w-full sm:w-auto ${isDragging ? 'opacity-50 z-30' : ''}`}
    >
      {/* Desktop Vertical Marker */}
      <div
        {...listeners}
        className="hidden sm:flex items-end h-64 cursor-grab active:cursor-grabbing"
      >
        <div className="t-round-pill w-4 h-full rounded-l-lg" />
        <div className="t-round-pill p-2.5 rounded-r-lg shadow-lg min-w-16 text-center">
          <div className="t-round-accent t-font-display text-xs font-semibold uppercase select-none">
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

      {/* Mobile Horizontal Divider */}
      <div className="t-round-pill flex sm:hidden items-center justify-between rounded-xl px-3 py-2 shadow-sm">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Drag to reorder round marker"
            {...listeners}
            className="touch-none opacity-70 hover:opacity-100 p-1 -ml-1 cursor-grab active:cursor-grabbing"
          >
            <GripVertical className="w-4 h-4" />
          </button>
          <span className="t-round-accent t-font-display text-xs font-bold uppercase tracking-wider">
            End / Start of Round
          </span>
        </div>
        <span className="font-mono text-sm font-bold bg-white/15 px-2.5 py-0.5 rounded-md">
          Round {turnNumber}
        </span>
      </div>
    </div>
  );
}
