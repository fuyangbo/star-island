import type { MinimalStorage } from './eyeCare.js';
import { getBeijingDateKey } from './focusTimer.js';

export const SCREEN_USAGE_KEY_PREFIX = 'star-os:screen-usage:';
export const SCREEN_USAGE_HISTORY_KEY_PREFIX = 'star-os:screen-usage-history';
export const SCREEN_UNLOCK_KEY_PREFIX = 'star-os:screen-unlock:';
export const SCREEN_GUARD_CFG_KEY_PREFIX = 'star-os:screen-guard-cfg';

const MAX_DAILY_USAGE_SECONDS = 86_400;
const MAX_HISTORY_DAYS = 14;
const MAX_HISTORY_MINUTES_PER_DAY = 480;
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const HHMM_TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export interface ScreenGuardConfig {
  enabled: boolean;
  dailyLimitMinutes: number;
  bedtimeEnabled: boolean;
  bedtimeStart: string;
  bedtimeEnd: string;
  unlockPin?: string;
  updatedAt?: string;
}

export interface ScreenUsageSnapshot {
  date: string;
  usedSeconds: number;
}

export type ScreenGuardLockReason = 'none' | 'daily-limit' | 'bedtime';

export interface ScreenGuardStatus {
  locked: boolean;
  reason: ScreenGuardLockReason;
  remainingMinutes: number;
  usedMinutes: number;
  limitMinutes: number;
  unlockedTemporarily: boolean;
}

export const DEFAULT_SCREEN_GUARD_CONFIG: ScreenGuardConfig = {
  enabled: false,
  dailyLimitMinutes: 40,
  bedtimeEnabled: false,
  bedtimeStart: '21:30',
  bedtimeEnd: '06:30',
  unlockPin: '',
};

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

function resolveStorage(storage?: MinimalStorage | null): MinimalStorage | null {
  if (storage) return storage;
  return getGlobalWindow()?.localStorage ?? null;
}

function clampInt(
  value: unknown,
  min: number,
  max: number,
  fallback: number,
): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(n)));
}

function normalizeChildSegment(childId?: string | null): string {
  const cleaned = typeof childId === 'string' ? childId.trim() : '';
  return cleaned || 'guest';
}

export function resolveScreenUsageKey(childId?: string | null): string {
  return `${SCREEN_USAGE_KEY_PREFIX}${normalizeChildSegment(childId)}`;
}

export function resolveScreenUsageHistoryKey(childId?: string | null): string {
  return `${SCREEN_USAGE_HISTORY_KEY_PREFIX}:${normalizeChildSegment(childId)}`;
}

export function resolveScreenUnlockKey(childId?: string | null): string {
  return `${SCREEN_UNLOCK_KEY_PREFIX}${normalizeChildSegment(childId)}`;
}

export function resolveScreenGuardConfigKey(childId?: string | null): string {
  return `${SCREEN_GUARD_CFG_KEY_PREFIX}:${normalizeChildSegment(childId)}`;
}

/**
 * 读取指定孩子的跨端护眼与时长守护配置缓存；缺失或非法时返回默认配置副本。
 */
export function readScreenGuardConfig(
  childId?: string | null,
  storage?: MinimalStorage | null,
): ScreenGuardConfig {
  const store = resolveStorage(storage);
  if (!store) return { ...DEFAULT_SCREEN_GUARD_CONFIG };
  try {
    const raw = store.getItem(resolveScreenGuardConfigKey(childId));
    if (!raw) return { ...DEFAULT_SCREEN_GUARD_CONFIG };
    const parsed = JSON.parse(raw) as Partial<ScreenGuardConfig> | null;
    return normalizeScreenGuardConfig(parsed);
  } catch {
    return { ...DEFAULT_SCREEN_GUARD_CONFIG };
  }
}

/**
 * 归一化并写入指定孩子的跨端护眼与时长守护配置缓存，返回写入后的规范配置。
 */
export function writeScreenGuardConfig(
  config: Partial<ScreenGuardConfig> | null | undefined,
  childId?: string | null,
  storage?: MinimalStorage | null,
): ScreenGuardConfig {
  const normalized = normalizeScreenGuardConfig(config);
  const store = resolveStorage(storage);
  if (store) {
    try {
      store.setItem(
        resolveScreenGuardConfigKey(childId),
        JSON.stringify(normalized),
      );
    } catch {
      // 忽略隐私模式或配额限制
    }
  }
  return normalized;
}

/**
 * 订阅指定孩子在同源多标签页/三端应用间的护眼配置、当日时长与临时解锁变更事件。
 */
export function subscribeScreenGuardSync(
  childId: string | null | undefined,
  onChange: () => void,
): () => void {
  const win = getGlobalWindow();
  if (!win?.addEventListener || !win.removeEventListener) {
    return () => {};
  }
  const cfgKey = resolveScreenGuardConfigKey(childId);
  const usageKey = resolveScreenUsageKey(childId);
  const historyKey = resolveScreenUsageHistoryKey(childId);
  const unlockKey = resolveScreenUnlockKey(childId);

  const handleStorage = (event: { key?: string | null }) => {
    if (
      event.key === null ||
      event.key === cfgKey ||
      event.key === usageKey ||
      event.key === historyKey ||
      event.key === unlockKey
    ) {
      onChange();
    }
  };

  win.addEventListener('storage', handleStorage);
  return () => {
    win.removeEventListener?.('storage', handleStorage);
  };
}

/**
 * 退出登录时清理全部时长累计、配置缓存与临时解锁缓存，防止跨账号串数据。
 */
export function clearScreenGuardStorage(
  storage?: RemovableStorage | null,
): void {
  const store = resolveStorage(storage) as RemovableStorage | null;
  if (!store || typeof store.removeItem !== 'function') return;
  try {
    const keys = new Set<string>(Object.keys(store));
    if (typeof store.length === 'number' && typeof store.key === 'function') {
      for (let i = 0; i < store.length; i += 1) {
        const k = store.key(i);
        if (k) keys.add(k);
      }
    }
    for (const k of keys) {
      if (
        k.startsWith('star-os:screen-usage') ||
        k.startsWith(SCREEN_USAGE_HISTORY_KEY_PREFIX) ||
        k.startsWith('star-os:screen-unlock') ||
        k.startsWith(SCREEN_GUARD_CFG_KEY_PREFIX)
      ) {
        store.removeItem(k);
      }
    }
  } catch {
    // 忽略存储枚举或删除异常
  }
}

function parseHHMMToMinutes(hhmm: string): number | null {
  if (typeof hhmm !== 'string') return null;
  const match = HHMM_TIME_PATTERN.exec(hhmm.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours * 60 + minutes;
}

/**
 * 以北京时间（UTC+8）获取当前时刻在一天中的分钟偏移量（0..1439）。
 */
export function getBeijingMinutesOfDay(nowDate: Date = new Date()): number {
  const ms = nowDate.getTime();
  if (!Number.isFinite(ms)) return 0;
  const shanghaiMs = ms + 8 * 60 * 60 * 1000;
  const d = new Date(shanghaiMs);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

export function normalizeScreenGuardConfig(
  raw: Partial<ScreenGuardConfig> | null | undefined,
): ScreenGuardConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_SCREEN_GUARD_CONFIG };
  }
  const bedtimeStart =
    typeof raw.bedtimeStart === 'string' &&
    HHMM_TIME_PATTERN.test(raw.bedtimeStart.trim())
      ? raw.bedtimeStart.trim()
      : DEFAULT_SCREEN_GUARD_CONFIG.bedtimeStart;
  const bedtimeEnd =
    typeof raw.bedtimeEnd === 'string' &&
    HHMM_TIME_PATTERN.test(raw.bedtimeEnd.trim())
      ? raw.bedtimeEnd.trim()
      : DEFAULT_SCREEN_GUARD_CONFIG.bedtimeEnd;
  const unlockPin =
    typeof raw.unlockPin === 'string' && /^(\d{4})?$/.test(raw.unlockPin.trim())
      ? raw.unlockPin.trim()
      : '';
  const updatedAt =
    typeof raw.updatedAt === 'string' && raw.updatedAt.trim()
      ? raw.updatedAt.trim().slice(0, 40)
      : undefined;

  return {
    enabled: Boolean(raw.enabled),
    dailyLimitMinutes: clampInt(
      raw.dailyLimitMinutes,
      10,
      240,
      DEFAULT_SCREEN_GUARD_CONFIG.dailyLimitMinutes,
    ),
    bedtimeEnabled: Boolean(raw.bedtimeEnabled),
    bedtimeStart,
    bedtimeEnd,
    unlockPin,
    ...(updatedAt ? { updatedAt } : {}),
  };
}

/**
 * 读取指定孩子当日（北京时间）已累计使用秒数；跨天自动归零。
 */
export function readDailyUsageSeconds(
  childId?: string | null,
  nowDateKey: string = getBeijingDateKey(),
  storage?: MinimalStorage,
): number {
  const store = resolveStorage(storage);
  if (!store) return 0;
  const key = resolveScreenUsageKey(childId);
  try {
    const raw = store.getItem(key);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as Partial<ScreenUsageSnapshot>;
    if (!parsed || typeof parsed !== 'object' || parsed.date !== nowDateKey) {
      return 0;
    }
    return clampInt(parsed.usedSeconds, 0, MAX_DAILY_USAGE_SECONDS, 0);
  } catch {
    return 0;
  }
}

function normalizeStudyMinutesMap(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const deduped = new Map<string, number>();
  for (const [dateKey, value] of Object.entries(
    raw as Record<string, unknown>,
  )) {
    const cleanedDate = dateKey.trim();
    if (!DATE_KEY_PATTERN.test(cleanedDate)) continue;
    if (typeof value !== 'number' || !Number.isFinite(value)) continue;
    const safeMinutes = Math.min(
      MAX_HISTORY_MINUTES_PER_DAY,
      Math.max(0, Math.trunc(value)),
    );
    const prev = deduped.get(cleanedDate);
    deduped.set(
      cleanedDate,
      prev === undefined ? safeMinutes : Math.max(prev, safeMinutes),
    );
  }
  const sortedDates = [...deduped.keys()]
    .sort((a, b) => (a < b ? 1 : a > b ? -1 : 0))
    .slice(0, MAX_HISTORY_DAYS);
  const out: Record<string, number> = {};
  for (const dateKey of sortedDates) {
    out[dateKey] = deduped.get(dateKey)!;
  }
  return out;
}

function readPersistedStudyMinutesHistory(
  childId?: string | null,
  store?: MinimalStorage | null,
): Record<string, number> {
  if (!store) return {};
  try {
    const raw = store.getItem(resolveScreenUsageHistoryKey(childId));
    if (!raw) return {};
    return normalizeStudyMinutesMap(JSON.parse(raw));
  } catch {
    return {};
  }
}

/**
 * 读取指定孩子近 14 天三端每日学习时长历史（YYYY-MM-DD -> 0..480 分钟），
 * 同时合并当日累计秒数折算的分钟数（取较大值）。
 */
export function readStudyMinutesHistory(
  childId?: string | null,
  storage?: MinimalStorage | null,
): Record<string, number> {
  const store = resolveStorage(storage);
  if (!store) return {};
  const history = readPersistedStudyMinutesHistory(childId, store);
  const todayKey = getBeijingDateKey();
  const todaySeconds = readDailyUsageSeconds(childId, todayKey, store);
  const todayMinutes = Math.min(
    MAX_HISTORY_MINUTES_PER_DAY,
    Math.floor(todaySeconds / 60),
  );
  if (todayMinutes > 0) {
    const existing = Object.hasOwn(history, todayKey) ? history[todayKey]! : 0;
    history[todayKey] = Math.max(existing, todayMinutes);
    return normalizeStudyMinutesMap(history);
  }
  return history;
}

/**
 * 将指定日期的学习分钟数写入近 14 天历史（同日取较大值并自动裁剪保留最近 14 天）。
 */
export function recordStudyMinutesHistory(
  dateKey: string,
  minutes: number,
  childId?: string | null,
  storage?: MinimalStorage | null,
): Record<string, number> {
  const store = resolveStorage(storage);
  const current = readPersistedStudyMinutesHistory(childId, store);
  const cleanedDate = typeof dateKey === 'string' ? dateKey.trim() : '';
  if (!DATE_KEY_PATTERN.test(cleanedDate)) {
    return current;
  }
  const safeMinutes = clampInt(minutes, 0, MAX_HISTORY_MINUTES_PER_DAY, 0);
  const existing = Object.hasOwn(current, cleanedDate)
    ? current[cleanedDate]!
    : 0;
  current[cleanedDate] = Math.max(existing, safeMinutes);
  const next = normalizeStudyMinutesMap(current);
  if (store) {
    try {
      store.setItem(
        resolveScreenUsageHistoryKey(childId),
        JSON.stringify(next),
      );
    } catch {
      // 忽略隐私模式或配额限制
    }
  }
  return next;
}

/**
 * 累加指定孩子当日（北京时间）使用秒数，跨天自动重置并钳制到 0..86400。
 */
export function addDailyUsageSeconds(
  childId?: string | null,
  deltaSec = 0,
  nowDateKey: string = getBeijingDateKey(),
  storage?: MinimalStorage,
): number {
  const current = readDailyUsageSeconds(childId, nowDateKey, storage);
  const safeDelta =
    typeof deltaSec === 'number' && Number.isFinite(deltaSec) && deltaSec > 0
      ? Math.trunc(deltaSec)
      : 0;
  const next = Math.min(MAX_DAILY_USAGE_SECONDS, current + safeDelta);
  const store = resolveStorage(storage);
  if (store) {
    const snapshot: ScreenUsageSnapshot = {
      date: nowDateKey,
      usedSeconds: next,
    };
    try {
      store.setItem(resolveScreenUsageKey(childId), JSON.stringify(snapshot));
    } catch {
      // 忽略隐私模式或配额限制
    }
    const nextMinutes = Math.floor(next / 60);
    if (
      next >= 60 ||
      Object.hasOwn(
        readPersistedStudyMinutesHistory(childId, store),
        nowDateKey.trim(),
      )
    ) {
      recordStudyMinutesHistory(nowDateKey, nextMinutes, childId, store);
    }
  }
  return next;
}

/**
 * 判断当天分钟数（0..1439）是否处于睡前休眠时段，精确支持跨午夜（如 21:30 -> 06:30）与同日窗口。
 */
export function isWithinBedtimeWindow(
  nowMinutesOfDay: number,
  startHHMM: string,
  endHHMM: string,
): boolean {
  if (!Number.isFinite(nowMinutesOfDay)) return false;
  const start = parseHHMMToMinutes(startHHMM);
  const end = parseHHMMToMinutes(endHHMM);
  if (start === null || end === null || start === end) return false;
  const normalizedNow = ((Math.floor(nowMinutesOfDay) % 1440) + 1440) % 1440;
  if (start < end) {
    // 同日时段，如 13:00 -> 14:00
    return normalizedNow >= start && normalizedNow < end;
  }
  // 跨午夜时段，如 21:30 -> 次日 06:30
  return normalizedNow >= start || normalizedNow < end;
}

/**
 * 家长授予临时加时解锁（默认 15 分钟），写入截止毫秒时间戳并返回。
 */
export function grantTemporaryUnlock(
  childId?: string | null,
  extraMinutes = 15,
  nowMs: number = Date.now(),
  storage?: MinimalStorage,
): number {
  const safeMinutes = clampInt(extraMinutes, 1, 120, 15);
  const baseMs = Number.isFinite(nowMs) ? Math.floor(nowMs) : Date.now();
  const untilMs = baseMs + safeMinutes * 60 * 1000;
  const store = resolveStorage(storage);
  if (store) {
    try {
      store.setItem(resolveScreenUnlockKey(childId), String(untilMs));
    } catch {
      // 忽略隐私模式或配额限制
    }
  }
  return untilMs;
}

/**
 * 读取指定孩子的临时加时解锁截止时间戳（毫秒），无记录或无效返回 0。
 */
export function readTemporaryUnlockUntil(
  childId?: string | null,
  storage?: MinimalStorage,
): number {
  const store = resolveStorage(storage);
  if (!store) return 0;
  try {
    const raw = store.getItem(resolveScreenUnlockKey(childId));
    if (!raw) return 0;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
  } catch {
    return 0;
  }
}

/**
 * 综合评估当前时长护眼与睡前休眠守护状态。
 */
export function evaluateScreenGuard(
  config: ScreenGuardConfig | null | undefined,
  usedSeconds: number,
  nowDate: Date = new Date(),
  tempUnlockUntilMs?: number | null,
): ScreenGuardStatus {
  const cfg = normalizeScreenGuardConfig(config);
  const safeUsedSec = clampInt(usedSeconds, 0, MAX_DAILY_USAGE_SECONDS, 0);
  const limitMinutes = cfg.dailyLimitMinutes;
  const usedMinutes = Math.floor(safeUsedSec / 60);
  const remainingMinutes = Math.max(0, limitMinutes - usedMinutes);
  const nowMs = Number.isFinite(nowDate.getTime())
    ? nowDate.getTime()
    : Date.now();
  const unlockedTemporarily =
    typeof tempUnlockUntilMs === 'number' &&
    Number.isFinite(tempUnlockUntilMs) &&
    tempUnlockUntilMs > nowMs;

  if (unlockedTemporarily) {
    return {
      locked: false,
      reason: 'none',
      remainingMinutes,
      usedMinutes,
      limitMinutes,
      unlockedTemporarily: true,
    };
  }

  if (
    cfg.bedtimeEnabled &&
    isWithinBedtimeWindow(
      getBeijingMinutesOfDay(nowDate),
      cfg.bedtimeStart,
      cfg.bedtimeEnd,
    )
  ) {
    return {
      locked: true,
      reason: 'bedtime',
      remainingMinutes,
      usedMinutes,
      limitMinutes,
      unlockedTemporarily: false,
    };
  }

  if (cfg.enabled && safeUsedSec >= limitMinutes * 60) {
    return {
      locked: true,
      reason: 'daily-limit',
      remainingMinutes: 0,
      usedMinutes,
      limitMinutes,
      unlockedTemporarily: false,
    };
  }

  return {
    locked: false,
    reason: 'none',
    remainingMinutes,
    usedMinutes,
    limitMinutes,
    unlockedTemporarily: false,
  };
}
