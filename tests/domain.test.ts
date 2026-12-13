import { describe, expect, it } from 'vitest';
import { matchesChallengeFilter, parseChallenge } from '../src/domain/challenge';
import { getNextDuplicateInfo } from '../src/domain/naming';
import { normalizeEntryToCharacter, rawCompendiumEntrySchema } from '../src/domain/schemas';
import { getTurnOrderState } from '../src/domain/turnOrder';
import { TURN_MARKER_ID, type CharacterData } from '../src/domain/types';

describe('challenge rating parser & filter', () => {
  it('parses integers, fractions, negatives, and CR prefixes safely', () => {
    expect(parseChallenge('1/4')).toEqual({ label: '1/4', numeric: 0.25 });
    expect(parseChallenge('1/8')).toEqual({ label: '1/8', numeric: 0.125 });
    expect(parseChallenge('CR 10')).toEqual({ label: '10', numeric: 10 });
    expect(parseChallenge('-1')).toEqual({ label: '-1', numeric: -1 });
    expect(parseChallenge('0')).toEqual({ label: '0', numeric: 0 });
  });

  it('returns null for invalid or malicious inputs', () => {
    expect(parseChallenge('')).toBeNull();
    expect(parseChallenge('1/0')).toBeNull();
    expect(parseChallenge('alert(1)')).toBeNull();
  });

  it('filters correctly across inclusive fractional and negative ranges', () => {
    const quarter = { label: '1/4', numeric: 0.25 };
    const negOne = { label: '-1', numeric: -1 };
    const none = { label: '', numeric: Number.NaN };

    expect(matchesChallengeFilter(quarter, '1/8', '1/2')).toBe(true);
    expect(matchesChallengeFilter(quarter, '1', '')).toBe(false);
    expect(matchesChallengeFilter(negOne, '-1', '0')).toBe(true);
    expect(matchesChallengeFilter(none, '', '')).toBe(true);
    expect(matchesChallengeFilter(none, '0', '')).toBe(false);
  });
});

describe('duplicate naming helper', () => {
  it('increments existing numbered copies and identifies insertion anchor', () => {
    const existing = [
      { id: '1', name: 'Goblin 1' },
      { id: '2', name: 'Goblin 2' },
      { id: '3', name: 'Hector' },
    ];
    expect(getNextDuplicateInfo('Goblin', existing)).toEqual({
      nextName: 'Goblin 3',
      insertAfterId: '2',
    });
    expect(getNextDuplicateInfo('Goblin 1', existing)).toEqual({
      nextName: 'Goblin 3',
      insertAfterId: '2',
    });
  });

  it('starts at 1 when copying into an empty shelf and preserves blank names', () => {
    expect(getNextDuplicateInfo('Orc', [])).toEqual({
      nextName: 'Orc 1',
      insertAfterId: null,
    });
    expect(getNextDuplicateInfo('   ', [{ id: '1', name: 'Goblin' }])).toEqual({
      nextName: '',
      insertAfterId: null,
    });
  });
});

describe('compendium schema normalization', () => {
  it('validates minimal custom entries and assigns defaults', () => {
    const parsed = rawCompendiumEntrySchema.parse({
      name: 'Bandit',
      hp: '11',
      challenge: '1/8',
    });
    const char = normalizeEntryToCharacter(parsed, 'fixed-id');
    expect(char.id).toBe('fixed-id');
    expect(char.hp).toBe(11);
    expect(char.totalHp).toBe(11);
    expect(char.challenge).toEqual({ label: '1/8', numeric: 0.125 });
    expect(char.system).toBe('custom');
  });
});

describe('turn order state helper', () => {
  const makeChar = (id: string, name: string): CharacterData => ({
    id,
    system: 'custom',
    name,
    hp: 10,
    totalHp: 10,
    initiative: 0,
    initiativeBonus: 0,
    statuses: [],
    bgColor: 'bg-red-500',
    bgImageKey: '',
    challenge: { label: '', numeric: Number.NaN },
    notes: '',
  });

  it('tracks active combatant, on-deck combatant, and round boundaries as shelfOrder rotates', () => {
    const chars = {
      a: makeChar('a', 'Alice'),
      b: makeChar('b', 'Bob'),
      c: makeChar('c', 'Carol'),
    };

    // Start: Turn Marker at front
    let state = getTurnOrderState([TURN_MARKER_ID, 'a', 'b', 'c'], chars);
    expect(state.isAtRoundBoundary).toBe(true);
    expect(state.active?.name).toBe('Alice');
    expect(state.onDeck?.name).toBe('Bob');
    expect(state.nextStartsNewRound).toBe(false);

    // Step 1: Turn Marker rotates to end -> Alice is active
    state = getTurnOrderState(['a', 'b', 'c', TURN_MARKER_ID], chars);
    expect(state.isAtRoundBoundary).toBe(false);
    expect(state.active?.name).toBe('Alice');
    expect(state.onDeck?.name).toBe('Bob');
    expect(state.nextStartsNewRound).toBe(false);

    // Step 2: Bob is active, Carol is on deck
    state = getTurnOrderState(['b', 'c', TURN_MARKER_ID, 'a'], chars);
    expect(state.active?.name).toBe('Bob');
    expect(state.onDeck?.name).toBe('Carol');
    expect(state.nextStartsNewRound).toBe(false);

    // Step 3: Carol is active, Turn Marker separates Carol from Alice
    state = getTurnOrderState(['c', TURN_MARKER_ID, 'a', 'b'], chars);
    expect(state.active?.name).toBe('Carol');
    expect(state.onDeck?.name).toBe('Alice');
    expect(state.nextStartsNewRound).toBe(true);
  });
});
