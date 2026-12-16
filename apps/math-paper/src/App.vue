<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import {
  applyEyeCareClass,
  markManualEyeCareOverride,
  readSharedEyeCare,
  resolveAutoEyeCare,
  subscribeEyeCareSync,
  writeSharedEyeCare,
} from '../../../packages/shared/src/eyeCare';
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
const auth = useAuth();
const { unifiedStars, starsLoading, refreshUnifiedStars } = useUnifiedStars();

const loginPage = computed(() => route.path === '/login');
const isChildFocusMode = computed(
  () => route.path === '/reviews/today' && route.query.mode === 'child',
);

const eyeCare = ref(readSharedEyeCare(EYE_CARE_FALLBACK_KEYS) === true);
applyEyeCareClass(eyeCare.value);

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
let unsubscribeEyeCare: (() => void) | undefined;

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
    scheduleCrossPageSync();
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

onMounted(() => {
  unsubscribeEyeCare = subscribeEyeCareSync(
    (enabled) => applyAndTrackEyeCare(enabled, false),
    EYE_CARE_FALLBACK_KEYS,
  );
  checkAutoEyeCareSchedule();
  if (typeof window !== 'undefined') {
    eyeCareScheduleTimer = setInterval(checkAutoEyeCareSchedule, 60_000);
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
  }
});

onBeforeUnmount(() => {
  clearTimeout(crossPageSyncTimer);
  if (eyeCareScheduleTimer) clearInterval(eyeCareScheduleTimer);
  unsubscribeEyeCare?.();
  if (typeof window !== 'undefined') {
    window.removeEventListener('pageshow', handlePageShow);
    window.removeEventListener('storage', handleStorageChange);
    window.removeEventListener('keydown', handleGlobalKeyDown);
  }
  if (typeof document !== 'undefined') {
    document.removeEventListener('pointerdown', handleGlobalPointerDown);
  }
});

const links = [
  { path: '/', label: '首页' },
  { path: '/mistakes', label: '错题库' },
  { path: '/reviews/today', label: '复习' },
  { path: '/print', label: '打印' },
  { path: '/settings', label: '设置' },
];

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
        <RouterLink v-for="link in links" :key="link.path" :to="link.path">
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
      <RouterLink v-for="link in links" :key="link.path" :to="link.path">
        {{ link.label }}
      </RouterLink>
    </nav>
    <ConfirmDialog />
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
  </div>
</template>
