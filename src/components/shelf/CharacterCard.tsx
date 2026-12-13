import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useEffect, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { evaluateMathExpression } from '../../dice/parser';
import type { CharacterData } from '../../domain/types';
import { SmartPortrait } from '../common/SmartPortrait';

interface CharacterCardProps {
  character: CharacterData;
  isSelected: boolean;
  isHpHidden: boolean;
  onSelect: (id: string, shiftKey: boolean) => void;
  onUpdate: (id: string, patch: Partial<CharacterData>) => void;
  onContextMenu: (id: string, x: number, y: number) => void;
  onOpenNotes: (id: string) => void;
}

function InlineEditableNumber({
  value,
  ariaLabel,
  className,
  onCommit,
}: {
  value: number;
  ariaLabel: string;
  className: string;
  onCommit: (next: number) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    if (!editing) setDraft(String(value));
  }, [value, editing]);

  const commit = () => {
    setEditing(false);
    const evaluated = evaluateMathExpression(draft, value);
    setDraft(String(evaluated));
    if (evaluated !== value) {
      onCommit(evaluated);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commit();
    } else if (e.key === 'Escape') {
      setEditing(false);
      setDraft(String(value));
    }
  };

  if (!editing) {
    return (
      <span
        role="button"
        tabIndex={0}
        aria-label={ariaLabel}
        onClick={(e) => {
          e.stopPropagation();
          setEditing(true);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setEditing(true);
          }
        }}
        className={`cursor-text rounded px-1 hover:bg-black/20 ${className}`}
      >
        {value}
      </span>
    );
  }

  return (
    <input
      type="text"
      aria-label={ariaLabel}
      autoFocus
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={handleKeyDown}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      className={`w-12 text-center bg-black/40 rounded px-1 outline-none ring-1 ring-white/70 select-text ${className}`}
    />
  );
}

export function CharacterCard({
  character,
  isSelected,
  isHpHidden,
  onSelect,
  onUpdate,
  onContextMenu,
  onOpenNotes,
}: CharacterCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({
      id: character.id,
      data: { type: 'shelf-character', characterId: character.id },
    });

  const [hasLoadedImage, setHasLoadedImage] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(character.name);

  useEffect(() => {
    if (!editingName) setNameDraft(character.name);
  }, [character.name, editingName]);

  const commitName = () => {
    setEditingName(false);
    const trimmed = nameDraft.trim();
    if (trimmed !== character.name) {
      onUpdate(character.id, { name: trimmed });
    }
  };

  const handleCardClick = (e: MouseEvent<HTMLDivElement>) => {
    if (editingName) return;
    onSelect(character.id, e.shiftKey);
  };

  const handleContextMenu = (e: MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    onContextMenu(character.id, e.clientX, e.clientY);
  };

  const damageTaken = character.totalHp - character.hp;
  const hasNotesOrStatBlock = Boolean(character.statBlock || character.notes.trim());

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      data-card-id={character.id}
      data-testid={`shelf-card-${character.id}`}
      {...attributes}
      {...listeners}
      onClick={handleCardClick}
      onContextMenu={handleContextMenu}
      className={`relative rounded-md w-40 min-h-64 shadow-lg flex flex-col justify-between p-2 text-white cursor-grab active:cursor-grabbing transition-shadow overflow-hidden ${
        character.bgColor
      } ${isSelected ? 'card-highlighted z-10' : 'hover:-translate-y-1'} ${
        isDragging ? 'opacity-50 ring-2 ring-blue-400' : ''
      }`}
    >
      {/* Lazy-loaded portrait background with automatic fallback to card color */}
      {character.bgImageKey && (
        <div className="absolute inset-0 pointer-events-none">
          <SmartPortrait
            imageKey={character.bgImageKey}
            alt={character.name || 'Character portrait'}
            optimizeWidth={320}
            onLoadedChange={setHasLoadedImage}
            className="w-full h-full"
          />
        </div>
      )}

      {/* Subtle dark overlay only when portrait image has loaded for text contrast */}
      {hasLoadedImage && (
        <div className="absolute inset-0 bg-black/35 pointer-events-none" />
      )}

      <div className="relative z-10 flex flex-col items-center flex-shrink-0">
        {/* Name */}
        {editingName ? (
          <input
            type="text"
            aria-label="Character name"
            autoFocus
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            onBlur={commitName}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commitName();
              } else if (e.key === 'Escape') {
                setEditingName(false);
                setNameDraft(character.name);
              }
            }}
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            className="w-full font-bold text-base text-center bg-black/45 rounded px-1 py-0.5 outline-none ring-1 ring-white/70 select-text"
          />
        ) : (
          <span
            role="button"
            tabIndex={0}
            aria-label="Edit character name"
            onClick={(e) => {
              e.stopPropagation();
              setEditingName(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                setEditingName(true);
              }
            }}
            className="font-bold text-lg p-1 text-center text-readable break-words w-full cursor-text rounded hover:bg-black/20"
          >
            {character.name || (
              <span className="text-white/60 font-normal">Name</span>
            )}
          </span>
        )}

        {/* HP Section */}
        <div className="flex flex-col items-center mt-2">
          {!isHpHidden ? (
            <>
              <span className="text-xs font-semibold text-white/85 select-none text-readable">
                HP
              </span>
              <div className="flex items-baseline justify-center">
                <InlineEditableNumber
                  value={character.hp}
                  ariaLabel={`Current HP for ${character.name || 'character'}`}
                  className="text-2xl font-mono text-readable"
                  onCommit={(hp) => onUpdate(character.id, { hp })}
                />
                <span className="mx-0.5 text-white/80">/</span>
                <InlineEditableNumber
                  value={character.totalHp}
                  ariaLabel={`Max HP for ${character.name || 'character'}`}
                  className="text-2xl font-mono text-readable"
                  onCommit={(totalHp) => onUpdate(character.id, { totalHp })}
                />
              </div>
            </>
          ) : (
            <div className="h-12 flex items-center justify-center">
              {damageTaken > 0 && (
                <span className="text-lg font-semibold text-red-200 bg-black/45 px-2 py-0.5 rounded text-readable">
                  {damageTaken} damage
                </span>
              )}
            </div>
          )}
        </div>

        {/* Initiative Section */}
        <div className="flex flex-col items-center mt-1">
          <span className="text-xs font-semibold text-white/85 select-none text-readable">
            Initiative
          </span>
          <div className="flex items-baseline justify-center">
            <InlineEditableNumber
              value={character.initiative}
              ariaLabel={`Initiative for ${character.name || 'character'}`}
              className="text-xl font-mono text-readable"
              onCommit={(initiative) => onUpdate(character.id, { initiative })}
            />
            <span className="text-white/80 ml-0.5">(</span>
            <InlineEditableNumber
              value={character.initiativeBonus}
              ariaLabel={`Initiative bonus for ${character.name || 'character'}`}
              className="text-base font-mono text-readable"
              onCommit={(initiativeBonus) =>
                onUpdate(character.id, { initiativeBonus })
              }
            />
            <span className="text-white/80">)</span>
          </div>
        </div>
      </div>

      {/* Statuses */}
      <div className="relative z-10 w-full flex-grow mt-2 p-1 flex flex-wrap items-center justify-center content-start gap-1.5 overflow-y-auto">
        {character.statuses.map((symbol) => (
          <span
            key={symbol}
            className="text-xl bg-black/30 p-1 rounded-md text-readable"
          >
            {symbol}
          </span>
        ))}
      </div>

      {/* Notes / Stat block indicator */}
      {hasNotesOrStatBlock && (
        <button
          type="button"
          title="View Stat Block / Notes"
          aria-label={`Open notes for ${character.name || 'character'}`}
          onClick={(e) => {
            e.stopPropagation();
            onOpenNotes(character.id);
          }}
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute bottom-1 right-1 z-20 text-lg hover:scale-110 transition-transform cursor-pointer"
        >
          📝
        </button>
      )}
    </div>
  );
}
