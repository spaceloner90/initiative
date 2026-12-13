/**
 * Computes the next serialized name when duplicating a combatant on a target shelf.
 * - Blank names stay blank.
 * - "Goblin" with existing ["Goblin"] -> "Goblin 2"
 * - "Goblin" with existing ["Goblin 1", "Goblin 3"] -> "Goblin 4"
 * - "Goblin 2" with existing ["Goblin 1", "Goblin 2"] -> "Goblin 3"
 */
export function getNextDuplicateInfo(
  originalName: string,
  existingItems: Array<{ id: string; name: string }>,
): { nextName: string; insertAfterId: string | null } {
  const trimmed = originalName.trim();
  if (!trimmed) {
    return { nextName: '', insertAfterId: null };
  }

  const trailingNum = trimmed.match(/^(.+?)\s+(\d+)$/);
  const baseName = trailingNum ? trailingNum[1].trim() : trimmed;
  const escapedBase = baseName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const matcher = new RegExp(`^${escapedBase}(?:\\s+(\\d+))?$`, 'i');

  let highestNumber = 0;
  let highestId: string | null = null;

  for (const item of existingItems) {
    const match = item.name.trim().match(matcher);
    if (!match) continue;
    const currentNum = match[1] ? parseInt(match[1], 10) : 1;
    if (currentNum >= highestNumber) {
      highestNumber = currentNum;
      highestId = item.id;
    }
  }

  if (highestNumber === 0) {
    return { nextName: `${baseName} 1`, insertAfterId: null };
  }

  return {
    nextName: `${baseName} ${highestNumber + 1}`,
    insertAfterId: highestId,
  };
}
