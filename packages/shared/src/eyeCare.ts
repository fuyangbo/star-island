export const SHARED_EYECARE_KEY = 'star-os:eyecare';
export const SHARED_EYECARE_SCHEDULE_KEY = 'star-os:eyecare-schedule';
export const SHARED_EYECARE_MANUAL_DATE_KEY = 'star-os:eyecare-manual-date';
export const DEFAULT_LEGACY_EYECARE_KEYS = [
  'crg-eyecare',
  'island-eyecare',
  'math-eyecare',
];

export interface EyeCareSchedule {
  enabled: boolean;
  startHour: number;
  startMinute: number;
  endHour: number;
  endMinute: number;
}

export const DEFAULT_EYECARE_SCHEDULE: EyeCareSchedule = {
  enabled: false,
  startHour: 19,
  startMinute: 30,
  endHour: 7,
  endMinute: 0,
};

export type MinimalStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

type MinimalWindowLike = {
  localStorage?: MinimalStorage;
  addEventListener?: (
    type: string,
    listener: (event: { key?: string | null; newValue?: string | null; persisted?: boolean }) => void,
  ) => void;
  removeEventListener?: (
    type: string,
    listener: (event: { key?: string | null; newValue?: string | null; persisted?: boolean }) => void,
  ) => void;
};

type MinimalDocumentLike = {
  body?: { classList: { toggle(name: string, force?: boolean): boolean } };
  documentElement?: { classList: { toggle(name: string, force?: boolean): boolean } };
};

function getGlobalWindow(): MinimalWindowLike | null {
  const g = globalThis as { window?: MinimalWindowLike };
  return g.window ?? null;
}

function getGlobalDocument(): MinimalDocumentLike | null {
  const g = globalThis as { document?: MinimalDocumentLike };
  return g.document ?? null;
}

function resolveStorage(storage?: MinimalStorage): MinimalStorage | null {
  if (storage) return storage;
  return getGlobalWindow()?.localStorage ?? null;
}

export function readSharedEyeCare(
  fallbackKeys: string[] = DEFAULT_LEGACY_EYECARE_KEYS,
  storage?: MinimalStorage,
): boolean | null {
  const store = resolveStorage(storage);
  if (!store) return null;
  try {
    const shared = store.getItem(SHARED_EYECARE_KEY);
    if (shared === '1') return true;
    if (shared === '0') return false;
    for (const key of fallbackKeys) {
      const legacy = store.getItem(key);
      if (legacy === '1') return true;
      if (legacy === '0') return false;
    }
    return null;
  } catch {
    return null;
  }
}

export function writeSharedEyeCare(
  enabled: boolean,
  storage?: MinimalStorage,
): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    store.setItem(SHARED_EYECARE_KEY, enabled ? '1' : '0');
  } catch {
    // 忽略隐私模式或配额限制
  }
}

export function applyEyeCareClass(
  enabled: boolean,
  doc?: MinimalDocumentLike,
): void {
  const target = doc ?? getGlobalDocument();
  if (!target) return;
  target.body?.classList.toggle('eye-care', enabled);
  target.documentElement?.classList.toggle('eye-care', enabled);
}

export function subscribeEyeCareSync(
  onChange: (enabled: boolean) => void,
  fallbackKeys: string[] = DEFAULT_LEGACY_EYECARE_KEYS,
): () => void {
  const win = getGlobalWindow();
  if (!win?.addEventListener || !win.removeEventListener) {
    return () => {};
  }

  const handleStorage = (event: { key?: string | null; newValue?: string | null }) => {
    if (event.key === SHARED_EYECARE_KEY) {
      if (event.newValue === '1') onChange(true);
      else if (event.newValue === '0') onChange(false);
    }
  };

  const handlePageShow = () => {
    const latest = readSharedEyeCare(fallbackKeys);
    if (latest !== null) {
      onChange(latest);
    }
  };

  win.addEventListener('storage', handleStorage);
  win.addEventListener('pageshow', handlePageShow);

  return () => {
    win.removeEventListener?.('storage', handleStorage);
    win.removeEventListener?.('pageshow', handlePageShow);
  };
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

export function normalizeEyeCareSchedule(raw: unknown): EyeCareSchedule {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_EYECARE_SCHEDULE };
  }
  const obj = raw as Record<string, unknown>;
  return {
    enabled: Boolean(obj.enabled),
    startHour: clampInt(obj.startHour, 0, 23, DEFAULT_EYECARE_SCHEDULE.startHour),
    startMinute: clampInt(obj.startMinute, 0, 59, DEFAULT_EYECARE_SCHEDULE.startMinute),
    endHour: clampInt(obj.endHour, 0, 23, DEFAULT_EYECARE_SCHEDULE.endHour),
    endMinute: clampInt(obj.endMinute, 0, 59, DEFAULT_EYECARE_SCHEDULE.endMinute),
  };
}

export function readEyeCareSchedule(storage?: MinimalStorage): EyeCareSchedule {
  const store = resolveStorage(storage);
  if (!store) return { ...DEFAULT_EYECARE_SCHEDULE };
  try {
    const raw = store.getItem(SHARED_EYECARE_SCHEDULE_KEY);
    if (!raw) return { ...DEFAULT_EYECARE_SCHEDULE };
    return normalizeEyeCareSchedule(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_EYECARE_SCHEDULE };
  }
}

export function writeEyeCareSchedule(
  schedule: Partial<EyeCareSchedule>,
  storage?: MinimalStorage,
): EyeCareSchedule {
  const merged = normalizeEyeCareSchedule({
    ...readEyeCareSchedule(storage),
    ...schedule,
  });
  const store = resolveStorage(storage);
  if (store) {
    try {
      store.setItem(SHARED_EYECARE_SCHEDULE_KEY, JSON.stringify(merged));
    } catch {
      // 忽略存储限制
    }
  }
  return merged;
}

export function formatLocalDateKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function markManualEyeCareOverride(
  now: Date = new Date(),
  storage?: MinimalStorage,
): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    store.setItem(SHARED_EYECARE_MANUAL_DATE_KEY, formatLocalDateKey(now));
  } catch {
    // 忽略存储限制
  }
}

export function clearManualEyeCareOverride(storage?: MinimalStorage): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    store.setItem(SHARED_EYECARE_MANUAL_DATE_KEY, '');
  } catch {
    // 忽略存储限制
  }
}

export function isWithinEyeCareWindow(
  schedule: EyeCareSchedule,
  now: Date = new Date(),
): boolean {
  if (!schedule.enabled) return false;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const startMinutes = schedule.startHour * 60 + schedule.startMinute;
  const endMinutes = schedule.endHour * 60 + schedule.endMinute;
  if (startMinutes === endMinutes) return true;
  if (startMinutes < endMinutes) {
    return nowMinutes >= startMinutes && nowMinutes < endMinutes;
  }
  // 跨午夜时段，例如 19:30 -> 次日 07:00
  return nowMinutes >= startMinutes || nowMinutes < endMinutes;
}

/**
 * 若启用了晚间自动护眼且当天未被用户手动覆盖，返回应切换的目标护眼状态；否则返回 null（不干预）。
 */
export function resolveAutoEyeCare(
  currentEnabled: boolean,
  now: Date = new Date(),
  storage?: MinimalStorage,
): boolean | null {
  const schedule = readEyeCareSchedule(storage);
  if (!schedule.enabled) return null;
  const store = resolveStorage(storage);
  const todayKey = formatLocalDateKey(now);
  try {
    if (store?.getItem(SHARED_EYECARE_MANUAL_DATE_KEY) === todayKey) {
      return null;
    }
  } catch {
    // 忽略读取异常
  }
  const shouldEnable = isWithinEyeCareWindow(schedule, now);
  return shouldEnable !== currentEnabled ? shouldEnable : null;
}
