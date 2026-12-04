export const SHARED_EYECARE_KEY = 'star-os:eyecare';

type MinimalStorage = Pick<Storage, 'getItem' | 'setItem'>;

function resolveStorage(storage?: MinimalStorage): MinimalStorage | null {
  if (storage) return storage;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

export function readSharedEyeCare(
  fallbackKeys: string[] = ['crg-eyecare', 'island-eyecare', 'math-eyecare'],
  storage?: MinimalStorage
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

export function writeSharedEyeCare(enabled: boolean, storage?: MinimalStorage): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    store.setItem(SHARED_EYECARE_KEY, enabled ? '1' : '0');
  } catch {
    // 忽略隐私模式或配额限制
  }
}
