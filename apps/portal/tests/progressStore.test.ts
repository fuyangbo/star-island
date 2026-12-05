import { describe, expect, it } from 'vitest';
import {
  applyPortalCloudState,
  createDefaultState,
  exportStateJson,
  importStateJson,
  recordChineseStoryNote,
  recordLevelCompletion,
  recordTeacherRound,
  sanitizeSubjectUrl,
  toggleEyeCareMode,
  toggleFavoriteSentence,
  toggleSoundEnabled,
  toPortalCloudState,
  updateSubjectLinks
} from '../src/store/progressStore';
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
});
