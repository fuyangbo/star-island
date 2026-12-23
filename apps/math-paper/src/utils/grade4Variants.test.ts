import { createPinia, setActivePinia } from 'pinia';
import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App, { CHILD_FOCUS_MODE_KEY } from '../App.vue';
import appSource from '../App.vue?raw';
import Home from '../pages/Home.vue';
import homeSource from '../pages/Home.vue?raw';
import mistakeDetailSource from '../pages/MistakeDetail.vue?raw';
import Mistakes from '../pages/Mistakes.vue';
import mistakesSource from '../pages/Mistakes.vue?raw';
import reviewsSource from '../pages/Reviews.vue?raw';
import { GRADE4_UNITS } from './grade4Units';
import {
  getVariantQuestionsForUnit,
  GRADE4_VARIANT_BANK,
  pickVariantForMistake,
} from './grade4Variants';
import grade4VariantsSource from './grade4Variants.ts?raw';

function createMemoryStorage(initial: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
    clear: () => map.clear(),
  };
}

describe('grade4Variants offline engine & v17 math-paper upgrades', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('covers all 17 Grade 4 units with at least 2 unique variants each (>= 34 total)', () => {
    expect(GRADE4_VARIANT_BANK.length).toBeGreaterThanOrEqual(34);

    const ids = GRADE4_VARIANT_BANK.map((q) => q.id);
    expect(new Set(ids).size).toBe(GRADE4_VARIANT_BANK.length);

    for (const unit of GRADE4_UNITS) {
      const unitQuestions = getVariantQuestionsForUnit(unit.id);
      expect(
        unitQuestions.length,
        `Unit ${unit.id} (${unit.title}) must have >= 2 variant questions`,
      ).toBeGreaterThanOrEqual(2);

      for (const q of unitQuestions) {
        expect(q.unitId).toBe(unit.id);
        expect(q.unitLabel).toBe(unit.label);
      }
    }

    // 大小写不敏感与非法单元容错
    expect(getVariantQuestionsForUnit('G4U-U1').length).toBeGreaterThanOrEqual(
      2,
    );
    expect(getVariantQuestionsForUnit('non-existent')).toEqual([]);
  });

  it('guarantees unique options, valid and balanced answer indices, and non-empty pedagogy fields', () => {
    const indexCounts = [0, 0, 0, 0];

    for (const q of GRADE4_VARIANT_BANK) {
      expect(q.title.trim().length).toBeGreaterThanOrEqual(3);
      expect(q.question.trim().length).toBeGreaterThanOrEqual(8);
      expect(q.hint.trim().length).toBeGreaterThanOrEqual(8);
      expect(q.explanation.trim().length).toBeGreaterThanOrEqual(10);

      expect(q.options).toHaveLength(4);
      const trimmedOptions = q.options.map((opt) => opt.trim());
      for (const opt of trimmedOptions) {
        expect(opt.length).toBeGreaterThan(0);
      }
      expect(
        new Set(trimmedOptions).size,
        `Variant ${q.id} options must be distinct`,
      ).toBe(4);

      expect([0, 1, 2, 3]).toContain(q.correctIndex);
      indexCounts[q.correctIndex]! += 1;

      // 题干绝不能单独剧透正确答案（除非所有 4 个候选量都是题干给出的原始数据，如 4 条线段长度）
      const correctOption = trimmedOptions[q.correctIndex]!;
      const allOptionsListedInStem = trimmedOptions.every((opt) =>
        q.question.includes(opt),
      );
      if (correctOption.length >= 4 && !allOptionsListedInStem) {
        expect(
          q.question.includes(correctOption),
          `Variant ${q.id} stem should not spoil answer "${correctOption}"`,
        ).toBe(false);
      }
    }

    // 答案索引 0/1/2/3 分布均衡（34 题下每项应在 7..10 之间）
    for (const count of indexCounts) {
      expect(count).toBeGreaterThanOrEqual(7);
      expect(count).toBeLessThanOrEqual(10);
    }
  });

  it('independently verifies mathematical ground truth of variant answers', () => {
    const byId = new Map(GRADE4_VARIANT_BANK.map((q) => [q.id, q]));
    const answerOf = (id: string) => {
      const q = byId.get(id);
      expect(q, `Missing variant ${id}`).toBeDefined();
      return q!.options[q!.correctIndex];
    };

    // 四上 U1-U8 真值校验
    expect(answerOf('g4u-u1-v1')).toBe('5080000');
    expect(answerOf('g4u-u1-v2')).toBe(String(300000 + 4999));
    expect(answerOf('g4u-u2-v1')).toBe(`${(400 * 250) / 10000} 公顷`);
    expect(answerOf('g4u-u2-v2')).toBe(
      `${6 * 100} 公顷，${6 * 1000000} 平方米`,
    );
    expect(answerOf('g4u-u3-v1')).toBe(`${4 * (360 / 12)}°，钝角`);
    expect(answerOf('g4u-u3-v2')).toBe(`${(180 - 40) / 2}°`);
    expect(answerOf('g4u-u4-v1')).toBe(String(250 * 32));
    expect(answerOf('g4u-u4-v2')).toBe(`${240 * 15} 千米`);
    expect(answerOf('g4u-u5-v1')).toBe(`${Math.min(6, 8, 5, 9)} 厘米`);
    expect(answerOf('g4u-u5-v2')).toBe(`${(36 - 6 - 12) / 2} 厘米`);
    expect(answerOf('g4u-u6-v1')).toBe('4'); // 44 >= 35, 34 < 35
    expect(answerOf('g4u-u6-v2')).toBe(
      `商 ${Math.floor(470 / 50)} 余 ${470 % 50}`,
    );
    expect(answerOf('g4u-u7-v1')).toBe(`${40 / (15 / 3)} 格`);
    expect(answerOf('g4u-u7-v2')).toBe(`${7 * 4 - 4.5 * 4} 人`);
    expect(answerOf('g4u-u8-v1')).toBe(`${5 * 3} 分钟`);
    expect(answerOf('g4u-u8-v2')).toBe(`${1 + 1 + 8 + 1} 分钟`);

    // 四下 U1-U9 真值校验
    expect(answerOf('g4d-u1-v1')).toBe(String(360 / ((12 + 6) * 2)));
    expect(answerOf('g4d-u1-v2')).toContain(`${4 * 30 + 2 * 24} 元`);
    expect(answerOf('g4d-u2-v1')).toBe('3 个');
    expect(answerOf('g4d-u2-v2')).toBe('从上面看');
    expect(answerOf('g4d-u3-v1')).toContain(String(101 * 45));
    expect(answerOf('g4d-u3-v2')).toBe(String(125 * 32 * 25));
    expect(answerOf('g4d-u4-v1')).toBe(String(Number((0.365 * 100 / 10).toFixed(2))));
    expect(answerOf('g4d-u4-v2')).toBe((9.964).toFixed(1));
    expect(answerOf('g4d-u5-v1')).toBe(`${180 - 55 * 2}°`);
    expect(answerOf('g4d-u5-v2')).toBe(`${9 - 4 + 1} 厘米`);
    expect(answerOf('g4d-u6-v1')).toBe((10 - 3.65).toFixed(2));
    expect(answerOf('g4d-u6-v2')).toBe(`${20 - (8.45 + 3.55)} 元`);
    expect(answerOf('g4d-u7-v1')).toBe('正方形');
    expect(answerOf('g4d-u7-v2')).toBe(`${6 * 4} 平方厘米`);
    expect(answerOf('g4d-u8-v1')).toBe(`${92 * 3 - 89 - 93} 分`);
    expect(answerOf('g4d-u8-v2')).toContain('高于 142 厘米');
    expect(answerOf('g4d-u9-v1')).toBe(`${(34 - 12 * 2) / (4 - 2)} 只`);
    expect(answerOf('g4d-u9-v2')).toBe(
      `${10 - (10 * 5 - 36) / (5 + 2)} 题`,
    );
  });

  it('picks matching variants by unitIds, knowledgePoints, stem inference, fallback, and rotates via excludeIds', () => {
    // 1. 显式 knowledgePoints 命中
    const v1 = pickVariantForMistake({
      knowledgePoints: ['四下·U9 数学广角·鸡兔同笼'],
    });
    expect(v1.unitId).toBe('g4d-u9');

    // 2. excludeIds 支持「再换一道同源变式」且不重复
    const v2 = pickVariantForMistake({
      knowledgePoints: ['四下·U9 数学广角·鸡兔同笼'],
      excludeIds: [v1.id],
    });
    expect(v2.unitId).toBe('g4d-u9');
    expect(v2.id).not.toBe(v1.id);

    // 3. 所有同单元变式都轮换过后，优雅回绕且避免和上一道相同
    const v3 = pickVariantForMistake({
      knowledgePoints: ['四下·U9 数学广角·鸡兔同笼'],
      excludeIds: [v1.id, v2.id],
    });
    expect(v3.unitId).toBe('g4d-u9');
    expect(v3.id).toBe(v1.id);

    // 4. 未打标时通过题干智能推断单元
    const byStem = pickVariantForMistake({
      knowledgePoints: [],
      stemText: '一个等腰三角形的顶角是 80°，它的一个底角是多少度？',
    });
    expect(byStem.unitId).toBe('g4d-u5');

    // 5. 既无标签也无法从题干推断时，兜底返回四年级高频计算变式
    const fallback = pickVariantForMistake({
      knowledgePoints: [],
      stemText: '请仔细检查这道课堂思考题',
    });
    expect(fallback.id.length).toBeGreaterThan(0);
    expect(fallback.options).toHaveLength(4);
  });

  it('passes static security audit, zero <dialog> check, hasImage=false guards, and focus mode sync', () => {
    const forbiddenPatterns: Array<[string, RegExp]> = [
      ['v-html', /\bv-html\b/],
      ['innerHTML', /\binnerHTML\b/],
      ['window.confirm', /\bwindow\.confirm\b/],
      ['window.prompt', /\bwindow\.prompt\b/],
      ['<dialog>', /<dialog\b/i],
    ];

    const files: Array<[string, string]> = [
      ['grade4Variants.ts', grade4VariantsSource],
      ['Mistakes.vue', mistakesSource],
      ['MistakeDetail.vue', mistakeDetailSource],
      ['Reviews.vue', reviewsSource],
      ['Home.vue', homeSource],
      ['App.vue', appSource],
    ];

    for (const [name, content] of files) {
      for (const [label, pattern] of forbiddenPatterns) {
        expect(
          pattern.test(content),
          `${name} must not contain forbidden pattern ${label}`,
        ).toBe(false);
      }
    }

    // 无图手录题兼容审计：三处页面均检查 hasImage === false，避免发起 404 破图请求
    expect(mistakesSource).toContain("'/api/math/mistakes/quick'");
    expect(mistakesSource).toContain('item.hasImage === false');
    expect(mistakesSource).toContain('手录题面');
    expect(mistakeDetailSource).toContain('hasOriginalImage');
    expect(mistakeDetailSource).toContain('极速手录题面');
    expect(reviewsSource).toContain('hasImage === false');
    expect(reviewsSource).toContain('变式题举一反三');
    expect(reviewsSource).toContain('举一反三通过，不是背答案');

    // 孩子极简专注模式 localStorage + storage 事件清理审计
    expect(appSource).toContain('star-island:child-focus-mode');
    expect(appSource).toContain("addEventListener('storage'");
    expect(appSource).toContain("removeEventListener('storage'");
  });

  it('auto-expands quick-entry inline form on /mistakes?quick=1 via SSR', async () => {
    const app = createSSRApp(Mistakes);
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/mistakes', component: Mistakes },
        { path: '/papers/new', component: Mistakes },
      ],
    });
    await router.push('/mistakes?quick=1');
    await router.isReady();
    app.use(createPinia());
    app.use(router);

    const html = await renderToString(app);
    expect(html).toContain('id="mp-quick-entry-panel"');
    expect(html).toContain('30 秒极速录一题');
    expect(html).toContain('id="quick-stem"');
    expect(html).toContain('id="quick-unit"');
    expect(html).toContain('id="quick-answer"');
    expect(html).toContain('一键入库并加入今日复习');
  });

  it('simplifies navigation and collapses parent cards when child focus mode is enabled', async () => {
    const storage = createMemoryStorage({ [CHILD_FOCUS_MODE_KEY]: '1' });
    vi.stubGlobal('localStorage', storage);
    vi.stubGlobal('window', { localStorage: storage });

    const pinia = createPinia();
    setActivePinia(pinia);

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', component: Home },
        { path: '/mistakes', component: Mistakes },
        { path: '/reviews/today', component: Home },
        { path: '/print', component: Home },
        { path: '/settings', component: Home },
        { path: '/papers/new', component: Home },
      ],
    });
    await router.push('/');
    await router.isReady();

    const app = createSSRApp(App);
    app.use(pinia);
    app.use(router);
    const html = await renderToString(app);

    // 顶栏显示「🧸 专注」开关且为激活态
    expect(html).toContain('🧸');
    expect(html).toContain('专注');
    expect(html).toContain('孩子极简专注模式已开启');
    expect(html).toContain('30 秒极速录一题');

    // 侧栏与底栏仅保留 首页 / 错题库 / 复习，隐藏 打印 / 设置
    expect(html).toContain('href="/mistakes"');
    expect(html).toContain('href="/reviews/today"');
    expect(html).not.toContain('href="/print"');
    expect(html).not.toContain('href="/settings"');
    expect(html).not.toContain('让每次判断有依据');
  });
});
