/**
 * Safe recursive-descent parser & evaluator for dice notation and basic arithmetic.
 * Supports: +, -, *, /, unary +/-, parentheses, and dice terms like 2d6, 2d20kh1, 4d6kl3.
 * Never uses eval() or Function().
 */

export type RngFn = () => number;

export interface DiceTermBreakdown {
  term: string;
  rolls: number[];
  kept: number[];
  wasFiltered: boolean;
  subtotal: number;
}

export interface RollEvaluation {
  expression: string;
  total: number;
  breakdowns: DiceTermBreakdown[];
  breakdownText: string;
}

type Token =
  | { type: 'number'; value: number }
  | { type: 'dice'; count: number; sides: number; keep?: { mode: 'kh' | 'kl'; count: number }; raw: string }
  | { type: 'op'; value: '+' | '-' | '*' | '/' }
  | { type: 'lparen' }
  | { type: 'rparen' };

const MAX_DICE_COUNT = 500;
const MAX_DICE_SIDES = 10000;

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }

    if (ch === '+' || ch === '-' || ch === '*' || ch === '/') {
      tokens.push({ type: 'op', value: ch });
      i += 1;
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i += 1;
      continue;
    }

    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i += 1;
      continue;
    }

    // Check dice notation first: e.g. 2d20kh1, d20, 4d6kl3
    const rest = input.slice(i);
    const diceMatch = rest.match(/^(\d*)d(\d+)(?:(kh|kl)(\d+))?/i);
    if (diceMatch) {
      const count = diceMatch[1] ? parseInt(diceMatch[1], 10) : 1;
      const sides = parseInt(diceMatch[2], 10);
      if (count <= 0 || count > MAX_DICE_COUNT) {
        throw new Error(`Invalid dice count in "${diceMatch[0]}".`);
      }
      if (sides <= 0 || sides > MAX_DICE_SIDES) {
        throw new Error(`Invalid die size in "${diceMatch[0]}".`);
      }

      let keep: { mode: 'kh' | 'kl'; count: number } | undefined;
      if (diceMatch[3] && diceMatch[4]) {
        const mode = diceMatch[3].toLowerCase() as 'kh' | 'kl';
        const keepCount = parseInt(diceMatch[4], 10);
        if (keepCount <= 0) {
          throw new Error(`Invalid number to keep in "${diceMatch[0]}".`);
        }
        if (keepCount > count) {
          throw new Error(
            `Cannot keep ${keepCount} dice; only ${count} rolled in "${diceMatch[0]}".`,
          );
        }
        keep = { mode, count: keepCount };
      }

      tokens.push({ type: 'dice', count, sides, keep, raw: diceMatch[0] });
      i += diceMatch[0].length;
      continue;
    }

    // Plain number (integer or decimal)
    const numMatch = rest.match(/^\d+(?:\.\d+)?/);
    if (numMatch) {
      tokens.push({ type: 'number', value: Number(numMatch[0]) });
      i += numMatch[0].length;
      continue;
    }

    throw new Error(`Unexpected character "${ch}" in expression.`);
  }

  return tokens;
}

class ExpressionParser {
  private pos = 0;
  readonly breakdowns: DiceTermBreakdown[] = [];

  constructor(
    private readonly tokens: Token[],
    private readonly rng: RngFn,
    private readonly allowDice: boolean,
  ) {}

  parse(): number {
    if (this.tokens.length === 0) {
      throw new Error('Expression is empty.');
    }
    const result = this.parseAddSub();
    if (this.pos < this.tokens.length) {
      throw new Error('Unexpected trailing input in expression.');
    }
    if (!Number.isFinite(result)) {
      throw new Error('Result is not a finite number.');
    }
    return result;
  }

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private consume(): Token {
    return this.tokens[this.pos++];
  }

  private parseAddSub(): number {
    let left = this.parseMulDiv();
    while (true) {
      const next = this.peek();
      if (next?.type === 'op' && (next.value === '+' || next.value === '-')) {
        this.consume();
        const right = this.parseMulDiv();
        left = next.value === '+' ? left + right : left - right;
      } else {
        break;
      }
    }
    return left;
  }

  private parseMulDiv(): number {
    let left = this.parseUnary();
    while (true) {
      const next = this.peek();
      if (next?.type === 'op' && (next.value === '*' || next.value === '/')) {
        this.consume();
        const right = this.parseUnary();
        if (next.value === '/') {
          if (right === 0) throw new Error('Division by zero.');
          left = left / right;
        } else {
          left = left * right;
        }
      } else {
        break;
      }
    }
    return left;
  }

  private parseUnary(): number {
    const next = this.peek();
    if (next?.type === 'op' && (next.value === '+' || next.value === '-')) {
      this.consume();
      const val = this.parseUnary();
      return next.value === '-' ? -val : val;
    }
    return this.parsePrimary();
  }

  private parsePrimary(): number {
    const token = this.peek();
    if (!token) {
      throw new Error('Unexpected end of expression.');
    }

    if (token.type === 'number') {
      this.consume();
      return token.value;
    }

    if (token.type === 'dice') {
      if (!this.allowDice) {
        throw new Error(`Dice notation "${token.raw}" is not allowed in arithmetic fields.`);
      }
      this.consume();
      const rolls: number[] = [];
      for (let i = 0; i < token.count; i += 1) {
        rolls.push(Math.floor(this.rng() * token.sides) + 1);
      }

      let kept = [...rolls];
      let wasFiltered = false;
      if (token.keep) {
        wasFiltered = true;
        const sorted = [...rolls].sort((a, b) => a - b);
        kept =
          token.keep.mode === 'kh'
            ? sorted.slice(-token.keep.count)
            : sorted.slice(0, token.keep.count);
      }

      const subtotal = kept.reduce((acc, n) => acc + n, 0);
      this.breakdowns.push({
        term: token.raw,
        rolls,
        kept,
        wasFiltered,
        subtotal,
      });
      return subtotal;
    }

    if (token.type === 'lparen') {
      this.consume();
      const val = this.parseAddSub();
      const closing = this.peek();
      if (closing?.type !== 'rparen') {
        throw new Error('Missing closing parenthesis.');
      }
      this.consume();
      return val;
    }

    throw new Error('Unexpected token in expression.');
  }
}

export function evaluateDiceExpression(
  expression: string,
  rng: RngFn = Math.random,
): RollEvaluation {
  const trimmed = expression.trim();
  const tokens = tokenize(trimmed);
  const parser = new ExpressionParser(tokens, rng, true);
  const total = Math.round(parser.parse());

  const breakdownText = parser.breakdowns
    .map((b) => {
      const base = `${b.term}: [${b.rolls.join(', ')}]`;
      return b.wasFiltered ? `${base} → Kept [${b.kept.join(', ')}]` : base;
    })
    .join('; ');

  return {
    expression: trimmed,
    total,
    breakdowns: parser.breakdowns,
    breakdownText,
  };
}

/**
 * Safely evaluates inline HP / Initiative arithmetic like "18 - 5" or "10 + 4".
 * Returns fallback if the expression is invalid.
 */
export function evaluateMathExpression(input: string, fallback = 0): number {
  const trimmed = input.trim();
  if (!trimmed) return fallback;
  try {
    const tokens = tokenize(trimmed);
    const parser = new ExpressionParser(tokens, Math.random, false);
    return Math.round(parser.parse());
  } catch {
    return fallback;
  }
}
