export const SHARED_EYECARE_KEY = 'star-os:eyecare';
export const DEFAULT_LEGACY_EYECARE_KEYS = [
  'crg-eyecare',
  'island-eyecare',
  'math-eyecare',
];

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
