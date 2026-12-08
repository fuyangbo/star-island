import { localDate } from './domain';

export interface EnglishVocabItem {
  id: string;
  en: string;
  zh: string;
  audio?: string;
  source?: string;
  mastered?: boolean;
  addedAt: string;
}

export type VocabFilter = 'all' | 'pending' | 'mastered';
export type FlashcardMode = 'listen-guess' | 'zh-to-en';

export interface VocabInput {
  en: string;
  zh: string;
  audio?: string;
  source?: string;
  mastered?: boolean;
  addedAt?: string;
}

export const MAX_VOCAB_ITEMS = 150;
export const LOCAL_VOCAB_STORAGE_PREFIX = 'star-os:english-vocab:';
export const LOCAL_VOCAB_DIRTY_PREFIX = 'star-os:english-vocab-dirty:';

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
  fallbackDate = localDate(),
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
    out.push({
      id,
      en,
      zh,
      ...(audio ? { audio } : {}),
      ...(source ? { source } : {}),
      mastered: Boolean(item.mastered),
      addedAt,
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
  todayStr = localDate(),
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
    };
    const next = items.map((entry, idx) => (idx === existingIndex ? merged : entry));
    const changed =
      merged.en !== prev.en ||
      merged.zh !== prev.zh ||
      merged.audio !== prev.audio ||
      merged.source !== prev.source ||
      Boolean(merged.mastered) !== Boolean(prev.mastered);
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
): EnglishVocabItem[] {
  return items.map((item) =>
    item.id === id ? { ...item, mastered: !item.mastered } : item,
  );
}

export function sortVocabItems(
  items: readonly EnglishVocabItem[],
): EnglishVocabItem[] {
  return [...items].sort((a, b) => {
    const masteredA = a.mastered ? 1 : 0;
    const masteredB = b.mastered ? 1 : 0;
    if (masteredA !== masteredB) return masteredA - masteredB;
    if (a.addedAt !== b.addedAt) return b.addedAt.localeCompare(a.addedAt);
    return 0;
  });
}

export function filterVocabItems(
  items: readonly EnglishVocabItem[],
  filter: VocabFilter,
): EnglishVocabItem[] {
  const sorted = sortVocabItems(items);
  if (filter === 'pending') return sorted.filter((item) => !item.mastered);
  if (filter === 'mastered') return sorted.filter((item) => Boolean(item.mastered));
  return sorted;
}

export function summarizeVocabBox(items: readonly EnglishVocabItem[]): {
  total: number;
  pending: number;
  mastered: number;
} {
  let mastered = 0;
  for (const item of items) {
    if (item.mastered) mastered += 1;
  }
  return {
    total: items.length,
    pending: items.length - mastered,
    mastered,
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

/**
 * 合并两组生词列表（如访客暂存与云端词库），按英文小写去重并保留已掌握标记与较新元数据。
 */
export function mergeVocabLists(
  base: readonly EnglishVocabItem[],
  incoming: readonly EnglishVocabItem[],
  fallbackDate = localDate(),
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
    byKey.set(key, {
      ...existing,
      zh: item.zh || existing.zh,
      audio: existing.audio ?? item.audio,
      source: existing.source ?? item.source,
      mastered: Boolean(existing.mastered || item.mastered),
      addedAt:
        item.addedAt > existing.addedAt ? item.addedAt : existing.addedAt,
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
