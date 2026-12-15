import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createPinia, setActivePinia } from 'pinia';
import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App.vue';
import { usePrintWorksheet } from '../src/composables/usePrintWorksheet';
import Home from '../src/pages/Home.vue';
import Print from '../src/pages/Print.vue';
import { useAuth } from '../src/stores/auth';
import {
  DEFAULT_PRINT_SPACING,
  PRINT_SPACING_STORAGE_KEY,
  readStoredPrintSpacing,
  writeStoredPrintSpacing,
} from '../src/utils/printSpacing';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
    clear: () => map.clear(),
  };
}

describe('Print spacing preference, Print page SSR, and brand unification', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.stubGlobal('localStorage', createMemoryStorage());
    vi.stubGlobal('sessionStorage', createMemoryStorage());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('defaults print spacing to spacious and persists user selection in localStorage', () => {
    expect(DEFAULT_PRINT_SPACING).toBe('spacious');
    expect(readStoredPrintSpacing()).toBe('spacious');

    writeStoredPrintSpacing('standard');
    expect(localStorage.getItem(PRINT_SPACING_STORAGE_KEY)).toBe('standard');
    expect(readStoredPrintSpacing()).toBe('standard');

    writeStoredPrintSpacing('spacious');
    expect(readStoredPrintSpacing()).toBe('spacious');
  });

  it('sends spacing in POST /api/math/print-jobs from Print worksheet flow and rotates requestKey on spacing change', async () => {
    const auth = useAuth();
    auth.children = [
      {
        id: 'child-1',
        familyId: 'fam-1',
        nickname: '小米',
        grade: 4,
        textbookVersion: null,
        englishProfile: {},
        englishTasks: [],
      },
    ];
    auth.selectedId = 'child-1';

    const submitted: Array<{ spacing: string; requestKey: string }> = [];
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/api/children') {
        return new Response(JSON.stringify({ children: auth.children }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.startsWith('/api/math/mistakes')) {
        return new Response(
          JSON.stringify({
            total: 1,
            items: [
              {
                id: 'm1',
                questionId: 'q1',
                paperId: 'p1',
                questionNo: '1',
                stemText: '125 × 8 = （    ）',
                printableStatus: 'ready',
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.startsWith('/api/math/print-jobs') && !init?.method) {
        return new Response(JSON.stringify({ items: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url === '/api/math/print-jobs' && init?.method === 'POST') {
        const body = JSON.parse(String(init.body)) as {
          spacing: string;
          requestKey: string;
        };
        submitted.push(body);
        return new Response(
          JSON.stringify({ id: `job-${submitted.length}`, status: 'ready' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const state = usePrintWorksheet({ notify: vi.fn() });
    await state.init();
    expect(state.spacing.value).toBe('spacious');
    state.selected.value = ['q1'];

    expect(await state.generate()).toBe(true);
    expect(submitted[0]?.spacing).toBe('spacious');

    state.selectSpacing('standard');
    expect(state.spacing.value).toBe('standard');
    expect(localStorage.getItem(PRINT_SPACING_STORAGE_KEY)).toBe('standard');
    expect(await state.generate()).toBe(true);
    expect(submitted[1]?.spacing).toBe('standard');
    expect(submitted[1]?.requestKey).not.toBe(submitted[0]?.requestKey);
  });

  it('renders Print page with dual spacing options and alpaca brand copy', async () => {
    const pinia = createPinia();
    setActivePinia(pinia);
    const auth = useAuth();
    auth.children = [
      {
        id: 'child-1',
        familyId: 'fam-1',
        nickname: '小米',
        grade: 4,
        textbookVersion: null,
        englishProfile: {},
        englishTasks: [],
      },
    ];
    auth.selectedId = 'child-1';

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', component: Home },
        { path: '/print', component: Print },
        { path: '/settings', component: Home },
      ],
    });
    await router.push('/print');
    await router.isReady();

    const app = createSSRApp(Print);
    app.use(pinia);
    app.use(router);
    const html = await renderToString(app);

    expect(html).toContain('羊驼错题本 · A4 重练工坊');
    expect(html).toContain('A4 打印');
    expect(html).not.toContain('数学成长岛');
  });

  it('renders unified 羊驼错题本 brand with alpaca icon and zero 数学成长岛 leftovers', async () => {
    const indexHtml = readFileSync(resolve(__dirname, '../index.html'), 'utf8');
    expect(indexHtml).toContain('羊驼错题本');
    expect(indexHtml).not.toContain('数学成长岛');

    const pinia = createPinia();
    setActivePinia(pinia);
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', component: Home },
        { path: '/mistakes', component: Home },
        { path: '/reviews/today', component: Home },
        { path: '/print', component: Print },
        { path: '/settings', component: Home },
        { path: '/papers/new', component: Home },
      ],
    });
    await router.push('/');
    await router.isReady();

    const app = createSSRApp(App);
    app.use(pinia);
    app.use(router);
    const html = await renderToString(app);

    expect(html).toContain('羊驼错题本');
    expect(html).toContain('src="/icon.svg"');
    expect(html).not.toContain('数学成长岛');
  });
});
