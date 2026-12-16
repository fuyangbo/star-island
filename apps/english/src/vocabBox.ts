export interface EnglishVocabItem {
  id: string;
  en: string;
  zh: string;
  audio?: string;
  source?: string;
  mastered?: boolean;
  addedAt: string;
  /** 艾宾浩斯巩固阶段（0..5；5 表示已稳固掌握） */
  reviewStage?: number;
  /** 下次复测日期（YYYY-MM-DD，北京时间自然日） */
  nextReviewDate?: string;
  /** 最近一次复习日期（YYYY-MM-DD，北京时间自然日） */
  lastReviewedAt?: string;
}

export type VocabFilter = 'due' | 'pending' | 'all' | 'mastered';
export type FlashcardMode = 'listen-guess' | 'zh-to-en';

export interface VocabInput {
  en: string;
  zh: string;
  audio?: string;
  source?: string;
  mastered?: boolean;
  addedAt?: string;
  reviewStage?: number;
  nextReviewDate?: string;
  lastReviewedAt?: string;
}

export const VOCAB_REVIEW_INTERVALS_DAYS = [1, 2, 4, 7, 15] as const;
export const MAX_VOCAB_ITEMS = 150;
export const LOCAL_VOCAB_STORAGE_PREFIX = 'star-os:english-vocab:';
export const LOCAL_VOCAB_DIRTY_PREFIX = 'star-os:english-vocab-dirty:';

const VOCAB_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const BEIJING_OFFSET_MS = 8 * 60 * 60 * 1000;

/**
 * 纯 UTC+8 偏移计算北京时间自然日（YYYY-MM-DD），不依赖客户端本地时区。
 */
export function getBeijingDateString(nowMs = Date.now()): string {
  const safeMs = Number.isFinite(nowMs) ? nowMs : Date.now();
  const d = new Date(safeMs + BEIJING_OFFSET_MS);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * 基于纯日期（YYYY-MM-DD）按自然日加减天数，不依赖客户端本地时区与夏令时。
 */
export function addBeijingDays(dateStr: string, days: number): string {
  const trimmed = dateStr.trim();
  const base = VOCAB_DATE_PATTERN.test(trimmed) ? trimmed : getBeijingDateString();
  const [yStr, mStr, dStr] = base.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  const delta = Number.isFinite(days) ? Math.trunc(days) : 0;
  const shifted = new Date(Date.UTC(year, month - 1, day + delta));
  const yyyy = shifted.getUTCFullYear();
  const mm = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(shifted.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function normalizeVocabDate(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!VOCAB_DATE_PATTERN.test(trimmed)) return undefined;
  return trimmed;
}

function normalizeReviewStage(raw: unknown): number | undefined {
  if (typeof raw !== 'number' || !Number.isInteger(raw)) return undefined;
  if (raw < 0 || raw > 5) return undefined;
  return raw;
}

/**
 * 判断生词卡在指定北京时间自然日是否到期需要复习。
 * 已掌握的词卡返回 false；未掌握且缺少 nextReviewDate（兼容旧词卡）或已到期返回 true。
 */
export function isVocabDueToday(
  item: EnglishVocabItem,
  todayDate = getBeijingDateString(),
): boolean {
  if (item.mastered) return false;
  const nextDate = normalizeVocabDate(item.nextReviewDate);
  if (!nextDate) return true;
  const today = normalizeVocabDate(todayDate) ?? getBeijingDateString();
  return nextDate <= today;
}

/**
 * 生成适合孩子与家长阅读的艾宾浩斯复习阶段徽章文案。
 */
export function getVocabStageLabel(
  item: EnglishVocabItem,
  todayDate = getBeijingDateString(),
): string {
  if (item.mastered) return '已稳固掌握';
  const stage = normalizeReviewStage(item.reviewStage) ?? 0;
  const nextDate = normalizeVocabDate(item.nextReviewDate);
  if (isVocabDueToday(item, todayDate)) {
    return stage > 0 ? `第 ${stage} 轮 · 今日待巩固` : '今日待巩固';
  }
  if (nextDate) {
    return stage > 0 ? `第 ${stage} 轮 · ${nextDate} 复测` : `明日再练 · ${nextDate} 复测`;
  }
  return '今日待巩固';
}

/**
 * 记录一次艾宾浩斯复习结果：
 * - remembered = true：阶段 +1（0→1→2→3→4→5），满 5 阶自动标为已掌握；否则按 [1, 2, 4, 7, 15] 天阶梯安排下次复测。
 * - remembered = false：重置到第 0 阶段并安排明天（+1 天）复测。
 */
export function recordVocabReviewResult(
  items: readonly EnglishVocabItem[],
  id: string,
  remembered: boolean,
  todayDate = getBeijingDateString(),
): EnglishVocabItem[] {
  const today = normalizeVocabDate(todayDate) ?? getBeijingDateString();
  return items.map((item) => {
    if (item.id !== id) return item;
    const { nextReviewDate: _prevNext, ...rest } = item;
    if (remembered) {
      const currentStage = normalizeReviewStage(item.reviewStage) ?? 0;
      const nextStage = Math.min(5, Math.max(0, currentStage) + 1);
      if (nextStage >= 5) {
        return {
          ...rest,
          mastered: true,
          reviewStage: 5,
          lastReviewedAt: today,
        };
      }
      const intervalDays = VOCAB_REVIEW_INTERVALS_DAYS[nextStage - 1] ?? 1;
      return {
        ...rest,
        mastered: false,
        reviewStage: nextStage,
        nextReviewDate: addBeijingDays(today, intervalDays),
        lastReviewedAt: today,
      };
    }
    return {
      ...rest,
      mastered: false,
      reviewStage: 0,
      nextReviewDate: addBeijingDays(today, 1),
      lastReviewedAt: today,
    };
  });
}

export function normalizeVocabEn(en: string): string {
  return en.trim().replace(/\s+/g, ' ').slice(0, 140);
}

export function normalizeVocabZh(zh: string): string {
  return zh.trim().slice(0, 140);
}

export function vocabKey(en: string): string {
  return normalizeVocabEn(en).toLowerCase();
}

export function buildVocabId(en: string): string {
  const key = vocabKey(en);
  const slug = key
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `vb-${slug || 'item'}`;
}

export function normalizeVocabAudio(audio?: string): string | undefined {
  if (typeof audio !== 'string') return undefined;
  let trimmed = audio.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/english/audio/')) {
    trimmed = trimmed.slice('/english'.length);
  }
  if (!trimmed.startsWith('/')) return undefined;
  return trimmed.slice(0, 180);
}

export function resolveWordAudioPath(bookId: string, wordIndex: number): string {
  return `/audio/games/${bookId}-word-${wordIndex}.m4a`;
}

export function resolveSentenceAudioPath(
  bookId: string,
  level: 'easy' | 'challenge',
  index: number,
): string {
  return `/audio/games/${bookId}-${level}-sentence-${index}.m4a`;
}

export function normalizeVocabList(
  raw: unknown,
  fallbackDate = getBeijingDateString(),
): EnglishVocabItem[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: EnglishVocabItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const item = entry as Record<string, unknown>;
    const en = typeof item.en === 'string' ? normalizeVocabEn(item.en) : '';
    const zh = typeof item.zh === 'string' ? normalizeVocabZh(item.zh) : '';
    if (!en || !zh) continue;
    const key = vocabKey(en);
    if (seen.has(key)) continue;
    seen.add(key);
    const id =
      typeof item.id === 'string' && item.id.trim()
        ? item.id.trim().slice(0, 80)
        : buildVocabId(en);
    const audio = normalizeVocabAudio(
      typeof item.audio === 'string' ? item.audio : undefined,
    );
    const source =
      typeof item.source === 'string' && item.source.trim()
        ? item.source.trim().slice(0, 80)
        : undefined;
    const addedAt =
      typeof item.addedAt === 'string' && item.addedAt.trim()
        ? item.addedAt.trim().slice(0, 32)
        : fallbackDate;
    const reviewStage = normalizeReviewStage(item.reviewStage);
    const nextReviewDate = normalizeVocabDate(item.nextReviewDate);
    const lastReviewedAt = normalizeVocabDate(item.lastReviewedAt);
    out.push({
      id,
      en,
      zh,
      ...(audio ? { audio } : {}),
      ...(source ? { source } : {}),
      mastered: Boolean(item.mastered),
      addedAt,
      ...(reviewStage !== undefined ? { reviewStage } : {}),
      ...(nextReviewDate ? { nextReviewDate } : {}),
      ...(lastReviewedAt ? { lastReviewedAt } : {}),
    });
    if (out.length >= MAX_VOCAB_ITEMS) break;
  }
  return out;
}

export function hasVocabItem(
  items: readonly EnglishVocabItem[],
  en: string,
): boolean {
  const key = vocabKey(en);
  if (!key) return false;
  return items.some((item) => vocabKey(item.en) === key);
}

export function upsertVocabItem(
  items: readonly EnglishVocabItem[],
  input: VocabInput,
  todayStr = getBeijingDateString(),
): {
  items: EnglishVocabItem[];
  added: boolean;
  updated: boolean;
  item: EnglishVocabItem | null;
} {
  const en = normalizeVocabEn(input.en);
  const zh = normalizeVocabZh(input.zh);
  if (!en || !zh) {
    return { items: [...items], added: false, updated: false, item: null };
  }
  const key = vocabKey(en);
  const audio = normalizeVocabAudio(input.audio);
  const source =
    typeof input.source === 'string' && input.source.trim()
      ? input.source.trim().slice(0, 80)
      : undefined;
  const reviewStage = normalizeReviewStage(input.reviewStage);
  const nextReviewDate = normalizeVocabDate(input.nextReviewDate);
  const lastReviewedAt = normalizeVocabDate(input.lastReviewedAt);

  const existingIndex = items.findIndex((entry) => vocabKey(entry.en) === key);
  if (existingIndex >= 0) {
    const prev = items[existingIndex]!;
    const merged: EnglishVocabItem = {
      ...prev,
      en,
      zh,
      ...(audio ? { audio } : prev.audio ? { audio: prev.audio } : {}),
      ...(source ? { source } : prev.source ? { source: prev.source } : {}),
      mastered:
        input.mastered !== undefined ? Boolean(input.mastered) : Boolean(prev.mastered),
      ...(reviewStage !== undefined ? { reviewStage } : {}),
      ...(nextReviewDate ? { nextReviewDate } : {}),
      ...(lastReviewedAt ? { lastReviewedAt } : {}),
    };
    const next = items.map((entry, idx) => (idx === existingIndex ? merged : entry));
    const changed =
      merged.en !== prev.en ||
      merged.zh !== prev.zh ||
      merged.audio !== prev.audio ||
      merged.source !== prev.source ||
      Boolean(merged.mastered) !== Boolean(prev.mastered) ||
      merged.reviewStage !== prev.reviewStage ||
      merged.nextReviewDate !== prev.nextReviewDate ||
      merged.lastReviewedAt !== prev.lastReviewedAt;
    return { items: next, added: false, updated: changed, item: merged };
  }

  const created: EnglishVocabItem = {
    id: buildVocabId(en),
    en,
    zh,
    ...(audio ? { audio } : {}),
    ...(source ? { source } : {}),
    mastered: Boolean(input.mastered),
    addedAt: input.addedAt?.trim() ? input.addedAt.trim().slice(0, 32) : todayStr,
    ...(reviewStage !== undefined ? { reviewStage } : {}),
    ...(nextReviewDate ? { nextReviewDate } : {}),
    ...(lastReviewedAt ? { lastReviewedAt } : {}),
  };
  const next = [created, ...items].slice(0, MAX_VOCAB_ITEMS);
  return { items: next, added: true, updated: false, item: created };
}

export function removeVocabItem(
  items: readonly EnglishVocabItem[],
  idOrEn: string,
): EnglishVocabItem[] {
  const trimmed = idOrEn.trim();
  const key = vocabKey(trimmed);
  return items.filter((item) => item.id !== trimmed && vocabKey(item.en) !== key);
}

export function toggleVocabMastered(
  items: readonly EnglishVocabItem[],
  id: string,
  todayDate = getBeijingDateString(),
): EnglishVocabItem[] {
  const today = normalizeVocabDate(todayDate) ?? getBeijingDateString();
  return items.map((item) => {
    if (item.id !== id) return item;
    const { nextReviewDate: _prevNext, ...rest } = item;
    if (!item.mastered) {
      return {
        ...rest,
        mastered: true,
        reviewStage: 5,
        lastReviewedAt: today,
      };
    }
    return {
      ...rest,
      mastered: false,
      reviewStage: 0,
    };
  });
}

export function sortVocabItems(
  items: readonly EnglishVocabItem[],
  todayDate = getBeijingDateString(),
): EnglishVocabItem[] {
  const today = normalizeVocabDate(todayDate) ?? getBeijingDateString();
  return [...items].sort((a, b) => {
    const masteredA = a.mastered ? 1 : 0;
    const masteredB = b.mastered ? 1 : 0;
    if (masteredA !== masteredB) return masteredA - masteredB;

    if (!a.mastered && !b.mastered) {
      const dueA = isVocabDueToday(a, today) ? 0 : 1;
      const dueB = isVocabDueToday(b, today) ? 0 : 1;
      if (dueA !== dueB) return dueA - dueB;

      const stageA = normalizeReviewStage(a.reviewStage) ?? 0;
      const stageB = normalizeReviewStage(b.reviewStage) ?? 0;
      if (stageA !== stageB) return stageA - stageB;

      const dateA = normalizeVocabDate(a.nextReviewDate);
      const dateB = normalizeVocabDate(b.nextReviewDate);
      if (dateA && dateB && dateA !== dateB) return dateA.localeCompare(dateB);
      if (dateA && !dateB) return -1;
      if (!dateA && dateB) return 1;
    }

    if (a.addedAt !== b.addedAt) return b.addedAt.localeCompare(a.addedAt);
    return 0;
  });
}

export function filterVocabItems(
  items: readonly EnglishVocabItem[],
  filter: VocabFilter,
  todayDate = getBeijingDateString(),
): EnglishVocabItem[] {
  const today = normalizeVocabDate(todayDate) ?? getBeijingDateString();
  const sorted = sortVocabItems(items, today);
  if (filter === 'due') return sorted.filter((item) => isVocabDueToday(item, today));
  if (filter === 'pending') return sorted.filter((item) => !item.mastered);
  if (filter === 'mastered') return sorted.filter((item) => Boolean(item.mastered));
  return sorted;
}

export function summarizeVocabBox(
  items: readonly EnglishVocabItem[],
  todayDate = getBeijingDateString(),
): {
  total: number;
  pending: number;
  mastered: number;
  dueToday: number;
} {
  const today = normalizeVocabDate(todayDate) ?? getBeijingDateString();
  let mastered = 0;
  let dueToday = 0;
  for (const item of items) {
    if (item.mastered) {
      mastered += 1;
    } else if (isVocabDueToday(item, today)) {
      dueToday += 1;
    }
  }
  return {
    total: items.length,
    pending: items.length - mastered,
    mastered,
    dueToday,
  };
}

function resolveBrowserStorage<T extends keyof Storage>(
  provided?: Pick<Storage, T>,
): Pick<Storage, T> | null {
  if (provided) return provided;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

export function readLocalVocabBox(
  scope: string,
  storage?: Pick<Storage, 'getItem'>,
): EnglishVocabItem[] {
  const store = resolveBrowserStorage<'getItem'>(storage);
  if (!store) return [];
  try {
    const raw = store.getItem(LOCAL_VOCAB_STORAGE_PREFIX + (scope || 'guest'));
    if (!raw) return [];
    return sortVocabItems(normalizeVocabList(JSON.parse(raw)));
  } catch {
    return [];
  }
}

export function writeLocalVocabBox(
  scope: string,
  items: readonly EnglishVocabItem[],
  storage?: Pick<Storage, 'setItem'>,
): void {
  const store = resolveBrowserStorage<'setItem'>(storage);
  if (!store) return;
  try {
    store.setItem(
      LOCAL_VOCAB_STORAGE_PREFIX + (scope || 'guest'),
      JSON.stringify(normalizeVocabList(items)),
    );
  } catch {
    // 忽略隐私模式或配额限制
  }
}

export function clearLocalVocabBox(
  scope: string,
  storage?: Pick<Storage, 'removeItem'>,
): void {
  const store = resolveBrowserStorage<'removeItem'>(storage);
  if (!store) return;
  try {
    store.removeItem(LOCAL_VOCAB_STORAGE_PREFIX + (scope || 'guest'));
    store.removeItem(LOCAL_VOCAB_DIRTY_PREFIX + (scope || 'guest'));
  } catch {
    // 忽略存储异常
  }
}

export function isVocabBoxDirty(
  scope: string,
  storage?: Pick<Storage, 'getItem'>,
): boolean {
  const store = resolveBrowserStorage<'getItem'>(storage);
  if (!store) return false;
  try {
    return store.getItem(LOCAL_VOCAB_DIRTY_PREFIX + (scope || 'guest')) === '1';
  } catch {
    return false;
  }
}

export function setVocabBoxDirty(
  scope: string,
  dirty: boolean,
  storage?: Pick<Storage, 'setItem' | 'removeItem'>,
): void {
  const store = resolveBrowserStorage<'setItem' | 'removeItem'>(storage);
  if (!store) return;
  try {
    const key = LOCAL_VOCAB_DIRTY_PREFIX + (scope || 'guest');
    if (dirty) {
      store.setItem(key, '1');
    } else {
      store.removeItem(key);
    }
  } catch {
    // 忽略存储异常
  }
}

function mergeVocabReviewMeta(
  existing: EnglishVocabItem,
  incoming: EnglishVocabItem,
): Pick<EnglishVocabItem, 'mastered' | 'reviewStage' | 'nextReviewDate' | 'lastReviewedAt'> {
  const mastered = Boolean(existing.mastered || incoming.mastered);
  const existingRev = existing.lastReviewedAt ?? '';
  const incomingRev = incoming.lastReviewedAt ?? '';

  let primary: EnglishVocabItem;
  let secondary: EnglishVocabItem;
  if (incomingRev !== existingRev) {
    primary = incomingRev > existingRev ? incoming : existing;
    secondary = primary === incoming ? existing : incoming;
  } else {
    const stageE = existing.reviewStage ?? -1;
    const stageI = incoming.reviewStage ?? -1;
    if (stageI !== stageE) {
      primary = stageI > stageE ? incoming : existing;
      secondary = primary === incoming ? existing : incoming;
    } else {
      const nextE = existing.nextReviewDate ?? '';
      const nextI = incoming.nextReviewDate ?? '';
      primary = nextI > nextE ? incoming : existing;
      secondary = primary === incoming ? existing : incoming;
    }
  }

  const lastReviewedAt = primary.lastReviewedAt ?? secondary.lastReviewedAt;
  const hasStage = existing.reviewStage !== undefined || incoming.reviewStage !== undefined;
  const reviewStage = mastered
    ? hasStage
      ? Math.max(existing.reviewStage ?? 0, incoming.reviewStage ?? 0)
      : undefined
    : primary.reviewStage ?? secondary.reviewStage;
  const nextReviewDate = mastered
    ? undefined
    : primary.nextReviewDate ?? secondary.nextReviewDate;

  return {
    mastered,
    ...(reviewStage !== undefined ? { reviewStage } : {}),
    ...(nextReviewDate ? { nextReviewDate } : {}),
    ...(lastReviewedAt ? { lastReviewedAt } : {}),
  };
}

/**
 * 合并两组生词列表（如访客暂存与云端词库），按英文小写去重并保留已掌握标记、较新艾宾浩斯复习进度与元数据。
 */
export function mergeVocabLists(
  base: readonly EnglishVocabItem[],
  incoming: readonly EnglishVocabItem[],
  fallbackDate = getBeijingDateString(),
): EnglishVocabItem[] {
  const byKey = new Map<string, EnglishVocabItem>();
  for (const item of normalizeVocabList(base, fallbackDate)) {
    byKey.set(vocabKey(item.en), item);
  }
  for (const item of normalizeVocabList(incoming, fallbackDate)) {
    const key = vocabKey(item.en);
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, item);
      continue;
    }
    const {
      reviewStage: _oldStage,
      nextReviewDate: _oldNext,
      lastReviewedAt: _oldLast,
      ...existingCore
    } = existing;
    const reviewMeta = mergeVocabReviewMeta(existing, item);
    byKey.set(key, {
      ...existingCore,
      zh: item.zh || existing.zh,
      audio: existing.audio ?? item.audio,
      source: existing.source ?? item.source,
      addedAt:
        item.addedAt > existing.addedAt ? item.addedAt : existing.addedAt,
      ...reviewMeta,
    });
  }
  return sortVocabItems([...byKey.values()].slice(0, MAX_VOCAB_ITEMS));
}

export function wipeAllLocalVocabStorage(
  storage?: Pick<Storage, 'removeItem'> &
    Partial<Pick<Storage, 'length' | 'key'>> &
    Record<string, unknown>,
): void {
  const store = resolveBrowserStorage<'removeItem'>(storage) as
    | (Pick<Storage, 'removeItem'> &
        Partial<Pick<Storage, 'length' | 'key'>> &
        Record<string, unknown>)
    | null;
  if (!store) return;
  try {
    const keys = new Set<string>(Object.keys(store));
    if (typeof store.length === 'number' && typeof store.key === 'function') {
      for (let i = 0; i < store.length; i += 1) {
        const k = store.key(i);
        if (k) keys.add(k);
      }
    }
    for (const key of keys) {
      if (
        key.startsWith(LOCAL_VOCAB_STORAGE_PREFIX) ||
        key.startsWith(LOCAL_VOCAB_DIRTY_PREFIX)
      ) {
        store.removeItem(key);
      }
    }
  } catch {
    // 忽略存储异常
  }
}
