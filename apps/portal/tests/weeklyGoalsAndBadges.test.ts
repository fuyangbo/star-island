import { describe, expect, it } from 'vitest';
import {
  createDefaultState,
  markChineseReadingCoachCompleted,
  markPoetryMastered,
  markScienceCardMastered,
  recordChineseLanguageDrillSession,
  recordChineseStoryNote,
  recordCurriculumMistake,
  recordFocusDailySnapshot,
  recordLevelCompletion,
  recordMathMockExam,
  recordMentalMathRound
} from '../src/store/progressStore';
import type { EnglishConnectedSummary, MathLiveSummary } from '../src/utils/crossSubjectApi';
import {
  computeWeeklyGoalsAndBadges,
  getRecentBeijingDateKeys,
  summarizeMentalMathAndFocus,
  summarizeV10Extensions
} from '../src/utils/weeklyGoalsAndBadges';

// 北京时间 2026-12-15 12:00:00 (UTC 04:00:00)
const FIXED_NOW_MS = Date.UTC(2026, 11, 15, 4, 0, 0);

describe('weeklyGoalsAndBadges', () => {
  it('computes 7 ascending Beijing calendar date keys cleanly', () => {
    const days = getRecentBeijingDateKeys(7, FIXED_NOW_MS);
    expect(days).toEqual([
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
      '2026-12-13',
      '2026-12-14',
      '2026-12-15'
    ]);
  });

  it('starts with 0 goals completed and 0 badges unlocked on an empty state, degrading gracefully offline', () => {
    const report = computeWeeklyGoalsAndBadges({
      state: createDefaultState(),
      englishSummary: { status: 'offline' },
      mathSummary: { status: 'offline' },
      nowMs: FIXED_NOW_MS
    });

    expect(report.goals).toHaveLength(4);
    expect(report.goalsCompletedCount).toBe(0);
    expect(report.goals.find((g) => g.id === 'english')?.offline).toBe(true);
    expect(report.badges).toHaveLength(6);
    expect(report.badges.map((b) => b.title)).toEqual([
      '口算小闪电',
      '诗韵小书童',
      '英语领航员',
      '零错小卫士',
      '护眼专注星',
      '全科小达人'
    ]);
    expect(report.badgesUnlockedCount).toBe(0);
  });

  it('calculates weekly light goals and unlocks all 6 alpaca badges accurately', () => {
    let state = createDefaultState();

    // 近 7 天口算 3 局（其中 1 局为 8 天前的历史记录，不计入近 7 天但计入累计）
    state = recordMentalMathRound(state, {
      date: '2026-12-01',
      accuracy: 80,
      streak: 5,
      correct: 8,
      total: 10,
      seconds: 100
    });
    state = recordMentalMathRound(state, {
      date: '2026-12-12',
      accuracy: 90,
      streak: 7,
      correct: 9,
      total: 10,
      seconds: 85
    });
    state = recordMentalMathRound(state, {
      date: '2026-12-14',
      accuracy: 100,
      streak: 10,
      correct: 10,
      total: 10,
      seconds: 70
    });
    state = recordMentalMathRound(state, {
      date: '2026-12-15',
      accuracy: 90,
      streak: 6,
      correct: 9,
      total: 10,
      seconds: 75
    });

    // 近 7 天语文精读 + 古诗 2 天且掌握 5 道古诗题
    state = recordChineseStoryNote(state, 'walking-tree', '小鹿真热心', '2026-12-13');
    for (const id of ['pq-g4-1', 'pq-g4-2', 'pq-g4-3', 'pq-g4-4', 'pq-g4-5']) {
      state = markPoetryMastered(state, id, '2026-12-15');
    }

    // 同步数学错题先错后攻克 -> 点亮「零错小卫士」
    state = recordCurriculumMistake(state, 'cur-g4u-u1-1', FIXED_NOW_MS - 3600_000);
    state = recordLevelCompletion(state, 'cur-g4u-u1-1', 2, '2026-12-15');

    // 近 7 天护眼专注 3 轮（60 分钟）
    state = recordFocusDailySnapshot(state, { date: '2026-12-13', sessions: 1, minutes: 20 });
    state = recordFocusDailySnapshot(state, { date: '2026-12-15', sessions: 2, minutes: 40 });

    const englishSummary: EnglishConnectedSummary = {
      status: 'connected',
      role: 'parent',
      childName: '小米',
      weekTasks: 2,
      weekQuizzes: 1,
      dueReviews: 0,
      masteredLessons: 3,
      totalLessons: 32,
      mastered4A: 2,
      total4A: 16,
      mastered4B: 1,
      total4B: 16,
      readerCompletedCount: 2,
      readerTotalCount: 12,
      activityDates: ['2026-12-14', '2026-12-15']
    };

    const mathSummary: MathLiveSummary = {
      status: 'connected',
      childName: '小米',
      paperCount: 2,
      pendingPapers: 0,
      dueReviews: 0,
      recentActivityDates: ['2026-12-15'],
      topErrorReasons: []
    };

    const summary = summarizeMentalMathAndFocus(state, FIXED_NOW_MS);
    expect(summary.mentalMathWeekRounds).toBe(3);
    expect(summary.mentalMathTotalRounds).toBe(4);
    expect(summary.mentalMathBestAccuracy).toBe(100);
    expect(summary.mentalMathBestStreak).toBe(10);
    expect(summary.mentalMathBestSeconds).toBe(70);
    expect(summary.focusWeekSessions).toBe(3);
    expect(summary.focusWeekMinutes).toBe(60);
    expect(summary.focusTotalSessions).toBe(3);
    expect(summary.focusTotalMinutes).toBe(60);

    const report = computeWeeklyGoalsAndBadges({
      state,
      englishSummary,
      mathSummary,
      nowMs: FIXED_NOW_MS
    });

    expect(report.goalsCompletedCount).toBe(4);
    expect(report.goals.every((g) => g.done)).toBe(true);
    expect(report.badgesUnlockedCount).toBe(6);
    expect(report.badges.every((b) => b.unlocked)).toBe(true);
  });

  it('summarizes v10 mock exams, tape diagrams, reading coach, language drill and science cards cleanly', () => {
    const empty = summarizeV10Extensions(createDefaultState());
    expect(empty).toEqual({
      mockExamCount: 0,
      mockExamBestScore: null,
      tapeDiagramMasteredCount: 0,
      tapeDiagramTotal: 18,
      readingCoachMasteredCount: 0,
      readingCoachTotal: 12,
      languageDrillSessions: 0,
      languageDrillAccuracy: null,
      languageDrillBestStreak: 0,
      scienceCardsMasteredCount: 0,
      scienceCardsTotal: 24
    });

    let state = createDefaultState();
    state = recordLevelCompletion(state, 'tape-sd-1', 2, '2026-12-15');
    state = recordMathMockExam(
      state,
      {
        id: 'mock-1',
        grade: 4,
        term: 'midterm',
        score: 90,
        total: 100,
        durationSec: 500,
        completedAt: '2026-12-15T08:00:00Z',
        weakTags: []
      },
      [],
      '2026-12-15'
    );
    state = markChineseReadingCoachCompleted(state, 'rc-sum-1', '2026-12-15');
    state = recordChineseLanguageDrillSession(state, {
      total: 6,
      correct: 5,
      bestStreak: 3,
      date: '2026-12-15'
    });
    state = markScienceCardMastered(state, 'sci-space-1', '2026-12-15');

    const summary = summarizeV10Extensions(state);
    expect(summary.mockExamCount).toBe(1);
    expect(summary.mockExamBestScore).toBe(90);
    expect(summary.tapeDiagramMasteredCount).toBe(1);
    expect(summary.readingCoachMasteredCount).toBe(1);
    expect(summary.languageDrillSessions).toBe(1);
    expect(summary.languageDrillAccuracy).toBe(83);
    expect(summary.languageDrillBestStreak).toBe(3);
    expect(summary.scienceCardsMasteredCount).toBe(1);
  });
});
