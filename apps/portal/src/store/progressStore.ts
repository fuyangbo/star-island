import {
  CURRICULUM_CATALOG,
  findCurriculumCatalogEntry
} from '../data/curriculumCatalog';
import type {
  AlpacaRoomEquipped,
  AlpacaRoomState,
  ChineseEssayDraft,
  ChineseLanguageDrillStats,
  ChineseReadingState,
  ChineseReciteProgress,
  CurriculumCatalogEntry,
  CurriculumMistakeEntry,
  CustomDictationList,
  FocusDayStat,
  FocusStats,
  GradeLevel,
  MathMockExamEntry,
  MathMockExamTerm,
  MentalMathDayStat,
  MentalMathStats,
  PortalCharAnnotationStats,
  PortalChineseMockExam,
  PortalClassicBookStats,
  PortalExamSprint,
  PortalGardenClozeStats,
  PortalReciteDictationStats,
  PortalReciteReviewEntry,
  PortalSentenceCraftStats,
  PortalSpeedSprintStats,
  PortalWishItem,
  PortalWishRedemption,
  PortalWishRedemptionStatus,
  PortalWishRewards,
  PortalWordClinicStats,
  ScreenGuardConfig,
  StarIslandState,
  SubjectLinks,
  WeeklyPlanConfig,
  WeeklyPlanTemplateId
} from '../types/game';
import type { PortalCloudMathMockExam, PortalCloudState } from '../utils/authClient';
import { readSharedEyeCare, writeSharedEyeCare } from '../utils/eyeCareSync';
import { getBeijingDateKey } from '../../../../packages/shared/src/focusTimer';
import {
  recordStudyMinutesHistory,
  writeScreenGuardConfig
} from '../../../../packages/shared/src/screenGuard';

export const STORAGE_KEY = 'star-island:v1';
export const CHILD_FOCUS_MODE_STORAGE_KEY = 'star-island:child-focus-mode';

/**
 * 将孩子极简专注模式开关广播至同源 localStorage，供英语端（apps/english）和数学错题本（apps/math-paper）读取。
 */
export function syncChildFocusModeBroadcast(enabled: boolean): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(CHILD_FOCUS_MODE_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // 忽略隐私模式或配额异常
  }
}

export const DEFAULT_SUBJECT_LINKS: SubjectLinks = {
  chinese: '/?tab=chinese',
  english: '/english/',
  mathMistakes: '/math-paper/'
};

const LEGACY_HOSTS: Record<keyof SubjectLinks, string> = {
  chinese: 'chinese.7niao.top',
  english: 'english.7niao.top',
  mathMistakes: 'math.7niao.top'
};

/** 单条金句微仿写的字数上限（后端单条上限 400，这里更克制以便孩子专注写短句） */
export const MAX_SENTENCE_IMITATION_LENGTH = 200;
/** 仿写作品最多条数（与后端 portal_states 校验上限保持一致） */
export const MAX_SENTENCE_IMITATION_COUNT = 100;
const UNSAFE_IMITATION_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function cleanImitationKey(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const key = raw.trim().slice(0, 64);
  return key && !UNSAFE_IMITATION_KEYS.has(key) ? key : '';
}

/**
 * 规整仿写作品映射：去掉空值与危险键、限制单条长度与总条数；无有效内容时返回 undefined。
 */
export function normalizeSentenceImitations(
  raw: unknown
): Record<string, string> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const result: Record<string, string> = {};
  let count = 0;
  for (const [rawKey, rawValue] of Object.entries(raw as Record<string, unknown>)) {
    if (count >= MAX_SENTENCE_IMITATION_COUNT) break;
    const key = cleanImitationKey(rawKey);
    if (!key || typeof rawValue !== 'string') continue;
    const text = rawValue.trim().slice(0, MAX_SENTENCE_IMITATION_LENGTH);
    if (!text) continue;
    result[key] = text;
    count += 1;
  }
  return count > 0 ? result : undefined;
}

export const MAX_RECITE_PROGRESS_COUNT = 100;
export const MAX_RECITE_BLANKS = 200;
export const MAX_CURRICULUM_MISTAKES = 120;
export const MAX_DICTATION_STORY_COUNT = 40;
export const MAX_DICTATION_WORDS_PER_STORY = 20;
export const MAX_DICTATION_WORD_LENGTH = 24;
export const MAX_CUSTOM_DICTATION_LISTS = 20;
export const MAX_CUSTOM_DICTATION_WORDS = 40;
export const MAX_CUSTOM_DICTATION_TITLE_LENGTH = 40;
export const MAX_POETRY_MASTERED_IDS = 100;
export const MAX_READING_COACH_IDS = 120;
export const MAX_SCIENCE_CARD_IDS = 120;
export const MAX_MATH_MOCK_EXAMS = 40;
export const MAX_DAILY_STATS_DAYS = 60;
export const MAX_WEEKLY_PLAN_TASKS_PER_DAY = 6;
export const MAX_WEEKLY_PLAN_COMPLETED_DAYS = 30;
export const MAX_WEEKLY_PLAN_COMPLETED_PER_DAY = 12;
export const MAX_ALPACA_ROOM_ITEMS = 60;
export const MAX_CHINESE_ESSAY_DRAFTS = 24;
export const MAX_CLASSICAL_IDS = 32;
export const MAX_WISH_ITEMS = 12;
export const MAX_WISH_REDEMPTIONS = 40;
export const MAX_STUDY_MINUTES_DAYS = 14;
export const MAX_STUDY_MINUTES_PER_DAY = 480;
export const MAX_CULTURE_CARD_IDS = 48;
export const MAX_RECITE_REVIEW_ITEMS = 40;
export const MAX_CHAR_ANNOTATION_MASTERED_IDS = 120;
export const MAX_MISTAKE_CLEAR_DATES = 60;
export const MAX_GARDEN_CLOZE_MASTERED_IDS = 120;
export const MAX_GARDEN_CLOZE_ID_LENGTH = 64;
export const MAX_CLASSIC_BOOK_MASTERED_IDS = 80;
export const MAX_CLASSIC_BOOK_ID_LENGTH = 64;
export const MAX_RECITE_DICTATION_MASTERED_IDS = 160;
export const MAX_RECITE_DICTATION_WRONG_IDS = 120;
export const MAX_SPEED_SPRINT_WEAK_CATEGORIES = 12;
export const MAX_CLAIMED_BADGE_IDS = 32;
export const MAX_GUIDED_SESSION_DATES = 60;
export const MAX_CHINESE_MOCK_EXAMS = 20;

const EXAM_SPRINT_SUBJECTS = ['math', 'chinese', 'english'] as const;
const WISH_REDEMPTION_STATUSES: readonly PortalWishRedemptionStatus[] = [
  'pending',
  'redeemed',
  'cancelled'
];

export const DEFAULT_WISH_ITEMS: readonly PortalWishItem[] = [
  {
    id: 'wish-movie',
    title: '周末挑一部全家电影',
    costStars: 25,
    icon: '🎬',
    active: true
  },
  {
    id: 'wish-book',
    title: '换一本喜欢的课外书',
    costStars: 40,
    icon: '📚',
    active: true
  },
  {
    id: 'wish-dinner',
    title: '自选周末晚餐一道菜',
    costStars: 20,
    icon: '🍲',
    active: true
  },
  {
    id: 'wish-chore',
    title: '免整理一次小任务券',
    costStars: 15,
    icon: '🎫',
    active: true
  },
  {
    id: 'wish-outing',
    title: '公园/博物馆专属探索半日',
    costStars: 50,
    icon: '🏛️',
    active: true
  }
] as const;

export function createDefaultWishRewards(enabled = false): PortalWishRewards {
  return {
    enabled,
    wishes: DEFAULT_WISH_ITEMS.map((item) => ({ ...item })),
    redemptions: [],
    updatedAt: new Date().toISOString()
  };
}

/**
 * 统一计算孩子当前可用荣誉星余额（与羊驼小屋、家庭心愿兑换券共用同一份 spentStars，绝不扣减 totalStars）。
 */
export function getAvailableHonorStars(state: Pick<StarIslandState, 'totalStars' | 'alpacaRoom'>): number {
  const total = Number.isFinite(state.totalStars) ? Math.max(0, Math.trunc(state.totalStars)) : 0;
  const spent = Number.isFinite(state.alpacaRoom?.spentStars)
    ? Math.max(0, Math.trunc(state.alpacaRoom?.spentStars ?? 0))
    : 0;
  return Math.max(0, total - spent);
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const WEEKDAY_KEY_RE = /^[1-7]$/;
const HHMM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const UNLOCK_PIN_RE = /^(\d{4})?$/;
const VALID_WEEKLY_TEMPLATE_IDS = new Set<WeeklyPlanTemplateId>([
  'g4-sprint',
  'exam-review',
  'g5-bridge',
  'custom'
]);
const VALID_ALPACA_SLOTS: readonly (keyof AlpacaRoomEquipped)[] = [
  'hat',
  'scarf',
  'glasses',
  'desk',
  'backdrop'
];
const DEFAULT_ALPACA_BACKDROP_ID = 'backdrop-mint-study';

function clampInt(value: unknown, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.trunc(value)));
}

/**
 * 解析家长输入的学校听写词表：支持空格、换行、中英文逗号、顿号、分号自动拆分，
 * 自动去首尾空白、截断单字词长度 <= 24、去重并限制最多 40 词。
 */
export function parseCustomDictationWords(rawInput: string): string[] {
  if (typeof rawInput !== 'string') return [];
  const tokens = rawInput.split(/[\s,，、;；]+/);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of tokens) {
    if (out.length >= MAX_CUSTOM_DICTATION_WORDS) break;
    const cleaned = raw.trim().slice(0, MAX_DICTATION_WORD_LENGTH);
    if (!cleaned || seen.has(cleaned)) continue;
    seen.add(cleaned);
    out.push(cleaned);
  }
  return out;
}

export function normalizeCustomDictationLists(
  raw: unknown
): CustomDictationList[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  const seenIds = new Set<string>();
  const out: CustomDictationList[] = [];
  for (const entry of raw) {
    if (out.length >= MAX_CUSTOM_DICTATION_LISTS) break;
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const obj = entry as Record<string, unknown>;
    const rawId = typeof obj.id === 'string' ? obj.id.trim().slice(0, 48) : '';
    const id = rawId && !UNSAFE_IMITATION_KEYS.has(rawId) ? rawId : '';
    const title =
      typeof obj.title === 'string'
        ? obj.title.trim().slice(0, MAX_CUSTOM_DICTATION_TITLE_LENGTH)
        : '';
    const createdAt =
      typeof obj.createdAt === 'string' && obj.createdAt.trim()
        ? obj.createdAt.trim().slice(0, 40)
        : getLocalDateKey();
    if (!id || !title || seenIds.has(id) || !Array.isArray(obj.words)) continue;

    const seenWords = new Set<string>();
    const words: string[] = [];
    for (const rawWord of obj.words) {
      if (words.length >= MAX_CUSTOM_DICTATION_WORDS) break;
      if (typeof rawWord !== 'string') continue;
      const cleaned = rawWord.trim().slice(0, MAX_DICTATION_WORD_LENGTH);
      if (!cleaned || seenWords.has(cleaned)) continue;
      seenWords.add(cleaned);
      words.push(cleaned);
    }
    if (words.length === 0) continue;

    seenIds.add(id);
    out.push({ id, title, words, createdAt });
  }
  return out.length > 0 ? out : undefined;
}

export function normalizePoetryMasteredIds(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (out.length >= MAX_POETRY_MASTERED_IDS) break;
    const key = cleanImitationKey(item);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(key);
  }
  return out.length > 0 ? out : undefined;
}

function normalizeSafeIdArray(raw: unknown, maxCount: number): string[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (out.length >= maxCount) break;
    const key = cleanImitationKey(item);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(key);
  }
  return out.length > 0 ? out : undefined;
}

export function normalizeScienceCardIds(raw: unknown): string[] | undefined {
  return normalizeSafeIdArray(raw, MAX_SCIENCE_CARD_IDS);
}

export function normalizeReadingCoachIds(raw: unknown): string[] | undefined {
  return normalizeSafeIdArray(raw, MAX_READING_COACH_IDS);
}

export function normalizeClassicalIds(raw: unknown): string[] | undefined {
  return normalizeSafeIdArray(raw, MAX_CLASSICAL_IDS);
}

export function normalizeCultureCardIds(raw: unknown): string[] | undefined {
  return normalizeSafeIdArray(raw, MAX_CULTURE_CARD_IDS);
}

export function normalizeStudyMinutesByDate(
  raw: unknown
): Record<string, number> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const deduped = new Map<string, number>();
  for (const [rawDate, rawVal] of Object.entries(raw as Record<string, unknown>)) {
    const cleanedDate = rawDate.trim();
    if (!DATE_RE.test(cleanedDate) || UNSAFE_IMITATION_KEYS.has(cleanedDate)) continue;
    if (typeof rawVal !== 'number' || !Number.isFinite(rawVal)) continue;
    const safeMinutes = clampInt(rawVal, 0, MAX_STUDY_MINUTES_PER_DAY);
    const prev = deduped.get(cleanedDate);
    deduped.set(
      cleanedDate,
      prev === undefined ? safeMinutes : Math.max(prev, safeMinutes)
    );
  }
  if (deduped.size === 0) return undefined;
  const sortedDates = [...deduped.keys()]
    .sort((a, b) => (a < b ? 1 : a > b ? -1 : 0))
    .slice(0, MAX_STUDY_MINUTES_DAYS);
  const out: Record<string, number> = {};
  for (const dateKey of sortedDates) {
    out[dateKey] = deduped.get(dateKey)!;
  }
  return out;
}

export function normalizeSentenceCraftStats(
  raw: unknown
): PortalSentenceCraftStats | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const sessions = clampInt(obj.sessions, 0, 100_000);
  const totalAnswered = clampInt(obj.totalAnswered, 0, 100_000);
  const totalCorrect = Math.min(totalAnswered, clampInt(obj.totalCorrect, 0, 100_000));
  const rawLastDate = typeof obj.lastDate === 'string' ? obj.lastDate.trim() : '';
  const lastDate = DATE_RE.test(rawLastDate) ? rawLastDate : '';
  if (sessions === 0 && totalAnswered === 0 && totalCorrect === 0 && !lastDate) {
    return undefined;
  }
  return {
    totalCorrect,
    totalAnswered,
    sessions,
    lastDate
  };
}

function normalizeCharAnnotationMasteredIds(raw: unknown): string[] {
  if (!Array.isArray(raw) || raw.length === 0) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (out.length >= MAX_CHAR_ANNOTATION_MASTERED_IDS) break;
    if (typeof item !== 'string') continue;
    const cleaned = item.trim().slice(0, 40);
    if (!cleaned || UNSAFE_IMITATION_KEYS.has(cleaned) || seen.has(cleaned)) continue;
    seen.add(cleaned);
    out.push(cleaned);
  }
  return out;
}

export function normalizeCharAnnotationStats(
  raw: unknown
): PortalCharAnnotationStats | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const sessions = clampInt(obj.sessions, 0, 100_000);
  const totalAnswered = clampInt(obj.totalAnswered, 0, 100_000);
  const totalCorrect = Math.min(totalAnswered, clampInt(obj.totalCorrect, 0, 100_000));
  const masteredIds = normalizeCharAnnotationMasteredIds(obj.masteredIds);
  const rawLastDate = typeof obj.lastDate === 'string' ? obj.lastDate.trim() : '';
  const lastDate = DATE_RE.test(rawLastDate) ? rawLastDate : '';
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
    lastDate
  };
}

export function normalizeMistakeClearDates(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  const seen = new Set<string>();
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const cleaned = item.trim();
    if (!DATE_RE.test(cleaned)) continue;
    seen.add(cleaned);
  }
  if (seen.size === 0) return undefined;
  return Array.from(seen)
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
    .slice(-MAX_MISTAKE_CLEAR_DATES);
}

export function createDefaultGardenClozeStats(): PortalGardenClozeStats {
  return {
    totalCorrect: 0,
    totalAnswered: 0,
    sessions: 0,
    masteredIds: [],
    lastDate: ''
  };
}

function normalizeGardenClozeMasteredIds(raw: unknown): string[] {
  if (!Array.isArray(raw) || raw.length === 0) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (out.length >= MAX_GARDEN_CLOZE_MASTERED_IDS) break;
    if (typeof item !== 'string') continue;
    const cleaned = item.trim().slice(0, MAX_GARDEN_CLOZE_ID_LENGTH);
    if (!cleaned || UNSAFE_IMITATION_KEYS.has(cleaned) || seen.has(cleaned)) continue;
    seen.add(cleaned);
    out.push(cleaned);
  }
  return out;
}

export function normalizeGardenClozeStats(
  raw: unknown
): PortalGardenClozeStats | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const sessions = clampInt(obj.sessions, 0, 100_000);
  const totalAnswered = clampInt(obj.totalAnswered, 0, 100_000);
  const totalCorrect = Math.min(totalAnswered, clampInt(obj.totalCorrect, 0, 100_000));
  const masteredIds = normalizeGardenClozeMasteredIds(obj.masteredIds);
  const rawLastDate = typeof obj.lastDate === 'string' ? obj.lastDate.trim() : '';
  const lastDate = DATE_RE.test(rawLastDate) ? rawLastDate : '';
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
    lastDate
  };
}

function normalizeClassicBookMasteredIds(raw: unknown): string[] {
  if (!Array.isArray(raw) || raw.length === 0) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (out.length >= MAX_CLASSIC_BOOK_MASTERED_IDS) break;
    if (typeof item !== 'string') continue;
    const cleaned = item.trim().slice(0, MAX_CLASSIC_BOOK_ID_LENGTH);
    if (!cleaned || UNSAFE_IMITATION_KEYS.has(cleaned) || seen.has(cleaned)) continue;
    seen.add(cleaned);
    out.push(cleaned);
  }
  return out;
}

export function normalizeClassicBookStats(
  raw: unknown
): PortalClassicBookStats | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const totalAnswered = clampInt(obj.totalAnswered, 0, 100_000);
  const totalCorrect = Math.min(totalAnswered, clampInt(obj.totalCorrect, 0, 100_000));
  const roundsCompleted = clampInt(obj.roundsCompleted, 0, 100_000);
  const masteredIds = normalizeClassicBookMasteredIds(obj.masteredIds);
  const updatedAt = typeof obj.updatedAt === 'string' ? obj.updatedAt.trim().slice(0, 40) : '';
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
    updatedAt
  };
}

function normalizeBoundedSafeIds(
  raw: unknown,
  maxCount: number,
  maxLength = 64
): string[] {
  if (!Array.isArray(raw) || raw.length === 0) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (out.length >= maxCount) break;
    if (typeof item !== 'string') continue;
    const cleaned = item.trim().slice(0, maxLength);
    if (!cleaned || UNSAFE_IMITATION_KEYS.has(cleaned) || seen.has(cleaned)) continue;
    seen.add(cleaned);
    out.push(cleaned);
  }
  return out;
}

export function normalizeReciteDictationStats(
  raw: unknown
): PortalReciteDictationStats | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const totalAnswered = clampInt(obj.totalAnswered, 0, 100_000);
  const totalCorrect = Math.min(totalAnswered, clampInt(obj.totalCorrect, 0, 100_000));
  const roundsCompleted = clampInt(obj.roundsCompleted, 0, 100_000);
  const wrongBlankIds = normalizeBoundedSafeIds(
    obj.wrongBlankIds,
    MAX_RECITE_DICTATION_WRONG_IDS,
    64
  );
  const wrongSet = new Set(wrongBlankIds);
  const masteredBlankIds = normalizeBoundedSafeIds(
    obj.masteredBlankIds,
    MAX_RECITE_DICTATION_MASTERED_IDS,
    64
  ).filter((id) => !wrongSet.has(id));
  const updatedAt = typeof obj.updatedAt === 'string' ? obj.updatedAt.trim().slice(0, 40) : '';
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
    updatedAt
  };
}

export function normalizeSpeedSprintStats(
  raw: unknown
): PortalSpeedSprintStats | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const bestScore = clampInt(obj.bestScore, 0, 100);
  const bestStreak = clampInt(obj.bestStreak, 0, 200);
  const totalRounds = clampInt(obj.totalRounds, 0, 100_000);
  const totalAnswered = clampInt(obj.totalAnswered, 0, 100_000);
  const totalCorrect = Math.min(totalAnswered, clampInt(obj.totalCorrect, 0, 100_000));
  const weakCategoryIds = normalizeBoundedSafeIds(
    obj.weakCategoryIds,
    MAX_SPEED_SPRINT_WEAK_CATEGORIES,
    64
  );
  const updatedAt = typeof obj.updatedAt === 'string' ? obj.updatedAt.trim().slice(0, 40) : '';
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
    updatedAt
  };
}

export function normalizeClaimedBadgeIds(raw: unknown): string[] | undefined {
  return normalizeSafeIdArray(raw, MAX_CLAIMED_BADGE_IDS);
}

export function normalizeGuidedSessionDates(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  const seen = new Set<string>();
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const cleaned = item.trim();
    if (!DATE_RE.test(cleaned)) continue;
    seen.add(cleaned);
  }
  if (seen.size === 0) return undefined;
  return Array.from(seen)
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
    .slice(-MAX_GUIDED_SESSION_DATES);
}

function normalizeChineseMockExamEntry(raw: unknown): PortalChineseMockExam | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const id = cleanImitationKey(obj.id);
  const term = obj.term === '4u' || obj.term === '4d' ? obj.term : null;
  const completedAt =
    typeof obj.completedAt === 'string' && obj.completedAt.trim()
      ? obj.completedAt.trim().slice(0, 40)
      : '';
  if (!id || !term || !completedAt) return null;
  if (
    typeof obj.score !== 'number' ||
    !Number.isFinite(obj.score) ||
    typeof obj.total !== 'number' ||
    !Number.isFinite(obj.total) ||
    typeof obj.durationSec !== 'number' ||
    !Number.isFinite(obj.durationSec)
  ) {
    return null;
  }

  const weakTags: string[] = [];
  if (Array.isArray(obj.weakTags)) {
    const seenTags = new Set<string>();
    for (const rawTag of obj.weakTags) {
      if (weakTags.length >= 8) break;
      if (typeof rawTag !== 'string') continue;
      const cleaned = rawTag.trim().slice(0, 40);
      if (!cleaned || UNSAFE_IMITATION_KEYS.has(cleaned) || seenTags.has(cleaned)) continue;
      seenTags.add(cleaned);
      weakTags.push(cleaned);
    }
  }

  return {
    id,
    term,
    score: clampInt(obj.score, 0, 100),
    total: clampInt(obj.total, 1, 100),
    durationSec: clampInt(obj.durationSec, 0, 7200),
    completedAt,
    ...(weakTags.length > 0 ? { weakTags } : {})
  };
}

export function normalizeChineseMockExams(
  raw: unknown
): PortalChineseMockExam[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  const byId = new Map<string, PortalChineseMockExam>();
  for (const item of raw) {
    const clean = normalizeChineseMockExamEntry(item);
    if (!clean) continue;
    const existing = byId.get(clean.id);
    if (
      !existing ||
      clean.completedAt > existing.completedAt ||
      (clean.completedAt === existing.completedAt &&
        (clean.score > existing.score ||
          (clean.score === existing.score &&
            (clean.weakTags?.length ?? 0) > (existing.weakTags?.length ?? 0))))
    ) {
      byId.set(clean.id, clean);
    }
  }
  const out = [...byId.values()]
    .sort((a, b) =>
      a.completedAt < b.completedAt
        ? 1
        : a.completedAt > b.completedAt
          ? -1
          : a.id < b.id
            ? -1
            : a.id > b.id
              ? 1
              : 0
    )
    .slice(0, MAX_CHINESE_MOCK_EXAMS);
  return out.length > 0 ? out : undefined;
}

export function normalizeReciteReviewEntry(raw: unknown): PortalReciteReviewEntry | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const nextReviewDate =
    typeof obj.nextReviewDate === 'string' ? obj.nextReviewDate.trim() : '';
  if (!DATE_RE.test(nextReviewDate)) return null;
  const stage = clampInt(obj.stage, 0, 6);
  const lastReviewedAt =
    typeof obj.lastReviewedAt === 'string' ? obj.lastReviewedAt.trim().slice(0, 40) : '';
  const reviewCount = clampInt(obj.reviewCount, 0, 500);
  return {
    stage,
    nextReviewDate,
    lastReviewedAt,
    reviewCount
  };
}

export function normalizeReciteReviewMap(
  raw: unknown
): Record<string, PortalReciteReviewEntry> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const result: Record<string, PortalReciteReviewEntry> = {};
  let count = 0;
  for (const [rawKey, rawVal] of Object.entries(raw as Record<string, unknown>)) {
    if (count >= MAX_RECITE_REVIEW_ITEMS) break;
    const key = cleanImitationKey(rawKey);
    if (!key) continue;
    const clean = normalizeReciteReviewEntry(rawVal);
    if (!clean) continue;
    result[key] = clean;
    count += 1;
  }
  return count > 0 ? result : undefined;
}

export function normalizeWordClinicStats(raw: unknown): PortalWordClinicStats | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const sessions = clampInt(obj.sessions, 0, 100_000);
  const totalAnswered = clampInt(obj.totalAnswered, 0, 1_000_000);
  const totalCorrect = Math.min(totalAnswered, clampInt(obj.totalCorrect, 0, 1_000_000));
  const lastDate = typeof obj.lastDate === 'string' ? obj.lastDate.trim().slice(0, 40) : '';
  if (sessions === 0 && totalAnswered === 0 && totalCorrect === 0 && !lastDate) {
    return undefined;
  }
  return {
    totalCorrect,
    totalAnswered,
    sessions,
    lastDate
  };
}

export function normalizeExamSprint(raw: unknown): PortalExamSprint | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const examDate = typeof obj.examDate === 'string' ? obj.examDate.trim() : '';
  if (!DATE_RE.test(examDate)) return undefined;
  const updatedAt =
    typeof obj.updatedAt === 'string' && obj.updatedAt.trim()
      ? obj.updatedAt.trim().slice(0, 40)
      : '';
  if (!updatedAt) return undefined;

  const examTitle =
    typeof obj.examTitle === 'string' && obj.examTitle.trim()
      ? obj.examTitle.trim().slice(0, 40)
      : '期末冲刺';

  const seenSubjects = new Set<string>();
  const focusSubjects: string[] = [];
  if (Array.isArray(obj.focusSubjects)) {
    for (const rawSubj of obj.focusSubjects) {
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
  if (Array.isArray(obj.completedDays)) {
    for (const rawDay of obj.completedDays) {
      if (typeof rawDay !== 'number' || !Number.isFinite(rawDay)) continue;
      const n = Math.trunc(rawDay);
      if (n >= 1 && n <= 7) daySet.add(n);
    }
  }
  const completedDays = [...daySet].sort((a, b) => a - b);

  return {
    enabled: Boolean(obj.enabled),
    examTitle,
    examDate,
    focusSubjects: resolvedSubjects,
    completedDays,
    updatedAt
  };
}

function normalizeWishItemEntry(raw: unknown): PortalWishItem | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' ? obj.id.trim().slice(0, 48) : '';
  const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, 40) : '';
  if (!id || UNSAFE_IMITATION_KEYS.has(id) || !title) return null;
  if (typeof obj.costStars !== 'number' || !Number.isFinite(obj.costStars)) return null;
  const rawIcon = typeof obj.icon === 'string' ? obj.icon.trim().slice(0, 24) : '';
  return {
    id,
    title,
    costStars: clampInt(obj.costStars, 5, 500),
    icon: rawIcon || 'gift',
    active: Boolean(obj.active)
  };
}

function normalizeWishRedemptionEntry(raw: unknown): PortalWishRedemption | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const id = cleanImitationKey(obj.id);
  const wishId = typeof obj.wishId === 'string' ? obj.wishId.trim().slice(0, 48) : '';
  const wishTitle = typeof obj.wishTitle === 'string' ? obj.wishTitle.trim().slice(0, 40) : '';
  const requestedAt =
    typeof obj.requestedAt === 'string' ? obj.requestedAt.trim().slice(0, 40) : '';
  if (
    !id ||
    !wishId ||
    UNSAFE_IMITATION_KEYS.has(wishId) ||
    !wishTitle ||
    !requestedAt
  ) {
    return null;
  }
  if (typeof obj.costStars !== 'number' || !Number.isFinite(obj.costStars)) return null;
  const status = obj.status as PortalWishRedemptionStatus;
  if (!WISH_REDEMPTION_STATUSES.includes(status)) return null;
  const redeemedAt =
    typeof obj.redeemedAt === 'string' && obj.redeemedAt.trim()
      ? obj.redeemedAt.trim().slice(0, 40)
      : undefined;

  return {
    id,
    wishId,
    wishTitle,
    costStars: clampInt(obj.costStars, 5, 500),
    status,
    requestedAt,
    ...(redeemedAt ? { redeemedAt } : {})
  };
}

export function normalizeWishRewards(raw: unknown): PortalWishRewards | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const updatedAt =
    typeof obj.updatedAt === 'string' && obj.updatedAt.trim()
      ? obj.updatedAt.trim().slice(0, 40)
      : '';
  if (!updatedAt) return undefined;

  const seenWishIds = new Set<string>();
  const wishes: PortalWishItem[] = [];
  if (Array.isArray(obj.wishes)) {
    for (const rawItem of obj.wishes) {
      if (wishes.length >= MAX_WISH_ITEMS) break;
      const clean = normalizeWishItemEntry(rawItem);
      if (!clean || seenWishIds.has(clean.id)) continue;
      seenWishIds.add(clean.id);
      wishes.push(clean);
    }
  }

  const byId = new Map<string, PortalWishRedemption>();
  if (Array.isArray(obj.redemptions)) {
    for (const rawRed of obj.redemptions) {
      const clean = normalizeWishRedemptionEntry(rawRed);
      if (!clean) continue;
      const existing = byId.get(clean.id);
      if (!existing) {
        byId.set(clean.id, clean);
      } else {
        const existingTerm = existing.status !== 'pending';
        const cleanTerm = clean.status !== 'pending';
        if (cleanTerm && !existingTerm) {
          byId.set(clean.id, clean);
        } else if (cleanTerm === existingTerm) {
          const existingTs = existing.redeemedAt ?? existing.requestedAt;
          const cleanTs = clean.redeemedAt ?? clean.requestedAt;
          if (cleanTs >= existingTs) byId.set(clean.id, clean);
        }
      }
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
              : 0
    )
    .slice(0, MAX_WISH_REDEMPTIONS);

  return {
    enabled: Boolean(obj.enabled),
    wishes,
    redemptions,
    updatedAt
  };
}

export function normalizeWeeklyPlan(raw: unknown): WeeklyPlanConfig | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const enabled = obj.enabled === true;
  const rawTpl = typeof obj.templateId === 'string' ? obj.templateId.trim() : '';
  const templateId: WeeklyPlanTemplateId = VALID_WEEKLY_TEMPLATE_IDS.has(
    rawTpl as WeeklyPlanTemplateId
  )
    ? (rawTpl as WeeklyPlanTemplateId)
    : 'custom';

  const days: Record<string, string[]> = {};
  if (obj.days && typeof obj.days === 'object' && !Array.isArray(obj.days)) {
    for (const [rawDay, rawList] of Object.entries(obj.days as Record<string, unknown>)) {
      if (!WEEKDAY_KEY_RE.test(rawDay) || UNSAFE_IMITATION_KEYS.has(rawDay)) continue;
      if (!Array.isArray(rawList)) continue;
      const seen = new Set<string>();
      const codes: string[] = [];
      for (const item of rawList) {
        if (codes.length >= MAX_WEEKLY_PLAN_TASKS_PER_DAY) break;
        if (typeof item !== 'string') continue;
        const clean = item.trim().slice(0, 32);
        if (!clean || UNSAFE_IMITATION_KEYS.has(clean) || seen.has(clean)) continue;
        seen.add(clean);
        codes.push(clean);
      }
      days[rawDay] = codes;
    }
  }

  let completedByDate: Record<string, string[]> | undefined;
  if (
    obj.completedByDate &&
    typeof obj.completedByDate === 'object' &&
    !Array.isArray(obj.completedByDate)
  ) {
    const rawCompleted = obj.completedByDate as Record<string, unknown>;
    const validDates = Object.keys(rawCompleted)
      .filter((d) => DATE_RE.test(d) && !UNSAFE_IMITATION_KEYS.has(d))
      .sort((a, b) => (a < b ? 1 : a > b ? -1 : 0))
      .slice(0, MAX_WEEKLY_PLAN_COMPLETED_DAYS);
    const outCompleted: Record<string, string[]> = {};
    for (const dateKey of validDates) {
      const rawList = Object.hasOwn(rawCompleted, dateKey) ? rawCompleted[dateKey] : undefined;
      if (!Array.isArray(rawList)) continue;
      const seen = new Set<string>();
      const codes: string[] = [];
      for (const item of rawList) {
        if (codes.length >= MAX_WEEKLY_PLAN_COMPLETED_PER_DAY) break;
        if (typeof item !== 'string') continue;
        const clean = item.trim().slice(0, 32);
        if (!clean || UNSAFE_IMITATION_KEYS.has(clean) || seen.has(clean)) continue;
        seen.add(clean);
        codes.push(clean);
      }
      if (codes.length > 0) {
        outCompleted[dateKey] = codes;
      }
    }
    if (Object.keys(outCompleted).length > 0) {
      completedByDate = outCompleted;
    }
  }

  const updatedAt =
    typeof obj.updatedAt === 'string' && obj.updatedAt.trim()
      ? obj.updatedAt.trim().slice(0, 40)
      : undefined;

  return {
    enabled,
    templateId,
    days,
    ...(completedByDate ? { completedByDate } : {}),
    ...(updatedAt ? { updatedAt } : {})
  };
}

export function normalizeAlpacaRoom(raw: unknown): AlpacaRoomState | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const seen = new Set<string>();
  const unlockedIds: string[] = [];
  if (Array.isArray(obj.unlockedIds)) {
    for (const item of obj.unlockedIds) {
      if (unlockedIds.length >= MAX_ALPACA_ROOM_ITEMS) break;
      if (typeof item !== 'string') continue;
      const clean = item.trim().slice(0, 40);
      if (!clean || UNSAFE_IMITATION_KEYS.has(clean) || seen.has(clean)) continue;
      seen.add(clean);
      unlockedIds.push(clean);
    }
  }

  const equipped: AlpacaRoomEquipped = {};
  if (obj.equipped && typeof obj.equipped === 'object' && !Array.isArray(obj.equipped)) {
    const rawEq = obj.equipped as Record<string, unknown>;
    for (const slot of VALID_ALPACA_SLOTS) {
      const val = Object.hasOwn(rawEq, slot) ? rawEq[slot] : undefined;
      if (typeof val !== 'string') continue;
      const clean = val.trim().slice(0, 40);
      if (!clean || UNSAFE_IMITATION_KEYS.has(clean)) continue;
      equipped[slot] = clean;
    }
  }

  const spentStars = clampInt(obj.spentStars, 0, 100_000);
  if (unlockedIds.length === 0 && Object.keys(equipped).length === 0 && spentStars === 0) {
    return undefined;
  }

  return {
    unlockedIds,
    equipped,
    spentStars
  };
}

export function normalizeScreenGuard(raw: unknown): ScreenGuardConfig | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const enabled = obj.enabled === true;
  const dailyLimitMinutes = clampInt(
    typeof obj.dailyLimitMinutes === 'number' ? obj.dailyLimitMinutes : 40,
    10,
    240
  );
  const bedtimeEnabled = obj.bedtimeEnabled === true;
  const bedtimeStart =
    typeof obj.bedtimeStart === 'string' && HHMM_RE.test(obj.bedtimeStart.trim())
      ? obj.bedtimeStart.trim()
      : '21:30';
  const bedtimeEnd =
    typeof obj.bedtimeEnd === 'string' && HHMM_RE.test(obj.bedtimeEnd.trim())
      ? obj.bedtimeEnd.trim()
      : '06:30';
  const rawPin = typeof obj.unlockPin === 'string' ? obj.unlockPin.trim() : '';
  const unlockPin = UNLOCK_PIN_RE.test(rawPin) ? rawPin : '';
  const updatedAt =
    typeof obj.updatedAt === 'string' && obj.updatedAt.trim()
      ? obj.updatedAt.trim().slice(0, 40)
      : undefined;

  return {
    enabled,
    dailyLimitMinutes,
    bedtimeEnabled,
    bedtimeStart,
    bedtimeEnd,
    ...(unlockPin ? { unlockPin } : {}),
    ...(updatedAt ? { updatedAt } : {})
  };
}

export function normalizeChineseEssayDrafts(raw: unknown): ChineseEssayDraft[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  const byId = new Map<string, ChineseEssayDraft>();
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const obj = entry as Record<string, unknown>;
    const rawId = typeof obj.id === 'string' ? obj.id.trim().slice(0, 48) : '';
    const rawTopicId = typeof obj.topicId === 'string' ? obj.topicId.trim().slice(0, 48) : '';
    const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, 80) : '';
    const updatedAt =
      typeof obj.updatedAt === 'string' && obj.updatedAt.trim()
        ? obj.updatedAt.trim().slice(0, 40)
        : '';
    if (
      !rawId ||
      UNSAFE_IMITATION_KEYS.has(rawId) ||
      !rawTopicId ||
      UNSAFE_IMITATION_KEYS.has(rawTopicId) ||
      !title ||
      !updatedAt
    ) {
      continue;
    }

    const outline: string[] = [];
    if (Array.isArray(obj.outline)) {
      for (const item of obj.outline) {
        if (outline.length >= 8) break;
        if (typeof item !== 'string') continue;
        outline.push(item.trim().slice(0, 200));
      }
    }

    const draftText = typeof obj.draftText === 'string' ? obj.draftText.slice(0, 2000) : '';

    const quotedSentences: string[] = [];
    if (Array.isArray(obj.quotedSentences)) {
      const seenQ = new Set<string>();
      for (const item of obj.quotedSentences) {
        if (quotedSentences.length >= 6) break;
        if (typeof item !== 'string') continue;
        const cleanQ = item.trim().slice(0, 200);
        if (!cleanQ || seenQ.has(cleanQ)) continue;
        seenQ.add(cleanQ);
        quotedSentences.push(cleanQ);
      }
    }

    const cleanDraft: ChineseEssayDraft = {
      id: rawId,
      topicId: rawTopicId,
      title,
      outline,
      draftText,
      ...(quotedSentences.length > 0 ? { quotedSentences } : {}),
      updatedAt
    };

    const existing = byId.get(rawId);
    if (!existing || cleanDraft.updatedAt >= existing.updatedAt) {
      byId.set(rawId, cleanDraft);
    }
  }
  if (byId.size === 0) return undefined;
  return [...byId.values()]
    .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0))
    .slice(0, MAX_CHINESE_ESSAY_DRAFTS);
}

function parseMockExamGrade(raw: unknown): GradeLevel | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return clampPortalGrade(raw);
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const parsedNum = Number(trimmed);
    if (Number.isFinite(parsedNum) && parsedNum > 0) {
      return clampPortalGrade(parsedNum);
    }
    if (trimmed.includes('6') || trimmed.includes('六')) return 6;
    if (trimmed.includes('5') || trimmed.includes('五')) return 5;
    if (trimmed.includes('4') || trimmed.includes('四')) return 4;
  }
  return null;
}

function parseMockExamTerm(raw: unknown): MathMockExamTerm | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;
  if (trimmed === 'final' || trimmed.includes('期末')) return 'final';
  if (trimmed === 'midterm' || trimmed.includes('期中')) return 'midterm';
  return 'midterm';
}

export function normalizeMathMockExams(raw: unknown): MathMockExamEntry[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  const byId = new Map<string, MathMockExamEntry>();
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const obj = entry as Record<string, unknown>;
    const id = cleanImitationKey(obj.id);
    if (!id) continue;
    const grade = parseMockExamGrade(obj.grade);
    const term = parseMockExamTerm(obj.term);
    const completedAt =
      typeof obj.completedAt === 'string' && obj.completedAt.trim()
        ? obj.completedAt.trim().slice(0, 40)
        : '';
    if (
      grade === null ||
      term === null ||
      !completedAt ||
      typeof obj.score !== 'number' ||
      !Number.isFinite(obj.score) ||
      typeof obj.total !== 'number' ||
      !Number.isFinite(obj.total) ||
      typeof obj.durationSec !== 'number' ||
      !Number.isFinite(obj.durationSec)
    ) {
      continue;
    }

    const weakTags: string[] = [];
    if (Array.isArray(obj.weakTags)) {
      const seenTags = new Set<string>();
      for (const rawTag of obj.weakTags) {
        if (weakTags.length >= 20) break;
        if (typeof rawTag !== 'string') continue;
        const cleaned = rawTag.trim().slice(0, 40);
        if (!cleaned || UNSAFE_IMITATION_KEYS.has(cleaned) || seenTags.has(cleaned)) continue;
        seenTags.add(cleaned);
        weakTags.push(cleaned);
      }
    }

    const clean: MathMockExamEntry = {
      id,
      grade,
      term,
      score: clampInt(obj.score, 0, 1000),
      total: clampInt(obj.total, 1, 1000),
      durationSec: clampInt(obj.durationSec, 0, 86_400),
      completedAt,
      weakTags
    };

    const existing = byId.get(id);
    if (!existing || clean.completedAt > existing.completedAt) {
      byId.set(id, clean);
    }
  }

  if (byId.size === 0) return undefined;
  return [...byId.values()]
    .sort((a, b) =>
      a.completedAt < b.completedAt ? 1 : a.completedAt > b.completedAt ? -1 : 0
    )
    .slice(0, MAX_MATH_MOCK_EXAMS);
}

export function normalizeLanguageDrillStats(
  raw: unknown
): ChineseLanguageDrillStats | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const sessions = clampInt(obj.sessions, 0, 100_000);
  const totalQuestions = clampInt(obj.totalQuestions, 0, 1_000_000);
  const correctQuestions = Math.min(
    totalQuestions,
    clampInt(obj.correctQuestions, 0, 1_000_000)
  );
  const bestStreak = clampInt(obj.bestStreak, 0, 10_000);
  const lastDate =
    typeof obj.lastDate === 'string' ? obj.lastDate.trim().slice(0, 40) : '';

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
    lastDate
  };
}

export function normalizeMentalMathStats(raw: unknown): MentalMathStats | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const rawDaily =
    obj.daily && typeof obj.daily === 'object' && !Array.isArray(obj.daily)
      ? (obj.daily as Record<string, unknown>)
      : {};

  const validDates = Object.keys(rawDaily)
    .filter((date) => DATE_RE.test(date) && !UNSAFE_IMITATION_KEYS.has(date))
    .sort((a, b) => (a < b ? 1 : a > b ? -1 : 0))
    .slice(0, MAX_DAILY_STATS_DAYS);

  const daily: Record<string, MentalMathDayStat> = {};
  let sumDailyRounds = 0;
  let maxDailyAccuracy = 0;
  let maxDailyStreak = 0;
  for (const date of validDates) {
    const rawDay = Object.hasOwn(rawDaily, date) ? rawDaily[date] : undefined;
    if (!rawDay || typeof rawDay !== 'object' || Array.isArray(rawDay)) continue;
    const d = rawDay as Record<string, unknown>;
    const cleanDay: MentalMathDayStat = {
      rounds: clampInt(d.rounds, 0, 200),
      bestAccuracy: clampInt(d.bestAccuracy, 0, 100),
      bestStreak: clampInt(d.bestStreak, 0, 100),
      totalCorrect: clampInt(d.totalCorrect, 0, 20_000),
      totalQuestions: clampInt(d.totalQuestions, 0, 20_000)
    };
    daily[date] = cleanDay;
    sumDailyRounds += cleanDay.rounds;
    maxDailyAccuracy = Math.max(maxDailyAccuracy, cleanDay.bestAccuracy);
    maxDailyStreak = Math.max(maxDailyStreak, cleanDay.bestStreak);
  }

  const totalRounds = clampInt(
    Math.max(clampInt(obj.totalRounds, 0, 100_000), sumDailyRounds),
    0,
    100_000
  );
  const bestAccuracy = clampInt(
    Math.max(clampInt(obj.bestAccuracy, 0, 100), maxDailyAccuracy),
    0,
    100
  );
  const bestStreak = clampInt(
    Math.max(clampInt(obj.bestStreak, 0, 100), maxDailyStreak),
    0,
    100
  );
  const bestSeconds =
    typeof obj.bestSeconds === 'number' &&
    Number.isFinite(obj.bestSeconds) &&
    Math.trunc(obj.bestSeconds) >= 1
      ? clampInt(obj.bestSeconds, 1, 3600)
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
    daily
  };
}

export function normalizeFocusStats(raw: unknown): FocusStats | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const rawDaily =
    obj.daily && typeof obj.daily === 'object' && !Array.isArray(obj.daily)
      ? (obj.daily as Record<string, unknown>)
      : {};

  const validDates = Object.keys(rawDaily)
    .filter((date) => DATE_RE.test(date) && !UNSAFE_IMITATION_KEYS.has(date))
    .sort((a, b) => (a < b ? 1 : a > b ? -1 : 0))
    .slice(0, MAX_DAILY_STATS_DAYS);

  const daily: Record<string, FocusDayStat> = {};
  let sumDailySessions = 0;
  let sumDailyMinutes = 0;
  for (const date of validDates) {
    const rawDay = Object.hasOwn(rawDaily, date) ? rawDaily[date] : undefined;
    if (!rawDay || typeof rawDay !== 'object' || Array.isArray(rawDay)) continue;
    const d = rawDay as Record<string, unknown>;
    const cleanDay: FocusDayStat = {
      sessions: clampInt(d.sessions, 0, 99),
      minutes: clampInt(d.minutes, 0, 1440)
    };
    daily[date] = cleanDay;
    sumDailySessions += cleanDay.sessions;
    sumDailyMinutes += cleanDay.minutes;
  }

  const totalSessions = clampInt(
    Math.max(clampInt(obj.totalSessions, 0, 100_000), sumDailySessions),
    0,
    100_000
  );
  const totalMinutes = clampInt(
    Math.max(clampInt(obj.totalMinutes, 0, 1_000_000), sumDailyMinutes),
    0,
    1_000_000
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
    daily
  };
}

const VALID_CURRICULUM_LEVEL_IDS = new Set<string>(
  CURRICULUM_CATALOG.map((item) => item.id)
);

export interface ActiveCurriculumMistakeItem {
  levelId: string;
  count: number;
  lastWrongAt: number;
  entry: CurriculumMistakeEntry;
  catalog: CurriculumCatalogEntry;
}

/**
 * 规整同步数学首答错题映射：过滤危险键与非法 levelId，最多保留 120 条；无有效条目时返回 undefined。
 */
export function normalizeCurriculumMistakes(
  raw: unknown
): Record<string, CurriculumMistakeEntry> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const entries: Array<[string, CurriculumMistakeEntry]> = [];
  for (const [rawKey, rawVal] of Object.entries(raw as Record<string, unknown>)) {
    const key = cleanImitationKey(rawKey);
    if (!key || !VALID_CURRICULUM_LEVEL_IDS.has(key)) continue;
    if (!rawVal || typeof rawVal !== 'object' || Array.isArray(rawVal)) continue;
    const obj = rawVal as Record<string, unknown>;
    if (
      typeof obj.count !== 'number' ||
      !Number.isFinite(obj.count) ||
      obj.count < 1 ||
      typeof obj.lastWrongAt !== 'number' ||
      !Number.isFinite(obj.lastWrongAt) ||
      obj.lastWrongAt < 0
    ) {
      continue;
    }
    entries.push([
      key,
      {
        count: Math.min(10_000, Math.max(1, Math.trunc(obj.count))),
        lastWrongAt: Math.min(
          10_000_000_000_000,
          Math.max(0, Math.trunc(obj.lastWrongAt))
        ),
        mastered: obj.mastered === true
      }
    ]);
  }
  if (entries.length === 0) return undefined;
  const limited =
    entries.length > MAX_CURRICULUM_MISTAKES
      ? entries
          .sort((a, b) => b[1].lastWrongAt - a[1].lastWrongAt)
          .slice(0, MAX_CURRICULUM_MISTAKES)
      : entries;
  const result: Record<string, CurriculumMistakeEntry> = {};
  for (const [k, v] of limited) {
    result[k] = v;
  }
  return result;
}

function cleanDictationWordList(words: readonly unknown[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of words) {
    if (out.length >= MAX_DICTATION_WORDS_PER_STORY) break;
    if (typeof raw !== 'string') continue;
    const cleaned = raw.trim().slice(0, MAX_DICTATION_WORD_LENGTH);
    if (!cleaned || seen.has(cleaned)) continue;
    seen.add(cleaned);
    out.push(cleaned);
  }
  return out;
}

/**
 * 规整语文听写易错词映射：过滤危险键，最多 40 课 × 20 词，单词 trim slice 24；无有效条目时返回 undefined。
 */
export function normalizeDictationWrongWords(
  raw: unknown
): Record<string, string[]> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const result: Record<string, string[]> = {};
  let count = 0;
  for (const [rawKey, rawVal] of Object.entries(raw as Record<string, unknown>)) {
    if (count >= MAX_DICTATION_STORY_COUNT) break;
    const key = cleanImitationKey(rawKey);
    if (!key || !Array.isArray(rawVal)) continue;
    const words = cleanDictationWordList(rawVal);
    if (words.length === 0) continue;
    result[key] = words;
    count += 1;
  }
  return count > 0 ? result : undefined;
}

function normalizeReciteEntry(raw: unknown): ChineseReciteProgress | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const rawTotal = typeof obj.total === 'number' && Number.isFinite(obj.total)
    ? Math.min(MAX_RECITE_BLANKS, Math.max(1, Math.trunc(obj.total)))
    : 0;
  if (rawTotal <= 0 || !Array.isArray(obj.mastered)) return null;
  const seen = new Set<number>();
  for (const item of obj.mastered) {
    if (typeof item !== 'number' || !Number.isFinite(item)) continue;
    const idx = Math.trunc(item);
    if (idx >= 0 && idx < rawTotal) seen.add(idx);
  }
  const mastered = [...seen].sort((a, b) => a - b);
  const rewarded = obj.rewarded === true;
  if (mastered.length === 0 && !rewarded) return null;
  const updatedAt =
    typeof obj.updatedAt === 'string' && obj.updatedAt.trim()
      ? obj.updatedAt.trim().slice(0, 40)
      : undefined;
  return {
    mastered,
    total: rawTotal,
    ...(updatedAt ? { updatedAt } : {}),
    ...(rewarded ? { rewarded: true } : {})
  };
}

/**
 * 规整背诵自评进度映射：过滤无效键、去重并升序排列已掌握索引；无有效进度时返回 undefined。
 */
export function normalizeReciteProgress(
  raw: unknown
): Record<string, ChineseReciteProgress> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const result: Record<string, ChineseReciteProgress> = {};
  let count = 0;
  for (const [rawKey, rawVal] of Object.entries(raw as Record<string, unknown>)) {
    if (count >= MAX_RECITE_PROGRESS_COUNT) break;
    const key = cleanImitationKey(rawKey);
    if (!key) continue;
    const clean = normalizeReciteEntry(rawVal);
    if (!clean) continue;
    result[key] = clean;
    count += 1;
  }
  return count > 0 ? result : undefined;
}

export function createDefaultChineseState(): ChineseReadingState {
  return {
    completedStoryIds: [],
    storyNotes: {},
    favoriteSentences: [],
    readingDates: []
  };
}

export function createDefaultState(): StarIslandState {
  return {
    version: 1,
    childName: '小星星',
    currentGrade: 4,
    totalStars: 0,
    completedLevels: {},
    guidedSessionDates: [],
    childFocusMode: false,
    teacherRoundsCompleted: 0,
    subjectLinks: { ...DEFAULT_SUBJECT_LINKS },
    chinese: createDefaultChineseState(),
    dailyPlayDates: [],
    eyeCareMode: false,
    soundEnabled: true
  };
}

export function setChildFocusMode(
  state: StarIslandState,
  enabled: boolean
): StarIslandState {
  const nextEnabled = enabled === true;
  syncChildFocusModeBroadcast(nextEnabled);
  if (state.childFocusMode === nextEnabled) {
    return state;
  }
  return {
    ...state,
    childFocusMode: nextEnabled
  };
}

export function toggleEyeCareMode(state: StarIslandState): StarIslandState {
  return {
    ...state,
    eyeCareMode: !state.eyeCareMode
  };
}

export function toggleSoundEnabled(state: StarIslandState): StarIslandState {
  return {
    ...state,
    soundEnabled: !state.soundEnabled
  };
}

function hasControlCharacters(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

export function sanitizeSubjectUrl(input: string, fallback: string): string {
  if (!input || hasControlCharacters(input)) return fallback;
  const trimmed = input.trim();
  if (!trimmed || hasControlCharacters(trimmed)) return fallback;
  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//') || trimmed.includes('\\')) {
      return fallback;
    }
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().replace(/\/$/, trimmed.endsWith('/') ? '/' : '');
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export const sanitizeHttpUrl = sanitizeSubjectUrl;

export function migrateLegacySubjectUrl(url: string, key: keyof SubjectLinks): string {
  const sanitized = sanitizeSubjectUrl(url, DEFAULT_SUBJECT_LINKS[key]);
  if (sanitized.startsWith('/')) return sanitized;
  try {
    const parsed = new URL(sanitized);
    if (parsed.hostname.toLowerCase() === LEGACY_HOSTS[key]) {
      return DEFAULT_SUBJECT_LINKS[key];
    }
  } catch {
    return DEFAULT_SUBJECT_LINKS[key];
  }
  return sanitized;
}

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function recordLevelCompletion(
  state: StarIslandState,
  levelId: string,
  stars: number,
  dateKey: string = getLocalDateKey()
): StarIslandState {
  const existing = state.completedLevels[levelId];
  const earnedNow = existing ? 0 : Math.max(0, stars);
  const nextDates = state.dailyPlayDates.includes(dateKey)
    ? state.dailyPlayDates
    : [...state.dailyPlayDates, dateKey];

  const baseCompleted: StarIslandState = {
    ...state,
    totalStars: state.totalStars + earnedNow,
    dailyPlayDates: nextDates,
    completedLevels: {
      ...state.completedLevels,
      [levelId]: {
        completedAt: existing?.completedAt ?? dateKey,
        attempts: (existing?.attempts ?? 0) + 1,
        starsEarned: existing?.starsEarned ?? earnedNow
      }
    }
  };
  return markCurriculumMistakeMastered(baseCompleted, levelId);
}

/**
 * 记录同步数学某关答错一次：递增错题次数、更新最近出错时间戳、标为待回炉（mastered: false）。
 * 仅接受 CURRICULUM_CATALOG 中合法的 levelId。
 */
export function recordCurriculumMistake(
  state: StarIslandState,
  levelId: string,
  now: number = Date.now()
): StarIslandState {
  const key = cleanImitationKey(levelId);
  if (!key || !VALID_CURRICULUM_LEVEL_IDS.has(key)) return state;
  const safeNow =
    typeof now === 'number' && Number.isFinite(now) && now >= 0
      ? Math.min(10_000_000_000_000, Math.trunc(now))
      : Date.now();
  const current = state.curriculumMistakes ?? {};
  const prev = Object.hasOwn(current, key) ? current[key] : undefined;
  const nextEntry: CurriculumMistakeEntry = {
    count: Math.min(10_000, (prev?.count ?? 0) + 1),
    lastWrongAt: Math.max(prev?.lastWrongAt ?? 0, safeNow),
    mastered: false
  };
  const nextMap = normalizeCurriculumMistakes({
    ...current,
    [key]: nextEntry
  });
  return {
    ...state,
    ...(nextMap ? { curriculumMistakes: nextMap } : {})
  };
}

/**
 * 若某同步数学关存在错题记录，将其标记为已攻克（mastered: true），保留历史错题次数供参考。
 */
export function markCurriculumMistakeMastered(
  state: StarIslandState,
  levelId: string
): StarIslandState {
  const key = cleanImitationKey(levelId);
  const current = state.curriculumMistakes;
  if (!key || !current || !Object.hasOwn(current, key)) return state;
  const existing = current[key];
  if (!existing || existing.mastered === true) return state;
  return {
    ...state,
    curriculumMistakes: {
      ...current,
      [key]: {
        ...existing,
        mastered: true
      }
    }
  };
}

/**
 * 获取当前未掌握（待回炉）的同步数学错题列表，可按年级筛选，按最近出错时间倒序排列。
 */
export function getActiveCurriculumMistakes(
  state: StarIslandState,
  grade?: GradeLevel
): ActiveCurriculumMistakeItem[] {
  const normalized = normalizeCurriculumMistakes(state.curriculumMistakes);
  if (!normalized) return [];
  const list: ActiveCurriculumMistakeItem[] = [];
  for (const [levelId, entry] of Object.entries(normalized)) {
    if (entry.mastered === true) continue;
    const catalog = findCurriculumCatalogEntry(levelId);
    if (!catalog) continue;
    if (grade !== undefined && catalog.grade !== grade) continue;
    list.push({
      levelId,
      count: entry.count,
      lastWrongAt: entry.lastWrongAt,
      entry,
      catalog
    });
  }
  return list.sort((a, b) => {
    if (b.lastWrongAt !== a.lastWrongAt) return b.lastWrongAt - a.lastWrongAt;
    if (b.count !== a.count) return b.count - a.count;
    return a.levelId < b.levelId ? -1 : a.levelId > b.levelId ? 1 : 0;
  });
}

/**
 * 设置某篇语文课文的听写易错词列表（空数组等同于清除该课易错词）。
 */
export function setChineseDictationWrongWords(
  state: StarIslandState,
  storyId: string,
  words: readonly string[]
): StarIslandState {
  const key = cleanImitationKey(storyId);
  if (!key) return state;
  const cleanedWords = cleanDictationWordList(words);
  const current = state.chinese.dictationWrongWords ?? {};
  const nextMap: Record<string, string[]> = {};
  for (const [k, v] of Object.entries(current)) {
    if (k !== key) nextMap[k] = v;
  }
  if (cleanedWords.length > 0) {
    if (
      !Object.hasOwn(current, key) &&
      Object.keys(current).length >= MAX_DICTATION_STORY_COUNT
    ) {
      return state;
    }
    nextMap[key] = cleanedWords;
  }
  const normalized = normalizeDictationWrongWords(nextMap);
  const nextChinese: ChineseReadingState = { ...state.chinese };
  if (normalized) {
    nextChinese.dictationWrongWords = normalized;
  } else {
    delete nextChinese.dictationWrongWords;
  }
  return {
    ...state,
    chinese: nextChinese
  };
}

/**
 * 将某个词语加入或移出某篇课文的听写易错词列表。
 */
export function toggleChineseDictationWrongWord(
  state: StarIslandState,
  storyId: string,
  word: string,
  isWrong: boolean
): StarIslandState {
  const key = cleanImitationKey(storyId);
  const cleanWord = typeof word === 'string' ? word.trim().slice(0, MAX_DICTATION_WORD_LENGTH) : '';
  if (!key || !cleanWord) return state;
  const dictationMap = state.chinese.dictationWrongWords;
  const currentList =
    dictationMap &&
    Object.hasOwn(dictationMap, key) &&
    Array.isArray(dictationMap[key])
      ? dictationMap[key]!
      : [];
  const exists = currentList.includes(cleanWord);
  if (isWrong && exists) return state;
  if (!isWrong && !exists) return state;
  const nextList = isWrong
    ? [...currentList, cleanWord]
    : currentList.filter((item) => item !== cleanWord);
  return setChineseDictationWrongWords(state, key, nextList);
}

export function recordTeacherRound(
  state: StarIslandState,
  dateKey: string = getLocalDateKey()
): StarIslandState {
  const nextDates = state.dailyPlayDates.includes(dateKey)
    ? state.dailyPlayDates
    : [...state.dailyPlayDates, dateKey];

  return {
    ...state,
    teacherRoundsCompleted: state.teacherRoundsCompleted + 1,
    totalStars: state.totalStars + 3,
    dailyPlayDates: nextDates
  };
}

export function recordChineseStoryNote(
  state: StarIslandState,
  storyId: string,
  note: string,
  dateKey: string = getLocalDateKey()
): StarIslandState {
  const cleanedId = storyId.trim();
  const cleanedNote = note.trim().slice(0, 800);
  if (!cleanedId || !cleanedNote) return state;

  const alreadyCompleted = state.chinese.completedStoryIds.includes(cleanedId);
  const earnedNow = alreadyCompleted ? 0 : 3;
  const nextCompleted = alreadyCompleted
    ? state.chinese.completedStoryIds
    : [...state.chinese.completedStoryIds, cleanedId];
  const nextReadingDates = state.chinese.readingDates.includes(dateKey)
    ? state.chinese.readingDates
    : [...state.chinese.readingDates, dateKey];
  const nextDailyDates = state.dailyPlayDates.includes(dateKey)
    ? state.dailyPlayDates
    : [...state.dailyPlayDates, dateKey];

  return {
    ...state,
    totalStars: state.totalStars + earnedNow,
    dailyPlayDates: nextDailyDates,
    chinese: {
      ...state.chinese,
      completedStoryIds: nextCompleted,
      storyNotes: {
        ...state.chinese.storyNotes,
        [cleanedId]: cleanedNote
      },
      readingDates: nextReadingDates
    }
  };
}

export function toggleFavoriteSentence(state: StarIslandState, title: string): StarIslandState {
  const cleaned = title.trim();
  if (!cleaned) return state;
  const exists = state.chinese.favoriteSentences.includes(cleaned);
  const nextFavorites = exists
    ? state.chinese.favoriteSentences.filter((item) => item !== cleaned)
    : [...state.chinese.favoriteSentences, cleaned];

  return {
    ...state,
    chinese: {
      ...state.chinese,
      favoriteSentences: nextFavorites
    }
  };
}

/**
 * 保存（或覆盖）孩子对某条金句的微仿写；空白内容等同于删除。
 */
export function saveSentenceImitation(
  state: StarIslandState,
  title: string,
  text: string
): StarIslandState {
  const key = cleanImitationKey(title);
  if (!key) return state;
  const cleaned = text.trim().slice(0, MAX_SENTENCE_IMITATION_LENGTH);
  if (!cleaned) return removeSentenceImitation(state, title);
  const current = state.chinese.sentenceImitations ?? {};
  if (current[key] === cleaned) return state;
  if (!(key in current) && Object.keys(current).length >= MAX_SENTENCE_IMITATION_COUNT) {
    return state;
  }
  return {
    ...state,
    chinese: {
      ...state.chinese,
      sentenceImitations: { ...current, [key]: cleaned }
    }
  };
}

/**
 * 删除某条金句的微仿写；清空后不再保留空的 sentenceImitations 字段。
 */
export function removeSentenceImitation(
  state: StarIslandState,
  title: string
): StarIslandState {
  const key = cleanImitationKey(title);
  const current = state.chinese.sentenceImitations;
  if (!key || !current || !(key in current)) return state;
  const rest: Record<string, string> = {};
  for (const [k, v] of Object.entries(current)) {
    if (k !== key) rest[k] = v;
  }
  const nextChinese: ChineseReadingState = { ...state.chinese };
  if (Object.keys(rest).length > 0) {
    nextChinese.sentenceImitations = rest;
  } else {
    delete nextChinese.sentenceImitations;
  }
  return { ...state, chinese: nextChinese };
}

/**
 * 记录某篇语文古诗/小古文背诵挖空的单句自评结果（记住了 / 再想想）。
 * - 全部挖空首次全部掌握时，奖励 +2 颗星星，并计入今日阅读与活跃日期。
 * - 若所有挖空都被重置为未掌握，则移除该篇条目（与云端 schema 保持一致）。
 */
export function recordChineseReciteBlank(
  state: StarIslandState,
  storyId: string,
  blankIndex: number,
  totalBlanks: number,
  mastered: boolean,
  dateKey: string = getLocalDateKey()
): StarIslandState {
  const key = cleanImitationKey(storyId);
  if (!key || !Number.isFinite(totalBlanks) || !Number.isFinite(blankIndex)) {
    return state;
  }
  const safeTotal = Math.min(MAX_RECITE_BLANKS, Math.max(1, Math.trunc(totalBlanks)));
  const safeIndex = Math.trunc(blankIndex);
  if (safeIndex < 0 || safeIndex >= safeTotal) {
    return state;
  }

  const currentMap = state.chinese.reciteProgress ?? {};
  const prevEntry = Object.hasOwn(currentMap, key) ? currentMap[key] : undefined;
  const prevMasteredSet = new Set(
    (prevEntry?.mastered ?? []).filter(
      (idx) => Number.isFinite(idx) && idx >= 0 && idx < safeTotal
    )
  );
  const alreadyRewarded = Boolean(prevEntry?.rewarded) || prevMasteredSet.size >= safeTotal;

  const nextMasteredSet = new Set(prevMasteredSet);
  if (mastered) {
    nextMasteredSet.add(safeIndex);
  } else {
    nextMasteredSet.delete(safeIndex);
  }
  const nextMastered = [...nextMasteredSet].sort((a, b) => a - b);

  const nowAllMastered = nextMastered.length >= safeTotal;
  const starsEarned = nowAllMastered && !alreadyRewarded ? 2 : 0;
  const nextRewarded = alreadyRewarded || starsEarned > 0;

  const nextMap: Record<string, ChineseReciteProgress> = {};
  for (const [k, v] of Object.entries(currentMap)) {
    if (k !== key) nextMap[k] = v;
  }
  if (nextMastered.length > 0 || nextRewarded) {
    if (
      !Object.hasOwn(currentMap, key) &&
      Object.keys(currentMap).length >= MAX_RECITE_PROGRESS_COUNT
    ) {
      return state;
    }
    nextMap[key] = {
      mastered: nextMastered,
      total: safeTotal,
      updatedAt: dateKey.trim().slice(0, 40) || getLocalDateKey(),
      ...(nextRewarded ? { rewarded: true } : {})
    };
  }

  const nextChinese: ChineseReadingState = {
    ...state.chinese,
    readingDates:
      mastered && !state.chinese.readingDates.includes(dateKey)
        ? [...state.chinese.readingDates, dateKey]
        : state.chinese.readingDates
  };
  if (Object.keys(nextMap).length > 0) {
    nextChinese.reciteProgress = nextMap;
  } else {
    delete nextChinese.reciteProgress;
  }

  const nextDailyDates =
    mastered && !state.dailyPlayDates.includes(dateKey)
      ? [...state.dailyPlayDates, dateKey]
      : state.dailyPlayDates;

  return {
    ...state,
    totalStars: state.totalStars + starsEarned,
    dailyPlayDates: nextDailyDates,
    chinese: nextChinese
  };
}

/**
 * 记录一轮每日口算热身营战绩到云同步结构 mentalMath（同时计入每日活跃日期）。
 */
export function recordMentalMathRound(
  state: StarIslandState,
  stats: {
    date: string;
    accuracy: number;
    streak: number;
    correct: number;
    total: number;
    seconds: number;
  }
): StarIslandState {
  const dateKey =
    typeof stats.date === 'string' && DATE_RE.test(stats.date.trim())
      ? stats.date.trim()
      : getLocalDateKey();
  const accuracy = clampInt(stats.accuracy, 0, 100);
  const streak = clampInt(stats.streak, 0, 100);
  const correct = clampInt(stats.correct, 0, 20_000);
  const total = clampInt(stats.total, 0, 20_000);
  const safeSeconds =
    typeof stats.seconds === 'number' && Number.isFinite(stats.seconds) && stats.seconds > 0
      ? clampInt(Math.max(1, Math.round(stats.seconds)), 1, 3600)
      : undefined;

  const prev = normalizeMentalMathStats(state.mentalMath);
  const prevDaily = prev?.daily ?? {};
  const prevDay = Object.hasOwn(prevDaily, dateKey) ? prevDaily[dateKey] : undefined;

  const nextDay: MentalMathDayStat = {
    rounds: clampInt((prevDay?.rounds ?? 0) + 1, 0, 200),
    bestAccuracy: Math.max(prevDay?.bestAccuracy ?? 0, accuracy),
    bestStreak: Math.max(prevDay?.bestStreak ?? 0, streak),
    totalCorrect: clampInt((prevDay?.totalCorrect ?? 0) + correct, 0, 20_000),
    totalQuestions: clampInt((prevDay?.totalQuestions ?? 0) + total, 0, 20_000)
  };

  const mergedDaily: Record<string, MentalMathDayStat> = {
    ...prevDaily,
    [dateKey]: nextDay
  };

  // 仅当正确率达标（>= 60%）时刷新历史最快用时，避免胡乱提交刷出虚假最快记录
  const nextBestSeconds =
    accuracy >= 60 && safeSeconds !== undefined
      ? prev?.bestSeconds !== undefined
        ? Math.min(prev.bestSeconds, safeSeconds)
        : safeSeconds
      : prev?.bestSeconds;

  const nextMentalMath = normalizeMentalMathStats({
    totalRounds: clampInt((prev?.totalRounds ?? 0) + 1, 0, 100_000),
    bestAccuracy: Math.max(prev?.bestAccuracy ?? 0, accuracy),
    bestStreak: Math.max(prev?.bestStreak ?? 0, streak),
    ...(nextBestSeconds !== undefined ? { bestSeconds: nextBestSeconds } : {}),
    daily: mergedDaily
  });

  const nextDailyDates = state.dailyPlayDates.includes(dateKey)
    ? state.dailyPlayDates
    : [...state.dailyPlayDates, dateKey];

  return {
    ...state,
    dailyPlayDates: nextDailyDates,
    ...(nextMentalMath ? { mentalMath: nextMentalMath } : {})
  };
}

/**
 * 将护眼专注钟当日快照同步到云端 focusStats（幂等取较大值，无新增不触发脏写）。
 */
export function recordFocusDailySnapshot(
  state: StarIslandState,
  snap: { date: string; sessions: number; minutes: number }
): StarIslandState {
  const sessions = clampInt(snap.sessions, 0, 99);
  const minutes = clampInt(snap.minutes, 0, 1440);
  if (sessions <= 0 && minutes <= 0) return state;

  const dateKey =
    typeof snap.date === 'string' && DATE_RE.test(snap.date.trim())
      ? snap.date.trim()
      : getLocalDateKey();

  const prev = normalizeFocusStats(state.focusStats);
  const prevDaily = prev?.daily ?? {};
  const prevDay = Object.hasOwn(prevDaily, dateKey) ? prevDaily[dateKey] : undefined;
  const nextSessions = Math.max(prevDay?.sessions ?? 0, sessions);
  const nextMinutes = Math.max(prevDay?.minutes ?? 0, minutes);

  if (prevDay && nextSessions === prevDay.sessions && nextMinutes === prevDay.minutes) {
    return state;
  }

  const deltaSessions = nextSessions - (prevDay?.sessions ?? 0);
  const deltaMinutes = nextMinutes - (prevDay?.minutes ?? 0);

  const nextFocusStats = normalizeFocusStats({
    totalSessions: clampInt((prev?.totalSessions ?? 0) + deltaSessions, 0, 100_000),
    totalMinutes: clampInt((prev?.totalMinutes ?? 0) + deltaMinutes, 0, 1_000_000),
    daily: {
      ...prevDaily,
      [dateKey]: {
        sessions: nextSessions,
        minutes: nextMinutes
      }
    }
  });

  if (!nextFocusStats) return state;
  return {
    ...state,
    focusStats: nextFocusStats
  };
}

/**
 * 新建或更新家长自定义学校听写词表（最多 20 组，每组 1..40 词，每词 1..24 字）。
 */
export function saveCustomDictationList(
  state: StarIslandState,
  list: { id?: string; title: string; words: string[]; createdAt?: string }
): StarIslandState {
  const title =
    typeof list.title === 'string'
      ? list.title.trim().slice(0, MAX_CUSTOM_DICTATION_TITLE_LENGTH)
      : '';
  const seenWords = new Set<string>();
  const words: string[] = [];
  if (Array.isArray(list.words)) {
    for (const rawWord of list.words) {
      if (words.length >= MAX_CUSTOM_DICTATION_WORDS) break;
      if (typeof rawWord !== 'string') continue;
      const cleaned = rawWord.trim().slice(0, MAX_DICTATION_WORD_LENGTH);
      if (!cleaned || seenWords.has(cleaned)) continue;
      seenWords.add(cleaned);
      words.push(cleaned);
    }
  }
  if (!title || words.length === 0) return state;

  const existingLists = normalizeCustomDictationLists(state.chinese.customDictationLists) ?? [];
  const rawId = typeof list.id === 'string' ? list.id.trim().slice(0, 48) : '';
  const safeProvidedId = rawId && !UNSAFE_IMITATION_KEYS.has(rawId) ? rawId : '';
  const existingIdx = safeProvidedId
    ? existingLists.findIndex((item) => item.id === safeProvidedId)
    : -1;

  let nextLists: CustomDictationList[];
  if (existingIdx >= 0) {
    const prevItem = existingLists[existingIdx]!;
    const updated: CustomDictationList = {
      id: prevItem.id,
      title,
      words,
      createdAt:
        typeof list.createdAt === 'string' && list.createdAt.trim()
          ? list.createdAt.trim().slice(0, 40)
          : prevItem.createdAt
    };
    nextLists = existingLists.map((item, idx) => (idx === existingIdx ? updated : item));
  } else {
    if (existingLists.length >= MAX_CUSTOM_DICTATION_LISTS) {
      return state;
    }
    const generatedId =
      safeProvidedId ||
      `cdl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const createdAt =
      typeof list.createdAt === 'string' && list.createdAt.trim()
        ? list.createdAt.trim().slice(0, 40)
        : getLocalDateKey();
    nextLists = [{ id: generatedId.slice(0, 48), title, words, createdAt }, ...existingLists];
  }

  return {
    ...state,
    chinese: {
      ...state.chinese,
      customDictationLists: nextLists
    }
  };
}

/**
 * 删除指定 ID 的家长自定义听写词表；清空后不留空数组字段。
 */
export function deleteCustomDictationList(
  state: StarIslandState,
  id: string
): StarIslandState {
  const cleanId = typeof id === 'string' ? id.trim() : '';
  const existingLists = state.chinese.customDictationLists;
  if (!cleanId || !existingLists || existingLists.length === 0) return state;
  const remaining = existingLists.filter((item) => item.id !== cleanId);
  if (remaining.length === existingLists.length) return state;

  const nextChinese: ChineseReadingState = { ...state.chinese };
  if (remaining.length > 0) {
    nextChinese.customDictationLists = remaining;
  } else {
    delete nextChinese.customDictationLists;
  }
  return {
    ...state,
    chinese: nextChinese
  };
}

/**
 * 将古诗/小古文闯关题目 ID 标记为已掌握（幂等、最多 100 个，首次掌握时计入今日阅读与活跃日期并可选发星）。
 */
export function markPoetryMastered(
  state: StarIslandState,
  id: string,
  dateKey: string = getLocalDateKey(),
  rewardStars = 0
): StarIslandState {
  const key = cleanImitationKey(id);
  if (!key) return state;
  const existing = normalizePoetryMasteredIds(state.chinese.poetryMasteredIds) ?? [];
  const alreadyMastered = existing.includes(key);
  const safeDate = DATE_RE.test(dateKey.trim()) ? dateKey.trim() : getLocalDateKey();

  if (alreadyMastered) {
    // 已掌握过仍记录今日语文活跃日期（若当日尚未打卡），绝不重复发星
    const hasReadDate = state.chinese.readingDates.includes(safeDate);
    const hasDailyDate = state.dailyPlayDates.includes(safeDate);
    if (hasReadDate && hasDailyDate) return state;
    return {
      ...state,
      dailyPlayDates: hasDailyDate ? state.dailyPlayDates : [...state.dailyPlayDates, safeDate],
      chinese: {
        ...state.chinese,
        readingDates: hasReadDate
          ? state.chinese.readingDates
          : [...state.chinese.readingDates, safeDate]
      }
    };
  }

  if (existing.length >= MAX_POETRY_MASTERED_IDS) return state;
  const safeStars = clampInt(rewardStars, 0, 10);
  const nextReadingDates = state.chinese.readingDates.includes(safeDate)
    ? state.chinese.readingDates
    : [...state.chinese.readingDates, safeDate];
  const nextDailyDates = state.dailyPlayDates.includes(safeDate)
    ? state.dailyPlayDates
    : [...state.dailyPlayDates, safeDate];

  return {
    ...state,
    totalStars: state.totalStars + safeStars,
    dailyPlayDates: nextDailyDates,
    chinese: {
      ...state.chinese,
      readingDates: nextReadingDates,
      poetryMasteredIds: [...existing, key]
    }
  };
}

/**
 * 记录一次 20 分钟数学期中/期末模拟小测：
 * - 写入 mathMockExams（按 id 去重，保留最近 40 条）；
 * - 将 wrongLevelIds 逐条回流至 curriculumMistakes 同步数学错题本；
 * - 计入 dailyPlayDates；
 * - 首次提交该场次按成绩奖励星星（90%+ 奖 3 星，60%+ 奖 2 星，未及格也奖 1 鼓励星）。
 */
export function recordMathMockExam(
  state: StarIslandState,
  record: MathMockExamEntry,
  wrongLevelIds: readonly string[] = [],
  dateKey: string = getLocalDateKey(),
  now: number = Date.now()
): StarIslandState {
  const normalizedList = normalizeMathMockExams([record]);
  const cleanRecord = normalizedList?.[0];
  if (!cleanRecord) return state;

  const existingExams = normalizeMathMockExams(state.mathMockExams) ?? [];
  const alreadyRecorded = existingExams.some((item) => item.id === cleanRecord.id);
  const mergedExams = normalizeMathMockExams([cleanRecord, ...existingExams]);

  const ratioPct =
    cleanRecord.total > 0 ? (cleanRecord.score / cleanRecord.total) * 100 : 0;
  const starsEarned = alreadyRecorded
    ? 0
    : ratioPct >= 90
      ? 3
      : ratioPct >= 60
        ? 2
        : 1;

  const safeDate = DATE_RE.test(dateKey.trim()) ? dateKey.trim() : getLocalDateKey();
  const nextDailyDates = state.dailyPlayDates.includes(safeDate)
    ? state.dailyPlayDates
    : [...state.dailyPlayDates, safeDate];

  let nextState: StarIslandState = {
    ...state,
    totalStars: state.totalStars + starsEarned,
    dailyPlayDates: nextDailyDates,
    ...(mergedExams ? { mathMockExams: mergedExams } : {})
  };

  for (const rawId of wrongLevelIds) {
    if (typeof rawId === 'string' && rawId.trim()) {
      nextState = recordCurriculumMistake(nextState, rawId, now);
    }
  }

  return nextState;
}

/**
 * 将小学科学百科图卡标记为已探索掌握（去重最多 120 张，记录 dailyPlayDates，首通 +1 星）。
 */
export function markScienceCardMastered(
  state: StarIslandState,
  cardId: string,
  dateKey: string = getLocalDateKey()
): StarIslandState {
  const key = cleanImitationKey(cardId);
  if (!key) return state;
  const existing = normalizeScienceCardIds(state.scienceCardIds) ?? [];
  const safeDate = DATE_RE.test(dateKey.trim()) ? dateKey.trim() : getLocalDateKey();
  const hasDailyDate = state.dailyPlayDates.includes(safeDate);

  if (existing.includes(key)) {
    if (hasDailyDate) return state;
    return {
      ...state,
      dailyPlayDates: [...state.dailyPlayDates, safeDate]
    };
  }

  if (existing.length >= MAX_SCIENCE_CARD_IDS) return state;

  return {
    ...state,
    totalStars: state.totalStars + 1,
    dailyPlayDates: hasDailyDate ? state.dailyPlayDates : [...state.dailyPlayDates, safeDate],
    scienceCardIds: [...existing, key]
  };
}

/**
 * 将语文阅读理解 6 大答题支架短文标记为已掌握（去重最多 120 篇，记录 readingDates 与 dailyPlayDates，首通 +2 星）。
 */
export function markChineseReadingCoachCompleted(
  state: StarIslandState,
  passageId: string,
  dateKey: string = getLocalDateKey()
): StarIslandState {
  const key = cleanImitationKey(passageId);
  if (!key) return state;
  const existing = normalizeReadingCoachIds(state.chinese.readingCoachIds) ?? [];
  const safeDate = DATE_RE.test(dateKey.trim()) ? dateKey.trim() : getLocalDateKey();
  const hasReadDate = state.chinese.readingDates.includes(safeDate);
  const hasDailyDate = state.dailyPlayDates.includes(safeDate);

  if (existing.includes(key)) {
    if (hasReadDate && hasDailyDate) return state;
    return {
      ...state,
      dailyPlayDates: hasDailyDate ? state.dailyPlayDates : [...state.dailyPlayDates, safeDate],
      chinese: {
        ...state.chinese,
        readingDates: hasReadDate
          ? state.chinese.readingDates
          : [...state.chinese.readingDates, safeDate]
      }
    };
  }

  if (existing.length >= MAX_READING_COACH_IDS) return state;

  return {
    ...state,
    totalStars: state.totalStars + 2,
    dailyPlayDates: hasDailyDate ? state.dailyPlayDates : [...state.dailyPlayDates, safeDate],
    chinese: {
      ...state.chinese,
      readingDates: hasReadDate
        ? state.chinese.readingDates
        : [...state.chinese.readingDates, safeDate],
      readingCoachIds: [...existing, key]
    }
  };
}

/**
 * 累加一次语文基础 3 分钟快练（成语/病句/关联词/标点）战绩：
 * - 更新 chinese.languageDrillStats；
 * - 计入 chinese.readingDates 与 dailyPlayDates；
 * - 奖励星星：每轮 +1 星，正确率 >= 80% 奖励 +2 星。
 */
export function recordChineseLanguageDrillSession(
  state: StarIslandState,
  payload: {
    total: number;
    correct: number;
    bestStreak: number;
    date?: string;
  }
): StarIslandState {
  const safeTotal = clampInt(payload.total, 0, 1000);
  if (safeTotal <= 0) return state;
  const safeCorrect = clampInt(payload.correct, 0, safeTotal);
  const safeBestStreak = clampInt(payload.bestStreak, 0, 10_000);
  const safeDate =
    typeof payload.date === 'string' && DATE_RE.test(payload.date.trim())
      ? payload.date.trim()
      : getLocalDateKey();

  const prev = normalizeLanguageDrillStats(state.chinese.languageDrillStats);
  const nextLastDate =
    prev?.lastDate && prev.lastDate > safeDate ? prev.lastDate : safeDate;

  const nextStats: ChineseLanguageDrillStats = {
    sessions: clampInt((prev?.sessions ?? 0) + 1, 0, 100_000),
    totalQuestions: clampInt((prev?.totalQuestions ?? 0) + safeTotal, 0, 1_000_000),
    correctQuestions: clampInt((prev?.correctQuestions ?? 0) + safeCorrect, 0, 1_000_000),
    bestStreak: clampInt(Math.max(prev?.bestStreak ?? 0, safeBestStreak), 0, 10_000),
    lastDate: nextLastDate
  };

  const starsEarned = safeCorrect / safeTotal >= 0.8 ? 2 : 1;
  const hasReadDate = state.chinese.readingDates.includes(safeDate);
  const hasDailyDate = state.dailyPlayDates.includes(safeDate);

  return {
    ...state,
    totalStars: state.totalStars + starsEarned,
    dailyPlayDates: hasDailyDate ? state.dailyPlayDates : [...state.dailyPlayDates, safeDate],
    chinese: {
      ...state.chinese,
      readingDates: hasReadDate
        ? state.chinese.readingDates
        : [...state.chinese.readingDates, safeDate],
      languageDrillStats: nextStats
    }
  };
}

/**
 * 更新家长每周陪学任务单配置（自动归一化并与云端 schema 对齐）。
 */
export function updateWeeklyPlan(
  state: StarIslandState,
  plan: WeeklyPlanConfig
): StarIslandState {
  const merged = normalizeWeeklyPlan({
    ...plan,
    completedByDate: plan.completedByDate ?? state.weeklyPlan?.completedByDate,
    updatedAt: plan.updatedAt || new Date().toISOString()
  });
  if (!merged) return state;
  return {
    ...state,
    weeklyPlan: merged
  };
}

/**
 * 切换某日期下指定陪学任务码的打卡完成状态。
 */
export function toggleWeeklyPlanTaskDone(
  state: StarIslandState,
  dateKey: string,
  taskCode: string
): StarIslandState {
  const safeDate =
    typeof dateKey === 'string' && DATE_RE.test(dateKey.trim())
      ? dateKey.trim()
      : getLocalDateKey();
  const cleanCode = typeof taskCode === 'string' ? taskCode.trim().slice(0, 32) : '';
  if (!cleanCode || UNSAFE_IMITATION_KEYS.has(cleanCode)) return state;

  const basePlan: WeeklyPlanConfig = normalizeWeeklyPlan(state.weeklyPlan) ?? {
    enabled: false,
    templateId: 'custom',
    days: {}
  };
  const prevByDate = basePlan.completedByDate ?? {};
  const prevList = Object.hasOwn(prevByDate, safeDate) ? prevByDate[safeDate] ?? [] : [];
  const exists = prevList.includes(cleanCode);
  const nextList = exists
    ? prevList.filter((item) => item !== cleanCode)
    : [...prevList, cleanCode].slice(0, MAX_WEEKLY_PLAN_COMPLETED_PER_DAY);

  const nextByDate: Record<string, string[]> = {};
  for (const [k, v] of Object.entries(prevByDate)) {
    if (k !== safeDate && v.length > 0) {
      nextByDate[k] = [...v];
    }
  }
  if (nextList.length > 0) {
    nextByDate[safeDate] = nextList;
  }

  const normalized = normalizeWeeklyPlan({
    ...basePlan,
    completedByDate: nextByDate,
    updatedAt: new Date().toISOString()
  });
  if (!normalized) return state;

  return {
    ...state,
    weeklyPlan: normalized
  };
}

/**
 * 幂等地将某日期下指定陪学任务码标记为已完成（绝不反选；若已完成则返回原 state 引用，零冗余脏写）。
 */
export function markWeeklyPlanTaskDoneIdempotent(
  state: StarIslandState,
  dateKey: string,
  taskCode: string
): StarIslandState {
  const safeDate =
    typeof dateKey === 'string' && DATE_RE.test(dateKey.trim())
      ? dateKey.trim()
      : getLocalDateKey();
  const cleanCode = typeof taskCode === 'string' ? taskCode.trim().slice(0, 32) : '';
  if (!cleanCode || UNSAFE_IMITATION_KEYS.has(cleanCode)) return state;

  const basePlan: WeeklyPlanConfig | undefined = normalizeWeeklyPlan(state.weeklyPlan);
  if (!basePlan) return state;
  const prevByDate = basePlan.completedByDate ?? {};
  const prevList = Object.hasOwn(prevByDate, safeDate) ? prevByDate[safeDate] ?? [] : [];
  if (prevList.includes(cleanCode)) {
    return state;
  }
  if (prevList.length >= MAX_WEEKLY_PLAN_COMPLETED_PER_DAY) {
    return state;
  }
  return toggleWeeklyPlanTaskDone(state, safeDate, cleanCode);
}

/**
 * 解锁羊驼装扮小屋物品：仅递增 spentStars，绝不扣减 totalStars！
 * 若可用余额不足或已解锁，安全返回原状态。
 */
export function unlockAlpacaRoomItem(
  state: StarIslandState,
  itemId: string,
  cost: number
): StarIslandState {
  const cleanId = typeof itemId === 'string' ? itemId.trim().slice(0, 40) : '';
  if (!cleanId || UNSAFE_IMITATION_KEYS.has(cleanId)) return state;
  const safeCost = clampInt(cost, 0, 100_000);

  const prevRoom: AlpacaRoomState = normalizeAlpacaRoom(state.alpacaRoom) ?? {
    unlockedIds: [DEFAULT_ALPACA_BACKDROP_ID],
    equipped: { backdrop: DEFAULT_ALPACA_BACKDROP_ID },
    spentStars: 0
  };
  if (prevRoom.unlockedIds.includes(cleanId)) return state;
  if (prevRoom.unlockedIds.length >= MAX_ALPACA_ROOM_ITEMS) return state;

  const available = Math.max(0, Math.trunc(state.totalStars || 0) - prevRoom.spentStars);
  if (safeCost > 0 && available < safeCost) {
    return state;
  }

  const nextSpent = Math.min(100_000, prevRoom.spentStars + safeCost);
  const nextUnlocked = [...prevRoom.unlockedIds, cleanId];

  return {
    ...state,
    alpacaRoom: {
      unlockedIds: nextUnlocked,
      equipped: { ...prevRoom.equipped },
      spentStars: nextSpent
    }
  };
}

/**
 * 穿戴或卸下羊驼装扮小屋物品（itemId 为空字符串表示卸下，背景槽位卸下时回退默认薄荷书房）。
 */
export function equipAlpacaRoomItem(
  state: StarIslandState,
  slot: keyof AlpacaRoomEquipped,
  itemId: string
): StarIslandState {
  if (!VALID_ALPACA_SLOTS.includes(slot)) return state;
  const cleanId = typeof itemId === 'string' ? itemId.trim().slice(0, 40) : '';
  if (cleanId && UNSAFE_IMITATION_KEYS.has(cleanId)) return state;

  const prevRoom: AlpacaRoomState = normalizeAlpacaRoom(state.alpacaRoom) ?? {
    unlockedIds: [DEFAULT_ALPACA_BACKDROP_ID],
    equipped: { backdrop: DEFAULT_ALPACA_BACKDROP_ID },
    spentStars: 0
  };
  const nextEquipped: AlpacaRoomEquipped = { ...prevRoom.equipped };
  if (cleanId) {
    nextEquipped[slot] = cleanId;
  } else if (slot === 'backdrop') {
    nextEquipped.backdrop = DEFAULT_ALPACA_BACKDROP_ID;
  } else {
    delete nextEquipped[slot];
  }

  return {
    ...state,
    alpacaRoom: {
      unlockedIds: [...prevRoom.unlockedIds],
      equipped: nextEquipped,
      spentStars: prevRoom.spentStars
    }
  };
}

function resolveActiveChildKeyForStorage(explicitChildId?: string | null): string {
  if (typeof explicitChildId === 'string' && explicitChildId.trim()) {
    return explicitChildId.trim();
  }
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const stored = window.localStorage.getItem('star-os:active-child');
      if (stored && stored.trim()) return stored.trim();
    } catch {
      // 忽略存储读取异常
    }
  }
  return 'guest';
}

/**
 * 将当前孩子的护眼时长与睡前锁配置同步写入三端共享 localStorage，供羊驼英语与错题本实时读取。
 */
export function syncScreenGuardToSharedStorage(
  screenGuard: ScreenGuardConfig | undefined,
  childId?: string | null
): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  writeScreenGuardConfig(screenGuard, resolveActiveChildKeyForStorage(childId));
}

/**
 * 更新每日使用时长上限与睡前休眠锁配置，并同步写入跨端共享存储。
 */
export function updateScreenGuardConfig(
  state: StarIslandState,
  config: ScreenGuardConfig,
  childId?: string | null
): StarIslandState {
  const normalized = normalizeScreenGuard({
    ...config,
    updatedAt: config.updatedAt || new Date().toISOString()
  });
  if (!normalized) return state;
  syncScreenGuardToSharedStorage(normalized, childId);
  return {
    ...state,
    screenGuard: normalized
  };
}

/**
 * 更新考前 7 天冲刺模式配置（换考期时保留显式传入的 completedDays 或自动清零）。
 */
export function updateExamSprint(
  state: StarIslandState,
  sprint: Omit<PortalExamSprint, 'updatedAt'> & { updatedAt?: string }
): StarIslandState {
  const prev = normalizeExamSprint(state.examSprint);
  const completedDays =
    sprint.completedDays !== undefined
      ? sprint.completedDays
      : prev && prev.examDate === sprint.examDate
        ? prev.completedDays
        : [];
  const normalized = normalizeExamSprint({
    ...sprint,
    completedDays,
    updatedAt: sprint.updatedAt?.trim() || new Date().toISOString()
  });
  if (!normalized) return state;
  return {
    ...state,
    examSprint: normalized
  };
}

/**
 * 勾选或取消勾选考前 7 天冲刺中某一天（1..7）的完成状态。
 */
export function toggleExamSprintDay(
  state: StarIslandState,
  dayIndex: number
): StarIslandState {
  const prev = normalizeExamSprint(state.examSprint);
  if (!prev) return state;
  const day = Math.trunc(dayIndex);
  if (!Number.isFinite(day) || day < 1 || day > 7) return state;
  const exists = prev.completedDays.includes(day);
  const nextDays = exists
    ? prev.completedDays.filter((d) => d !== day)
    : [...prev.completedDays, day].sort((a, b) => a - b);
  return {
    ...state,
    examSprint: {
      ...prev,
      completedDays: nextDays,
      updatedAt: new Date().toISOString()
    }
  };
}

/**
 * 更新家庭心愿兑换券配置（保留既有兑换记录，支持增删改心愿项与启停）。
 */
export function updateWishRewards(
  state: StarIslandState,
  patch: {
    enabled: boolean;
    wishes: PortalWishItem[];
    redemptions?: PortalWishRedemption[];
    updatedAt?: string;
  }
): StarIslandState {
  const prev = normalizeWishRewards(state.wishRewards);
  const normalized = normalizeWishRewards({
    enabled: patch.enabled,
    wishes: patch.wishes,
    redemptions: patch.redemptions ?? prev?.redemptions ?? [],
    updatedAt: patch.updatedAt?.trim() || new Date().toISOString()
  });
  if (!normalized) return state;
  return {
    ...state,
    wishRewards: normalized
  };
}

/**
 * 孩子发起一条心愿兑换申请：创建 status='pending' 记录，此时绝不扣星！
 */
export function requestWishRedemption(
  state: StarIslandState,
  wishId: string,
  nowIso: string = new Date().toISOString()
): StarIslandState {
  const prev = normalizeWishRewards(state.wishRewards);
  if (!prev || !prev.enabled) return state;
  const cleanWishId = typeof wishId === 'string' ? wishId.trim().slice(0, 48) : '';
  const targetWish = prev.wishes.find((w) => w.id === cleanWishId && w.active);
  if (!targetWish) return state;

  // 去重保护：同一心愿已有待核销（pending）申请时，不重复生成新申请
  if (prev.redemptions.some((r) => r.wishId === targetWish.id && r.status === 'pending')) {
    return state;
  }

  const safeNow = nowIso.trim().slice(0, 40) || new Date().toISOString();
  const redemptionId = `wr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const newEntry: PortalWishRedemption = {
    id: redemptionId,
    wishId: targetWish.id,
    wishTitle: targetWish.title,
    costStars: targetWish.costStars,
    status: 'pending',
    requestedAt: safeNow
  };

  const nextRewards = normalizeWishRewards({
    ...prev,
    redemptions: [newEntry, ...prev.redemptions],
    updatedAt: safeNow
  });
  if (!nextRewards) return state;
  return {
    ...state,
    wishRewards: nextRewards
  };
}

/**
 * 家长验证通过后核销一条待处理心愿：
 * - 校验该记录为 pending 且当前可用星余额 >= costStars（严防透支）；
 * - 将状态置为 redeemed、写入 redeemedAt，并同步累加 alpacaRoom.spentStars（绝不扣减终身 totalStars）。
 */
export function redeemWishRequest(
  state: StarIslandState,
  redemptionId: string,
  nowIso: string = new Date().toISOString()
): StarIslandState {
  const prev = normalizeWishRewards(state.wishRewards);
  if (!prev) return state;
  const cleanId = cleanImitationKey(redemptionId);
  if (!cleanId) return state;
  const target = prev.redemptions.find((r) => r.id === cleanId);
  if (!target || target.status !== 'pending') return state;

  const available = getAvailableHonorStars(state);
  if (available < target.costStars) {
    return state;
  }

  const safeNow = nowIso.trim().slice(0, 40) || new Date().toISOString();
  const prevRoom: AlpacaRoomState = normalizeAlpacaRoom(state.alpacaRoom) ?? {
    unlockedIds: [DEFAULT_ALPACA_BACKDROP_ID],
    equipped: { backdrop: DEFAULT_ALPACA_BACKDROP_ID },
    spentStars: 0
  };
  const nextSpent = Math.min(100_000, prevRoom.spentStars + target.costStars);

  const nextRedemptions = prev.redemptions.map((item) =>
    item.id === cleanId
      ? { ...item, status: 'redeemed' as const, redeemedAt: safeNow }
      : item
  );
  const nextRewards = normalizeWishRewards({
    ...prev,
    redemptions: nextRedemptions,
    updatedAt: safeNow
  });
  if (!nextRewards) return state;

  return {
    ...state,
    alpacaRoom: {
      unlockedIds: [...prevRoom.unlockedIds],
      equipped: { ...prevRoom.equipped },
      spentStars: nextSpent
    },
    wishRewards: nextRewards
  };
}

/**
 * 取消一条待处理的心愿申请（将 pending 置为 cancelled，不扣星）。
 */
export function cancelWishRedemption(
  state: StarIslandState,
  redemptionId: string,
  nowIso: string = new Date().toISOString()
): StarIslandState {
  const prev = normalizeWishRewards(state.wishRewards);
  if (!prev) return state;
  const cleanId = cleanImitationKey(redemptionId);
  if (!cleanId) return state;
  const target = prev.redemptions.find((r) => r.id === cleanId);
  if (!target || target.status !== 'pending') return state;

  const safeNow = nowIso.trim().slice(0, 40) || new Date().toISOString();
  const nextRedemptions = prev.redemptions.map((item) =>
    item.id === cleanId ? { ...item, status: 'cancelled' as const } : item
  );
  const nextRewards = normalizeWishRewards({
    ...prev,
    redemptions: nextRedemptions,
    updatedAt: safeNow
  });
  if (!nextRewards) return state;

  return {
    ...state,
    wishRewards: nextRewards
  };
}

/**
 * 将本地三端 14 天学习时长历史与状态中的 studyMinutesByDate 按日取较大值合并，最多保留最近 14 天。
 * 若合并后与当前状态完全一致，返回原引用以避免无谓云端脏写。
 */
export function mergeStudyMinutesByDate(
  state: StarIslandState,
  localHistoryMap: Record<string, number> | null | undefined
): StarIslandState {
  const prevMap = normalizeStudyMinutesByDate(state.studyMinutesByDate) ?? {};
  const incomingMap = normalizeStudyMinutesByDate(localHistoryMap) ?? {};
  const combinedRaw: Record<string, number> = { ...prevMap };
  for (const [dateKey, mins] of Object.entries(incomingMap)) {
    const existing = Object.hasOwn(combinedRaw, dateKey) ? combinedRaw[dateKey]! : 0;
    combinedRaw[dateKey] = Math.max(existing, mins);
  }
  const merged = normalizeStudyMinutesByDate(combinedRaw);
  const prevKeys = Object.keys(prevMap);
  const mergedKeys = merged ? Object.keys(merged) : [];
  if (
    prevKeys.length === mergedKeys.length &&
    mergedKeys.every((k) => Object.hasOwn(prevMap, k) && prevMap[k] === merged![k])
  ) {
    return state;
  }
  if (!merged) {
    if (!state.studyMinutesByDate) return state;
    const nextState: StarIslandState = { ...state };
    delete nextState.studyMinutesByDate;
    return nextState;
  }
  return {
    ...state,
    studyMinutesByDate: merged
  };
}

/**
 * 将中华文化与古诗地理图卡标记为已探索（去重最多 48 张，首通奖 +2 颗星，并计入 dailyPlayDates）。
 */
export function markCultureCardCompleted(
  state: StarIslandState,
  cardId: string,
  dateKey: string = getLocalDateKey()
): StarIslandState {
  const key = cleanImitationKey(cardId);
  if (!key) return state;
  const existing = normalizeCultureCardIds(state.cultureCardIds) ?? [];
  const safeDate = DATE_RE.test(dateKey.trim()) ? dateKey.trim() : getLocalDateKey();
  const hasDailyDate = state.dailyPlayDates.includes(safeDate);

  if (existing.includes(key)) {
    if (hasDailyDate) return state;
    return {
      ...state,
      dailyPlayDates: [...state.dailyPlayDates, safeDate]
    };
  }

  if (existing.length >= MAX_CULTURE_CARD_IDS) return state;

  return {
    ...state,
    totalStars: state.totalStars + 2,
    dailyPlayDates: hasDailyDate ? state.dailyPlayDates : [...state.dailyPlayDates, safeDate],
    cultureCardIds: [...existing, key]
  };
}

/**
 * 累加一次四年级修辞与句式转换工坊战绩：更新 chinese.sentenceCraftStats，当轮答对 >= 50% 奖 +1 颗星。
 */
export function recordChineseSentenceCraftSession(
  state: StarIslandState,
  correct: number,
  total: number,
  todayKey: string = getLocalDateKey()
): StarIslandState {
  const safeTotal = clampInt(total, 0, 1000);
  if (safeTotal <= 0) return state;
  const safeCorrect = clampInt(correct, 0, safeTotal);
  const safeDate =
    typeof todayKey === 'string' && DATE_RE.test(todayKey.trim())
      ? todayKey.trim()
      : getLocalDateKey();

  const prev = normalizeSentenceCraftStats(state.chinese.sentenceCraftStats);
  const nextLastDate = prev?.lastDate && prev.lastDate > safeDate ? prev.lastDate : safeDate;
  const nextStats: PortalSentenceCraftStats = {
    totalCorrect: clampInt((prev?.totalCorrect ?? 0) + safeCorrect, 0, 100_000),
    totalAnswered: clampInt((prev?.totalAnswered ?? 0) + safeTotal, 0, 100_000),
    sessions: clampInt((prev?.sessions ?? 0) + 1, 0, 100_000),
    lastDate: nextLastDate
  };

  const starsEarned = safeCorrect * 2 >= safeTotal ? 1 : 0;
  const hasReadDate = state.chinese.readingDates.includes(safeDate);
  const hasDailyDate = state.dailyPlayDates.includes(safeDate);

  return {
    ...state,
    totalStars: state.totalStars + starsEarned,
    dailyPlayDates: hasDailyDate ? state.dailyPlayDates : [...state.dailyPlayDates, safeDate],
    chinese: {
      ...state.chinese,
      readingDates: hasReadDate
        ? state.chinese.readingDates
        : [...state.chinese.readingDates, safeDate],
      sentenceCraftStats: nextStats
    }
  };
}

/**
 * 累加一次语文四年级易错字部件拆解 + 批注/修改符号工坊战绩：
 * - 更新 chinese.charAnnotationStats（sessions + 1、累加答题与答对数、并集去重 masteredIds、更新 lastDate，默认北京时间当天）；
 * - 若 total > 0 && correct / total >= 0.5 奖 +1 颗星，同时将当天写入 dailyPlayDates（去重）。
 */
export function recordCharAnnotationSession(
  state: StarIslandState,
  payload: {
    correct: number;
    total: number;
    masteredIds?: string[];
    dateStr?: string;
  }
): StarIslandState {
  const safeTotal = clampInt(payload.total, 0, 100_000);
  const safeCorrect = clampInt(payload.correct, 0, safeTotal);
  const safeDate =
    typeof payload.dateStr === 'string' && DATE_RE.test(payload.dateStr.trim())
      ? payload.dateStr.trim()
      : getBeijingDateKey();

  const prev = normalizeCharAnnotationStats(state.chinese.charAnnotationStats);
  const nextLastDate = prev?.lastDate && prev.lastDate > safeDate ? prev.lastDate : safeDate;
  const nextTotalAnswered = clampInt((prev?.totalAnswered ?? 0) + safeTotal, 0, 100_000);
  const nextTotalCorrect = Math.min(
    nextTotalAnswered,
    clampInt((prev?.totalCorrect ?? 0) + safeCorrect, 0, 100_000)
  );
  const nextMasteredIds = normalizeCharAnnotationMasteredIds([
    ...(prev?.masteredIds ?? []),
    ...(Array.isArray(payload.masteredIds) ? payload.masteredIds : [])
  ]);
  const nextStats: PortalCharAnnotationStats = {
    totalCorrect: nextTotalCorrect,
    totalAnswered: nextTotalAnswered,
    sessions: clampInt((prev?.sessions ?? 0) + 1, 0, 100_000),
    masteredIds: nextMasteredIds,
    lastDate: nextLastDate
  };

  const starsEarned = safeTotal > 0 && safeCorrect / safeTotal >= 0.5 ? 1 : 0;
  const hasReadDate = state.chinese.readingDates.includes(safeDate);
  const hasDailyDate = state.dailyPlayDates.includes(safeDate);

  return {
    ...state,
    totalStars: state.totalStars + starsEarned,
    dailyPlayDates: hasDailyDate ? state.dailyPlayDates : [...state.dailyPlayDates, safeDate],
    chinese: {
      ...state.chinese,
      readingDates: hasReadDate
        ? state.chinese.readingDates
        : [...state.chinese.readingDates, safeDate],
      charAnnotationStats: nextStats
    }
  };
}

/**
 * 记录一次首页「今日 3 分钟消灭 3 道错题」跨科快刷完成日期：
 * - 默认 dateStr 为北京时间今天 YYYY-MM-DD；
 * - 若今天尚未在 mistakeClearDates 中：加入今天（升序保留最近 60 天）、奖 +2 颗星、写入 dailyPlayDates（去重）；
 * - 若今天已在 mistakeClearDates 中：幂等不重复加星。
 */
export function recordMistakeSprintClear(
  state: StarIslandState,
  dateStr?: string
): { state: StarIslandState; rewardedStars: number; alreadyClearedToday: boolean } {
  const safeDate =
    typeof dateStr === 'string' && DATE_RE.test(dateStr.trim())
      ? dateStr.trim()
      : getBeijingDateKey();
  const existing = normalizeMistakeClearDates(state.mistakeClearDates) ?? [];
  if (existing.includes(safeDate)) {
    return {
      state,
      rewardedStars: 0,
      alreadyClearedToday: true
    };
  }

  const nextDates = normalizeMistakeClearDates([...existing, safeDate]) ?? [safeDate];
  const hasDailyDate = state.dailyPlayDates.includes(safeDate);
  const nextState: StarIslandState = {
    ...state,
    totalStars: state.totalStars + 2,
    dailyPlayDates: hasDailyDate ? state.dailyPlayDates : [...state.dailyPlayDates, safeDate],
    mistakeClearDates: nextDates
  };

  return {
    state: nextState,
    rewardedStars: 2,
    alreadyClearedToday: false
  };
}

/**
 * 累加一次语文园地/课文综合填空战绩：
 * - 更新 chinese.gardenClozeStats（sessions + 1、累加答题与答对数、并集去重 masteredIds 上限 120、更新 lastDate 默认北京时间当天）；
 * - 当 total > 0 && correct / total >= 0.5 时奖励 +1 星星，同时记录当天学习打卡（dailyPlayDates 与 chinese.readingDates 去重）。
 */
export function recordGardenClozeSession(
  state: StarIslandState,
  payload: {
    correct: number;
    total: number;
    masteredIds?: string[];
    dateStr?: string;
  }
): { state: StarIslandState; starsEarned: number; stats: PortalGardenClozeStats } {
  const safeTotal = clampInt(payload.total, 0, 100_000);
  const safeCorrect = clampInt(payload.correct, 0, safeTotal);
  const safeDate =
    typeof payload.dateStr === 'string' && DATE_RE.test(payload.dateStr.trim())
      ? payload.dateStr.trim()
      : getBeijingDateKey();

  const prev = normalizeGardenClozeStats(state.chinese.gardenClozeStats);
  const nextLastDate = prev?.lastDate && prev.lastDate > safeDate ? prev.lastDate : safeDate;
  const nextTotalAnswered = clampInt((prev?.totalAnswered ?? 0) + safeTotal, 0, 100_000);
  const nextTotalCorrect = Math.min(
    nextTotalAnswered,
    clampInt((prev?.totalCorrect ?? 0) + safeCorrect, 0, 100_000)
  );
  const nextMasteredIds = normalizeGardenClozeMasteredIds([
    ...(prev?.masteredIds ?? []),
    ...(Array.isArray(payload.masteredIds) ? payload.masteredIds : [])
  ]);
  const nextStats: PortalGardenClozeStats = {
    totalCorrect: nextTotalCorrect,
    totalAnswered: nextTotalAnswered,
    sessions: clampInt((prev?.sessions ?? 0) + 1, 0, 100_000),
    masteredIds: nextMasteredIds,
    lastDate: nextLastDate
  };

  const starsEarned = safeTotal > 0 && safeCorrect / safeTotal >= 0.5 ? 1 : 0;
  const hasReadDate = state.chinese.readingDates.includes(safeDate);
  const hasDailyDate = state.dailyPlayDates.includes(safeDate);

  const nextState: StarIslandState = {
    ...state,
    totalStars: state.totalStars + starsEarned,
    dailyPlayDates: hasDailyDate ? state.dailyPlayDates : [...state.dailyPlayDates, safeDate],
    chinese: {
      ...state.chinese,
      readingDates: hasReadDate
        ? state.chinese.readingDates
        : [...state.chinese.readingDates, safeDate],
      gardenClozeStats: nextStats
    }
  };

  return {
    state: nextState,
    starsEarned,
    stats: nextStats
  };
}

/**
 * 累加一次「快乐读书吧」名著导读闯关战绩：
 * - 更新 chinese.classicBookStats（去重并集 masteredIds 上限 80、递增 roundsCompleted、totalAnswered、totalCorrect，保证 totalCorrect <= totalAnswered）；
 * - 写入今日打卡（dailyPlayDates 与 chinese.readingDates 去重）并累加星星（默认按正确率自动计算：>= 80% 奖 2 星，>= 50% 奖 1 星，否则 0 星；若显式传入 starsEarned 则采用传入值）。
 */
export function recordClassicBookResult(
  state: StarIslandState,
  masteredIds: readonly string[],
  correctCount: number,
  totalCount: number,
  starsEarned?: number,
  dateStr?: string
): { state: StarIslandState; starsEarned: number; stats: PortalClassicBookStats } {
  const safeTotal = clampInt(totalCount, 0, 100_000);
  const safeCorrect = clampInt(correctCount, 0, safeTotal);
  const safeDate =
    typeof dateStr === 'string' && DATE_RE.test(dateStr.trim())
      ? dateStr.trim()
      : getBeijingDateKey();

  const prev = normalizeClassicBookStats(state.chinese.classicBookStats);
  const nextMasteredIds = normalizeClassicBookMasteredIds([
    ...(prev?.masteredIds ?? []),
    ...(Array.isArray(masteredIds) ? masteredIds : [])
  ]);
  const nextTotalAnswered = clampInt((prev?.totalAnswered ?? 0) + safeTotal, 0, 100_000);
  const nextTotalCorrect = Math.min(
    nextTotalAnswered,
    clampInt((prev?.totalCorrect ?? 0) + safeCorrect, 0, 100_000)
  );
  const nextRoundsCompleted = clampInt((prev?.roundsCompleted ?? 0) + 1, 0, 100_000);
  const nextUpdatedAt = prev?.updatedAt && prev.updatedAt > safeDate ? prev.updatedAt : safeDate;

  const nextStats: PortalClassicBookStats = {
    masteredIds: nextMasteredIds,
    totalAnswered: nextTotalAnswered,
    totalCorrect: nextTotalCorrect,
    roundsCompleted: nextRoundsCompleted,
    updatedAt: nextUpdatedAt
  };

  const resolvedStars =
    typeof starsEarned === 'number' && Number.isFinite(starsEarned)
      ? clampInt(starsEarned, 0, 10)
      : safeTotal > 0
        ? safeCorrect / safeTotal >= 0.8
          ? 2
          : safeCorrect / safeTotal >= 0.5
            ? 1
            : 0
        : 0;

  const hasReadDate = state.chinese.readingDates.includes(safeDate);
  const hasDailyDate = state.dailyPlayDates.includes(safeDate);

  const nextState: StarIslandState = {
    ...state,
    totalStars: state.totalStars + resolvedStars,
    dailyPlayDates: hasDailyDate ? state.dailyPlayDates : [...state.dailyPlayDates, safeDate],
    chinese: {
      ...state.chinese,
      readingDates: hasReadDate
        ? state.chinese.readingDates
        : [...state.chinese.readingDates, safeDate],
      classicBookStats: nextStats
    }
  };

  return {
    state: nextState,
    starsEarned: resolvedStars,
    stats: nextStats
  };
}

/**
 * 累加一次古诗/课文背诵默写填空闯关战绩：
 * - 更新 chinese.reciteDictationStats（并集去重 masteredBlankIds 上限 160；本轮已答对的 ID 自动从 wrongBlankIds 移除，错题上限 120；安全递增答题计数与局数）；
 * - 写入今日活跃日期（dailyPlayDates 与 chinese.readingDates 去重）并累加星星。
 */
export function recordReciteDictationResult(
  state: StarIslandState,
  payload: {
    masteredBlankIds: readonly string[];
    wrongBlankIds: readonly string[];
    correctCount: number;
    totalCount: number;
    starsEarned?: number;
    dateStr?: string;
  }
): {
  state: StarIslandState;
  starsEarned: number;
  stats: PortalReciteDictationStats;
} {
  const safeTotal = clampInt(payload.totalCount, 0, 100_000);
  const safeCorrect = clampInt(payload.correctCount, 0, safeTotal);
  const safeDate =
    typeof payload.dateStr === 'string' && DATE_RE.test(payload.dateStr.trim())
      ? payload.dateStr.trim()
      : getBeijingDateKey();

  const prev = normalizeReciteDictationStats(state.chinese.reciteDictationStats);
  const cleanMastered = normalizeBoundedSafeIds(
    payload.masteredBlankIds,
    MAX_RECITE_DICTATION_MASTERED_IDS,
    64
  );
  const masteredNowSet = new Set(cleanMastered);
  const cleanWrong = normalizeBoundedSafeIds(
    payload.wrongBlankIds,
    MAX_RECITE_DICTATION_WRONG_IDS,
    64
  ).filter((id) => !masteredNowSet.has(id));
  const wrongNowSet = new Set(cleanWrong);

  // 复错回流，严格互斥：本轮新答错的移出 mastered，本轮新答对的移出 wrong
  const prevMasteredKept = (prev?.masteredBlankIds ?? []).filter(
    (id) => !wrongNowSet.has(id)
  );
  const nextMasteredBlankIds = normalizeBoundedSafeIds(
    [...prevMasteredKept, ...cleanMastered],
    MAX_RECITE_DICTATION_MASTERED_IDS,
    64
  );
  const prevWrongKept = (prev?.wrongBlankIds ?? []).filter(
    (id) => !masteredNowSet.has(id)
  );
  const nextWrongBlankIds = normalizeBoundedSafeIds(
    [...prevWrongKept, ...cleanWrong],
    MAX_RECITE_DICTATION_WRONG_IDS,
    64
  );

  const nextTotalAnswered = clampInt((prev?.totalAnswered ?? 0) + safeTotal, 0, 100_000);
  const nextTotalCorrect = Math.min(
    nextTotalAnswered,
    clampInt((prev?.totalCorrect ?? 0) + safeCorrect, 0, 100_000)
  );
  const nextRoundsCompleted = clampInt((prev?.roundsCompleted ?? 0) + 1, 0, 100_000);
  const nextUpdatedAt = prev?.updatedAt && prev.updatedAt > safeDate ? prev.updatedAt : safeDate;

  const nextStats: PortalReciteDictationStats = {
    masteredBlankIds: nextMasteredBlankIds,
    wrongBlankIds: nextWrongBlankIds,
    totalAnswered: nextTotalAnswered,
    totalCorrect: nextTotalCorrect,
    roundsCompleted: nextRoundsCompleted,
    updatedAt: nextUpdatedAt
  };

  const resolvedStars =
    typeof payload.starsEarned === 'number' && Number.isFinite(payload.starsEarned)
      ? clampInt(payload.starsEarned, 0, 10)
      : safeTotal > 0
        ? safeCorrect / safeTotal >= 0.8
          ? 2
          : safeCorrect / safeTotal >= 0.5
            ? 1
            : 0
        : 0;

  const hasReadDate = state.chinese.readingDates.includes(safeDate);
  const hasDailyDate = state.dailyPlayDates.includes(safeDate);

  const nextState: StarIslandState = {
    ...state,
    totalStars: state.totalStars + resolvedStars,
    dailyPlayDates: hasDailyDate ? state.dailyPlayDates : [...state.dailyPlayDates, safeDate],
    chinese: {
      ...state.chinese,
      readingDates: hasReadDate
        ? state.chinese.readingDates
        : [...state.chinese.readingDates, safeDate],
      reciteDictationStats: nextStats
    }
  };

  return {
    state: nextState,
    starsEarned: resolvedStars,
    stats: nextStats
  };
}

/**
 * 累加一次极速冲刺挑战战绩：
 * - 更新 speedSprintStats（刷新最高分/最高连击、累加轮数与答题计数、更新最近薄弱分类列表）；
 * - 写入今日活跃日期（dailyPlayDates 去重）并累加星星。
 */
export function recordSpeedSprintResult(
  state: StarIslandState,
  payload: {
    score: number;
    streak: number;
    correctCount: number;
    totalCount: number;
    weakCategoryIds: readonly string[];
    starsEarned?: number;
    dateStr?: string;
  }
): {
  state: StarIslandState;
  starsEarned: number;
  stats: PortalSpeedSprintStats;
} {
  const safeScore = clampInt(payload.score, 0, 100);
  const safeStreak = clampInt(payload.streak, 0, 200);
  const safeTotal = clampInt(payload.totalCount, 0, 100_000);
  const safeCorrect = clampInt(payload.correctCount, 0, safeTotal);
  const safeDate =
    typeof payload.dateStr === 'string' && DATE_RE.test(payload.dateStr.trim())
      ? payload.dateStr.trim()
      : getBeijingDateKey();

  const prev = normalizeSpeedSprintStats(state.speedSprintStats);
  const cleanWeak = normalizeBoundedSafeIds(
    payload.weakCategoryIds,
    MAX_SPEED_SPRINT_WEAK_CATEGORIES,
    64
  );
  const nextTotalAnswered = clampInt((prev?.totalAnswered ?? 0) + safeTotal, 0, 100_000);
  const nextTotalCorrect = Math.min(
    nextTotalAnswered,
    clampInt((prev?.totalCorrect ?? 0) + safeCorrect, 0, 100_000)
  );
  const nextUpdatedAt = prev?.updatedAt && prev.updatedAt > safeDate ? prev.updatedAt : safeDate;

  const nextStats: PortalSpeedSprintStats = {
    bestScore: Math.max(prev?.bestScore ?? 0, safeScore),
    bestStreak: Math.max(prev?.bestStreak ?? 0, safeStreak),
    totalRounds: clampInt((prev?.totalRounds ?? 0) + 1, 0, 100_000),
    totalAnswered: nextTotalAnswered,
    totalCorrect: nextTotalCorrect,
    weakCategoryIds: cleanWeak,
    updatedAt: nextUpdatedAt
  };

  const resolvedStars =
    typeof payload.starsEarned === 'number' && Number.isFinite(payload.starsEarned)
      ? clampInt(payload.starsEarned, 0, 10)
      : safeScore >= 85
        ? 2
        : safeScore >= 60 || (safeTotal > 0 && safeCorrect / safeTotal >= 0.5)
          ? 1
          : 0;

  const hasDailyDate = state.dailyPlayDates.includes(safeDate);
  const nextState: StarIslandState = {
    ...state,
    totalStars: state.totalStars + resolvedStars,
    dailyPlayDates: hasDailyDate ? state.dailyPlayDates : [...state.dailyPlayDates, safeDate],
    speedSprintStats: nextStats
  };

  return {
    state: nextState,
    starsEarned: resolvedStars,
    stats: nextStats
  };
}

/**
 * 幂等领取羊驼成长勋章星星奖励（防跨设备或重复点击刷星）：
 * - 首次领取合法 badgeId 时写入 claimedBadgeIds（上限 32）并累加 totalStars；
 * - 重复领取返回 alreadyClaimed: true, claimed: false, starsEarned: 0 且保持原 state 引用。
 */
export function claimAlpacaBadgeReward(
  state: StarIslandState,
  badgeId: string,
  rewardStars: number
): {
  state: StarIslandState;
  claimed: boolean;
  alreadyClaimed: boolean;
  starsEarned: number;
} {
  const key = cleanImitationKey(badgeId);
  if (!key) {
    return {
      state,
      claimed: false,
      alreadyClaimed: false,
      starsEarned: 0
    };
  }

  const existing = normalizeClaimedBadgeIds(state.claimedBadgeIds) ?? [];
  if (existing.includes(key)) {
    return {
      state,
      claimed: false,
      alreadyClaimed: true,
      starsEarned: 0
    };
  }

  if (existing.length >= MAX_CLAIMED_BADGE_IDS) {
    return {
      state,
      claimed: false,
      alreadyClaimed: false,
      starsEarned: 0
    };
  }

  const safeStars = clampInt(rewardStars, 0, 100);
  const nextClaimedIds = [...existing, key];
  const nextState: StarIslandState = {
    ...state,
    totalStars: state.totalStars + safeStars,
    claimedBadgeIds: nextClaimedIds
  };

  return {
    state: nextState,
    claimed: true,
    alreadyClaimed: false,
    starsEarned: safeStars
  };
}

/**
 * 记录一次每日 15 分钟领学伴读完成日期（当日幂等）：
 * - 默认使用当前北京时间 YYYY-MM-DD；
 * - 若当日不在 guidedSessionDates 中：加入日期（升序保留最近 60 天）、奖励 +3 星星、写入 dailyPlayDates（去重）；
 * - 若当日已存在：幂等不重复发星。
 */
export function recordGuidedSessionComplete(
  state: StarIslandState,
  dateStr?: string
): {
  state: StarIslandState;
  awarded: boolean;
  starsEarned: number;
  date: string;
  totalDays: number;
} {
  const safeDate =
    typeof dateStr === 'string' && DATE_RE.test(dateStr.trim())
      ? dateStr.trim()
      : getBeijingDateKey();
  const existing = normalizeGuidedSessionDates(state.guidedSessionDates) ?? [];
  if (existing.includes(safeDate)) {
    return {
      state,
      awarded: false,
      starsEarned: 0,
      date: safeDate,
      totalDays: existing.length
    };
  }

  const nextDates = normalizeGuidedSessionDates([...existing, safeDate]) ?? [safeDate];
  const hasDailyDate = state.dailyPlayDates.includes(safeDate);
  const nextState: StarIslandState = {
    ...state,
    totalStars: state.totalStars + 3,
    dailyPlayDates: hasDailyDate ? state.dailyPlayDates : [...state.dailyPlayDates, safeDate],
    guidedSessionDates: nextDates
  };

  return {
    state: nextState,
    awarded: true,
    starsEarned: 3,
    date: safeDate,
    totalDays: nextDates.length
  };
}

/**
 * 记录一次语文 20 分钟期末模拟卷成绩：
 * - 写入 chinese.mockExams（按 id 去重并按 completedAt 倒序保留最近 20 条）；
 * - 首次记录该场次：满分或 score >= 90 奖 +3 星星，score >= 60 奖 +2 星星，否则 0 星星；
 * - 更新 dailyPlayDates 与 chinese.readingDates（去重）。
 */
export function recordChineseMockExam(
  state: StarIslandState,
  entry: Omit<PortalChineseMockExam, 'id' | 'completedAt'> & {
    id?: string;
    completedAt?: string;
  }
): { state: StarIslandState; starsEarned: number; entry: PortalChineseMockExam } {
  const resolvedId =
    typeof entry.id === 'string' && entry.id.trim()
      ? entry.id.trim().slice(0, 64)
      : `cme-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const resolvedCompletedAt =
    typeof entry.completedAt === 'string' && entry.completedAt.trim()
      ? entry.completedAt.trim().slice(0, 40)
      : new Date().toISOString();

  const cleanEntry = normalizeChineseMockExamEntry({
    ...entry,
    id: resolvedId,
    completedAt: resolvedCompletedAt
  });
  if (!cleanEntry) {
    const fallbackEntry: PortalChineseMockExam = {
      id: resolvedId,
      term: entry.term === '4d' ? '4d' : '4u',
      score: clampInt(entry.score, 0, 100),
      total: clampInt(entry.total, 1, 100),
      durationSec: clampInt(entry.durationSec, 0, 7200),
      completedAt: resolvedCompletedAt
    };
    return { state, starsEarned: 0, entry: fallbackEntry };
  }

  const existingExams = normalizeChineseMockExams(state.chinese.mockExams) ?? [];
  const alreadyRecorded = existingExams.some((item) => item.id === cleanEntry.id);
  const mergedExams = normalizeChineseMockExams([cleanEntry, ...existingExams]) ?? [cleanEntry];

  const isPerfectOrHigh =
    cleanEntry.score >= 90 ||
    (cleanEntry.score > 0 && cleanEntry.score === cleanEntry.total);
  const starsEarned = alreadyRecorded
    ? 0
    : isPerfectOrHigh
      ? 3
      : cleanEntry.score >= 60
        ? 2
        : 0;

  const dateCandidate = cleanEntry.completedAt.slice(0, 10);
  const safeDate = DATE_RE.test(dateCandidate) ? dateCandidate : getBeijingDateKey();
  const hasDailyDate = state.dailyPlayDates.includes(safeDate);
  const hasReadDate = state.chinese.readingDates.includes(safeDate);

  const nextState: StarIslandState = {
    ...state,
    totalStars: state.totalStars + starsEarned,
    dailyPlayDates: hasDailyDate ? state.dailyPlayDates : [...state.dailyPlayDates, safeDate],
    chinese: {
      ...state.chinese,
      readingDates: hasReadDate
        ? state.chinese.readingDates
        : [...state.chinese.readingDates, safeDate],
      mockExams: mergedExams
    }
  };

  return {
    state: nextState,
    starsEarned,
    entry: cleanEntry
  };
}

/**
 * 写入一次古诗与小古文抗遗忘背诵日历打卡记录：更新 chinese.reciteReviewMap，当 result === 'fluent' 时奖 +1 颗星。
 */
export function recordChineseReciteReview(
  state: StarIslandState,
  itemId: string,
  result: 'fluent' | 'fuzzy',
  nextEntry: PortalReciteReviewEntry,
  todayKey: string = getLocalDateKey()
): StarIslandState {
  const key = cleanImitationKey(itemId);
  const cleanEntry = normalizeReciteReviewEntry(nextEntry);
  if (!key || !cleanEntry) return state;

  const safeDate =
    typeof todayKey === 'string' && DATE_RE.test(todayKey.trim())
      ? todayKey.trim()
      : getLocalDateKey();

  const currentMap = normalizeReciteReviewMap(state.chinese.reciteReviewMap) ?? {};
  const prevEntry = Object.hasOwn(currentMap, key) ? currentMap[key] : undefined;
  // 同日同篇目幂等保护：避免连点重复加星或跳过艾宾浩斯记忆阶梯
  if (prevEntry?.lastReviewedAt === safeDate) {
    return state;
  }

  if (
    !Object.hasOwn(currentMap, key) &&
    Object.keys(currentMap).length >= MAX_RECITE_REVIEW_ITEMS
  ) {
    return state;
  }

  const nextMap = normalizeReciteReviewMap({
    ...currentMap,
    [key]: cleanEntry
  });
  if (!nextMap) return state;

  const starsEarned = result === 'fluent' ? 1 : 0;
  const hasReadDate = state.chinese.readingDates.includes(safeDate);
  const hasDailyDate = state.dailyPlayDates.includes(safeDate);

  return {
    ...state,
    totalStars: state.totalStars + starsEarned,
    dailyPlayDates: hasDailyDate ? state.dailyPlayDates : [...state.dailyPlayDates, safeDate],
    chinese: {
      ...state.chinese,
      readingDates: hasReadDate
        ? state.chinese.readingDates
        : [...state.chinese.readingDates, safeDate],
      reciteReviewMap: nextMap
    }
  };
}

/**
 * 将小古文精读篇目 ID 标记为已掌握（去重最多 32 篇，记录 readingDates 与 dailyPlayDates，首通 +2 星）。
 */
export function markChineseClassicalCompleted(
  state: StarIslandState,
  classicalId: string,
  dateKey: string = getLocalDateKey()
): StarIslandState {
  const key = cleanImitationKey(classicalId);
  if (!key) return state;
  const existing = normalizeClassicalIds(state.chinese.classicalIds) ?? [];
  const safeDate = DATE_RE.test(dateKey.trim()) ? dateKey.trim() : getLocalDateKey();
  const hasReadDate = state.chinese.readingDates.includes(safeDate);
  const hasDailyDate = state.dailyPlayDates.includes(safeDate);

  if (existing.includes(key)) {
    if (hasReadDate && hasDailyDate) return state;
    return {
      ...state,
      dailyPlayDates: hasDailyDate ? state.dailyPlayDates : [...state.dailyPlayDates, safeDate],
      chinese: {
        ...state.chinese,
        readingDates: hasReadDate
          ? state.chinese.readingDates
          : [...state.chinese.readingDates, safeDate]
      }
    };
  }

  if (existing.length >= MAX_CLASSICAL_IDS) return state;

  return {
    ...state,
    totalStars: state.totalStars + 2,
    dailyPlayDates: hasDailyDate ? state.dailyPlayDates : [...state.dailyPlayDates, safeDate],
    chinese: {
      ...state.chinese,
      readingDates: hasReadDate
        ? state.chinese.readingDates
        : [...state.chinese.readingDates, safeDate],
      classicalIds: [...existing, key]
    }
  };
}

/**
 * 累加一次多音形近字诊所训练战绩：更新 chinese.wordClinicStats，计入活跃日期，奖励 1~2 颗星。
 */
export function recordChineseWordClinicSession(
  state: StarIslandState,
  payload: {
    correct: number;
    total: number;
    date?: string;
  }
): StarIslandState {
  const safeTotal = clampInt(payload.total, 0, 1000);
  if (safeTotal <= 0) return state;
  const safeCorrect = clampInt(payload.correct, 0, safeTotal);
  const safeDate =
    typeof payload.date === 'string' && DATE_RE.test(payload.date.trim())
      ? payload.date.trim()
      : getLocalDateKey();

  const prev = normalizeWordClinicStats(state.chinese.wordClinicStats);
  const nextLastDate = prev?.lastDate && prev.lastDate > safeDate ? prev.lastDate : safeDate;
  const nextStats: PortalWordClinicStats = {
    totalCorrect: clampInt((prev?.totalCorrect ?? 0) + safeCorrect, 0, 1_000_000),
    totalAnswered: clampInt((prev?.totalAnswered ?? 0) + safeTotal, 0, 1_000_000),
    sessions: clampInt((prev?.sessions ?? 0) + 1, 0, 100_000),
    lastDate: nextLastDate
  };

  const starsEarned = safeCorrect / safeTotal >= 0.8 ? 2 : 1;
  const hasReadDate = state.chinese.readingDates.includes(safeDate);
  const hasDailyDate = state.dailyPlayDates.includes(safeDate);

  return {
    ...state,
    totalStars: state.totalStars + starsEarned,
    dailyPlayDates: hasDailyDate ? state.dailyPlayDates : [...state.dailyPlayDates, safeDate],
    chinese: {
      ...state.chinese,
      readingDates: hasReadDate
        ? state.chinese.readingDates
        : [...state.chinese.readingDates, safeDate],
      wordClinicStats: nextStats
    }
  };
}

/**
 * 将字词诊所错词一键并入语文听写易错词池（默认写入 'word-clinic' 桶，自动去重与上限保护）。
 */
export function addChineseDictationWrongWords(
  state: StarIslandState,
  bucketId: string,
  words: readonly string[]
): StarIslandState {
  const key = cleanImitationKey(bucketId);
  if (!key || !Array.isArray(words) || words.length === 0) return state;
  const existingMap = state.chinese.dictationWrongWords ?? {};
  const existingWords = Object.hasOwn(existingMap, key) ? existingMap[key] ?? [] : [];
  const combined = cleanDictationWordList([...existingWords, ...words]);
  if (combined.length === existingWords.length) return state;
  return setChineseDictationWrongWords(state, key, combined);
}

/**
 * 保存语文同步作文草稿（最多 24 篇）：
 * - 草稿首次达到正文去空白 >= 80 字时奖励 +2 星（先存提纲/短草稿，后续补写达标也能拿到，已达标后再修改不重复发星）；
 * - 计入 chinese.readingDates 与 dailyPlayDates。
 */
export function saveChineseEssayDraft(
  state: StarIslandState,
  draft: ChineseEssayDraft,
  dateKey: string = getLocalDateKey()
): StarIslandState {
  const normalizedSingle = normalizeChineseEssayDrafts([
    {
      ...draft,
      updatedAt: draft.updatedAt?.trim() || new Date().toISOString()
    }
  ]);
  const cleanDraft = normalizedSingle?.[0];
  if (!cleanDraft) return state;

  const existingDrafts = normalizeChineseEssayDrafts(state.chinese.essayDrafts) ?? [];
  const prevDraft = existingDrafts.find((item) => item.id === cleanDraft.id);
  const prevQualified = prevDraft
    ? prevDraft.draftText.replace(/\s+/g, '').length >= 80
    : false;
  const bodyCharCount = cleanDraft.draftText.replace(/\s+/g, '').length;
  const starsEarned = !prevQualified && bodyCharCount >= 80 ? 2 : 0;

  const mergedDrafts = normalizeChineseEssayDrafts([
    cleanDraft,
    ...existingDrafts.filter((item) => item.id !== cleanDraft.id)
  ]);

  const safeDate = DATE_RE.test(dateKey.trim()) ? dateKey.trim() : getLocalDateKey();
  const hasReadDate = state.chinese.readingDates.includes(safeDate);
  const hasDailyDate = state.dailyPlayDates.includes(safeDate);

  return {
    ...state,
    totalStars: state.totalStars + starsEarned,
    dailyPlayDates: hasDailyDate ? state.dailyPlayDates : [...state.dailyPlayDates, safeDate],
    chinese: {
      ...state.chinese,
      readingDates: hasReadDate
        ? state.chinese.readingDates
        : [...state.chinese.readingDates, safeDate],
      ...(mergedDrafts ? { essayDrafts: mergedDrafts } : {})
    }
  };
}

/**
 * 删除指定 ID 的语文同步作文草稿；清空后不留空数组字段。
 */
export function deleteChineseEssayDraft(
  state: StarIslandState,
  draftId: string
): StarIslandState {
  const cleanId = typeof draftId === 'string' ? draftId.trim() : '';
  const existing = state.chinese.essayDrafts;
  if (!cleanId || !existing || existing.length === 0) return state;
  const remaining = existing.filter((item) => item.id !== cleanId);
  if (remaining.length === existing.length) return state;

  const nextChinese: ChineseReadingState = { ...state.chinese };
  if (remaining.length > 0) {
    nextChinese.essayDrafts = remaining;
  } else {
    delete nextChinese.essayDrafts;
  }
  return {
    ...state,
    chinese: nextChinese
  };
}

export function updateSubjectLinks(
  state: StarIslandState,
  links: Partial<SubjectLinks>
): StarIslandState {
  return {
    ...state,
    subjectLinks: {
      chinese: migrateLegacySubjectUrl(
        links.chinese ?? state.subjectLinks.chinese,
        'chinese'
      ),
      english: migrateLegacySubjectUrl(
        links.english ?? state.subjectLinks.english,
        'english'
      ),
      mathMistakes: migrateLegacySubjectUrl(
        links.mathMistakes ?? state.subjectLinks.mathMistakes,
        'mathMistakes'
      )
    }
  };
}

export function updateChildProfile(
  state: StarIslandState,
  patch: { childName?: string; currentGrade?: GradeLevel }
): StarIslandState {
  const cleanedName = patch.childName !== undefined ? patch.childName.trim().slice(0, 16) : state.childName;
  return {
    ...state,
    childName: cleanedName || '小星星',
    currentGrade: patch.currentGrade ?? state.currentGrade
  };
}

export function exportStateJson(state: StarIslandState): string {
  return JSON.stringify(state, null, 2);
}

function isGradeLevel(v: unknown): v is GradeLevel {
  return v === 4 || v === 5 || v === 6;
}

function parseChineseState(raw: unknown): ChineseReadingState {
  const fallback = createDefaultChineseState();
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Record<string, unknown>;
  const completedStoryIds = Array.isArray(obj.completedStoryIds)
    ? Array.from(new Set(obj.completedStoryIds.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)))
    : [];
  const favoriteSentences = Array.isArray(obj.favoriteSentences)
    ? Array.from(new Set(obj.favoriteSentences.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)))
    : [];
  const readingDates = Array.isArray(obj.readingDates)
    ? Array.from(new Set(obj.readingDates.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)))
    : [];
  const storyNotes: Record<string, string> = {};
  if (obj.storyNotes && typeof obj.storyNotes === 'object') {
    for (const [k, v] of Object.entries(obj.storyNotes as Record<string, unknown>)) {
      if (typeof v === 'string' && v.trim()) {
        storyNotes[k] = v.trim().slice(0, 800);
      }
    }
  }
  const sentenceImitations = normalizeSentenceImitations(obj.sentenceImitations);
  const reciteProgress = normalizeReciteProgress(obj.reciteProgress);
  const dictationWrongWords = normalizeDictationWrongWords(obj.dictationWrongWords);
  const customDictationLists = normalizeCustomDictationLists(obj.customDictationLists);
  const poetryMasteredIds = normalizePoetryMasteredIds(obj.poetryMasteredIds);
  const readingCoachIds = normalizeReadingCoachIds(obj.readingCoachIds);
  const languageDrillStats = normalizeLanguageDrillStats(obj.languageDrillStats);
  const essayDrafts = normalizeChineseEssayDrafts(obj.essayDrafts);
  const classicalIds = normalizeClassicalIds(obj.classicalIds);
  const wordClinicStats = normalizeWordClinicStats(obj.wordClinicStats);
  const sentenceCraftStats = normalizeSentenceCraftStats(obj.sentenceCraftStats);
  const charAnnotationStats = normalizeCharAnnotationStats(obj.charAnnotationStats);
  const gardenClozeStats = normalizeGardenClozeStats(obj.gardenClozeStats);
  const classicBookStats = normalizeClassicBookStats(obj.classicBookStats);
  const reciteDictationStats = normalizeReciteDictationStats(obj.reciteDictationStats);
  const reciteReviewMap = normalizeReciteReviewMap(obj.reciteReviewMap);
  const mockExams = normalizeChineseMockExams(obj.mockExams);
  return {
    completedStoryIds,
    storyNotes,
    favoriteSentences,
    readingDates,
    ...(sentenceImitations ? { sentenceImitations } : {}),
    ...(reciteProgress ? { reciteProgress } : {}),
    ...(dictationWrongWords ? { dictationWrongWords } : {}),
    ...(customDictationLists ? { customDictationLists } : {}),
    ...(poetryMasteredIds ? { poetryMasteredIds } : {}),
    ...(readingCoachIds ? { readingCoachIds } : {}),
    ...(languageDrillStats ? { languageDrillStats } : {}),
    ...(essayDrafts ? { essayDrafts } : {}),
    ...(classicalIds ? { classicalIds } : {}),
    ...(wordClinicStats ? { wordClinicStats } : {}),
    ...(sentenceCraftStats ? { sentenceCraftStats } : {}),
    ...(charAnnotationStats ? { charAnnotationStats } : {}),
    ...(gardenClozeStats ? { gardenClozeStats } : {}),
    ...(classicBookStats ? { classicBookStats } : {}),
    ...(reciteDictationStats ? { reciteDictationStats } : {}),
    ...(reciteReviewMap ? { reciteReviewMap } : {}),
    ...(mockExams ? { mockExams } : {})
  };
}

export function importStateJson(
  raw: string
): { ok: true; state: StarIslandState } | { ok: false; error: string } {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: '备份文件内容不是有效的 JSON 对象。' };
    }
    const obj = parsed as Record<string, unknown>;
    if (obj.version !== 1) {
      return { ok: false, error: '备份版本不匹配，无法导入。' };
    }
    if (typeof obj.totalStars !== 'number' || !Number.isFinite(obj.totalStars) || obj.totalStars < 0) {
      return { ok: false, error: '星星数量格式不正确。' };
    }
    if (!isGradeLevel(obj.currentGrade)) {
      return { ok: false, error: '年级配置格式不正确（应为 4、5 或 6）。' };
    }

    const base = createDefaultState();
    const rawLinks = (obj.subjectLinks && typeof obj.subjectLinks === 'object'
      ? obj.subjectLinks
      : {}) as Record<string, unknown>;

    const completed: StarIslandState['completedLevels'] = {};
    if (obj.completedLevels && typeof obj.completedLevels === 'object') {
      for (const [k, v] of Object.entries(obj.completedLevels as Record<string, unknown>)) {
        if (v && typeof v === 'object') {
          const rec = v as Record<string, unknown>;
          completed[k] = {
            completedAt: typeof rec.completedAt === 'string' ? rec.completedAt : getLocalDateKey(),
            attempts: typeof rec.attempts === 'number' && rec.attempts > 0 ? Math.floor(rec.attempts) : 1,
            starsEarned: typeof rec.starsEarned === 'number' && rec.starsEarned >= 0 ? Math.floor(rec.starsEarned) : 0
          };
        }
      }
    }

    const dailyPlayDates = Array.isArray(obj.dailyPlayDates)
      ? obj.dailyPlayDates.filter((d): d is string => typeof d === 'string')
      : [];

    const curriculumMistakes = normalizeCurriculumMistakes(obj.curriculumMistakes);
    const mentalMath = normalizeMentalMathStats(obj.mentalMath);
    const focusStats = normalizeFocusStats(obj.focusStats);
    const mathMockExams = normalizeMathMockExams(obj.mathMockExams);
    const scienceCardIds = normalizeScienceCardIds(obj.scienceCardIds);
    const weeklyPlan = normalizeWeeklyPlan(obj.weeklyPlan);
    const alpacaRoom = normalizeAlpacaRoom(obj.alpacaRoom);
    const screenGuard = normalizeScreenGuard(obj.screenGuard);
    const examSprint = normalizeExamSprint(obj.examSprint);
    const wishRewards = normalizeWishRewards(obj.wishRewards);
    const studyMinutesByDate = normalizeStudyMinutesByDate(obj.studyMinutesByDate);
    const cultureCardIds = normalizeCultureCardIds(obj.cultureCardIds);
    const mistakeClearDates = normalizeMistakeClearDates(obj.mistakeClearDates);
    const guidedSessionDates = normalizeGuidedSessionDates(obj.guidedSessionDates) ?? [];
    const speedSprintStats = normalizeSpeedSprintStats(obj.speedSprintStats);
    const claimedBadgeIds = normalizeClaimedBadgeIds(obj.claimedBadgeIds);

    const restored: StarIslandState = {
      version: 1,
      childName:
        typeof obj.childName === 'string' && obj.childName.trim()
          ? obj.childName.trim().slice(0, 16)
          : base.childName,
      currentGrade: obj.currentGrade,
      totalStars: Math.floor(obj.totalStars),
      completedLevels: completed,
      ...(curriculumMistakes ? { curriculumMistakes } : {}),
      ...(mentalMath ? { mentalMath } : {}),
      ...(focusStats ? { focusStats } : {}),
      ...(mathMockExams ? { mathMockExams } : {}),
      ...(scienceCardIds ? { scienceCardIds } : {}),
      ...(weeklyPlan ? { weeklyPlan } : {}),
      ...(alpacaRoom ? { alpacaRoom } : {}),
      ...(screenGuard ? { screenGuard } : {}),
      ...(examSprint ? { examSprint } : {}),
      ...(wishRewards ? { wishRewards } : {}),
      ...(studyMinutesByDate ? { studyMinutesByDate } : {}),
      ...(cultureCardIds ? { cultureCardIds } : {}),
      ...(mistakeClearDates ? { mistakeClearDates } : {}),
      guidedSessionDates,
      childFocusMode: obj.childFocusMode === true,
      ...(speedSprintStats ? { speedSprintStats } : {}),
      ...(claimedBadgeIds ? { claimedBadgeIds } : {}),
      teacherRoundsCompleted:
        typeof obj.teacherRoundsCompleted === 'number' && obj.teacherRoundsCompleted >= 0
          ? Math.floor(obj.teacherRoundsCompleted)
          : 0,
      subjectLinks: {
        chinese: migrateLegacySubjectUrl(
          typeof rawLinks.chinese === 'string' ? rawLinks.chinese : '',
          'chinese'
        ),
        english: migrateLegacySubjectUrl(
          typeof rawLinks.english === 'string' ? rawLinks.english : '',
          'english'
        ),
        mathMistakes: migrateLegacySubjectUrl(
          typeof rawLinks.mathMistakes === 'string' ? rawLinks.mathMistakes : '',
          'mathMistakes'
        )
      },
      chinese: parseChineseState(obj.chinese),
      dailyPlayDates,
      eyeCareMode: obj.eyeCareMode === true,
      soundEnabled: obj.soundEnabled !== false
    };

    return { ok: true, state: restored };
  } catch {
    return { ok: false, error: '无法解析备份 JSON，请检查文件内容是否完整。' };
  }
}

export interface ImportMergedBackupResult {
  state: StarIslandState;
  addedLevels: number;
  addedStars: number;
  mergedKeys: string[];
}

function mergeDateListUnion(
  base: readonly string[],
  incoming: readonly string[],
  maxCount?: number
): string[] {
  const seen = new Set<string>();
  for (const item of [...base, ...incoming]) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (DATE_RE.test(trimmed)) seen.add(trimmed);
  }
  const sorted = Array.from(seen).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return maxCount !== undefined ? sorted.slice(-maxCount) : sorted;
}

function mergeStatsPair<
  T extends { totalCorrect: number; totalAnswered: number; sessions: number; lastDate: string }
>(
  base: T | undefined,
  inc: T | undefined,
  maxTotal: number
): T | undefined {
  if (!base && !inc) return undefined;
  if (!base) return inc;
  if (!inc) return base;
  const totalAnswered = clampInt(Math.max(base.totalAnswered, inc.totalAnswered), 0, maxTotal);
  const totalCorrect = Math.min(
    totalAnswered,
    clampInt(Math.max(base.totalCorrect, inc.totalCorrect), 0, maxTotal)
  );
  const lastDate = !base.lastDate
    ? inc.lastDate
    : !inc.lastDate
      ? base.lastDate
      : base.lastDate >= inc.lastDate
        ? base.lastDate
        : inc.lastDate;
  return {
    ...base,
    totalAnswered,
    totalCorrect,
    sessions: clampInt(Math.max(base.sessions, inc.sessions), 0, 100_000),
    lastDate
  };
}

/**
 * 以安全、非破坏性的并集合并方式将外部备份（局部或完整 StarIslandState）合入当前孩子状态：
 * - completedLevels 取并集（同关取较早 completedAt、较大 attempts 与 starsEarned）；
 * - totalStars 取当前、备份与合并后下限三者最大值，绝不回退星星；
 * - dailyPlayDates、studyMinutesByDate、chinese 下各模块记录全部安全并集合并；
 * - 保留当前孩子的偏好/名称/年级/极简模式，避免旧备份覆盖当前设备设置。
 */
export function importMergedBackupState(
  current: StarIslandState,
  incoming: Partial<StarIslandState> | null | undefined
): ImportMergedBackupResult {
  if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) {
    return {
      state: current,
      addedLevels: 0,
      addedStars: 0,
      mergedKeys: []
    };
  }

  const mergedKeys: string[] = [];
  let addedLevels = 0;

  // 1. completedLevels 并集
  const mergedLevels: StarIslandState['completedLevels'] = {};
  for (const [k, v] of Object.entries(current.completedLevels)) {
    if (!UNSAFE_IMITATION_KEYS.has(k) && v) {
      mergedLevels[k] = { ...v };
    }
  }
  let levelsChanged = false;
  if (
    incoming.completedLevels &&
    typeof incoming.completedLevels === 'object' &&
    !Array.isArray(incoming.completedLevels)
  ) {
    for (const [rawId, rawRec] of Object.entries(incoming.completedLevels)) {
      const levelId = cleanImitationKey(rawId);
      if (!levelId || !rawRec || typeof rawRec !== 'object' || Array.isArray(rawRec)) continue;
      const rec = rawRec as unknown as Record<string, unknown>;
      const incCompletedAt =
        typeof rec.completedAt === 'string' && rec.completedAt.trim()
          ? rec.completedAt.trim().slice(0, 40)
          : getLocalDateKey();
      const incAttempts = clampInt(
        typeof rec.attempts === 'number' ? rec.attempts : 1,
        1,
        100_000
      );
      const incStars = clampInt(typeof rec.starsEarned === 'number' ? rec.starsEarned : 0, 0, 10);
      const existing = Object.hasOwn(mergedLevels, levelId) ? mergedLevels[levelId] : undefined;
      if (!existing) {
        mergedLevels[levelId] = {
          completedAt: incCompletedAt,
          attempts: incAttempts,
          starsEarned: incStars
        };
        addedLevels += 1;
        levelsChanged = true;
      } else {
        const nextCompletedAt =
          existing.completedAt <= incCompletedAt ? existing.completedAt : incCompletedAt;
        const nextAttempts = Math.max(existing.attempts, incAttempts);
        const nextStars = Math.max(existing.starsEarned, incStars);
        if (
          nextCompletedAt !== existing.completedAt ||
          nextAttempts !== existing.attempts ||
          nextStars !== existing.starsEarned
        ) {
          mergedLevels[levelId] = {
            completedAt: nextCompletedAt,
            attempts: nextAttempts,
            starsEarned: nextStars
          };
          levelsChanged = true;
        }
      }
    }
  }
  if (levelsChanged) mergedKeys.push('completedLevels');

  // 2. teacherRoundsCompleted 取较大值
  const incomingTeacherRounds =
    typeof incoming.teacherRoundsCompleted === 'number' &&
    Number.isFinite(incoming.teacherRoundsCompleted)
      ? clampInt(incoming.teacherRoundsCompleted, 0, 100_000)
      : 0;
  const mergedTeacherRounds = Math.max(current.teacherRoundsCompleted, incomingTeacherRounds);
  if (mergedTeacherRounds > current.teacherRoundsCompleted) {
    mergedKeys.push('teacherRoundsCompleted');
  }

  // 3. dailyPlayDates 并集
  const incomingDailyDates = Array.isArray(incoming.dailyPlayDates)
    ? incoming.dailyPlayDates.filter((d): d is string => typeof d === 'string')
    : [];
  const mergedDailyDates = mergeDateListUnion(current.dailyPlayDates, incomingDailyDates);
  const currentDailySet = new Set(current.dailyPlayDates.map((d) => d.trim()));
  if (mergedDailyDates.some((d) => !currentDailySet.has(d))) {
    mergedKeys.push('dailyPlayDates');
  }

  // 4. chinese 全字段非破坏性合并
  const curC = current.chinese;
  const incC =
    incoming.chinese && typeof incoming.chinese === 'object' && !Array.isArray(incoming.chinese)
      ? parseChineseState(incoming.chinese)
      : null;

  let nextChinese: ChineseReadingState = { ...curC };
  if (incC) {
    const completedStoryIds = Array.from(
      new Set([...curC.completedStoryIds, ...incC.completedStoryIds])
    ).slice(0, 200);

    const storyNotes: Record<string, string> = { ...curC.storyNotes };
    for (const [sid, note] of Object.entries(incC.storyNotes)) {
      if (!UNSAFE_IMITATION_KEYS.has(sid) && !Object.hasOwn(storyNotes, sid) && note.trim()) {
        storyNotes[sid] = note.trim().slice(0, 800);
      }
    }

    const favoriteSentences = Array.from(
      new Set([...curC.favoriteSentences, ...incC.favoriteSentences])
    ).slice(0, 200);

    const readingDates = mergeDateListUnion(curC.readingDates, incC.readingDates);

    // sentenceImitations（当前已有保留，缺失补入）
    const mergedImitationsRaw: Record<string, string> = {
      ...(curC.sentenceImitations ?? {})
    };
    for (const [k, v] of Object.entries(incC.sentenceImitations ?? {})) {
      if (!Object.hasOwn(mergedImitationsRaw, k) && v.trim()) {
        mergedImitationsRaw[k] = v;
      }
    }
    const sentenceImitations = normalizeSentenceImitations(mergedImitationsRaw);

    // reciteProgress 并集
    const reciteRaw: Record<string, ChineseReciteProgress> = {};
    const reciteKeys = new Set([
      ...Object.keys(curC.reciteProgress ?? {}),
      ...Object.keys(incC.reciteProgress ?? {})
    ]);
    for (const key of reciteKeys) {
      if (UNSAFE_IMITATION_KEYS.has(key)) continue;
      const a = curC.reciteProgress?.[key];
      const b = incC.reciteProgress?.[key];
      if (!a && !b) continue;
      const total = Math.max(a?.total ?? 1, b?.total ?? 1);
      const updatedAt =
        a?.updatedAt && b?.updatedAt
          ? a.updatedAt >= b.updatedAt
            ? a.updatedAt
            : b.updatedAt
          : (a?.updatedAt ?? b?.updatedAt);
      reciteRaw[key] = {
        mastered: [...(a?.mastered ?? []), ...(b?.mastered ?? [])],
        total,
        ...(updatedAt ? { updatedAt } : {}),
        ...(a?.rewarded || b?.rewarded ? { rewarded: true } : {})
      };
    }
    const reciteProgress = normalizeReciteProgress(reciteRaw);

    // dictationWrongWords 并集
    const dictRaw: Record<string, string[]> = {};
    const dictKeys = new Set([
      ...Object.keys(curC.dictationWrongWords ?? {}),
      ...Object.keys(incC.dictationWrongWords ?? {})
    ]);
    for (const key of dictKeys) {
      if (UNSAFE_IMITATION_KEYS.has(key)) continue;
      dictRaw[key] = [
        ...(curC.dictationWrongWords?.[key] ?? []),
        ...(incC.dictationWrongWords?.[key] ?? [])
      ];
    }
    const dictationWrongWords = normalizeDictationWrongWords(dictRaw);

    const customDictationLists = normalizeCustomDictationLists([
      ...(curC.customDictationLists ?? []),
      ...(incC.customDictationLists ?? [])
    ]);
    const poetryMasteredIds = normalizePoetryMasteredIds([
      ...(curC.poetryMasteredIds ?? []),
      ...(incC.poetryMasteredIds ?? [])
    ]);
    const readingCoachIds = normalizeReadingCoachIds([
      ...(curC.readingCoachIds ?? []),
      ...(incC.readingCoachIds ?? [])
    ]);
    const classicalIds = normalizeClassicalIds([
      ...(curC.classicalIds ?? []),
      ...(incC.classicalIds ?? [])
    ]);

    // languageDrillStats
    const curLd = normalizeLanguageDrillStats(curC.languageDrillStats);
    const incLd = normalizeLanguageDrillStats(incC.languageDrillStats);
    const languageDrillStats: ChineseLanguageDrillStats | undefined =
      curLd && incLd
        ? (() => {
            const totalQuestions = clampInt(
              Math.max(curLd.totalQuestions, incLd.totalQuestions),
              0,
              1_000_000
            );
            return {
              sessions: clampInt(Math.max(curLd.sessions, incLd.sessions), 0, 100_000),
              totalQuestions,
              correctQuestions: Math.min(
                totalQuestions,
                clampInt(Math.max(curLd.correctQuestions, incLd.correctQuestions), 0, 1_000_000)
              ),
              bestStreak: clampInt(Math.max(curLd.bestStreak, incLd.bestStreak), 0, 10_000),
              lastDate:
                curLd.lastDate >= incLd.lastDate ? curLd.lastDate : incLd.lastDate
            };
          })()
        : (curLd ?? incLd);

    const essayDrafts = normalizeChineseEssayDrafts([
      ...(curC.essayDrafts ?? []),
      ...(incC.essayDrafts ?? [])
    ]);

    const wordClinicStats = mergeStatsPair(
      normalizeWordClinicStats(curC.wordClinicStats),
      normalizeWordClinicStats(incC.wordClinicStats),
      1_000_000
    );
    const sentenceCraftStats = mergeStatsPair(
      normalizeSentenceCraftStats(curC.sentenceCraftStats),
      normalizeSentenceCraftStats(incC.sentenceCraftStats),
      100_000
    );

    const curChar = normalizeCharAnnotationStats(curC.charAnnotationStats);
    const incChar = normalizeCharAnnotationStats(incC.charAnnotationStats);
    const charAnnotationStatsBase = mergeStatsPair(curChar, incChar, 100_000);
    const charAnnotationStats: PortalCharAnnotationStats | undefined = charAnnotationStatsBase
      ? {
          ...charAnnotationStatsBase,
          masteredIds: normalizeCharAnnotationMasteredIds([
            ...(curChar?.masteredIds ?? []),
            ...(incChar?.masteredIds ?? [])
          ])
        }
      : undefined;

    const curGarden = normalizeGardenClozeStats(curC.gardenClozeStats);
    const incGarden = normalizeGardenClozeStats(incC.gardenClozeStats);
    const gardenClozeStatsBase = mergeStatsPair(curGarden, incGarden, 100_000);
    const gardenClozeStats: PortalGardenClozeStats | undefined = gardenClozeStatsBase
      ? {
          ...gardenClozeStatsBase,
          masteredIds: normalizeGardenClozeMasteredIds([
            ...(curGarden?.masteredIds ?? []),
            ...(incGarden?.masteredIds ?? [])
          ])
        }
      : undefined;

    const curClassic = normalizeClassicBookStats(curC.classicBookStats);
    const incClassic = normalizeClassicBookStats(incC.classicBookStats);
    const classicBookStats: PortalClassicBookStats | undefined =
      curClassic && incClassic
        ? (() => {
            const totalAnswered = clampInt(
              Math.max(curClassic.totalAnswered, incClassic.totalAnswered),
              0,
              100_000
            );
            return {
              masteredIds: normalizeClassicBookMasteredIds([
                ...curClassic.masteredIds,
                ...incClassic.masteredIds
              ]),
              totalAnswered,
              totalCorrect: Math.min(
                totalAnswered,
                clampInt(Math.max(curClassic.totalCorrect, incClassic.totalCorrect), 0, 100_000)
              ),
              roundsCompleted: clampInt(
                Math.max(curClassic.roundsCompleted, incClassic.roundsCompleted),
                0,
                100_000
              ),
              updatedAt:
                curClassic.updatedAt >= incClassic.updatedAt
                  ? curClassic.updatedAt
                  : incClassic.updatedAt
            };
          })()
        : (curClassic ?? incClassic);

    const curReciteDict = normalizeReciteDictationStats(curC.reciteDictationStats);
    const incReciteDict = normalizeReciteDictationStats(incC.reciteDictationStats);
    const reciteDictationStats: PortalReciteDictationStats | undefined =
      curReciteDict && incReciteDict
        ? (() => {
            const incNewer =
              curReciteDict.updatedAt && incReciteDict.updatedAt
                ? incReciteDict.updatedAt >= curReciteDict.updatedAt
                : incReciteDict.updatedAt
                  ? true
                  : !curReciteDict.updatedAt;
            const newer = incNewer ? incReciteDict : curReciteDict;
            const older = incNewer ? curReciteDict : incReciteDict;
            const newerWrongSet = new Set(newer.wrongBlankIds);
            const newerMasteredSet = new Set(newer.masteredBlankIds);

            const masteredBlankIds = normalizeBoundedSafeIds(
              [...curReciteDict.masteredBlankIds, ...incReciteDict.masteredBlankIds].filter(
                (id) => !newerWrongSet.has(id)
              ),
              MAX_RECITE_DICTATION_MASTERED_IDS,
              64
            );
            const masteredSet = new Set(masteredBlankIds);
            const wrongBlankIds = normalizeBoundedSafeIds(
              [
                ...newer.wrongBlankIds,
                ...older.wrongBlankIds.filter(
                  (id) => !newerMasteredSet.has(id) && !masteredSet.has(id)
                )
              ],
              MAX_RECITE_DICTATION_WRONG_IDS,
              64
            );
            const totalAnswered = clampInt(
              Math.max(curReciteDict.totalAnswered, incReciteDict.totalAnswered),
              0,
              100_000
            );
            return {
              masteredBlankIds,
              wrongBlankIds,
              totalAnswered,
              totalCorrect: Math.min(
                totalAnswered,
                clampInt(
                  Math.max(curReciteDict.totalCorrect, incReciteDict.totalCorrect),
                  0,
                  100_000
                )
              ),
              roundsCompleted: clampInt(
                Math.max(curReciteDict.roundsCompleted, incReciteDict.roundsCompleted),
                0,
                100_000
              ),
              updatedAt: incNewer ? incReciteDict.updatedAt : curReciteDict.updatedAt
            };
          })()
        : (curReciteDict ?? incReciteDict);

    // reciteReviewMap
    const reviewRaw: Record<string, PortalReciteReviewEntry> = {
      ...(curC.reciteReviewMap ?? {})
    };
    for (const [k, v] of Object.entries(incC.reciteReviewMap ?? {})) {
      const existing = Object.hasOwn(reviewRaw, k) ? reviewRaw[k] : undefined;
      if (
        !existing ||
        v.reviewCount > existing.reviewCount ||
        (v.reviewCount === existing.reviewCount && v.lastReviewedAt > existing.lastReviewedAt)
      ) {
        reviewRaw[k] = { ...v };
      }
    }
    const reciteReviewMap = normalizeReciteReviewMap(reviewRaw);

    const mockExams = normalizeChineseMockExams([
      ...(curC.mockExams ?? []),
      ...(incC.mockExams ?? [])
    ]);

    nextChinese = {
      completedStoryIds,
      storyNotes,
      favoriteSentences,
      readingDates,
      ...(sentenceImitations ? { sentenceImitations } : {}),
      ...(reciteProgress ? { reciteProgress } : {}),
      ...(dictationWrongWords ? { dictationWrongWords } : {}),
      ...(customDictationLists ? { customDictationLists } : {}),
      ...(poetryMasteredIds ? { poetryMasteredIds } : {}),
      ...(readingCoachIds ? { readingCoachIds } : {}),
      ...(languageDrillStats ? { languageDrillStats } : {}),
      ...(essayDrafts ? { essayDrafts } : {}),
      ...(classicalIds ? { classicalIds } : {}),
      ...(wordClinicStats ? { wordClinicStats } : {}),
      ...(sentenceCraftStats ? { sentenceCraftStats } : {}),
      ...(charAnnotationStats ? { charAnnotationStats } : {}),
      ...(gardenClozeStats ? { gardenClozeStats } : {}),
      ...(classicBookStats ? { classicBookStats } : {}),
      ...(reciteDictationStats ? { reciteDictationStats } : {}),
      ...(reciteReviewMap ? { reciteReviewMap } : {}),
      ...(mockExams ? { mockExams } : {})
    };

    if (JSON.stringify(nextChinese) !== JSON.stringify(curC)) {
      mergedKeys.push('chinese');
    }
  }

  // 5. totalStars 取较大值（绝不回退，且不低于合并后的关卡/小老师/故事星数下限）
  const incomingStars =
    typeof incoming.totalStars === 'number' && Number.isFinite(incoming.totalStars)
      ? clampInt(incoming.totalStars, 0, 1_000_000)
      : 0;
  const levelStarsSum = Object.values(mergedLevels).reduce((sum, rec) => sum + rec.starsEarned, 0);
  const recomputedFloorStars =
    levelStarsSum + mergedTeacherRounds * 3 + nextChinese.completedStoryIds.length * 3;
  const nextTotalStars = Math.max(current.totalStars, incomingStars, recomputedFloorStars);
  const addedStars = Math.max(0, nextTotalStars - current.totalStars);
  if (addedStars > 0) {
    mergedKeys.push('totalStars');
  }

  // 6. studyMinutesByDate 按日取较大值
  const mergedStudyState = mergeStudyMinutesByDate(
    current,
    incoming.studyMinutesByDate as Record<string, number> | undefined
  );
  const nextStudyMinutesByDate = mergedStudyState.studyMinutesByDate;
  if (mergedStudyState !== current) {
    mergedKeys.push('studyMinutesByDate');
  }

  // 7. 其余可合并模块（curriculumMistakes, mentalMath, focusStats, mathMockExams, scienceCardIds, cultureCardIds, mistakeClearDates, guidedSessionDates, alpacaRoom, weeklyPlan, examSprint, wishRewards, screenGuard）
  const curMistakes = normalizeCurriculumMistakes(current.curriculumMistakes) ?? {};
  const incMistakes = normalizeCurriculumMistakes(incoming.curriculumMistakes) ?? {};
  const mergedMistakesRaw: Record<string, CurriculumMistakeEntry> = { ...curMistakes };
  for (const [k, incEntry] of Object.entries(incMistakes)) {
    const curEntry = Object.hasOwn(mergedMistakesRaw, k) ? mergedMistakesRaw[k] : undefined;
    if (!curEntry) {
      mergedMistakesRaw[k] = { ...incEntry };
    } else {
      const mastered =
        incEntry.lastWrongAt > curEntry.lastWrongAt
          ? incEntry.mastered === true
          : curEntry.lastWrongAt > incEntry.lastWrongAt
            ? curEntry.mastered === true
            : curEntry.mastered === true || incEntry.mastered === true;
      mergedMistakesRaw[k] = {
        count: Math.max(curEntry.count, incEntry.count),
        lastWrongAt: Math.max(curEntry.lastWrongAt, incEntry.lastWrongAt),
        mastered
      };
    }
  }
  const nextCurriculumMistakes = normalizeCurriculumMistakes(mergedMistakesRaw);
  if (JSON.stringify(nextCurriculumMistakes ?? null) !== JSON.stringify(current.curriculumMistakes ?? null)) {
    mergedKeys.push('curriculumMistakes');
  }

  // mentalMath
  const curMm = normalizeMentalMathStats(current.mentalMath);
  const incMm = normalizeMentalMathStats(incoming.mentalMath);
  const nextMentalMath: MentalMathStats | undefined =
    curMm && incMm
      ? (() => {
          const allDates = Array.from(
            new Set([...Object.keys(curMm.daily), ...Object.keys(incMm.daily)])
          )
            .sort((a, b) => (a < b ? 1 : a > b ? -1 : 0))
            .slice(0, MAX_DAILY_STATS_DAYS);
          const daily: Record<string, MentalMathDayStat> = {};
          for (const d of allDates) {
            const a = curMm.daily[d];
            const b = incMm.daily[d];
            if (a && b) {
              daily[d] = {
                rounds: Math.max(a.rounds, b.rounds),
                bestAccuracy: Math.max(a.bestAccuracy, b.bestAccuracy),
                bestStreak: Math.max(a.bestStreak, b.bestStreak),
                totalCorrect: Math.max(a.totalCorrect, b.totalCorrect),
                totalQuestions: Math.max(a.totalQuestions, b.totalQuestions)
              };
            } else if (a) {
              daily[d] = { ...a };
            } else if (b) {
              daily[d] = { ...b };
            }
          }
          const bestSeconds =
            curMm.bestSeconds !== undefined && incMm.bestSeconds !== undefined
              ? Math.min(curMm.bestSeconds, incMm.bestSeconds)
              : (curMm.bestSeconds ?? incMm.bestSeconds);
          return normalizeMentalMathStats({
            totalRounds: Math.max(curMm.totalRounds, incMm.totalRounds),
            bestAccuracy: Math.max(curMm.bestAccuracy, incMm.bestAccuracy),
            bestStreak: Math.max(curMm.bestStreak, incMm.bestStreak),
            ...(bestSeconds !== undefined ? { bestSeconds } : {}),
            daily
          });
        })()
      : (curMm ?? incMm);
  if (JSON.stringify(nextMentalMath ?? null) !== JSON.stringify(current.mentalMath ?? null)) {
    mergedKeys.push('mentalMath');
  }

  // focusStats
  const curFocus = normalizeFocusStats(current.focusStats);
  const incFocus = normalizeFocusStats(incoming.focusStats);
  const nextFocusStats: FocusStats | undefined =
    curFocus && incFocus
      ? (() => {
          const allDates = Array.from(
            new Set([...Object.keys(curFocus.daily), ...Object.keys(incFocus.daily)])
          )
            .sort((a, b) => (a < b ? 1 : a > b ? -1 : 0))
            .slice(0, MAX_DAILY_STATS_DAYS);
          const daily: Record<string, FocusDayStat> = {};
          for (const d of allDates) {
            const a = curFocus.daily[d];
            const b = incFocus.daily[d];
            if (a && b) {
              daily[d] = {
                sessions: Math.max(a.sessions, b.sessions),
                minutes: Math.max(a.minutes, b.minutes)
              };
            } else if (a) {
              daily[d] = { ...a };
            } else if (b) {
              daily[d] = { ...b };
            }
          }
          return normalizeFocusStats({
            totalSessions: Math.max(curFocus.totalSessions, incFocus.totalSessions),
            totalMinutes: Math.max(curFocus.totalMinutes, incFocus.totalMinutes),
            daily
          });
        })()
      : (curFocus ?? incFocus);
  if (JSON.stringify(nextFocusStats ?? null) !== JSON.stringify(current.focusStats ?? null)) {
    mergedKeys.push('focusStats');
  }

  const nextMathMockExams = normalizeMathMockExams([
    ...(current.mathMockExams ?? []),
    ...(Array.isArray(incoming.mathMockExams) ? incoming.mathMockExams : [])
  ]);
  if (JSON.stringify(nextMathMockExams ?? null) !== JSON.stringify(current.mathMockExams ?? null)) {
    mergedKeys.push('mathMockExams');
  }

  const nextScienceCardIds = normalizeScienceCardIds([
    ...(current.scienceCardIds ?? []),
    ...(Array.isArray(incoming.scienceCardIds) ? incoming.scienceCardIds : [])
  ]);
  if (JSON.stringify(nextScienceCardIds ?? null) !== JSON.stringify(current.scienceCardIds ?? null)) {
    mergedKeys.push('scienceCardIds');
  }

  const nextCultureCardIds = normalizeCultureCardIds([
    ...(current.cultureCardIds ?? []),
    ...(Array.isArray(incoming.cultureCardIds) ? incoming.cultureCardIds : [])
  ]);
  if (JSON.stringify(nextCultureCardIds ?? null) !== JSON.stringify(current.cultureCardIds ?? null)) {
    mergedKeys.push('cultureCardIds');
  }

  const nextMistakeClearDates = normalizeMistakeClearDates([
    ...(current.mistakeClearDates ?? []),
    ...(Array.isArray(incoming.mistakeClearDates) ? incoming.mistakeClearDates : [])
  ]);
  if (
    JSON.stringify(nextMistakeClearDates ?? null) !==
    JSON.stringify(current.mistakeClearDates ?? null)
  ) {
    mergedKeys.push('mistakeClearDates');
  }

  const nextGuidedSessionDates =
    normalizeGuidedSessionDates([
      ...(current.guidedSessionDates ?? []),
      ...(Array.isArray(incoming.guidedSessionDates) ? incoming.guidedSessionDates : [])
    ]) ?? [];
  if (
    JSON.stringify(nextGuidedSessionDates) !==
    JSON.stringify(current.guidedSessionDates ?? [])
  ) {
    mergedKeys.push('guidedSessionDates');
  }

  // alpacaRoom 并集
  const curRoom = normalizeAlpacaRoom(current.alpacaRoom);
  const incRoom = normalizeAlpacaRoom(incoming.alpacaRoom);
  const nextAlpacaRoom: AlpacaRoomState | undefined =
    curRoom && incRoom
      ? {
          unlockedIds: Array.from(
            new Set([...curRoom.unlockedIds, ...incRoom.unlockedIds])
          ).slice(0, MAX_ALPACA_ROOM_ITEMS),
          equipped: { ...incRoom.equipped, ...curRoom.equipped },
          spentStars: Math.max(curRoom.spentStars, incRoom.spentStars)
        }
      : (curRoom ?? incRoom);
  if (JSON.stringify(nextAlpacaRoom ?? null) !== JSON.stringify(current.alpacaRoom ?? null)) {
    mergedKeys.push('alpacaRoom');
  }

  // weeklyPlan（保留当前或更新的配置，completedByDate 按日并集）
  const curPlan = normalizeWeeklyPlan(current.weeklyPlan);
  const incPlan = normalizeWeeklyPlan(incoming.weeklyPlan);
  let nextWeeklyPlan: WeeklyPlanConfig | undefined = curPlan;
  if (curPlan && incPlan) {
    const winner =
      (incPlan.updatedAt ?? '') > (curPlan.updatedAt ?? '') ? incPlan : curPlan;
    const completedByDate: Record<string, string[]> = {};
    const allDates = Array.from(
      new Set([
        ...Object.keys(curPlan.completedByDate ?? {}),
        ...Object.keys(incPlan.completedByDate ?? {})
      ])
    )
      .sort((a, b) => (a < b ? 1 : a > b ? -1 : 0))
      .slice(0, MAX_WEEKLY_PLAN_COMPLETED_DAYS);
    for (const d of allDates) {
      const union = Array.from(
        new Set([
          ...(curPlan.completedByDate?.[d] ?? []),
          ...(incPlan.completedByDate?.[d] ?? [])
        ])
      ).slice(0, MAX_WEEKLY_PLAN_COMPLETED_PER_DAY);
      if (union.length > 0) completedByDate[d] = union;
    }
    nextWeeklyPlan = normalizeWeeklyPlan({
      ...winner,
      completedByDate
    });
  } else if (!curPlan && incPlan) {
    nextWeeklyPlan = incPlan;
  }
  if (JSON.stringify(nextWeeklyPlan ?? null) !== JSON.stringify(current.weeklyPlan ?? null)) {
    mergedKeys.push('weeklyPlan');
  }

  // examSprint
  const curSprint = normalizeExamSprint(current.examSprint);
  const incSprint = normalizeExamSprint(incoming.examSprint);
  let nextExamSprint: PortalExamSprint | undefined = curSprint;
  if (curSprint && incSprint) {
    const winner = incSprint.updatedAt > curSprint.updatedAt ? incSprint : curSprint;
    const completedDays =
      curSprint.examDate === incSprint.examDate
        ? Array.from(new Set([...curSprint.completedDays, ...incSprint.completedDays])).sort(
            (a, b) => a - b
          )
        : [...winner.completedDays];
    nextExamSprint = { ...winner, completedDays };
  } else if (!curSprint && incSprint) {
    nextExamSprint = incSprint;
  }
  if (JSON.stringify(nextExamSprint ?? null) !== JSON.stringify(current.examSprint ?? null)) {
    mergedKeys.push('examSprint');
  }

  // wishRewards
  const curWish = normalizeWishRewards(current.wishRewards);
  const incWish = normalizeWishRewards(incoming.wishRewards);
  let nextWishRewards: PortalWishRewards | undefined = curWish;
  if (curWish && incWish) {
    const winner = incWish.updatedAt > curWish.updatedAt ? incWish : curWish;
    nextWishRewards = normalizeWishRewards({
      ...winner,
      redemptions: [...curWish.redemptions, ...incWish.redemptions]
    });
  } else if (!curWish && incWish) {
    nextWishRewards = incWish;
  }
  if (JSON.stringify(nextWishRewards ?? null) !== JSON.stringify(current.wishRewards ?? null)) {
    mergedKeys.push('wishRewards');
  }

  // screenGuard（仅在当前缺失或备份更新时采纳；备份剥离了 unlockPin 时保留本机原口令）
  const curGuard = normalizeScreenGuard(current.screenGuard);
  const incGuard = normalizeScreenGuard(incoming.screenGuard);
  let nextScreenGuard =
    curGuard && incGuard
      ? (incGuard.updatedAt ?? '') > (curGuard.updatedAt ?? '')
        ? incGuard
        : curGuard
      : (curGuard ?? incGuard);
  if (
    nextScreenGuard &&
    nextScreenGuard === incGuard &&
    !incGuard.unlockPin &&
    curGuard?.unlockPin
  ) {
    nextScreenGuard = {
      ...incGuard,
      unlockPin: curGuard.unlockPin
    };
  }
  if (JSON.stringify(nextScreenGuard ?? null) !== JSON.stringify(current.screenGuard ?? null)) {
    mergedKeys.push('screenGuard');
  }

  // speedSprintStats
  const curSpeedSprint = normalizeSpeedSprintStats(current.speedSprintStats);
  const incSpeedSprint = normalizeSpeedSprintStats(incoming.speedSprintStats);
  const nextSpeedSprintStats: PortalSpeedSprintStats | undefined =
    curSpeedSprint && incSpeedSprint
      ? (() => {
          const incNewer =
            curSpeedSprint.updatedAt && incSpeedSprint.updatedAt
              ? incSpeedSprint.updatedAt >= curSpeedSprint.updatedAt
              : incSpeedSprint.updatedAt
                ? true
                : !curSpeedSprint.updatedAt;
          const totalAnswered = clampInt(
            Math.max(curSpeedSprint.totalAnswered, incSpeedSprint.totalAnswered),
            0,
            100_000
          );
          return {
            bestScore: Math.max(curSpeedSprint.bestScore, incSpeedSprint.bestScore),
            bestStreak: Math.max(curSpeedSprint.bestStreak, incSpeedSprint.bestStreak),
            totalRounds: Math.max(curSpeedSprint.totalRounds, incSpeedSprint.totalRounds),
            totalAnswered,
            totalCorrect: Math.min(
              totalAnswered,
              Math.max(curSpeedSprint.totalCorrect, incSpeedSprint.totalCorrect)
            ),
            weakCategoryIds: incNewer
              ? [...incSpeedSprint.weakCategoryIds]
              : [...curSpeedSprint.weakCategoryIds],
            updatedAt: incNewer ? incSpeedSprint.updatedAt : curSpeedSprint.updatedAt
          };
        })()
      : (curSpeedSprint ?? incSpeedSprint);
  if (
    JSON.stringify(nextSpeedSprintStats ?? null) !==
    JSON.stringify(current.speedSprintStats ?? null)
  ) {
    mergedKeys.push('speedSprintStats');
  }

  // claimedBadgeIds 并集去重上限 32
  const nextClaimedBadgeIds = normalizeClaimedBadgeIds([
    ...(current.claimedBadgeIds ?? []),
    ...(Array.isArray(incoming.claimedBadgeIds) ? incoming.claimedBadgeIds : [])
  ]);
  if (
    JSON.stringify(nextClaimedBadgeIds ?? null) !==
    JSON.stringify(current.claimedBadgeIds ?? null)
  ) {
    mergedKeys.push('claimedBadgeIds');
  }

  const nextState: StarIslandState = {
    ...current,
    totalStars: nextTotalStars,
    teacherRoundsCompleted: mergedTeacherRounds,
    completedLevels: mergedLevels,
    dailyPlayDates: mergedDailyDates,
    chinese: nextChinese,
    guidedSessionDates: nextGuidedSessionDates
  };

  if (nextCurriculumMistakes) nextState.curriculumMistakes = nextCurriculumMistakes;
  if (nextMentalMath) nextState.mentalMath = nextMentalMath;
  if (nextFocusStats) nextState.focusStats = nextFocusStats;
  if (nextMathMockExams) nextState.mathMockExams = nextMathMockExams;
  if (nextScienceCardIds) nextState.scienceCardIds = nextScienceCardIds;
  if (nextCultureCardIds) nextState.cultureCardIds = nextCultureCardIds;
  if (nextMistakeClearDates) nextState.mistakeClearDates = nextMistakeClearDates;
  if (nextStudyMinutesByDate) nextState.studyMinutesByDate = nextStudyMinutesByDate;
  if (nextAlpacaRoom) nextState.alpacaRoom = nextAlpacaRoom;
  if (nextWeeklyPlan) nextState.weeklyPlan = nextWeeklyPlan;
  if (nextExamSprint) nextState.examSprint = nextExamSprint;
  if (nextWishRewards) nextState.wishRewards = nextWishRewards;
  if (nextScreenGuard) nextState.screenGuard = nextScreenGuard;
  if (nextSpeedSprintStats) nextState.speedSprintStats = nextSpeedSprintStats;
  if (nextClaimedBadgeIds) nextState.claimedBadgeIds = nextClaimedBadgeIds;

  return {
    state: nextState,
    addedLevels,
    addedStars,
    mergedKeys
  };
}

export function loadStateFromBrowser(childId?: string | null): StarIslandState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createDefaultState();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const base = raw
      ? (() => {
          const res = importStateJson(raw);
          return res.ok ? res.state : createDefaultState();
        })()
      : createDefaultState();

    // 同步跨子模块共享的护眼状态与护眼时长锁配置
    const sharedEyeCare = readSharedEyeCare();
    if (sharedEyeCare !== null) {
      base.eyeCareMode = sharedEyeCare;
    }
    if (base.screenGuard) {
      syncScreenGuardToSharedStorage(base.screenGuard, childId);
    }
    syncChildFocusModeBroadcast(base.childFocusMode === true);

    // 若存在同源旧语文收藏键，平滑并入
    if (base.chinese.favoriteSentences.length === 0) {
      const legacyFavsRaw = window.localStorage.getItem('crg-favs');
      if (legacyFavsRaw) {
        try {
          const parsedFavs = JSON.parse(legacyFavsRaw);
          if (Array.isArray(parsedFavs)) {
            base.chinese.favoriteSentences = Array.from(
              new Set(parsedFavs.filter((x): x is string => typeof x === 'string' && x.trim().length > 0))
            );
          }
        } catch {
          // 忽略损坏的旧键
        }
      }
    }

    return base;
  } catch {
    return createDefaultState();
  }
}

export function saveStateToBrowser(state: StarIslandState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    writeSharedEyeCare(state.eyeCareMode);
    syncChildFocusModeBroadcast(state.childFocusMode === true);
  } catch {
    // 忽略隐私模式或配额异常，不打断游戏体验
  }
}

const UNSAFE_RECORD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function clampPortalGrade(grade?: number): GradeLevel {
  if (typeof grade !== 'number' || !Number.isFinite(grade)) return 4;
  const normalized = Math.trunc(grade);
  if (normalized <= 4) return 4;
  if (normalized >= 6) return 6;
  return 5;
}

function dedupeValidDates(dates: readonly string[]): string[] {
  const set = new Set<string>();
  for (const item of dates) {
    const trimmed = item.trim();
    if (DATE_RE.test(trimmed)) set.add(trimmed);
  }
  return Array.from(set).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

export function toPortalCloudState(state: StarIslandState): PortalCloudState {
  const completedLevels: PortalCloudState['completedLevels'] = {};
  for (const [levelId, rec] of Object.entries(state.completedLevels)) {
    const cleanId = levelId.trim().slice(0, 64);
    if (!cleanId || UNSAFE_RECORD_KEYS.has(cleanId) || !rec) continue;
    completedLevels[cleanId] = {
      completedAt: (rec.completedAt || getLocalDateKey()).trim().slice(0, 40) || getLocalDateKey(),
      attempts: Math.max(0, Math.min(100_000, Math.trunc(rec.attempts || 0))),
      starsEarned: Math.max(0, Math.min(10, Math.trunc(rec.starsEarned || 0)))
    };
  }

  const completedStoryIds = Array.from(
    new Set(
      state.chinese.completedStoryIds
        .map((id) => id.trim().slice(0, 64))
        .filter((id) => id.length > 0 && !UNSAFE_RECORD_KEYS.has(id))
    )
  ).slice(0, 200);

  const storyNotes: Record<string, string> = {};
  for (const [storyId, note] of Object.entries(state.chinese.storyNotes)) {
    const cleanId = storyId.trim().slice(0, 64);
    const cleanNote = typeof note === 'string' ? note.trim().slice(0, 1000) : '';
    if (!cleanId || UNSAFE_RECORD_KEYS.has(cleanId) || !cleanNote) continue;
    storyNotes[cleanId] = cleanNote;
  }

  const favoriteSentences = Array.from(
    new Set(
      state.chinese.favoriteSentences
        .map((s) => s.trim().slice(0, 200))
        .filter((s) => s.length > 0)
    )
  ).slice(0, 200);

  const sentenceImitations = normalizeSentenceImitations(state.chinese.sentenceImitations);
  const reciteProgress = normalizeReciteProgress(state.chinese.reciteProgress);
  const dictationWrongWords = normalizeDictationWrongWords(state.chinese.dictationWrongWords);
  const customDictationLists = normalizeCustomDictationLists(state.chinese.customDictationLists);
  const poetryMasteredIds = normalizePoetryMasteredIds(state.chinese.poetryMasteredIds);
  const readingCoachIds = normalizeReadingCoachIds(state.chinese.readingCoachIds);
  const languageDrillStats = normalizeLanguageDrillStats(state.chinese.languageDrillStats);
  const essayDrafts = normalizeChineseEssayDrafts(state.chinese.essayDrafts);
  const classicalIds = normalizeClassicalIds(state.chinese.classicalIds);
  const wordClinicStats = normalizeWordClinicStats(state.chinese.wordClinicStats);
  const sentenceCraftStats = normalizeSentenceCraftStats(state.chinese.sentenceCraftStats);
  const charAnnotationStats = normalizeCharAnnotationStats(state.chinese.charAnnotationStats);
  const gardenClozeStats = normalizeGardenClozeStats(state.chinese.gardenClozeStats);
  const classicBookStats = normalizeClassicBookStats(state.chinese.classicBookStats);
  const reciteDictationStats = normalizeReciteDictationStats(state.chinese.reciteDictationStats);
  const reciteReviewMap = normalizeReciteReviewMap(state.chinese.reciteReviewMap);
  const chineseMockExams = normalizeChineseMockExams(state.chinese.mockExams);
  const curriculumMistakes = normalizeCurriculumMistakes(state.curriculumMistakes);
  const mentalMath = normalizeMentalMathStats(state.mentalMath);
  const focusStats = normalizeFocusStats(state.focusStats);
  const normalizedMockExams = normalizeMathMockExams(state.mathMockExams);
  const mathMockExams: PortalCloudMathMockExam[] | undefined = normalizedMockExams
    ? normalizedMockExams.map((item) => ({
        id: item.id,
        grade: String(item.grade),
        term: item.term,
        score: item.score,
        total: item.total,
        durationSec: item.durationSec,
        completedAt: item.completedAt,
        ...(item.weakTags.length > 0 ? { weakTags: item.weakTags } : {})
      }))
    : undefined;
  const scienceCardIds = normalizeScienceCardIds(state.scienceCardIds);
  const weeklyPlan = normalizeWeeklyPlan(state.weeklyPlan);
  const alpacaRoom = normalizeAlpacaRoom(state.alpacaRoom);
  const screenGuard = normalizeScreenGuard(state.screenGuard);
  const examSprint = normalizeExamSprint(state.examSprint);
  const wishRewards = normalizeWishRewards(state.wishRewards);
  const studyMinutesByDate = normalizeStudyMinutesByDate(state.studyMinutesByDate);
  const cultureCardIds = normalizeCultureCardIds(state.cultureCardIds);
  const mistakeClearDates = normalizeMistakeClearDates(state.mistakeClearDates);
  const guidedSessionDates = normalizeGuidedSessionDates(state.guidedSessionDates);
  const speedSprintStats = normalizeSpeedSprintStats(state.speedSprintStats);
  const claimedBadgeIds = normalizeClaimedBadgeIds(state.claimedBadgeIds);

  return {
    currentGrade: clampPortalGrade(state.currentGrade),
    totalStars: Math.max(0, Math.min(1_000_000, Math.trunc(state.totalStars || 0))),
    teacherRoundsCompleted: Math.max(
      0,
      Math.min(100_000, Math.trunc(state.teacherRoundsCompleted || 0))
    ),
    completedLevels,
    ...(curriculumMistakes ? { curriculumMistakes } : {}),
    ...(mentalMath ? { mentalMath } : {}),
    ...(focusStats ? { focusStats } : {}),
    ...(mathMockExams ? { mathMockExams } : {}),
    ...(scienceCardIds ? { scienceCardIds } : {}),
    ...(weeklyPlan ? { weeklyPlan } : {}),
    ...(alpacaRoom ? { alpacaRoom } : {}),
    ...(screenGuard ? { screenGuard } : {}),
    ...(examSprint ? { examSprint } : {}),
    ...(wishRewards ? { wishRewards } : {}),
    ...(studyMinutesByDate ? { studyMinutesByDate } : {}),
    ...(cultureCardIds ? { cultureCardIds } : {}),
    ...(mistakeClearDates ? { mistakeClearDates } : {}),
    ...(guidedSessionDates ? { guidedSessionDates } : {}),
    childFocusMode: state.childFocusMode === true,
    ...(speedSprintStats ? { speedSprintStats } : {}),
    ...(claimedBadgeIds ? { claimedBadgeIds } : {}),
    chinese: {
      completedStoryIds,
      storyNotes,
      favoriteSentences,
      readingDates: dedupeValidDates(state.chinese.readingDates),
      ...(sentenceImitations ? { sentenceImitations } : {}),
      ...(reciteProgress ? { reciteProgress } : {}),
      ...(dictationWrongWords ? { dictationWrongWords } : {}),
      ...(customDictationLists ? { customDictationLists } : {}),
      ...(poetryMasteredIds ? { poetryMasteredIds } : {}),
      ...(readingCoachIds ? { readingCoachIds } : {}),
      ...(languageDrillStats ? { languageDrillStats } : {}),
      ...(essayDrafts ? { essayDrafts } : {}),
      ...(classicalIds ? { classicalIds } : {}),
      ...(wordClinicStats ? { wordClinicStats } : {}),
      ...(sentenceCraftStats ? { sentenceCraftStats } : {}),
      ...(charAnnotationStats ? { charAnnotationStats } : {}),
      ...(gardenClozeStats ? { gardenClozeStats } : {}),
      ...(classicBookStats ? { classicBookStats } : {}),
      ...(reciteDictationStats ? { reciteDictationStats } : {}),
      ...(reciteReviewMap ? { reciteReviewMap } : {}),
      ...(chineseMockExams ? { mockExams: chineseMockExams } : {})
    },
    dailyPlayDates: dedupeValidDates(state.dailyPlayDates),
    preferences: {
      soundEnabled: state.soundEnabled !== false,
      eyeCareMode: state.eyeCareMode === true
    }
  };
}

export function applyPortalCloudState(
  base: StarIslandState,
  cloud: PortalCloudState,
  childNickname?: string,
  childId?: string | null
): StarIslandState {
  const cleanedName = childNickname ? childNickname.trim().slice(0, 16) : '';
  const cloudImitations = normalizeSentenceImitations(cloud.chinese.sentenceImitations);
  const cloudRecite = normalizeReciteProgress(cloud.chinese.reciteProgress);
  const cloudDictation = normalizeDictationWrongWords(cloud.chinese.dictationWrongWords);
  const cloudCustomDictation = normalizeCustomDictationLists(cloud.chinese.customDictationLists);
  const cloudPoetryMastered = normalizePoetryMasteredIds(cloud.chinese.poetryMasteredIds);
  const cloudReadingCoach = normalizeReadingCoachIds(cloud.chinese.readingCoachIds);
  const cloudLanguageDrill = normalizeLanguageDrillStats(cloud.chinese.languageDrillStats);
  const cloudEssayDrafts = normalizeChineseEssayDrafts(cloud.chinese.essayDrafts);
  const cloudClassicalIds = normalizeClassicalIds(cloud.chinese.classicalIds);
  const cloudWordClinicStats = normalizeWordClinicStats(cloud.chinese.wordClinicStats);
  const cloudSentenceCraftStats = normalizeSentenceCraftStats(cloud.chinese.sentenceCraftStats);
  const cloudCharAnnotationStats = normalizeCharAnnotationStats(cloud.chinese.charAnnotationStats);
  const cloudGardenClozeStats = normalizeGardenClozeStats(cloud.chinese.gardenClozeStats);
  const cloudClassicBookStats = normalizeClassicBookStats(cloud.chinese.classicBookStats);
  const cloudReciteDictationStats = normalizeReciteDictationStats(
    cloud.chinese.reciteDictationStats
  );
  const cloudReciteReviewMap = normalizeReciteReviewMap(cloud.chinese.reciteReviewMap);
  const cloudChineseMockExams = normalizeChineseMockExams(cloud.chinese.mockExams);
  const cloudMistakes = normalizeCurriculumMistakes(cloud.curriculumMistakes);
  const cloudMentalMath = normalizeMentalMathStats(cloud.mentalMath);
  const cloudFocusStats = normalizeFocusStats(cloud.focusStats);
  const cloudMockExams = normalizeMathMockExams(cloud.mathMockExams);
  const cloudScienceCards = normalizeScienceCardIds(cloud.scienceCardIds);
  const cloudWeeklyPlan = normalizeWeeklyPlan(cloud.weeklyPlan);
  const cloudAlpacaRoom = normalizeAlpacaRoom(cloud.alpacaRoom);
  const cloudScreenGuard = normalizeScreenGuard(cloud.screenGuard);
  const cloudExamSprint = normalizeExamSprint(cloud.examSprint);
  const cloudWishRewards = normalizeWishRewards(cloud.wishRewards);
  const cloudStudyMinutes = normalizeStudyMinutesByDate(cloud.studyMinutesByDate);
  const cloudCultureCardIds = normalizeCultureCardIds(cloud.cultureCardIds);
  const cloudMistakeClearDates = normalizeMistakeClearDates(cloud.mistakeClearDates);
  const cloudGuidedSessionDates = normalizeGuidedSessionDates(cloud.guidedSessionDates);
  const cloudSpeedSprintStats = normalizeSpeedSprintStats(cloud.speedSprintStats);
  const cloudClaimedBadgeIds = normalizeClaimedBadgeIds(cloud.claimedBadgeIds);
  const nextState: StarIslandState = {
    ...base,
    version: 1,
    childName: cleanedName || base.childName,
    currentGrade: clampPortalGrade(cloud.currentGrade),
    totalStars: Math.max(0, Math.trunc(cloud.totalStars)),
    teacherRoundsCompleted: Math.max(0, Math.trunc(cloud.teacherRoundsCompleted)),
    completedLevels: { ...cloud.completedLevels },
    chinese: {
      completedStoryIds: [...cloud.chinese.completedStoryIds],
      storyNotes: { ...cloud.chinese.storyNotes },
      favoriteSentences: [...cloud.chinese.favoriteSentences],
      readingDates: [...cloud.chinese.readingDates],
      ...(cloudImitations ? { sentenceImitations: cloudImitations } : {}),
      ...(cloudRecite ? { reciteProgress: cloudRecite } : {}),
      ...(cloudDictation ? { dictationWrongWords: cloudDictation } : {}),
      ...(cloudCustomDictation ? { customDictationLists: cloudCustomDictation } : {}),
      ...(cloudPoetryMastered ? { poetryMasteredIds: cloudPoetryMastered } : {}),
      ...(cloudReadingCoach ? { readingCoachIds: cloudReadingCoach } : {}),
      ...(cloudLanguageDrill ? { languageDrillStats: cloudLanguageDrill } : {}),
      ...(cloudEssayDrafts ? { essayDrafts: cloudEssayDrafts } : {}),
      ...(cloudClassicalIds ? { classicalIds: cloudClassicalIds } : {}),
      ...(cloudWordClinicStats ? { wordClinicStats: cloudWordClinicStats } : {}),
      ...(cloudSentenceCraftStats ? { sentenceCraftStats: cloudSentenceCraftStats } : {}),
      ...(cloudCharAnnotationStats ? { charAnnotationStats: cloudCharAnnotationStats } : {}),
      ...(cloudGardenClozeStats ? { gardenClozeStats: cloudGardenClozeStats } : {}),
      ...(cloudClassicBookStats ? { classicBookStats: cloudClassicBookStats } : {}),
      ...(cloudReciteDictationStats ? { reciteDictationStats: cloudReciteDictationStats } : {}),
      ...(cloudReciteReviewMap ? { reciteReviewMap: cloudReciteReviewMap } : {}),
      ...(cloudChineseMockExams ? { mockExams: cloudChineseMockExams } : {})
    },
    dailyPlayDates: [...cloud.dailyPlayDates],
    childFocusMode: cloud.childFocusMode === true,
    soundEnabled: cloud.preferences.soundEnabled !== false,
    eyeCareMode: cloud.preferences.eyeCareMode === true
  };
  if (cloudMistakes) {
    nextState.curriculumMistakes = cloudMistakes;
  } else {
    delete nextState.curriculumMistakes;
  }
  if (cloudMentalMath) {
    nextState.mentalMath = cloudMentalMath;
  } else {
    delete nextState.mentalMath;
  }
  if (cloudFocusStats) {
    nextState.focusStats = cloudFocusStats;
  } else {
    delete nextState.focusStats;
  }
  if (cloudMockExams) {
    nextState.mathMockExams = cloudMockExams;
  } else {
    delete nextState.mathMockExams;
  }
  if (cloudScienceCards) {
    nextState.scienceCardIds = cloudScienceCards;
  } else {
    delete nextState.scienceCardIds;
  }
  if (cloudWeeklyPlan) {
    nextState.weeklyPlan = cloudWeeklyPlan;
  } else {
    delete nextState.weeklyPlan;
  }
  if (cloudAlpacaRoom) {
    nextState.alpacaRoom = cloudAlpacaRoom;
  } else {
    delete nextState.alpacaRoom;
  }
  if (cloudScreenGuard) {
    nextState.screenGuard = cloudScreenGuard;
  } else {
    delete nextState.screenGuard;
  }
  if (cloudExamSprint) {
    nextState.examSprint = cloudExamSprint;
  } else {
    delete nextState.examSprint;
  }
  if (cloudWishRewards) {
    nextState.wishRewards = cloudWishRewards;
  } else {
    delete nextState.wishRewards;
  }
  if (cloudStudyMinutes) {
    nextState.studyMinutesByDate = cloudStudyMinutes;
    if (typeof window !== 'undefined' && window.localStorage) {
      const targetChild = resolveActiveChildKeyForStorage(childId);
      for (const [dateKey, mins] of Object.entries(cloudStudyMinutes)) {
        recordStudyMinutesHistory(dateKey, mins, targetChild);
      }
    }
  } else {
    delete nextState.studyMinutesByDate;
  }
  if (cloudCultureCardIds) {
    nextState.cultureCardIds = cloudCultureCardIds;
  } else {
    delete nextState.cultureCardIds;
  }
  if (cloudMistakeClearDates) {
    nextState.mistakeClearDates = cloudMistakeClearDates;
  } else {
    delete nextState.mistakeClearDates;
  }
  if (cloudSpeedSprintStats) {
    nextState.speedSprintStats = cloudSpeedSprintStats;
  } else {
    delete nextState.speedSprintStats;
  }
  if (cloudClaimedBadgeIds) {
    nextState.claimedBadgeIds = cloudClaimedBadgeIds;
  } else {
    delete nextState.claimedBadgeIds;
  }
  nextState.guidedSessionDates = cloudGuidedSessionDates ?? [];
  syncScreenGuardToSharedStorage(cloudScreenGuard, childId);
  syncChildFocusModeBroadcast(nextState.childFocusMode === true);
  return nextState;
}
