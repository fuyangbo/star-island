import { describe, expect, it } from 'vitest';
import {
  MENTAL_MATH_ROUND_SIZE,
  checkMentalMathAnswer,
  formatMentalMathDuration,
  generateMentalMathRound,
  getMentalMathStorageKey,
  loadMentalMathRecord,
  saveMentalMathRoundRecord,
  summarizeMentalMathRound,
  type MentalMathQuestionResult,
  type MinimalKeyValueStorage
} from '../src/engine/mentalMathEngine';
import type { GradeLevel } from '../src/types/game';

function makeMemoryStorage(): MinimalKeyValueStorage {
  const map = new Map<string, string>();
  return {
    getItem(key) {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key, value) {
      map.set(key, value);
    }
  };
}

describe('mentalMathEngine 口算热身营题库与判题引擎', () => {
  it('按 4-6 年级上/下册人教版大纲生成 10 题，带巧算步骤且同种子可复现', () => {
    const grades: GradeLevel[] = [4, 5, 6];
    const semesters = ['upper', 'lower'] as const;

    for (const grade of grades) {
      for (const semester of semesters) {
        const roundA = generateMentalMathRound(grade, semester, 20261215);
        const roundB = generateMentalMathRound(grade, semester, 20261215);
        expect(roundA).toHaveLength(MENTAL_MATH_ROUND_SIZE);
        expect(roundA.map((q) => q.prompt)).toEqual(roundB.map((q) => q.prompt));

        const prompts = new Set<string>();
        for (const q of roundA) {
          expect(q.grade).toBe(grade);
          expect(q.semester).toBe(semester);
          expect(q.prompt.trim().length).toBeGreaterThan(3);
          expect(q.tip.trim().length).toBeGreaterThan(6);
          expect(Number.isFinite(q.answer)).toBe(true);
          expect(checkMentalMathAnswer(q, q.answerText).ok).toBe(true);
          prompts.add(q.prompt);
        }
        expect(prompts.size).toBeGreaterThanOrEqual(8);
      }
    }
  });

  it('判题支持去首尾空格、全角字符与等价小数，拒收非法输入', () => {
    const qDec = { answer: 2.5, answerText: '2.5' };
    expect(checkMentalMathAnswer(qDec, '  2.50  ').ok).toBe(true);
    expect(checkMentalMathAnswer(qDec, '02.500').ok).toBe(true);
    expect(checkMentalMathAnswer(qDec, '２．５').ok).toBe(true);
    expect(checkMentalMathAnswer(qDec, '2.51').ok).toBe(false);
    expect(checkMentalMathAnswer(qDec, '').ok).toBe(false);
    expect(checkMentalMathAnswer(qDec, '2.5e0').ok).toBe(false);
    expect(checkMentalMathAnswer(qDec, 'abc').ok).toBe(false);

    const qInt = { answer: 4, answerText: '4' };
    expect(checkMentalMathAnswer(qInt, '4.0').ok).toBe(true);
    expect(checkMentalMathAnswer(qInt, '04').ok).toBe(true);
    expect(checkMentalMathAnswer(qInt, '4.0001').ok).toBe(false);
  });

  it('汇总成绩正确计算正确率、连对、错题回炉列表与星星奖励档位', () => {
    const makeResults = (flags: boolean[]): MentalMathQuestionResult[] =>
      flags.map((ok, i) => ({
        questionId: `q-${i + 1}`,
        prompt: `${i + 1} + 1 =`,
        topic: '口算',
        tip: '凑十法',
        expectedText: String(i + 2),
        userInput: ok ? String(i + 2) : '999',
        ok
      }));

    // 满分 10/10 -> 3 颗星
    const perfect = summarizeMentalMathRound(makeResults(Array(10).fill(true)), 85_000);
    expect(perfect.accuracy).toBe(100);
    expect(perfect.maxStreak).toBe(10);
    expect(perfect.stars).toBe(3);
    expect(perfect.passed).toBe(true);
    expect(perfect.wrongQuestions).toHaveLength(0);

    // 6/10 -> 60% 达标 2 颗星，连对 4 题，4 题入错题列表
    const passed = summarizeMentalMathRound(
      makeResults([true, true, false, true, true, true, true, false, false, false]),
      120_000
    );
    expect(passed.accuracy).toBe(60);
    expect(passed.maxStreak).toBe(4);
    expect(passed.stars).toBe(2);
    expect(passed.passed).toBe(true);
    expect(passed.wrongQuestions).toHaveLength(4);

    // 5/10 -> 50% 不给星
    const failed = summarizeMentalMathRound(
      makeResults([true, false, true, false, true, false, true, false, true, false]),
      95_000
    );
    expect(failed.accuracy).toBe(50);
    expect(failed.maxStreak).toBe(1);
    expect(failed.stars).toBe(0);
    expect(failed.passed).toBe(false);
  });

  it('按 childScope 隔离本机记录，跨日重置今日次数并安全处理损坏 JSON', () => {
    const store = makeMemoryStorage();
    const day1 = new Date(2026, 11, 15, 10, 0, 0);
    const day2 = new Date(2026, 11, 16, 9, 0, 0);

    expect(getMentalMathStorageKey('child-a')).toBe('star-os:mental-math:child-a');
    expect(getMentalMathStorageKey('')).toBe('star-os:mental-math:local');

    const round1 = summarizeMentalMathRound(
      Array.from({ length: 10 }, (_, i) => ({
        questionId: `a-${i}`,
        prompt: '1+1=',
        topic: '口算',
        tip: '口算',
        expectedText: '2',
        userInput: i < 8 ? '2' : '3',
        ok: i < 8
      })),
      92_000
    );

    const recA1 = saveMentalMathRoundRecord('child-a', round1, day1, store);
    expect(recA1.todayRounds).toBe(1);
    expect(recA1.bestAccuracy).toBe(80);
    expect(recA1.bestTimeMs).toBe(92_000);
    expect(recA1.bestStreak).toBe(8);

    // 孩子 B 完全隔离
    const recB = loadMentalMathRecord('child-b', day1, store);
    expect(recB.todayRounds).toBe(0);
    expect(recB.bestAccuracy).toBe(0);
    expect(recB.bestTimeMs).toBeNull();

    // 次日加载自动重置今日次数，保留历史最佳
    const recADay2 = loadMentalMathRecord('child-a', day2, store);
    expect(recADay2.todayRounds).toBe(0);
    expect(recADay2.totalRounds).toBe(1);
    expect(recADay2.bestAccuracy).toBe(80);
    expect(recADay2.bestTimeMs).toBe(92_000);

    // 损坏 JSON 安全回退
    store.setItem(getMentalMathStorageKey('child-c'), '{corrupted');
    const recC = loadMentalMathRecord('child-c', day2, store);
    expect(recC.todayRounds).toBe(0);
    expect(recC.bestTimeMs).toBeNull();

    expect(formatMentalMathDuration(125_000)).toBe('02:05');
  });
});
