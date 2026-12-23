import { getBeijingDateKey } from '../../../../packages/shared/src/focusTimer';
import type { StarIslandState } from '../types/game';
import {
  buildGrade4Heatmap,
  type CrossSubjectOverview,
  type Grade4HeatmapSummary
} from './grade4Heatmap';

/* ==================== 类型定义 ==================== */

export type AlpacaHallBadgeCategory = 'habit' | 'math' | 'chinese' | 'english' | 'cross';
export type AlpacaHallBadgeFilter = 'all' | AlpacaHallBadgeCategory;

export interface AlpacaHallBadgeFilterOption {
  id: AlpacaHallBadgeFilter;
  label: string;
  emoji: string;
}

export const ALPACA_HALL_BADGE_FILTERS: readonly AlpacaHallBadgeFilterOption[] = [
  { id: 'all', label: '全部勋章', emoji: '🏅' },
  { id: 'habit', label: '习惯连胜', emoji: '🔥' },
  { id: 'math', label: '数学探险', emoji: '🧮' },
  { id: 'chinese', label: '语文积累', emoji: '📖' },
  { id: 'english', label: '英语开口', emoji: '🎭' },
  { id: 'cross', label: '全科成就', emoji: '👑' }
] as const;

export const ALPACA_BADGE_CATEGORY_LABELS: Record<AlpacaHallBadgeCategory, string> = {
  habit: '习惯连胜',
  math: '数学探险',
  chinese: '语文积累',
  english: '英语开口',
  cross: '全科成就'
};

export interface AlpacaHallBadge {
  id: string;
  title: string;
  emoji: string;
  category: AlpacaHallBadgeCategory;
  categoryLabel: string;
  description: string;
  rewardStars: number;
  current: number;
  target: number;
  unit: string;
  progressPct: number;
  progressText: string;
  unlocked: boolean;
  claimed: boolean;
  claimable: boolean;
  actionLabel: string;
  targetAction: string;
}

export interface StreakCalendarDay {
  dateStr: string;
  dayLabel: string;
  shortDay: string;
  monthDayLabel: string;
  weekdayLabel: string;
  active: boolean;
  isToday: boolean;
  minutes: number;
  intensity: 0 | 1 | 2 | 3;
}

export interface CrossAppStreakCalendar {
  todayStr: string;
  todayActive: boolean;
  yesterdayActive: boolean;
  currentStreak: number;
  streakPendingToday: boolean;
  longestStreak: number;
  last30ActiveDays: number;
  totalActiveDays: number;
  allActiveDates: string[];
  days: StreakCalendarDay[];
}

export interface AlpacaBadgeHallReport {
  streak: CrossAppStreakCalendar;
  badges: AlpacaHallBadge[];
  totalCount: number;
  unlockedCount: number;
  claimedCount: number;
  claimableCount: number;
  claimableStars: number;
  claimedStars: number;
  heatmapSummary: Grade4HeatmapSummary;
}

export interface StreakCalendarOptions {
  nowMs?: number;
  daysCount?: number;
}

/* ==================== 内部日期与统计辅助函数 ==================== */

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const WEEKDAY_LABELS = ['日', '一', '二', '三', '四', '五', '六'] as const;
const GEOMETRY_LAB_PREFIXES = ['gsp-', 'spatial-', 'angcalc-', 'mulchart-'] as const;
const GRADE4_SYNC_PREFIXES = ['pep-g4u-', 'pep-g4d-'] as const;

function toSafeInt(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.floor(value))
    : 0;
}

function uniqueNonEmptyStrings(items: readonly unknown[] | undefined | null): string[] {
  if (!Array.isArray(items) || items.length === 0) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    if (typeof raw !== 'string') continue;
    const cleaned = raw.trim();
    if (!cleaned || seen.has(cleaned)) continue;
    seen.add(cleaned);
    out.push(cleaned);
  }
  return out;
}

/**
 * 严格校验 YYYY-MM-DD 日期格式与日历合法性（剔除如 2026-02-30、2026-13-01 等无效日期）。
 */
export function isValidIsoDate(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  const match = ISO_DATE_RE.exec(trimmed);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const utc = new Date(Date.UTC(year, month - 1, day));
  return (
    utc.getUTCFullYear() === year &&
    utc.getUTCMonth() === month - 1 &&
    utc.getUTCDate() === day
  );
}

/**
 * 基于 UTC 精准偏移自然日（无本地时区夏令时漂移，正确处理大小月与闰年）。
 */
export function shiftIsoDate(dateStr: string, deltaDays: number): string {
  const match = ISO_DATE_RE.exec(dateStr.trim());
  if (!match) return dateStr;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const shifted = new Date(Date.UTC(year, month - 1, day + Math.trunc(deltaDays)));
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getWeekdayLabel(dateStr: string): string {
  const match = ISO_DATE_RE.exec(dateStr);
  if (!match) return '';
  const utc = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return WEEKDAY_LABELS[utc.getUTCDay()] ?? '';
}

function formatDayLabels(dateStr: string): {
  dayLabel: string;
  shortDay: string;
  monthDayLabel: string;
} {
  const match = ISO_DATE_RE.exec(dateStr);
  if (!match) {
    return { dayLabel: dateStr, shortDay: dateStr, monthDayLabel: dateStr };
  }
  const month = Number(match[2]);
  const day = Number(match[3]);
  return {
    dayLabel: `${month}/${day}`,
    shortDay: String(day),
    monthDayLabel: `${month}月${day}日`
  };
}

function collectValidDates(source: readonly unknown[] | undefined | null, target: Set<string>): void {
  if (!Array.isArray(source)) return;
  for (const item of source) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (isValidIsoDate(trimmed)) {
      target.add(trimmed);
    }
  }
}

function computeProgressPct(current: number, target: number): number {
  if (target <= 0) return 100;
  return Math.max(0, Math.min(100, Math.round((current / target) * 100)));
}

function countCompletedLevelsByPrefixes(
  state: StarIslandState,
  prefixes: readonly string[]
): number {
  const completed = state.completedLevels;
  if (!completed || typeof completed !== 'object') return 0;
  let count = 0;
  for (const [levelId, record] of Object.entries(completed)) {
    if (!record) continue;
    if (prefixes.some((prefix) => levelId.startsWith(prefix))) {
      count += 1;
    }
  }
  return count;
}

/* ==================== 一、跨三端近 30 天连胜日历引擎 ==================== */

export function buildCrossAppStreakCalendar(
  state: StarIslandState,
  crossSubject?: CrossSubjectOverview | null,
  options?: StreakCalendarOptions
): CrossAppStreakCalendar {
  const nowMs =
    typeof options?.nowMs === 'number' && Number.isFinite(options.nowMs)
      ? options.nowMs
      : Date.now();
  const daysCount =
    typeof options?.daysCount === 'number' && Number.isFinite(options.daysCount)
      ? Math.max(7, Math.min(60, Math.trunc(options.daysCount)))
      : 30;

  const todayStr = getBeijingDateKey(nowMs);
  const yesterdayStr = shiftIsoDate(todayStr, -1);

  const activeSet = new Set<string>();
  collectValidDates(state.dailyPlayDates, activeSet);
  collectValidDates(state.mistakeClearDates, activeSet);
  collectValidDates(state.guidedSessionDates, activeSet);

  const english = crossSubject?.english;
  if (english && english.status !== 'offline' && english.status !== 'guest') {
    collectValidDates(english.activityDates, activeSet);
  }

  const math = crossSubject?.math;
  if (math && math.status !== 'offline' && math.status !== 'guest') {
    collectValidDates(math.recentActivityDates, activeSet);
  }

  const minutesByDate = new Map<string, number>();
  if (state.studyMinutesByDate && typeof state.studyMinutesByDate === 'object') {
    for (const [rawDate, rawMinutes] of Object.entries(state.studyMinutesByDate)) {
      const cleaned = rawDate.trim();
      if (!isValidIsoDate(cleaned)) continue;
      const mins = toSafeInt(rawMinutes);
      if (mins > 0) {
        activeSet.add(cleaned);
        minutesByDate.set(cleaned, Math.max(minutesByDate.get(cleaned) ?? 0, mins));
      }
    }
  }

  if (state.focusStats?.daily && typeof state.focusStats.daily === 'object') {
    for (const [rawDate, dayStat] of Object.entries(state.focusStats.daily)) {
      const cleaned = rawDate.trim();
      if (!isValidIsoDate(cleaned)) continue;
      const mins = toSafeInt(dayStat?.minutes);
      if (mins > 0) {
        activeSet.add(cleaned);
        minutesByDate.set(cleaned, Math.max(minutesByDate.get(cleaned) ?? 0, mins));
      }
    }
  }

  const allActiveDates = Array.from(activeSet).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

  const todayActive = activeSet.has(todayStr);
  const yesterdayActive = activeSet.has(yesterdayStr);

  // 当前连胜：今天已打卡则从今天向前累计；今天未打但昨天已打则保留昨日连胜记录，不骤然归零
  let currentStreak = 0;
  if (todayActive || yesterdayActive) {
    let cursor = todayActive ? todayStr : yesterdayStr;
    while (activeSet.has(cursor)) {
      currentStreak += 1;
      cursor = shiftIsoDate(cursor, -1);
    }
  }
  const streakPendingToday = !todayActive && currentStreak > 0;

  // 历史最长连胜天数
  let longestStreak = 0;
  let runningStreak = 0;
  let prevDate = '';
  for (const dateStr of allActiveDates) {
    if (prevDate && shiftIsoDate(prevDate, 1) === dateStr) {
      runningStreak += 1;
    } else {
      runningStreak = 1;
    }
    if (runningStreak > longestStreak) {
      longestStreak = runningStreak;
    }
    prevDate = dateStr;
  }

  // 构建近 N 天（默认 30 天）升序日历格
  const days: StreakCalendarDay[] = [];
  let last30ActiveDays = 0;
  for (let offset = daysCount - 1; offset >= 0; offset -= 1) {
    const dateStr = shiftIsoDate(todayStr, -offset);
    const active = activeSet.has(dateStr);
    const isToday = dateStr === todayStr;
    const minutes = minutesByDate.get(dateStr) ?? 0;
    let intensity: 0 | 1 | 2 | 3 = 0;
    if (active) {
      last30ActiveDays += 1;
      if (minutes >= 30) intensity = 3;
      else if (minutes >= 15) intensity = 2;
      else intensity = 1;
    }
    const { dayLabel, shortDay, monthDayLabel } = formatDayLabels(dateStr);
    days.push({
      dateStr,
      dayLabel,
      shortDay,
      monthDayLabel,
      weekdayLabel: getWeekdayLabel(dateStr),
      active,
      isToday,
      minutes,
      intensity
    });
  }

  return {
    todayStr,
    todayActive,
    yesterdayActive,
    currentStreak,
    streakPendingToday,
    longestStreak,
    last30ActiveDays,
    totalActiveDays: allActiveDates.length,
    allActiveDates,
    days
  };
}

/* ==================== 二、12 枚四年级分科成就徽章评估引擎 ==================== */

interface RawBadgeSpec {
  id: string;
  title: string;
  emoji: string;
  category: AlpacaHallBadgeCategory;
  description: string;
  rewardStars: number;
  current: number;
  target: number;
  unit: string;
  unlocked: boolean;
  progressPct?: number;
  progressText?: string;
  actionLabel: string;
  targetAction: string;
}

function finalizeBadge(spec: RawBadgeSpec, claimedSet: ReadonlySet<string>): AlpacaHallBadge {
  const claimed = claimedSet.has(spec.id);
  const currentSafe = Math.max(0, Math.floor(spec.current));
  const targetSafe = Math.max(1, Math.floor(spec.target));
  const progressPct = spec.unlocked
    ? 100
    : typeof spec.progressPct === 'number'
      ? Math.max(0, Math.min(100, Math.round(spec.progressPct)))
      : computeProgressPct(currentSafe, targetSafe);
  const progressText =
    spec.progressText ??
    `${Math.min(currentSafe, targetSafe)} / ${targetSafe} ${spec.unit}`;

  return {
    id: spec.id,
    title: spec.title,
    emoji: spec.emoji,
    category: spec.category,
    categoryLabel: ALPACA_BADGE_CATEGORY_LABELS[spec.category],
    description: spec.description,
    rewardStars: spec.rewardStars,
    current: currentSafe,
    target: targetSafe,
    unit: spec.unit,
    progressPct,
    progressText,
    unlocked: spec.unlocked,
    claimed,
    claimable: spec.unlocked && !claimed,
    actionLabel: spec.actionLabel,
    targetAction: spec.targetAction
  };
}

/**
 * 评估四年级探险勋章馆全部 12 枚徽章与近 30 天跨三端连胜日历。
 */
export function evaluateAlpacaBadgeHall(
  state: StarIslandState,
  crossSubject?: CrossSubjectOverview | null,
  options?: StreakCalendarOptions
): AlpacaBadgeHallReport {
  const streak = buildCrossAppStreakCalendar(state, crossSubject, options);
  const heatmap = buildGrade4Heatmap(state, crossSubject);
  const claimedSet = new Set(uniqueNonEmptyStrings(state.claimedBadgeIds));

  // 1-2. 习惯连胜（以当前连胜与历史最长连胜的较大值判定解锁，点亮后不因某天休息而倒退熄灭）
  const bestStreak = Math.max(streak.currentStreak, streak.longestStreak);

  // 3. 四年级计算小达人：口算营或计算满分冲关累计完成 >= 2 轮
  const calcRounds =
    toSafeInt(state.mentalMath?.totalRounds) + toSafeInt(state.speedSprintStats?.totalRounds);

  // 4. 几何图形建筑师：图形空间 / 空间策略 / 量角括号 / 乘法统计实验室合计通关 >= 5 关
  const geoLabCleared = countCompletedLevelsByPrefixes(state, GEOMETRY_LAB_PREFIXES);

  // 5. 数学同步小先锋：四年级数学同步闯关通关 >= 10 关
  const grade4SyncCleared = countCompletedLevelsByPrefixes(state, GRADE4_SYNC_PREFIXES);

  // 6. 神话科普通：快乐读书吧攻克 >= 8 道名著考题
  const classicBookMastered = uniqueNonEmptyStrings(
    state.chinese?.classicBookStats?.masteredIds
  ).length;

  // 7. 古诗默写小状元：古诗/小古文关键字默写攻克 >= 12 个易错字
  const reciteDictationMastered = uniqueNonEmptyStrings(
    state.chinese?.reciteDictationStats?.masteredBlankIds
  ).length;

  // 8. 语文精读积累星：精读课文 + 园地填空掌握 + 易错字批注掌握累计 >= 6 项
  const completedStoriesCount = uniqueNonEmptyStrings(
    state.chinese?.completedStoryIds
  ).length;
  const gardenMasteredCount = uniqueNonEmptyStrings(
    state.chinese?.gardenClozeStats?.masteredIds
  ).length;
  const charAnnotationMasteredCount = uniqueNonEmptyStrings(
    state.chinese?.charAnnotationStats?.masteredIds
  ).length;
  const chineseAccumulationCount =
    completedStoriesCount + gardenMasteredCount + charAnnotationMasteredCount;

  // 9. 英语开口小明星：英语端累计完成 >= 3 课或生词掌握 >= 10 词
  const en = crossSubject?.english;
  const enAvailable = Boolean(en && en.status !== 'offline' && en.status !== 'guest');
  const enLessons = enAvailable
    ? Math.max(
        toSafeInt(en?.masteredLessons),
        toSafeInt(en?.mastered4A) + toSafeInt(en?.mastered4B)
      )
    : 0;
  const enVocabMastered = enAvailable ? toSafeInt(en?.vocabMasteredCount) : 0;
  const enUnlocked = enLessons >= 3 || enVocabMastered >= 10;
  const enLessonPct = computeProgressPct(enLessons, 3);
  const enVocabPct = computeProgressPct(enVocabMastered, 10);
  const enUseVocabMetric = enVocabPct > enLessonPct;

  // 10. 错题终结者：首页 3 分钟清错或数学错题本坚持复习 >= 2 天（跨端日期去重合并）
  const mistakeReviewDateSet = new Set<string>();
  collectValidDates(state.mistakeClearDates, mistakeReviewDateSet);
  const mathOverview = crossSubject?.math;
  if (mathOverview && mathOverview.status !== 'offline' && mathOverview.status !== 'guest') {
    collectValidDates(mathOverview.recentActivityDates, mistakeReviewDateSet);
  }
  const mistakeReviewDays = mistakeReviewDateSet.size;

  // 11. 44 格探险家：四年级 44 格考点热力图点亮掌握 >= 10 格
  const heatmapMastered = toSafeInt(heatmap.summary.masteredCount);

  // 12. 四年级全科满星王：44 格热力图掌握率 >= 50% 或累计星星 >= 150 颗
  const heatmapMasteryRate = toSafeInt(heatmap.summary.masteryRate);
  const totalStars = toSafeInt(state.totalStars);
  const master44Unlocked = heatmapMasteryRate >= 50 || totalStars >= 150;
  const masterRatePct = computeProgressPct(heatmapMasteryRate, 50);
  const masterStarPct = computeProgressPct(totalStars, 150);
  const masterUseStarsMetric = masterStarPct > masterRatePct;

  const rawSpecs: RawBadgeSpec[] = [
    {
      id: 'badge-streak-3',
      title: '三日小火苗',
      emoji: '🔥',
      category: 'habit',
      description: '跨数学、语文、英语连续打卡满 3 天，养成每天前进一小步的好习惯！',
      rewardStars: 3,
      current: bestStreak,
      target: 3,
      unit: '天',
      unlocked: bestStreak >= 3,
      actionLabel: '去今日伴读打卡',
      targetAction: 'route:guided-companion'
    },
    {
      id: 'badge-streak-7',
      title: '七日坚持王',
      emoji: '🌟',
      category: 'habit',
      description: '跨三端连续打卡满 7 天，一整周都在悄悄变厉害，小羊驼为你鼓掌！',
      rewardStars: 6,
      current: bestStreak,
      target: 7,
      unit: '天',
      unlocked: bestStreak >= 7,
      actionLabel: '去今日伴读打卡',
      targetAction: 'route:guided-companion'
    },
    {
      id: 'badge-math-calc',
      title: '四年级计算小达人',
      emoji: '🧮',
      category: 'math',
      description: '在口算热身营或四年级计算满分冲关累计完成 2 轮，又快又稳少出错！',
      rewardStars: 4,
      current: calcRounds,
      target: 2,
      unit: '轮',
      unlocked: calcRounds >= 2,
      actionLabel: '去计算满分冲关',
      targetAction: 'route:speed-sprint'
    },
    {
      id: 'badge-math-geo',
      title: '几何图形建筑师',
      emoji: '📐',
      category: 'math',
      description: '在图形空间、空间策略、量角括号与乘法统计实验室合计通关 5 关！',
      rewardStars: 5,
      current: geoLabCleared,
      target: 5,
      unit: '关',
      unlocked: geoLabCleared >= 5,
      actionLabel: '去图形与统计实验室',
      targetAction: 'route:mul-chart'
    },
    {
      id: 'badge-math-sync',
      title: '数学同步小先锋',
      emoji: '🗺️',
      category: 'math',
      description: '完成四年级人教版数学同步闯关 10 关，课内重难点一路绿灯通关！',
      rewardStars: 5,
      current: grade4SyncCleared,
      target: 10,
      unit: '关',
      unlocked: grade4SyncCleared >= 10,
      actionLabel: '去数学同步闯关',
      targetAction: 'curriculum:pep-g4u-u1-1'
    },
    {
      id: 'badge-cn-classics',
      title: '神话科普通',
      emoji: '📚',
      category: 'chinese',
      description: '在快乐读书吧攻克 8 道神话与科普必考名著题，整本书阅读胸有成竹！',
      rewardStars: 4,
      current: classicBookMastered,
      target: 8,
      unit: '题',
      unlocked: classicBookMastered >= 8,
      actionLabel: '去快乐读书吧',
      targetAction: 'chinese:classic-books'
    },
    {
      id: 'badge-cn-dictation',
      title: '古诗默写小状元',
      emoji: '🖋️',
      category: 'chinese',
      description: '在古诗与小古文关键字默写攻克 12 个高频易错字，考场落笔不丢分！',
      rewardStars: 5,
      current: reciteDictationMastered,
      target: 12,
      unit: '字',
      unlocked: reciteDictationMastered >= 12,
      actionLabel: '去古诗默写闯关',
      targetAction: 'chinese:recite-dictation'
    },
    {
      id: 'badge-cn-reading',
      title: '语文精读积累星',
      emoji: '🌸',
      category: 'chinese',
      description: '精读课文、语文园地日积月累填空或易错字批注累计达标 6 项！',
      rewardStars: 4,
      current: chineseAccumulationCount,
      target: 6,
      unit: '项',
      unlocked: chineseAccumulationCount >= 6,
      actionLabel: '去语文园地填空',
      targetAction: 'route:chinese-garden-cloze'
    },
    {
      id: 'badge-en-speaker',
      title: '英语开口小明星',
      emoji: '🎭',
      category: 'english',
      description: '在羊驼英语累计完成 3 课或生词宝盒掌握 10 个词，勇敢开口说英语！',
      rewardStars: 5,
      current: enUseVocabMetric ? enVocabMastered : enLessons,
      target: enUseVocabMetric ? 10 : 3,
      unit: enUseVocabMetric ? '词' : '课',
      unlocked: enUnlocked,
      progressPct: Math.max(enLessonPct, enVocabPct),
      progressText: enUseVocabMetric
        ? `${Math.min(enVocabMastered, 10)} / 10 词`
        : `${Math.min(enLessons, 3)} / 3 课`,
      actionLabel: '去羊驼英语开口练',
      targetAction: 'external:english'
    },
    {
      id: 'badge-mistake-killer',
      title: '错题终结者',
      emoji: '🧹',
      category: 'cross',
      description: '坚持完成 3 分钟清错或复盘错题本累计 2 天，把易错点变成得分点！',
      rewardStars: 5,
      current: mistakeReviewDays,
      target: 2,
      unit: '天',
      unlocked: mistakeReviewDays >= 2,
      actionLabel: '去 3 分钟清错',
      targetAction: 'route:mistake-sprint'
    },
    {
      id: 'badge-explorer-44',
      title: '44 格探险家',
      emoji: '🧭',
      category: 'cross',
      description: '四年级全科 44 格考点热力图点亮掌握 10 格，探险版图越来越闪亮！',
      rewardStars: 6,
      current: heatmapMastered,
      target: 10,
      unit: '格',
      unlocked: heatmapMastered >= 10,
      actionLabel: '查看 44 格考点图',
      targetAction: '/?tab=report'
    },
    {
      id: 'badge-master-44',
      title: '四年级全科满星王',
      emoji: '👑',
      category: 'cross',
      description: '四年级 44 格考点掌握率达到 50% 或累计收获 150 颗荣誉星，荣登满星殿堂！',
      rewardStars: 8,
      current: masterUseStarsMetric ? totalStars : heatmapMasteryRate,
      target: masterUseStarsMetric ? 150 : 50,
      unit: masterUseStarsMetric ? '★' : '%',
      unlocked: master44Unlocked,
      progressPct: Math.max(masterRatePct, masterStarPct),
      progressText: masterUseStarsMetric
        ? `${Math.min(totalStars, 150)} / 150 ★`
        : `${Math.min(heatmapMasteryRate, 50)}% / 50%`,
      actionLabel: '去四年级冲关攒星',
      targetAction: 'route:speed-sprint'
    }
  ];

  const badges = rawSpecs.map((spec) => finalizeBadge(spec, claimedSet));
  const unlockedCount = badges.filter((b) => b.unlocked).length;
  const claimedCount = badges.filter((b) => b.claimed).length;
  const claimableBadges = badges.filter((b) => b.claimable);
  const claimableCount = claimableBadges.length;
  const claimableStars = claimableBadges.reduce((acc, b) => acc + b.rewardStars, 0);
  const claimedStars = badges
    .filter((b) => b.claimed)
    .reduce((acc, b) => acc + b.rewardStars, 0);

  return {
    streak,
    badges,
    totalCount: badges.length,
    unlockedCount,
    claimedCount,
    claimableCount,
    claimableStars,
    claimedStars,
    heatmapSummary: heatmap.summary
  };
}
