import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  claimAlpacaBadgeReward,
  createDefaultState,
  recordReciteDictationResult,
  recordSpeedSprintResult
} from '../store/progressStore';
import { evaluateAlpacaBadgeHall } from '../utils/alpacaBadges';
import {
  chineseToolToRouteName,
  parsePortalLocationFromHash,
  serializePortalLocationToHash,
  type PortalLocation
} from '../utils/portalRouter';

const PORTAL_ROOT = resolve(__dirname, '../..');

function readPortalFile(relPath: string): string {
  return readFileSync(resolve(PORTAL_ROOT, relPath), 'utf8');
}

describe('羊驼学习机 v18 全站集成护栏（草稿纸挂载 + 2分钟冲关 + 古诗默写 + 勋章馆 + 0<dialog> + SW v18）', () => {
  it('3 条 v18 全屏路由双向 parse / serialize 严格往返一致，语文工具映射完整', () => {
    const cases: Array<{ hash: string; expected: PortalLocation }> = [
      {
        hash: '#/math/speed-sprint',
        expected: { route: { name: 'speed-sprint' }, tab: 'math' }
      },
      {
        hash: '#/chinese/recite-dictation',
        expected: { route: { name: 'chinese-recite-dictation' }, tab: 'chinese' }
      },
      {
        hash: '#/badges',
        expected: { route: { name: 'badges' }, tab: 'report' }
      }
    ];

    for (const item of cases) {
      const parsed = parsePortalLocationFromHash(item.hash, 'ai');
      expect(parsed).toEqual(item.expected);
      expect(serializePortalLocationToHash(item.expected)).toBe(item.hash);
    }

    expect(chineseToolToRouteName('recite-dictation')).toBe('chinese-recite-dictation');
  });

  it('App.vue 懒加载挂载 3 个新页面 + 全局悬浮草稿纸（覆盖 19 个数学路由且严格排除 speed-sprint）', () => {
    const appSrc = readPortalFile('src/App.vue');

    for (const token of [
      "import('./components/MathSpeedSprintPage.vue')",
      "import('./components/ChineseReciteDictationPage.vue')",
      "import('./components/AlpacaBadgeHallPage.vue')",
      "import('./components/MathScratchpadOverlay.vue')",
      'recordSpeedSprintResult',
      'recordReciteDictationResult',
      'claimAlpacaBadgeReward',
      'handleCompleteSpeedSprint',
      'handleCompleteReciteDictation',
      'handleClaimAlpacaBadge',
      '<MathSpeedSprintPage',
      '<ChineseReciteDictationPage',
      '<AlpacaBadgeHallPage',
      '<MathScratchpadOverlay',
      'showGlobalMathScratchpad',
      'mathScratchpadContextKey',
      "route.value.name !== 'speed-sprint'"
    ]) {
      expect(appSrc).toContain(token);
    }

    // 精确解析 GLOBAL_MATH_SCRATCHPAD_ROUTES 集合：确认覆盖全部 19 个数学做题路由且绝对不含 speed-sprint
    const setMatch = appSrc.match(
      /const GLOBAL_MATH_SCRATCHPAD_ROUTES = new Set<[^>]+>\(\[([\s\S]*?)\]\);/
    );
    expect(setMatch).not.toBeNull();
    const setBody = setMatch![1]!;
    const includedRoutes = Array.from(setBody.matchAll(/'([a-z-]+)'/g)).map((m) => m[1]);

    const expectedMathRoutes = [
      'curriculum',
      'mental-math',
      'tape-diagram',
      'decimal-vertical',
      'area-cutout',
      'equation-balance',
      'smart-calc',
      'fraction-decimal',
      'geometry-space',
      'number-division',
      'thinking-models',
      'spatial-strategy',
      'angle-calc',
      'mul-chart',
      'math-mock-exam',
      'balance',
      'potion',
      'geometry',
      'logic'
    ];

    expect(includedRoutes).toHaveLength(expectedMathRoutes.length);
    for (const r of expectedMathRoutes) {
      expect(includedRoutes).toContain(r);
    }
    expect(includedRoutes).not.toContain('speed-sprint');

    // 验证 MathSpeedSprintPage 内嵌了独立 MathScratchpadOverlay，避免双实例叠层
    const sprintPageSrc = readPortalFile('src/components/MathSpeedSprintPage.vue');
    expect(sprintPageSrc).toContain('<MathScratchpadOverlay');
  });

  it('12 枚探险勋章全部 targetAction 与显式动作均被 App.vue 统一分发处理器 100% 覆盖', () => {
    const appSrc = readPortalFile('src/App.vue');
    const report = evaluateAlpacaBadgeHall(createDefaultState(), null);
    expect(report.badges).toHaveLength(12);

    const requiredActions = new Set<string>([
      ...report.badges.map((b) => b.targetAction),
      'route:speed-sprint',
      'route:chinese-recite-dictation',
      'route:badges',
      'chinese:recite-dictation',
      'open:english',
      'open:math-paper'
    ]);

    for (const action of requiredActions) {
      if (action.startsWith('route:')) {
        const key = action.slice('route:'.length);
        expect(appSrc).toContain(`case '${key}':`);
      } else if (action.startsWith('chinese:')) {
        const tool = action.slice('chinese:'.length);
        expect(appSrc).toContain(`tool === '${tool}'`);
      } else if (action.startsWith('curriculum:')) {
        expect(appSrc).toContain("action.startsWith('curriculum:')");
      } else if (action.startsWith('/?tab=')) {
        expect(appSrc).toContain("target.startsWith('/?tab=')");
      } else if (action === 'external:english' || action === 'open:english') {
        expect(appSrc).toContain(`'${action}'`);
      } else if (action === 'open:math-paper' || action === 'external:math-paper') {
        expect(appSrc).toContain(`'${action}'`);
      } else {
        throw new Error(`未覆盖的徽章 targetAction: ${action}`);
      }
    }
  });

  it('v18 Store 纯函数闭环：冲关记录、古诗默写累计与勋章领星幂等防刷星', () => {
    let state = createDefaultState();

    const sprint1 = recordSpeedSprintResult(state, {
      score: 92,
      streak: 9,
      correctCount: 9,
      totalCount: 10,
      weakCategoryIds: ['unit-convert'],
      starsEarned: 3,
      dateStr: '2026-12-23'
    });
    state = sprint1.state;
    expect(state.speedSprintStats?.bestScore).toBe(92);
    expect(state.speedSprintStats?.bestStreak).toBe(9);
    expect(state.speedSprintStats?.totalRounds).toBe(1);
    expect(state.totalStars).toBe(3);

    const dict1 = recordReciteDictationResult(state, {
      masteredBlankIds: ['rd-01', 'rd-02', 'rd-03'],
      wrongBlankIds: ['rd-04'],
      correctCount: 3,
      totalCount: 4,
      starsEarned: 2,
      dateStr: '2026-12-23'
    });
    state = dict1.state;
    expect(state.chinese.reciteDictationStats?.masteredBlankIds).toEqual(['rd-01', 'rd-02', 'rd-03']);
    expect(state.chinese.reciteDictationStats?.wrongBlankIds).toEqual(['rd-04']);
    expect(state.totalStars).toBe(5);

    // 首次领星成功，二次重复领取静默幂等不刷星
    const claim1 = claimAlpacaBadgeReward(state, 'badge-math-calc', 4);
    expect(claim1.claimed).toBe(true);
    expect(claim1.alreadyClaimed).toBe(false);
    expect(claim1.starsEarned).toBe(4);
    expect(claim1.state.totalStars).toBe(9);

    const claim2 = claimAlpacaBadgeReward(claim1.state, 'badge-math-calc', 4);
    expect(claim2.claimed).toBe(false);
    expect(claim2.alreadyClaimed).toBe(true);
    expect(claim2.starsEarned).toBe(0);
    expect(claim2.state).toBe(claim1.state);
    expect(claim2.state.totalStars).toBe(9);
  });

  it('MathWorkshopHub / ChineseStudio / PortalHome 入口挂载完整（含专注桌面勋章馆入口）', () => {
    const mathHubSrc = readPortalFile('src/components/MathWorkshopHub.vue');
    expect(mathHubSrc).toContain("emit('openSpeedSprint')");
    expect(mathHubSrc).toContain('speedSprintBestScore');
    expect(mathHubSrc).toContain('speedSprintBestStreak');
    expect(mathHubSrc).toContain('2 分钟满分冲关');
    expect(mathHubSrc).toContain('A4 速算单');

    const chineseSrc = readPortalFile('src/components/ChineseStudio.vue');
    expect(chineseSrc).toContain("emit('openChineseTool', 'recite-dictation')");
    expect(chineseSrc).toContain('reciteDictationMasteredCount');
    expect(chineseSrc).toContain('RECITE_DICTATION_TOTAL');
    expect(chineseSrc).toContain('16 篇古诗/小古文关键字默写验收台');
    expect(chineseSrc).toContain('96 易错字');

    const portalHomeSrc = readPortalFile('src/components/PortalHome.vue');
    expect(portalHomeSrc).toContain('evaluateAlpacaBadgeHall');
    expect(portalHomeSrc).toContain('badgeHallReport');
    expect(portalHomeSrc).toContain("emit('openBadges')");
    expect(portalHomeSrc).toContain("emit('openSpeedSprint')");
    expect(portalHomeSrc).toContain('羊驼四年级探险勋章馆 & 连胜日历');
    expect(portalHomeSrc).toContain('badgeHallReport.claimableCount');
    expect(portalHomeSrc).toContain('v18-focus-badge-strip');
  });

  it('全主站 apps/portal/src/components/ 严格 0 <dialog>，且 3 个新组件零安全红线违规', () => {
    const componentsDir = resolve(PORTAL_ROOT, 'src/components');
    const vueFiles = readdirSync(componentsDir).filter((f) => f.endsWith('.vue'));
    expect(vueFiles.length).toBeGreaterThan(0);

    const dialogOffenders: string[] = [];
    for (const file of vueFiles) {
      const src = readFileSync(resolve(componentsDir, file), 'utf8');
      if (/<dialog\b/i.test(src)) {
        dialogOffenders.push(file);
      }
    }
    expect(dialogOffenders).toEqual([]);

    for (const rel of [
      'src/components/MathSpeedSprintPage.vue',
      'src/components/MathScratchpadOverlay.vue',
      'src/components/ChineseReciteDictationPage.vue',
      'src/components/AlpacaBadgeHallPage.vue'
    ]) {
      const src = readPortalFile(rel);
      const withoutComments = src
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/\/\*[\s\S]*?\*\//g, '');
      expect(withoutComments).not.toMatch(/\bv-html\b/);
      expect(withoutComments).not.toMatch(/\binnerHTML\b/);
      expect(withoutComments).not.toMatch(/\bwindow\.prompt\b/);
      expect(withoutComments).not.toMatch(/\bwindow\.confirm\b/);
    }
  });

  it('vite.config.ts 新增 2 个 v18 数据分包，sw.js 升级至 v18 缓存桶', () => {
    const viteSrc = readPortalFile('vite.config.ts');
    expect(viteSrc).toContain("'/src/data/mathSpeedSprint.ts'");
    expect(viteSrc).toContain("'math-speed-sprint-data'");
    expect(viteSrc).toContain("'/src/data/chineseReciteDictation.ts'");
    expect(viteSrc).toContain("'chinese-recite-dictation-data'");

    const swSrc = readPortalFile('public/sw.js');
    expect(swSrc).toContain('star-island-pages-v18');
    expect(swSrc).toContain('star-island-assets-v18');
    expect(swSrc).not.toContain('star-island-pages-v17');
    expect(swSrc).not.toContain('star-island-assets-v17');
  });
});
