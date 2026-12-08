import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  SHARED_EYECARE_KEY,
  applyEyeCareClass,
  readSharedEyeCare,
  subscribeEyeCareSync,
  writeSharedEyeCare
} from '../src/utils/eyeCareSync';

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
