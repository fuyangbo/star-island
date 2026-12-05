const metaEnv = (
  import.meta as ImportMeta & {
    env?: Record<string, string | undefined>;
  }
).env;

export const API_BASE = (metaEnv?.VITE_API_BASE || '/api').replace(/\/+$/, '');

let inMemoryCsrfToken = '';

export function getCsrfToken(): string {
  return inMemoryCsrfToken;
}

export function setCsrfToken(token: string): void {
  inMemoryCsrfToken = token;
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

export async function request<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase();
  const headers = new Headers(init.headers);
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (
    !['GET', 'HEAD', 'OPTIONS'].includes(method) &&
    inMemoryCsrfToken &&
    !headers.has('X-CSRF-Token')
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
    throw new Error(
      body && typeof body === 'object' && 'message' in body
        ? String(body.message)
        : '服务暂时不可用，请稍后重试',
    );
  }
  return response.status === 204
    ? (undefined as T)
    : (response.json() as Promise<T>);
}
