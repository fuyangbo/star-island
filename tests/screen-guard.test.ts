import { describe, expect, it, vi } from 'vitest';
import {
  CROSS_APP_CHECKIN_KEY_PREFIX,
  DEFAULT_SCREEN_GUARD_CONFIG,
  SCREEN_GUARD_CFG_KEY_PREFIX,
  SCREEN_USAGE_HISTORY_KEY_PREFIX,
  addDailyUsageSeconds,
  clearCrossAppCheckinStorage,
  clearScreenGuardStorage,
  evaluateScreenGuard,
  getBeijingDateKey,
  grantTemporaryUnlock,
  isWithinBedtimeWindow,
  markCrossAppTaskDone,
  readCrossAppTasksDone,
  readDailyUsageSeconds,
  readScreenGuardConfig,
  readStudyMinutesHistory,
  readTemporaryUnlockUntil,
  recordStudyMinutesHistory,
  resolveCrossAppCheckinKey,
  resolveScreenGuardConfigKey,
  resolveScreenUnlockKey,
  resolveScreenUsageHistoryKey,
  resolveScreenUsageKey,
  subscribeCrossAppCheckinSync,
  subscribeScreenGuardSync,
  writeScreenGuardConfig,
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

  it('reads, writes, normalizes, syncs, and clears cross-app screenGuard config cache', () => {
    const storage = createMemoryStorage();
    expect(SCREEN_GUARD_CFG_KEY_PREFIX).toBe('star-os:screen-guard-cfg');
    expect(resolveScreenGuardConfigKey()).toBe('star-os:screen-guard-cfg:guest');
    expect(resolveScreenGuardConfigKey('  ')).toBe(
      'star-os:screen-guard-cfg:guest',
    );
    expect(resolveScreenGuardConfigKey('child-a')).toBe(
      'star-os:screen-guard-cfg:child-a',
    );

    // 缺失或损坏 JSON 时返回默认配置独立副本
    const missingCfg = readScreenGuardConfig('child-a', storage);
    expect(missingCfg).toEqual(DEFAULT_SCREEN_GUARD_CONFIG);
    expect(missingCfg).not.toBe(DEFAULT_SCREEN_GUARD_CONFIG);

    storage.setItem(resolveScreenGuardConfigKey('child-a'), '{broken-json');
    expect(readScreenGuardConfig('child-a', storage)).toEqual(
      DEFAULT_SCREEN_GUARD_CONFIG,
    );

    // 写入时自动归一化并按 childId 隔离
    const written = writeScreenGuardConfig(
      {
        enabled: true,
        dailyLimitMinutes: 500, // 应钳制到 240
        bedtimeEnabled: true,
        bedtimeStart: '21:15',
        bedtimeEnd: '99:99', // 非法时间回退默认 06:30
        unlockPin: '1234',
        updatedAt: '2026-12-17T08:00:00Z',
      },
      'child-a',
      storage,
    );
    expect(written).toEqual({
      enabled: true,
      dailyLimitMinutes: 240,
      bedtimeEnabled: true,
      bedtimeStart: '21:15',
      bedtimeEnd: '06:30',
      unlockPin: '1234',
      updatedAt: '2026-12-17T08:00:00Z',
    });
    expect(readScreenGuardConfig('child-a', storage)).toEqual(written);
    expect(readScreenGuardConfig('child-b', storage)).toEqual(
      DEFAULT_SCREEN_GUARD_CONFIG,
    );

    // 退出清理应同时删除 screen-guard-cfg:*、screen-usage:*、screen-unlock:*，保留无关 key
    storage.setItem('star-os:eyecare', '1');
    addDailyUsageSeconds('child-a', 300, '2026-12-17', storage);
    grantTemporaryUnlock('child-a', 15, Date.now(), storage);
    clearScreenGuardStorage(storage);
    expect(storage.getItem(resolveScreenGuardConfigKey('child-a'))).toBeNull();
    expect(readScreenGuardConfig('child-a', storage)).toEqual(
      DEFAULT_SCREEN_GUARD_CONFIG,
    );
    expect(readDailyUsageSeconds('child-a', '2026-12-17', storage)).toBe(0);
    expect(readTemporaryUnlockUntil('child-a', storage)).toBe(0);
    expect(storage.getItem('star-os:eyecare')).toBe('1');

    // SSR 无 window 时 subscribeScreenGuardSync 安全返回空函数
    const unsubNoWin = subscribeScreenGuardSync('child-a', () => {});
    expect(() => unsubNoWin()).not.toThrow();

    // 模拟 window storage 事件监听
    const listeners = new Map<string, Set<(e: { key?: string | null }) => void>>();
    const mockWindow = {
      addEventListener(type: string, fn: (e: { key?: string | null }) => void) {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type)!.add(fn);
      },
      removeEventListener(
        type: string,
        fn: (e: { key?: string | null }) => void,
      ) {
        listeners.get(type)?.delete(fn);
      },
    };
    const prevWindow = (globalThis as { window?: unknown }).window;
    (globalThis as { window?: unknown }).window = mockWindow;
    try {
      const onChange = vi.fn();
      const unsub = subscribeScreenGuardSync('child-a', onChange);
      const emit = (key: string | null) => {
        for (const fn of listeners.get('storage') ?? []) {
          fn({ key });
        }
      };

      emit(resolveScreenGuardConfigKey('child-a'));
      emit(resolveScreenUsageKey('child-a'));
      emit(resolveScreenUsageHistoryKey('child-a'));
      emit(resolveScreenUnlockKey('child-a'));
      emit(null);
      expect(onChange).toHaveBeenCalledTimes(5);

      // 其他孩子或无关 key 不应触发
      emit(resolveScreenGuardConfigKey('child-b'));
      emit(resolveScreenUsageHistoryKey('child-b'));
      emit('star-os:eyecare');
      expect(onChange).toHaveBeenCalledTimes(5);

      // 取消订阅后不再触发
      unsub();
      emit(resolveScreenGuardConfigKey('child-a'));
      expect(onChange).toHaveBeenCalledTimes(5);
    } finally {
      if (prevWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = prevWindow;
      }
    }
  });

  it('tracks 14-day study minutes history automatically from addDailyUsageSeconds, prunes oldest days, merges today usage, and clears on logout', () => {
    const storage = createMemoryStorage();
    expect(SCREEN_USAGE_HISTORY_KEY_PREFIX).toBe(
      'star-os:screen-usage-history',
    );
    expect(resolveScreenUsageHistoryKey()).toBe(
      'star-os:screen-usage-history:guest',
    );
    expect(resolveScreenUsageHistoryKey('  ')).toBe(
      'star-os:screen-usage-history:guest',
    );
    expect(resolveScreenUsageHistoryKey('child-a')).toBe(
      'star-os:screen-usage-history:child-a',
    );

    // 累计不足 60 秒且当日无记录时不写入 0 分钟
    addDailyUsageSeconds('child-a', 45, '2026-12-10', storage);
    expect(readStudyMinutesHistory('child-a', storage)).toEqual({});

    // 累计达到 60 秒后自动沉淀为 1 分钟，后续继续累加自动刷新较大值
    addDailyUsageSeconds('child-a', 30, '2026-12-10', storage);
    expect(readStudyMinutesHistory('child-a', storage)).toEqual({
      '2026-12-10': 1,
    });
    addDailyUsageSeconds('child-a', 240, '2026-12-10', storage);
    expect(readStudyMinutesHistory('child-a', storage)).toEqual({
      '2026-12-10': 5,
    });

    // 同日写入更小值不会倒扣，超过 480 分钟上限会被钳制到 480
    recordStudyMinutesHistory('2026-12-10', 2, 'child-a', storage);
    expect(readStudyMinutesHistory('child-a', storage)['2026-12-10']).toBe(5);
    recordStudyMinutesHistory('2026-12-11', 999, 'child-a', storage);
    expect(readStudyMinutesHistory('child-a', storage)['2026-12-11']).toBe(480);

    // 非法日期被忽略
    recordStudyMinutesHistory('invalid-date', 30, 'child-a', storage);
    expect(
      Object.hasOwn(readStudyMinutesHistory('child-a', storage), 'invalid-date'),
    ).toBe(false);

    // 超过 14 天自动裁剪掉最旧日期，仅保留最近 14 天
    for (let day = 1; day <= 17; day += 1) {
      const dateKey = `2026-11-${String(day).padStart(2, '0')}`;
      recordStudyMinutesHistory(dateKey, day * 2, 'child-b', storage);
    }
    const historyB = readStudyMinutesHistory('child-b', storage);
    const keysB = Object.keys(historyB).sort();
    expect(keysB).toHaveLength(14);
    expect(keysB[0]).toBe('2026-11-04');
    expect(keysB[keysB.length - 1]).toBe('2026-11-17');
    expect(historyB['2026-11-01']).toBeUndefined();
    expect(historyB['2026-11-03']).toBeUndefined();
    expect(historyB['2026-11-17']).toBe(34);

    // 兼容只写了当日 screen-usage 秒数、未直接写 history 的场景：readStudyMinutesHistory 实时合并当日分钟数
    const todayKey = getBeijingDateKey();
    storage.setItem(
      resolveScreenUsageKey('child-today'),
      JSON.stringify({ date: todayKey, usedSeconds: 185 }),
    );
    expect(readStudyMinutesHistory('child-today', storage)).toEqual({
      [todayKey]: 3,
    });
    // 若历史已有更大值，取 Math.max 不被覆盖
    recordStudyMinutesHistory(todayKey, 12, 'child-today', storage);
    expect(readStudyMinutesHistory('child-today', storage)).toEqual({
      [todayKey]: 12,
    });

    // clearScreenGuardStorage 一并清理所有 history 键，保留无关 key
    storage.setItem('star-os:eyecare', '1');
    clearScreenGuardStorage(storage);
    expect(
      storage.getItem(resolveScreenUsageHistoryKey('child-a')),
    ).toBeNull();
    expect(
      storage.getItem(resolveScreenUsageHistoryKey('child-b')),
    ).toBeNull();
    expect(
      storage.getItem(resolveScreenUsageHistoryKey('child-today')),
    ).toBeNull();
    expect(readStudyMinutesHistory('child-a', storage)).toEqual({});
    expect(readStudyMinutesHistory('child-b', storage)).toEqual({});
    expect(storage.getItem('star-os:eyecare')).toBe('1');
  });
});

describe('crossAppCheckin (@math/shared)', () => {
  it('reads, deduplicates, caps, prunes expired keys (>14d), syncs, and clears on logout', () => {
    const storage = createMemoryStorage();
    expect(CROSS_APP_CHECKIN_KEY_PREFIX).toBe('star-os:weekly-auto-done');
    expect(resolveCrossAppCheckinKey(undefined, '2026-12-17')).toBe(
      'star-os:weekly-auto-done:guest:2026-12-17',
    );
    expect(resolveCrossAppCheckinKey('  ', '2026-12-17')).toBe(
      'star-os:weekly-auto-done:guest:2026-12-17',
    );
    expect(resolveCrossAppCheckinKey('child-1', '2026-12-17')).toBe(
      'star-os:weekly-auto-done:child-1:2026-12-17',
    );

    // 缺失或损坏数据返回空数组
    expect(readCrossAppTasksDone('child-1', '2026-12-17', storage)).toEqual([]);
    storage.setItem(
      resolveCrossAppCheckinKey('child-1', '2026-12-17'),
      'not-json',
    );
    expect(readCrossAppTasksDone('child-1', '2026-12-17', storage)).toEqual([]);

    // 写入与去重，忽略空白字符串
    expect(
      markCrossAppTaskDone('child-1', '  english-read  ', '2026-12-17', storage),
    ).toEqual(['english-read']);
    expect(
      markCrossAppTaskDone('child-1', 'english-read', '2026-12-17', storage),
    ).toEqual(['english-read']);
    expect(
      markCrossAppTaskDone('child-1', '   ', '2026-12-17', storage),
    ).toEqual(['english-read']);
    expect(
      markCrossAppTaskDone('child-1', 'math-paper', '2026-12-17', storage),
    ).toEqual(['english-read', 'math-paper']);
    expect(readCrossAppTasksDone('child-1', '2026-12-17', storage)).toEqual([
      'english-read',
      'math-paper',
    ]);
    // 不同孩子隔离
    expect(readCrossAppTasksDone('child-2', '2026-12-17', storage)).toEqual([]);

    // 上限 16 个任务码
    for (let i = 1; i <= 20; i += 1) {
      markCrossAppTaskDone('child-cap', `task-${i}`, '2026-12-17', storage);
    }
    expect(
      readCrossAppTasksDone('child-cap', '2026-12-17', storage),
    ).toHaveLength(16);

    // 超过 14 天前的旧日期 key 在写入时自动清理，14 天内保留
    const expiredKey = resolveCrossAppCheckinKey('child-1', '2026-12-02'); // 15 天前
    const boundaryKey = resolveCrossAppCheckinKey('child-1', '2026-12-03'); // 恰好 14 天前
    storage.setItem(expiredKey, JSON.stringify(['old-task']));
    storage.setItem(boundaryKey, JSON.stringify(['keep-task']));
    storage.setItem('star-os:eyecare', '1');

    markCrossAppTaskDone('child-1', 'english-vocab', '2026-12-17', storage);
    expect(storage.getItem(expiredKey)).toBeNull();
    expect(readCrossAppTasksDone('child-1', '2026-12-03', storage)).toEqual([
      'keep-task',
    ]);
    expect(storage.getItem('star-os:eyecare')).toBe('1');

    // 退出登录清理所有 star-os:weekly-auto-done* key，保留无关 key
    clearCrossAppCheckinStorage(storage);
    expect(readCrossAppTasksDone('child-1', '2026-12-17', storage)).toEqual([]);
    expect(readCrossAppTasksDone('child-1', '2026-12-03', storage)).toEqual([]);
    expect(readCrossAppTasksDone('child-cap', '2026-12-17', storage)).toEqual([]);
    expect(storage.getItem('star-os:eyecare')).toBe('1');

    // 跨标签页订阅监听（含 SSR 安全回退）
    expect(() =>
      subscribeCrossAppCheckinSync('child-1', () => {})(),
    ).not.toThrow();

    const listeners = new Map<string, Set<(e: { key?: string | null }) => void>>();
    const mockWindow = {
      addEventListener(type: string, fn: (e: { key?: string | null }) => void) {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type)!.add(fn);
      },
      removeEventListener(
        type: string,
        fn: (e: { key?: string | null }) => void,
      ) {
        listeners.get(type)?.delete(fn);
      },
    };
    const prevWindow = (globalThis as { window?: unknown }).window;
    (globalThis as { window?: unknown }).window = mockWindow;
    try {
      const onChange = vi.fn();
      const unsub = subscribeCrossAppCheckinSync('child-1', onChange);
      const emit = (key: string | null) => {
        for (const fn of listeners.get('storage') ?? []) {
          fn({ key });
        }
      };

      emit(resolveCrossAppCheckinKey('child-1', '2026-12-17'));
      emit(resolveCrossAppCheckinKey('child-1', '2026-12-18'));
      emit(null);
      expect(onChange).toHaveBeenCalledTimes(3);

      emit(resolveCrossAppCheckinKey('child-2', '2026-12-17'));
      emit('star-os:eyecare');
      expect(onChange).toHaveBeenCalledTimes(3);

      unsub();
      emit(resolveCrossAppCheckinKey('child-1', '2026-12-17'));
      expect(onChange).toHaveBeenCalledTimes(3);
    } finally {
      if (prevWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = prevWindow;
      }
    }
  });
});
