import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildApiUrl,
  getCsrfToken,
  isCsrfErrorMessage,
  request,
  setCsrfToken,
} from '../src/api/client';

describe('math-paper API client', () => {
  afterEach(() => {
    setCsrfToken('');
    vi.unstubAllGlobals();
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
      vi.fn(async () =>
        new Response(JSON.stringify({ message: 'unauthorized' }), {
          status: 401,
        }),
      ),
    );
    setCsrfToken('stale-csrf');
    await expect(request('/auth/me')).rejects.toThrow('请先登录');
    expect(getCsrfToken()).toBe('');
  });

  it('refreshes CSRF token via /api/auth/me and retries once on 403 CSRF error', async () => {
    expect(isCsrfErrorMessage('安全令牌无效，请刷新页面后重试')).toBe(true);
    expect(isCsrfErrorMessage('CSRF token invalid')).toBe(true);

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ message: '安全令牌无效，请刷新页面后重试' }),
          {
            status: 403,
            headers: { 'Content-Type': 'application/json' },
          },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            authenticated: true,
            csrfToken: 'fresh-csrf-token',
            user: { id: 'u1', email: 'dad@example.com', nickname: '爸爸' },
            families: [],
            children: [],
          }),
          {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ snoozedCount: 3 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );

    vi.stubGlobal('fetch', fetchMock);
    setCsrfToken('expired-csrf-token');

    const result = await request<{ snoozedCount: number }>(
      '/math/reviews/snooze',
      {
        method: 'POST',
        body: JSON.stringify({ childId: 'c1', days: 1 }),
      },
    );

    expect(result).toEqual({ snoozedCount: 3 });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[1]?.[0]).toBe('/api/auth/me');

    const firstPostHeaders = new Headers(fetchMock.mock.calls[0]?.[1]?.headers);
    const retryPostHeaders = new Headers(fetchMock.mock.calls[2]?.[1]?.headers);
    expect(firstPostHeaders.get('X-CSRF-Token')).toBe('expired-csrf-token');
    expect(retryPostHeaders.get('X-CSRF-Token')).toBe('fresh-csrf-token');
    expect(getCsrfToken()).toBe('fresh-csrf-token');
  });

  it('does not retry non-CSRF 403 errors and does not loop on repeated 403', async () => {
    const permissionFetch = vi.fn(async () =>
      new Response(JSON.stringify({ message: '仅家庭创建者可操作' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', permissionFetch);
    setCsrfToken('valid-csrf');

    await expect(
      request('/children/c1', { method: 'DELETE' }),
    ).rejects.toThrow('仅家庭创建者可操作');
    expect(permissionFetch).toHaveBeenCalledTimes(1);

    const repeatedCsrfFetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: '安全令牌无效' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            authenticated: true,
            csrfToken: 'fresh-token-2',
            user: { id: 'u1', email: 'dad@example.com', nickname: '爸爸' },
            families: [],
            children: [],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: '安全令牌无效' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    vi.stubGlobal('fetch', repeatedCsrfFetch);

    await expect(
      request('/math/reviews/snooze', {
        method: 'POST',
        body: JSON.stringify({ childId: 'c1', days: 1 }),
      }),
    ).rejects.toThrow('安全令牌无效');
    expect(repeatedCsrfFetch).toHaveBeenCalledTimes(3);
  });
});
