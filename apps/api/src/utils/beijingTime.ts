export const BEIJING_OFFSET_MS = 8 * 60 * 60 * 1000;
export const DAY_MS = 86_400_000;

function assertValidDate(now: Date): void {
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) {
    throw new RangeError('Invalid Date passed to beijingTime utility');
  }
}

function beijingParts(now: Date): {
  year: number;
  month: number;
  day: number;
} {
  assertValidDate(now);
  const shifted = new Date(now.getTime() + BEIJING_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
  };
}

/**
 * Format an instant as YYYY-MM-DD in Asia/Shanghai (UTC+8).
 */
export function formatBeijingDate(now: Date = new Date()): string {
  const { year, month, day } = beijingParts(now);
  return `${String(year).padStart(4, '0')}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Return the UTC Date representing 00:00:00.000+08:00 of the Beijing calendar day containing `now`.
 */
export function beijingDayStart(now: Date = new Date()): Date {
  const { year, month, day } = beijingParts(now);
  return new Date(Date.UTC(year, month, day) - BEIJING_OFFSET_MS);
}

/**
 * Return the UTC Date representing 00:00:00.000+08:00 `days` Beijing calendar days after `now`.
 */
export function beijingDayStartAfter(
  days: number,
  now: Date = new Date(),
): Date {
  if (!Number.isInteger(days)) {
    throw new RangeError('days must be an integer');
  }
  return new Date(beijingDayStart(now).getTime() + days * DAY_MS);
}

/**
 * Return the UTC Date representing 00:00:00.000+08:00 on day 1 of the Beijing calendar month containing `now`.
 */
export function beijingMonthStart(now: Date = new Date()): Date {
  const { year, month } = beijingParts(now);
  return new Date(Date.UTC(year, month, 1) - BEIJING_OFFSET_MS);
}
