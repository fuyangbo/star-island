import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import {
  applyReadSizeCssVar,
  readSharedReadSize,
  SHARED_READ_SIZE_KEY,
  subscribeReadSizeSync,
  writeSharedReadSize
} from '../../../packages/shared/src/readSize.ts';
import { triggerStarMoment } from '../../../packages/shared/src/starMoment.ts';
import { account } from './account';

const srcDir = dirname(fileURLToPath(import.meta.url));

function makeStorage(initial: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    }
  };
}

describe('English v5 UX upgrade: navigation, a11y, read-size, StarMoment, and CSS guardrails', () => {
  const originalWindow = (globalThis as { window?: unknown }).window;
  const originalDocument = (globalThis as { document?: unknown }).document;

  afterEach(() => {
    vi.useRealTimers();
    account.ready.value = false;
    account.serviceError.value = '';
    account.identity.value = {
      authenticated: false,
      user: null,
      families: [],
      children: [],
      csrfToken: ''
    };
    account.child.value = null;
    account.family.value = null;
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = originalWindow;
    }
    if (originalDocument === undefined) {
      delete (globalThis as { document?: unknown }).document;
    } else {
      (globalThis as { document?: unknown }).document = originalDocument;
    }
  });

  it('renders unified 羊驼桌面 home button, standardized 护眼 toggle, 英语星 fallback badge, and skeleton loading in App.vue', async () => {
    (globalThis as { window?: unknown }).window = {
      location: { hash: '#/today', pathname: '/english/', search: '' },
      addEventListener: () => {},
      removeEventListener: () => {},
      scrollTo: () => {}
    };
    const { default: App } = await import('./App.vue');

    account.ready.value = false;
    const loadingHtml = await renderToString(createSSRApp({ render: () => h(App) }));
    expect(loadingHtml).toContain('class="star-home-btn is-compact-icon"');
    expect(loadingHtml).toContain('aria-label="回到羊驼桌面"');
    expect(loadingHtml).toContain('羊驼桌面');
    expect(loadingHtml).toContain('羊驼英语');
    expect(loadingHtml).not.toContain('英语成长岛');
    expect(loadingHtml).not.toContain('返回成长岛');
    expect(loadingHtml).toContain('data-star-badge');
    expect(loadingHtml).toContain('英语星');
    expect(loadingHtml).toContain('<span aria-hidden="true">🌿</span><span>护眼</span>');
    expect(loadingHtml).not.toContain('护眼开');
    expect(loadingHtml).toContain('app-loading-skeleton');
    expect(loadingHtml).toContain('star-skeleton');

    account.ready.value = true;
    account.serviceError.value = '服务连接超时';
    const errorHtml = await renderToString(createSSRApp({ render: () => h(App) }));
    expect(errorHtml).toContain('star-error-state');
    expect(errorHtml).toContain('网络打了个盹');
    expect(errorHtml).toContain('重试');
    expect(errorHtml).toContain('羊驼桌面');
  });

  it('syncs cross-app read-size preference via star-os:read-size and updates --star-read-size', () => {
    const store = makeStorage();
    const cssVars = new Map<string, string>();
    const doc = {
      documentElement: {
        style: {
          setProperty: (name: string, value: string) => cssVars.set(name, value)
        }
      }
    };
    const listeners = new Map<string, Set<(ev: { key?: string | null; newValue?: string | null }) => void>>();
    (globalThis as { window?: unknown }).window = {
      localStorage: store,
      addEventListener: (type: string, fn: (ev: { key?: string | null; newValue?: string | null }) => void) => {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type)!.add(fn);
      },
      removeEventListener: (type: string, fn: (ev: { key?: string | null; newValue?: string | null }) => void) => {
        listeners.get(type)?.delete(fn);
      }
    };

    expect(readSharedReadSize(store)).toBe('md');
    writeSharedReadSize('lg', store);
    expect(readSharedReadSize(store)).toBe('lg');
    applyReadSizeCssVar('lg', doc);
    expect(cssVars.get('--star-read-size')).toBe('1.3rem');

    const observed: string[] = [];
    const unsubscribe = subscribeReadSizeSync((preset) => {
      observed.push(preset);
      applyReadSizeCssVar(preset, doc);
    });
    for (const fn of listeners.get('storage') ?? []) {
      fn({ key: SHARED_READ_SIZE_KEY, newValue: 'sm' });
    }
    expect(observed).toEqual(['sm']);
    expect(cssVars.get('--star-read-size')).toBe('1rem');
    unsubscribe();
  });

  it('triggers StarMoment task arc toward [data-star-badge] and polite aria-live announcement', () => {
    vi.useFakeTimers();
    const created: Array<{
      className: string;
      textContent: string | null;
      attrs: Record<string, string>;
      vars: Record<string, string>;
      removed: boolean;
    }> = [];
    const byId = new Map<string, (typeof created)[number]>();

    const makeEl = () => {
      const el = {
        className: '',
        textContent: null as string | null,
        attrs: {} as Record<string, string>,
        vars: {} as Record<string, string>,
        removed: false,
        style: {
          left: '',
          top: '',
          setProperty: (k: string, v: string) => {
            el.vars[k] = v;
          }
        },
        setAttribute: (k: string, v: string) => {
          el.attrs[k] = v;
          if (k === 'id') byId.set(v, el);
        },
        appendChild: () => {},
        remove: () => {
          el.removed = true;
        }
      };
      created.push(el);
      return el;
    };

    const starBadgeTarget = {
      getBoundingClientRect: () => ({ left: 900, top: 12, width: 60, height: 44 })
    };

    (globalThis as { window?: unknown }).window = {
      innerWidth: 1024,
      innerHeight: 768,
      matchMedia: () => ({ matches: false })
    };
    (globalThis as { document?: unknown }).document = {
      body: { appendChild: () => {} },
      createElement: makeEl,
      querySelector: (selector: string) => {
        if (selector === '[data-star-badge]') return starBadgeTarget;
        if (selector.startsWith('#')) return byId.get(selector.slice(1)) ?? null;
        return null;
      }
    };

    triggerStarMoment({ tier: 'task', stars: 10, totalStars: 95 });
    vi.advanceTimersByTime(20);

    const liveRegion = byId.get('star-moment-live-region');
    expect(liveRegion?.attrs['aria-live']).toBe('polite');
    expect(liveRegion?.textContent).toBe('获得 10 颗星，共 95 颗');

    const flyBadge = created.find((el) => el.className.includes('star-moment-fly'));
    expect(flyBadge?.textContent).toBe('+10 ★');
    expect(flyBadge?.className).toBe('star-moment-fly');
    expect(flyBadge?.vars['--star-fly-dx']).toBeDefined();
    expect(flyBadge?.vars['--star-fly-dy']).toBeDefined();

    vi.advanceTimersByTime(1000);
    expect(flyBadge?.removed).toBe(true);
  });

  it('enforces v5 CSS constraints: min font >= 12.8px, converged breakpoints, token aliases, and --star-read-size', () => {
    const cssFiles = ['style.css', 'cartoon.css', 'mobile.css', 'tablet-os.css'];
    const legacyBreakpointRe = /@media[^{]*(?:680px|681px|760px|800px|850px|960px|1050px|1100px|350px)/;

    for (const file of cssFiles) {
      const content = readFileSync(resolve(srcDir, file), 'utf8');
      expect(content, `${file} should not contain legacy breakpoints`).not.toMatch(legacyBreakpointRe);

      const fontSizes = [...content.matchAll(/font-size\s*:\s*([^;}\n]+)/g)];
      for (const match of fontSizes) {
        const val = match[1]!.trim();
        const px = val.match(/^([\d.]+)px$/);
        const rem = val.match(/^([\d.]+)rem$/);
        if (px) expect(parseFloat(px[1]!), `${file}: ${val}`).toBeGreaterThanOrEqual(12.8);
        if (rem) expect(parseFloat(rem[1]!), `${file}: ${val}`).toBeGreaterThanOrEqual(0.8);
      }
    }

    const tabletOs = readFileSync(resolve(srcDir, 'tablet-os.css'), 'utf8');
    expect(tabletOs).toContain('--green: var(--star-sky-700)');
    expect(tabletOs).toContain('--ink: var(--star-ink)');
    expect(tabletOs).toContain('--muted: var(--star-ink-muted)');
    expect(tabletOs).toContain('--line: var(--star-border)');
    expect(tabletOs).toContain('var(--star-read-size');
    expect(tabletOs).toContain('calc(64px + env(safe-area-inset-bottom))');
  });
});
