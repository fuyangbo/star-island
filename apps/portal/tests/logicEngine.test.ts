import { describe, expect, it } from 'vitest';
import {
  computeAiNimMove,
  evaluateCyclePosition,
  evaluateDeduceGrid,
  evaluatePancakePlan,
  evaluateTeaSchedule,
  getNimSafeNumbers
} from '../src/engine/logicEngine';

describe('logicEngine', () => {
  it('computes repeating cycle groups and 1-based remainder position accurately', () => {
    // Pattern length 3, position 14 => 4 full groups + remainder 2 (index 1)
    const r1 = evaluateCyclePosition(3, 14);
    expect(r1.fullGroups).toBe(4);
    expect(r1.remainder).toBe(2);
    expect(r1.answerIndex).toBe(1);

    // Exact multiple: pattern length 4, position 20 => 5 full groups, remainder 0 => last item (index 3)
    const r2 = evaluateCyclePosition(4, 20);
    expect(r2.fullGroups).toBe(5);
    expect(r2.remainder).toBe(0);
    expect(r2.answerIndex).toBe(3);
  });

  it('computes parallel tea-making schedule minutes correctly', () => {
    const tasks = [
      { id: 'wash-pot', label: '洗水壶', emoji: '🫖', minutes: 1, canRunWhileBoiling: false },
      { id: 'fill-water', label: '接水', emoji: '💧', minutes: 1, canRunWhileBoiling: false },
      { id: 'wash-cup', label: '洗茶杯', emoji: '🍵', minutes: 2, canRunWhileBoiling: true },
      { id: 'find-tea', label: '找茶叶', emoji: '🍃', minutes: 1, canRunWhileBoiling: true }
    ];

    // Putting wash-cup & find-tea inside 8-min boiling window => 1 + 1 + 8 = 10 min
    const best = evaluateTeaSchedule(['wash-cup', 'find-tea'], tasks, 8, 10);
    expect(best.totalMinutes).toBe(10);
    expect(best.isOptimal).toBe(true);

    // Doing everything sequentially => 1 + 1 + 8 + 2 + 1 = 13 min
    const slow = evaluateTeaSchedule([], tasks, 8, 10);
    expect(slow.totalMinutes).toBe(13);
    expect(slow.isOptimal).toBe(false);
  });

  it('validates the classic 3-pancake 2-slot skillet scheduling puzzle', () => {
    // Optimal 3 rounds (9 minutes at 3 min/side)
    const optimal = evaluatePancakePlan(
      [
        ['1A', '2A'],
        ['1B', '3A'],
        ['2B', '3B']
      ],
      3
    );
    expect(optimal.valid).toBe(true);
    expect(optimal.allCooked).toBe(true);
    expect(optimal.totalMinutes).toBe(9);
    expect(optimal.isOptimal).toBe(true);

    // Invalid: cooking both sides of pancake 1 in the same round
    const impossible = evaluatePancakePlan(
      [
        ['1A', '1B'],
        ['2A', '3A'],
        ['2B', '3B']
      ],
      3
    );
    expect(impossible.valid).toBe(false);
    expect(impossible.isOptimal).toBe(false);
  });

  it('checks 3x3 deduction grid uniqueness and exact match', () => {
    const solution = { cat: 'red', dog: 'blue', rabbit: 'yellow' };
    expect(evaluateDeduceGrid(solution, solution).isSolved).toBe(true);

    const dup = evaluateDeduceGrid({ cat: 'red', dog: 'red', rabbit: 'yellow' }, solution);
    expect(dup.isSolved).toBe(false);
    expect(dup.hasDuplicate).toBe(true);
  });

  it('computes winning safe numbers and valid AI moves for Nim candy game', () => {
    // Target 12, maxStep 2 => safe numbers: [3, 6, 9, 12]
    expect(getNimSafeNumbers(12, 2)).toEqual([3, 6, 9, 12]);
    // Target 20, maxStep 2 => safe numbers: [2, 5, 8, 11, 14, 17, 20]
    expect(getNimSafeNumbers(20, 2)).toEqual([2, 5, 8, 11, 14, 17, 20]);

    const move = computeAiNimMove(7, 12, 2);
    expect(move).toBeGreaterThanOrEqual(1);
    expect(move).toBeLessThanOrEqual(2);
    expect(7 + move).toBeLessThanOrEqual(12);
  });
});
