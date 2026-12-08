import type { AuthMeResponse } from '@math/shared';

const metaEnv = (
  import.meta as ImportMeta & {
    env?: Record<string, string | undefined>;
  }
).env;

export const API_BASE = (metaEnv?.VITE_API_BASE || '/api').replace(/\/+$/, '');

let inMemoryCsrfToken = '';
let csrfRefreshPromise: Promise<boolean> | null = null;

export function getCsrfToken(): string {
  return inMemoryCsrfToken;
}

export function setCsrfToken(token: string): void {
  inMemoryCsrfToken = token;
}

export function isCsrfErrorMessage(message?: string): boolean {
  if (typeof message !== 'string' || !message) return false;
  return /csrf|安全令牌/i.test(message);
}

function isAuthMePath(path: string): boolean {
  const normalized = (path.split('?')[0] ?? path).trim();
  return normalized === '/auth/me' || normalized === '/api/auth/me';
}

export function redirectToPortalLogin(nextOverride?: string): void {
  if (typeof window === 'undefined') return;
  const next =
    nextOverride ??
    window.location.pathname + window.location.search + window.location.hash;
  window.location.replace('/?next=' + encodeURIComponent(next));
}

export function buildApiUrl(path: string, apiBase: string = API_BASE): string {
  const cleanBase = (apiBase || '/api').replace(/\/+$/, '');
  const trimmed = path.trim();
  if (!trimmed) return cleanBase;
  if (trimmed === cleanBase || trimmed.startsWith(cleanBase + '/')) {
    return trimmed;
  }
  if (trimmed.startsWith('/api/')) {
    return cleanBase + trimmed.slice(4);
  }
  return cleanBase + (trimmed.startsWith('/') ? trimmed : '/' + trimmed);
}

export function apiUrl(path: string): string {
  return buildApiUrl(path, API_BASE);
}

async function refreshCsrfToken(): Promise<boolean> {
  if (csrfRefreshPromise) {
    return csrfRefreshPromise;
  }

  csrfRefreshPromise = (async () => {
    const response = await fetch(apiUrl('/auth/me'), {
      method: 'GET',
      credentials: 'same-origin',
      headers: { Accept: 'application/json' },
    });

    if (response.status === 401) {
      inMemoryCsrfToken = '';
      redirectToPortalLogin();
      throw new Error('请先登录');
    }

    if (!response.ok) {
      return false;
    }

    const data = (await response.json().catch(() => null)) as
      | AuthMeResponse
      | null;
    if (!data || !data.authenticated) {
      inMemoryCsrfToken = '';
      redirectToPortalLogin();
      throw new Error('请先登录');
    }

    setCsrfToken(data.csrfToken);
    return Boolean(data.csrfToken);
  })().finally(() => {
    csrfRefreshPromise = null;
  });

  return csrfRefreshPromise;
}

async function requestWithRetry<T>(
  path: string,
  init: RequestInit,
  retried: boolean,
): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase();
  const isMutating = !['GET', 'HEAD', 'OPTIONS'].includes(method);
  const headers = new Headers(init.headers);
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (
    isMutating &&
    inMemoryCsrfToken &&
    (retried || !headers.has('X-CSRF-Token'))
  ) {
    headers.set('X-CSRF-Token', inMemoryCsrfToken);
  }

  const response = await fetch(apiUrl(path), {
    ...init,
    method,
    credentials: 'same-origin',
    headers,
  });

  if (response.status === 401) {
    inMemoryCsrfToken = '';
    redirectToPortalLogin();
    throw new Error('请先登录');
  }

  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    const serverMessage =
      body && typeof body === 'object' && 'message' in body
        ? String(body.message)
        : '';

    if (
      response.status === 403 &&
      !retried &&
      isMutating &&
      !isAuthMePath(path) &&
      isCsrfErrorMessage(serverMessage)
    ) {
      const refreshed = await refreshCsrfToken();
      if (refreshed && inMemoryCsrfToken) {
        return requestWithRetry<T>(path, init, true);
      }
    }

    throw new Error(serverMessage || '服务暂时不可用，请稍后重试');
  }

  return response.status === 204
    ? (undefined as T)
    : (response.json() as Promise<T>);
}

export async function request<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  return requestWithRetry<T>(path, init, false);
}
