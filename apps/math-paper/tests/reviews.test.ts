import { createPinia, setActivePinia } from 'pinia';
import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StarMomentOptions } from '../../../packages/shared/src/starMoment';
import App from '../src/App.vue';
import { useReviewsToday } from '../src/composables/useReviewsToday';
import {
  refreshUnifiedStars,
  resetUnifiedStars,
  useUnifiedStars,
} from '../src/composables/useUnifiedStars';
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
    resetUnifiedStars();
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
      spacing: string;
    };
    expect(payload.childId).toBe('child-1');
    expect(payload.questionIds).toHaveLength(10);
    expect(payload.questionIds).not.toContain('q-0');
    expect(payload.spacing).toBe('spacious');
    expect(job?.spacing).toBe('spacious');
    expect(state.printNotice.value).toContain('1 道未确认清洁题面');

    // 切换为标准省纸模式后，持久记忆并透传 spacing: 'standard'
    state.setPrintSpacing('standard');
    expect(state.printSpacing.value).toBe('standard');
    const standardJob = await state.generateTodayPrintJob();
    expect(standardJob?.spacing).toBe('standard');
    const printCalls = fetchMock.mock.calls.filter(
      ([u]) => u === '/api/math/print-jobs',
    );
    expect(printCalls).toHaveLength(2);
    const secondPayload = JSON.parse(String(printCalls[1]?.[1]?.body)) as {
      spacing: string;
    };
    expect(secondPayload.spacing).toBe('standard');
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
      if (
        url === '/api/math/mistakes/m-only/reviews' &&
        init?.method === 'POST'
      ) {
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
    expect(html).toContain('大留白草稿');
    expect(html).toContain('标准省纸');
    expect(html).toContain('今天休息');
    expect(html).toContain('专注流');
  });

  it('runs child focus flow without confirm popups, submits parent batch verification once, refreshes unified stars, and triggers StarMoment', async () => {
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

    let dueItems = [
      {
        id: 'm-1',
        dueAt: '2026-12-08T00:00:00.000Z',
        stage: 0,
        questionId: 'q-1',
        questionNo: '1',
        paperId: 'p-1',
        title: '第四单元卷',
        errorReasons: ['计算'],
        cleanReady: true,
        stemText: '125 × 8 = ?',
      },
      {
        id: 'm-2',
        dueAt: '2026-12-08T00:00:00.000Z',
        stage: 1,
        questionId: 'q-2',
        questionNo: '2',
        paperId: 'p-1',
        title: '第四单元卷',
        errorReasons: ['审题'],
        cleanReady: true,
        stemText: '小明有 36 颗糖，平均分给 4 人，每人几颗？',
      },
      {
        id: 'm-3',
        dueAt: '2026-12-08T00:00:00.000Z',
        stage: 0,
        questionId: 'q-3',
        questionNo: '3',
        paperId: 'p-1',
        title: '第四单元卷',
        errorReasons: ['单位'],
        cleanReady: true,
        stemText: '2 米 5 厘米 = （ ）厘米',
      },
    ];

    const submittedPayloads: Array<{
      mistakeId: string;
      outcome: string;
      idempotencyKey: string;
    }> = [];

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
            items: dueItems,
            recentActivityDates: ['2026-12-07', '2026-12-08'],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      const reviewMatch = /^\/api\/math\/mistakes\/([^/]+)\/reviews$/.exec(url);
      if (reviewMatch && init?.method === 'POST') {
        const mistakeId = reviewMatch[1]!;
        const body = JSON.parse(String(init.body)) as {
          outcome: string;
          idempotencyKey: string;
        };
        submittedPayloads.push({
          mistakeId,
          outcome: body.outcome,
          idempotencyKey: body.idempotencyKey,
        });
        dueItems = dueItems.filter((item) => item.id !== mistakeId);
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url === '/api/portal/children/child-1/stars') {
        return new Response(
          JSON.stringify({
            childId: 'child-1',
            total: 95,
            bySubject: {
              math: 30,
              chinese: 25,
              english: 30,
              mathReview: 10,
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const confirmSpy = vi.fn(async () => true);
    const moments: StarMomentOptions[] = [];
    const state = useReviewsToday({
      childMode: true,
      confirm: confirmSpy,
      notify: vi.fn(),
      triggerMoment: (opts) => moments.push(opts),
    });

    await state.init();
    expect(state.isChildMode.value).toBe(true);
    expect(state.childCurrentItem.value?.id).toBe('m-1');

    // 第 1 题：孩子点「我会了」，不弹窗、不立即发请求，自动推进第 2 题
    state.recordChildChoice(state.childCurrentItem.value!, 'mastered');
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(submittedPayloads).toHaveLength(0);
    expect(state.childCurrentItem.value?.id).toBe('m-2');

    // 第 2 题：孩子先展开「再看思路」，随后也点「我会了」
    state.toggleChildHint('m-2');
    expect(state.isChildHintOpen('m-2')).toBe(true);
    state.recordChildChoice(state.childCurrentItem.value!, 'mastered');
    expect(state.isChildHintOpen('m-2')).toBe(false);
    expect(state.childCurrentItem.value?.id).toBe('m-3');

    // 第 3 题：孩子点「明天再练」，本轮全部作答完成自动进入「请爸爸核验」
    state.recordChildChoice(state.childCurrentItem.value!, 'later');
    expect(state.childVerifyPhase.value).toBe(true);
    expect(state.childBatchQueue.value).toHaveLength(3);
    expect(state.childBatchSummary.value.masteredCount).toBe(2);
    expect(state.childBatchSummary.value.estimatedStars).toBe(10);

    // 家长在核验页将第 2 题单点改为「还需提示」，预计星星从 10 更新为 5
    state.setBatchParentOutcome('m-2', 'needed_help');
    expect(state.childBatchSummary.value.masteredCount).toBe(1);
    expect(state.childBatchSummary.value.helpCount).toBe(1);
    expect(state.childBatchSummary.value.laterCount).toBe(1);
    expect(state.childBatchSummary.value.estimatedStars).toBe(5);

    // 家长一次性点击「确认核验并计星」
    const ok = await state.submitChildBatchVerification();
    expect(ok).toBe(true);
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(submittedPayloads.map((p) => [p.mistakeId, p.outcome])).toEqual([
      ['m-1', 'independent_correct'],
      ['m-2', 'needed_help'],
      ['m-3', 'skipped'],
    ]);

    // 统一总星已刷新，且触发 task (+5★, total 95) 和 day 抽屉
    const { unifiedStars } = useUnifiedStars();
    expect(unifiedStars.value?.total).toBe(95);
    expect(unifiedStars.value?.bySubject.mathReview).toBe(10);

    const taskMoment = moments.find((m) => m.tier === 'task');
    expect(taskMoment).toBeDefined();
    expect(taskMoment?.stars).toBe(5);
    expect(taskMoment?.totalStars).toBe(95);

    const dayMoment = moments.find((m) => m.tier === 'day');
    expect(dayMoment).toBeDefined();
    expect(dayMoment?.stars).toBe(5);
    expect(state.allCompleted.value).toBe(true);
  });

  it('preserves remaining batch items and idempotency keys when a mid-batch request fails', async () => {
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

    let dueItems = [
      {
        id: 'm-a',
        dueAt: '2026-12-08T00:00:00.000Z',
        stage: 0,
        questionId: 'q-a',
        questionNo: '1',
        paperId: 'p-1',
        title: '期中卷',
        errorReasons: ['计算'],
        cleanReady: true,
        stemText: '1 + 1 = ?',
      },
      {
        id: 'm-b',
        dueAt: '2026-12-08T00:00:00.000Z',
        stage: 0,
        questionId: 'q-b',
        questionNo: '2',
        paperId: 'p-1',
        title: '期中卷',
        errorReasons: ['计算'],
        cleanReady: true,
        stemText: '2 + 2 = ?',
      },
    ];

    let failSecondOnce = true;
    const secondKeys: string[] = [];

    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/api/children') {
        return new Response(JSON.stringify({ children: auth.children }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.startsWith('/api/math/reviews/today')) {
        return new Response(JSON.stringify({ items: dueItems }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url === '/api/math/mistakes/m-a/reviews' && init?.method === 'POST') {
        dueItems = dueItems.filter((item) => item.id !== 'm-a');
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url === '/api/math/mistakes/m-b/reviews' && init?.method === 'POST') {
        const body = JSON.parse(String(init.body)) as {
          idempotencyKey: string;
        };
        secondKeys.push(body.idempotencyKey);
        if (failSecondOnce) {
          failSecondOnce = false;
          return new Response(JSON.stringify({ message: '网络抖动' }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        dueItems = dueItems.filter((item) => item.id !== 'm-b');
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url === '/api/portal/children/child-1/stars') {
        return new Response(
          JSON.stringify({
            childId: 'child-1',
            total: 10,
            bySubject: { math: 0, chinese: 0, english: 0, mathReview: 10 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const state = useReviewsToday({
      childMode: true,
      notify: vi.fn(),
      triggerMoment: vi.fn(),
    });
    await state.init();
    state.recordChildChoice(state.childCurrentItem.value!, 'mastered');
    state.recordChildChoice(state.childCurrentItem.value!, 'mastered');

    // 第一次提交：m-a 成功，m-b 失败；队列只剩 m-b
    expect(await state.submitChildBatchVerification()).toBe(false);
    expect(state.childBatchQueue.value.map((e) => e.item.id)).toEqual(['m-b']);
    expect(state.error.value).toContain('网络抖动');

    // 再次点击提交：仅重发 m-b 且复用同一个 idempotencyKey
    expect(await state.submitChildBatchVerification()).toBe(true);
    expect(secondKeys).toHaveLength(2);
    expect(secondKeys[0]).toBe(secondKeys[1]);
    expect(state.childBatchQueue.value).toHaveLength(0);
  });

  it('renders child focus shell in App.vue and child challenge page via SSR without parent controls', async () => {
    const pinia = createPinia();
    setActivePinia(pinia);
    const auth = useAuth();
    auth.selectedId = 'child-1';

    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              childId: 'child-1',
              total: 42,
              bySubject: { math: 10, chinese: 12, english: 15, mathReview: 5 },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          ),
      ),
    );
    await refreshUnifiedStars('child-1');

    // 1. 孩子专注模式：#/reviews/today?mode=child
    const childRouter = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', component: Reviews },
        { path: '/mistakes', component: Reviews },
        { path: '/reviews/today', component: Reviews },
        { path: '/print', component: Reviews },
        { path: '/settings', component: Reviews },
      ],
    });
    await childRouter.push('/reviews/today?mode=child');
    await childRouter.isReady();

    const childApp = createSSRApp(App);
    childApp.use(pinia);
    childApp.use(childRouter);
    const childHtml = await renderToString(childApp);

    expect(childHtml).toContain('is-child-focus');
    expect(childHtml).toContain('star-home-btn is-compact-icon');
    expect(childHtml).toContain('羊驼桌面');
    expect(childHtml).toContain('今天的错题挑战');
    expect(childHtml).toContain('data-star-badge');
    expect(childHtml).toContain('>42<');
    expect(childHtml).toContain('<span aria-hidden="true">🌿</span>护眼');
    expect(childHtml).not.toContain('os-portal-back');
    expect(childHtml).not.toContain('class="sidebar"');
    expect(childHtml).not.toContain('class="bottom-nav"');
    expect(childHtml).not.toContain('退出登录');
    expect(childHtml).not.toContain('一键生成今日到期 A4 重练卷');

    // 2. 家长工作台模式：#/reviews/today（无 mode=child）
    const parentRouter = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', component: Reviews },
        { path: '/mistakes', component: Reviews },
        { path: '/reviews/today', component: Reviews },
        { path: '/print', component: Reviews },
        { path: '/settings', component: Reviews },
      ],
    });
    await parentRouter.push('/reviews/today');
    await parentRouter.isReady();

    const parentApp = createSSRApp(App);
    parentApp.use(pinia);
    parentApp.use(parentRouter);
    const parentHtml = await renderToString(parentApp);

    expect(parentHtml).not.toContain('is-child-focus');
    expect(parentHtml).toContain('class="sidebar"');
    expect(parentHtml).toContain('class="bottom-nav"');
    expect(parentHtml).toContain('退出登录');
    expect(parentHtml).not.toContain('os-portal-back');
    // 全应用仅保留顶栏一处羊驼桌面回家按钮
    expect(parentHtml.match(/class="star-home-btn/g)?.length).toBe(1);

    // 3. 切娃失败时清空上一个孩子的旧星数，绝不跨孩污染
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('Server Error', { status: 500 })),
    );
    auth.selectedId = 'child-2';
    const resChild2 = await refreshUnifiedStars('child-2');
    expect(resChild2).toBeNull();

    const child2App = createSSRApp(App);
    child2App.use(pinia);
    child2App.use(parentRouter);
    const child2Html = await renderToString(child2App);
    expect(child2Html).not.toContain('>42<');
  });
});
