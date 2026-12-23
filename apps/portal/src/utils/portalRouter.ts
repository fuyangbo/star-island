import type { DesktopRailTab, GradeLevel, WorkshopId } from '../types/game';
import {
  BALANCE_CATALOG,
  GEOMETRY_CATALOG,
  LOGIC_CATALOG,
  POTION_CATALOG
} from '../data/levelsCatalog';
import {
  CURRICULUM_LEVEL_COUNT,
  findCurriculumCatalogEntry
} from '../data/curriculumCatalog';
import { parseInviteTokenFromHash } from './crossSubjectApi';

export type ChineseWorkshopTool =
  | 'coach'
  | 'drill'
  | 'essay'
  | 'classical'
  | 'word-clinic'
  | 'sentence-craft'
  | 'recite-calendar'
  | 'char-annotation'
  | 'portfolio'
  | 'garden-cloze'
  | 'custom-dictation'
  | 'poetry-quiz'
  | 'radio'
  | 'mock-exam'
  | 'classic-books'
  | 'pinyin-sheet'
  | 'recite-dictation';

export type ChineseWorkshopRouteName =
  | 'chinese-reading-coach'
  | 'chinese-language-drill'
  | 'chinese-essay'
  | 'chinese-classical'
  | 'chinese-word-clinic'
  | 'chinese-sentence-craft'
  | 'chinese-recite'
  | 'chinese-char-annotation'
  | 'chinese-portfolio'
  | 'chinese-garden-cloze'
  | 'chinese-custom-dictation'
  | 'chinese-poetry-quiz'
  | 'chinese-radio'
  | 'chinese-mock-exam'
  | 'chinese-classic-books'
  | 'chinese-pinyin-sheet'
  | 'chinese-recite-dictation';

export function chineseToolToRouteName(tool: ChineseWorkshopTool): ChineseWorkshopRouteName {
  switch (tool) {
    case 'coach':
      return 'chinese-reading-coach';
    case 'drill':
      return 'chinese-language-drill';
    case 'essay':
      return 'chinese-essay';
    case 'classical':
      return 'chinese-classical';
    case 'word-clinic':
      return 'chinese-word-clinic';
    case 'sentence-craft':
      return 'chinese-sentence-craft';
    case 'recite-calendar':
      return 'chinese-recite';
    case 'char-annotation':
      return 'chinese-char-annotation';
    case 'portfolio':
      return 'chinese-portfolio';
    case 'garden-cloze':
      return 'chinese-garden-cloze';
    case 'custom-dictation':
      return 'chinese-custom-dictation';
    case 'poetry-quiz':
      return 'chinese-poetry-quiz';
    case 'radio':
      return 'chinese-radio';
    case 'mock-exam':
      return 'chinese-mock-exam';
    case 'classic-books':
      return 'chinese-classic-books';
    case 'pinyin-sheet':
      return 'chinese-pinyin-sheet';
    case 'recite-dictation':
      return 'chinese-recite-dictation';
  }
}

export type PortalViewRoute =
  | { name: 'portal' }
  | { name: 'math-hub'; track?: 'sync' | 'workshops' }
  | { name: 'mental-math' }
  | { name: 'tape-diagram' }
  | { name: 'decimal-vertical' }
  | { name: 'area-cutout' }
  | { name: 'equation-balance' }
  | { name: 'smart-calc' }
  | { name: 'fraction-decimal' }
  | { name: 'geometry-space' }
  | { name: 'number-division' }
  | { name: 'thinking-models' }
  | { name: 'spatial-strategy' }
  | { name: 'angle-calc' }
  | { name: 'mul-chart' }
  | { name: 'speed-sprint' }
  | { name: 'math-mock-exam' }
  | { name: 'science' }
  | { name: 'culture' }
  | { name: 'mistake-sprint' }
  | { name: 'guided-companion' }
  | { name: 'weekend-pack' }
  | { name: 'badges' }
  | { name: 'chinese-reading-coach' }
  | { name: 'chinese-language-drill' }
  | { name: 'chinese-essay' }
  | { name: 'chinese-classical' }
  | { name: 'chinese-word-clinic' }
  | { name: 'chinese-sentence-craft' }
  | { name: 'chinese-recite' }
  | { name: 'chinese-char-annotation' }
  | { name: 'chinese-portfolio'; initialTab?: 'imitations' | 'dictation' | 'recordings' }
  | { name: 'chinese-garden-cloze' }
  | { name: 'chinese-custom-dictation' }
  | { name: 'chinese-poetry-quiz' }
  | { name: 'chinese-radio' }
  | { name: 'chinese-mock-exam' }
  | { name: 'chinese-classic-books' }
  | { name: 'chinese-pinyin-sheet' }
  | { name: 'chinese-recite-dictation' }
  | { name: 'curriculum'; levelId: string }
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

export function findGradeForCurriculumLevel(levelId: string): GradeLevel | null {
  return findCurriculumCatalogEntry(levelId)?.grade ?? null;
}

export const CURRICULUM_SYNC_LEVEL_TOTAL = CURRICULUM_LEVEL_COUNT;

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

  if (segments[0] === 'science') {
    return {
      route: { name: 'science' },
      tab: 'ai'
    };
  }

  if (segments[0] === 'culture') {
    return {
      route: { name: 'culture' },
      tab: 'ai'
    };
  }

  if (segments[0] === 'mistake-sprint') {
    return {
      route: { name: 'mistake-sprint' },
      tab: 'ai'
    };
  }

  if (segments[0] === 'guided-companion') {
    return {
      route: { name: 'guided-companion' },
      tab: 'ai'
    };
  }

  if (segments[0] === 'weekend-pack') {
    return {
      route: { name: 'weekend-pack' },
      tab: 'report'
    };
  }

  if (segments[0] === 'badges') {
    return {
      route: { name: 'badges' },
      tab: 'report'
    };
  }

  if (segments[0] === 'chinese') {
    switch (segments[1]) {
      case 'reading-coach':
      case 'coach':
        return { route: { name: 'chinese-reading-coach' }, tab: 'chinese' };
      case 'language-drill':
      case 'drill':
        return { route: { name: 'chinese-language-drill' }, tab: 'chinese' };
      case 'essay':
        return { route: { name: 'chinese-essay' }, tab: 'chinese' };
      case 'classical':
        return { route: { name: 'chinese-classical' }, tab: 'chinese' };
      case 'word-clinic':
        return { route: { name: 'chinese-word-clinic' }, tab: 'chinese' };
      case 'sentence-craft':
        return { route: { name: 'chinese-sentence-craft' }, tab: 'chinese' };
      case 'recite':
      case 'recite-calendar':
        return { route: { name: 'chinese-recite' }, tab: 'chinese' };
      case 'char-annotation':
        return { route: { name: 'chinese-char-annotation' }, tab: 'chinese' };
      case 'garden-cloze':
        return { route: { name: 'chinese-garden-cloze' }, tab: 'chinese' };
      case 'custom-dictation':
        return { route: { name: 'chinese-custom-dictation' }, tab: 'chinese' };
      case 'poetry-quiz':
        return { route: { name: 'chinese-poetry-quiz' }, tab: 'chinese' };
      case 'radio':
        return { route: { name: 'chinese-radio' }, tab: 'chinese' };
      case 'mock-exam':
        return { route: { name: 'chinese-mock-exam' }, tab: 'chinese' };
      case 'classic-books':
        return { route: { name: 'chinese-classic-books' }, tab: 'chinese' };
      case 'pinyin-sheet':
        return { route: { name: 'chinese-pinyin-sheet' }, tab: 'chinese' };
      case 'recite-dictation':
        return { route: { name: 'chinese-recite-dictation' }, tab: 'chinese' };
      case 'portfolio': {
        const subTab = segments[2];
        if (subTab === 'dictation' || subTab === 'recordings') {
          return {
            route: { name: 'chinese-portfolio', initialTab: subTab },
            tab: 'chinese'
          };
        }
        return { route: { name: 'chinese-portfolio' }, tab: 'chinese' };
      }
      default:
        return { route: { name: 'portal' }, tab: 'chinese' };
    }
  }

  if (segments[0] === 'math') {
    if (segments.length === 1) {
      return {
        route: { name: 'math-hub', track: 'sync' },
        tab: 'math'
      };
    }
    if (segments[1] === 'workshops') {
      return {
        route: { name: 'math-hub', track: 'workshops' },
        tab: 'math'
      };
    }
    if (segments[1] === 'mental') {
      return {
        route: { name: 'mental-math' },
        tab: 'math'
      };
    }
    if (segments[1] === 'tape') {
      return {
        route: { name: 'tape-diagram' },
        tab: 'math'
      };
    }
    if (segments[1] === 'decimal') {
      return {
        route: { name: 'decimal-vertical' },
        tab: 'math'
      };
    }
    if (segments[1] === 'area') {
      return {
        route: { name: 'area-cutout' },
        tab: 'math'
      };
    }
    if (segments[1] === 'equation') {
      return {
        route: { name: 'equation-balance' },
        tab: 'math'
      };
    }
    if (segments[1] === 'smart-calc') {
      return {
        route: { name: 'smart-calc' },
        tab: 'math'
      };
    }
    if (segments[1] === 'fraction-decimal') {
      return {
        route: { name: 'fraction-decimal' },
        tab: 'math'
      };
    }
    if (segments[1] === 'geometry-space') {
      return {
        route: { name: 'geometry-space' },
        tab: 'math'
      };
    }
    if (segments[1] === 'number-division') {
      return {
        route: { name: 'number-division' },
        tab: 'math'
      };
    }
    if (segments[1] === 'thinking-models') {
      return {
        route: { name: 'thinking-models' },
        tab: 'math'
      };
    }
    if (segments[1] === 'spatial-strategy') {
      return {
        route: { name: 'spatial-strategy' },
        tab: 'math'
      };
    }
    if (segments[1] === 'angle-calc') {
      return {
        route: { name: 'angle-calc' },
        tab: 'math'
      };
    }
    if (segments[1] === 'mul-chart') {
      return {
        route: { name: 'mul-chart' },
        tab: 'math'
      };
    }
    if (segments[1] === 'speed-sprint') {
      return {
        route: { name: 'speed-sprint' },
        tab: 'math'
      };
    }
    if (segments[1] === 'mock-exam') {
      return {
        route: { name: 'math-mock-exam' },
        tab: 'math'
      };
    }
    if (segments[1] === 'sync' && segments[2]) {
      const levelId = safeDecodeSegment(segments[2]);
      if (levelId) {
        return {
          route: { name: 'curriculum', levelId },
          tab: 'math'
        };
      }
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
      route: { name: 'math-hub', track: 'sync' },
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
      return route.track === 'workshops' ? '#/math/workshops' : '#/math';
    case 'mental-math':
      return '#/math/mental';
    case 'tape-diagram':
      return '#/math/tape';
    case 'decimal-vertical':
      return '#/math/decimal';
    case 'area-cutout':
      return '#/math/area';
    case 'equation-balance':
      return '#/math/equation';
    case 'smart-calc':
      return '#/math/smart-calc';
    case 'fraction-decimal':
      return '#/math/fraction-decimal';
    case 'geometry-space':
      return '#/math/geometry-space';
    case 'number-division':
      return '#/math/number-division';
    case 'thinking-models':
      return '#/math/thinking-models';
    case 'spatial-strategy':
      return '#/math/spatial-strategy';
    case 'angle-calc':
      return '#/math/angle-calc';
    case 'mul-chart':
      return '#/math/mul-chart';
    case 'speed-sprint':
      return '#/math/speed-sprint';
    case 'math-mock-exam':
      return '#/math/mock-exam';
    case 'science':
      return '#/science';
    case 'culture':
      return '#/culture';
    case 'mistake-sprint':
      return '#/mistake-sprint';
    case 'guided-companion':
      return '#/guided-companion';
    case 'weekend-pack':
      return '#/weekend-pack';
    case 'badges':
      return '#/badges';
    case 'chinese-reading-coach':
      return '#/chinese/reading-coach';
    case 'chinese-language-drill':
      return '#/chinese/language-drill';
    case 'chinese-essay':
      return '#/chinese/essay';
    case 'chinese-classical':
      return '#/chinese/classical';
    case 'chinese-word-clinic':
      return '#/chinese/word-clinic';
    case 'chinese-sentence-craft':
      return '#/chinese/sentence-craft';
    case 'chinese-recite':
      return '#/chinese/recite';
    case 'chinese-char-annotation':
      return '#/chinese/char-annotation';
    case 'chinese-garden-cloze':
      return '#/chinese/garden-cloze';
    case 'chinese-custom-dictation':
      return '#/chinese/custom-dictation';
    case 'chinese-poetry-quiz':
      return '#/chinese/poetry-quiz';
    case 'chinese-radio':
      return '#/chinese/radio';
    case 'chinese-mock-exam':
      return '#/chinese/mock-exam';
    case 'chinese-classic-books':
      return '#/chinese/classic-books';
    case 'chinese-pinyin-sheet':
      return '#/chinese/pinyin-sheet';
    case 'chinese-recite-dictation':
      return '#/chinese/recite-dictation';
    case 'chinese-portfolio':
      return route.initialTab === 'dictation' || route.initialTab === 'recordings'
        ? `#/chinese/portfolio/${route.initialTab}`
        : '#/chinese/portfolio';
    case 'curriculum':
      return `#/math/sync/${encodeURIComponent(route.levelId)}`;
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
  if (a.route.name === 'math-hub') {
    return (a.route.track ?? 'sync') === ((b.route as typeof a.route).track ?? 'sync');
  }
  if (a.route.name === 'chinese-portfolio') {
    return (
      (a.route.initialTab ?? 'imitations') ===
      ((b.route as typeof a.route).initialTab ?? 'imitations')
    );
  }
  if (a.route.name === 'curriculum') {
    return a.route.levelId === (b.route as typeof a.route).levelId;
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
