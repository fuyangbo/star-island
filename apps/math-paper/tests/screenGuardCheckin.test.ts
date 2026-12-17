import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createPinia, setActivePinia } from 'pinia';
import { createSSRApp, defineComponent, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CROSS_APP_CHECKIN_KEY_PREFIX,
  markCrossAppTaskDone,
  readCrossAppTasksDone,
} from '../../../packages/shared/src/crossAppCheckin';
import {
  SCREEN_GUARD_CFG_KEY_PREFIX,
  SCREEN_UNLOCK_KEY_PREFIX,
  SCREEN_USAGE_KEY_PREFIX,
  addDailyUsageSeconds,
  evaluateScreenGuard,
  grantTemporaryUnlock,
  readDailyUsageSeconds,
  readScreenGuardConfig,
  readTemporaryUnlockUntil,
  writeScreenGuardConfig,
} from '../../../packages/shared/src/screenGuard';
import App, { verifyScreenGuardUnlock } from '../src/App.vue';
import { useReviewsToday } from '../src/composables/useReviewsToday';
import { resetUnifiedStars } from '../src/composables/useUnifiedStars';
import { useAuth } from '../src/stores/auth';

function createMemoryStorage() {
  const map = new Map<string, string>();
  const storage = {
    get length() {
      return map.size;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    getItem(k: string) {
      return map.get(k) ?? null;
    },
    setItem(k: string, v: string) {
      map.set(k, String(v));
    },
    removeItem(k: string) {
      map.delete(k);
    },
    clear() {
      map.clear();
    },
    _map: map,
  };
  return storage;
}

const StubPage = defineComponent({
  name: 'StubPage',
  setup() {
    return () => h('div', { class: 'stub-page' }, 'ok');
  },
});

async function renderAppAt(path: string, pinia: ReturnType<typeof createPinia>) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/login', component: StubPage },
      { path: '/', component: StubPage },
      { path: '/mistakes', component: StubPage },
      { path: '/reviews/today', component: StubPage },
      { path: '/print', component: StubPage },
      { path: '/settings', component: StubPage },
    ],
  });
  await router.push(path);
  await router.isReady();
  const app = createSSRApp(App);
  app.use(pinia);
  app.use(router);
  return renderToString(app);
}

describe('math-paper screenGuard, cross-app checkin, and logout symmetry', () => {
  let localStore: ReturnType<typeof createMemoryStorage>;
  let sessionStore: ReturnType<typeof createMemoryStorage>;
  let replaceSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    setActivePinia(createPinia());
    localStore = createMemoryStorage();
    sessionStore = createMemoryStorage();
    replaceSpy = vi.fn();
    vi.stubGlobal('localStorage', localStore);
    vi.stubGlobal('sessionStorage', sessionStore);
    vi.stubGlobal('window', {
      localStorage: localStore,
      sessionStorage: sessionStore,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      location: {
        pathname: '/math-paper/',
        search: '',
        hash: '#/',
        replace: replaceSpy,
      },
    });
  });

  afterEach(() => {
    resetUnifiedStars();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('verifies 4-digit parent PIN and mental-math fallback unlock accurately', () => {
    // 4-digit PIN mode
    expect(
      verifyScreenGuardUnlock({
        unlockPin: '2468',
        input: '2468',
        quizA: 14,
        quizB: 6,
      }),
    ).toEqual({ ok: true });

    const badPin = verifyScreenGuardUnlock({
      unlockPin: '2468',
      input: '1234',
      quizA: 14,
      quizB: 6,
    });
    expect(badPin.ok).toBe(false);
    if (!badPin.ok) {
      expect(badPin.error).toContain('4 位数字');
    }

    // Mental-math mode (when no PIN is set)
    expect(
      verifyScreenGuardUnlock({
        unlockPin: '',
        input: '84',
        quizA: 14,
        quizB: 6,
      }),
    ).toEqual({ ok: true });

    expect(
      verifyScreenGuardUnlock({
        unlockPin: '',
        input: '',
        quizA: 14,
        quizB: 6,
      }).ok,
    ).toBe(false);

    const badMath = verifyScreenGuardUnlock({
      unlockPin: '',
      input: '85',
      quizA: 14,
      quizB: 6,
    });
    expect(badMath.ok).toBe(false);
    if (!badMath.ok) {
      expect(badMath.error).toContain('乘积');
    }
  });

  it('evaluates daily-limit lock, bedtime lock, temporary 15-min unlock, and SSR overlay with :inert outside .app', async () => {
    const pinia = createPinia();
    setActivePinia(pinia);
    const auth = useAuth();

    // Configure 20-minute daily limit for child-1 and exhaust it
    writeScreenGuardConfig(
      {
        enabled: true,
        dailyLimitMinutes: 20,
        bedtimeEnabled: false,
        bedtimeStart: '21:30',
        bedtimeEnd: '06:30',
        unlockPin: '',
      },
      'child-1',
    );
    addDailyUsageSeconds('child-1', 20 * 60);

    const lockedStatus = evaluateScreenGuard(
      readScreenGuardConfig('child-1'),
      readDailyUsageSeconds('child-1'),
      new Date(),
      readTemporaryUnlockUntil('child-1'),
    );
    expect(lockedStatus.locked).toBe(true);
    expect(lockedStatus.reason).toBe('daily-limit');
    expect(lockedStatus.usedMinutes).toBe(20);
    expect(lockedStatus.limitMinutes).toBe(20);

    // 1. Before auth is ready, NEVER lock
    auth.selectedId = 'child-1';
    auth.loaded = false;
    auth.user = null;
    const preAuthHtml = await renderAppAt('/', pinia);
    expect(preAuthHtml).not.toContain('v11-guard-backdrop');
    expect(preAuthHtml).not.toContain('inert');

    // 2. On /login page, NEVER lock even if auth was somehow set
    auth.loaded = true;
    auth.user = {
      id: 'u1',
      email: 'dad@example.com',
      nickname: '爸爸',
      role: 'parent',
    };
    const loginHtml = await renderAppAt('/login', pinia);
    expect(loginHtml).not.toContain('v11-guard-backdrop');
    expect(loginHtml).not.toContain('inert');

    // 3. Authenticated on normal route -> overlay rendered OUTSIDE .app, .app has inert
    const lockedHtml = await renderAppAt('/', pinia);
    expect(lockedHtml).toContain('v11-guard-backdrop');
    expect(lockedHtml).toContain('role="dialog"');
    expect(lockedHtml).toContain('aria-modal="true"');
    expect(lockedHtml).toContain('今日已累计学习满 20 分钟（已用 20 分钟）');
    expect(lockedHtml).toMatch(/<div[^>]*class="app"[^>]*inert/);
    // Overlay appears after the main container closes
    const overlayIdx = lockedHtml.indexOf('class="v11-guard-backdrop"');
    const mainCloseIdx = lockedHtml.indexOf('</main>');
    expect(overlayIdx).toBeGreaterThan(mainCloseIdx);

    // 4. Switch to child-2 (not locked) -> no overlay
    auth.selectedId = 'child-2';
    const child2Html = await renderAppAt('/', pinia);
    expect(child2Html).not.toContain('v11-guard-backdrop');

    // 5. Switch back to child-1 and grant 15-minute temporary unlock -> unlocked
    auth.selectedId = 'child-1';
    grantTemporaryUnlock('child-1', 15);
    const unlockedStatus = evaluateScreenGuard(
      readScreenGuardConfig('child-1'),
      readDailyUsageSeconds('child-1'),
      new Date(),
      readTemporaryUnlockUntil('child-1'),
    );
    expect(unlockedStatus.locked).toBe(false);
    expect(unlockedStatus.unlockedTemporarily).toBe(true);

    const unlockedHtml = await renderAppAt('/', pinia);
    expect(unlockedHtml).not.toContain('v11-guard-backdrop');
  });

  it('writes cross-app auto-checkin signal "math-paper" on single review and child batch submit, but not on snooze', async () => {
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
        dueAt: '2026-12-17T00:00:00.000Z',
        stage: 0,
        questionId: 'q-1',
        questionNo: '1',
        paperId: 'p-1',
        title: '单元卷',
        errorReasons: ['计算'],
        cleanReady: true,
        stemText: '12 + 28 = ?',
      },
      {
        id: 'm-2',
        dueAt: '2026-12-17T00:00:00.000Z',
        stage: 0,
        questionId: 'q-2',
        questionNo: '2',
        paperId: 'p-1',
        title: '单元卷',
        errorReasons: ['审题'],
        cleanReady: true,
        stemText: '36 ÷ 4 = ?',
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
        return new Response(JSON.stringify({ items: dueItems }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url === '/api/math/reviews/snooze' && init?.method === 'POST') {
        return new Response(
          JSON.stringify({
            snoozedCount: dueItems.length,
            nextDueAt: '2026-12-18T00:00:00.000Z',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (
        /^\/api\/math\/mistakes\/[^/]+\/reviews$/.test(url) &&
        init?.method === 'POST'
      ) {
        const id = url.split('/')[4];
        dueItems = dueItems.filter((item) => item.id !== id);
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url === '/api/portal/children/child-1/stars') {
        return new Response(
          JSON.stringify({
            childId: 'child-1',
            total: 25,
            bySubject: { math: 10, chinese: 5, english: 5, mathReview: 5 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    // 1. Snoozing does NOT emit cross-app checkin
    const snoozeFlow = useReviewsToday({
      confirm: async () => true,
      notify: vi.fn(),
      triggerMoment: vi.fn(),
    });
    await snoozeFlow.init();
    expect(await snoozeFlow.restToday()).toBe(true);
    expect(readCrossAppTasksDone('child-1')).toEqual([]);

    // 2. Single review submission writes 'math-paper' (and 'math-mistakes')
    const singleFlow = useReviewsToday({
      confirm: async () => true,
      notify: vi.fn(),
      triggerMoment: vi.fn(),
    });
    await singleFlow.init();
    expect(await singleFlow.recordOutcome(dueItems[0]!, 'needed_help')).toBe(
      true,
    );
    const afterSingle = readCrossAppTasksDone('child-1');
    expect(afterSingle).toContain('math-paper');
    expect(afterSingle).toContain('math-mistakes');

    // 3. Child batch verification also writes 'math-paper' cleanly after clearing storage
    localStore.clear();
    const batchFlow = useReviewsToday({
      childMode: true,
      confirm: async () => true,
      notify: vi.fn(),
      triggerMoment: vi.fn(),
    });
    await batchFlow.init();
    batchFlow.recordChildChoice(batchFlow.childCurrentItem.value!, 'mastered');
    expect(await batchFlow.submitChildBatchVerification()).toBe(true);
    const afterBatch = readCrossAppTasksDone('child-1');
    expect(afterBatch).toContain('math-paper');
    expect(afterBatch).toContain('math-mistakes');
  });

  it('symmetrically clears screenGuard and crossAppCheckin caches on logout while preserving eye-care', async () => {
    writeScreenGuardConfig(
      { enabled: true, dailyLimitMinutes: 30, unlockPin: '1357' },
      'child-1',
    );
    addDailyUsageSeconds('child-1', 600);
    grantTemporaryUnlock('child-1', 15);
    markCrossAppTaskDone('child-1', 'math-paper', '2026-12-17');
    localStore.setItem('star-os:eye-care', '1');

    expect(localStore.getItem(`${SCREEN_GUARD_CFG_KEY_PREFIX}:child-1`)).not.toBeNull();
    expect(localStore.getItem(`${SCREEN_USAGE_KEY_PREFIX}child-1`)).not.toBeNull();
    expect(localStore.getItem(`${SCREEN_UNLOCK_KEY_PREFIX}child-1`)).not.toBeNull();
    expect(
      localStore.getItem(`${CROSS_APP_CHECKIN_KEY_PREFIX}:child-1:2026-12-17`),
    ).not.toBeNull();

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(null, { status: 204 })),
    );

    const auth = useAuth();
    await auth.logout();

    expect(localStore.getItem(`${SCREEN_GUARD_CFG_KEY_PREFIX}:child-1`)).toBeNull();
    expect(localStore.getItem(`${SCREEN_USAGE_KEY_PREFIX}child-1`)).toBeNull();
    expect(localStore.getItem(`${SCREEN_UNLOCK_KEY_PREFIX}child-1`)).toBeNull();
    expect(
      localStore.getItem(`${CROSS_APP_CHECKIN_KEY_PREFIX}:child-1:2026-12-17`),
    ).toBeNull();
    // Eye-care visual preference stays intact across logout
    expect(localStore.getItem('star-os:eye-care')).toBe('1');
    expect(replaceSpy).toHaveBeenCalledWith('/');
  });

  it('enforces forbidden-API redline and CSS eye-care / print rules', () => {
    const srcDir = resolve(__dirname, '../src');
    for (const rel of [
      'App.vue',
      'composables/useReviewsToday.ts',
      'stores/auth.ts',
    ]) {
      const content = readFileSync(resolve(srcDir, rel), 'utf8');
      expect(content, `forbidden API in ${rel}`).not.toMatch(
        /v-html|innerHTML|window\.confirm|window\.prompt/,
      );
    }

    const appSrc = readFileSync(resolve(srcDir, 'App.vue'), 'utf8');
    expect(appSrc).toContain('readScreenGuardConfig');
    expect(appSrc).toContain('subscribeScreenGuardSync');
    expect(appSrc).toContain('addDailyUsageSeconds(childKey, 15)');
    expect(appSrc).toContain('evaluateScreenGuard');
    expect(appSrc).toContain('grantTemporaryUnlock(screenGuardChildKey.value, 15)');
    expect(appSrc).toContain(':inert="showScreenGuardOverlay"');

    const cssSrc = readFileSync(resolve(srcDir, 'styles/tablet-os.css'), 'utf8');
    expect(cssSrc).toContain('.v11-guard-backdrop');
    expect(cssSrc).toContain('body.eye-care .v11-guard-backdrop');
    expect(cssSrc).toContain('body.eye-care .v11-guard-card');
    expect(cssSrc).toContain('@media print');
  });
});
