import type { FastifyInstance } from 'fastify';
import type { Prisma, PrismaClient } from '@prisma/client';
import { z } from 'zod';
import {
  clampPortalGrade,
  createEmptyPortalState,
  isSafeKey,
  mergePortalStates,
  normalizePortalCloudState,
  portalCloudStateSchema,
  setSafeOwnProperty,
  type PortalAlpacaRoom,
  type PortalAlpacaRoomEquipped,
  type PortalCharAnnotationStats,
  type PortalChineseMockExam,
  type PortalClassicBookStats,
  type PortalCloudState,
  type PortalCurriculumMistakeEntry,
  type PortalCustomDictationList,
  type PortalEssayDraft,
  type PortalExamSprint,
  type PortalFocusDayStat,
  type PortalFocusStats,
  type PortalGardenClozeStats,
  type PortalLanguageDrillStats,
  type PortalLevelCompletion,
  type PortalMathMockExam,
  type PortalMentalMathDayStat,
  type PortalMentalMathStats,
  type PortalReciteDictationStats,
  type PortalReciteProgress,
  type PortalReciteReviewEntry,
  type PortalScreenGuard,
  type PortalSentenceCraftStats,
  type PortalSpeedSprintStats,
  type PortalWeeklyPlan,
  type PortalWeeklyPlanTemplateId,
  type PortalWishItem,
  type PortalWishRedemption,
  type PortalWishRedemptionStatus,
  type PortalWishRewards,
  type PortalWordClinicStats,
} from '../portal/merge.js';
import {
  id,
  parse,
  requireAuth,
  requireChildAccess,
  type AuthResolver,
} from './context.js';
import { AppError } from './errors.js';

const putPortalStateBodySchema = z
  .object({
    baseRevision: z.number().int().min(0),
    state: portalCloudStateSchema,
  })
  .strict();

const mergePortalStateBodySchema = z
  .object({
    state: portalCloudStateSchema,
  })
  .strict();

export type PortalStateRow = {
  currentGrade: number;
  totalStars: number;
  teacherRoundsCompleted: number;
  completedLevels: Prisma.JsonValue;
  chineseState: Prisma.JsonValue;
  dailyPlayDates: string[];
  preferences: Prisma.JsonValue;
  revision: number;
  updatedAt: Date;
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const WEEKDAY_KEY_PATTERN = /^[1-7]$/;
const HHMM_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const UNLOCK_PIN_PATTERN = /^(\d{4})?$/;
const WEEKLY_PLAN_TEMPLATES: readonly PortalWeeklyPlanTemplateId[] = [
  'g4-sprint',
  'exam-review',
  'g5-bridge',
  'custom',
];
const ALPACA_ROOM_SLOTS: readonly (keyof PortalAlpacaRoomEquipped)[] = [
  'hat',
  'scarf',
  'glasses',
  'desk',
  'backdrop',
];
const EXAM_SPRINT_SUBJECTS = ['math', 'chinese', 'english'] as const;
const WISH_REDEMPTION_STATUSES: readonly PortalWishRedemptionStatus[] = [
  'pending',
  'redeemed',
  'cancelled',
];

function toFiniteNonNegativeInt(value: unknown, fallback = 0): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.trunc(value));
}

function parseRawMentalMathStats(
  raw: unknown,
): PortalMentalMathStats | undefined {
  if (!isPlainObject(raw)) return undefined;
  const rawDaily = isPlainObject(raw.daily) ? raw.daily : {};
  const daily: Record<string, PortalMentalMathDayStat> = {};
  for (const [date, val] of Object.entries(rawDaily)) {
    if (
      !DATE_KEY_PATTERN.test(date) ||
      !isSafeKey(date) ||
      !isPlainObject(val)
    ) {
      continue;
    }
    setSafeOwnProperty(daily, date, {
      rounds: toFiniteNonNegativeInt(val.rounds),
      bestAccuracy: toFiniteNonNegativeInt(val.bestAccuracy),
      bestStreak: toFiniteNonNegativeInt(val.bestStreak),
      totalCorrect: toFiniteNonNegativeInt(val.totalCorrect),
      totalQuestions: toFiniteNonNegativeInt(val.totalQuestions),
    });
  }
  const bestSeconds =
    typeof raw.bestSeconds === 'number' &&
    Number.isFinite(raw.bestSeconds) &&
    Math.trunc(raw.bestSeconds) >= 1
      ? Math.trunc(raw.bestSeconds)
      : undefined;
  return {
    totalRounds: toFiniteNonNegativeInt(raw.totalRounds),
    bestAccuracy: toFiniteNonNegativeInt(raw.bestAccuracy),
    bestStreak: toFiniteNonNegativeInt(raw.bestStreak),
    ...(bestSeconds !== undefined ? { bestSeconds } : {}),
    daily,
  };
}

function parseRawFocusStats(raw: unknown): PortalFocusStats | undefined {
  if (!isPlainObject(raw)) return undefined;
  const rawDaily = isPlainObject(raw.daily) ? raw.daily : {};
  const daily: Record<string, PortalFocusDayStat> = {};
  for (const [date, val] of Object.entries(rawDaily)) {
    if (
      !DATE_KEY_PATTERN.test(date) ||
      !isSafeKey(date) ||
      !isPlainObject(val)
    ) {
      continue;
    }
    setSafeOwnProperty(daily, date, {
      sessions: toFiniteNonNegativeInt(val.sessions),
      minutes: toFiniteNonNegativeInt(val.minutes),
    });
  }
  return {
    totalSessions: toFiniteNonNegativeInt(raw.totalSessions),
    totalMinutes: toFiniteNonNegativeInt(raw.totalMinutes),
    daily,
  };
}

function parseRawSafeIdList(raw: unknown, maxCount: number): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const rawId of toStringArray(raw)) {
    if (out.length >= maxCount) break;
    const cleanId = rawId.trim().slice(0, 64);
    if (!cleanId || !isSafeKey(cleanId) || seen.has(cleanId)) continue;
    seen.add(cleanId);
    out.push(cleanId);
  }
  return out;
}

function parseRawMathMockExams(raw: unknown): PortalMathMockExam[] {
  if (!Array.isArray(raw)) return [];
  const out: PortalMathMockExam[] = [];
  for (const item of raw) {
    if (!isPlainObject(item)) continue;
    if (
      typeof item.id !== 'string' ||
      typeof item.grade !== 'string' ||
      typeof item.term !== 'string' ||
      typeof item.completedAt !== 'string' ||
      typeof item.score !== 'number' ||
      !Number.isFinite(item.score) ||
      typeof item.total !== 'number' ||
      !Number.isFinite(item.total) ||
      typeof item.durationSec !== 'number' ||
      !Number.isFinite(item.durationSec)
    ) {
      continue;
    }
    const cleanId = item.id.trim().slice(0, 64);
    const grade = item.grade.trim().slice(0, 16);
    const term = item.term.trim().slice(0, 16);
    const completedAt = item.completedAt.trim().slice(0, 40);
    if (!cleanId || !isSafeKey(cleanId) || !grade || !term || !completedAt) {
      continue;
    }
    const weakTags: string[] = [];
    if (Array.isArray(item.weakTags)) {
      const seenTags = new Set<string>();
      for (const rawTag of item.weakTags) {
        if (weakTags.length >= 20) break;
        if (typeof rawTag !== 'string') continue;
        const cleaned = rawTag.trim().slice(0, 40);
        if (!cleaned || !isSafeKey(cleaned) || seenTags.has(cleaned)) continue;
        seenTags.add(cleaned);
        weakTags.push(cleaned);
      }
    }
    out.push({
      id: cleanId,
      grade,
      term,
      score: Math.min(1000, Math.max(0, Math.trunc(item.score))),
      total: Math.min(1000, Math.max(1, Math.trunc(item.total))),
      durationSec: Math.min(86_400, Math.max(0, Math.trunc(item.durationSec))),
      completedAt,
      ...(weakTags.length > 0 ? { weakTags } : {}),
    });
  }
  return out;
}

function parseRawChineseMockExams(raw: unknown): PortalChineseMockExam[] {
  if (!Array.isArray(raw)) return [];
  const out: PortalChineseMockExam[] = [];
  for (const item of raw) {
    if (!isPlainObject(item)) continue;
    if (
      typeof item.id !== 'string' ||
      (item.term !== '4u' && item.term !== '4d') ||
      typeof item.completedAt !== 'string' ||
      typeof item.score !== 'number' ||
      !Number.isFinite(item.score) ||
      typeof item.total !== 'number' ||
      !Number.isFinite(item.total) ||
      typeof item.durationSec !== 'number' ||
      !Number.isFinite(item.durationSec)
    ) {
      continue;
    }
    const cleanId = item.id.trim().slice(0, 64);
    const completedAt = item.completedAt.trim().slice(0, 40);
    if (!cleanId || !isSafeKey(cleanId) || !completedAt) {
      continue;
    }
    const weakTags: string[] = [];
    if (Array.isArray(item.weakTags)) {
      const seenTags = new Set<string>();
      for (const rawTag of item.weakTags) {
        if (weakTags.length >= 8) break;
        if (typeof rawTag !== 'string') continue;
        const cleaned = rawTag.trim().slice(0, 40);
        if (!cleaned || !isSafeKey(cleaned) || seenTags.has(cleaned)) continue;
        seenTags.add(cleaned);
        weakTags.push(cleaned);
      }
    }
    out.push({
      id: cleanId,
      term: item.term,
      score: Math.min(100, Math.max(0, Math.trunc(item.score))),
      total: Math.min(100, Math.max(1, Math.trunc(item.total))),
      durationSec: Math.min(7200, Math.max(0, Math.trunc(item.durationSec))),
      completedAt,
      ...(weakTags.length > 0 ? { weakTags } : {}),
    });
  }
  return out;
}

function parseRawLanguageDrillStats(
  raw: unknown,
): PortalLanguageDrillStats | undefined {
  if (!isPlainObject(raw)) return undefined;
  const lastDate =
    typeof raw.lastDate === 'string' ? raw.lastDate.trim().slice(0, 40) : '';
  return {
    sessions: toFiniteNonNegativeInt(raw.sessions),
    totalQuestions: toFiniteNonNegativeInt(raw.totalQuestions),
    correctQuestions: toFiniteNonNegativeInt(raw.correctQuestions),
    bestStreak: toFiniteNonNegativeInt(raw.bestStreak),
    lastDate,
  };
}

function parseRawSafeShortCodeList(
  raw: unknown,
  maxCount: number,
  maxLength: number,
): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of toStringArray(raw)) {
    if (out.length >= maxCount) break;
    const cleaned = item.trim().slice(0, maxLength);
    if (!cleaned || !isSafeKey(cleaned) || seen.has(cleaned)) continue;
    seen.add(cleaned);
    out.push(cleaned);
  }
  return out;
}

function parseRawWeeklyPlan(raw: unknown): PortalWeeklyPlan | undefined {
  if (!isPlainObject(raw)) return undefined;
  const templateId: PortalWeeklyPlanTemplateId =
    typeof raw.templateId === 'string' &&
    WEEKLY_PLAN_TEMPLATES.includes(raw.templateId as PortalWeeklyPlanTemplateId)
      ? (raw.templateId as PortalWeeklyPlanTemplateId)
      : 'custom';

  const days: Record<string, string[]> = {};
  if (isPlainObject(raw.days)) {
    for (const [dayKey, tasks] of Object.entries(raw.days)) {
      if (
        !WEEKDAY_KEY_PATTERN.test(dayKey) ||
        !isSafeKey(dayKey) ||
        !Array.isArray(tasks)
      ) {
        continue;
      }
      setSafeOwnProperty(days, dayKey, parseRawSafeShortCodeList(tasks, 6, 32));
    }
  }

  const completedByDate: Record<string, string[]> = {};
  if (isPlainObject(raw.completedByDate)) {
    const validDates = Object.keys(raw.completedByDate)
      .filter((date) => DATE_KEY_PATTERN.test(date) && isSafeKey(date))
      .sort((a, b) => (a < b ? 1 : a > b ? -1 : 0))
      .slice(0, 30);
    for (const date of validDates) {
      const val = raw.completedByDate[date];
      if (!Array.isArray(val)) continue;
      const codes = parseRawSafeShortCodeList(val, 12, 32);
      if (codes.length > 0) {
        setSafeOwnProperty(completedByDate, date, codes);
      }
    }
  }

  const updatedAt =
    typeof raw.updatedAt === 'string' && raw.updatedAt.trim()
      ? raw.updatedAt.trim().slice(0, 40)
      : undefined;

  return {
    enabled: raw.enabled === true,
    templateId,
    days,
    ...(Object.keys(completedByDate).length > 0 ? { completedByDate } : {}),
    ...(updatedAt ? { updatedAt } : {}),
  };
}

function parseRawAlpacaRoom(raw: unknown): PortalAlpacaRoom | undefined {
  if (!isPlainObject(raw)) return undefined;
  const unlockedIds = parseRawSafeShortCodeList(raw.unlockedIds, 60, 40);
  const equipped: PortalAlpacaRoomEquipped = {};
  if (isPlainObject(raw.equipped)) {
    for (const slot of ALPACA_ROOM_SLOTS) {
      const val = raw.equipped[slot];
      if (typeof val !== 'string') continue;
      const cleaned = val.trim().slice(0, 40);
      if (cleaned && isSafeKey(cleaned)) {
        equipped[slot] = cleaned;
      }
    }
  }
  const spentStars = Math.min(100_000, toFiniteNonNegativeInt(raw.spentStars));
  return {
    unlockedIds,
    equipped,
    spentStars,
  };
}

function parseRawScreenGuard(raw: unknown): PortalScreenGuard | undefined {
  if (!isPlainObject(raw)) return undefined;
  const dailyLimitMinutes =
    typeof raw.dailyLimitMinutes === 'number' &&
    Number.isFinite(raw.dailyLimitMinutes)
      ? Math.min(240, Math.max(10, Math.trunc(raw.dailyLimitMinutes)))
      : 40;
  const bedtimeStart =
    typeof raw.bedtimeStart === 'string' &&
    HHMM_TIME_PATTERN.test(raw.bedtimeStart)
      ? raw.bedtimeStart
      : '21:30';
  const bedtimeEnd =
    typeof raw.bedtimeEnd === 'string' && HHMM_TIME_PATTERN.test(raw.bedtimeEnd)
      ? raw.bedtimeEnd
      : '06:30';
  const unlockPin =
    typeof raw.unlockPin === 'string' &&
    UNLOCK_PIN_PATTERN.test(raw.unlockPin.trim())
      ? raw.unlockPin.trim()
      : undefined;
  const updatedAt =
    typeof raw.updatedAt === 'string' && raw.updatedAt.trim()
      ? raw.updatedAt.trim().slice(0, 40)
      : undefined;

  return {
    enabled: raw.enabled === true,
    dailyLimitMinutes,
    bedtimeEnabled: raw.bedtimeEnabled === true,
    bedtimeStart,
    bedtimeEnd,
    ...(unlockPin !== undefined ? { unlockPin } : {}),
    ...(updatedAt ? { updatedAt } : {}),
  };
}

function parseRawExamSprint(raw: unknown): PortalExamSprint | undefined {
  if (!isPlainObject(raw)) return undefined;
  const examDate =
    typeof raw.examDate === 'string' ? raw.examDate.trim() : '';
  const updatedAt =
    typeof raw.updatedAt === 'string' ? raw.updatedAt.trim().slice(0, 40) : '';
  if (!DATE_KEY_PATTERN.test(examDate) || !updatedAt) return undefined;

  const examTitle =
    typeof raw.examTitle === 'string' && raw.examTitle.trim()
      ? raw.examTitle.trim().slice(0, 40)
      : '期末冲刺';

  const seenSubjects = new Set<string>();
  const focusSubjects: string[] = [];
  if (Array.isArray(raw.focusSubjects)) {
    for (const item of raw.focusSubjects) {
      if (typeof item !== 'string') continue;
      const cleaned = item.trim();
      if (
        !(EXAM_SPRINT_SUBJECTS as readonly string[]).includes(cleaned) ||
        seenSubjects.has(cleaned)
      ) {
        continue;
      }
      seenSubjects.add(cleaned);
      focusSubjects.push(cleaned);
    }
  }

  const daySet = new Set<number>();
  if (Array.isArray(raw.completedDays)) {
    for (const item of raw.completedDays) {
      if (typeof item !== 'number' || !Number.isFinite(item)) continue;
      const n = Math.trunc(item);
      if (n >= 1 && n <= 7) daySet.add(n);
    }
  }

  return {
    enabled: raw.enabled === true,
    examTitle,
    examDate,
    focusSubjects:
      focusSubjects.length > 0 ? focusSubjects : [...EXAM_SPRINT_SUBJECTS],
    completedDays: [...daySet].sort((a, b) => a - b),
    updatedAt,
  };
}

function parseRawWishRewards(raw: unknown): PortalWishRewards | undefined {
  if (!isPlainObject(raw)) return undefined;
  const updatedAt =
    typeof raw.updatedAt === 'string' ? raw.updatedAt.trim().slice(0, 40) : '';
  if (!updatedAt) return undefined;

  const wishes: PortalWishItem[] = [];
  if (Array.isArray(raw.wishes)) {
    const seenWishIds = new Set<string>();
    for (const item of raw.wishes) {
      if (wishes.length >= 12) break;
      if (!isPlainObject(item)) continue;
      if (
        typeof item.id !== 'string' ||
        typeof item.title !== 'string' ||
        typeof item.costStars !== 'number' ||
        !Number.isFinite(item.costStars)
      ) {
        continue;
      }
      const cleanId = item.id.trim().slice(0, 48);
      const title = item.title.trim().slice(0, 40);
      if (!cleanId || !isSafeKey(cleanId) || seenWishIds.has(cleanId) || !title) {
        continue;
      }
      const rawIcon =
        typeof item.icon === 'string' ? item.icon.trim().slice(0, 24) : '';
      seenWishIds.add(cleanId);
      wishes.push({
        id: cleanId,
        title,
        costStars: Math.min(500, Math.max(5, Math.trunc(item.costStars))),
        icon: rawIcon || 'gift',
        active: item.active === true,
      });
    }
  }

  const redemptions: PortalWishRedemption[] = [];
  if (Array.isArray(raw.redemptions)) {
    for (const item of raw.redemptions) {
      if (!isPlainObject(item)) continue;
      if (
        typeof item.id !== 'string' ||
        typeof item.wishId !== 'string' ||
        typeof item.wishTitle !== 'string' ||
        typeof item.requestedAt !== 'string' ||
        typeof item.status !== 'string' ||
        typeof item.costStars !== 'number' ||
        !Number.isFinite(item.costStars)
      ) {
        continue;
      }
      const cleanId = item.id.trim().slice(0, 64);
      const wishId = item.wishId.trim().slice(0, 48);
      const wishTitle = item.wishTitle.trim().slice(0, 40);
      const requestedAt = item.requestedAt.trim().slice(0, 40);
      if (
        !cleanId ||
        !isSafeKey(cleanId) ||
        !wishId ||
        !isSafeKey(wishId) ||
        !wishTitle ||
        !requestedAt ||
        !WISH_REDEMPTION_STATUSES.includes(
          item.status as PortalWishRedemptionStatus,
        )
      ) {
        continue;
      }
      const redeemedAt =
        typeof item.redeemedAt === 'string' && item.redeemedAt.trim()
          ? item.redeemedAt.trim().slice(0, 40)
          : undefined;
      redemptions.push({
        id: cleanId,
        wishId,
        wishTitle,
        costStars: Math.min(500, Math.max(5, Math.trunc(item.costStars))),
        status: item.status as PortalWishRedemptionStatus,
        requestedAt,
        ...(redeemedAt ? { redeemedAt } : {}),
      });
    }
  }

  return {
    enabled: raw.enabled === true,
    wishes,
    redemptions,
    updatedAt,
  };
}

function parseRawWordClinicStats(
  raw: unknown,
): PortalWordClinicStats | undefined {
  if (!isPlainObject(raw)) return undefined;
  const lastDate =
    typeof raw.lastDate === 'string' ? raw.lastDate.trim().slice(0, 40) : '';
  return {
    totalCorrect: toFiniteNonNegativeInt(raw.totalCorrect),
    totalAnswered: toFiniteNonNegativeInt(raw.totalAnswered),
    sessions: toFiniteNonNegativeInt(raw.sessions),
    lastDate,
  };
}

function parseRawStudyMinutesByDate(raw: unknown): Record<string, number> {
  if (!isPlainObject(raw)) return {};
  const deduped = new Map<string, number>();
  for (const [rawDate, val] of Object.entries(raw)) {
    const date = rawDate.trim();
    if (!DATE_KEY_PATTERN.test(date) || !isSafeKey(date)) continue;
    if (typeof val !== 'number' || !Number.isFinite(val)) continue;
    const minutes = Math.min(480, Math.max(0, Math.trunc(val)));
    const prev = deduped.get(date);
    deduped.set(date, prev === undefined ? minutes : Math.max(prev, minutes));
  }
  const sortedDates = [...deduped.keys()]
    .sort((a, b) => (a < b ? 1 : a > b ? -1 : 0))
    .slice(0, 14);
  const out: Record<string, number> = {};
  for (const date of sortedDates) {
    setSafeOwnProperty(out, date, deduped.get(date)!);
  }
  return out;
}

function parseRawSentenceCraftStats(
  raw: unknown,
): PortalSentenceCraftStats | undefined {
  if (!isPlainObject(raw)) return undefined;
  const rawDate = typeof raw.lastDate === 'string' ? raw.lastDate.trim() : '';
  const lastDate = DATE_KEY_PATTERN.test(rawDate) ? rawDate : '';
  return {
    totalCorrect: Math.min(100_000, toFiniteNonNegativeInt(raw.totalCorrect)),
    totalAnswered: Math.min(100_000, toFiniteNonNegativeInt(raw.totalAnswered)),
    sessions: Math.min(100_000, toFiniteNonNegativeInt(raw.sessions)),
    lastDate,
  };
}

function parseRawCharAnnotationStats(
  raw: unknown,
): PortalCharAnnotationStats | undefined {
  if (!isPlainObject(raw)) return undefined;
  const rawDate = typeof raw.lastDate === 'string' ? raw.lastDate.trim() : '';
  const lastDate = DATE_KEY_PATTERN.test(rawDate) ? rawDate : '';
  const totalAnswered = Math.min(
    100_000,
    toFiniteNonNegativeInt(raw.totalAnswered),
  );
  const totalCorrect = Math.min(
    totalAnswered,
    Math.min(100_000, toFiniteNonNegativeInt(raw.totalCorrect)),
  );
  const sessions = Math.min(100_000, toFiniteNonNegativeInt(raw.sessions));
  const masteredIds = parseRawSafeShortCodeList(raw.masteredIds, 120, 40);
  if (
    sessions === 0 &&
    totalAnswered === 0 &&
    totalCorrect === 0 &&
    masteredIds.length === 0 &&
    !lastDate
  ) {
    return undefined;
  }
  return {
    totalCorrect,
    totalAnswered,
    sessions,
    masteredIds,
    lastDate,
  };
}

function parseRawMistakeClearDates(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const cleaned = item.trim();
    if (!DATE_KEY_PATTERN.test(cleaned)) continue;
    seen.add(cleaned);
  }
  return [...seen]
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
    .slice(-60);
}

function parseRawGardenClozeStats(
  raw: unknown,
): PortalGardenClozeStats | undefined {
  if (!isPlainObject(raw)) return undefined;
  const rawDate = typeof raw.lastDate === 'string' ? raw.lastDate.trim() : '';
  const lastDate = DATE_KEY_PATTERN.test(rawDate) ? rawDate : '';
  const totalAnswered = Math.min(
    100_000,
    toFiniteNonNegativeInt(raw.totalAnswered),
  );
  const totalCorrect = Math.min(
    totalAnswered,
    Math.min(100_000, toFiniteNonNegativeInt(raw.totalCorrect)),
  );
  const sessions = Math.min(100_000, toFiniteNonNegativeInt(raw.sessions));
  const masteredIds = parseRawSafeShortCodeList(raw.masteredIds, 120, 64);
  if (
    sessions === 0 &&
    totalAnswered === 0 &&
    totalCorrect === 0 &&
    masteredIds.length === 0 &&
    !lastDate
  ) {
    return undefined;
  }
  return {
    totalCorrect,
    totalAnswered,
    sessions,
    masteredIds,
    lastDate,
  };
}

function parseRawClassicBookStats(
  raw: unknown,
): PortalClassicBookStats | undefined {
  if (!isPlainObject(raw)) return undefined;
  const totalAnswered = Math.min(
    100_000,
    toFiniteNonNegativeInt(raw.totalAnswered),
  );
  const totalCorrect = Math.min(
    totalAnswered,
    Math.min(100_000, toFiniteNonNegativeInt(raw.totalCorrect)),
  );
  const roundsCompleted = Math.min(
    100_000,
    toFiniteNonNegativeInt(raw.roundsCompleted),
  );
  const masteredIds = parseRawSafeShortCodeList(raw.masteredIds, 80, 64);
  const updatedAt =
    typeof raw.updatedAt === 'string' ? raw.updatedAt.trim().slice(0, 40) : '';
  if (
    roundsCompleted === 0 &&
    totalAnswered === 0 &&
    totalCorrect === 0 &&
    masteredIds.length === 0 &&
    !updatedAt
  ) {
    return undefined;
  }
  return {
    masteredIds,
    totalAnswered,
    totalCorrect,
    roundsCompleted,
    updatedAt,
  };
}

function parseRawReciteDictationStats(
  raw: unknown,
): PortalReciteDictationStats | undefined {
  if (!isPlainObject(raw)) return undefined;
  const totalAnswered = Math.min(
    100_000,
    toFiniteNonNegativeInt(raw.totalAnswered),
  );
  const totalCorrect = Math.min(
    totalAnswered,
    Math.min(100_000, toFiniteNonNegativeInt(raw.totalCorrect)),
  );
  const roundsCompleted = Math.min(
    100_000,
    toFiniteNonNegativeInt(raw.roundsCompleted),
  );
  const masteredBlankIds = parseRawSafeShortCodeList(
    raw.masteredBlankIds,
    160,
    64,
  );
  const wrongBlankIds = parseRawSafeShortCodeList(raw.wrongBlankIds, 120, 64);
  const updatedAt =
    typeof raw.updatedAt === 'string' ? raw.updatedAt.trim().slice(0, 40) : '';
  if (
    roundsCompleted === 0 &&
    totalAnswered === 0 &&
    totalCorrect === 0 &&
    masteredBlankIds.length === 0 &&
    wrongBlankIds.length === 0 &&
    !updatedAt
  ) {
    return undefined;
  }
  return {
    masteredBlankIds,
    wrongBlankIds,
    totalAnswered,
    totalCorrect,
    roundsCompleted,
    updatedAt,
  };
}

function parseRawSpeedSprintStats(
  raw: unknown,
): PortalSpeedSprintStats | undefined {
  if (!isPlainObject(raw)) return undefined;
  const bestScore = Math.min(100, toFiniteNonNegativeInt(raw.bestScore));
  const bestStreak = Math.min(200, toFiniteNonNegativeInt(raw.bestStreak));
  const totalRounds = Math.min(
    100_000,
    toFiniteNonNegativeInt(raw.totalRounds),
  );
  const totalAnswered = Math.min(
    100_000,
    toFiniteNonNegativeInt(raw.totalAnswered),
  );
  const totalCorrect = Math.min(
    totalAnswered,
    Math.min(100_000, toFiniteNonNegativeInt(raw.totalCorrect)),
  );
  const weakCategoryIds = parseRawSafeShortCodeList(
    raw.weakCategoryIds,
    12,
    64,
  );
  const updatedAt =
    typeof raw.updatedAt === 'string' ? raw.updatedAt.trim().slice(0, 40) : '';
  if (
    bestScore === 0 &&
    bestStreak === 0 &&
    totalRounds === 0 &&
    totalAnswered === 0 &&
    totalCorrect === 0 &&
    weakCategoryIds.length === 0 &&
    !updatedAt
  ) {
    return undefined;
  }
  return {
    bestScore,
    bestStreak,
    totalRounds,
    totalAnswered,
    totalCorrect,
    weakCategoryIds,
    updatedAt,
  };
}

function parseRawGuidedSessionDates(raw: unknown): string[] {
  return parseRawMistakeClearDates(raw);
}

function parseRawReciteReviewMap(
  raw: unknown,
): Record<string, PortalReciteReviewEntry> {
  if (!isPlainObject(raw)) return {};
  const out: Record<string, PortalReciteReviewEntry> = {};
  for (const [rawId, val] of Object.entries(raw)) {
    const cleanId = rawId.trim().slice(0, 64);
    if (!cleanId || !isSafeKey(cleanId) || !isPlainObject(val)) continue;
    if (
      typeof val.stage !== 'number' ||
      !Number.isFinite(val.stage) ||
      typeof val.reviewCount !== 'number' ||
      !Number.isFinite(val.reviewCount) ||
      typeof val.nextReviewDate !== 'string'
    ) {
      continue;
    }
    const nextReviewDate = val.nextReviewDate.trim();
    if (!DATE_KEY_PATTERN.test(nextReviewDate)) continue;
    const lastReviewedAt =
      typeof val.lastReviewedAt === 'string'
        ? val.lastReviewedAt.trim().slice(0, 40)
        : '';
    setSafeOwnProperty(out, cleanId, {
      stage: Math.min(6, Math.max(0, Math.trunc(val.stage))),
      nextReviewDate,
      lastReviewedAt,
      reviewCount: Math.min(500, Math.max(0, Math.trunc(val.reviewCount))),
    });
  }
  return out;
}

function parseRawEssayDrafts(raw: unknown): PortalEssayDraft[] {
  if (!Array.isArray(raw)) return [];
  const out: PortalEssayDraft[] = [];
  for (const item of raw) {
    if (!isPlainObject(item)) continue;
    if (
      typeof item.id !== 'string' ||
      typeof item.topicId !== 'string' ||
      typeof item.title !== 'string' ||
      typeof item.draftText !== 'string' ||
      typeof item.updatedAt !== 'string' ||
      !Array.isArray(item.outline)
    ) {
      continue;
    }
    const cleanId = item.id.trim().slice(0, 48);
    const topicId = item.topicId.trim().slice(0, 48);
    const title = item.title.trim().slice(0, 80);
    const updatedAt = item.updatedAt.trim().slice(0, 40);
    if (
      !cleanId ||
      !isSafeKey(cleanId) ||
      !topicId ||
      !isSafeKey(topicId) ||
      !title ||
      !updatedAt
    ) {
      continue;
    }
    const outline: string[] = [];
    for (const rawLine of item.outline) {
      if (outline.length >= 8) break;
      if (typeof rawLine !== 'string') continue;
      outline.push(rawLine.trim().slice(0, 200));
    }
    const quotedSentences: string[] = [];
    if (Array.isArray(item.quotedSentences)) {
      const seenQuotes = new Set<string>();
      for (const rawQuote of item.quotedSentences) {
        if (quotedSentences.length >= 6) break;
        if (typeof rawQuote !== 'string') continue;
        const cleaned = rawQuote.trim().slice(0, 200);
        if (!cleaned || seenQuotes.has(cleaned)) continue;
        seenQuotes.add(cleaned);
        quotedSentences.push(cleaned);
      }
    }
    out.push({
      id: cleanId,
      topicId,
      title,
      outline,
      draftText: item.draftText.slice(0, 2000),
      ...(quotedSentences.length > 0 ? { quotedSentences } : {}),
      updatedAt,
    });
  }
  return out;
}

export function rowToPortalCloudState(
  row: PortalStateRow,
  fallbackGrade: number,
): PortalCloudState {
  const empty = createEmptyPortalState(fallbackGrade);

  const rawLevels = isPlainObject(row.completedLevels)
    ? row.completedLevels
    : {};
  const completedLevels: Record<string, PortalLevelCompletion> = {};
  for (const [levelId, val] of Object.entries(rawLevels)) {
    if (!isSafeKey(levelId) || !isPlainObject(val)) continue;
    if (
      typeof val.completedAt === 'string' &&
      typeof val.attempts === 'number' &&
      Number.isFinite(val.attempts) &&
      typeof val.starsEarned === 'number' &&
      Number.isFinite(val.starsEarned)
    ) {
      setSafeOwnProperty(completedLevels, levelId, {
        completedAt: val.completedAt,
        attempts: Math.max(0, Math.trunc(val.attempts)),
        starsEarned: Math.max(0, Math.trunc(val.starsEarned)),
      });
    }
  }

  const rawChinese = isPlainObject(row.chineseState) ? row.chineseState : {};
  const rawNotes = isPlainObject(rawChinese.storyNotes)
    ? rawChinese.storyNotes
    : {};
  const storyNotes: Record<string, string> = {};
  for (const [storyId, note] of Object.entries(rawNotes)) {
    if (!isSafeKey(storyId)) continue;
    if (typeof note === 'string' && note.trim()) {
      setSafeOwnProperty(storyNotes, storyId, note.trim());
    }
  }

  const rawImitations = isPlainObject(rawChinese.sentenceImitations)
    ? rawChinese.sentenceImitations
    : {};
  const sentenceImitations: Record<string, string> = {};
  for (const [title, text] of Object.entries(rawImitations)) {
    if (!isSafeKey(title)) continue;
    if (typeof text === 'string' && text.trim()) {
      setSafeOwnProperty(sentenceImitations, title, text.trim().slice(0, 400));
    }
  }

  const rawRecite = isPlainObject(rawChinese.reciteProgress)
    ? rawChinese.reciteProgress
    : {};
  const reciteProgress: Record<string, PortalReciteProgress> = {};
  for (const [storyId, val] of Object.entries(rawRecite)) {
    if (!isSafeKey(storyId) || !isPlainObject(val)) continue;
    const total =
      typeof val.total === 'number' && Number.isFinite(val.total)
        ? Math.min(200, Math.max(1, Math.trunc(val.total)))
        : 0;
    if (total <= 0 || !Array.isArray(val.mastered)) continue;
    const mastered = val.mastered
      .filter(
        (item): item is number =>
          typeof item === 'number' && Number.isFinite(item),
      )
      .map((item) => Math.trunc(item))
      .filter((item) => item >= 0 && item < total);
    const rewarded = val.rewarded === true;
    if (mastered.length === 0 && !rewarded) continue;
    const updatedAt =
      typeof val.updatedAt === 'string' && val.updatedAt.trim()
        ? val.updatedAt.trim().slice(0, 40)
        : undefined;
    setSafeOwnProperty(reciteProgress, storyId, {
      mastered,
      total,
      ...(updatedAt ? { updatedAt } : {}),
      ...(rewarded ? { rewarded: true } : {}),
    });
  }

  const rawDictation = isPlainObject(rawChinese.dictationWrongWords)
    ? rawChinese.dictationWrongWords
    : {};
  const dictationWrongWords: Record<string, string[]> = {};
  let dictationStoryCount = 0;
  for (const [storyId, val] of Object.entries(rawDictation)) {
    if (dictationStoryCount >= 40) break;
    if (!isSafeKey(storyId) || !Array.isArray(val)) continue;
    const seen = new Set<string>();
    const words: string[] = [];
    for (const item of val) {
      if (words.length >= 20) break;
      if (typeof item !== 'string') continue;
      const cleaned = item.trim().slice(0, 24);
      if (!cleaned || seen.has(cleaned)) continue;
      seen.add(cleaned);
      words.push(cleaned);
    }
    if (words.length > 0) {
      setSafeOwnProperty(dictationWrongWords, storyId, words);
      dictationStoryCount += 1;
    }
  }

  const customDictationLists: PortalCustomDictationList[] = [];
  if (Array.isArray(rawChinese.customDictationLists)) {
    const seenListIds = new Set<string>();
    for (const item of rawChinese.customDictationLists) {
      if (customDictationLists.length >= 20) break;
      if (!isPlainObject(item)) continue;
      if (
        typeof item.id !== 'string' ||
        typeof item.title !== 'string' ||
        typeof item.createdAt !== 'string' ||
        !Array.isArray(item.words)
      ) {
        continue;
      }
      const cleanId = item.id.trim().slice(0, 48);
      const title = item.title.trim().slice(0, 40);
      const createdAt = item.createdAt.trim().slice(0, 40);
      if (!cleanId || !isSafeKey(cleanId) || seenListIds.has(cleanId)) continue;
      if (!title || !createdAt) continue;
      const seenWords = new Set<string>();
      const words: string[] = [];
      for (const w of item.words) {
        if (words.length >= 40) break;
        if (typeof w !== 'string') continue;
        const cleaned = w.trim().slice(0, 24);
        if (!cleaned || seenWords.has(cleaned)) continue;
        seenWords.add(cleaned);
        words.push(cleaned);
      }
      if (words.length === 0) continue;
      seenListIds.add(cleanId);
      customDictationLists.push({ id: cleanId, title, words, createdAt });
    }
  }

  const poetryMasteredIds = parseRawSafeIdList(
    rawChinese.poetryMasteredIds,
    100,
  );
  const readingCoachIds = parseRawSafeIdList(rawChinese.readingCoachIds, 120);
  const languageDrillStats = parseRawLanguageDrillStats(
    rawChinese.languageDrillStats,
  );
  const essayDrafts = parseRawEssayDrafts(rawChinese.essayDrafts);
  const classicalIds = parseRawSafeIdList(rawChinese.classicalIds, 32);
  const wordClinicStats = parseRawWordClinicStats(rawChinese.wordClinicStats);
  const sentenceCraftStats = parseRawSentenceCraftStats(
    rawChinese.sentenceCraftStats,
  );
  const charAnnotationStats = parseRawCharAnnotationStats(
    rawChinese.charAnnotationStats,
  );
  const gardenClozeStats = parseRawGardenClozeStats(
    rawChinese.gardenClozeStats,
  );
  const classicBookStats = parseRawClassicBookStats(
    rawChinese.classicBookStats,
  );
  const reciteDictationStats = parseRawReciteDictationStats(
    rawChinese.reciteDictationStats,
  );
  const reciteReviewMap = parseRawReciteReviewMap(rawChinese.reciteReviewMap);
  const chineseMockExams = parseRawChineseMockExams(rawChinese.mockExams);

  const rawPrefs = isPlainObject(row.preferences) ? row.preferences : {};

  // 零 Prisma 迁移方案：curriculumMistakes 持久化在 preferences JSONB 内部槽位 `_curriculumMistakes`
  const rawMistakes = isPlainObject(rawPrefs._curriculumMistakes)
    ? rawPrefs._curriculumMistakes
    : isPlainObject(rawPrefs.curriculumMistakes)
      ? rawPrefs.curriculumMistakes
      : {};
  const curriculumMistakes: Record<string, PortalCurriculumMistakeEntry> = {};
  let mistakeCount = 0;
  for (const [levelId, val] of Object.entries(rawMistakes)) {
    if (mistakeCount >= 120) break;
    if (!isSafeKey(levelId) || !isPlainObject(val)) continue;
    if (
      typeof val.count === 'number' &&
      Number.isFinite(val.count) &&
      val.count >= 1 &&
      typeof val.lastWrongAt === 'number' &&
      Number.isFinite(val.lastWrongAt) &&
      val.lastWrongAt >= 0
    ) {
      setSafeOwnProperty(curriculumMistakes, levelId, {
        count: Math.min(10_000, Math.max(1, Math.trunc(val.count))),
        lastWrongAt: Math.min(
          10_000_000_000_000,
          Math.max(0, Math.trunc(val.lastWrongAt)),
        ),
        mastered: val.mastered === true,
      });
      mistakeCount += 1;
    }
  }

  // 零 Prisma 迁移方案：mentalMath / focusStats / mathMockExams / scienceCardIds 持久化在 preferences JSONB 内部槽位
  const mentalMath = parseRawMentalMathStats(
    rawPrefs._mentalMath ?? rawPrefs.mentalMath,
  );
  const focusStats = parseRawFocusStats(
    rawPrefs._focusStats ?? rawPrefs.focusStats,
  );
  const mathMockExams = parseRawMathMockExams(
    rawPrefs._mathMockExams ?? rawPrefs.mathMockExams,
  );
  const scienceCardIds = parseRawSafeIdList(
    rawPrefs._scienceCardIds ?? rawPrefs.scienceCardIds,
    120,
  );
  // 零 Prisma 迁移方案：weeklyPlan / alpacaRoom / screenGuard / examSprint / wishRewards 持久化在 preferences JSONB 内部槽位
  const weeklyPlan = parseRawWeeklyPlan(
    rawPrefs._weeklyPlan ?? rawPrefs.weeklyPlan,
  );
  const alpacaRoom = parseRawAlpacaRoom(
    rawPrefs._alpacaRoom ?? rawPrefs.alpacaRoom,
  );
  const screenGuard = parseRawScreenGuard(
    rawPrefs._screenGuard ?? rawPrefs.screenGuard,
  );
  const examSprint = parseRawExamSprint(
    rawPrefs._examSprint ?? rawPrefs.examSprint,
  );
  const wishRewards = parseRawWishRewards(
    rawPrefs._wishRewards ?? rawPrefs.wishRewards,
  );
  // 零 Prisma 迁移方案：studyMinutesByDate / cultureCardIds / mistakeClearDates / guidedSessionDates 持久化在 preferences JSONB 内部槽位
  const studyMinutesByDate = parseRawStudyMinutesByDate(
    rawPrefs._studyMinutesByDate ?? rawPrefs.studyMinutesByDate,
  );
  const cultureCardIds = parseRawSafeIdList(
    rawPrefs._cultureCardIds ?? rawPrefs.cultureCardIds,
    48,
  );
  const mistakeClearDates = parseRawMistakeClearDates(
    rawPrefs._mistakeClearDates ?? rawPrefs.mistakeClearDates,
  );
  const guidedSessionDates = parseRawGuidedSessionDates(
    rawPrefs._guidedSessionDates ?? rawPrefs.guidedSessionDates,
  );
  // 零 Prisma 迁移方案：childFocusMode / speedSprintStats / claimedBadgeIds 持久化在 preferences JSONB 内部槽位，对外严格剥离并映射到顶层
  const childFocusMode =
    typeof rawPrefs._childFocusMode === 'boolean'
      ? rawPrefs._childFocusMode
      : typeof rawPrefs.childFocusMode === 'boolean'
        ? rawPrefs.childFocusMode
        : false;
  const speedSprintStats = parseRawSpeedSprintStats(
    rawPrefs._speedSprintStats ?? rawPrefs.speedSprintStats,
  );
  const claimedBadgeIds = parseRawSafeIdList(
    rawPrefs._claimedBadgeIds ?? rawPrefs.claimedBadgeIds,
    32,
  );

  return normalizePortalCloudState({
    currentGrade: clampPortalGrade(row.currentGrade ?? empty.currentGrade),
    totalStars: Math.max(0, Math.trunc(row.totalStars)),
    teacherRoundsCompleted: Math.max(0, Math.trunc(row.teacherRoundsCompleted)),
    completedLevels,
    ...(Object.keys(curriculumMistakes).length > 0
      ? { curriculumMistakes }
      : {}),
    ...(mentalMath ? { mentalMath } : {}),
    ...(focusStats ? { focusStats } : {}),
    ...(mathMockExams.length > 0 ? { mathMockExams } : {}),
    ...(scienceCardIds.length > 0 ? { scienceCardIds } : {}),
    ...(weeklyPlan ? { weeklyPlan } : {}),
    ...(alpacaRoom ? { alpacaRoom } : {}),
    ...(screenGuard ? { screenGuard } : {}),
    ...(examSprint ? { examSprint } : {}),
    ...(wishRewards ? { wishRewards } : {}),
    ...(Object.keys(studyMinutesByDate).length > 0
      ? { studyMinutesByDate }
      : {}),
    ...(cultureCardIds.length > 0 ? { cultureCardIds } : {}),
    ...(mistakeClearDates.length > 0 ? { mistakeClearDates } : {}),
    ...(guidedSessionDates.length > 0 ? { guidedSessionDates } : {}),
    childFocusMode,
    ...(speedSprintStats ? { speedSprintStats } : {}),
    ...(claimedBadgeIds.length > 0 ? { claimedBadgeIds } : {}),
    chinese: {
      completedStoryIds: toStringArray(rawChinese.completedStoryIds),
      storyNotes,
      favoriteSentences: toStringArray(rawChinese.favoriteSentences),
      readingDates: toStringArray(rawChinese.readingDates),
      ...(Object.keys(sentenceImitations).length > 0
        ? { sentenceImitations }
        : {}),
      ...(Object.keys(reciteProgress).length > 0 ? { reciteProgress } : {}),
      ...(Object.keys(dictationWrongWords).length > 0
        ? { dictationWrongWords }
        : {}),
      ...(customDictationLists.length > 0 ? { customDictationLists } : {}),
      ...(poetryMasteredIds.length > 0 ? { poetryMasteredIds } : {}),
      ...(readingCoachIds.length > 0 ? { readingCoachIds } : {}),
      ...(languageDrillStats ? { languageDrillStats } : {}),
      ...(essayDrafts.length > 0 ? { essayDrafts } : {}),
      ...(classicalIds.length > 0 ? { classicalIds } : {}),
      ...(wordClinicStats ? { wordClinicStats } : {}),
      ...(sentenceCraftStats ? { sentenceCraftStats } : {}),
      ...(charAnnotationStats ? { charAnnotationStats } : {}),
      ...(gardenClozeStats ? { gardenClozeStats } : {}),
      ...(classicBookStats ? { classicBookStats } : {}),
      ...(reciteDictationStats ? { reciteDictationStats } : {}),
      ...(Object.keys(reciteReviewMap).length > 0 ? { reciteReviewMap } : {}),
      ...(chineseMockExams.length > 0 ? { mockExams: chineseMockExams } : {}),
    },
    dailyPlayDates: toStringArray(row.dailyPlayDates),
    preferences: {
      soundEnabled: rawPrefs.soundEnabled !== false,
      eyeCareMode: rawPrefs.eyeCareMode === true,
    },
  });
}

export function toPrismaData(
  state: PortalCloudState,
  revision: number,
  now: Date,
) {
  const persistedPreferences = {
    soundEnabled: state.preferences.soundEnabled,
    eyeCareMode: state.preferences.eyeCareMode,
    _childFocusMode: state.childFocusMode === true,
    ...(state.curriculumMistakes &&
    Object.keys(state.curriculumMistakes).length > 0
      ? { _curriculumMistakes: state.curriculumMistakes }
      : {}),
    ...(state.mentalMath ? { _mentalMath: state.mentalMath } : {}),
    ...(state.focusStats ? { _focusStats: state.focusStats } : {}),
    ...(state.mathMockExams && state.mathMockExams.length > 0
      ? { _mathMockExams: state.mathMockExams }
      : {}),
    ...(state.scienceCardIds && state.scienceCardIds.length > 0
      ? { _scienceCardIds: state.scienceCardIds }
      : {}),
    ...(state.weeklyPlan ? { _weeklyPlan: state.weeklyPlan } : {}),
    ...(state.alpacaRoom ? { _alpacaRoom: state.alpacaRoom } : {}),
    ...(state.screenGuard ? { _screenGuard: state.screenGuard } : {}),
    ...(state.examSprint ? { _examSprint: state.examSprint } : {}),
    ...(state.wishRewards ? { _wishRewards: state.wishRewards } : {}),
    ...(state.studyMinutesByDate &&
    Object.keys(state.studyMinutesByDate).length > 0
      ? { _studyMinutesByDate: state.studyMinutesByDate }
      : {}),
    ...(state.cultureCardIds && state.cultureCardIds.length > 0
      ? { _cultureCardIds: state.cultureCardIds }
      : {}),
    ...(state.mistakeClearDates && state.mistakeClearDates.length > 0
      ? { _mistakeClearDates: state.mistakeClearDates }
      : {}),
    ...(state.guidedSessionDates && state.guidedSessionDates.length > 0
      ? { _guidedSessionDates: state.guidedSessionDates }
      : {}),
    ...(state.speedSprintStats
      ? { _speedSprintStats: state.speedSprintStats }
      : {}),
    ...(state.claimedBadgeIds && state.claimedBadgeIds.length > 0
      ? { _claimedBadgeIds: state.claimedBadgeIds }
      : {}),
  };
  return {
    currentGrade: state.currentGrade,
    totalStars: state.totalStars,
    teacherRoundsCompleted: state.teacherRoundsCompleted,
    completedLevels: state.completedLevels as unknown as Prisma.InputJsonValue,
    chineseState: state.chinese as unknown as Prisma.InputJsonValue,
    dailyPlayDates: state.dailyPlayDates,
    preferences: persistedPreferences as unknown as Prisma.InputJsonValue,
    revision,
    updatedAt: now,
  };
}

async function computeUnifiedChildStars(
  db: PrismaClient,
  childId: string,
  familyId: string,
  fallbackGrade: number,
) {
  const [
    portalRow,
    englishTaskCount,
    englishGameDates,
    mathReviewCorrectCount,
  ] = await Promise.all([
    db.portalState.findUnique({ where: { childId } }),
    db.englishCompletion.count({ where: { familyId, childId } }),
    db.englishGameCompletion.findMany({
      where: { familyId, childId },
      distinct: ['date'],
      select: { date: true },
    }),
    db.reviewEvent.count({
      where: {
        outcome: 'independent_correct',
        mistakeIdRef: {
          questionIdRef: {
            paperIdRef: {
              childId,
              childIdRef: { familyId },
            },
          },
        },
      },
    }),
  ]);

  let math = 0;
  let chinese = 0;
  if (portalRow) {
    const parsed = rowToPortalCloudState(portalRow, fallbackGrade);
    const levelStars = Object.values(parsed.completedLevels).reduce(
      (sum, rec) => sum + rec.starsEarned,
      0,
    );
    const mockExamStars = (parsed.mathMockExams ?? []).reduce((sum, exam) => {
      const ratioPct = exam.total > 0 ? (exam.score / exam.total) * 100 : 0;
      return sum + (ratioPct >= 90 ? 3 : ratioPct >= 60 ? 2 : 1);
    }, 0);
    const rawMath =
      levelStars + parsed.teacherRoundsCompleted * 3 + mockExamStars;
    const portalTotal = Math.max(0, Math.trunc(parsed.totalStars));
    math = Math.min(portalTotal, rawMath);
    chinese = Math.max(0, portalTotal - math);
  }

  const english = englishTaskCount * 10 + englishGameDates.length * 10;
  const mathReview = mathReviewCorrectCount * 5;
  const total = math + chinese + english + mathReview;

  return {
    childId,
    total,
    bySubject: {
      math,
      chinese,
      english,
      mathReview,
    },
  };
}

/**
 * Register main portal cloud sync routes (`/api/portal/children/:childId/{state,merge,stars}`).
 */
export async function registerPortalRoutes(
  app: FastifyInstance,
  db: PrismaClient,
  auth: AuthResolver,
) {
  app.get('/api/portal/stars', async (req) => {
    const ctx = await requireAuth(req, auth);
    const q = parse(z.object({ childId: z.uuid() }), req.query);
    const access = await requireChildAccess(db, ctx.user.id, q.childId);
    return computeUnifiedChildStars(
      db,
      access.child.id,
      access.child.familyId,
      access.child.grade,
    );
  });

  app.get('/api/portal/children/:childId/stars', async (req) => {
    const ctx = await requireAuth(req, auth);
    const childId = id(req, 'childId');
    const access = await requireChildAccess(db, ctx.user.id, childId);
    return computeUnifiedChildStars(
      db,
      access.child.id,
      access.child.familyId,
      access.child.grade,
    );
  });

  app.get('/api/portal/children/:childId/state', async (req) => {
    const ctx = await requireAuth(req, auth);
    const childId = id(req, 'childId');
    const access = await requireChildAccess(db, ctx.user.id, childId);

    const existing = await db.portalState.findUnique({
      where: { childId },
    });
    if (!existing) {
      return {
        state: createEmptyPortalState(access.child.grade),
        revision: 0,
        updatedAt: null,
      };
    }

    return {
      state: rowToPortalCloudState(existing, access.child.grade),
      revision: existing.revision,
      updatedAt: existing.updatedAt.toISOString(),
    };
  });

  app.put('/api/portal/children/:childId/state', async (req, reply) => {
    const ctx = await requireAuth(req, auth);
    const childId = id(req, 'childId');
    await requireChildAccess(db, ctx.user.id, childId);
    const input = parse(putPortalStateBodySchema, req.body);
    const nextState = normalizePortalCloudState(input.state);

    const outcome = await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM children WHERE id = ${childId}::uuid FOR UPDATE`;
      const liveChild = await tx.child.findUnique({
        where: { id: childId },
        select: { id: true, grade: true },
      });
      if (!liveChild) {
        throw new AppError(404, '孩子档案不存在');
      }

      const existing = await tx.portalState.findUnique({
        where: { childId },
      });
      const currentRevision = existing?.revision ?? 0;

      if (currentRevision !== input.baseRevision) {
        const currentState = existing
          ? rowToPortalCloudState(existing, liveChild.grade)
          : createEmptyPortalState(liveChild.grade);
        return {
          conflict: true as const,
          state: currentState,
          revision: currentRevision,
        };
      }

      const nextRevision = currentRevision + 1;
      const now = new Date();
      const payload = toPrismaData(nextState, nextRevision, now);
      const saved = await tx.portalState.upsert({
        where: { childId },
        create: { childId, ...payload },
        update: payload,
      });

      return {
        conflict: false as const,
        state: rowToPortalCloudState(saved, liveChild.grade),
        revision: saved.revision,
        updatedAt: saved.updatedAt.toISOString(),
      };
    });

    if (outcome.conflict) {
      return reply.code(409).send({
        message: '云端进度已更新，请合并后重试',
        state: outcome.state,
        revision: outcome.revision,
      });
    }

    return {
      state: outcome.state,
      revision: outcome.revision,
      updatedAt: outcome.updatedAt,
    };
  });

  app.post('/api/portal/children/:childId/merge', async (req) => {
    const ctx = await requireAuth(req, auth);
    const childId = id(req, 'childId');
    await requireChildAccess(db, ctx.user.id, childId);
    const input = parse(mergePortalStateBodySchema, req.body);

    return db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM children WHERE id = ${childId}::uuid FOR UPDATE`;
      const liveChild = await tx.child.findUnique({
        where: { id: childId },
        select: { id: true, grade: true },
      });
      if (!liveChild) {
        throw new AppError(404, '孩子档案不存在');
      }

      const existing = await tx.portalState.findUnique({
        where: { childId },
      });
      const currentRevision = existing?.revision ?? 0;
      const cloudState = existing
        ? rowToPortalCloudState(existing, liveChild.grade)
        : createEmptyPortalState(liveChild.grade);

      const merged = mergePortalStates(cloudState, input.state);
      const nextRevision = currentRevision + 1;
      const now = new Date();
      const payload = toPrismaData(merged, nextRevision, now);

      const saved = await tx.portalState.upsert({
        where: { childId },
        create: { childId, ...payload },
        update: payload,
      });

      return {
        state: merged,
        revision: saved.revision,
        updatedAt: saved.updatedAt.toISOString(),
      };
    });
  });
}
