import { useVirtualizer } from '@tanstack/react-virtual';
import { BookmarkPlus, Download, Loader2, Lock, Plus, X } from 'lucide-react';
import { useMemo, useRef } from 'react';
import { matchesChallengeFilter } from '../../domain/challenge';
import type { CharacterData } from '../../domain/types';
import {
  useTrackerStore,
  type CompendiumSort,
} from '../../state/useTrackerStore';
import { getGameSystem } from '../../systems/registry';
import { SmartPortrait } from '../common/SmartPortrait';

interface DisplayItem {
  entry: CharacterData;
  sourceId: string; // 'library' or pack.id
  sourceLabel: string;
  isReadOnly: boolean;
}

function CompendiumRow({
  item,
  isSelected,
  isScrolling,
  showSourceBadge,
  onSelect,
  onInspect,
  onAddToShelf,
  onCopyToLibrary,
  onContextMenu,
}: {
  item: DisplayItem;
  isSelected: boolean;
  isScrolling: boolean;
  showSourceBadge: boolean;
  onSelect: (item: DisplayItem, shiftKey: boolean) => void;
  onInspect: (item: DisplayItem) => void;
  onAddToShelf: (entry: CharacterData) => void;
  onCopyToLibrary: (entry: CharacterData) => void;
  onContextMenu: (id: string, x: number, y: number) => void;
}) {
  const { entry, isReadOnly, sourceLabel } = item;
  const systemPlugin = getGameSystem(entry.system);

  return (
    <div
      onClick={(e) => {
        if (e.detail >= 2) return;
        onSelect(item, e.shiftKey);
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        onInspect(item);
      }}
      onContextMenu={(e) => {
        if (isReadOnly) return;
        e.preventDefault();
        onContextMenu(entry.id, e.clientX, e.clientY);
      }}
      className={`group flex items-center gap-2.5 p-2 rounded-lg border cursor-pointer transition-colors select-none min-h-[58px] ${
        isSelected
          ? 'bg-blue-50 border-blue-500 ring-2 ring-blue-400/50 shadow-sm text-gray-900'
          : 't-row-surface bg-white border-gray-200 hover:border-gray-300 hover:bg-gray-50'
      }`}
    >
      {/* Lazy, scroll-guarded, cached portrait thumbnail */}
      <SmartPortrait
        imageKey={entry.bgImageKey}
        alt={entry.name || 'Monster portrait'}
        optimizeWidth={96}
        deferLoad={isScrolling}
        className={`w-10 h-10 rounded-md flex-shrink-0 shadow-inner ${entry.bgColor}`}
        fallback={
          <div className="w-full h-full flex items-center justify-center text-white text-xs font-bold">
            {entry.name.slice(0, 2).toUpperCase() || '?'}
          </div>
        }
      />

      {/* Meta */}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1">
          <span className="font-semibold text-sm truncate">
            {entry.name || 'Unnamed'}
          </span>
          <span
            className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase flex-shrink-0 ${systemPlugin.badgeClass}`}
          >
            {systemPlugin.label}
          </span>
        </div>
        <div className="text-[11px] opacity-75 flex items-center gap-1.5 mt-0.5 flex-wrap">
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

      {/* Quick actions (touch-friendly targets) */}
      <div className="flex items-center gap-1 flex-shrink-0">
        {isReadOnly && (
          <button
            type="button"
            title="Save copy to My Library"
            aria-label={`Save ${entry.name} to My Library`}
            onClick={(e) => {
              e.stopPropagation();
              onCopyToLibrary(entry);
            }}
            onDoubleClick={(e) => e.stopPropagation()}
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-indigo-600 hover:bg-indigo-100 transition-colors cursor-pointer"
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
          onDoubleClick={(e) => e.stopPropagation()}
          className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-green-600 hover:bg-green-700 text-white transition-colors cursor-pointer"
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
  const mobileActiveTab = useTrackerStore((s) => s.mobileActiveTab);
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
  const selectReferenceCard = useTrackerStore((s) => s.selectReferenceCard);
  const setSelection = useTrackerStore((s) => s.setSelection);
  const openInspector = useTrackerStore((s) => s.openInspector);
  const spawnEntryToShelf = useTrackerStore((s) => s.spawnEntryToShelf);
  const copyEntryToLibrary = useTrackerStore((s) => s.copyEntryToLibrary);
  const importReferencePackToLibrary = useTrackerStore(
    (s) => s.importReferencePackToLibrary,
  );
  const openReferencePreview = useTrackerStore((s) => s.openReferencePreview);
  const setActiveModal = useTrackerStore((s) => s.setActiveModal);
  const setContextMenu = useTrackerStore((s) => s.setContextMenu);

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
    overscan: 2,
  });

  const handleSelectItem = (item: DisplayItem, shiftKey: boolean) => {
    if (item.isReadOnly) {
      selectReferenceCard(item.entry, item.sourceLabel, shiftKey);
    } else {
      selectCard(item.entry.id, 'compendium', shiftKey);
    }
  };

  const handleInspectItem = (item: DisplayItem) => {
    if (item.isReadOnly) {
      openReferencePreview(item.entry, item.sourceLabel);
    } else {
      setSelection([item.entry.id], 'compendium');
      openInspector();
    }
  };

  const containerVisibilityClass = `${mobileActiveTab === 'compendium' ? 'flex' : 'hidden'} ${
    isOpen ? 'lg:flex' : 'lg:hidden'
  }`;

  return (
    <aside
      aria-label="Compendium Drawer"
      className={`${containerVisibilityClass} t-panel flex-col w-full lg:w-[340px] flex-shrink-0 h-full lg:border-l shadow-lg z-20 overflow-hidden pb-16 lg:pb-0 transition-colors`}
    >
      {/* Source Tabs */}
      <div className="t-panel-muted flex items-center justify-between border-b pr-1.5">
        <div
          role="tablist"
          aria-label="Compendium sources"
          className="flex items-center gap-1 p-2 pb-1.5 overflow-x-auto flex-1 min-w-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={searchScope === 'tab' && activeTab === 'library'}
            onClick={() => {
              setSearchScope('tab');
              setActiveTab('library');
            }}
            className={`px-2.5 py-1.5 rounded-md text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
              searchScope === 'tab' && activeTab === 'library'
                ? 't-panel shadow-sm'
                : 'opacity-75 hover:opacity-100 hover:bg-black/10'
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
                    : 'opacity-75 hover:opacity-100 hover:bg-black/10'
                }`}
              >
                {pack.shortLabel} ({pack.count})
              </button>
            );
          })}
        </div>

        <button
          type="button"
          aria-label="Close Compendium"
          onClick={toggleCompendium}
          className="hidden lg:inline-flex items-center justify-center w-7 h-7 rounded-md opacity-70 hover:opacity-100 hover:bg-black/10 flex-shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Search, Scope Toggle & Filters */}
      <div className="t-panel p-2.5 border-b space-y-2 flex-shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <h2 className="text-xs font-bold truncate">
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

          <div
            className="t-panel-muted inline-flex rounded-md p-0.5 border flex-shrink-0"
            role="group"
            aria-label="Search scope"
          >
            <button
              type="button"
              onClick={() => setSearchScope('tab')}
              className={`px-2 py-0.5 text-[11px] font-semibold rounded cursor-pointer transition-colors ${
                searchScope === 'tab'
                  ? 't-panel shadow-xs'
                  : 'opacity-70 hover:opacity-100'
              }`}
            >
              This Tab
            </button>
            <button
              type="button"
              onClick={() => setSearchScope('all')}
              className={`px-2 py-0.5 text-[11px] font-semibold rounded cursor-pointer transition-colors ${
                searchScope === 'all'
                  ? 't-btn-accent shadow-xs'
                  : 'opacity-70 hover:opacity-100'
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
          className="w-full px-2.5 py-2 text-sm rounded-md border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />

        <div className="grid grid-cols-3 gap-1.5">
          <input
            type="text"
            aria-label="Min CR or Level"
            placeholder="Min CR/Lvl"
            value={minChallenge}
            onChange={(e) => setMinChallenge(e.target.value)}
            className="px-2 py-1.5 text-xs rounded-md border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <input
            type="text"
            aria-label="Max CR or Level"
            placeholder="Max CR/Lvl"
            value={maxChallenge}
            onChange={(e) => setMaxChallenge(e.target.value)}
            className="px-2 py-1.5 text-xs rounded-md border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <select
            aria-label="Sort compendium"
            value={sort}
            onChange={(e) => setSort(e.target.value as CompendiumSort)}
            className="px-1.5 py-1.5 text-xs rounded-md border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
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
              ? 'My Library is empty. Switch to a reference tab to save monsters or select shelf cards and click "Save to Library".'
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
              const isSelected = item.isReadOnly
                ? selectedZone === 'reference' && selectedIds.includes(item.entry.id)
                : selectedZone === 'compendium' && selectedIds.includes(item.entry.id);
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
                    isScrolling={virtualizer.isScrolling}
                    showSourceBadge={searchScope === 'all'}
                    onSelect={handleSelectItem}
                    onInspect={handleInspectItem}
                    onAddToShelf={(entry) => spawnEntryToShelf(entry)}
                    onCopyToLibrary={(entry) => copyEntryToLibrary(entry)}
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
      <div className="t-panel p-2.5 border-t flex-shrink-0">
        {searchScope === 'tab' && activePackMeta ? (
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] opacity-70">
              <Lock className="w-3.5 h-3.5" />
              Read-only pack
            </span>
            <button
              type="button"
              disabled={Boolean(loadingPackIds[activePackMeta.id])}
              onClick={() => void importReferencePackToLibrary(activePackMeta.id)}
              className="inline-flex items-center gap-1.5 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white py-2 px-3 rounded-md transition-colors cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              Import All to My Library
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setActiveModal('compendiumData')}
            className="w-full text-xs font-bold bg-gray-700 hover:bg-gray-800 text-white py-2 px-3 rounded-md transition-colors cursor-pointer"
          >
            Manage My Library Data
          </button>
        )}
      </div>
    </aside>
  );
}
