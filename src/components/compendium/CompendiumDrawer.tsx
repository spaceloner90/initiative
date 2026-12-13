import { useDraggable, useDroppable } from '@dnd-kit/core';
import { useVirtualizer } from '@tanstack/react-virtual';
import { Plus } from 'lucide-react';
import { useMemo, useRef } from 'react';
import { matchesChallengeFilter } from '../../domain/challenge';
import type { CharacterData } from '../../domain/types';
import { useResolvedImage } from '../../hooks/useResolvedImage';
import { useTrackerStore } from '../../state/useTrackerStore';
import { getGameSystem } from '../../systems/registry';

function CompendiumRow({
  character,
  isSelected,
  onSelect,
  onAddToEncounter,
  onOpenNotes,
  onContextMenu,
}: {
  character: CharacterData;
  isSelected: boolean;
  onSelect: (id: string, shiftKey: boolean) => void;
  onAddToEncounter: (id: string) => void;
  onOpenNotes: (id: string) => void;
  onContextMenu: (id: string, x: number, y: number) => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `comp-${character.id}`,
    data: { type: 'compendium-character', characterId: character.id },
  });

  const resolvedImg = useResolvedImage(character.bgImageKey);
  const systemPlugin = getGameSystem(character.system);

  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      onClick={(e) => onSelect(character.id, e.shiftKey)}
      onDoubleClick={() => onAddToEncounter(character.id)}
      onContextMenu={(e) => {
        e.preventDefault();
        onContextMenu(character.id, e.clientX, e.clientY);
      }}
      className={`group flex items-center gap-2.5 p-2 rounded-lg border cursor-grab active:cursor-grabbing transition-all select-none ${
        isSelected
          ? 'bg-blue-50 border-blue-500 ring-2 ring-blue-400/50 shadow-sm'
          : 'bg-white border-gray-200 hover:border-gray-300 hover:bg-gray-50'
      } ${isDragging ? 'opacity-50' : ''}`}
    >
      {/* Thumbnail / Color badge */}
      <div
        className={`w-10 h-10 rounded-md flex-shrink-0 bg-cover bg-center flex items-center justify-center text-white text-xs font-bold shadow-inner ${character.bgColor}`}
        style={resolvedImg ? { backgroundImage: `url("${resolvedImg}")` } : undefined}
      >
        {!resolvedImg && (character.name.slice(0, 2).toUpperCase() || '?')}
      </div>

      {/* Meta */}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="font-semibold text-sm text-gray-900 truncate">
            {character.name || 'Unnamed'}
          </span>
          <span
            className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase flex-shrink-0 ${systemPlugin.badgeClass}`}
          >
            {systemPlugin.label}
          </span>
        </div>
        <div className="text-xs text-gray-600 flex items-center gap-2 mt-0.5">
          <span>HP {character.totalHp}</span>
          {character.ac !== undefined && <span>AC {character.ac}</span>}
          {character.challenge.label && (
            <span>
              {systemPlugin.challengePrefix} {character.challenge.label}
            </span>
          )}
          <span>
            Init {character.initiativeBonus >= 0 ? `+${character.initiativeBonus}` : character.initiativeBonus}
          </span>
        </div>
      </div>

      {/* Quick actions */}
      <div className="flex items-center gap-1 flex-shrink-0">
        {(character.statBlock || character.notes) && (
          <button
            type="button"
            title="View Stat Block / Notes"
            onClick={(e) => {
              e.stopPropagation();
              onOpenNotes(character.id);
            }}
            onPointerDown={(e) => e.stopPropagation()}
            className="p-1 text-sm rounded hover:bg-gray-200 cursor-pointer"
          >
            📝
          </button>
        )}
        <button
          type="button"
          title="Add to Initiative Shelf"
          aria-label={`Add ${character.name} to initiative`}
          onClick={(e) => {
            e.stopPropagation();
            onAddToEncounter(character.id);
          }}
          onPointerDown={(e) => e.stopPropagation()}
          className="p-1 rounded bg-green-600 hover:bg-green-700 text-white transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

export function CompendiumDrawer() {
  const isOpen = useTrackerStore((s) => s.isCompendiumOpen);
  const toggleCompendium = useTrackerStore((s) => s.toggleCompendium);
  const compendiumOrder = useTrackerStore((s) => s.compendiumOrder);
  const characters = useTrackerStore((s) => s.characters);
  const selectedIds = useTrackerStore((s) => s.selectedIds);
  const selectedZone = useTrackerStore((s) => s.selectedZone);
  const search = useTrackerStore((s) => s.compendiumSearch);
  const minChallenge = useTrackerStore((s) => s.minChallenge);
  const maxChallenge = useTrackerStore((s) => s.maxChallenge);
  const availablePacks = useTrackerStore((s) => s.availablePacks);
  const isLoadingPack = useTrackerStore((s) => s.isLoadingPack);

  const setSearch = useTrackerStore((s) => s.setCompendiumSearch);
  const setMinChallenge = useTrackerStore((s) => s.setMinChallenge);
  const setMaxChallenge = useTrackerStore((s) => s.setMaxChallenge);
  const selectCard = useTrackerStore((s) => s.selectCard);
  const copyCompendiumToShelf = useTrackerStore((s) => s.copyCompendiumToShelf);
  const loadCompendiumPack = useTrackerStore((s) => s.loadCompendiumPack);
  const setActiveModal = useTrackerStore((s) => s.setActiveModal);
  const setContextMenu = useTrackerStore((s) => s.setContextMenu);

  const { setNodeRef: setDropRef, isOver } = useDroppable({
    id: 'compendium-dropzone',
  });

  const scrollParentRef = useRef<HTMLDivElement | null>(null);

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();
    const list: CharacterData[] = [];
    for (const id of compendiumOrder) {
      const char = characters[id];
      if (!char) continue;
      if (query && !char.name.toLowerCase().includes(query)) continue;
      if (!matchesChallengeFilter(char.challenge, minChallenge, maxChallenge)) continue;
      list.push(char);
    }
    return list;
  }, [compendiumOrder, characters, search, minChallenge, maxChallenge]);

  const virtualizer = useVirtualizer({
    count: filteredItems.length,
    getScrollElement: () => scrollParentRef.current,
    estimateSize: () => 68,
    overscan: 8,
  });

  return (
    <aside
      aria-label="Compendium Drawer"
      className={`fixed top-0 bottom-0 z-40 flex items-center transition-[right] duration-300 ease-in-out ${
        isOpen ? 'right-0' : '-right-[320px]'
      }`}
    >
      {/* Vertical Drawer Handle */}
      <button
        type="button"
        onClick={toggleCompendium}
        aria-expanded={isOpen}
        className="w-10 h-40 bg-gray-700 hover:bg-gray-800 rounded-l-2xl flex items-center justify-center shadow-lg cursor-pointer transition-colors"
      >
        <span className="[writing-mode:vertical-rl] rotate-180 text-white font-bold uppercase tracking-widest text-sm">
          Compendium
        </span>
      </button>

      {/* Drawer Content */}
      <div
        ref={setDropRef}
        className={`w-[320px] h-full bg-gray-100 border-l flex flex-col shadow-2xl ${
          isOver ? 'border-blue-500 bg-blue-50/40' : 'border-gray-300'
        }`}
      >
        {/* Filters */}
        <div className="p-3 bg-white border-b border-gray-200 space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-gray-800">
              Compendium ({filteredItems.length}
              {filteredItems.length !== compendiumOrder.length
                ? ` / ${compendiumOrder.length}`
                : ''}
              )
            </h2>
            {(search || minChallenge || maxChallenge) && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setMinChallenge('');
                  setMaxChallenge('');
                }}
                className="text-xs text-blue-600 hover:underline cursor-pointer"
              >
                Clear filters
              </button>
            )}
          </div>

          <input
            type="text"
            aria-label="Search compendium"
            placeholder="Search monsters..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full px-2.5 py-1.5 text-sm rounded-md border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />

          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              aria-label="Min CR or Level"
              placeholder="Min CR/Lvl (e.g. 1/4)"
              value={minChallenge}
              onChange={(e) => setMinChallenge(e.target.value)}
              className="px-2 py-1 text-xs rounded-md border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <input
              type="text"
              aria-label="Max CR or Level"
              placeholder="Max CR/Lvl (e.g. 5)"
              value={maxChallenge}
              onChange={(e) => setMaxChallenge(e.target.value)}
              className="px-2 py-1 text-xs rounded-md border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Virtualized Monster List */}
        <div
          ref={scrollParentRef}
          className="flex-1 overflow-y-auto p-2"
          data-testid="compendium-list"
        >
          {filteredItems.length === 0 ? (
            <div className="text-center text-xs text-gray-500 py-8 px-4">
              {compendiumOrder.length === 0
                ? 'Compendium is empty. Load a pack below or drag a card here.'
                : 'No monsters match the current search/CR filter.'}
            </div>
          ) : (
            <div
              style={{
                height: `${virtualizer.getTotalSize()}px`,
                width: '100%',
                position: 'relative',
              }}
            >
              {virtualizer.getVirtualItems().map((vRow) => {
                const char = filteredItems[vRow.index];
                const isSelected =
                  selectedZone === 'compendium' && selectedIds.includes(char.id);
                return (
                  <div
                    key={char.id}
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      transform: `translateY(${vRow.start}px)`,
                      paddingBottom: '6px',
                    }}
                  >
                    <CompendiumRow
                      character={char}
                      isSelected={isSelected}
                      onSelect={(id, shift) => selectCard(id, 'compendium', shift)}
                      onAddToEncounter={(id) => copyCompendiumToShelf(id)}
                      onOpenNotes={(id) => {
                        selectCard(id, 'compendium', false);
                        setActiveModal('notes');
                      }}
                      onContextMenu={(id, x, y) => {
                        if (!selectedIds.includes(id)) {
                          selectCard(id, 'compendium', false);
                        }
                        setContextMenu({ x, y });
                      }}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Pack Loaders & JSON Import/Export */}
        <div className="p-2.5 border-t border-gray-300 bg-white space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {availablePacks.map((pack) => (
              <button
                key={pack.id}
                type="button"
                disabled={isLoadingPack}
                onClick={() => void loadCompendiumPack(pack)}
                className={`flex-1 min-w-[85px] text-xs font-bold text-white py-2 px-2.5 rounded-md transition-colors cursor-pointer disabled:opacity-50 ${
                  pack.system === 'dnd5e'
                    ? 'bg-blue-700 hover:bg-blue-800'
                    : pack.system === 'pf2e'
                      ? 'bg-purple-700 hover:bg-purple-800'
                      : 'bg-slate-600 hover:bg-slate-700'
                }`}
              >
                {pack.shortLabel} ({pack.count})
              </button>
            ))}
            <button
              type="button"
              onClick={() => setActiveModal('compendiumData')}
              className="flex-1 min-w-[85px] text-xs font-bold bg-gray-600 hover:bg-gray-700 text-white py-2 px-2.5 rounded-md transition-colors cursor-pointer"
            >
              Manage Data
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
