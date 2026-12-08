import { describe, expect, it } from 'vitest';
import {
  applyEquationStep,
  buildTeacherHint,
  clampTeacherRightCount,
  createEquationState,
  evaluateBalance,
  evaluateTeacherGuess,
  getTeacherRightTotal
} from '../src/engine/balanceEngine';
import type { BalanceItem, BalanceStepOp } from '../src/types/game';

describe('balanceEngine', () => {
  it('computes balanced state with zero tilt angle when both sides match', () => {
    const left: BalanceItem[] = [{ id: 'a', label: '蜂蜜罐', emoji: '🍯', weight: 18 }];
    const right: BalanceItem[] = [
      { id: 'w1', label: '10克', emoji: '⚖️', weight: 10 },
      { id: 'w2', label: '8克', emoji: '⚖️', weight: 8 }
    ];

    const res = evaluateBalance(left, right);
    expect(res.isBalanced).toBe(true);
    expect(res.leftWeight).toBe(18);
    expect(res.rightWeight).toBe(18);
    expect(res.tiltAngle).toBe(0);
  });

  it('tilts smoothly toward heavier side and clamps extreme angles', () => {
    const left: BalanceItem[] = [{ id: 'a', label: '大南瓜', emoji: '🎃', weight: 100 }];
    const right: BalanceItem[] = [{ id: 'w1', label: '5克', emoji: '⚖️', weight: 5 }];

    const leftHeavy = evaluateBalance(left, right);
    expect(leftHeavy.isBalanced).toBe(false);
    expect(leftHeavy.tiltAngle).toBe(-16);
    expect(leftHeavy.message).toContain('左边');

    const rightHeavy = evaluateBalance(right, left);
    expect(rightHeavy.tiltAngle).toBe(16);
    expect(rightHeavy.message).toContain('右边');
  });

  it('handles floating point decimal weights for grade 5 cleanly', () => {
    const left: BalanceItem[] = [{ id: 'd1', label: '蓝莓酱', emoji: '🫐', weight: 0.3 }];
    const right: BalanceItem[] = [
      { id: 'd2', label: '0.1', emoji: '⚖️', weight: 0.1 },
      { id: 'd3', label: '0.2', emoji: '⚖️', weight: 0.2 }
    ];

    const res = evaluateBalance(left, right);
    expect(res.isBalanced).toBe(true);
    expect(res.tiltAngle).toBe(0);
  });

  it('applies simultaneous equation steps for grade 5 and detects solved state', () => {
    // 2x + 4 = 18  (x = 7)
    const initial = createEquationState({
      leftUnknownCount: 2,
      leftConstant: 4,
      rightUnknownCount: 0,
      rightConstant: 18,
      unknownValue: 7
    });

    const subOp: BalanceStepOp = {
      id: 'sub4',
      label: '两边同时拿走 4 克',
      kind: 'subtract-both',
      value: 4
    };
    const afterSub = applyEquationStep(initial, subOp);
    expect(afterSub.applied).toBe(true);
    expect(afterSub.solved).toBe(false);
    expect(afterSub.state.leftUnknownCount).toBe(2);
    expect(afterSub.state.leftConstant).toBe(0);
    expect(afterSub.state.rightConstant).toBe(14);

    const divOp: BalanceStepOp = {
      id: 'div2',
      label: '两边同时平分成 2 份',
      kind: 'divide-both',
      value: 2
    };
    const afterDiv = applyEquationStep(afterSub.state, divOp);
    expect(afterDiv.applied).toBe(true);
    expect(afterDiv.solved).toBe(true);
    expect(afterDiv.state.leftUnknownCount).toBe(1);
    expect(afterDiv.state.rightConstant).toBe(7);
  });

  it('prevents invalid equation division before constants are divisible and explains gently', () => {
    // 2x + 3 = 15
    const initial = createEquationState({
      leftUnknownCount: 2,
      leftConstant: 3,
      rightUnknownCount: 0,
      rightConstant: 15,
      unknownValue: 6
    });
    const badDiv: BalanceStepOp = {
      id: 'div2',
      label: '两边同时平分成 2 份',
      kind: 'divide-both',
      value: 2
    };
    const res = applyEquationStep(initial, badDiv);
    expect(res.applied).toBe(false);
    expect(res.state).toEqual(initial);
    expect(res.feedback).toContain('先');
  });

  it('supports removing unknown bags from both sides (3x = x + 10)', () => {
    const initial = createEquationState({
      leftUnknownCount: 3,
      leftConstant: 0,
      rightUnknownCount: 1,
      rightConstant: 10,
      unknownValue: 5
    });
    const removeX: BalanceStepOp = {
      id: 'rem-x',
      label: '两边同时拿走 1 个神秘袋',
      kind: 'remove-unknown-both',
      value: 1
    };
    const step1 = applyEquationStep(initial, removeX);
    expect(step1.applied).toBe(true);
    expect(step1.state.leftUnknownCount).toBe(2);
    expect(step1.state.rightUnknownCount).toBe(0);
    expect(step1.state.rightConstant).toBe(10);
  });

  it('computes teacher-mode right total and evaluates parent guess gently', () => {
    const puzzle = {
      itemEmoji: '🍓',
      itemLabel: '草莓盒',
      itemCount: 3,
      itemUnitWeight: 6,
      extraLeftWeight: 4,
      hintText: '先把多出来的 4 克拿走试试看'
    };

    expect(getTeacherRightTotal(puzzle)).toBe(22);
    expect(evaluateTeacherGuess(puzzle, 6).isCorrect).toBe(true);
    const wrong = evaluateTeacherGuess(puzzle, 8);
    expect(wrong.isCorrect).toBe(false);
    expect(wrong.feedback).toContain('偏大');
  });

  it('supports two-sided teacher equations and clamps invalid rightItemCount safely', () => {
    // 4x + 5 = 1x + 23 => x = 6, right constant = (4 - 1)*6 + 5 = 23
    const twoSided = {
      itemEmoji: '🐼',
      itemLabel: '熊猫积木',
      itemCount: 4,
      rightItemCount: 1,
      itemUnitWeight: 6,
      extraLeftWeight: 5,
      hintText: '先两边同时拿走 1 个熊猫积木'
    };
    expect(getTeacherRightTotal(twoSided)).toBe(23);
    expect(evaluateTeacherGuess(twoSided, 6).isCorrect).toBe(true);
    const tooBig = evaluateTeacherGuess(twoSided, 8);
    expect(tooBig.isCorrect).toBe(false);
    expect(tooBig.feedback).toContain('37');
    expect(tooBig.feedback).toContain('31');
    const tooSmall = evaluateTeacherGuess(twoSided, 4);
    expect(tooSmall.isCorrect).toBe(false);
    expect(tooSmall.feedback).toContain('21');
    expect(tooSmall.feedback).toContain('27');

    // Invalid rightItemCount >= itemCount must clamp to itemCount - 1 so right constant stays > 0
    const invalid = { ...twoSided, itemCount: 2, rightItemCount: 5, extraLeftWeight: 0 };
    expect(clampTeacherRightCount(2, 5)).toBe(1);
    expect(clampTeacherRightCount(3, -2)).toBe(0);
    expect(clampTeacherRightCount(3)).toBe(0);
    expect(getTeacherRightTotal(invalid)).toBe(6);
    expect(evaluateTeacherGuess(invalid, 6).isCorrect).toBe(true);
  });

  it('builds dynamic teacher hints across two-sided, single-sided, zero-extra, and net-1 boundaries', () => {
    const twoSidedWithExtra = buildTeacherHint('火箭模型', 4, 1, 4);
    expect(twoSidedWithExtra).toContain('拿走 1 个火箭模型');
    expect(twoSidedWithExtra).toContain('4 克');
    expect(twoSidedWithExtra).toContain('平分成 3 份');

    const twoSidedNoExtra = buildTeacherHint('草莓盒', 5, 2, 0);
    expect(twoSidedNoExtra).toContain('拿走 2 个草莓盒');
    expect(twoSidedNoExtra).toContain('平分成 3 份');
    expect(twoSidedNoExtra).not.toContain('0 克');

    const singleSidedWithExtra = buildTeacherHint('熊猫积木', 3, 0, 6);
    expect(singleSidedWithExtra).toContain('6 克小砝码');
    expect(singleSidedWithExtra).toContain('平分成 3 份');

    const singleSidedNoExtra = buildTeacherHint('小蛋糕', 2, 0, 0);
    expect(singleSidedNoExtra).toContain('平分成 2 份');
    expect(singleSidedNoExtra).toContain('小蛋糕');
    expect(singleSidedNoExtra).not.toContain('0 克');

    expect(buildTeacherHint('绘本套装', 3, 9, 2)).toBe(
      '先两边同时拿走 2 个绘本套装，再拿走 2 克，就能直接算出 1 个绘本套装多重啦！'
    );
    expect(buildTeacherHint('绘本套装', 3, 9, 0)).toBe(
      '先两边同时拿走 2 个绘本套装，就能直接看出 1 个绘本套装多重啦！'
    );
    // 极小浮点误差（formatWeight 会舍入为 0）不应出现「再拿走 0 克」
    expect(buildTeacherHint('绘本套装', 3, 0, 0.0001)).not.toContain('0 克');
  });
});
