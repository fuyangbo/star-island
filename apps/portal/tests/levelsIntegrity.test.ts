import { describe, expect, it } from 'vitest';
import {
  BALANCE_LEVELS,
  GEOMETRY_LEVELS,
  LOGIC_LEVELS,
  POTION_LEVELS
} from '../src/data/levels';
import { evaluateAngleCombine } from '../src/engine/geometryEngine';
import { evaluateCyclePosition, evaluateTeaSchedule } from '../src/engine/logicEngine';
import { checkFriendlyPair, evaluateFractionSum } from '../src/engine/potionEngine';

describe('levels data integrity across grades 4, 5, and 6', () => {
  it('provides playable levels for all 4 workshops across grades 4, 5, and 6', () => {
    for (const grade of [4, 5, 6] as const) {
      expect(BALANCE_LEVELS.filter((l) => l.grade === grade).length).toBeGreaterThanOrEqual(3);
      expect(POTION_LEVELS.filter((l) => l.grade === grade).length).toBeGreaterThanOrEqual(3);
      expect(GEOMETRY_LEVELS.filter((l) => l.grade === grade).length).toBeGreaterThanOrEqual(3);
      expect(LOGIC_LEVELS.filter((l) => l.grade === grade).length).toBeGreaterThanOrEqual(3);
    }
  });

  it('ensures every balance level has unique id, valid weights, and parent guidance', () => {
    const ids = new Set<string>();
    for (const level of BALANCE_LEVELS) {
      expect(ids.has(level.id)).toBe(false);
      ids.add(level.id);
      expect(level.parentGuide.prompts.length).toBeGreaterThanOrEqual(2);
      expect(level.leftItems.length).toBeGreaterThan(0);

      if (level.mode === 'equation') {
        expect(level.equationOps?.length ?? 0).toBeGreaterThanOrEqual(1);
        expect(level.unknownAnswer).toBeGreaterThan(0);
        const leftSum = level.leftItems.reduce((s, item) => s + item.weight, 0);
        const rightSum = level.rightInitialItems.reduce((s, item) => s + item.weight, 0);
        expect(Math.abs(leftSum - rightSum)).toBeLessThan(1e-6);
      } else {
        expect(level.palette.length).toBeGreaterThan(0);
      }
    }
  });

  it('ensures every potion level is solvable and has parent guidance', () => {
    const ids = new Set<string>();
    for (const level of POTION_LEVELS) {
      expect(ids.has(level.id)).toBe(false);
      ids.add(level.id);
      expect(level.parentGuide.prompts.length).toBeGreaterThanOrEqual(2);

      if (level.mode === 'pair-friendly') {
        const tokens = level.tokens ?? [];
        expect(tokens.length % 2).toBe(0);
        const remaining = [...tokens];
        while (remaining.length > 0) {
          const first = remaining.shift()!;
          const idx = remaining.findIndex(
            (t) => checkFriendlyPair(first, t, level.targetPairValue!, level.pairOperation!).matched
          );
          expect(idx, `Level ${level.id} token ${first.label} must have a partner`).toBeGreaterThanOrEqual(0);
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

  it('ensures every geometry level is solvable and has parent guidance', () => {
    const ids = new Set<string>();
    for (const level of GEOMETRY_LEVELS) {
      expect(ids.has(level.id)).toBe(false);
      ids.add(level.id);
      expect(level.parentGuide.prompts.length).toBeGreaterThanOrEqual(2);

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
      } else if (level.mode === 'dissect-transform') {
        expect(level.answerChoices?.some((c) => c.value === level.correctAnswer)).toBe(true);
      }
    }
  });

  it('ensures every logic level is solvable and has parent guidance', () => {
    const ids = new Set<string>();
    for (const level of LOGIC_LEVELS) {
      expect(ids.has(level.id)).toBe(false);
      ids.add(level.id);
      expect(level.parentGuide.prompts.length).toBeGreaterThanOrEqual(2);

      if (level.mode === 'cycle-lantern') {
        const pattern = level.pattern ?? [];
        expect(pattern.length).toBeGreaterThanOrEqual(2);
        const evalRes = evaluateCyclePosition(pattern.length, level.targetPosition!);
        expect(evalRes.answerIndex).toBeGreaterThanOrEqual(0);
        expect(evalRes.answerIndex).toBeLessThan(pattern.length);
      } else if (level.mode === 'schedule-tea') {
        const parallelIds = (level.teaTasks ?? [])
          .filter((t) => t.canRunWhileBoiling)
          .map((t) => t.id);
        const res = evaluateTeaSchedule(
          parallelIds,
          level.teaTasks ?? [],
          level.boilMinutes!,
          level.optimalMinutes!
        );
        expect(res.isOptimal).toBe(true);
      } else if (level.mode === 'deduce-grid') {
        const rows = level.rows ?? [];
        const cols = level.cols ?? [];
        expect(rows.length).toBe(cols.length);
        const vals = rows.map((r) => level.solution?.[r.id]);
        expect(new Set(vals).size).toBe(cols.length);
      } else if (level.mode === 'nim-game') {
        expect(level.targetCount!).toBeGreaterThan(level.maxStep! * 2);
      }
    }
  });
});
