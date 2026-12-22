import type { DesktopRailTab, StarIslandState } from '../types/game';
import { sanitizeNextPath, type BootMode } from './authClient';

/** 今日复习题的高频错因统计（后端 `GET /api/math/reviews/today` 的 `topErrorReasons`） */
export interface MathErrorReasonCount {
  reason: string;
  count: number;
}

export interface EnglishConnectedSummary {
  status: 'connected';
  role: 'parent';
  childName: string;
  weekTasks: number;
  weekQuizzes: number;
  dueReviews: number;
  masteredLessons: number;
  totalLessons: number;
  mastered4A: number;
  total4A: number;
  mastered4B: number;
  total4B: number;
  readerCompletedCount: number;
  readerTotalCount: number;
  activityDates: string[];
}

export type EnglishLiveSummary =
  | { status: 'loading' }
  | { status: 'guest' }
  | { status: 'offline' }
  | EnglishConnectedSummary;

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
      topErrorReasons: MathErrorReasonCount[];
      pendingUnitIds?: string[];
    };

export interface UnifiedStarsBySubject {
  math: number;
  chinese: number;
  english: number;
  mathReview: number;
}

export type UnifiedStarsSummary =
  | { status: 'loading' }
  | { status: 'guest' }
  | { status: 'offline' }
  | {
      status: 'connected';
      childId: string;
      total: number;
      bySubject: UnifiedStarsBySubject;
    };

export interface ResolvedUnifiedStars {
  total: number;
  bySubject: UnifiedStarsBySubject;
  synced: boolean;
}

const VALID_TABS = new Set<DesktopRailTab>(['ai', 'chinese', 'math', 'english', 'report']);

/**
 * 把「子应用基础路径 + hash 路由」拼成安全的站内入口，例如 `/math-paper/` + `#/reviews/today`。
 */
export function joinSubjectHash(base: string, hash: string): string {
  const cleanBase = base.replace(/\/+$/, '');
  const cleanHash = hash.replace(/^\/+/, '');
  return `${cleanBase}/${cleanHash}`;
}

const MAX_ERROR_REASONS = 5;
const MAX_ERROR_REASON_LENGTH = 24;

function normalizeReasonLabel(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().slice(0, MAX_ERROR_REASON_LENGTH) : '';
}

/**
 * 解析 `topErrorReasons`；后端缺字段（旧版本）时，退化为按每题 `errorReasons` 现算。
 * 结果按次数降序（同次数保持原顺序），最多 5 项，且只保留次数大于 0 的有效错因。
 */
export function parseTopErrorReasons(
  rawTop: unknown,
  rawItems?: unknown
): MathErrorReasonCount[] {
  const merged = new Map<string, number>();
  const add = (reason: string, count: number) => {
    if (!reason || !Number.isFinite(count) || count <= 0) return;
    merged.set(reason, (merged.get(reason) ?? 0) + Math.floor(count));
  };

  if (Array.isArray(rawTop)) {
    for (const entry of rawTop) {
      if (!entry || typeof entry !== 'object') continue;
      const { reason, count } = entry as { reason?: unknown; count?: unknown };
      add(normalizeReasonLabel(reason), typeof count === 'number' ? count : 0);
    }
  } else if (Array.isArray(rawItems)) {
    for (const item of rawItems) {
      if (!item || typeof item !== 'object') continue;
      const reasons = (item as { errorReasons?: unknown }).errorReasons;
      if (!Array.isArray(reasons)) continue;
      for (const reason of new Set(reasons.map(normalizeReasonLabel))) {
        add(reason, 1);
      }
    }
  }

  return [...merged.entries()]
    .map(([reason, count]) => ({ reason, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, MAX_ERROR_REASONS);
}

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

interface OverviewLessonRow {
  id?: string;
  unit?: number;
  term?: string;
  status?: string;
}

function resolveOverviewLessonTerm(lesson: OverviewLessonRow): '4A' | '4B' {
  if (lesson.term === '4B') return '4B';
  if (lesson.term === '4A') return '4A';
  if (typeof lesson.id === 'string') {
    const lower = lesson.id.toLowerCase();
    if (lower.startsWith('4b-')) return '4B';
    if (lower.startsWith('4a-')) return '4A';
  }
  if (typeof lesson.unit === 'number' && lesson.unit >= 5) return '4B';
  return '4A';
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
      totalLessons: 32,
      mastered4A: 0,
      total4A: 16,
      mastered4B: 0,
      total4B: 16,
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
      lessons?: OverviewLessonRow[];
    };
    const lessons = Array.isArray(ov.lessons) ? ov.lessons : [];
    const totalLessons = lessons.length || 32;
    let mastered4A = 0;
    let total4A = 0;
    let mastered4B = 0;
    let total4B = 0;
    for (const lesson of lessons) {
      const term = resolveOverviewLessonTerm(lesson);
      const mastered = lesson.status === '测验达标';
      if (term === '4B') {
        total4B += 1;
        if (mastered) mastered4B += 1;
      } else {
        total4A += 1;
        if (mastered) mastered4A += 1;
      }
    }
    if (lessons.length === 0) {
      total4A = 16;
      total4B = 16;
    }
    const masteredLessons = mastered4A + mastered4B;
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
      totalLessons,
      mastered4A,
      total4A,
      mastered4B,
      total4B,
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
      recentActivityDates: [],
      topErrorReasons: [],
      pendingUnitIds: []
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
      topErrorReasons?: unknown;
      pendingUnitIds?: unknown;
    };

    const papers = Array.isArray(papersData.papers) ? papersData.papers : [];
    const pendingPapers = papers.filter((p) => (p.pendingCount ?? 0) > 0).length;
    const dueReviews = Array.isArray(reviewsData.items) ? reviewsData.items.length : 0;
    const recentActivityDates = Array.isArray(reviewsData.recentActivityDates)
      ? reviewsData.recentActivityDates.filter((d): d is string => typeof d === 'string')
      : [];
    const pendingUnitIds = Array.isArray(reviewsData.pendingUnitIds)
      ? Array.from(
          new Set(
            reviewsData.pendingUnitIds
              .filter((u): u is string => typeof u === 'string')
              .map((u) => u.trim())
              .filter((u) => u.length > 0)
          )
        )
      : [];

    return {
      status: 'connected',
      childName: childName || '当前孩子',
      paperCount: papers.length,
      pendingPapers,
      dueReviews,
      recentActivityDates,
      topErrorReasons: parseTopErrorReasons(reviewsData.topErrorReasons, reviewsData.items),
      pendingUnitIds
    };
  } catch {
    return { status: 'offline' };
  }
}

function toNonNegInt(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.trunc(value))
    : 0;
}

/**
 * 与后端 computeUnifiedChildStars 口径一致：拆分本机数学思维与语文精读星数（未联网/游客降级使用）。
 */
export function computeLocalStarsBreakdown(
  state: Pick<StarIslandState, 'totalStars' | 'completedLevels' | 'teacherRoundsCompleted'> & {
    mathMockExams?: StarIslandState['mathMockExams'];
  }
): UnifiedStarsBySubject {
  const levelStars = Object.values(state.completedLevels).reduce(
    (sum, rec) => sum + toNonNegInt(rec?.starsEarned),
    0
  );
  const mockExamStars = (state.mathMockExams ?? []).reduce((sum, exam) => {
    const ratioPct = exam && exam.total > 0 ? (exam.score / exam.total) * 100 : 0;
    return sum + (ratioPct >= 90 ? 3 : ratioPct >= 60 ? 2 : 1);
  }, 0);
  const rawMath = levelStars + toNonNegInt(state.teacherRoundsCompleted) * 3 + mockExamStars;
  const portalTotal = toNonNegInt(state.totalStars);
  const math = Math.min(portalTotal, rawMath);
  const chinese = Math.max(0, portalTotal - math);
  return {
    math,
    chinese,
    english: 0,
    mathReview: 0
  };
}

/**
 * 合并云端统一星星账本与本机实时星星增量，保证过关/打卡后徽章立即响应且断网优雅降级。
 */
export function resolveUnifiedStars(
  summary: UnifiedStarsSummary,
  localState: Pick<StarIslandState, 'totalStars' | 'completedLevels' | 'teacherRoundsCompleted'> & {
    mathMockExams?: StarIslandState['mathMockExams'];
  }
): ResolvedUnifiedStars {
  const local = computeLocalStarsBreakdown(localState);
  const localPortalTotal = local.math + local.chinese;

  if (summary.status !== 'connected') {
    return {
      total: localPortalTotal,
      bySubject: local,
      synced: false
    };
  }

  const cloudPortalTotal = summary.bySubject.math + summary.bySubject.chinese;
  const useLocalPortal = localPortalTotal > cloudPortalTotal;
  const math = useLocalPortal ? local.math : summary.bySubject.math;
  const chinese = useLocalPortal ? local.chinese : summary.bySubject.chinese;
  const english = summary.bySubject.english;
  const mathReview = summary.bySubject.mathReview;

  return {
    total: math + chinese + english + mathReview,
    bySubject: { math, chinese, english, mathReview },
    synced: true
  };
}

/**
 * 拉取三科统一星星账本 `GET /api/portal/children/:childId/stars`；guest / offline 或异常时平滑降级。
 */
export async function fetchUnifiedStars(
  childId: string | null,
  bootMode: BootMode,
  fetcher: typeof fetch = fetch
): Promise<UnifiedStarsSummary> {
  if (bootMode === 'guest') return { status: 'guest' };
  if (bootMode === 'offline-cached') return { status: 'offline' };
  if (!childId) {
    return {
      status: 'connected',
      childId: '',
      total: 0,
      bySubject: { math: 0, chinese: 0, english: 0, mathReview: 0 }
    };
  }

  try {
    const res = await fetchJsonWithTimeout(
      `/api/portal/children/${encodeURIComponent(childId)}/stars`,
      fetcher
    );
    if (res.status === 401 || res.status === 403) {
      return { status: 'guest' };
    }
    if (!res.ok) {
      return { status: 'offline' };
    }
    const raw = (await res.json()) as {
      childId?: unknown;
      total?: unknown;
      bySubject?: {
        math?: unknown;
        chinese?: unknown;
        english?: unknown;
        mathReview?: unknown;
      };
    };
    const math = toNonNegInt(raw?.bySubject?.math);
    const chinese = toNonNegInt(raw?.bySubject?.chinese);
    const english = toNonNegInt(raw?.bySubject?.english);
    const mathReview = toNonNegInt(raw?.bySubject?.mathReview);
    const sum = math + chinese + english + mathReview;
    const total =
      typeof raw?.total === 'number' && Number.isFinite(raw.total)
        ? Math.max(sum, Math.trunc(raw.total))
        : sum;
    return {
      status: 'connected',
      childId: typeof raw?.childId === 'string' && raw.childId ? raw.childId : childId,
      total,
      bySubject: { math, chinese, english, mathReview }
    };
  } catch {
    return { status: 'offline' };
  }
}
