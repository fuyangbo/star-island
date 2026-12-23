import { describe, expect, it } from 'vitest';
import type { StarIslandState } from '../src/types/game';
import {
  applyPortalCloudState,
  CHILD_FOCUS_MODE_STORAGE_KEY,
  claimAlpacaBadgeReward,
  createDefaultState,
  deleteChineseEssayDraft,
  deleteCustomDictationList,
  equipAlpacaRoomItem,
  exportStateJson,
  importMergedBackupState,
  importStateJson,
  loadStateFromBrowser,
  markChineseReadingCoachCompleted,
  markPoetryMastered,
  markScienceCardMastered,
  normalizeAlpacaRoom,
  normalizeChineseEssayDrafts,
  normalizeClassicBookStats,
  normalizeClaimedBadgeIds,
  normalizeLanguageDrillStats,
  normalizeMathMockExams,
  normalizeReadingCoachIds,
  normalizeReciteDictationStats,
  normalizeScienceCardIds,
  normalizeScreenGuard,
  normalizeSpeedSprintStats,
  normalizeWeeklyPlan,
  parseCustomDictationWords,
  recordChineseLanguageDrillSession,
  recordChineseReciteBlank,
  recordChineseStoryNote,
  recordClassicBookResult,
  recordFocusDailySnapshot,
  recordLevelCompletion,
  recordMathMockExam,
  recordMentalMathRound,
  recordReciteDictationResult,
  recordSpeedSprintResult,
  recordTeacherRound,
  sanitizeSubjectUrl,
  saveChineseEssayDraft,
  saveCustomDictationList,
  saveStateToBrowser,
  setChildFocusMode,
  syncChildFocusModeBroadcast,
  toggleEyeCareMode,
  toggleFavoriteSentence,
  toggleSoundEnabled,
  toggleWeeklyPlanTaskDone,
  toPortalCloudState,
  unlockAlpacaRoomItem,
  updateScreenGuardConfig,
  updateSubjectLinks,
  updateWeeklyPlan
} from '../src/store/progressStore';
import { createWeeklyPlanFromTemplate } from '../src/data/weeklyPlanTemplates';
import {
  readSharedEyeCare,
  SHARED_EYECARE_KEY,
  writeSharedEyeCare
} from '../src/utils/eyeCareSync';

describe('progressStore', () => {
  it('initializes with grade 4 default and unified same-origin subject links', () => {
    const state = createDefaultState();
    expect(state.currentGrade).toBe(4);
    expect(state.totalStars).toBe(0);
    expect(state.subjectLinks.chinese).toBe('/?tab=chinese');
    expect(state.subjectLinks.english).toBe('/english/');
    expect(state.subjectLinks.mathMistakes).toBe('/math-paper/');
    expect(state.chinese.completedStoryIds).toEqual([]);
    expect(state.chinese.favoriteSentences).toEqual([]);
    expect(state.chinese.storyNotes).toEqual({});
    expect(state.chinese.readingDates).toEqual([]);
  });

  it('awards stars idempotently when the same level is completed again', () => {
    const s0 = createDefaultState();
    const s1 = recordLevelCompletion(s0, 'bal-g4-1', 2, '2026-12-04');
    expect(s1.totalStars).toBe(2);
    expect(s1.completedLevels['bal-g4-1']?.attempts).toBe(1);
    expect(s1.dailyPlayDates).toEqual(['2026-12-04']);

    const s2 = recordLevelCompletion(s1, 'bal-g4-1', 2, '2026-12-04');
    expect(s2.totalStars).toBe(2);
    expect(s2.completedLevels['bal-g4-1']?.attempts).toBe(2);
  });

  it('awards bonus stars for parent-child teacher rounds', () => {
    const s0 = createDefaultState();
    const s1 = recordTeacherRound(s0, '2026-12-04');
    expect(s1.teacherRoundsCompleted).toBe(1);
    expect(s1.totalStars).toBe(3);
  });

  it('records Chinese story reading note with idempotent +3 stars and toggles favorites', () => {
    const s0 = createDefaultState();
    const s1 = recordChineseStoryNote(s0, 'walking-tree', '小鹿想让河边的小鸟凉快一些。', '2026-12-04');
    expect(s1.totalStars).toBe(3);
    expect(s1.chinese.completedStoryIds).toEqual(['walking-tree']);
    expect(s1.chinese.storyNotes['walking-tree']).toBe('小鹿想让河边的小鸟凉快一些。');
    expect(s1.chinese.readingDates).toEqual(['2026-12-04']);
    expect(s1.dailyPlayDates).toContain('2026-12-04');

    // Updating the note later updates text without awarding duplicate stars
    const s2 = recordChineseStoryNote(s1, 'walking-tree', '我想把这片绿荫带到河边。', '2026-12-05');
    expect(s2.totalStars).toBe(3);
    expect(s2.chinese.storyNotes['walking-tree']).toBe('我想把这片绿荫带到河边。');
    expect(s2.chinese.readingDates).toEqual(['2026-12-04', '2026-12-05']);

    const f1 = toggleFavoriteSentence(s2, '春天的校园');
    expect(f1.chinese.favoriteSentences).toEqual(['春天的校园']);
    const f2 = toggleFavoriteSentence(f1, '春天的校园');
    expect(f2.chinese.favoriteSentences).toEqual([]);
  });

  it('sanitizes same-origin paths and rejects unsafe URL schemes and protocol-relative URLs', () => {
    expect(sanitizeSubjectUrl('/english/', '/fallback')).toBe('/english/');
    expect(sanitizeSubjectUrl('/math-paper/', '/fallback')).toBe('/math-paper/');
    expect(sanitizeSubjectUrl('/?tab=chinese', '/fallback')).toBe('/?tab=chinese');
    expect(sanitizeSubjectUrl('https://cn.example.com/', '/fallback')).toBe('https://cn.example.com/');
    expect(sanitizeSubjectUrl('//evil.example/phish', '/fallback')).toBe('/fallback');
    expect(sanitizeSubjectUrl('/\\evil.example', '/fallback')).toBe('/fallback');
    expect(sanitizeSubjectUrl('/\tevil.example', '/fallback')).toBe('/fallback');
    expect(sanitizeSubjectUrl('/english/\nevil', '/fallback')).toBe('/fallback');
    expect(sanitizeSubjectUrl('https://cn.example.com/\x00', '/fallback')).toBe('/fallback');
    expect(sanitizeSubjectUrl('javascript:alert(1)', '/fallback')).toBe('/fallback');

    const s0 = createDefaultState();
    const s1 = updateSubjectLinks(s0, {
      chinese: '  https://cn.example.com/  ',
      english: '/english/',
      mathMistakes: 'javascript:alert(1)'
    });
    expect(s1.subjectLinks.chinese).toBe('https://cn.example.com/');
    expect(s1.subjectLinks.english).toBe('/english/');
    expect(s1.subjectLinks.mathMistakes).toBe('/math-paper/');
  });

  it('exports and imports valid JSON backup safely and rejects malformed input', () => {
    const s0 = recordChineseStoryNote(
      recordLevelCompletion(createDefaultState(), 'bal-g4-1', 2, '2026-12-04'),
      'walking-tree',
      '小鹿很有爱心',
      '2026-12-04'
    );
    const json = exportStateJson(s0);
    const restored = importStateJson(json);
    expect(restored.ok).toBe(true);
    if (restored.ok) {
      expect(restored.state.totalStars).toBe(5);
      expect(restored.state.completedLevels['bal-g4-1']?.starsEarned).toBe(2);
      expect(restored.state.chinese.completedStoryIds).toEqual(['walking-tree']);
      expect(restored.state.chinese.storyNotes['walking-tree']).toBe('小鹿很有爱心');
    }

    const bad = importStateJson('{"not": "valid"}');
    expect(bad.ok).toBe(false);
  });

  it('migrates legacy v1 backups with old 7niao.top domains and missing chinese/audio fields without losing stars', () => {
    const legacy = {
      version: 1,
      childName: '小宇',
      currentGrade: 4,
      totalStars: 18,
      completedLevels: {
        'bal-g4-1': { completedAt: '2026-12-03', attempts: 2, starsEarned: 2 }
      },
      teacherRoundsCompleted: 1,
      subjectLinks: {
        chinese: 'https://chinese.7niao.top',
        english: 'https://english.7niao.top/',
        mathMistakes: 'https://math.7niao.top'
      },
      dailyPlayDates: ['2026-12-03']
    };

    const restored = importStateJson(JSON.stringify(legacy));
    expect(restored.ok).toBe(true);
    if (restored.ok) {
      expect(restored.state.totalStars).toBe(18);
      expect(restored.state.childName).toBe('小宇');
      expect(restored.state.subjectLinks.chinese).toBe('/?tab=chinese');
      expect(restored.state.subjectLinks.english).toBe('/english/');
      expect(restored.state.subjectLinks.mathMistakes).toBe('/math-paper/');
      expect(restored.state.chinese.completedStoryIds).toEqual([]);
      expect(restored.state.eyeCareMode).toBe(false);
      expect(restored.state.soundEnabled).toBe(true);
    }

    const s0 = createDefaultState();
    expect(toggleEyeCareMode(s0).eyeCareMode).toBe(true);
    expect(toggleSoundEnabled(s0).soundEnabled).toBe(false);
  });

  it('reads and writes shared eye-care key with fallback migration', () => {
    const mem = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => {
        mem.set(k, v);
      }
    };

    mem.set('crg-eyecare', '1');
    expect(readSharedEyeCare(['crg-eyecare'], mockStorage)).toBe(true);

    writeSharedEyeCare(false, mockStorage);
    expect(mem.get(SHARED_EYECARE_KEY)).toBe('0');
    expect(readSharedEyeCare(['crg-eyecare'], mockStorage)).toBe(false);

    writeSharedEyeCare(true, mockStorage);
    expect(mem.get(SHARED_EYECARE_KEY)).toBe('1');
    expect(readSharedEyeCare([], mockStorage)).toBe(true);
  });

  it('roundtrips star-island state with portal_states cloud payload safely', () => {
    const base = toggleFavoriteSentence(
      recordChineseStoryNote(
        recordLevelCompletion(createDefaultState(), 'bal-g4-1', 3, '2026-12-04'),
        'walking-tree',
        '  很喜欢这棵会走路的树  ',
        '2026-12-04'
      ),
      '春天的校园'
    );
    const cloud = toPortalCloudState(base);
    expect(cloud).toEqual({
      currentGrade: 4,
      totalStars: 6,
      teacherRoundsCompleted: 0,
      completedLevels: {
        'bal-g4-1': { completedAt: '2026-12-04', attempts: 1, starsEarned: 3 }
      },
      childFocusMode: false,
      chinese: {
        completedStoryIds: ['walking-tree'],
        storyNotes: { 'walking-tree': '很喜欢这棵会走路的树' },
        favoriteSentences: ['春天的校园'],
        readingDates: ['2026-12-04']
      },
      dailyPlayDates: ['2026-12-04'],
      preferences: { soundEnabled: true, eyeCareMode: false }
    });

    const restored = applyPortalCloudState(createDefaultState(), cloud, '小米');
    expect(restored.childName).toBe('小米');
    expect(restored.totalStars).toBe(6);
    expect(restored.chinese.storyNotes['walking-tree']).toBe('很喜欢这棵会走路的树');
    expect(restored.chinese.favoriteSentences).toEqual(['春天的校园']);
  });

  it('persists Chinese reciteProgress, awards +2 stars once when all blanks mastered, and migrates legacy states without reciteProgress', () => {
    // 旧本地存档无 reciteProgress 字段，导入不报错
    const legacyRaw = JSON.stringify({
      version: 1,
      childName: '小米',
      currentGrade: 4,
      totalStars: 10,
      completedLevels: {},
      teacherRoundsCompleted: 0,
      chinese: {
        completedStoryIds: ['walking-tree'],
        storyNotes: { 'walking-tree': '好温暖' },
        favoriteSentences: [],
        readingDates: ['2026-12-01']
      },
      dailyPlayDates: ['2026-12-01'],
      eyeCareMode: false,
      soundEnabled: true
    });
    const migrated = importStateJson(legacyRaw);
    expect(migrated.ok).toBe(true);
    if (!migrated.ok) return;
    expect(migrated.state.chinese.reciteProgress).toBeUndefined();

    // 记录第 0 句（共 2 句）掌握 -> 不满全部，不发星
    const s1 = recordChineseReciteBlank(migrated.state, 'g4-poem-spring', 0, 2, true, '2026-12-08');
    expect(s1.totalStars).toBe(10);
    expect(s1.chinese.reciteProgress?.['g4-poem-spring']).toEqual({
      mastered: [0],
      total: 2,
      updatedAt: '2026-12-08'
    });
    expect(s1.chinese.readingDates).toContain('2026-12-08');

    // 记录第 1 句掌握 -> 全部背出首次奖励 +2 颗星
    const s2 = recordChineseReciteBlank(s1, 'g4-poem-spring', 1, 2, true, '2026-12-08');
    expect(s2.totalStars).toBe(12);
    expect(s2.chinese.reciteProgress?.['g4-poem-spring']?.mastered).toEqual([0, 1]);

    // 重复点击已掌握的句子 -> 幂等，不重复发星
    const s3 = recordChineseReciteBlank(s2, 'g4-poem-spring', 1, 2, true, '2026-12-08');
    expect(s3.totalStars).toBe(12);

    // 云端双向转换保持 reciteProgress（含不可逆 rewarded 标记）完整
    const cloud = toPortalCloudState(s3);
    expect(cloud.chinese.reciteProgress?.['g4-poem-spring']).toEqual({
      mastered: [0, 1],
      total: 2,
      updatedAt: '2026-12-08',
      rewarded: true
    });
    const fromCloud = applyPortalCloudState(createDefaultState(), cloud, '小米');
    expect(fromCloud.chinese.reciteProgress?.['g4-poem-spring']).toEqual({
      mastered: [0, 1],
      total: 2,
      updatedAt: '2026-12-08',
      rewarded: true
    });

    // 已领星后点「再想想」再点回「记住了」绝不能重复刷星
    const sUncheckOne = recordChineseReciteBlank(s3, 'g4-poem-spring', 1, 2, false, '2026-12-08');
    expect(sUncheckOne.totalStars).toBe(12);
    expect(sUncheckOne.chinese.reciteProgress?.['g4-poem-spring']?.rewarded).toBe(true);
    const sRecheckOne = recordChineseReciteBlank(
      sUncheckOne,
      'g4-poem-spring',
      1,
      2,
      true,
      '2026-12-08'
    );
    expect(sRecheckOne.totalStars).toBe(12);

    // 全部点「再想想」清空 mastered 后保留 rewarded: true，重新全部背出依然不重复发星
    const s4 = recordChineseReciteBlank(
      recordChineseReciteBlank(s3, 'g4-poem-spring', 0, 2, false, '2026-12-08'),
      'g4-poem-spring',
      1,
      2,
      false,
      '2026-12-08'
    );
    expect(s4.chinese.reciteProgress?.['g4-poem-spring']).toEqual({
      mastered: [],
      total: 2,
      updatedAt: '2026-12-08',
      rewarded: true
    });
    const sReplay = recordChineseReciteBlank(
      recordChineseReciteBlank(s4, 'g4-poem-spring', 0, 2, true, '2026-12-08'),
      'g4-poem-spring',
      1,
      2,
      true,
      '2026-12-08'
    );
    expect(sReplay.totalStars).toBe(12);

    // 未领过星的篇目清空所有挖空后不留空条目
    const sUnrewarded = recordChineseReciteBlank(s1, 'g4-poem-spring', 0, 2, false, '2026-12-08');
    expect(sUnrewarded.chinese.reciteProgress).toBeUndefined();
  });

  it('records mentalMath rounds and focusStats snapshots with idempotency, 60-day cap, and full cloud roundtrip', () => {
    const s0 = createDefaultState();
    const s1 = recordMentalMathRound(s0, {
      date: '2026-12-10',
      accuracy: 80,
      streak: 5,
      correct: 8,
      total: 10,
      seconds: 95
    });
    expect(s1.mentalMath).toEqual({
      totalRounds: 1,
      bestAccuracy: 80,
      bestStreak: 5,
      bestSeconds: 95,
      daily: {
        '2026-12-10': {
          rounds: 1,
          bestAccuracy: 80,
          bestStreak: 5,
          totalCorrect: 8,
          totalQuestions: 10
        }
      }
    });
    expect(s1.dailyPlayDates).toContain('2026-12-10');

    // 低正确率（< 60%）不刷新 bestSeconds，但仍累计局数和总题数
    const s2 = recordMentalMathRound(s1, {
      date: '2026-12-10',
      accuracy: 40,
      streak: 2,
      correct: 4,
      total: 10,
      seconds: 30
    });
    expect(s2.mentalMath?.totalRounds).toBe(2);
    expect(s2.mentalMath?.bestSeconds).toBe(95);
    expect(s2.mentalMath?.daily['2026-12-10']).toEqual({
      rounds: 2,
      bestAccuracy: 80,
      bestStreak: 5,
      totalCorrect: 12,
      totalQuestions: 20
    });

    // 达标更快一轮刷新 bestSeconds
    const s3 = recordMentalMathRound(s2, {
      date: '2026-12-11',
      accuracy: 100,
      streak: 10,
      correct: 10,
      total: 10,
      seconds: 62
    });
    expect(s3.mentalMath?.bestAccuracy).toBe(100);
    expect(s3.mentalMath?.bestStreak).toBe(10);
    expect(s3.mentalMath?.bestSeconds).toBe(62);

    // 护眼专注快照：0 轮不写入，有值时递增；重复相同快照幂等返回原引用
    const f0 = recordFocusDailySnapshot(s3, { date: '2026-12-11', sessions: 0, minutes: 0 });
    expect(f0).toBe(s3);
    const f1 = recordFocusDailySnapshot(s3, { date: '2026-12-11', sessions: 1, minutes: 20 });
    expect(f1.focusStats).toEqual({
      totalSessions: 1,
      totalMinutes: 20,
      daily: { '2026-12-11': { sessions: 1, minutes: 20 } }
    });
    const fDup = recordFocusDailySnapshot(f1, { date: '2026-12-11', sessions: 1, minutes: 20 });
    expect(fDup).toBe(f1);
    const f2 = recordFocusDailySnapshot(f1, { date: '2026-12-11', sessions: 2, minutes: 45 });
    expect(f2.focusStats?.totalSessions).toBe(2);
    expect(f2.focusStats?.totalMinutes).toBe(45);

    // 双向云同步与 JSON 导入导出完整保真
    const cloud = toPortalCloudState(f2);
    expect(cloud.mentalMath).toEqual(f2.mentalMath);
    expect(cloud.focusStats).toEqual(f2.focusStats);
    const restoredCloud = applyPortalCloudState(createDefaultState(), cloud, '小米');
    expect(restoredCloud.mentalMath).toEqual(f2.mentalMath);
    expect(restoredCloud.focusStats).toEqual(f2.focusStats);

    const restoredJson = importStateJson(exportStateJson(f2));
    expect(restoredJson.ok).toBe(true);
    if (restoredJson.ok) {
      expect(restoredJson.state.mentalMath).toEqual(f2.mentalMath);
      expect(restoredJson.state.focusStats).toEqual(f2.focusStats);
    }
  });

  it('parses custom dictation words, manages customDictationLists & poetryMasteredIds, and roundtrips with cloud', () => {
    const parsed = parseCustomDictationWords(
      ' 蜻蜓、茅檐，慰藉\n霸气 奇幻, 蜻蜓; ' + '超长词语'.repeat(10)
    );
    expect(parsed.slice(0, 5)).toEqual(['蜻蜓', '茅檐', '慰藉', '霸气', '奇幻']);
    expect(parsed.length).toBe(6);
    expect(parsed[5]!.length).toBe(24);

    // 超过 40 词时自动截断到 40 词
    const many = Array.from({ length: 55 }, (_, i) => `词${i + 1}`).join('、');
    expect(parseCustomDictationWords(many)).toHaveLength(40);

    const s0 = createDefaultState();
    const s1 = saveCustomDictationList(s0, {
      id: 'unit-1',
      title: '四下第一单元听写',
      words: ['蜻蜓', '茅檐', '慰藉', '蜻蜓'],
      createdAt: '2026-12-10'
    });
    expect(s1.chinese.customDictationLists).toEqual([
      {
        id: 'unit-1',
        title: '四下第一单元听写',
        words: ['蜻蜓', '茅檐', '慰藉'],
        createdAt: '2026-12-10'
      }
    ]);

    // 编辑已存在 ID 原地更新
    const s2 = saveCustomDictationList(s1, {
      id: 'unit-1',
      title: '四下第一单元听写（修订）',
      words: ['蜻蜓', '霸气']
    });
    expect(s2.chinese.customDictationLists).toHaveLength(1);
    expect(s2.chinese.customDictationLists?.[0]?.title).toBe('四下第一单元听写（修订）');
    expect(s2.chinese.customDictationLists?.[0]?.words).toEqual(['蜻蜓', '霸气']);

    // 古诗掌握记录幂等且仅首次发星
    const p1 = markPoetryMastered(s2, 'pq-g4-1', '2026-12-10', 2);
    expect(p1.chinese.poetryMasteredIds).toEqual(['pq-g4-1']);
    expect(p1.totalStars).toBe(2);
    expect(p1.chinese.readingDates).toContain('2026-12-10');
    const p2 = markPoetryMastered(p1, 'pq-g4-1', '2026-12-10', 2);
    expect(p2.totalStars).toBe(2);
    expect(p2.chinese.poetryMasteredIds).toEqual(['pq-g4-1']);

    // 云端双向保真
    const cloud = toPortalCloudState(p2);
    expect(cloud.chinese.customDictationLists).toEqual(p2.chinese.customDictationLists);
    expect(cloud.chinese.poetryMasteredIds).toEqual(['pq-g4-1']);
    const restored = applyPortalCloudState(createDefaultState(), cloud, '小米');
    expect(restored.chinese.customDictationLists).toEqual(p2.chinese.customDictationLists);
    expect(restored.chinese.poetryMasteredIds).toEqual(['pq-g4-1']);

    // 删除最后一组自定义词表后不留空数组
    const deleted = deleteCustomDictationList(p2, 'unit-1');
    expect(deleted.chinese.customDictationLists).toBeUndefined();
  });

  it('records v10 mathMockExams, scienceCardIds, readingCoachIds & languageDrillStats with strict cloud roundtrip', () => {
    const s0 = createDefaultState();

    // 1. 数学模拟小测：80 分及格奖 2 星，错题回流同步错题本；95 分奖 3 星；50 分奖 1 鼓励星；重复 ID 不重发星
    const m1 = recordMathMockExam(
      s0,
      {
        id: 'mock-g4-mid-1',
        grade: 4,
        term: 'midterm',
        score: 80,
        total: 100,
        durationSec: 620,
        completedAt: '2026-12-16T08:00:00.000Z',
        weakTags: ['运算律', '__proto__', '小数加减']
      },
      ['pep-g4u-u1-1', 'non-existent-level'],
      '2026-12-16',
      1_700_000_000_000
    );
    expect(m1.totalStars).toBe(2);
    expect(m1.dailyPlayDates).toContain('2026-12-16');
    expect(m1.mathMockExams).toHaveLength(1);
    expect(m1.mathMockExams?.[0]?.weakTags).toEqual(['运算律', '小数加减']);
    expect(m1.curriculumMistakes?.['pep-g4u-u1-1']?.count).toBe(1);
    expect(m1.curriculumMistakes?.['non-existent-level']).toBeUndefined();

    const m1Dup = recordMathMockExam(
      m1,
      {
        id: 'mock-g4-mid-1',
        grade: 4,
        term: 'midterm',
        score: 80,
        total: 100,
        durationSec: 620,
        completedAt: '2026-12-16T08:00:00.000Z',
        weakTags: ['运算律']
      },
      [],
      '2026-12-16'
    );
    expect(m1Dup.totalStars).toBe(2);

    const m2 = recordMathMockExam(
      m1,
      {
        id: 'mock-g5-fin-2',
        grade: 5,
        term: 'final',
        score: 100,
        total: 100,
        durationSec: 540,
        completedAt: '2026-12-16T09:00:00.000Z',
        weakTags: []
      },
      [],
      '2026-12-16'
    );
    expect(m2.totalStars).toBe(5); // +3 星

    const m3 = recordMathMockExam(
      m2,
      {
        id: 'mock-g6-mid-3',
        grade: 6,
        term: 'midterm',
        score: 50,
        total: 100,
        durationSec: 900,
        completedAt: '2026-12-16T10:00:00.000Z',
        weakTags: ['分数应用题']
      },
      [],
      '2026-12-16'
    );
    expect(m3.totalStars).toBe(6); // +1 鼓励星

    // 2. 小学科学百科图卡：首通 +1 星，去重幂等，拒收危险键
    const sc1 = markScienceCardMastered(m3, 'sci-space-1', '2026-12-16');
    expect(sc1.scienceCardIds).toEqual(['sci-space-1']);
    expect(sc1.totalStars).toBe(7);
    const scDup = markScienceCardMastered(sc1, 'sci-space-1', '2026-12-16');
    expect(scDup.totalStars).toBe(7);
    expect(markScienceCardMastered(sc1, '__proto__', '2026-12-16')).toBe(sc1);

    // 3. 语文阅读理解 6 大支架：首通 +2 星，记入 readingDates 与 dailyPlayDates
    const rc1 = markChineseReadingCoachCompleted(sc1, 'rc-sum-1', '2026-12-16');
    expect(rc1.chinese.readingCoachIds).toEqual(['rc-sum-1']);
    expect(rc1.chinese.readingDates).toContain('2026-12-16');
    expect(rc1.totalStars).toBe(9);
    const rcDup = markChineseReadingCoachCompleted(rc1, 'rc-sum-1', '2026-12-16');
    expect(rcDup.totalStars).toBe(9);

    // 4. 语文基础 3 分钟快练：>=80% +2 星，<80% +1 星，累加统计
    const ld1 = recordChineseLanguageDrillSession(rc1, {
      total: 6,
      correct: 5,
      bestStreak: 4,
      date: '2026-12-16'
    });
    expect(ld1.totalStars).toBe(11); // 5/6 >= 80% -> +2 星
    expect(ld1.chinese.languageDrillStats).toEqual({
      sessions: 1,
      totalQuestions: 6,
      correctQuestions: 5,
      bestStreak: 4,
      lastDate: '2026-12-16'
    });

    const ld2 = recordChineseLanguageDrillSession(ld1, {
      total: 6,
      correct: 4,
      bestStreak: 2,
      date: '2026-12-17'
    });
    expect(ld2.totalStars).toBe(12); // 4/6 < 80% -> +1 星
    expect(ld2.chinese.languageDrillStats).toEqual({
      sessions: 2,
      totalQuestions: 12,
      correctQuestions: 9,
      bestStreak: 4,
      lastDate: '2026-12-17'
    });

    // 5. 云端转换：grade 必须转为字符串 ('4'/'5'/'6')，空 weakTags 省略以符合后端 Zod .strict()
    const cloud = toPortalCloudState(ld2);
    expect(cloud.mathMockExams).toHaveLength(3);
    expect(cloud.mathMockExams?.[0]?.grade).toBe('6');
    expect(cloud.mathMockExams?.[1]?.grade).toBe('5');
    expect('weakTags' in (cloud.mathMockExams?.[1] ?? {})).toBe(false);
    expect(cloud.mathMockExams?.[2]?.grade).toBe('4');
    expect(cloud.scienceCardIds).toEqual(['sci-space-1']);
    expect(cloud.chinese.readingCoachIds).toEqual(['rc-sum-1']);
    expect(cloud.chinese.languageDrillStats).toEqual(ld2.chinese.languageDrillStats);

    // 6. 云端反向还原与 JSON 导入导出完整保真
    const restoredCloud = applyPortalCloudState(createDefaultState(), cloud, '小星');
    expect(restoredCloud.mathMockExams).toEqual(ld2.mathMockExams);
    expect(restoredCloud.scienceCardIds).toEqual(['sci-space-1']);
    expect(restoredCloud.chinese.readingCoachIds).toEqual(['rc-sum-1']);
    expect(restoredCloud.chinese.languageDrillStats).toEqual(ld2.chinese.languageDrillStats);

    const jsonRes = importStateJson(exportStateJson(ld2));
    expect(jsonRes.ok).toBe(true);
    if (jsonRes.ok) {
      expect(jsonRes.state.mathMockExams).toEqual(ld2.mathMockExams);
      expect(jsonRes.state.scienceCardIds).toEqual(['sci-space-1']);
      expect(jsonRes.state.chinese.readingCoachIds).toEqual(['rc-sum-1']);
      expect(jsonRes.state.chinese.languageDrillStats).toEqual(ld2.chinese.languageDrillStats);
    }

    // 7. 归一化防御：危险键过滤、上限截断（40 / 120）与空统计省略
    const tooManyExams = Array.from({ length: 45 }, (_, i) => ({
      id: `exam-${i}`,
      grade: '4',
      term: 'midterm',
      score: 90,
      total: 100,
      durationSec: 600,
      completedAt: `2026-12-${String((i % 28) + 1).padStart(2, '0')}T00:${String(i).padStart(2, '0')}:00Z`
    }));
    expect(normalizeMathMockExams(tooManyExams)).toHaveLength(40);
    expect(
      normalizeScienceCardIds(['__proto__', 'constructor', ...Array.from({ length: 130 }, (_, i) => `s-${i}`)])
    ).toHaveLength(120);
    expect(
      normalizeReadingCoachIds(['prototype', ...Array.from({ length: 130 }, (_, i) => `r-${i}`)])
    ).toHaveLength(120);
    expect(
      normalizeLanguageDrillStats({
        sessions: 0,
        totalQuestions: 0,
        correctQuestions: 0,
        bestStreak: 0,
        lastDate: ''
      })
    ).toBeUndefined();
    expect(
      normalizeLanguageDrillStats({
        sessions: 3,
        totalQuestions: 18,
        correctQuestions: 25,
        bestStreak: 6,
        lastDate: '2026-12-16'
      })
    ).toEqual({
      sessions: 3,
      totalQuestions: 18,
      correctQuestions: 18,
      bestStreak: 6,
      lastDate: '2026-12-16'
    });
  });

  it('persists v11 weeklyPlan, alpacaRoom (never deducts totalStars), screenGuard, and chinese essayDrafts with cloud round-trip and child isolation', () => {
    const s0 = { ...createDefaultState(), totalStars: 20 };

    // 1. 每周陪学任务单配置 + 打卡切换
    const plan = createWeeklyPlanFromTemplate('g4-sprint', true);
    const s1 = updateWeeklyPlan(s0, plan);
    expect(s1.weeklyPlan?.enabled).toBe(true);
    expect(s1.weeklyPlan?.templateId).toBe('g4-sprint');
    const s2 = toggleWeeklyPlanTaskDone(s1, '2026-12-16', 'math-decimal');
    expect(s2.weeklyPlan?.completedByDate?.['2026-12-16']).toEqual(['math-decimal']);
    const s2Uncheck = toggleWeeklyPlanTaskDone(s2, '2026-12-16', 'math-decimal');
    expect(s2Uncheck.weeklyPlan?.completedByDate).toBeUndefined();

    // 2. 羊驼装扮小屋：正常兑换仅增 spentStars、绝不扣减 totalStars；余额不足或重复解锁安全拦截
    const s3 = unlockAlpacaRoomItem(s2, 'hat-scholar', 12);
    expect(s3.totalStars).toBe(20);
    expect(s3.alpacaRoom?.spentStars).toBe(12);
    expect(s3.alpacaRoom?.unlockedIds).toContain('hat-scholar');

    // 重复解锁同一物品幂等不重复扣费
    const s3Dup = unlockAlpacaRoomItem(s3, 'hat-scholar', 12);
    expect(s3Dup).toBe(s3);

    // 可用余额 20 - 12 = 8 < 18，防超额扣星直接返回原状态
    const s3Over = unlockAlpacaRoomItem(s3, 'hat-wizard', 18);
    expect(s3Over).toBe(s3);
    expect(s3Over.alpacaRoom?.spentStars).toBe(12);

    // 穿戴与卸下
    const s4 = equipAlpacaRoomItem(s3, 'hat', 'hat-scholar');
    expect(s4.alpacaRoom?.equipped.hat).toBe('hat-scholar');
    const s4Unequip = equipAlpacaRoomItem(s4, 'hat', '');
    expect(s4Unequip.alpacaRoom?.equipped.hat).toBeUndefined();

    // 3. 每日时长上限与睡前休眠锁
    const s5 = updateScreenGuardConfig(s4, {
      enabled: true,
      dailyLimitMinutes: 30,
      bedtimeEnabled: true,
      bedtimeStart: '21:30',
      bedtimeEnd: '06:30',
      unlockPin: '2468'
    });
    expect(s5.screenGuard).toMatchObject({
      enabled: true,
      dailyLimitMinutes: 30,
      bedtimeEnabled: true,
      bedtimeStart: '21:30',
      bedtimeEnd: '06:30',
      unlockPin: '2468'
    });

    // 4. 语文同步作文草稿：新草稿正文 >= 80 字首奖 +2 星并记录阅读/活跃日期；二次编辑不重复发星
    const longBody = '今天清晨走进校园，微风轻轻吹过操场边的大榕树，阳光穿过绿叶洒在跑道上，像一片片闪亮的金色小鱼鳞。同学们背着书包迎着朝阳跑进教室，琅琅书声很快响彻整栋教学楼，连窗台上的小绿植都精神抖擞。';
    expect(longBody.length).toBeGreaterThanOrEqual(80);
    const s6 = saveChineseEssayDraft(
      s5,
      {
        id: 'essay-1',
        topicId: 'topic-campus',
        title: '清晨的校园',
        outline: ['走进校门', '操场光影', '课堂书声'],
        draftText: longBody,
        quotedSentences: ['阳光穿过绿叶洒在跑道上'],
        updatedAt: '2026-12-16T08:00:00Z'
      },
      '2026-12-16'
    );
    expect(s6.totalStars).toBe(22);
    expect(s6.chinese.readingDates).toContain('2026-12-16');
    expect(s6.dailyPlayDates).toContain('2026-12-16');
    expect(s6.chinese.essayDrafts).toHaveLength(1);

    const s6Edit = saveChineseEssayDraft(
      s6,
      {
        id: 'essay-1',
        topicId: 'topic-campus',
        title: '清晨的校园（修改版）',
        outline: ['走进校门', '操场光影', '课堂书声'],
        draftText: `${longBody}我真喜欢充满活力的校园。`,
        updatedAt: '2026-12-16T08:10:00Z'
      },
      '2026-12-16'
    );
    expect(s6Edit.totalStars).toBe(22);
    expect(s6Edit.chinese.essayDrafts?.[0]?.title).toBe('清晨的校园（修改版）');

    // 4b. 回归（M3）：先存 0 字提纲（0 星），补写 >= 80 字正文（+2 星），第三次修改不重复发星；且提纲空槽位不错位
    const sOutlineOnly = saveChineseEssayDraft(
      s6Edit,
      {
        id: 'essay-outline-first',
        topicId: 'topic-spring',
        title: '春天的发现',
        outline: ['', '第二段经过', ''],
        draftText: '',
        updatedAt: '2026-12-16T08:20:00Z'
      },
      '2026-12-16'
    );
    expect(sOutlineOnly.totalStars).toBe(22);
    expect(
      sOutlineOnly.chinese.essayDrafts?.find((d) => d.id === 'essay-outline-first')?.outline
    ).toEqual(['', '第二段经过', '']);

    const sCompletedBody = saveChineseEssayDraft(
      sOutlineOnly,
      {
        id: 'essay-outline-first',
        topicId: 'topic-spring',
        title: '春天的发现',
        outline: ['', '第二段经过', ''],
        draftText: longBody,
        updatedAt: '2026-12-16T08:25:00Z'
      },
      '2026-12-16'
    );
    expect(sCompletedBody.totalStars).toBe(24);

    const sThirdEdit = saveChineseEssayDraft(
      sCompletedBody,
      {
        id: 'essay-outline-first',
        topicId: 'topic-spring',
        title: '春天的发现（润色版）',
        outline: ['开头总起', '第二段经过', '结尾抒情'],
        draftText: `${longBody}春天的脚步越来越近了。`,
        updatedAt: '2026-12-16T08:30:00Z'
      },
      '2026-12-16'
    );
    expect(sThirdEdit.totalStars).toBe(24);

    // 5. 云同步往返 + JSON 备份往返
    const cloud = toPortalCloudState(s6Edit);
    expect(cloud.weeklyPlan?.completedByDate?.['2026-12-16']).toEqual(['math-decimal']);
    expect(cloud.alpacaRoom?.spentStars).toBe(12);
    expect(cloud.screenGuard?.unlockPin).toBe('2468');
    expect(cloud.chinese.essayDrafts?.[0]?.id).toBe('essay-1');

    const restored = applyPortalCloudState(createDefaultState(), cloud, '小羊驼');
    expect(restored.weeklyPlan).toEqual(cloud.weeklyPlan);
    expect(restored.alpacaRoom).toEqual(cloud.alpacaRoom);
    expect(restored.screenGuard).toEqual(cloud.screenGuard);
    expect(restored.chinese.essayDrafts).toEqual(cloud.chinese.essayDrafts);

    const backupRes = importStateJson(exportStateJson(s6Edit));
    expect(backupRes.ok).toBe(true);
    if (backupRes.ok) {
      expect(backupRes.state.weeklyPlan).toEqual(s6Edit.weeklyPlan);
      expect(backupRes.state.alpacaRoom).toEqual(s6Edit.alpacaRoom);
      expect(backupRes.state.screenGuard).toEqual(s6Edit.screenGuard);
      expect(backupRes.state.chinese.essayDrafts).toEqual(s6Edit.chinese.essayDrafts);
    }

    // 6. 切孩子隔离：云端返回无 v11 可选字段的空档案时，必须清理旧孩子的 v11 字段防串档
    const emptyCloud = toPortalCloudState(createDefaultState());
    const switchedChild = applyPortalCloudState(s6Edit, emptyCloud, '二宝');
    expect(switchedChild.weeklyPlan).toBeUndefined();
    expect(switchedChild.alpacaRoom).toBeUndefined();
    expect(switchedChild.screenGuard).toBeUndefined();
    expect(switchedChild.chinese.essayDrafts).toBeUndefined();

    // 7. 删除草稿后清空字段不留空数组
    const deletedDraft = deleteChineseEssayDraft(s6Edit, 'essay-1');
    expect(deletedDraft.chinese.essayDrafts).toBeUndefined();

    // 8. 归一化危险键防护与截断
    expect(
      normalizeWeeklyPlan({
        enabled: true,
        templateId: 'unknown',
        days: { '1': ['__proto__', 'a', 'b', 'c', 'd', 'e', 'f', 'g'], '9': ['bad'] }
      })?.days
    ).toEqual({ '1': ['a', 'b', 'c', 'd', 'e', 'f'] });
    expect(
      normalizeAlpacaRoom({
        unlockedIds: ['__proto__', 'hat-scholar'],
        equipped: { hat: 'hat-scholar', constructor: 'evil' },
        spentStars: -5
      })
    ).toEqual({
      unlockedIds: ['hat-scholar'],
      equipped: { hat: 'hat-scholar' },
      spentStars: 0
    });
    expect(
      normalizeScreenGuard({
        enabled: true,
        dailyLimitMinutes: 999,
        bedtimeEnabled: true,
        bedtimeStart: '99:99',
        bedtimeEnd: '06:30',
        unlockPin: 'abcd'
      })
    ).toEqual({
      enabled: true,
      dailyLimitMinutes: 240,
      bedtimeEnabled: true,
      bedtimeStart: '21:30',
      bedtimeEnd: '06:30'
    });
    expect(
      normalizeChineseEssayDrafts([
        {
          id: '__proto__',
          topicId: 't1',
          title: '非法',
          outline: [],
          draftText: '',
          updatedAt: '2026-12-16'
        }
      ])
    ).toBeUndefined();
  });

  it('v17: records classicBookStats, broadcasts childFocusMode to localStorage, and merges backups non-destructively', () => {
    // 1. 快乐读书吧 recordClassicBookResult + normalizeClassicBookStats
    const s0 = createDefaultState();
    const r1 = recordClassicBookResult(
      s0,
      ['myth-pangu', 'myth-jingwei', 'myth-pangu', '__proto__'],
      4,
      5,
      undefined,
      '2026-12-22'
    );
    expect(r1.starsEarned).toBe(2); // 4/5 >= 80% -> +2 星
    expect(r1.state.totalStars).toBe(2);
    expect(r1.state.dailyPlayDates).toContain('2026-12-22');
    expect(r1.state.chinese.readingDates).toContain('2026-12-22');
    expect(r1.stats).toEqual({
      masteredIds: ['myth-pangu', 'myth-jingwei'],
      totalAnswered: 5,
      totalCorrect: 4,
      roundsCompleted: 1,
      updatedAt: '2026-12-22'
    });

    // 第二轮显式传入 starsEarned=3，累加统计并去重 masteredIds
    const r2 = recordClassicBookResult(
      r1.state,
      ['myth-jingwei', 'why-sky-blue'],
      3,
      5,
      3,
      '2026-12-23'
    );
    expect(r2.starsEarned).toBe(3);
    expect(r2.state.totalStars).toBe(5);
    expect(r2.stats).toEqual({
      masteredIds: ['myth-pangu', 'myth-jingwei', 'why-sky-blue'],
      totalAnswered: 10,
      totalCorrect: 7,
      roundsCompleted: 2,
      updatedAt: '2026-12-23'
    });

    // 归一化上限 80、过滤危险键与 totalCorrect <= totalAnswered clamp
    const normalized = normalizeClassicBookStats({
      masteredIds: [
        '__proto__',
        'constructor',
        ...Array.from({ length: 90 }, (_, i) => `cb-${i}`)
      ],
      totalAnswered: 10,
      totalCorrect: 99,
      roundsCompleted: 2,
      updatedAt: '2026-12-23'
    });
    expect(normalized?.masteredIds).toHaveLength(80);
    expect(normalized?.totalCorrect).toBe(10);

    // 云端双向转换 + JSON 往返 + 切孩子清空
    const cloud = toPortalCloudState(r2.state);
    expect(cloud.chinese.classicBookStats).toEqual(r2.stats);
    const restoredCloud = applyPortalCloudState(createDefaultState(), cloud, '小羊驼');
    expect(restoredCloud.chinese.classicBookStats).toEqual(r2.stats);

    const switchedChild = applyPortalCloudState(
      restoredCloud,
      toPortalCloudState(createDefaultState()),
      '二宝'
    );
    expect(switchedChild.chinese.classicBookStats).toBeUndefined();

    const jsonBack = importStateJson(exportStateJson(r2.state));
    expect(jsonBack.ok).toBe(true);
    if (jsonBack.ok) {
      expect(jsonBack.state.chinese.classicBookStats).toEqual(r2.stats);
    }

    // 2. 跨端极简模式广播 CHILD_FOCUS_MODE_STORAGE_KEY
    const mem = new Map<string, string>();
    const prevWindow = globalThis.window;
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      writable: true,
      value: {
        localStorage: {
          getItem: (k: string) => mem.get(k) ?? null,
          setItem: (k: string, v: string) => {
            mem.set(k, v);
          },
          removeItem: (k: string) => {
            mem.delete(k);
          }
        }
      }
    });
    try {
      syncChildFocusModeBroadcast(true);
      expect(mem.get(CHILD_FOCUS_MODE_STORAGE_KEY)).toBe('1');
      syncChildFocusModeBroadcast(false);
      expect(mem.get(CHILD_FOCUS_MODE_STORAGE_KEY)).toBe('0');

      const focused = setChildFocusMode(r2.state, true);
      expect(focused.childFocusMode).toBe(true);
      expect(mem.get(CHILD_FOCUS_MODE_STORAGE_KEY)).toBe('1');

      saveStateToBrowser(focused);
      expect(mem.get(CHILD_FOCUS_MODE_STORAGE_KEY)).toBe('1');

      mem.set(CHILD_FOCUS_MODE_STORAGE_KEY, '0');
      const loaded = loadStateFromBrowser();
      expect(loaded.childFocusMode).toBe(true);
      expect(mem.get(CHILD_FOCUS_MODE_STORAGE_KEY)).toBe('1');

      // 切换孩子或云端拉取 false 时自动广播 '0'
      const afterCloudOff = applyPortalCloudState(
        focused,
        toPortalCloudState(createDefaultState()),
        '二宝'
      );
      expect(afterCloudOff.childFocusMode).toBe(false);
      expect(mem.get(CHILD_FOCUS_MODE_STORAGE_KEY)).toBe('0');
    } finally {
      Object.defineProperty(globalThis, 'window', {
        configurable: true,
        writable: true,
        value: prevWindow
      });
    }

    // 3. 非破坏性备份合并 importMergedBackupState
    const curState: StarIslandState = {
      ...recordChineseStoryNote(
        recordLevelCompletion(createDefaultState(), 'bal-g4-1', 2, '2026-12-20'),
        'walking-tree',
        '当前保留的笔记',
        '2026-12-20'
      ),
      childName: '当前孩子',
      currentGrade: 5,
      eyeCareMode: true,
      childFocusMode: true,
      studyMinutesByDate: { '2026-12-20': 25, '2026-12-21': 15 }
    };
    const curWithClassic = recordClassicBookResult(
      curState,
      ['myth-pangu'],
      3,
      4,
      1,
      '2026-12-21'
    ).state;

    const incomingBackup: Partial<StarIslandState> = {
      childName: '旧设备昵称',
      currentGrade: 4,
      eyeCareMode: false,
      childFocusMode: false,
      totalStars: 20,
      completedLevels: {
        'bal-g4-1': { completedAt: '2026-12-19', attempts: 3, starsEarned: 2 },
        'pot-g4-1': { completedAt: '2026-12-21', attempts: 1, starsEarned: 3 }
      },
      dailyPlayDates: ['2026-12-19', '2026-12-22'],
      studyMinutesByDate: { '2026-12-20': 10, '2026-12-21': 40, '2026-12-22': 30 },
      chinese: {
        completedStoryIds: ['walking-tree', 'story-new'],
        storyNotes: {
          'walking-tree': '备份里的旧笔记不应覆盖当前',
          'story-new': '新增的备份笔记'
        },
        favoriteSentences: ['海上生明月'],
        readingDates: ['2026-12-19', '2026-12-22'],
        classicBookStats: {
          masteredIds: ['myth-nuwa', 'myth-pangu'],
          totalAnswered: 8,
          totalCorrect: 7,
          roundsCompleted: 2,
          updatedAt: '2026-12-22'
        }
      }
    };

    const mergedRes = importMergedBackupState(curWithClassic, incomingBackup);
    expect(mergedRes.addedLevels).toBe(1);
    expect(mergedRes.addedStars).toBe(20 - curWithClassic.totalStars);
    expect(mergedRes.mergedKeys).toEqual(
      expect.arrayContaining([
        'completedLevels',
        'dailyPlayDates',
        'chinese',
        'totalStars',
        'studyMinutesByDate'
      ])
    );

    // 不破坏当前孩子设备设置与已有笔记
    expect(mergedRes.state.childName).toBe('当前孩子');
    expect(mergedRes.state.currentGrade).toBe(5);
    expect(mergedRes.state.eyeCareMode).toBe(true);
    expect(mergedRes.state.childFocusMode).toBe(true);
    expect(mergedRes.state.totalStars).toBe(20);
    expect(mergedRes.state.completedLevels['bal-g4-1']).toEqual({
      completedAt: '2026-12-19',
      attempts: 3,
      starsEarned: 2
    });
    expect(mergedRes.state.completedLevels['pot-g4-1']).toEqual({
      completedAt: '2026-12-21',
      attempts: 1,
      starsEarned: 3
    });
    expect(mergedRes.state.dailyPlayDates).toEqual([
      '2026-12-19',
      '2026-12-20',
      '2026-12-21',
      '2026-12-22'
    ]);
    expect(mergedRes.state.studyMinutesByDate).toEqual({
      '2026-12-22': 30,
      '2026-12-21': 40,
      '2026-12-20': 25
    });
    expect(mergedRes.state.chinese.storyNotes).toEqual({
      'walking-tree': '当前保留的笔记',
      'story-new': '新增的备份笔记'
    });
    expect(mergedRes.state.chinese.classicBookStats).toEqual({
      masteredIds: ['myth-pangu', 'myth-nuwa'],
      totalAnswered: 8,
      totalCorrect: 7,
      roundsCompleted: 2,
      updatedAt: '2026-12-22'
    });
  });

  it('v18: records reciteDictationStats, speedSprintStats, idempotent claimAlpacaBadgeReward, cloud roundtrip, and backup merge', () => {
    const s0 = createDefaultState();

    // 1. 古诗/课文背诵默写填空：错题入池、后续答对自动从 wrongBlankIds 移除
    const d1 = recordReciteDictationResult(s0, {
      masteredBlankIds: ['poem-1-b1', 'poem-1-b1', '__proto__'],
      wrongBlankIds: ['poem-1-b2', 'poem-1-b3', 'constructor'],
      correctCount: 1,
      totalCount: 3,
      dateStr: '2026-12-22'
    });
    expect(d1.starsEarned).toBe(0); // 1/3 < 50%
    expect(d1.state.dailyPlayDates).toContain('2026-12-22');
    expect(d1.state.chinese.readingDates).toContain('2026-12-22');
    expect(d1.stats).toEqual({
      masteredBlankIds: ['poem-1-b1'],
      wrongBlankIds: ['poem-1-b2', 'poem-1-b3'],
      totalAnswered: 3,
      totalCorrect: 1,
      roundsCompleted: 1,
      updatedAt: '2026-12-22'
    });

    // 第二轮答对 poem-1-b2，应自动从 wrongBlankIds 移除并累加 +2 星（4/5 >= 80%）
    const d2 = recordReciteDictationResult(d1.state, {
      masteredBlankIds: ['poem-1-b2', 'poem-2-b1'],
      wrongBlankIds: ['poem-1-b2', 'poem-2-b2'],
      correctCount: 4,
      totalCount: 5,
      dateStr: '2026-12-23'
    });
    expect(d2.starsEarned).toBe(2);
    expect(d2.state.totalStars).toBe(2);
    expect(d2.stats).toEqual({
      masteredBlankIds: ['poem-1-b1', 'poem-1-b2', 'poem-2-b1'],
      wrongBlankIds: ['poem-1-b3', 'poem-2-b2'],
      totalAnswered: 8,
      totalCorrect: 5,
      roundsCompleted: 2,
      updatedAt: '2026-12-23'
    });

    // 2. 极速冲刺：刷新 bestScore/bestStreak，累加局数与答题数，更新最近薄弱类
    const sp1 = recordSpeedSprintResult(d2.state, {
      score: 78,
      streak: 6,
      correctCount: 8,
      totalCount: 10,
      weakCategoryIds: ['decimal-sub', '__proto__', 'unit-convert'],
      dateStr: '2026-12-23'
    });
    expect(sp1.starsEarned).toBe(1);
    expect(sp1.state.totalStars).toBe(3);
    expect(sp1.stats).toEqual({
      bestScore: 78,
      bestStreak: 6,
      totalRounds: 1,
      totalAnswered: 10,
      totalCorrect: 8,
      weakCategoryIds: ['decimal-sub', 'unit-convert'],
      updatedAt: '2026-12-23'
    });

    const sp2 = recordSpeedSprintResult(sp1.state, {
      score: 92,
      streak: 11,
      correctCount: 9,
      totalCount: 10,
      weakCategoryIds: ['angle-measure'],
      starsEarned: 3,
      dateStr: '2026-12-24'
    });
    expect(sp2.starsEarned).toBe(3);
    expect(sp2.state.totalStars).toBe(6);
    expect(sp2.state.dailyPlayDates).toContain('2026-12-24');
    expect(sp2.stats).toEqual({
      bestScore: 92,
      bestStreak: 11,
      totalRounds: 2,
      totalAnswered: 20,
      totalCorrect: 17,
      weakCategoryIds: ['angle-measure'],
      updatedAt: '2026-12-24'
    });

    // 3. 羊驼勋章领星幂等防刷
    const b1 = claimAlpacaBadgeReward(sp2.state, 'badge-streak-7', 5);
    expect(b1.claimed).toBe(true);
    expect(b1.alreadyClaimed).toBe(false);
    expect(b1.starsEarned).toBe(5);
    expect(b1.state.totalStars).toBe(11);
    expect(b1.state.claimedBadgeIds).toEqual(['badge-streak-7']);

    // 重复领取幂等返回原引用，绝不重复加星
    const b1Dup = claimAlpacaBadgeReward(b1.state, 'badge-streak-7', 5);
    expect(b1Dup.claimed).toBe(false);
    expect(b1Dup.alreadyClaimed).toBe(true);
    expect(b1Dup.starsEarned).toBe(0);
    expect(b1Dup.state).toBe(b1.state);

    // 危险键拒收
    const bBad = claimAlpacaBadgeReward(b1.state, '__proto__', 10);
    expect(bBad.claimed).toBe(false);
    expect(bBad.alreadyClaimed).toBe(false);
    expect(bBad.starsEarned).toBe(0);
    expect(bBad.state).toBe(b1.state);

    // 4. 归一化上限与 clamp 校验
    const normDict = normalizeReciteDictationStats({
      masteredBlankIds: Array.from({ length: 170 }, (_, i) => `m-${i}`),
      wrongBlankIds: Array.from({ length: 130 }, (_, i) => `w-${i}`),
      totalAnswered: 10,
      totalCorrect: 99,
      roundsCompleted: 2,
      updatedAt: '2026-12-24'
    });
    expect(normDict?.masteredBlankIds).toHaveLength(160);
    expect(normDict?.wrongBlankIds).toHaveLength(120);
    expect(normDict?.totalCorrect).toBe(10);

    const normSprint = normalizeSpeedSprintStats({
      bestScore: 150,
      bestStreak: 999,
      totalRounds: 3,
      totalAnswered: 10,
      totalCorrect: 20,
      weakCategoryIds: Array.from({ length: 20 }, (_, i) => `cat-${i}`),
      updatedAt: '2026-12-24'
    });
    expect(normSprint?.bestScore).toBe(100);
    expect(normSprint?.bestStreak).toBe(200);
    expect(normSprint?.totalCorrect).toBe(10);
    expect(normSprint?.weakCategoryIds).toHaveLength(12);

    expect(
      normalizeClaimedBadgeIds([
        '__proto__',
        ...Array.from({ length: 40 }, (_, i) => `b-${i}`)
      ])
    ).toHaveLength(32);

    // 5. 云端转换 + JSON 导出导入 + 切孩子彻底清理
    const cloud = toPortalCloudState(b1.state);
    expect(cloud.chinese.reciteDictationStats).toEqual(d2.stats);
    expect(cloud.speedSprintStats).toEqual(sp2.stats);
    expect(cloud.claimedBadgeIds).toEqual(['badge-streak-7']);

    const fromCloud = applyPortalCloudState(createDefaultState(), cloud, '小羊驼');
    expect(fromCloud.chinese.reciteDictationStats).toEqual(d2.stats);
    expect(fromCloud.speedSprintStats).toEqual(sp2.stats);
    expect(fromCloud.claimedBadgeIds).toEqual(['badge-streak-7']);

    const switched = applyPortalCloudState(
      fromCloud,
      toPortalCloudState(createDefaultState()),
      '二宝'
    );
    expect(switched.chinese.reciteDictationStats).toBeUndefined();
    expect(switched.speedSprintStats).toBeUndefined();
    expect(switched.claimedBadgeIds).toBeUndefined();

    const jsonRes = importStateJson(exportStateJson(b1.state));
    expect(jsonRes.ok).toBe(true);
    if (jsonRes.ok) {
      expect(jsonRes.state.chinese.reciteDictationStats).toEqual(d2.stats);
      expect(jsonRes.state.speedSprintStats).toEqual(sp2.stats);
      expect(jsonRes.state.claimedBadgeIds).toEqual(['badge-streak-7']);
    }

    // 6. 非破坏性备份合并 importMergedBackupState 无损合并 3 个新字段
    const merged = importMergedBackupState(b1.state, {
      speedSprintStats: {
        bestScore: 96,
        bestStreak: 9,
        totalRounds: 4,
        totalAnswered: 35,
        totalCorrect: 30,
        weakCategoryIds: ['fraction-cmp'],
        updatedAt: '2026-12-25'
      },
      claimedBadgeIds: ['badge-streak-7', 'badge-math-king'],
      chinese: {
        completedStoryIds: [],
        storyNotes: {},
        favoriteSentences: [],
        readingDates: [],
        reciteDictationStats: {
          masteredBlankIds: ['poem-1-b3', 'poem-3-b1'],
          wrongBlankIds: ['poem-3-b2'],
          totalAnswered: 12,
          totalCorrect: 10,
          roundsCompleted: 3,
          updatedAt: '2026-12-25'
        }
      }
    });
    expect(merged.mergedKeys).toEqual(
      expect.arrayContaining(['chinese', 'speedSprintStats', 'claimedBadgeIds'])
    );
    expect(merged.state.chinese.reciteDictationStats).toEqual({
      masteredBlankIds: ['poem-1-b1', 'poem-1-b2', 'poem-2-b1', 'poem-1-b3', 'poem-3-b1'],
      wrongBlankIds: ['poem-3-b2', 'poem-2-b2'],
      totalAnswered: 12,
      totalCorrect: 10,
      roundsCompleted: 3,
      updatedAt: '2026-12-25'
    });
    expect(merged.state.speedSprintStats).toEqual({
      bestScore: 96,
      bestStreak: 11,
      totalRounds: 4,
      totalAnswered: 35,
      totalCorrect: 30,
      weakCategoryIds: ['fraction-cmp'],
      updatedAt: '2026-12-25'
    });
    expect(merged.state.claimedBadgeIds).toEqual(['badge-streak-7', 'badge-math-king']);

    // 7. 复错回流 & 严格互斥：已掌握字再次答错时移出 masteredBlankIds 并回到 wrongBlankIds
    const relapse = recordReciteDictationResult(d2.state, {
      masteredBlankIds: [],
      wrongBlankIds: ['poem-1-b1'],
      correctCount: 0,
      totalCount: 1,
      dateStr: '2026-12-24'
    });
    expect(relapse.stats.masteredBlankIds).not.toContain('poem-1-b1');
    expect(relapse.stats.wrongBlankIds).toContain('poem-1-b1');

    // normalizeReciteDictationStats 对重叠脏数据保证严格互斥（wrong 优先防错字被吞）
    const normOverlap = normalizeReciteDictationStats({
      masteredBlankIds: ['b-1', 'b-2'],
      wrongBlankIds: ['b-2', 'b-3'],
      totalAnswered: 3,
      totalCorrect: 2,
      roundsCompleted: 1,
      updatedAt: '2026-12-24'
    });
    expect(normOverlap?.masteredBlankIds).toEqual(['b-1']);
    expect(normOverlap?.wrongBlankIds).toEqual(['b-2', 'b-3']);

    // 备份合并中较新一方复错回流时，同步将该字从合并后的 masteredBlankIds 剔除
    const mergedRelapse = importMergedBackupState(d2.state, {
      chinese: {
        completedStoryIds: [],
        storyNotes: {},
        favoriteSentences: [],
        readingDates: [],
        reciteDictationStats: {
          masteredBlankIds: ['poem-1-b2'],
          wrongBlankIds: ['poem-1-b1'],
          totalAnswered: 9,
          totalCorrect: 5,
          roundsCompleted: 3,
          updatedAt: '2026-12-25'
        }
      }
    });
    expect(mergedRelapse.state.chinese.reciteDictationStats?.masteredBlankIds).not.toContain(
      'poem-1-b1'
    );
    expect(mergedRelapse.state.chinese.reciteDictationStats?.wrongBlankIds).toContain('poem-1-b1');
  });
});
