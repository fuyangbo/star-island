import { describe, expect, it, vi } from 'vitest';
import {
  ACTIVE_CHILD_KEY,
  CACHED_SESSION_KEY,
  DIRTY_SYNC_KEY,
  PORTAL_STORAGE_KEY,
  logoutAndWipe,
  readCachedSession,
  resolveBootMode,
  sanitizeNextPath,
  savePortalStateWithConflictFallback,
  setCsrfToken,
  shouldMergeLocalPortalState,
  writeCachedSession,
  type AuthMeFetchOutcome,
  type PortalCloudState
} from '../src/utils/authClient';

function createMemoryStorage(initial: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    map,
    get length() {
      return map.size;
    },
    key: (index: number) => [...map.keys()][index] ?? null,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    removeItem: (key: string) => {
      map.delete(key);
    }
  };
}

function samplePortalCloudState(overrides: Partial<PortalCloudState> = {}): PortalCloudState {
  return {
    currentGrade: 4,
    totalStars: 5,
    teacherRoundsCompleted: 1,
    completedLevels: {
      'bal-g4-1': { completedAt: '2026-12-04', attempts: 1, starsEarned: 2 }
    },
    chinese: {
      completedStoryIds: ['walking-tree'],
      storyNotes: { 'walking-tree': '小鹿很有爱心' },
      favoriteSentences: ['春天的校园'],
      readingDates: ['2026-12-04']
    },
    dailyPlayDates: ['2026-12-04'],
    preferences: {
      soundEnabled: true,
      eyeCareMode: false
    },
    ...overrides
  };
}

describe('authClient', () => {
  it('test_sanitizeNextPath_allows_submodules_and_blocks_open_redirects', () => {
    expect(sanitizeNextPath('/english/')).toBe('/english/');
    expect(sanitizeNextPath('/english')).toBe('/english');
    expect(sanitizeNextPath('/english/#/lesson/4a-u1')).toBe('/english/#/lesson/4a-u1');
    expect(sanitizeNextPath('/math-paper/')).toBe('/math-paper/');
    expect(sanitizeNextPath('/math-paper')).toBe('/math-paper');
    expect(sanitizeNextPath('/math-paper/mistakes')).toBe('/math-paper/mistakes');
    expect(sanitizeNextPath('/math-paper/#/reviews/today')).toBe('/math-paper/#/reviews/today');

    expect(sanitizeNextPath('//evil.example')).toBeNull();
    expect(sanitizeNextPath('https://evil.example')).toBeNull();
    expect(sanitizeNextPath('http://evil.example/english/')).toBeNull();
    expect(sanitizeNextPath('/\tevil.example')).toBeNull();
    expect(sanitizeNextPath('/english/\nevil')).toBeNull();
    expect(sanitizeNextPath('/english/\x00evil')).toBeNull();
    expect(sanitizeNextPath('/\\evil.example')).toBeNull();
    expect(sanitizeNextPath('/english/../')).toBeNull();
    expect(sanitizeNextPath('/english-evil/')).toBeNull();
    expect(sanitizeNextPath('javascript:alert(1)')).toBeNull();
    expect(sanitizeNextPath('/')).toBeNull();
    expect(sanitizeNextPath('')).toBeNull();
    expect(sanitizeNextPath(null)).toBeNull();
  });

  it('test_resolveBootMode_offline_fallback_and_logout_wipe', async () => {
    const cached = {
      userId: 'u1',
      nickname: '爸爸',
      activeChildId: 'c1',
      childName: '小米'
    };

    const guestOutcome: AuthMeFetchOutcome = {
      ok: true,
      status: 200,
      data: {
        authenticated: false,
        user: null,
        families: [],
        children: [],
        csrfToken: ''
      }
    };
    expect(resolveBootMode(guestOutcome, cached)).toBe('guest');
    expect(resolveBootMode(guestOutcome, null)).toBe('guest');

    const authedOutcome: AuthMeFetchOutcome = {
      ok: true,
      status: 200,
      data: {
        authenticated: true,
        user: { id: 'u1', email: 'dad@example.com', nickname: '爸爸', role: 'parent' },
        families: [{ id: 'f1', name: '小米家', role: 'owner', members: [] }],
        children: [
          {
            id: 'c1',
            familyId: 'f1',
            nickname: '小米',
            grade: 4,
            textbookVersion: null,
            englishProfile: {},
            englishTasks: []
          }
        ],
        csrfToken: 'csrf-123'
      }
    };
    expect(resolveBootMode(authedOutcome, null)).toBe('authenticated');

    const networkErrorOutcome: AuthMeFetchOutcome = {
      ok: false,
      status: 0,
      networkError: true,
      message: 'Network error'
    };
    expect(resolveBootMode(networkErrorOutcome, cached)).toBe('offline-cached');
    expect(resolveBootMode(networkErrorOutcome, null)).toBe('guest');

    for (const status of [502, 503, 504]) {
      const gatewayOutcome: AuthMeFetchOutcome = { ok: false, status };
      expect(resolveBootMode(gatewayOutcome, cached)).toBe('offline-cached');
      expect(resolveBootMode(gatewayOutcome, null)).toBe('guest');
    }

    const storage = createMemoryStorage({
      [PORTAL_STORAGE_KEY]: '{"version":1}',
      [DIRTY_SYNC_KEY]: '1',
      [ACTIVE_CHILD_KEY]: 'c1',
      'star-english:v14-spell-dialogue:c1': '{"done":true}',
      'star-os:eyecare': '1'
    });
    writeCachedSession(cached, storage);
    expect(readCachedSession(storage)).toEqual(cached);

    setCsrfToken('csrf-logout-test');
    const fetcher = vi.fn(async () => new Response(null, { status: 204 }));
    await logoutAndWipe(fetcher as unknown as typeof fetch, storage);

    expect(fetcher).toHaveBeenCalledWith(
      '/api/auth/logout',
      expect.objectContaining({
        method: 'POST',
        credentials: 'same-origin',
        headers: expect.objectContaining({
          'X-CSRF-Token': 'csrf-logout-test'
        })
      })
    );
    expect(storage.getItem(CACHED_SESSION_KEY)).toBeNull();
    expect(storage.getItem(PORTAL_STORAGE_KEY)).toBeNull();
    expect(storage.getItem(DIRTY_SYNC_KEY)).toBeNull();
    expect(storage.getItem(ACTIVE_CHILD_KEY)).toBeNull();
    expect(storage.getItem('star-english:v14-spell-dialogue:c1')).toBeNull();
    expect(storage.getItem('star-os:eyecare')).toBe('1');
    expect(resolveBootMode(networkErrorOutcome, readCachedSession(storage))).toBe('guest');
  });

  it('test_put_409_triggers_merge_fallback', async () => {
    setCsrfToken('csrf-sync-1');
    const localState = samplePortalCloudState({ totalStars: 8 });
    const mergedState = samplePortalCloudState({
      totalStars: 11,
      chinese: {
        completedStoryIds: ['walking-tree', 'moon-boat'],
        storyNotes: { 'walking-tree': '小鹿很有爱心' },
        favoriteSentences: ['春天的校园'],
        readingDates: ['2026-12-04', '2026-12-05']
      }
    });

    const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/api/portal/children/c1/state' && init?.method === 'PUT') {
        return new Response(
          JSON.stringify({
            message: '云端进度已更新，请合并后重试',
            state: mergedState,
            revision: 7
          }),
          { status: 409, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url === '/api/portal/children/c1/merge' && init?.method === 'POST') {
        return new Response(
          JSON.stringify({
            state: mergedState,
            revision: 8,
            updatedAt: '2026-12-05T00:00:00.000Z'
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('{}', { status: 404 });
    });

    const result = await savePortalStateWithConflictFallback(
      'c1',
      5,
      localState,
      fetcher as unknown as typeof fetch
    );

    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher).toHaveBeenNthCalledWith(
      1,
      '/api/portal/children/c1/state',
      expect.objectContaining({
        method: 'PUT',
        headers: expect.objectContaining({ 'X-CSRF-Token': 'csrf-sync-1' })
      })
    );
    expect(fetcher).toHaveBeenNthCalledWith(
      2,
      '/api/portal/children/c1/merge',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ 'X-CSRF-Token': 'csrf-sync-1' })
      })
    );
    expect(result.revision).toBe(8);
    expect(result.state.totalStars).toBe(11);
    expect(result.mergedFromConflict).toBe(true);
  });

  it('test_shouldMergeLocalPortalState_only_merges_when_dirty_or_first_login_and_blocks_cross_scope', () => {
    const cachedChildA = {
      userId: 'user-a',
      nickname: '爸爸',
      activeChildId: 'child-a',
      childName: '小米'
    };
    const cachedUserNoChild = {
      userId: 'user-a',
      nickname: '爸爸',
      activeChildId: '',
      childName: '小米'
    };

    const cleanStorage = createMemoryStorage();
    const dirtyStorage = createMemoryStorage({ [DIRTY_SYNC_KEY]: '1' });

    // 首次登录（尚无 cachedSession）时将游客进度合并到目标孩子
    expect(shouldMergeLocalPortalState(null, 'user-a', 'child-a', cleanStorage)).toBe(true);
    expect(shouldMergeLocalPortalState(null, 'user-a', 'child-a', dirtyStorage)).toBe(true);

    // 干净缓存的正常刷新/返回桌面走只读 GET /state，严禁走 POST /merge 防止云端改动回滚
    expect(
      shouldMergeLocalPortalState(cachedUserNoChild, 'user-a', 'child-a', cleanStorage)
    ).toBe(false);
    expect(shouldMergeLocalPortalState(cachedChildA, 'user-a', 'child-a', cleanStorage)).toBe(
      false
    );
    expect(shouldMergeLocalPortalState(cachedChildA, 'user-a', 'child-a', false)).toBe(false);

    // 仅当存在未同步本地改动（DIRTY_SYNC_KEY === '1'）且同用户同孩子时才走 POST /merge
    expect(
      shouldMergeLocalPortalState(cachedUserNoChild, 'user-a', 'child-a', dirtyStorage)
    ).toBe(true);
    expect(shouldMergeLocalPortalState(cachedChildA, 'user-a', 'child-a', dirtyStorage)).toBe(
      true
    );
    expect(shouldMergeLocalPortalState(cachedChildA, 'user-a', 'child-a', true)).toBe(true);

    // 跨用户或跨孩子时即使标脏也严格拒绝合并，防止污染目标孩子的云端档案
    expect(shouldMergeLocalPortalState(cachedChildA, 'user-b', 'child-a', dirtyStorage)).toBe(
      false
    );
    expect(shouldMergeLocalPortalState(cachedChildA, 'user-b', 'child-b', dirtyStorage)).toBe(
      false
    );
    expect(shouldMergeLocalPortalState(cachedChildA, 'user-a', 'child-b', dirtyStorage)).toBe(
      false
    );
    expect(
      shouldMergeLocalPortalState(cachedUserNoChild, 'user-b', 'child-b', dirtyStorage)
    ).toBe(false);

    // 缺少用户或目标孩子 ID 时拒绝合并
    expect(shouldMergeLocalPortalState(null, '', 'child-a', dirtyStorage)).toBe(false);
    expect(shouldMergeLocalPortalState(null, 'user-a', '', dirtyStorage)).toBe(false);
  });

  it('test_logoutAndWipe_clears_all_four_keys_even_when_offline', async () => {
    const cached = {
      userId: 'u1',
      nickname: '爸爸',
      activeChildId: 'c1',
      childName: '小米'
    };
    const storage = createMemoryStorage({
      [PORTAL_STORAGE_KEY]: '{"version":1,"totalStars":9}',
      [DIRTY_SYNC_KEY]: '1',
      [ACTIVE_CHILD_KEY]: 'c1',
      'star-os:english-vocab:c1': '[{"id":"vb-1","en":"hi","zh":"你好","addedAt":"2026-12-08"}]',
      'star-os:english-vocab-dirty:c1': '1',
      'star-os:english-reading-quiz:c1': '{"my-new-teachers":{"bestScore":4,"total":4}}',
      'star-os:english-writing-drafts:c1': '{"writing-01":{"text":"My weekend is fun."}}',
      'star-os:english-word-forms:c1': '{"wf-1":{"correct":5}}',
      'star-os:english-listening-mock:c1': '{"lm-1":{"score":90}}',
      'star-os:recent-activities:c1': '[{"id":"math-fraction-decimal","title":"分小桥梁"}]',
      'star-os:screen-usage:c1': '{"date":"2026-12-16","usedSeconds":600}',
      'star-os:screen-unlock:c1': '{"untilMs":9999999999999}',
      'star-os:screen-guard-cfg:c1': '{"enabled":true,"dailyLimitMinutes":30}',
      'star-os:weekly-auto-done:c1:2026-12-17': '["english-vocab","math-paper"]',
      'star-os:eyecare': '1'
    });
    writeCachedSession(cached, storage);

    setCsrfToken('csrf-offline-logout');
    const failingFetcher = vi.fn(async () => {
      throw new Error('offline');
    });

    await logoutAndWipe(failingFetcher as unknown as typeof fetch, storage);

    expect(storage.getItem(CACHED_SESSION_KEY)).toBeNull();
    expect(storage.getItem(PORTAL_STORAGE_KEY)).toBeNull();
    expect(storage.getItem(DIRTY_SYNC_KEY)).toBeNull();
    expect(storage.getItem(ACTIVE_CHILD_KEY)).toBeNull();
    expect(storage.getItem('star-os:english-vocab:c1')).toBeNull();
    expect(storage.getItem('star-os:english-vocab-dirty:c1')).toBeNull();
    expect(storage.getItem('star-os:english-reading-quiz:c1')).toBeNull();
    expect(storage.getItem('star-os:english-writing-drafts:c1')).toBeNull();
    expect(storage.getItem('star-os:english-word-forms:c1')).toBeNull();
    expect(storage.getItem('star-os:english-listening-mock:c1')).toBeNull();
    expect(storage.getItem('star-os:recent-activities:c1')).toBeNull();
    expect(storage.getItem('star-os:screen-usage:c1')).toBeNull();
    expect(storage.getItem('star-os:screen-unlock:c1')).toBeNull();
    expect(storage.getItem('star-os:screen-guard-cfg:c1')).toBeNull();
    expect(storage.getItem('star-os:weekly-auto-done:c1:2026-12-17')).toBeNull();
    expect(storage.getItem('star-os:eyecare')).toBe('1');
  });

  it('test_mutating_403_csrf_refreshes_auth_me_and_retries_once', async () => {
    setCsrfToken('stale-csrf');
    const localState = samplePortalCloudState({ totalStars: 12 });
    const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
      const headers = (init?.headers ?? {}) as Record<string, string>;
      if (url === '/api/auth/me') {
        return new Response(
          JSON.stringify({
            authenticated: true,
            user: { id: 'u1', email: 'dad@example.com', nickname: '爸爸', role: 'parent' },
            families: [],
            children: [],
            csrfToken: 'fresh-csrf'
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url === '/api/portal/children/c1/state' && headers['X-CSRF-Token'] === 'stale-csrf') {
        return new Response(JSON.stringify({ message: '安全令牌无效，请刷新页面后重试' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' }
        });
      }
      if (url === '/api/portal/children/c1/state' && headers['X-CSRF-Token'] === 'fresh-csrf') {
        return new Response(
          JSON.stringify({ state: localState, revision: 3, updatedAt: '2026-12-08T00:00:00.000Z' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('{}', { status: 404 });
    });

    const saved = await savePortalStateWithConflictFallback(
      'c1',
      2,
      localState,
      fetcher as unknown as typeof fetch
    );
    expect(saved.revision).toBe(3);
    expect(fetcher).toHaveBeenCalledTimes(3);

    // Non-CSRF 403 must not call /api/auth/me
    const nonCsrfFetcher = vi.fn(async () =>
      new Response(JSON.stringify({ message: '无权访问该孩子档案' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' }
      })
    );
    await expect(
      savePortalStateWithConflictFallback(
        'c1',
        3,
        localState,
        nonCsrfFetcher as unknown as typeof fetch
      )
    ).rejects.toMatchObject({ status: 403 });
    expect(nonCsrfFetcher).toHaveBeenCalledTimes(1);
  });
});
