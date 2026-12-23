import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { getCatalogForGrade } from './levelsCatalog';
import { getCurriculumCatalogForGrade } from './curriculumCatalog';
import { getRecommendedMathLevel } from '../engine/portalInsights';
import {
  applyPortalCloudState,
  createDefaultState,
  exportStateJson,
  importStateJson,
  markCultureCardCompleted,
  mergeStudyMinutesByDate,
  recordChineseReciteReview,
  recordChineseSentenceCraftSession,
  recordLevelCompletion,
  toPortalCloudState
} from '../store/progressStore';
import {
  MAX_RECENT_ACTIVITIES,
  RECENT_ACTIVITIES_KEY_PREFIX,
  clearRecentActivitiesStorage,
  readRecentActivities,
  recordRecentActivity
} from '../utils/recentActivities';
import { WEEKLY_TASK_CATALOG } from './weeklyPlanTemplates';
import {
  chineseToolToRouteName,
  parsePortalLocationFromHash,
  serializePortalLocationToHash,
  type ChineseWorkshopTool
} from '../utils/portalRouter';

function createMemoryStorage(initial: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    map,
    get length() {
      return map.size;
    },
    key: (index: number) => [...map.keys()][index] ?? null,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    removeItem: (key: string) => {
      map.delete(key);
    }
  };
}

describe('v13 Portal Integration: store actions & cloud/backup round-trip', () => {
  it('merges studyMinutesByDate with Math.max, caps to 14 latest days, clamps 0..480, and returns same ref on no-op', () => {
    let state = createDefaultState();

    // Feed 16 days to verify 14-day cap and clamping
    const incoming16: Record<string, number> = {};
    for (let d = 1; d <= 16; d += 1) {
      const dd = String(d).padStart(2, '0');
      incoming16[`2026-12-${dd}`] = d * 10;
    }
    incoming16['2026-12-16'] = 999; // should clamp to 480
    incoming16['invalid-date'] = 30; // should ignore

    state = mergeStudyMinutesByDate(state, incoming16);
    expect(Object.keys(state.studyMinutesByDate ?? {})).toHaveLength(14);
    expect(state.studyMinutesByDate?.['2026-12-16']).toBe(480);
    expect(state.studyMinutesByDate?.['2026-12-03']).toBe(30);
    expect(state.studyMinutesByDate?.['2026-12-01']).toBeUndefined();
    expect(state.studyMinutesByDate?.['2026-12-02']).toBeUndefined();

    // Merging smaller or equal values returns exact same reference (zero dirty sync churn)
    const noop = mergeStudyMinutesByDate(state, { '2026-12-15': 100 });
    expect(noop).toBe(state);

    // Merging larger value updates via Math.max
    const bumped = mergeStudyMinutesByDate(state, { '2026-12-15': 210 });
    expect(bumped).not.toBe(state);
    expect(bumped.studyMinutesByDate?.['2026-12-15']).toBe(210);
  });

  it('handles markCultureCardCompleted, recordChineseSentenceCraftSession, and recordChineseReciteReview with star rules', () => {
    let state = createDefaultState();

    // 1. Culture card: first pass awards +2★, repeat awards 0★
    state = markCultureCardCompleted(state, 'cul-geo-01', '2026-12-20');
    expect(state.cultureCardIds).toEqual(['cul-geo-01']);
    expect(state.totalStars).toBe(2);
    expect(state.dailyPlayDates).toContain('2026-12-20');

    state = markCultureCardCompleted(state, 'cul-geo-01', '2026-12-20');
    expect(state.cultureCardIds).toEqual(['cul-geo-01']);
    expect(state.totalStars).toBe(2);

    // 2. Sentence craft: >= 50% awards +1★, < 50% awards 0★
    state = recordChineseSentenceCraftSession(state, 5, 8, '2026-12-20');
    expect(state.totalStars).toBe(3);
    expect(state.chinese.sentenceCraftStats).toEqual({
      totalCorrect: 5,
      totalAnswered: 8,
      sessions: 1,
      lastDate: '2026-12-20'
    });

    state = recordChineseSentenceCraftSession(state, 3, 8, '2026-12-21');
    expect(state.totalStars).toBe(3); // 3/8 < 50% -> +0★
    expect(state.chinese.sentenceCraftStats).toEqual({
      totalCorrect: 8,
      totalAnswered: 16,
      sessions: 2,
      lastDate: '2026-12-21'
    });

    // 3. Recite calendar review: fluent awards +1★, fuzzy awards 0★
    state = recordChineseReciteReview(
      state,
      'rec-g4u-01',
      'fluent',
      {
        stage: 1,
        nextReviewDate: '2026-12-22',
        lastReviewedAt: '2026-12-21',
        reviewCount: 1
      },
      '2026-12-21'
    );
    expect(state.totalStars).toBe(4);
    expect(state.chinese.reciteReviewMap?.['rec-g4u-01']).toEqual({
      stage: 1,
      nextReviewDate: '2026-12-22',
      lastReviewedAt: '2026-12-21',
      reviewCount: 1
    });

    state = recordChineseReciteReview(
      state,
      'rec-g4u-02',
      'fuzzy',
      {
        stage: 0,
        nextReviewDate: '2026-12-22',
        lastReviewedAt: '2026-12-21',
        reviewCount: 1
      },
      '2026-12-21'
    );
    expect(state.totalStars).toBe(4);
    expect(Object.keys(state.chinese.reciteReviewMap ?? {})).toHaveLength(2);
  });

  it('prevents same-day repeat fluent review on the same poem from adding stars or skipping Ebbinghaus stage', () => {
    let state = createDefaultState();
    state = recordChineseReciteReview(
      state,
      'rec-g4u-01',
      'fluent',
      {
        stage: 1,
        nextReviewDate: '2026-12-22',
        lastReviewedAt: '2026-12-21',
        reviewCount: 1
      },
      '2026-12-21'
    );
    expect(state.totalStars).toBe(1);
    expect(state.chinese.reciteReviewMap?.['rec-g4u-01']?.stage).toBe(1);

    // 同一天再次对同一篇古诗点击流利背出：不加星、不跳 stage、幂等返回原状态
    const duplicate = recordChineseReciteReview(
      state,
      'rec-g4u-01',
      'fluent',
      {
        stage: 2,
        nextReviewDate: '2026-12-23',
        lastReviewedAt: '2026-12-21',
        reviewCount: 2
      },
      '2026-12-21'
    );
    expect(duplicate).toBe(state);
    expect(duplicate.totalStars).toBe(1);
    expect(duplicate.chinese.reciteReviewMap?.['rec-g4u-01']).toEqual({
      stage: 1,
      nextReviewDate: '2026-12-22',
      lastReviewedAt: '2026-12-21',
      reviewCount: 1
    });
  });

  it('round-trips all 4 v13 fields losslessly through toPortalCloudState, applyPortalCloudState, and JSON backup', () => {
    let state = createDefaultState();
    state = mergeStudyMinutesByDate(state, {
      '2026-12-20': 25,
      '2026-12-21': 35
    });
    state = markCultureCardCompleted(state, 'cul-geo-02', '2026-12-21');
    state = recordChineseSentenceCraftSession(state, 7, 8, '2026-12-21');
    state = recordChineseReciteReview(
      state,
      'rec-g4l-01',
      'fluent',
      {
        stage: 2,
        nextReviewDate: '2026-12-23',
        lastReviewedAt: '2026-12-21',
        reviewCount: 2
      },
      '2026-12-21'
    );

    const cloud = toPortalCloudState(state);
    expect(cloud.studyMinutesByDate).toEqual({
      '2026-12-21': 35,
      '2026-12-20': 25
    });
    expect(cloud.cultureCardIds).toEqual(['cul-geo-02']);
    expect(cloud.chinese.sentenceCraftStats).toEqual({
      totalCorrect: 7,
      totalAnswered: 8,
      sessions: 1,
      lastDate: '2026-12-21'
    });
    expect(cloud.chinese.reciteReviewMap?.['rec-g4l-01']).toEqual({
      stage: 2,
      nextReviewDate: '2026-12-23',
      lastReviewedAt: '2026-12-21',
      reviewCount: 2
    });

    const restoredCloud = applyPortalCloudState(createDefaultState(), cloud, '小满', 'child-1');
    expect(restoredCloud.studyMinutesByDate).toEqual(cloud.studyMinutesByDate);
    expect(restoredCloud.cultureCardIds).toEqual(['cul-geo-02']);
    expect(restoredCloud.chinese.sentenceCraftStats).toEqual(cloud.chinese.sentenceCraftStats);
    expect(restoredCloud.chinese.reciteReviewMap).toEqual(cloud.chinese.reciteReviewMap);

    const backupRes = importStateJson(exportStateJson(state));
    expect(backupRes.ok).toBe(true);
    if (backupRes.ok) {
      expect(backupRes.state.studyMinutesByDate).toEqual(cloud.studyMinutesByDate);
      expect(backupRes.state.cultureCardIds).toEqual(['cul-geo-02']);
      expect(backupRes.state.chinese.sentenceCraftStats?.totalCorrect).toBe(7);
      expect(backupRes.state.chinese.reciteReviewMap?.['rec-g4l-01']?.stage).toBe(2);
    }

    // Verify new v13 weekly task codes exist without breaking catalog
    const taskCodes = new Set(WEEKLY_TASK_CATALOG.map((t) => t.code));
    for (const code of [
      'math-fraction-decimal',
      'math-geometry-space',
      'chinese-sentence-craft',
      'chinese-recite-calendar',
      'culture-card'
    ]) {
      expect(taskCodes.has(code)).toBe(true);
    }
  });
});

describe('v13 Portal Integration: recentActivities per-child isolation, dedupe-to-front, 4-item cap & wipe', () => {
  it('isolates per child, promotes duplicate to front, enforces max 4 items, and clears all on logout', () => {
    const storage = createMemoryStorage();

    recordRecentActivity(
      'child-a',
      {
        id: 'math-frac',
        title: '分小桥梁',
        subject: 'math',
        icon: '🍕',
        routeOrAction: '#/math/fraction-decimal'
      },
      storage
    );
    recordRecentActivity(
      'child-a',
      {
        id: 'math-gsp',
        title: '图形空间',
        subject: 'math',
        icon: '📐',
        routeOrAction: '#/math/geometry-space'
      },
      storage
    );
    recordRecentActivity(
      'child-a',
      {
        id: 'cn-craft',
        title: '修辞句式',
        subject: 'chinese',
        icon: '🪄',
        routeOrAction: 'chinese:sentence-craft'
      },
      storage
    );
    recordRecentActivity(
      'child-a',
      {
        id: 'cn-recite',
        title: '古诗背诵日历',
        subject: 'chinese',
        icon: '📅',
        routeOrAction: 'chinese:recite-calendar'
      },
      storage
    );
    // 5th item pushes out oldest ('math-frac')
    recordRecentActivity(
      'child-a',
      {
        id: 'explore-culture',
        title: '中华文化',
        subject: 'explore',
        icon: '🏯',
        routeOrAction: 'culture'
      },
      storage
    );

    const listA = readRecentActivities('child-a', storage);
    expect(listA).toHaveLength(MAX_RECENT_ACTIVITIES);
    expect(listA.map((x) => x.id)).toEqual([
      'explore-culture',
      'cn-recite',
      'cn-craft',
      'math-gsp'
    ]);

    // Re-visiting an existing item promotes it to the front without duplicating
    const promoted = recordRecentActivity(
      'child-a',
      {
        id: 'cn-craft',
        title: '修辞句式',
        subject: 'chinese',
        icon: '🪄',
        routeOrAction: 'chinese:sentence-craft'
      },
      storage
    );
    expect(promoted).toHaveLength(4);
    expect(promoted.map((x) => x.id)).toEqual([
      'cn-craft',
      'explore-culture',
      'cn-recite',
      'math-gsp'
    ]);

    // Child B is completely isolated from Child A
    expect(readRecentActivities('child-b', storage)).toEqual([]);
    recordRecentActivity(
      'child-b',
      {
        id: 'math-mental',
        title: '口算热身',
        subject: 'math',
        icon: '⚡',
        routeOrAction: '#/math/mental'
      },
      storage
    );
    expect(readRecentActivities('child-b', storage).map((x) => x.id)).toEqual(['math-mental']);
    expect(readRecentActivities('child-a', storage).map((x) => x.id)).toHaveLength(4);

    // Clear removes all children's recent activities while keeping unrelated keys
    storage.setItem('star-os:eyecare', '1');
    clearRecentActivitiesStorage(storage);
    expect(storage.getItem(`${RECENT_ACTIVITIES_KEY_PREFIX}child-a`)).toBeNull();
    expect(storage.getItem(`${RECENT_ACTIVITIES_KEY_PREFIX}child-b`)).toBeNull();
    expect(storage.getItem('star-os:eyecare')).toBe('1');
  });
});

describe('v13 Portal Integration: non-pollution of 76 core math levels & security red-lines', () => {
  it('strictly prevents frac-* and gsp-* (plus tape-/dec-/area-/eq-/calc-) from polluting 76-level core totalDone', () => {
    let state = createDefaultState();
    state = recordLevelCompletion(state, 'frac-mean-1', 2, '2026-12-21');
    state = recordLevelCompletion(state, 'frac-conv-4', 2, '2026-12-21');
    state = recordLevelCompletion(state, 'gsp-ang-1', 2, '2026-12-21');
    state = recordLevelCompletion(state, 'gsp-net-3', 2, '2026-12-21');
    state = recordLevelCompletion(state, 'tape-hc-1', 2, '2026-12-21');
    state = recordLevelCompletion(state, 'dec-add-1', 2, '2026-12-21');
    state = recordLevelCompletion(state, 'area-para-1', 2, '2026-12-21');
    state = recordLevelCompletion(state, 'eq-bal-1', 2, '2026-12-21');
    state = recordLevelCompletion(state, 'calc-fr-1', 2, '2026-12-21');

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
        !id.startsWith('frac-') &&
        !id.startsWith('gsp-') &&
        coreMathIds.has(id)
    ).length;
    expect(coreDone).toBe(0);
    expect(getRecommendedMathLevel(4, state.completedLevels).gradeDone).toBe(0);

    // Completing 1 real core level increments coreDone to exactly 1
    state = recordLevelCompletion(state, 'bal-g4-1', 3, '2026-12-21');
    const coreDoneAfter = Object.keys(state.completedLevels).filter(
      (id) =>
        !id.startsWith('tape-') &&
        !id.startsWith('dec-') &&
        !id.startsWith('area-') &&
        !id.startsWith('eq-') &&
        !id.startsWith('calc-') &&
        !id.startsWith('frac-') &&
        !id.startsWith('gsp-') &&
        coreMathIds.has(id)
    ).length;
    expect(coreDoneAfter).toBe(1);
    expect(getRecommendedMathLevel(4, state.completedLevels).gradeDone).toBe(1);
  });

  it('enforces 0 v-html, innerHTML, window.confirm, and window.prompt across all v13 Stage 3 files', () => {
    const files = [
      resolve(__dirname, '../utils/recentActivities.ts'),
      resolve(__dirname, '../store/progressStore.ts'),
      resolve(__dirname, '../utils/authClient.ts'),
      resolve(__dirname, '../utils/portalRouter.ts'),
      resolve(__dirname, '../App.vue'),
      resolve(__dirname, '../components/PortalHome.vue'),
      resolve(__dirname, '../components/MathWorkshopHub.vue'),
      resolve(__dirname, '../components/ChineseStudio.vue'),
      resolve(__dirname, '../components/GrowthReportView.vue')
    ];
    for (const file of files) {
      const raw = readFileSync(file, 'utf8');
      const withoutComments = raw
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/^\s*\/\/.*$/gm, '');
      expect(withoutComments).not.toMatch(/\bv-html\b|\binnerHTML\b|\bwindow\.confirm\b|\bwindow\.prompt\b/);
    }
  });

  it('parses and serializes all 8 full-screen Chinese & Culture routes and keeps 0 <dialog> tags in those 8 pages', () => {
    const cases: Array<{ hash: string; routeName: string; tab: string }> = [
      { hash: '#/culture', routeName: 'culture', tab: 'ai' },
      { hash: '#/chinese/reading-coach', routeName: 'chinese-reading-coach', tab: 'chinese' },
      { hash: '#/chinese/language-drill', routeName: 'chinese-language-drill', tab: 'chinese' },
      { hash: '#/chinese/essay', routeName: 'chinese-essay', tab: 'chinese' },
      { hash: '#/chinese/classical', routeName: 'chinese-classical', tab: 'chinese' },
      { hash: '#/chinese/word-clinic', routeName: 'chinese-word-clinic', tab: 'chinese' },
      { hash: '#/chinese/sentence-craft', routeName: 'chinese-sentence-craft', tab: 'chinese' },
      { hash: '#/chinese/recite', routeName: 'chinese-recite', tab: 'chinese' }
    ];
    for (const c of cases) {
      const parsed = parsePortalLocationFromHash(c.hash);
      expect(parsed).not.toBeNull();
      expect(parsed?.route.name).toBe(c.routeName);
      expect(parsed?.tab).toBe(c.tab);
      if (parsed) {
        expect(serializePortalLocationToHash(parsed)).toBe(c.hash);
      }
    }
    const toolMap: Record<ChineseWorkshopTool, string> = {
      coach: 'chinese-reading-coach',
      drill: 'chinese-language-drill',
      essay: 'chinese-essay',
      classical: 'chinese-classical',
      'word-clinic': 'chinese-word-clinic',
      'sentence-craft': 'chinese-sentence-craft',
      'recite-calendar': 'chinese-recite',
      'char-annotation': 'chinese-char-annotation',
      portfolio: 'chinese-portfolio',
      'garden-cloze': 'chinese-garden-cloze',
      'custom-dictation': 'chinese-custom-dictation',
      'poetry-quiz': 'chinese-poetry-quiz',
      radio: 'chinese-radio',
      'mock-exam': 'chinese-mock-exam',
      'classic-books': 'chinese-classic-books',
      'pinyin-sheet': 'chinese-pinyin-sheet',
      'recite-dictation': 'chinese-recite-dictation'
    };
    for (const [tool, expectedRoute] of Object.entries(toolMap)) {
      expect(chineseToolToRouteName(tool as ChineseWorkshopTool)).toBe(expectedRoute);
    }

    const fullScreenPages = [
      '../components/CultureDiscoveryModal.vue',
      '../components/ChineseReadingCoachModal.vue',
      '../components/ChineseLanguageDrillModal.vue',
      '../components/ChineseEssayWorkshopModal.vue',
      '../components/ChineseClassicalModal.vue',
      '../components/ChineseWordClinicModal.vue',
      '../components/ChineseSentenceCraftModal.vue',
      '../components/ChineseReciteCalendarModal.vue'
    ];
    for (const rel of fullScreenPages) {
      const raw = readFileSync(resolve(__dirname, rel), 'utf8');
      expect(raw).not.toMatch(/<dialog\b/);
    }
  });
});
