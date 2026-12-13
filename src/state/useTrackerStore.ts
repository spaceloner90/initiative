import { create } from 'zustand';
import { evaluateDiceExpression } from '../dice/parser';
import { parseChallengeOrDefault } from '../domain/challenge';
import { getNextDuplicateInfo } from '../domain/naming';
import {
  compendiumManifestSchema,
  extractRawCompendiumEntries,
  nextPaletteColor,
  normalizeEntryToCharacter,
} from '../domain/schemas';
import type {
  CharacterData,
  CompendiumPackMeta,
  ContainerZone,
  LogEntry,
  MobileTab,
} from '../domain/types';
import { TURN_MARKER_ID } from '../domain/types';
import {
  clearAllStorage,
  deleteCharactersBulk,
  loadPersistedState,
  putCharacter,
  putCharactersBulk,
  savePersistedMeta,
} from '../storage/db';
import {
  deleteImageBlob,
  isIndexedDbImageKey,
  revokeAllCachedImageUrls,
  saveImageBlob,
} from '../storage/imageStore';
import { importCompendiumFromJson } from '../storage/importExport';
import { createDefaultScene } from './defaultScene';

export type ActiveModal =
  | 'none'
  | 'status'
  | 'compendiumData'
  | 'dice3d'
  | 'shortcuts';
export type CompendiumSearchScope = 'tab' | 'all';
export type CompendiumSort = 'name' | 'cr-asc' | 'cr-desc';

export interface ToastNotification {
  id: string;
  kind: 'roll' | 'tracker' | 'library' | 'info';
  title: string;
  subtitle?: string;
  targetTab?: MobileTab;
}

export type InspectedTarget =
  | { kind: 'character'; id: string }
  | { kind: 'reference'; entry: CharacterData; packName: string };

const MAX_LOG_ENTRIES = 100;
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 1.5;
const ZOOM_STEP = 0.1;

function nowTimestamp(): string {
  return new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function makeLogEntry(
  partial: Omit<LogEntry, 'id' | 'timestamp'>,
): LogEntry {
  return {
    id: crypto.randomUUID(),
    timestamp: nowTimestamp(),
    ...partial,
  };
}

let metaSaveTimer: ReturnType<typeof setTimeout> | null = null;
let toastDismissTimer: ReturnType<typeof setTimeout> | null = null;
const inFlightPackFetches = new Map<string, Promise<void>>();

function scheduleMetaPersist(getState: () => TrackerState): void {
  if (metaSaveTimer) clearTimeout(metaSaveTimer);
  metaSaveTimer = setTimeout(() => {
    const s = getState();
    void savePersistedMeta({
      shelfOrder: s.shelfOrder,
      compendiumOrder: s.compendiumOrder,
      turnNumber: s.turnNumber,
      isHpHidden: s.isHpHidden,
      isLogOpen: s.isLogOpen,
      zoom: s.zoom,
      logs: s.logs,
    }).catch((err) => console.error('Failed to persist metadata:', err));
  }, 150);
}

export interface TrackerState {
  isReady: boolean;

  characters: Record<string, CharacterData>;
  shelfOrder: string[];
  compendiumOrder: string[]; // "My Library" editable working deck
  turnNumber: number;

  selectedIds: string[];
  selectedZone: ContainerZone | null;
  selectedReferences: Record<string, { entry: CharacterData; packName: string }>;

  isHpHidden: boolean;
  isInspectorOpen: boolean;
  inspectedTarget: InspectedTarget | null;
  inspectorOpenAppearanceSignal: number;
  isCompendiumOpen: boolean;
  isLogOpen: boolean;
  mobileActiveTab: MobileTab;
  toast: ToastNotification | null;
  unreadTabAlerts: Partial<Record<MobileTab, number>>;
  zoom: number;

  // Compendium & Reference Packs (read-only, in-memory)
  activeCompendiumTab: string; // 'library' or a pack.id
  compendiumSearch: string;
  compendiumSearchScope: CompendiumSearchScope;
  compendiumSort: CompendiumSort;
  minChallenge: string;
  maxChallenge: string;
  availablePacks: CompendiumPackMeta[];
  referencePacks: Record<string, CharacterData[]>;
  loadingPackIds: Record<string, boolean>;
  previewReference: { entry: CharacterData; packName: string } | null;

  logs: LogEntry[];

  activeModal: ActiveModal;

  // Lifecycle
  initialize: () => Promise<void>;
  resetAllData: () => Promise<void>;
  clearTracker: () => Promise<void>;
  clearLibrary: () => Promise<void>;

  // Selection
  selectCard: (id: string, zone: 'shelf' | 'compendium', shiftKey: boolean) => void;
  selectReferenceCard: (
    entry: CharacterData,
    packName: string,
    shiftKey: boolean,
  ) => void;
  setSelection: (ids: string[], zone: ContainerZone | null) => void;
  clearSelection: () => void;

  // Encounter / Shelf actions
  addBlankOrSelectedCharacter: () => void;
  duplicateSelected: () => void;
  removeSelected: () => Promise<void>;
  nextTurn: () => void;
  lastTurn: () => void;
  setTurnNumber: (turn: number) => void;
  rollInitiatives: () => void;
  reorderShelf: (activeId: string, overId: string) => void;
  spawnEntryToShelf: (source: CharacterData) => CharacterData;
  copyCompendiumToShelf: (compendiumCharId: string) => void;
  saveSelectedToLibrary: () => void;
  inspectCharacter: (id: string) => void;
  openNotesForSelection: () => void;
  openAppearanceForSelection: () => void;

  // Character mutations
  updateCharacterFields: (id: string, patch: Partial<CharacterData>) => void;
  updateSelectedNotesAndChallenge: (notes: string, challengeLabel: string) => void;
  toggleStatusOnSelected: (symbol: string) => void;
  clearStatusesOnSelected: () => void;
  applyColorToSelected: (bgColor: string) => Promise<void>;
  applyImageUrlToSelected: (url: string) => void;
  applyImageFileToSelected: (file: File) => Promise<void>;
  clearImageOnSelected: () => Promise<void>;

  // Compendium & Reference Packs
  setActiveCompendiumTab: (tabId: string) => void;
  setCompendiumSearch: (val: string) => void;
  setCompendiumSearchScope: (scope: CompendiumSearchScope) => void;
  setCompendiumSort: (sort: CompendiumSort) => void;
  setMinChallenge: (val: string) => void;
  setMaxChallenge: (val: string) => void;
  ensureReferencePackLoaded: (packId: string) => Promise<void>;
  loadAllReferencePacks: () => Promise<void>;
  copyEntryToLibrary: (source: CharacterData) => CharacterData;
  importReferencePackToLibrary: (packId: string) => Promise<number>;
  openReferencePreview: (entry: CharacterData, packName: string) => void;
  replaceCompendiumFromJson: (jsonText: string) => Promise<number>;

  // Dice & Log
  addLog: (entry: Omit<LogEntry, 'id' | 'timestamp'>) => void;
  executeRollExpression: (
    expression: string,
    openLog?: boolean,
    label?: string,
  ) => void;

  // UI controls
  toggleHpHidden: () => void;
  toggleInspector: () => void;
  openInspector: () => void;
  closeInspector: () => void;
  toggleCompendium: () => void;
  toggleLog: () => void;
  openLog: () => void;
  setMobileActiveTab: (tab: MobileTab) => void;
  showToast: (toast: Omit<ToastNotification, 'id'>) => void;
  dismissToast: () => void;
  setActiveModal: (modal: ActiveModal) => void;
  zoomIn: () => void;
  zoomOut: () => void;
}

export const useTrackerStore = create<TrackerState>((set, get) => ({
  isReady: false,

  characters: {},
  shelfOrder: [TURN_MARKER_ID],
  compendiumOrder: [],
  turnNumber: 1,

  selectedIds: [],
  selectedZone: null,
  selectedReferences: {},

  isHpHidden: false,
  isInspectorOpen: false,
  inspectedTarget: null,
  inspectorOpenAppearanceSignal: 0,
  isCompendiumOpen: false,
  isLogOpen: false,
  mobileActiveTab: 'tracker',
  toast: null,
  unreadTabAlerts: {},
  zoom: 1,

  activeCompendiumTab: 'library',
  compendiumSearch: '',
  compendiumSearchScope: 'tab',
  compendiumSort: 'name',
  minChallenge: '',
  maxChallenge: '',
  availablePacks: [],
  referencePacks: {},
  loadingPackIds: {},
  previewReference: null,

  logs: [],

  activeModal: 'none',

  initialize: async () => {
    try {
      const base = import.meta.env.BASE_URL ?? '/';
      const manifestPromise = fetch(`${base}compendiums/index.json`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => (data ? compendiumManifestSchema.parse(data).packs : []))
        .catch(() => [] as CompendiumPackMeta[]);

      const [persisted, packs] = await Promise.all([
        loadPersistedState(),
        manifestPromise,
      ]);

      if (
        persisted.meta &&
        (persisted.meta.shelfOrder.length > 0 || persisted.meta.compendiumOrder.length > 0)
      ) {
        const validShelf = persisted.meta.shelfOrder.filter(
          (id) => id === TURN_MARKER_ID || Boolean(persisted.characters[id]),
        );
        if (!validShelf.includes(TURN_MARKER_ID)) {
          validShelf.unshift(TURN_MARKER_ID);
        }
        const validCompendium = persisted.meta.compendiumOrder.filter((id) =>
          Boolean(persisted.characters[id]),
        );

        set({
          isReady: true,
          characters: persisted.characters,
          shelfOrder: validShelf,
          compendiumOrder: validCompendium,
          turnNumber: persisted.meta.turnNumber || 1,
          isHpHidden: Boolean(persisted.meta.isHpHidden),
          isLogOpen: Boolean(persisted.meta.isLogOpen),
          zoom: persisted.meta.zoom || 1,
          logs: persisted.meta.logs ?? [],
          availablePacks: packs,
        });
        return;
      }

      const defaults = createDefaultScene();
      const welcomeLog = makeLogEntry({
        kind: 'system',
        message:
          'Welcome to the Initiative Tracker! Try typing /roll 1d20 or /roll 2d20kh1 for advantage.',
      });

      set({
        isReady: true,
        characters: defaults.characters,
        shelfOrder: defaults.shelfOrder,
        compendiumOrder: defaults.compendiumOrder,
        turnNumber: 1,
        logs: [welcomeLog],
        availablePacks: packs,
      });

      await putCharactersBulk(Object.values(defaults.characters));
      scheduleMetaPersist(get);
    } catch (err) {
      console.error('Failed to initialize Initiative Tracker:', err);
      const defaults = createDefaultScene();
      set({
        isReady: true,
        characters: defaults.characters,
        shelfOrder: defaults.shelfOrder,
        compendiumOrder: defaults.compendiumOrder,
        turnNumber: 1,
      });
    }
  },

  resetAllData: async () => {
    revokeAllCachedImageUrls();
    await clearAllStorage();
    const defaults = createDefaultScene();
    const welcomeLog = makeLogEntry({
      kind: 'system',
      message: 'All data cleared. Default scene restored.',
    });

    set({
      characters: defaults.characters,
      shelfOrder: defaults.shelfOrder,
      compendiumOrder: defaults.compendiumOrder,
      turnNumber: 1,
      selectedIds: [],
      selectedZone: null,
      selectedReferences: {},
      isHpHidden: false,
      zoom: 1,
      activeCompendiumTab: 'library',
      compendiumSearch: '',
      compendiumSearchScope: 'tab',
      minChallenge: '',
      maxChallenge: '',
      previewReference: null,
      inspectedTarget: null,
      isInspectorOpen: false,
      logs: [welcomeLog],
      activeModal: 'none',
      toast: null,
      unreadTabAlerts: {},
      mobileActiveTab: 'tracker',
    });

    await putCharactersBulk(Object.values(defaults.characters));
    scheduleMetaPersist(get);
  },

  clearTracker: async () => {
    const state = get();
    const toRemove = state.shelfOrder.filter((id) => id !== TURN_MARKER_ID);
    const nextChars = { ...state.characters };
    const candidateImageKeys = new Set<string>();

    for (const id of toRemove) {
      const char = nextChars[id];
      if (char && isIndexedDbImageKey(char.bgImageKey)) {
        candidateImageKeys.add(char.bgImageKey);
      }
      delete nextChars[id];
    }

    const stillUsedImages = new Set(
      Object.values(nextChars)
        .map((c) => c.bgImageKey)
        .filter(isIndexedDbImageKey),
    );

    const logEntry = makeLogEntry({
      kind: 'system',
      message: 'Cleared the initiative tracker.',
    });

    set((s) => ({
      characters: nextChars,
      shelfOrder: [TURN_MARKER_ID],
      turnNumber: 1,
      selectedIds: s.selectedZone === 'shelf' ? [] : s.selectedIds,
      selectedZone: s.selectedZone === 'shelf' ? null : s.selectedZone,
      logs: [...s.logs, logEntry].slice(-MAX_LOG_ENTRIES),
    }));

    await deleteCharactersBulk(toRemove);
    for (const imgKey of candidateImageKeys) {
      if (!stillUsedImages.has(imgKey)) {
        await deleteImageBlob(imgKey);
      }
    }
    scheduleMetaPersist(get);
  },

  clearLibrary: async () => {
    const state = get();
    const toRemove = [...state.compendiumOrder];
    if (toRemove.length === 0) return;

    const nextChars = { ...state.characters };
    const candidateImageKeys = new Set<string>();

    for (const id of toRemove) {
      const char = nextChars[id];
      if (char && isIndexedDbImageKey(char.bgImageKey)) {
        candidateImageKeys.add(char.bgImageKey);
      }
      delete nextChars[id];
    }

    const stillUsedImages = new Set(
      Object.values(nextChars)
        .map((c) => c.bgImageKey)
        .filter(isIndexedDbImageKey),
    );

    const logEntry = makeLogEntry({
      kind: 'system',
      message: 'Cleared My Library.',
    });

    set((s) => ({
      characters: nextChars,
      compendiumOrder: [],
      selectedIds: s.selectedZone === 'compendium' ? [] : s.selectedIds,
      selectedZone: s.selectedZone === 'compendium' ? null : s.selectedZone,
      logs: [...s.logs, logEntry].slice(-MAX_LOG_ENTRIES),
    }));

    await deleteCharactersBulk(toRemove);
    for (const imgKey of candidateImageKeys) {
      if (!stillUsedImages.has(imgKey)) {
        await deleteImageBlob(imgKey);
      }
    }
    scheduleMetaPersist(get);
  },

  selectCard: (id, zone, shiftKey) => {
    set((state) => {
      if (shiftKey) {
        if (state.selectedZone && state.selectedZone !== zone) {
          return {
            selectedIds: [id],
            selectedZone: zone,
            selectedReferences: {},
          };
        }
        const exists = state.selectedIds.includes(id);
        const nextIds = exists
          ? state.selectedIds.filter((x) => x !== id)
          : [...state.selectedIds, id];
        return {
          selectedIds: nextIds,
          selectedZone: nextIds.length > 0 ? zone : null,
          selectedReferences: {},
        };
      }

      if (
        state.selectedZone === zone &&
        state.selectedIds.length === 1 &&
        state.selectedIds[0] === id
      ) {
        return {
          selectedIds: [],
          selectedZone: null,
          selectedReferences: {},
          previewReference: null,
        };
      }
      return {
        selectedIds: [id],
        selectedZone: zone,
        selectedReferences: {},
        previewReference: null,
        ...(state.isInspectorOpen
          ? { inspectedTarget: { kind: 'character', id } }
          : {}),
      };
    });
  },

  selectReferenceCard: (entry, packName, shiftKey) => {
    set((state) => {
      const id = entry.id;
      if (shiftKey && state.selectedZone === 'reference') {
        const exists = state.selectedIds.includes(id);
        const nextRefs = { ...state.selectedReferences };
        let nextIds: string[];
        if (exists) {
          nextIds = state.selectedIds.filter((x) => x !== id);
          delete nextRefs[id];
        } else {
          nextIds = [...state.selectedIds, id];
          nextRefs[id] = { entry, packName };
        }
        return {
          selectedIds: nextIds,
          selectedZone: nextIds.length > 0 ? 'reference' : null,
          selectedReferences: nextRefs,
          previewReference: nextIds.length > 0 ? nextRefs[nextIds[0]] ?? null : null,
        };
      }

      if (
        state.selectedZone === 'reference' &&
        state.selectedIds.length === 1 &&
        state.selectedIds[0] === id
      ) {
        return {
          selectedIds: [],
          selectedZone: null,
          selectedReferences: {},
          previewReference: null,
        };
      }

      const refObj = { entry, packName };
      return {
        selectedIds: [id],
        selectedZone: 'reference',
        selectedReferences: { [id]: refObj },
        previewReference: refObj,
        ...(state.isInspectorOpen
          ? { inspectedTarget: { kind: 'reference', entry, packName } }
          : {}),
      };
    });
  },

  setSelection: (ids, zone) => {
    set({
      selectedIds: ids,
      selectedZone: ids.length > 0 ? zone : null,
      selectedReferences: zone === 'reference' ? get().selectedReferences : {},
    });
  },

  clearSelection: () => {
    set({ selectedIds: [], selectedZone: null, selectedReferences: {} });
  },

  addBlankOrSelectedCharacter: () => {
    const state = get();
    if (state.selectedZone === 'compendium' && state.selectedIds.length > 0) {
      for (const id of state.selectedIds) {
        get().copyCompendiumToShelf(id);
      }
      return;
    }

    if (state.selectedZone === 'reference' && state.selectedIds.length > 0) {
      for (const id of state.selectedIds) {
        const ref = state.selectedReferences[id];
        if (ref) get().spawnEntryToShelf(ref.entry);
      }
      return;
    }

    const newChar: CharacterData = {
      id: `char-${crypto.randomUUID()}`,
      system: 'custom',
      name: '',
      hp: 10,
      totalHp: 10,
      initiative: 0,
      initiativeBonus: 0,
      statuses: [],
      bgColor: nextPaletteColor(),
      bgImageKey: '',
      challenge: { label: '', numeric: Number.NaN },
      notes: '',
    };

    set((s) => ({
      characters: { ...s.characters, [newChar.id]: newChar },
      shelfOrder: [...s.shelfOrder, newChar.id],
    }));
    void putCharacter(newChar);
    scheduleMetaPersist(get);
  },

  duplicateSelected: () => {
    const state = get();
    if (
      state.selectedIds.length === 0 ||
      (state.selectedZone !== 'shelf' && state.selectedZone !== 'compendium')
    ) {
      return;
    }

    const targetZone = state.selectedZone;
    const nextChars = { ...state.characters };
    const order =
      targetZone === 'shelf' ? [...state.shelfOrder] : [...state.compendiumOrder];
    const created: CharacterData[] = [];

    for (const id of state.selectedIds) {
      const source = nextChars[id];
      if (!source) continue;

      const existingItems = order
        .filter((itemId) => itemId !== TURN_MARKER_ID && nextChars[itemId])
        .map((itemId) => ({ id: itemId, name: nextChars[itemId].name }));

      const { nextName, insertAfterId } = getNextDuplicateInfo(
        source.name,
        existingItems,
      );

      const copy: CharacterData = {
        ...source,
        id: `char-${crypto.randomUUID()}`,
        name: nextName,
        statuses: [...source.statuses],
        bgColor: nextPaletteColor(),
      };
      nextChars[copy.id] = copy;
      created.push(copy);

      const insertIdx = insertAfterId ? order.indexOf(insertAfterId) : -1;
      if (insertIdx >= 0) {
        order.splice(insertIdx + 1, 0, copy.id);
      } else {
        order.push(copy.id);
      }
    }

    set(
      targetZone === 'shelf'
        ? { characters: nextChars, shelfOrder: order }
        : { characters: nextChars, compendiumOrder: order },
    );
    void putCharactersBulk(created);
    scheduleMetaPersist(get);
  },

  removeSelected: async () => {
    const state = get();
    if (state.selectedZone !== 'shelf' && state.selectedZone !== 'compendium') {
      return;
    }
    const toRemove = state.selectedIds.filter((id) => id !== TURN_MARKER_ID);
    if (toRemove.length === 0) return;

    const removeSet = new Set(toRemove);
    const nextChars = { ...state.characters };
    const candidateImageKeys = new Set<string>();

    for (const id of toRemove) {
      const char = nextChars[id];
      if (char && isIndexedDbImageKey(char.bgImageKey)) {
        candidateImageKeys.add(char.bgImageKey);
      }
      delete nextChars[id];
    }

    const stillUsedImages = new Set(
      Object.values(nextChars)
        .map((c) => c.bgImageKey)
        .filter(isIndexedDbImageKey),
    );

    set({
      characters: nextChars,
      shelfOrder: state.shelfOrder.filter((id) => !removeSet.has(id)),
      compendiumOrder: state.compendiumOrder.filter((id) => !removeSet.has(id)),
      selectedIds: [],
      selectedZone: null,
      selectedReferences: {},
    });

    await deleteCharactersBulk(toRemove);
    for (const imgKey of candidateImageKeys) {
      if (!stillUsedImages.has(imgKey)) {
        await deleteImageBlob(imgKey);
      }
    }
    scheduleMetaPersist(get);
  },

  nextTurn: () => {
    set((state) => {
      if (state.shelfOrder.length < 2) return state;
      const [first, ...rest] = state.shelfOrder;
      const nextTurnNumber =
        first === TURN_MARKER_ID ? state.turnNumber + 1 : state.turnNumber;
      return {
        shelfOrder: [...rest, first],
        turnNumber: nextTurnNumber,
      };
    });
    scheduleMetaPersist(get);
  },

  lastTurn: () => {
    set((state) => {
      if (state.shelfOrder.length < 2) return state;
      const last = state.shelfOrder[state.shelfOrder.length - 1];
      const rest = state.shelfOrder.slice(0, -1);
      const prevTurnNumber =
        last === TURN_MARKER_ID && state.turnNumber > 1
          ? state.turnNumber - 1
          : state.turnNumber;
      return {
        shelfOrder: [last, ...rest],
        turnNumber: prevTurnNumber,
      };
    });
    scheduleMetaPersist(get);
  },

  setTurnNumber: (turn) => {
    const safeTurn = Number.isFinite(turn) && turn >= 1 ? Math.round(turn) : 1;
    set({ turnNumber: safeTurn });
    scheduleMetaPersist(get);
  },

  rollInitiatives: () => {
    const state = get();
    const charIds = state.shelfOrder.filter(
      (id) => id !== TURN_MARKER_ID && state.characters[id],
    );

    if (charIds.length === 0) {
      get().addLog({ kind: 'system', message: 'No characters in initiative to roll for.' });
      return;
    }

    const updatedChars: CharacterData[] = [];
    const rolls: Array<{
      id: string;
      name: string;
      total: number;
      roll: number;
      bonus: number;
      tieBreaker: number;
    }> = [];

    for (const id of charIds) {
      const char = state.characters[id];
      const roll = Math.floor(Math.random() * 20) + 1;
      const bonus = char.initiativeBonus || 0;
      const total = roll + bonus;
      const updated = { ...char, initiative: total };
      updatedChars.push(updated);
      rolls.push({
        id,
        name: char.name || 'Unnamed Character',
        total,
        roll,
        bonus,
        tieBreaker: Math.random(),
      });
    }

    let tieOccurred = false;
    rolls.sort((a, b) => {
      if (b.total === a.total) {
        tieOccurred = true;
        return b.tieBreaker - a.tieBreaker;
      }
      return b.total - a.total;
    });

    const nextCharacters = { ...state.characters };
    for (const c of updatedChars) {
      nextCharacters[c.id] = c;
    }

    const logEntry = makeLogEntry({
      kind: 'initiative',
      message: 'Initiative Rolls',
      initiativeLines: rolls.map(({ name, total, roll, bonus }) => ({
        name,
        total,
        roll,
        bonus,
      })),
      tieNote: tieOccurred,
    });

    set((s) => ({
      characters: nextCharacters,
      shelfOrder: [TURN_MARKER_ID, ...rolls.map((r) => r.id)],
      turnNumber: 1,
      isLogOpen: true,
      logs: [...s.logs, logEntry].slice(-MAX_LOG_ENTRIES),
    }));

    void putCharactersBulk(updatedChars);
    scheduleMetaPersist(get);
  },

  reorderShelf: (activeId, overId) => {
    if (activeId === overId) return;
    set((state) => {
      const oldIdx = state.shelfOrder.indexOf(activeId);
      const newIdx = state.shelfOrder.indexOf(overId);
      if (oldIdx < 0 || newIdx < 0) return state;
      const next = [...state.shelfOrder];
      const [moved] = next.splice(oldIdx, 1);
      next.splice(newIdx, 0, moved);
      return { shelfOrder: next };
    });
    scheduleMetaPersist(get);
  },

  spawnEntryToShelf: (source) => {
    const state = get();
    const existingShelfItems = state.shelfOrder
      .filter((id) => id !== TURN_MARKER_ID && state.characters[id])
      .map((id) => ({ id, name: state.characters[id].name }));

    const { nextName } = getNextDuplicateInfo(source.name, existingShelfItems);

    const copy: CharacterData = {
      ...source,
      id: `char-${crypto.randomUUID()}`,
      name: nextName,
      statuses: [...source.statuses],
      bgColor: nextPaletteColor(),
    };

    set((s) => ({
      characters: { ...s.characters, [copy.id]: copy },
      shelfOrder: [...s.shelfOrder, copy.id],
      unreadTabAlerts:
        s.mobileActiveTab !== 'tracker'
          ? {
              ...s.unreadTabAlerts,
              tracker: (s.unreadTabAlerts.tracker ?? 0) + 1,
            }
          : s.unreadTabAlerts,
    }));
    get().showToast({
      kind: 'tracker',
      title: `Added "${copy.name || 'Unnamed'}" to Tracker`,
      targetTab: 'tracker',
    });
    void putCharacter(copy);
    scheduleMetaPersist(get);
    return copy;
  },

  copyCompendiumToShelf: (compendiumCharId) => {
    const source = get().characters[compendiumCharId];
    if (!source) return;
    get().spawnEntryToShelf(source);
  },

  saveSelectedToLibrary: () => {
    const state = get();
    if (
      state.selectedIds.length === 0 ||
      (state.selectedZone !== 'shelf' && state.selectedZone !== 'reference')
    ) {
      return;
    }

    const copies: CharacterData[] = [];
    const nextChars = { ...state.characters };

    for (const id of state.selectedIds) {
      if (id === TURN_MARKER_ID) continue;
      const source =
        state.selectedZone === 'reference'
          ? state.selectedReferences[id]?.entry
          : state.characters[id];
      if (!source) continue;
      const copy: CharacterData = {
        ...source,
        id: `char-${crypto.randomUUID()}`,
        initiative: 0,
        statuses: [],
      };
      nextChars[copy.id] = copy;
      copies.push(copy);
    }

    if (copies.length === 0) return;

    set((s) => ({
      characters: nextChars,
      compendiumOrder: [...copies.map((c) => c.id), ...s.compendiumOrder],
      unreadTabAlerts:
        s.mobileActiveTab !== 'compendium'
          ? {
              ...s.unreadTabAlerts,
              compendium: (s.unreadTabAlerts.compendium ?? 0) + copies.length,
            }
          : s.unreadTabAlerts,
    }));
    void putCharactersBulk(copies);
    const savedMsg =
      copies.length === 1
        ? `Saved "${copies[0].name || 'Unnamed'}" to My Library`
        : `Saved ${copies.length} characters to My Library`;
    get().addLog({
      kind: 'system',
      message: `${savedMsg}.`,
    });
    get().showToast({
      kind: 'library',
      title: savedMsg,
      targetTab: 'compendium',
    });
    scheduleMetaPersist(get);
  },

  inspectCharacter: (id) => {
    set({
      inspectedTarget: { kind: 'character', id },
      previewReference: null,
      isInspectorOpen: true,
      mobileActiveTab: 'details',
    });
  },

  openNotesForSelection: () => {
    const state = get();
    if (state.selectedIds.length === 0 || !state.selectedZone) {
      set({ isInspectorOpen: true, mobileActiveTab: 'details' });
      return;
    }
    if (state.selectedZone === 'reference') {
      const ref = state.selectedReferences[state.selectedIds[0]];
      set({
        previewReference: ref ?? null,
        inspectedTarget: ref
          ? { kind: 'reference', entry: ref.entry, packName: ref.packName }
          : state.inspectedTarget,
        isInspectorOpen: true,
        mobileActiveTab: 'details',
      });
      return;
    }
    set({
      previewReference: null,
      inspectedTarget: { kind: 'character', id: state.selectedIds[0] },
      isInspectorOpen: true,
      mobileActiveTab: 'details',
    });
  },

  openAppearanceForSelection: () => {
    get().openNotesForSelection();
    set((s) => ({
      inspectorOpenAppearanceSignal: s.inspectorOpenAppearanceSignal + 1,
    }));
  },

  updateCharacterFields: (id, patch) => {
    const existing = get().characters[id];
    if (!existing) return;
    const updated: CharacterData = { ...existing, ...patch };
    set((s) => ({
      characters: { ...s.characters, [id]: updated },
    }));
    void putCharacter(updated);
  },

  updateSelectedNotesAndChallenge: (notes, challengeLabel) => {
    const state = get();
    if (state.selectedIds.length === 0) return;

    const challenge = parseChallengeOrDefault(challengeLabel);
    const nextChars = { ...state.characters };
    const dirty: CharacterData[] = [];

    for (const id of state.selectedIds) {
      const char = nextChars[id];
      if (!char) continue;
      const updated = { ...char, notes, challenge };
      nextChars[id] = updated;
      dirty.push(updated);
    }

    set({ characters: nextChars });
    void putCharactersBulk(dirty);
  },

  toggleStatusOnSelected: (symbol) => {
    const state = get();
    if (state.selectedZone !== 'shelf') return;
    const validIds = state.selectedIds.filter((id) => Boolean(state.characters[id]));
    if (validIds.length === 0) return;

    const allHave = validIds.every((id) =>
      state.characters[id].statuses.includes(symbol),
    );
    const nextChars = { ...state.characters };
    const dirty: CharacterData[] = [];

    for (const id of validIds) {
      const char = nextChars[id];
      const nextStatuses = allHave
        ? char.statuses.filter((s) => s !== symbol)
        : char.statuses.includes(symbol)
          ? char.statuses
          : [...char.statuses, symbol];
      const updated = { ...char, statuses: nextStatuses };
      nextChars[id] = updated;
      dirty.push(updated);
    }

    set({ characters: nextChars });
    void putCharactersBulk(dirty);
  },

  clearStatusesOnSelected: () => {
    const state = get();
    if (state.selectedZone !== 'shelf') return;
    const nextChars = { ...state.characters };
    const dirty: CharacterData[] = [];

    for (const id of state.selectedIds) {
      const char = nextChars[id];
      if (!char || char.statuses.length === 0) continue;
      const updated = { ...char, statuses: [] };
      nextChars[id] = updated;
      dirty.push(updated);
    }

    if (dirty.length > 0) {
      set({ characters: nextChars });
      void putCharactersBulk(dirty);
    }
  },

  applyColorToSelected: async (bgColor) => {
    const state = get();
    const nextChars = { ...state.characters };
    const dirty: CharacterData[] = [];

    for (const id of state.selectedIds) {
      const char = nextChars[id];
      if (!char) continue;
      const updated = { ...char, bgColor };
      nextChars[id] = updated;
      dirty.push(updated);
    }

    set({ characters: nextChars });
    await putCharactersBulk(dirty);
  },

  clearImageOnSelected: async () => {
    const state = get();
    const nextChars = { ...state.characters };
    const dirty: CharacterData[] = [];
    const candidateImages = new Set<string>();

    for (const id of state.selectedIds) {
      const char = nextChars[id];
      if (!char || !char.bgImageKey) continue;
      if (isIndexedDbImageKey(char.bgImageKey)) {
        candidateImages.add(char.bgImageKey);
      }
      const updated = { ...char, bgImageKey: '' };
      nextChars[id] = updated;
      dirty.push(updated);
    }

    if (dirty.length === 0) return;

    const stillUsedImages = new Set(
      Object.values(nextChars)
        .map((c) => c.bgImageKey)
        .filter(isIndexedDbImageKey),
    );

    set({ characters: nextChars });
    await putCharactersBulk(dirty);
    for (const imgKey of candidateImages) {
      if (!stillUsedImages.has(imgKey)) {
        await deleteImageBlob(imgKey);
      }
    }
  },

  applyImageUrlToSelected: (url) => {
    const trimmed = url.trim();
    if (!trimmed) {
      return;
    }
    const state = get();
    const nextChars = { ...state.characters };
    const dirty: CharacterData[] = [];

    for (const id of state.selectedIds) {
      const char = nextChars[id];
      if (!char) continue;
      const updated = { ...char, bgImageKey: trimmed };
      nextChars[id] = updated;
      dirty.push(updated);
    }

    set({ characters: nextChars });
    void putCharactersBulk(dirty);
  },

  applyImageFileToSelected: async (file) => {
    const imageKey = await saveImageBlob(file);
    const state = get();
    const nextChars = { ...state.characters };
    const dirty: CharacterData[] = [];

    for (const id of state.selectedIds) {
      const char = nextChars[id];
      if (!char) continue;
      const updated = { ...char, bgImageKey: imageKey };
      nextChars[id] = updated;
      dirty.push(updated);
    }

    set({ characters: nextChars });
    await putCharactersBulk(dirty);
  },

  setActiveCompendiumTab: (tabId) => {
    set({ activeCompendiumTab: tabId });
    if (tabId !== 'library') {
      void get().ensureReferencePackLoaded(tabId);
    }
  },

  setCompendiumSearch: (val) => set({ compendiumSearch: val }),

  setCompendiumSearchScope: (scope) => {
    set({ compendiumSearchScope: scope });
    if (scope === 'all') {
      void get().loadAllReferencePacks();
    }
  },

  setCompendiumSort: (sort) => set({ compendiumSort: sort }),
  setMinChallenge: (val) => set({ minChallenge: val }),
  setMaxChallenge: (val) => set({ maxChallenge: val }),

  ensureReferencePackLoaded: async (packId) => {
    if (get().referencePacks[packId]) return;
    const existingFetch = inFlightPackFetches.get(packId);
    if (existingFetch) return existingFetch;

    const pack = get().availablePacks.find((p) => p.id === packId);
    if (!pack) return;

    const promise = (async () => {
      set((s) => ({
        loadingPackIds: { ...s.loadingPackIds, [packId]: true },
      }));
      try {
        const base = import.meta.env.BASE_URL ?? '/';
        const res = await fetch(`${base}compendiums/${pack.file}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const payload: unknown = await res.json();
        const rawEntries = extractRawCompendiumEntries(payload);
        const normalized = rawEntries.map((raw, idx) =>
          normalizeEntryToCharacter(raw, `ref:${packId}:${raw.id ?? idx}`),
        );

        set((s) => ({
          referencePacks: { ...s.referencePacks, [packId]: normalized },
        }));
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error';
        get().addLog({
          kind: 'error',
          message: `Failed to load reference pack ${pack.name}: ${message}`,
        });
      } finally {
        inFlightPackFetches.delete(packId);
        set((s) => {
          const nextLoading = { ...s.loadingPackIds };
          delete nextLoading[packId];
          return { loadingPackIds: nextLoading };
        });
      }
    })();

    inFlightPackFetches.set(packId, promise);
    return promise;
  },

  loadAllReferencePacks: async () => {
    const packs = get().availablePacks;
    await Promise.all(
      packs.map((pack) => get().ensureReferencePackLoaded(pack.id)),
    );
  },

  copyEntryToLibrary: (source) => {
    const copy: CharacterData = {
      ...source,
      id: `char-${crypto.randomUUID()}`,
      statuses: [...source.statuses],
    };

    set((s) => ({
      characters: { ...s.characters, [copy.id]: copy },
      compendiumOrder: [copy.id, ...s.compendiumOrder],
      unreadTabAlerts:
        s.mobileActiveTab !== 'compendium'
          ? {
              ...s.unreadTabAlerts,
              compendium: (s.unreadTabAlerts.compendium ?? 0) + 1,
            }
          : s.unreadTabAlerts,
    }));
    void putCharacter(copy);
    const savedMsg = `Saved "${copy.name || 'Unnamed'}" to My Library`;
    get().addLog({
      kind: 'system',
      message: `${savedMsg}.`,
    });
    get().showToast({
      kind: 'library',
      title: savedMsg,
      targetTab: 'compendium',
    });
    scheduleMetaPersist(get);
    return copy;
  },

  importReferencePackToLibrary: async (packId) => {
    await get().ensureReferencePackLoaded(packId);
    const entries = get().referencePacks[packId];
    const packMeta = get().availablePacks.find((p) => p.id === packId);
    if (!entries || entries.length === 0) return 0;

    const copies: CharacterData[] = entries.map((entry) => ({
      ...entry,
      id: `char-${crypto.randomUUID()}`,
      statuses: [...entry.statuses],
    }));

    const nextChars = { ...get().characters };
    for (const copy of copies) {
      nextChars[copy.id] = copy;
    }

    set((s) => ({
      characters: nextChars,
      compendiumOrder: [...s.compendiumOrder, ...copies.map((c) => c.id)],
    }));

    await putCharactersBulk(copies);
    const importMsg = `Imported ${copies.length} entries from ${packMeta?.name ?? packId} into My Library`;
    get().addLog({
      kind: 'system',
      message: `${importMsg}.`,
    });
    get().showToast({
      kind: 'library',
      title: importMsg,
      targetTab: 'compendium',
    });
    scheduleMetaPersist(get);
    return copies.length;
  },

  openReferencePreview: (entry, packName) => {
    const refObj = { entry, packName };
    set({
      previewReference: refObj,
      inspectedTarget: { kind: 'reference', entry, packName },
      isInspectorOpen: true,
      mobileActiveTab: 'details',
    });
  },

  replaceCompendiumFromJson: async (jsonText) => {
    const imported = await importCompendiumFromJson(jsonText);
    const state = get();
    const oldIds = [...state.compendiumOrder];
    const nextChars = { ...state.characters };

    const candidateImages = new Set<string>();
    for (const id of oldIds) {
      const c = nextChars[id];
      if (c && isIndexedDbImageKey(c.bgImageKey)) {
        candidateImages.add(c.bgImageKey);
      }
      delete nextChars[id];
    }

    for (const char of imported) {
      nextChars[char.id] = char;
    }

    const stillUsedImages = new Set(
      Object.values(nextChars)
        .map((c) => c.bgImageKey)
        .filter(isIndexedDbImageKey),
    );

    set({
      characters: nextChars,
      compendiumOrder: imported.map((c) => c.id),
      selectedIds: state.selectedZone === 'compendium' ? [] : state.selectedIds,
      selectedZone: state.selectedZone === 'compendium' ? null : state.selectedZone,
    });

    await deleteCharactersBulk(oldIds);
    await putCharactersBulk(imported);
    for (const key of candidateImages) {
      if (!stillUsedImages.has(key)) {
        await deleteImageBlob(key);
      }
    }
    scheduleMetaPersist(get);
    return imported.length;
  },

  addLog: (partial) => {
    const entry = makeLogEntry(partial);
    set((s) => ({
      logs: [...s.logs, entry].slice(-MAX_LOG_ENTRIES),
    }));
    scheduleMetaPersist(get);
  },

  executeRollExpression: (expression, openLog = true, label?: string) => {
    try {
      const result = evaluateDiceExpression(expression);
      get().addLog({
        kind: 'roll',
        message: label ? `${label} (${result.expression})` : `Rolled ${result.expression}`,
        roll: {
          expression: result.expression,
          total: result.total,
          label,
          breakdown: result.breakdownText || undefined,
        },
      });
      if (openLog && !get().isLogOpen) {
        set({ isLogOpen: true });
        scheduleMetaPersist(get);
      }
      set((s) => ({
        unreadTabAlerts:
          s.mobileActiveTab !== 'log'
            ? { ...s.unreadTabAlerts, log: (s.unreadTabAlerts.log ?? 0) + 1 }
            : s.unreadTabAlerts,
      }));
      get().showToast({
        kind: 'roll',
        title: label
          ? `${label} → ${result.total}`
          : `${result.expression} → ${result.total}`,
        subtitle: result.breakdownText
          ? `${result.expression} (${result.breakdownText})`
          : result.expression,
        targetTab: 'log',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Invalid roll expression.';
      get().addLog({
        kind: 'error',
        message: `Error in "${expression}": ${message}`,
      });
      if (openLog && !get().isLogOpen) {
        set({ isLogOpen: true });
        scheduleMetaPersist(get);
      }
      get().showToast({
        kind: 'info',
        title: `Roll error: ${message}`,
        targetTab: 'log',
      });
    }
  },

  toggleHpHidden: () => {
    set((s) => ({ isHpHidden: !s.isHpHidden }));
    scheduleMetaPersist(get);
  },

  toggleInspector: () => {
    set((s) => ({ isInspectorOpen: !s.isInspectorOpen }));
  },

  openInspector: () => {
    const state = get();
    let nextTarget = state.inspectedTarget;
    if (!nextTarget && state.selectedIds.length > 0 && state.selectedZone) {
      if (state.selectedZone === 'reference') {
        const ref = state.selectedReferences[state.selectedIds[0]];
        if (ref) {
          nextTarget = { kind: 'reference', entry: ref.entry, packName: ref.packName };
        }
      } else {
        nextTarget = { kind: 'character', id: state.selectedIds[0] };
      }
    }
    set({
      isInspectorOpen: true,
      mobileActiveTab: 'details',
      inspectedTarget: nextTarget,
    });
  },

  closeInspector: () => {
    set((s) => ({
      isInspectorOpen: false,
      mobileActiveTab: s.mobileActiveTab === 'details' ? 'tracker' : s.mobileActiveTab,
    }));
  },

  toggleCompendium: () => {
    set((s) => ({ isCompendiumOpen: !s.isCompendiumOpen }));
  },

  toggleLog: () => {
    set((s) => ({ isLogOpen: !s.isLogOpen }));
    scheduleMetaPersist(get);
  },

  openLog: () => {
    if (!get().isLogOpen) {
      set({ isLogOpen: true });
      scheduleMetaPersist(get);
    }
  },

  setMobileActiveTab: (tab) =>
    set((s) => {
      if (!s.unreadTabAlerts[tab]) {
        return { mobileActiveTab: tab };
      }
      const nextAlerts = { ...s.unreadTabAlerts };
      delete nextAlerts[tab];
      return { mobileActiveTab: tab, unreadTabAlerts: nextAlerts };
    }),

  showToast: (partial) => {
    const id = `toast-${crypto.randomUUID()}`;
    if (toastDismissTimer) clearTimeout(toastDismissTimer);
    set({ toast: { ...partial, id } });
    toastDismissTimer = setTimeout(() => {
      if (get().toast?.id === id) {
        set({ toast: null });
      }
    }, 3000);
  },

  dismissToast: () => {
    if (toastDismissTimer) clearTimeout(toastDismissTimer);
    set({ toast: null });
  },

  setActiveModal: (modal) => set({ activeModal: modal }),

  zoomIn: () => {
    set((s) => ({
      zoom: Math.min(MAX_ZOOM, Number((s.zoom + ZOOM_STEP).toFixed(2))),
    }));
    scheduleMetaPersist(get);
  },

  zoomOut: () => {
    set((s) => ({
      zoom: Math.max(MIN_ZOOM, Number((s.zoom - ZOOM_STEP).toFixed(2))),
    }));
    scheduleMetaPersist(get);
  },
}));
