import type { DesktopRailTab } from '../components/PortalHome.vue';
import { sanitizeNextPath, type BootMode } from './authClient';

export type EnglishLiveSummary =
  | { status: 'loading' }
  | { status: 'guest' }
  | { status: 'offline' }
  | {
      status: 'connected';
      role: 'parent';
      childName: string;
      weekTasks: number;
      weekQuizzes: number;
      dueReviews: number;
      masteredLessons: number;
      readerCompletedCount: number;
      readerTotalCount: number;
      activityDates: string[];
    };

export type MathLiveSummary =
  | { status: 'loading' }
  | { status: 'guest' }
  | { status: 'offline' }
  | {
      status: 'connected';
      childName: string;
      paperCount: number;
      pendingPapers: number;
      dueReviews: number;
      recentActivityDates: string[];
    };

const VALID_TABS = new Set<DesktopRailTab>(['ai', 'chinese', 'math', 'english', 'report']);

export function parseInviteTokenFromHash(hash: string): string {
  const cleanHash = hash.trim();
  const match = /^#\/invite(?:\?(.*))?$/i.exec(cleanHash);
  if (!match) return '';
  const query = match[1] ?? '';
  return new URLSearchParams(query).get('token')?.trim() ?? '';
}

export function resolveEntryAction(
  search: string,
  hash: string
): { inviteToken?: string; initialTab?: DesktopRailTab; nextPath?: string } {
  const inviteToken = parseInviteTokenFromHash(hash);
  const params = new URLSearchParams(search);
  const tab = params.get('tab');
  const nextPath = sanitizeNextPath(params.get('next'));

  return {
    ...(inviteToken ? { inviteToken } : {}),
    ...(tab && VALID_TABS.has(tab as DesktopRailTab)
      ? { initialTab: tab as DesktopRailTab }
      : {}),
    ...(nextPath ? { nextPath } : {})
  };
}

async function fetchJsonWithTimeout(
  url: string,
  fetcher: typeof fetch,
  timeoutMs = 4000
): Promise<Response> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    return await fetcher(url, {
      method: 'GET',
      credentials: 'same-origin',
      headers: { Accept: 'application/json' },
      signal: controller?.signal
    });
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function fetchEnglishSummary(
  childId: string | null,
  childName: string,
  bootMode: BootMode,
  fetcher: typeof fetch = fetch
): Promise<EnglishLiveSummary> {
  if (bootMode === 'guest') return { status: 'guest' };
  if (bootMode === 'offline-cached') return { status: 'offline' };
  if (!childId) {
    return {
      status: 'connected',
      role: 'parent',
      childName: childName || '暂无孩子档案',
      weekTasks: 0,
      weekQuizzes: 0,
      dueReviews: 0,
      masteredLessons: 0,
      readerCompletedCount: 0,
      readerTotalCount: 12,
      activityDates: []
    };
  }

  try {
    const ovRes = await fetchJsonWithTimeout(
      `/api/english/children/${encodeURIComponent(childId)}/overview`,
      fetcher
    );
    if (ovRes.status === 401 || ovRes.status === 403) {
      return { status: 'guest' };
    }
    if (!ovRes.ok) {
      return { status: 'offline' };
    }

    const ov = (await ovRes.json()) as {
      due?: number;
      readerCompletedCount?: number;
      readerTotalCount?: number;
      activityDates?: unknown;
      week?: { tasks?: number; quizzes?: number };
      lessons?: { status?: string }[];
    };
    const masteredLessons = Array.isArray(ov.lessons)
      ? ov.lessons.filter((l) => l.status === '测验达标').length
      : 0;
    const activityDates = Array.isArray(ov.activityDates)
      ? ov.activityDates.filter((d): d is string => typeof d === 'string')
      : [];

    return {
      status: 'connected',
      role: 'parent',
      childName: childName || '当前孩子',
      weekTasks: ov.week?.tasks ?? 0,
      weekQuizzes: ov.week?.quizzes ?? 0,
      dueReviews: ov.due ?? 0,
      masteredLessons,
      readerCompletedCount:
        typeof ov.readerCompletedCount === 'number' ? ov.readerCompletedCount : 0,
      readerTotalCount:
        typeof ov.readerTotalCount === 'number' && ov.readerTotalCount > 0
          ? ov.readerTotalCount
          : 12,
      activityDates
    };
  } catch {
    return { status: 'offline' };
  }
}

export async function fetchMathSummary(
  childId: string | null,
  childName: string,
  bootMode: BootMode,
  fetcher: typeof fetch = fetch
): Promise<MathLiveSummary> {
  if (bootMode === 'guest') return { status: 'guest' };
  if (bootMode === 'offline-cached') return { status: 'offline' };
  if (!childId) {
    return {
      status: 'connected',
      childName: childName || '暂无孩子档案',
      paperCount: 0,
      pendingPapers: 0,
      dueReviews: 0,
      recentActivityDates: []
    };
  }

  try {
    const query = `?childId=${encodeURIComponent(childId)}`;
    const [papersRes, reviewsRes] = await Promise.all([
      fetchJsonWithTimeout(`/api/math/papers${query}`, fetcher),
      fetchJsonWithTimeout(`/api/math/reviews/today${query}`, fetcher)
    ]);

    if (
      papersRes.status === 401 ||
      papersRes.status === 403 ||
      reviewsRes.status === 401 ||
      reviewsRes.status === 403
    ) {
      return { status: 'guest' };
    }
    if (!papersRes.ok || !reviewsRes.ok) {
      return { status: 'offline' };
    }

    const papersData = (await papersRes.json()) as {
      papers?: { pendingCount?: number }[];
    };
    const reviewsData = (await reviewsRes.json()) as {
      items?: unknown[];
      recentActivityDates?: unknown;
    };

    const papers = Array.isArray(papersData.papers) ? papersData.papers : [];
    const pendingPapers = papers.filter((p) => (p.pendingCount ?? 0) > 0).length;
    const dueReviews = Array.isArray(reviewsData.items) ? reviewsData.items.length : 0;
    const recentActivityDates = Array.isArray(reviewsData.recentActivityDates)
      ? reviewsData.recentActivityDates.filter((d): d is string => typeof d === 'string')
      : [];

    return {
      status: 'connected',
      childName: childName || '当前孩子',
      paperCount: papers.length,
      pendingPapers,
      dueReviews,
      recentActivityDates
    };
  } catch {
    return { status: 'offline' };
  }
}
