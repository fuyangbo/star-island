import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createDefaultState, recordLevelCompletion } from '../store/progressStore';
import { buildGrade4Heatmap } from '../utils/grade4Heatmap';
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

describe('羊驼学习机 v15 全站集成护栏', () => {
  it('6 个新全屏路由双向 parse / format 严格往返一致，语文工具映射完整', () => {
    const cases: Array<{ hash: string; expected: PortalLocation }> = [
      {
        hash: '#/math/spatial-strategy',
        expected: { route: { name: 'spatial-strategy' }, tab: 'math' }
      },
      {
        hash: '#/chinese/garden-cloze',
        expected: { route: { name: 'chinese-garden-cloze' }, tab: 'chinese' }
      },
      {
        hash: '#/chinese/custom-dictation',
        expected: { route: { name: 'chinese-custom-dictation' }, tab: 'chinese' }
      },
      {
        hash: '#/chinese/poetry-quiz',
        expected: { route: { name: 'chinese-poetry-quiz' }, tab: 'chinese' }
      },
      {
        hash: '#/guided-companion',
        expected: { route: { name: 'guided-companion' }, tab: 'ai' }
      },
      {
        hash: '#/weekend-pack',
        expected: { route: { name: 'weekend-pack' }, tab: 'report' }
      }
    ];

    for (const item of cases) {
      const parsed = parsePortalLocationFromHash(item.hash, 'ai');
      expect(parsed).toEqual(item.expected);
      expect(serializePortalLocationToHash(item.expected)).toBe(item.hash);
    }

    expect(chineseToolToRouteName('garden-cloze')).toBe('chinese-garden-cloze');
    expect(chineseToolToRouteName('custom-dictation')).toBe('chinese-custom-dictation');
    expect(chineseToolToRouteName('poetry-quiz')).toBe('chinese-poetry-quiz');
  });

  it('ChineseStudio.vue 已彻底移除 customDictationDialogRef 与 poetryQuizDialogRef，接入 v15 移动全屏样式与 3 条全屏工具路由', () => {
    const src = readPortalFile('src/components/ChineseStudio.vue');
    expect(src).not.toContain('customDictationDialogRef');
    expect(src).not.toContain('poetryQuizDialogRef');
    expect(src).not.toContain('openCustomDictationDialog');
    expect(src).not.toContain('openPoetryQuizDialog');
    expect(src).toContain('../styles/mobile-fullscreen-v15.css');
    expect(src).toContain("emit('openChineseTool', 'garden-cloze')");
    expect(src).toContain("emit('openChineseTool', 'custom-dictation')");
    expect(src).toContain("emit('openChineseTool', 'poetry-quiz')");
  });

  it('GrowthReportView.vue 的 totalDone 严格排除 spatial-*，引入 v15 移动全屏样式并提供陪学/复习卷入口', () => {
    const src = readPortalFile('src/components/GrowthReportView.vue');
    expect(src).toContain("!id.startsWith('spatial-')");
    expect(src).toContain('spatialDone');
    expect(src).toContain('../styles/mobile-fullscreen-v15.css');
    expect(src).toContain('route:guided-companion');
    expect(src).toContain('route:weekend-pack');
  });

  it('App.vue 懒加载挂载全部 6 个 v15 全屏页面并接入完整回调与热力图路由跳转，且新页面均无 <dialog>', () => {
    const src = readPortalFile('src/App.vue');
    for (const token of [
      'SpatialStrategyLab',
      'ChineseGardenClozePage',
      'ChineseCustomDictationPage',
      'ChinesePoetryQuizPage',
      'GuidedCompanionPage',
      'WeekendPackPage',
      'recordGardenClozeSession',
      'recordGuidedSessionComplete',
      "case 'spatial-strategy':",
      "case 'chinese-garden-cloze':",
      "case 'guided-companion':",
      "case 'weekend-pack':"
    ]) {
      expect(src).toContain(token);
    }

    expect(src).toContain(':mastered-ids="state.chinese.poetryMasteredIds"');
    expect(src).toContain('markPoetryMastered');

    const poetryPageSrc = readPortalFile('src/components/ChinesePoetryQuizPage.vue');
    expect(poetryPageSrc).toContain('masteredIds?: string[]');
    expect(poetryPageSrc).toContain('masteredIds: roundMasteredIds');

    for (const rel of [
      'src/components/SpatialStrategyLab.vue',
      'src/components/ChineseGardenClozePage.vue',
      'src/components/ChineseCustomDictationPage.vue',
      'src/components/ChinesePoetryQuizPage.vue',
      'src/components/GuidedCompanionPage.vue',
      'src/components/WeekendPackPage.vue'
    ]) {
      expect(readPortalFile(rel)).not.toMatch(/<dialog\b/);
    }
  });

  it('vite.config.ts 包含 2 个 v15 独立数据分包，sw.js 升级至 v15 缓存桶', () => {
    const viteSrc = readPortalFile('vite.config.ts');
    expect(viteSrc).toContain('math-spatial-strategy-data');
    expect(viteSrc).toContain('spatialStrategyLevels');
    expect(viteSrc).toContain('chinese-garden-cloze-data');
    expect(viteSrc).toContain('chineseGardenCloze');

    const swSrc = readPortalFile('public/sw.js');
    expect(swSrc).toMatch(/star-island-pages-v1[567]/);
    expect(swSrc).toMatch(/star-island-assets-v1[567]/);
    expect(swSrc).not.toContain('star-island-pages-v14');
    expect(swSrc).not.toContain('star-island-assets-v14');
  });

  it('grade4Heatmap 扩容至 44 节点（数学 26 + 语文 12 + 英语 6）并正确追踪 spatial-* 与 gardenClozeStats', () => {
    let state = createDefaultState();
    const emptyReport = buildGrade4Heatmap(state, null);

    expect(emptyReport.summary.totalNodes).toBe(44);
    const allNodes = emptyReport.subjects.flatMap((s) => s.nodes);
    const spatialNode = allNodes.find((n) => n.id === 'math-lab-spatial-strategy');
    const gardenNode = allNodes.find((n) => n.id === 'chinese-garden-cloze');

    expect(spatialNode).toBeDefined();
    expect(spatialNode?.shortCode).toBe('实验室·7');
    expect(spatialNode?.label).toBe('空间与策略');
    expect(spatialNode?.targetAction).toBe('route:spatial-strategy');
    expect(spatialNode?.status).toBe('weak');

    expect(gardenNode).toBeDefined();
    expect(gardenNode?.categoryLabel).toBe('园地填空');
    expect(gardenNode?.label).toBe('16 单元日积月累');
    expect(gardenNode?.targetAction).toBe('route:chinese-garden-cloze');
    expect(gardenNode?.status).toBe('weak');

    // 通关 9 个 spatial-* 关（9/15 = 60%）并掌握 20 道园地填空后均应变为 mastered
    for (let i = 1; i <= 9; i += 1) {
      state = recordLevelCompletion(state, `spatial-view-${i}`, 2, '2026-12-22');
    }
    state.chinese.gardenClozeStats = {
      sessions: 2,
      totalAnswered: 20,
      totalCorrect: 20,
      masteredIds: Array.from({ length: 20 }, (_, i) => `gc-4u-${i + 1}`),
      lastDate: '2026-12-22'
    };

    const updated = buildGrade4Heatmap(state, null);
    const updatedNodes = updated.subjects.flatMap((s) => s.nodes);
    expect(updatedNodes.find((n) => n.id === 'math-lab-spatial-strategy')?.status).toBe('mastered');
    expect(updatedNodes.find((n) => n.id === 'chinese-garden-cloze')?.status).toBe('mastered');
  });
});
