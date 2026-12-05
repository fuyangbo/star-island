export const BEIJING_TIMEZONE = 'Asia/Shanghai';
export const DAY_MS = 86_400_000;

/**
 * Format the current (or given) instant as YYYY-MM-DD in Asia/Shanghai (Beijing time).
 */
export function todayBeijing(now = new Date()): string {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: BEIJING_TIMEZONE,
  }).format(now);
}

export const today = todayBeijing;

/**
 * Validate a historical YYYY-MM-DD date string up to Beijing today (no impossible calendar dates).
 */
export function isValidHistoryDate(
  value: unknown,
  maxDate = todayBeijing(),
): value is string {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    value < '2020-01-01' ||
    value > maxDate
  ) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}
