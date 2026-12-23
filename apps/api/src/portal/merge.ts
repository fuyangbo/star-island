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

export interface PortalCustomDictationList {
  id: string;
  title: string;
  words: string[];
  createdAt: string;
}

export interface PortalMentalMathDayStat {
  rounds: number;
  bestAccuracy: number;
  bestStreak: number;
  totalCorrect: number;
  totalQuestions: number;
}

export interface PortalMentalMathStats {
  totalRounds: number;
  bestAccuracy: number;
  bestStreak: number;
  bestSeconds?: number;
  daily: Record<string, PortalMentalMathDayStat>;
}

export interface PortalFocusDayStat {
  sessions: number;
  minutes: number;
}

export interface PortalFocusStats {
  totalSessions: number;
  totalMinutes: number;
  daily: Record<string, PortalFocusDayStat>;
}

export interface PortalMathMockExam {
  id: string;
  grade: string;
  term: string;
  score: number;
  total: number;
  durationSec: number;
  completedAt: string;
  weakTags?: string[];
}

export interface PortalChineseMockExam {
  id: string;
  term: '4u' | '4d';
  score: number; // 0..100
  total: number; // 1..100
  durationSec: number; // 0..7200
  completedAt: string; // ISO string or YYYY-MM-DD
  weakTags?: string[]; // 最多 8 项
}

export interface PortalLanguageDrillStats {
  sessions: number;
  totalQuestions: number;
  correctQuestions: number;
  bestStreak: number;
  lastDate: string;
}

export type PortalWeeklyPlanTemplateId =
  | 'g4-sprint'
  | 'exam-review'
  | 'g5-bridge'
  | 'custom';

export interface PortalWeeklyPlan {
  enabled: boolean;
  templateId: PortalWeeklyPlanTemplateId;
  days: Record<string, string[]>;
  completedByDate?: Record<string, string[]>;
  updatedAt?: string;
}

export interface PortalAlpacaRoomEquipped {
  hat?: string;
  scarf?: string;
  glasses?: string;
  desk?: string;
  backdrop?: string;
}

export interface PortalAlpacaRoom {
  unlockedIds: string[];
  equipped: PortalAlpacaRoomEquipped;
  spentStars: number;
}

export interface PortalScreenGuard {
  enabled: boolean;
  dailyLimitMinutes: number;
  bedtimeEnabled: boolean;
  bedtimeStart: string;
  bedtimeEnd: string;
  unlockPin?: string;
  updatedAt?: string;
}

export interface PortalExamSprint {
  enabled: boolean;
  examTitle: string;
  examDate: string;
  focusSubjects: string[];
  completedDays: number[];
  updatedAt: string;
}

export interface PortalWishItem {
  id: string;
  title: string;
  costStars: number;
  icon: string;
  active: boolean;
}

export type PortalWishRedemptionStatus = 'pending' | 'redeemed' | 'cancelled';

export interface PortalWishRedemption {
  id: string;
  wishId: string;
  wishTitle: string;
  costStars: number;
  status: PortalWishRedemptionStatus;
  requestedAt: string;
  redeemedAt?: string;
}

export interface PortalWishRewards {
  enabled: boolean;
  wishes: PortalWishItem[];
  redemptions: PortalWishRedemption[];
  updatedAt: string;
}

export interface PortalWordClinicStats {
  totalCorrect: number;
  totalAnswered: number;
  sessions: number;
  lastDate: string;
}

export interface PortalSentenceCraftStats {
  totalCorrect: number;
  totalAnswered: number;
  sessions: number;
  lastDate: string;
}

export interface PortalCharAnnotationStats {
  totalCorrect: number;
  totalAnswered: number;
  sessions: number;
  masteredIds: string[];
  lastDate: string;
}

export interface PortalGardenClozeStats {
  totalCorrect: number;
  totalAnswered: number;
  sessions: number;
  masteredIds: string[];
  lastDate: string;
}

export interface PortalClassicBookStats {
  masteredIds: string[];
  totalAnswered: number;
  totalCorrect: number;
  roundsCompleted: number;
  updatedAt: string;
}

export interface PortalReciteDictationStats {
  masteredBlankIds: string[];
  wrongBlankIds: string[];
  totalAnswered: number;
  totalCorrect: number;
  roundsCompleted: number;
  updatedAt: string;
}

export interface PortalSpeedSprintStats {
  bestScore: number;
  bestStreak: number;
  totalRounds: number;
  totalAnswered: number;
  totalCorrect: number;
  weakCategoryIds: string[];
  updatedAt: string;
}

export interface PortalReciteReviewEntry {
  stage: number;
  nextReviewDate: string;
  lastReviewedAt: string;
  reviewCount: number;
}

export interface PortalEssayDraft {
  id: string;
  topicId: string;
  title: string;
  outline: string[];
  draftText: string;
  quotedSentences?: string[];
  updatedAt: string;
}

export interface PortalChineseState {
  completedStoryIds: string[];
  storyNotes: Record<string, string>;
  favoriteSentences: string[];
  readingDates: string[];
  sentenceImitations?: Record<string, string>;
  reciteProgress?: Record<string, PortalReciteProgress>;
  dictationWrongWords?: Record<string, string[]>;
  customDictationLists?: PortalCustomDictationList[];
  poetryMasteredIds?: string[];
  readingCoachIds?: string[];
  languageDrillStats?: PortalLanguageDrillStats;
  essayDrafts?: PortalEssayDraft[];
  classicalIds?: string[];
  wordClinicStats?: PortalWordClinicStats;
  sentenceCraftStats?: PortalSentenceCraftStats;
  charAnnotationStats?: PortalCharAnnotationStats;
  gardenClozeStats?: PortalGardenClozeStats;
  classicBookStats?: PortalClassicBookStats;
  reciteDictationStats?: PortalReciteDictationStats;
  reciteReviewMap?: Record<string, PortalReciteReviewEntry>;
  mockExams?: PortalChineseMockExam[];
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
  mentalMath?: PortalMentalMathStats;
  focusStats?: PortalFocusStats;
  mathMockExams?: PortalMathMockExam[];
  scienceCardIds?: string[];
  weeklyPlan?: PortalWeeklyPlan;
  alpacaRoom?: PortalAlpacaRoom;
  screenGuard?: PortalScreenGuard;
  examSprint?: PortalExamSprint;
  wishRewards?: PortalWishRewards;
  studyMinutesByDate?: Record<string, number>;
  cultureCardIds?: string[];
  mistakeClearDates?: string[];
  guidedSessionDates?: string[];
  childFocusMode?: boolean;
  speedSprintStats?: PortalSpeedSprintStats;
  claimedBadgeIds?: string[];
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

const DATE_STRING_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const dateStringSchema = z.string().regex(DATE_STRING_PATTERN);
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

const weekdayKeySchema = z
  .string()
  .regex(WEEKDAY_KEY_PATTERN, '无效星期键')
  .refine(isSafeKey, '无效键名');

const weeklyPlanTaskCodeSchema = z
  .string()
  .trim()
  .min(1)
  .max(32)
  .refine(isSafeKey, '无效任务码');

const weeklyPlanSchema = z
  .object({
    enabled: z.boolean(),
    templateId: z.enum(['g4-sprint', 'exam-review', 'g5-bridge', 'custom']),
    days: z
      .record(weekdayKeySchema, z.array(weeklyPlanTaskCodeSchema).max(6))
      .refine((days) => Object.keys(days).length <= 7, '周计划天数超出上限'),
    completedByDate: z
      .record(dateStringSchema, z.array(weeklyPlanTaskCodeSchema).max(12))
      .refine(
        (days) => Object.keys(days).length <= 30,
        '周计划打卡记录超出上限',
      )
      .optional(),
    updatedAt: z.string().trim().max(40).optional(),
  })
  .strict();

const alpacaRoomItemIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(40)
  .refine(isSafeKey, '无效键名');

const alpacaRoomSlotSchema = z
  .string()
  .trim()
  .max(40)
  .refine(isSafeKey, '无效键名');

const alpacaRoomSchema = z
  .object({
    unlockedIds: z.array(alpacaRoomItemIdSchema).max(60),
    equipped: z
      .object({
        hat: alpacaRoomSlotSchema.optional(),
        scarf: alpacaRoomSlotSchema.optional(),
        glasses: alpacaRoomSlotSchema.optional(),
        desk: alpacaRoomSlotSchema.optional(),
        backdrop: alpacaRoomSlotSchema.optional(),
      })
      .strict(),
    spentStars: z.number().int().min(0).max(100_000),
  })
  .strict();

const screenGuardSchema = z
  .object({
    enabled: z.boolean(),
    dailyLimitMinutes: z.number().int().min(10).max(240),
    bedtimeEnabled: z.boolean(),
    bedtimeStart: z.string().regex(HHMM_TIME_PATTERN, '睡前开始时间格式无效'),
    bedtimeEnd: z.string().regex(HHMM_TIME_PATTERN, '睡前结束时间格式无效'),
    unlockPin: z
      .string()
      .regex(UNLOCK_PIN_PATTERN, '解锁口令格式无效')
      .optional(),
    updatedAt: z.string().trim().max(40).optional(),
  })
  .strict();

const examSprintSubjectSchema = z.enum(EXAM_SPRINT_SUBJECTS);

const examSprintSchema = z
  .object({
    enabled: z.boolean(),
    examTitle: z.string().trim().min(1).max(40).default('期末冲刺'),
    examDate: dateStringSchema,
    focusSubjects: z.array(examSprintSubjectSchema).max(6),
    completedDays: z.array(z.number().int().min(1).max(7)).max(14),
    updatedAt: z.string().trim().min(1).max(40),
  })
  .strict();

const wishItemIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(48)
  .refine(isSafeKey, '无效键名');

const wishItemSchema = z
  .object({
    id: wishItemIdSchema,
    title: z.string().trim().min(1).max(40),
    costStars: z.number().int().min(5).max(500),
    icon: z.string().trim().min(1).max(24).default('gift'),
    active: z.boolean(),
  })
  .strict();

const wishRedemptionSchema = z
  .object({
    id: safeKeySchema,
    wishId: wishItemIdSchema,
    wishTitle: z.string().trim().min(1).max(40),
    costStars: z.number().int().min(5).max(500),
    status: z.enum(['pending', 'redeemed', 'cancelled']),
    requestedAt: z.string().trim().min(1).max(40),
    redeemedAt: z.string().trim().min(1).max(40).optional(),
  })
  .strict();

const wishRewardsSchema = z
  .object({
    enabled: z.boolean(),
    wishes: z.array(wishItemSchema).max(12),
    redemptions: z.array(wishRedemptionSchema).max(40),
    updatedAt: z.string().trim().min(1).max(40),
  })
  .strict();

const wordClinicStatsSchema = z
  .object({
    totalCorrect: z.number().int().min(0).max(1_000_000),
    totalAnswered: z.number().int().min(0).max(1_000_000),
    sessions: z.number().int().min(0).max(100_000),
    lastDate: z.string().trim().max(40),
  })
  .strict();

const optionalDateStringSchema = z
  .string()
  .trim()
  .refine((v) => v === '' || DATE_STRING_PATTERN.test(v), '日期格式无效');

const sentenceCraftStatsSchema = z
  .object({
    totalCorrect: z.number().int().min(0).max(100_000),
    totalAnswered: z.number().int().min(0).max(100_000),
    sessions: z.number().int().min(0).max(100_000),
    lastDate: optionalDateStringSchema,
  })
  .strict();

const charAnnotationIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(40)
  .refine(isSafeKey, '无效键名');

const charAnnotationStatsSchema = z
  .object({
    totalCorrect: z.number().int().min(0).max(100_000),
    totalAnswered: z.number().int().min(0).max(100_000),
    sessions: z.number().int().min(0).max(100_000),
    masteredIds: z.array(charAnnotationIdSchema).max(120),
    lastDate: optionalDateStringSchema,
  })
  .strict()
  .refine(
    (v) => v.totalCorrect <= v.totalAnswered,
    '答对题数不能大于总答题数',
  );

const gardenClozeIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .refine(isSafeKey, '无效键名');

const gardenClozeStatsSchema = z
  .object({
    totalCorrect: z.number().int().min(0).max(100_000),
    totalAnswered: z.number().int().min(0).max(100_000),
    sessions: z.number().int().min(0).max(100_000),
    masteredIds: z.array(gardenClozeIdSchema).max(120),
    lastDate: optionalDateStringSchema,
  })
  .strict()
  .refine(
    (v) => v.totalCorrect <= v.totalAnswered,
    '答对题数不能大于总答题数',
  );

const classicBookIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .refine(isSafeKey, '无效键名');

const classicBookStatsSchema = z
  .object({
    masteredIds: z.array(classicBookIdSchema).max(80),
    totalAnswered: z.number().int().min(0).max(100_000),
    totalCorrect: z.number().int().min(0).max(100_000),
    roundsCompleted: z.number().int().min(0).max(100_000),
    updatedAt: z.string().trim().max(40),
  })
  .strict()
  .refine(
    (v) => v.totalCorrect <= v.totalAnswered,
    '答对题数不能大于总答题数',
  );

const reciteDictationBlankIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .refine(isSafeKey, '无效键名');

const reciteDictationStatsSchema = z
  .object({
    masteredBlankIds: z.array(reciteDictationBlankIdSchema).max(160),
    wrongBlankIds: z.array(reciteDictationBlankIdSchema).max(120),
    totalAnswered: z.number().int().min(0).max(100_000),
    totalCorrect: z.number().int().min(0).max(100_000),
    roundsCompleted: z.number().int().min(0).max(100_000),
    updatedAt: z.string().trim().max(40),
  })
  .strict()
  .refine(
    (v) => v.totalCorrect <= v.totalAnswered,
    '答对题数不能大于总答题数',
  );

const speedSprintCategoryIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .refine(isSafeKey, '无效键名');

const speedSprintStatsSchema = z
  .object({
    bestScore: z.number().int().min(0).max(100),
    bestStreak: z.number().int().min(0).max(200),
    totalRounds: z.number().int().min(0).max(100_000),
    totalAnswered: z.number().int().min(0).max(100_000),
    totalCorrect: z.number().int().min(0).max(100_000),
    weakCategoryIds: z.array(speedSprintCategoryIdSchema).max(12),
    updatedAt: z.string().trim().max(40),
  })
  .strict()
  .refine(
    (v) => v.totalCorrect <= v.totalAnswered,
    '答对题数不能大于总答题数',
  );

const reciteReviewEntrySchema = z
  .object({
    stage: z.number().int().min(0).max(6),
    nextReviewDate: dateStringSchema,
    lastReviewedAt: z.string().trim().max(40),
    reviewCount: z.number().int().min(0).max(500),
  })
  .strict();

const studyMinutesByDateSchema = z
  .record(dateStringSchema, z.number().int().min(0).max(480))
  .refine(
    (days) => Object.keys(days).length <= 14,
    '每日学习时长记录超出上限',
  );

const essayDraftIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(48)
  .refine(isSafeKey, '无效键名');

const essayDraftSchema = z
  .object({
    id: essayDraftIdSchema,
    topicId: essayDraftIdSchema,
    title: z.string().trim().min(1).max(80),
    outline: z.array(z.string().trim().max(200)).max(8),
    draftText: z.string().max(2000),
    quotedSentences: z
      .array(z.string().trim().min(1).max(200))
      .max(6)
      .optional(),
    updatedAt: z.string().trim().min(1).max(40),
  })
  .strict();

const customDictationIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(48)
  .refine(isSafeKey, '无效键名');

const customDictationListSchema = z
  .object({
    id: customDictationIdSchema,
    title: z.string().trim().min(1).max(40),
    words: z.array(z.string().trim().min(1).max(24)).min(1).max(40),
    createdAt: z.string().trim().min(1).max(40),
  })
  .strict();

const mentalMathDayStatSchema = z
  .object({
    rounds: z.number().int().min(0).max(200),
    bestAccuracy: z.number().int().min(0).max(100),
    bestStreak: z.number().int().min(0).max(100),
    totalCorrect: z.number().int().min(0).max(20_000),
    totalQuestions: z.number().int().min(0).max(20_000),
  })
  .strict();

const mentalMathStatsSchema = z
  .object({
    totalRounds: z.number().int().min(0).max(100_000),
    bestAccuracy: z.number().int().min(0).max(100),
    bestStreak: z.number().int().min(0).max(100),
    bestSeconds: z.number().int().min(1).max(3600).optional(),
    daily: z
      .record(dateStringSchema, mentalMathDayStatSchema)
      .refine((days) => Object.keys(days).length <= 60, '口算每日记录超出上限'),
  })
  .strict();

const focusDayStatSchema = z
  .object({
    sessions: z.number().int().min(0).max(99),
    minutes: z.number().int().min(0).max(1440),
  })
  .strict();

const focusStatsSchema = z
  .object({
    totalSessions: z.number().int().min(0).max(100_000),
    totalMinutes: z.number().int().min(0).max(1_000_000),
    daily: z
      .record(dateStringSchema, focusDayStatSchema)
      .refine((days) => Object.keys(days).length <= 60, '专注每日记录超出上限'),
  })
  .strict();

const mathMockExamSchema = z
  .object({
    id: safeKeySchema,
    grade: z.string().trim().min(1).max(16),
    term: z.string().trim().min(1).max(16),
    score: z.number().int().min(0).max(1000),
    total: z.number().int().min(1).max(1000),
    durationSec: z.number().int().min(0).max(86_400),
    completedAt: z.string().trim().min(1).max(40),
    weakTags: z
      .array(z.string().trim().min(1).max(40).refine(isSafeKey, '无效键名'))
      .max(20)
      .optional(),
  })
  .strict();

const chineseMockExamSchema = z
  .object({
    id: safeKeySchema,
    term: z.enum(['4u', '4d']),
    score: z.number().int().min(0).max(100),
    total: z.number().int().min(1).max(100),
    durationSec: z.number().int().min(0).max(7200),
    completedAt: z.string().trim().min(1).max(40),
    weakTags: z
      .array(z.string().trim().min(1).max(40).refine(isSafeKey, '无效键名'))
      .max(8)
      .optional(),
  })
  .strict()
  .refine((v) => v.score <= v.total, '得分不能大于总分');

const languageDrillStatsSchema = z
  .object({
    sessions: z.number().int().min(0).max(100_000),
    totalQuestions: z.number().int().min(0).max(1_000_000),
    correctQuestions: z.number().int().min(0).max(1_000_000),
    bestStreak: z.number().int().min(0).max(10_000),
    lastDate: z.string().trim().max(40),
  })
  .strict();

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
        return (
          entries.reduce((sum, [, text]) => sum + text.length, 0) <= 20_000
        );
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
    customDictationLists: z.array(customDictationListSchema).max(20).optional(),
    poetryMasteredIds: z.array(safeKeySchema).max(100).optional(),
    readingCoachIds: z.array(safeKeySchema).max(120).optional(),
    languageDrillStats: languageDrillStatsSchema.optional(),
    essayDrafts: z.array(essayDraftSchema).max(24).optional(),
    classicalIds: z.array(safeKeySchema).max(32).optional(),
    wordClinicStats: wordClinicStatsSchema.optional(),
    sentenceCraftStats: sentenceCraftStatsSchema.optional(),
    charAnnotationStats: charAnnotationStatsSchema.optional(),
    gardenClozeStats: gardenClozeStatsSchema.optional(),
    classicBookStats: classicBookStatsSchema.optional(),
    reciteDictationStats: reciteDictationStatsSchema.optional(),
    reciteReviewMap: z
      .record(safeKeySchema, reciteReviewEntrySchema)
      .refine(
        (items) => Object.keys(items).length <= 40,
        '复背抗遗忘记录超出上限',
      )
      .optional(),
    mockExams: z.array(chineseMockExamSchema).max(20).optional(),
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
    mentalMath: mentalMathStatsSchema.optional(),
    focusStats: focusStatsSchema.optional(),
    mathMockExams: z.array(mathMockExamSchema).max(40).optional(),
    scienceCardIds: z.array(safeKeySchema).max(120).optional(),
    weeklyPlan: weeklyPlanSchema.optional(),
    alpacaRoom: alpacaRoomSchema.optional(),
    screenGuard: screenGuardSchema.optional(),
    examSprint: examSprintSchema.optional(),
    wishRewards: wishRewardsSchema.optional(),
    studyMinutesByDate: studyMinutesByDateSchema.optional(),
    cultureCardIds: z.array(safeKeySchema).max(48).optional(),
    mistakeClearDates: z.array(dateStringSchema).max(60).optional(),
    guidedSessionDates: z.array(dateStringSchema).max(60).optional(),
    childFocusMode: z.boolean().optional(),
    speedSprintStats: speedSprintStatsSchema.optional(),
    claimedBadgeIds: z.array(safeKeySchema).max(32).optional(),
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
    childFocusMode: false,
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

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.trunc(value)));
}

function normalizeCustomDictationList(
  item: PortalCustomDictationList,
): PortalCustomDictationList | null {
  const cleanId = item.id.trim().slice(0, 48);
  if (!cleanId || !isSafeKey(cleanId)) return null;
  const title = item.title.trim().slice(0, 40);
  if (!title) return null;
  const createdAt = item.createdAt.trim().slice(0, 40);
  if (!createdAt) return null;

  const seen = new Set<string>();
  const words: string[] = [];
  for (const raw of item.words) {
    if (words.length >= 40) break;
    const cleaned = raw.trim().slice(0, 24);
    if (!cleaned || seen.has(cleaned)) continue;
    seen.add(cleaned);
    words.push(cleaned);
  }
  if (words.length === 0) return null;

  return {
    id: cleanId,
    title,
    words,
    createdAt,
  };
}

function normalizeCustomDictationLists(
  lists: readonly PortalCustomDictationList[] | undefined,
): PortalCustomDictationList[] {
  if (!lists || lists.length === 0) return [];
  const seen = new Set<string>();
  const out: PortalCustomDictationList[] = [];
  for (const item of lists) {
    if (out.length >= 20) break;
    if (!item) continue;
    const clean = normalizeCustomDictationList(item);
    if (!clean || seen.has(clean.id)) continue;
    seen.add(clean.id);
    out.push(clean);
  }
  return out;
}

function normalizeSafeIdList(
  ids: readonly string[] | undefined,
  maxCount: number,
): string[] {
  if (!ids || ids.length === 0) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of ids) {
    if (out.length >= maxCount) break;
    const cleaned = raw.trim().slice(0, 64);
    if (!cleaned || !isSafeKey(cleaned) || seen.has(cleaned)) continue;
    seen.add(cleaned);
    out.push(cleaned);
  }
  return out;
}

function normalizePoetryMasteredIds(
  ids: readonly string[] | undefined,
): string[] {
  return normalizeSafeIdList(ids, 100);
}

function normalizeMathMockExam(
  item: PortalMathMockExam,
): PortalMathMockExam | null {
  const cleanId = item.id.trim().slice(0, 64);
  if (!cleanId || !isSafeKey(cleanId)) return null;
  const grade = item.grade.trim().slice(0, 16);
  const term = item.term.trim().slice(0, 16);
  const completedAt = item.completedAt.trim().slice(0, 40);
  if (!grade || !term || !completedAt) return null;
  if (
    !Number.isFinite(item.score) ||
    !Number.isFinite(item.total) ||
    !Number.isFinite(item.durationSec)
  ) {
    return null;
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

  return {
    id: cleanId,
    grade,
    term,
    score: clampInt(item.score, 0, 1000),
    total: clampInt(item.total, 1, 1000),
    durationSec: clampInt(item.durationSec, 0, 86_400),
    completedAt,
    ...(weakTags.length > 0 ? { weakTags } : {}),
  };
}

function normalizeMathMockExams(
  exams: readonly PortalMathMockExam[] | undefined,
): PortalMathMockExam[] {
  if (!exams || exams.length === 0) return [];
  const byId = new Map<string, PortalMathMockExam>();
  for (const item of exams) {
    if (!item) continue;
    const clean = normalizeMathMockExam(item);
    if (!clean) continue;
    const existing = byId.get(clean.id);
    if (!existing || clean.completedAt > existing.completedAt) {
      byId.set(clean.id, clean);
    }
  }
  return [...byId.values()]
    .sort((a, b) =>
      a.completedAt < b.completedAt
        ? 1
        : a.completedAt > b.completedAt
          ? -1
          : 0,
    )
    .slice(0, 40);
}

function normalizeChineseMockExam(
  item: PortalChineseMockExam,
): PortalChineseMockExam | null {
  const cleanId = typeof item.id === 'string' ? item.id.trim().slice(0, 64) : '';
  if (!cleanId || !isSafeKey(cleanId)) return null;
  if (item.term !== '4u' && item.term !== '4d') return null;
  const completedAt =
    typeof item.completedAt === 'string'
      ? item.completedAt.trim().slice(0, 40)
      : '';
  if (!completedAt) return null;
  if (
    typeof item.score !== 'number' ||
    !Number.isFinite(item.score) ||
    typeof item.total !== 'number' ||
    !Number.isFinite(item.total) ||
    typeof item.durationSec !== 'number' ||
    !Number.isFinite(item.durationSec)
  ) {
    return null;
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

  const total = clampInt(item.total, 1, 100);
  const score = Math.min(total, clampInt(item.score, 0, 100));

  return {
    id: cleanId,
    term: item.term,
    score,
    total,
    durationSec: clampInt(item.durationSec, 0, 7200),
    completedAt,
    ...(weakTags.length > 0 ? { weakTags } : {}),
  };
}

function pickWinningChineseMockExam(
  existing: PortalChineseMockExam,
  candidate: PortalChineseMockExam,
): PortalChineseMockExam {
  if (candidate.completedAt > existing.completedAt) return candidate;
  if (existing.completedAt > candidate.completedAt) return existing;
  if (candidate.score > existing.score) return candidate;
  if (existing.score > candidate.score) return existing;
  const candidateTags = candidate.weakTags?.length ?? 0;
  const existingTags = existing.weakTags?.length ?? 0;
  if (candidateTags > existingTags) return candidate;
  return existing;
}

function normalizeChineseMockExams(
  exams: readonly PortalChineseMockExam[] | undefined,
): PortalChineseMockExam[] {
  if (!exams || exams.length === 0) return [];
  const byId = new Map<string, PortalChineseMockExam>();
  for (const item of exams) {
    if (!item) continue;
    const clean = normalizeChineseMockExam(item);
    if (!clean) continue;
    const existing = byId.get(clean.id);
    byId.set(
      clean.id,
      existing ? pickWinningChineseMockExam(existing, clean) : clean,
    );
  }
  return [...byId.values()]
    .sort((a, b) =>
      a.completedAt < b.completedAt
        ? 1
        : a.completedAt > b.completedAt
          ? -1
          : a.id < b.id
            ? -1
            : a.id > b.id
              ? 1
              : 0,
    )
    .slice(0, 20);
}

function normalizeLanguageDrillStats(
  stats: PortalLanguageDrillStats | undefined,
): PortalLanguageDrillStats | undefined {
  if (!stats) return undefined;
  const sessions = clampInt(stats.sessions, 0, 100_000);
  const totalQuestions = clampInt(stats.totalQuestions, 0, 1_000_000);
  const correctQuestions = Math.min(
    totalQuestions,
    clampInt(stats.correctQuestions, 0, 1_000_000),
  );
  const bestStreak = clampInt(stats.bestStreak, 0, 10_000);
  const lastDate =
    typeof stats.lastDate === 'string'
      ? stats.lastDate.trim().slice(0, 40)
      : '';

  if (
    sessions === 0 &&
    totalQuestions === 0 &&
    correctQuestions === 0 &&
    bestStreak === 0 &&
    !lastDate
  ) {
    return undefined;
  }

  return {
    sessions,
    totalQuestions,
    correctQuestions,
    bestStreak,
    lastDate,
  };
}

function mergeLanguageDrillStats(
  cloud: PortalLanguageDrillStats | undefined,
  incoming: PortalLanguageDrillStats | undefined,
): PortalLanguageDrillStats | undefined {
  const c = normalizeLanguageDrillStats(cloud);
  const i = normalizeLanguageDrillStats(incoming);
  if (!c && !i) return undefined;
  if (!c) return i;
  if (!i) return c;

  const lastDate = !c.lastDate
    ? i.lastDate
    : !i.lastDate
      ? c.lastDate
      : c.lastDate >= i.lastDate
        ? c.lastDate
        : i.lastDate;

  const totalQuestions = Math.max(c.totalQuestions, i.totalQuestions);
  const correctQuestions = Math.min(
    totalQuestions,
    Math.max(c.correctQuestions, i.correctQuestions),
  );

  return {
    sessions: Math.max(c.sessions, i.sessions),
    totalQuestions,
    correctQuestions,
    bestStreak: Math.max(c.bestStreak, i.bestStreak),
    lastDate,
  };
}

function normalizeMentalMathDayStat(
  stat: PortalMentalMathDayStat,
): PortalMentalMathDayStat {
  return {
    rounds: clampInt(stat.rounds, 0, 200),
    bestAccuracy: clampInt(stat.bestAccuracy, 0, 100),
    bestStreak: clampInt(stat.bestStreak, 0, 100),
    totalCorrect: clampInt(stat.totalCorrect, 0, 20_000),
    totalQuestions: clampInt(stat.totalQuestions, 0, 20_000),
  };
}

function normalizeMentalMathStats(
  stats: PortalMentalMathStats | undefined,
): PortalMentalMathStats | undefined {
  if (!stats) return undefined;

  const validDates = Object.keys(stats.daily ?? {})
    .filter((date) => DATE_STRING_PATTERN.test(date) && isSafeKey(date))
    .sort((a, b) => (a < b ? 1 : a > b ? -1 : 0))
    .slice(0, 60);

  const daily: Record<string, PortalMentalMathDayStat> = {};
  let sumDailyRounds = 0;
  let maxDailyAccuracy = 0;
  let maxDailyStreak = 0;
  for (const date of validDates) {
    const rawDay = getOwnRecordValue(stats.daily, date);
    if (!rawDay) continue;
    const cleanDay = normalizeMentalMathDayStat(rawDay);
    setSafeOwnProperty(daily, date, cleanDay);
    sumDailyRounds += cleanDay.rounds;
    maxDailyAccuracy = Math.max(maxDailyAccuracy, cleanDay.bestAccuracy);
    maxDailyStreak = Math.max(maxDailyStreak, cleanDay.bestStreak);
  }

  const totalRounds = clampInt(
    Math.max(clampInt(stats.totalRounds, 0, 100_000), sumDailyRounds),
    0,
    100_000,
  );
  const bestAccuracy = clampInt(
    Math.max(clampInt(stats.bestAccuracy, 0, 100), maxDailyAccuracy),
    0,
    100,
  );
  const bestStreak = clampInt(
    Math.max(clampInt(stats.bestStreak, 0, 100), maxDailyStreak),
    0,
    100,
  );
  const bestSeconds =
    typeof stats.bestSeconds === 'number' &&
    Number.isFinite(stats.bestSeconds) &&
    Math.trunc(stats.bestSeconds) >= 1
      ? clampInt(stats.bestSeconds, 1, 3600)
      : undefined;

  if (
    totalRounds === 0 &&
    bestAccuracy === 0 &&
    bestStreak === 0 &&
    bestSeconds === undefined &&
    Object.keys(daily).length === 0
  ) {
    return undefined;
  }

  return {
    totalRounds,
    bestAccuracy,
    bestStreak,
    ...(bestSeconds !== undefined ? { bestSeconds } : {}),
    daily,
  };
}

function mergeMentalMathStats(
  cloud: PortalMentalMathStats | undefined,
  incoming: PortalMentalMathStats | undefined,
): PortalMentalMathStats | undefined {
  const c = normalizeMentalMathStats(cloud);
  const i = normalizeMentalMathStats(incoming);
  if (!c && !i) return undefined;
  if (!c) return i;
  if (!i) return c;

  const allDates = [
    ...new Set([...Object.keys(c.daily), ...Object.keys(i.daily)]),
  ]
    .filter((date) => DATE_STRING_PATTERN.test(date) && isSafeKey(date))
    .sort((a, b) => (a < b ? 1 : a > b ? -1 : 0))
    .slice(0, 60);

  const daily: Record<string, PortalMentalMathDayStat> = {};
  let sumDailyRounds = 0;
  let maxDailyAccuracy = 0;
  let maxDailyStreak = 0;
  for (const date of allDates) {
    const cd = getOwnRecordValue(c.daily, date);
    const id = getOwnRecordValue(i.daily, date);
    const mergedDay: PortalMentalMathDayStat | null =
      cd && id
        ? {
            rounds: Math.max(cd.rounds, id.rounds),
            bestAccuracy: Math.max(cd.bestAccuracy, id.bestAccuracy),
            bestStreak: Math.max(cd.bestStreak, id.bestStreak),
            totalCorrect: Math.max(cd.totalCorrect, id.totalCorrect),
            totalQuestions: Math.max(cd.totalQuestions, id.totalQuestions),
          }
        : cd
          ? { ...cd }
          : id
            ? { ...id }
            : null;
    if (!mergedDay) continue;
    setSafeOwnProperty(daily, date, mergedDay);
    sumDailyRounds += mergedDay.rounds;
    maxDailyAccuracy = Math.max(maxDailyAccuracy, mergedDay.bestAccuracy);
    maxDailyStreak = Math.max(maxDailyStreak, mergedDay.bestStreak);
  }

  const bestSeconds =
    c.bestSeconds !== undefined && i.bestSeconds !== undefined
      ? Math.min(c.bestSeconds, i.bestSeconds)
      : (c.bestSeconds ?? i.bestSeconds);

  return {
    totalRounds: clampInt(
      Math.max(c.totalRounds, i.totalRounds, sumDailyRounds),
      0,
      100_000,
    ),
    bestAccuracy: clampInt(
      Math.max(c.bestAccuracy, i.bestAccuracy, maxDailyAccuracy),
      0,
      100,
    ),
    bestStreak: clampInt(
      Math.max(c.bestStreak, i.bestStreak, maxDailyStreak),
      0,
      100,
    ),
    ...(bestSeconds !== undefined ? { bestSeconds } : {}),
    daily,
  };
}

function normalizeFocusDayStat(stat: PortalFocusDayStat): PortalFocusDayStat {
  return {
    sessions: clampInt(stat.sessions, 0, 99),
    minutes: clampInt(stat.minutes, 0, 1440),
  };
}

function normalizeFocusStats(
  stats: PortalFocusStats | undefined,
): PortalFocusStats | undefined {
  if (!stats) return undefined;

  const validDates = Object.keys(stats.daily ?? {})
    .filter((date) => DATE_STRING_PATTERN.test(date) && isSafeKey(date))
    .sort((a, b) => (a < b ? 1 : a > b ? -1 : 0))
    .slice(0, 60);

  const daily: Record<string, PortalFocusDayStat> = {};
  let sumDailySessions = 0;
  let sumDailyMinutes = 0;
  for (const date of validDates) {
    const rawDay = getOwnRecordValue(stats.daily, date);
    if (!rawDay) continue;
    const cleanDay = normalizeFocusDayStat(rawDay);
    setSafeOwnProperty(daily, date, cleanDay);
    sumDailySessions += cleanDay.sessions;
    sumDailyMinutes += cleanDay.minutes;
  }

  const totalSessions = clampInt(
    Math.max(clampInt(stats.totalSessions, 0, 100_000), sumDailySessions),
    0,
    100_000,
  );
  const totalMinutes = clampInt(
    Math.max(clampInt(stats.totalMinutes, 0, 1_000_000), sumDailyMinutes),
    0,
    1_000_000,
  );

  if (
    totalSessions === 0 &&
    totalMinutes === 0 &&
    Object.keys(daily).length === 0
  ) {
    return undefined;
  }

  return {
    totalSessions,
    totalMinutes,
    daily,
  };
}

function mergeFocusStats(
  cloud: PortalFocusStats | undefined,
  incoming: PortalFocusStats | undefined,
): PortalFocusStats | undefined {
  const c = normalizeFocusStats(cloud);
  const i = normalizeFocusStats(incoming);
  if (!c && !i) return undefined;
  if (!c) return i;
  if (!i) return c;

  const allDates = [
    ...new Set([...Object.keys(c.daily), ...Object.keys(i.daily)]),
  ]
    .filter((date) => DATE_STRING_PATTERN.test(date) && isSafeKey(date))
    .sort((a, b) => (a < b ? 1 : a > b ? -1 : 0))
    .slice(0, 60);

  const daily: Record<string, PortalFocusDayStat> = {};
  let sumDailySessions = 0;
  let sumDailyMinutes = 0;
  for (const date of allDates) {
    const cd = getOwnRecordValue(c.daily, date);
    const id = getOwnRecordValue(i.daily, date);
    const mergedDay: PortalFocusDayStat | null =
      cd && id
        ? {
            sessions: Math.max(cd.sessions, id.sessions),
            minutes: Math.max(cd.minutes, id.minutes),
          }
        : cd
          ? { ...cd }
          : id
            ? { ...id }
            : null;
    if (!mergedDay) continue;
    setSafeOwnProperty(daily, date, mergedDay);
    sumDailySessions += mergedDay.sessions;
    sumDailyMinutes += mergedDay.minutes;
  }

  return {
    totalSessions: clampInt(
      Math.max(c.totalSessions, i.totalSessions, sumDailySessions),
      0,
      100_000,
    ),
    totalMinutes: clampInt(
      Math.max(c.totalMinutes, i.totalMinutes, sumDailyMinutes),
      0,
      1_000_000,
    ),
    daily,
  };
}

function normalizeSafeShortCodes(
  items: readonly string[] | undefined,
  maxCount: number,
  maxLength: number,
): string[] {
  if (!items || items.length === 0) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    if (out.length >= maxCount) break;
    if (typeof raw !== 'string') continue;
    const cleaned = raw.trim().slice(0, maxLength);
    if (!cleaned || !isSafeKey(cleaned) || seen.has(cleaned)) continue;
    seen.add(cleaned);
    out.push(cleaned);
  }
  return out;
}

function normalizeWeeklyPlan(
  plan: PortalWeeklyPlan | undefined,
): PortalWeeklyPlan | undefined {
  if (!plan) return undefined;
  const templateId: PortalWeeklyPlanTemplateId = WEEKLY_PLAN_TEMPLATES.includes(
    plan.templateId,
  )
    ? plan.templateId
    : 'custom';

  const days: Record<string, string[]> = {};
  if (plan.days && typeof plan.days === 'object') {
    for (const [dayKey, tasks] of Object.entries(plan.days)) {
      if (
        !WEEKDAY_KEY_PATTERN.test(dayKey) ||
        !isSafeKey(dayKey) ||
        !Array.isArray(tasks)
      ) {
        continue;
      }
      setSafeOwnProperty(days, dayKey, normalizeSafeShortCodes(tasks, 6, 32));
    }
  }

  const completedByDate: Record<string, string[]> = {};
  if (plan.completedByDate && typeof plan.completedByDate === 'object') {
    const validDates = Object.keys(plan.completedByDate)
      .filter((date) => DATE_STRING_PATTERN.test(date) && isSafeKey(date))
      .sort((a, b) => (a < b ? 1 : a > b ? -1 : 0))
      .slice(0, 30);
    for (const date of validDates) {
      const rawCodes = getOwnRecordValue(plan.completedByDate, date);
      if (!Array.isArray(rawCodes)) continue;
      const cleanCodes = normalizeSafeShortCodes(rawCodes, 12, 32);
      if (cleanCodes.length > 0) {
        setSafeOwnProperty(completedByDate, date, cleanCodes);
      }
    }
  }

  const updatedAt =
    typeof plan.updatedAt === 'string' && plan.updatedAt.trim()
      ? plan.updatedAt.trim().slice(0, 40)
      : undefined;

  return {
    enabled: Boolean(plan.enabled),
    templateId,
    days,
    ...(Object.keys(completedByDate).length > 0 ? { completedByDate } : {}),
    ...(updatedAt ? { updatedAt } : {}),
  };
}

function mergeWeeklyPlan(
  cloud: PortalWeeklyPlan | undefined,
  incoming: PortalWeeklyPlan | undefined,
): PortalWeeklyPlan | undefined {
  const c = normalizeWeeklyPlan(cloud);
  const i = normalizeWeeklyPlan(incoming);
  if (!c && !i) return undefined;
  if (!c) return i;
  if (!i) return c;

  // 较新 updatedAt 的配置胜出，同时间或缺失时本地（incoming）优先
  const cUpdated = c.updatedAt ?? '';
  const iUpdated = i.updatedAt ?? '';
  const incomingWins =
    cUpdated && iUpdated
      ? iUpdated >= cUpdated
      : iUpdated
        ? true
        : cUpdated
          ? false
          : true;
  const winner = incomingWins ? i : c;

  const clonedDays: Record<string, string[]> = {};
  for (const [dayKey, tasks] of Object.entries(winner.days)) {
    if (!WEEKDAY_KEY_PATTERN.test(dayKey) || !isSafeKey(dayKey)) continue;
    setSafeOwnProperty(clonedDays, dayKey, [...tasks]);
  }

  // completedByDate 始终按日期取并集，最多保留最近 30 天，不丢任何设备打卡
  const allDates = [
    ...new Set([
      ...Object.keys(c.completedByDate ?? {}),
      ...Object.keys(i.completedByDate ?? {}),
    ]),
  ]
    .filter((date) => DATE_STRING_PATTERN.test(date) && isSafeKey(date))
    .sort((a, b) => (a < b ? 1 : a > b ? -1 : 0))
    .slice(0, 30);

  const completedByDate: Record<string, string[]> = {};
  for (const date of allDates) {
    const cCodes = getOwnRecordValue(c.completedByDate ?? {}, date) ?? [];
    const iCodes = getOwnRecordValue(i.completedByDate ?? {}, date) ?? [];
    const union = normalizeSafeShortCodes([...cCodes, ...iCodes], 12, 32);
    if (union.length > 0) {
      setSafeOwnProperty(completedByDate, date, union);
    }
  }

  return {
    enabled: winner.enabled,
    templateId: winner.templateId,
    days: clonedDays,
    ...(Object.keys(completedByDate).length > 0 ? { completedByDate } : {}),
    ...(winner.updatedAt ? { updatedAt: winner.updatedAt } : {}),
  };
}

function normalizeAlpacaRoom(
  room: PortalAlpacaRoom | undefined,
): PortalAlpacaRoom | undefined {
  if (!room) return undefined;
  const unlockedIds = normalizeSafeShortCodes(room.unlockedIds, 60, 40);
  const equipped: PortalAlpacaRoomEquipped = {};
  if (room.equipped && typeof room.equipped === 'object') {
    for (const slot of ALPACA_ROOM_SLOTS) {
      const rawVal = room.equipped[slot];
      if (typeof rawVal !== 'string') continue;
      const cleaned = rawVal.trim().slice(0, 40);
      if (cleaned && isSafeKey(cleaned)) {
        equipped[slot] = cleaned;
      }
    }
  }
  const spentStars = clampInt(room.spentStars, 0, 100_000);
  return {
    unlockedIds,
    equipped,
    spentStars,
  };
}

function mergeAlpacaRoom(
  cloud: PortalAlpacaRoom | undefined,
  incoming: PortalAlpacaRoom | undefined,
): PortalAlpacaRoom | undefined {
  const c = normalizeAlpacaRoom(cloud);
  const i = normalizeAlpacaRoom(incoming);
  if (!c && !i) return undefined;
  if (!c) return i;
  if (!i) return c;

  const unlockedIds = normalizeSafeShortCodes(
    [...c.unlockedIds, ...i.unlockedIds],
    60,
    40,
  );
  const equipped: PortalAlpacaRoomEquipped = {};
  for (const slot of ALPACA_ROOM_SLOTS) {
    const localVal = i.equipped[slot];
    const remoteVal = c.equipped[slot];
    const chosen = localVal || remoteVal;
    if (chosen) {
      equipped[slot] = chosen;
    }
  }

  return {
    unlockedIds,
    equipped,
    spentStars: clampInt(Math.max(c.spentStars, i.spentStars), 0, 100_000),
  };
}

function normalizeScreenGuard(
  guard: PortalScreenGuard | undefined,
): PortalScreenGuard | undefined {
  if (!guard) return undefined;
  const bedtimeStart =
    typeof guard.bedtimeStart === 'string' &&
    HHMM_TIME_PATTERN.test(guard.bedtimeStart)
      ? guard.bedtimeStart
      : '21:30';
  const bedtimeEnd =
    typeof guard.bedtimeEnd === 'string' &&
    HHMM_TIME_PATTERN.test(guard.bedtimeEnd)
      ? guard.bedtimeEnd
      : '06:30';
  const unlockPin =
    typeof guard.unlockPin === 'string' &&
    UNLOCK_PIN_PATTERN.test(guard.unlockPin.trim())
      ? guard.unlockPin.trim()
      : undefined;
  const updatedAt =
    typeof guard.updatedAt === 'string' && guard.updatedAt.trim()
      ? guard.updatedAt.trim().slice(0, 40)
      : undefined;

  return {
    enabled: Boolean(guard.enabled),
    dailyLimitMinutes: clampInt(guard.dailyLimitMinutes, 10, 240),
    bedtimeEnabled: Boolean(guard.bedtimeEnabled),
    bedtimeStart,
    bedtimeEnd,
    ...(unlockPin !== undefined ? { unlockPin } : {}),
    ...(updatedAt ? { updatedAt } : {}),
  };
}

function mergeScreenGuard(
  cloud: PortalScreenGuard | undefined,
  incoming: PortalScreenGuard | undefined,
): PortalScreenGuard | undefined {
  const c = normalizeScreenGuard(cloud);
  const i = normalizeScreenGuard(incoming);
  if (!c && !i) return undefined;
  if (!c) return i;
  if (!i) return c;

  const cUpdated = c.updatedAt ?? '';
  const iUpdated = i.updatedAt ?? '';
  const incomingWins =
    cUpdated && iUpdated
      ? iUpdated >= cUpdated
      : iUpdated
        ? true
        : cUpdated
          ? false
          : true;
  return incomingWins ? { ...i } : { ...c };
}

function normalizeExamSprint(
  sprint: PortalExamSprint | undefined,
): PortalExamSprint | undefined {
  if (!sprint) return undefined;
  const examDate =
    typeof sprint.examDate === 'string' ? sprint.examDate.trim() : '';
  if (!DATE_STRING_PATTERN.test(examDate)) return undefined;
  const updatedAt =
    typeof sprint.updatedAt === 'string'
      ? sprint.updatedAt.trim().slice(0, 40)
      : '';
  if (!updatedAt) return undefined;

  const examTitle =
    typeof sprint.examTitle === 'string' && sprint.examTitle.trim()
      ? sprint.examTitle.trim().slice(0, 40)
      : '期末冲刺';

  const seenSubjects = new Set<string>();
  const focusSubjects: string[] = [];
  if (Array.isArray(sprint.focusSubjects)) {
    for (const rawSubj of sprint.focusSubjects) {
      if (typeof rawSubj !== 'string') continue;
      const cleaned = rawSubj.trim();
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
  const resolvedSubjects =
    focusSubjects.length > 0 ? focusSubjects : [...EXAM_SPRINT_SUBJECTS];

  const daySet = new Set<number>();
  if (Array.isArray(sprint.completedDays)) {
    for (const rawDay of sprint.completedDays) {
      if (typeof rawDay !== 'number' || !Number.isFinite(rawDay)) continue;
      const n = Math.trunc(rawDay);
      if (n >= 1 && n <= 7) daySet.add(n);
    }
  }
  const completedDays = [...daySet].sort((a, b) => a - b);

  return {
    enabled: Boolean(sprint.enabled),
    examTitle,
    examDate,
    focusSubjects: resolvedSubjects,
    completedDays,
    updatedAt,
  };
}

function mergeExamSprint(
  cloud: PortalExamSprint | undefined,
  incoming: PortalExamSprint | undefined,
): PortalExamSprint | undefined {
  const c = normalizeExamSprint(cloud);
  const i = normalizeExamSprint(incoming);
  if (!c && !i) return undefined;
  if (!c) return i;
  if (!i) return c;

  const incomingWins = i.updatedAt >= c.updatedAt;
  const winner = incomingWins ? i : c;
  // 同一考期合并 7 天打卡并集；换考期视为新一轮冲刺，取较新一方的 completedDays
  const completedDays =
    c.examDate === i.examDate
      ? [...new Set([...c.completedDays, ...i.completedDays])].sort(
          (a, b) => a - b,
        )
      : [...winner.completedDays];

  return {
    enabled: winner.enabled,
    examTitle: winner.examTitle,
    examDate: winner.examDate,
    focusSubjects: [...winner.focusSubjects],
    completedDays,
    updatedAt: winner.updatedAt,
  };
}

function normalizeWishItem(item: PortalWishItem): PortalWishItem | null {
  const cleanId = typeof item.id === 'string' ? item.id.trim().slice(0, 48) : '';
  const title =
    typeof item.title === 'string' ? item.title.trim().slice(0, 40) : '';
  if (!cleanId || !isSafeKey(cleanId) || !title) return null;
  if (typeof item.costStars !== 'number' || !Number.isFinite(item.costStars)) {
    return null;
  }
  const rawIcon = typeof item.icon === 'string' ? item.icon.trim().slice(0, 24) : '';
  return {
    id: cleanId,
    title,
    costStars: clampInt(item.costStars, 5, 500),
    icon: rawIcon || 'gift',
    active: Boolean(item.active),
  };
}

function isTerminalRedemptionStatus(
  status: PortalWishRedemptionStatus,
): boolean {
  return status === 'redeemed' || status === 'cancelled';
}

function getRedemptionTimestamp(item: PortalWishRedemption): string {
  return item.redeemedAt ?? item.requestedAt;
}

function pickWinningRedemption(
  existing: PortalWishRedemption,
  candidate: PortalWishRedemption,
): PortalWishRedemption {
  const existingTerminal = isTerminalRedemptionStatus(existing.status);
  const candidateTerminal = isTerminalRedemptionStatus(candidate.status);
  if (candidateTerminal && !existingTerminal) return { ...candidate };
  if (existingTerminal && !candidateTerminal) return { ...existing };
  const existingTs = getRedemptionTimestamp(existing);
  const candidateTs = getRedemptionTimestamp(candidate);
  return candidateTs >= existingTs ? { ...candidate } : { ...existing };
}

function normalizeWishRedemption(
  item: PortalWishRedemption,
): PortalWishRedemption | null {
  const cleanId = typeof item.id === 'string' ? item.id.trim().slice(0, 64) : '';
  const wishId =
    typeof item.wishId === 'string' ? item.wishId.trim().slice(0, 48) : '';
  const wishTitle =
    typeof item.wishTitle === 'string' ? item.wishTitle.trim().slice(0, 40) : '';
  const requestedAt =
    typeof item.requestedAt === 'string'
      ? item.requestedAt.trim().slice(0, 40)
      : '';
  if (
    !cleanId ||
    !isSafeKey(cleanId) ||
    !wishId ||
    !isSafeKey(wishId) ||
    !wishTitle ||
    !requestedAt
  ) {
    return null;
  }
  if (typeof item.costStars !== 'number' || !Number.isFinite(item.costStars)) {
    return null;
  }
  if (!WISH_REDEMPTION_STATUSES.includes(item.status)) {
    return null;
  }
  const redeemedAt =
    typeof item.redeemedAt === 'string' && item.redeemedAt.trim()
      ? item.redeemedAt.trim().slice(0, 40)
      : undefined;

  return {
    id: cleanId,
    wishId,
    wishTitle,
    costStars: clampInt(item.costStars, 5, 500),
    status: item.status,
    requestedAt,
    ...(redeemedAt ? { redeemedAt } : {}),
  };
}

function normalizeWishRedemptions(
  redemptions: readonly PortalWishRedemption[] | undefined,
): PortalWishRedemption[] {
  if (!redemptions || redemptions.length === 0) return [];
  const byId = new Map<string, PortalWishRedemption>();
  for (const raw of redemptions) {
    if (!raw) continue;
    const clean = normalizeWishRedemption(raw);
    if (!clean) continue;
    const existing = byId.get(clean.id);
    if (!existing) {
      byId.set(clean.id, clean);
    } else {
      byId.set(clean.id, pickWinningRedemption(existing, clean));
    }
  }
  return [...byId.values()]
    .sort((a, b) =>
      a.requestedAt < b.requestedAt
        ? 1
        : a.requestedAt > b.requestedAt
          ? -1
          : a.id < b.id
            ? -1
            : a.id > b.id
              ? 1
              : 0,
    )
    .slice(0, 40);
}

function normalizeWishRewards(
  rewards: PortalWishRewards | undefined,
): PortalWishRewards | undefined {
  if (!rewards) return undefined;
  const updatedAt =
    typeof rewards.updatedAt === 'string'
      ? rewards.updatedAt.trim().slice(0, 40)
      : '';
  if (!updatedAt) return undefined;

  const seenWishIds = new Set<string>();
  const wishes: PortalWishItem[] = [];
  if (Array.isArray(rewards.wishes)) {
    for (const rawItem of rewards.wishes) {
      if (wishes.length >= 12) break;
      if (!rawItem) continue;
      const clean = normalizeWishItem(rawItem);
      if (!clean || seenWishIds.has(clean.id)) continue;
      seenWishIds.add(clean.id);
      wishes.push(clean);
    }
  }

  const redemptions = normalizeWishRedemptions(rewards.redemptions);

  return {
    enabled: Boolean(rewards.enabled),
    wishes,
    redemptions,
    updatedAt,
  };
}

function mergeWishRewards(
  cloud: PortalWishRewards | undefined,
  incoming: PortalWishRewards | undefined,
): PortalWishRewards | undefined {
  const c = normalizeWishRewards(cloud);
  const i = normalizeWishRewards(incoming);
  if (!c && !i) return undefined;
  if (!c) return i;
  if (!i) return c;

  const incomingWins = i.updatedAt >= c.updatedAt;
  const winner = incomingWins ? i : c;

  // 合并兑换记录：先放 cloud，再合入 incoming，保证同级别同时间本地（incoming）优先，且终态始终优先于 pending
  const byId = new Map<string, PortalWishRedemption>();
  for (const item of c.redemptions) {
    byId.set(item.id, { ...item });
  }
  for (const item of i.redemptions) {
    const existing = byId.get(item.id);
    if (!existing) {
      byId.set(item.id, { ...item });
    } else {
      byId.set(item.id, pickWinningRedemption(existing, item));
    }
  }
  const redemptions = [...byId.values()]
    .sort((a, b) =>
      a.requestedAt < b.requestedAt
        ? 1
        : a.requestedAt > b.requestedAt
          ? -1
          : a.id < b.id
            ? -1
            : a.id > b.id
              ? 1
              : 0,
    )
    .slice(0, 40);

  return {
    enabled: winner.enabled,
    wishes: winner.wishes.map((w) => ({ ...w })),
    redemptions,
    updatedAt: winner.updatedAt,
  };
}

function normalizeWordClinicStats(
  stats: PortalWordClinicStats | undefined,
): PortalWordClinicStats | undefined {
  if (!stats) return undefined;
  const sessions = clampInt(stats.sessions, 0, 100_000);
  const totalAnswered = clampInt(stats.totalAnswered, 0, 1_000_000);
  const totalCorrect = Math.min(
    totalAnswered,
    clampInt(stats.totalCorrect, 0, 1_000_000),
  );
  const lastDate =
    typeof stats.lastDate === 'string'
      ? stats.lastDate.trim().slice(0, 40)
      : '';

  if (sessions === 0 && totalAnswered === 0 && totalCorrect === 0 && !lastDate) {
    return undefined;
  }

  return {
    totalCorrect,
    totalAnswered,
    sessions,
    lastDate,
  };
}

function mergeWordClinicStats(
  cloud: PortalWordClinicStats | undefined,
  incoming: PortalWordClinicStats | undefined,
): PortalWordClinicStats | undefined {
  const c = normalizeWordClinicStats(cloud);
  const i = normalizeWordClinicStats(incoming);
  if (!c && !i) return undefined;
  if (!c) return i;
  if (!i) return c;

  const lastDate = !c.lastDate
    ? i.lastDate
    : !i.lastDate
      ? c.lastDate
      : c.lastDate >= i.lastDate
        ? c.lastDate
        : i.lastDate;
  const totalAnswered = Math.max(c.totalAnswered, i.totalAnswered);
  const totalCorrect = Math.min(
    totalAnswered,
    Math.max(c.totalCorrect, i.totalCorrect),
  );

  return {
    totalCorrect,
    totalAnswered,
    sessions: Math.max(c.sessions, i.sessions),
    lastDate,
  };
}

function normalizeStudyMinutesByDate(
  record: Record<string, number> | undefined,
): Record<string, number> {
  if (!record || typeof record !== 'object') return {};
  const validEntries: Array<[string, number]> = [];
  for (const [rawDate, rawMinutes] of Object.entries(record)) {
    const date = rawDate.trim();
    if (!DATE_STRING_PATTERN.test(date) || !isSafeKey(date)) continue;
    if (typeof rawMinutes !== 'number' || !Number.isFinite(rawMinutes)) {
      continue;
    }
    validEntries.push([date, clampInt(rawMinutes, 0, 480)]);
  }
  const deduped = new Map<string, number>();
  for (const [date, minutes] of validEntries) {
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

function mergeStudyMinutesByDate(
  cloud: Record<string, number> | undefined,
  incoming: Record<string, number> | undefined,
): Record<string, number> {
  const c = normalizeStudyMinutesByDate(cloud);
  const i = normalizeStudyMinutesByDate(incoming);
  const allDates = [...new Set([...Object.keys(c), ...Object.keys(i)])]
    .filter((date) => DATE_STRING_PATTERN.test(date) && isSafeKey(date))
    .sort((a, b) => (a < b ? 1 : a > b ? -1 : 0))
    .slice(0, 14);
  const out: Record<string, number> = {};
  for (const date of allDates) {
    const cVal = getOwnRecordValue(c, date);
    const iVal = getOwnRecordValue(i, date);
    if (cVal !== undefined && iVal !== undefined) {
      setSafeOwnProperty(out, date, Math.max(cVal, iVal));
    } else if (cVal !== undefined) {
      setSafeOwnProperty(out, date, cVal);
    } else if (iVal !== undefined) {
      setSafeOwnProperty(out, date, iVal);
    }
  }
  return out;
}

function normalizeSentenceCraftStats(
  stats: PortalSentenceCraftStats | undefined,
): PortalSentenceCraftStats | undefined {
  if (!stats) return undefined;
  const sessions = clampInt(stats.sessions, 0, 100_000);
  const totalAnswered = clampInt(stats.totalAnswered, 0, 100_000);
  const totalCorrect = Math.min(
    totalAnswered,
    clampInt(stats.totalCorrect, 0, 100_000),
  );
  const rawDate = typeof stats.lastDate === 'string' ? stats.lastDate.trim() : '';
  const lastDate = DATE_STRING_PATTERN.test(rawDate) ? rawDate : '';

  if (sessions === 0 && totalAnswered === 0 && totalCorrect === 0 && !lastDate) {
    return undefined;
  }

  return {
    totalCorrect,
    totalAnswered,
    sessions,
    lastDate,
  };
}

function mergeSentenceCraftStats(
  cloud: PortalSentenceCraftStats | undefined,
  incoming: PortalSentenceCraftStats | undefined,
): PortalSentenceCraftStats | undefined {
  const c = normalizeSentenceCraftStats(cloud);
  const i = normalizeSentenceCraftStats(incoming);
  if (!c && !i) return undefined;
  if (!c) return i;
  if (!i) return c;

  const lastDate = !c.lastDate
    ? i.lastDate
    : !i.lastDate
      ? c.lastDate
      : c.lastDate >= i.lastDate
        ? c.lastDate
        : i.lastDate;
  const totalAnswered = Math.max(c.totalAnswered, i.totalAnswered);
  const totalCorrect = Math.min(
    totalAnswered,
    Math.max(c.totalCorrect, i.totalCorrect),
  );

  return {
    totalCorrect,
    totalAnswered,
    sessions: Math.max(c.sessions, i.sessions),
    lastDate,
  };
}

function normalizeCharAnnotationStats(
  stats: PortalCharAnnotationStats | undefined,
): PortalCharAnnotationStats | undefined {
  if (!stats) return undefined;
  const sessions = clampInt(stats.sessions, 0, 100_000);
  const totalAnswered = clampInt(stats.totalAnswered, 0, 100_000);
  const totalCorrect = Math.min(
    totalAnswered,
    clampInt(stats.totalCorrect, 0, 100_000),
  );
  const masteredIds = normalizeSafeShortCodes(
    Array.isArray(stats.masteredIds) ? stats.masteredIds : [],
    120,
    40,
  );
  const rawDate =
    typeof stats.lastDate === 'string' ? stats.lastDate.trim() : '';
  const lastDate = DATE_STRING_PATTERN.test(rawDate) ? rawDate : '';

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

function mergeCharAnnotationStats(
  cloud: PortalCharAnnotationStats | undefined,
  incoming: PortalCharAnnotationStats | undefined,
): PortalCharAnnotationStats | undefined {
  const c = normalizeCharAnnotationStats(cloud);
  const i = normalizeCharAnnotationStats(incoming);
  if (!c && !i) return undefined;
  if (!c) return i;
  if (!i) return c;

  const lastDate = !c.lastDate
    ? i.lastDate
    : !i.lastDate
      ? c.lastDate
      : c.lastDate >= i.lastDate
        ? c.lastDate
        : i.lastDate;
  const totalAnswered = Math.max(c.totalAnswered, i.totalAnswered);
  const totalCorrect = Math.min(
    totalAnswered,
    Math.max(c.totalCorrect, i.totalCorrect),
  );
  const masteredIds = normalizeSafeShortCodes(
    [...c.masteredIds, ...i.masteredIds],
    120,
    40,
  );

  return {
    totalCorrect,
    totalAnswered,
    sessions: Math.max(c.sessions, i.sessions),
    masteredIds,
    lastDate,
  };
}

function normalizeMistakeClearDates(
  dates: readonly string[] | undefined,
): string[] {
  if (!Array.isArray(dates) || dates.length === 0) return [];
  const seen = new Set<string>();
  for (const raw of dates) {
    if (typeof raw !== 'string') continue;
    const cleaned = raw.trim();
    if (!DATE_STRING_PATTERN.test(cleaned)) continue;
    seen.add(cleaned);
  }
  return [...seen]
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
    .slice(-60);
}

function normalizeGardenClozeStats(
  stats: PortalGardenClozeStats | undefined,
): PortalGardenClozeStats | undefined {
  if (!stats) return undefined;
  const sessions = clampInt(stats.sessions, 0, 100_000);
  const totalAnswered = clampInt(stats.totalAnswered, 0, 100_000);
  const totalCorrect = Math.min(
    totalAnswered,
    clampInt(stats.totalCorrect, 0, 100_000),
  );
  const masteredIds = normalizeSafeShortCodes(
    Array.isArray(stats.masteredIds) ? stats.masteredIds : [],
    120,
    64,
  );
  const rawDate =
    typeof stats.lastDate === 'string' ? stats.lastDate.trim() : '';
  const lastDate = DATE_STRING_PATTERN.test(rawDate) ? rawDate : '';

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

function mergeGardenClozeStats(
  cloud: PortalGardenClozeStats | undefined,
  incoming: PortalGardenClozeStats | undefined,
): PortalGardenClozeStats | undefined {
  const c = normalizeGardenClozeStats(cloud);
  const i = normalizeGardenClozeStats(incoming);
  if (!c && !i) return undefined;
  if (!c) return i;
  if (!i) return c;

  const lastDate = !c.lastDate
    ? i.lastDate
    : !i.lastDate
      ? c.lastDate
      : c.lastDate >= i.lastDate
        ? c.lastDate
        : i.lastDate;
  const totalAnswered = Math.max(c.totalAnswered, i.totalAnswered);
  const totalCorrect = Math.min(
    totalAnswered,
    Math.max(c.totalCorrect, i.totalCorrect),
  );
  const masteredIds = normalizeSafeShortCodes(
    [...c.masteredIds, ...i.masteredIds],
    120,
    64,
  );

  return {
    totalCorrect,
    totalAnswered,
    sessions: Math.max(c.sessions, i.sessions),
    masteredIds,
    lastDate,
  };
}

function normalizeClassicBookStats(
  stats: PortalClassicBookStats | undefined,
): PortalClassicBookStats | undefined {
  if (!stats) return undefined;
  const totalAnswered = clampInt(stats.totalAnswered, 0, 100_000);
  const totalCorrect = Math.min(
    totalAnswered,
    clampInt(stats.totalCorrect, 0, 100_000),
  );
  const roundsCompleted = clampInt(stats.roundsCompleted, 0, 100_000);
  const masteredIds = normalizeSafeShortCodes(
    Array.isArray(stats.masteredIds) ? stats.masteredIds : [],
    80,
    64,
  );
  const updatedAt =
    typeof stats.updatedAt === 'string'
      ? stats.updatedAt.trim().slice(0, 40)
      : '';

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

function mergeClassicBookStats(
  cloud: PortalClassicBookStats | undefined,
  incoming: PortalClassicBookStats | undefined,
): PortalClassicBookStats | undefined {
  const c = normalizeClassicBookStats(cloud);
  const i = normalizeClassicBookStats(incoming);
  if (!c && !i) return undefined;
  if (!c) return i;
  if (!i) return c;

  const updatedAt = !c.updatedAt
    ? i.updatedAt
    : !i.updatedAt
      ? c.updatedAt
      : c.updatedAt >= i.updatedAt
        ? c.updatedAt
        : i.updatedAt;
  const totalAnswered = Math.max(c.totalAnswered, i.totalAnswered);
  const totalCorrect = Math.min(
    totalAnswered,
    Math.max(c.totalCorrect, i.totalCorrect),
  );
  const masteredIds = normalizeSafeShortCodes(
    [...c.masteredIds, ...i.masteredIds],
    80,
    64,
  );

  return {
    masteredIds,
    totalAnswered,
    totalCorrect,
    roundsCompleted: Math.max(c.roundsCompleted, i.roundsCompleted),
    updatedAt,
  };
}

function normalizeReciteDictationStats(
  stats: PortalReciteDictationStats | undefined,
): PortalReciteDictationStats | undefined {
  if (!stats) return undefined;
  const totalAnswered = clampInt(stats.totalAnswered, 0, 100_000);
  const totalCorrect = Math.min(
    totalAnswered,
    clampInt(stats.totalCorrect, 0, 100_000),
  );
  const roundsCompleted = clampInt(stats.roundsCompleted, 0, 100_000);
  const wrongBlankIds = normalizeSafeShortCodes(
    Array.isArray(stats.wrongBlankIds) ? stats.wrongBlankIds : [],
    120,
    64,
  );
  const wrongSet = new Set(wrongBlankIds);
  const masteredBlankIds = normalizeSafeShortCodes(
    Array.isArray(stats.masteredBlankIds) ? stats.masteredBlankIds : [],
    160,
    64,
  ).filter((blankId) => !wrongSet.has(blankId));
  const updatedAt =
    typeof stats.updatedAt === 'string'
      ? stats.updatedAt.trim().slice(0, 40)
      : '';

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

function mergeReciteDictationStats(
  cloud: PortalReciteDictationStats | undefined,
  incoming: PortalReciteDictationStats | undefined,
): PortalReciteDictationStats | undefined {
  const c = normalizeReciteDictationStats(cloud);
  const i = normalizeReciteDictationStats(incoming);
  if (!c && !i) return undefined;
  if (!c) return i;
  if (!i) return c;

  const incomingNewer =
    c.updatedAt && i.updatedAt
      ? i.updatedAt >= c.updatedAt
      : i.updatedAt
        ? true
        : !c.updatedAt;
  const updatedAt = incomingNewer ? i.updatedAt : c.updatedAt;

  const newer = incomingNewer ? i : c;
  const older = incomingNewer ? c : i;
  const newerWrongSet = new Set(newer.wrongBlankIds);
  const newerMasteredSet = new Set(newer.masteredBlankIds);

  const masteredBlankIds = normalizeSafeShortCodes(
    [...c.masteredBlankIds, ...i.masteredBlankIds].filter(
      (blankId) => !newerWrongSet.has(blankId),
    ),
    160,
    64,
  );
  const masteredSet = new Set(masteredBlankIds);
  const wrongBlankIds = normalizeSafeShortCodes(
    [
      ...newer.wrongBlankIds,
      ...older.wrongBlankIds.filter(
        (blankId) => !newerMasteredSet.has(blankId) && !masteredSet.has(blankId),
      ),
    ],
    120,
    64,
  );

  const totalAnswered = Math.max(c.totalAnswered, i.totalAnswered);
  const totalCorrect = Math.min(
    totalAnswered,
    Math.max(c.totalCorrect, i.totalCorrect),
  );

  return {
    masteredBlankIds,
    wrongBlankIds,
    totalAnswered,
    totalCorrect,
    roundsCompleted: Math.max(c.roundsCompleted, i.roundsCompleted),
    updatedAt,
  };
}

function normalizeSpeedSprintStats(
  stats: PortalSpeedSprintStats | undefined,
): PortalSpeedSprintStats | undefined {
  if (!stats) return undefined;
  const bestScore = clampInt(stats.bestScore, 0, 100);
  const bestStreak = clampInt(stats.bestStreak, 0, 200);
  const totalRounds = clampInt(stats.totalRounds, 0, 100_000);
  const totalAnswered = clampInt(stats.totalAnswered, 0, 100_000);
  const totalCorrect = Math.min(
    totalAnswered,
    clampInt(stats.totalCorrect, 0, 100_000),
  );
  const weakCategoryIds = normalizeSafeShortCodes(
    Array.isArray(stats.weakCategoryIds) ? stats.weakCategoryIds : [],
    12,
    64,
  );
  const updatedAt =
    typeof stats.updatedAt === 'string'
      ? stats.updatedAt.trim().slice(0, 40)
      : '';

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

function mergeSpeedSprintStats(
  cloud: PortalSpeedSprintStats | undefined,
  incoming: PortalSpeedSprintStats | undefined,
): PortalSpeedSprintStats | undefined {
  const c = normalizeSpeedSprintStats(cloud);
  const i = normalizeSpeedSprintStats(incoming);
  if (!c && !i) return undefined;
  if (!c) return i;
  if (!i) return c;

  const incomingWins =
    c.updatedAt && i.updatedAt
      ? i.updatedAt >= c.updatedAt
      : i.updatedAt
        ? true
        : !c.updatedAt;
  const updatedAt = incomingWins ? i.updatedAt : c.updatedAt;
  const weakCategoryIds = incomingWins
    ? [...i.weakCategoryIds]
    : [...c.weakCategoryIds];
  const totalAnswered = Math.max(c.totalAnswered, i.totalAnswered);
  const totalCorrect = Math.min(
    totalAnswered,
    Math.max(c.totalCorrect, i.totalCorrect),
  );

  return {
    bestScore: Math.max(c.bestScore, i.bestScore),
    bestStreak: Math.max(c.bestStreak, i.bestStreak),
    totalRounds: Math.max(c.totalRounds, i.totalRounds),
    totalAnswered,
    totalCorrect,
    weakCategoryIds,
    updatedAt,
  };
}

function normalizeGuidedSessionDates(
  dates: readonly string[] | undefined,
): string[] {
  return normalizeMistakeClearDates(dates);
}

function normalizeReciteReviewEntry(
  entry: PortalReciteReviewEntry,
): PortalReciteReviewEntry | null {
  const nextReviewDate =
    typeof entry.nextReviewDate === 'string' ? entry.nextReviewDate.trim() : '';
  if (!DATE_STRING_PATTERN.test(nextReviewDate)) return null;
  if (
    typeof entry.stage !== 'number' ||
    !Number.isFinite(entry.stage) ||
    typeof entry.reviewCount !== 'number' ||
    !Number.isFinite(entry.reviewCount)
  ) {
    return null;
  }
  const lastReviewedAt =
    typeof entry.lastReviewedAt === 'string'
      ? entry.lastReviewedAt.trim().slice(0, 40)
      : '';
  return {
    stage: clampInt(entry.stage, 0, 6),
    nextReviewDate,
    lastReviewedAt,
    reviewCount: clampInt(entry.reviewCount, 0, 500),
  };
}

function pickWinningReciteReview(
  existing: PortalReciteReviewEntry,
  candidate: PortalReciteReviewEntry,
): PortalReciteReviewEntry {
  if (candidate.reviewCount > existing.reviewCount) return { ...candidate };
  if (existing.reviewCount > candidate.reviewCount) return { ...existing };
  return candidate.lastReviewedAt >= existing.lastReviewedAt
    ? { ...candidate }
    : { ...existing };
}

function capReciteReviewEntries(
  byId: Map<string, PortalReciteReviewEntry>,
): Record<string, PortalReciteReviewEntry> {
  const entries = [...byId.entries()];
  const selected =
    entries.length > 40
      ? entries
          .sort((a, b) =>
            a[1].lastReviewedAt < b[1].lastReviewedAt
              ? 1
              : a[1].lastReviewedAt > b[1].lastReviewedAt
                ? -1
                : a[1].reviewCount < b[1].reviewCount
                  ? 1
                  : a[1].reviewCount > b[1].reviewCount
                    ? -1
                    : a[0] < b[0]
                      ? -1
                      : a[0] > b[0]
                        ? 1
                        : 0,
          )
          .slice(0, 40)
      : entries;
  const out: Record<string, PortalReciteReviewEntry> = {};
  for (const [id, entry] of selected) {
    setSafeOwnProperty(out, id, entry);
  }
  return out;
}

function normalizeReciteReviewMap(
  map: Record<string, PortalReciteReviewEntry> | undefined,
): Record<string, PortalReciteReviewEntry> {
  if (!map || typeof map !== 'object') return {};
  const byId = new Map<string, PortalReciteReviewEntry>();
  for (const [rawId, rawEntry] of Object.entries(map)) {
    const cleanId = rawId.trim().slice(0, 64);
    if (!cleanId || !isSafeKey(cleanId) || !rawEntry) continue;
    const clean = normalizeReciteReviewEntry(rawEntry);
    if (!clean) continue;
    const existing = byId.get(cleanId);
    byId.set(
      cleanId,
      existing ? pickWinningReciteReview(existing, clean) : clean,
    );
  }
  return capReciteReviewEntries(byId);
}

function mergeReciteReviewMap(
  cloud: Record<string, PortalReciteReviewEntry> | undefined,
  incoming: Record<string, PortalReciteReviewEntry> | undefined,
): Record<string, PortalReciteReviewEntry> {
  const c = normalizeReciteReviewMap(cloud);
  const i = normalizeReciteReviewMap(incoming);
  const byId = new Map<string, PortalReciteReviewEntry>();
  for (const [id, entry] of Object.entries(c)) {
    byId.set(id, { ...entry });
  }
  for (const [id, entry] of Object.entries(i)) {
    const existing = byId.get(id);
    byId.set(
      id,
      existing ? pickWinningReciteReview(existing, entry) : { ...entry },
    );
  }
  return capReciteReviewEntries(byId);
}

function normalizeEssayDraft(
  item: PortalEssayDraft,
): PortalEssayDraft | null {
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
    return null;
  }

  const outline: string[] = [];
  if (Array.isArray(item.outline)) {
    for (const rawLine of item.outline) {
      if (outline.length >= 8) break;
      if (typeof rawLine !== 'string') continue;
      outline.push(rawLine.trim().slice(0, 200));
    }
  }

  const draftText =
    typeof item.draftText === 'string' ? item.draftText.slice(0, 2000) : '';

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

  return {
    id: cleanId,
    topicId,
    title,
    outline,
    draftText,
    ...(quotedSentences.length > 0 ? { quotedSentences } : {}),
    updatedAt,
  };
}

function normalizeEssayDrafts(
  drafts: readonly PortalEssayDraft[] | undefined,
): PortalEssayDraft[] {
  if (!drafts || drafts.length === 0) return [];
  const byId = new Map<string, PortalEssayDraft>();
  for (const item of drafts) {
    if (!item) continue;
    const clean = normalizeEssayDraft(item);
    if (!clean) continue;
    const existing = byId.get(clean.id);
    // 同 id 取 updatedAt 较新者；同时间保留先出现者（合并时 incoming 在前，即本地优先）
    if (!existing || clean.updatedAt > existing.updatedAt) {
      byId.set(clean.id, clean);
    }
  }
  return [...byId.values()]
    .sort((a, b) =>
      a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0,
    )
    .slice(0, 24);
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
    for (const [key, text] of Object.entries(
      state.chinese.sentenceImitations,
    )) {
      if (!isSafeKey(key)) continue;
      const trimmed = text.trim();
      if (trimmed) {
        setSafeOwnProperty(sentenceImitations, key, trimmed);
      }
    }
  }

  const reciteProgress: Record<string, PortalReciteProgress> = {};
  if (state.chinese.reciteProgress) {
    for (const [storyId, entry] of Object.entries(
      state.chinese.reciteProgress,
    )) {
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

  const customDictationLists = normalizeCustomDictationLists(
    state.chinese.customDictationLists,
  );
  const poetryMasteredIds = normalizePoetryMasteredIds(
    state.chinese.poetryMasteredIds,
  );
  const readingCoachIds = normalizeSafeIdList(
    state.chinese.readingCoachIds,
    120,
  );
  const languageDrillStats = normalizeLanguageDrillStats(
    state.chinese.languageDrillStats,
  );
  const essayDrafts = normalizeEssayDrafts(state.chinese.essayDrafts);
  const classicalIds = normalizeSafeIdList(state.chinese.classicalIds, 32);
  const wordClinicStats = normalizeWordClinicStats(
    state.chinese.wordClinicStats,
  );
  const sentenceCraftStats = normalizeSentenceCraftStats(
    state.chinese.sentenceCraftStats,
  );
  const charAnnotationStats = normalizeCharAnnotationStats(
    state.chinese.charAnnotationStats,
  );
  const gardenClozeStats = normalizeGardenClozeStats(
    state.chinese.gardenClozeStats,
  );
  const classicBookStats = normalizeClassicBookStats(
    state.chinese.classicBookStats,
  );
  const reciteDictationStats = normalizeReciteDictationStats(
    state.chinese.reciteDictationStats,
  );
  const reciteReviewMap = normalizeReciteReviewMap(
    state.chinese.reciteReviewMap,
  );
  const chineseMockExams = normalizeChineseMockExams(state.chinese.mockExams);
  const mentalMath = normalizeMentalMathStats(state.mentalMath);
  const focusStats = normalizeFocusStats(state.focusStats);
  const mathMockExams = normalizeMathMockExams(state.mathMockExams);
  const scienceCardIds = normalizeSafeIdList(state.scienceCardIds, 120);
  const weeklyPlan = normalizeWeeklyPlan(state.weeklyPlan);
  const alpacaRoom = normalizeAlpacaRoom(state.alpacaRoom);
  const screenGuard = normalizeScreenGuard(state.screenGuard);
  const examSprint = normalizeExamSprint(state.examSprint);
  const wishRewards = normalizeWishRewards(state.wishRewards);
  const studyMinutesByDate = normalizeStudyMinutesByDate(
    state.studyMinutesByDate,
  );
  const cultureCardIds = normalizeSafeIdList(state.cultureCardIds, 48);
  const mistakeClearDates = normalizeMistakeClearDates(state.mistakeClearDates);
  const guidedSessionDates = normalizeGuidedSessionDates(
    state.guidedSessionDates,
  );
  const speedSprintStats = normalizeSpeedSprintStats(state.speedSprintStats);
  const claimedBadgeIds = normalizeSafeIdList(state.claimedBadgeIds, 32);

  return {
    currentGrade: clampPortalGrade(state.currentGrade),
    totalStars: state.totalStars,
    teacherRoundsCompleted: state.teacherRoundsCompleted,
    completedLevels: cloneCompletedLevels(state.completedLevels),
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
    childFocusMode: state.childFocusMode === true,
    ...(speedSprintStats ? { speedSprintStats } : {}),
    ...(claimedBadgeIds.length > 0 ? { claimedBadgeIds } : {}),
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

  // 自定义听写词单：按 id 去重合并，incoming（本地）优先保留，最多 20 组
  const customDictationLists = normalizeCustomDictationLists([
    ...(incoming.chinese.customDictationLists ?? []),
    ...(cloud.chinese.customDictationLists ?? []),
  ]);

  // 古诗闯关已掌握 ID：集合去重并集，最多 100 个
  const poetryMasteredIds = normalizePoetryMasteredIds([
    ...(cloud.chinese.poetryMasteredIds ?? []),
    ...(incoming.chinese.poetryMasteredIds ?? []),
  ]);

  // 阅读理解精讲卡片 ID：集合去重并集，最多 120 个
  const readingCoachIds = normalizeSafeIdList(
    [
      ...(cloud.chinese.readingCoachIds ?? []),
      ...(incoming.chinese.readingCoachIds ?? []),
    ],
    120,
  );

  // 语文语言文字训练统计：累计/最佳值取 max，lastDate 取较晚值
  const languageDrillStats = mergeLanguageDrillStats(
    cloud.chinese.languageDrillStats,
    incoming.chinese.languageDrillStats,
  );

  const mentalMath = mergeMentalMathStats(
    cloud.mentalMath,
    incoming.mentalMath,
  );
  const focusStats = mergeFocusStats(cloud.focusStats, incoming.focusStats);

  // 数学模拟考记录：按 id 去重、按 completedAt 倒序合并，最多保留最近 40 条
  const mathMockExams = normalizeMathMockExams([
    ...(incoming.mathMockExams ?? []),
    ...(cloud.mathMockExams ?? []),
  ]);

  // 科学卡片 ID：集合去重并集，最多 120 个
  const scienceCardIds = normalizeSafeIdList(
    [...(cloud.scienceCardIds ?? []), ...(incoming.scienceCardIds ?? [])],
    120,
  );

  // 周计划：配置按 updatedAt 较新胜出（同时间本地优先），completedByDate 始终按日取并集（近 30 天）
  const weeklyPlan = mergeWeeklyPlan(cloud.weeklyPlan, incoming.weeklyPlan);

  // 羊驼小屋：unlockedIds 取并集，spentStars 取 max，equipped 本地非空优先回退远端
  const alpacaRoom = mergeAlpacaRoom(cloud.alpacaRoom, incoming.alpacaRoom);

  // 时长与睡前守护：按 updatedAt 较新胜出（同时间本地优先）
  const screenGuard = mergeScreenGuard(cloud.screenGuard, incoming.screenGuard);

  // 期末冲刺：按 updatedAt 较新胜出；同考期 completedDays 取并集，换考期取较新一方
  const examSprint = mergeExamSprint(cloud.examSprint, incoming.examSprint);

  // 星星心愿单：enabled/wishes 取 updatedAt 较新一方，redemptions 按 id 合并（终态优先于 pending，保留 40 条）
  const wishRewards = mergeWishRewards(cloud.wishRewards, incoming.wishRewards);

  // 语文作文草稿：按 id 去重（同 id 取 updatedAt 较新者，同时间本地优先），倒序保留最近 24 篇
  const essayDrafts = normalizeEssayDrafts([
    ...(incoming.chinese.essayDrafts ?? []),
    ...(cloud.chinese.essayDrafts ?? []),
  ]);

  // 小古文精读已掌握 ID：集合去重并集，最多 32 个
  const classicalIds = normalizeSafeIdList(
    [
      ...(cloud.chinese.classicalIds ?? []),
      ...(incoming.chinese.classicalIds ?? []),
    ],
    32,
  );

  // 病句/词语诊所统计：累计值取 max，lastDate 取较晚值
  const wordClinicStats = mergeWordClinicStats(
    cloud.chinese.wordClinicStats,
    incoming.chinese.wordClinicStats,
  );

  // 近 14 天每日学习时长：按日期键取较大值并保留最近 14 天
  const studyMinutesByDate = mergeStudyMinutesByDate(
    cloud.studyMinutesByDate,
    incoming.studyMinutesByDate,
  );

  // 国学/文化探索卡片 ID：集合去重并集，最多 48 个
  const cultureCardIds = normalizeSafeIdList(
    [...(cloud.cultureCardIds ?? []), ...(incoming.cultureCardIds ?? [])],
    48,
  );

  // 造句/句子工坊统计：累计值取 max（保证 totalCorrect <= totalAnswered），lastDate 取较晚值
  const sentenceCraftStats = mergeSentenceCraftStats(
    cloud.chinese.sentenceCraftStats,
    incoming.chinese.sentenceCraftStats,
  );

  // 易错字部件拆解 + 批注/修改符号工坊统计：累计值取 max（保证 totalCorrect <= totalAnswered），masteredIds 并集去重上限 120，lastDate 取较晚值
  const charAnnotationStats = mergeCharAnnotationStats(
    cloud.chinese.charAnnotationStats,
    incoming.chinese.charAnnotationStats,
  );

  // 语文园地/课文综合填空统计：累计值取 max（保证 totalCorrect <= totalAnswered），masteredIds 并集去重上限 120，lastDate 取较晚值
  const gardenClozeStats = mergeGardenClozeStats(
    cloud.chinese.gardenClozeStats,
    incoming.chinese.gardenClozeStats,
  );

  // 快乐读书吧闯关进度统计：累计值取 max（保证 totalCorrect <= totalAnswered），masteredIds 并集去重上限 80，updatedAt 取较晚值
  const classicBookStats = mergeClassicBookStats(
    cloud.chinese.classicBookStats,
    incoming.chinese.classicBookStats,
  );

  // 古诗/课文背诵默写填空统计：masteredBlankIds 取并集（上限 160），wrongBlankIds 剔除已掌握 ID（上限 120），计数取安全 max
  const reciteDictationStats = mergeReciteDictationStats(
    cloud.chinese.reciteDictationStats,
    incoming.chinese.reciteDictationStats,
  );

  // 跨科错题 3 分钟快刷完成日期：并集去重升序保留最近 60 天
  const mistakeClearDates = normalizeMistakeClearDates([
    ...(cloud.mistakeClearDates ?? []),
    ...(incoming.mistakeClearDates ?? []),
  ]);

  // 每日 15 分钟领学伴读完成日期：并集去重升序保留最近 60 天
  const guidedSessionDates = normalizeGuidedSessionDates([
    ...(cloud.guidedSessionDates ?? []),
    ...(incoming.guidedSessionDates ?? []),
  ]);

  // 古诗/小古文艾宾浩斯抗遗忘复背记录：按篇目保留 reviewCount 较大者（相同时取 lastReviewedAt 较新者），最多 40 篇
  const reciteReviewMap = mergeReciteReviewMap(
    cloud.chinese.reciteReviewMap,
    incoming.chinese.reciteReviewMap,
  );

  // 语文 20 分钟期末模拟卷记录：按 id 并集去重（同 id 保留较新/较高分/更完整记录），按 completedAt 倒序最多保留 20 条
  const chineseMockExams = normalizeChineseMockExams([
    ...(incoming.chinese.mockExams ?? []),
    ...(cloud.chinese.mockExams ?? []),
  ]);

  // 孩子极简专注桌面偏好：客户端携带明确 boolean 时优先，否则回退服务端已有值，双端缺省时默认 false
  const childFocusMode =
    typeof incoming.childFocusMode === 'boolean'
      ? incoming.childFocusMode
      : cloud.childFocusMode === true;

  // 极速冲刺闯关统计：成绩/连击/计数取 max（保证 totalCorrect <= totalAnswered），weakCategoryIds 取较新记录
  const speedSprintStats = mergeSpeedSprintStats(
    cloud.speedSprintStats,
    incoming.speedSprintStats,
  );

  // 已领星羊驼勋章 ID：并集去重上限 32，防跨设备重复领星
  const claimedBadgeIds = normalizeSafeIdList(
    [...(cloud.claimedBadgeIds ?? []), ...(incoming.claimedBadgeIds ?? [])],
    32,
  );

  return {
    currentGrade: incoming.currentGrade,
    totalStars,
    teacherRoundsCompleted,
    completedLevels: mergedLevels,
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
    dailyPlayDates,
    preferences: {
      soundEnabled: incoming.preferences.soundEnabled,
      eyeCareMode: incoming.preferences.eyeCareMode,
    },
  };
}
