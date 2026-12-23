import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  createDefaultState,
  importMergedBackupState,
  recordClassicBookResult,
  recordLevelCompletion
} from '../store/progressStore';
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

describe('羊驼学习机 v17 全站集成护栏（四年级终极收官 44 格热力图 + SW v17）', () => {
  it('3 条 v17 全屏路由双向 parse / serialize 严格往返一致，语文工具映射完整', () => {
    const cases: Array<{ hash: string; expected: PortalLocation }> = [
      {
        hash: '#/math/mul-chart',
        expected: { route: { name: 'mul-chart' }, tab: 'math' }
      },
      {
        hash: '#/chinese/classic-books',
        expected: { route: { name: 'chinese-classic-books' }, tab: 'chinese' }
      },
      {
        hash: '#/chinese/pinyin-sheet',
        expected: { route: { name: 'chinese-pinyin-sheet' }, tab: 'chinese' }
      }
    ];

    for (const item of cases) {
      const parsed = parsePortalLocationFromHash(item.hash, 'ai');
      expect(parsed).toEqual(item.expected);
      expect(serializePortalLocationToHash(item.expected)).toBe(item.hash);
    }

    expect(chineseToolToRouteName('classic-books')).toBe('chinese-classic-books');
    expect(chineseToolToRouteName('pinyin-sheet')).toBe('chinese-pinyin-sheet');
  });

  it('44 格四年级终极收官热力图（数学 26 + 语文 12 + 英语 6）准确追踪 mulchart-* 与 classicBookStats 变绿', () => {
    let state = createDefaultState();
    const emptyReport = buildGrade4Heatmap(state, null);

    expect(emptyReport.summary.totalNodes).toBe(44);
    const mathGroup = emptyReport.subjects.find((s) => s.id === 'math')!;
    const zhGroup = emptyReport.subjects.find((s) => s.id === 'chinese')!;
    const enGroup = emptyReport.subjects.find((s) => s.id === 'english')!;
    expect(mathGroup.nodes).toHaveLength(26);
    expect(zhGroup.nodes).toHaveLength(12);
    expect(enGroup.nodes).toHaveLength(6);

    const mulNode = mathGroup.nodes.find((n) => n.id === 'math-lab-mul-chart');
    expect(mulNode).toBeDefined();
    expect(mulNode?.shortCode).toBe('实验室·9');
    expect(mulNode?.label).toBe('乘法竖式与统计图');
    expect(mulNode?.targetAction).toBe('route:mul-chart');
    expect(mulNode?.progressText).toBe('0/15 关');
    expect(mulNode?.status).toBe('weak');

    const bookNode = zhGroup.nodes.find((n) => n.id === 'cn-classic-books');
    expect(bookNode).toBeDefined();
    expect(bookNode?.label).toBe('快乐读书吧名著');
    expect(bookNode?.targetAction).toBe('chinese:classic-books');
    expect(bookNode?.status).toBe('weak');

    // 部分通关 -> 黄灯 learning
    state = recordLevelCompletion(state, 'mulchart-1', 3, '2026-12-22');
    state = recordClassicBookResult(state, ['cbq-1', 'cbq-2'], 2, 8, 1, '2026-12-22').state;
    const midReport = buildGrade4Heatmap(state, null);
    expect(midReport.subjects[0]!.nodes.find((n) => n.id === 'math-lab-mul-chart')?.status).toBe('learning');
    expect(midReport.subjects[1]!.nodes.find((n) => n.id === 'cn-classic-books')?.status).toBe('learning');

    // 达标：mulchart 通关 9/15（60%）且快乐读书吧攻克 22/36 题 -> 绿灯 mastered
    for (let i = 2; i <= 9; i += 1) {
      state = recordLevelCompletion(state, `mulchart-${i}`, 3, '2026-12-22');
    }
    const mastered22 = Array.from({ length: 22 }, (_, i) => `cbq-${i + 1}`);
    state = recordClassicBookResult(state, mastered22, 8, 8, 2, '2026-12-22').state;

    const greenReport = buildGrade4Heatmap(state, null);
    const mulGreen = greenReport.subjects[0]!.nodes.find((n) => n.id === 'math-lab-mul-chart')!;
    const bookGreen = greenReport.subjects[1]!.nodes.find((n) => n.id === 'cn-classic-books')!;
    expect(mulGreen.status).toBe('mastered');
    expect(mulGreen.progressText).toBe('9/15 关');
    expect(bookGreen.status).toBe('mastered');
    expect(bookGreen.progressText).toContain('22/36');
  });

  it('GrowthReportView.vue 的 totalDone 严格排除 mulchart-*，并展示乘法统计图与快乐读书吧进度', () => {
    const src = readPortalFile('src/components/GrowthReportView.vue');
    expect(src).toContain("!id.startsWith('mulchart-')");
    expect(src).toContain('mulChartDone');
    expect(src).toContain('MUL_CHART_TOTAL');
    expect(src).toContain('classicBooksMasteredCount');
    expect(src).toContain('44 格考点热力图');
  });

  it('App.vue 懒加载挂载 3 个新页面、绑定 ParentCornerDialog @import-backup 与跨科摘要、识别全部新路由动作', () => {
    const appSrc = readPortalFile('src/App.vue');
    for (const token of [
      'MulChartLab',
      'ChineseClassicBooksPage',
      'ChinesePinyinSheetPage',
      'recordClassicBookResult',
      'importMergedBackupState',
      'handleCompleteMulChartLevel',
      'handleCompleteClassicBook',
      'handleSafeImportBackup',
      ':english-summary="englishSummary"',
      ':math-summary="mathSummary"',
      '@import-backup="handleSafeImportBackup"',
      "case 'mul-chart':",
      "case 'chinese-classic-books':",
      "case 'chinese-pinyin-sheet':",
      "tool === 'classic-books'",
      "tool === 'pinyin-sheet'"
    ]) {
      expect(appSrc).toContain(token);
    }

    // 校验 importMergedBackupState 合并 mulchart-* 与 classicBookStats 均无损保留
    let current = createDefaultState();
    current = recordLevelCompletion(current, 'mulchart-1', 3, '2026-12-21');
    let incoming = createDefaultState();
    incoming = recordLevelCompletion(incoming, 'mulchart-2', 3, '2026-12-22');
    incoming = recordClassicBookResult(incoming, ['cbq-1', 'cbq-2'], 2, 2, 2, '2026-12-22').state;
    const merged = importMergedBackupState(current, incoming);
    expect(merged.state.completedLevels['mulchart-1']).toBeDefined();
    expect(merged.state.completedLevels['mulchart-2']).toBeDefined();
    expect(merged.state.chinese.classicBookStats?.masteredIds).toEqual(
      expect.arrayContaining(['cbq-1', 'cbq-2'])
    );
  });

  it('MathWorkshopHub.vue 与 ChineseStudio.vue 挂载新入口，且 ChineseStudio.vue 与 3 个新全屏页严格 0 <dialog>', () => {
    const mathHubSrc = readPortalFile('src/components/MathWorkshopHub.vue');
    expect(mathHubSrc).toContain("emit('openMulChart')");
    expect(mathHubSrc).toContain('mulChartDoneCount');
    expect(mathHubSrc).toContain('17 单元互动教具 100% 覆盖');
    expect(mathHubSrc).toContain('三位数乘两位数 & 条形统计图');

    const chineseSrc = readPortalFile('src/components/ChineseStudio.vue');
    expect(chineseSrc).not.toMatch(/<dialog\b/i);
    expect(chineseSrc).toContain("emit('openChineseTool', 'classic-books')");
    expect(chineseSrc).toContain("emit('openChineseTool', 'pinyin-sheet')");
    expect(chineseSrc).toContain('快乐读书吧');
    expect(chineseSrc).toContain('分单元看拼音写词语');
    expect(chineseSrc).toContain('classicBooksMasteredCount');

    for (const rel of [
      'src/components/MulChartLab.vue',
      'src/components/ChineseClassicBooksPage.vue',
      'src/components/ChinesePinyinSheetPage.vue'
    ]) {
      const pageSrc = readPortalFile(rel);
      expect(pageSrc).not.toMatch(/<dialog\b/i);
      expect(pageSrc).not.toContain('v-html');
      expect(pageSrc).not.toContain('innerHTML');
      expect(pageSrc).not.toContain('window.prompt');
    }
  });

  it('vite.config.ts 新增 2 个 v17 数据分包，sw.js 升级至 v17 缓存桶', () => {
    const viteSrc = readPortalFile('vite.config.ts');
    expect(viteSrc).toContain("'/src/data/mulChartLevels.ts'");
    expect(viteSrc).toContain("'math-mul-chart-data'");
    expect(viteSrc).toContain("'/src/data/chineseClassicBooks.ts'");
    expect(viteSrc).toContain("'chinese-classic-books-data'");

    const swSrc = readPortalFile('public/sw.js');
    expect(swSrc).toMatch(/star-island-pages-v1[78]/);
    expect(swSrc).toMatch(/star-island-assets-v1[78]/);
    expect(swSrc).not.toContain('star-island-pages-v16');
    expect(swSrc).not.toContain('star-island-assets-v16');
  });
});
