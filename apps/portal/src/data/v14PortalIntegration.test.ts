import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  chineseToolToRouteName,
  isSamePortalLocation,
  parsePortalLocationFromHash,
  serializePortalLocationToHash,
  type PortalLocation
} from '../utils/portalRouter';

const PORTAL_ROOT = resolve(__dirname, '../..');

function readPortalFile(relPath: string): string {
  return readFileSync(resolve(PORTAL_ROOT, relPath), 'utf8');
}

describe('羊驼学习机 v14 全站集成护栏', () => {
  it('5 个新全屏路由（含 portfolio 子 Tab）双向往返解析与序列化完全一致', () => {
    const cases: Array<{ hash: string; expected: PortalLocation }> = [
      {
        hash: '#/math/number-division',
        expected: { route: { name: 'number-division' }, tab: 'math' }
      },
      {
        hash: '#/math/thinking-models',
        expected: { route: { name: 'thinking-models' }, tab: 'math' }
      },
      {
        hash: '#/chinese/char-annotation',
        expected: { route: { name: 'chinese-char-annotation' }, tab: 'chinese' }
      },
      {
        hash: '#/chinese/portfolio',
        expected: { route: { name: 'chinese-portfolio' }, tab: 'chinese' }
      },
      {
        hash: '#/chinese/portfolio/dictation',
        expected: {
          route: { name: 'chinese-portfolio', initialTab: 'dictation' },
          tab: 'chinese'
        }
      },
      {
        hash: '#/chinese/portfolio/recordings',
        expected: {
          route: { name: 'chinese-portfolio', initialTab: 'recordings' },
          tab: 'chinese'
        }
      },
      {
        hash: '#/mistake-sprint',
        expected: { route: { name: 'mistake-sprint' }, tab: 'ai' }
      }
    ];

    for (const item of cases) {
      const parsed = parsePortalLocationFromHash(item.hash, 'ai');
      expect(parsed).toEqual(item.expected);
      expect(serializePortalLocationToHash(item.expected)).toBe(item.hash);
    }

    expect(chineseToolToRouteName('char-annotation')).toBe('chinese-char-annotation');
    expect(chineseToolToRouteName('portfolio')).toBe('chinese-portfolio');
    expect(
      serializePortalLocationToHash({
        route: { name: 'chinese-portfolio', initialTab: 'imitations' },
        tab: 'chinese'
      })
    ).toBe('#/chinese/portfolio');
    expect(
      isSamePortalLocation(
        { route: { name: 'chinese-portfolio' }, tab: 'chinese' },
        { route: { name: 'chinese-portfolio', initialTab: 'imitations' }, tab: 'chinese' }
      )
    ).toBe(true);
    expect(
      isSamePortalLocation(
        { route: { name: 'chinese-portfolio', initialTab: 'dictation' }, tab: 'chinese' },
        { route: { name: 'chinese-portfolio', initialTab: 'recordings' }, tab: 'chinese' }
      )
    ).toBe(false);
  });

  it('ChineseStudio.vue 已彻底迁出词句作品集弹窗并接入易错字批注与作品集路由入口', () => {
    const src = readPortalFile('src/components/ChineseStudio.vue');
    expect(src).not.toContain('portfolioDialogRef');
    expect(src).not.toContain('cn-portfolio-dialog-title');
    expect(src).not.toContain('openPortfolioDialog');
    expect(src).toContain("emit('openChineseTool', 'char-annotation')");
    expect(src).toContain("emit('openChineseTool', 'portfolio')");
  });

  it('GrowthReportView.vue 在主线统计中严格排除 numdiv-/think- 并嵌入 Grade4HeatmapSection', () => {
    const src = readPortalFile('src/components/GrowthReportView.vue');
    expect(src).toContain("!id.startsWith('numdiv-')");
    expect(src).toContain("!id.startsWith('think-')");
    expect(src).toContain('Grade4HeatmapSection');
    expect(src).toContain("emit('navigateHeatmapTarget'");
  });

  it('App.vue 挂载 5 个新全屏页面、统一热力图目标跳转及业务闭环回调，且新全屏页均无 <dialog> 弹窗', () => {
    const src = readPortalFile('src/App.vue');
    expect(src).toContain('NumberDivisionLab');
    expect(src).toContain('ThinkingModelLab');
    expect(src).toContain('ChineseCharAnnotationPage');
    expect(src).toContain('ChinesePortfolioPage');
    expect(src).toContain('MistakeSprintPage');
    expect(src).toContain('handleNavigateHeatmapTarget');
    expect(src).toContain('recordCharAnnotationSession');
    expect(src).toContain('recordMistakeSprintClear');

    for (const rel of [
      'src/components/NumberDivisionLab.vue',
      'src/components/ThinkingModelLab.vue',
      'src/components/ChineseCharAnnotationPage.vue',
      'src/components/ChinesePortfolioPage.vue',
      'src/components/MistakeSprintPage.vue'
    ]) {
      expect(readPortalFile(rel)).not.toMatch(/<dialog\b/);
    }
  });

  it('sw.js 已升级至 v14+ 缓存桶，vite.config.ts 包含 3 个新独立数据分包', () => {
    const swSrc = readPortalFile('public/sw.js');
    expect(swSrc).toMatch(/star-island-pages-v1[4567]/);
    expect(swSrc).toMatch(/star-island-assets-v1[4567]/);
    expect(swSrc).not.toContain("star-island-pages-v13");
    expect(swSrc).not.toContain("star-island-assets-v13");

    const viteSrc = readPortalFile('vite.config.ts');
    expect(viteSrc).toContain('math-number-division-data');
    expect(viteSrc).toContain('math-thinking-model-data');
    expect(viteSrc).toContain('chinese-char-annotation-data');
  });
});
