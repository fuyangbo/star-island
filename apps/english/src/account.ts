import { computed, ref } from 'vue';
import { apiUrl } from './paths';
import { wipeAllLocalVocabStorage } from './vocabBox';
import { clearScreenGuardStorage } from '../../../packages/shared/src/screenGuard.ts';
import { clearCrossAppCheckinStorage } from '../../../packages/shared/src/crossAppCheckin.ts';

export const ACTIVE_CHILD_KEY = 'star-os:active-child';
export const CACHED_SESSION_KEY = 'star-os:cached-session';
export const DIRTY_SYNC_KEY = 'star-os:dirty-sync';
export const PORTAL_STORAGE_KEY = 'star-island:v1';

export interface Member {
  userId: string;
  email: string;
  nickname: string;
  role: 'owner' | 'parent';
  createdAt: string;
}

export interface Family {
  id: string;
  name: string;
  role: 'owner' | 'parent';
  members: Member[];
}

export interface UnifiedChild {
  id: string;
  familyId: string;
  nickname: string;
  grade: number;
  textbookVersion: string | null;
  englishProfile: Record<string, unknown>;
  englishTasks: unknown[];
}

export interface Child {
  id: string;
  familyId: string;
  name: string;
  nickname: string;
  grade: number;
}

export interface AuthUser {
  id: string;
  email: string;
  nickname: string;
  role: string;
}

export interface UnifiedStarsBySubject {
  math: number;
  chinese: number;
  english: number;
  mathReview: number;
}

export interface UnifiedStarsSummary {
  childId: string;
  total: number;
  bySubject: UnifiedStarsBySubject;
}

interface Identity {
  authenticated: boolean;
  user: AuthUser | null;
  families: Family[];
  children: UnifiedChild[];
  csrfToken: string;
}

export class RequestError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

const identity = ref<Identity>({
  authenticated: false,
  user: null,
  families: [],
  children: [],
  csrfToken: ''
});
const family = ref<Family | null>(null);
const child = ref<Child | null>(null);
const ready = ref(false);
const loading = ref(false);
const serviceError = ref('');

let selection = 0;
let initialization: Promise<void> | undefined;
let csrfRefreshPromise: Promise<boolean> | null = null;

export function isCsrfErrorMessage(message?: string): boolean {
  if (typeof message !== 'string' || !message) return false;
  return /csrf|安全令牌/i.test(message);
}

export function redirectToPortalLogin() {
  if (typeof window === 'undefined' || !window.location?.replace) return;
  const next =
    (window.location.pathname ?? '') +
    (window.location.search ?? '') +
    (window.location.hash ?? '');
  window.location.replace('/?next=' + encodeURIComponent(next));
}

export function wipeSharedAuthCaches() {
  try {
    for (const key of [
      CACHED_SESSION_KEY,
      PORTAL_STORAGE_KEY,
      DIRTY_SYNC_KEY,
      ACTIVE_CHILD_KEY
    ]) {
      localStorage.removeItem(key);
    }
    wipeAllLocalVocabStorage(localStorage);
    const localKeys = new Set<string>(Object.keys(localStorage));
    if (typeof localStorage.length === 'number' && typeof localStorage.key === 'function') {
      for (let i = 0; i < localStorage.length; i += 1) {
        const k = localStorage.key(i);
        if (k) localKeys.add(k);
      }
    }
    for (const key of localKeys) {
      if (
        key.startsWith('star-os:mental-math:') ||
        key.startsWith('star-os:english-reading-quiz:') ||
        key.startsWith('star-os:english-writing-drafts:') ||
        key.startsWith('star-os:english-word-forms:') ||
        key.startsWith('star-os:english-listening-mock:') ||
        key.startsWith('star-english:') ||
        key.startsWith('star-os:recent-activities:') ||
        key === 'star-os:focus-timer' ||
        key.startsWith('star-os:focus-timer:')
      ) {
        localStorage.removeItem(key);
      }
    }
    clearScreenGuardStorage(localStorage);
    clearCrossAppCheckinStorage(localStorage);
  } catch {
    // 忽略隐私模式或存储异常
  }
  try {
    for (const key of Object.keys(sessionStorage)) {
      if (
        key.startsWith('island-words-draft:') ||
        key === 'star-os:mp-pending-print'
      ) {
        sessionStorage.removeItem(key);
      }
    }
  } catch {
    // 忽略 sessionStorage 异常
  }
}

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

function clearAuthIdentity() {
  identity.value = {
    authenticated: false,
    user: null,
    families: [],
    children: [],
    csrfToken: ''
  };
  child.value = null;
  family.value = null;
}

async function refreshCsrfIdentity(): Promise<boolean> {
  if (csrfRefreshPromise) {
    return csrfRefreshPromise;
  }
  csrfRefreshPromise = (async () => {
    const response = await fetch(apiUrl('/auth/me'), {
      method: 'GET',
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        'X-Island-Request': '1'
      }
    });
    if (response.status === 401) {
      clearAuthIdentity();
      redirectToPortalLogin();
      throw new RequestError(401, '登录状态已过期，正在前往统一登录页…');
    }
    if (!response.ok) {
      return false;
    }
    const value = (await response.json().catch(() => null)) as Identity | null;
    if (!value || !value.authenticated || !value.user) {
      clearAuthIdentity();
      redirectToPortalLogin();
      throw new RequestError(401, '登录状态已过期，正在前往统一登录页…');
    }
    identity.value = value;
    const currentChildExists =
      child.value && value.children.some((entry) => entry.id === child.value?.id);
    if (!currentChildExists) {
      const preferredChildId = readActiveChildPref();
      const chosen =
        value.children.find((entry) => entry.id === preferredChildId) ??
        value.children[0] ??
        null;
      applySelectedChild(chosen);
    }
    return Boolean(value.csrfToken);
  })().finally(() => {
    csrfRefreshPromise = null;
  });

  return csrfRefreshPromise;
}

async function requestApi<T>(
  path: string,
  method = 'GET',
  payload?: unknown,
  retried = false
): Promise<T> {
  const upperMethod = method.toUpperCase();
  const isMutating = !['GET', 'HEAD', 'OPTIONS'].includes(upperMethod);
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Island-Request': '1'
  };
  let body: string | undefined;
  if (payload !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(payload);
  }
  if (isMutating && identity.value.csrfToken) {
    headers['X-CSRF-Token'] = identity.value.csrfToken;
  }

  const response = await fetch(apiUrl(path), {
    method: upperMethod,
    credentials: 'same-origin',
    headers,
    body
  });

  if (response.status === 401) {
    clearAuthIdentity();
    redirectToPortalLogin();
    throw new RequestError(401, '登录状态已过期，正在前往统一登录页…');
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const result = (await response.json().catch(() => ({
    message: '服务暂时不可用，请稍后重试。'
  }))) as { message?: string };

  if (
    response.status === 403 &&
    isMutating &&
    !retried &&
    path !== '/auth/me' &&
    isCsrfErrorMessage(result.message)
  ) {
    const refreshed = await refreshCsrfIdentity();
    if (refreshed && identity.value.csrfToken) {
      return requestApi<T>(path, method, payload, true);
    }
  }

  if (!response.ok) {
    throw new RequestError(response.status, result.message ?? '请求未能完成。');
  }
  return result as T;
}

export async function api<T>(path: string, method = 'GET', payload?: unknown): Promise<T> {
  return requestApi<T>(path, method, payload, false);
}

/**
 * 拉取全科统一星星账本（数学思维 / 语文精读 / 英语学习 / 错题复习）。
 * 离线或接口暂不可用时返回 null，由调用方平滑回退到英语星。
 */
export async function fetchUnifiedStars(childId: string): Promise<UnifiedStarsSummary | null> {
  if (!childId) return null;
  try {
    const data = await api<UnifiedStarsSummary>(
      '/portal/children/' + encodeURIComponent(childId) + '/stars'
    );
    if (
      !data ||
      typeof data.total !== 'number' ||
      !Number.isFinite(data.total) ||
      !data.bySubject ||
      typeof data.bySubject !== 'object'
    ) {
      return null;
    }
    const toSafeInt = (value: unknown) =>
      typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0;
    return {
      childId: typeof data.childId === 'string' && data.childId ? data.childId : childId,
      total: toSafeInt(data.total),
      bySubject: {
        math: toSafeInt(data.bySubject.math),
        chinese: toSafeInt(data.bySubject.chinese),
        english: toSafeInt(data.bySubject.english),
        mathReview: toSafeInt(data.bySubject.mathReview)
      }
    };
  } catch {
    return null;
  }
}

function applySelectedChild(chosen: UnifiedChild | null) {
  if (!chosen) {
    child.value = null;
    family.value = identity.value.families[0] ?? null;
    return;
  }
  child.value = {
    id: chosen.id,
    familyId: chosen.familyId,
    name: chosen.nickname,
    nickname: chosen.nickname,
    grade: chosen.grade
  };
  family.value =
    identity.value.families.find((f) => f.id === chosen.familyId) ??
    identity.value.families[0] ??
    null;
  writeActiveChildPref(chosen.id);
}

function selectChild(id: string) {
  const chosen = identity.value.children.find((entry) => entry.id === id) ?? null;
  if (chosen) {
    applySelectedChild(chosen);
  }
}

async function refresh() {
  const version = ++selection;
  loading.value = true;
  serviceError.value = '';
  try {
    const value = await api<Identity>('/auth/me');
    if (version !== selection) return;
    if (!value.authenticated || !value.user) {
      clearAuthIdentity();
      redirectToPortalLogin();
      return;
    }

    identity.value = value;
    const preferredChildId = readActiveChildPref();
    const chosen =
      value.children.find((entry) => entry.id === preferredChildId) ??
      value.children[0] ??
      null;
    applySelectedChild(chosen);
    ready.value = true;
  } catch (error) {
    if (version === selection) {
      serviceError.value = error instanceof Error ? error.message : '登录服务暂时不可用。';
      ready.value = true;
    }
    throw error;
  } finally {
    if (version === selection) {
      loading.value = false;
    }
  }
}

async function initialize() {
  initialization ??= refresh().catch(() => {
    // 错误会体现在 serviceError 或 401 自动重定向到统一登录页
  });
  await initialization;
}

async function logout() {
  try {
    await api('/auth/logout', 'POST');
  } catch {
    // 忽略退出异常，依然执行彻底清理并跳转统一登录页
  } finally {
    ++selection;
    clearAuthIdentity();
    wipeSharedAuthCaches();
    if (typeof window !== 'undefined' && window.location?.replace) {
      window.location.replace('/');
    }
  }
}

export const account = {
  identity,
  family,
  child,
  children: computed(() => identity.value.children),
  ready,
  loading,
  serviceError,
  authenticated: computed(() => identity.value.authenticated),
  parent: computed(() => identity.value.authenticated),
  owner: computed(() => family.value?.role === 'owner'),
  initialize,
  refresh,
  selectChild,
  logout
};
