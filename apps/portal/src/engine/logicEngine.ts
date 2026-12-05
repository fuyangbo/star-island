import type { TeaTask } from '../types/game';

export interface CycleEvalResult {
  fullGroups: number;
  remainder: number;
  /** 0-based index into pattern array */
  answerIndex: number;
  explanation: string;
}

export function evaluateCyclePosition(patternLen: number, targetPosition: number): CycleEvalResult {
  const safeLen = Math.max(1, patternLen);
  const safePos = Math.max(1, targetPosition);
  const fullGroups = Math.floor(safePos / safeLen);
  const remainder = safePos % safeLen;
  const answerIndex = remainder === 0 ? safeLen - 1 : remainder - 1;

  const explanation =
    remainder === 0
      ? `${safePos} ÷ ${safeLen} = ${fullGroups} 组正好分完没有余数，所以就是每组的最后 1 个！`
      : `${safePos} ÷ ${safeLen} = ${fullGroups} 组……余 ${remainder} 个，所以就是下一组的第 ${remainder} 个！`;

  return {
    fullGroups,
    remainder,
    answerIndex,
    explanation
  };
}

export interface TeaScheduleResult {
  totalMinutes: number;
  parallelMinutes: number;
  serialMinutes: number;
  isOptimal: boolean;
  invalidParallelIds: string[];
  feedback: string;
}

export function evaluateTeaSchedule(
  parallelIds: string[],
  tasks: TeaTask[],
  boilMinutes: number,
  optimalMinutes: number
): TeaScheduleResult {
  const parallelSet = new Set(parallelIds);
  const invalidParallelIds: string[] = [];

  let serialBeforeOrAfter = 0;
  let parallelLoad = 0;

  for (const task of tasks) {
    if (parallelSet.has(task.id)) {
      if (!task.canRunWhileBoiling) {
        invalidParallelIds.push(task.id);
        serialBeforeOrAfter += task.minutes;
      } else {
        parallelLoad += task.minutes;
      }
    } else {
      serialBeforeOrAfter += task.minutes;
    }
  }

  const effectiveBoilWindow = Math.max(boilMinutes, parallelLoad);
  const totalMinutes = serialBeforeOrAfter + effectiveBoilWindow;

  if (invalidParallelIds.length > 0) {
    return {
      totalMinutes,
      parallelMinutes: parallelLoad,
      serialMinutes: serialBeforeOrAfter,
      isOptimal: false,
      invalidParallelIds,
      feedback: '哎呀，水壶还没洗好或还没接水，可没法一边烧水一边做它哦！把必须先做的放回主线吧～'
    };
  }

  if (totalMinutes <= optimalMinutes) {
    return {
      totalMinutes,
      parallelMinutes: parallelLoad,
      serialMinutes: serialBeforeOrAfter,
      isOptimal: true,
      invalidParallelIds: [],
      feedback: `统筹大师！烧水 ${boilMinutes} 分钟的同时顺手完成了其他准备，总共只花 ${totalMinutes} 分钟就泡好热茶啦！`
    };
  }

  return {
    totalMinutes,
    parallelMinutes: parallelLoad,
    serialMinutes: serialBeforeOrAfter,
    isOptimal: false,
    invalidParallelIds: [],
    feedback: `现在总共需要 ${totalMinutes} 分钟，看看哪些准备工作可以在「烧水 ${boilMinutes} 分钟」期间顺手一起做，还能更省时哦！`
  };
}

export type PancakeSideId = '1A' | '1B' | '2A' | '2B' | '3A' | '3B';

export interface PancakePlanResult {
  valid: boolean;
  allCooked: boolean;
  roundsUsed: number;
  totalMinutes: number;
  isOptimal: boolean;
  feedback: string;
}

const ALL_SIX_SIDES: PancakeSideId[] = ['1A', '1B', '2A', '2B', '3A', '3B'];

export function evaluatePancakePlan(
  rounds: Array<Array<PancakeSideId | null>>,
  perSideMinutes: number = 3
): PancakePlanResult {
  const activeRounds = rounds.filter((r) => r.some((slot) => slot !== null));
  const seen = new Set<PancakeSideId>();

  for (let i = 0; i < activeRounds.length; i++) {
    const slots = activeRounds[i]!.filter((s): s is PancakeSideId => s !== null);
    if (slots.length === 2 && slots[0]![0] === slots[1]![0]) {
      return {
        valid: false,
        allCooked: false,
        roundsUsed: activeRounds.length,
        totalMinutes: activeRounds.length * perSideMinutes,
        isOptimal: false,
        feedback: `第 ${i + 1} 锅里把同一张饼的正反面同时放进去了，一张饼一次只能烙一面哦！换另一张饼凑对吧～`
      };
    }
    for (const side of slots) {
      seen.add(side);
    }
  }

  const allCooked = ALL_SIX_SIDES.every((s) => seen.has(s));
  const roundsUsed = activeRounds.length;
  const totalMinutes = roundsUsed * perSideMinutes;

  if (!allCooked) {
    const missing = ALL_SIX_SIDES.length - seen.size;
    return {
      valid: true,
      allCooked: false,
      roundsUsed,
      totalMinutes,
      isOptimal: false,
      feedback: `已经排好了 ${seen.size} 面，还有 ${missing} 面小饼没下锅，继续往锅里安排吧！`
    };
  }

  if (roundsUsed <= 3) {
    return {
      valid: true,
      allCooked: true,
      roundsUsed,
      totalMinutes,
      isOptimal: true,
      feedback: `神级统筹！每锅都不浪费空位，3 锅只用 ${totalMinutes} 分钟就把 3 张饼全部烙得香喷喷！`
    };
  }

  return {
    valid: true,
    allCooked: true,
    roundsUsed,
    totalMinutes,
    isOptimal: false,
    feedback: `3 张饼都熟了（用了 ${roundsUsed} 锅 ${totalMinutes} 分钟）！不过有几锅空了半个位置，试试每锅都放满 2 面，能不能 3 锅（${3 * perSideMinutes} 分钟）搞定？`
  };
}

export interface DeduceEvalResult {
  isSolved: boolean;
  isComplete: boolean;
  hasDuplicate: boolean;
  feedback: string;
}

export function evaluateDeduceGrid(
  assignments: Record<string, string | null>,
  solution: Record<string, string>
): DeduceEvalResult {
  const keys = Object.keys(solution);
  const pickedValues: string[] = [];

  for (const k of keys) {
    const val = assignments[k];
    if (!val) {
      return {
        isSolved: false,
        isComplete: false,
        hasDuplicate: false,
        feedback: '还有小伙伴没找到对应的配对，在表格里点出每一行的 ✅ 吧！'
      };
    }
    pickedValues.push(val);
  }

  if (new Set(pickedValues).size !== keys.length) {
    return {
      isSolved: false,
      isComplete: true,
      hasDuplicate: true,
      feedback: '有两个小伙伴选了同一个答案啦！再看看每列只能有一个 ✅ 哦～'
    };
  }

  const allMatch = keys.every((k) => assignments[k] === solution[k]);
  if (allMatch) {
    return {
      isSolved: true,
      isComplete: true,
      hasDuplicate: false,
      feedback: '破案成功！每一条线索都严丝合缝，你是真正的逻辑小侦探！'
    };
  }

  return {
    isSolved: false,
    isComplete: true,
    hasDuplicate: false,
    feedback: '有一条线索还没对上号，再对照上面的线索卡逐条核对一下，肯定马上发现端倪！'
  };
}

export function getNimSafeNumbers(targetCount: number, maxStep: number): number[] {
  const period = maxStep + 1;
  const safe: number[] = [];
  for (let n = targetCount; n > 0; n -= period) {
    safe.unshift(n);
  }
  return safe;
}

export function computeAiNimMove(current: number, targetCount: number, maxStep: number): number {
  const remaining = Math.max(0, targetCount - current);
  if (remaining <= 0) return 1;
  if (remaining <= maxStep) return remaining;

  const period = maxStep + 1;
  const distToSafe = remaining % period;
  if (distToSafe >= 1 && distToSafe <= maxStep) {
    // Give child a fair chance to discover strategy on early moves, smart near finish
    if (remaining <= period * 2) {
      return distToSafe;
    }
    // Gentle buddy behavior on early turns: alternate friendly moves
    return Math.min(maxStep, distToSafe === 1 ? 1 : maxStep);
  }

  return 1;
}
