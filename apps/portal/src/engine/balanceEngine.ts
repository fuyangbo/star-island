import type {
  BalanceEvaluation,
  BalanceItem,
  BalanceStepOp,
  EquationState,
  EquationStepResult,
  TeacherPuzzle
} from '../types/game';

const EPSILON = 1e-6;
const MAX_TILT_DEG = 16;

function roundNice(n: number): number {
  return Math.round(n * 1000) / 1000;
}

export function formatWeight(n: number): string {
  const rounded = roundNice(n);
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

export function evaluateBalance(
  leftItems: BalanceItem[],
  rightItems: BalanceItem[]
): BalanceEvaluation {
  const leftWeight = roundNice(leftItems.reduce((sum, item) => sum + item.weight, 0));
  const rightWeight = roundNice(rightItems.reduce((sum, item) => sum + item.weight, 0));
  const diff = roundNice(rightWeight - leftWeight);

  if (Math.abs(diff) < EPSILON) {
    return {
      leftWeight,
      rightWeight,
      diff: 0,
      tiltAngle: 0,
      isBalanced: true,
      message: '太稳啦！天平完全水平，魔法能量解锁成功！'
    };
  }

  // 根据差值占最大单边重量的比例做柔和倾斜，避免微小差值就剧烈晃动
  const scaleBase = Math.max(leftWeight, rightWeight, 10);
  const rawAngle = (diff / scaleBase) * 28;
  const clamped = Math.max(-MAX_TILT_DEG, Math.min(MAX_TILT_DEG, Math.round(rawAngle * 10) / 10));
  const tiltAngle =
    diff > 0 ? Math.max(3, clamped) : Math.min(-3, clamped);

  const absDiff = formatWeight(Math.abs(diff));
  const message =
    diff < 0
      ? `左边更沉哦（重了 ${absDiff}），像跷跷板一样压下去啦，右边再加一点试试？`
      : `右边更沉哦（重了 ${absDiff}），试试从右边拿走一点点吧！`;

  return {
    leftWeight,
    rightWeight,
    diff,
    tiltAngle,
    isBalanced: false,
    message
  };
}

export function createEquationState(params: {
  leftUnknownCount: number;
  leftConstant: number;
  rightUnknownCount: number;
  rightConstant: number;
  unknownValue: number;
}): EquationState {
  return {
    leftUnknownCount: params.leftUnknownCount,
    leftConstant: roundNice(params.leftConstant),
    rightUnknownCount: params.rightUnknownCount,
    rightConstant: roundNice(params.rightConstant),
    unknownValue: roundNice(params.unknownValue),
    history: []
  };
}

export function isEquationSolved(state: EquationState): boolean {
  const leftIsSingleX =
    state.leftUnknownCount === 1 &&
    Math.abs(state.leftConstant) < EPSILON &&
    state.rightUnknownCount === 0;
  const rightIsSingleX =
    state.rightUnknownCount === 1 &&
    Math.abs(state.rightConstant) < EPSILON &&
    state.leftUnknownCount === 0;
  return leftIsSingleX || rightIsSingleX;
}

export function applyEquationStep(
  state: EquationState,
  op: BalanceStepOp
): EquationStepResult {
  if (op.kind === 'subtract-both') {
    if (state.leftConstant + EPSILON < op.value || state.rightConstant + EPSILON < op.value) {
      return {
        applied: false,
        state,
        feedback: `有一边没有足够的 ${formatWeight(op.value)} 克砝码可以拿走，换个办法试试看！`,
        solved: isEquationSolved(state)
      };
    }

    const next: EquationState = {
      ...state,
      leftConstant: roundNice(state.leftConstant - op.value),
      rightConstant: roundNice(state.rightConstant - op.value),
      history: [...state.history, op.label]
    };
    const solved = isEquationSolved(next);
    return {
      applied: true,
      state: next,
      feedback: solved
        ? `太棒啦！两边同时拿走 ${formatWeight(op.value)} 克后，一眼就看出神秘袋 = ${formatWeight(next.unknownValue)} 克！`
        : `漂亮！两边同时拿走 ${formatWeight(op.value)} 克，天平依然稳稳水平！`,
      solved
    };
  }

  if (op.kind === 'remove-unknown-both') {
    if (state.leftUnknownCount < op.value || state.rightUnknownCount < op.value) {
      return {
        applied: false,
        state,
        feedback: '不是两边都有足够的神秘袋可以同时拿走哦，先观察一下两边有什么一样的！',
        solved: isEquationSolved(state)
      };
    }

    const next: EquationState = {
      ...state,
      leftUnknownCount: state.leftUnknownCount - op.value,
      rightUnknownCount: state.rightUnknownCount - op.value,
      history: [...state.history, op.label]
    };
    const solved = isEquationSolved(next);
    return {
      applied: true,
      state: next,
      feedback: solved
        ? `哇！两边同时拿走 ${op.value} 个神秘袋后，答案直接现身啦！`
        : `机智！两边同时拿走 ${op.value} 个神秘袋，天平变得清爽多啦！`,
      solved
    };
  }

  // divide-both
  if (op.value <= 1) {
    return {
      applied: false,
      state,
      feedback: '平分的份数要大于 1 哦。',
      solved: isEquationSolved(state)
    };
  }

  const canDivide =
    state.leftUnknownCount % op.value === 0 &&
    state.rightUnknownCount % op.value === 0 &&
    Math.abs(state.leftConstant % op.value) < EPSILON &&
    Math.abs(state.rightConstant % op.value) < EPSILON;

  if (!canDivide) {
    return {
      applied: false,
      state,
      feedback: `现在直接平分成 ${op.value} 份会有零头，先拿走多余的小砝码再平分试试看！`,
      solved: isEquationSolved(state)
    };
  }

  const next: EquationState = {
    ...state,
    leftUnknownCount: state.leftUnknownCount / op.value,
    rightUnknownCount: state.rightUnknownCount / op.value,
    leftConstant: roundNice(state.leftConstant / op.value),
    rightConstant: roundNice(state.rightConstant / op.value),
    history: [...state.history, op.label]
  };
  const solved = isEquationSolved(next);
  return {
    applied: true,
    state: next,
    feedback: solved
      ? `破案啦！两边同时平分成 ${op.value} 份，1 个神秘袋正好 = ${formatWeight(next.unknownValue)} 克！`
      : `稳稳平分啦！天平两边同时变成原来的 1/${op.value}，依然平衡！`,
    solved
  };
}

export function clampTeacherRightCount(itemCount: number, rightItemCount?: number): number {
  const safeRight =
    typeof rightItemCount === 'number' && Number.isFinite(rightItemCount)
      ? Math.floor(rightItemCount)
      : 0;
  return Math.max(0, Math.min(itemCount - 1, safeRight));
}

export function getTeacherRightTotal(puzzle: TeacherPuzzle): number {
  const rightCount = clampTeacherRightCount(puzzle.itemCount, puzzle.rightItemCount);
  return roundNice(
    (puzzle.itemCount - rightCount) * puzzle.itemUnitWeight + puzzle.extraLeftWeight
  );
}

export function evaluateTeacherGuess(
  puzzle: TeacherPuzzle,
  guess: number
): { isCorrect: boolean; feedback: string } {
  if (Math.abs(guess - puzzle.itemUnitWeight) < EPSILON) {
    return {
      isCorrect: true,
      feedback: `答对啦！每个${puzzle.itemLabel}确实是 ${formatWeight(puzzle.itemUnitWeight)} 克，快请小老师盖章点评吧！`
    };
  }

  const rightCount = clampTeacherRightCount(puzzle.itemCount, puzzle.rightItemCount);
  const rightConstant = getTeacherRightTotal(puzzle);
  const leftGuessTotal = roundNice(puzzle.itemCount * guess + puzzle.extraLeftWeight);
  const rightGuessTotal = roundNice(rightCount * guess + rightConstant);

  if (guess > puzzle.itemUnitWeight) {
    return {
      isCorrect: false,
      feedback:
        rightCount > 0
          ? `哈哈，这个数偏大了一点！如果每个${puzzle.itemLabel}是 ${formatWeight(guess)} 克，左边会变成 ${formatWeight(leftGuessTotal)} 克，右边也会变成 ${formatWeight(rightGuessTotal)} 克，还是左边更重哦——小老师快讲讲怎么想！`
          : `哈哈，这个数偏大了一点！如果每个${puzzle.itemLabel}是 ${formatWeight(guess)} 克，左边就会变成 ${formatWeight(leftGuessTotal)} 克，比右边的 ${formatWeight(rightGuessTotal)} 克重哦——小老师快讲讲怎么想！`
    };
  }

  return {
    isCorrect: false,
    feedback:
      rightCount > 0
        ? `这个数偏小了一点！如果每个${puzzle.itemLabel}是 ${formatWeight(guess)} 克，左边是 ${formatWeight(leftGuessTotal)} 克，右边会变成 ${formatWeight(rightGuessTotal)} 克，托不起右边哦——小老师快来指点一下！`
        : `这个数偏小了一点！如果每个${puzzle.itemLabel}是 ${formatWeight(guess)} 克，左边只有 ${formatWeight(leftGuessTotal)} 克，托不起右边的 ${formatWeight(rightGuessTotal)} 克哦——小老师快来指点一下！`
  };
}

/** 根据小老师题面参数动态生成分步教学提示 */
export function buildTeacherHint(
  itemLabel: string,
  itemCount: number,
  rightItemCount: number,
  extraLeftWeight: number
): string {
  const safeRight = clampTeacherRightCount(itemCount, rightItemCount);
  const netLeft = Math.max(1, itemCount - safeRight);
  // 与 formatWeight 的 3 位小数展示精度对齐，避免极小浮点误差展示为「再拿走 0 克」
  const hasExtra = Math.round(extraLeftWeight * 1000) > 0;
  const extraText = formatWeight(extraLeftWeight);

  if (safeRight > 0) {
    if (netLeft === 1) {
      return hasExtra
        ? `先两边同时拿走 ${safeRight} 个${itemLabel}，再拿走 ${extraText} 克，就能直接算出 1 个${itemLabel}多重啦！`
        : `先两边同时拿走 ${safeRight} 个${itemLabel}，就能直接看出 1 个${itemLabel}多重啦！`;
    }
    return hasExtra
      ? `先两边同时拿走 ${safeRight} 个${itemLabel}，再拿走 ${extraText} 克，最后平分成 ${netLeft} 份！`
      : `先两边同时拿走 ${safeRight} 个${itemLabel}，再把剩下的平分成 ${netLeft} 份！`;
  }

  if (netLeft === 1) {
    return hasExtra
      ? `先两边同时拿走 ${extraText} 克小砝码，就能直接看出 1 个${itemLabel}多重啦！`
      : `左边只有 1 个${itemLabel}，直接看右盘总重量就知道答案啦！`;
  }

  return hasExtra
    ? `先两边同时拿走 ${extraText} 克小砝码，再平分成 ${netLeft} 份！`
    : `右边正好对应 ${netLeft} 个${itemLabel}，直接把右盘平分成 ${netLeft} 份就能算出 1 个${itemLabel}多重啦！`;
}
