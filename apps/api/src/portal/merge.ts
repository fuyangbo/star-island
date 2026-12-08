import { z } from 'zod';

export type PortalGrade = 4 | 5 | 6;

export interface PortalLevelCompletion {
  completedAt: string;
  attempts: number;
  starsEarned: number;
}

export interface PortalChineseState {
  completedStoryIds: string[];
  storyNotes: Record<string, string>;
  favoriteSentences: string[];
  readingDates: string[];
  sentenceImitations?: Record<string, string>;
}

export interface PortalPreferences {
  soundEnabled: boolean;
  eyeCareMode: boolean;
}

export interface PortalCloudState {
  currentGrade: PortalGrade;
  totalStars: number;
  teacherRoundsCompleted: number;
  completedLevels: Record<string, PortalLevelCompletion>;
  chinese: PortalChineseState;
  dailyPlayDates: string[];
  preferences: PortalPreferences;
}

const UNSAFE_RECORD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function isSafeKey(key: string): boolean {
  return !UNSAFE_RECORD_KEYS.has(key);
}

function getOwnRecordValue<T>(
  record: Record<string, T>,
  key: string,
): T | undefined {
  return Object.hasOwn(record, key) ? record[key] : undefined;
}

export function setSafeOwnProperty<T>(
  record: Record<string, T>,
  key: string,
  value: T,
): void {
  Object.defineProperty(record, key, {
    value,
    enumerable: true,
    writable: true,
    configurable: true,
  });
}

const safeKeySchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .refine(isSafeKey, '无效键名');

const dateStringSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const levelCompletionSchema = z
  .object({
    completedAt: z.string().trim().min(1).max(40),
    attempts: z.number().int().min(0).max(100_000),
    starsEarned: z.number().int().min(0).max(10),
  })
  .strict();

const chineseStateSchema = z
  .object({
    completedStoryIds: z.array(safeKeySchema).max(200),
    storyNotes: z
      .record(safeKeySchema, z.string().max(1000))
      .refine((notes) => {
        const entries = Object.entries(notes);
        if (entries.length > 100) return false;
        let totalChars = 0;
        for (const [, text] of entries) {
          totalChars += text.length;
        }
        return totalChars <= 30_000;
      }, '笔记内容超出上限'),
    favoriteSentences: z
      .array(z.string().trim().min(1).max(200))
      .max(200)
      .refine(
        (items) => items.reduce((sum, s) => sum + s.length, 0) <= 15_000,
        '金句收藏内容超出上限',
      ),
    readingDates: z.array(dateStringSchema).max(2000),
    sentenceImitations: z
      .record(safeKeySchema, z.string().max(400))
      .refine((items) => {
        const entries = Object.entries(items);
        if (entries.length > 100) return false;
        return entries.reduce((sum, [, text]) => sum + text.length, 0) <= 20_000;
      }, '仿写作品内容超出上限')
      .optional(),
  })
  .strict();

const preferencesSchema = z
  .object({
    soundEnabled: z.boolean(),
    eyeCareMode: z.boolean(),
  })
  .strict();

export const portalCloudStateSchema = z
  .object({
    currentGrade: z.union([z.literal(4), z.literal(5), z.literal(6)]),
    totalStars: z.number().int().min(0).max(1_000_000),
    teacherRoundsCompleted: z.number().int().min(0).max(100_000),
    completedLevels: z
      .record(safeKeySchema, levelCompletionSchema)
      .refine(
        (levels) => Object.keys(levels).length <= 300,
        '通关记录超出上限',
      ),
    chinese: chineseStateSchema,
    dailyPlayDates: z.array(dateStringSchema).max(2000),
    preferences: preferencesSchema,
  })
  .strict();

/**
 * Clamp any numeric grade into the portal's supported range (4..6).
 */
export function clampPortalGrade(grade?: number): PortalGrade {
  if (typeof grade !== 'number' || !Number.isFinite(grade)) return 4;
  const normalized = Math.trunc(grade);
  if (normalized <= 4) return 4;
  if (normalized >= 6) return 6;
  return 5;
}

/**
 * Create an empty portal cloud state for a child with clamped initial grade.
 */
export function createEmptyPortalState(grade?: number): PortalCloudState {
  return {
    currentGrade: clampPortalGrade(grade),
    totalStars: 0,
    teacherRoundsCompleted: 0,
    completedLevels: {},
    chinese: {
      completedStoryIds: [],
      storyNotes: {},
      favoriteSentences: [],
      readingDates: [],
    },
    dailyPlayDates: [],
    preferences: {
      soundEnabled: true,
      eyeCareMode: false,
    },
  };
}

function dedupeStrings(items: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const trimmed = item.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
  }
  return out;
}

function dedupeSortedDates(dates: readonly string[]): string[] {
  return dedupeStrings(dates).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

function cloneCompletedLevels(
  levels: Record<string, PortalLevelCompletion>,
): Record<string, PortalLevelCompletion> {
  const out: Record<string, PortalLevelCompletion> = {};
  for (const [levelId, rec] of Object.entries(levels)) {
    if (!isSafeKey(levelId)) continue;
    setSafeOwnProperty(out, levelId, {
      completedAt: rec.completedAt,
      attempts: rec.attempts,
      starsEarned: rec.starsEarned,
    });
  }
  return out;
}

/**
 * Normalize a validated portal cloud state for consistent storage and comparison.
 */
export function normalizePortalCloudState(
  state: PortalCloudState,
): PortalCloudState {
  const storyNotes: Record<string, string> = {};
  for (const [storyId, note] of Object.entries(state.chinese.storyNotes)) {
    if (!isSafeKey(storyId)) continue;
    const trimmed = note.trim();
    if (trimmed) {
      setSafeOwnProperty(storyNotes, storyId, trimmed);
    }
  }

  const sentenceImitations: Record<string, string> = {};
  if (state.chinese.sentenceImitations) {
    for (const [key, text] of Object.entries(state.chinese.sentenceImitations)) {
      if (!isSafeKey(key)) continue;
      const trimmed = text.trim();
      if (trimmed) {
        setSafeOwnProperty(sentenceImitations, key, trimmed);
      }
    }
  }

  return {
    currentGrade: clampPortalGrade(state.currentGrade),
    totalStars: state.totalStars,
    teacherRoundsCompleted: state.teacherRoundsCompleted,
    completedLevels: cloneCompletedLevels(state.completedLevels),
    chinese: {
      completedStoryIds: dedupeStrings(state.chinese.completedStoryIds),
      storyNotes,
      favoriteSentences: dedupeStrings(state.chinese.favoriteSentences),
      readingDates: dedupeSortedDates(state.chinese.readingDates),
      ...(Object.keys(sentenceImitations).length > 0
        ? { sentenceImitations }
        : {}),
    },
    dailyPlayDates: dedupeSortedDates(state.dailyPlayDates),
    preferences: {
      soundEnabled: state.preferences.soundEnabled,
      eyeCareMode: state.preferences.eyeCareMode,
    },
  };
}

/**
 * Deterministically and losslessly merge cloud and incoming portal states.
 */
export function mergePortalStates(
  cloud: PortalCloudState,
  incoming: PortalCloudState,
): PortalCloudState {
  const mergedLevels: Record<string, PortalLevelCompletion> = {};
  const levelIds = new Set([
    ...Object.keys(cloud.completedLevels),
    ...Object.keys(incoming.completedLevels),
  ]);
  for (const levelId of levelIds) {
    if (!isSafeKey(levelId)) continue;
    const c = getOwnRecordValue(cloud.completedLevels, levelId);
    const i = getOwnRecordValue(incoming.completedLevels, levelId);
    if (c && i) {
      setSafeOwnProperty(mergedLevels, levelId, {
        completedAt:
          c.completedAt <= i.completedAt ? c.completedAt : i.completedAt,
        attempts: Math.max(c.attempts, i.attempts),
        starsEarned: Math.max(c.starsEarned, i.starsEarned),
      });
    } else if (c) {
      setSafeOwnProperty(mergedLevels, levelId, { ...c });
    } else if (i) {
      setSafeOwnProperty(mergedLevels, levelId, { ...i });
    }
  }

  const completedStoryIds = dedupeStrings([
    ...cloud.chinese.completedStoryIds,
    ...incoming.chinese.completedStoryIds,
  ]);
  const favoriteSentences = dedupeStrings([
    ...cloud.chinese.favoriteSentences,
    ...incoming.chinese.favoriteSentences,
  ]);
  const readingDates = dedupeSortedDates([
    ...cloud.chinese.readingDates,
    ...incoming.chinese.readingDates,
  ]);
  const dailyPlayDates = dedupeSortedDates([
    ...cloud.dailyPlayDates,
    ...incoming.dailyPlayDates,
  ]);

  const storyNotes: Record<string, string> = {};
  const storyIds = new Set([
    ...Object.keys(cloud.chinese.storyNotes),
    ...Object.keys(incoming.chinese.storyNotes),
  ]);
  for (const storyId of storyIds) {
    if (!isSafeKey(storyId)) continue;
    const cloudNote = (
      getOwnRecordValue(cloud.chinese.storyNotes, storyId) ?? ''
    ).trim();
    const incomingNote = (
      getOwnRecordValue(incoming.chinese.storyNotes, storyId) ?? ''
    ).trim();
    if (incomingNote) {
      setSafeOwnProperty(storyNotes, storyId, incomingNote);
    } else if (cloudNote) {
      setSafeOwnProperty(storyNotes, storyId, cloudNote);
    }
  }

  const teacherRoundsCompleted = Math.max(
    cloud.teacherRoundsCompleted,
    incoming.teacherRoundsCompleted,
  );
  const levelStars = Object.values(mergedLevels).reduce(
    (sum, rec) => sum + rec.starsEarned,
    0,
  );
  const recomputedFloorStars =
    levelStars + teacherRoundsCompleted * 3 + completedStoryIds.length * 3;
  const totalStars = Math.max(
    cloud.totalStars,
    incoming.totalStars,
    recomputedFloorStars,
  );

  const sentenceImitations: Record<string, string> = {};
  const imitationKeys = new Set([
    ...Object.keys(cloud.chinese.sentenceImitations ?? {}),
    ...Object.keys(incoming.chinese.sentenceImitations ?? {}),
  ]);
  for (const key of imitationKeys) {
    if (!isSafeKey(key)) continue;
    const cloudVal = (
      getOwnRecordValue(cloud.chinese.sentenceImitations ?? {}, key) ?? ''
    ).trim();
    const incomingVal = (
      getOwnRecordValue(incoming.chinese.sentenceImitations ?? {}, key) ?? ''
    ).trim();
    if (incomingVal) {
      setSafeOwnProperty(sentenceImitations, key, incomingVal);
    } else if (cloudVal) {
      setSafeOwnProperty(sentenceImitations, key, cloudVal);
    }
  }

  return {
    currentGrade: incoming.currentGrade,
    totalStars,
    teacherRoundsCompleted,
    completedLevels: mergedLevels,
    chinese: {
      completedStoryIds,
      storyNotes,
      favoriteSentences,
      readingDates,
      ...(Object.keys(sentenceImitations).length > 0
        ? { sentenceImitations }
        : {}),
    },
    dailyPlayDates,
    preferences: {
      soundEnabled: incoming.preferences.soundEnabled,
      eyeCareMode: incoming.preferences.eyeCareMode,
    },
  };
}
