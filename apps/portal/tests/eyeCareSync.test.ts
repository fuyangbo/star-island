import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  SHARED_EYECARE_KEY,
  applyEyeCareClass,
  readSharedEyeCare,
  subscribeEyeCareSync,
  writeSharedEyeCare
} from '../src/utils/eyeCareSync';
import {
  DEFAULT_EYECARE_SCHEDULE,
  SHARED_EYECARE_MANUAL_DATE_KEY,
  SHARED_EYECARE_SCHEDULE_KEY,
  clearManualEyeCareOverride,
  isWithinEyeCareWindow,
  markManualEyeCareOverride,
  readEyeCareSchedule,
  resolveAutoEyeCare,
  writeEyeCareSchedule,
  type EyeCareSchedule
} from '../../../packages/shared/src/eyeCare';

function createClassList() {
  const set = new Set<string>();
  return {
    toggle(name: string, force?: boolean) {
      const next = force ?? !set.has(name);
      if (next) set.add(name);
      else set.delete(name);
      return next;
    },
    has: (name: string) => set.has(name)
  };
}

function createMemoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value)
  };
}

describe('门户护眼同步复用共享底座', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('与共享约定使用同一个存储键，并兼容各子应用旧键', () => {
    expect(SHARED_EYECARE_KEY).toBe('star-os:eyecare');
    const storage = createMemoryStorage({ 'island-eyecare': '1' });
    expect(readSharedEyeCare(undefined, storage)).toBe(true);
    writeSharedEyeCare(false, storage);
    expect(storage.getItem(SHARED_EYECARE_KEY)).toBe('0');
    expect(readSharedEyeCare(undefined, storage)).toBe(false);
  });

  it('applyEyeCareClass 同时给 body 与 html 切换 .eye-care', () => {
    const body = createClassList();
    const html = createClassList();
    applyEyeCareClass(true, { body: { classList: body }, documentElement: { classList: html } });
    expect(body.has('eye-care')).toBe(true);
    expect(html.has('eye-care')).toBe(true);
    applyEyeCareClass(false, { body: { classList: body }, documentElement: { classList: html } });
    expect(body.has('eye-care')).toBe(false);
    expect(html.has('eye-care')).toBe(false);
  });

  it('监听 storage（跨标签页）与 pageshow（BFCache 恢复）并可取消订阅', () => {
    const listeners = new Map<string, (event: { key?: string | null; newValue?: string | null }) => void>();
    const storage = createMemoryStorage({ [SHARED_EYECARE_KEY]: '1' });
    vi.stubGlobal('window', {
      localStorage: storage,
      addEventListener: (type: string, fn: never) => listeners.set(type, fn),
      removeEventListener: (type: string) => listeners.delete(type)
    });

    const seen: boolean[] = [];
    const unsubscribe = subscribeEyeCareSync((enabled) => seen.push(enabled));
    expect([...listeners.keys()].sort()).toEqual(['pageshow', 'storage']);

    listeners.get('storage')?.({ key: SHARED_EYECARE_KEY, newValue: '0' });
    listeners.get('storage')?.({ key: 'other-key', newValue: '1' });
    listeners.get('pageshow')?.({});
    expect(seen).toEqual([false, true]);

    unsubscribe();
    expect(listeners.size).toBe(0);
  });
});

describe('晚间定时自动护眼调度与手动覆盖', () => {
  it('readEyeCareSchedule 在无记录或损坏 JSON 时回退默认配置，并钳制异常数值', () => {
    const emptyStorage = createMemoryStorage();
    expect(readEyeCareSchedule(emptyStorage)).toEqual(DEFAULT_EYECARE_SCHEDULE);

    const brokenStorage = createMemoryStorage({
      [SHARED_EYECARE_SCHEDULE_KEY]: '{not-valid-json'
    });
    expect(readEyeCareSchedule(brokenStorage)).toEqual(DEFAULT_EYECARE_SCHEDULE);

    const outOfRangeStorage = createMemoryStorage({
      [SHARED_EYECARE_SCHEDULE_KEY]: JSON.stringify({
        enabled: true,
        startHour: 99,
        startMinute: -5,
        endHour: 25,
        endMinute: 80
      })
    });
    expect(readEyeCareSchedule(outOfRangeStorage)).toEqual({
      enabled: true,
      startHour: 23,
      startMinute: 0,
      endHour: 23,
      endMinute: 59
    });
  });

  it('writeEyeCareSchedule 支持部分更新合并并持久化到共享存储', () => {
    const storage = createMemoryStorage();
    const first = writeEyeCareSchedule({ enabled: true, startHour: 20, startMinute: 15 }, storage);
    expect(first).toEqual({
      enabled: true,
      startHour: 20,
      startMinute: 15,
      endHour: 7,
      endMinute: 0
    });
    expect(readEyeCareSchedule(storage)).toEqual(first);

    const second = writeEyeCareSchedule({ endHour: 6, endMinute: 45 }, storage);
    expect(second).toEqual({
      enabled: true,
      startHour: 20,
      startMinute: 15,
      endHour: 6,
      endMinute: 45
    });
    expect(readEyeCareSchedule(storage)).toEqual(second);
  });

  it('isWithinEyeCareWindow 准确判定跨午夜 19:30–07:00 边界与同日时段', () => {
    const overnight: EyeCareSchedule = {
      enabled: true,
      startHour: 19,
      startMinute: 30,
      endHour: 7,
      endMinute: 0
    };
    const at = (h: number, m: number) => new Date(2026, 4, 10, h, m, 0);

    // 跨午夜边界：左闭右开 [19:30, 07:00)
    expect(isWithinEyeCareWindow(overnight, at(19, 29))).toBe(false);
    expect(isWithinEyeCareWindow(overnight, at(19, 30))).toBe(true);
    expect(isWithinEyeCareWindow(overnight, at(23, 59))).toBe(true);
    expect(isWithinEyeCareWindow(overnight, at(0, 0))).toBe(true);
    expect(isWithinEyeCareWindow(overnight, at(6, 59))).toBe(true);
    expect(isWithinEyeCareWindow(overnight, at(7, 0))).toBe(false);
    expect(isWithinEyeCareWindow(overnight, at(12, 0))).toBe(false);

    // 未启用时恒为 false
    expect(isWithinEyeCareWindow({ ...overnight, enabled: false }, at(21, 0))).toBe(false);

    // 不跨午夜同日时段 [13:00, 15:30)
    const daytime: EyeCareSchedule = {
      enabled: true,
      startHour: 13,
      startMinute: 0,
      endHour: 15,
      endMinute: 30
    };
    expect(isWithinEyeCareWindow(daytime, at(12, 59))).toBe(false);
    expect(isWithinEyeCareWindow(daytime, at(13, 0))).toBe(true);
    expect(isWithinEyeCareWindow(daytime, at(15, 29))).toBe(true);
    expect(isWithinEyeCareWindow(daytime, at(15, 30))).toBe(false);

    // 起止时间相同时视为全天护眼
    const fullDay: EyeCareSchedule = {
      enabled: true,
      startHour: 20,
      startMinute: 0,
      endHour: 20,
      endMinute: 0
    };
    expect(isWithinEyeCareWindow(fullDay, at(10, 0))).toBe(true);
  });

  it('resolveAutoEyeCare 按时段返回目标状态，且尊重 markManualEyeCareOverride 与 clearManualEyeCareOverride', () => {
    const storage = createMemoryStorage();
    const evening = new Date(2026, 4, 10, 20, 0, 0);
    const morning = new Date(2026, 4, 10, 8, 30, 0);
    const nextEvening = new Date(2026, 4, 11, 20, 0, 0);

    // 默认未开启定时护眼：不干预
    expect(resolveAutoEyeCare(false, evening, storage)).toBeNull();

    // 开启 19:30–07:00
    writeEyeCareSchedule({ enabled: true, startHour: 19, startMinute: 30, endHour: 7, endMinute: 0 }, storage);

    // 晚间时段：当前未开 -> 建议开启；当前已开 -> null
    expect(resolveAutoEyeCare(false, evening, storage)).toBe(true);
    expect(resolveAutoEyeCare(true, evening, storage)).toBeNull();

    // 白天时段：当前已开 -> 建议关闭；当前未开 -> null
    expect(resolveAutoEyeCare(true, morning, storage)).toBe(false);
    expect(resolveAutoEyeCare(false, morning, storage)).toBeNull();

    // 当日手动覆盖：当天不再自动干预，次日自动恢复
    markManualEyeCareOverride(evening, storage);
    expect(storage.getItem(SHARED_EYECARE_MANUAL_DATE_KEY)).toBe('2026-05-10');
    expect(resolveAutoEyeCare(false, evening, storage)).toBeNull();
    expect(resolveAutoEyeCare(false, nextEvening, storage)).toBe(true);

    // 家长修改时段后清除手动覆盖：当日立即恢复自动判定
    clearManualEyeCareOverride(storage);
    expect(resolveAutoEyeCare(false, evening, storage)).toBe(true);
  });
});
