import { describe, expect, it } from 'vitest';
import {
  buildLetterTiles,
  evaluateSpelling,
  extractSpellingTarget,
  getNextHintIndex,
  normalizeSpellingSource,
} from './vocabSpelling';

describe('vocabSpelling pure helpers', () => {
  it('normalizes trailing punctuation and extra spaces while preserving word gaps', () => {
    expect(normalizeSpellingSource('  Sunny!  ')).toBe('Sunny');
    expect(normalizeSpellingSource('ice   cream.')).toBe('ice cream');
    expect(normalizeSpellingSource('Take a walk?')).toBe('Take a walk');
  });

  it('extracts lowercase letters and preserves space / static slots for phrases and hyphens', () => {
    const single = extractSpellingTarget('Sunny.');
    expect(single.letters).toEqual(['s', 'u', 'n', 'n', 'y']);
    expect(single.slots).toEqual([
      { kind: 'letter', letter: 's', letterIndex: 0 },
      { kind: 'letter', letter: 'u', letterIndex: 1 },
      { kind: 'letter', letter: 'n', letterIndex: 2 },
      { kind: 'letter', letter: 'n', letterIndex: 3 },
      { kind: 'letter', letter: 'y', letterIndex: 4 },
    ]);

    const phrase = extractSpellingTarget('ice cream');
    expect(phrase.letters).toEqual(['i', 'c', 'e', 'c', 'r', 'e', 'a', 'm']);
    expect(phrase.slots.filter((s) => s.kind === 'space')).toHaveLength(1);
    expect(phrase.slots[3]).toEqual({ kind: 'space' });
    expect(phrase.slots[4]).toEqual({ kind: 'letter', letter: 'c', letterIndex: 3 });

    const multiWord = extractSpellingTarget('Take a walk!');
    expect(multiWord.letters).toEqual(['t', 'a', 'k', 'e', 'a', 'w', 'a', 'l', 'k']);
    expect(multiWord.slots.filter((s) => s.kind === 'space')).toHaveLength(2);

    const hyphenated = extractSpellingTarget('in-line skate');
    expect(hyphenated.letters).toEqual([
      'i', 'n', 'l', 'i', 'n', 'e', 's', 'k', 'a', 't', 'e',
    ]);
    expect(hyphenated.slots.some((s) => s.kind === 'static' && s.text === '-')).toBe(
      true,
    );
  });

  it('builds shuffled tiles with 2-3 distractors and unique IDs for repeated letters', () => {
    const shortTiles = buildLetterTiles('tea', 'seed-1');
    // 3 字母短词应补 3 个干扰块 -> 共 6 块
    expect(shortTiles).toHaveLength(6);
    expect(shortTiles.filter((t) => !t.isDistractor)).toHaveLength(3);
    expect(shortTiles.filter((t) => t.isDistractor)).toHaveLength(3);

    const repeatedTiles = buildLetterTiles('noodles', 'round-0');
    const ids = new Set(repeatedTiles.map((t) => t.id));
    expect(ids.size).toBe(repeatedTiles.length);

    const nonDistractors = repeatedTiles.filter((t) => !t.isDistractor);
    const distractors = repeatedTiles.filter((t) => t.isDistractor);
    expect(nonDistractors.map((t) => t.char).sort()).toEqual(
      ['n', 'o', 'o', 'd', 'l', 'e', 's'].sort(),
    );
    expect(distractors.length).toBeGreaterThanOrEqual(2);
    expect(distractors.length).toBeLessThanOrEqual(3);

    // 同 seed 确定性一致
    expect(buildLetterTiles('noodles', 'round-0')).toEqual(repeatedTiles);
    // 至少有一项打乱顺序
    expect(
      repeatedTiles
        .slice(0, 7)
        .map((t) => t.char)
        .join(''),
    ).not.toBe('noodles');
  });

  it('evaluates full match, partial match, case insensitivity, and wrong letters', () => {
    const ok = evaluateSpelling('Ice Cream!', ['I', 'c', 'e', 'C', 'r', 'e', 'a', 'm']);
    expect(ok.isComplete).toBe(true);
    expect(ok.isCorrect).toBe(true);
    expect(ok.correctCount).toBe(8);
    expect(ok.totalLetters).toBe(8);
    expect(ok.statuses.every((s) => s === 'correct')).toBe(true);

    const wrong = evaluateSpelling('sunny', ['s', 'a', 'n', 'n', 'y']);
    expect(wrong.isComplete).toBe(true);
    expect(wrong.isCorrect).toBe(false);
    expect(wrong.correctCount).toBe(4);
    expect(wrong.statuses).toEqual(['correct', 'wrong', 'correct', 'correct', 'correct']);

    const partial = evaluateSpelling('sunny', ['s', 'u']);
    expect(partial.isComplete).toBe(false);
    expect(partial.isCorrect).toBe(false);
    expect(partial.statuses).toEqual(['correct', 'correct', 'empty', 'empty', 'empty']);
  });

  it('finds next hint index for empty, partially correct, mismatched, and solved inputs', () => {
    expect(getNextHintIndex('sunny', [])).toBe(0);
    expect(getNextHintIndex('sunny', ['s', 'u'])).toBe(2);
    expect(getNextHintIndex('sunny', ['s', 'x', 'n'])).toBe(1);
    expect(getNextHintIndex('sunny', ['s', 'u', 'n', 'n', 'y'])).toBe(-1);
    expect(getNextHintIndex('???', [])).toBe(-1);
  });
});
