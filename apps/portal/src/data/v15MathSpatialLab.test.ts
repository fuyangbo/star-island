import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  SPATIAL_STRATEGY_CATEGORIES,
  SPATIAL_STRATEGY_LEVELS,
  computeShiftedRectArea,
  computeSpatialTruthValue,
  countProjectionCells,
  evaluateSpatialAnswer,
  mirrorPointAcrossAxis,
  projectVoxelsToView,
  projectionGridsEqual,
  solveOptimalBooking,
  solveVoxelCountBounds
} from './spatialStrategyLevels';

describe('v15 四下空间与策略双实验室（spatialStrategyLevels）', () => {
  it('应包含恰好 15 关，ID 严格为 spatial-* 且无重复，三大分类各 5 关，正确选项索引分布均衡为 [5, 5, 5]', () => {
    expect(SPATIAL_STRATEGY_LEVELS).toHaveLength(15);

    const expectedIds = [
      'spatial-view-1',
      'spatial-view-2',
      'spatial-view-3',
      'spatial-view-4',
      'spatial-view-5',
      'spatial-sym-1',
      'spatial-sym-2',
      'spatial-sym-3',
      'spatial-sym-4',
      'spatial-sym-5',
      'spatial-opt-1',
      'spatial-opt-2',
      'spatial-opt-3',
      'spatial-opt-4',
      'spatial-opt-5'
    ];

    const actualIds = SPATIAL_STRATEGY_LEVELS.map((l) => l.id);
    expect(actualIds).toEqual(expectedIds);
    expect(new Set(actualIds).size).toBe(15);

    const countsByCat = Object.fromEntries(
      SPATIAL_STRATEGY_CATEGORIES.map((cat) => [
        cat.id,
        SPATIAL_STRATEGY_LEVELS.filter((l) => l.category === cat.id).length
      ])
    );
    expect(countsByCat).toEqual({
      views: 5,
      symmetry: 5,
      strategy: 5
    });

    // 校验各专项内及全局的 3 选 1 正确索引均衡度与无重复选项
    const globalDist = [0, 0, 0];
    for (const cat of SPATIAL_STRATEGY_CATEGORIES) {
      const catDist = [0, 0, 0];
      const levels = SPATIAL_STRATEGY_LEVELS.filter((l) => l.category === cat.id);
      for (const lvl of levels) {
        expect(lvl.id.startsWith('spatial-')).toBe(true);
        expect(lvl.step1Options).toHaveLength(3);
        const labels = lvl.step1Options.map((o) => o.label.trim());
        expect(new Set(labels).size).toBe(3);
        expect(lvl.step1Options.filter((o) => o.isCorrect)).toHaveLength(1);
        expect(lvl.breakdownSteps.length).toBeGreaterThanOrEqual(2);

        const idx = lvl.step1Options.findIndex((o) => o.isCorrect);
        catDist[idx] = (catDist[idx] ?? 0) + 1;
        globalDist[idx] = (globalDist[idx] ?? 0) + 1;
      }
      // 每个 5 关专项内三个位置至少各出现 1 次且不超过 2 次
      for (const count of catDist) {
        expect(count).toBeGreaterThanOrEqual(1);
        expect(count).toBeLessThanOrEqual(2);
      }
    }
    expect(globalDist).toEqual([5, 5, 5]);
  });

  it('独立数学算法 100% 校验三视图投影、对称镜像、平移面积与租船买票最优方案', () => {
    const truthTable: Record<string, number> = {
      'spatial-view-1': 5,
      'spatial-view-2': 4,
      'spatial-view-3': 3,
      'spatial-view-4': 7,
      'spatial-view-5': 9,
      'spatial-sym-1': 6,
      'spatial-sym-2': 6,
      'spatial-sym-3': 10,
      'spatial-sym-4': 24,
      'spatial-sym-5': 60,
      'spatial-opt-1': 168,
      'spatial-opt-2': 772,
      'spatial-opt-3': 200,
      'spatial-opt-4': 1000,
      'spatial-opt-5': 1120
    };

    // 独立验证纯函数边界与正确性
    expect(mirrorPointAcrossAxis([2, 2], 5)).toEqual([8, 2]);
    expect(mirrorPointAcrossAxis([2, 1], 6)).toEqual([10, 1]);
    expect(
      computeShiftedRectArea({
        mode: 'cut-paste',
        rectWidth: 6,
        rectHeight: 4,
        unitLabel: '平方米',
        shapeVariant: 'crescent-garden'
      })
    ).toBe(24);
    expect(
      computeShiftedRectArea({
        mode: 'cross-path',
        totalWidth: 12,
        totalHeight: 8,
        verticalPathWidth: 2,
        horizontalPathWidth: 2,
        unitLabel: '平方米'
      })
    ).toBe(60);

    for (const lvl of SPATIAL_STRATEGY_LEVELS) {
      const expected = truthTable[lvl.id];
      expect(expected, `缺少 ${lvl.id} 真值`).toBeDefined();

      const computed = computeSpatialTruthValue(lvl.visual);
      expect(computed, `${lvl.id} 数学引擎计算结果应与真值完全一致`).toBe(expected);
      expect(lvl.answerValue).toBe(expected);
      expect(Number(lvl.answerText)).toBe(expected);

      // 针对每类教具的深度数学一致性校验
      const v = lvl.visual;
      if (v.kind === 'views-single') {
        const expectedGrid = projectVoxelsToView(v.voxels, v.targetView);
        const correctOpt = lvl.step1Options.find((o) => o.isCorrect)!;
        expect(correctOpt.gridPreview).toBeDefined();
        expect(projectionGridsEqual(correctOpt.gridPreview!, expectedGrid)).toBe(true);
        // 所有干扰项的网格预览必须与真实投影不同
        for (const wrongOpt of lvl.step1Options.filter((o) => !o.isCorrect)) {
          if (wrongOpt.gridPreview) {
            expect(projectionGridsEqual(wrongOpt.gridPreview, expectedGrid)).toBe(false);
          }
        }
        expect(countProjectionCells(expectedGrid)).toBe(expected);
      } else if (v.kind === 'views-compare') {
        const [m1, m2, m3] = v.models;
        const p1 = projectVoxelsToView(m1.voxels, v.targetView);
        const p2 = projectVoxelsToView(m2.voxels, v.targetView);
        const p3 = projectVoxelsToView(m3.voxels, v.targetView);
        expect(projectionGridsEqual(p1, p2)).toBe(true);
        expect(projectionGridsEqual(p1, p3)).toBe(false);
        // 上面看应能区分 m1 与 m2
        expect(
          projectionGridsEqual(
            projectVoxelsToView(m1.voxels, 'top'),
            projectVoxelsToView(m2.voxels, 'top')
          )
        ).toBe(false);
      } else if (v.kind === 'views-deduce') {
        const bounds = solveVoxelCountBounds(v.topGrid, v.frontGrid, v.leftGrid);
        expect(v.objective === 'min' ? bounds.min : bounds.max).toBe(expected);
        // 示例最优 3D 积木搭法的块数和投影必须 100% 满足所有给定视图约束
        expect(v.sampleOptimalVoxels).toHaveLength(expected!);
        expect(
          projectionGridsEqual(projectVoxelsToView(v.sampleOptimalVoxels, 'top'), v.topGrid)
        ).toBe(true);
        expect(
          projectionGridsEqual(projectVoxelsToView(v.sampleOptimalVoxels, 'front'), v.frontGrid)
        ).toBe(true);
        if (v.leftGrid) {
          expect(
            projectionGridsEqual(projectVoxelsToView(v.sampleOptimalVoxels, 'left'), v.leftGrid)
          ).toBe(true);
        }
      } else if (v.kind === 'strategy-booking') {
        const solved = solveOptimalBooking(v.config);
        expect(solved.minCost).toBe(expected);
        // 验证没有任何候选方案比 minCost 更低
        for (const cand of solved.allCandidates) {
          expect(cand.totalCost).toBeGreaterThanOrEqual(solved.minCost);
        }
      }

      // 判题函数标准校验
      expect(evaluateSpatialAnswer(lvl, lvl.answerText).ok).toBe(true);
      expect(evaluateSpatialAnswer(lvl, String(lvl.answerValue + 17)).ok).toBe(false);
      expect(evaluateSpatialAnswer(lvl, '').empty).toBe(true);
      expect(evaluateSpatialAnswer(lvl, '3.5').invalid).toBe(true);
      expect(evaluateSpatialAnswer(lvl, 'abc').invalid).toBe(true);
    }
  });

  it('典型易错答均触发精准温暖且不剧透的专项纠偏反馈', () => {
    const byId = (id: string) => SPATIAL_STRATEGY_LEVELS.find((l) => l.id === id)!;

    expect(evaluateSpatialAnswer(byId('spatial-view-1'), '6').feedback).toContain('挡住重合');
    expect(evaluateSpatialAnswer(byId('spatial-view-4'), '9').feedback).toContain('最多');
    expect(evaluateSpatialAnswer(byId('spatial-view-5'), '7').feedback).toContain('最少');
    expect(evaluateSpatialAnswer(byId('spatial-sym-1'), '3').feedback).toContain('对称轴的距离');
    expect(evaluateSpatialAnswer(byId('spatial-sym-2'), '8').feedback).toContain('平行四边形');
    expect(evaluateSpatialAnswer(byId('spatial-sym-4'), '20').feedback).toContain('周长');
    expect(evaluateSpatialAnswer(byId('spatial-sym-5'), '56').feedback).toContain('两次');
    expect(evaluateSpatialAnswer(byId('spatial-opt-1'), '174').feedback).toContain('5 大 1 小');
    expect(evaluateSpatialAnswer(byId('spatial-opt-3'), '234').feedback).toContain('0 空座');
    expect(evaluateSpatialAnswer(byId('spatial-opt-5'), '1200').feedback).toContain('全买团体票');
  });

  it('严格零剧透审计：题干、预览、选项、辅助标签与提示不含“（干扰）”、不含“= 答案”，且 hint 不泄露独立答案数字', () => {
    for (const lvl of SPATIAL_STRATEGY_LEVELS) {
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

describe('v15 SpatialStrategyLab 组件强制安全与 0 系统键盘红线静态审计', () => {
  it('SpatialStrategyLab.vue 不含任何原生 input/textarea、v-html/innerHTML、confirm/prompt，且接入 MathNumericKeypad 与双主题样式', () => {
    const vuePath = resolve(__dirname, '../components/SpatialStrategyLab.vue');
    const cssPath = resolve(__dirname, '../styles/math-v15.css');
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
    expect(source).toContain('math-v15.css');
    expect(cssSource).toContain('body.eye-care');
  });
});
