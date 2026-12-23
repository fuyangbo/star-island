import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { getCatalogStoriesForGrade } from './chineseCatalog';
import { CURRICULUM_CATALOG, CURRICULUM_UNITS } from './curriculumCatalog';
import type { StarIslandState } from '../types/game';
import {
  GRADE4_MATH_SPRINT_UNIT_IDS,
  buildGrade4GapSheetItems,
  buildGrade4Heatmap,
  buildMistakeSprintDeck,
  type CrossSubjectOverview
} from '../utils/grade4Heatmap';

function createEmptyState(): StarIslandState {
  return {
    version: 1,
    childName: '乐乐',
    currentGrade: 4,
    totalStars: 0,
    completedLevels: {},
    curriculumMistakes: {},
    mistakeClearDates: [],
    teacherRoundsCompleted: 0,
    subjectLinks: {
      chinese: '/?tab=chinese',
      english: '/english/',
      mathMistakes: '/math-paper/'
    },
    chinese: {
      completedStoryIds: [],
      storyNotes: {},
      favoriteSentences: [],
      readingDates: [],
      dictationWrongWords: {},
      readingCoachIds: [],
      classicalIds: [],
      essayDrafts: [],
      reciteReviewMap: {}
    },
    dailyPlayDates: [],
    eyeCareMode: false,
    soundEnabled: true
  };
}

function createFullMasteredState(): {
  state: StarIslandState;
  overview: CrossSubjectOverview;
} {
  const state = createEmptyState();
  const now = '2026-12-22T03:00:00.000Z';

  // 全部四年级 17 个数学同步单元（51 关）
  for (const entry of CURRICULUM_CATALOG) {
    if (entry.grade === 4) {
      state.completedLevels[entry.id] = { completedAt: now, attempts: 1, starsEarned: entry.stars };
    }
  }

  // 9 大四年级数学视觉实验室（全部 >= 60%）
  const labSpecs = [
    ['frac-', 12],
    ['gsp-', 14],
    ['numdiv-', 12],
    ['think-', 11],
    ['dec-', 10],
    ['calc-', 12],
    ['spatial-', 10],
    ['angcalc-', 10],
    ['mulchart-', 10]
  ] as const;
  for (const [prefix, count] of labSpecs) {
    for (let i = 1; i <= count; i += 1) {
      state.completedLevels[`${prefix}${i}`] = { completedAt: now, attempts: 1, starsEarned: 2 };
    }
  }

  // 语文 9 大专项全部达标
  state.chinese.completedStoryIds = getCatalogStoriesForGrade(4).map((s) => s.id);
  state.chinese.readingCoachIds = ['rc-1', 'rc-2', 'rc-3', 'rc-4', 'rc-5', 'rc-6'];
  state.chinese.languageDrillStats = {
    sessions: 4,
    totalQuestions: 40,
    correctQuestions: 36,
    bestStreak: 9,
    lastDate: '2026-12-22'
  };
  state.chinese.essayDrafts = [
    { id: 'e1', topicId: 't1', title: '春天的校园', outline: ['开头'], draftText: '正文', updatedAt: now },
    { id: 'e2', topicId: 't2', title: '一次实验', outline: ['开头'], draftText: '正文', updatedAt: now },
    { id: 'e3', topicId: 't3', title: '我的好朋友', outline: ['开头'], draftText: '正文', updatedAt: now }
  ];
  state.chinese.classicalIds = ['cls-01', 'cls-02', 'cls-03', 'cls-04', 'cls-05', 'cls-06'];
  state.chinese.wordClinicStats = {
    sessions: 3,
    totalAnswered: 24,
    totalCorrect: 22,
    lastDate: '2026-12-22'
  };
  state.chinese.sentenceCraftStats = {
    sessions: 3,
    totalAnswered: 24,
    totalCorrect: 21,
    lastDate: '2026-12-22'
  };
  state.chinese.reciteReviewMap = {
    'rec-g4u-01': { stage: 5, nextReviewDate: '2027-01-06', lastReviewedAt: now, reviewCount: 5 },
    'rec-g4u-02': { stage: 5, nextReviewDate: '2027-01-06', lastReviewedAt: now, reviewCount: 5 },
    'rec-g4u-03': { stage: 5, nextReviewDate: '2027-01-06', lastReviewedAt: now, reviewCount: 5 },
    'rec-g4u-04': { stage: 5, nextReviewDate: '2027-01-06', lastReviewedAt: now, reviewCount: 5 },
    'rec-g4u-05': { stage: 5, nextReviewDate: '2027-01-06', lastReviewedAt: now, reviewCount: 5 },
    'rec-g4u-06': { stage: 6, nextReviewDate: '2027-01-20', lastReviewedAt: now, reviewCount: 6 }
  };
  state.chinese.charAnnotationStats = {
    sessions: 3,
    totalAnswered: 30,
    totalCorrect: 27,
    masteredIds: ['ca-1', 'ca-2', 'ca-3', 'ca-4', 'ca-5', 'ca-6', 'ca-7', 'ca-8', 'ca-9', 'ca-10'],
    lastDate: '2026-12-22'
  };
  state.chinese.gardenClozeStats = {
    sessions: 3,
    totalAnswered: 24,
    totalCorrect: 22,
    masteredIds: Array.from({ length: 20 }, (_, i) => `gc-4u-${String(i + 1).padStart(2, '0')}`),
    lastDate: '2026-12-22'
  };
  state.chinese.mockExams = [
    {
      id: 'cme-1',
      term: '4u',
      score: 92,
      total: 100,
      durationSec: 780,
      completedAt: now
    }
  ];
  state.chinese.classicBookStats = {
    masteredIds: Array.from({ length: 24 }, (_, i) => `cbq-${i + 1}`),
    totalAnswered: 24,
    totalCorrect: 24,
    roundsCompleted: 3,
    updatedAt: '2026-12-22'
  };

  // 英语 6 大专项全部达标
  const overview: CrossSubjectOverview = {
    english: {
      status: 'connected',
      childName: '乐乐',
      weekTasks: 6,
      weekQuizzes: 4,
      dueReviews: 0,
      vocabDueCount: 0,
      vocabMasteredCount: 65,
      masteredLessons: 24,
      totalLessons: 32,
      mastered4A: 14,
      total4A: 16,
      mastered4B: 10,
      total4B: 16,
      readerCompletedCount: 8,
      readerTotalCount: 12,
      activityDates: ['2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22']
    }
  };

  return { state, overview };
}

describe('v14/v15/v16/v17 四年级全科考点热力图（buildGrade4Heatmap）', () => {
  it('空状态下返回 44 格全红（数学 26 + 语文 12 + 英语 6），targetAction 严格符合路由规范', () => {
    const state = createEmptyState();
    const report = buildGrade4Heatmap(state, null);

    expect(report.summary.totalNodes).toBe(44);
    expect(report.summary.masteredCount).toBe(0);
    expect(report.summary.learningCount).toBe(0);
    expect(report.summary.weakCount).toBe(44);
    expect(report.summary.masteryRate).toBe(0);

    const mathGroup = report.subjects.find((s) => s.id === 'math')!;
    const zhGroup = report.subjects.find((s) => s.id === 'chinese')!;
    const enGroup = report.subjects.find((s) => s.id === 'english')!;

    expect(mathGroup.nodes).toHaveLength(26);
    expect(zhGroup.nodes).toHaveLength(12);
    expect(enGroup.nodes).toHaveLength(6);

    // 验证数学同步单元 targetAction + 9 大实验室 targetAction
    const mathActions = mathGroup.nodes.map((n) => n.targetAction);
    expect(mathActions.filter((a) => a.startsWith('curriculum:'))).toHaveLength(17);
    expect(mathActions).toContain('curriculum:pep-g4u-u1-1');
    expect(mathActions).toContain('curriculum:pep-g4d-u9-1');
    expect(mathActions).toContain('route:fraction-decimal');
    expect(mathActions).toContain('route:geometry-space');
    expect(mathActions).toContain('route:number-division');
    expect(mathActions).toContain('route:thinking-models');
    expect(mathActions).toContain('route:decimal-vertical');
    expect(mathActions).toContain('route:smart-calc');
    expect(mathActions).toContain('route:spatial-strategy');
    expect(mathActions).toContain('route:angle-calc');
    expect(mathActions).toContain('route:mul-chart');

    // 验证语文 12 大专项 targetAction（含 v14 拆字批注 + v15 园地填空 + v16 语文模拟卷 + v17 快乐读书吧名著）
    expect(zhGroup.nodes.map((n) => n.targetAction)).toEqual([
      'tab:chinese',
      'route:chinese-reading-coach',
      'route:chinese-language-drill',
      'route:chinese-essay',
      'route:chinese-classical',
      'route:chinese-word-clinic',
      'route:chinese-sentence-craft',
      'route:chinese-recite',
      'route:chinese-char-annotation',
      'route:chinese-garden-cloze',
      'route:chinese-mock-exam',
      'chinese:classic-books'
    ]);

    // 验证英语 6 格 targetAction 及 v16 提示文案覆盖 48 句原声跟读与易混问句速刷
    expect(enGroup.nodes.every((n) => n.targetAction === 'external:english')).toBe(true);
    expect(enGroup.subtitle).toContain('48 句原声跟读');
    expect(enGroup.subtitle).toContain('易混问句速刷');
  });

  it('部分掌握时正确区分绿/黄/红状态，并正确统计实验室 60% 达标线与 v14 新增模块', () => {
    const state = createEmptyState();
    const now = '2026-12-22T03:00:00.000Z';

    // 四上 U1 全部 3 关完成 -> mastered；四上 U2 完成 1 关 -> learning
    state.completedLevels['pep-g4u-u1-1'] = { completedAt: now, attempts: 1, starsEarned: 2 };
    state.completedLevels['pep-g4u-u1-2'] = { completedAt: now, attempts: 1, starsEarned: 3 };
    state.completedLevels['pep-g4u-u1-3'] = { completedAt: now, attempts: 1, starsEarned: 4 };
    state.completedLevels['pep-g4u-u2-1'] = { completedAt: now, attempts: 1, starsEarned: 2 };

    // 分小桥梁 16 关完成 10 关 (62.5% >= 60%) -> mastered；四下思维模型 15 关完成 3 关 -> learning
    for (let i = 1; i <= 10; i += 1) {
      state.completedLevels[`frac-${i}`] = { completedAt: now, attempts: 1, starsEarned: 2 };
    }
    for (let i = 1; i <= 3; i += 1) {
      state.completedLevels[`think-${i}`] = { completedAt: now, attempts: 1, starsEarned: 2 };
    }

    // 语文拆字批注完成 1 轮 -> learning
    state.chinese.charAnnotationStats = {
      sessions: 1,
      totalAnswered: 8,
      totalCorrect: 7,
      masteredIds: ['ca-1', 'ca-2'],
      lastDate: '2026-12-22'
    };

    const report = buildGrade4Heatmap(state, {
      english: {
        status: 'connected',
        childName: '乐乐',
        masteredLessons: 4,
        totalLessons: 32,
        mastered4A: 4,
        total4A: 16,
        mastered4B: 0,
        total4B: 16,
        dueReviews: 3,
        vocabDueCount: 3,
        weekTasks: 2,
        weekQuizzes: 1,
        readerCompletedCount: 2,
        readerTotalCount: 12,
        activityDates: ['2026-12-22']
      }
    });

    const allNodes = report.subjects.flatMap((s) => s.nodes);
    const byId = (id: string) => allNodes.find((n) => n.id === id)!;

    expect(byId('math-unit-g4u-u1').status).toBe('mastered');
    expect(byId('math-unit-g4u-u2').status).toBe('learning');
    expect(byId('math-unit-g4u-u3').status).toBe('weak');
    expect(byId('math-lab-fraction-decimal').status).toBe('mastered');
    expect(byId('math-lab-thinking-models').status).toBe('learning');
    expect(byId('zh-char-annotation').status).toBe('learning');
    expect(byId('en-textbook-4ab').status).toBe('learning');
    expect(byId('en-vocab-box').status).toBe('learning');
    expect(report.summary.masteredCount).toBe(2);
    expect(report.summary.learningCount).toBeGreaterThan(0);
    expect(report.summary.masteryRate).toBe(Math.round((2 / 44) * 100));
  });

  it('全掌握状态达 100%；若某已通关单元存在未解决 curriculumMistakes，强制降级为黄灯提醒回炉', () => {
    const { state, overview } = createFullMasteredState();

    const fullReport = buildGrade4Heatmap(state, overview);
    expect(fullReport.summary.masteredCount).toBe(44);
    expect(fullReport.summary.learningCount).toBe(0);
    expect(fullReport.summary.weakCount).toBe(0);
    expect(fullReport.summary.masteryRate).toBe(100);

    // 注入一条未解决数学错题
    state.curriculumMistakes = {
      'pep-g4u-u1-2': { count: 2, lastWrongAt: 1700000000000, mastered: false }
    };
    const downgraded = buildGrade4Heatmap(state, overview);
    const u1 = downgraded.subjects[0]!.nodes.find((n) => n.id === 'math-unit-g4u-u1')!;
    expect(u1.status).toBe('learning');
    expect(u1.hasPendingMistake).toBe(true);
    expect(u1.progressText).toContain('待回炉');
    expect(downgraded.summary.masteredCount).toBe(43);
    expect(downgraded.summary.learningCount).toBe(1);

    // 标记错题已掌握后恢复绿灯
    state.curriculumMistakes['pep-g4u-u1-2']!.mastered = true;
    const restored = buildGrade4Heatmap(state, overview);
    const u1Restored = restored.subjects[0]!.nodes.find((n) => n.id === 'math-unit-g4u-u1')!;
    expect(u1Restored.status).toBe('mastered');
    expect(restored.summary.masteryRate).toBe(100);
  });

  it('v16 纸质错题本 pendingUnitIds 反哺热力图：已绿灯单元降黄并提示，清空后自动回绿', () => {
    const { state, overview } = createFullMasteredState();

    // 纸质错题本存在 g4u-u3（角的度量）与 g4d-u1（四则运算）待复习错题
    const withPaperMistakes = buildGrade4Heatmap(state, {
      ...overview,
      math: {
        status: 'connected',
        childName: '乐乐',
        paperCount: 2,
        pendingPapers: 0,
        dueReviews: 2,
        recentActivityDates: ['2026-12-22'],
        topErrorReasons: [],
        pendingUnitIds: ['g4u-u3', 'g4d-u1']
      }
    });

    const u3Node = withPaperMistakes.subjects[0]!.nodes.find((n) => n.id === 'math-unit-g4u-u3')!;
    const d1Node = withPaperMistakes.subjects[0]!.nodes.find((n) => n.id === 'math-unit-g4d-u1')!;
    expect(u3Node.status).toBe('learning');
    expect(u3Node.hasPendingMistake).toBe(true);
    expect(u3Node.tip).toContain('纸质错题本有本单元待复习错题，去错题本掌握后自动回绿');
    expect(d1Node.status).toBe('learning');
    expect(d1Node.hasPendingMistake).toBe(true);
    expect(withPaperMistakes.summary.masteredCount).toBe(42);
    expect(withPaperMistakes.summary.learningCount).toBe(2);

    // 纸质错题本清空掌握后（pendingUnitIds 为空），自动回绿
    const clearedPaper = buildGrade4Heatmap(state, {
      ...overview,
      math: {
        status: 'connected',
        childName: '乐乐',
        paperCount: 2,
        pendingPapers: 0,
        dueReviews: 0,
        recentActivityDates: ['2026-12-22'],
        topErrorReasons: [],
        pendingUnitIds: []
      }
    });
    expect(clearedPaper.subjects[0]!.nodes.find((n) => n.id === 'math-unit-g4u-u3')!.status).toBe('mastered');
    expect(clearedPaper.subjects[0]!.nodes.find((n) => n.id === 'math-unit-g4u-u3')!.hasPendingMistake).toBe(false);
    expect(clearedPaper.summary.masteredCount).toBe(44);
    expect(clearedPaper.summary.masteryRate).toBe(100);
  });
});

describe('v14 A4 薄弱项查漏卷提取（buildGrade4GapSheetItems）', () => {
  it('红灯严格优先于黄灯，且最多精选 12 项，每项含非空自测题卡提示', () => {
    const state = createEmptyState();
    const now = '2026-12-22T03:00:00.000Z';

    // 让 4 个单元变黄灯，其余保持红灯
    state.completedLevels['pep-g4u-u1-1'] = { completedAt: now, attempts: 1, starsEarned: 2 };
    state.completedLevels['pep-g4u-u2-1'] = { completedAt: now, attempts: 1, starsEarned: 2 };
    state.completedLevels['pep-g4u-u3-1'] = { completedAt: now, attempts: 1, starsEarned: 2 };
    state.completedLevels['pep-g4u-u4-1'] = { completedAt: now, attempts: 1, starsEarned: 2 };

    const report = buildGrade4Heatmap(state, null);
    const gapItems = buildGrade4GapSheetItems(report);

    expect(gapItems).toHaveLength(12);
    expect(gapItems.every((i) => i.status === 'weak')).toBe(true);
    for (const item of gapItems) {
      expect(item.focusPrompt.trim().length).toBeGreaterThan(6);
      expect(item.parentCheckTip.trim().length).toBeGreaterThan(4);
    }

    // 混合红黄且总数 <= 12 时，红灯必须全部排在黄灯前面
    const { state: almostFull, overview } = createFullMasteredState();
    delete almostFull.completedLevels['pep-g4u-u1-1']; // 黄灯
    delete almostFull.completedLevels['pep-g4d-u9-1']; // 全部删除 -> 红灯
    delete almostFull.completedLevels['pep-g4d-u9-2'];
    delete almostFull.completedLevels['pep-g4d-u9-3'];
    almostFull.chinese.essayDrafts = []; // 红灯

    const mixedReport = buildGrade4Heatmap(almostFull, overview);
    const mixedGaps = buildGrade4GapSheetItems(mixedReport);
    expect(mixedGaps).toHaveLength(3);
    expect(mixedGaps[0]!.status).toBe('weak');
    expect(mixedGaps[1]!.status).toBe('weak');
    expect(mixedGaps[2]!.status).toBe('learning');
  });
});

describe('v14 跨科「今日 3 分钟消灭 3 道错题」组题器（buildMistakeSprintDeck）', () => {
  it('存在数学错题 + 语文易错词 + 英语到期生词时，优先命中三科真实错题且选项合法无重复', () => {
    const state = createEmptyState();
    state.curriculumMistakes = {
      'pep-g4u-u6-1': { count: 3, lastWrongAt: 1700000100000, mastered: false }
    };
    state.chinese.dictationWrongWords = {
      'g4-rain-alley': ['屋檐', '湿漉漉']
    };

    const deck = buildMistakeSprintDeck(state, {
      english: {
        status: 'connected',
        childName: '乐乐',
        vocabDueCount: 4,
        weakWords: ['weather'],
        dueReviews: 4
      }
    });

    expect(deck.isFreshCheckMode).toBe(false);
    expect(deck.questions).toHaveLength(3);
    expect(deck.questions.every((q) => q.fromRealMistake)).toBe(true);

    const mathQ = deck.questions.find((q) => q.subject === 'math')!;
    const zhQ = deck.questions.find((q) => q.subject === 'chinese')!;
    const enQ = deck.questions.find((q) => q.subject === 'english')!;

    expect(mathQ.mistakeKey).toBe('pep-g4u-u6-1');
    expect(mathQ.sourceLabel).toContain('四上·U6');
    // 顶部 sourceLabel 严禁提前剧透语文/英语答案词，正确答案在选项与解析中验证
    expect(zhQ.sourceLabel).not.toContain('屋檐');
    expect(zhQ.options[zhQ.correctIndex]).toBe('屋檐');
    expect(enQ.sourceLabel).not.toContain('weather');
    expect(enQ.sourceLabel).toContain('英语生词回炉');

    for (const q of deck.questions) {
      expect(q.options.length).toBeGreaterThanOrEqual(3);
      expect(new Set(q.options).size).toBe(q.options.length);
      expect(q.correctIndex).toBeGreaterThanOrEqual(0);
      expect(q.correctIndex).toBeLessThan(q.options.length);
      expect(q.question.trim().length).toBeGreaterThan(5);
      expect(q.hint.trim().length).toBeGreaterThan(4);
      expect(q.explanation.trim().length).toBeGreaterThan(4);
    }
  });

  it('自定义未收录听写词也能安全生成无重复选项的合法题目', () => {
    const state = createEmptyState();
    state.chinese.dictationWrongWords = {
      'custom-1': ['星辰大海']
    };
    const deck = buildMistakeSprintDeck(state, null);
    const zhQ = deck.questions.find((q) => q.subject === 'chinese')!;
    expect(zhQ.fromRealMistake).toBe(true);
    expect(zhQ.options[zhQ.correctIndex]).toBe('星辰大海');
    expect(new Set(zhQ.options).size).toBe(zhQ.options.length);
  });

  it('三科错题本全清空时，自动退化为「防错保鲜 3 题」永不空屏，且覆盖语数外三科', () => {
    const state = createEmptyState();
    const deck = buildMistakeSprintDeck(state, null);

    expect(deck.isFreshCheckMode).toBe(true);
    expect(deck.headline).toContain('错题本已清空');
    expect(deck.questions).toHaveLength(3);
    expect(new Set(deck.questions.map((q) => q.subject))).toEqual(
      new Set(['math', 'chinese', 'english'])
    );
    for (const q of deck.questions) {
      expect(q.fromRealMistake).toBe(false);
      expect(new Set(q.options).size).toBe(q.options.length);
      expect(q.correctIndex).toBeGreaterThanOrEqual(0);
      expect(q.correctIndex).toBeLessThan(q.options.length);
    }
  });

  it('全部 17 个四年级数学同步单元均配有专属错题回炉模板，且每题选项无重复、索引合法', () => {
    const g4UnitIds = CURRICULUM_UNITS.filter((u) => u.grade === 4).map((u) => u.unitId);
    expect(g4UnitIds).toHaveLength(17);

    for (const unitId of g4UnitIds) {
      expect(GRADE4_MATH_SPRINT_UNIT_IDS).toContain(unitId);
      const firstLevel = CURRICULUM_CATALOG.find((c) => c.unitId === unitId)!;
      const state = createEmptyState();
      state.curriculumMistakes = {
        [firstLevel.id]: { count: 1, lastWrongAt: 1700000000000, mastered: false }
      };
      const deck = buildMistakeSprintDeck(state, null);
      const mathQ = deck.questions.find((q) => q.subject === 'math')!;
      expect(mathQ.mistakeKey).toBe(firstLevel.id);
      expect(new Set(mathQ.options).size).toBe(mathQ.options.length);
      expect(mathQ.correctIndex).toBeGreaterThanOrEqual(0);
      expect(mathQ.correctIndex).toBeLessThan(mathQ.options.length);
    }
  });
});

describe('v14 静态安全与全屏规范审计', () => {
  it('MistakeSprintPage.vue 与 Grade4HeatmapSection.vue 均 0 <dialog>、0 v-html、0 innerHTML、0 confirm/prompt', () => {
    const sprintPath = resolve(__dirname, '../components/MistakeSprintPage.vue');
    const heatmapPath = resolve(__dirname, '../components/Grade4HeatmapSection.vue');

    const sprintSrc = readFileSync(sprintPath, 'utf-8');
    const heatmapSrc = readFileSync(heatmapPath, 'utf-8');

    for (const [name, src] of [
      ['MistakeSprintPage.vue', sprintSrc],
      ['Grade4HeatmapSection.vue', heatmapSrc]
    ] as const) {
      expect(src, `${name} 严禁使用 <dialog>`).not.toMatch(/<dialog\b/i);
      expect(src, `${name} 严禁使用 v-html`).not.toContain('v-html');
      expect(src, `${name} 严禁使用 innerHTML`).not.toContain('innerHTML');
      expect(src, `${name} 严禁使用 window.confirm`).not.toContain('window.confirm');
      expect(src, `${name} 严禁使用 confirm()`).not.toMatch(/\bconfirm\s*\(/);
      expect(src, `${name} 严禁使用 window.prompt`).not.toContain('window.prompt');
      expect(src, `${name} 严禁使用 prompt()`).not.toMatch(/\bprompt\s*\(/);
      expect(src, `${name} 必须适配 body.eye-care 护眼暖纸双主题`).toContain('body.eye-care');
    }

    expect(sprintSrc).toContain('<section class="v14-sprint-page"');
    expect(sprintSrc).toMatch(/<h1\b/);
    expect(sprintSrc).toContain('返回首页');

    expect(heatmapSrc).toContain('<Teleport to="body">');
    expect(heatmapSrc).toContain('@media print');
    expect(heatmapSrc).toContain('window.print');
  });
});
