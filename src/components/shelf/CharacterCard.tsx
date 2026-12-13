import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import { useEffect, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { evaluateMathExpression } from '../../dice/parser';
import type { CharacterData } from '../../domain/types';
import { useLongPress } from '../../hooks/useLongPress';
import { SmartPortrait } from '../common/SmartPortrait';

interface CharacterCardProps {
  character: CharacterData;
  isSelected: boolean;
  isHpHidden: boolean;
  onSelect: (id: string, shiftKey: boolean) => void;
  onInspect: (id: string) => void;
  onUpdate: (id: string, patch: Partial<CharacterData>) => void;
}

function InlineEditableNumber({
  value,
  ariaLabel,
  className,
  showQuickSteps = false,
  onCommit,
}: {
  value: number;
  ariaLabel: string;
  className: string;
  showQuickSteps?: boolean;
  onCommit: (next: number) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    if (!editing) setDraft(String(value));
  }, [value, editing]);

  const commit = (rawOverride?: string) => {
    setEditing(false);
    const evaluated = evaluateMathExpression(rawOverride ?? draft, value);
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
        onDoubleClick={(e) => e.stopPropagation()}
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
    <div
      className="relative inline-flex items-center"
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <input
        type="text"
        aria-label={ariaLabel}
        autoFocus
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => commit()}
        onKeyDown={handleKeyDown}
        className={`w-12 text-center bg-black/50 rounded px-1 outline-none ring-1 ring-white/80 select-text ${className}`}
      />
      {showQuickSteps && (
        <div
          onMouseDown={(e) => e.preventDefault()}
          className="absolute -bottom-9 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1 bg-gray-900 border border-gray-700 rounded-lg p-1 shadow-xl"
        >
          {[-5, -1, 1, 5].map((delta) => (
            <button
              key={delta}
              type="button"
              onClick={() => {
                const next = evaluateMathExpression(draft, value) + delta;
                setDraft(String(next));
                onCommit(next);
              }}
              className={`px-1.5 py-0.5 text-[11px] font-bold rounded cursor-pointer ${
                delta < 0
                  ? 'bg-red-700 hover:bg-red-600 text-white'
                  : 'bg-green-700 hover:bg-green-600 text-white'
              }`}
            >
              {delta > 0 ? `+${delta}` : delta}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function CharacterCard({
  character,
  isSelected,
  isHpHidden,
  onSelect,
  onInspect,
  onUpdate,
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

  const { handlers: longPressHandlers, consumeLongPressClick } = useLongPress(
    () => onInspect(character.id),
  );

  const handleCardClick = (e: MouseEvent<HTMLDivElement>) => {
    if (editingName) return;
    if (consumeLongPressClick()) return;
    // Don't toggle selection off on the 2nd click of a double-click
    if (e.detail >= 2) return;
    onSelect(character.id, e.shiftKey);
  };

  const handleCardDoubleClick = (e: MouseEvent<HTMLDivElement>) => {
    if (editingName) return;
    e.stopPropagation();
    onInspect(character.id);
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
      className={`w-full sm:w-44 ${isDragging ? 'opacity-50 z-30' : ''}`}
    >
      {/* DESKTOP CARD VIEW (sm+) */}
      <div
        {...listeners}
        onClick={handleCardClick}
        onDoubleClick={handleCardDoubleClick}
        className={`hidden sm:flex relative rounded-xl w-44 min-h-64 shadow-lg flex-col justify-between p-2.5 text-white cursor-grab active:cursor-grabbing transition-all overflow-hidden ${
          character.bgColor
        } ${isSelected ? 'card-highlighted z-10' : 'hover:-translate-y-1'}`}
      >
        {/* Lazy portrait background */}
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

        {hasLoadedImage && (
          <div className="absolute inset-0 bg-black/40 pointer-events-none" />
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
              onDoubleClick={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
              className="w-full font-bold text-base text-center bg-black/50 rounded px-1 py-0.5 outline-none ring-1 ring-white/80 select-text"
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
              onDoubleClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  setEditingName(true);
                }
              }}
              className="font-bold text-lg p-1 text-center text-readable break-words w-full cursor-text rounded hover:bg-black/20 leading-tight"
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
                    showQuickSteps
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
                  <span className="text-base font-semibold text-red-200 bg-black/45 px-2 py-0.5 rounded text-readable">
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

        {/* Subtle indicator dot when stat block or GM notes exist */}
        {hasNotesOrStatBlock && (
          <span
            title="Double-click to view stat block & notes"
            className="absolute bottom-2 right-2 z-20 w-2.5 h-2.5 rounded-full bg-white/85 ring-2 ring-black/30 pointer-events-none"
          />
        )}
      </div>

      {/* MOBILE COMPACT ROW VIEW (< sm) */}
      <div
        {...longPressHandlers}
        onClick={handleCardClick}
        onDoubleClick={handleCardDoubleClick}
        className={`flex sm:hidden relative rounded-xl p-2.5 text-white shadow-md items-center gap-2.5 overflow-hidden transition-all active:brightness-95 ${
          character.bgColor
        } ${isSelected ? 'ring-4 ring-blue-500 scale-[1.01]' : ''}`}
      >
        {/* Dedicated touch drag handle so normal scrolling never triggers drags */}
        <button
          type="button"
          aria-label={`Drag to reorder ${character.name || 'character'}`}
          {...listeners}
          onClick={(e) => e.stopPropagation()}
          className="touch-none flex items-center justify-center w-8 h-11 -ml-1 rounded-lg text-white/75 hover:text-white hover:bg-black/20 flex-shrink-0 cursor-grab active:cursor-grabbing"
        >
          <GripVertical className="w-5 h-5" />
        </button>

        {/* Portrait thumbnail */}
        <SmartPortrait
          imageKey={character.bgImageKey}
          alt={character.name || 'Character portrait'}
          optimizeWidth={96}
          className="w-11 h-11 rounded-lg flex-shrink-0 bg-black/25 border border-white/25"
          fallback={
            <div className="w-full h-full flex items-center justify-center text-white text-xs font-bold">
              {character.name.slice(0, 2).toUpperCase() || '?'}
            </div>
          }
        />

        {/* Name & Statuses */}
        <div className="min-w-0 flex-1">
          <div className="font-bold text-sm text-readable truncate">
            {character.name || <span className="text-white/70">Unnamed</span>}
          </div>
          <div className="flex items-center gap-1 flex-wrap mt-0.5">
            {character.ac !== undefined && (
              <span className="text-[11px] font-semibold bg-black/30 px-1.5 py-0.5 rounded">
                AC {character.ac}
              </span>
            )}
            {character.statuses.map((symbol) => (
              <span
                key={symbol}
                className="text-sm bg-black/30 px-1 rounded leading-snug"
              >
                {symbol}
              </span>
            ))}
          </div>
        </div>

        {/* Right: HP + Init compact pills */}
        <div
          className="flex items-center gap-2 flex-shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          {!isHpHidden ? (
            <div className="flex flex-col items-center bg-black/30 rounded-lg px-2 py-1 min-w-[66px]">
              <span className="text-[9px] uppercase font-bold text-white/75">HP</span>
              <div className="flex items-baseline text-sm font-mono font-bold">
                <InlineEditableNumber
                  value={character.hp}
                  ariaLabel={`Mobile HP for ${character.name || 'character'}`}
                  className="text-sm font-mono"
                  showQuickSteps
                  onCommit={(hp) => onUpdate(character.id, { hp })}
                />
                <span className="text-white/70">/</span>
                <span className="text-xs text-white/85">{character.totalHp}</span>
              </div>
            </div>
          ) : (
            damageTaken > 0 && (
              <span className="text-xs font-bold bg-red-900/75 text-red-100 px-2 py-1 rounded-lg">
                -{damageTaken}
              </span>
            )
          )}

          <div className="flex flex-col items-center bg-black/30 rounded-lg px-2 py-1 min-w-[44px]">
            <span className="text-[9px] uppercase font-bold text-white/75">Init</span>
            <InlineEditableNumber
              value={character.initiative}
              ariaLabel={`Mobile Initiative for ${character.name || 'character'}`}
              className="text-sm font-mono font-bold"
              onCommit={(initiative) => onUpdate(character.id, { initiative })}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
