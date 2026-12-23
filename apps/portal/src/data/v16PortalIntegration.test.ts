import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  createDefaultState,
  recordChineseMockExam,
  recordLevelCompletion,
  setChildFocusMode
} from '../store/progressStore';
import { buildGrade4Heatmap } from '../utils/grade4Heatmap';
import {
  chineseToolToRouteName,
  parsePortalLocationFromHash,
  serializePortalLocationToHash,
  type PortalLocation
} from '../utils/portalRouter';
import { CURRICULUM_CATALOG } from './curriculumCatalog';

const PORTAL_ROOT = resolve(__dirname, '../..');

function readPortalFile(relPath: string): string {
  return readFileSync(resolve(PORTAL_ROOT, relPath), 'utf8');
}

describe('羊驼学习机 v16 全站集成护栏', () => {
  it('3 条新全屏路由双向 parse / format 严格往返一致，语文工具映射完整', () => {
    const cases: Array<{ hash: string; expected: PortalLocation }> = [
      {
        hash: '#/math/angle-calc',
        expected: { route: { name: 'angle-calc' }, tab: 'math' }
      },
      {
        hash: '#/chinese/radio',
        expected: { route: { name: 'chinese-radio' }, tab: 'chinese' }
      },
      {
        hash: '#/chinese/mock-exam',
        expected: { route: { name: 'chinese-mock-exam' }, tab: 'chinese' }
      }
    ];

    for (const item of cases) {
      const parsed = parsePortalLocationFromHash(item.hash, 'ai');
      expect(parsed).toEqual(item.expected);
      expect(serializePortalLocationToHash(item.expected)).toBe(item.hash);
    }

    expect(chineseToolToRouteName('radio')).toBe('chinese-radio');
    expect(chineseToolToRouteName('mock-exam')).toBe('chinese-mock-exam');
  });

  it('ChineseStudio.vue 彻底 0 个 <dialog>，并挂载磨耳朵电台与语文期末模拟卷入口', () => {
    const src = readPortalFile('src/components/ChineseStudio.vue');
    expect(src).not.toMatch(/<dialog\b/i);
    expect(src).toContain("emit('openChineseTool', 'radio')");
    expect(src).toContain("emit('openChineseTool', 'mock-exam')");
    expect(src).toContain('磨耳朵电台');
    expect(src).toContain('期末综合模拟小测');
  });

  it('PortalHome.vue 含 childFocusMode 极简桌面与 PIN 点选解锁（零 window.prompt）且同步补齐量角器手术台入口', () => {
    const src = readPortalFile('src/components/PortalHome.vue');
    const codeOnly = src
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '');
    expect(src).toContain('childFocusMode');
    expect(src).toContain('toggleChildFocusMode');
    expect(src).toContain('pressPinDigit');
    expect(src).toContain('fm-pin-keypad');
    expect(codeOnly).not.toContain('window.prompt');
    expect(codeOnly).not.toMatch(/\bprompt\s*\(/);
    expect(src).toContain("emit('openAngleCalc')");

    let state = createDefaultState();
    expect(state.childFocusMode).toBe(false);
    state = setChildFocusMode(state, true);
    expect(state.childFocusMode).toBe(true);
    state = setChildFocusMode(state, false);
    expect(state.childFocusMode).toBe(false);
  });

  it('GrowthReportView.vue 的 totalDone 严格排除 angcalc-*，并展示量角与括号手术台和语文模拟卷进度', () => {
    const src = readPortalFile('src/components/GrowthReportView.vue');
    expect(src).toContain("!id.startsWith('angcalc-')");
    expect(src).toContain('angcalcDone');
    expect(src).toContain('ANGLE_CALC_TOTAL');
    expect(src).toContain('chineseMockExamCount');
  });

  it('App.vue 与 MathWorkshopHub.vue 完整挂载 3 条新全屏页面、极简桌面回调与热力图路由，新全屏页均无 <dialog>', () => {
    const appSrc = readPortalFile('src/App.vue');
    for (const token of [
      'AngleCalcLab',
      'ChineseAudioRadioPage',
      'ChineseMockExamPage',
      'recordChineseMockExam',
      'setChildFocusMode',
      '@toggle-child-focus-mode="handleToggleChildFocusMode"',
      "case 'angle-calc':",
      "case 'chinese-radio':",
      "case 'chinese-mock-exam':"
    ]) {
      expect(appSrc).toContain(token);
    }

    const mathHubSrc = readPortalFile('src/components/MathWorkshopHub.vue');
    expect(mathHubSrc).toContain("emit('openAngleCalc')");
    expect(mathHubSrc).toContain('angleCalcDoneCount');

    for (const rel of [
      'src/components/AngleCalcLab.vue',
      'src/components/ChineseAudioRadioPage.vue',
      'src/components/ChineseMockExamPage.vue'
    ]) {
      const pageSrc = readPortalFile(rel);
      expect(pageSrc).not.toMatch(/<dialog\b/i);
      expect(pageSrc).not.toContain('v-html');
      expect(pageSrc).not.toContain('innerHTML');
      expect(pageSrc).not.toContain('window.prompt');
    }
  });

  it('grade4Heatmap 扩容至 44 格（数学 26 + 语文 12 + 英语 6）并验证 pendingUnitIds 纸质错题降黄与回绿闭环', () => {
    let state = createDefaultState();
    const emptyReport = buildGrade4Heatmap(state, null);

    expect(emptyReport.summary.totalNodes).toBe(44);
    const mathGroup = emptyReport.subjects.find((s) => s.id === 'math')!;
    const zhGroup = emptyReport.subjects.find((s) => s.id === 'chinese')!;
    const enGroup = emptyReport.subjects.find((s) => s.id === 'english')!;
    expect(mathGroup.nodes).toHaveLength(26);
    expect(zhGroup.nodes).toHaveLength(12);
    expect(enGroup.nodes).toHaveLength(6);

    const angleNode = mathGroup.nodes.find((n) => n.id === 'math-lab-angle-calc');
    const mockNode = zhGroup.nodes.find((n) => n.id === 'chinese-mock-exam');
    expect(angleNode?.shortCode).toBe('实验室·8');
    expect(angleNode?.label).toBe('量角与括号运算');
    expect(angleNode?.targetAction).toBe('route:angle-calc');
    expect(angleNode?.status).toBe('weak');

    expect(mockNode?.shortCode).toBe('期末模考');
    expect(mockNode?.label).toBe('语文 20 分钟模拟卷');
    expect(mockNode?.targetAction).toBe('route:chinese-mock-exam');
    expect(mockNode?.status).toBe('weak');

    // 通关 9 关 angcalc-*（9/15 = 60%）与完成 1 次 90 分语文模拟卷均应绿灯达标
    for (let i = 1; i <= 9; i += 1) {
      state = recordLevelCompletion(state, `angcalc-angle-${i}`, 2, '2026-12-22');
    }
    state = recordChineseMockExam(state, {
      id: 'cme-v16-1',
      term: '4u',
      score: 90,
      total: 100,
      durationSec: 600,
      completedAt: '2026-12-22T08:00:00.000Z'
    }).state;

    // 把四上 U3（角的度量）全部 3 关打通关 -> 原状态应为 mastered
    const g4uU3Levels = CURRICULUM_CATALOG.filter((c) => c.unitId === 'g4u-u3');
    for (const lv of g4uU3Levels) {
      state = recordLevelCompletion(state, lv.id, 3, '2026-12-22');
    }

    const greenReport = buildGrade4Heatmap(state, {
      math: { status: 'connected', pendingUnitIds: [] }
    });
    expect(greenReport.subjects[0]!.nodes.find((n) => n.id === 'math-lab-angle-calc')?.status).toBe('mastered');
    expect(greenReport.subjects[1]!.nodes.find((n) => n.id === 'chinese-mock-exam')?.status).toBe('mastered');
    expect(greenReport.subjects[0]!.nodes.find((n) => n.id === 'math-unit-g4u-u3')?.status).toBe('mastered');

    // 纸质错题本回流 g4u-u3 -> 强制降黄，标记 hasPendingMistake，并补充引导文案
    const downgraded = buildGrade4Heatmap(state, {
      math: { status: 'connected', pendingUnitIds: ['g4u-u3'] }
    });
    const u3Downgraded = downgraded.subjects[0]!.nodes.find((n) => n.id === 'math-unit-g4u-u3')!;
    expect(u3Downgraded.status).toBe('learning');
    expect(u3Downgraded.hasPendingMistake).toBe(true);
    expect(u3Downgraded.tip).toContain('纸质错题本有本单元待复习错题，去错题本掌握后自动回绿');

    // 纸质错题掌握清空后 -> 自动回绿
    const recovered = buildGrade4Heatmap(state, {
      math: { status: 'connected', pendingUnitIds: [] }
    });
    const u3Recovered = recovered.subjects[0]!.nodes.find((n) => n.id === 'math-unit-g4u-u3')!;
    expect(u3Recovered.status).toBe('mastered');
    expect(u3Recovered.hasPendingMistake).toBe(false);
  });

  it('vite.config.ts 包含 2 个 v16 数据分包，sw.js 升级至 v16 缓存桶，math-paper vitest 纳入 src 测试', () => {
    const viteSrc = readPortalFile('vite.config.ts');
    expect(viteSrc).toContain('math-angle-calc-data');
    expect(viteSrc).toContain('angleCalcLevels');
    expect(viteSrc).toContain('chinese-mock-exam-data');
    expect(viteSrc).toContain('chineseMockExam');
    expect(viteSrc).toContain('chineseRadioPlaylist');

    const swSrc = readPortalFile('public/sw.js');
    expect(swSrc).toMatch(/star-island-pages-v1[6-8]/);
    expect(swSrc).toMatch(/star-island-assets-v1[6-8]/);
    expect(swSrc).not.toContain('star-island-pages-v15');
    expect(swSrc).not.toContain('star-island-assets-v15');

    const mathPaperVitestSrc = readFileSync(
      resolve(PORTAL_ROOT, '../math-paper/vitest.config.ts'),
      'utf8'
    );
    expect(mathPaperVitestSrc).toContain('src/**/*.test.ts');
  });
});
