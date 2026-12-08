import { CHINESE_SENTENCES, CHINESE_STORIES } from '../data/chineseReading';
import {
  BALANCE_LEVELS,
  GEOMETRY_LEVELS,
  GRADE_META,
  LOGIC_LEVELS,
  POTION_LEVELS
} from '../data/levels';
import { getLocalDateKey } from '../store/progressStore';
import type { GradeLevel, LevelCompletionRecord, WorkshopId } from '../types/game';

export const WORKSHOP_LABELS: Record<WorkshopId, string> = {
  balance: '魔法天平屋',
  potion: '魔药拆拼台',
  geometry: '空间割补屋',
  logic: '逻辑侦探社'
};

export const WEEKDAY_LABELS = ['日', '一', '二', '三', '四', '五', '六'] as const;

export interface RecommendedMathTask {
  workshopId: WorkshopId;
  workshopLabel: string;
  levelId: string;
  levelTitle: string;
  allGradeDone: boolean;
  gradeDone: number;
  gradeTotal: number;
}

export interface RecentActivityDay {
  dateKey: string;
  shortLabel: string;
  weekdayLabel: string;
  active: boolean;
  isToday: boolean;
}

export interface RecentActivitySummary {
  days: RecentActivityDay[];
  activeDaysCount: number;
  currentStreak: number;
}

export interface ChineseGradeSummary {
  grade: GradeLevel;
  label: string;
  doneCount: number;
  totalCount: number;
  percent: number;
  favoriteCount: number;
  totalSentences: number;
}

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const GRADE_ORDER: readonly GradeLevel[] = [4, 5, 6];

function isCompleted(
  completedLevels: Record<string, LevelCompletionRecord>,
  levelId: string
): boolean {
  return (
    Object.prototype.hasOwnProperty.call(completedLevels, levelId) &&
    Boolean(completedLevels[levelId])
  );
}

function isValidCalendarDateKey(raw: string): string | null {
  const key = raw.trim();
  if (!DATE_KEY_RE.test(key)) return null;
  const [yearStr, monthStr, dayStr] = key.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  const parsed = new Date(year, month - 1, day);
  return getLocalDateKey(parsed) === key ? key : null;
}

/**
 * Recommend the next uncompleted math workshop level for the given grade
 * in order: balance -> potion -> geometry -> logic.
 */
export function getRecommendedMathLevel(
  grade: GradeLevel,
  completedLevels: Record<string, LevelCompletionRecord>
): RecommendedMathTask {
  const buckets: ReadonlyArray<{
    workshopId: WorkshopId;
    levels: ReadonlyArray<{ id: string; grade: GradeLevel; title: string }>;
  }> = [
    { workshopId: 'balance', levels: BALANCE_LEVELS.filter((l) => l.grade === grade) },
    { workshopId: 'potion', levels: POTION_LEVELS.filter((l) => l.grade === grade) },
    { workshopId: 'geometry', levels: GEOMETRY_LEVELS.filter((l) => l.grade === grade) },
    { workshopId: 'logic', levels: LOGIC_LEVELS.filter((l) => l.grade === grade) }
  ];

  let gradeTotal = 0;
  let gradeDone = 0;
  let firstUncompleted: { workshopId: WorkshopId; id: string; title: string } | null = null;

  for (const bucket of buckets) {
    gradeTotal += bucket.levels.length;
    for (const level of bucket.levels) {
      if (isCompleted(completedLevels, level.id)) {
        gradeDone += 1;
      } else if (!firstUncompleted) {
        firstUncompleted = {
          workshopId: bucket.workshopId,
          id: level.id,
          title: level.title
        };
      }
    }
  }

  if (firstUncompleted) {
    return {
      workshopId: firstUncompleted.workshopId,
      workshopLabel: WORKSHOP_LABELS[firstUncompleted.workshopId],
      levelId: firstUncompleted.id,
      levelTitle: firstUncompleted.title,
      allGradeDone: false,
      gradeDone,
      gradeTotal
    };
  }

  const fallbackLevel = buckets[0]?.levels[0] ?? BALANCE_LEVELS[0]!;
  return {
    workshopId: 'balance',
    workshopLabel: WORKSHOP_LABELS.balance,
    levelId: fallbackLevel.id,
    levelTitle: fallbackLevel.title,
    allGradeDone: true,
    gradeDone,
    gradeTotal
  };
}

/**
 * Build an ascending window of recent local activity days combining math play
 * and Chinese reading dates, plus the active consecutive-day streak.
 */
export function buildRecentActivityDays(
  dailyPlayDates: string[],
  chineseReadingDates: string[],
  count: number = 14,
  today: Date = new Date()
): RecentActivitySummary {
  const safeCount = Math.max(1, Math.trunc(count));
  const anchorToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const activeSet = new Set<string>();

  for (const raw of [...dailyPlayDates, ...chineseReadingDates]) {
    if (typeof raw !== 'string') continue;
    const validKey = isValidCalendarDateKey(raw);
    if (validKey) {
      activeSet.add(validKey);
    }
  }

  const days: RecentActivityDay[] = [];
  let activeDaysCount = 0;

  for (let offset = safeCount - 1; offset >= 0; offset -= 1) {
    const date = new Date(
      anchorToday.getFullYear(),
      anchorToday.getMonth(),
      anchorToday.getDate() - offset
    );
    const dateKey = getLocalDateKey(date);
    const active = activeSet.has(dateKey);
    if (active) {
      activeDaysCount += 1;
    }
    days.push({
      dateKey,
      shortLabel: `${date.getMonth() + 1}/${date.getDate()}`,
      weekdayLabel: WEEKDAY_LABELS[date.getDay()] ?? '',
      active,
      isToday: offset === 0
    });
  }

  const todayKey = getLocalDateKey(anchorToday);
  const yesterdayKey = getLocalDateKey(
    new Date(anchorToday.getFullYear(), anchorToday.getMonth(), anchorToday.getDate() - 1)
  );
  const startOffset = activeSet.has(todayKey)
    ? 0
    : activeSet.has(yesterdayKey)
      ? 1
      : null;

  let currentStreak = 0;
  if (startOffset !== null) {
    let offset = startOffset;
    while (offset < startOffset + activeSet.size + 1) {
      const checkKey = getLocalDateKey(
        new Date(
          anchorToday.getFullYear(),
          anchorToday.getMonth(),
          anchorToday.getDate() - offset
        )
      );
      if (!activeSet.has(checkKey)) break;
      currentStreak += 1;
      offset += 1;
    }
  }

  return {
    days,
    activeDaysCount,
    currentStreak
  };
}

/**
 * Summarize Chinese reading stories and favorite sentences strictly per grade.
 */
export function buildChineseGradeSummaries(
  completedStoryIds: string[],
  favoriteSentences: string[]
): ChineseGradeSummary[] {
  const completedSet = new Set(
    completedStoryIds.map((id) => id.trim()).filter((id) => id.length > 0)
  );
  const favoriteSet = new Set(
    favoriteSentences.map((title) => title.trim()).filter((title) => title.length > 0)
  );

  return GRADE_ORDER.map((grade) => {
    const gradeStories = CHINESE_STORIES.filter((story) => story.grade === grade);
    const gradeSentences = CHINESE_SENTENCES.filter((sentence) => sentence.grade === grade);
    const totalCount = gradeStories.length;
    const doneCount = gradeStories.filter((story) => completedSet.has(story.id)).length;
    const totalSentences = gradeSentences.length;
    const favoriteCount = gradeSentences.filter((sentence) =>
      favoriteSet.has(sentence.title)
    ).length;

    return {
      grade,
      label: GRADE_META[grade].label,
      doneCount,
      totalCount,
      percent: totalCount > 0 ? Math.min(100, Math.round((doneCount / totalCount) * 100)) : 0,
      favoriteCount,
      totalSentences
    };
  });
}
