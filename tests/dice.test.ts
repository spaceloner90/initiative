import { describe, expect, it } from 'vitest';
import { evaluateDiceExpression, evaluateMathExpression } from '../src/dice/parser';
import { tokenizeRollText } from '../src/dice/tokenizer';

describe('dice parser & math evaluator', () => {
  it('evaluates basic arithmetic with operator precedence and parentheses', () => {
    expect(evaluateMathExpression('18 - 5')).toBe(13);
    expect(evaluateMathExpression('10 + 4 * 2')).toBe(18);
    expect(evaluateMathExpression('(10 + 4) * 2')).toBe(28);
    expect(evaluateMathExpression('-5 + 12')).toBe(7);
    expect(evaluateMathExpression('15 / 2')).toBe(8);
  });

  it('rejects code injection and falls back cleanly in math mode', () => {
    expect(evaluateMathExpression('alert(1)', 42)).toBe(42);
    expect(evaluateMathExpression('process.exit()', 10)).toBe(10);
    expect(evaluateMathExpression('2d6', 99)).toBe(99);
    expect(evaluateMathExpression('', 7)).toBe(7);
  });

  it('rolls standard dice notation with deterministic RNG', () => {
    // RNG sequence producing rolls: 4, 6 on 2d6 (floor(0.5*6)+1=4, floor(0.9*6)+1=6)
    const seq = [0.5, 0.9];
    let idx = 0;
    const rng = () => seq[idx++ % seq.length];

    const res = evaluateDiceExpression('2d6 + 3', rng);
    expect(res.total).toBe(13);
    expect(res.breakdowns).toHaveLength(1);
    expect(res.breakdowns[0].rolls).toEqual([4, 6]);
    expect(res.breakdownText).toContain('2d6: [4, 6]');
  });

  it('supports keep-highest (kh) and keep-lowest (kl) advantage/disadvantage', () => {
    // On d20: 0.1 -> 3, 0.85 -> 18
    const seq = [0.1, 0.85];
    let i1 = 0;
    const adv = evaluateDiceExpression('2d20kh1 + 5', () => seq[i1++]);
    expect(adv.total).toBe(23);
    expect(adv.breakdowns[0].kept).toEqual([18]);

    let i2 = 0;
    const dis = evaluateDiceExpression('2d20kl1 + 5', () => seq[i2++]);
    expect(dis.total).toBe(8);
    expect(dis.breakdowns[0].kept).toEqual([3]);
  });

  it('throws clear errors on invalid keep counts or division by zero', () => {
    expect(() => evaluateDiceExpression('2d20kh3')).toThrow(/Cannot keep 3 dice/);
    expect(() => evaluateDiceExpression('2d20kh0')).toThrow(/Invalid number to keep/);
    expect(() => evaluateDiceExpression('10 / 0')).toThrow(/Division by zero/);
    expect(() => evaluateDiceExpression('(1d6 + 2')).toThrow(/closing parenthesis/i);
  });
});

describe('inline roll text tokenizer', () => {
  it('extracts dice expressions, parenthesized modifiers, and standalone modifiers', () => {
    const segments = tokenizeRollText(
      'Melee Weapon Attack: +4 to hit, STR (-1). Hit: 5 (1d6 + 2) slashing.',
    );
    const rolls = segments.filter((s) => s.type === 'roll');
    expect(rolls).toEqual([
      { type: 'roll', display: '+4', expression: '1d20+4' },
      { type: 'roll', display: '(-1)', expression: '1d20-1' },
      { type: 'roll', display: '1d6 + 2', expression: '1d6+2' },
    ]);
  });

  it('preserves plain text verbatim without dropping characters', () => {
    const input = 'Hits for 2d8+4 piercing and +6 to hit.';
    const segments = tokenizeRollText(input);
    const reconstructed = segments
      .map((s) => (s.type === 'text' ? s.text : s.display))
      .join('');
    expect(reconstructed).toBe(input);
  });
});
