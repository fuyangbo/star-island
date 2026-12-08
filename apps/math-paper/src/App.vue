<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import {
  applyEyeCareClass,
  readSharedEyeCare,
  subscribeEyeCareSync,
  writeSharedEyeCare,
} from '../../../packages/shared/src/eyeCare';
import { redirectToPortalLogin } from './api/client';
import ConfirmDialog from './components/ConfirmDialog.vue';
import {
  ACTIVE_CHILD_KEY,
  CACHED_SESSION_KEY,
  useAuth,
} from './stores/auth';
import { toastState } from './utils/toast';

const EYE_CARE_FALLBACK_KEYS = [
  'math-eyecare',
  'star-os:eyecare',
  'crg-eyecare',
  'island-eyecare',
];

const route = useRoute();
const auth = useAuth();
const loginPage = computed(() => route.path === '/login');
const eyeCare = ref(readSharedEyeCare(EYE_CARE_FALLBACK_KEYS) === true);
applyEyeCareClass(eyeCare.value);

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
  applyAndTrackEyeCare(!eyeCare.value, true);
}

let crossPageSyncTimer: ReturnType<typeof setTimeout> | undefined;
let unsubscribeEyeCare: (() => void) | undefined;

async function syncCrossPageSession() {
  if (loginPage.value) return;
  try {
    const ok = await auth.load();
    if (!ok) {
      redirectToPortalLogin();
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

onMounted(() => {
  unsubscribeEyeCare = subscribeEyeCareSync(
    (enabled) => applyAndTrackEyeCare(enabled, false),
    EYE_CARE_FALLBACK_KEYS,
  );
  if (typeof window !== 'undefined') {
    window.addEventListener('pageshow', handlePageShow);
    window.addEventListener('storage', handleStorageChange);
  }
});

onBeforeUnmount(() => {
  clearTimeout(crossPageSyncTimer);
  unsubscribeEyeCare?.();
  if (typeof window !== 'undefined') {
    window.removeEventListener('pageshow', handlePageShow);
    window.removeEventListener('storage', handleStorageChange);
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
  <div :class="['app', { 'login-page': loginPage }]">
    <aside v-if="!loginPage" class="sidebar">
      <RouterLink to="/" class="brand">
        数学成长岛<span>陪孩子，把每一步弄懂。</span>
      </RouterLink>
      <nav aria-label="主要导航">
        <RouterLink v-for="link in links" :key="link.path" :to="link.path">
          {{ link.label }}
        </RouterLink>
      </nav>
      <a class="os-portal-back" href="/?tab=math">← 返回成长岛</a>
      <div class="side-note">每一次确认，<br />都是理解的开始。</div>
    </aside>
    <div class="workspace">
      <header v-if="!loginPage" class="topbar">
        <div class="topbar-left">
          <RouterLink to="/" class="mobile-brand">数学成长岛</RouterLink>
          <span class="pad-title">家长错题工作台</span>
        </div>
        <div class="topbar-right">
          <a class="os-top-pill" href="/?tab=math">← 返回成长岛</a>
          <button
            type="button"
            class="os-top-pill"
            :class="{ active: eyeCare }"
            :aria-pressed="eyeCare"
            @click="toggleEyeCare"
          >
            🌿 {{ eyeCare ? '护眼开' : '护眼' }}
          </button>
          <button type="button" class="text-button" @click="logout">
            退出登录
          </button>
        </div>
      </header>
      <main id="main">
        <RouterView />
      </main>
      <footer v-if="!loginPage" class="footnote">
        家庭学习版 · 统一单点登录 · AI 建议须由家长确认
      </footer>
    </div>
    <nav v-if="!loginPage" class="bottom-nav" aria-label="移动端导航">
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
