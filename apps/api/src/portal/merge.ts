import { z } from 'zod';

export type PortalGrade = 4 | 5 | 6;

export interface PortalLevelCompletion {
  completedAt: string;
  attempts: number;
  starsEarned: number;
}

export interface PortalReciteProgress {
  mastered: number[];
  total: number;
  updatedAt?: string;
  rewarded?: boolean;
}

export interface PortalCurriculumMistakeEntry {
  count: number;
  lastWrongAt: number;
  mastered?: boolean;
}

export interface PortalChineseState {
  completedStoryIds: string[];
  storyNotes: Record<string, string>;
  favoriteSentences: string[];
  readingDates: string[];
  sentenceImitations?: Record<string, string>;
  reciteProgress?: Record<string, PortalReciteProgress>;
  dictationWrongWords?: Record<string, string[]>;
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
  curriculumMistakes?: Record<string, PortalCurriculumMistakeEntry>;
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

const reciteProgressEntrySchema = z
  .object({
    mastered: z.array(z.number().int().min(0).max(200)).max(200),
    total: z.number().int().min(1).max(200),
    updatedAt: z.string().trim().min(1).max(40).optional(),
    rewarded: z.boolean().optional(),
  })
  .strict();

const curriculumMistakeEntrySchema = z
  .object({
    count: z.number().int().min(1).max(10_000),
    lastWrongAt: z.number().int().min(0).max(10_000_000_000_000),
    mastered: z.boolean().optional(),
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
    reciteProgress: z
      .record(safeKeySchema, reciteProgressEntrySchema)
      .refine(
        (items) => Object.keys(items).length <= 100,
        '背诵进度记录超出上限',
      )
      .optional(),
    dictationWrongWords: z
      .record(safeKeySchema, z.array(z.string().trim().min(1).max(24)).max(20))
      .refine(
        (items) => Object.keys(items).length <= 40,
        '听写易错词记录超出上限',
      )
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
    curriculumMistakes: z
      .record(safeKeySchema, curriculumMistakeEntrySchema)
      .refine(
        (items) => Object.keys(items).length <= 120,
        '同步错题记录超出上限',
      )
      .optional(),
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

function normalizeReciteEntry(
  entry: PortalReciteProgress,
): PortalReciteProgress | null {
  const total = Math.min(200, Math.max(1, Math.trunc(entry.total)));
  const seen = new Set<number>();
  for (const idx of entry.mastered) {
    if (!Number.isFinite(idx)) continue;
    const n = Math.trunc(idx);
    if (n >= 0 && n < total) seen.add(n);
  }
  const mastered = [...seen].sort((a, b) => a - b);
  const rewarded = entry.rewarded === true;
  if (mastered.length === 0 && !rewarded) return null;
  const updatedAt =
    typeof entry.updatedAt === 'string' && entry.updatedAt.trim()
      ? entry.updatedAt.trim().slice(0, 40)
      : undefined;
  return {
    mastered,
    total,
    ...(updatedAt ? { updatedAt } : {}),
    ...(rewarded ? { rewarded: true } : {}),
  };
}

function normalizeCurriculumMistakeEntry(
  entry: PortalCurriculumMistakeEntry,
): PortalCurriculumMistakeEntry | null {
  if (
    !Number.isFinite(entry.count) ||
    entry.count < 1 ||
    !Number.isFinite(entry.lastWrongAt) ||
    entry.lastWrongAt < 0
  ) {
    return null;
  }
  return {
    count: Math.min(10_000, Math.max(1, Math.trunc(entry.count))),
    lastWrongAt: Math.min(
      10_000_000_000_000,
      Math.max(0, Math.trunc(entry.lastWrongAt)),
    ),
    mastered: entry.mastered === true,
  };
}

function normalizeDictationWordList(words: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of words) {
    if (out.length >= 20) break;
    const cleaned = raw.trim().slice(0, 24);
    if (!cleaned || seen.has(cleaned)) continue;
    seen.add(cleaned);
    out.push(cleaned);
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

  const reciteProgress: Record<string, PortalReciteProgress> = {};
  if (state.chinese.reciteProgress) {
    for (const [storyId, entry] of Object.entries(state.chinese.reciteProgress)) {
      if (!isSafeKey(storyId) || !entry) continue;
      const clean = normalizeReciteEntry(entry);
      if (clean) {
        setSafeOwnProperty(reciteProgress, storyId, clean);
      }
    }
  }

  const dictationWrongWords: Record<string, string[]> = {};
  if (state.chinese.dictationWrongWords) {
    let storyCount = 0;
    for (const [storyId, words] of Object.entries(
      state.chinese.dictationWrongWords,
    )) {
      if (storyCount >= 40) break;
      const cleanId = storyId.trim().slice(0, 64);
      if (!cleanId || !isSafeKey(cleanId) || !Array.isArray(words)) continue;
      const cleanWords = normalizeDictationWordList(words);
      if (cleanWords.length > 0) {
        setSafeOwnProperty(dictationWrongWords, cleanId, cleanWords);
        storyCount += 1;
      }
    }
  }

  const curriculumMistakes: Record<string, PortalCurriculumMistakeEntry> = {};
  if (state.curriculumMistakes) {
    let mistakeCount = 0;
    for (const [levelId, entry] of Object.entries(state.curriculumMistakes)) {
      if (mistakeCount >= 120) break;
      const cleanId = levelId.trim().slice(0, 64);
      if (!cleanId || !isSafeKey(cleanId) || !entry) continue;
      const clean = normalizeCurriculumMistakeEntry(entry);
      if (clean) {
        setSafeOwnProperty(curriculumMistakes, cleanId, clean);
        mistakeCount += 1;
      }
    }
  }

  return {
    currentGrade: clampPortalGrade(state.currentGrade),
    totalStars: state.totalStars,
    teacherRoundsCompleted: state.teacherRoundsCompleted,
    completedLevels: cloneCompletedLevels(state.completedLevels),
    ...(Object.keys(curriculumMistakes).length > 0
      ? { curriculumMistakes }
      : {}),
    chinese: {
      completedStoryIds: dedupeStrings(state.chinese.completedStoryIds),
      storyNotes,
      favoriteSentences: dedupeStrings(state.chinese.favoriteSentences),
      readingDates: dedupeSortedDates(state.chinese.readingDates),
      ...(Object.keys(sentenceImitations).length > 0
        ? { sentenceImitations }
        : {}),
      ...(Object.keys(reciteProgress).length > 0 ? { reciteProgress } : {}),
      ...(Object.keys(dictationWrongWords).length > 0
        ? { dictationWrongWords }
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

  const reciteProgress: Record<string, PortalReciteProgress> = {};
  const reciteKeys = new Set([
    ...Object.keys(cloud.chinese.reciteProgress ?? {}),
    ...Object.keys(incoming.chinese.reciteProgress ?? {}),
  ]);
  for (const storyId of reciteKeys) {
    if (!isSafeKey(storyId)) continue;
    const c = getOwnRecordValue(cloud.chinese.reciteProgress ?? {}, storyId);
    const i = getOwnRecordValue(incoming.chinese.reciteProgress ?? {}, storyId);
    if (!c && !i) continue;
    const total = Math.max(c?.total ?? 1, i?.total ?? 1);
    const mergedMastered = [...(c?.mastered ?? []), ...(i?.mastered ?? [])];
    const updatedAt =
      c?.updatedAt && i?.updatedAt
        ? c.updatedAt >= i.updatedAt
          ? c.updatedAt
          : i.updatedAt
        : (i?.updatedAt ?? c?.updatedAt);
    const clean = normalizeReciteEntry({
      mastered: mergedMastered,
      total,
      ...(updatedAt ? { updatedAt } : {}),
      ...(c?.rewarded || i?.rewarded ? { rewarded: true } : {}),
    });
    if (clean) {
      setSafeOwnProperty(reciteProgress, storyId, clean);
    }
  }

  const curriculumMistakes: Record<string, PortalCurriculumMistakeEntry> = {};
  const mistakeKeys = new Set([
    ...Object.keys(cloud.curriculumMistakes ?? {}),
    ...Object.keys(incoming.curriculumMistakes ?? {}),
  ]);
  let mergedMistakeCount = 0;
  for (const levelId of mistakeKeys) {
    if (mergedMistakeCount >= 120) break;
    if (!isSafeKey(levelId)) continue;
    const c = getOwnRecordValue(cloud.curriculumMistakes ?? {}, levelId);
    const i = getOwnRecordValue(incoming.curriculumMistakes ?? {}, levelId);
    if (!c && !i) continue;
    let mergedEntry: PortalCurriculumMistakeEntry | null = null;
    if (c && i) {
      const mastered =
        i.lastWrongAt > c.lastWrongAt
          ? i.mastered === true
          : c.lastWrongAt > i.lastWrongAt
            ? c.mastered === true
            : c.mastered === true || i.mastered === true;
      mergedEntry = normalizeCurriculumMistakeEntry({
        count: Math.max(c.count, i.count),
        lastWrongAt: Math.max(c.lastWrongAt, i.lastWrongAt),
        mastered,
      });
    } else if (c) {
      mergedEntry = normalizeCurriculumMistakeEntry(c);
    } else if (i) {
      mergedEntry = normalizeCurriculumMistakeEntry(i);
    }
    if (mergedEntry) {
      setSafeOwnProperty(curriculumMistakes, levelId, mergedEntry);
      mergedMistakeCount += 1;
    }
  }

  const dictationWrongWords: Record<string, string[]> = {};
  const dictationKeys = new Set([
    ...Object.keys(cloud.chinese.dictationWrongWords ?? {}),
    ...Object.keys(incoming.chinese.dictationWrongWords ?? {}),
  ]);
  let mergedDictationCount = 0;
  for (const storyId of dictationKeys) {
    if (mergedDictationCount >= 40) break;
    if (!isSafeKey(storyId)) continue;
    const cWords =
      getOwnRecordValue(cloud.chinese.dictationWrongWords ?? {}, storyId) ?? [];
    const iWords =
      getOwnRecordValue(incoming.chinese.dictationWrongWords ?? {}, storyId) ??
      [];
    const combined = normalizeDictationWordList([...cWords, ...iWords]);
    if (combined.length > 0) {
      setSafeOwnProperty(dictationWrongWords, storyId, combined);
      mergedDictationCount += 1;
    }
  }

  return {
    currentGrade: incoming.currentGrade,
    totalStars,
    teacherRoundsCompleted,
    completedLevels: mergedLevels,
    ...(Object.keys(curriculumMistakes).length > 0
      ? { curriculumMistakes }
      : {}),
    chinese: {
      completedStoryIds,
      storyNotes,
      favoriteSentences,
      readingDates,
      ...(Object.keys(sentenceImitations).length > 0
        ? { sentenceImitations }
        : {}),
      ...(Object.keys(reciteProgress).length > 0 ? { reciteProgress } : {}),
      ...(Object.keys(dictationWrongWords).length > 0
        ? { dictationWrongWords }
        : {}),
    },
    dailyPlayDates,
    preferences: {
      soundEnabled: incoming.preferences.soundEnabled,
      eyeCareMode: incoming.preferences.eyeCareMode,
    },
  };
}
