import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SCREEN_GUARD_CONFIG,
  addDailyUsageSeconds,
  clearScreenGuardStorage,
  evaluateScreenGuard,
  grantTemporaryUnlock,
  isWithinBedtimeWindow,
  readDailyUsageSeconds,
  readTemporaryUnlockUntil,
  resolveScreenUnlockKey,
  resolveScreenUsageKey,
  type ScreenGuardConfig,
} from '../packages/shared/src/index';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem(key: string): string | null {
      return map.has(key) ? (map.get(key) ?? null) : null;
    },
    setItem(key: string, value: string): void {
      map.set(key, String(value));
    },
    removeItem(key: string): void {
      map.delete(key);
    },
    get length(): number {
      return map.size;
    },
    key(index: number): string | null {
      return [...map.keys()][index] ?? null;
    },
    dump(): Record<string, string> {
      return Object.fromEntries(map.entries());
    },
  };
}

/**
 * 构造指定北京时间（UTC+8）的 Date 实例，避免宿主机时区影响单测结果。
 */
function beijingDate(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second = 0,
): Date {
  return new Date(
    Date.UTC(year, month - 1, day, hour - 8, minute, second),
  );
}

describe('screenGuard (@math/shared)', () => {
  it('resolves child-scoped keys and isolates usage & unlock per child', () => {
    const storage = createMemoryStorage();
    expect(resolveScreenUsageKey()).toBe('star-os:screen-usage:guest');
    expect(resolveScreenUsageKey('   ')).toBe('star-os:screen-usage:guest');
    expect(resolveScreenUsageKey('child-a')).toBe(
      'star-os:screen-usage:child-a',
    );
    expect(resolveScreenUnlockKey()).toBe('star-os:screen-unlock:guest');
    expect(resolveScreenUnlockKey('child-b')).toBe(
      'star-os:screen-unlock:child-b',
    );

    addDailyUsageSeconds('child-a', 600, '2026-12-16', storage);
    addDailyUsageSeconds('child-b', 1800, '2026-12-16', storage);
    addDailyUsageSeconds(undefined, 120, '2026-12-16', storage);

    expect(readDailyUsageSeconds('child-a', '2026-12-16', storage)).toBe(600);
    expect(readDailyUsageSeconds('child-b', '2026-12-16', storage)).toBe(1800);
    expect(readDailyUsageSeconds(undefined, '2026-12-16', storage)).toBe(120);

    const nowMs = beijingDate(2026, 12, 16, 20, 0).getTime();
    const unlockA = grantTemporaryUnlock('child-a', 15, nowMs, storage);
    expect(unlockA).toBe(nowMs + 15 * 60 * 1000);
    expect(readTemporaryUnlockUntil('child-a', storage)).toBe(unlockA);
    expect(readTemporaryUnlockUntil('child-b', storage)).toBe(0);

    // 退出登录清理：清除全部 screen-usage* 和 screen-unlock*，保留其他无关 key
    storage.setItem('star-os:eyecare', '1');
    clearScreenGuardStorage(storage);
    expect(readDailyUsageSeconds('child-a', '2026-12-16', storage)).toBe(0);
    expect(readDailyUsageSeconds('child-b', '2026-12-16', storage)).toBe(0);
    expect(readDailyUsageSeconds(undefined, '2026-12-16', storage)).toBe(0);
    expect(readTemporaryUnlockUntil('child-a', storage)).toBe(0);
    expect(storage.getItem('star-os:eyecare')).toBe('1');
  });

  it('resets daily usage automatically across Beijing dates and clamps bounds', () => {
    const storage = createMemoryStorage();
    expect(addDailyUsageSeconds('child-1', 300, '2026-12-16', storage)).toBe(
      300,
    );
    expect(addDailyUsageSeconds('child-1', 120, '2026-12-16', storage)).toBe(
      420,
    );
    // 负数或非法增量不会倒扣已用时长
    expect(addDailyUsageSeconds('child-1', -200, '2026-12-16', storage)).toBe(
      420,
    );
    expect(
      addDailyUsageSeconds('child-1', Number.NaN, '2026-12-16', storage),
    ).toBe(420);

    // 次日自动归零并重新累计
    expect(readDailyUsageSeconds('child-1', '2026-12-17', storage)).toBe(0);
    expect(addDailyUsageSeconds('child-1', 90, '2026-12-17', storage)).toBe(90);
    expect(readDailyUsageSeconds('child-1', '2026-12-17', storage)).toBe(90);

    // 超过单日最大秒数时钳制在 86400
    expect(
      addDailyUsageSeconds('child-1', 100_000, '2026-12-17', storage),
    ).toBe(86_400);
  });

  it('handles overnight and same-day bedtime windows accurately', () => {
    // 跨午夜窗口 21:30 -> 06:30
    expect(isWithinBedtimeWindow(21 * 60 + 29, '21:30', '06:30')).toBe(false);
    expect(isWithinBedtimeWindow(21 * 60 + 30, '21:30', '06:30')).toBe(true);
    expect(isWithinBedtimeWindow(23 * 60 + 59, '21:30', '06:30')).toBe(true);
    expect(isWithinBedtimeWindow(0, '21:30', '06:30')).toBe(true);
    expect(isWithinBedtimeWindow(6 * 60 + 29, '21:30', '06:30')).toBe(true);
    expect(isWithinBedtimeWindow(6 * 60 + 30, '21:30', '06:30')).toBe(false);
    expect(isWithinBedtimeWindow(14 * 60, '21:30', '06:30')).toBe(false);

    // 同日窗口（如午休 13:00 -> 14:30）
    expect(isWithinBedtimeWindow(12 * 60 + 59, '13:00', '14:30')).toBe(false);
    expect(isWithinBedtimeWindow(13 * 60, '13:00', '14:30')).toBe(true);
    expect(isWithinBedtimeWindow(14 * 60 + 29, '13:00', '14:30')).toBe(true);
    expect(isWithinBedtimeWindow(14 * 60 + 30, '13:00', '14:30')).toBe(false);

    // 相同起止时间或非法格式安全返回 false
    expect(isWithinBedtimeWindow(22 * 60, '21:30', '21:30')).toBe(false);
    expect(isWithinBedtimeWindow(22 * 60, '25:00', '06:30')).toBe(false);
    expect(isWithinBedtimeWindow(Number.NaN, '21:30', '06:30')).toBe(false);
  });

  it('evaluates daily limit, bedtime lock, and 15-minute temporary unlock', () => {
    const afternoon = beijingDate(2026, 12, 16, 16, 0);
    const lateNight = beijingDate(2026, 12, 16, 22, 15);
    const earlyMorning = beijingDate(2026, 12, 17, 5, 45);

    // 默认配置（双关）不锁定，但正确计算剩余分钟
    expect(evaluateScreenGuard(DEFAULT_SCREEN_GUARD_CONFIG, 3000, lateNight)).toEqual({
      locked: false,
      reason: 'none',
      remainingMinutes: 0,
      usedMinutes: 50,
      limitMinutes: 40,
      unlockedTemporarily: false,
    });

    const activeConfig: ScreenGuardConfig = {
      enabled: true,
      dailyLimitMinutes: 40,
      bedtimeEnabled: true,
      bedtimeStart: '21:30',
      bedtimeEnd: '06:30',
      unlockPin: '1234',
    };

    // 下午未满 40 分钟：正常放行
    expect(evaluateScreenGuard(activeConfig, 25 * 60 + 30, afternoon)).toEqual({
      locked: false,
      reason: 'none',
      remainingMinutes: 15,
      usedMinutes: 25,
      limitMinutes: 40,
      unlockedTemporarily: false,
    });

    // 下午刚好达到 40 分钟：触发每日上限锁
    expect(evaluateScreenGuard(activeConfig, 40 * 60, afternoon)).toEqual({
      locked: true,
      reason: 'daily-limit',
      remainingMinutes: 0,
      usedMinutes: 40,
      limitMinutes: 40,
      unlockedTemporarily: false,
    });

    // 22:15 即使只用了 5 分钟：触发睡前休眠锁
    expect(evaluateScreenGuard(activeConfig, 5 * 60, lateNight)).toEqual({
      locked: true,
      reason: 'bedtime',
      remainingMinutes: 35,
      usedMinutes: 5,
      limitMinutes: 40,
      unlockedTemporarily: false,
    });

    // 次日 05:45（跨午夜后）仍处于睡前休眠窗口
    expect(evaluateScreenGuard(activeConfig, 0, earlyMorning)).toEqual({
      locked: true,
      reason: 'bedtime',
      remainingMinutes: 40,
      usedMinutes: 0,
      limitMinutes: 40,
      unlockedTemporarily: false,
    });

    // 家长临时加时解锁 15 分钟：在 15 分钟内放行每日上限与睡前锁
    const storage = createMemoryStorage();
    const unlockUntil = grantTemporaryUnlock(
      'child-x',
      15,
      afternoon.getTime(),
      storage,
    );
    const tenMinutesLater = new Date(afternoon.getTime() + 10 * 60 * 1000);
    const sixteenMinutesLater = new Date(afternoon.getTime() + 16 * 60 * 1000);

    expect(
      evaluateScreenGuard(
        activeConfig,
        45 * 60,
        tenMinutesLater,
        readTemporaryUnlockUntil('child-x', storage),
      ),
    ).toEqual({
      locked: false,
      reason: 'none',
      remainingMinutes: 0,
      usedMinutes: 45,
      limitMinutes: 40,
      unlockedTemporarily: true,
    });

    // 15 分钟过期后恢复锁定
    expect(
      evaluateScreenGuard(
        activeConfig,
        45 * 60,
        sixteenMinutesLater,
        unlockUntil,
      ),
    ).toEqual({
      locked: true,
      reason: 'daily-limit',
      remainingMinutes: 0,
      usedMinutes: 45,
      limitMinutes: 40,
      unlockedTemporarily: false,
    });

    // 睡前锁也支持家长临时解锁 15 分钟
    const bedtimeUnlock = grantTemporaryUnlock(
      'child-x',
      15,
      lateNight.getTime(),
      storage,
    );
    expect(
      evaluateScreenGuard(
        activeConfig,
        10 * 60,
        new Date(lateNight.getTime() + 5 * 60 * 1000),
        bedtimeUnlock,
      ),
    ).toEqual({
      locked: false,
      reason: 'none',
      remainingMinutes: 30,
      usedMinutes: 10,
      limitMinutes: 40,
      unlockedTemporarily: true,
    });
  });
});
