import type { MinimalStorage } from './eyeCare.js';
import { getBeijingDateKey } from './focusTimer.js';

export const CROSS_APP_CHECKIN_KEY_PREFIX = 'star-os:weekly-auto-done';

export type CrossAppTaskCode = string;

const MAX_TASKS_PER_DAY = 16;
const RETENTION_DAYS = 14;
const MS_PER_DAY = 86_400_000;
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

type MinimalWindowLike = {
  localStorage?: MinimalStorage;
  addEventListener?: (
    type: string,
    listener: (event: { key?: string | null }) => void,
  ) => void;
  removeEventListener?: (
    type: string,
    listener: (event: { key?: string | null }) => void,
  ) => void;
};

type RemovableStorage = MinimalStorage & {
  removeItem?: (key: string) => void;
  length?: number;
  key?: (index: number) => string | null;
};

function getGlobalWindow(): MinimalWindowLike | null {
  const g = globalThis as { window?: MinimalWindowLike };
  return g.window ?? null;
}

function resolveStorage(
  storage?: MinimalStorage | null,
): MinimalStorage | null {
  if (storage) return storage;
  return getGlobalWindow()?.localStorage ?? null;
}

function normalizeChildSegment(childId?: string | null): string {
  const cleaned = typeof childId === 'string' ? childId.trim() : '';
  return cleaned || 'guest';
}

function normalizeDateKey(dateKey?: string): string {
  const cleaned = typeof dateKey === 'string' ? dateKey.trim() : '';
  return DATE_KEY_PATTERN.test(cleaned) ? cleaned : getBeijingDateKey();
}

function parseDateKeyToUtcMs(dateKey: string): number | null {
  if (!DATE_KEY_PATTERN.test(dateKey)) return null;
  const [yStr, mStr, dStr] = dateKey.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) {
    return null;
  }
  const ms = Date.UTC(y, m - 1, d);
  const check = new Date(ms);
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() + 1 !== m ||
    check.getUTCDate() !== d
  ) {
    return null;
  }
  return ms;
}

function collectStorageKeys(store: RemovableStorage): Set<string> {
  const keys = new Set<string>(Object.keys(store));
  if (typeof store.length === 'number' && typeof store.key === 'function') {
    for (let i = 0; i < store.length; i += 1) {
      const k = store.key(i);
      if (k) keys.add(k);
    }
  }
  return keys;
}

function normalizeTaskCodeList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (out.length >= MAX_TASKS_PER_DAY) break;
    if (typeof item !== 'string') continue;
    const cleaned = item.trim();
    if (!cleaned || seen.has(cleaned)) continue;
    seen.add(cleaned);
    out.push(cleaned);
  }
  return out;
}

function pruneExpiredCheckinKeys(
  store: RemovableStorage,
  referenceDateKey: string,
): void {
  if (typeof store.removeItem !== 'function') return;
  const refMs = parseDateKeyToUtcMs(referenceDateKey);
  if (refMs === null) return;
  try {
    const keys = collectStorageKeys(store);
    const prefixWithColon = `${CROSS_APP_CHECKIN_KEY_PREFIX}:`;
    for (const k of keys) {
      if (!k.startsWith(prefixWithColon)) continue;
      const lastColon = k.lastIndexOf(':');
      if (lastColon <= prefixWithColon.length - 1) continue;
      const keyDate = k.slice(lastColon + 1);
      const keyMs = parseDateKeyToUtcMs(keyDate);
      if (keyMs === null) continue;
      if (refMs - keyMs > RETENTION_DAYS * MS_PER_DAY) {
        store.removeItem(k);
      }
    }
  } catch {
    // 忽略存储枚举或清理异常
  }
}

/**
 * 解析跨端每日任务自动打卡信号存储键。
 */
export function resolveCrossAppCheckinKey(
  childId: string | null | undefined,
  dateKey?: string,
): string {
  return `${CROSS_APP_CHECKIN_KEY_PREFIX}:${normalizeChildSegment(childId)}:${normalizeDateKey(dateKey)}`;
}

/**
 * 读取指定孩子当日已完成的跨端任务码列表（去重非空，上限 16 个）。
 */
export function readCrossAppTasksDone(
  childId?: string | null,
  dateKey?: string,
  storage?: MinimalStorage | null,
): string[] {
  const store = resolveStorage(storage);
  if (!store) return [];
  try {
    const raw = store.getItem(resolveCrossAppCheckinKey(childId, dateKey));
    if (!raw) return [];
    return normalizeTaskCodeList(JSON.parse(raw));
  } catch {
    return [];
  }
}

/**
 * 标记指定孩子当日完成一个跨端任务，去重追加并自动清理超过 14 天前的旧日期缓存。
 */
export function markCrossAppTaskDone(
  childId: string | null | undefined,
  taskCode: CrossAppTaskCode,
  dateKey?: string,
  storage?: MinimalStorage | null,
): string[] {
  const resolvedDate = normalizeDateKey(dateKey);
  const existing = readCrossAppTasksDone(childId, resolvedDate, storage);
  const cleaned = typeof taskCode === 'string' ? taskCode.trim() : '';
  if (!cleaned) return existing;

  const next = existing.includes(cleaned)
    ? existing
    : existing.length < MAX_TASKS_PER_DAY
      ? [...existing, cleaned]
      : existing;

  const store = resolveStorage(storage) as RemovableStorage | null;
  if (store) {
    try {
      store.setItem(
        resolveCrossAppCheckinKey(childId, resolvedDate),
        JSON.stringify(next),
      );
    } catch {
      // 忽略隐私模式或配额限制
    }
    pruneExpiredCheckinKeys(store, resolvedDate);
  }
  return next;
}

/**
 * 退出登录时清理全部跨端任务自动打卡缓存，防止跨账号串数据。
 */
export function clearCrossAppCheckinStorage(
  storage?: RemovableStorage | null,
): void {
  const store = resolveStorage(storage) as RemovableStorage | null;
  if (!store || typeof store.removeItem !== 'function') return;
  try {
    const keys = collectStorageKeys(store);
    for (const k of keys) {
      if (k.startsWith(CROSS_APP_CHECKIN_KEY_PREFIX)) {
        store.removeItem(k);
      }
    }
  } catch {
    // 忽略存储枚举或删除异常
  }
}

/**
 * 订阅指定孩子在同源多标签页/三端应用间的任务自动打卡信号变化。
 */
export function subscribeCrossAppCheckinSync(
  childId: string | null | undefined,
  onChange: () => void,
): () => void {
  const win = getGlobalWindow();
  if (!win?.addEventListener || !win.removeEventListener) {
    return () => {};
  }
  const childPrefix = `${CROSS_APP_CHECKIN_KEY_PREFIX}:${normalizeChildSegment(childId)}:`;

  const handleStorage = (event: { key?: string | null }) => {
    if (
      event.key === null ||
      (typeof event.key === 'string' && event.key.startsWith(childPrefix))
    ) {
      onChange();
    }
  };

  win.addEventListener('storage', handleStorage);
  return () => {
    win.removeEventListener?.('storage', handleStorage);
  };
}
