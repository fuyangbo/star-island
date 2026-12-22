import { describe, expect, it, vi } from 'vitest';
import {
  computeLocalStarsBreakdown,
  fetchEnglishSummary,
  fetchMathSummary,
  fetchUnifiedStars,
  joinSubjectHash,
  parseTopErrorReasons,
  resolveEntryAction,
  resolveUnifiedStars
} from '../src/utils/crossSubjectApi';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

describe('crossSubjectApi & entry routing', () => {
  it('keeps #/invite on portal and parses ?tab= and safe ?next=', () => {
    expect(resolveEntryAction('', '#/invite?token=XYZ')).toEqual({
      inviteToken: 'XYZ'
    });
    expect(resolveEntryAction('?tab=english', '')).toEqual({
      initialTab: 'english'
    });
    expect(resolveEntryAction('?tab=math&next=%2Fmath-paper%2Fmistakes', '')).toEqual({
      initialTab: 'math',
      nextPath: '/math-paper/mistakes'
    });
    expect(resolveEntryAction('?tab=unknown&next=https%3A%2F%2Fevil.example', '')).toEqual({});
  });

  it('skips all network calls in guest or offline-cached boot mode (zero 401)', async () => {
    const fetcher = vi.fn();

    expect(await fetchEnglishSummary('c1', '小米', 'guest', fetcher as unknown as typeof fetch)).toEqual({
      status: 'guest'
    });
    expect(await fetchMathSummary('c1', '小米', 'guest', fetcher as unknown as typeof fetch)).toEqual({
      status: 'guest'
    });
    expect(
      await fetchEnglishSummary('c1', '小米', 'offline-cached', fetcher as unknown as typeof fetch)
    ).toEqual({
      status: 'offline'
    });
    expect(
      await fetchMathSummary('c1', '小米', 'offline-cached', fetcher as unknown as typeof fetch)
    ).toEqual({
      status: 'offline'
    });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('fetches unified /api/english/children/:childId/overview when authenticated', async () => {
    const fetcher = vi.fn(async (url: string) => {
      if (url === '/api/english/children/c1/overview') {
        return jsonResponse({
          due: 4,
          week: { tasks: 9, quizzes: 2, reviews: 6 },
          lessons: [
            { id: '4a-u1-l1', status: '测验达标' },
            { id: '4a-u1-l2', status: '继续巩固' }
          ]
        });
      }
      return jsonResponse({}, 404);
    });

    const result = await fetchEnglishSummary(
      'c1',
      '小米',
      'authenticated',
      fetcher as unknown as typeof fetch
    );
    expect(fetcher).toHaveBeenCalledWith(
      '/api/english/children/c1/overview',
      expect.objectContaining({ credentials: 'same-origin' })
    );
    expect(result).toEqual({
      status: 'connected',
      role: 'parent',
      childName: '小米',
      weekTasks: 9,
      weekQuizzes: 2,
      dueReviews: 4,
      masteredLessons: 1,
      totalLessons: 2,
      mastered4A: 1,
      total4A: 2,
      mastered4B: 0,
      total4B: 0,
      readerCompletedCount: 0,
      readerTotalCount: 12,
      activityDates: []
    });
  });

  it('aggregates 4A + 4B (32 lessons) mastery counts and safely falls back when lessons are empty', async () => {
    const lessons32 = [
      ...Array.from({ length: 16 }, (_, idx) => ({
        id: `4a-u${Math.floor(idx / 4) + 1}-l${(idx % 4) + 1}`,
        unit: Math.floor(idx / 4) + 1,
        status: idx < 5 ? '测验达标' : '待测验'
      })),
      ...Array.from({ length: 16 }, (_, idx) => ({
        id: `4b-u${Math.floor(idx / 4) + 5}-l${(idx % 4) + 1}`,
        unit: Math.floor(idx / 4) + 5,
        status: idx < 3 ? '测验达标' : '继续巩固'
      }))
    ];
    const fetcher = vi.fn(async () =>
      jsonResponse({
        due: 2,
        readerCompletedCount: 6,
        readerTotalCount: 12,
        activityDates: ['2026-12-10'],
        week: { tasks: 8, quizzes: 3 },
        lessons: lessons32
      })
    );

    const fullResult = await fetchEnglishSummary(
      'c1',
      '小米',
      'authenticated',
      fetcher as unknown as typeof fetch
    );
    expect(fullResult).toEqual({
      status: 'connected',
      role: 'parent',
      childName: '小米',
      weekTasks: 8,
      weekQuizzes: 3,
      dueReviews: 2,
      masteredLessons: 8,
      totalLessons: 32,
      mastered4A: 5,
      total4A: 16,
      mastered4B: 3,
      total4B: 16,
      readerCompletedCount: 6,
      readerTotalCount: 12,
      activityDates: ['2026-12-10']
    });

    const emptyFetcher = vi.fn(async () =>
      jsonResponse({
        due: 0,
        week: { tasks: 0, quizzes: 0 },
        lessons: []
      })
    );
    const emptyResult = await fetchEnglishSummary(
      'c1',
      '小米',
      'authenticated',
      emptyFetcher as unknown as typeof fetch
    );
    expect(emptyResult).toMatchObject({
      status: 'connected',
      masteredLessons: 0,
      totalLessons: 32,
      mastered4A: 0,
      total4A: 16,
      mastered4B: 0,
      total4B: 16
    });
  });

  it('parses reader completion count and activity dates from English overview', async () => {
    const fetcher = vi.fn(async () =>
      jsonResponse({
        due: 1,
        readerCompletedCount: 5,
        readerTotalCount: 12,
        activityDates: ['2026-12-06', '2026-12-08'],
        week: { tasks: 4, quizzes: 1 },
        lessons: [{ status: '测验达标' }, { status: '测验达标' }]
      })
    );
    const result = await fetchEnglishSummary(
      'c1',
      '小米',
      'authenticated',
      fetcher as unknown as typeof fetch
    );
    expect(result).toEqual({
      status: 'connected',
      role: 'parent',
      childName: '小米',
      weekTasks: 4,
      weekQuizzes: 1,
      dueReviews: 1,
      masteredLessons: 2,
      totalLessons: 2,
      mastered4A: 2,
      total4A: 2,
      mastered4B: 0,
      total4B: 0,
      readerCompletedCount: 5,
      readerTotalCount: 12,
      activityDates: ['2026-12-06', '2026-12-08']
    });
  });

  it('degrades silently when English API is unreachable', async () => {
    const fetcher = vi.fn(async () => {
      throw new Error('network error');
    });
    const result = await fetchEnglishSummary(
      'c1',
      '小米',
      'authenticated',
      fetcher as unknown as typeof fetch
    );
    expect(result).toEqual({ status: 'offline' });
  });

  it('fetches unified /api/math/papers and /api/math/reviews/today when authenticated', async () => {
    const fetcher = vi.fn(async (url: string) => {
      if (url === '/api/math/papers?childId=c1') {
        return jsonResponse({
          papers: [
            { id: 'pp1', pendingCount: 3, confirmedWrongCount: 2 },
            { id: 'pp2', pendingCount: 0, confirmedWrongCount: 4 }
          ]
        });
      }
      if (url === '/api/math/reviews/today?childId=c1') {
        return jsonResponse({
          items: [{ id: 'r1' }, { id: 'r2' }, { id: 'r3' }],
          recentActivityDates: ['2026-12-07', '2026-12-08']
        });
      }
      return jsonResponse({}, 404);
    });

    const result = await fetchMathSummary(
      'c1',
      '小米',
      'authenticated',
      fetcher as unknown as typeof fetch
    );
    expect(result).toEqual({
      status: 'connected',
      childName: '小米',
      paperCount: 2,
      pendingPapers: 1,
      dueReviews: 3,
      recentActivityDates: ['2026-12-07', '2026-12-08'],
      topErrorReasons: [],
      pendingUnitIds: []
    });
  });

  it('parses topErrorReasons from the reviews endpoint, sorted by count and sanitized', async () => {
    const fetcher = vi.fn(async (url: string) => {
      if (url === '/api/math/papers?childId=c1') {
        return jsonResponse({ papers: [] });
      }
      if (url === '/api/math/reviews/today?childId=c1') {
        return jsonResponse({
          items: [
            { id: 'r1', errorReasons: ['计算'] },
            { id: 'r2', errorReasons: ['计算', '审题'] }
          ],
          topErrorReasons: [
            { reason: '审题', count: 1 },
            { reason: '  计算  ', count: 4 },
            { reason: '', count: 9 },
            { reason: '单位', count: 0 },
            { reason: 7, count: 3 },
            null
          ]
        });
      }
      return jsonResponse({}, 404);
    });

    const result = await fetchMathSummary('c1', '小米', 'authenticated', fetcher as unknown as typeof fetch);
    expect(result).toMatchObject({
      status: 'connected',
      topErrorReasons: [
        { reason: '计算', count: 4 },
        { reason: '审题', count: 1 }
      ]
    });
  });

  it('falls back to counting per-item errorReasons when the backend omits topErrorReasons', () => {
    expect(
      parseTopErrorReasons(undefined, [
        { errorReasons: ['计算', '计算'] },
        { errorReasons: ['计算', '应用题关系'] },
        { errorReasons: ['应用题关系'] },
        { errorReasons: 'bad' },
        'noise'
      ])
    ).toEqual([
      { reason: '计算', count: 2 },
      { reason: '应用题关系', count: 2 }
    ]);
    expect(parseTopErrorReasons(undefined, undefined)).toEqual([]);
    expect(
      parseTopErrorReasons(
        Array.from({ length: 8 }, (_, i) => ({ reason: `错因${i}`, count: 10 - i }))
      )
    ).toHaveLength(5);
  });

  it('joins subject base paths and hash routes without duplicate slashes', () => {
    expect(joinSubjectHash('/math-paper/', '#/reviews/today')).toBe('/math-paper/#/reviews/today');
    expect(joinSubjectHash('/math-paper', '/#/review')).toBe('/math-paper/#/review');
  });

  it('degrades cleanly on 401 or 502 from unified Math endpoints', async () => {
    const unauthFetcher = vi.fn(async () => jsonResponse({ message: '请先登录' }, 401));
    expect(
      await fetchMathSummary('c1', '小米', 'authenticated', unauthFetcher as unknown as typeof fetch)
    ).toEqual({ status: 'guest' });

    const offlineFetcher = vi.fn(async () => jsonResponse({}, 502));
    expect(
      await fetchMathSummary('c1', '小米', 'authenticated', offlineFetcher as unknown as typeof fetch)
    ).toEqual({ status: 'offline' });
  });

  it('fetches unified stars from /api/portal/children/:childId/stars and degrades cleanly in guest/offline modes', async () => {
    const skippedFetcher = vi.fn();
    expect(await fetchUnifiedStars('c1', 'guest', skippedFetcher as unknown as typeof fetch)).toEqual({
      status: 'guest'
    });
    expect(
      await fetchUnifiedStars('c1', 'offline-cached', skippedFetcher as unknown as typeof fetch)
    ).toEqual({
      status: 'offline'
    });
    expect(skippedFetcher).not.toHaveBeenCalled();

    const okFetcher = vi.fn(async (url: string) => {
      if (url === '/api/portal/children/c1/stars') {
        return jsonResponse({
          childId: 'c1',
          total: 42,
          bySubject: { math: 12, chinese: 5, english: 20, mathReview: 5 }
        });
      }
      return jsonResponse({}, 404);
    });

    const summary = await fetchUnifiedStars('c1', 'authenticated', okFetcher as unknown as typeof fetch);
    expect(summary).toEqual({
      status: 'connected',
      childId: 'c1',
      total: 42,
      bySubject: { math: 12, chinese: 5, english: 20, mathReview: 5 }
    });

    // 本机新增 3 颗语文星但尚未同步完成时，resolveUnifiedStars 立即体现增量
    const resolvedWithLocalIncrement = resolveUnifiedStars(summary, {
      totalStars: 20,
      completedLevels: { 'bal-g4-1': { completedAt: '2026-12-08', attempts: 1, starsEarned: 12 } },
      teacherRoundsCompleted: 0
    });
    expect(resolvedWithLocalIncrement).toEqual({
      total: 45,
      bySubject: { math: 12, chinese: 8, english: 20, mathReview: 5 },
      synced: true
    });

    // 离线降级时清晰拆分本机数学思维与语文精读星数
    const localOnly = resolveUnifiedStars({ status: 'offline' }, {
      totalStars: 11,
      completedLevels: { 'bal-g4-1': { completedAt: '2026-12-08', attempts: 1, starsEarned: 5 } },
      teacherRoundsCompleted: 1
    });
    expect(computeLocalStarsBreakdown({
      totalStars: 11,
      completedLevels: { 'bal-g4-1': { completedAt: '2026-12-08', attempts: 1, starsEarned: 5 } },
      teacherRoundsCompleted: 1
    })).toEqual({ math: 8, chinese: 3, english: 0, mathReview: 0 });
    expect(localOnly).toEqual({
      total: 11,
      bySubject: { math: 8, chinese: 3, english: 0, mathReview: 0 },
      synced: false
    });

    // mathMockExams 奖励星（90%+ 3★、60%+ 2★、<60% 1★）归入 math 而非 chinese
    expect(
      computeLocalStarsBreakdown({
        totalStars: 16,
        completedLevels: { 'bal-g5-1': { completedAt: '2026-12-16', attempts: 1, starsEarned: 4 } },
        teacherRoundsCompleted: 1,
        mathMockExams: [
          {
            id: 'e1',
            grade: 5,
            term: 'final',
            score: 90,
            total: 100,
            durationSec: 500,
            completedAt: '2026-12-16T08:00:00Z',
            weakTags: []
          },
          {
            id: 'e2',
            grade: 5,
            term: 'midterm',
            score: 60,
            total: 100,
            durationSec: 600,
            completedAt: '2026-12-15T08:00:00Z',
            weakTags: []
          },
          {
            id: 'e3',
            grade: 5,
            term: 'midterm',
            score: 40,
            total: 100,
            durationSec: 600,
            completedAt: '2026-12-14T08:00:00Z',
            weakTags: []
          }
        ]
      })
    ).toEqual({ math: 13, chinese: 3, english: 0, mathReview: 0 });
  });
});
