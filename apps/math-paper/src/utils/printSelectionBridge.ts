export const PENDING_PRINT_SELECTION_KEY = 'star-os:mp-pending-print';
export const MAX_PENDING_PRINT_IDS = 50;
export const MAX_PRESET_TITLE_LENGTH = 40;
export const MAX_REASON_LABEL_LENGTH = 20;

export interface MinimalSessionStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface PendingPrintSelection {
  childId?: string;
  mistakeIds: string[];
  savedAt: number;
  presetTitle?: string;
  reasonLabel?: string;
}

export interface SavePendingPrintSelectionInput {
  childId?: string | null;
  mistakeIds: readonly string[];
  presetTitle?: string | null;
  reasonLabel?: string | null;
}

function resolveSessionStorage(
  storage?: MinimalSessionStorage,
): MinimalSessionStorage | null {
  if (storage) return storage;
  const g = globalThis as {
    sessionStorage?: MinimalSessionStorage;
    window?: { sessionStorage?: MinimalSessionStorage };
  };
  try {
    return g.window?.sessionStorage ?? g.sessionStorage ?? null;
  } catch {
    return null;
  }
}

function sanitizeMistakeIds(ids: unknown): string[] {
  if (!Array.isArray(ids)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of ids) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
    if (result.length >= MAX_PENDING_PRINT_IDS) break;
  }
  return result;
}

function sanitizeText(value: unknown, maxLength: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const clipped = Array.from(trimmed).slice(0, maxLength).join('').trim();
  return clipped || undefined;
}

/**
 * 将错题库中勾选的错题临时写入 sessionStorage，供跳转到 A4 打印页后自动预选。
 * 限制最多 50 题且自动去重；无 sessionStorage 时安全降级返回 false。
 */
export function savePendingPrintSelection(
  input: SavePendingPrintSelectionInput,
  storage?: MinimalSessionStorage,
): boolean {
  const store = resolveSessionStorage(storage);
  if (!store) return false;

  const mistakeIds = sanitizeMistakeIds(input?.mistakeIds);
  if (mistakeIds.length === 0) {
    try {
      store.removeItem(PENDING_PRINT_SELECTION_KEY);
    } catch {
      // 忽略清理失败
    }
    return false;
  }

  const rawChildId =
    typeof input?.childId === 'string' ? input.childId.trim() : '';
  const presetTitle = sanitizeText(input?.presetTitle, MAX_PRESET_TITLE_LENGTH);
  const reasonLabel = sanitizeText(input?.reasonLabel, MAX_REASON_LABEL_LENGTH);
  const payload: PendingPrintSelection = {
    ...(rawChildId ? { childId: rawChildId } : {}),
    mistakeIds,
    savedAt: Date.now(),
    ...(presetTitle ? { presetTitle } : {}),
    ...(reasonLabel ? { reasonLabel } : {}),
  };

  try {
    store.setItem(PENDING_PRINT_SELECTION_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

/**
 * 读取并立即清空待带入打印页的错题选择（阅后即清）。
 * 对无 sessionStorage 或损坏 JSON 具备完整容错，异常时返回 null。
 */
export function consumePendingPrintSelection(
  storage?: MinimalSessionStorage,
): PendingPrintSelection | null {
  const store = resolveSessionStorage(storage);
  if (!store) return null;

  let raw: string | null = null;
  try {
    raw = store.getItem(PENDING_PRINT_SELECTION_KEY);
  } catch {
    return null;
  }

  // 阅后即清：即使内容损坏也先清除，避免反复解析报错
  if (raw !== null) {
    try {
      store.removeItem(PENDING_PRINT_SELECTION_KEY);
    } catch {
      // 忽略清理失败
    }
  }

  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return null;
    const mistakeIds = sanitizeMistakeIds(parsed.mistakeIds);
    if (mistakeIds.length === 0) return null;
    const childId =
      typeof parsed.childId === 'string' && parsed.childId.trim()
        ? parsed.childId.trim()
        : undefined;
    const rawTime = parsed.savedAt ?? parsed.createdAt;
    const savedAt =
      typeof rawTime === 'number' && Number.isFinite(rawTime)
        ? rawTime
        : Date.now();
    const presetTitle = sanitizeText(
      parsed.presetTitle,
      MAX_PRESET_TITLE_LENGTH,
    );
    const reasonLabel = sanitizeText(
      parsed.reasonLabel,
      MAX_REASON_LABEL_LENGTH,
    );
    return {
      ...(childId ? { childId } : {}),
      mistakeIds,
      savedAt,
      ...(presetTitle ? { presetTitle } : {}),
      ...(reasonLabel ? { reasonLabel } : {}),
    };
  } catch {
    return null;
  }
}
