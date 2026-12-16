import { describe, expect, it } from 'vitest';
import {
  TAPE_CATEGORIES,
  TAPE_DIAGRAM_LEVELS,
  evaluateTapeBuild,
  evaluateTapeSteps
} from './tapeDiagramLevels';

describe('tapeDiagramLevels 数据完整性与算术自洽性', () => {
  it('应包含恰好 18 道关卡，ID 全部唯一，且 6 大模型每类至少 3 题', () => {
    expect(TAPE_DIAGRAM_LEVELS).toHaveLength(18);

    const ids = new Set(TAPE_DIAGRAM_LEVELS.map((lvl) => lvl.id));
    expect(ids.size).toBe(18);

    for (const cat of TAPE_CATEGORIES) {
      const inCat = TAPE_DIAGRAM_LEVELS.filter((lvl) => lvl.category === cat.id);
      expect(inCat.length).toBeGreaterThanOrEqual(3);
    }

    const g45Count = TAPE_DIAGRAM_LEVELS.filter((lvl) => lvl.grade === 4 || lvl.grade === 5).length;
    expect(g45Count).toBeGreaterThanOrEqual(15);
    expect(TAPE_DIAGRAM_LEVELS.some((lvl) => lvl.grade === 6)).toBe(true);
  });

  it('每道题的线段条配置、搭图验证目标与标注选项均合法且无歧义', () => {
    for (const lvl of TAPE_DIAGRAM_LEVELS) {
      expect(lvl.bars.length).toBeGreaterThanOrEqual(2);
      const barMap = new Map(lvl.bars.map((b) => [b.id, b]));
      expect(barMap.size).toBe(lvl.bars.length);

      const targetEntries = Object.entries(lvl.buildGoal.targetBarUnits);
      expect(targetEntries.length).toBeGreaterThanOrEqual(1);

      for (const [barId, expectedUnits] of targetEntries) {
        const bar = barMap.get(barId);
        expect(bar, `${lvl.id} 缺少目标线段条 ${barId}`).toBeDefined();
        expect(bar?.adjustable, `${lvl.id} 的目标线段条 ${barId} 必须可调节`).toBe(true);
        expect(bar?.units).toBe(expectedUnits);
        expect(expectedUnits).toBeGreaterThanOrEqual(bar?.minUnits ?? 1);
        expect(expectedUnits).toBeLessThanOrEqual(bar?.maxUnits ?? 8);
      }

      const tagIds = lvl.buildGoal.tagChoices.map((c) => c.id);
      expect(new Set(tagIds).size).toBe(tagIds.length);
      expect(tagIds).toContain(lvl.buildGoal.correctTagId);

      // 正确搭图状态应通过校验
      const correctUnits: Record<string, number> = {};
      for (const bar of lvl.bars) {
        correctUnits[bar.id] = bar.units;
      }
      const passBuild = evaluateTapeBuild(lvl, correctUnits, lvl.buildGoal.correctTagId);
      expect(passBuild.ok).toBe(true);
      expect(passBuild.wrongBarIds).toEqual([]);
      expect(passBuild.tagWrong).toBe(false);

      // 选错标注胶囊应被拦下
      const wrongTag = lvl.buildGoal.tagChoices.find((c) => c.id !== lvl.buildGoal.correctTagId);
      expect(wrongTag).toBeDefined();
      const failTag = evaluateTapeBuild(lvl, correctUnits, wrongTag!.id);
      expect(failTag.ok).toBe(false);
      expect(failTag.tagWrong).toBe(true);
    }
  });

  it('每道题的分步算术答案均严格自洽且通过等价数值校验', () => {
    // 独立验算 18 道题的 [step1, step2] 标准答案
    const expectedByLevel: Record<string, [number, number]> = {
      'tape-sd-1': [(84 - 12) / 2, (84 - 12) / 2 + 12],
      'tape-sd-2': [136 + 18, (136 + 18) / 2],
      'tape-sd-3': [0.8 * 2, (9.6 + 0.8 * 2) / 2],
      'tape-sm-1': [96 / (1 + 3), (96 / (1 + 3)) * 3],
      'tape-sm-2': [(115 - 5) / (1 + 4), ((115 - 5) / (1 + 4)) * 4 + 5],
      'tape-sm-3': [126 + 6, (126 + 6) / (1 + 2)],
      'tape-dm-1': [54 / (4 - 1), (54 / (4 - 1)) * 4],
      'tape-dm-2': [27 / (4 - 1), (27 / (4 - 1)) * 4],
      'tape-dm-3': [(58 - 22) / (3 - 1), 22 - (58 - 22) / (3 - 1)],
      'tape-un-1': [45 / 3, (45 / 3) * 7],
      'tape-un-2': [18 * 6, (18 * 6) / 4],
      'tape-un-3': [20 / 2.5, (20 / 2.5) * 6.5],
      'tape-mo-1': [210 + 190, (210 + 190) * 4],
      'tape-mo-2': [150 * (1 + 2), 1350 / (150 * 3)],
      'tape-mo-3': [60 * (3 - 1), 240 / (60 * 2)],
      'tape-br-1': [40 - 14 * 2, (40 - 14 * 2) / (4 - 2)],
      'tape-br-2': [450 / (2 + 3), (450 / 5) * 2],
      'tape-br-3': [140 / (4 + 3), (140 / 7) * 4]
    };

    for (const lvl of TAPE_DIAGRAM_LEVELS) {
      const expected = expectedByLevel[lvl.id];
      expect(expected, `缺少 ${lvl.id} 的独立算术验算`).toBeDefined();
      if (!expected) {
        throw new Error(`Missing expected answer for ${lvl.id}`);
      }
      expect(lvl.steps[0].answer).toBeCloseTo(expected[0], 6);
      expect(lvl.steps[1].answer).toBeCloseTo(expected[1], 6);

      // 等价尾部零输入（如 36.00 / 1.60）必须判对
      const evalOk = evaluateTapeSteps(lvl, {
        [lvl.steps[0].id]: `${lvl.steps[0].answer.toFixed(2)}`,
        [lvl.steps[1].id]: String(lvl.steps[1].answer)
      });
      expect(evalOk.ok).toBe(true);
      expect(evalOk.wrongStepIds).toEqual([]);

      // 空填或错填必须精准返回 wrongStepIds
      const evalWrong = evaluateTapeSteps(lvl, {
        [lvl.steps[0].id]: String(lvl.steps[0].answer + 999),
        [lvl.steps[1].id]: ''
      });
      expect(evalWrong.ok).toBe(false);
      expect(evalWrong.wrongStepIds).toContain(lvl.steps[0].id);
      expect(evalWrong.wrongStepIds).toContain(lvl.steps[1].id);
    }
  });
});
