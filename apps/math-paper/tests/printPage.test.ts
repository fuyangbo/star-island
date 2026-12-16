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
import {
  PENDING_PRINT_SELECTION_KEY,
  savePendingPrintSelection,
} from '../src/utils/printSelectionBridge';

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
    expect(html).toContain('star-focus-pill');
    expect(html).not.toContain('数学成长岛');
  });

  it('consumes pending print selection, switches active child, and preselects all ready questions', async () => {
    const auth = useAuth();
    const children = [
      {
        id: 'child-1',
        familyId: 'fam-1',
        nickname: '小米',
        grade: 4,
        textbookVersion: null,
        englishProfile: {},
        englishTasks: [],
      },
      {
        id: 'child-2',
        familyId: 'fam-1',
        nickname: '小宝',
        grade: 5,
        textbookVersion: null,
        englishProfile: {},
        englishTasks: [],
      },
    ];
    auth.children = children;
    auth.selectedId = 'child-1';

    savePendingPrintSelection({
      childId: 'child-2',
      mistakeIds: ['m2', 'm3'],
    });

    const fetchMock = vi.fn(async (url: string) => {
      if (url === '/api/children') {
        return new Response(JSON.stringify({ children }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.startsWith('/api/math/mistakes?childId=child-2')) {
        return new Response(
          JSON.stringify({
            total: 2,
            items: [
              {
                id: 'm2',
                questionId: 'q2',
                paperId: 'p2',
                questionNo: '2',
                stemText: '360 ÷ 12 = ?',
                printableStatus: 'ready',
              },
              {
                id: 'm3',
                questionId: 'q3',
                paperId: 'p2',
                questionNo: '3',
                stemText: '45 × 20 = ?',
                printableStatus: 'ready',
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.startsWith('/api/math/print-jobs?childId=child-2')) {
        return new Response(JSON.stringify({ items: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const notify = vi.fn();
    const state = usePrintWorksheet({ notify });
    await state.init();

    expect(auth.selectedId).toBe('child-2');
    expect(state.selected.value).toEqual(['q2', 'q3']);
    expect(sessionStorage.getItem(PENDING_PRINT_SELECTION_KEY)).toBeNull();
    expect(notify).toHaveBeenCalledWith(
      '已从错题库带入 2 道题，当前大留白草稿版，点击即可出卷',
      'success',
    );
  });

  it('ignores pending print selection belonging to a child outside the active account', async () => {
    const auth = useAuth();
    const children = [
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
    auth.children = children;
    auth.selectedId = 'child-1';

    savePendingPrintSelection({
      childId: 'foreign-child-999',
      mistakeIds: ['m1'],
    });

    const fetchMock = vi.fn(async (url: string) => {
      if (url === '/api/children') {
        return new Response(JSON.stringify({ children }), {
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
                stemText: '25 × 4 = ?',
                printableStatus: 'ready',
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.startsWith('/api/math/print-jobs')) {
        return new Response(JSON.stringify({ items: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const notify = vi.fn();
    const state = usePrintWorksheet({ notify });
    await state.init();

    expect(auth.selectedId).toBe('child-1');
    expect(state.selected.value).toEqual([]);
    expect(notify).not.toHaveBeenCalled();
  });

  it('skips non-ready mistakes and notifies user gently when partial or missing items occur', async () => {
    const auth = useAuth();
    const children = [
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
    auth.children = children;
    auth.selectedId = 'child-1';

    savePendingPrintSelection({
      childId: 'child-1',
      mistakeIds: ['m1', 'm2', 'm-other-page'],
    });

    const fetchMock = vi.fn(async (url: string) => {
      if (url === '/api/children') {
        return new Response(JSON.stringify({ children }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.startsWith('/api/math/mistakes')) {
        return new Response(
          JSON.stringify({
            total: 2,
            items: [
              {
                id: 'm1',
                questionId: 'q1',
                paperId: 'p1',
                questionNo: '1',
                stemText: '125 × 8 = ?',
                printableStatus: 'ready',
              },
              {
                id: 'm2',
                questionId: 'q2',
                paperId: 'p1',
                questionNo: '2',
                stemText: '应用题待清洁',
                printableStatus: 'pending',
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.startsWith('/api/math/print-jobs')) {
        return new Response(JSON.stringify({ items: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const notify = vi.fn();
    const state = usePrintWorksheet({ notify });
    await state.init();

    expect(state.selected.value).toEqual(['q1']);
    expect(notify).toHaveBeenCalledTimes(1);
    const toastMsg = String(notify.mock.calls[0]?.[0]);
    expect(toastMsg).toContain('已自动预选 1 题');
    expect(toastMsg).toContain('1 题尚未清洁');
    expect(toastMsg).toContain('1 题不在当前页');
  });

  it('guides user to clean questions when all bridged mistakes are not ready yet', async () => {
    const auth = useAuth();
    const children = [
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
    auth.children = children;
    auth.selectedId = 'child-1';

    savePendingPrintSelection({
      childId: 'child-1',
      mistakeIds: ['m-pending-1', 'm-pending-2'],
    });

    const fetchMock = vi.fn(async (url: string) => {
      if (url === '/api/children') {
        return new Response(JSON.stringify({ children }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.startsWith('/api/math/mistakes')) {
        return new Response(
          JSON.stringify({
            total: 2,
            items: [
              {
                id: 'm-pending-1',
                questionId: 'q-p1',
                paperId: 'p1',
                questionNo: '4',
                stemText: '待清洁题 1',
                printableStatus: 'pending',
              },
              {
                id: 'm-pending-2',
                questionId: 'q-p2',
                paperId: 'p1',
                questionNo: '5',
                stemText: '待清洁题 2',
                printableStatus: 'draft',
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.startsWith('/api/math/print-jobs')) {
        return new Response(JSON.stringify({ items: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const notify = vi.fn();
    const state = usePrintWorksheet({ notify });
    await state.init();

    expect(state.selected.value).toEqual([]);
    expect(notify).toHaveBeenCalledWith(
      '带入的 2 题尚未清洁，可在下方列表清洁后再印',
    );
  });

  it('auto-fills presetTitle for focused reason worksheet while keeping spacious spacing and friendly toast', async () => {
    const auth = useAuth();
    const children = [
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
    auth.children = children;
    auth.selectedId = 'child-1';

    savePendingPrintSelection({
      childId: 'child-1',
      mistakeIds: ['m1', 'm2'],
      presetTitle: '计算专项巩固卷',
      reasonLabel: '计算',
    });

    const fetchMock = vi.fn(async (url: string) => {
      if (url === '/api/children') {
        return new Response(JSON.stringify({ children }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.startsWith('/api/math/mistakes?childId=child-1')) {
        return new Response(
          JSON.stringify({
            total: 2,
            items: [
              {
                id: 'm1',
                questionId: 'q1',
                paperId: 'p1',
                questionNo: '1',
                stemText: '125 × 8 = ?',
                printableStatus: 'ready',
              },
              {
                id: 'm2',
                questionId: 'q2',
                paperId: 'p1',
                questionNo: '2',
                stemText: '240 ÷ 6 = ?',
                printableStatus: 'ready',
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.startsWith('/api/math/print-jobs?childId=child-1')) {
        return new Response(JSON.stringify({ items: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const notify = vi.fn();
    const state = usePrintWorksheet({ notify });
    await state.init();

    expect(state.title.value).toBe('计算专项巩固卷');
    expect(state.spacing.value).toBe('spacious');
    expect(state.selected.value).toEqual(['q1', 'q2']);
    expect(notify).toHaveBeenCalledWith(
      '已为你带入「计算专项巩固卷」共 2 道题，点击即可出卷',
      'success',
    );
  });

  it('does not apply presetTitle when pending selection belongs to a foreign child', async () => {
    const auth = useAuth();
    const children = [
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
    auth.children = children;
    auth.selectedId = 'child-1';

    savePendingPrintSelection({
      childId: 'other-family-child',
      mistakeIds: ['m1'],
      presetTitle: '审题专项巩固卷',
      reasonLabel: '审题',
    });

    const fetchMock = vi.fn(async (url: string) => {
      if (url === '/api/children') {
        return new Response(JSON.stringify({ children }), {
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
                stemText: '审题练习题',
                printableStatus: 'ready',
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.startsWith('/api/math/print-jobs')) {
        return new Response(JSON.stringify({ items: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const notify = vi.fn();
    const state = usePrintWorksheet({ notify });
    await state.init();

    expect(auth.selectedId).toBe('child-1');
    expect(state.title.value).toBe('数学复习练习');
    expect(state.selected.value).toEqual([]);
    expect(notify).not.toHaveBeenCalled();
  });

  it('hydrates page 2 automatically when focused preset questions are beyond page 1', async () => {
    const auth = useAuth();
    const children = [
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
    auth.children = children;
    auth.selectedId = 'child-1';

    savePendingPrintSelection({
      childId: 'child-1',
      mistakeIds: ['m-p1', 'm-p2'],
      presetTitle: '计算专项巩固卷',
      reasonLabel: '计算',
    });

    const fetchMock = vi.fn(async (url: string) => {
      if (url === '/api/children') {
        return new Response(JSON.stringify({ children }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url === '/api/math/mistakes?childId=child-1&page=1') {
        return new Response(
          JSON.stringify({
            total: 25,
            items: [
              {
                id: 'm-p1',
                questionId: 'q-p1',
                paperId: 'p1',
                questionNo: '1',
                stemText: '第1页计算题',
                printableStatus: 'ready',
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url === '/api/math/mistakes?childId=child-1&page=2') {
        return new Response(
          JSON.stringify({
            total: 25,
            items: [
              {
                id: 'm-p2',
                questionId: 'q-p2',
                paperId: 'p2',
                questionNo: '2',
                stemText: '第2页计算题',
                printableStatus: 'ready',
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.startsWith('/api/math/print-jobs')) {
        return new Response(JSON.stringify({ items: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const notify = vi.fn();
    const state = usePrintWorksheet({ notify });
    await state.init();

    expect(state.title.value).toBe('计算专项巩固卷');
    expect(state.selected.value).toEqual(['q-p1', 'q-p2']);
    expect(notify).toHaveBeenCalledWith(
      '已为你带入「计算专项巩固卷」共 2 道题，点击即可出卷',
      'success',
    );
  });
});
