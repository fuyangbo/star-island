import { afterEach, describe, expect, it } from 'vitest';
import {
  getActiveOverlayStack,
  getOverlayZIndex,
  isTopOverlay,
  OVERLAY_BASE_Z_INDEX,
  OVERLAY_MAX_Z_INDEX,
  OVERLAY_Z_STEP,
  popOverlay,
  pushOverlay,
  resetOverlayStackForTests,
} from '../src/overlayStack.js';

function createFakeDocument(initialOverflow = '') {
  const body = {
    style: { overflow: initialOverflow },
    dataset: {} as Record<string, string | undefined>,
  };
  return { body };
}

const originalDocument = (globalThis as { document?: unknown }).document;

afterEach(() => {
  resetOverlayStackForTests();
  if (originalDocument === undefined) {
    delete (globalThis as { document?: unknown }).document;
  } else {
    (globalThis as { document?: unknown }).document = originalDocument;
  }
});

describe('overlayStack', () => {
  it('assigns ascending z-index, enforces top-only Escape arbitration, and restores body overflow on last pop', () => {
    const fakeDoc = createFakeDocument('auto');
    (globalThis as { document?: unknown }).document = fakeDoc;

    const zA = pushOverlay('modal-a');
    expect(zA).toBe(OVERLAY_BASE_Z_INDEX);
    expect(fakeDoc.body.style.overflow).toBe('hidden');
    expect(fakeDoc.body.dataset.v18PrevBodyOverflow).toBe('auto');
    expect(fakeDoc.body.dataset.v18OverlayLockCount).toBe('1');
    expect(isTopOverlay('modal-a')).toBe(true);

    const zB = pushOverlay('modal-b');
    expect(zB).toBe(OVERLAY_BASE_Z_INDEX + OVERLAY_Z_STEP);
    expect(fakeDoc.body.dataset.v18OverlayLockCount).toBe('2');
    expect(fakeDoc.body.dataset.v18PrevBodyOverflow).toBe('auto');
    expect(isTopOverlay('modal-a')).toBe(false);
    expect(isTopOverlay('modal-b')).toBe(true);

    // 交错关闭底层 modal-a：body 仍保持锁定，modal-b 仍是栈顶
    popOverlay('modal-a');
    expect(getActiveOverlayStack()).toEqual(['modal-b']);
    expect(fakeDoc.body.style.overflow).toBe('hidden');
    expect(fakeDoc.body.dataset.v18OverlayLockCount).toBe('1');
    expect(isTopOverlay('modal-b')).toBe(true);

    // 重复 pop 已关闭的 modal-a：严格幂等，不影响计数与滚动锁
    popOverlay('modal-a');
    popOverlay('never-opened');
    expect(fakeDoc.body.style.overflow).toBe('hidden');
    expect(fakeDoc.body.dataset.v18OverlayLockCount).toBe('1');

    // 关闭最后一个覆盖层：恢复原始 overflow 并清理 dataset 键
    popOverlay('modal-b');
    expect(getActiveOverlayStack()).toEqual([]);
    expect(fakeDoc.body.style.overflow).toBe('auto');
    expect(fakeDoc.body.dataset.v18OverlayLockCount).toBeUndefined();
    expect(fakeDoc.body.dataset.v18PrevBodyOverflow).toBeUndefined();
    expect(isTopOverlay('modal-b')).toBe(false);
  });

  it('deduplicates re-pushed overlay without double-counting lock and caps z-index below bedtime lock (9500)', () => {
    const fakeDoc = createFakeDocument('');
    (globalThis as { document?: unknown }).document = fakeDoc;

    pushOverlay('layer-1');
    pushOverlay('layer-2');
    const zPromoted = pushOverlay('layer-1');
    expect(getActiveOverlayStack()).toEqual(['layer-2', 'layer-1']);
    expect(fakeDoc.body.dataset.v18OverlayLockCount).toBe('2');
    expect(isTopOverlay('layer-1')).toBe(true);
    expect(zPromoted).toBe(OVERLAY_BASE_Z_INDEX + OVERLAY_Z_STEP);
    expect(getOverlayZIndex('layer-2')).toBe(OVERLAY_BASE_Z_INDEX);

    // 即使极端堆叠也不会超过 9500 护眼休眠锁
    for (let i = 0; i < 5000; i += 1) {
      const z = pushOverlay(`stress-${i}`);
      expect(z).toBeLessThanOrEqual(OVERLAY_MAX_Z_INDEX);
      expect(z).toBeLessThan(9500);
    }
  });

  it('remains strictly SSR-safe when document is undefined', () => {
    delete (globalThis as { document?: unknown }).document;
    expect(pushOverlay('ssr-modal')).toBe(OVERLAY_BASE_Z_INDEX);
    expect(isTopOverlay('ssr-modal')).toBe(true);
    expect(() => popOverlay('ssr-modal')).not.toThrow();
    expect(isTopOverlay('ssr-modal')).toBe(false);
  });
});
