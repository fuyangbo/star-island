import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import {
  ENGLISH_SPEAKING_SENTENCES,
  ENGLISH_WH_SPRINT_BANK,
  SPEAKING_SPRINT_STORAGE_PREFIX,
  WH_CATEGORY_META,
  filterSpeakingSentences,
  filterWhQuestions,
  markWhRoundCompleted,
  pickWhSprintDeck,
  readSpeakingSprintProgress,
  recordSpeakingSentenceCheckin,
  recordWhQuestionResult,
  speakingSprintStorageKey,
  type WhCategoryId
} from './englishSpeakingSprint';
import { wipeSharedAuthCaches } from './account';
import EnglishSpeakingSprintLab from './components/EnglishSpeakingSprintLab.vue';
import PhonicsGrammarLab from './components/PhonicsGrammarLab.vue';

const srcDir = dirname(fileURLToPath(import.meta.url));

const originalWindow = (globalThis as { window?: unknown }).window;
if (!originalWindow) {
  (globalThis as { window?: unknown }).window = {};
}

afterAll(() => {
  if (originalWindow === undefined) {
    delete (globalThis as { window?: unknown }).window;
  } else {
    (globalThis as { window?: unknown }).window = originalWindow;
  }
});

async function renderComponent(
  component: Parameters<typeof h>[0],
  props: Record<string, unknown>
): Promise<string> {
  const app = createSSRApp({
    render: () => h(component, props)
  });
  return renderToString(app);
}

describe('v16 Module 1: PEP 4A+4B 48 句高频原声跟读库校验', () => {
  it('包含 48 句唯一 ID（4A spk-4a-01..24 + 4B spk-4b-01..24），每册 U1~U6 各 4 句，字段齐全', () => {
    expect(ENGLISH_SPEAKING_SENTENCES).toHaveLength(48);

    const list4A = ENGLISH_SPEAKING_SENTENCES.filter((s) => s.term === '4A');
    const list4B = ENGLISH_SPEAKING_SENTENCES.filter((s) => s.term === '4B');
    expect(list4A).toHaveLength(24);
    expect(list4B).toHaveLength(24);

    const seenIds = new Set<string>();
    const seenEn = new Set<string>();

    list4A.forEach((item, idx) => {
      expect(item.id).toBe(`spk-4a-${String(idx + 1).padStart(2, '0')}`);
    });
    list4B.forEach((item, idx) => {
      expect(item.id).toBe(`spk-4b-${String(idx + 1).padStart(2, '0')}`);
    });

    for (const term of ['4A', '4B'] as const) {
      for (const unit of [1, 2, 3, 4, 5, 6] as const) {
        const unitItems = filterSpeakingSentences(term, unit);
        expect(unitItems, `${term} U${unit} should have 4 sentences`).toHaveLength(4);
      }
    }

    for (const item of ENGLISH_SPEAKING_SENTENCES) {
      expect(seenIds.has(item.id)).toBe(false);
      seenIds.add(item.id);
      expect(seenEn.has(item.en)).toBe(false);
      seenEn.add(item.en);

      expect(item.unitLabel.trim().length).toBeGreaterThan(3);
      expect(item.en.trim().length).toBeGreaterThan(6);
      expect(item.zh.trim().length).toBeGreaterThan(3);
      expect(item.stressTip.trim().length).toBeGreaterThan(6);
      expect(item.sceneTag.trim().length).toBeGreaterThan(1);
      expect(item.vocabTarget.en.trim().length).toBeGreaterThan(1);
      expect(item.vocabTarget.zh.trim().length).toBeGreaterThan(1);
    }
  });
});

describe('v16 Module 2: 24 题四年级考场易混问句速刷题库校验', () => {
  it('包含 24 题（wh-01..24），严格覆盖 8 大易混疑问词类各 3 题，correctIndex 均衡 [6,6,6,6]，无重复选项且防剧透', () => {
    expect(ENGLISH_WH_SPRINT_BANK).toHaveLength(24);
    expect(WH_CATEGORY_META).toHaveLength(8);

    const expectedCategories: WhCategoryId[] = [
      'what-time',
      'what-colour',
      'weather',
      'whose',
      'how-much',
      'how-many',
      'where',
      'is-are-this-these'
    ];
    expect(WH_CATEGORY_META.map((m) => m.id)).toEqual(expectedCategories);

    const categoryCount = new Map<WhCategoryId, number>();
    const correctDist = [0, 0, 0, 0];
    const seenIds = new Set<string>();

    ENGLISH_WH_SPRINT_BANK.forEach((q, idx) => {
      expect(q.id).toBe(`wh-${String(idx + 1).padStart(2, '0')}`);
      expect(seenIds.has(q.id)).toBe(false);
      seenIds.add(q.id);

      expect(['4A', '4B']).toContain(q.term);
      expect(['q-to-a', 'a-to-q']).toContain(q.direction);
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options.map((o) => o.trim().toLowerCase())).size).toBe(4);
      expect([0, 1, 2, 3]).toContain(q.correctIndex);

      // 防剧透：英文题干不含中文字符，也不含口诀/音标
      expect(q.promptEn).not.toMatch(/[\u4e00-\u9fa5]/);
      expect(q.promptEn).not.toMatch(/\/[eæaɪəʊʌɔɜɑ]/);
      expect(q.zhPair.trim().length).toBeGreaterThan(5);
      expect(q.whTip.trim().length).toBeGreaterThan(10);
      expect(q.audioQa.trim().length).toBeGreaterThan(10);
      expect(q.vocabTarget.en.trim().length).toBeGreaterThan(1);
      expect(q.vocabTarget.zh.trim().length).toBeGreaterThan(1);

      categoryCount.set(q.category, (categoryCount.get(q.category) ?? 0) + 1);
      correctDist[q.correctIndex] = (correctDist[q.correctIndex] ?? 0) + 1;
    });

    for (const cat of expectedCategories) {
      expect(categoryCount.get(cat), `category ${cat} must have 3 questions`).toBe(3);
    }

    expect(correctDist).toEqual([6, 6, 6, 6]);
    expect(filterWhQuestions('4A').length).toBeGreaterThanOrEqual(8);
    expect(filterWhQuestions('4B').length).toBeGreaterThanOrEqual(8);
  });

  it('pickWhSprintDeck 在 all / 4A / 4B 下均抽取 8 题不重复，且 all 覆盖全部 8 类', () => {
    const deckAll = pickWhSprintDeck('all', 8, 2026);
    expect(deckAll).toHaveLength(8);
    expect(new Set(deckAll.map((q) => q.id)).size).toBe(8);
    expect(new Set(deckAll.map((q) => q.category)).size).toBe(8);

    const deck4A = pickWhSprintDeck('4A', 8, 101);
    expect(deck4A).toHaveLength(8);
    expect(new Set(deck4A.map((q) => q.id)).size).toBe(8);
    expect(deck4A.every((q) => q.term === '4A')).toBe(true);

    const deck4B = pickWhSprintDeck('4B', 8, 202);
    expect(deck4B).toHaveLength(8);
    expect(new Set(deck4B.map((q) => q.id)).size).toBe(8);
    expect(deck4B.every((q) => q.term === '4B')).toBe(true);
  });
});

describe('v16 Module 3: childId 隔离持久化、登出清理、源码安全审计与 SSR 验证', () => {
  it('按 childId 严格隔离存储 star-english:v16-speaking-sprint:${safeChildId}，且登出自动清理并保留护眼设置', () => {
    const localMap = new Map<string, string>();
    const mockStorage = {
      get length() {
        return localMap.size;
      },
      key: (i: number) => [...localMap.keys()][i] ?? null,
      getItem: (k: string) => localMap.get(k) ?? null,
      setItem: (k: string, v: string) => localMap.set(k, v),
      removeItem: (k: string) => localMap.delete(k)
    };
    vi.stubGlobal('localStorage', mockStorage);
    vi.stubGlobal('sessionStorage', {
      get length() {
        return 0;
      },
      key: () => null,
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {}
    });

    try {
      expect(speakingSprintStorageKey('child-4a')).toBe(
        `${SPEAKING_SPRINT_STORAGE_PREFIX}child-4a`
      );
      expect(speakingSprintStorageKey('  ')).toBe(`${SPEAKING_SPRINT_STORAGE_PREFIX}guest`);

      recordSpeakingSentenceCheckin('child-4a', 'spk-4a-01', '2026-12-22', mockStorage);
      recordSpeakingSentenceCheckin('child-4a', 'spk-4b-11', '2026-12-22', mockStorage);
      recordSpeakingSentenceCheckin('child-4a', 'invalid-id', '2026-12-22', mockStorage);
      recordWhQuestionResult('child-4a', 'wh-01', true, '2026-12-22', mockStorage);
      recordWhQuestionResult('child-4a', 'wh-02', false, '2026-12-22', mockStorage);
      markWhRoundCompleted('child-4a', '2026-12-22', mockStorage);

      const progA = readSpeakingSprintProgress('child-4a', mockStorage);
      const progB = readSpeakingSprintProgress('child-4b', mockStorage);

      expect(progA.practicedSentenceIds).toEqual(['spk-4a-01', 'spk-4b-11']);
      expect(progA.masteredWhIds).toEqual(['wh-01']);
      expect(progA.whRoundsCompleted).toBe(1);

      expect(progB.practicedSentenceIds).toEqual([]);
      expect(progB.masteredWhIds).toEqual([]);
      expect(progB.whRoundsCompleted).toBe(0);

      // 登出清理验证
      localMap.set('star-os:eye-care', '1');
      wipeSharedAuthCaches();
      expect(localMap.has(speakingSprintStorageKey('child-4a'))).toBe(false);
      expect(localMap.get('star-os:eye-care')).toBe('1');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('源码审计：含 getTracks / revokeObjectURL / speechSynthesis 清理与护眼适配，0 v-html / 原生 input / dialog，顶层保持 4 主标签', () => {
    const filesToAudit = [
      'englishSpeakingSprint.ts',
      'components/EnglishSpeakingSprintLab.vue',
      'components/PhonicsGrammarLab.vue'
    ];
    for (const rel of filesToAudit) {
      const src = readFileSync(resolve(srcDir, rel), 'utf8');
      expect(src, `forbidden API found in ${rel}`).not.toMatch(
        /v-html|innerHTML|window\.confirm|window\.prompt|\bconfirm\s*\(|\bprompt\s*\(/
      );
    }

    const sprintSrc = readFileSync(
      resolve(srcDir, 'components/EnglishSpeakingSprintLab.vue'),
      'utf8'
    );
    expect(sprintSrc).not.toMatch(/<input\b|<textarea\b|<dialog\b/i);
    expect(sprintSrc).toContain('getTracks()');
    expect(sprintSrc).toContain('URL.revokeObjectURL');
    expect(sprintSrc).toContain('speechSynthesis.cancel()');
    expect(sprintSrc).toContain('onBeforeUnmount');
    expect(sprintSrc).toContain('body.eye-care');
    expect(sprintSrc).toContain('markCrossAppTaskDone');

    const labSrc = readFileSync(resolve(srcDir, 'components/PhonicsGrammarLab.vue'), 'utf8');
    const modeBarBlock = labSrc.match(/<div class="lab-mode-bar"[\s\S]*?<\/div>/)?.[0] ?? '';
    expect((modeBarBlock.match(/role="tab"/g) ?? []).length).toBe(4);
    expect(labSrc).toContain('48 句跟读 &amp; 易混问句（4A+4B）');
  });

  it('SSR 正常渲染跟读对比与易混问句速刷，且作答前严格防剧透', async () => {
    const speakingHtml = await renderComponent(EnglishSpeakingSprintLab, {
      childId: 'child-4a',
      vocabItems: [],
      initialMode: 'speaking'
    });
    expect(speakingHtml).toContain('48 句高频原声跟读对比');
    expect(speakingHtml).toContain('0.85x 慢速');
    expect(speakingHtml).toContain('1.0x 常速');
    expect(speakingHtml).toContain('录制我的跟读（本地对比，绝不上传）');
    expect(speakingHtml).toContain('我已开口跟读 2 遍');

    const whHtml = await renderComponent(EnglishSpeakingSprintLab, {
      childId: 'child-4a',
      vocabItems: [],
      initialMode: 'wh-sprint'
    });
    expect(whHtml).toContain('考场易混问句速刷');
    expect(whHtml).toContain('重抽 8 题新速刷');
    // 作答前严格防剧透：不得出现疑问词秒杀口诀、中文释义或朗读问答按钮
    expect(whHtml).not.toContain('疑问词秒杀口诀');
    expect(whHtml).not.toContain('中文释义：');
    expect(whHtml).not.toContain('朗读问答');

    const labHtml = await renderComponent(PhonicsGrammarLab, {
      initialMode: 'phonics',
      initialPhonicsSubMode: 'speaking-sprint',
      childId: 'child-4a',
      vocabItems: []
    });
    expect(labHtml).toContain('自然拼读音组');
    expect(labHtml).toContain('48 句跟读 &amp; 易混问句（4A+4B）');
    expect(labHtml).toContain('48 句高频原声跟读对比');
  });
});
