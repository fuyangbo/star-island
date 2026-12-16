import { describe, expect, it } from 'vitest';
import {
  POETRY_QUIZ_BANK,
  getPoetryQuestionsForGrade,
  pickPoetryQuizRound
} from '../src/data/chinesePoetryQuiz';
import type { GradeLevel } from '../src/types/game';

describe('chinesePoetryQuiz', () => {
  it('provides at least 18 unique high-quality questions covering grades 4–6 and both question types', () => {
    expect(POETRY_QUIZ_BANK.length).toBeGreaterThanOrEqual(18);

    const ids = new Set<string>();
    for (const q of POETRY_QUIZ_BANK) {
      expect(ids.has(q.id)).toBe(false);
      ids.add(q.id);
      expect(q.sourceTitle.trim().length).toBeGreaterThan(0);
      expect(q.author.trim().length).toBeGreaterThan(0);
      expect(q.prompt.trim().length).toBeGreaterThan(0);
      expect(q.explanation.trim().length).toBeGreaterThan(5);
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.correctIndex).toBeGreaterThanOrEqual(0);
      expect(q.correctIndex).toBeLessThanOrEqual(3);
    }

    for (const grade of [4, 5, 6] as const satisfies readonly GradeLevel[]) {
      const list = getPoetryQuestionsForGrade(grade);
      expect(list.length).toBeGreaterThanOrEqual(6);
      expect(list.some((q) => q.type === 'line-relay')).toBe(true);
      expect(list.some((q) => q.type === 'word-meaning')).toBe(true);
    }
  });

  it('picks 5 grade-matched questions per round, prioritizing unmastered IDs and balancing question types', () => {
    const fixedRng = () => 0.25;
    for (const grade of [4, 5, 6] as const satisfies readonly GradeLevel[]) {
      const round = pickPoetryQuizRound(grade, [], 5, fixedRng);
      expect(round).toHaveLength(5);
      expect(new Set(round.map((q) => q.id)).size).toBe(5);
      expect(round.every((q) => q.grade === grade)).toBe(true);
      expect(round.some((q) => q.type === 'line-relay')).toBe(true);
      expect(round.some((q) => q.type === 'word-meaning')).toBe(true);
    }

    // 当已掌握 3 题时，优先抽出本年级尚未掌握的 5 题
    const grade4 = getPoetryQuestionsForGrade(4);
    const masteredThree = grade4.slice(0, 3).map((q) => q.id);
    const unmasteredFive = new Set(grade4.slice(3).map((q) => q.id));
    const picked = pickPoetryQuizRound(4, masteredThree, 5, fixedRng);
    expect(picked).toHaveLength(5);
    expect(picked.every((q) => unmasteredFive.has(q.id))).toBe(true);
  });

  it('shuffles options per picked question while preserving the exact correct answer and leaving POETRY_QUIZ_BANK untouched', () => {
    const bankSnapshot = POETRY_QUIZ_BANK.map((q) => ({
      id: q.id,
      options: [...q.options],
      correctIndex: q.correctIndex
    }));

    const seenCorrectIndices = new Set<number>();
    let seed = 1;
    const lcgRng = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let roundIdx = 0; roundIdx < 10; roundIdx += 1) {
      const round = pickPoetryQuizRound(5, [], 5, lcgRng);
      for (const q of round) {
        const original = POETRY_QUIZ_BANK.find((item) => item.id === q.id)!;
        expect(q.options[q.correctIndex]).toBe(original.options[original.correctIndex]);
        expect(new Set(q.options)).toEqual(new Set(original.options));
        seenCorrectIndices.add(q.correctIndex);
      }
    }

    // 选项洗牌后正确答案应分布在多个位置，而不是全部固定在 0/1
    expect(seenCorrectIndices.size).toBeGreaterThanOrEqual(3);

    // 原题库数组和每题选项/索引均未被原地修改
    for (let i = 0; i < POETRY_QUIZ_BANK.length; i += 1) {
      expect(POETRY_QUIZ_BANK[i]!.options).toEqual(bankSnapshot[i]!.options);
      expect(POETRY_QUIZ_BANK[i]!.correctIndex).toBe(bankSnapshot[i]!.correctIndex);
    }
  });
});
