import type { DesktopRailTab } from '../components/PortalHome.vue';
import {
  BALANCE_CATALOG,
  GEOMETRY_CATALOG,
  LOGIC_CATALOG,
  POTION_CATALOG
} from '../data/levelsCatalog';
import type { GradeLevel, WorkshopId } from '../types/game';
import { parseInviteTokenFromHash } from './crossSubjectApi';

export type PortalViewRoute =
  | { name: 'portal' }
  | { name: 'math-hub' }
  | { name: 'report' }
  | { name: 'balance'; levelId: string }
  | { name: 'potion'; levelId: string }
  | { name: 'geometry'; levelId: string }
  | { name: 'logic'; levelId: string }
  | { name: 'teacher' };

export interface PortalLocation {
  route: PortalViewRoute;
  tab: DesktopRailTab;
}

const VALID_TABS = new Set<DesktopRailTab>(['ai', 'chinese', 'math', 'english', 'report']);
const VALID_WORKSHOPS = new Set<WorkshopId>(['balance', 'potion', 'geometry', 'logic']);

function safeDecodeSegment(raw: string): string {
  try {
    return decodeURIComponent(raw).trim();
  } catch {
    return raw.trim();
  }
}

export function findGradeForWorkshopLevel(
  workshop: WorkshopId,
  levelId: string
): GradeLevel | null {
  const catalog =
    workshop === 'balance'
      ? BALANCE_CATALOG
      : workshop === 'potion'
        ? POTION_CATALOG
        : workshop === 'geometry'
          ? GEOMETRY_CATALOG
          : LOGIC_CATALOG;
  return catalog.find((item) => item.id === levelId)?.grade ?? null;
}

/**
 * 将 `window.location.hash` 解析为 Portal 内部视图位置。
 * - 若命中 `#/invite?token=...`，返回 `null`（交由邀请流程处理，不覆盖普通路由）。
 * - 若 hash 为空或 `#/`，回退到 `fallbackTab`（如首次通过 `/?tab=english` 进入）。
 */
export function parsePortalLocationFromHash(
  hash: string,
  fallbackTab: DesktopRailTab = 'ai'
): PortalLocation | null {
  const trimmed = hash.trim();
  if (parseInviteTokenFromHash(trimmed)) {
    return null;
  }

  const safeFallback: DesktopRailTab = VALID_TABS.has(fallbackTab) ? fallbackTab : 'ai';
  if (!trimmed || trimmed === '#' || trimmed === '#/') {
    return { route: { name: 'portal' }, tab: safeFallback };
  }

  const rawPath = trimmed.startsWith('#') ? trimmed.slice(1) : trimmed;
  const pathOnly = (rawPath.split('?')[0] ?? '').replace(/\/+$/, '');
  const segments = pathOnly.split('/').filter(Boolean);

  if (segments.length === 0) {
    return { route: { name: 'portal' }, tab: safeFallback };
  }

  if (segments[0] === 'tab' && segments[1] && VALID_TABS.has(segments[1] as DesktopRailTab)) {
    return {
      route: { name: 'portal' },
      tab: segments[1] as DesktopRailTab
    };
  }

  if (segments[0] === 'report') {
    return {
      route: { name: 'report' },
      tab: 'report'
    };
  }

  if (segments[0] === 'math') {
    if (segments.length === 1) {
      return {
        route: { name: 'math-hub' },
        tab: 'math'
      };
    }
    if (segments[1] === 'teacher') {
      return {
        route: { name: 'teacher' },
        tab: 'math'
      };
    }
    if (segments[1] && VALID_WORKSHOPS.has(segments[1] as WorkshopId) && segments[2]) {
      const levelId = safeDecodeSegment(segments[2]);
      if (levelId) {
        const workshop = segments[1] as WorkshopId;
        return {
          route: { name: workshop, levelId },
          tab: 'math'
        };
      }
    }
    return {
      route: { name: 'math-hub' },
      tab: 'math'
    };
  }

  return { route: { name: 'portal' }, tab: safeFallback };
}

export function serializePortalLocationToHash(loc: PortalLocation): string {
  const { route, tab } = loc;
  switch (route.name) {
    case 'portal':
      return tab === 'ai' ? '#/' : `#/tab/${tab}`;
    case 'math-hub':
      return '#/math';
    case 'report':
      return '#/report';
    case 'teacher':
      return '#/math/teacher';
    case 'balance':
    case 'potion':
    case 'geometry':
    case 'logic':
      return `#/math/${route.name}/${encodeURIComponent(route.levelId)}`;
  }
}

export function isSamePortalLocation(a: PortalLocation, b: PortalLocation): boolean {
  if (a.route.name !== b.route.name) return false;
  if (a.route.name === 'portal') {
    return a.tab === b.tab;
  }
  if (
    a.route.name === 'balance' ||
    a.route.name === 'potion' ||
    a.route.name === 'geometry' ||
    a.route.name === 'logic'
  ) {
    return a.route.levelId === (b.route as typeof a.route).levelId;
  }
  return true;
}

export function buildPortalHistoryUrl(
  pathname: string,
  search: string,
  loc: PortalLocation,
  options: { dropTabQuery?: boolean } = {}
): string {
  let nextSearch = search;
  if (options.dropTabQuery && search) {
    const params = new URLSearchParams(search);
    params.delete('tab');
    const serialized = params.toString();
    nextSearch = serialized ? `?${serialized}` : '';
  }
  return `${pathname}${nextSearch}${serializePortalLocationToHash(loc)}`;
}
