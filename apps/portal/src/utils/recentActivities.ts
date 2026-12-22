export const RECENT_ACTIVITIES_KEY_PREFIX = 'star-os:recent-activities:';
export const MAX_RECENT_ACTIVITIES = 4;

export type RecentActivitySubject = 'math' | 'chinese' | 'english' | 'explore';

export interface RecentActivityItem {
  id: string;
  title: string;
  subject: RecentActivitySubject;
  icon: string;
  routeOrAction: string;
  visitedAt: string;
}

export type MinimalStorage = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem?: (key: string) => void;
  length?: number;
  key?: (index: number) => string | null;
};

const VALID_SUBJECTS = new Set<RecentActivitySubject>(['math', 'chinese', 'english', 'explore']);

function normalizeChildSegment(childId?: string | null): string {
  const cleaned = typeof childId === 'string' ? childId.trim() : '';
  return cleaned || 'guest';
}

function resolveStorage(storage?: MinimalStorage | null): MinimalStorage | null {
  if (storage) return storage;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

export function resolveRecentActivitiesKey(childId?: string | null): string {
  return `${RECENT_ACTIVITIES_KEY_PREFIX}${normalizeChildSegment(childId)}`;
}

function normalizeRecentActivityItem(raw: unknown): RecentActivityItem | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' ? obj.id.trim().slice(0, 48) : '';
  const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, 32) : '';
  const subject = obj.subject as RecentActivitySubject;
  const icon = typeof obj.icon === 'string' ? obj.icon.trim().slice(0, 12) : '';
  const routeOrAction =
    typeof obj.routeOrAction === 'string' ? obj.routeOrAction.trim().slice(0, 120) : '';
  const visitedAt =
    typeof obj.visitedAt === 'string' && obj.visitedAt.trim()
      ? obj.visitedAt.trim().slice(0, 40)
      : new Date().toISOString();

  if (!id || !title || !VALID_SUBJECTS.has(subject) || !routeOrAction) {
    return null;
  }
  return {
    id,
    title,
    subject,
    icon: icon || '✨',
    routeOrAction,
    visitedAt
  };
}

/**
 * 读取指定孩子的「最近练过」快捷记录列表（按孩子隔离，最多 4 条，去重）。
 */
export function readRecentActivities(
  childId?: string | null,
  storage?: MinimalStorage | null
): RecentActivityItem[] {
  const store = resolveStorage(storage);
  if (!store) return [];
  try {
    const raw = store.getItem(resolveRecentActivitiesKey(childId));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const out: RecentActivityItem[] = [];
    for (const entry of parsed) {
      if (out.length >= MAX_RECENT_ACTIVITIES) break;
      const clean = normalizeRecentActivityItem(entry);
      if (!clean || seen.has(clean.id)) continue;
      seen.add(clean.id);
      out.push(clean);
    }
    return out;
  } catch {
    return [];
  }
}

/**
 * 记录一条「最近练过」项目：同 id 自动去重并前置到首位，最多保留 4 条。
 */
export function recordRecentActivity(
  childId: string | null | undefined,
  item: Omit<RecentActivityItem, 'visitedAt'> & { visitedAt?: string },
  storage?: MinimalStorage | null
): RecentActivityItem[] {
  const clean = normalizeRecentActivityItem({
    ...item,
    visitedAt: item.visitedAt || new Date().toISOString()
  });
  const current = readRecentActivities(childId, storage);
  if (!clean) return current;

  const next = [clean, ...current.filter((entry) => entry.id !== clean.id)].slice(
    0,
    MAX_RECENT_ACTIVITIES
  );
  const store = resolveStorage(storage);
  if (store) {
    try {
      store.setItem(resolveRecentActivitiesKey(childId), JSON.stringify(next));
    } catch {
      // 忽略隐私模式或配额异常
    }
  }
  return next;
}

/**
 * 退出登录时清理全部孩子的「最近练过」本地缓存，避免跨账号串数据。
 */
export function clearRecentActivitiesStorage(storage?: MinimalStorage | null): void {
  const store = resolveStorage(storage);
  if (!store || typeof store.removeItem !== 'function') return;
  try {
    const keys = new Set<string>(Object.keys(store));
    if (typeof store.length === 'number' && typeof store.key === 'function') {
      for (let i = 0; i < store.length; i += 1) {
        const k = store.key(i);
        if (k) keys.add(k);
      }
    }
    for (const key of keys) {
      if (key.startsWith(RECENT_ACTIVITIES_KEY_PREFIX)) {
        store.removeItem(key);
      }
    }
  } catch {
    // 忽略存储枚举或删除异常
  }
}
