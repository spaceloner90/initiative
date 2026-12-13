import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TURN_MARKER_ID } from '../src/domain/types';

// Mock IndexedDB layer so store logic runs cleanly and synchronously in jsdom
vi.mock('../src/storage/db', () => ({
  loadPersistedState: vi.fn().mockResolvedValue({ meta: null, characters: {} }),
  savePersistedMeta: vi.fn().mockResolvedValue(undefined),
  putCharacter: vi.fn().mockResolvedValue(undefined),
  putCharactersBulk: vi.fn().mockResolvedValue(undefined),
  deleteCharactersBulk: vi.fn().mockResolvedValue(undefined),
  clearAllStorage: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../src/storage/imageStore', () => ({
  isIndexedDbImageKey: (k: string) => k.startsWith('indexeddb://'),
  saveImageBlob: vi.fn().mockResolvedValue('indexeddb://mock-img'),
  deleteImageBlob: vi.fn().mockResolvedValue(undefined),
  revokeAllCachedImageUrls: vi.fn(),
  resolveImageUrl: vi.fn().mockResolvedValue(''),
  loadImageBlob: vi.fn().mockResolvedValue(null),
}));

import { deleteCharactersBulk } from '../src/storage/db';
import { useTrackerStore } from '../src/state/useTrackerStore';

describe('useTrackerStore', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await useTrackerStore.getState().resetAllData();
  });

  it('initializes with default scene (Turn Marker + 4 shelf characters + 1 compendium Goblin)', () => {
    const state = useTrackerStore.getState();
    expect(state.shelfOrder).toHaveLength(5);
    expect(state.shelfOrder[0]).toBe(TURN_MARKER_ID);
    expect(state.compendiumOrder).toHaveLength(1);
    expect(state.turnNumber).toBe(1);
  });

  it('cycles turns forward and backward and updates round counter when passing turn marker', () => {
    const store = useTrackerStore.getState();
    expect(store.shelfOrder[0]).toBe(TURN_MARKER_ID);

    // Moving Turn Marker from start to end increments round to 2
    store.nextTurn();
    expect(useTrackerStore.getState().turnNumber).toBe(2);
    expect(useTrackerStore.getState().shelfOrder.at(-1)).toBe(TURN_MARKER_ID);

    // Moving Turn Marker back from end to start decrements round back to 1
    useTrackerStore.getState().lastTurn();
    expect(useTrackerStore.getState().turnNumber).toBe(1);
    expect(useTrackerStore.getState().shelfOrder[0]).toBe(TURN_MARKER_ID);
  });

  it('rolls initiatives, sorts highest-first after Turn Marker, resets round to 1, and logs', () => {
    useTrackerStore.getState().setTurnNumber(4);
    useTrackerStore.getState().rollInitiatives();

    const state = useTrackerStore.getState();
    expect(state.turnNumber).toBe(1);
    expect(state.shelfOrder[0]).toBe(TURN_MARKER_ID);
    expect(state.isLogOpen).toBe(true);

    const inits = state.shelfOrder
      .slice(1)
      .map((id) => state.characters[id].initiative);
    for (let i = 1; i < inits.length; i += 1) {
      expect(inits[i - 1]).toBeGreaterThanOrEqual(inits[i]);
    }
    expect(state.logs.at(-1)?.kind).toBe('initiative');
  });

  it('deletes selected characters completely without leaving zombies in state or DB', async () => {
    const charId = useTrackerStore.getState().shelfOrder[1];
    useTrackerStore.getState().selectCard(charId, 'shelf', false);
    await useTrackerStore.getState().removeSelected();

    const state = useTrackerStore.getState();
    expect(state.characters[charId]).toBeUndefined();
    expect(state.shelfOrder).not.toContain(charId);
    expect(state.selectedIds).toEqual([]);
    expect(deleteCharactersBulk).toHaveBeenCalledWith([charId]);
  });

  it('toggles statuses consistently across multi-selected characters', () => {
    const [, id1, id2] = useTrackerStore.getState().shelfOrder;
    useTrackerStore.getState().selectCard(id1, 'shelf', false);
    useTrackerStore.getState().selectCard(id2, 'shelf', true);

    useTrackerStore.getState().toggleStatusOnSelected('🔥');
    expect(useTrackerStore.getState().characters[id1].statuses).toContain('🔥');
    expect(useTrackerStore.getState().characters[id2].statuses).toContain('🔥');

    // Toggling again when all selected have it removes it from both
    useTrackerStore.getState().toggleStatusOnSelected('🔥');
    expect(useTrackerStore.getState().characters[id1].statuses).not.toContain('🔥');
    expect(useTrackerStore.getState().characters[id2].statuses).not.toContain('🔥');
  });

  it('appends selected compendium entries at the end of the initiative shelf with auto-numbering', () => {
    const compId = useTrackerStore.getState().compendiumOrder[0];
    useTrackerStore.getState().selectCard(compId, 'compendium', false);
    useTrackerStore.getState().addBlankOrSelectedCharacter();

    const state = useTrackerStore.getState();
    const shelfNames = state.shelfOrder
      .filter((id) => id !== TURN_MARKER_ID)
      .map((id) => state.characters[id].name);
    // Appended at the very end (after Hector), not inserted mid-shelf after Goblin 3
    expect(shelfNames.at(-1)).toBe('Goblin 4');
    // Original compendium entry remains untouched
    expect(state.compendiumOrder).toContain(compId);
  });

  it('saves selected shelf characters as clean copies into My Library', () => {
    const hectorId = useTrackerStore.getState().shelfOrder[4];
    useTrackerStore.getState().selectCard(hectorId, 'shelf', false);
    useTrackerStore.getState().saveSelectedToLibrary();

    const state = useTrackerStore.getState();
    expect(state.compendiumOrder).toHaveLength(2);
    const saved = state.characters[state.compendiumOrder[0]];
    expect(saved.name).toBe('Hector the Well-Endowed');
    expect(saved.initiative).toBe(0);
    expect(saved.statuses).toEqual([]);
  });

  it('clears the tracker without affecting My Library, and clears My Library without affecting the tracker', async () => {
    const initialCompId = useTrackerStore.getState().compendiumOrder[0];
    useTrackerStore.getState().setTurnNumber(5);

    // Clear Tracker -> shelf resets to [TURN_MARKER_ID] at Turn 1, My Library untouched
    await useTrackerStore.getState().clearTracker();
    let state = useTrackerStore.getState();
    expect(state.shelfOrder).toEqual([TURN_MARKER_ID]);
    expect(state.turnNumber).toBe(1);
    expect(state.compendiumOrder).toEqual([initialCompId]);
    expect(state.characters[initialCompId]).toBeDefined();

    // Add a character back to the shelf, then Clear Library -> shelf stays intact, My Library empties
    useTrackerStore.getState().addBlankOrSelectedCharacter();
    const addedShelfId = useTrackerStore.getState().shelfOrder[1];

    await useTrackerStore.getState().clearLibrary();
    state = useTrackerStore.getState();
    expect(state.compendiumOrder).toEqual([]);
    expect(state.characters[initialCompId]).toBeUndefined();
    expect(state.shelfOrder).toEqual([TURN_MARKER_ID, addedShelfId]);
    expect(state.characters[addedShelfId]).toBeDefined();
  });

  it('logs dice rolls and errors cleanly', () => {
    useTrackerStore.getState().executeRollExpression('1d20+5');
    const last = useTrackerStore.getState().logs.at(-1);
    expect(last?.kind).toBe('roll');
    expect(last?.roll?.expression).toBe('1d20+5');

    useTrackerStore.getState().executeRollExpression('2d6kh9');
    const errLog = useTrackerStore.getState().logs.at(-1);
    expect(errLog?.kind).toBe('error');
  });
});
