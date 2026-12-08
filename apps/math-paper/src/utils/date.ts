export const SHANGHAI_TZ = 'Asia/Shanghai';

const shanghaiDateFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: SHANGHAI_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const shanghaiDateTimeFormatter = new Intl.DateTimeFormat('zh-CN', {
  timeZone: SHANGHAI_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

function toValidDate(input: Date | string | number | null | undefined): Date | null {
  if (input === null || input === undefined || input === '') return null;
  const date = input instanceof Date ? input : new Date(input);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * 使用 Asia/Shanghai 时区格式化为 YYYY-MM-DD；无效或空输入返回空字符串。
 */
export function formatShanghaiDate(
  input: Date | string | number | null | undefined,
): string {
  const date = toValidDate(input);
  if (!date) return '';
  const parts = shanghaiDateFormatter.formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value ?? '';
  const month = parts.find((p) => p.type === 'month')?.value ?? '';
  const day = parts.find((p) => p.type === 'day')?.value ?? '';
  if (!year || !month || !day) return '';
  return `${year}-${month}-${day}`;
}

/**
 * 使用 Asia/Shanghai 时区格式化为可读日期时间（YYYY/MM/DD HH:mm）；无效输入返回空字符串。
 */
export function formatShanghaiDateTime(
  input: Date | string | number | null | undefined,
): string {
  const date = toValidDate(input);
  if (!date) return '';
  return shanghaiDateTimeFormatter.format(date);
}

/**
 * 校验 YYYY-MM-DD 格式并反查日历日期，防止 2026-02-31 等非法日期溢出。
 */
export function isValidDateString(value: string): boolean {
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return false;
  const parsed = new Date(`${trimmed}T12:00:00+08:00`);
  if (Number.isNaN(parsed.getTime())) return false;
  return formatShanghaiDate(parsed) === trimmed;
}

/**
 * 解析并安全兜底复习安排日期为 ISO 字符串，确保清空日期框或旧日期失效时绝不抛 RangeError。
 */
export function resolveScheduleDueAtIso(
  dateInput: string,
  fallbackDueAt?: string | null,
  now: Date = new Date(),
): string {
  const trimmed = dateInput.trim();
  if (isValidDateString(trimmed)) {
    return new Date(`${trimmed}T12:00:00+08:00`).toISOString();
  }

  const todayStr = formatShanghaiDate(now);
  const maxDateStr = formatShanghaiDate(
    new Date(now.getTime() + 365 * 86_400_000),
  );
  const fallbackStr = formatShanghaiDate(fallbackDueAt);

  if (
    fallbackStr &&
    todayStr &&
    maxDateStr &&
    fallbackStr >= todayStr &&
    fallbackStr <= maxDateStr
  ) {
    return new Date(`${fallbackStr}T12:00:00+08:00`).toISOString();
  }

  const safeTodayStr = todayStr || formatShanghaiDate(new Date());
  return new Date(`${safeTodayStr}T12:00:00+08:00`).toISOString();
}
