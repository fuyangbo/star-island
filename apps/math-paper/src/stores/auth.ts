import { defineStore } from 'pinia';
import { computed, ref, watch } from 'vue';
import type {
  AuthMeResponse,
  AuthUser,
  FamilyView,
  UnifiedChild,
} from '@math/shared';
import { clearCrossAppCheckinStorage } from '../../../../packages/shared/src/crossAppCheckin';
import { clearScreenGuardStorage } from '../../../../packages/shared/src/screenGuard';
import { request, setCsrfToken } from '../api/client';
import { resetUnifiedStars } from '../composables/useUnifiedStars';

export const ACTIVE_CHILD_KEY = 'star-os:active-child';
export const CACHED_SESSION_KEY = 'star-os:cached-session';
export const DIRTY_SYNC_KEY = 'star-os:dirty-sync';
export const PORTAL_STORAGE_KEY = 'star-island:v1';

function readActiveChildPref(): string {
  try {
    return localStorage.getItem(ACTIVE_CHILD_KEY) ?? '';
  } catch {
    return '';
  }
}

function writeActiveChildPref(childId: string) {
  try {
    if (childId) {
      localStorage.setItem(ACTIVE_CHILD_KEY, childId);
    }
  } catch {
    // 忽略存储异常
  }
}

export function wipeSharedAuthCaches() {
  for (const key of [
    CACHED_SESSION_KEY,
    PORTAL_STORAGE_KEY,
    DIRTY_SYNC_KEY,
    ACTIVE_CHILD_KEY,
  ]) {
    try {
      localStorage.removeItem(key);
    } catch {
      // 忽略存储异常
    }
  }
  try {
    const localKeys = new Set<string>(Object.keys(localStorage));
    if (
      typeof localStorage.length === 'number' &&
      typeof localStorage.key === 'function'
    ) {
      for (let i = 0; i < localStorage.length; i += 1) {
        const k = localStorage.key(i);
        if (k) localKeys.add(k);
      }
    }
    for (const key of localKeys) {
      if (
        key.startsWith('star-os:english-vocab:') ||
        key.startsWith('star-os:english-vocab-dirty:') ||
        key.startsWith('star-os:english-reading-quiz:') ||
        key.startsWith('star-os:english-writing-drafts:') ||
        key.startsWith('star-os:english-word-forms:') ||
        key.startsWith('star-os:english-listening-mock:') ||
        key.startsWith('star-english:') ||
        key.startsWith('star-os:recent-activities:') ||
        key.startsWith('star-os:mental-math:') ||
        key === 'star-os:focus-timer' ||
        key.startsWith('star-os:focus-timer:')
      ) {
        localStorage.removeItem(key);
      }
    }
  } catch {
    // 忽略存储异常
  }
  try {
    const store = typeof localStorage !== 'undefined' ? localStorage : null;
    clearScreenGuardStorage(store);
    clearCrossAppCheckinStorage(store);
  } catch {
    // 忽略护眼时长限额与跨端打卡缓存清理异常
  }
  try {
    const sessionKeys = new Set<string>(Object.keys(sessionStorage));
    if (
      typeof sessionStorage.length === 'number' &&
      typeof sessionStorage.key === 'function'
    ) {
      for (let i = 0; i < sessionStorage.length; i += 1) {
        const k = sessionStorage.key(i);
        if (k) sessionKeys.add(k);
      }
    }
    for (const key of sessionKeys) {
      if (
        key.startsWith('math-child-') ||
        key === 'star-os:mp-pending-print'
      ) {
        sessionStorage.removeItem(key);
      }
    }
  } catch {
    // 忽略 sessionStorage 异常
  }
}

export const useAuth = defineStore('auth', () => {
  const user = ref<AuthUser | null>(null);
  const families = ref<FamilyView[]>([]);
  const children = ref<UnifiedChild[]>([]);
  const selectedId = ref('');
  const loaded = ref(false);

  const isFamilyOwner = computed(() => {
    const activeChild = children.value.find((c) => c.id === selectedId.value);
    const activeFamily = activeChild
      ? families.value.find((f) => f.id === activeChild.familyId)
      : families.value[0];
    return activeFamily?.role === 'owner';
  });

  watch(selectedId, (id) => {
    if (id && children.value.some((c) => c.id === id)) {
      writeActiveChildPref(id);
    }
  });

  function syncSelectedChild(list: UnifiedChild[]) {
    const stored = readActiveChildPref();
    if (stored && list.some((c) => c.id === stored)) {
      selectedId.value = stored;
    } else if (!list.some((c) => c.id === selectedId.value)) {
      selectedId.value = list[0]?.id ?? '';
    }
    if (selectedId.value) {
      writeActiveChildPref(selectedId.value);
    }
  }

  async function load(): Promise<boolean> {
    const me = await request<AuthMeResponse>('/auth/me');
    if (!me.authenticated) {
      setCsrfToken('');
      user.value = null;
      families.value = [];
      children.value = [];
      selectedId.value = '';
      loaded.value = true;
      return false;
    }

    setCsrfToken(me.csrfToken);
    user.value = me.user;
    families.value = me.families;
    children.value = me.children;
    syncSelectedChild(me.children);
    loaded.value = true;
    return true;
  }

  async function logout() {
    try {
      await request('/auth/logout', { method: 'POST' });
    } catch {
      // 忽略网络异常，依然执行彻底清缓存并回到前置登录页
    } finally {
      setCsrfToken('');
      wipeSharedAuthCaches();
      resetUnifiedStars();
      user.value = null;
      families.value = [];
      children.value = [];
      selectedId.value = '';
      loaded.value = false;
      if (typeof window !== 'undefined') {
        window.location.replace('/');
      }
    }
  }

  async function loadChildren() {
    children.value = (
      await request<{ children: UnifiedChild[] }>('/children')
    ).children;
    syncSelectedChild(children.value);
  }

  return {
    user,
    families,
    children,
    selectedId,
    loaded,
    isFamilyOwner,
    load,
    logout,
    loadChildren,
  };
});
