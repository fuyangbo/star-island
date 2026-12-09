export const SHARED_READ_SIZE_KEY = 'star-os:read-size';

export type ReadSizePreset = 'sm' | 'md' | 'lg';

export const READ_SIZE_MAP: Record<ReadSizePreset, string> = {
  sm: '1rem',
  md: '1.125rem',
  lg: '1.3rem',
};

export const READ_SIZE_LABELS: Record<ReadSizePreset, string> = {
  sm: 'A-',
  md: 'A',
  lg: 'A+',
};

type MinimalStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

type MinimalWindowLike = {
  localStorage?: MinimalStorage;
  addEventListener?: (
    type: string,
    listener: (event: { key?: string | null; newValue?: string | null }) => void,
  ) => void;
  removeEventListener?: (
    type: string,
    listener: (event: { key?: string | null; newValue?: string | null }) => void,
  ) => void;
};

type MinimalDocumentLike = {
  documentElement?: {
    style?: { setProperty(name: string, value: string): void };
  };
};

function isReadSizePreset(value: unknown): value is ReadSizePreset {
  return value === 'sm' || value === 'md' || value === 'lg';
}

function getWin(): MinimalWindowLike | null {
  return (globalThis as { window?: MinimalWindowLike }).window ?? null;
}

function getDoc(): MinimalDocumentLike | null {
  return (globalThis as { document?: MinimalDocumentLike }).document ?? null;
}

export function readSharedReadSize(storage?: MinimalStorage): ReadSizePreset {
  const store = storage ?? getWin()?.localStorage ?? null;
  if (!store) return 'md';
  try {
    const raw = store.getItem(SHARED_READ_SIZE_KEY);
    return isReadSizePreset(raw) ? raw : 'md';
  } catch {
    return 'md';
  }
}

export function writeSharedReadSize(
  preset: ReadSizePreset,
  storage?: MinimalStorage,
): void {
  const store = storage ?? getWin()?.localStorage ?? null;
  if (!store) return;
  try {
    store.setItem(SHARED_READ_SIZE_KEY, preset);
  } catch {
    // 忽略隐私模式或存储受限
  }
}

export function applyReadSizeCssVar(
  preset: ReadSizePreset,
  doc?: MinimalDocumentLike,
): void {
  const target = doc ?? getDoc();
  target?.documentElement?.style?.setProperty(
    '--star-read-size',
    READ_SIZE_MAP[preset],
  );
}

export function subscribeReadSizeSync(
  onChange: (preset: ReadSizePreset) => void,
): () => void {
  const win = getWin();
  if (!win?.addEventListener || !win.removeEventListener) return () => {};

  const handleStorage = (event: {
    key?: string | null;
    newValue?: string | null;
  }) => {
    if (
      event.key === SHARED_READ_SIZE_KEY &&
      isReadSizePreset(event.newValue)
    ) {
      onChange(event.newValue);
    }
  };

  const handlePageShow = () => {
    onChange(readSharedReadSize());
  };

  win.addEventListener('storage', handleStorage);
  win.addEventListener('pageshow', handlePageShow);

  return () => {
    win.removeEventListener?.('storage', handleStorage);
    win.removeEventListener?.('pageshow', handlePageShow);
  };
}
