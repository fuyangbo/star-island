import {
  CURRICULUM_CATALOG,
  findCurriculumCatalogEntry
} from '../data/curriculumCatalog';
import type {
  ChineseReadingState,
  ChineseReciteProgress,
  CurriculumCatalogEntry,
  CurriculumMistakeEntry,
  GradeLevel,
  StarIslandState,
  SubjectLinks
} from '../types/game';
import type { PortalCloudState } from '../utils/authClient';
import { readSharedEyeCare, writeSharedEyeCare } from '../utils/eyeCareSync';

export const STORAGE_KEY = 'star-island:v1';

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
    teacherRoundsCompleted: 0,
    subjectLinks: { ...DEFAULT_SUBJECT_LINKS },
    chinese: createDefaultChineseState(),
    dailyPlayDates: [],
    eyeCareMode: false,
    soundEnabled: true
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
  return {
    completedStoryIds,
    storyNotes,
    favoriteSentences,
    readingDates,
    ...(sentenceImitations ? { sentenceImitations } : {}),
    ...(reciteProgress ? { reciteProgress } : {}),
    ...(dictationWrongWords ? { dictationWrongWords } : {})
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

export function loadStateFromBrowser(): StarIslandState {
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

    // 同步跨子模块共享的护眼状态
    const sharedEyeCare = readSharedEyeCare();
    if (sharedEyeCare !== null) {
      base.eyeCareMode = sharedEyeCare;
    }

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
  } catch {
    // 忽略隐私模式或配额异常，不打断游戏体验
  }
}

const UNSAFE_RECORD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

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
  const curriculumMistakes = normalizeCurriculumMistakes(state.curriculumMistakes);

  return {
    currentGrade: clampPortalGrade(state.currentGrade),
    totalStars: Math.max(0, Math.min(1_000_000, Math.trunc(state.totalStars || 0))),
    teacherRoundsCompleted: Math.max(
      0,
      Math.min(100_000, Math.trunc(state.teacherRoundsCompleted || 0))
    ),
    completedLevels,
    ...(curriculumMistakes ? { curriculumMistakes } : {}),
    chinese: {
      completedStoryIds,
      storyNotes,
      favoriteSentences,
      readingDates: dedupeValidDates(state.chinese.readingDates),
      ...(sentenceImitations ? { sentenceImitations } : {}),
      ...(reciteProgress ? { reciteProgress } : {}),
      ...(dictationWrongWords ? { dictationWrongWords } : {})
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
  childNickname?: string
): StarIslandState {
  const cleanedName = childNickname ? childNickname.trim().slice(0, 16) : '';
  const cloudImitations = normalizeSentenceImitations(cloud.chinese.sentenceImitations);
  const cloudRecite = normalizeReciteProgress(cloud.chinese.reciteProgress);
  const cloudDictation = normalizeDictationWrongWords(cloud.chinese.dictationWrongWords);
  const cloudMistakes = normalizeCurriculumMistakes(cloud.curriculumMistakes);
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
      ...(cloudDictation ? { dictationWrongWords: cloudDictation } : {})
    },
    dailyPlayDates: [...cloud.dailyPlayDates],
    soundEnabled: cloud.preferences.soundEnabled !== false,
    eyeCareMode: cloud.preferences.eyeCareMode === true
  };
  if (cloudMistakes) {
    nextState.curriculumMistakes = cloudMistakes;
  } else {
    delete nextState.curriculumMistakes;
  }
  return nextState;
}
