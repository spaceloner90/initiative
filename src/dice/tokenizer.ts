export type TextSegment =
  | { type: 'text'; text: string }
  | { type: 'roll'; display: string; expression: string };

/**
 * Pure tokenizer that splits plain text into text and clickable roll segments.
 * Handles:
 *  - Dice formulas: "2d6 + 5", "1d8", "3d6-1"
 *  - Parenthesized modifiers: "(-1)", "(+4)"
 *  - Standalone signed modifiers preceded by start/whitespace: "+4", "-2"
 */
export function tokenizeRollText(input: string): TextSegment[] {
  if (!input) return [];

  const regex =
    /\b(\d+d\d+(?:\s*[+-]\s*\d+)?)\b|\((\s*[+-]\s*\d+)\)|(^|\s)([+-]\d+)\b/gi;

  const segments: TextSegment[] = [];
  let lastIndex = 0;

  for (const match of input.matchAll(regex)) {
    const fullMatch = match[0];
    const index = match.index ?? 0;

    const standardRoll = match[1];
    const parenMod = match[2];
    const standalonePrefix = match[3];
    const standaloneMod = match[4];

    if (index > lastIndex) {
      segments.push({ type: 'text', text: input.slice(lastIndex, index) });
    }

    if (standardRoll) {
      segments.push({
        type: 'roll',
        display: standardRoll,
        expression: standardRoll.replace(/\s+/g, ''),
      });
    } else if (parenMod) {
      const normalized = parenMod.replace(/\s+/g, '');
      segments.push({
        type: 'roll',
        display: fullMatch,
        expression: `1d20${normalized}`,
      });
    } else if (standaloneMod) {
      if (standalonePrefix) {
        segments.push({ type: 'text', text: standalonePrefix });
      }
      segments.push({
        type: 'roll',
        display: standaloneMod,
        expression: `1d20${standaloneMod}`,
      });
    }

    lastIndex = index + fullMatch.length;
  }

  if (lastIndex < input.length) {
    segments.push({ type: 'text', text: input.slice(lastIndex) });
  }

  return segments;
}
