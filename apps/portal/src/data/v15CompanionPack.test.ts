import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { getBeijingDateKey } from '../../../../packages/shared/src/focusTimer';
import type { StarIslandState } from '../types/game';
import { getCatalogStoriesForGrade } from './chineseCatalog';
import { CURRICULUM_CATALOG } from './curriculumCatalog';
import {
  buildGuidedCompanionPlan,
  buildWeekendReviewPack,
  GUIDED_ENGLISH_BANK,
  GUIDED_MATH_BANK,
  type WeekendPackSize,
  type WeekendPackTerm
} from '../utils/guidedCompanion';
import type { CrossSubjectOverview } from '../utils/grade4Heatmap';

function stripPunctuation(text: string): string {
  return text.replace(/[，。！？、；：“”‘’《》—…\s?!.,'"]/g, '').toLowerCase();
}

function createEmptyState(): StarIslandState {
  return {
    version: 1,
    childName: '乐乐',
    currentGrade: 4,
    totalStars: 0,
    completedLevels: {},
    curriculumMistakes: {},
    mistakeClearDates: [],
    guidedSessionDates: [],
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
  crossSubject: CrossSubjectOverview;
} {
  const state = createEmptyState();
  const now = '2026-12-22T03:00:00.000Z';

  for (const entry of CURRICULUM_CATALOG) {
    if (entry.grade === 4) {
      state.completedLevels[entry.id] = {
        completedAt: now,
        attempts: 1,
        starsEarned: entry.stars
      };
    }
  }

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
      state.completedLevels[`${prefix}${i}`] = {
        completedAt: now,
        attempts: 1,
        starsEarned: 2
      };
    }
  }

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
      id: 'cme-full-1',
      term: '4u',
      score: 90,
      total: 100,
      durationSec: 720,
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

  const crossSubject: CrossSubjectOverview = {
    english: {
      status: 'connected',
      mastered4A: 14,
      total4A: 16,
      mastered4B: 14,
      total4B: 16,
      masteredLessons: 28,
      totalLessons: 32,
      vocabDueCount: 0,
      vocabMasteredCount: 180,
      phonicsDoneCount: 8,
      grammarDoneCount: 8,
      readerCompletedCount: 8,
      readerTotalCount: 12,
      listeningMockCount: 6,
      weekTasks: 5,
      weekQuizzes: 4,
      activityDates: ['2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22']
    }
  };

  return { state, crossSubject };
}

describe('v15 Stage 2D：今日 15 分钟自动串场陪学流 + 周末三科合一 A4 复习大礼包', () => {
  it('内置数学与英语题库防剧透、无重复选项且 correctIndex 严格均衡分布', () => {
    const mathCounts = [0, 0, 0, 0];
    for (const item of GUIDED_MATH_BANK) {
      expect(item.options).toHaveLength(4);
      expect(new Set(item.options).size, `${item.id} 选项不能重复`).toBe(4);
      expect(item.correctIndex).toBeGreaterThanOrEqual(0);
      expect(item.correctIndex).toBeLessThanOrEqual(3);
      mathCounts[item.correctIndex]! += 1;

      const ansCore = stripPunctuation(item.options[item.correctIndex]);
      if (ansCore.length >= 2) {
        expect(stripPunctuation(item.sourceLabel).includes(ansCore), `${item.id} sourceLabel 剧透`).toBe(false);
        expect(stripPunctuation(item.hint).includes(ansCore), `${item.id} hint 剧透`).toBe(false);
      }
    }
    expect(mathCounts).toEqual([4, 4, 4, 4]);

    const enCounts = [0, 0, 0, 0];
    for (const item of GUIDED_ENGLISH_BANK) {
      expect(item.options).toHaveLength(4);
      expect(new Set(item.options).size, `${item.id} 选项不能重复`).toBe(4);
      expect(item.correctIndex).toBeGreaterThanOrEqual(0);
      expect(item.correctIndex).toBeLessThanOrEqual(3);
      enCounts[item.correctIndex]! += 1;

      const ansCore = stripPunctuation(item.options[item.correctIndex]);
      if (ansCore.length >= 2) {
        expect(stripPunctuation(item.sourceLabel).includes(ansCore), `${item.id} sourceLabel 剧透`).toBe(false);
        expect(stripPunctuation(item.hint).includes(ansCore), `${item.id} hint 剧透`).toBe(false);
      }
    }
    expect(enCounts).toEqual([3, 3, 3, 3]);
  });

  it('buildGuidedCompanionPlan 在空状态、薄弱错题状态与全掌握状态下均产出 4 站 14 题且防剧透', () => {
    // 1. 空状态优雅降级
    const emptyState = createEmptyState();
    const emptyPlan = buildGuidedCompanionPlan(emptyState, null);
    expect(emptyPlan.estimatedMinutes).toBe(15);
    expect(emptyPlan.totalQuestions).toBe(14);
    expect(emptyPlan.todayAlreadyDone).toBe(false);
    expect(emptyPlan.stations).toHaveLength(4);
    expect(emptyPlan.stations.map((s) => s.questions.length)).toEqual([3, 4, 4, 3]);
    expect(emptyPlan.stations.reduce((acc, s) => acc + s.estimatedMinutes, 0)).toBe(15);
    expect(emptyPlan.focusSummary.length).toBeGreaterThan(10);

    // 2. 带真实错题、薄弱单元和今日已打卡标记
    const weakState = createEmptyState();
    weakState.guidedSessionDates = [getBeijingDateKey()];
    weakState.curriculumMistakes = {
      'pep-g4d-u9-1': { count: 3, lastWrongAt: Date.now(), mastered: false }
    };
    weakState.chinese.dictationWrongWords = {
      'g4-guanchao': ['笼罩', '人声鼎沸']
    };
    weakState.chinese.gardenClozeStats = {
      totalCorrect: 2,
      totalAnswered: 2,
      sessions: 1,
      masteredIds: ['gc-4u-01', 'gc-4d-01'],
      lastDate: getBeijingDateKey()
    };
    const weakCross: CrossSubjectOverview = {
      english: {
        status: 'connected',
        vocabDueCount: 4,
        weakWords: ['library', 'weather']
      }
    };

    const weakPlan = buildGuidedCompanionPlan(weakState, weakCross);
    expect(weakPlan.todayAlreadyDone).toBe(true);
    expect(weakPlan.stations.map((s) => s.questions.length)).toEqual([3, 4, 4, 3]);
    // 第 1 站优先命中真实错题
    expect(weakPlan.stations[0].questions.some((q) => q.fromRealMistake)).toBe(true);
    expect(weakPlan.stations[0].questions.some((q) => q.mistakeKey === 'pep-g4d-u9-1')).toBe(true);
    // 第 3 站优先避开已掌握的 gc-4u-01 / gc-4d-01
    for (const q of weakPlan.stations[2].questions) {
      expect(q.gardenId).toBeTruthy();
      expect(['gc-4u-01', 'gc-4d-01']).not.toContain(q.gardenId);
    }

    // 3. 全掌握状态保鲜串场
    const { state: fullState, crossSubject: fullCross } = createFullMasteredState();
    const fullPlan = buildGuidedCompanionPlan(fullState, fullCross);
    expect(fullPlan.stations.map((s) => s.questions.length)).toEqual([3, 4, 4, 3]);
    expect(fullPlan.focusSummary).toContain('绿灯');

    // 4. 对所有生成题目统一做防剧透和选项无重复检查
    for (const plan of [emptyPlan, weakPlan, fullPlan]) {
      const allQuestions = plan.stations.flatMap((s) => s.questions);
      expect(allQuestions).toHaveLength(14);
      for (const q of allQuestions) {
        expect(q.options).toHaveLength(4);
        expect(new Set(q.options).size, `${q.id} 选项不能重复`).toBe(4);
        expect(q.correctIndex).toBeGreaterThanOrEqual(0);
        expect(q.correctIndex).toBeLessThanOrEqual(3);
        const answer = q.options[q.correctIndex];
        const answerCore = stripPunctuation(answer);
        if (answerCore.length >= 2) {
          expect(
            stripPunctuation(q.sourceLabel).includes(answerCore),
            `${q.id} sourceLabel 不得剧透正确答案`
          ).toBe(false);
          expect(
            stripPunctuation(q.hint).includes(answerCore),
            `${q.id} hint 不得剧透正确答案`
          ).toBe(false);
        }
      }
    }
  });

  it('buildWeekendReviewPack 覆盖 4u/4d/both × light/standard 全 6 种组合，题数精确且标答非空', () => {
    const terms: WeekendPackTerm[] = ['4u', '4d', 'both'];
    const sizes: WeekendPackSize[] = ['light', 'standard'];
    const state = createEmptyState();
    state.curriculumMistakes = {
      'pep-g4u-u6-1': { count: 2, lastWrongAt: Date.now(), mastered: false }
    };

    for (const term of terms) {
      for (const size of sizes) {
        const expectedPerSubject = size === 'light' ? 6 : 10;
        const pack = buildWeekendReviewPack({
          term,
          size,
          childName: '小明',
          state,
          seed: 0
        });

        expect(pack.childName).toBe('小明');
        expect(pack.estimatedMinutes).toBe(size === 'light' ? 20 : 35);
        expect(pack.totalCount).toBe(expectedPerSubject * 3);
        expect(pack.packTitle.length).toBeGreaterThan(8);
        expect(pack.parentCheckTips.length).toBeGreaterThanOrEqual(3);
        expect(pack.weakFocusUnits.length).toBeGreaterThan(0);

        // 数学篇
        expect(pack.mathSection.totalCount).toBe(expectedPerSubject);
        expect(pack.mathSection.items).toHaveLength(expectedPerSubject);
        for (const m of pack.mathSection.items) {
          expect(m.question.trim().length).toBeGreaterThan(5);
          expect(m.answer.trim().length).toBeGreaterThan(0);
          expect(m.keyStep.trim().length).toBeGreaterThan(5);
          if (term !== 'both') expect(m.term).toBe(term);
        }

        // 语文篇
        expect(pack.chineseSection.totalCount).toBe(expectedPerSubject);
        expect(
          pack.chineseSection.clozeItems.length + pack.chineseSection.dictationItems.length
        ).toBe(expectedPerSubject);
        for (const c of pack.chineseSection.clozeItems) {
          expect(c.sentenceWithBlank.includes('______')).toBe(true);
          expect(c.answerText.trim().length).toBeGreaterThan(0);
          expect(c.answerHighlight.trim().length).toBeGreaterThan(0);
          expect(c.errorTraps.trim().length).toBeGreaterThan(5);
          if (term !== 'both') expect(c.term).toBe(term);
        }
        for (const d of pack.chineseSection.dictationItems) {
          expect(d.pinyin.trim().length).toBeGreaterThan(0);
          expect(d.word.trim().length).toBeGreaterThan(0);
          expect(d.trapNote.trim().length).toBeGreaterThan(5);
          if (term !== 'both') expect(d.term).toBe(term);
        }

        // 英语篇
        expect(pack.englishSection.totalCount).toBe(expectedPerSubject);
        expect(
          pack.englishSection.vocabItems.length +
            pack.englishSection.choiceItems.length +
            pack.englishSection.reorderItems.length
        ).toBe(expectedPerSubject);
        for (const v of pack.englishSection.vocabItems) {
          expect(v.chineseMeaning.trim().length).toBeGreaterThan(0);
          expect(v.answer.trim().length).toBeGreaterThan(0);
          if (term !== 'both') expect(v.term).toBe(term);
        }
        for (const ch of pack.englishSection.choiceItems) {
          expect(ch.options).toHaveLength(3);
          expect(['A', 'B', 'C']).toContain(ch.answerLetter);
          expect(ch.answerText.trim().length).toBeGreaterThan(0);
          expect(ch.translation.trim().length).toBeGreaterThan(0);
          if (term !== 'both') expect(ch.term).toBe(term);
        }
        for (const re of pack.englishSection.reorderItems) {
          expect(re.scrambledWords.trim().length).toBeGreaterThan(0);
          expect(re.answer.trim().length).toBeGreaterThan(0);
          expect(re.chineseMeaning.trim().length).toBeGreaterThan(0);
          if (term !== 'both') expect(re.term).toBe(term);
        }
      }
    }

    // 换一组题（seed 切换）能改变抽题顺序
    const packA = buildWeekendReviewPack({ term: 'both', size: 'light', seed: 0 });
    const packB = buildWeekendReviewPack({ term: 'both', size: 'light', seed: 2 });
    expect(packA.mathSection.items.map((i) => i.id)).not.toEqual(
      packB.mathSection.items.map((i) => i.id)
    );
  });

  it('静态源码安全检查：两组件零禁用元素/API，且具备打印 Teleport 守卫与定时器卸载清理', () => {
    const companionSrc = readFileSync(
      resolve(__dirname, '../components/GuidedCompanionPage.vue'),
      'utf8'
    );
    const weekendSrc = readFileSync(
      resolve(__dirname, '../components/WeekendPackPage.vue'),
      'utf8'
    );
    const cssSrc = readFileSync(
      resolve(__dirname, '../styles/companion-v15.css'),
      'utf8'
    );

    const forbiddenPatterns = [
      /<dialog\b/i,
      /<input\b/i,
      /<textarea\b/i,
      /\bv-html\b/,
      /\binnerHTML\b/,
      /\bwindow\.confirm\b/,
      /\bwindow\.prompt\b/
    ];

    for (const pattern of forbiddenPatterns) {
      expect(pattern.test(companionSrc), `GuidedCompanionPage.vue 禁止匹配 ${pattern}`).toBe(false);
      expect(pattern.test(weekendSrc), `WeekendPackPage.vue 禁止匹配 ${pattern}`).toBe(false);
    }

    // GuidedCompanionPage.vue 定时器清理检查
    expect(companionSrc).toContain('onBeforeUnmount');
    expect(companionSrc).toContain('clearInterval');

    // WeekendPackPage.vue 安全 Teleport 打印生命周期守卫检查
    expect(weekendSrc).toContain('<Teleport to="body">');
    expect(weekendSrc).toContain('isUnmounted');
    expect(weekendSrc).toContain('afterprint');
    expect(weekendSrc).toContain("window.addEventListener('focus'");
    expect(weekendSrc).toContain("window.matchMedia('print')");
    expect(weekendSrc).toContain('60_000');
    expect(weekendSrc).toContain('try {');
    expect(weekendSrc).toContain('window.print()');
    expect(weekendSrc).toContain('catch');

    // CSS 包含护眼主题与分页打印规则
    expect(cssSrc).toContain('body.eye-care');
    expect(cssSrc).toContain('@media print');
    expect(cssSrc).toContain('break-before: page');
  });
});
