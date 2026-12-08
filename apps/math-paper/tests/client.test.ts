import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildApiUrl,
  getCsrfToken,
  request,
  setCsrfToken,
} from '../src/api/client';

describe('math-paper API client', () => {
  afterEach(() => {
    setCsrfToken('');
    vi.restoreAllMocks();
  });

  it('normalizes relative and /api prefixed paths cleanly without duplicating /api', () => {
    expect(buildApiUrl('/math/papers', '/api')).toBe('/api/math/papers');
    expect(buildApiUrl('math/papers', '/api/')).toBe('/api/math/papers');
    expect(buildApiUrl('/api/math/papers', '/api')).toBe('/api/math/papers');
    expect(buildApiUrl('', '/api')).toBe('/api');
  });

  it('attaches X-CSRF-Token on mutating requests and omits it on GET', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    setCsrfToken('csrf-abc');
    expect(getCsrfToken()).toBe('csrf-abc');

    await request('/math/papers');
    const getHeaders = new Headers(fetchMock.mock.calls[0]?.[1]?.headers);
    expect(getHeaders.get('X-CSRF-Token')).toBeNull();

    await request('/children', {
      method: 'POST',
      body: JSON.stringify({ nickname: '小米', grade: 4 }),
    });
    const postHeaders = new Headers(fetchMock.mock.calls[1]?.[1]?.headers);
    expect(postHeaders.get('X-CSRF-Token')).toBe('csrf-abc');
    expect(postHeaders.get('Content-Type')).toBe('application/json');
  });

  it('clears CSRF token and throws login error on 401', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ message: 'unauthorized' }), { status: 401 })),
    );
    setCsrfToken('stale-csrf');
    await expect(request('/auth/me')).rejects.toThrow('请先登录');
    expect(getCsrfToken()).toBe('');
  });
});
