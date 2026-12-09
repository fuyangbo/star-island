import { createPinia, setActivePinia } from 'pinia';
import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useMistakesList } from '../src/composables/useMistakesList';
import Mistakes from '../src/pages/Mistakes.vue';
import { useAuth } from '../src/stores/auth';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
    clear: () => map.clear(),
  };
}

describe('Mistakes local child filter isolation', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.stubGlobal('localStorage', createMemoryStorage());
    vi.stubGlobal('sessionStorage', createMemoryStorage());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('filters by all children locally without mutating global auth.selectedId', async () => {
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
    auth.selectedId = 'child-1';

    const fetchMock = vi.fn(async (url: string) => {
      if (url === '/api/children') {
        return new Response(JSON.stringify({ children: auth.children }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(
        JSON.stringify({
          total: 1,
          page: 1,
          items: [
            {
              id: 'm1',
              questionId: 'q1',
              paperId: 'p1',
              questionNo: '3',
              title: '期中试卷',
              stemText: '计算 25 × 4 = ?',
              errorReasons: ['计算'],
              masteryState: 'learning',
              imageUrl: '/api/math/questions/q1/image',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });
    vi.stubGlobal('fetch', fetchMock);

    const state = useMistakesList();
    expect(state.childFilter.value).toBe('child-1');

    await state.init();
    expect(fetchMock.mock.calls[1]?.[0]).toContain('childId=child-1');

    // 本地切换为「全部孩子」
    state.setChildFilter('');
    await state.load();

    const lastCallUrl = String(
      fetchMock.mock.calls[fetchMock.mock.calls.length - 1]?.[0],
    );
    expect(lastCallUrl).not.toContain('childId=');
    // 关键断言：Pinia 全局活跃孩子不得被写为空字符串
    expect(auth.selectedId).toBe('child-1');

    // 切换筛选另一个孩子也不应覆盖全局活跃孩子
    state.setChildFilter('child-2');
    await state.load();
    const child2CallUrl = String(
      fetchMock.mock.calls[fetchMock.mock.calls.length - 1]?.[0],
    );
    expect(child2CallUrl).toContain('childId=child-2');
    expect(auth.selectedId).toBe('child-1');
  });

  it('renders Mistakes page via SSR with all-children filter option', async () => {
    const app = createSSRApp(Mistakes);
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/mistakes', component: Mistakes },
        { path: '/papers/new', component: Mistakes },
      ],
    });
    await router.push('/mistakes');
    await router.isReady();
    app.use(createPinia());
    app.use(router);

    const html = await renderToString(app);
    expect(html).toContain('错题库');
    expect(html).toContain('全部孩子');
    expect(html).toContain('id="mistake-child"');
  });
});
