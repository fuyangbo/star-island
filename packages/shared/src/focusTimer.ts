import type { MinimalStorage } from './eyeCare.js';

export const SHARED_FOCUS_TIMER_KEY = 'star-os:focus-timer';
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
  sessionDate: string;
  updatedAt: number;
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
): FocusTimerState {
  const preset = normalizePresetMinutes(durationMinutes);
  return {
    phase: 'idle',
    durationMinutes: preset,
    remainingMs: preset * 60 * 1000,
    endsAt: null,
    completedSessionsToday: Math.max(0, Math.floor(completedSessionsToday)),
    sessionDate: getBeijingDateKey(nowMs),
    updatedAt: nowMs,
  };
}

function normalizeRawState(
  raw: unknown,
  nowMs: number,
): FocusTimerState {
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

  if (state.phase === 'running' && state.endsAt !== null) {
    const left = state.endsAt - nowMs;
    if (left <= 0) {
      return {
        ...state,
        phase: 'break-ready',
        remainingMs: EYE_BREAK_SECONDS * 1000,
        endsAt: null,
        completedSessionsToday,
        sessionDate: today,
        updatedAt: nowMs,
      };
    }
    return {
      ...state,
      remainingMs: left,
      completedSessionsToday,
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
        sessionDate: today,
        updatedAt: nowMs,
      };
    }
    return {
      ...state,
      remainingMs: left,
      completedSessionsToday,
      sessionDate: today,
    };
  }

  if (state.sessionDate !== today) {
    return {
      ...state,
      completedSessionsToday: 0,
      sessionDate: today,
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
  return createIdleFocusTimer(preset, nowMs, current.completedSessionsToday);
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
  );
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

export function readFocusTimerState(
  storage?: MinimalStorage,
  nowMs: number = Date.now(),
): FocusTimerState {
  const store = resolveStorage(storage);
  if (!store) return createIdleFocusTimer(DEFAULT_FOCUS_MINUTES, nowMs);
  try {
    const raw = store.getItem(SHARED_FOCUS_TIMER_KEY);
    if (!raw) return createIdleFocusTimer(DEFAULT_FOCUS_MINUTES, nowMs);
    return normalizeRawState(JSON.parse(raw), nowMs);
  } catch {
    return createIdleFocusTimer(DEFAULT_FOCUS_MINUTES, nowMs);
  }
}

export function writeFocusTimerState(
  state: FocusTimerState,
  storage?: MinimalStorage,
): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    store.setItem(SHARED_FOCUS_TIMER_KEY, JSON.stringify(state));
  } catch {
    // 忽略隐私模式或配额限制
  }
}

export function subscribeFocusTimerSync(
  onChange: (state: FocusTimerState) => void,
): () => void {
  const win = getGlobalWindow();
  if (!win?.addEventListener || !win.removeEventListener) {
    return () => {};
  }

  const handleStorage = (event: {
    key?: string | null;
    newValue?: string | null;
  }) => {
    if (event.key === SHARED_FOCUS_TIMER_KEY || event.key === null) {
      onChange(readFocusTimerState());
    }
  };

  const handlePageShow = (event: { persisted?: boolean }) => {
    if (event.persisted) {
      onChange(readFocusTimerState());
    }
  };

  win.addEventListener('storage', handleStorage);
  win.addEventListener('pageshow', handlePageShow);

  return () => {
    win.removeEventListener?.('storage', handleStorage);
    win.removeEventListener?.('pageshow', handlePageShow);
  };
}
