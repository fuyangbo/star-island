<script lang="ts">
import type { InjectionKey, Ref } from 'vue';

export const CHILD_FOCUS_MODE_KEY = 'star-island:child-focus-mode';
export const CHILD_FOCUS_MODE_INJECT_KEY: InjectionKey<Readonly<Ref<boolean>>> =
  Symbol('star-island:child-focus-mode');

export function readChildFocusMode(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    return window.localStorage.getItem(CHILD_FOCUS_MODE_KEY) === '1';
  } catch {
    return false;
  }
}

export interface GuardUnlockVerifyParams {
  unlockPin?: string;
  input: string;
  quizA: number;
  quizB: number;
}

export function verifyScreenGuardUnlock(
  params: GuardUnlockVerifyParams,
): { ok: true } | { ok: false; error: string } {
  const pin = (params.unlockPin ?? '').trim();
  const answer = params.input.trim();
  if (/^\d{4}$/.test(pin)) {
    if (answer !== pin) {
      return { ok: false, error: '解锁口令不正确，请再检查一下 4 位数字。' };
    }
    return { ok: true };
  }
  const expected = params.quizA * params.quizB;
  if (!answer || Number(answer) !== expected) {
    return { ok: false, error: '结果不太对哦，请家长重新核对一下乘积。' };
  }
  return { ok: true };
}
</script>

<script setup lang="ts">
import {
  computed,
  onBeforeUnmount,
  onMounted,
  provide,
  readonly,
  ref,
  watch,
} from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  applyEyeCareClass,
  markManualEyeCareOverride,
  readSharedEyeCare,
  resolveAutoEyeCare,
  subscribeEyeCareSync,
  writeSharedEyeCare,
} from '../../../packages/shared/src/eyeCare';
import {
  addDailyUsageSeconds,
  evaluateScreenGuard,
  grantTemporaryUnlock,
  readDailyUsageSeconds,
  readScreenGuardConfig,
  readTemporaryUnlockUntil,
  subscribeScreenGuardSync,
  type ScreenGuardConfig,
  type ScreenGuardStatus,
} from '../../../packages/shared/src/screenGuard';
import { redirectToPortalLogin } from './api/client';
import ConfirmDialog from './components/ConfirmDialog.vue';
import FocusTimerWidget from './components/FocusTimerWidget.vue';
import { useUnifiedStars } from './composables/useUnifiedStars';
import { ACTIVE_CHILD_KEY, CACHED_SESSION_KEY, useAuth } from './stores/auth';
import { showToast, toastState } from './utils/toast';

const ALPACA_ICON_URL = '/icon.svg';

const EYE_CARE_FALLBACK_KEYS = [
  'math-eyecare',
  'star-os:eyecare',
  'crg-eyecare',
  'island-eyecare',
];

const route = useRoute();
const router = useRouter();
const auth = useAuth();
const { unifiedStars, starsLoading, refreshUnifiedStars } = useUnifiedStars();

const loginPage = computed(() => route.path === '/login');
const isChildFocusMode = computed(
  () => route.path === '/reviews/today' && route.query.mode === 'child',
);

const eyeCare = ref(readSharedEyeCare(EYE_CARE_FALLBACK_KEYS) === true);
applyEyeCareClass(eyeCare.value);

/* ==================== v17 孩子极简专注模式（跨端 localStorage 双向同步） ==================== */
const simpleFocusMode = ref(readChildFocusMode());
provide(CHILD_FOCUS_MODE_INJECT_KEY, readonly(simpleFocusMode));

function redirectOutOfParentOnlyRoute() {
  if (
    simpleFocusMode.value &&
    (route.path === '/print' || route.path === '/settings')
  ) {
    void router.replace('/');
  }
}

function setSimpleFocusMode(next: boolean, persist = false) {
  simpleFocusMode.value = next;
  if (persist && typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(CHILD_FOCUS_MODE_KEY, next ? '1' : '0');
    } catch {
      // 忽略隐私模式或存储配额异常
    }
  }
  redirectOutOfParentOnlyRoute();
}

function toggleSimpleFocusMode() {
  const next = !simpleFocusMode.value;
  setSimpleFocusMode(next, true);
  showToast(
    next
      ? '已开启孩子极简专注模式：聚焦首页、错题库与复习'
      : '已关闭专注模式，恢复全部家长管理入口',
    'success',
  );
}

/* ==================== v12 三端共享护眼时长限额与睡前休眠锁 ==================== */
function readStoredActiveChildId(): string {
  if (typeof window === 'undefined' || !window.localStorage) return '';
  try {
    return (window.localStorage.getItem(ACTIVE_CHILD_KEY) ?? '').trim();
  } catch {
    return '';
  }
}

const activeChildId = computed(() => {
  const fromStore = auth.selectedId.trim();
  if (fromStore) return fromStore;
  const rawQuery = route.query.childId;
  const fromQuery =
    typeof rawQuery === 'string'
      ? rawQuery.trim()
      : Array.isArray(rawQuery) && typeof rawQuery[0] === 'string'
        ? rawQuery[0].trim()
        : '';
  if (fromQuery) return fromQuery;
  return readStoredActiveChildId();
});

const screenGuardChildKey = computed(() => activeChildId.value || 'guest');
const screenGuardConfig = ref<ScreenGuardConfig>(
  readScreenGuardConfig(screenGuardChildKey.value),
);
const screenGuardStatus = ref<ScreenGuardStatus>(
  evaluateScreenGuard(
    screenGuardConfig.value,
    readDailyUsageSeconds(screenGuardChildKey.value),
    new Date(),
    readTemporaryUnlockUntil(screenGuardChildKey.value),
  ),
);
const guardUnlockExpanded = ref(false);
const guardUnlockInput = ref('');
const guardUnlockError = ref('');
const guardQuizA = ref(14);
const guardQuizB = ref(6);

const hasGuardPin = computed(() =>
  /^\d{4}$/.test((screenGuardConfig.value.unlockPin ?? '').trim()),
);

// 未登录页（/login）或登录态尚未就绪时绝不误锁，避免阻断登录或切账号
const isGuardActiveSession = computed(
  () => !loginPage.value && Boolean(auth.loaded && auth.user),
);

const showScreenGuardOverlay = computed(
  () => isGuardActiveSession.value && screenGuardStatus.value.locked,
);

function rollGuardQuiz() {
  guardQuizA.value = 12 + Math.floor(Math.random() * 17);
  guardQuizB.value = 3 + Math.floor(Math.random() * 6);
}

function refreshScreenGuardState() {
  const childKey = screenGuardChildKey.value;
  const latestCfg = readScreenGuardConfig(childKey);
  screenGuardConfig.value = latestCfg;
  const usedSec = readDailyUsageSeconds(childKey);
  const unlockUntil = readTemporaryUnlockUntil(childKey);
  screenGuardStatus.value = evaluateScreenGuard(
    latestCfg,
    usedSec,
    new Date(),
    unlockUntil,
  );
}

function toggleGuardUnlockForm() {
  guardUnlockExpanded.value = !guardUnlockExpanded.value;
  guardUnlockInput.value = '';
  guardUnlockError.value = '';
  if (guardUnlockExpanded.value && !hasGuardPin.value) {
    rollGuardQuiz();
  }
}

function submitGuardUnlock() {
  const result = verifyScreenGuardUnlock({
    unlockPin: screenGuardConfig.value.unlockPin,
    input: guardUnlockInput.value,
    quizA: guardQuizA.value,
    quizB: guardQuizB.value,
  });
  if (!result.ok) {
    guardUnlockError.value = result.error;
    return;
  }
  grantTemporaryUnlock(screenGuardChildKey.value, 15);
  guardUnlockExpanded.value = false;
  guardUnlockInput.value = '';
  guardUnlockError.value = '';
  refreshScreenGuardState();
  showToast('家长已验证解锁，本次将临时放行 15 分钟。', 'success');
}

function handleGuardVisibilityChange() {
  if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
    refreshScreenGuardState();
  }
}

const starPopoverOpen = ref(false);
const starPopoverRootRef = ref<HTMLElement | null>(null);

const activeUnifiedStars = computed(() =>
  unifiedStars.value && unifiedStars.value.childId === auth.selectedId
    ? unifiedStars.value
    : null,
);

const starTotalDisplay = computed(() => activeUnifiedStars.value?.total ?? 0);

const starBreakdownRows = computed(() => {
  const by = activeUnifiedStars.value?.bySubject ?? {
    math: 0,
    chinese: 0,
    english: 0,
    mathReview: 0,
  };
  const maxVal = Math.max(
    1,
    activeUnifiedStars.value?.total ?? 0,
    by.math,
    by.chinese,
    by.english,
    by.mathReview,
  );
  const toPercent = (value: number) => {
    if (value <= 0) return 0;
    return Math.min(100, Math.max(6, Math.round((value / maxVal) * 100)));
  };
  return [
    {
      key: 'math',
      label: '数学思维',
      value: by.math,
      percent: toPercent(by.math),
      fillClass: 'is-math',
    },
    {
      key: 'chinese',
      label: '语文精读',
      value: by.chinese,
      percent: toPercent(by.chinese),
      fillClass: 'is-chinese',
    },
    {
      key: 'english',
      label: '英语学习',
      value: by.english,
      percent: toPercent(by.english),
      fillClass: 'is-english',
    },
    {
      key: 'mathReview',
      label: '错题复习',
      value: by.mathReview,
      percent: toPercent(by.mathReview),
      fillClass: 'is-review',
    },
  ];
});

function toggleStarPopover() {
  starPopoverOpen.value = !starPopoverOpen.value;
  if (starPopoverOpen.value && auth.selectedId) {
    void refreshUnifiedStars(auth.selectedId);
  }
}

function closeStarPopover() {
  starPopoverOpen.value = false;
}

function handleGlobalPointerDown(event: Event) {
  if (!starPopoverOpen.value) return;
  const target = event.target as Node | null;
  if (
    starPopoverRootRef.value &&
    target &&
    !starPopoverRootRef.value.contains(target)
  ) {
    closeStarPopover();
  }
}

function handleGlobalKeyDown(event: KeyboardEvent) {
  if (event.key === 'Escape' && starPopoverOpen.value) {
    closeStarPopover();
  }
}

function applyAndTrackEyeCare(next: boolean, persist = false) {
  eyeCare.value = next;
  applyEyeCareClass(next);
  if (persist) {
    writeSharedEyeCare(next);
    try {
      localStorage.setItem('math-eyecare', next ? '1' : '0');
    } catch {
      // 忽略隐私模式或存储配额异常
    }
  }
}

function toggleEyeCare() {
  markManualEyeCareOverride();
  applyAndTrackEyeCare(!eyeCare.value, true);
}

function checkAutoEyeCareSchedule() {
  const target = resolveAutoEyeCare(eyeCare.value);
  if (target === null) return;
  applyAndTrackEyeCare(target, true);
  showToast(
    target
      ? '已到晚间护眼时段，自动切换暖纸护眼模式'
      : '已离开晚间护眼时段，恢复清透模式',
  );
}

let crossPageSyncTimer: ReturnType<typeof setTimeout> | undefined;
let eyeCareScheduleTimer: ReturnType<typeof setInterval> | undefined;
let screenGuardInterval: ReturnType<typeof setInterval> | undefined;
let unsubscribeEyeCare: (() => void) | undefined;
let unsubscribeScreenGuard: (() => void) | undefined;

function setupScreenGuardSync() {
  unsubscribeScreenGuard?.();
  unsubscribeScreenGuard = subscribeScreenGuardSync(
    screenGuardChildKey.value,
    refreshScreenGuardState,
  );
}

async function syncCrossPageSession() {
  if (loginPage.value) return;
  try {
    const ok = await auth.load();
    if (!ok) {
      redirectToPortalLogin();
    } else if (auth.selectedId) {
      void refreshUnifiedStars(auth.selectedId);
    }
  } catch {
    // 异常由后续请求或路由守卫处理，避免静默打断当前操作
  }
}

function scheduleCrossPageSync() {
  clearTimeout(crossPageSyncTimer);
  crossPageSyncTimer = setTimeout(() => {
    void syncCrossPageSession();
  }, 60);
}

function handlePageShow(event: PageTransitionEvent) {
  const latestEyeCare = readSharedEyeCare(EYE_CARE_FALLBACK_KEYS);
  if (latestEyeCare !== null) {
    applyAndTrackEyeCare(latestEyeCare, false);
  }
  setSimpleFocusMode(readChildFocusMode(), false);
  refreshScreenGuardState();
  if (event.persisted) {
    scheduleCrossPageSync();
  }
}

function handleStorageChange(event: StorageEvent) {
  if (event.key === null) {
    const latestEyeCare = readSharedEyeCare(EYE_CARE_FALLBACK_KEYS);
    if (latestEyeCare !== null) {
      applyAndTrackEyeCare(latestEyeCare, false);
    }
    setSimpleFocusMode(readChildFocusMode(), false);
    scheduleCrossPageSync();
    return;
  }

  if (event.key === CHILD_FOCUS_MODE_KEY) {
    setSimpleFocusMode(event.newValue === '1', false);
    return;
  }

  if (event.key === ACTIVE_CHILD_KEY) {
    const nextChildId = event.newValue ?? '';
    if (!nextChildId) {
      scheduleCrossPageSync();
      return;
    }
    if (nextChildId !== auth.selectedId) {
      if (auth.children.some((entry) => entry.id === nextChildId)) {
        auth.selectedId = nextChildId;
      } else {
        scheduleCrossPageSync();
      }
    }
    return;
  }

  if (event.key === CACHED_SESSION_KEY) {
    if (!event.newValue) {
      scheduleCrossPageSync();
      return;
    }
    try {
      const parsed = JSON.parse(event.newValue) as {
        userId?: string;
        activeChildId?: string;
      };
      if (
        parsed.userId !== auth.user?.id ||
        (parsed.activeChildId && parsed.activeChildId !== auth.selectedId)
      ) {
        scheduleCrossPageSync();
      }
    } catch {
      scheduleCrossPageSync();
    }
  }
}

watch(
  () => auth.selectedId,
  (nextChildId) => {
    if (!loginPage.value && nextChildId) {
      void refreshUnifiedStars(nextChildId);
    }
  },
);

watch(
  () => route.fullPath,
  () => {
    closeStarPopover();
  },
);

watch(screenGuardChildKey, () => {
  guardUnlockExpanded.value = false;
  guardUnlockInput.value = '';
  guardUnlockError.value = '';
  setupScreenGuardSync();
  refreshScreenGuardState();
});

watch(isGuardActiveSession, (active) => {
  if (active) {
    refreshScreenGuardState();
  } else {
    guardUnlockExpanded.value = false;
    guardUnlockInput.value = '';
    guardUnlockError.value = '';
  }
});

watch(showScreenGuardOverlay, (locked) => {
  if (locked) {
    closeStarPopover();
  }
});

onMounted(() => {
  unsubscribeEyeCare = subscribeEyeCareSync(
    (enabled) => applyAndTrackEyeCare(enabled, false),
    EYE_CARE_FALLBACK_KEYS,
  );
  checkAutoEyeCareSchedule();
  setupScreenGuardSync();
  refreshScreenGuardState();
  if (typeof window !== 'undefined') {
    eyeCareScheduleTimer = setInterval(checkAutoEyeCareSchedule, 60_000);
    screenGuardInterval = setInterval(() => {
      const visible =
        typeof document === 'undefined' ||
        document.visibilityState === 'visible';
      const childKey = screenGuardChildKey.value;
      const latestCfg = readScreenGuardConfig(childKey);
      screenGuardConfig.value = latestCfg;
      const anyGuardOn = Boolean(latestCfg.enabled || latestCfg.bedtimeEnabled);
      if (
        isGuardActiveSession.value &&
        visible &&
        anyGuardOn &&
        !screenGuardStatus.value.locked
      ) {
        addDailyUsageSeconds(childKey, 15);
      }
      refreshScreenGuardState();
    }, 15_000);
  }
  if (!loginPage.value && auth.selectedId) {
    void refreshUnifiedStars(auth.selectedId);
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('pageshow', handlePageShow);
    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('keydown', handleGlobalKeyDown);
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('pointerdown', handleGlobalPointerDown);
    document.addEventListener('visibilitychange', handleGuardVisibilityChange);
  }
});

onBeforeUnmount(() => {
  clearTimeout(crossPageSyncTimer);
  if (eyeCareScheduleTimer) clearInterval(eyeCareScheduleTimer);
  if (screenGuardInterval) clearInterval(screenGuardInterval);
  unsubscribeEyeCare?.();
  unsubscribeScreenGuard?.();
  if (typeof window !== 'undefined') {
    window.removeEventListener('pageshow', handlePageShow);
    window.removeEventListener('storage', handleStorageChange);
    window.removeEventListener('keydown', handleGlobalKeyDown);
  }
  if (typeof document !== 'undefined') {
    document.removeEventListener('pointerdown', handleGlobalPointerDown);
    document.removeEventListener(
      'visibilitychange',
      handleGuardVisibilityChange,
    );
  }
});

const links = [
  { path: '/', label: '首页' },
  { path: '/mistakes', label: '错题库' },
  { path: '/reviews/today', label: '复习' },
  { path: '/print', label: '打印' },
  { path: '/settings', label: '设置' },
];

const SIMPLE_FOCUS_PATHS = new Set(['/', '/mistakes', '/reviews/today']);

const visibleLinks = computed(() =>
  simpleFocusMode.value
    ? links.filter((link) => SIMPLE_FOCUS_PATHS.has(link.path))
    : links,
);

async function logout() {
  await auth.logout();
}
</script>

<template>
  <div
    :class="[
      'app',
      {
        'login-page': loginPage,
        'is-child-focus': isChildFocusMode,
      },
    ]"
    :inert="showScreenGuardOverlay"
  >
    <aside v-if="!loginPage && !isChildFocusMode" class="sidebar">
      <RouterLink to="/" class="brand">
        <img
          :src="ALPACA_ICON_URL"
          alt=""
          class="brand-alpaca-avatar"
          width="44"
          height="44"
        />
        <span class="brand-copy">
          <strong>羊驼错题本</strong>
          <span>陪孩子，把每一步弄懂。</span>
        </span>
      </RouterLink>
      <nav aria-label="主要导航">
        <RouterLink
          v-for="link in visibleLinks"
          :key="link.path"
          :to="link.path"
        >
          {{ link.label }}
        </RouterLink>
      </nav>
      <div class="side-note">每一次确认，<br />都是理解的开始。</div>
    </aside>
    <div class="workspace">
      <header v-if="!loginPage" class="topbar">
        <div class="topbar-left">
          <a
            class="star-home-btn is-compact-icon"
            href="/?tab=math"
            aria-label="回到羊驼桌面"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.1"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M3 10.5L12 3l9 7.5" />
              <path
                d="M5.5 9.5V20a1 1 0 0 0 1 1h4v-6h3v6h4a1 1 0 0 0 1-1V9.5"
              />
            </svg>
            <span class="star-home-label">羊驼桌面</span>
          </a>
          <template v-if="isChildFocusMode">
            <span class="child-focus-title">今天的错题挑战</span>
          </template>
          <template v-else>
            <RouterLink to="/" class="mobile-brand">
              <img
                :src="ALPACA_ICON_URL"
                alt=""
                class="mobile-brand-avatar"
                width="36"
                height="36"
              />
              <span>羊驼错题本</span>
            </RouterLink>
            <span class="pad-title">
              <img
                :src="ALPACA_ICON_URL"
                alt=""
                class="pad-brand-avatar"
                width="32"
                height="32"
              />
              <span>羊驼错题本</span>
            </span>
          </template>
        </div>
        <div class="topbar-right">
          <div
            v-if="auth.selectedId"
            ref="starPopoverRootRef"
            class="star-ledger-anchor"
          >
            <button
              type="button"
              class="os-top-pill star-ledger-badge"
              data-star-badge
              :aria-expanded="starPopoverOpen"
              aria-haspopup="dialog"
              :aria-label="`统一星星总数 ${starTotalDisplay} 颗，点击查看分科明细`"
              @click="toggleStarPopover"
            >
              <span class="star-ledger-icon" aria-hidden="true">★</span>
              <span class="star-ledger-num">{{ starTotalDisplay }}</span>
            </button>
            <div
              v-if="starPopoverOpen"
              class="star-breakdown-popover star-ledger-popover"
              role="dialog"
              aria-label="分科星星明细"
            >
              <div class="star-breakdown-head">
                <h2 class="star-breakdown-title">星星账本</h2>
                <span class="star-breakdown-total">
                  {{ starTotalDisplay }}
                  <span aria-hidden="true">★</span>
                </span>
              </div>
              <div class="star-breakdown-list">
                <div
                  v-for="row in starBreakdownRows"
                  :key="row.key"
                  class="star-breakdown-row"
                >
                  <div class="star-breakdown-meta">
                    <span>{{ row.label }}</span>
                    <span class="star-breakdown-val">
                      {{ row.value }} <span aria-hidden="true">★</span>
                    </span>
                  </div>
                  <div class="star-breakdown-track">
                    <div
                      :class="['star-breakdown-fill', row.fillClass]"
                      :style="{ width: row.percent + '%' }"
                    />
                  </div>
                </div>
              </div>
              <p v-if="starsLoading" class="star-ledger-hint">
                正在同步最新星星…
              </p>
            </div>
          </div>
          <FocusTimerWidget :child-id="auth.selectedId || ''" />
          <button
            v-if="!isChildFocusMode"
            type="button"
            class="os-top-pill child-focus-toggle-btn"
            :class="{ active: simpleFocusMode }"
            :aria-pressed="simpleFocusMode"
            aria-label="切换孩子极简专注模式"
            @click="toggleSimpleFocusMode"
          >
            <span aria-hidden="true">🧸</span
            ><span class="child-focus-toggle-label">专注</span>
          </button>
          <button
            type="button"
            class="os-top-pill eye-care-btn"
            :class="{ active: eyeCare }"
            :aria-pressed="eyeCare"
            aria-label="切换护眼模式"
            @click="toggleEyeCare"
          >
            <span aria-hidden="true">🌿</span>护眼
          </button>
          <button
            v-if="!isChildFocusMode"
            type="button"
            class="text-button topbar-logout-btn"
            aria-label="退出登录"
            @click="logout"
          >
            退出<span class="topbar-logout-suffix">登录</span>
          </button>
        </div>
      </header>
      <main id="main">
        <RouterView />
      </main>
      <footer v-if="!loginPage && !isChildFocusMode" class="footnote">
        家庭学习版 · 统一单点登录 · AI 建议须由家长确认
      </footer>
    </div>
    <nav
      v-if="!loginPage && !isChildFocusMode"
      class="bottom-nav"
      aria-label="底部导航"
    >
      <RouterLink
        v-for="link in visibleLinks"
        :key="link.path"
        :to="link.path"
      >
        {{ link.label }}
      </RouterLink>
    </nav>
    <ConfirmDialog />
  </div>

  <!-- v12 三端共享护眼休眠锁遮罩（挂在主容器之外，与主学习机视觉及解锁体验一致） -->
  <div
    v-if="showScreenGuardOverlay"
    class="v11-guard-backdrop"
    role="dialog"
    aria-modal="true"
    aria-labelledby="v12-mp-guard-title"
  >
    <div class="v11-guard-card">
      <div class="v11-guard-moon" aria-hidden="true">🌙</div>
      <h2 id="v12-mp-guard-title">小羊驼提醒：先让眼睛休息一下吧</h2>
      <p class="v11-guard-reason">
        <template v-if="screenGuardStatus.reason === 'bedtime'">
          已进入睡前护眼时段（{{ screenGuardConfig.bedtimeStart || '21:30' }}–{{ screenGuardConfig.bedtimeEnd || '06:30' }}）
        </template>
        <template v-else>
          今日已累计学习满 {{ screenGuardStatus.limitMinutes }} 分钟（已用 {{ screenGuardStatus.usedMinutes }} 分钟）
        </template>
      </p>
      <p class="v11-guard-tip">
        错题复习进度已经稳稳存好啦！去喝口水、眺望一下远方的绿植，让眼睛和小脑袋充充电，明天再继续练习吧～
      </p>

      <button
        type="button"
        class="v11-guard-toggle-btn"
        :aria-expanded="guardUnlockExpanded"
        @click="toggleGuardUnlockForm"
      >
        {{ guardUnlockExpanded ? '收起家长解锁 ▲' : '🔑 家长解锁 +15 分钟 ▼' }}
      </button>

      <form
        v-if="guardUnlockExpanded"
        class="v11-guard-unlock-box"
        @submit.prevent="submitGuardUnlock"
      >
        <label for="v12-mp-guard-unlock-input">
          <template v-if="hasGuardPin">
            请输入 4 位家长解锁口令：
          </template>
          <template v-else>
            家长验证心算：<strong>{{ guardQuizA }} × {{ guardQuizB }} = ?</strong>
          </template>
        </label>
        <div class="v11-guard-unlock-row">
          <input
            id="v12-mp-guard-unlock-input"
            v-model="guardUnlockInput"
            class="v11-guard-input"
            :type="hasGuardPin ? 'password' : 'text'"
            inputmode="numeric"
            autocomplete="off"
            :placeholder="hasGuardPin ? '输入 4 位口令' : '输入乘积结果'"
          />
          <button type="submit" class="v11-guard-submit-btn">
            临时延长 15 分钟
          </button>
        </div>
        <p v-if="guardUnlockError" class="v11-guard-error" role="alert">
          {{ guardUnlockError }}
        </p>
      </form>
    </div>
  </div>

  <div
    v-if="toastState.visible && toastState.message"
    :class="[
      'star-toast',
      {
        'is-success': toastState.tone === 'success',
        'is-error': toastState.tone === 'error',
      },
    ]"
    role="status"
    aria-live="polite"
  >
    {{ toastState.message }}
  </div>
</template>

<style>
.child-focus-toggle-btn.active {
  background: var(--mp-pill-mint-bg, #dff7ec);
  border-color: var(--mp-pill-mint-border, rgba(4, 120, 87, 0.36));
  color: var(--mp-pill-mint-ink, #065f46);
}

body.eye-care .child-focus-toggle-btn.active {
  background: var(--mp-pill-mint-bg, #dbe6d0);
  border-color: var(--mp-pill-mint-border, rgba(30, 77, 43, 0.36));
  color: var(--mp-pill-mint-ink, #1e4d2b);
}

@media (max-width: 599px) {
  .topbar {
    flex-wrap: wrap;
    row-gap: 8px;
    height: auto;
    min-height: 54px;
    padding-top: 8px;
    padding-bottom: 8px;
  }

  .topbar-left {
    flex: 1 1 auto;
    min-width: 0;
  }

  .topbar-right {
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 6px;
  }

  .child-focus-toggle-btn {
    padding: 0 8px;
    font-size: 0.76rem;
    min-width: 48px;
  }
}

@media (max-width: 430px) {
  .topbar-right {
    width: 100%;
    justify-content: flex-start;
  }

  .child-focus-toggle-btn {
    padding: 0 7px;
    gap: 2px;
    font-size: 0.74rem;
  }

  .child-focus-toggle-label {
    font-size: 0.74rem;
  }
}
</style>
