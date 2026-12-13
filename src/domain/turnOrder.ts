import { TURN_MARKER_ID, type CharacterData } from './types';

export interface TurnOrderState {
  /** True when the Turn Marker itself sits at index 0 (start/end of round) */
  isAtRoundBoundary: boolean;
  /** Combatants in exact live shelf order (front of shelf = active turn) */
  queue: CharacterData[];
  /** Current lead combatant (queue[0]) */
  active: CharacterData | undefined;
  /** Combatant immediately following active (queue[1]) */
  onDeck: CharacterData | undefined;
  /** True when the Turn Marker lies between active and onDeck */
  nextStartsNewRound: boolean;
}

/**
 * Derives live turn progression directly from `shelfOrder`.
 * Because `nextTurn()` / `lastTurn()` cyclically rotate `shelfOrder`,
 * the front of `shelfOrder` (index 0 onward) is always the current turn.
 */
export function getTurnOrderState(
  shelfOrder: string[],
  characters: Record<string, CharacterData>,
): TurnOrderState {
  const isAtRoundBoundary = shelfOrder[0] === TURN_MARKER_ID;

  const queue: CharacterData[] = [];
  let activeIdx = -1;
  let onDeckIdx = -1;

  for (let i = 0; i < shelfOrder.length; i++) {
    const id = shelfOrder[i];
    if (id === TURN_MARKER_ID) continue;
    const char = characters[id];
    if (!char) continue;
    if (activeIdx === -1) activeIdx = i;
    else if (onDeckIdx === -1) onDeckIdx = i;
    queue.push(char);
  }

  const markerIdx = shelfOrder.indexOf(TURN_MARKER_ID);
  const nextStartsNewRound =
    !isAtRoundBoundary &&
    activeIdx >= 0 &&
    onDeckIdx > activeIdx &&
    markerIdx > activeIdx &&
    markerIdx < onDeckIdx;

  return {
    isAtRoundBoundary,
    queue,
    active: queue[0],
    onDeck: queue[1],
    nextStartsNewRound,
  };
}
