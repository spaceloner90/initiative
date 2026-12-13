import type { ChallengeRating } from './types';

/**
 * Safely parses CR/Level inputs like "1/4", "1/8", "10", "-1", "CR 5", or 0.25.
 * Never uses eval() or Function().
 */
export function parseChallenge(input: string | number | null | undefined): ChallengeRating | null {
  if (input === null || input === undefined) return null;
  if (typeof input === 'number') {
    if (!Number.isFinite(input)) return null;
    return { label: String(input), numeric: input };
  }

  let raw = input.trim();
  if (!raw) return null;
  if (/^cr\s+/i.test(raw)) {
    raw = raw.replace(/^cr\s+/i, '').trim();
  }

  // Exact fraction: e.g. 1/4, 1/8, -1/2
  const fracMatch = raw.match(/^([+-]?\d+)\s*\/\s*(\d+)$/);
  if (fracMatch) {
    const num = Number(fracMatch[1]);
    const den = Number(fracMatch[2]);
    if (den === 0 || !Number.isFinite(num) || !Number.isFinite(den)) return null;
    return { label: `${num}/${den}`, numeric: num / den };
  }

  // Plain integer or decimal
  if (/^[+-]?\d+(?:\.\d+)?$/.test(raw)) {
    const numeric = Number(raw);
    if (!Number.isFinite(numeric)) return null;
    return { label: raw, numeric };
  }

  return null;
}

export function parseChallengeOrDefault(
  input: string | number | null | undefined,
  fallback: ChallengeRating = { label: '', numeric: Number.NaN },
): ChallengeRating {
  return parseChallenge(input) ?? fallback;
}

export function matchesChallengeFilter(
  challenge: ChallengeRating,
  minInput: string,
  maxInput: string,
): boolean {
  const minParsed = parseChallenge(minInput);
  const maxParsed = parseChallenge(maxInput);

  if (!minParsed && !maxParsed) return true;
  if (Number.isNaN(challenge.numeric)) return false;
  if (minParsed && challenge.numeric < minParsed.numeric) return false;
  if (maxParsed && challenge.numeric > maxParsed.numeric) return false;
  return true;
}
