import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  NUMBER_DIVISION_CATEGORIES,
  NUMBER_DIVISION_LEVELS,
  classifyZeroRolesInTenPlaces,
  computeNumberDivisionTruthValue,
  countSpokenZerosInChineseNumber,
  evaluateNumberDivisionAnswer,
  splitNumberToTenPlaces
} from './numberDivisionLevels';

describe('v14 四上大数与除数试商实验室（numberDivisionLevels）', () => {
  it('应包含恰好 16 关，ID 严格为 numdiv-* 且无重复，三类分布为 6/6/4，3 选 1 正确索引均衡分布为 [6, 5, 5]', () => {
    expect(NUMBER_DIVISION_LEVELS).toHaveLength(16);

    const expectedIds = [
      'numdiv-big-1',
      'numdiv-big-2',
      'numdiv-big-3',
      'numdiv-big-4',
      'numdiv-big-5',
      'numdiv-big-6',
      'numdiv-div-1',
      'numdiv-div-2',
      'numdiv-div-3',
      'numdiv-div-4',
      'numdiv-div-5',
      'numdiv-div-6',
      'numdiv-ha-1',
      'numdiv-ha-2',
      'numdiv-ha-3',
      'numdiv-ha-4'
    ];

    const actualIds = NUMBER_DIVISION_LEVELS.map((l) => l.id);
    expect(actualIds).toEqual(expectedIds);
    expect(new Set(actualIds).size).toBe(16);

    for (const lvl of NUMBER_DIVISION_LEVELS) {
      expect(lvl.id.startsWith('numdiv-')).toBe(true);
      expect(lvl.step1Options).toHaveLength(3);
      const labels = lvl.step1Options.map((o) => o.label.trim());
      expect(new Set(labels).size).toBe(3);
      expect(lvl.step1Options.filter((o) => o.isCorrect)).toHaveLength(1);
      expect(lvl.breakdownSteps.length).toBeGreaterThanOrEqual(2);
    }

    const countsByCat = Object.fromEntries(
      NUMBER_DIVISION_CATEGORIES.map((cat) => [
        cat.id,
        NUMBER_DIVISION_LEVELS.filter((l) => l.category === cat.id).length
      ])
    );
    expect(countsByCat).toEqual({
      'big-number': 6,
      'trial-division': 6,
      'hectare-area': 4
    });

    const idxDist = [0, 0, 0];
    for (const lvl of NUMBER_DIVISION_LEVELS) {
      const idx = lvl.step1Options.findIndex((o) => o.isCorrect);
      expect(idx).toBeGreaterThanOrEqual(0);
      expect(idx).toBeLessThan(3);
      idxDist[idx] = (idxDist[idx] ?? 0) + 1;
    }
    expect(idxDist).toEqual([6, 5, 5]);
  });

  it('用独立数学公式验证全部 16 关精确答案、数位切分与大数读零引擎', () => {
    const truthTable: Record<string, number> = {
      'numdiv-big-1': 2,
      'numdiv-big-2': 1,
      'numdiv-big-3': 30080040,
      'numdiv-big-4': 2480,
      'numdiv-big-5': 736,
      'numdiv-big-6': 54999,
      'numdiv-div-1': 5,
      'numdiv-div-2': 8,
      'numdiv-div-3': 7,
      'numdiv-div-4': 383,
      'numdiv-div-5': 10,
      'numdiv-div-6': 30,
      'numdiv-ha-1': 36,
      'numdiv-ha-2': 1500,
      'numdiv-ha-3': 10,
      'numdiv-ha-4': 3
    };

    // 独立验证大数分级读零函数
    expect(countSpokenZerosInChineseNumber(3050008)).toBe(2); // 三百零五万零八
    expect(countSpokenZerosInChineseNumber(120500000)).toBe(1); // 一亿二千零五十万
    expect(countSpokenZerosInChineseNumber(140005000)).toBe(0); // 一亿四千万五千

    // 验证数位拆分与 0 角色标记
    expect(splitNumberToTenPlaces(3050008)).toEqual([null, null, null, 3, 0, 5, 0, 0, 0, 8]);
    expect(classifyZeroRolesInTenPlaces(120500000)).toEqual([
      'none',
      'none',
      'none',
      'grade-mid-spoken',
      'none',
      'grade-end-silent',
      'grade-end-silent',
      'grade-end-silent',
      'grade-end-silent',
      'grade-end-silent'
    ]);

    for (const lvl of NUMBER_DIVISION_LEVELS) {
      const expected = truthTable[lvl.id];
      expect(expected, `缺少 ${lvl.id} 真值`).toBeDefined();
      const expectedValue = expected!;

      const computed = computeNumberDivisionTruthValue(lvl.visual);
      expect(computed, `${lvl.id} 数学引擎计算结果应精确一致`).toBe(expectedValue);
      expect(lvl.answerValue).toBe(expectedValue);
      expect(Number(lvl.answerText)).toBe(expectedValue);

      // 针对每类视觉模型的额外数学一致性校验
      const v = lvl.visual;
      if (v.kind === 'trial-division' && v.mode === 'round-down-adjust') {
        expect(v.divisor * v.initialQuotient).toBeGreaterThan(v.dividend);
        expect(v.divisor * expectedValue).toBe(v.dividend);
      } else if (v.kind === 'trial-division' && v.mode === 'round-up-adjust') {
        expect(v.dividend - v.divisor * v.initialQuotient).toBeGreaterThanOrEqual(v.divisor);
        expect(v.divisor * expectedValue).toBe(v.dividend);
      } else if (v.kind === 'trial-division' && v.mode === 'strip-and-chain') {
        const scale = Math.pow(10, v.strippedZeros);
        expect(v.chainFactors[0] * v.chainFactors[1]).toBe(v.divisor / scale);
        expect(v.dividend / v.divisor).toBe(expectedValue);
      }

      // 判题函数标准校验
      expect(evaluateNumberDivisionAnswer(lvl, lvl.answerText).ok).toBe(true);
      expect(evaluateNumberDivisionAnswer(lvl, String(lvl.answerValue + 13)).ok).toBe(false);
      expect(evaluateNumberDivisionAnswer(lvl, '').empty).toBe(true);
      expect(evaluateNumberDivisionAnswer(lvl, '12.5').invalid).toBe(true);
      expect(evaluateNumberDivisionAnswer(lvl, 'abc').invalid).toBe(true);
    }
  });

  it('全部 16 关典型易错答均触发精准、温暖且不剧透的专项纠偏提示', () => {
    const byId = (id: string) => NUMBER_DIVISION_LEVELS.find((l) => l.id === id)!;

    // 大数分级读写 6 关专项纠偏
    expect(evaluateNumberDivisionAnswer(byId('numdiv-big-1'), '4').feedback).toContain('合并只读一个零');
    expect(evaluateNumberDivisionAnswer(byId('numdiv-big-2'), '2').feedback).toContain('每级末尾的 0 都不读');
    expect(evaluateNumberDivisionAnswer(byId('numdiv-big-3'), '3080040').feedback).toContain('7 位数');
    expect(evaluateNumberDivisionAnswer(byId('numdiv-big-3'), '3008040').feedback).toContain('个级');
    expect(evaluateNumberDivisionAnswer(byId('numdiv-big-4'), '248').feedback).toContain('万位上的 0');
    expect(evaluateNumberDivisionAnswer(byId('numdiv-big-5'), '737').feedback).toContain('连续进位');
    expect(evaluateNumberDivisionAnswer(byId('numdiv-big-6'), '45000').feedback).toContain('最小');
    expect(evaluateNumberDivisionAnswer(byId('numdiv-big-6'), '54000').feedback).toContain('最大的一位数');

    // 除数是两位数试商调商 6 关专项纠偏
    expect(evaluateNumberDivisionAnswer(byId('numdiv-div-1'), '4').feedback).toContain('43');
    expect(evaluateNumberDivisionAnswer(byId('numdiv-div-2'), '9').feedback).toContain('初商偏大');
    expect(evaluateNumberDivisionAnswer(byId('numdiv-div-3'), '6').feedback).toContain('初商偏小');
    expect(evaluateNumberDivisionAnswer(byId('numdiv-div-4'), '360').feedback).toContain('最大的余数');
    expect(evaluateNumberDivisionAnswer(byId('numdiv-div-4'), '374').feedback).toContain('除数 24');
    expect(evaluateNumberDivisionAnswer(byId('numdiv-div-5'), '1').feedback).toContain('十位上');
    expect(evaluateNumberDivisionAnswer(byId('numdiv-div-6'), '3').feedback).toContain('相同个数的 0');
    expect(evaluateNumberDivisionAnswer(byId('numdiv-div-6'), '60').feedback).toContain('除以 2');

    // 公顷与平方千米 4 关专项纠偏
    expect(evaluateNumberDivisionAnswer(byId('numdiv-ha-1'), '360').feedback).toContain('去掉末尾 4 个 0');
    expect(evaluateNumberDivisionAnswer(byId('numdiv-ha-1'), '3600').feedback).toContain('10000');
    expect(evaluateNumberDivisionAnswer(byId('numdiv-ha-2'), '150000').feedback).toContain('100');
    expect(evaluateNumberDivisionAnswer(byId('numdiv-ha-3'), '100000').feedback).toContain('平方米');
    expect(evaluateNumberDivisionAnswer(byId('numdiv-ha-3'), '1').feedback).toContain('去掉的 0 太多');
    expect(evaluateNumberDivisionAnswer(byId('numdiv-ha-4'), '4').feedback).toContain('总面积');
    expect(evaluateNumberDivisionAnswer(byId('numdiv-ha-4'), '1').feedback).toContain('不止增加 1 公顷');
  });

  it('严格零剧透审计：题干、预览、选项、辅助标签与提示中绝不含“（干扰）”、绝不含“= 答案”，且 hint 绝不含独立答案数字', () => {
    for (const lvl of NUMBER_DIVISION_LEVELS) {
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

describe('v14 组件强制安全与交互红线静态审计', () => {
  it('NumberDivisionLab.vue 满足 0 原生 input/textarea、0 v-html/innerHTML、0 confirm/prompt，且复用 MathNumericKeypad 与双主题样式', () => {
    const vuePath = resolve(__dirname, '../components/NumberDivisionLab.vue');
    const cssPath = resolve(__dirname, '../styles/math-v14.css');
    const source = readFileSync(vuePath, 'utf-8');
    const cssSource = readFileSync(cssPath, 'utf-8');

    expect(source).not.toMatch(/<input\b/i);
    expect(source).not.toMatch(/<textarea\b/i);
    expect(source).not.toContain('v-html');
    expect(source).not.toContain('innerHTML');
    expect(source).not.toContain('window.confirm');
    expect(source).not.toContain('window.prompt');
    expect(source).not.toContain('（干扰）');
    expect(source).toContain('MathNumericKeypad');
    expect(source).toContain('math-v13.css');
    expect(source).toContain('math-v14.css');
    expect(cssSource).toContain('body.eye-care');
  });
});
