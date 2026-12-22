import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  FRACTION_DECIMAL_CATEGORIES,
  FRACTION_DECIMAL_LEVELS,
  computeFractionTruthValue,
  evaluateFractionDecimalAnswer
} from './fractionDecimalLevels';
import {
  GEOMETRY_SPACE_CATEGORIES,
  GEOMETRY_SPACE_LEVELS,
  computeCubeProjection,
  evaluateGeometrySpaceAnswer,
  foldCubeNetAndFindOpposites
} from './geometrySpaceLevels';

describe('v13 模块 1：分数与小数桥梁实验室（fractionDecimalLevels）', () => {
  it('应包含恰好 16 关，ID 严格匹配梯度规范、无重复，四类分布为 4/3/3/6 且 6 关带升五衔接标记', () => {
    expect(FRACTION_DECIMAL_LEVELS).toHaveLength(16);

    const expectedIds = [
      'frac-dec-1',
      'frac-dec-2',
      'frac-dec-3',
      'frac-dec-4',
      'frac-unit-1',
      'frac-unit-2',
      'frac-unit-3',
      'frac-same-1',
      'frac-same-2',
      'frac-same-3',
      'frac-eq-1',
      'frac-eq-2',
      'frac-eq-3',
      'frac-add-1',
      'frac-add-2',
      'frac-add-3'
    ];

    const actualIds = FRACTION_DECIMAL_LEVELS.map((l) => l.id);
    expect(actualIds).toEqual(expectedIds);
    expect(new Set(actualIds).size).toBe(16);

    for (const lvl of FRACTION_DECIMAL_LEVELS) {
      expect(lvl.id.startsWith('frac-')).toBe(true);
      expect(lvl.step1Options).toHaveLength(3);
      const optionLabels = lvl.step1Options.map((o) => o.label.trim());
      expect(new Set(optionLabels).size).toBe(3);
      expect(lvl.step1Options.filter((o) => o.isCorrect)).toHaveLength(1);
      expect(lvl.breakdownSteps.length).toBeGreaterThanOrEqual(2);
    }

    const countsByCat = Object.fromEntries(
      FRACTION_DECIMAL_CATEGORIES.map((cat) => [
        cat.id,
        FRACTION_DECIMAL_LEVELS.filter((l) => l.category === cat.id).length
      ])
    );
    expect(countsByCat).toEqual({
      'decimal-sense': 4,
      'unit-shift': 3,
      'same-denom': 3,
      'bridge-equiv': 6
    });

    const bridgeCount = FRACTION_DECIMAL_LEVELS.filter((l) => l.isBridgeGrade5).length;
    expect(bridgeCount).toBe(6);

    // 校验 3 选 1 正确选项索引分布均衡（[6, 5, 5]）
    const idxDist = [0, 0, 0];
    for (const lvl of FRACTION_DECIMAL_LEVELS) {
      const idx = lvl.step1Options.findIndex((o) => o.isCorrect);
      expect(idx).toBeGreaterThanOrEqual(0);
      expect(idx).toBeLessThan(3);
      idxDist[idx] = (idxDist[idx] ?? 0) + 1;
    }
    expect(idxDist).toEqual([6, 5, 5]);
  });

  it('16 关数值答案与独立有理数真值引擎 100% 精确一致，并正确处理等价尾零与非法输入', () => {
    const truthTable: Record<string, number> = {
      'frac-dec-1': 0.3,
      'frac-dec-2': 0.25,
      'frac-dec-3': 0.07,
      'frac-dec-4': 1.4,
      'frac-unit-1': 0.35,
      'frac-unit-2': 0.65,
      'frac-unit-3': 48,
      'frac-same-1': 5,
      'frac-same-2': 4,
      'frac-same-3': 0.8,
      'frac-eq-1': 1,
      'frac-eq-2': 3,
      'frac-eq-3': 1,
      'frac-add-1': 3,
      'frac-add-2': 1,
      'frac-add-3': 2
    };

    for (const lvl of FRACTION_DECIMAL_LEVELS) {
      const expected = truthTable[lvl.id];
      expect(expected, `缺少 ${lvl.id} 真值`).toBeDefined();
      const computed = computeFractionTruthValue(lvl.truthSpec);
      expect(computed).toBe(expected);
      expect(lvl.answerValue).toBe(expected);
      expect(Number(lvl.answerText)).toBe(expected);

      // 标准输入通过
      expect(evaluateFractionDecimalAnswer(lvl, lvl.answerText).ok).toBe(true);

      // 允许小数的关卡支持等价尾零
      if (lvl.allowDecimal) {
        const trailing = lvl.answerText.includes('.')
          ? `${lvl.answerText}0`
          : `${lvl.answerText}.0`;
        const res = evaluateFractionDecimalAnswer(lvl, trailing);
        expect(res.ok).toBe(true);
        expect(res.hasTrailingZeros).toBe(true);
      }

      // 错答、空输入、非法输入拦截
      expect(evaluateFractionDecimalAnswer(lvl, String(lvl.answerValue + 9)).ok).toBe(false);
      expect(evaluateFractionDecimalAnswer(lvl, '').empty).toBe(true);
      expect(evaluateFractionDecimalAnswer(lvl, 'abc').invalid).toBe(true);
    }

    // 0.07 误填 0.7 的专项防错提示验证
    const dec3 = FRACTION_DECIMAL_LEVELS.find((l) => l.id === 'frac-dec-3')!;
    const wrong07 = evaluateFractionDecimalAnswer(dec3, '0.7');
    expect(wrong07.ok).toBe(false);
    expect(wrong07.feedback).toContain('0 占位');
  });

  it('严禁在题干、预览、选项或提示中剧透最终答案或标注“（干扰）”', () => {
    for (const lvl of FRACTION_DECIMAL_LEVELS) {
      const texts = [
        lvl.title,
        lvl.cardPreview,
        lvl.story,
        lvl.step1Prompt,
        lvl.hint,
        lvl.transformBtnLabel,
        lvl.transformActiveLabel,
        ...lvl.step1Options.flatMap((o) => [o.label, o.feedback])
      ];
      for (const text of texts) {
        expect(text, `${lvl.id} 不应含（干扰）`).not.toContain('（干扰）');
        expect(text, `${lvl.id} 不应剧透 "= ${lvl.answerText}"`).not.toContain(
          `= ${lvl.answerText}`
        );
      }

      // hint 绝不以独立数字形式泄露最终答案
      const escaped = lvl.answerText.replace('.', '\\.');
      const tokenRe = new RegExp(`(?<![\\d.])${escaped}(?![\\d.])`);
      expect(
        tokenRe.test(lvl.hint),
        `${lvl.id} hint 不应泄露独立答案数字 ${lvl.answerText}`
      ).toBe(false);
    }
  });
});

describe('v13 模块 2：四年级图形与空间观察实验室（geometrySpaceLevels）', () => {
  it('应包含恰好 20 关，ID 严格以 gsp- 开头且无重复，五类分布 4/5/4/3/4 且 4 关带升五衔接标记', () => {
    expect(GEOMETRY_SPACE_LEVELS).toHaveLength(20);

    const expectedIds = [
      'gsp-ang-1',
      'gsp-ang-2',
      'gsp-ang-3',
      'gsp-ang-4',
      'gsp-trap-1',
      'gsp-trap-2',
      'gsp-trap-3',
      'gsp-trap-4',
      'gsp-trap-5',
      'gsp-view-1',
      'gsp-view-2',
      'gsp-view-3',
      'gsp-view-4',
      'gsp-tri-1',
      'gsp-tri-2',
      'gsp-tri-3',
      'gsp-net-1',
      'gsp-net-2',
      'gsp-net-3',
      'gsp-net-4'
    ];
    const actualIds = GEOMETRY_SPACE_LEVELS.map((l) => l.id);
    expect(actualIds).toEqual(expectedIds);
    expect(new Set(actualIds).size).toBe(20);

    for (const lvl of GEOMETRY_SPACE_LEVELS) {
      expect(lvl.id.startsWith('gsp-')).toBe(true);
      expect(lvl.step1Options).toHaveLength(3);
      const labels = lvl.step1Options.map((o) => o.label.trim());
      expect(new Set(labels).size).toBe(3);
      expect(lvl.step1Options.filter((o) => o.isCorrect)).toHaveLength(1);
      expect(lvl.breakdownSteps.length).toBeGreaterThanOrEqual(2);
    }

    const countsByCat = Object.fromEntries(
      GEOMETRY_SPACE_CATEGORIES.map((cat) => [
        cat.id,
        GEOMETRY_SPACE_LEVELS.filter((l) => l.category === cat.id).length
      ])
    );
    expect(countsByCat).toEqual({
      angle: 4,
      trapezoid: 5,
      views: 4,
      'triangle-move': 3,
      'cube-net': 4
    });

    expect(GEOMETRY_SPACE_LEVELS.filter((l) => l.isBridgeGrade5)).toHaveLength(4);

    // 正确选项索引均衡分布 [7, 7, 6]
    const idxDist = [0, 0, 0];
    for (const lvl of GEOMETRY_SPACE_LEVELS) {
      const idx = lvl.step1Options.findIndex((o) => o.isCorrect);
      idxDist[idx] = (idxDist[idx] ?? 0) + 1;
    }
    expect(idxDist).toEqual([7, 7, 6]);
  });

  it('用独立几何与 3D 折叠数学引擎验证全部 20 关精确答案、梯形模型、三视图投影及正方体展开图相对面', () => {
    const truthTable: Record<string, number> = {
      'gsp-ang-1': 50,
      'gsp-ang-2': 120,
      'gsp-ang-3': 75,
      'gsp-ang-4': 135,
      'gsp-trap-1': 26,
      'gsp-trap-2': 6,
      'gsp-trap-3': 7,
      'gsp-trap-4': 9,
      'gsp-trap-5': 34,
      'gsp-view-1': 4,
      'gsp-view-2': 5,
      'gsp-view-3': 5,
      'gsp-view-4': 6,
      'gsp-tri-1': 52,
      'gsp-tri-2': 70,
      'gsp-tri-3': 5,
      'gsp-net-1': 4,
      'gsp-net-2': 6,
      'gsp-net-3': 5,
      'gsp-net-4': 3
    };

    for (const lvl of GEOMETRY_SPACE_LEVELS) {
      const expected = truthTable[lvl.id];
      expect(expected).toBeDefined();
      expect(lvl.answerValue).toBe(expected);
      expect(Number(lvl.answerText)).toBe(expected);

      // 校验每个几何类型的内部数学一致性
      const v = lvl.visual;
      if (v.kind === 'protractor') {
        expect(v.angleDeg).toBe(expected);
        if (v.setSquares) {
          expect(v.setSquares[0] + v.setSquares[1]).toBe(expected);
        }
      } else if (v.kind === 'cubes') {
        expect(v.cubes.length).toBe(expected);
        const correctOpt = lvl.step1Options.find((o) => o.isCorrect)!;
        if (v.focusDirection !== 'compare' && correctOpt.gridPreview) {
          const exactGrid = computeCubeProjection(v.cubes, v.focusDirection);
          expect(correctOpt.gridPreview).toEqual(exactGrid);
        }
        if (v.focusDirection === 'compare') {
          // gsp-view-3 前面视图与左面视图严格全等
          const front = computeCubeProjection(v.cubes, 'front');
          const left = computeCubeProjection(v.cubes, 'left');
          expect(front).toEqual(left);
        }
      } else if (v.kind === 'triangle-angle') {
        const sumKnown = v.knownAngles.reduce((s, a) => s + a, 0);
        expect(180 - sumKnown).toBe(expected);
        expect(v.targetAngle).toBe(expected);
      } else if (v.kind === 'grid-translation') {
        expect(v.shiftX).toBe(expected);
      } else if (v.kind === 'cube-net') {
        const folded = foldCubeNetAndFindOpposites(v.cells);
        expect(folded.valid, `${lvl.id} 展开图必须合法可折成正方体`).toBe(true);
        expect(folded.opposites[v.targetFaceId]).toBe(expected);
        expect(v.oppositeFaceId).toBe(expected);
        // 辅助引导路径绝不直接包含答案面编号，避免剧透
        expect(v.hintGuideFaces).not.toContain(expected);
      } else if (v.kind === 'trapezoid-parts') {
        if (v.variant === 'isosceles-perimeter') {
          expect(v.topBase + v.bottomBase + v.leg * 2).toBe(expected);
        } else {
          expect(v.perimeter).toBeDefined();
          expect((v.perimeter! - v.topBase - v.bottomBase) / 2).toBe(expected);
          expect(v.leg).toBe(expected);
        }
      } else if (v.kind === 'trapezoid-height') {
        expect(v.heightCells * v.unitPerCell).toBe(expected);
      } else if (v.kind === 'trapezoid-cut') {
        expect(v.bottomBase - v.topBase).toBe(expected);
      } else if (v.kind === 'trapezoid-merge') {
        expect((v.topBase + v.bottomBase + v.leg) * 2).toBe(expected);
      }

      // 答题校验函数验证
      expect(evaluateGeometrySpaceAnswer(lvl, lvl.answerText).ok).toBe(true);
      expect(evaluateGeometrySpaceAnswer(lvl, String(lvl.answerValue + 11)).ok).toBe(false);
      expect(evaluateGeometrySpaceAnswer(lvl, '').empty).toBe(true);
      expect(evaluateGeometrySpaceAnswer(lvl, '12.5').invalid).toBe(true);
    }

    // 反读量角器补角与平移空隙格专项纠偏测试
    const ang2 = GEOMETRY_SPACE_LEVELS.find((l) => l.id === 'gsp-ang-2')!;
    expect(evaluateGeometrySpaceAnswer(ang2, '60').feedback).toContain('补角');

    const tri3 = GEOMETRY_SPACE_LEVELS.find((l) => l.id === 'gsp-tri-3')!;
    expect(evaluateGeometrySpaceAnswer(tri3, '2').feedback).toContain('空隙');

    // 四上梯形专项典型错答纠偏测试
    const trap1 = GEOMETRY_SPACE_LEVELS.find((l) => l.id === 'gsp-trap-1')!;
    expect(evaluateGeometrySpaceAnswer(trap1, '21').feedback).toContain('一条腰');

    const trap2 = GEOMETRY_SPACE_LEVELS.find((l) => l.id === 'gsp-trap-2')!;
    expect(evaluateGeometrySpaceAnswer(trap2, '8').feedback).toContain('斜腰');
    expect(evaluateGeometrySpaceAnswer(trap2, '3').feedback).toContain('方格数');

    const trap3 = GEOMETRY_SPACE_LEVELS.find((l) => l.id === 'gsp-trap-3')!;
    expect(evaluateGeometrySpaceAnswer(trap3, '5').feedback).toContain('平行四边形');

    const trap4 = GEOMETRY_SPACE_LEVELS.find((l) => l.id === 'gsp-trap-4')!;
    expect(evaluateGeometrySpaceAnswer(trap4, '18').feedback).toContain('除以 2');

    const trap5 = GEOMETRY_SPACE_LEVELS.find((l) => l.id === 'gsp-trap-5')!;
    expect(evaluateGeometrySpaceAnswer(trap5, '44').feedback).toContain('两条 5 厘米的腰');
    expect(evaluateGeometrySpaceAnswer(trap5, '39').feedback).toContain('2 条腰');
    expect(evaluateGeometrySpaceAnswer(trap5, '17').feedback).toContain('乘 2');
  });

  it('严禁在题干、预览、选项或提示中剧透答案或标注“（干扰）”', () => {
    for (const lvl of GEOMETRY_SPACE_LEVELS) {
      const texts = [
        lvl.title,
        lvl.cardPreview,
        lvl.story,
        lvl.step1Prompt,
        lvl.hint,
        lvl.assistBtnLabel,
        lvl.assistActiveLabel,
        ...lvl.step1Options.flatMap((o) => [o.label, o.feedback])
      ];
      for (const text of texts) {
        expect(text, `${lvl.id} 不应含（干扰）`).not.toContain('（干扰）');
        expect(text, `${lvl.id} 不应剧透 "= ${lvl.answerText}"`).not.toContain(
          `= ${lvl.answerText}`
        );
      }

      const tokenRe = new RegExp(`(?<![\\d.])${lvl.answerText}(?![\\d.])`);
      expect(
        tokenRe.test(lvl.hint),
        `${lvl.id} hint 不应泄露独立答案数字 ${lvl.answerText}`
      ).toBe(false);
    }
  });
});

describe('v13 组件强制安全与交互红线静态审计', () => {
  it('两个 Vue 组件均满足 0 原生 input/textarea、0 v-html/innerHTML、0 confirm/prompt，且复用 MathNumericKeypad', () => {
    const files = [
      resolve(__dirname, '../components/FractionDecimalLab.vue'),
      resolve(__dirname, '../components/GeometrySpaceLab.vue')
    ];

    for (const filePath of files) {
      const source = readFileSync(filePath, 'utf-8');
      expect(source).not.toMatch(/<input\b/i);
      expect(source).not.toMatch(/<textarea\b/i);
      expect(source).not.toContain('v-html');
      expect(source).not.toContain('innerHTML');
      expect(source).not.toContain('window.confirm');
      expect(source).not.toContain('window.prompt');
      expect(source).not.toContain('（干扰）');
      expect(source).toContain('MathNumericKeypad');
    }
  });
});
