import { createPinia } from 'pinia';
import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { createMemoryHistory, createRouter } from 'vue-router';
import { describe, expect, it, vi } from 'vitest';
import Mistakes from '../pages/Mistakes.vue';
import mistakeDetailSource from '../pages/MistakeDetail.vue?raw';
import mistakesSource from '../pages/Mistakes.vue?raw';
import reviewsSource from '../pages/Reviews.vue?raw';
import grade4UnitsSource from './grade4Units.ts?raw';
import {
  createMathQuestionSpeaker,
  extractGrade4UnitIdsFromKnowledgePoints,
  formatMathTextForSpeech,
  GRADE4_LOWER_UNITS,
  GRADE4_UNITS,
  GRADE4_UPPER_UNITS,
  MAX_KNOWLEDGE_POINTS,
  matchesGrade4UnitFallback,
  suggestGrade4UnitsFromText,
  toggleGrade4UnitInKnowledgePoints,
  type SpeechUtteranceLike,
} from './grade4Units';

describe('grade4Units catalog and helpers', () => {
  it('defines all 17 unique Grade 4 PEP units aligned with grade4Heatmap', () => {
    expect(GRADE4_UNITS).toHaveLength(17);
    expect(GRADE4_UPPER_UNITS).toHaveLength(8);
    expect(GRADE4_LOWER_UNITS).toHaveLength(9);

    const expectedIds = [
      'g4u-u1',
      'g4u-u2',
      'g4u-u3',
      'g4u-u4',
      'g4u-u5',
      'g4u-u6',
      'g4u-u7',
      'g4u-u8',
      'g4d-u1',
      'g4d-u2',
      'g4d-u3',
      'g4d-u4',
      'g4d-u5',
      'g4d-u6',
      'g4d-u7',
      'g4d-u8',
      'g4d-u9',
    ];
    const actualIds = GRADE4_UNITS.map((u) => u.id);
    expect(actualIds).toEqual(expectedIds);
    expect(new Set(actualIds).size).toBe(17);

    const labels = GRADE4_UNITS.map((u) => u.label);
    const shortLabels = GRADE4_UNITS.map((u) => u.shortLabel);
    expect(new Set(labels).size).toBe(17);
    expect(new Set(shortLabels).size).toBe(17);

    for (const unit of GRADE4_UNITS) {
      expect(unit.label.length).toBeLessThanOrEqual(20);
      expect(unit.keywords.length).toBeGreaterThan(0);
      expect(extractGrade4UnitIdsFromKnowledgePoints([unit.label])).toEqual([
        unit.id,
      ]);
    }
  });

  it('extracts unit IDs from standard labels, short codes, and legacy keyword tags', () => {
    expect(
      extractGrade4UnitIdsFromKnowledgePoints([
        '四上·U6 除数是两位数的除法',
        '四下第5单元',
        '鸡兔同笼',
      ]),
    ).toEqual(['g4u-u6', 'g4d-u5', 'g4d-u9']);

    // 平均数与复式条形统计图应归类到四下 U8，而不是误判四上 U7
    expect(
      extractGrade4UnitIdsFromKnowledgePoints(['平均数', '复式条形统计图']),
    ).toEqual(['g4d-u8']);

    expect(extractGrade4UnitIdsFromKnowledgePoints(['试商'])).toEqual([
      'g4u-u6',
    ]);
    expect(extractGrade4UnitIdsFromKnowledgePoints([])).toEqual([]);
    expect(extractGrade4UnitIdsFromKnowledgePoints(undefined)).toEqual([]);
  });

  it('accurately suggests 1–2 Grade 4 units from question stem and notes text', () => {
    const cases: Array<{ text: string; expectedUnitId: string }> = [
      {
        text: '把 30500080 改写成用万作单位的近似数约是多少？',
        expectedUnitId: 'g4u-u1',
      },
      {
        text: '一块长方形果园长 400 米、宽 250 米，占地面积是多少公顷？合多少平方千米？',
        expectedUnitId: 'g4u-u2',
      },
      {
        text: '钟面上 3 时 30 分，时针和分针形成的夹角是锐角还是钝角？用量角器量一量。',
        expectedUnitId: 'g4u-u3',
      },
      {
        text: '一列火车速度是 125 千米/时，行驶 16 小时，一共行了多少千米？',
        expectedUnitId: 'g4u-u4',
      },
      {
        text: '过梯形上底的一个顶点画出梯形的高，并说明两条互相平行的边叫什么。',
        expectedUnitId: 'g4u-u5',
      },
      {
        text: '竖式计算 468 ÷ 24，四舍试商时初商偏大需要调商。',
        expectedUnitId: 'g4u-u6',
      },
      {
        text: '一只平底锅每次最多只能烙 2 张饼，两面都要烙，每面 3 分钟，烙 3 张饼最少需要几分钟？',
        expectedUnitId: 'g4u-u8',
      },
      {
        text: '用乘法分配律简便计算：99 × 38 + 38。',
        expectedUnitId: 'g4d-u3',
      },
      {
        text: '一个等腰三角形的顶角是 70°，它的一个底角是多少度？',
        expectedUnitId: 'g4d-u5',
      },
      {
        text: '笼子里有鸡和兔共 10 只，数一数一共有 28 条腿，鸡和兔各有多少只？',
        expectedUnitId: 'g4d-u9',
      },
    ];

    for (const sample of cases) {
      const suggestions = suggestGrade4UnitsFromText(sample.text);
      expect(suggestions.length).toBeGreaterThanOrEqual(1);
      expect(suggestions.length).toBeLessThanOrEqual(2);
      expect(suggestions[0]?.id).toBe(sample.expectedUnitId);
    }

    expect(suggestGrade4UnitsFromText('')).toEqual([]);
  });

  it('toggles unit tags with deduplication and enforces the 10-item knowledgePoints cap', () => {
    const added = toggleGrade4UnitInKnowledgePoints(['计算易错'], 'g4u-u6');
    expect(added).toEqual(['计算易错', '四上·U6 除数是两位数的除法']);

    const removed = toggleGrade4UnitInKnowledgePoints(added, 'g4u-u6');
    expect(removed).toEqual(['计算易错']);

    // 已满 10 条非单元自定义标签时，新勾选四年级单元仍严格 <= 10 条且保留新单元
    const fullCustom = Array.from({ length: 10 }, (_, i) => `自定义标签${i + 1}`);
    const afterAdd = toggleGrade4UnitInKnowledgePoints(fullCustom, 'g4d-u9');
    expect(afterAdd.length).toBeLessThanOrEqual(MAX_KNOWLEDGE_POINTS);
    expect(afterAdd).toContain('四下·U9 数学广角·鸡兔同笼');
    expect(new Set(afterAdd).size).toBe(afterAdd.length);

    // 连续添加 12 个四年级单元时，始终严格遵守 10 条上限且无重复
    let rolling: string[] = [];
    for (const unit of GRADE4_UNITS.slice(0, 12)) {
      rolling = toggleGrade4UnitInKnowledgePoints(rolling, unit.id);
      expect(rolling.length).toBeLessThanOrEqual(MAX_KNOWLEDGE_POINTS);
      expect(new Set(rolling).size).toBe(rolling.length);
      expect(rolling).toContain(unit.label);
    }
  });

  it('supports client-side fallback matching for legacy keyword tags and empty-tag stems', () => {
    expect(
      matchesGrade4UnitFallback(
        { knowledgePoints: ['试商'], stemText: '口算题' },
        'g4u-u6',
      ),
    ).toBe(true);
    expect(
      matchesGrade4UnitFallback(
        {
          knowledgePoints: [],
          stemText: '鸡和兔共 12 只，有 34 条腿，兔有几只？',
        },
        'g4d-u9',
      ),
    ).toBe(true);
    expect(
      matchesGrade4UnitFallback(
        { knowledgePoints: ['四上·U1 大数的认识'], stemText: '大数读写' },
        'g4d-u9',
      ),
    ).toBe(false);
  });

  it('gracefully degrades speech synthesis when unavailable and prevents overlapping audio when mocked', () => {
    // 1. Node/无 speechSynthesis 环境不抛错
    const unsupported = createMathQuestionSpeaker({ synthesis: null });
    expect(unsupported.supported).toBe(false);
    expect(unsupported.speak('25 × 4 = 100')).toBe(false);
    expect(() => unsupported.stop()).not.toThrow();
    expect(() => unsupported.dispose()).not.toThrow();

    // 2. 注入 mock SpeechSynthesis 验证 zh-CN、0.9x 语速、防串音 cancel 与 dispose
    const utterances: Array<{ text: string; u: SpeechUtteranceLike }> = [];
    const cancel = vi.fn();
    const speak = vi.fn((u: SpeechUtteranceLike) => {
      u.onstart?.();
    });
    const speaker = createMathQuestionSpeaker({
      synthesis: { cancel, speak },
      createUtterance: (text: string) => {
        const u: SpeechUtteranceLike = {
          lang: '',
          rate: 1,
          pitch: 1,
          onstart: null,
          onend: null,
          onerror: null,
        };
        utterances.push({ text, u });
        return u;
      },
    });

    expect(speaker.supported).toBe(true);
    const onEndFirst = vi.fn();
    expect(speaker.speak('125 × 8 = 1000', { onEnd: onEndFirst })).toBe(true);
    expect(utterances[0]?.text).toBe(formatMathTextForSpeech('125 × 8 = 1000'));
    expect(utterances[0]?.u.lang).toBe('zh-CN');
    expect(utterances[0]?.u.rate).toBe(0.9);
    expect(speaker.isSpeaking()).toBe(true);

    // 再次播报前先 cancel 上一条，且旧 utterance 结束回调不会污染新状态
    expect(speaker.speak('36 ÷ 4 = 9')).toBe(true);
    expect(cancel).toHaveBeenCalledTimes(2);
    utterances[0]?.u.onend?.();
    expect(onEndFirst).not.toHaveBeenCalled();
    expect(speaker.isSpeaking()).toBe(true);

    // dispose 严格取消播报并禁止后续播报
    speaker.dispose();
    expect(cancel).toHaveBeenCalledTimes(3);
    expect(speaker.isSpeaking()).toBe(false);
    expect(speaker.speak('不应播报')).toBe(false);
  });

  it('verifies Reviews.vue speech cleanup on unmount and zero forbidden APIs across modified files', () => {
    expect(reviewsSource).toContain('onBeforeUnmount');
    expect(reviewsSource).toContain('speaker.dispose()');
    expect(reviewsSource).toContain('朗读题目');
    expect(reviewsSource).toContain('遮盖旧错重做');
    expect(reviewsSource).toContain('本题所属四年级单元进度将同步回写到羊驼热力图');

    expect(mistakesSource).toContain('id="mistake-unit"');
    expect(mistakeDetailSource).toContain('已同步到羊驼热力图');

    const forbiddenPatterns = [
      /\bv-html\b/,
      /\binnerHTML\b/,
      /\bwindow\.confirm\b/,
      /\bwindow\.prompt\b/,
    ];
    const sources: Array<[string, string]> = [
      ['Reviews.vue', reviewsSource],
      ['Mistakes.vue', mistakesSource],
      ['MistakeDetail.vue', mistakeDetailSource],
      ['grade4Units.ts', grade4UnitsSource],
    ];

    for (const [name, content] of sources) {
      for (const pattern of forbiddenPatterns) {
        expect(
          pattern.test(content),
          `${name} must not contain forbidden pattern ${pattern}`,
        ).toBe(false);
      }
    }
  });

  it('renders Mistakes page via SSR with all 17 Grade 4 unit filter options', async () => {
    const app = createSSRApp(Mistakes);
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/mistakes', component: Mistakes },
        { path: '/papers/new', component: Mistakes },
      ],
    });
    await router.push('/mistakes');
    await router.isReady();
    app.use(createPinia());
    app.use(router);

    const html = await renderToString(app);
    expect(html).toContain('id="mistake-unit"');
    expect(html).toContain('全部单元');
    expect(html).toContain('四上·U1 大数的认识');
    expect(html).toContain('四下·U9 数学广角·鸡兔同笼');
  });
});
