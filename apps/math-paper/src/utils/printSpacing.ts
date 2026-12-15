export type PrintSpacing = 'standard' | 'spacious';

export const PRINT_SPACING_STORAGE_KEY = 'math-print-spacing';
export const DEFAULT_PRINT_SPACING: PrintSpacing = 'spacious';

export type PrintSpacingOption = {
  value: PrintSpacing;
  label: string;
  shortLabel: string;
  badge?: string;
  description: string;
};

export const PRINT_SPACING_OPTIONS: readonly PrintSpacingOption[] = [
  {
    value: 'spacious',
    label: '大留白打草稿',
    shortLabel: '大留白草稿',
    badge: '推荐',
    description: '每页约 2–3 题，适合列竖式、画线段图',
  },
  {
    value: 'standard',
    label: '标准省纸',
    shortLabel: '标准省纸',
    description: '每页约 4–5 题，常规留白',
  },
] as const;

export function normalizePrintSpacing(raw: unknown): PrintSpacing {
  return raw === 'standard' ? 'standard' : 'spacious';
}

export function readStoredPrintSpacing(): PrintSpacing {
  try {
    if (typeof localStorage === 'undefined') return DEFAULT_PRINT_SPACING;
    const saved = localStorage.getItem(PRINT_SPACING_STORAGE_KEY);
    if (saved === 'standard' || saved === 'spacious') {
      return saved;
    }
  } catch {
    // 忽略无痕模式或存储不可用异常
  }
  return DEFAULT_PRINT_SPACING;
}

export function writeStoredPrintSpacing(spacing: PrintSpacing): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(PRINT_SPACING_STORAGE_KEY, spacing);
    }
  } catch {
    // 忽略无痕模式或存储不可用异常
  }
}

export function printSpacingLabel(spacing: PrintSpacing): string {
  return spacing === 'spacious' ? '大留白草稿版' : '标准省纸版';
}
