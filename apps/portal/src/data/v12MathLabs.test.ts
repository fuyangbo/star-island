import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  EQUATION_BALANCE_LEVELS,
  EQUATION_CATEGORIES,
  evaluateEquationSides,
  verifyEquationSubstitution
} from './equationBalanceLevels';
import {
  SMART_CALC_CATEGORIES,
  SMART_CALC_LEVELS,
  buildSmartCalcChallengeDeck,
  buildSmartCalcPrintSheet,
  computeExactSmartCalcExpr,
  evaluateSmartCalcAnswer
} from './smartCalcLevels';

describe('v12 模块 1：简易方程天平建模实验室（equationBalanceLevels）', () => {
  it('应包含恰好 15 关，ID 严格匹配梯度规范、无重复且四类梯度分布为 4/4/4/3', () => {
    expect(EQUATION_BALANCE_LEVELS).toHaveLength(15);

    const expectedIds = [
      'eq-bal-1',
      'eq-bal-2',
      'eq-bal-3',
      'eq-bal-4',
      'eq-one-1',
      'eq-one-2',
      'eq-one-3',
      'eq-one-4',
      'eq-two-1',
      'eq-two-2',
      'eq-two-3',
      'eq-two-4',
      'eq-word-1',
      'eq-word-2',
      'eq-word-3'
    ];

    const actualIds = EQUATION_BALANCE_LEVELS.map((lvl) => lvl.id);
    expect(actualIds).toEqual(expectedIds);
    expect(new Set(actualIds).size).toBe(15);

    for (const lvl of EQUATION_BALANCE_LEVELS) {
      expect(lvl.id.startsWith('eq-')).toBe(true);
      expect(lvl.breakdownSteps.length).toBeGreaterThanOrEqual(2);
      expect(lvl.step1Options).toHaveLength(3);
      const optionLabels = lvl.step1Options.map((o) => o.label.trim());
      expect(new Set(optionLabels).size).toBe(3);
      const correctCount = lvl.step1Options.filter((o) => o.isCorrect).length;
      expect(correctCount).toBe(1);
    }

    const countsByCategory = Object.fromEntries(
      EQUATION_CATEGORIES.map((cat) => [
        cat.id,
        EQUATION_BALANCE_LEVELS.filter((lvl) => lvl.category === cat.id).length
      ])
    );
    expect(countsByCategory).toEqual({
      balance: 4,
      'one-step': 4,
      'two-step': 4,
      word: 3
    });

    // 校验 3 选 1 正确选项索引分布均衡（各 5 关）
    const indexDistribution = [0, 0, 0];
    for (const lvl of EQUATION_BALANCE_LEVELS) {
      const idx = lvl.step1Options.findIndex((o) => o.isCorrect);
      indexDistribution[idx] = (indexDistribution[idx] ?? 0) + 1;
    }
    expect(indexDistribution).toEqual([5, 5, 5]);
  });

  it('15 关数值解与代数公式代入验算 100% 精确，且错答能准确判断天平倾斜方向', () => {
    const truthTable: Record<string, number> = {
      'eq-bal-1': 23,
      'eq-bal-2': 14,
      'eq-bal-3': 11.5,
      'eq-bal-4': 9,
      'eq-one-1': 12.7,
      'eq-one-2': 6,
      'eq-one-3': 26,
      'eq-one-4': 10.6,
      'eq-two-1': 9,
      'eq-two-2': 13,
      'eq-two-3': 10,
      'eq-two-4': 4,
      'eq-word-1': 12,
      'eq-word-2': 9,
      'eq-word-3': 68
    };

    for (const lvl of EQUATION_BALANCE_LEVELS) {
      const expected = truthTable[lvl.id];
      expect(expected, `缺少 ${lvl.id} 真值表`).toBeDefined();
      expect(lvl.solution).toBe(expected);
      expect(Number(lvl.solutionText)).toBe(expected);

      // 精确代入验证
      const sides = evaluateEquationSides(lvl.formula, lvl.solution);
      expect(Math.abs(sides.lhs - sides.rhs)).toBeLessThan(1e-6);

      // 提交标准答案（及等价尾零形式）应通过且天平水平
      const passCheck = verifyEquationSubstitution(lvl, lvl.solutionText);
      expect(passCheck.ok).toBe(true);
      expect(passCheck.tilt).toBe('balanced');

      const trailingZeroInput = lvl.solutionText.includes('.')
        ? `${lvl.solutionText}0`
        : `${lvl.solutionText}.0`;
      expect(verifyEquationSubstitution(lvl, trailingZeroInput).ok).toBe(true);

      // 提交明显偏大的解，应判定不通过并精准倾斜
      const biggerVal = lvl.solution + 5;
      const wrongBig = verifyEquationSubstitution(lvl, String(biggerVal));
      expect(wrongBig.ok).toBe(false);
      // 18 - x = 7.4 中 x 越大左边越小（右边重），其余均为左边重
      const expectedBigTilt = lvl.formula.kind === 'a_minus_x' ? 'right-heavy' : 'left-heavy';
      expect(wrongBig.tilt).toBe(expectedBigTilt);

      // 空输入与非法输入应被拦截
      expect(verifyEquationSubstitution(lvl, '').empty).toBe(true);
      expect(verifyEquationSubstitution(lvl, 'abc').invalid).toBe(true);
    }
  });

  it('严禁在题干、选项、提示或天平托盘标签中剧透答案或标注“（干扰）”', () => {
    for (const lvl of EQUATION_BALANCE_LEVELS) {
      const textsToAudit = [
        lvl.title,
        lvl.cardPreview,
        lvl.story,
        lvl.step1Prompt,
        lvl.hint,
        lvl.afterStep1Equation,
        lvl.step1OperationBadge,
        ...lvl.step1Options.flatMap((o) => [o.label, o.feedback]),
        ...lvl.initialLeft.map((i) => i.label),
        ...lvl.initialRight.map((i) => i.label),
        ...lvl.afterStep1Left.map((i) => i.label),
        ...lvl.afterStep1Right.map((i) => i.label)
      ];

      for (const text of textsToAudit) {
        expect(text, `${lvl.id} 不应出现“（干扰）”`).not.toContain('（干扰）');
        expect(text, `${lvl.id} 不应剧透 "x = ${lvl.solutionText}"`).not.toContain(
          `x = ${lvl.solutionText}`
        );
        expect(text, `${lvl.id} 不应剧透 "x=${lvl.solutionText}"`).not.toContain(
          `x=${lvl.solutionText}`
        );
      }

      // 若第一步需要先列方程，则题干与预览不得提前泄露完整方程文本
      if (lvl.hideEquationBeforeStep1) {
        expect(lvl.story).not.toContain(lvl.equationText);
        expect(lvl.cardPreview).not.toContain(lvl.equationText);
      }

      // 所有 15 关提示文本均不得以独立数字形式泄露最终答案
      const escapedSol = lvl.solutionText.replace('.', '\\.');
      const answerTokenPattern = new RegExp(`(?<![\\d.])${escapedSol}(?![\\d.])`);
      expect(
        answerTokenPattern.test(lvl.hint),
        `${lvl.id} hint 不应直接泄露答案 ${lvl.solutionText}`
      ).toBe(false);
    }
  });
});

describe('v12 模块 2：运算律简便计算巧算教练（smartCalcLevels）', () => {
  it('应包含恰好 18 关，ID 全部以 calc- 开头且唯一，四大分类分布为 5/5/4/4', () => {
    expect(SMART_CALC_LEVELS).toHaveLength(18);

    const ids = SMART_CALC_LEVELS.map((lvl) => lvl.id);
    expect(new Set(ids).size).toBe(18);

    for (const lvl of SMART_CALC_LEVELS) {
      expect(lvl.id.startsWith('calc-')).toBe(true);
      expect(lvl.strategyOptions).toHaveLength(3);
      const labels = lvl.strategyOptions.map((o) => o.label.trim());
      expect(new Set(labels).size).toBe(3);
      expect(lvl.strategyOptions.filter((o) => o.isCorrect)).toHaveLength(1);
      expect(lvl.conventionalSteps).toBeGreaterThan(lvl.smartSteps);
      expect(lvl.solutionSteps.length).toBeGreaterThanOrEqual(3);
    }

    const countsByCategory = Object.fromEntries(
      SMART_CALC_CATEGORIES.map((cat) => [
        cat.id,
        SMART_CALC_LEVELS.filter((lvl) => lvl.category === cat.id).length
      ])
    );
    expect(countsByCategory).toEqual({
      friends: 5,
      distributive: 5,
      chain: 4,
      'decimal-mix': 4
    });

    // 校验 3 选 1 正确策略位置均衡（各 6 关）
    const indexDistribution = [0, 0, 0];
    for (const lvl of SMART_CALC_LEVELS) {
      const idx = lvl.strategyOptions.findIndex((o) => o.isCorrect);
      indexDistribution[idx] = (indexDistribution[idx] ?? 0) + 1;
    }
    expect(indexDistribution).toEqual([6, 6, 6]);
  });

  it('用纯 BigInt 有理数引擎独立验算全部 18 关标准答案，绝对零浮点误差', () => {
    const truthTable: Record<string, string> = {
      'calc-fr-1': '1700',
      'calc-fr-2': '29000',
      'calc-fr-3': '100000',
      'calc-fr-4': '11000',
      'calc-fr-5': '1100',
      'calc-dist-1': '480',
      'calc-dist-2': '3636',
      'calc-dist-3': '760',
      'calc-dist-4': '4455',
      'calc-dist-5': '640',
      'calc-ch-1': '256',
      'calc-ch-2': '8.6',
      'calc-ch-3': '8',
      'calc-ch-4': '42',
      'calc-mix-1': '20',
      'calc-mix-2': '1.1',
      'calc-mix-3': '110',
      'calc-mix-4': '66.3'
    };

    for (const lvl of SMART_CALC_LEVELS) {
      const expected = truthTable[lvl.id];
      expect(expected, `缺少 ${lvl.id} 真值表`).toBeDefined();

      const exactFromAst = computeExactSmartCalcExpr(lvl.exprAst);
      expect(exactFromAst).toBe(expected);
      expect(lvl.answerText).toBe(exactFromAst);
      expect(lvl.answerValue).toBe(Number(exactFromAst));

      // 标准输入与等价尾零输入均判定正确
      expect(evaluateSmartCalcAnswer(lvl, lvl.answerText).ok).toBe(true);
      const trailingZero = lvl.answerText.includes('.')
        ? `${lvl.answerText}0`
        : `${lvl.answerText}.0`;
      const trailingCheck = evaluateSmartCalcAnswer(lvl, trailingZero);
      expect(trailingCheck.ok).toBe(true);
      expect(trailingCheck.hasTrailingZeros).toBe(true);

      // 错答、空输入、非法字符必拦截
      expect(evaluateSmartCalcAnswer(lvl, String(lvl.answerValue + 10)).ok).toBe(false);
      expect(evaluateSmartCalcAnswer(lvl, '').empty).toBe(true);
      expect(evaluateSmartCalcAnswer(lvl, 'xyz').invalid).toBe(true);
    }

    // 全角数字兼容校验
    const dist1 = SMART_CALC_LEVELS.find((l) => l.id === 'calc-dist-1')!;
    expect(evaluateSmartCalcAnswer(dist1, '４８０').ok).toBe(true);
  });

  it('严禁在选项与提示中提前剧透最终结果或出现“（干扰）”', () => {
    for (const lvl of SMART_CALC_LEVELS) {
      const texts = [
        lvl.title,
        lvl.hint,
        ...lvl.strategyOptions.flatMap((o) => [o.label, o.feedback])
      ];
      for (const text of texts) {
        expect(text).not.toContain('（干扰）');
        expect(text).not.toContain(`= ${lvl.answerText}`);
        expect(text).not.toContain(`=${lvl.answerText}`);
      }
      // 所有 18 关提示文本均不得以独立数字形式泄露最终答案
      const escapedAns = lvl.answerText.replace('.', '\\.');
      const answerTokenPattern = new RegExp(`(?<![\\d.])${escapedAns}(?![\\d.])`);
      expect(
        answerTokenPattern.test(lvl.hint),
        `${lvl.id} hint 不应泄露答案 ${lvl.answerText}`
      ).toBe(false);
    }
  });

  it('A4 打印抽题函数每次返回恰好 12 道合法不重复题目且覆盖全部 4 大分类', () => {
    const validIds = new Set(SMART_CALC_LEVELS.map((l) => l.id));

    for (let run = 0; run < 20; run += 1) {
      const sheet = buildSmartCalcPrintSheet(12);
      expect(sheet.sheetId.startsWith('SC-')).toBe(true);
      expect(sheet.items).toHaveLength(12);

      const sheetIds = new Set(sheet.items.map((item) => item.id));
      expect(sheetIds.size).toBe(12);

      for (const item of sheet.items) {
        expect(validIds.has(item.id)).toBe(true);
      }

      const coveredCategories = new Set(sheet.items.map((item) => item.category));
      expect(coveredCategories.size).toBe(SMART_CALC_CATEGORIES.length);
    }
  });

  it('3 分钟挑战抽题函数每次返回恰好 8 道不重复题目且均衡覆盖 4 大分类', () => {
    for (let run = 0; run < 15; run += 1) {
      const deck = buildSmartCalcChallengeDeck(8);
      expect(deck).toHaveLength(8);
      expect(new Set(deck.map((d) => d.id)).size).toBe(8);
      expect(new Set(deck.map((d) => d.category)).size).toBe(4);
    }
  });
});

describe('v12 组件强制安全与交互红线静态审计', () => {
  it('两个 Vue 组件均满足 0 原生 input/textarea、0 v-html/innerHTML、0 confirm/prompt', () => {
    const files = [
      resolve(__dirname, '../components/EquationBalanceLab.vue'),
      resolve(__dirname, '../components/SmartCalcCoach.vue')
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
