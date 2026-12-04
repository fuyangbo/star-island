import { describe, expect, it, vi } from 'vitest';
import {
  fetchEnglishSummary,
  fetchMathSummary,
  resolveEntryAction,
  SHARED_MATH_AUTH_KEY
} from '../src/utils/crossSubjectApi';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

describe('crossSubjectApi & entry routing', () => {
  it('redirects bare invite and bind hashes to /english/ and parses ?tab=', () => {
    expect(resolveEntryAction('', '#/bind?code=ABC123')).toEqual({
      redirectTo: '/english/#/bind?code=ABC123'
    });
    expect(resolveEntryAction('', '#/invite?token=XYZ')).toEqual({
      redirectTo: '/english/#/invite?token=XYZ'
    });
    expect(resolveEntryAction('?tab=english', '')).toEqual({
      initialTab: 'english'
    });
    expect(resolveEntryAction('?tab=math', '')).toEqual({
      initialTab: 'math'
    });
    expect(resolveEntryAction('?tab=unknown', '')).toEqual({});
  });

  it('returns guest status when English API reports guest without error', async () => {
    const fetcher = vi.fn(async () =>
      jsonResponse({ kind: 'guest', user: null, families: [], csrf: '' })
    );
    const result = await fetchEnglishSummary(fetcher as unknown as typeof fetch);
    expect(result).toEqual({ status: 'guest' });
    expect(fetcher).toHaveBeenCalledWith(
      '/english-api/auth/me',
      expect.objectContaining({ credentials: 'same-origin' })
    );
  });

  it('fetches English child overview when logged in as child device or parent', async () => {
    const fetcher = vi.fn(async (url: string) => {
      if (url === '/english-api/auth/me') {
        return jsonResponse({
          kind: 'child',
          user: null,
          families: [],
          csrf: 'tok',
          child: { id: 'c1', name: '小宇', familyId: 'f1' }
        });
      }
      if (url === '/english-api/children/c1/overview') {
        return jsonResponse({
          due: 4,
          week: { tasks: 9, quizzes: 2, reviews: 6 },
          lessons: [
            { id: 'u1l1', status: '测验达标' },
            { id: 'u1l2', status: '进行中' }
          ]
        });
      }
      return jsonResponse({}, 404);
    });

    const result = await fetchEnglishSummary(fetcher as unknown as typeof fetch);
    expect(result).toEqual({
      status: 'connected',
      role: 'child',
      childName: '小宇',
      weekTasks: 9,
      weekQuizzes: 2,
      dueReviews: 4,
      masteredLessons: 1
    });
  });

  it('degrades silently when English API is unreachable', async () => {
    const fetcher = vi.fn(async () => {
      throw new Error('network error');
    });
    const result = await fetchEnglishSummary(fetcher as unknown as typeof fetch);
    expect(result).toEqual({ status: 'offline' });
  });

  it('skips network request completely for Math API when shared auth marker is absent', async () => {
    const mem = new Map<string, string>();
    const storage = {
      getItem: (k: string) => mem.get(k) ?? null,
      removeItem: (k: string) => {
        mem.delete(k);
      }
    };
    const fetcher = vi.fn();

    const result = await fetchMathSummary(fetcher as unknown as typeof fetch, storage);
    expect(result).toEqual({ status: 'guest' });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('clears stale math auth marker on 401 and degrades cleanly to guest', async () => {
    const mem = new Map<string, string>([[SHARED_MATH_AUTH_KEY, '1']]);
    const storage = {
      getItem: (k: string) => mem.get(k) ?? null,
      removeItem: (k: string) => {
        mem.delete(k);
      }
    };
    const fetcher = vi.fn(async () => jsonResponse({ message: '请先登录' }, 401));

    const result = await fetchMathSummary(fetcher as unknown as typeof fetch, storage);
    expect(result).toEqual({ status: 'guest' });
    expect(mem.has(SHARED_MATH_AUTH_KEY)).toBe(false);
  });

  it('loads Math papers and due reviews summary when parent session is active', async () => {
    const mem = new Map<string, string>([[SHARED_MATH_AUTH_KEY, '1']]);
    const storage = {
      getItem: (k: string) => mem.get(k) ?? null,
      removeItem: (k: string) => {
        mem.delete(k);
      }
    };
    const fetcher = vi.fn(async (url: string) => {
      if (url === '/math-api/auth/me') {
        return jsonResponse({ user: { id: 'p1', email: 'mom@example.com' } });
      }
      if (url === '/math-api/children') {
        return jsonResponse({ children: [{ id: 'mc1', nickname: '小宇', grade: 4 }] });
      }
      if (url === '/math-api/papers?childId=mc1') {
        return jsonResponse({
          papers: [
            { id: 'pp1', pendingCount: 3, confirmedWrongCount: 2 },
            { id: 'pp2', pendingCount: 0, confirmedWrongCount: 4 }
          ]
        });
      }
      if (url === '/math-api/reviews/today?childId=mc1') {
        return jsonResponse({ items: [{ id: 'r1' }, { id: 'r2' }, { id: 'r3' }] });
      }
      return jsonResponse({}, 404);
    });

    const result = await fetchMathSummary(fetcher as unknown as typeof fetch, storage);
    expect(result).toEqual({
      status: 'connected',
      childName: '小宇',
      paperCount: 2,
      pendingPapers: 1,
      dueReviews: 3
    });
  });
});
