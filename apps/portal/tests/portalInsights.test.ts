import { describe, expect, it } from 'vitest';
import { CHINESE_SENTENCES, CHINESE_STORIES } from '../src/data/chineseReading';
import {
  BALANCE_LEVELS,
  GEOMETRY_LEVELS,
  GRADE_META,
  LOGIC_LEVELS,
  POTION_LEVELS
} from '../src/data/levels';
import {
  buildChineseGradeSummaries,
  buildRecentActivityDays,
  countValidCompletedStories,
  getRecommendedMathLevel
} from '../src/engine/portalInsights';
import type { LevelCompletionRecord } from '../src/types/game';

function markDone(levelIds: string[]): Record<string, LevelCompletionRecord> {
  const out: Record<string, LevelCompletionRecord> = {};
  for (const id of levelIds) {
    out[id] = {
      completedAt: '2026-12-08',
      attempts: 1,
      starsEarned: 2
    };
  }
  return out;
}

describe('portalInsights pure engine', () => {
  describe('getRecommendedMathLevel', () => {
    it('recommends the first balance level for each grade when progress is empty', () => {
      for (const grade of [4, 5, 6] as const) {
        const firstBal = BALANCE_LEVELS.find((l) => l.grade === grade)!;
        const total =
          BALANCE_LEVELS.filter((l) => l.grade === grade).length +
          POTION_LEVELS.filter((l) => l.grade === grade).length +
          GEOMETRY_LEVELS.filter((l) => l.grade === grade).length +
          LOGIC_LEVELS.filter((l) => l.grade === grade).length;

        const rec = getRecommendedMathLevel(grade, {});
        expect(rec).toEqual({
          workshopId: 'balance',
          workshopLabel: '魔法天平屋',
          levelId: firstBal.id,
          levelTitle: firstBal.title,
          allGradeDone: false,
          gradeDone: 0,
          gradeTotal: total
        });
      }
    });

    it('advances across workshops in order balance -> potion -> geometry -> logic', () => {
      const g4Bal = BALANCE_LEVELS.filter((l) => l.grade === 4);
      const g4Pot = POTION_LEVELS.filter((l) => l.grade === 4);
      const g4Geo = GEOMETRY_LEVELS.filter((l) => l.grade === 4);
      const g4Log = LOGIC_LEVELS.filter((l) => l.grade === 4);

      const afterBal = getRecommendedMathLevel(4, markDone(g4Bal.map((l) => l.id)));
      expect(afterBal.workshopId).toBe('potion');
      expect(afterBal.workshopLabel).toBe('魔药拆拼台');
      expect(afterBal.levelId).toBe(g4Pot[0]!.id);
      expect(afterBal.allGradeDone).toBe(false);
      expect(afterBal.gradeDone).toBe(g4Bal.length);

      const afterPot = getRecommendedMathLevel(
        4,
        markDone([...g4Bal, ...g4Pot].map((l) => l.id))
      );
      expect(afterPot.workshopId).toBe('geometry');
      expect(afterPot.workshopLabel).toBe('空间割补屋');
      expect(afterPot.levelId).toBe(g4Geo[0]!.id);
      expect(afterPot.allGradeDone).toBe(false);

      const afterGeo = getRecommendedMathLevel(
        4,
        markDone([...g4Bal, ...g4Pot, ...g4Geo].map((l) => l.id))
      );
      expect(afterGeo.workshopId).toBe('logic');
      expect(afterGeo.workshopLabel).toBe('逻辑侦探社');
      expect(afterGeo.levelId).toBe(g4Log[0]!.id);
      expect(afterGeo.allGradeDone).toBe(false);

      // Grade 4 completions do not advance Grade 5 recommendations
      const g5FirstBal = BALANCE_LEVELS.find((l) => l.grade === 5)!;
      const g5Rec = getRecommendedMathLevel(
        5,
        markDone([...g4Bal, ...g4Pot, ...g4Geo].map((l) => l.id))
      );
      expect(g5Rec.workshopId).toBe('balance');
      expect(g5Rec.levelId).toBe(g5FirstBal.id);
      expect(g5Rec.gradeDone).toBe(0);
    });

    it('falls back to the first balance level with allGradeDone=true when grade is fully completed', () => {
      const g5Ids = [
        ...BALANCE_LEVELS.filter((l) => l.grade === 5),
        ...POTION_LEVELS.filter((l) => l.grade === 5),
        ...GEOMETRY_LEVELS.filter((l) => l.grade === 5),
        ...LOGIC_LEVELS.filter((l) => l.grade === 5)
      ].map((l) => l.id);
      const firstG5Bal = BALANCE_LEVELS.find((l) => l.grade === 5)!;

      const rec = getRecommendedMathLevel(5, markDone(g5Ids));
      expect(rec.workshopId).toBe('balance');
      expect(rec.workshopLabel).toBe('魔法天平屋');
      expect(rec.levelId).toBe(firstG5Bal.id);
      expect(rec.levelTitle).toBe(firstG5Bal.title);
      expect(rec.allGradeDone).toBe(true);
      expect(rec.gradeDone).toBe(rec.gradeTotal);
    });
  });

  describe('buildRecentActivityDays', () => {
    it('generates a strictly ascending 14-day window across month/year boundary ending on today', () => {
      const refToday = new Date(2027, 0, 5, 19, 30);
      const summary = buildRecentActivityDays(
        ['2026-12-23', '2027-01-05'],
        ['2026-12-31'],
        14,
        refToday
      );

      expect(summary.days).toHaveLength(14);
      expect(summary.days[0]).toEqual({
        dateKey: '2026-12-23',
        shortLabel: '12/23',
        weekdayLabel: '三',
        active: true,
        isToday: false,
        subjects: ['math']
      });
      expect(summary.days[8]).toEqual({
        dateKey: '2026-12-31',
        shortLabel: '12/31',
        weekdayLabel: '四',
        active: true,
        isToday: false,
        subjects: ['chinese']
      });
      expect(summary.days[13]).toEqual({
        dateKey: '2027-01-05',
        shortLabel: '1/5',
        weekdayLabel: '二',
        active: true,
        isToday: true,
        subjects: ['math']
      });
      for (let i = 1; i < summary.days.length; i += 1) {
        expect(summary.days[i - 1]!.dateKey < summary.days[i]!.dateKey).toBe(true);
        expect(summary.days[i - 1]!.isToday).toBe(false);
      }
      expect(summary.activeDaysCount).toBe(3);
    });

    it('deduplicates merged play/reading dates and ignores invalid date strings', () => {
      const refToday = new Date(2027, 0, 5, 9, 0);
      const summary = buildRecentActivityDays(
        ['2027-01-05', '2027-01-05', 'invalid', '', '2026-02-31', '2026-11-01'],
        ['2027-01-05', ' 2027-01-04 ', 'not-a-date'],
        14,
        refToday
      );

      expect(summary.activeDaysCount).toBe(2);
      expect(summary.currentStreak).toBe(2);
    });

    it('computes currentStreak accurately for active today, yesterday-only grace, and broken streaks', () => {
      const refToday = new Date(2027, 0, 5, 10, 0);

      // 今天活跃 + 昨天活跃 + 前天断档 -> currentStreak === 2
      const activeTodayAndYesterday = buildRecentActivityDays(
        ['2027-01-05', '2027-01-02'],
        ['2027-01-04'],
        14,
        refToday
      );
      expect(activeTodayAndYesterday.currentStreak).toBe(2);

      // 今天未活跃、昨天和前天活跃 -> currentStreak === 2
      const activeYesterdayAndBefore = buildRecentActivityDays(
        ['2027-01-03'],
        ['2027-01-04'],
        14,
        refToday
      );
      expect(activeYesterdayAndBefore.currentStreak).toBe(2);

      // 今天昨天均未活跃、更早活跃 -> currentStreak === 0
      const brokenStreak = buildRecentActivityDays(
        ['2027-01-02', '2027-01-01'],
        ['2026-12-30'],
        14,
        refToday
      );
      expect(brokenStreak.currentStreak).toBe(0);
    });

    it('merges English and math-review activity dates and handles NaN count safely', () => {
      const refToday = new Date(2027, 0, 5, 10, 0);
      const summary = buildRecentActivityDays(
        ['2027-01-05'],
        ['2027-01-04'],
        Number.NaN,
        refToday,
        {
          englishDates: ['2027-01-03', '2027-01-05'],
          mathReviewDates: ['2027-01-02', '2027-01-05']
        }
      );

      expect(summary.days).toHaveLength(14);
      expect(summary.activeDaysCount).toBe(4);
      expect(summary.currentStreak).toBe(4);
      expect(summary.days[13]?.subjects).toEqual(['math', 'english', 'mathReview']);
      expect(summary.days[12]?.subjects).toEqual(['chinese']);
      expect(summary.days[11]?.subjects).toEqual(['english']);
      expect(summary.days[10]?.subjects).toEqual(['mathReview']);
    });
  });

  describe('countValidCompletedStories', () => {
    it('deduplicates IDs and ignores unknown legacy story IDs', () => {
      expect(
        countValidCompletedStories([
          'walking-tree',
          ' walking-tree ',
          'g4-rain-alley',
          'unknown-story-id',
          ''
        ])
      ).toBe(2);
    });
  });

  describe('buildChineseGradeSummaries', () => {
    it('returns summaries for grades [4, 5, 6] with synced story counts and 12 sentences each', () => {
      const summaries = buildChineseGradeSummaries([], []);
      expect(summaries).toHaveLength(3);
      expect(summaries.map((s) => s.grade)).toEqual([4, 5, 6]);

      for (const item of summaries) {
        const expectedStories = CHINESE_STORIES.filter((s) => s.grade === item.grade).length;
        expect(item.label).toBe(GRADE_META[item.grade].label);
        expect(item.doneCount).toBe(0);
        expect(item.totalCount).toBe(expectedStories);
        expect(item.percent).toBe(0);
        expect(item.favoriteCount).toBe(0);
        expect(item.totalSentences).toBe(12);
      }
    });

    it('isolates grade progress strictly so Grade 5 stories/sentences never count toward Grade 4', () => {
      const g5Stories = CHINESE_STORIES.filter((s) => s.grade === 5).map((s) => s.id);
      const g5Sentences = CHINESE_SENTENCES.filter((s) => s.grade === 5).map((s) => s.title);

      const summaries = buildChineseGradeSummaries(
        [g5Stories[0]!, g5Stories[1]!, g5Stories[0]!, 'non-existent-story'],
        [g5Sentences[0]!, g5Sentences[1]!, g5Sentences[2]!, g5Sentences[0]!, '不存在的金句']
      );

      const g4 = summaries.find((s) => s.grade === 4)!;
      const g5 = summaries.find((s) => s.grade === 5)!;
      const g6 = summaries.find((s) => s.grade === 6)!;

      expect(g4.doneCount).toBe(0);
      expect(g4.percent).toBe(0);
      expect(g4.favoriteCount).toBe(0);

      expect(g5.doneCount).toBe(2);
      expect(g5.percent).toBe(Math.round((2 / g5Stories.length) * 100));
      expect(g5.favoriteCount).toBe(3);

      expect(g6.doneCount).toBe(0);
      expect(g6.percent).toBe(0);
      expect(g6.favoriteCount).toBe(0);
    });
  });
});
