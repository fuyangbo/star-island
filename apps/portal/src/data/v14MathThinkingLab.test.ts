import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  THINKING_MODEL_CATEGORIES,
  THINKING_MODEL_LEVELS,
  computeThinkingTruthValue,
  evaluateThinkingModelAnswer,
  solveAverageBarTruth,
  solveChickenRabbitTruth,
  solveOptimizePlanTruth
} from './thinkingModelLevels';

describe('v14 四年级思维模型与统计实验室（thinkingModelLevels）', () => {
  it('应包含恰好 15 关 think-* 关卡、无重复，三大类分布 6/5/4，正确选项索引严格均衡 [5, 5, 5]', () => {
    expect(THINKING_MODEL_LEVELS).toHaveLength(15);

    const expectedIds = [
      'think-cr-1',
      'think-cr-2',
      'think-cr-3',
      'think-cr-4',
      'think-cr-5',
      'think-cr-6',
      'think-avg-1',
      'think-avg-2',
      'think-avg-3',
      'think-avg-4',
      'think-avg-5',
      'think-opt-1',
      'think-opt-2',
      'think-opt-3',
      'think-opt-4'
    ];

    const actualIds = THINKING_MODEL_LEVELS.map((l) => l.id);
    expect(actualIds).toEqual(expectedIds);
    expect(new Set(actualIds).size).toBe(15);

    for (const lvl of THINKING_MODEL_LEVELS) {
      expect(lvl.id.startsWith('think-')).toBe(true);
      expect(lvl.step1Options).toHaveLength(3);
      const labels = lvl.step1Options.map((o) => o.label.trim());
      expect(new Set(labels).size).toBe(3);
      expect(lvl.step1Options.filter((o) => o.isCorrect)).toHaveLength(1);
      expect(lvl.breakdownSteps.length).toBeGreaterThanOrEqual(2);
    }

    const countsByCat = Object.fromEntries(
      THINKING_MODEL_CATEGORIES.map((cat) => [
        cat.id,
        THINKING_MODEL_LEVELS.filter((l) => l.category === cat.id).length
      ])
    );
    expect(countsByCat).toEqual({
      'chicken-rabbit': 6,
      'average-bar': 5,
      'optimize-plan': 4
    });

    // 校验 3 选 1 正确选项索引分布严格为 [5, 5, 5]
    const idxDist = [0, 0, 0];
    for (const lvl of THINKING_MODEL_LEVELS) {
      const idx = lvl.step1Options.findIndex((o) => o.isCorrect);
      expect(idx).toBeGreaterThanOrEqual(0);
      expect(idx).toBeLessThan(3);
      idxDist[idx] = (idxDist[idx] ?? 0) + 1;
    }
    expect(idxDist).toEqual([5, 5, 5]);
  });

  it('用独立数学真值方程验证全部 15 关答案、二元一次方程、平均数、烙饼满锅交替与排队加权和', () => {
    const truthTable: Record<string, number> = {
      'think-cr-1': 5,
      'think-cr-2': 6,
      'think-cr-3': 5,
      'think-cr-4': 4,
      'think-cr-5': 2,
      'think-cr-6': 7,
      'think-avg-1': 13,
      'think-avg-2': 95,
      'think-avg-3': 20,
      'think-avg-4': 8,
      'think-avg-5': 30,
      'think-opt-1': 11,
      'think-opt-2': 9,
      'think-opt-3': 10,
      'think-opt-4': 17
    };

    for (const lvl of THINKING_MODEL_LEVELS) {
      const expected = truthTable[lvl.id];
      expect(expected, `缺少 ${lvl.id} 真值`).toBeDefined();
      expect(lvl.answerValue).toBe(expected);
      expect(Number(lvl.answerText)).toBe(expected);
      expect(computeThinkingTruthValue(lvl.visual)).toBe(expected);

      const v = lvl.visual;
      if (v.kind === 'chicken-rabbit') {
        // 独立二元一次方程回代验证
        const solved = solveChickenRabbitTruth(v);
        expect(Number.isInteger(solved.highCount)).toBe(true);
        expect(Number.isInteger(solved.lowCount)).toBe(true);
        expect(solved.highCount).toBeGreaterThan(0);
        expect(solved.lowCount).toBeGreaterThan(0);
        expect(solved.highCount + solved.lowCount).toBe(v.totalCount);
        expect(
          solved.highCount * v.highValue + solved.lowCount * v.lowValue
        ).toBe(v.totalValue);
        expect(solved.answer).toBe(expected);
      } else if (
        v.kind === 'average-single' ||
        v.kind === 'average-compare' ||
        v.kind === 'grouped-bar'
      ) {
        expect(solveAverageBarTruth(v)).toBe(expected);
        if (v.kind === 'average-single' && v.mode !== 'find-avg') {
          // 补入缺项答案后，整组平均数必须精确等于 knownAvg
          const fullVals = v.items.map((it) => (it.value === null ? expected! : it.value));
          const avg = fullVals.reduce((a, b) => a + b, 0) / fullVals.length;
          expect(avg).toBe(v.knownAvg);
        }
      } else {
        expect(solveOptimizePlanTruth(v)).toBe(expected);
        if (v.kind === 'pancake-gantt') {
          // 验证满锅交替排法：每轮锅里都是 2 张不同饼的不同面，且每张饼正反面恰好各出现 1 次
          expect(v.optimalRounds).toHaveLength(v.pancakeCount);
          const seenSides = new Set<string>();
          for (const [s1, s2] of v.optimalRounds) {
            expect(s1.slice(0, -1)).not.toBe(s2.slice(0, -1));
            seenSides.add(s1);
            seenSides.add(s2);
          }
          expect(seenSides.size).toBe(v.pancakeCount * 2);
          expect(v.optimalRounds.length * v.timePerSide).toBe(expected);
        }
        if (v.kind === 'queue-gantt') {
          // 验证短时间优先排序的加权和严格小于原顺序和倒序
          const sumWeighted = (arr: number[]) =>
            arr.reduce((acc, d, i) => acc + d * (arr.length - i), 0);
          const origOrder = v.people.map((p) => p.mins);
          const ascOrder = [...origOrder].sort((a, b) => a - b);
          const descOrder = [...origOrder].sort((a, b) => b - a);
          expect(sumWeighted(ascOrder)).toBe(expected);
          expect(sumWeighted(ascOrder)).toBeLessThan(sumWeighted(origOrder));
          expect(sumWeighted(ascOrder)).toBeLessThan(sumWeighted(descOrder));
        }
      }

      // 判题引擎通用验证：正确、错误、空输入、非整数非法输入
      expect(evaluateThinkingModelAnswer(lvl, lvl.answerText).ok).toBe(true);
      expect(evaluateThinkingModelAnswer(lvl, String(lvl.answerValue + 17)).ok).toBe(false);
      expect(evaluateThinkingModelAnswer(lvl, '').empty).toBe(true);
      expect(evaluateThinkingModelAnswer(lvl, '3.5').invalid).toBe(true);
      expect(evaluateThinkingModelAnswer(lvl, 'abc').invalid).toBe(true);
    }
  });

  it('针对各题型典型易错答提供精准不剧透纠偏反馈', () => {
    const byId = (id: string) => THINKING_MODEL_LEVELS.find((l) => l.id === id)!;

    // 鸡兔同笼把兔算成鸡 / 算成脚数差
    expect(evaluateThinkingModelAnswer(byId('think-cr-1'), '3').feedback).toContain('鸡');
    expect(evaluateThinkingModelAnswer(byId('think-cr-1'), '10').feedback).toContain('总差值');
    expect(evaluateThinkingModelAnswer(byId('think-cr-2'), '4').feedback).toContain('兔');

    // 答对加分答错扣分经典坑（把 8+2=10 错算成 8-2=6 或填答对数 8）
    expect(evaluateThinkingModelAnswer(byId('think-cr-5'), '8').feedback).toContain('答对');
    expect(evaluateThinkingModelAnswer(byId('think-cr-5'), '3').feedback).toContain('8 + 2 = 10');
    expect(evaluateThinkingModelAnswer(byId('think-cr-5'), '10').feedback).toContain('8 + 2');

    // 平均数误把总数当答案 / 复式条形图忽视方向正负
    expect(evaluateThinkingModelAnswer(byId('think-avg-1'), '52').feedback).toContain('总数');
    expect(evaluateThinkingModelAnswer(byId('think-avg-2'), '360').feedback).toContain('总成绩');
    expect(evaluateThinkingModelAnswer(byId('think-avg-3'), '18').feedback).toContain('甲队');
    expect(evaluateThinkingModelAnswer(byId('think-avg-3'), '72').feedback).toContain('总个数');
    expect(evaluateThinkingModelAnswer(byId('think-avg-4'), '22').feedback).toContain('编程社');
    expect(evaluateThinkingModelAnswer(byId('think-avg-5'), '24').feedback).toContain('少读');

    // 统筹优化典型错答：串行 14 分、3 张饼误算 12 分、5 张饼误算 12 分、排队误算 10/23 分
    expect(evaluateThinkingModelAnswer(byId('think-opt-1'), '14').feedback).toContain('同时');
    expect(evaluateThinkingModelAnswer(byId('think-opt-2'), '12').feedback).toContain('4 次');
    expect(evaluateThinkingModelAnswer(byId('think-opt-3'), '12').feedback).toContain('空锅');
    expect(evaluateThinkingModelAnswer(byId('think-opt-3'), '5').feedback).toContain('次数');
    expect(evaluateThinkingModelAnswer(byId('think-opt-4'), '10').feedback).toContain('总耗时');
    expect(evaluateThinkingModelAnswer(byId('think-opt-4'), '23').feedback).toContain('最短');
  });

  it('零剧透严格审计：题干、预览、选项、按钮与提示均不得泄露答案或含“（干扰）”', () => {
    for (const lvl of THINKING_MODEL_LEVELS) {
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

      // hint 绝不以独立数字形式泄露最终答案
      const tokenRe = new RegExp(`(?<![\\d.])${lvl.answerText}(?![\\d.])`);
      expect(
        tokenRe.test(lvl.hint),
        `${lvl.id} hint 不应泄露独立答案数字 ${lvl.answerText}`
      ).toBe(false);
    }
  });
});

describe('v14 ThinkingModelLab 组件安全与交互红线静态审计', () => {
  it('满足 0 原生 input/textarea、0 v-html/innerHTML、0 confirm/prompt，复用 MathNumericKeypad 与 math-v13.css 且兼容护眼模式', () => {
    const vuePath = resolve(__dirname, '../components/ThinkingModelLab.vue');
    const source = readFileSync(vuePath, 'utf-8');

    expect(source).not.toMatch(/<input\b/i);
    expect(source).not.toMatch(/<textarea\b/i);
    expect(source).not.toContain('v-html');
    expect(source).not.toContain('innerHTML');
    expect(source).not.toContain('window.confirm');
    expect(source).not.toContain('window.prompt');
    expect(source).not.toContain('（干扰）');
    expect(source).toContain('MathNumericKeypad');
    expect(source).toContain('../styles/math-v13.css');
    expect(source).toContain(':global(body.eye-care)');
  });
});
