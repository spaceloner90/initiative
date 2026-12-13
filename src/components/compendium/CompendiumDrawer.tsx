import { useDraggable, useDroppable } from '@dnd-kit/core';
import { useVirtualizer } from '@tanstack/react-virtual';
import { BookmarkPlus, Download, Loader2, Lock, Plus } from 'lucide-react';
import { useMemo, useRef } from 'react';
import { matchesChallengeFilter } from '../../domain/challenge';
import type { CharacterData } from '../../domain/types';
import { useResolvedImage } from '../../hooks/useResolvedImage';
import {
  useTrackerStore,
  type CompendiumSort,
} from '../../state/useTrackerStore';
import { getGameSystem } from '../../systems/registry';

interface DisplayItem {
  entry: CharacterData;
  sourceId: string; // 'library' or pack.id
  sourceLabel: string;
  isReadOnly: boolean;
}

function CompendiumRow({
  item,
  isSelected,
  showSourceBadge,
  onSelect,
  onAddToShelf,
  onCopyToLibrary,
  onOpenNotes,
  onContextMenu,
}: {
  item: DisplayItem;
  isSelected: boolean;
  showSourceBadge: boolean;
  onSelect: (id: string, shiftKey: boolean) => void;
  onAddToShelf: (entry: CharacterData) => void;
  onCopyToLibrary: (entry: CharacterData) => void;
  onOpenNotes: (item: DisplayItem) => void;
  onContextMenu: (id: string, x: number, y: number) => void;
}) {
  const { entry, isReadOnly, sourceLabel } = item;

  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: isReadOnly ? `ref-drag-${entry.id}` : `comp-${entry.id}`,
    data: isReadOnly
      ? { type: 'reference-character', entry }
      : { type: 'compendium-character', characterId: entry.id },
  });

  const resolvedImg = useResolvedImage(entry.bgImageKey);
  const systemPlugin = getGameSystem(entry.system);

  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      onClick={(e) => {
        if (!isReadOnly) onSelect(entry.id, e.shiftKey);
      }}
      onDoubleClick={() => onAddToShelf(entry)}
      onContextMenu={(e) => {
        if (isReadOnly) return;
        e.preventDefault();
        onContextMenu(entry.id, e.clientX, e.clientY);
      }}
      className={`group flex items-center gap-2 p-2 rounded-lg border cursor-grab active:cursor-grabbing transition-all select-none ${
        isSelected
          ? 'bg-blue-50 border-blue-500 ring-2 ring-blue-400/50 shadow-sm'
          : 'bg-white border-gray-200 hover:border-gray-300 hover:bg-gray-50'
      } ${isDragging ? 'opacity-50' : ''}`}
    >
      {/* Thumbnail / Color badge */}
      <div
        className={`w-9 h-9 rounded-md flex-shrink-0 bg-cover bg-center flex items-center justify-center text-white text-xs font-bold shadow-inner ${entry.bgColor}`}
        style={resolvedImg ? { backgroundImage: `url("${resolvedImg}")` } : undefined}
      >
        {!resolvedImg && (entry.name.slice(0, 2).toUpperCase() || '?')}
      </div>

      {/* Meta */}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1">
          <span className="font-semibold text-sm text-gray-900 truncate">
            {entry.name || 'Unnamed'}
          </span>
          <span
            className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase flex-shrink-0 ${systemPlugin.badgeClass}`}
          >
            {systemPlugin.label}
          </span>
        </div>
        <div className="text-[11px] text-gray-600 flex items-center gap-1.5 mt-0.5 flex-wrap">
          <span>HP {entry.totalHp}</span>
          {entry.ac !== undefined && <span>AC {entry.ac}</span>}
          {entry.challenge.label && (
            <span>
              {systemPlugin.challengePrefix} {entry.challenge.label}
            </span>
          )}
          <span>
            Init{' '}
            {entry.initiativeBonus >= 0
              ? `+${entry.initiativeBonus}`
              : entry.initiativeBonus}
          </span>
          {showSourceBadge && (
            <span className="text-[10px] px-1.5 py-0.2 rounded bg-gray-200 text-gray-700 font-medium">
              {sourceLabel}
            </span>
          )}
        </div>
      </div>

      {/* Quick actions */}
      <div className="flex items-center gap-1 flex-shrink-0">
        {(entry.statBlock || entry.notes) && (
          <button
            type="button"
            title="View Stat Block / Notes"
            aria-label={`View stat block for ${entry.name}`}
            onClick={(e) => {
              e.stopPropagation();
              onOpenNotes(item);
            }}
            onPointerDown={(e) => e.stopPropagation()}
            className="p-1 text-sm rounded hover:bg-gray-200 cursor-pointer"
          >
            📝
          </button>
        )}
        {isReadOnly && (
          <button
            type="button"
            title="Save copy to My Library"
            aria-label={`Save ${entry.name} to My Library`}
            onClick={(e) => {
              e.stopPropagation();
              onCopyToLibrary(entry);
            }}
            onPointerDown={(e) => e.stopPropagation()}
            className="p-1 rounded text-indigo-600 hover:bg-indigo-100 transition-colors cursor-pointer"
          >
            <BookmarkPlus className="w-4 h-4" />
          </button>
        )}
        <button
          type="button"
          title="Add to Initiative Shelf"
          aria-label={`Add ${entry.name} to initiative`}
          onClick={(e) => {
            e.stopPropagation();
            onAddToShelf(entry);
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

function sortItems(items: DisplayItem[], sort: CompendiumSort): DisplayItem[] {
  if (sort === 'name') {
    return [...items].sort((a, b) => a.entry.name.localeCompare(b.entry.name));
  }
  const dir = sort === 'cr-asc' ? 1 : -1;
  return [...items].sort((a, b) => {
    const aNum = Number.isNaN(a.entry.challenge.numeric)
      ? -999
      : a.entry.challenge.numeric;
    const bNum = Number.isNaN(b.entry.challenge.numeric)
      ? -999
      : b.entry.challenge.numeric;
    if (aNum !== bNum) return (aNum - bNum) * dir;
    return a.entry.name.localeCompare(b.entry.name);
  });
}

export function CompendiumDrawer() {
  const isOpen = useTrackerStore((s) => s.isCompendiumOpen);
  const toggleCompendium = useTrackerStore((s) => s.toggleCompendium);
  const compendiumOrder = useTrackerStore((s) => s.compendiumOrder);
  const characters = useTrackerStore((s) => s.characters);
  const selectedIds = useTrackerStore((s) => s.selectedIds);
  const selectedZone = useTrackerStore((s) => s.selectedZone);

  const activeTab = useTrackerStore((s) => s.activeCompendiumTab);
  const search = useTrackerStore((s) => s.compendiumSearch);
  const searchScope = useTrackerStore((s) => s.compendiumSearchScope);
  const sort = useTrackerStore((s) => s.compendiumSort);
  const minChallenge = useTrackerStore((s) => s.minChallenge);
  const maxChallenge = useTrackerStore((s) => s.maxChallenge);
  const availablePacks = useTrackerStore((s) => s.availablePacks);
  const referencePacks = useTrackerStore((s) => s.referencePacks);
  const loadingPackIds = useTrackerStore((s) => s.loadingPackIds);

  const setActiveTab = useTrackerStore((s) => s.setActiveCompendiumTab);
  const setSearch = useTrackerStore((s) => s.setCompendiumSearch);
  const setSearchScope = useTrackerStore((s) => s.setCompendiumSearchScope);
  const setSort = useTrackerStore((s) => s.setCompendiumSort);
  const setMinChallenge = useTrackerStore((s) => s.setMinChallenge);
  const setMaxChallenge = useTrackerStore((s) => s.setMaxChallenge);
  const selectCard = useTrackerStore((s) => s.selectCard);
  const spawnEntryToShelf = useTrackerStore((s) => s.spawnEntryToShelf);
  const copyEntryToLibrary = useTrackerStore((s) => s.copyEntryToLibrary);
  const importReferencePackToLibrary = useTrackerStore(
    (s) => s.importReferencePackToLibrary,
  );
  const openReferencePreview = useTrackerStore((s) => s.openReferencePreview);
  const setActiveModal = useTrackerStore((s) => s.setActiveModal);
  const setContextMenu = useTrackerStore((s) => s.setContextMenu);

  const { setNodeRef: setDropRef, isOver } = useDroppable({
    id: 'compendium-dropzone',
  });

  const { setNodeRef: setLibraryTabDropRef, isOver: isOverLibraryTab } = useDroppable({
    id: 'my-library-tab-dropzone',
  });

  const scrollParentRef = useRef<HTMLDivElement | null>(null);

  const activePackMeta = useMemo(
    () => availablePacks.find((p) => p.id === activeTab) ?? null,
    [availablePacks, activeTab],
  );

  const isAnyLoading =
    searchScope === 'all'
      ? Object.keys(loadingPackIds).length > 0
      : Boolean(loadingPackIds[activeTab]);

  const { totalUnfiltered, filteredItems } = useMemo(() => {
    const sourceItems: DisplayItem[] = [];

    const pushLibrary = () => {
      for (const id of compendiumOrder) {
        const char = characters[id];
        if (!char) continue;
        sourceItems.push({
          entry: char,
          sourceId: 'library',
          sourceLabel: 'My Library',
          isReadOnly: false,
        });
      }
    };

    const pushPack = (packId: string) => {
      const entries = referencePacks[packId];
      if (!entries) return;
      const meta = availablePacks.find((p) => p.id === packId);
      const label = meta?.shortLabel ?? packId;
      for (const entry of entries) {
        sourceItems.push({
          entry,
          sourceId: packId,
          sourceLabel: label,
          isReadOnly: true,
        });
      }
    };

    if (searchScope === 'all') {
      pushLibrary();
      for (const pack of availablePacks) {
        pushPack(pack.id);
      }
    } else if (activeTab === 'library') {
      pushLibrary();
    } else {
      pushPack(activeTab);
    }

    const query = search.trim().toLowerCase();
    const matched = sourceItems.filter(({ entry }) => {
      if (query && !entry.name.toLowerCase().includes(query)) return false;
      if (!matchesChallengeFilter(entry.challenge, minChallenge, maxChallenge)) {
        return false;
      }
      return true;
    });

    return {
      totalUnfiltered: sourceItems.length,
      filteredItems: sortItems(matched, sort),
    };
  }, [
    searchScope,
    activeTab,
    compendiumOrder,
    characters,
    referencePacks,
    availablePacks,
    search,
    minChallenge,
    maxChallenge,
    sort,
  ]);

  const virtualizer = useVirtualizer({
    count: filteredItems.length,
    getScrollElement: () => scrollParentRef.current,
    estimateSize: () => 68,
    overscan: 8,
  });

  const handleOpenNotes = (item: DisplayItem) => {
    if (item.isReadOnly) {
      openReferencePreview(item.entry, item.sourceLabel);
    } else {
      selectCard(item.entry.id, 'compendium', false);
      setActiveModal('notes');
    }
  };

  return (
    <aside
      aria-label="Compendium Drawer"
      className={`fixed top-0 bottom-0 z-40 flex items-center transition-[right] duration-300 ease-in-out ${
        isOpen ? 'right-0' : '-right-[340px]'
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
        className={`w-[340px] h-full bg-gray-100 border-l flex flex-col shadow-2xl ${
          isOver ? 'border-blue-500 bg-blue-50/40' : 'border-gray-300'
        }`}
      >
        {/* Source Tabs */}
        <div
          role="tablist"
          aria-label="Compendium sources"
          className="flex items-center gap-1 p-2 pb-1.5 bg-gray-200 border-b border-gray-300 overflow-x-auto"
        >
          <button
            ref={setLibraryTabDropRef}
            type="button"
            role="tab"
            aria-selected={searchScope === 'tab' && activeTab === 'library'}
            onClick={() => {
              setSearchScope('tab');
              setActiveTab('library');
            }}
            className={`px-2.5 py-1.5 rounded-md text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
              isOverLibraryTab
                ? 'bg-indigo-600 text-white ring-2 ring-indigo-300 shadow-sm'
                : searchScope === 'tab' && activeTab === 'library'
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'text-gray-700 hover:bg-gray-300/70'
            }`}
          >
            My Library ({compendiumOrder.length})
          </button>

          {availablePacks.map((pack) => {
            const isSelected = searchScope === 'tab' && activeTab === pack.id;
            return (
              <button
                key={pack.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => {
                  setSearchScope('tab');
                  setActiveTab(pack.id);
                }}
                className={`px-2.5 py-1.5 rounded-md text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  isSelected
                    ? pack.system === 'dnd5e'
                      ? 'bg-blue-700 text-white shadow-sm'
                      : 'bg-purple-700 text-white shadow-sm'
                    : 'text-gray-700 hover:bg-gray-300/70'
                }`}
              >
                {pack.shortLabel} ({pack.count})
              </button>
            );
          })}
        </div>

        {/* Search, Scope Toggle & Filters */}
        <div className="p-2.5 bg-white border-b border-gray-200 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <h2 className="text-xs font-bold text-gray-700 truncate">
                {searchScope === 'all'
                  ? 'All Sources'
                  : activePackMeta
                    ? activePackMeta.name
                    : 'My Library'}{' '}
                ({filteredItems.length}
                {filteredItems.length !== totalUnfiltered
                  ? ` / ${totalUnfiltered}`
                  : ''}
                )
              </h2>
              {isAnyLoading && (
                <Loader2 className="w-3.5 h-3.5 text-indigo-600 animate-spin flex-shrink-0" />
              )}
            </div>

            {/* Scope Toggle: Current Tab vs All Sources */}
            <div
              className="inline-flex rounded-md bg-gray-100 p-0.5 border border-gray-200 flex-shrink-0"
              role="group"
              aria-label="Search scope"
            >
              <button
                type="button"
                onClick={() => setSearchScope('tab')}
                className={`px-2 py-0.5 text-[11px] font-semibold rounded cursor-pointer transition-colors ${
                  searchScope === 'tab'
                    ? 'bg-white text-gray-900 shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                This Tab
              </button>
              <button
                type="button"
                onClick={() => setSearchScope('all')}
                className={`px-2 py-0.5 text-[11px] font-semibold rounded cursor-pointer transition-colors ${
                  searchScope === 'all'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                All Sources
              </button>
            </div>
          </div>

          <input
            type="text"
            aria-label="Search compendium"
            placeholder={
              searchScope === 'all'
                ? 'Search across My Library & all packs...'
                : 'Search current tab...'
            }
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full px-2.5 py-1.5 text-sm rounded-md border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />

          <div className="grid grid-cols-3 gap-1.5">
            <input
              type="text"
              aria-label="Min CR or Level"
              placeholder="Min CR/Lvl"
              value={minChallenge}
              onChange={(e) => setMinChallenge(e.target.value)}
              className="px-2 py-1 text-xs rounded-md border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <input
              type="text"
              aria-label="Max CR or Level"
              placeholder="Max CR/Lvl"
              value={maxChallenge}
              onChange={(e) => setMaxChallenge(e.target.value)}
              className="px-2 py-1 text-xs rounded-md border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <select
              aria-label="Sort compendium"
              value={sort}
              onChange={(e) => setSort(e.target.value as CompendiumSort)}
              className="px-1.5 py-1 text-xs rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="name">Name A–Z</option>
              <option value="cr-asc">CR/Lvl ↑</option>
              <option value="cr-desc">CR/Lvl ↓</option>
            </select>
          </div>
        </div>

        {/* Virtualized Monster List */}
        <div
          ref={scrollParentRef}
          className="flex-1 overflow-y-auto p-2"
          data-testid="compendium-list"
        >
          {isAnyLoading && filteredItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 text-xs text-gray-500 py-12">
              <Loader2 className="w-6 h-6 text-indigo-600 animate-spin" />
              <span>Loading reference pack...</span>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="text-center text-xs text-gray-500 py-8 px-4">
              {totalUnfiltered === 0 && activeTab === 'library'
                ? 'My Library is empty. Switch to a reference tab to drag or save monsters, or drag a card from the shelf here.'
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
                const item = filteredItems[vRow.index];
                const isSelected =
                  !item.isReadOnly &&
                  selectedZone === 'compendium' &&
                  selectedIds.includes(item.entry.id);
                return (
                  <div
                    key={`${item.sourceId}-${item.entry.id}`}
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
                      item={item}
                      isSelected={isSelected}
                      showSourceBadge={searchScope === 'all'}
                      onSelect={(id, shift) => selectCard(id, 'compendium', shift)}
                      onAddToShelf={(entry) => spawnEntryToShelf(entry)}
                      onCopyToLibrary={(entry) => copyEntryToLibrary(entry)}
                      onOpenNotes={handleOpenNotes}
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

        {/* Contextual Footer */}
        <div className="p-2.5 border-t border-gray-300 bg-white">
          {searchScope === 'tab' && activePackMeta ? (
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] text-gray-500">
                <Lock className="w-3.5 h-3.5" />
                Read-only pack
              </span>
              <button
                type="button"
                disabled={Boolean(loadingPackIds[activePackMeta.id])}
                onClick={() => void importReferencePackToLibrary(activePackMeta.id)}
                className="inline-flex items-center gap-1.5 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white py-1.5 px-3 rounded-md transition-colors cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                Import All to My Library
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setActiveModal('compendiumData')}
              className="w-full text-xs font-bold bg-gray-600 hover:bg-gray-700 text-white py-2 px-3 rounded-md transition-colors cursor-pointer"
            >
              Manage My Library Data (JSON)
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
