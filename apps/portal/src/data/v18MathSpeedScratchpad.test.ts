import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildDailyWorksheet,
  checkSpeedSprintAnswer,
  computeSpeedSprintSummary,
  getSpeedSprintQuestionsByCategory,
  pickSpeedSprintRound,
  SPEED_SPRINT_BANK,
  SPEED_SPRINT_CATEGORIES,
  SPEED_SPRINT_WORKSHEET_COUNT,
  type SpeedSprintAnswerRecord,
  type SpeedSprintQuestion
} from './mathSpeedSprint';

/**
 * 独立纯函数真值表：每道题由原始数学算式独立算出真值，杜绝手抄错答案。
 */
const INDEPENDENT_GROUND_TRUTH: Record<
  string,
  { expectedAnswer: string; expectedNumeric: number }
> = {
  // 1. unit-convert
  'ss-unit-01': { expectedAnswer: String(6 * 100), expectedNumeric: 6 * 100 },
  'ss-unit-02': {
    expectedAnswer: String(450000 / 10000),
    expectedNumeric: 450000 / 10000
  },
  'ss-unit-03': {
    expectedAnswer: String(8 * 10000),
    expectedNumeric: 8 * 10000
  },
  'ss-unit-04': {
    expectedAnswer: String(3000 / 100),
    expectedNumeric: 3000 / 100
  },
  'ss-unit-05': {
    expectedAnswer: String(2 * 1000000),
    expectedNumeric: 2 * 1000000
  },
  'ss-unit-06': {
    expectedAnswer: String(3 + 50 / 1000),
    expectedNumeric: 3 + 50 / 1000
  },
  'ss-unit-07': {
    expectedAnswer: String(2 + 8 / 100),
    expectedNumeric: 2 + 8 / 100
  },
  'ss-unit-08': {
    expectedAnswer: String(Math.round(4.05 * 1000)),
    expectedNumeric: 4.05 * 1000
  },
  'ss-unit-09': {
    expectedAnswer: String(5 + 6 / 100),
    expectedNumeric: 5 + 6 / 100
  },
  'ss-unit-10': {
    expectedAnswer: String(0.75 * 1000),
    expectedNumeric: 0.75 * 1000
  },
  'ss-unit-11': {
    expectedAnswer: String(680 / 100),
    expectedNumeric: 680 / 100
  },
  'ss-unit-12': {
    expectedAnswer: String(1 + 40 / 1000),
    expectedNumeric: 1 + 40 / 1000
  },

  // 2. decimal-shift
  'ss-dec-01': { expectedAnswer: String(0.45 * 100), expectedNumeric: 45 },
  'ss-dec-02': {
    expectedAnswer: (32.8 / 1000).toFixed(4),
    expectedNumeric: 0.0328
  },
  'ss-dec-03': { expectedAnswer: (3.96).toFixed(1), expectedNumeric: 4.0 },
  'ss-dec-04': {
    expectedAnswer: String(Math.round(0.082 * 1000)),
    expectedNumeric: 82
  },
  'ss-dec-05': {
    expectedAnswer: (6.5 / 100).toFixed(3),
    expectedNumeric: 0.065
  },
  'ss-dec-06': { expectedAnswer: (9.954).toFixed(2), expectedNumeric: 9.95 },
  'ss-dec-07': { expectedAnswer: (9.98).toFixed(1), expectedNumeric: 10.0 },
  'ss-dec-08': {
    expectedAnswer: ((2.36 * 100) / 10).toFixed(1),
    expectedNumeric: 23.6
  },
  'ss-dec-09': {
    expectedAnswer: ((50.4 / 100) * 10).toFixed(2),
    expectedNumeric: 5.04
  },
  'ss-dec-10': {
    expectedAnswer: String(Math.round(0.37 * 100)),
    expectedNumeric: 37
  },
  'ss-dec-11': { expectedAnswer: (4.806).toFixed(2), expectedNumeric: 4.81 },
  'ss-dec-12': {
    expectedAnswer: ((0.7 * 100) / 1000).toFixed(2),
    expectedNumeric: 0.07
  },

  // 3. big-number
  'ss-big-01': {
    expectedAnswer: String(480000 / 10000),
    expectedNumeric: 48
  },
  'ss-big-02': {
    expectedAnswer: String(Math.round(396000 / 10000)),
    expectedNumeric: 40
  },
  'ss-big-03': {
    expectedAnswer: String(70500000000 / 100000000),
    expectedNumeric: 705
  },
  'ss-big-04': {
    expectedAnswer: String(Math.round(849999999 / 100000000)),
    expectedNumeric: 8
  },
  'ss-big-05': { expectedAnswer: String(420 / 60), expectedNumeric: 7 },
  'ss-big-06': { expectedAnswer: String(240 / 40), expectedNumeric: 6 },
  'ss-big-07': { expectedAnswer: String(540 / 90), expectedNumeric: 6 },
  'ss-big-08': { expectedAnswer: String(3600 / 40), expectedNumeric: 90 },
  'ss-big-09': { expectedAnswer: String(630 / 70), expectedNumeric: 9 },
  'ss-big-10': {
    expectedAnswer: String(Math.round(198400 / 10000)),
    expectedNumeric: 20
  },
  'ss-big-11': { expectedAnswer: String(560 / 80), expectedNumeric: 7 },
  'ss-big-12': {
    expectedAnswer: String(Math.round(2950000000 / 100000000)),
    expectedNumeric: 30
  },

  // 4. smart-calc
  'ss-smart-01': { expectedAnswer: String(25 * 44), expectedNumeric: 1100 },
  'ss-smart-02': { expectedAnswer: String(125 * 24), expectedNumeric: 3000 },
  'ss-smart-03': {
    expectedAnswer: String(99 * 37 + 37),
    expectedNumeric: 3700
  },
  'ss-smart-04': { expectedAnswer: String(480 / 16 / 3), expectedNumeric: 10 },
  'ss-smart-05': {
    expectedAnswer: (3.6 + 2.8 + 6.4).toFixed(1),
    expectedNumeric: 12.8
  },
  'ss-smart-06': { expectedAnswer: String(101 * 48), expectedNumeric: 4848 },
  'ss-smart-07': {
    expectedAnswer: String(25 * 32 * 125),
    expectedNumeric: 100000
  },
  'ss-smart-08': {
    expectedAnswer: String(67 * 102 - 67 * 2),
    expectedNumeric: 6700
  },
  'ss-smart-09': {
    expectedAnswer: String(356 - 78 - 22),
    expectedNumeric: 256
  },
  'ss-smart-10': {
    expectedAnswer: (12.5 - 3.7 - 6.3).toFixed(1),
    expectedNumeric: 2.5
  },
  'ss-smart-11': { expectedAnswer: String(720 / 45), expectedNumeric: 16 },
  'ss-smart-12': {
    expectedAnswer: String(4.25 + 6.8 + 5.75 + 3.2),
    expectedNumeric: 20
  },

  // 5. mixed-ops
  'ss-mix-01': {
    expectedAnswer: String(180 / (6 * 3)),
    expectedNumeric: 10
  },
  'ss-mix-02': { expectedAnswer: String(240 * 30), expectedNumeric: 7200 },
  'ss-mix-03': {
    expectedAnswer: (10 - 3.65).toFixed(2),
    expectedNumeric: 6.35
  },
  'ss-mix-04': {
    expectedAnswer: String(((15 * 6) / 15) * 6),
    expectedNumeric: 36
  },
  'ss-mix-05': { expectedAnswer: String(25 + 75 * 4), expectedNumeric: 325 },
  'ss-mix-06': { expectedAnswer: String(150 * 40), expectedNumeric: 6000 },
  'ss-mix-07': {
    expectedAnswer: String(360 / ((12 + 6) * 2)),
    expectedNumeric: 10
  },
  'ss-mix-08': {
    expectedAnswer: (8 - 2.4 + 1.6).toFixed(1),
    expectedNumeric: 7.2
  },
  'ss-mix-09': { expectedAnswer: String(120 * 50), expectedNumeric: 6000 },
  'ss-mix-10': {
    expectedAnswer: String(100 - 25 * 3 + 25),
    expectedNumeric: 50
  },
  'ss-mix-11': {
    expectedAnswer: (4.6 + 5.4 - 4.6 + 5.4).toFixed(1),
    expectedNumeric: 10.8
  },
  'ss-mix-12': { expectedAnswer: String(205 * 40), expectedNumeric: 8200 }
};

function hasStandaloneAnswerToken(prompt: string, answer: string): boolean {
  const escaped = answer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(?<![0-9.])${escaped}(?![0-9.])`);
  return re.test(prompt);
}

describe('v18 Stage 2A：全站悬浮手写草稿纸 & 四年级计算/单位换算 2 分钟满分冲关', () => {
  it('5 大专题 60 道四年级期末高频题：结构完整、ID 唯一、数学真值 100% 独立验算通过', () => {
    expect(SPEED_SPRINT_CATEGORIES).toHaveLength(5);
    expect(SPEED_SPRINT_BANK.length).toBeGreaterThanOrEqual(50);
    expect(SPEED_SPRINT_BANK).toHaveLength(60);

    const idSet = new Set<string>();
    const totalIndexDist = [0, 0, 0, 0];

    for (const cat of SPEED_SPRINT_CATEGORIES) {
      const catItems = getSpeedSprintQuestionsByCategory(cat.id);
      expect(catItems, `专题 ${cat.id} 应有 12 题`).toHaveLength(12);
      const catDist = [0, 0, 0, 0];

      for (const q of catItems) {
        expect(idSet.has(q.id), `题目 ID 重复：${q.id}`).toBe(false);
        idSet.add(q.id);

        // 独立数学真值验算
        const truth = INDEPENDENT_GROUND_TRUTH[q.id];
        expect(truth, `缺少独立真值验算项：${q.id}`).toBeDefined();
        expect(q.answer, `${q.id} 标准答案与独立验算不符`).toBe(truth!.expectedAnswer);
        expect(
          Math.abs(q.numericAnswer - truth!.expectedNumeric),
          `${q.id} 数值答案与独立验算不符`
        ).toBeLessThan(1e-9);

        // 4 选 1 选项质量校验
        expect(q.options).toHaveLength(4);
        expect(new Set(q.options).size, `${q.id} 存在重复选项`).toBe(4);
        expect(q.options[q.correctIndex], `${q.id} correctIndex 指向错误`).toBe(q.answer);

        totalIndexDist[q.correctIndex]! += 1;
        catDist[q.correctIndex]! += 1;

        // 题干防剧透 & 文本清洁度校验
        expect(q.prompt.trim().length).toBeGreaterThanOrEqual(6);
        expect(q.trick.trim().length).toBeGreaterThanOrEqual(10);
        expect(q.trapNote.trim().length).toBeGreaterThanOrEqual(8);
        expect(
          hasStandaloneAnswerToken(q.prompt, q.answer),
          `${q.id} 题干「${q.prompt}」不得直接包含独立答案数字「${q.answer}」`
        ).toBe(false);

        for (const text of [q.prompt, q.trick, q.trapNote]) {
          expect(text.includes('。”。'), `${q.id} 含双句号`).toBe(false);
          expect(text.includes('。。'), `${q.id} 含双句号`).toBe(false);
          expect(text.includes('占位符')).toBe(false);
          expect(text.includes('TODO')).toBe(false);
        }
      }

      // 每专题内 A/B/C/D 选项位置完全均衡 [3, 3, 3, 3]
      expect(catDist, `专题 ${cat.id} 正确选项分布应均衡`).toEqual([3, 3, 3, 3]);
    }

    // 总题库 60 题内 A/B/C/D 选项位置完全均衡 [15, 15, 15, 15]
    expect(totalIndexDist).toEqual([15, 15, 15, 15]);
  });

  it('判题引擎：精准校验小数、保留一位小数末尾 0（4.0 / 10.0）与常见格式清理', () => {
    const byId = new Map<string, SpeedSprintQuestion>(
      SPEED_SPRINT_BANK.map((q) => [q.id, q])
    );

    const qRound40 = byId.get('ss-dec-03')!;
    expect(checkSpeedSprintAnswer(qRound40, '4.0').correct).toBe(true);
    expect(checkSpeedSprintAnswer(qRound40, ' 4。0 ').correct).toBe(true);
    const missingZero = checkSpeedSprintAnswer(qRound40, '4');
    expect(missingZero.correct).toBe(false);
    expect(missingZero.precisionHint).toContain('4.0');

    const qRound100 = byId.get('ss-dec-07')!;
    expect(checkSpeedSprintAnswer(qRound100, '10.0').correct).toBe(true);
    const missingZero10 = checkSpeedSprintAnswer(qRound100, '10');
    expect(missingZero10.correct).toBe(false);
    expect(missingZero10.precisionHint).toContain('10.0');

    const qCompound = byId.get('ss-unit-06')!;
    expect(checkSpeedSprintAnswer(qCompound, '3.05').correct).toBe(true);
    expect(checkSpeedSprintAnswer(qCompound, '3.5').correct).toBe(false);

    const qTrap = byId.get('ss-mix-04')!;
    expect(checkSpeedSprintAnswer(qTrap, '36').correct).toBe(true);
    expect(checkSpeedSprintAnswer(qTrap, '1').correct).toBe(false);
  });

  it('抽题引擎、A4 每日速算单组卷与结算汇总契约验证', () => {
    // 1. 稳准 10 题综合抽题：5 大专题均衡覆盖（每类 2 题）
    const steadyRound = pickSpeedSprintRound({
      category: 'all',
      count: 10,
      seed: 42
    });
    expect(steadyRound).toHaveLength(10);
    expect(new Set(steadyRound.map((q) => q.id)).size).toBe(10);
    for (const cat of SPEED_SPRINT_CATEGORIES) {
      expect(steadyRound.filter((q) => q.categoryId === cat.id)).toHaveLength(2);
    }

    // 2. 错题优先回炉
    const priorityIds = ['ss-unit-06', 'ss-mix-04'];
    const withPriority = pickSpeedSprintRound({
      category: 'all',
      count: 10,
      seed: 9,
      priorityWrongIds: priorityIds
    });
    expect(new Set(withPriority.slice(0, 2).map((q) => q.id))).toEqual(
      new Set(priorityIds)
    );

    // 3. A4 每日速算单 20 题：全部综合下 5 大专题各 4 题
    const worksheetAll = buildDailyWorksheet({ category: 'all', seed: 7 });
    expect(worksheetAll).toHaveLength(SPEED_SPRINT_WORKSHEET_COUNT);
    expect(new Set(worksheetAll.map((q) => q.id)).size).toBe(20);
    for (const cat of SPEED_SPRINT_CATEGORIES) {
      expect(worksheetAll.filter((q) => q.categoryId === cat.id)).toHaveLength(4);
    }

    // 4. 单专题侧重 A4 速算单仍保证完整 20 道不重复题（12 道本专题 + 8 道综合巩固）
    const worksheetUnit = buildDailyWorksheet({ category: 'unit-convert', seed: 3 });
    expect(worksheetUnit).toHaveLength(20);
    expect(new Set(worksheetUnit.map((q) => q.id)).size).toBe(20);
    expect(
      worksheetUnit.filter((q) => q.categoryId === 'unit-convert')
    ).toHaveLength(12);

    // 5. 结算汇总：薄弱专题按错题数降序归类，契约直接对接 recordSpeedSprintResult
    const sampleRecords: SpeedSprintAnswerRecord[] = [
      { question: SPEED_SPRINT_BANK[0]!, userAnswer: '600', correct: true },
      { question: SPEED_SPRINT_BANK[5]!, userAnswer: '3.5', correct: false },
      { question: SPEED_SPRINT_BANK[6]!, userAnswer: '2.8', correct: false },
      { question: SPEED_SPRINT_BANK[51]!, userAnswer: '1', correct: false },
      { question: SPEED_SPRINT_BANK[12]!, userAnswer: '45', correct: true }
    ];
    const steadySummary = computeSpeedSprintSummary(sampleRecords, 'steady', 2);
    expect(steadySummary.score).toBe(40);
    expect(steadySummary.correctCount).toBe(2);
    expect(steadySummary.totalCount).toBe(5);
    expect(steadySummary.streak).toBe(2);
    expect(steadySummary.starsEarned).toBe(0);
    expect(steadySummary.weakCategoryIds).toEqual(['unit-convert', 'mixed-ops']);

    const fullRecords: SpeedSprintAnswerRecord[] = SPEED_SPRINT_BANK.slice(0, 20).map(
      (q) => ({ question: q, userAnswer: q.answer, correct: true })
    );
    const sprintFull = computeSpeedSprintSummary(fullRecords, 'sprint', 20);
    expect(sprintFull.score).toBe(100);
    expect(sprintFull.starsEarned).toBe(2);
    expect(sprintFull.weakCategoryIds).toEqual([]);
  });

  it('静态源码安全审计：零禁用标签/弹窗、独立打印类 is-v18-speed-sprint-printing、护眼暖纸与双端草稿纸契约', () => {
    const portalSrcDir = resolve(__dirname, '..');
    const repoRoot = resolve(__dirname, '../../../..');

    const strictNoInputFiles = [
      resolve(portalSrcDir, 'data/mathSpeedSprint.ts'),
      resolve(portalSrcDir, 'components/MathScratchpadOverlay.vue'),
      resolve(portalSrcDir, 'components/MathSpeedSprintPage.vue'),
      resolve(portalSrcDir, 'styles/math-v18.css'),
      resolve(repoRoot, 'apps/math-paper/src/components/MathScratchpadOverlay.vue')
    ];

    const forbiddenAll = [
      /<dialog\b/i,
      /<input\b/i,
      /<textarea\b/i,
      /\bv-html\b/,
      /\binnerHTML\b/,
      /\bwindow\.confirm\b/,
      /\bwindow\.prompt\b/
    ];

    for (const absPath of strictNoInputFiles) {
      const content = readFileSync(absPath, 'utf-8');
      for (const re of forbiddenAll) {
        expect(re.test(content), `${absPath} 违反安全红线：命中 ${re}`).toBe(false);
      }
    }

    // 主站与错题本草稿纸共享引擎 + Pointer/DPR/Resize/EyeCare/Esc 清理审计
    for (const spPath of [
      resolve(portalSrcDir, 'components/MathScratchpadOverlay.vue'),
      resolve(repoRoot, 'apps/math-paper/src/components/MathScratchpadOverlay.vue')
    ]) {
      const src = readFileSync(spPath, 'utf-8');
      expect(src).toContain('packages/shared/src/scratchpadEngine');
      expect(src).toContain('createScratchpadController');
      expect(src).toContain('renderScratchpadStrokes');
      expect(src).toContain('resolveScratchpadInkColor');
      expect(src).toContain('resolveScratchpadLineWidth');
      expect(src).toContain('setPointerCapture');
      expect(src).toContain('devicePixelRatio');
      expect(src).toContain('ResizeObserver');
      expect(src).toContain('MutationObserver');
      expect(src).toContain('eye-care');
      expect(src).toContain('Escape');
      expect(src).toContain('onBeforeUnmount');
      expect(src).toContain("removeEventListener('resize'");
      expect(src).toContain("removeEventListener('keydown'");
      expect(src).toContain('unlockBodyScroll');
    }

    // 错题本 Reviews.vue 挂载草稿纸审计
    const reviewsSrc = readFileSync(
      resolve(repoRoot, 'apps/math-paper/src/pages/Reviews.vue'),
      'utf-8'
    );
    expect(reviewsSrc).toContain('MathScratchpadOverlay');
    expect(reviewsSrc).toContain('<MathScratchpadOverlay');
    expect(/\bwindow\.confirm\b/.test(reviewsSrc)).toBe(false);
    expect(/\bv-html\b/.test(reviewsSrc)).toBe(false);
    expect(/<dialog\b/i.test(reviewsSrc)).toBe(false);

    // 速算冲关页独立打印隔离守卫 + 组件复用审计
    const sprintSrc = readFileSync(
      resolve(portalSrcDir, 'components/MathSpeedSprintPage.vue'),
      'utf-8'
    );
    expect(sprintSrc).toContain('MathNumericKeypad');
    expect(sprintSrc).toContain('MathScratchpadOverlay');
    expect(sprintSrc).toContain('is-v18-speed-sprint-printing');
    expect(sprintSrc).not.toContain('is-v17-');
    expect(sprintSrc).not.toContain('is-cn-printing');
    expect(sprintSrc).toContain('<Teleport to="body">');
    expect(sprintSrc).toContain('v18-speed-print-sheet');
    expect(sprintSrc).toContain('isUnmounted');
    expect(sprintSrc).toContain('60_000');
    expect(sprintSrc).toContain('afterprint');
    expect(sprintSrc).toContain("matchMedia('print')");
    expect(sprintSrc).toContain('window.print()');
    expect(sprintSrc).toContain('cleanupPrintMode');
    expect(sprintSrc).toContain('onBeforeUnmount');
    expect(sprintSrc).toContain("emit('back')");
    expect(sprintSrc).toContain("emit('complete'");

    // CSS 护眼模式、触控与独立打印隔离规则审计
    const cssSrc = readFileSync(resolve(portalSrcDir, 'styles/math-v18.css'), 'utf-8');
    expect(cssSrc).toContain('body.eye-care');
    expect(cssSrc).toContain('touch-action: none');
    expect(cssSrc).toContain('rgba(255, 255, 255, 0.12)');
    expect(cssSrc).toContain('@media print');
    expect(cssSrc).toContain('body.is-v18-speed-sprint-printing {');
    expect(cssSrc).toContain('background: #ffffff !important;');
    expect(cssSrc).toContain(
      'body.is-v18-speed-sprint-printing > *:not(.v18-speed-print-sheet)'
    );
    expect(cssSrc).toContain(
      'body.is-v18-speed-sprint-printing .v18-speed-print-sheet'
    );
    expect(cssSrc).toContain('break-before: page');
  });
});
