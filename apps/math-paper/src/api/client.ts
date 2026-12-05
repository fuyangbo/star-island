export const API_BASE = (
  (import.meta.env?.VITE_API_BASE as string | undefined) || '/api'
).replace(/\/+$/, '');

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

export function rewriteExportJson(
  raw: string,
  apiBase: string = API_BASE,
): string {
  const cleanBase = (apiBase || '/api').replace(/\/+$/, '');
  if (cleanBase === '/api') return raw;
  return raw.replaceAll('"/api/papers/', `"${cleanBase}/papers/`);
}

export async function request<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const response = await fetch(apiUrl(path), {
    ...init,
    credentials: 'same-origin',
    headers,
  });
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
