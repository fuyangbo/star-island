import { createPinia, setActivePinia } from 'pinia';
import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useReviewsToday } from '../src/composables/useReviewsToday';
import Reviews from '../src/pages/Reviews.vue';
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

describe('Reviews today focus flow, batch snooze, and one-click A4 print', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.stubGlobal('localStorage', createMemoryStorage());
    vi.stubGlobal('sessionStorage', createMemoryStorage());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('calls POST /api/math/reviews/snooze in a single batch and respects confirm cancellation', async () => {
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

    let todayItems = [
      {
        id: 'm1',
        dueAt: '2026-12-08T00:00:00.000Z',
        stage: 0,
        questionId: 'q1',
        questionNo: '1',
        paperId: 'p1',
        title: '单元卷',
        errorReasons: ['计算'],
        cleanReady: true,
        stemText: '12 + 38 = ?',
      },
      {
        id: 'm2',
        dueAt: '2026-12-08T00:00:00.000Z',
        stage: 1,
        questionId: 'q2',
        questionNo: '2',
        paperId: 'p1',
        title: '单元卷',
        errorReasons: ['审题'],
        cleanReady: false,
        stemText: null,
      },
    ];

    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/api/children') {
        return new Response(JSON.stringify({ children: auth.children }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.startsWith('/api/math/reviews/today')) {
        return new Response(
          JSON.stringify({
            items: todayItems,
            recentActivityDates: ['2026-12-07'],
            topErrorReasons: [{ reason: '计算', count: 1 }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url === '/api/math/reviews/snooze' && init?.method === 'POST') {
        todayItems = [];
        return new Response(
          JSON.stringify({
            snoozedCount: 2,
            nextDueAt: '2026-12-08T16:00:00.000Z',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    // 取消确认不发 snooze 请求
    const cancelSpy = vi.fn(async () => false);
    const cancelledState = useReviewsToday({
      confirm: cancelSpy,
      notify: vi.fn(),
    });
    await cancelledState.init();
    expect(await cancelledState.restToday()).toBe(false);
    expect(
      fetchMock.mock.calls.some(([u]) => u === '/api/math/reviews/snooze'),
    ).toBe(false);

    // 确认后单次请求 POST /api/math/reviews/snooze
    const confirmSpy = vi.fn(async () => true);
    const state = useReviewsToday({
      confirm: confirmSpy,
      notify: vi.fn(),
    });
    await state.init();
    expect(state.viewMode.value).toBe('focus');
    expect(await state.restToday()).toBe(true);

    const snoozeCall = fetchMock.mock.calls.find(
      ([u]) => u === '/api/math/reviews/snooze',
    );
    expect(snoozeCall).toBeDefined();
    expect(JSON.parse(String(snoozeCall?.[1]?.body))).toEqual({
      childId: 'child-1',
      days: 1,
    });
    expect(state.snoozedToday.value).toBe(true);
    expect(state.message.value).toContain('2 道到期题');
    expect(state.message.value).toContain('2026-12-09');
  });

  it('selects only cleanReady questions (max 10) for one-click A4 print and notifies on unclean items', async () => {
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

    const mixedItems = Array.from({ length: 12 }, (_, idx) => ({
      id: `m-${idx}`,
      dueAt: '2026-12-08T00:00:00.000Z',
      stage: 0,
      questionId: `q-${idx}`,
      questionNo: String(idx + 1),
      paperId: 'p1',
      title: '期末复习卷',
      errorReasons: ['计算'],
      cleanReady: idx !== 0, // 第 1 题未清洁，其余 11 题清洁
      stemText: idx === 0 ? null : `第 ${idx + 1} 题题干`,
    }));

    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/api/children') {
        return new Response(JSON.stringify({ children: auth.children }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.startsWith('/api/math/reviews/today')) {
        return new Response(JSON.stringify({ items: mixedItems }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url === '/api/math/print-jobs' && init?.method === 'POST') {
        return new Response(
          JSON.stringify({
            id: 'job-1',
            status: 'ready',
            worksheetUrl: '/api/math/print-jobs/job-1/worksheet',
            answersUrl: '/api/math/print-jobs/job-1/answers',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const state = useReviewsToday({ notify: vi.fn() });
    await state.init();

    const job = await state.generateTodayPrintJob();
    expect(job).not.toBeNull();
    expect(job?.includedCount).toBe(10);
    expect(job?.skippedUncleanCount).toBe(1);
    expect(job?.truncatedCount).toBe(1);

    const printCall = fetchMock.mock.calls.find(
      ([u]) => u === '/api/math/print-jobs',
    );
    const payload = JSON.parse(String(printCall?.[1]?.body)) as {
      childId: string;
      questionIds: string[];
    };
    expect(payload.childId).toBe('child-1');
    expect(payload.questionIds).toHaveLength(10);
    expect(payload.questionIds).not.toContain('q-0');
    expect(state.printNotice.value).toContain('1 道未确认清洁题面');
  });

  it('skips print request with gentle notice when no due item is cleanReady and completes focus flow', async () => {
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

    let remaining = [
      {
        id: 'm-only',
        dueAt: '2026-12-08T00:00:00.000Z',
        stage: 0,
        questionId: 'q-only',
        questionNo: '7',
        paperId: 'p1',
        title: '周测',
        errorReasons: ['审题'],
        cleanReady: false,
        stemText: null,
      },
    ];

    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/api/children') {
        return new Response(JSON.stringify({ children: auth.children }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.startsWith('/api/math/reviews/today')) {
        return new Response(JSON.stringify({ items: remaining }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url === '/api/math/mistakes/m-only/reviews' && init?.method === 'POST') {
        remaining = [];
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const state = useReviewsToday({
      confirm: async () => true,
      notify: vi.fn(),
    });
    await state.init();

    // 无清洁题时不请求 print-jobs，仅给温和提示
    const job = await state.generateTodayPrintJob();
    expect(job).toBeNull();
    expect(state.printNotice.value).toContain('尚未确认清洁题面');
    expect(
      fetchMock.mock.calls.some(([u]) => u === '/api/math/print-jobs'),
    ).toBe(false);

    // 专注流完成唯一题目后触发完成星章状态与 aria-live 播报
    expect(state.progressCurrent.value).toBe(1);
    expect(state.progressTotal.value).toBe(1);
    await state.recordOutcome(remaining[0]!, 'independent_correct');
    expect(state.allCompleted.value).toBe(true);
    expect(state.liveAnnouncement.value).toContain('全部完成复习');
  });

  it('renders Reviews page via SSR with focus controls, snooze and one-click A4 button', async () => {
    const app = createSSRApp(Reviews);
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/reviews/today', component: Reviews },
        { path: '/mistakes', component: Reviews },
        { path: '/print', component: Reviews },
      ],
    });
    await router.push('/reviews/today');
    await router.isReady();
    app.use(createPinia());
    app.use(router);

    const html = await renderToString(app);
    expect(html).toContain('一键生成今日到期 A4 重练卷');
    expect(html).toContain('今天休息');
    expect(html).toContain('专注流');
  });
});
