import { describe, expect, it } from 'vitest';
import {
  checkFriendlyPair,
  evaluateFractionSum,
  evaluatePotionNumericAnswer,
  evaluateSplitChoice
} from '../src/engine/potionEngine';
import type { PotionToken, SplitOption } from '../src/types/game';

describe('potionEngine', () => {
  it('matches additive friendly pairs for integers and decimals', () => {
    const a: PotionToken = { id: 't1', label: '28', value: 28, color: '#f59e0b' };
    const b: PotionToken = { id: 't2', label: '72', value: 72, color: '#3b82f6' };
    const c: PotionToken = { id: 't3', label: '45', value: 45, color: '#10b981' };

    expect(checkFriendlyPair(a, b, 100, 'add').matched).toBe(true);
    expect(checkFriendlyPair(a, c, 100, 'add').matched).toBe(false);

    const d1: PotionToken = { id: 'd1', label: '3.7', value: 3.7, color: '#f59e0b' };
    const d2: PotionToken = { id: 'd2', label: '6.3', value: 6.3, color: '#3b82f6' };
    expect(checkFriendlyPair(d1, d2, 10, 'add').matched).toBe(true);
  });

  it('matches multiplicative friendly pairs like 25x4=100 and 0.25x4=1', () => {
    const p1: PotionToken = { id: 'm1', label: '25', value: 25, color: '#f59e0b' };
    const p2: PotionToken = { id: 'm2', label: '4', value: 4, color: '#3b82f6' };
    expect(checkFriendlyPair(p1, p2, 100, 'multiply').matched).toBe(true);

    const f1: PotionToken = { id: 'f1', label: '0.25', value: 0.25, color: '#10b981' };
    const f2: PotionToken = { id: 'f2', label: '4', value: 4, color: '#ec4899' };
    expect(checkFriendlyPair(f1, f2, 1, 'multiply').matched).toBe(true);
  });

  it('evaluates split shortcut strategy with gentle feedback', () => {
    const options: SplitOption[] = [
      {
        id: 'opt-a',
        label: '25 × (4 × 3)',
        visualBlocks: ['25 × 4 = 100', '× 3'],
        isBest: true,
        feedback: '太棒啦！找到 25 和 4 凑成 100！'
      },
      {
        id: 'opt-b',
        label: '25 × (6 + 6)',
        visualBlocks: ['25 × 6', '+ 25 × 6'],
        isBest: false,
        feedback: '这样算也对，不过试试找 25 的黄金好朋友 4 会更轻松哦！'
      }
    ];

    expect(evaluateSplitChoice(options, 'opt-a').isBest).toBe(true);
    expect(evaluateSplitChoice(options, 'opt-b').isBest).toBe(false);
    expect(evaluateSplitChoice(options, 'opt-b').feedback).toContain('4');
  });

  it('evaluates fraction/percentage cake slices cleanly without floating-point errors', () => {
    const slices: PotionToken[] = [
      { id: 's1', label: '1/2', value: 0.5, color: '#f59e0b' },
      { id: 's2', label: '1/4', value: 0.25, color: '#10b981' },
      { id: 's3', label: '25%', value: 0.25, color: '#3b82f6' }
    ];

    const exact = evaluateFractionSum(slices, 1);
    expect(exact.isMatched).toBe(true);
    expect(exact.percent).toBe(100);

    const under = evaluateFractionSum(slices.slice(0, 2), 1);
    expect(under.isMatched).toBe(false);
    expect(under.status).toBe('under');

    const over = evaluateFractionSum([...slices, slices[1]!], 1);
    expect(over.isMatched).toBe(false);
    expect(over.status).toBe('over');
  });

  it('evaluates numeric split-shortcut answers with gentle hints and decimal tolerance', () => {
    expect(evaluatePotionNumericAnswer('', 145).isCorrect).toBe(false);
    expect(evaluatePotionNumericAnswer('abc', 145).isCorrect).toBe(false);

    const tooHigh = evaluatePotionNumericAnswer('155', 145);
    expect(tooHigh.isCorrect).toBe(false);
    expect(tooHigh.feedback).toContain('偏大');

    const tooLow = evaluatePotionNumericAnswer('135', 145);
    expect(tooLow.isCorrect).toBe(false);
    expect(tooLow.feedback).toContain('偏小');

    const okInt = evaluatePotionNumericAnswer('145', 145);
    expect(okInt.isCorrect).toBe(true);
    expect(okInt.parsedValue).toBe(145);

    const okDec = evaluatePotionNumericAnswer('8.0', 8);
    expect(okDec.isCorrect).toBe(true);
  });
});
