import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildExamSprintHandcard,
  buildExamSprintSchedule,
  computeExamSprintCountdown
} from '../engine/examSprintEngine';
import {
  buildTodayFirstStep,
  getRecommendedMathLevel,
  resolveExamSprintHomeSummary
} from '../engine/portalInsights';
import { getCatalogForGrade } from './levelsCatalog';
import { getCurriculumCatalogForGrade } from './curriculumCatalog';
import {
  WEEKLY_TASK_CATALOG,
  createWeeklyPlanFromTemplate,
  mapCrossAppCodeToWeeklyTaskCodes
} from './weeklyPlanTemplates';
import {
  addChineseDictationWrongWords,
  applyPortalCloudState,
  cancelWishRedemption,
  createDefaultState,
  createDefaultWishRewards,
  exportStateJson,
  getAvailableHonorStars,
  importStateJson,
  markChineseClassicalCompleted,
  markWeeklyPlanTaskDoneIdempotent,
  recordChineseWordClinicSession,
  recordCurriculumMistake,
  recordLevelCompletion,
  redeemWishRequest,
  requestWishRedemption,
  toggleExamSprintDay,
  toPortalCloudState,
  updateExamSprint,
  updateWeeklyPlan,
  updateWishRewards
} from '../store/progressStore';

function createMemoryStorage(initial: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, val: string) => {
      map.set(key, val);
    },
    removeItem: (key: string) => {
      map.delete(key);
    }
  };
}

describe('v12 Portal Integration: examSprintEngine', () => {
  it('computes countdown phases accurately for 5 days left, exam day, expired, and > 7 days', () => {
    const active5 = computeExamSprintCountdown('2026-06-25', '四下期末冲刺', '2026-06-20');
    expect(active5.valid).toBe(true);
    expect(active5.daysLeft).toBe(5);
    expect(active5.phase).toBe('active');
    expect(active5.inSprintWindow).toBe(true);
    expect(active5.activeDayIndex).toBe(3);

    const examDay = computeExamSprintCountdown('2026-06-25', '四下期末冲刺', '2026-06-25');
    expect(examDay.daysLeft).toBe(0);
    expect(examDay.phase).toBe('exam-day');
    expect(examDay.inSprintWindow).toBe(true);
    expect(examDay.activeDayIndex).toBe(7);

    const expired = computeExamSprintCountdown('2026-06-20', '四下期末冲刺', '2026-06-25');
    expect(expired.daysLeft).toBe(-5);
    expect(expired.phase).toBe('expired');
    expect(expired.inSprintWindow).toBe(false);
    expect(expired.activeDayIndex).toBeNull();

    const upcoming = computeExamSprintCountdown('2026-07-05', '四下期末冲刺', '2026-06-20');
    expect(upcoming.daysLeft).toBe(15);
    expect(upcoming.phase).toBe('upcoming');
    expect(upcoming.inSprintWindow).toBe(false);
    expect(upcoming.activeDayIndex).toBeNull();
  });

  it('generates 7-day sprint schedule respecting focusSubjects and completedDays', () => {
    const sprint = {
      enabled: true,
      examTitle: '数学+语文冲刺',
      examDate: '2026-06-25',
      focusSubjects: ['math', 'chinese'],
      completedDays: [1, 2],
      updatedAt: '2026-06-20T00:00:00.000Z'
    };
    const days = buildExamSprintSchedule(sprint, '2026-06-20');
    expect(days).toHaveLength(7);
    expect(days[0]!.done).toBe(true);
    expect(days[1]!.done).toBe(true);
    expect(days[2]!.isRecommendedToday).toBe(true);
    // Day 5 originally focuses on English; with math+chinese filter it must still provide fallback non-empty tasks
    expect(days[4]!.tasks.length).toBeGreaterThan(0);
    for (const day of days) {
      expect(day.tasks.every((t) => t.subject !== 'english')).toBe(true);
    }
  });

  it('builds A4 3-subject handcard safely with cross-app vocab and malformed storage fallback', () => {
    let state = createDefaultState();
    state.childName = '小米';
    state = recordCurriculumMistake(state, 'pep-g4d-u3-1', 1_700_000_000_000);
    state.mathMockExams = [
      {
        id: 'mock-1',
        grade: 4,
        term: 'final',
        score: 86,
        total: 100,
        durationSec: 900,
        completedAt: '2026-06-19T10:00:00.000Z',
        weakTags: ['乘法分配律', '小数加减']
      }
    ];
    state = addChineseDictationWrongWords(state, 'word-clinic', ['勉强', '辨别', '干燥']);
    state = markChineseClassicalCompleted(state, 'cls-01', '2026-06-19');
    state = updateExamSprint(state, {
      enabled: true,
      examTitle: '四下期末冲刺',
      examDate: '2026-06-25',
      focusSubjects: ['math', 'chinese', 'english'],
      completedDays: [1]
    });

    const storage = createMemoryStorage({
      'star-os:english-vocab:c1': JSON.stringify([
        { en: 'weather', zh: '天气' },
        { en: 'breakfast', zh: '早餐' }
      ])
    });

    const card = buildExamSprintHandcard(state, {
      childId: 'c1',
      storage,
      todayKey: '2026-06-20'
    });
    expect(card.childName).toBe('小米');
    expect(card.daysLeft).toBe(5);
    expect(card.mathMistakes.length).toBe(1);
    expect(card.mathWeakTags).toContain('乘法分配律');
    expect(card.chineseWrongWords).toEqual(['勉强', '辨别', '干燥']);
    expect(card.classicalReminders.some((c) => c.title === '《司马光》' && c.mastered)).toBe(true);
    expect(card.englishVocabItems).toEqual([
      { en: 'weather', zh: '天气' },
      { en: 'breakfast', zh: '早餐' }
    ]);

    // Corrupted JSON in storage must never throw
    const badStorage = createMemoryStorage({
      'star-os:english-vocab:c1': '{broken-json'
    });
    const safeCard = buildExamSprintHandcard(state, {
      childId: 'c1',
      storage: badStorage,
      todayKey: '2026-06-20'
    });
    expect(safeCard.englishVocabItems).toEqual([]);
    expect(safeCard.englishPatterns.length).toBeGreaterThan(0);

    // Gentle linkage in portalInsights
    const summary = resolveExamSprintHomeSummary(state.examSprint, '2026-06-20');
    expect(summary?.visible).toBe(true);
    const firstStep = buildTodayFirstStep({
      grade: 4,
      completedLevels: {},
      completedStoryIds: [],
      readingDates: [],
      dueMathReviews: 0,
      mathMistakesHref: '/math-paper/',
      examSprint: state.examSprint,
      todayKey: '2026-06-20'
    });
    expect(firstStep.detail).toContain('四下期末冲刺');
    expect(firstStep.detail).toContain('5 天');
  });
});

describe('v12 Portal Integration: wishRewards lifecycle & anti-overdraft', () => {
  it('follows request (no star deduction) -> redeem (deducts available only, blocks overdraft) -> cancel (no deduction)', () => {
    let state = createDefaultState();
    state.totalStars = 30;
    const defaults = createDefaultWishRewards(true);
    state = updateWishRewards(state, defaults);

    expect(state.wishRewards?.wishes).toHaveLength(5);
    expect(getAvailableHonorStars(state)).toBe(30);

    // 1. Child submits two pending requests (25★ movie & 20★ dinner) — NEITHER deducts stars yet
    state = requestWishRedemption(state, 'wish-movie', '2026-06-20T09:00:00.000Z');
    // Duplicate pending request for the same wishId MUST be ignored (returns exact same state reference)
    const dupMovieReq = requestWishRedemption(state, 'wish-movie', '2026-06-20T09:01:00.000Z');
    expect(dupMovieReq).toBe(state);
    expect(dupMovieReq.wishRewards?.redemptions).toHaveLength(1);

    state = requestWishRedemption(state, 'wish-dinner', '2026-06-20T09:05:00.000Z');
    expect(state.totalStars).toBe(30);
    expect(state.alpacaRoom?.spentStars ?? 0).toBe(0);
    expect(getAvailableHonorStars(state)).toBe(30);
    expect(state.wishRewards?.redemptions).toHaveLength(2);
    expect(state.wishRewards?.redemptions.every((r) => r.status === 'pending')).toBe(true);

    const movieReq = state.wishRewards!.redemptions.find((r) => r.wishId === 'wish-movie')!;
    const dinnerReq = state.wishRewards!.redemptions.find((r) => r.wishId === 'wish-dinner')!;

    // 2. Parent redeems movie (25★) -> succeeds, spentStars=25, available=5, lifetime totalStars STILL 30!
    state = redeemWishRequest(state, movieReq.id, '2026-06-20T10:00:00.000Z');
    expect(state.totalStars).toBe(30);
    expect(state.alpacaRoom?.spentStars).toBe(25);
    expect(getAvailableHonorStars(state)).toBe(5);
    expect(
      state.wishRewards?.redemptions.find((r) => r.id === movieReq.id)
    ).toMatchObject({
      status: 'redeemed',
      redeemedAt: '2026-06-20T10:00:00.000Z'
    });

    // 3. Attempting to redeem dinner (20★) with only 5★ left MUST be blocked (anti-overdraft)
    const blocked = redeemWishRequest(state, dinnerReq.id, '2026-06-20T10:05:00.000Z');
    expect(blocked).toBe(state);
    expect(blocked.alpacaRoom?.spentStars).toBe(25);
    expect(
      blocked.wishRewards?.redemptions.find((r) => r.id === dinnerReq.id)?.status
    ).toBe('pending');

    // 4. Cancelling dinner request sets status='cancelled' and does NOT deduct stars
    state = cancelWishRedemption(state, dinnerReq.id, '2026-06-20T10:10:00.000Z');
    expect(state.alpacaRoom?.spentStars).toBe(25);
    expect(state.totalStars).toBe(30);
    expect(
      state.wishRewards?.redemptions.find((r) => r.id === dinnerReq.id)?.status
    ).toBe('cancelled');
  });

  it('round-trips examSprint, wishRewards, classicalIds, and wordClinicStats through cloud and JSON backup', () => {
    let state = createDefaultState();
    state.totalStars = 60;
    state = updateExamSprint(state, {
      enabled: true,
      examTitle: '五上期中冲刺',
      examDate: '2026-11-10',
      focusSubjects: ['math', 'english'],
      completedDays: [1]
    });
    state = toggleExamSprintDay(state, 3);
    state = updateWishRewards(state, createDefaultWishRewards(true));
    state = requestWishRedemption(state, 'wish-chore', '2026-11-05T10:00:00.000Z');
    const reqId = state.wishRewards!.redemptions[0]!.id;
    state = redeemWishRequest(state, reqId, '2026-11-05T11:00:00.000Z');
    state = markChineseClassicalCompleted(state, 'cls-03', '2026-11-05');
    state = recordChineseWordClinicSession(state, {
      correct: 7,
      total: 8,
      date: '2026-11-05'
    });

    const cloud = toPortalCloudState(state);
    expect(cloud.examSprint?.completedDays).toEqual([1, 3]);
    expect(cloud.wishRewards?.redemptions[0]?.status).toBe('redeemed');
    expect(cloud.chinese.classicalIds).toEqual(['cls-03']);
    expect(cloud.chinese.wordClinicStats).toEqual({
      totalCorrect: 7,
      totalAnswered: 8,
      sessions: 1,
      lastDate: '2026-11-05'
    });

    const restoredFromCloud = applyPortalCloudState(createDefaultState(), cloud, '小满');
    expect(restoredFromCloud.examSprint).toEqual(cloud.examSprint);
    expect(restoredFromCloud.wishRewards).toEqual(cloud.wishRewards);
    expect(restoredFromCloud.chinese.classicalIds).toEqual(['cls-03']);
    expect(restoredFromCloud.chinese.wordClinicStats).toEqual(cloud.chinese.wordClinicStats);

    const backupRes = importStateJson(exportStateJson(state));
    expect(backupRes.ok).toBe(true);
    if (backupRes.ok) {
      expect(backupRes.state.examSprint?.examTitle).toBe('五上期中冲刺');
      expect(backupRes.state.wishRewards?.redemptions[0]?.status).toBe('redeemed');
      expect(backupRes.state.chinese.classicalIds).toEqual(['cls-03']);
      expect(backupRes.state.chinese.wordClinicStats?.totalCorrect).toBe(7);
    }
  });
});

describe('v12 Portal Integration: cross-app auto-checkin idempotency & non-pollution of 76 core levels', () => {
  it('maps cross-app task codes and merges into weeklyPlan idempotently without unchecking', () => {
    expect(mapCrossAppCodeToWeeklyTaskCodes('math-paper')).toEqual(['math-mistakes']);
    expect(mapCrossAppCodeToWeeklyTaskCodes('english-read')).toEqual(['english-lesson']);
    expect(mapCrossAppCodeToWeeklyTaskCodes('english-radio')).toEqual(['english-lesson']);
    expect(mapCrossAppCodeToWeeklyTaskCodes('english-writing')).toEqual(['english-writing']);
    expect(mapCrossAppCodeToWeeklyTaskCodes('english-vocab')).toEqual(['english-vocab']);

    // Ensure all 5 new v12 tasks exist in WEEKLY_TASK_CATALOG
    const catalogCodes = new Set(WEEKLY_TASK_CATALOG.map((t) => t.code));
    for (const code of [
      'english-writing',
      'math-equation',
      'math-smart-calc',
      'chinese-classical',
      'chinese-word-clinic'
    ]) {
      expect(catalogCodes.has(code)).toBe(true);
    }

    let state = createDefaultState();
    state = updateWeeklyPlan(state, createWeeklyPlanFromTemplate('g4-sprint', true));

    const once = markWeeklyPlanTaskDoneIdempotent(state, '2026-12-17', 'english-vocab');
    expect(once.weeklyPlan?.completedByDate?.['2026-12-17']).toEqual(['english-vocab']);

    // Calling a second time MUST NOT uncheck it and MUST return exact same reference
    const twice = markWeeklyPlanTaskDoneIdempotent(once, '2026-12-17', 'english-vocab');
    expect(twice).toBe(once);
    expect(twice.weeklyPlan?.completedByDate?.['2026-12-17']).toEqual(['english-vocab']);
  });

  it('never allows eq-* or calc-* (or tape-/dec-/area-) levels to pollute core 76-level math totalDone', () => {
    let state = createDefaultState();
    state = recordLevelCompletion(state, 'eq-bal-1', 2, '2026-12-17');
    state = recordLevelCompletion(state, 'eq-one-2', 2, '2026-12-17');
    state = recordLevelCompletion(state, 'calc-fr-1', 2, '2026-12-17');
    state = recordLevelCompletion(state, 'calc-dist-3', 2, '2026-12-17');
    state = recordLevelCompletion(state, 'tape-hc-1', 2, '2026-12-17');
    state = recordLevelCompletion(state, 'dec-add-1', 2, '2026-12-17');
    state = recordLevelCompletion(state, 'area-para-1', 2, '2026-12-17');

    // Only core workshop / curriculum IDs may count toward totalDone
    const coreMathIds = new Set<string>(
      ([4, 5, 6] as const).flatMap((g) => [
        ...getCurriculumCatalogForGrade(g).map((l) => l.id),
        ...getCatalogForGrade('balance', g).map((l) => l.id),
        ...getCatalogForGrade('potion', g).map((l) => l.id),
        ...getCatalogForGrade('geometry', g).map((l) => l.id),
        ...getCatalogForGrade('logic', g).map((l) => l.id)
      ])
    );

    const coreDone = Object.keys(state.completedLevels).filter(
      (id) =>
        !id.startsWith('tape-') &&
        !id.startsWith('dec-') &&
        !id.startsWith('area-') &&
        !id.startsWith('eq-') &&
        !id.startsWith('calc-') &&
        coreMathIds.has(id)
    ).length;
    expect(coreDone).toBe(0);

    const rec = getRecommendedMathLevel(4, state.completedLevels);
    expect(rec.gradeDone).toBe(0);

    // Completing 1 real core level increments coreDone to exactly 1
    state = recordLevelCompletion(state, 'bal-g4-1', 3, '2026-12-17');
    const coreDoneAfter = Object.keys(state.completedLevels).filter(
      (id) =>
        !id.startsWith('tape-') &&
        !id.startsWith('dec-') &&
        !id.startsWith('area-') &&
        !id.startsWith('eq-') &&
        !id.startsWith('calc-') &&
        coreMathIds.has(id)
    ).length;
    expect(coreDoneAfter).toBe(1);
    expect(getRecommendedMathLevel(4, state.completedLevels).gradeDone).toBe(1);
  });

  it('passes static security red-lines in newly created v12 Stage 3 Vue components', () => {
    const files = [
      resolve(__dirname, '../components/ExamSprintModal.vue'),
      resolve(__dirname, '../components/WishRewardsModal.vue'),
      resolve(__dirname, '../engine/examSprintEngine.ts')
    ];
    for (const file of files) {
      const src = readFileSync(file, 'utf8');
      expect(src).not.toMatch(/v-html|innerHTML|window\.confirm|window\.prompt/);
    }
  });
});
