import { describe, expect, it } from 'vitest';
import {
  DECIMAL_CATEGORIES,
  DECIMAL_VERTICAL_LEVELS,
  areDecimalsEquivalent,
  buildVerticalGridColumns,
  computeExactDecimalOperation,
  evaluateDecimalAnswer,
  evaluateDecimalStep1,
  parseExactDecimal
} from './decimalVerticalLevels';
import {
  AREA_CUTOUT_LEVELS,
  AREA_SHAPE_CATEGORIES,
  computeExactPolygonArea,
  evaluateAreaAnswer,
  evaluateAreaStep1
} from './areaCutoutLevels';

describe('v11 模块 1：小数竖式对位小教练（decimalVerticalLevels）', () => {
  it('应包含恰好 15 道关卡，ID 唯一且全部以 dec- 开头，三大题型各 5 关', () => {
    expect(DECIMAL_VERTICAL_LEVELS).toHaveLength(15);

    const ids = new Set(DECIMAL_VERTICAL_LEVELS.map((lvl) => lvl.id));
    expect(ids.size).toBe(15);

    for (const lvl of DECIMAL_VERTICAL_LEVELS) {
      expect(lvl.id.startsWith('dec-')).toBe(true);
      expect(lvl.breakdownSteps.length).toBeGreaterThanOrEqual(2);
    }

    for (const cat of DECIMAL_CATEGORIES) {
      const inCat = DECIMAL_VERTICAL_LEVELS.filter((lvl) => lvl.category === cat.id);
      expect(inCat).toHaveLength(5);
    }
  });

  it('用纯整数 BigInt 算术独立验算全部 15 道题的标准答案与原始未化简结果', () => {
    // 独立逐题手工真值表（完全避免浮点）
    const expectedById: Record<string, { raw: string; canonical: string }> = {
      'dec-add-1': { raw: '16.05', canonical: '16.05' },
      'dec-add-2': { raw: '12.75', canonical: '12.75' },
      'dec-add-3': { raw: '15.60', canonical: '15.6' },
      'dec-add-4': { raw: '21.28', canonical: '21.28' },
      'dec-add-5': { raw: '26.00', canonical: '26' },
      'dec-sub-1': { raw: '4.35', canonical: '4.35' },
      'dec-sub-2': { raw: '6.32', canonical: '6.32' },
      'dec-sub-3': { raw: '8.26', canonical: '8.26' },
      'dec-sub-4': { raw: '7.54', canonical: '7.54' },
      'dec-sub-5': { raw: '11.95', canonical: '11.95' },
      'dec-mul-1': { raw: '7.2', canonical: '7.2' },
      'dec-mul-2': { raw: '10.00', canonical: '10' },
      'dec-mul-3': { raw: '1.80', canonical: '1.8' },
      'dec-mul-4': { raw: '1.00', canonical: '1' },
      'dec-mul-5': { raw: '0.540', canonical: '0.54' }
    };

    for (const lvl of DECIMAL_VERTICAL_LEVELS) {
      const exact = computeExactDecimalOperation(lvl.operandA, lvl.operandB, lvl.operator);
      const expected = expectedById[lvl.id];
      expect(expected, `缺少 ${lvl.id} 的独立真值表`).toBeDefined();

      expect(lvl.rawAnswer).toBe(exact.raw);
      expect(lvl.answer).toBe(exact.canonical);
      expect(exact.raw).toBe(expected!.raw);
      expect(exact.canonical).toBe(expected!.canonical);

      if (lvl.category === 'mul') {
        expect(lvl.correctAlignRule).toBe('right-align');
        expect(lvl.mulDecimalPlaces).toBe(exact.scale);
        expect(lvl.mulIntegerProduct).toBe(exact.scaled.toString());
      } else {
        expect(lvl.correctAlignRule).toBe('decimal-dot');
        expect(areDecimalsEquivalent(lvl.alignedA, lvl.operandA)).toBe(true);
        expect(areDecimalsEquivalent(lvl.alignedB, lvl.operandB)).toBe(true);
      }
    }
  });

  it('等价数值判定应严格支持 10.00 === 10、1.50 === 1.5 及全角输入，并给出末尾去零温柔提示', () => {
    expect(areDecimalsEquivalent('10.00', '10')).toBe(true);
    expect(areDecimalsEquivalent('1.50', '1.5')).toBe(true);
    expect(areDecimalsEquivalent('0.540', '0.54')).toBe(true);
    expect(areDecimalsEquivalent('１０。００', '10')).toBe(true);
    expect(areDecimalsEquivalent('10.01', '10')).toBe(false);
    expect(parseExactDecimal('abc')).toBeNull();

    const mulLevel2 = DECIMAL_VERTICAL_LEVELS.find((l) => l.id === 'dec-mul-2')!;
    const withZeros = evaluateDecimalAnswer(mulLevel2, '10.00');
    expect(withZeros.ok).toBe(true);
    expect(withZeros.hasTrailingZerosTip).toBe(true);
    expect(withZeros.simplifiedTip).toContain('10');

    const simplified = evaluateDecimalAnswer(mulLevel2, '10');
    expect(simplified.ok).toBe(true);
    expect(simplified.hasTrailingZerosTip).toBe(false);

    const wrongDiag = evaluateDecimalAnswer(mulLevel2, '100');
    expect(wrongDiag.ok).toBe(false);
    expect(wrongDiag.feedback).toContain('2 位小数');
  });

  it('第 1 步竖式对位、补零诊所与乘法数小数位校验逻辑准确', () => {
    for (const lvl of DECIMAL_VERTICAL_LEVELS) {
      // 选错对齐规则必拦截
      const wrongRule = lvl.correctAlignRule === 'decimal-dot' ? 'right-align' : 'decimal-dot';
      const failAlign = evaluateDecimalStep1(lvl, wrongRule, true, lvl.mulDecimalPlaces ?? null);
      expect(failAlign.ok).toBe(false);
      expect(failAlign.alignWrong).toBe(true);

      // 需补零关卡未补零必拦截
      if (lvl.needsPadZero) {
        const failPad = evaluateDecimalStep1(lvl, lvl.correctAlignRule, false, null);
        expect(failPad.ok).toBe(false);
        expect(failPad.padZeroMissing).toBe(true);
      }

      // 乘法数错小数位必拦截
      if (lvl.category === 'mul') {
        const wrongPlaces = lvl.mulDecimalPlaces === 1 ? 2 : 1;
        const failMul = evaluateDecimalStep1(lvl, 'right-align', false, wrongPlaces);
        expect(failMul.ok).toBe(false);
        expect(failMul.mulPlacesWrong).toBe(true);
      }

      // 正确完成第 1 步必放行
      const passStep1 = evaluateDecimalStep1(
        lvl,
        lvl.correctAlignRule,
        lvl.needsPadZero,
        lvl.mulDecimalPlaces ?? null
      );
      expect(passStep1.ok).toBe(true);

      // 竖式网格列能正常生成且非空，且每一条 draftMark 均命中渲染列不丢失
      const cols = buildVerticalGridColumns(lvl, {
        alignRule: lvl.correctAlignRule,
        zeroPadded: lvl.needsPadZero
      });
      expect(cols.length).toBeGreaterThanOrEqual(2);
      const renderedMarkPlaces = new Set(
        cols.filter((c) => c.draftMark).map((c) => c.draftMark!.placeLabel)
      );
      for (const mark of lvl.draftMarks) {
        expect(
          renderedMarkPlaces.has(mark.placeLabel),
          `${lvl.id} draftMark "${mark.placeLabel}" 未匹配到渲染列`
        ).toBe(true);
      }
    }

    // M1 回归：这 4 关提示锦囊不直接剧透最终结果数字
    const noSpoilerChecks: Array<[string, string[]]> = [
      ['dec-sub-1', ['4.35', '= 5', '= 3', '= 4']],
      ['dec-mul-3', ['1.80', '1.8', '180']],
      ['dec-mul-4', ['1.00', '= 100', '就是 1']],
      ['dec-mul-5', ['0.540', '0.54', '540']]
    ];
    for (const [id, forbiddenTokens] of noSpoilerChecks) {
      const lvl = DECIMAL_VERTICAL_LEVELS.find((item) => item.id === id)!;
      for (const token of forbiddenTokens) {
        expect(lvl.hint, `${id} hint 不应剧透 "${token}"`).not.toContain(token);
      }
    }
  });
});

describe('v11 模块 2：多边形割补面积实验室（areaCutoutLevels）', () => {
  it('应包含恰好 12 道关卡，ID 唯一且全部以 area- 开头，三大图形各 4 关且正确公式索引均衡', () => {
    expect(AREA_CUTOUT_LEVELS).toHaveLength(12);

    const ids = new Set(AREA_CUTOUT_LEVELS.map((lvl) => lvl.id));
    expect(ids.size).toBe(12);

    for (const lvl of AREA_CUTOUT_LEVELS) {
      expect(lvl.id.startsWith('area-')).toBe(true);
      expect(lvl.formulaChoices).toHaveLength(3);
      expect(lvl.formulaFeedbackByIndex).toHaveLength(3);
      if (lvl.distractorLabel) {
        expect(lvl.distractorLabel).not.toContain('（干扰）');
      }
    }

    // 三大图形各 4 关
    for (const cat of AREA_SHAPE_CATEGORIES) {
      const inCat = AREA_CUTOUT_LEVELS.filter((lvl) => lvl.shape === cat.id);
      expect(inCat).toHaveLength(4);
    }

    // 校验正确公式索引 0 / 1 / 2 分布均衡（各恰好 4 关）
    const indexCounts = [0, 0, 0];
    for (const lvl of AREA_CUTOUT_LEVELS) {
      indexCounts[lvl.correctFormulaIndex] = (indexCounts[lvl.correctFormulaIndex] ?? 0) + 1;
    }
    expect(indexCounts).toEqual([4, 4, 4]);

    // 覆盖关键教学点：干扰斜边、锐角/直角/钝角三角形、靠墙围菜地
    expect(
      AREA_CUTOUT_LEVELS.some((l) => l.shape === 'parallelogram' && typeof l.distractorSide === 'number')
    ).toBe(true);
    expect(AREA_CUTOUT_LEVELS.some((l) => l.shape === 'triangle' && l.variant === 'acute')).toBe(true);
    expect(AREA_CUTOUT_LEVELS.some((l) => l.shape === 'triangle' && l.variant === 'right')).toBe(true);
    expect(AREA_CUTOUT_LEVELS.some((l) => l.shape === 'triangle' && l.variant === 'obtuse')).toBe(true);
    expect(
      AREA_CUTOUT_LEVELS.some(
        (l) => l.shape === 'trapezoid' && l.variant === 'fence-wall' && typeof l.fenceTotal === 'number'
      )
    ).toBe(true);
  });

  it('独立验算全部 12 道题的多边形面积公式与答案精确一致', () => {
    const expectedAreaById: Record<string, number> = {
      'area-para-1': 8 * 5,
      'area-para-2': 6 * 2.5,
      'area-para-3': 12 * 7,
      'area-para-4': 10 * 6,
      'area-tri-1': (10 * 6) / 2,
      'area-tri-2': (8 * 6) / 2,
      'area-tri-3': (12 * 6) / 2,
      'area-tri-4': (12 * 4.5) / 2,
      'area-trap-1': ((6 + 10) * 5) / 2,
      'area-trap-2': ((6 + 9) * 4) / 2,
      'area-trap-3': ((36 - 10) * 10) / 2,
      'area-trap-4': ((7.5 + 12.5) * 6.4) / 2
    };

    for (const lvl of AREA_CUTOUT_LEVELS) {
      const computed = computeExactPolygonArea(lvl);
      const expected = expectedAreaById[lvl.id];
      expect(expected, `缺少 ${lvl.id} 的独立面积验算`).toBeDefined();
      expect(lvl.answer).toBeCloseTo(computed, 6);
      expect(lvl.answer).toBeCloseTo(expected!, 6);

      // 靠墙围菜地：上底 + 下底 应等于 篱笆总长 - 高
      if (typeof lvl.fenceTotal === 'number') {
        expect((lvl.topBase ?? 0) + (lvl.bottomBase ?? 0)).toBe(lvl.fenceTotal - lvl.height);
      }

      // 未割补时第 1 步必拦截
      const failNoTransform = evaluateAreaStep1(lvl, false, lvl.correctFormulaIndex);
      expect(failNoTransform.ok).toBe(false);
      expect(failNoTransform.needsTransform).toBe(true);

      // 割补后选错公式必拦截
      const wrongIdx = (lvl.correctFormulaIndex + 1) % 3;
      const failWrongFormula = evaluateAreaStep1(lvl, true, wrongIdx);
      expect(failWrongFormula.ok).toBe(false);
      expect(failWrongFormula.formulaWrong).toBe(true);

      // 割补 + 选对公式放行
      const passStep1 = evaluateAreaStep1(lvl, true, lvl.correctFormulaIndex);
      expect(passStep1.ok).toBe(true);

      // 第 2 步面积校验（支持等价尾零）
      const passArea = evaluateAreaAnswer(lvl, `${lvl.answer}.00`.replace(/(\.\d+)\.00$/, '$10'));
      expect(passArea.ok).toBe(true);

      // 错答应拦截
      const failArea = evaluateAreaAnswer(lvl, String(lvl.answer + 999));
      expect(failArea.ok).toBe(false);
    }
  });
});
