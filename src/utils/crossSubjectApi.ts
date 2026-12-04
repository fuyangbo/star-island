import type { DesktopRailTab } from '../components/PortalHome.vue';

export const SHARED_MATH_AUTH_KEY = 'star-os:math-auth';

export type EnglishLiveSummary =
  | { status: 'loading' }
  | { status: 'guest' }
  | { status: 'offline' }
  | {
      status: 'connected';
      role: 'parent' | 'child';
      childName: string;
      weekTasks: number;
      weekQuizzes: number;
      dueReviews: number;
      masteredLessons: number;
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
    };

type MinimalReadRemoveStorage = Pick<Storage, 'getItem' | 'removeItem'>;

const VALID_TABS = new Set<DesktopRailTab>(['ai', 'chinese', 'math', 'english', 'report']);

export function resolveEntryAction(
  search: string,
  hash: string
): { redirectTo?: string; initialTab?: DesktopRailTab } {
  const cleanHash = hash.trim();
  if (/^#\/(?:bind|invite)(?:\?|$)/i.test(cleanHash)) {
    return { redirectTo: '/english/' + cleanHash };
  }
  const params = new URLSearchParams(search);
  const tab = params.get('tab');
  if (tab && VALID_TABS.has(tab as DesktopRailTab)) {
    return { initialTab: tab as DesktopRailTab };
  }
  return {};
}

async function fetchJsonWithTimeout(
  url: string,
  fetcher: typeof fetch,
  timeoutMs = 3000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetcher(url, {
      method: 'GET',
      credentials: 'same-origin',
      headers: { Accept: 'application/json' },
      signal: controller.signal
    });
  } finally {
    clearTimeout(timer);
  }
}

function readLocalPref(key: string): string {
  try {
    return typeof window !== 'undefined' && window.localStorage
      ? window.localStorage.getItem(key) ?? ''
      : '';
  } catch {
    return '';
  }
}

export async function fetchEnglishSummary(
  fetcher: typeof fetch = fetch
): Promise<EnglishLiveSummary> {
  try {
    const meRes = await fetchJsonWithTimeout('/english-api/auth/me', fetcher);
    if (!meRes.ok) return { status: 'offline' };
    const me = (await meRes.json()) as {
      kind?: 'guest' | 'parent' | 'child';
      user?: { id: string; nickname?: string } | null;
      families?: { id: string; name: string }[];
      child?: { id: string; name: string } | null;
    };
    if (!me || me.kind === 'guest') return { status: 'guest' };

    let activeChild: { id: string; name: string } | null = null;
    if (me.kind === 'child' && me.child) {
      activeChild = me.child;
    } else if (me.kind === 'parent' && me.user && me.families?.length) {
      const preferredFamily = readLocalPref('island-family:' + me.user.id);
      const familyId =
        me.families.find((f) => f.id === preferredFamily)?.id ?? me.families[0]!.id;
      const famRes = await fetchJsonWithTimeout(`/english-api/families/${familyId}`, fetcher);
      if (famRes.ok) {
        const fam = (await famRes.json()) as { children?: { id: string; name: string }[] };
        const preferredChild = readLocalPref('island-child:' + familyId);
        activeChild =
          fam.children?.find((c) => c.id === preferredChild) ?? fam.children?.[0] ?? null;
      }
    }

    if (!activeChild) {
      return {
        status: 'connected',
        role: me.kind === 'child' ? 'child' : 'parent',
        childName: me.user?.nickname || '已登录家长',
        weekTasks: 0,
        weekQuizzes: 0,
        dueReviews: 0,
        masteredLessons: 0
      };
    }

    const ovRes = await fetchJsonWithTimeout(
      `/english-api/children/${encodeURIComponent(activeChild.id)}/overview`,
      fetcher
    );
    if (!ovRes.ok) {
      return {
        status: 'connected',
        role: me.kind === 'child' ? 'child' : 'parent',
        childName: activeChild.name,
        weekTasks: 0,
        weekQuizzes: 0,
        dueReviews: 0,
        masteredLessons: 0
      };
    }

    const ov = (await ovRes.json()) as {
      due?: number;
      week?: { tasks?: number; quizzes?: number };
      lessons?: { status?: string }[];
    };
    const masteredLessons = Array.isArray(ov.lessons)
      ? ov.lessons.filter((l) => l.status === '测验达标').length
      : 0;

    return {
      status: 'connected',
      role: me.kind === 'child' ? 'child' : 'parent',
      childName: activeChild.name,
      weekTasks: ov.week?.tasks ?? 0,
      weekQuizzes: ov.week?.quizzes ?? 0,
      dueReviews: ov.due ?? 0,
      masteredLessons
    };
  } catch {
    return { status: 'offline' };
  }
}

export async function fetchMathSummary(
  fetcher: typeof fetch = fetch,
  storage?: MinimalReadRemoveStorage
): Promise<MathLiveSummary> {
  const store =
    storage ??
    (typeof window !== 'undefined' && window.localStorage ? window.localStorage : null);
  let hasMarker = false;
  try {
    hasMarker = store?.getItem(SHARED_MATH_AUTH_KEY) === '1';
  } catch {
    hasMarker = false;
  }

  // 无登录标记时零网络请求，防止未登录用户打开主桌面产生 401 控制台报错
  if (!hasMarker) {
    return { status: 'guest' };
  }

  try {
    const meRes = await fetchJsonWithTimeout('/math-api/auth/me', fetcher);
    if (meRes.status === 401 || meRes.status === 403) {
      try {
        store?.removeItem(SHARED_MATH_AUTH_KEY);
      } catch {
        // ignore storage errors
      }
      return { status: 'guest' };
    }
    if (!meRes.ok) return { status: 'offline' };

    const childrenRes = await fetchJsonWithTimeout('/math-api/children', fetcher);
    const childrenData = childrenRes.ok
      ? ((await childrenRes.json()) as { children?: { id: string; nickname: string }[] })
      : { children: [] };
    const child = childrenData.children?.[0];
    const query = child ? `?childId=${encodeURIComponent(child.id)}` : '';

    const [papersRes, reviewsRes] = await Promise.all([
      fetchJsonWithTimeout(`/math-api/papers${query}`, fetcher),
      fetchJsonWithTimeout(`/math-api/reviews/today${query}`, fetcher)
    ]);

    const papersData = papersRes.ok
      ? ((await papersRes.json()) as { papers?: { pendingCount?: number }[] })
      : { papers: [] };
    const reviewsData = reviewsRes.ok
      ? ((await reviewsRes.json()) as { items?: unknown[] })
      : { items: [] };

    const papers = Array.isArray(papersData.papers) ? papersData.papers : [];
    const pendingPapers = papers.filter((p) => (p.pendingCount ?? 0) > 0).length;
    const dueReviews = Array.isArray(reviewsData.items) ? reviewsData.items.length : 0;

    return {
      status: 'connected',
      childName: child?.nickname || '家长账号',
      paperCount: papers.length,
      pendingPapers,
      dueReviews
    };
  } catch {
    return { status: 'offline' };
  }
}
