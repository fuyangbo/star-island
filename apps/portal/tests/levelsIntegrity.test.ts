import { describe, expect, it } from 'vitest';
import {
  BALANCE_LEVELS,
  GEOMETRY_LEVELS,
  LOGIC_LEVELS,
  POTION_LEVELS
} from '../src/data/levels';
import {
  applyEquationStep,
  createEquationState,
  evaluateBalance
} from '../src/engine/balanceEngine';
import { evaluateAngleCombine, evaluateGridShape } from '../src/engine/geometryEngine';
import {
  computeAiNimMove,
  evaluateCyclePosition,
  evaluateDeduceGrid,
  evaluatePancakePlan,
  evaluateTeaSchedule,
  getNimSafeNumbers
} from '../src/engine/logicEngine';
import { checkFriendlyPair, evaluateFractionSum } from '../src/engine/potionEngine';
import type { BalanceItem, BalanceLevel, GeometryLevel, GradeLevel, LogicLevel } from '../src/types/game';

const EXPECTED_COUNTS: Record<
  GradeLevel,
  { balance: number; potion: number; geometry: number; logic: number }
> = {
  4: { balance: 8, potion: 8, geometry: 6, logic: 6 },
  5: { balance: 6, potion: 6, geometry: 6, logic: 6 },
  6: { balance: 6, potion: 6, geometry: 6, logic: 6 }
};

const LEGACY_BALANCE_IDS: ReadonlyArray<{ id: string; grade: GradeLevel }> = [
  { id: 'bal-g4-1', grade: 4 },
  { id: 'bal-g4-2', grade: 4 },
  { id: 'bal-g4-3', grade: 4 },
  { id: 'bal-g4-4', grade: 4 },
  { id: 'bal-g4-5', grade: 4 },
  { id: 'bal-g4-6', grade: 4 },
  { id: 'bal-g4-7', grade: 4 },
  { id: 'bal-g4-8', grade: 4 },
  { id: 'bal-g5-1', grade: 5 },
  { id: 'bal-g5-2', grade: 5 },
  { id: 'bal-g5-3', grade: 5 },
  { id: 'bal-g5-4', grade: 5 },
  { id: 'bal-g6-1', grade: 6 },
  { id: 'bal-g6-2', grade: 6 },
  { id: 'bal-g6-3', grade: 6 }
];

const LEGACY_POTION_IDS: ReadonlyArray<{ id: string; grade: GradeLevel }> = [
  { id: 'pot-g4-1', grade: 4 },
  { id: 'pot-g4-2', grade: 4 },
  { id: 'pot-g4-3', grade: 4 },
  { id: 'pot-g4-4', grade: 4 },
  { id: 'pot-g4-5', grade: 4 },
  { id: 'pot-g4-6', grade: 4 },
  { id: 'pot-g4-7', grade: 4 },
  { id: 'pot-g4-8', grade: 4 },
  { id: 'pot-g5-1', grade: 5 },
  { id: 'pot-g5-2', grade: 5 },
  { id: 'pot-g5-3', grade: 5 },
  { id: 'pot-g5-4', grade: 5 },
  { id: 'pot-g6-1', grade: 6 },
  { id: 'pot-g6-2', grade: 6 },
  { id: 'pot-g6-3', grade: 6 }
];

const LEGACY_GEOMETRY_IDS: ReadonlyArray<{ id: string; grade: GradeLevel }> = [
  { id: 'geo-g4-1', grade: 4 },
  { id: 'geo-g4-2', grade: 4 },
  { id: 'geo-g4-3', grade: 4 },
  { id: 'geo-g4-4', grade: 4 },
  { id: 'geo-g4-5', grade: 4 },
  { id: 'geo-g4-6', grade: 4 },
  { id: 'geo-g5-1', grade: 5 },
  { id: 'geo-g5-2', grade: 5 },
  { id: 'geo-g5-3', grade: 5 },
  { id: 'geo-g6-1', grade: 6 },
  { id: 'geo-g6-2', grade: 6 },
  { id: 'geo-g6-3', grade: 6 }
];

const LEGACY_LOGIC_IDS: ReadonlyArray<{ id: string; grade: GradeLevel }> = [
  { id: 'log-g4-1', grade: 4 },
  { id: 'log-g4-2', grade: 4 },
  { id: 'log-g4-3', grade: 4 },
  { id: 'log-g4-4', grade: 4 },
  { id: 'log-g4-5', grade: 4 },
  { id: 'log-g4-6', grade: 4 },
  { id: 'log-g5-1', grade: 5 },
  { id: 'log-g5-2', grade: 5 },
  { id: 'log-g5-3', grade: 5 },
  { id: 'log-g6-1', grade: 6 },
  { id: 'log-g6-2', grade: 6 },
  { id: 'log-g6-3', grade: 6 }
];

function canSolveEquationWithBfs(level: BalanceLevel): boolean {
  const leftUnknownCount = level.leftItems.filter((i) => i.isUnknown).length;
  const leftConstant = level.leftItems
    .filter((i) => !i.isUnknown)
    .reduce((sum, i) => sum + i.weight, 0);
  const rightUnknownCount = level.rightInitialItems.filter((i) => i.isUnknown).length;
  const rightConstant = level.rightInitialItems
    .filter((i) => !i.isUnknown)
    .reduce((sum, i) => sum + i.weight, 0);

  const initial = createEquationState({
    leftUnknownCount,
    leftConstant,
    rightUnknownCount,
    rightConstant,
    unknownValue: level.unknownAnswer ?? 0
  });

  const ops = level.equationOps ?? [];
  const queue = [initial];
  const visited = new Set<string>([
    `${initial.leftUnknownCount}|${initial.leftConstant}|${initial.rightUnknownCount}|${initial.rightConstant}`
  ]);

  while (queue.length > 0 && visited.size < 500) {
    const state = queue.shift()!;
    for (const op of ops) {
      const res = applyEquationStep(state, op);
      if (!res.applied) continue;
      if (res.solved) {
        const solvedVal =
          res.state.leftUnknownCount === 1 ? res.state.rightConstant : res.state.leftConstant;
        if (Math.abs(solvedVal - (level.unknownAnswer ?? -1)) < 1e-6) {
          return true;
        }
      }
      const key = `${res.state.leftUnknownCount}|${res.state.leftConstant}|${res.state.rightUnknownCount}|${res.state.rightConstant}`;
      if (!visited.has(key)) {
        visited.add(key);
        queue.push(res.state);
      }
    }
  }
  return false;
}

function findBalancedPaletteSubset(
  level: BalanceLevel,
  maxAddedItems = 12
): BalanceItem[] | null {
  const palette = level.palette;
  const leftSum = level.leftItems.reduce((s, i) => s + i.weight, 0);
  const initialRightSum = level.rightInitialItems.reduce((s, i) => s + i.weight, 0);
  const targetAdd = Math.round((leftSum - initialRightSum) * 1000);
  if (targetAdd < 0) return null;
  if (targetAdd === 0) return [];

  const chosen: BalanceItem[] = [];
  const dfs = (startIdx: number, remaining: number): boolean => {
    if (remaining === 0) {
      return evaluateBalance(level.leftItems, [...level.rightInitialItems, ...chosen]).isBalanced;
    }
    if (remaining < 0 || chosen.length >= maxAddedItems) return false;

    for (let i = startIdx; i < palette.length; i++) {
      const item = palette[i]!;
      const unitWeight = Math.round(item.weight * 1000);
      if (unitWeight <= 0 || unitWeight > remaining) continue;
      chosen.push(item);
      if (dfs(i, remaining - unitWeight)) return true;
      chosen.pop();
    }
    return false;
  };

  return dfs(0, targetAdd) ? [...chosen] : null;
}

function canSolveGridBuild(level: GeometryLevel): boolean {
  const cols = level.gridCols ?? 6;
  const rows = level.gridRows ?? 4;
  for (let w = 1; w <= cols; w++) {
    for (let h = 1; h <= rows; h++) {
      const keys: string[] = [];
      for (let x = 0; x < w; x++) {
        for (let y = 0; y < h; y++) {
          keys.push(`${x},${y}`);
        }
      }
      const res = evaluateGridShape(keys, {
        targetArea: level.targetArea,
        targetPerimeter: level.targetPerimeter,
        requireConnected: level.requireConnected ?? true
      });
      if (res.isMatched) return true;
    }
  }
  return false;
}

function verifyDissectDimensions(level: GeometryLevel): void {
  const dims = level.dimensions ?? {};
  switch (level.scene) {
    case 'stair-perimeter':
      expect((dims.width! + dims.height!) * 2).toBe(level.correctAnswer);
      break;
    case 'l-area-split':
      expect(dims.topW! * dims.topH! + dims.botW! * dims.botH!).toBe(level.correctAnswer);
      break;
    case 'parallelogram-rect':
      expect(dims.base! * dims.height!).toBe(level.correctAnswer);
      break;
    case 'triangle-double':
      expect((dims.base! * dims.height!) / 2).toBe(level.correctAnswer);
      break;
    case 'trapezoid-double':
      expect(((dims.top! + dims.bottom!) * dims.height!) / 2).toBe(level.correctAnswer);
      break;
    case 'circle-moon-shift':
      expect(dims.side! * dims.side!).toBe(level.correctAnswer);
      break;
    case 'ring-path-area':
      expect(Math.round((dims.side! * dims.side! - dims.circleArea!) * 100) / 100).toBe(
        level.correctAnswer
      );
      break;
    case 'rhombus-kite':
      expect((dims.d1! * dims.d2!) / 2).toBe(level.correctAnswer);
      break;
    case 'cylinder-unfold':
      expect(dims.circumference! * dims.height!).toBe(level.correctAnswer);
      break;
    case 'cube-net-opposite':
      expect(typeof level.correctAnswer).toBe('string');
      break;
  }
}

function permuteIds(items: string[]): string[][] {
  if (items.length <= 1) return [items];
  const result: string[][] = [];
  for (let i = 0; i < items.length; i++) {
    const head = items[i]!;
    const rest = [...items.slice(0, i), ...items.slice(i + 1)];
    for (const tail of permuteIds(rest)) {
      result.push([head, ...tail]);
    }
  }
  return result;
}

const FOUR_BY_FOUR_CLUE_PREDICATES: Record<
  string,
  (assignment: Record<string, string>) => boolean
> = {
  'log-g5-6': (a) =>
    a.wu === 'soccer' &&
    a.chen !== 'choir' &&
    a.chen !== 'calligraphy' &&
    a.lin !== 'soccer' &&
    a.lin !== 'calligraphy' &&
    a.zhou !== 'choir' &&
    a.lin !== 'robot',
  'log-g6-5': (a) =>
    a.qingdao === 'ship' &&
    a.beijing !== 'plane' &&
    a.beijing !== 'bus' &&
    a.shanghai !== 'bus' &&
    a.chengdu !== 'plane'
};

function canChildWinOptimalNim(level: LogicLevel): boolean {
  const target = level.targetCount!;
  const maxStep = level.maxStep!;
  const safeSet = new Set(getNimSafeNumbers(target, maxStep));
  let count = level.whoGoesFirst === 'ai' ? 1 : 0;

  for (let round = 0; round < target; round++) {
    // Child turn: find smallest safe number reachable in 1..maxStep
    let childMove = 1;
    for (let step = 1; step <= maxStep; step++) {
      if (count + step === target || safeSet.has(count + step)) {
        childMove = step;
        break;
      }
    }
    count = Math.min(target, count + childMove);
    if (count >= target) return true;

    const aiMove = computeAiNimMove(count, target, maxStep);
    count = Math.min(target, count + aiMove);
    if (count >= target) return false;
  }
  return false;
}

describe('levels data integrity across grades 4, 5, and 6', () => {
  it('provides exactly 76 levels across 4 workshops (G4=28, G5=24, G6+=24) and preserves all 54 legacy IDs', () => {
    const total =
      BALANCE_LEVELS.length +
      POTION_LEVELS.length +
      GEOMETRY_LEVELS.length +
      LOGIC_LEVELS.length;
    expect(total).toBe(76);

    for (const grade of [4, 5, 6] as const) {
      const counts = EXPECTED_COUNTS[grade];
      expect(BALANCE_LEVELS.filter((l) => l.grade === grade).length).toBe(counts.balance);
      expect(POTION_LEVELS.filter((l) => l.grade === grade).length).toBe(counts.potion);
      expect(GEOMETRY_LEVELS.filter((l) => l.grade === grade).length).toBe(counts.geometry);
      expect(LOGIC_LEVELS.filter((l) => l.grade === grade).length).toBe(counts.logic);
    }

    const allIds = [...BALANCE_LEVELS, ...POTION_LEVELS, ...GEOMETRY_LEVELS, ...LOGIC_LEVELS].map(
      (l) => l.id
    );
    expect(new Set(allIds).size).toBe(76);

    for (const legacy of LEGACY_BALANCE_IDS) {
      expect(BALANCE_LEVELS.find((l) => l.id === legacy.id)?.grade).toBe(legacy.grade);
    }
    for (const legacy of LEGACY_POTION_IDS) {
      expect(POTION_LEVELS.find((l) => l.id === legacy.id)?.grade).toBe(legacy.grade);
    }
    for (const legacy of LEGACY_GEOMETRY_IDS) {
      expect(GEOMETRY_LEVELS.find((l) => l.id === legacy.id)?.grade).toBe(legacy.grade);
    }
    for (const legacy of LEGACY_LOGIC_IDS) {
      expect(LOGIC_LEVELS.find((l) => l.id === legacy.id)?.grade).toBe(legacy.grade);
    }
  });

  it('ensures every balance level is mathematically solvable via real engine solvers', () => {
    const ids = new Set<string>();
    for (const level of BALANCE_LEVELS) {
      expect(ids.has(level.id)).toBe(false);
      ids.add(level.id);
      expect(level.parentGuide.prompts.length).toBeGreaterThanOrEqual(2);
      expect(level.parentGuide.encouragement.length).toBeGreaterThan(0);
      expect(level.leftItems.length).toBeGreaterThan(0);

      if (level.mode === 'equation') {
        expect(level.equationOps?.length ?? 0).toBeGreaterThanOrEqual(1);
        expect(level.unknownAnswer).toBeGreaterThan(0);
        expect(evaluateBalance(level.leftItems, level.rightInitialItems).isBalanced).toBe(true);
        expect(
          canSolveEquationWithBfs(level),
          `Equation level ${level.id} must be solvable via applyEquationStep`
        ).toBe(true);
      } else {
        expect(level.palette.length).toBeGreaterThan(0);
        const combo = findBalancedPaletteSubset(level, 12);
        expect(combo, `Balance level ${level.id} must be balanceable within 12 palette items`).not.toBeNull();

        if (level.mode === 'ratio' && level.ratioConfig) {
          expect(level.ratioConfig.rightWeightPerUnit).toBeGreaterThan(0);
          expect(level.ratioConfig.leftUnitLabel.length).toBeGreaterThan(0);
          expect(level.ratioConfig.rightUnitLabel.length).toBeGreaterThan(0);
          const totalRightWeight = combo!.reduce((s, i) => s + i.weight, 0);
          const units = totalRightWeight / level.ratioConfig.rightWeightPerUnit;
          expect(Number.isInteger(units)).toBe(true);
        }
      }
    }
  });

  it('ensures every potion level is solvable and has parent guidance', () => {
    const ids = new Set<string>();
    for (const level of POTION_LEVELS) {
      expect(ids.has(level.id)).toBe(false);
      ids.add(level.id);
      expect(level.parentGuide.prompts.length).toBeGreaterThanOrEqual(2);
      expect(level.parentGuide.encouragement.length).toBeGreaterThan(0);

      if (level.mode === 'pair-friendly') {
        const tokens = level.tokens ?? [];
        expect(tokens.length % 2).toBe(0);
        const remaining = [...tokens];
        while (remaining.length > 0) {
          const first = remaining.shift()!;
          const idx = remaining.findIndex(
            (t) => checkFriendlyPair(first, t, level.targetPairValue!, level.pairOperation!).matched
          );
          expect(
            idx,
            `Level ${level.id} token ${first.label} must have a partner`
          ).toBeGreaterThanOrEqual(0);
          remaining.splice(idx, 1);
        }
      } else if (level.mode === 'split-shortcut') {
        const bestOptions = (level.splitOptions ?? []).filter((o) => o.isBest);
        expect(bestOptions.length).toBe(1);
        expect(level.answerChoices?.some((c) => c.value === level.correctAnswer)).toBe(true);
      } else if (level.mode === 'fraction-pie') {
        const slices = level.slices ?? [];
        let found = false;
        const n = slices.length;
        for (let mask = 1; mask < 1 << n; mask++) {
          const picked = slices.filter((_, i) => (mask & (1 << i)) !== 0);
          if (evaluateFractionSum(picked, level.targetTotal!).isMatched) {
            found = true;
            break;
          }
        }
        expect(found, `Fraction level ${level.id} must have a valid subset`).toBe(true);
      }
    }
  });

  it('ensures every geometry level is solvable and dimensions match scenes', () => {
    const ids = new Set<string>();
    for (const level of GEOMETRY_LEVELS) {
      expect(ids.has(level.id)).toBe(false);
      ids.add(level.id);
      expect(level.parentGuide.prompts.length).toBeGreaterThanOrEqual(2);
      expect(level.parentGuide.encouragement.length).toBeGreaterThan(0);

      if (level.mode === 'angle-combine') {
        const angles = level.availableAngles ?? [];
        const ops = level.allowedOps ?? ['add'];
        let found = false;
        for (let i = 0; i < angles.length; i++) {
          for (let j = i; j < angles.length; j++) {
            for (const op of ops) {
              if (evaluateAngleCombine(angles[i]!, angles[j]!, op, level.targetAngle!).isMatched) {
                found = true;
              }
            }
          }
        }
        expect(found, `Angle level ${level.id} must have a valid pair`).toBe(true);
      } else if (level.mode === 'grid-build') {
        expect(
          canSolveGridBuild(level),
          `Grid level ${level.id} must be reachable within ${level.gridCols}x${level.gridRows}`
        ).toBe(true);
      } else if (level.mode === 'dissect-transform') {
        expect(level.answerChoices?.some((c) => c.value === level.correctAnswer)).toBe(true);
        verifyDissectDimensions(level);
      }
    }
  });

  it('ensures every logic level is solvable, unique-clue verified, and Nim parity safe', () => {
    const ids = new Set<string>();
    for (const level of LOGIC_LEVELS) {
      expect(ids.has(level.id)).toBe(false);
      ids.add(level.id);
      expect(level.parentGuide.prompts.length).toBeGreaterThanOrEqual(2);
      expect(level.parentGuide.encouragement.length).toBeGreaterThan(0);

      if (level.mode === 'cycle-lantern') {
        const pattern = level.pattern ?? [];
        expect(pattern.length).toBeGreaterThanOrEqual(2);
        expect(new Set(pattern.map((p) => p.label)).size).toBe(pattern.length);
        const evalRes = evaluateCyclePosition(pattern.length, level.targetPosition!);
        expect(evalRes.answerIndex).toBeGreaterThanOrEqual(0);
        expect(evalRes.answerIndex).toBeLessThan(pattern.length);
      } else if (level.mode === 'schedule-tea') {
        const tasks = level.teaTasks ?? [];
        const parallelIds = tasks.filter((t) => t.canRunWhileBoiling).map((t) => t.id);
        const res = evaluateTeaSchedule(
          parallelIds,
          tasks,
          level.boilMinutes!,
          level.optimalMinutes!
        );
        expect(res.isOptimal).toBe(true);
        expect(res.totalMinutes).toBe(level.optimalMinutes);

        const serialTask = tasks.find((t) => !t.canRunWhileBoiling);
        if (serialTask) {
          const invalidRes = evaluateTeaSchedule(
            [...parallelIds, serialTask.id],
            tasks,
            level.boilMinutes!,
            level.optimalMinutes!
          );
          expect(invalidRes.isOptimal).toBe(false);
          expect(invalidRes.invalidParallelIds).toContain(serialTask.id);
        }
      } else if (level.mode === 'schedule-pancake') {
        const optimal = evaluatePancakePlan(
          [
            ['1A', '2A'],
            ['1B', '3A'],
            ['2B', '3B']
          ],
          level.perSideMinutes
        );
        expect(optimal.isOptimal).toBe(true);
      } else if (level.mode === 'deduce-grid') {
        const rows = level.rows ?? [];
        const cols = level.cols ?? [];
        expect(rows.length).toBe(cols.length);
        expect(evaluateDeduceGrid(level.solution ?? {}, level.solution ?? {}).isSolved).toBe(true);

        const predicate = FOUR_BY_FOUR_CLUE_PREDICATES[level.id];
        if (rows.length === 4) {
          expect(level.clues?.length ?? 0).toBeGreaterThanOrEqual(5);
          expect(predicate, `4x4 puzzle ${level.id} must have formal clue verification`).toBeDefined();
          const rowIds = rows.map((r) => r.id);
          const colIds = cols.map((c) => c.id);
          const validAssignments = permuteIds(colIds)
            .map((perm) => Object.fromEntries(rowIds.map((rId, idx) => [rId, perm[idx]!])))
            .filter((assignment) => predicate!(assignment));

          expect(validAssignments).toHaveLength(1);
          expect(validAssignments[0]).toEqual(level.solution);
        }
      } else if (level.mode === 'nim-game') {
        const target = level.targetCount!;
        const maxStep = level.maxStep!;
        expect(target).toBeGreaterThan(maxStep * 2);

        const safe = getNimSafeNumbers(target, maxStep);
        expect(safe.at(-1)).toBe(target);
        const expectedFirst = target % (maxStep + 1) === 0 ? 'ai' : 'child';
          expect(level.whoGoesFirst).toBe(expectedFirst);
          expect(canChildWinOptimalNim(level)).toBe(true);
        }
      }
    });

  it('prevents spoilers, duplicate cycle puzzles, and legacy mascot names across workshops', () => {
    const splitLevels = POTION_LEVELS.filter((l) => l.mode === 'split-shortcut');
    expect(splitLevels.length).toBeGreaterThan(0);

    // 最优拆拼方案不能永远排在第 1 位，且 visualBlocks 不应直接印出 `=` 预计算结果
    const bestAtFirstCount = splitLevels.filter((l) => l.splitOptions?.[0]?.isBest).length;
    expect(bestAtFirstCount).toBeLessThan(splitLevels.length);
    for (const lv of splitLevels) {
      for (const opt of lv.splitOptions ?? []) {
        for (const blk of opt.visualBlocks) {
          expect(blk, `${lv.id} visualBlock should not pre-calculate '='`).not.toContain('=');
        }
      }
    }

    // 几何割补题的 question 不应直接泄露 `=` 预计算结果
    for (const lv of GEOMETRY_LEVELS.filter((l) => l.mode === 'dissect-transform')) {
      expect(lv.question ?? '', `${lv.id} question should not leak '='`).not.toContain('=');
    }

    // 同年级周期题不能拥有重复的 (周期长度, 目标位置)
    for (const grade of [4, 5, 6] as const) {
      const seen = new Set<string>();
      for (const lv of LOGIC_LEVELS.filter((l) => l.grade === grade && l.mode === 'cycle-lantern')) {
        const sig = `${lv.pattern?.length}:${lv.targetPosition}`;
        expect(seen.has(sig), `Duplicate cycle puzzle ${sig} in grade ${grade}`).toBe(false);
        seen.add(sig);
      }
    }

    // 逻辑工坊文案全面统一为小羊驼，不含旧品牌小星宝
    for (const lv of LOGIC_LEVELS) {
      const text = [lv.title, lv.story, lv.strategyTip ?? '', ...(lv.parentGuide.prompts ?? [])].join(' ');
      expect(text, `${lv.id} should not contain legacy mascot name`).not.toContain('小星宝');
    }
  });
});
