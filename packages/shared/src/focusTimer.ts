import type { MinimalStorage } from './eyeCare.js';

export const SHARED_FOCUS_TIMER_KEY = 'star-os:focus-timer';
export const SHARED_FOCUS_TIMER_PREFIX = 'star-os:focus-timer:';
export const FOCUS_PRESET_MINUTES = [15, 20, 25] as const;
export type FocusPresetMinutes = (typeof FOCUS_PRESET_MINUTES)[number];

export const DEFAULT_FOCUS_MINUTES: FocusPresetMinutes = 20;
export const EYE_BREAK_SECONDS = 20;

export type FocusTimerPhase =
  | 'idle'
  | 'running'
  | 'paused'
  | 'break-ready'
  | 'break-running'
  | 'break-done';

export interface FocusTimerState {
  phase: FocusTimerPhase;
  durationMinutes: FocusPresetMinutes;
  remainingMs: number;
  endsAt: number | null;
  completedSessionsToday: number;
  completedMinutesToday: number;
  sessionDate: string;
  updatedAt: number;
}

export interface FocusDailySnapshot {
  date: string;
  sessions: number;
  minutes: number;
}

type MinimalWindowLike = {
  localStorage?: MinimalStorage;
  addEventListener?: (
    type: string,
    listener: (event: {
      key?: string | null;
      newValue?: string | null;
      persisted?: boolean;
    }) => void,
  ) => void;
  removeEventListener?: (
    type: string,
    listener: (event: {
      key?: string | null;
      newValue?: string | null;
      persisted?: boolean;
    }) => void,
  ) => void;
};

function getGlobalWindow(): MinimalWindowLike | null {
  const g = globalThis as { window?: MinimalWindowLike };
  return g.window ?? null;
}

function resolveStorage(storage?: MinimalStorage): MinimalStorage | null {
  if (storage) return storage;
  return getGlobalWindow()?.localStorage ?? null;
}

/**
 * 以北京时间（UTC+8）计算自然日键 YYYY-MM-DD，用于自动重置每日专注轮次。
 */
export function getBeijingDateKey(nowMs: number = Date.now()): string {
  const shanghaiMs = nowMs + 8 * 60 * 60 * 1000;
  const d = new Date(shanghaiMs);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function normalizePresetMinutes(value: unknown): FocusPresetMinutes {
  const n = Number(value);
  if (n === 15 || n === 20 || n === 25) return n;
  return DEFAULT_FOCUS_MINUTES;
}

export function createIdleFocusTimer(
  durationMinutes: FocusPresetMinutes = DEFAULT_FOCUS_MINUTES,
  nowMs: number = Date.now(),
  completedSessionsToday = 0,
  completedMinutesToday?: number,
): FocusTimerState {
  const preset = normalizePresetMinutes(durationMinutes);
  const sessions = Number.isFinite(completedSessionsToday)
    ? Math.min(99, Math.max(0, Math.floor(completedSessionsToday)))
    : 0;
  const minutes =
    completedMinutesToday !== undefined &&
    Number.isFinite(completedMinutesToday)
      ? Math.min(1440, Math.max(0, Math.floor(completedMinutesToday)))
      : Math.min(1440, sessions * preset);
  return {
    phase: 'idle',
    durationMinutes: preset,
    remainingMs: preset * 60 * 1000,
    endsAt: null,
    completedSessionsToday: sessions,
    completedMinutesToday: minutes,
    sessionDate: getBeijingDateKey(nowMs),
    updatedAt: nowMs,
  };
}

function normalizeRawState(raw: unknown, nowMs: number): FocusTimerState {
  if (!raw || typeof raw !== 'object') {
    return createIdleFocusTimer(DEFAULT_FOCUS_MINUTES, nowMs);
  }
  const obj = raw as Record<string, unknown>;
  const durationMinutes = normalizePresetMinutes(obj.durationMinutes);
  const maxFocusMs = durationMinutes * 60 * 1000;
  const today = getBeijingDateKey(nowMs);
  const rawDate = typeof obj.sessionDate === 'string' ? obj.sessionDate : today;
  const rawSessions = Number(obj.completedSessionsToday);
  const completedSessionsToday =
    rawDate === today && Number.isFinite(rawSessions) && rawSessions > 0
      ? Math.min(99, Math.floor(rawSessions))
      : 0;
  const hasExplicitMinutes =
    typeof obj.completedMinutesToday === 'number' &&
    Number.isFinite(obj.completedMinutesToday) &&
    obj.completedMinutesToday >= 0;
  const completedMinutesToday =
    rawDate !== today
      ? 0
      : hasExplicitMinutes
        ? Math.min(1440, Math.floor(obj.completedMinutesToday as number))
        : Math.min(1440, completedSessionsToday * durationMinutes);

  const validPhases: FocusTimerPhase[] = [
    'idle',
    'running',
    'paused',
    'break-ready',
    'break-running',
    'break-done',
  ];
  const phase: FocusTimerPhase = validPhases.includes(
    obj.phase as FocusTimerPhase,
  )
    ? (obj.phase as FocusTimerPhase)
    : 'idle';

  const rawRemaining = Number(obj.remainingMs);
  const fallbackRemaining =
    phase === 'break-ready' || phase === 'break-running'
      ? EYE_BREAK_SECONDS * 1000
      : phase === 'break-done'
        ? 0
        : maxFocusMs;
  const remainingMs =
    Number.isFinite(rawRemaining) && rawRemaining >= 0
      ? Math.min(maxFocusMs, Math.floor(rawRemaining))
      : fallbackRemaining;

  const rawEndsAt = Number(obj.endsAt);
  const endsAt =
    (phase === 'running' || phase === 'break-running') &&
    Number.isFinite(rawEndsAt) &&
    rawEndsAt > 0
      ? Math.floor(rawEndsAt)
      : null;

  const rawUpdatedAt = Number(obj.updatedAt);
  const updatedAt =
    Number.isFinite(rawUpdatedAt) && rawUpdatedAt > 0
      ? Math.floor(rawUpdatedAt)
      : nowMs;

  return reconcileFocusTimer(
    {
      phase:
        (phase === 'running' || phase === 'break-running') && endsAt === null
          ? 'idle'
          : phase,
      durationMinutes,
      remainingMs,
      endsAt,
      completedSessionsToday,
      completedMinutesToday,
      sessionDate: today,
      updatedAt,
    },
    nowMs,
  );
}

/**
 * 推进时间状态：倒计时归零时自动切换至远眺提醒或休息完成态。
 */
export function reconcileFocusTimer(
  state: FocusTimerState,
  nowMs: number = Date.now(),
): FocusTimerState {
  const today = getBeijingDateKey(nowMs);
  const completedSessionsToday =
    state.sessionDate === today ? state.completedSessionsToday : 0;
  const normalizedMinutes =
    typeof state.completedMinutesToday === 'number' &&
    Number.isFinite(state.completedMinutesToday) &&
    state.completedMinutesToday >= 0
      ? Math.min(1440, Math.floor(state.completedMinutesToday))
      : Math.min(1440, completedSessionsToday * state.durationMinutes);
  const completedMinutesToday =
    state.sessionDate === today ? normalizedMinutes : 0;

  if (state.phase === 'running' && state.endsAt !== null) {
    const left = state.endsAt - nowMs;
    if (left <= 0) {
      return {
        ...state,
        phase: 'break-ready',
        remainingMs: EYE_BREAK_SECONDS * 1000,
        endsAt: null,
        completedSessionsToday,
        completedMinutesToday,
        sessionDate: today,
        updatedAt: nowMs,
      };
    }
    return {
      ...state,
      remainingMs: left,
      completedSessionsToday,
      completedMinutesToday,
      sessionDate: today,
    };
  }

  if (state.phase === 'break-running' && state.endsAt !== null) {
    const left = state.endsAt - nowMs;
    if (left <= 0) {
      return {
        ...state,
        phase: 'break-done',
        remainingMs: 0,
        endsAt: null,
        completedSessionsToday: Math.min(99, completedSessionsToday + 1),
        completedMinutesToday: Math.min(
          1440,
          completedMinutesToday + state.durationMinutes,
        ),
        sessionDate: today,
        updatedAt: nowMs,
      };
    }
    return {
      ...state,
      remainingMs: left,
      completedSessionsToday,
      completedMinutesToday,
      sessionDate: today,
    };
  }

  if (state.sessionDate !== today) {
    return {
      ...state,
      completedSessionsToday: 0,
      completedMinutesToday: 0,
      sessionDate: today,
    };
  }

  if (state.completedMinutesToday !== completedMinutesToday) {
    return {
      ...state,
      completedMinutesToday,
    };
  }

  return state;
}

export function startFocusTimer(
  state: FocusTimerState,
  durationMinutes?: FocusPresetMinutes,
  nowMs: number = Date.now(),
): FocusTimerState {
  const current = reconcileFocusTimer(state, nowMs);
  const preset = normalizePresetMinutes(
    durationMinutes ?? current.durationMinutes,
  );
  const durationMs = preset * 60 * 1000;
  return {
    phase: 'running',
    durationMinutes: preset,
    remainingMs: durationMs,
    endsAt: nowMs + durationMs,
    completedSessionsToday: current.completedSessionsToday,
    completedMinutesToday: current.completedMinutesToday,
    sessionDate: getBeijingDateKey(nowMs),
    updatedAt: nowMs,
  };
}

export function pauseFocusTimer(
  state: FocusTimerState,
  nowMs: number = Date.now(),
): FocusTimerState {
  const current = reconcileFocusTimer(state, nowMs);
  if (current.phase !== 'running' || current.endsAt === null) {
    return current;
  }
  const left = Math.max(1000, current.endsAt - nowMs);
  return {
    ...current,
    phase: 'paused',
    remainingMs: left,
    endsAt: null,
    updatedAt: nowMs,
  };
}

export function resumeFocusTimer(
  state: FocusTimerState,
  nowMs: number = Date.now(),
): FocusTimerState {
  const current = reconcileFocusTimer(state, nowMs);
  if (current.phase !== 'paused') {
    return current;
  }
  const left = Math.max(1000, current.remainingMs);
  return {
    ...current,
    phase: 'running',
    remainingMs: left,
    endsAt: nowMs + left,
    updatedAt: nowMs,
  };
}

export function resetFocusTimer(
  state: FocusTimerState,
  durationMinutes?: FocusPresetMinutes,
  nowMs: number = Date.now(),
): FocusTimerState {
  const current = reconcileFocusTimer(state, nowMs);
  const preset = normalizePresetMinutes(
    durationMinutes ?? current.durationMinutes,
  );
  return createIdleFocusTimer(
    preset,
    nowMs,
    current.completedSessionsToday,
    current.completedMinutesToday,
  );
}

export function startEyeBreak(
  state: FocusTimerState,
  nowMs: number = Date.now(),
): FocusTimerState {
  const current = reconcileFocusTimer(state, nowMs);
  const breakMs = EYE_BREAK_SECONDS * 1000;
  return {
    ...current,
    phase: 'break-running',
    remainingMs: breakMs,
    endsAt: nowMs + breakMs,
    updatedAt: nowMs,
  };
}

export function dismissEyeBreak(
  state: FocusTimerState,
  nowMs: number = Date.now(),
): FocusTimerState {
  const current = reconcileFocusTimer(state, nowMs);
  return createIdleFocusTimer(
    current.durationMinutes,
    nowMs,
    current.completedSessionsToday,
    current.completedMinutesToday,
  );
}

/**
 * 提取今日专注统计快照，供 Portal 云同步写入 focusStats.daily。
 */
export function getFocusDailySnapshot(
  state: FocusTimerState,
): FocusDailySnapshot {
  const date =
    typeof state.sessionDate === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(state.sessionDate)
      ? state.sessionDate
      : getBeijingDateKey(state.updatedAt);
  const sessions =
    Number.isFinite(state.completedSessionsToday) &&
    state.completedSessionsToday > 0
      ? Math.min(99, Math.floor(state.completedSessionsToday))
      : 0;
  const minutes =
    typeof state.completedMinutesToday === 'number' &&
    Number.isFinite(state.completedMinutesToday) &&
    state.completedMinutesToday >= 0
      ? Math.min(1440, Math.floor(state.completedMinutesToday))
      : Math.min(
          1440,
          sessions * normalizePresetMinutes(state.durationMinutes),
        );
  return { date, sessions, minutes };
}

export function getRemainingMs(
  state: FocusTimerState,
  nowMs: number = Date.now(),
): number {
  if (
    (state.phase === 'running' || state.phase === 'break-running') &&
    state.endsAt !== null
  ) {
    return Math.max(0, state.endsAt - nowMs);
  }
  return Math.max(0, state.remainingMs);
}

export function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function resolveFocusTimerStorageKey(childId?: string | null): string {
  const cleaned = typeof childId === 'string' ? childId.trim() : '';
  if (!cleaned) return SHARED_FOCUS_TIMER_KEY;
  return `${SHARED_FOCUS_TIMER_PREFIX}${cleaned}`;
}

type RemovableStorage = MinimalStorage & {
  removeItem?: (key: string) => void;
  length?: number;
  key?: (index: number) => string | null;
};

export function clearFocusTimerStorage(storage?: RemovableStorage): void {
  const store = resolveStorage(storage) as RemovableStorage | null;
  if (!store || typeof store.removeItem !== 'function') return;
  try {
    store.removeItem(SHARED_FOCUS_TIMER_KEY);
  } catch {
    // 忽略删除异常
  }
  try {
    const keys = new Set<string>(Object.keys(store));
    if (typeof store.length === 'number' && typeof store.key === 'function') {
      for (let i = 0; i < store.length; i += 1) {
        const k = store.key(i);
        if (k) keys.add(k);
      }
    }
    for (const k of keys) {
      if (k === SHARED_FOCUS_TIMER_KEY || k.startsWith(SHARED_FOCUS_TIMER_PREFIX)) {
        store.removeItem(k);
      }
    }
  } catch {
    // 忽略枚举异常
  }
}

export function readFocusTimerState(
  storage?: MinimalStorage,
  nowMs: number = Date.now(),
  childId?: string | null,
): FocusTimerState {
  const store = resolveStorage(storage);
  if (!store) return createIdleFocusTimer(DEFAULT_FOCUS_MINUTES, nowMs);
  const storageKey = resolveFocusTimerStorageKey(childId);
  try {
    const raw = store.getItem(storageKey);
    if (!raw) return createIdleFocusTimer(DEFAULT_FOCUS_MINUTES, nowMs);
    return normalizeRawState(JSON.parse(raw), nowMs);
  } catch {
    return createIdleFocusTimer(DEFAULT_FOCUS_MINUTES, nowMs);
  }
}

export function writeFocusTimerState(
  state: FocusTimerState,
  storage?: MinimalStorage,
  childId?: string | null,
): void {
  const store = resolveStorage(storage);
  if (!store) return;
  const storageKey = resolveFocusTimerStorageKey(childId);
  try {
    store.setItem(storageKey, JSON.stringify(state));
  } catch {
    // 忽略隐私模式或配额限制
  }
}

export function subscribeFocusTimerSync(
  onChange: (state: FocusTimerState) => void,
  childId?: string | null,
): () => void {
  const win = getGlobalWindow();
  if (!win?.addEventListener || !win.removeEventListener) {
    return () => {};
  }
  const storageKey = resolveFocusTimerStorageKey(childId);

  const handleStorage = (event: {
    key?: string | null;
    newValue?: string | null;
  }) => {
    if (event.key === storageKey || event.key === null) {
      onChange(readFocusTimerState(undefined, Date.now(), childId));
    }
  };

  const handlePageShow = (event: { persisted?: boolean }) => {
    if (event.persisted) {
      onChange(readFocusTimerState(undefined, Date.now(), childId));
    }
  };

  win.addEventListener('storage', handleStorage);
  win.addEventListener('pageshow', handlePageShow);

  return () => {
    win.removeEventListener?.('storage', handleStorage);
    win.removeEventListener?.('pageshow', handlePageShow);
  };
}
