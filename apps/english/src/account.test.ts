import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { account, api, fetchUnifiedStars, isCsrfErrorMessage, RequestError } from './account';

const makeJsonResponse = (status: number, body: unknown): Response =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body
  }) as unknown as Response;

function seedAuthenticated(csrfToken = 'old-csrf-token') {
  account.identity.value = {
    authenticated: true,
    user: {
      id: 'user-1',
      email: 'parent@example.test',
      nickname: '妈妈',
      role: 'parent'
    },
    families: [
      {
        id: 'fam-1',
        name: '星星家',
        role: 'owner',
        members: []
      }
    ],
    children: [
      {
        id: 'c1',
        familyId: 'fam-1',
        nickname: '小米',
        grade: 4,
        textbookVersion: null,
        englishProfile: {},
        englishTasks: []
      }
    ],
    csrfToken
  };
  account.child.value = {
    id: 'c1',
    familyId: 'fam-1',
    name: '小米',
    nickname: '小米',
    grade: 4
  };
}

describe('account.ts 403 CSRF auto-refresh and retry', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    seedAuthenticated('stale-csrf-token');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    globalThis.fetch = originalFetch;
  });

  it('recognizes CSRF error messages without misclassifying access-denied 403s', () => {
    expect(isCsrfErrorMessage('安全令牌无效，请刷新页面后重试')).toBe(true);
    expect(isCsrfErrorMessage('Invalid CSRF token')).toBe(true);
    expect(isCsrfErrorMessage('请求来源无效，请从应用页面操作')).toBe(false);
    expect(isCsrfErrorMessage('无权访问该孩子档案')).toBe(false);
    expect(isCsrfErrorMessage('')).toBe(false);
  });

  it('refreshes csrfToken via /api/auth/me on 403 CSRF failure and retries the write request once', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        makeJsonResponse(403, { message: '安全令牌无效，请刷新页面后重试' })
      )
      .mockResolvedValueOnce(
        makeJsonResponse(200, {
          authenticated: true,
          user: account.identity.value.user,
          families: account.identity.value.families,
          children: account.identity.value.children,
          csrfToken: 'fresh-csrf-token'
        })
      )
      .mockResolvedValueOnce(
        makeJsonResponse(200, {
          vocabBox: [{ id: 'vb-apple', en: 'apple', zh: '苹果', addedAt: '2026-12-08' }]
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    const res = await api<{ vocabBox: { id: string }[] }>(
      '/english/children/c1/vocab',
      'PUT',
      { items: [{ id: 'vb-apple', en: 'apple', zh: '苹果', addedAt: '2026-12-08' }] }
    );

    expect(res.vocabBox).toHaveLength(1);
    expect(account.identity.value.csrfToken).toBe('fresh-csrf-token');
    expect(fetchMock).toHaveBeenCalledTimes(3);

    const [url1, init1] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url1).toBe('/api/english/children/c1/vocab');
    expect(init1.method).toBe('PUT');
    expect((init1.headers as Record<string, string>)['X-CSRF-Token']).toBe('stale-csrf-token');

    const [url2, init2] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(url2).toBe('/api/auth/me');
    expect(init2.method).toBe('GET');

    const [url3, init3] = fetchMock.mock.calls[2] as [string, RequestInit];
    expect(url3).toBe('/api/english/children/c1/vocab');
    expect(init3.method).toBe('PUT');
    expect((init3.headers as Record<string, string>)['X-CSRF-Token']).toBe('fresh-csrf-token');
  });

  it('stops after retrying once when the second attempt also fails with 403 CSRF', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        makeJsonResponse(403, { message: '安全令牌无效，请刷新页面后重试' })
      )
      .mockResolvedValueOnce(
        makeJsonResponse(200, {
          authenticated: true,
          user: account.identity.value.user,
          families: account.identity.value.families,
          children: account.identity.value.children,
          csrfToken: 'fresh-csrf-token'
        })
      )
      .mockResolvedValueOnce(
        makeJsonResponse(403, { message: '安全令牌无效，请刷新页面后重试' })
      );
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      api('/english/children/c1/vocab', 'PUT', { items: [] })
    ).rejects.toMatchObject({
      status: 403,
      message: '安全令牌无效，请刷新页面后重试'
    });

    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('does not refresh /auth/me on non-CSRF 403 errors or GET requests', async () => {
    const fetchNonCsrf = vi
      .fn()
      .mockResolvedValueOnce(makeJsonResponse(403, { message: '无权访问该孩子档案' }));
    vi.stubGlobal('fetch', fetchNonCsrf);

    await expect(
      api('/english/children/c1/vocab', 'PUT', { items: [] })
    ).rejects.toBeInstanceOf(RequestError);
    expect(fetchNonCsrf).toHaveBeenCalledTimes(1);

    const fetchGet403 = vi
      .fn()
      .mockResolvedValueOnce(makeJsonResponse(403, { message: '安全令牌无效，请刷新页面后重试' }));
    vi.stubGlobal('fetch', fetchGet403);

    await expect(api('/english/children/c1/state', 'GET')).rejects.toMatchObject({ status: 403 });
    expect(fetchGet403).toHaveBeenCalledTimes(1);
  });

  it('clears auth identity and throws 401 when /auth/me refresh reports unauthenticated', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        makeJsonResponse(403, { message: '安全令牌无效，请刷新页面后重试' })
      )
      .mockResolvedValueOnce(
        makeJsonResponse(200, {
          authenticated: false,
          user: null,
          families: [],
          children: [],
          csrfToken: ''
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      api('/english/children/c1/vocab', 'PUT', { items: [] })
    ).rejects.toMatchObject({ status: 401 });

    expect(account.authenticated.value).toBe(false);
    expect(account.child.value).toBeNull();
    expect(account.identity.value.csrfToken).toBe('');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('wipes local english vocab caches and dirty markers on logout', async () => {
    const localMap = new Map<string, string>([
      ['star-os:cached-session', '{"userId":"u1"}'],
      ['star-os:english-vocab:c1', '[{"id":"vb-1","en":"hi","zh":"你好","addedAt":"2026-12-08"}]'],
      ['star-os:english-vocab-dirty:c1', '1'],
      ['star-os:eye-care', '1']
    ]);
    vi.stubGlobal('localStorage', {
      get length() {
        return localMap.size;
      },
      key: (i: number) => [...localMap.keys()][i] ?? null,
      getItem: (k: string) => localMap.get(k) ?? null,
      setItem: (k: string, v: string) => localMap.set(k, v),
      removeItem: (k: string) => localMap.delete(k)
    });
    vi.stubGlobal('sessionStorage', {
      get length() {
        return 0;
      },
      key: () => null,
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {}
    });

    const { wipeSharedAuthCaches } = await import('./account');
    wipeSharedAuthCaches();

    expect(localMap.has('star-os:cached-session')).toBe(false);
    expect(localMap.has('star-os:english-vocab:c1')).toBe(false);
    expect(localMap.has('star-os:english-vocab-dirty:c1')).toBe(false);
    expect(localMap.get('star-os:eye-care')).toBe('1');
  });

  it('fetchUnifiedStars calls /api/portal/children/:childId/stars and normalizes breakdown', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      makeJsonResponse(200, {
        childId: 'c1',
        total: 85,
        bySubject: {
          math: 30,
          chinese: 15,
          english: 30,
          mathReview: 10
        }
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    const summary = await fetchUnifiedStars('c1');
    expect(summary).toEqual({
      childId: 'c1',
      total: 85,
      bySubject: {
        math: 30,
        chinese: 15,
        english: 30,
        mathReview: 10
      }
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/portal/children/c1/stars');
    expect(init.method).toBe('GET');
  });

  it('fetchUnifiedStars returns null gracefully on offline/error/empty childId for 英语星 fallback', async () => {
    const fetchFail = vi.fn().mockRejectedValueOnce(new TypeError('Failed to fetch'));
    vi.stubGlobal('fetch', fetchFail);
    expect(await fetchUnifiedStars('c1')).toBeNull();

    const fetch500 = vi
      .fn()
      .mockResolvedValueOnce(makeJsonResponse(500, { message: '服务暂不可用' }));
    vi.stubGlobal('fetch', fetch500);
    expect(await fetchUnifiedStars('c1')).toBeNull();

    const fetchEmpty = vi.fn();
    vi.stubGlobal('fetch', fetchEmpty);
    expect(await fetchUnifiedStars('')).toBeNull();
    expect(fetchEmpty).not.toHaveBeenCalled();
  });
});
