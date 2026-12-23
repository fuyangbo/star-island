import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  MUL_CHART_LEVELS,
  MUL_CHART_MODES,
  computeBarChartMetric,
  computeMulChartTruth,
  computeMulRuleTruth,
  computeMulVerticalTruth,
  evaluateNumericStepAnswer
} from './mulChartLevels';

describe('v17 四年级收官双实验室（mulChartLevels）结构与分布校验', () => {
  it('应包含恰好 15 关，ID 严格为 mulchart-1 .. mulchart-15，三大专题各 5 关', () => {
    expect(MUL_CHART_LEVELS).toHaveLength(15);

    const expectedIds = Array.from({ length: 15 }, (_, i) => `mulchart-${i + 1}`);
    const actualIds = MUL_CHART_LEVELS.map((l) => l.id);
    expect(actualIds).toEqual(expectedIds);
    expect(new Set(actualIds).size).toBe(15);

    const modeCounts = Object.fromEntries(
      MUL_CHART_MODES.map((m) => [
        m.id,
        MUL_CHART_LEVELS.filter((l) => l.mode === m.id).length
      ])
    );
    expect(modeCounts).toEqual({
      'mul-vertical': 5,
      'mul-rule': 5,
      'bar-chart': 5
    });

    // 顺序归属校验：1..5 为 mul-vertical，6..10 为 mul-rule，11..15 为 bar-chart
    for (let i = 0; i < 15; i += 1) {
      const lvl = MUL_CHART_LEVELS[i]!;
      const expectedMode = i < 5 ? 'mul-vertical' : i < 10 ? 'mul-rule' : 'bar-chart';
      expect(lvl.mode).toBe(expectedMode);
      expect(lvl.hints).toHaveLength(2);
      expect(lvl.hints[0].trim().length).toBeGreaterThan(8);
      expect(lvl.hints[1].trim().length).toBeGreaterThan(8);
      expect(lvl.breakdownSteps.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('所有 4 选 1 题选项唯一、恰好 1 个正确选项，且正确索引 A/B/C/D 均衡分布', () => {
    const choiceLevels = MUL_CHART_LEVELS.filter((l) => l.answerMode === 'choice');
    expect(choiceLevels.length).toBeGreaterThanOrEqual(7);

    const dist = [0, 0, 0, 0];
    for (const lvl of choiceLevels) {
      expect(lvl.choiceOptions).toBeDefined();
      const opts = lvl.choiceOptions!;
      expect(opts).toHaveLength(4);
      const labels = opts.map((o) => o.label.trim());
      expect(new Set(labels).size, `${lvl.id} 选项文案存在重复`).toBe(4);
      const correctOpts = opts.filter((o) => o.isCorrect);
      expect(correctOpts, `${lvl.id} 必须恰好 1 个正确选项`).toHaveLength(1);

      const idx = opts.findIndex((o) => o.isCorrect);
      dist[idx] = (dist[idx] ?? 0) + 1;
    }

    // 4 个索引 A/B/C/D 均至少出现 1 次，且最大频次与最小频次之差 <= 1
    for (const c of dist) {
      expect(c).toBeGreaterThanOrEqual(1);
    }
    expect(Math.max(...dist) - Math.min(...dist)).toBeLessThanOrEqual(1);
  });
});

describe('v17 独立数学真值验算（JS 原生算术交叉校验全部 15 关）', () => {
  it('专题一（mulchart-1..5）：独立验算三位数乘两位数乘积、两层部分积与末尾 0 简便竖式', () => {
    const expectedVertical: Record<
      string,
      { a: number; b: number; product: number; stepExpected: number[] }
    > = {
      'mulchart-1': { a: 145, b: 12, product: 145 * 12, stepExpected: [145 * 2, 145 * 1, 145 * 12] },
      'mulchart-2': { a: 206, b: 34, product: 206 * 34, stepExpected: [206 * 4, 206 * 3, 206 * 34] },
      'mulchart-3': { a: 240, b: 30, product: 240 * 30, stepExpected: [24 * 3, 240 * 30] },
      'mulchart-4': { a: 350, b: 26, product: 350 * 26, stepExpected: [35 * 6, 35 * 2, 350 * 26] },
      'mulchart-5': { a: 287, b: 15, product: 287 * 15, stepExpected: [287 * 5, 287 * 1, 287 * 15] }
    };

    for (const [id, truthRef] of Object.entries(expectedVertical)) {
      const lvl = MUL_CHART_LEVELS.find((l) => l.id === id)!;
      expect(lvl.visual.kind).toBe('mul-vertical');
      if (lvl.visual.kind !== 'mul-vertical') continue;

      expect(lvl.visual.factorA).toBe(truthRef.a);
      expect(lvl.visual.factorB).toBe(truthRef.b);

      const calc = computeMulVerticalTruth(lvl.visual.factorA, lvl.visual.factorB, lvl.visual.style);
      expect(calc.finalProduct).toBe(truthRef.product);
      expect(lvl.answerValue).toBe(truthRef.product);
      expect(computeMulChartTruth(lvl.visual)).toBe(truthRef.product);

      // 验证部分积合成恒等式：coreA * coreB === partial1 + partial2Shifted
      expect(calc.partial1 + calc.partial2Shifted).toBe(calc.coreProduct);
      expect(calc.coreProduct * 10 ** calc.totalTrailingZeros).toBe(truthRef.product);

      // 验证每一步填写期望值与独立计算完全一致
      expect(lvl.verticalSteps).toBeDefined();
      const actualStepVals = lvl.verticalSteps!.map((s) => s.expected);
      expect(actualStepVals).toEqual(truthRef.stepExpected);

      // 判题引擎正向 & 空值 & 非法输入校验
      const finalStep = lvl.verticalSteps![lvl.verticalSteps!.length - 1]!;
      expect(evaluateNumericStepAnswer(finalStep.expected, String(truthRef.product)).ok).toBe(true);
      expect(evaluateNumericStepAnswer(finalStep.expected, '').empty).toBe(true);
      expect(evaluateNumericStepAnswer(finalStep.expected, '12.5').invalid).toBe(true);
    }

    // 精准错因诊断校验：忘记错位、漏乘中间 0、漏落末尾 0
    const l1Final = MUL_CHART_LEVELS[0]!.verticalSteps![2]!;
    expect(
      evaluateNumericStepAnswer(l1Final.expected, '435', l1Final.commonMistakes).feedback
    ).toContain('十位');

    const l2Final = MUL_CHART_LEVELS[1]!.verticalSteps![2]!;
    expect(
      evaluateNumericStepAnswer(l2Final.expected, '884', l2Final.commonMistakes).feedback
    ).toContain('中间的 0');

    const l3Final = MUL_CHART_LEVELS[2]!.verticalSteps![1]!;
    expect(
      evaluateNumericStepAnswer(l3Final.expected, '720', l3Final.commonMistakes).feedback
    ).toContain('2 个 0');

    const l4Final = MUL_CHART_LEVELS[3]!.verticalSteps![2]!;
    expect(
      evaluateNumericStepAnswer(l4Final.expected, '910', l4Final.commonMistakes).feedback
    ).toContain('原本的 0');
  });

  it('专题二（mulchart-6..10）：独立算术验算积的变化规律、面积倍增、往返行程与买三送一促销总价', () => {
    const independentChecks: Record<string, number> = {
      'mulchart-6': 18 * 48, // 864
      'mulchart-7': 36 * 12, // 432
      'mulchart-8': 240 * (24 / 8), // 720
      'mulchart-9': (60 * 4) / 80, // 3
      'mulchart-10': Math.floor(12 / (3 + 1)) * 3 * 16 // 144
    };

    for (const [id, expectedNum] of Object.entries(independentChecks)) {
      const lvl = MUL_CHART_LEVELS.find((l) => l.id === id)!;
      expect(lvl.visual.kind).toBe('mul-rule');
      if (lvl.visual.kind !== 'mul-rule') continue;

      const computed = computeMulRuleTruth(lvl.visual);
      expect(computed, `${id} 真值不符`).toBe(expectedNum);
      expect(lvl.answerValue).toBe(expectedNum);

      const correctOpt = lvl.choiceOptions!.find((o) => o.isCorrect)!;
      expect(correctOpt.label, `${id} 正确选项应包含精确答案 ${expectedNum}`).toContain(
        String(expectedNum)
      );
    }
  });

  it('专题三（mulchart-11..15）：独立算术验算单/复式条形图极差、总和、月差、双柱最大差与复式全年总和', () => {
    // 11: [8, 12, 6, 10] -> max - min = 12 - 6 = 6
    // 12: [20, 35, 25, 30] -> sum = 110
    // 13: [15, 25, 40, 35] -> May - Mar = 40 - 15 = 25
    // 14: boys [20, 8, 16, 12], girls [12, 24, 16, 20] -> max |b-g| = |8-24| = 16
    // 15: class1 [30, 50, 60, 40]=180, class2 [40, 40, 50, 60]=190 -> |190-180| = 10
    const independentChartChecks: Record<string, { value: number; type: 'single' | 'grouped' }> = {
      'mulchart-11': { value: Math.max(8, 12, 6, 10) - Math.min(8, 12, 6, 10), type: 'single' },
      'mulchart-12': { value: 20 + 35 + 25 + 30, type: 'single' },
      'mulchart-13': { value: 40 - 15, type: 'single' },
      'mulchart-14': {
        value: Math.max(
          Math.abs(20 - 12),
          Math.abs(8 - 24),
          Math.abs(16 - 16),
          Math.abs(12 - 20)
        ),
        type: 'grouped'
      },
      'mulchart-15': {
        value: Math.abs(40 + 40 + 50 + 60 - (30 + 50 + 60 + 40)),
        type: 'grouped'
      }
    };

    for (const [id, ref] of Object.entries(independentChartChecks)) {
      const lvl = MUL_CHART_LEVELS.find((l) => l.id === id)!;
      expect(lvl.visual.kind).toBe('bar-chart');
      if (lvl.visual.kind !== 'bar-chart') continue;

      const v = lvl.visual;
      expect(v.chartType).toBe(ref.type);
      expect(computeBarChartMetric(v)).toBe(ref.value);
      expect(lvl.answerValue).toBe(ref.value);

      // 补画目标柱初始值不得等于目标值，且所有数据点均为步长整数倍且在纵轴范围内
      expect(v.targetEdit.initialValue).not.toBe(v.targetEdit.targetValue);
      expect(v.series[v.targetEdit.seriesIndex]!.values[v.targetEdit.categoryIndex]).toBe(
        v.targetEdit.targetValue
      );
      for (const s of v.series) {
        expect(s.values).toHaveLength(v.categories.length);
        for (const val of s.values) {
          expect(val % v.stepPerGrid).toBe(0);
          expect(val).toBeGreaterThanOrEqual(0);
          expect(val).toBeLessThanOrEqual(v.maxGridValue);
        }
      }
    }

    // 验证以一当二误把格数当人数的精准纠偏提示
    const l11 = MUL_CHART_LEVELS.find((l) => l.id === 'mulchart-11')!;
    expect(evaluateNumericStepAnswer(l11.answerValue, '3', l11.commonMistakes).feedback).toContain(
      '以一当二'
    );

    // 验证复式条形图第 15 关正确选项包含精准总和 190、180 与差值 10
    const l15 = MUL_CHART_LEVELS.find((l) => l.id === 'mulchart-15')!;
    const l15Correct = l15.choiceOptions!.find((o) => o.isCorrect)!;
    expect(l15Correct.label).toContain('190');
    expect(l15Correct.label).toContain('180');
    expect(l15Correct.label).toContain('10');
  });
});

describe('v17 零剧透、安全红线与护眼响应式静态审计', () => {
  it('题干、预览、选项与两级锦囊绝不剧透答案且不含“（干扰）”字样', () => {
    for (const lvl of MUL_CHART_LEVELS) {
      const texts = [
        lvl.title,
        lvl.cardPreview,
        lvl.story,
        lvl.questionPrompt,
        lvl.hints[0],
        lvl.hints[1]
      ];
      if (lvl.choiceOptions) {
        for (const o of lvl.choiceOptions) {
          texts.push(o.label);
        }
      }

      for (const txt of texts) {
        expect(txt, `${lvl.id} 不应含（干扰）`).not.toContain('（干扰）');
        // mulchart-7 为“积不变规律”（已知 18 × 24 = 432 求 36 × 12），校验不得出现目标式剧透 “36 × 12 = 432”
        if (lvl.id === 'mulchart-7') {
          expect(txt, `${lvl.id} 不应剧透目标式 "= 432"`).not.toContain('36 × 12 = 432');
        } else {
          expect(txt, `${lvl.id} 不应剧透 "= ${lvl.answerText}"`).not.toContain(
            `= ${lvl.answerText}`
          );
        }
      }

      // 两级锦囊绝不直接泄露独立答案数字（排除 mulchart-15 中“每格 10”等题干条件外，全部 15 关锦囊均不出现答案数字）
      const tokenRe = new RegExp(`(?<![\\d.])${lvl.answerText}(?![\\d.])`);
      expect(tokenRe.test(lvl.hints[0]), `${lvl.id} 一级锦囊不应泄露答案 ${lvl.answerText}`).toBe(
        false
      );
      expect(tokenRe.test(lvl.hints[1]), `${lvl.id} 二级锦囊不应泄露答案 ${lvl.answerText}`).toBe(
        false
      );
    }
  });

  it('MulChartLab.vue 严格遵守 0 input/textarea/dialog/v-html/innerHTML/confirm/prompt，且样式完整覆盖 body.eye-care 与 390px 响应式', () => {
    const vuePath = resolve(__dirname, '../components/MulChartLab.vue');
    const cssPath = resolve(__dirname, '../styles/math-v17.css');
    const vueSource = readFileSync(vuePath, 'utf-8');
    const cssSource = readFileSync(cssPath, 'utf-8');

    // 安全与零系统键盘红线
    expect(vueSource).not.toMatch(/<input\b/i);
    expect(vueSource).not.toMatch(/<textarea\b/i);
    expect(vueSource).not.toMatch(/<dialog\b/i);
    expect(vueSource).not.toContain('v-html');
    expect(vueSource).not.toContain('innerHTML');
    expect(vueSource).not.toContain('window.confirm');
    expect(vueSource).not.toContain('window.prompt');
    expect(vueSource).not.toContain('（干扰）');

    // 组件契约与基础复用检查
    expect(vueSource).toContain('MathNumericKeypad');
    expect(vueSource).toContain('math-v13.css');
    expect(vueSource).toContain('math-v17.css');
    expect(vueSource).toContain('completedIds');
    expect(vueSource).toContain('soundEnabled');
    expect(vueSource).toContain('childName');
    expect(vueSource).toContain("emit('complete'");
    expect(vueSource).toContain("emit('back'");

    // 双主题护眼模式与响应式防溢出审计
    expect(cssSource).toContain('body.eye-care');
    expect(cssSource).toContain('@media (max-width: 640px)');
    expect(cssSource).toContain('white-space: normal');
    expect(cssSource).toContain('max-width: 100%');
    expect(cssSource).toContain('prefers-reduced-motion');
  });
});
