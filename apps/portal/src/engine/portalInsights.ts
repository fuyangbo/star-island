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

export type ActivitySubject = 'math' | 'chinese' | 'english' | 'mathReview';

export const ACTIVITY_SUBJECT_LABELS: Record<ActivitySubject, string> = {
  math: '数学思维',
  chinese: '语文精读',
  english: '英语学习',
  mathReview: '错题复习'
};

export interface RecentActivityDay {
  dateKey: string;
  shortLabel: string;
  weekdayLabel: string;
  active: boolean;
  isToday: boolean;
  subjects: ActivitySubject[];
}

export interface ExtraActivitySources {
  englishDates?: string[];
  mathReviewDates?: string[];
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
 * Build an ascending window of recent local activity days combining math play,
 * Chinese reading, English learning, and math mistake review dates, plus the
 * active consecutive-day streak.
 */
export function buildRecentActivityDays(
  dailyPlayDates: string[],
  chineseReadingDates: string[],
  count: number = 14,
  today: Date = new Date(),
  extraSources?: ExtraActivitySources
): RecentActivitySummary {
  const safeCount = Number.isFinite(count) ? Math.max(1, Math.trunc(count)) : 14;
  const anchorToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const activeSet = new Set<string>();
  const subjectsByDate = new Map<string, Set<ActivitySubject>>();

  const registerDates = (dates: readonly string[] | undefined, subject: ActivitySubject) => {
    if (!Array.isArray(dates)) return;
    for (const raw of dates) {
      if (typeof raw !== 'string') continue;
      const validKey = isValidCalendarDateKey(raw);
      if (!validKey) continue;
      activeSet.add(validKey);
      let bucket = subjectsByDate.get(validKey);
      if (!bucket) {
        bucket = new Set<ActivitySubject>();
        subjectsByDate.set(validKey, bucket);
      }
      bucket.add(subject);
    }
  };

  registerDates(dailyPlayDates, 'math');
  registerDates(chineseReadingDates, 'chinese');
  registerDates(extraSources?.englishDates, 'english');
  registerDates(extraSources?.mathReviewDates, 'mathReview');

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
      isToday: offset === 0,
      subjects: [...(subjectsByDate.get(dateKey) ?? [])]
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

const VALID_STORY_IDS = new Set(CHINESE_STORIES.map((story) => story.id));

/**
 * Count unique completed story IDs that belong to the current catalog.
 */
export function countValidCompletedStories(completedStoryIds: string[]): number {
  const seen = new Set<string>();
  for (const raw of completedStoryIds) {
    if (typeof raw !== 'string') continue;
    const id = raw.trim();
    if (VALID_STORY_IDS.has(id)) {
      seen.add(id);
    }
  }
  return seen.size;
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
