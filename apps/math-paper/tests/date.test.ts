import { describe, expect, it } from 'vitest';
import {
  formatShanghaiDate,
  formatShanghaiDateTime,
  isValidDateString,
  resolveScheduleDueAtIso,
} from '../src/utils/date';

describe('Asia/Shanghai date utilities', () => {
  it('formats UTC instants to Beijing calendar YYYY-MM-DD across midnight boundaries', () => {
    expect(formatShanghaiDate('2026-12-08T16:30:00.000Z')).toBe('2026-12-09');
    expect(formatShanghaiDate('2026-12-08T15:59:59.000Z')).toBe('2026-12-08');
    expect(formatShanghaiDate('')).toBe('');
    expect(formatShanghaiDate(null)).toBe('');
    expect(formatShanghaiDate('not-a-date')).toBe('');
  });

  it('formats Shanghai date times and validates calendar date strings strictly', () => {
    expect(formatShanghaiDateTime('2026-12-08T16:05:00.000Z')).toContain(
      '2026/12/09',
    );
    expect(formatShanghaiDateTime('invalid')).toBe('');

    expect(isValidDateString('2026-12-09')).toBe(true);
    expect(isValidDateString('2026-02-30')).toBe(false);
    expect(isValidDateString('')).toBe(false);
  });

  it('safely resolves schedule dueAt without throwing RangeError when input is cleared', () => {
    const fixedNow = new Date('2026-12-08T04:00:00.000Z'); // 北京时间 2026-12-08 12:00

    expect(resolveScheduleDueAtIso('2026-12-15', null, fixedNow)).toBe(
      '2026-12-15T04:00:00.000Z',
    );

    // 清空日期时若原计划仍在有效窗口内，安全保留原北京时间日期中午
    expect(
      resolveScheduleDueAtIso('', '2026-12-12T16:00:00.000Z', fixedNow),
    ).toBe('2026-12-13T04:00:00.000Z');

    // 清空日期且原计划已过期或为空时，安全兜底为今天北京时间中午且不抛错
    expect(
      resolveScheduleDueAtIso('', '2026-12-01T04:00:00.000Z', fixedNow),
    ).toBe('2026-12-08T04:00:00.000Z');
    expect(resolveScheduleDueAtIso('', null, fixedNow)).toBe(
      '2026-12-08T04:00:00.000Z',
    );
  });
});
