import { getBeijingDateKey } from '../../../../packages/shared/src/focusTimer';
import type { StarIslandState } from '../types/game';
import type { EnglishLiveSummary, MathLiveSummary } from './crossSubjectApi';

export type WeeklyGoalId = 'mental-math' | 'chinese' | 'english' | 'focus';

export interface WeeklyLightGoal {
  id: WeeklyGoalId;
  emoji: string;
  label: string;
  current: number;
  target: number;
  unit: string;
  percent: number;
  done: boolean;
  tone: 'amber' | 'mint' | 'sky' | 'lavender';
  hint: string;
  offline?: boolean;
}

export type AlpacaBadgeId =
  | 'mental-lightning'
  | 'poetry-scholar'
  | 'english-navigator'
  | 'zero-mistake-guard'
  | 'eye-care-focus'
  | 'all-rounder';

export interface AlpacaBadge {
  id: AlpacaBadgeId;
  emoji: string;
  title: string;
  description: string;
  unlocked: boolean;
  progressText: string;
  tone: 'amber' | 'mint' | 'sky' | 'berry' | 'lavender' | 'gold';
}

export interface MentalMathAndFocusSummary {
  weekDateKeys: string[];
  mentalMathWeekRounds: number;
  mentalMathTotalRounds: number;
  mentalMathBestAccuracy: number;
  mentalMathBestStreak: number;
  mentalMathBestSeconds: number | null;
  focusWeekSessions: number;
  focusWeekMinutes: number;
  focusTotalSessions: number;
  focusTotalMinutes: number;
}

export interface V10ExtensionSummary {
  mockExamCount: number;
  mockExamBestScore: number | null;
  tapeDiagramMasteredCount: number;
  tapeDiagramTotal: number;
  readingCoachMasteredCount: number;
  readingCoachTotal: number;
  languageDrillSessions: number;
  languageDrillAccuracy: number | null;
  languageDrillBestStreak: number;
  scienceCardsMasteredCount: number;
  scienceCardsTotal: number;
}

export interface WeeklyGoalsAndBadgesReport {
  weekDateKeys: string[];
  goals: WeeklyLightGoal[];
  goalsCompletedCount: number;
  badges: AlpacaBadge[];
  badgesUnlockedCount: number;
  activitySummary: MentalMathAndFocusSummary;
  v10Summary: V10ExtensionSummary;
}

export interface WeeklyGoalsInput {
  state: StarIslandState;
  englishSummary?: EnglishLiveSummary;
  mathSummary?: MathLiveSummary;
  nowMs?: number;
}

const DAY_MS = 86_400_000;

/**
 * 返回近 N 天（默认 7 天）北京时间自然日键数组（升序：从最早到今天）。
 */
export function getRecentBeijingDateKeys(days = 7, nowMs: number = Date.now()): string[] {
  const safeDays = Number.isFinite(days) ? Math.max(1, Math.min(60, Math.trunc(days))) : 7;
  const out: string[] = [];
  for (let offset = safeDays - 1; offset >= 0; offset -= 1) {
    out.push(getBeijingDateKey(nowMs - offset * DAY_MS));
  }
  return out;
}

function clampNonNegInt(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? Math.trunc(value)
    : 0;
}

function countDatesInWindow(
  dates: readonly string[] | undefined,
  windowSet: ReadonlySet<string>
): number {
  if (!Array.isArray(dates) || dates.length === 0) return 0;
  const seen = new Set<string>();
  for (const raw of dates) {
    if (typeof raw !== 'string') continue;
    const key = raw.trim();
    if (windowSet.has(key)) seen.add(key);
  }
  return seen.size;
}

/**
 * 汇总近 7 天（北京时间自然日）与累计的口算热身和护眼专注数据，供成长档案与打印纪念卡展示。
 */
export function summarizeMentalMathAndFocus(
  state: StarIslandState,
  nowMs: number = Date.now()
): MentalMathAndFocusSummary {
  const weekDateKeys = getRecentBeijingDateKeys(7, nowMs);
  const mm = state.mentalMath;
  const focus = state.focusStats;

  let mentalMathWeekRounds = 0;
  if (mm?.daily) {
    for (const dateKey of weekDateKeys) {
      const day = Object.hasOwn(mm.daily, dateKey) ? mm.daily[dateKey] : undefined;
      if (day) {
        mentalMathWeekRounds += clampNonNegInt(day.rounds);
      }
    }
  }

  let focusWeekSessions = 0;
  let focusWeekMinutes = 0;
  if (focus?.daily) {
    for (const dateKey of weekDateKeys) {
      const day = Object.hasOwn(focus.daily, dateKey) ? focus.daily[dateKey] : undefined;
      if (day) {
        focusWeekSessions += clampNonNegInt(day.sessions);
        focusWeekMinutes += clampNonNegInt(day.minutes);
      }
    }
  }

  const bestSecondsRaw = mm?.bestSeconds;
  const mentalMathBestSeconds =
    typeof bestSecondsRaw === 'number' && Number.isFinite(bestSecondsRaw) && bestSecondsRaw >= 1
      ? Math.trunc(bestSecondsRaw)
      : null;

  return {
    weekDateKeys,
    mentalMathWeekRounds,
    mentalMathTotalRounds: clampNonNegInt(mm?.totalRounds),
    mentalMathBestAccuracy: Math.min(100, clampNonNegInt(mm?.bestAccuracy)),
    mentalMathBestStreak: clampNonNegInt(mm?.bestStreak),
    mentalMathBestSeconds,
    focusWeekSessions,
    focusWeekMinutes,
    focusTotalSessions: clampNonNegInt(focus?.totalSessions),
    focusTotalMinutes: clampNonNegInt(focus?.totalMinutes)
  };
}

/**
 * 汇总 v10 数学模拟小测、线段图工坊、语文阅读支架、语文基础快练与小学科学百科图卡数据。
 */
export function summarizeV10Extensions(state: StarIslandState): V10ExtensionSummary {
  const exams = Array.isArray(state.mathMockExams) ? state.mathMockExams : [];
  let mockExamBestScore: number | null = null;
  for (const exam of exams) {
    if (typeof exam?.score === 'number' && Number.isFinite(exam.score)) {
      const score = Math.max(0, Math.trunc(exam.score));
      mockExamBestScore =
        mockExamBestScore === null ? score : Math.max(mockExamBestScore, score);
    }
  }

  const tapeDiagramMasteredCount = Object.keys(state.completedLevels ?? {}).filter((id) =>
    id.startsWith('tape-')
  ).length;
  const readingCoachMasteredCount = Array.isArray(state.chinese?.readingCoachIds)
    ? state.chinese.readingCoachIds.length
    : 0;
  const drill = state.chinese?.languageDrillStats;
  const drillSessions = clampNonNegInt(drill?.sessions);
  const drillTotal = clampNonNegInt(drill?.totalQuestions);
  const drillCorrect = clampNonNegInt(drill?.correctQuestions);
  const languageDrillAccuracy =
    drillTotal > 0 ? Math.min(100, Math.round((drillCorrect / drillTotal) * 100)) : null;
  const languageDrillBestStreak = clampNonNegInt(drill?.bestStreak);
  const scienceCardsMasteredCount = Array.isArray(state.scienceCardIds)
    ? state.scienceCardIds.length
    : 0;

  return {
    mockExamCount: exams.length,
    mockExamBestScore,
    tapeDiagramMasteredCount,
    tapeDiagramTotal: 18,
    readingCoachMasteredCount,
    readingCoachTotal: 12,
    languageDrillSessions: drillSessions,
    languageDrillAccuracy,
    languageDrillBestStreak,
    scienceCardsMasteredCount,
    scienceCardsTotal: 24
  };
}

function buildGoal(
  base: Omit<WeeklyLightGoal, 'percent' | 'done'>
): WeeklyLightGoal {
  const current = Math.max(0, Math.trunc(base.current));
  const target = Math.max(1, Math.trunc(base.target));
  return {
    ...base,
    current,
    target,
    percent: Math.min(100, Math.round((current / target) * 100)),
    done: current >= target
  };
}

/**
 * 计算三科统一「每周轻目标」（近 7 天北京时间自然日）与 6 枚羊驼主题勋章。
 */
export function computeWeeklyGoalsAndBadges(
  input: WeeklyGoalsInput
): WeeklyGoalsAndBadgesReport {
  const nowMs = input.nowMs ?? Date.now();
  const { state, englishSummary, mathSummary } = input;
  const activitySummary = summarizeMentalMathAndFocus(state, nowMs);
  const weekDateKeys = activitySummary.weekDateKeys;
  const weekSet = new Set(weekDateKeys);

  // 1. 口算热身：近 7 天 3 次
  const mentalMathGoal = buildGoal({
    id: 'mental-math',
    emoji: '⚡',
    label: '口算热身',
    current: activitySummary.mentalMathWeekRounds,
    target: 3,
    unit: '次',
    tone: 'amber',
    hint:
      activitySummary.mentalMathWeekRounds >= 3
        ? '本周口算手感热乎啦！'
        : `再来 ${Math.max(1, 3 - activitySummary.mentalMathWeekRounds)} 局 3 分钟速算就达标`
  });

  // 2. 语文精读 / 古诗闯关：近 7 天 2 次（精读打卡、背诵自评、古诗闯关均计入 readingDates）
  const chineseRecentDays = countDatesInWindow(state.chinese.readingDates, weekSet);
  const chineseGoal = buildGoal({
    id: 'chinese',
    emoji: '📖',
    label: '语文精读/古诗',
    current: chineseRecentDays,
    target: 2,
    unit: '次',
    tone: 'mint',
    hint:
      chineseRecentDays >= 2
        ? '本周阅读与古诗节奏真稳！'
        : `精读一篇课文或完成古诗闯关即可打卡`
  });

  // 3. 英语学习：近 7 天 2 课（结合云端 weekTasks 与 activityDates）
  const englishConnected = englishSummary?.status === 'connected';
  const englishWeekCount = englishConnected
    ? Math.max(
        clampNonNegInt(englishSummary.weekTasks),
        countDatesInWindow(englishSummary.activityDates, weekSet)
      )
    : 0;
  const englishGoal = buildGoal({
    id: 'english',
    emoji: '🎧',
    label: '英语学习',
    current: englishWeekCount,
    target: 2,
    unit: '课',
    tone: 'sky',
    offline: !englishConnected,
    hint: !englishConnected
      ? '联网同步羊驼英语后自动统计'
      : englishWeekCount >= 2
        ? '本周听读输入很扎实！'
        : '去羊驼英语听读课本或绘本即可累计'
  });

  // 4. 护眼专注：近 7 天 3 轮
  const focusGoal = buildGoal({
    id: 'focus',
    emoji: '🌿',
    label: '护眼专注',
    current: activitySummary.focusWeekSessions,
    target: 3,
    unit: '轮',
    tone: 'lavender',
    hint:
      activitySummary.focusWeekSessions >= 3
        ? '劳逸结合，眼睛保护得真棒！'
        : '开启顶部 20 分钟护眼专注钟即可累计'
  });

  const goals: WeeklyLightGoal[] = [mentalMathGoal, chineseGoal, englishGoal, focusGoal];
  const goalsCompletedCount = goals.filter((g) => g.done).length;

  // ==================== 6 枚羊驼主题勋章 ====================
  const mentalUnlocked =
    activitySummary.mentalMathTotalRounds >= 3 ||
    (activitySummary.mentalMathTotalRounds >= 1 && activitySummary.mentalMathBestAccuracy >= 100) ||
    activitySummary.mentalMathBestStreak >= 8;

  const poetryCount = state.chinese.poetryMasteredIds?.length ?? 0;
  const storyCount = state.chinese.completedStoryIds.length;
  const poetryUnlocked = poetryCount >= 5 || storyCount >= 3;

  const englishMastered = englishConnected ? clampNonNegInt(englishSummary.masteredLessons) : 0;
  const englishReaders = englishConnected ? clampNonNegInt(englishSummary.readerCompletedCount) : 0;
  const englishUnlocked =
    englishConnected && (englishMastered >= 2 || englishWeekCount >= 2 || englishReaders >= 2);

  const masteredCurriculumMistakes = Object.values(state.curriculumMistakes ?? {}).filter(
    (entry) => entry?.mastered === true
  ).length;
  const mathConnected = mathSummary?.status === 'connected';
  const mathPaperReviewClean =
    mathConnected &&
    ((mathSummary.paperCount >= 1 && mathSummary.dueReviews === 0) ||
      countDatesInWindow(mathSummary.recentActivityDates, weekSet) >= 1);
  const zeroMistakeUnlocked = masteredCurriculumMistakes >= 1 || mathPaperReviewClean;

  const focusUnlocked =
    activitySummary.focusTotalSessions >= 3 || activitySummary.focusTotalMinutes >= 45;

  const firstFiveUnlockedCount = [
    mentalUnlocked,
    poetryUnlocked,
    englishUnlocked,
    zeroMistakeUnlocked,
    focusUnlocked
  ].filter(Boolean).length;

  const allRounderUnlocked = goalsCompletedCount >= 3 || firstFiveUnlockedCount >= 4;

  const badges: AlpacaBadge[] = [
    {
      id: 'mental-lightning',
      emoji: '⚡',
      title: '口算小闪电',
      description: '累计完成 3 局口算热身，或单局满分 / 连对 8 题',
      unlocked: mentalUnlocked,
      progressText: mentalUnlocked
        ? `已累计 ${activitySummary.mentalMathTotalRounds} 局 · 最佳 ${activitySummary.mentalMathBestAccuracy}%`
        : `已完成 ${activitySummary.mentalMathTotalRounds}/3 局`,
      tone: 'amber'
    },
    {
      id: 'poetry-scholar',
      emoji: '🏮',
      title: '诗韵小书童',
      description: '古诗/小古文闯关掌握 5 题，或累计精读 3 篇课文',
      unlocked: poetryUnlocked,
      progressText: poetryUnlocked
        ? `古诗已掌握 ${poetryCount} 题 · 精读 ${storyCount} 篇`
        : `古诗 ${poetryCount}/5 题 · 精读 ${storyCount}/3 篇`,
      tone: 'mint'
    },
    {
      id: 'english-navigator',
      emoji: '🎧',
      title: '英语领航员',
      description: '羊驼英语达标 2 课、读 2 本绘本或本周完成 2 次任务',
      unlocked: englishUnlocked,
      progressText: !englishConnected
        ? '联网同步羊驼英语后点亮'
        : englishUnlocked
          ? `已达标 ${englishMastered} 课 · 绘本 ${englishReaders} 本`
          : `本周 ${englishWeekCount}/2 次 · 达标 ${englishMastered}/2 课`,
      tone: 'sky'
    },
    {
      id: 'zero-mistake-guard',
      emoji: '🛡️',
      title: '零错小卫士',
      description: '攻克同步数学错题，或完成今日数学错题本复习',
      unlocked: zeroMistakeUnlocked,
      progressText: zeroMistakeUnlocked
        ? masteredCurriculumMistakes > 0
          ? `已攻克 ${masteredCurriculumMistakes} 道同步错题`
          : '今日数学错题复习表现稳健'
        : '攻克 1 道错题或完成今日复习即可点亮',
      tone: 'berry'
    },
    {
      id: 'eye-care-focus',
      emoji: '🌿',
      title: '护眼专注星',
      description: '累计完成 3 轮护眼专注钟，或累计专注满 45 分钟',
      unlocked: focusUnlocked,
      progressText: focusUnlocked
        ? `累计 ${activitySummary.focusTotalSessions} 轮 · ${activitySummary.focusTotalMinutes} 分钟`
        : `已完成 ${activitySummary.focusTotalSessions}/3 轮（${activitySummary.focusTotalMinutes} 分钟）`,
      tone: 'lavender'
    },
    {
      id: 'all-rounder',
      emoji: '🦙',
      title: '全科小达人',
      description: '本周达成 3 项轻目标，或点亮任意 4 枚学科勋章',
      unlocked: allRounderUnlocked,
      progressText: allRounderUnlocked
        ? `本周轻目标 ${goalsCompletedCount}/4 · 语数外全面开花`
        : `本周目标 ${goalsCompletedCount}/3 · 已亮勋章 ${firstFiveUnlockedCount}/4`,
      tone: 'gold'
    }
  ];

  const v10Summary = summarizeV10Extensions(state);

  return {
    weekDateKeys,
    goals,
    goalsCompletedCount,
    badges,
    badgesUnlockedCount: badges.filter((b) => b.unlocked).length,
    activitySummary,
    v10Summary
  };
}
