import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  claimAlpacaBadgeReward,
  createDefaultState
} from '../src/store/progressStore';
import type { LevelCompletionRecord, StarIslandState } from '../src/types/game';
import {
  ALPACA_HALL_BADGE_FILTERS,
  buildCrossAppStreakCalendar,
  evaluateAlpacaBadgeHall,
  isValidIsoDate,
  shiftIsoDate,
  type AlpacaHallBadge
} from '../src/utils/alpacaBadges';
import type { CrossSubjectOverview } from '../src/utils/grade4Heatmap';
import { CURRICULUM_UNITS, getCurriculumCatalogForUnit } from '../src/data/curriculumCatalog';

// 北京时间 2026-03-02 12:00:00 (UTC 04:00:00)
const FIXED_NOW_MS = Date.UTC(2026, 2, 2, 4, 0, 0);

function makeCompletedRecord(at = '2026-03-02T04:00:00.000Z'): LevelCompletionRecord {
  return {
    completedAt: at,
    attempts: 1,
    starsEarned: 2
  };
}

function findBadge(badges: AlpacaHallBadge[], id: string): AlpacaHallBadge {
  const found = badges.find((b) => b.id === id);
  if (!found) {
    throw new Error(`Expected badge ${id} to exist`);
  }
  return found;
}

function buildStateWithMasteredGrade4Units(unitCount: number): StarIslandState {
  const state = createDefaultState();
  const grade4Units = CURRICULUM_UNITS.filter((u) => u.grade === 4).slice(0, unitCount);
  const completedLevels: Record<string, LevelCompletionRecord> = {};
  for (const unit of grade4Units) {
    for (const lvl of getCurriculumCatalogForUnit(unit.unitId)) {
      completedLevels[lvl.id] = makeCompletedRecord();
    }
  }
  return {
    ...state,
    completedLevels
  };
}

describe('alpacaBadges - 12 枚四年级勋章契约与唯一性', () => {
  it('默认空状态下恰好返回 12 枚 ID 唯一、奖励 3-8 星、分类完整的未解锁勋章', () => {
    const state = createDefaultState();
    const report = evaluateAlpacaBadgeHall(state, null, { nowMs: FIXED_NOW_MS });

    expect(report.totalCount).toBe(12);
    expect(report.badges).toHaveLength(12);
    expect(report.unlockedCount).toBe(0);
    expect(report.claimedCount).toBe(0);
    expect(report.claimableCount).toBe(0);
    expect(report.claimableStars).toBe(0);

    const ids = new Set(report.badges.map((b) => b.id));
    const titles = new Set(report.badges.map((b) => b.title));
    expect(ids.size).toBe(12);
    expect(titles.size).toBe(12);

    const categories = new Set(report.badges.map((b) => b.category));
    expect(categories).toEqual(new Set(['habit', 'math', 'chinese', 'english', 'cross']));
    expect(ALPACA_HALL_BADGE_FILTERS.map((f) => f.id)).toEqual([
      'all',
      'habit',
      'math',
      'chinese',
      'english',
      'cross'
    ]);

    for (const badge of report.badges) {
      expect(badge.rewardStars).toBeGreaterThanOrEqual(3);
      expect(badge.rewardStars).toBeLessThanOrEqual(8);
      expect(badge.description.trim().length).toBeGreaterThan(6);
      expect(badge.actionLabel.trim().length).toBeGreaterThan(2);
      expect(badge.targetAction.trim().length).toBeGreaterThan(2);
      expect(badge.unlocked).toBe(false);
      expect(badge.claimed).toBe(false);
      expect(badge.claimable).toBe(false);
      expect(badge.progressPct).toBeGreaterThanOrEqual(0);
      expect(badge.progressPct).toBeLessThanOrEqual(100);
    }
  });
});

describe('alpacaBadges - 12 枚徽章逐枚解锁边界验证', () => {
  it('1 & 2. 三日小火苗 (>=3天) 与 七日坚持王 (>=7天)', () => {
    const twoDaysState: StarIslandState = {
      ...createDefaultState(),
      dailyPlayDates: ['2026-03-01', '2026-03-02']
    };
    const r2 = evaluateAlpacaBadgeHall(twoDaysState, null, { nowMs: FIXED_NOW_MS });
    expect(findBadge(r2.badges, 'badge-streak-3').unlocked).toBe(false);
    expect(findBadge(r2.badges, 'badge-streak-3').current).toBe(2);

    const threeDaysState: StarIslandState = {
      ...createDefaultState(),
      dailyPlayDates: ['2026-02-28', '2026-03-01', '2026-03-02']
    };
    const r3 = evaluateAlpacaBadgeHall(threeDaysState, null, { nowMs: FIXED_NOW_MS });
    expect(findBadge(r3.badges, 'badge-streak-3').unlocked).toBe(true);
    expect(findBadge(r3.badges, 'badge-streak-3').rewardStars).toBe(3);
    expect(findBadge(r3.badges, 'badge-streak-7').unlocked).toBe(false);

    const sixDaysState: StarIslandState = {
      ...createDefaultState(),
      dailyPlayDates: [
        '2026-02-25',
        '2026-02-26',
        '2026-02-27',
        '2026-02-28',
        '2026-03-01',
        '2026-03-02'
      ]
    };
    const r6 = evaluateAlpacaBadgeHall(sixDaysState, null, { nowMs: FIXED_NOW_MS });
    expect(findBadge(r6.badges, 'badge-streak-7').unlocked).toBe(false);

    const sevenDaysState: StarIslandState = {
      ...sixDaysState,
      dailyPlayDates: ['2026-02-24', ...sixDaysState.dailyPlayDates]
    };
    const r7 = evaluateAlpacaBadgeHall(sevenDaysState, null, { nowMs: FIXED_NOW_MS });
    expect(findBadge(r7.badges, 'badge-streak-7').unlocked).toBe(true);
    expect(findBadge(r7.badges, 'badge-streak-7').rewardStars).toBe(6);
  });

  it('3. 四年级计算小达人（口算营 + 计算满分冲关合计 >= 2 轮）', () => {
    const oneRoundState: StarIslandState = {
      ...createDefaultState(),
      mentalMath: {
        totalRounds: 1,
        bestAccuracy: 90,
        bestStreak: 8,
        daily: {}
      }
    };
    const r1 = evaluateAlpacaBadgeHall(oneRoundState, null, { nowMs: FIXED_NOW_MS });
    expect(findBadge(r1.badges, 'badge-math-calc').unlocked).toBe(false);
    expect(findBadge(r1.badges, 'badge-math-calc').progressPct).toBe(50);

    const twoRoundsState: StarIslandState = {
      ...oneRoundState,
      speedSprintStats: {
        bestScore: 95,
        bestStreak: 12,
        totalRounds: 1,
        totalAnswered: 15,
        totalCorrect: 14,
        weakCategoryIds: [],
        updatedAt: '2026-03-02'
      }
    };
    const r2 = evaluateAlpacaBadgeHall(twoRoundsState, null, { nowMs: FIXED_NOW_MS });
    const badge = findBadge(r2.badges, 'badge-math-calc');
    expect(badge.unlocked).toBe(true);
    expect(badge.current).toBe(2);
    expect(badge.targetAction).toBe('route:speed-sprint');
  });

  it('4. 几何图形建筑师（gsp-/spatial-/angcalc-/mulchart- 合计 >= 5 关）', () => {
    const fourState: StarIslandState = {
      ...createDefaultState(),
      completedLevels: {
        'gsp-1': makeCompletedRecord(),
        'spatial-1': makeCompletedRecord(),
        'angcalc-1': makeCompletedRecord(),
        'mulchart-1': makeCompletedRecord(),
        'calc-1': makeCompletedRecord() // 非几何空间实验室，不计入
      }
    };
    const r4 = evaluateAlpacaBadgeHall(fourState, null, { nowMs: FIXED_NOW_MS });
    expect(findBadge(r4.badges, 'badge-math-geo').unlocked).toBe(false);
    expect(findBadge(r4.badges, 'badge-math-geo').current).toBe(4);

    const fiveState: StarIslandState = {
      ...fourState,
      completedLevels: {
        ...fourState.completedLevels,
        'mulchart-2': makeCompletedRecord()
      }
    };
    const r5 = evaluateAlpacaBadgeHall(fiveState, null, { nowMs: FIXED_NOW_MS });
    expect(findBadge(r5.badges, 'badge-math-geo').unlocked).toBe(true);
    expect(findBadge(r5.badges, 'badge-math-geo').current).toBe(5);
  });

  it('5. 数学同步小先锋（四年级同步 pep-g4u-/pep-g4d- 通关 >= 10 关）', () => {
    const nineLevels: Record<string, LevelCompletionRecord> = {};
    for (let i = 1; i <= 5; i += 1) {
      nineLevels[`pep-g4u-u1-${i}`] = makeCompletedRecord();
    }
    for (let i = 1; i <= 4; i += 1) {
      nineLevels[`pep-g4d-u1-${i}`] = makeCompletedRecord();
    }
    nineLevels['pep-g5u-u1-1'] = makeCompletedRecord(); // 五年级不计入

    const s9: StarIslandState = { ...createDefaultState(), completedLevels: nineLevels };
    const r9 = evaluateAlpacaBadgeHall(s9, null, { nowMs: FIXED_NOW_MS });
    expect(findBadge(r9.badges, 'badge-math-sync').unlocked).toBe(false);
    expect(findBadge(r9.badges, 'badge-math-sync').current).toBe(9);

    const s10: StarIslandState = {
      ...s9,
      completedLevels: { ...nineLevels, 'pep-g4d-u1-5': makeCompletedRecord() }
    };
    const r10 = evaluateAlpacaBadgeHall(s10, null, { nowMs: FIXED_NOW_MS });
    expect(findBadge(r10.badges, 'badge-math-sync').unlocked).toBe(true);
    expect(findBadge(r10.badges, 'badge-math-sync').current).toBe(10);
  });

  it('6. 神话科普通（快乐读书吧去重攻克 >= 8 道名著题）', () => {
    const base = createDefaultState();
    const s7: StarIslandState = {
      ...base,
      chinese: {
        ...base.chinese,
        classicBookStats: {
          masteredIds: ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q7'], // 含重复，去重后 7
          totalAnswered: 8,
          totalCorrect: 7,
          roundsCompleted: 1,
          updatedAt: '2026-03-02'
        }
      }
    };
    expect(
      findBadge(evaluateAlpacaBadgeHall(s7, null, { nowMs: FIXED_NOW_MS }).badges, 'badge-cn-classics')
        .unlocked
    ).toBe(false);

    const s8: StarIslandState = {
      ...s7,
      chinese: {
        ...s7.chinese,
        classicBookStats: {
          ...s7.chinese.classicBookStats!,
          masteredIds: ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8']
        }
      }
    };
    const b8 = findBadge(
      evaluateAlpacaBadgeHall(s8, null, { nowMs: FIXED_NOW_MS }).badges,
      'badge-cn-classics'
    );
    expect(b8.unlocked).toBe(true);
    expect(b8.targetAction).toBe('chinese:classic-books');
  });

  it('7. 古诗默写小状元（去重攻克 >= 12 个易错字）', () => {
    const base = createDefaultState();
    const eleven = Array.from({ length: 11 }, (_, i) => `blank-${i + 1}`);
    const s11: StarIslandState = {
      ...base,
      chinese: {
        ...base.chinese,
        reciteDictationStats: {
          masteredBlankIds: [...eleven, 'blank-1'],
          wrongBlankIds: [],
          totalAnswered: 12,
          totalCorrect: 11,
          roundsCompleted: 1,
          updatedAt: '2026-03-02'
        }
      }
    };
    expect(
      findBadge(evaluateAlpacaBadgeHall(s11, null, { nowMs: FIXED_NOW_MS }).badges, 'badge-cn-dictation')
        .unlocked
    ).toBe(false);

    const s12: StarIslandState = {
      ...s11,
      chinese: {
        ...s11.chinese,
        reciteDictationStats: {
          ...s11.chinese.reciteDictationStats!,
          masteredBlankIds: [...eleven, 'blank-12']
        }
      }
    };
    const b12 = findBadge(
      evaluateAlpacaBadgeHall(s12, null, { nowMs: FIXED_NOW_MS }).badges,
      'badge-cn-dictation'
    );
    expect(b12.unlocked).toBe(true);
    expect(b12.targetAction).toBe('chinese:recite-dictation');
  });

  it('8. 语文精读积累星（精读课文 + 园地填空 + 易错字批注累计 >= 6 项）', () => {
    const base = createDefaultState();
    const s5: StarIslandState = {
      ...base,
      chinese: {
        ...base.chinese,
        completedStoryIds: ['story-1', 'story-2'],
        gardenClozeStats: {
          totalCorrect: 2,
          totalAnswered: 2,
          sessions: 1,
          masteredIds: ['gc-1', 'gc-2'],
          lastDate: '2026-03-02'
        },
        charAnnotationStats: {
          totalCorrect: 1,
          totalAnswered: 1,
          sessions: 1,
          masteredIds: ['ca-1'],
          lastDate: '2026-03-02'
        }
      }
    };
    expect(
      findBadge(evaluateAlpacaBadgeHall(s5, null, { nowMs: FIXED_NOW_MS }).badges, 'badge-cn-reading')
        .unlocked
    ).toBe(false);

    const s6: StarIslandState = {
      ...s5,
      chinese: {
        ...s5.chinese,
        charAnnotationStats: {
          ...s5.chinese.charAnnotationStats!,
          masteredIds: ['ca-1', 'ca-2']
        }
      }
    };
    expect(
      findBadge(evaluateAlpacaBadgeHall(s6, null, { nowMs: FIXED_NOW_MS }).badges, 'badge-cn-reading')
        .unlocked
    ).toBe(true);
  });

  it('9. 英语开口小明星（完成 >= 3 课 或 生词掌握 >= 10 词）', () => {
    const state = createDefaultState();
    const crossLocked: CrossSubjectOverview = {
      english: { status: 'connected', masteredLessons: 2, vocabMasteredCount: 9 }
    };
    expect(
      findBadge(
        evaluateAlpacaBadgeHall(state, crossLocked, { nowMs: FIXED_NOW_MS }).badges,
        'badge-en-speaker'
      ).unlocked
    ).toBe(false);

    const crossByLessons: CrossSubjectOverview = {
      english: { status: 'connected', masteredLessons: 3, vocabMasteredCount: 2 }
    };
    expect(
      findBadge(
        evaluateAlpacaBadgeHall(state, crossByLessons, { nowMs: FIXED_NOW_MS }).badges,
        'badge-en-speaker'
      ).unlocked
    ).toBe(true);

    const crossByVocab: CrossSubjectOverview = {
      english: { status: 'connected', masteredLessons: 1, vocabMasteredCount: 10 }
    };
    const vocabBadge = findBadge(
      evaluateAlpacaBadgeHall(state, crossByVocab, { nowMs: FIXED_NOW_MS }).badges,
      'badge-en-speaker'
    );
    expect(vocabBadge.unlocked).toBe(true);
    expect(vocabBadge.unit).toBe('词');
  });

  it('10. 错题终结者（3 分钟清错与数学错题本跨端去重 >= 2 天）', () => {
    const s1: StarIslandState = {
      ...createDefaultState(),
      mistakeClearDates: ['2026-03-01']
    };
    const sameDayCross: CrossSubjectOverview = {
      math: { status: 'connected', recentActivityDates: ['2026-03-01'] }
    };
    expect(
      findBadge(
        evaluateAlpacaBadgeHall(s1, sameDayCross, { nowMs: FIXED_NOW_MS }).badges,
        'badge-mistake-killer'
      ).unlocked
    ).toBe(false);

    const twoDayCross: CrossSubjectOverview = {
      math: { status: 'connected', recentActivityDates: ['2026-03-02'] }
    };
    const b2 = findBadge(
      evaluateAlpacaBadgeHall(s1, twoDayCross, { nowMs: FIXED_NOW_MS }).badges,
      'badge-mistake-killer'
    );
    expect(b2.unlocked).toBe(true);
    expect(b2.current).toBe(2);
    expect(b2.targetAction).toBe('route:mistake-sprint');
  });

  it('11. 44 格探险家（热力图点亮掌握 >= 10 格）', () => {
    const s9 = buildStateWithMasteredGrade4Units(9);
    const r9 = evaluateAlpacaBadgeHall(s9, null, { nowMs: FIXED_NOW_MS });
    expect(r9.heatmapSummary.masteredCount).toBe(9);
    expect(findBadge(r9.badges, 'badge-explorer-44').unlocked).toBe(false);

    const s10 = buildStateWithMasteredGrade4Units(10);
    const r10 = evaluateAlpacaBadgeHall(s10, null, { nowMs: FIXED_NOW_MS });
    expect(r10.heatmapSummary.masteredCount).toBe(10);
    expect(findBadge(r10.badges, 'badge-explorer-44').unlocked).toBe(true);
  });

  it('12. 四年级全科满星王（44 格掌握率 >= 50% 或 累计星星 >= 150 颗）', () => {
    const s149: StarIslandState = { ...createDefaultState(), totalStars: 149 };
    expect(
      findBadge(evaluateAlpacaBadgeHall(s149, null, { nowMs: FIXED_NOW_MS }).badges, 'badge-master-44')
        .unlocked
    ).toBe(false);

    const s150: StarIslandState = { ...createDefaultState(), totalStars: 150 };
    const byStars = findBadge(
      evaluateAlpacaBadgeHall(s150, null, { nowMs: FIXED_NOW_MS }).badges,
      'badge-master-44'
    );
    expect(byStars.unlocked).toBe(true);
    expect(byStars.rewardStars).toBe(8);

    // 17 个数学单元 + 5 个数学实验室 = 22/44 = 50% 掌握率（totalStars = 0）
    const sHalf = buildStateWithMasteredGrade4Units(17);
    const labPrefixes = ['frac-', 'gsp-', 'numdiv-', 'think-', 'dec-'];
    const completed = { ...sHalf.completedLevels };
    for (const prefix of labPrefixes) {
      for (let i = 1; i <= 14; i += 1) {
        completed[`${prefix}${i}`] = makeCompletedRecord();
      }
    }
    const rHalf = evaluateAlpacaBadgeHall(
      { ...sHalf, totalStars: 0, completedLevels: completed },
      null,
      { nowMs: FIXED_NOW_MS }
    );
    expect(rHalf.heatmapSummary.masteryRate).toBeGreaterThanOrEqual(50);
    expect(findBadge(rHalf.badges, 'badge-master-44').unlocked).toBe(true);
  });
});

describe('alpacaBadges - 跨三端 30 天连胜日历引擎', () => {
  it('合并 6 大来源日期并严格过滤非法日期格式', () => {
    expect(isValidIsoDate('2026-02-28')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('invalid-date')).toBe(false);

    const state: StarIslandState = {
      ...createDefaultState(),
      dailyPlayDates: ['2026-02-27', 'invalid-date', '2026-02-30'],
      mistakeClearDates: ['2026-02-28'],
      guidedSessionDates: ['2026-03-01'],
      studyMinutesByDate: {
        '2026-03-02': 35,
        '2026-02-31': 20,
        '2026-02-20': 0
      }
    };
    const cross: CrossSubjectOverview = {
      english: { status: 'connected', activityDates: ['2026-02-26', 'bad'] },
      math: { status: 'connected', recentActivityDates: ['2026-02-25', '2026-02-27'] }
    };

    const cal = buildCrossAppStreakCalendar(state, cross, { nowMs: FIXED_NOW_MS });
    expect(cal.todayStr).toBe('2026-03-02');
    expect(cal.todayActive).toBe(true);
    expect(cal.streakPendingToday).toBe(false);
    expect(cal.currentStreak).toBe(6);
    expect(cal.longestStreak).toBe(6);
    expect(cal.days).toHaveLength(30);
    expect(cal.last30ActiveDays).toBe(6);
    expect(cal.allActiveDates).toEqual([
      '2026-02-25',
      '2026-02-26',
      '2026-02-27',
      '2026-02-28',
      '2026-03-01',
      '2026-03-02'
    ]);

    const todayCell = cal.days[cal.days.length - 1];
    expect(todayCell).toBeDefined();
    expect(todayCell?.dateStr).toBe('2026-03-02');
    expect(todayCell?.isToday).toBe(true);
    expect(todayCell?.active).toBe(true);
    expect(todayCell?.minutes).toBe(35);
    expect(todayCell?.intensity).toBe(3);
  });

  it('昨日已打卡但今日未打时优雅保留昨日连胜记录，并标记 streakPendingToday', () => {
    const state: StarIslandState = {
      ...createDefaultState(),
      dailyPlayDates: ['2026-02-27', '2026-02-28', '2026-03-01']
    };
    const cal = buildCrossAppStreakCalendar(state, null, { nowMs: FIXED_NOW_MS });

    expect(cal.todayActive).toBe(false);
    expect(cal.yesterdayActive).toBe(true);
    expect(cal.currentStreak).toBe(3);
    expect(cal.streakPendingToday).toBe(true);
    expect(cal.longestStreak).toBe(3);
  });

  it('断签后 currentStreak 归零，但历史 longestStreak 保持准确', () => {
    const state: StarIslandState = {
      ...createDefaultState(),
      dailyPlayDates: [
        '2026-02-10',
        '2026-02-11',
        '2026-02-12',
        '2026-02-13',
        '2026-02-14',
        '2026-02-28' // 前天，昨日 03-01 与今日 03-02 均未打卡
      ]
    };
    const cal = buildCrossAppStreakCalendar(state, null, { nowMs: FIXED_NOW_MS });

    expect(cal.todayActive).toBe(false);
    expect(cal.yesterdayActive).toBe(false);
    expect(cal.currentStreak).toBe(0);
    expect(cal.streakPendingToday).toBe(false);
    expect(cal.longestStreak).toBe(5);
  });

  it('精准处理闰年 2 月跨月与跨年连续边界', () => {
    expect(shiftIsoDate('2024-02-28', 1)).toBe('2024-02-29');
    expect(shiftIsoDate('2024-02-29', 1)).toBe('2024-03-01');
    expect(shiftIsoDate('2026-02-28', 1)).toBe('2026-03-01');
    expect(shiftIsoDate('2025-12-31', 1)).toBe('2026-01-01');

    // 闰年 2024-03-01 北京时间正午
    const leapNowMs = Date.UTC(2024, 2, 1, 4, 0, 0);
    const leapState: StarIslandState = {
      ...createDefaultState(),
      dailyPlayDates: ['2024-02-28', '2024-02-29', '2024-03-01']
    };
    const leapCal = buildCrossAppStreakCalendar(leapState, null, { nowMs: leapNowMs });
    expect(leapCal.currentStreak).toBe(3);
    expect(leapCal.longestStreak).toBe(3);

    // 跨年 2026-01-02 北京时间正午
    const newYearNowMs = Date.UTC(2026, 0, 2, 4, 0, 0);
    const newYearState: StarIslandState = {
      ...createDefaultState(),
      dailyPlayDates: ['2025-12-30', '2025-12-31', '2026-01-01', '2026-01-02']
    };
    const nyCal = buildCrossAppStreakCalendar(newYearState, null, { nowMs: newYearNowMs });
    expect(nyCal.currentStreak).toBe(4);
    expect(nyCal.longestStreak).toBe(4);
  });
});

describe('alpacaBadges - 已领星防重复标识与 progressStore 联动', () => {
  it('领取奖励后标记 claimed=true、claimable=false，且再次领取保持幂等防刷星', () => {
    const initial: StarIslandState = {
      ...createDefaultState(),
      totalStars: 10,
      dailyPlayDates: ['2026-02-28', '2026-03-01', '2026-03-02']
    };
    const before = evaluateAlpacaBadgeHall(initial, null, { nowMs: FIXED_NOW_MS });
    const fireBefore = findBadge(before.badges, 'badge-streak-3');
    expect(fireBefore.unlocked).toBe(true);
    expect(fireBefore.claimed).toBe(false);
    expect(fireBefore.claimable).toBe(true);
    expect(before.claimableCount).toBe(1);
    expect(before.claimableStars).toBe(3);

    const claimedRes = claimAlpacaBadgeReward(initial, fireBefore.id, fireBefore.rewardStars);
    expect(claimedRes.claimed).toBe(true);
    expect(claimedRes.alreadyClaimed).toBe(false);
    expect(claimedRes.starsEarned).toBe(3);
    expect(claimedRes.state.totalStars).toBe(13);

    const after = evaluateAlpacaBadgeHall(claimedRes.state, null, { nowMs: FIXED_NOW_MS });
    const fireAfter = findBadge(after.badges, 'badge-streak-3');
    expect(fireAfter.unlocked).toBe(true);
    expect(fireAfter.claimed).toBe(true);
    expect(fireAfter.claimable).toBe(false);
    expect(after.claimableCount).toBe(0);
    expect(after.claimableStars).toBe(0);
    expect(after.claimedCount).toBe(1);
    expect(after.claimedStars).toBe(3);

    // 重复领星必须幂等拒绝
    const dupRes = claimAlpacaBadgeReward(claimedRes.state, fireBefore.id, fireBefore.rewardStars);
    expect(dupRes.claimed).toBe(false);
    expect(dupRes.alreadyClaimed).toBe(true);
    expect(dupRes.starsEarned).toBe(0);
    expect(dupRes.state.totalStars).toBe(13);
  });

  it('仅在 focusStats.daily 中记录专注分钟数 (>0) 的日期也会计入连胜活跃日历', () => {
    const state: StarIslandState = {
      ...createDefaultState(),
      focusStats: {
        totalSessions: 2,
        totalMinutes: 40,
        daily: {
          '2026-03-01': { sessions: 1, minutes: 20 },
          '2026-03-02': { sessions: 1, minutes: 20 },
          '2026-02-28': { sessions: 1, minutes: 0 }
        }
      }
    };
    const calendar = buildCrossAppStreakCalendar(state, null, { nowMs: FIXED_NOW_MS });
    expect(calendar.todayActive).toBe(true);
    expect(calendar.currentStreak).toBe(2);
    expect(calendar.allActiveDates).toEqual(['2026-03-01', '2026-03-02']);
  });
});

describe('alpacaBadges - 静态安全红线与护眼样式审计', () => {
  const componentPath = resolve(__dirname, '../src/components/AlpacaBadgeHallPage.vue');
  const stylePath = resolve(__dirname, '../src/styles/badges-v18.css');

  it('AlpacaBadgeHallPage.vue 遵守 0 弹窗/0 输入框/0 v-html/0 confirm-prompt 红线与完整 Props/Emits 契约', () => {
    const vueSrc = readFileSync(componentPath, 'utf8');

    expect(vueSrc).not.toMatch(/<dialog\b/i);
    expect(vueSrc).not.toMatch(/<input\b/i);
    expect(vueSrc).not.toMatch(/<textarea\b/i);
    expect(vueSrc).not.toMatch(/\bv-html\b/i);
    expect(vueSrc).not.toMatch(/\binnerHTML\b/);
    expect(vueSrc).not.toMatch(/window\.(confirm|prompt|alert)\b/);

    expect(vueSrc).toContain('state: StarIslandState');
    expect(vueSrc).toContain('crossSubject?: CrossSubjectOverview | null');
    expect(vueSrc).toContain('soundEnabled: boolean');
    expect(vueSrc).toContain('back: []');
    expect(vueSrc).toContain("'claim-badge'");
    expect(vueSrc).toContain("'open-alpaca-room'");
    expect(vueSrc).toContain("'navigate-action'");
  });

  it('badges-v18.css 完整适配 body.eye-care 护眼暖纸模式、44px 触控热区与防横向溢出响应式断点', () => {
    const cssSrc = readFileSync(stylePath, 'utf8');

    expect(cssSrc).toContain('body.eye-care');
    expect(cssSrc).toContain('min-height: 44px');
    expect(cssSrc).toContain('overflow-x: clip');
    expect(cssSrc).toContain('@media (max-width: 768px)');
    expect(cssSrc).toContain('@media (max-width: 520px)');
    expect(cssSrc).toContain('prefers-reduced-motion');
  });
});
