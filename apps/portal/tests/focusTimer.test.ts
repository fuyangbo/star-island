import { describe, expect, it } from 'vitest';
import {
  DEFAULT_FOCUS_MINUTES,
  EYE_BREAK_SECONDS,
  SHARED_FOCUS_TIMER_KEY,
  createIdleFocusTimer,
  dismissEyeBreak,
  formatCountdown,
  getBeijingDateKey,
  getRemainingMs,
  pauseFocusTimer,
  readFocusTimerState,
  reconcileFocusTimer,
  resetFocusTimer,
  resumeFocusTimer,
  startEyeBreak,
  startFocusTimer,
  writeFocusTimerState,
} from '../../../packages/shared/src/focusTimer';

function makeMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

describe('packages/shared focusTimer', () => {
  it('按北京时间自然日格式化并在跨天时清零今日专注轮次', () => {
    // 2026-12-14 23:59:30+08:00 -> 2026-12-14T15:59:30Z
    const beforeMidnight = Date.parse('2026-12-14T15:59:30.000Z');
    // 2026-12-15 00:00:10+08:00 -> 2026-12-14T16:00:10Z
    const afterMidnight = Date.parse('2026-12-14T16:00:10.000Z');

    expect(getBeijingDateKey(beforeMidnight)).toBe('2026-12-14');
    expect(getBeijingDateKey(afterMidnight)).toBe('2026-12-15');

    const prevDay = createIdleFocusTimer(20, beforeMidnight, 3);
    const nextDay = reconcileFocusTimer(prevDay, afterMidnight);
    expect(nextDay.sessionDate).toBe('2026-12-15');
    expect(nextDay.completedSessionsToday).toBe(0);
  });

  it('支持开始、暂停、继续、到点转远眺与完成远眺累计今日次数', () => {
    const t0 = Date.parse('2026-12-15T02:00:00.000Z');
    const idle = createIdleFocusTimer(DEFAULT_FOCUS_MINUTES, t0);
    expect(idle.durationMinutes).toBe(20);
    expect(formatCountdown(getRemainingMs(idle, t0))).toBe('20:00');

    const running = startFocusTimer(idle, 15, t0);
    expect(running.phase).toBe('running');
    expect(running.durationMinutes).toBe(15);
    expect(formatCountdown(getRemainingMs(running, t0 + 65_000))).toBe('13:55');

    const paused = pauseFocusTimer(running, t0 + 65_000);
    expect(paused.phase).toBe('paused');
    expect(formatCountdown(getRemainingMs(paused, t0 + 120_000))).toBe('13:55');

    const resumed = resumeFocusTimer(paused, t0 + 120_000);
    expect(resumed.phase).toBe('running');
    expect(resumed.endsAt).toBe(t0 + 120_000 + paused.remainingMs);

    const ready = reconcileFocusTimer(resumed, resumed.endsAt! + 500);
    expect(ready.phase).toBe('break-ready');
    expect(ready.remainingMs).toBe(EYE_BREAK_SECONDS * 1000);

    const breaking = startEyeBreak(ready, resumed.endsAt! + 1000);
    expect(breaking.phase).toBe('break-running');
    expect(formatCountdown(getRemainingMs(breaking, resumed.endsAt! + 6000))).toBe('00:15');

    const done = reconcileFocusTimer(breaking, breaking.endsAt! + 100);
    expect(done.phase).toBe('break-done');
    expect(done.completedSessionsToday).toBe(1);

    const nextIdle = dismissEyeBreak(done, breaking.endsAt! + 2000);
    expect(nextIdle.phase).toBe('idle');
    expect(nextIdle.completedSessionsToday).toBe(1);
    expect(nextIdle.durationMinutes).toBe(15);
  });

  it('可持久化读写并在损坏 JSON 时安全回退', () => {
    const store = makeMemoryStorage();
    const t0 = Date.parse('2026-12-15T03:00:00.000Z');
    const started = startFocusTimer(createIdleFocusTimer(25, t0), 25, t0);
    writeFocusTimerState(started, store);

    const restored = readFocusTimerState(store, t0 + 30_000);
    expect(restored.phase).toBe('running');
    expect(restored.durationMinutes).toBe(25);
    expect(formatCountdown(getRemainingMs(restored, t0 + 30_000))).toBe('24:30');

    const reset = resetFocusTimer(restored, 20, t0 + 40_000);
    expect(reset.phase).toBe('idle');
    expect(reset.durationMinutes).toBe(20);

    store.setItem(SHARED_FOCUS_TIMER_KEY, '{broken-json');
    const fallback = readFocusTimerState(store, t0 + 50_000);
    expect(fallback.phase).toBe('idle');
    expect(fallback.durationMinutes).toBe(20);
  });
});
