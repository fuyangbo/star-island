import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import {
  ENGLISH_VOCAB_CHALLENGE_BANK,
  VOCAB_CHALLENGE_STORAGE_PREFIX,
  buildSafePreAnswerSpeechText,
  filterVocabChallengeQuestions,
  markVocabChallengeRoundCompleted,
  pickVocabChallengeDeck,
  readVocabChallengeProgress,
  recordVocabChallengeAnswer,
  vocabChallengeStorageKey
} from './englishVocabChallenge';
import {
  READING_GRADE_FILTERS,
  allEnglishReadingPassages,
  englishReadingPassages,
  englishReadingPassages4A,
  filterReadingPassagesByGrade,
  splitParagraphByEvidence
} from './englishReadingPassages';
import { wipeSharedAuthCaches } from './account';
import EnglishVocabChallengeLab from './components/EnglishVocabChallengeLab.vue';
import EnglishReadingQuizLab from './components/EnglishReadingQuizLab.vue';
import PhonicsGrammarLab from './components/PhonicsGrammarLab.vue';
import ListeningRadioModal from './components/ListeningRadioModal.vue';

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

describe('v17 Module 1: PEP 4A+4B 词汇选不同类 & 语境选词（48 题）校验', () => {
  it('共 48 题唯一 ID，4A/4B 各 24 题覆盖全部 12 单元，两类题答案索引严格均衡 [6,6,6,6] 且防剧透', () => {
    expect(ENGLISH_VOCAB_CHALLENGE_BANK).toHaveLength(48);

    const oddList = filterVocabChallengeQuestions('all', 'odd-one-out');
    const ctxList = filterVocabChallengeQuestions('all', 'context-pick');
    expect(oddList).toHaveLength(24);
    expect(ctxList).toHaveLength(24);

    expect(filterVocabChallengeQuestions('4A', 'all')).toHaveLength(24);
    expect(filterVocabChallengeQuestions('4B', 'all')).toHaveLength(24);

    // 4A U1~U6 与 4B U1~U6 全部 12 个单元在两类题中均有覆盖
    for (const term of ['4A', '4B'] as const) {
      for (const unit of [1, 2, 3, 4, 5, 6] as const) {
        const oddUnit = oddList.filter((q) => q.term === term && q.unit === unit);
        const ctxUnit = ctxList.filter((q) => q.term === term && q.unit === unit);
        expect(oddUnit.length, `${term} U${unit} odd-one-out`).toBe(2);
        expect(ctxUnit.length, `${term} U${unit} context-pick`).toBe(2);
      }
    }

    const seenIds = new Set<string>();
    const oddDist = [0, 0, 0, 0];
    const ctxDist = [0, 0, 0, 0];

    for (const q of ENGLISH_VOCAB_CHALLENGE_BANK) {
      expect(seenIds.has(q.id), `duplicate id: ${q.id}`).toBe(false);
      seenIds.add(q.id);

      expect(q.options).toHaveLength(4);
      expect(q.optionMeanings).toHaveLength(4);
      expect(new Set(q.options.map((o) => o.trim().toLowerCase())).size).toBe(4);
      expect([0, 1, 2, 3]).toContain(q.answerIndex);
      expect(q.explanation.trim().length).toBeGreaterThan(8);
      expect(q.vocabTarget.en.trim().length).toBeGreaterThan(1);
      expect(q.vocabTarget.zh.trim().length).toBeGreaterThan(0);

      for (const opt of q.options) {
        expect(opt).not.toMatch(/[\u4e00-\u9fa5]/);
      }

      const targetEn = q.vocabTarget.en.trim().toLowerCase();
      if (q.kind === 'odd-one-out') {
        oddDist[q.answerIndex] = (oddDist[q.answerIndex] ?? 0) + 1;
        expect((q.majorityCategory ?? '').trim().length).toBeGreaterThan(1);
        expect((q.oddCategory ?? '').trim().length).toBeGreaterThan(1);
        const matchesOption = q.options.some((opt) => {
          const low = opt.trim().toLowerCase();
          return low.includes(targetEn) || targetEn.includes(low);
        });
        expect(
          matchesOption,
          `${q.id} vocabTarget "${q.vocabTarget.en}" 必须出现在本题选项中`
        ).toBe(true);
      } else {
        ctxDist[q.answerIndex] = (ctxDist[q.answerIndex] ?? 0) + 1;
        expect(q.prompt).toContain('____');
        expect(q.prompt).not.toMatch(/[\u4e00-\u9fa5]/);
        expect((q.resolvedSentence ?? '').trim().length).toBeGreaterThan(10);
        expect((q.zhSentence ?? '').trim().length).toBeGreaterThan(4);
        expect(
          (q.resolvedSentence ?? '').toLowerCase().includes(targetEn),
          `${q.id} vocabTarget "${q.vocabTarget.en}" 必须与本题完整句内容关联`
        ).toBe(true);
        // 作答前朗读文本不得剧透正确答案句子
        const preSpeech = buildSafePreAnswerSpeechText(q);
        expect(preSpeech).not.toBe(q.resolvedSentence);
      }
    }

    expect(oddDist).toEqual([6, 6, 6, 6]);
    expect(ctxDist).toEqual([6, 6, 6, 6]);
  });

  it('pickVocabChallengeDeck 按册别与题型抽取 8 题无重复，且混合模式均衡抽取 4 选不同类 + 4 语境选词', () => {
    const mixed = pickVocabChallengeDeck('all', 'all', 8, 2026);
    expect(mixed).toHaveLength(8);
    expect(new Set(mixed.map((q) => q.id)).size).toBe(8);
    expect(mixed.filter((q) => q.kind === 'odd-one-out')).toHaveLength(4);
    expect(mixed.filter((q) => q.kind === 'context-pick')).toHaveLength(4);

    const deck4A = pickVocabChallengeDeck('4A', 'odd-one-out', 8, 108);
    expect(deck4A).toHaveLength(8);
    expect(deck4A.every((q) => q.term === '4A' && q.kind === 'odd-one-out')).toBe(true);

    const deck4B = pickVocabChallengeDeck('4B', 'context-pick', 8, 209);
    expect(deck4B).toHaveLength(8);
    expect(deck4B.every((q) => q.term === '4B' && q.kind === 'context-pick')).toBe(true);
  });

  it('按 childId 严格隔离持久化 star-english:v17-vocab-challenge:*，且退出登录时自动清理并保留护眼设置', () => {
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
      expect(vocabChallengeStorageKey('child-4a')).toBe(
        `${VOCAB_CHALLENGE_STORAGE_PREFIX}child-4a`
      );
      expect(vocabChallengeStorageKey('')).toBe(`${VOCAB_CHALLENGE_STORAGE_PREFIX}guest`);

      recordVocabChallengeAnswer('child-4a', 'vc-odd-01', true, '2026-12-22', mockStorage);
      recordVocabChallengeAnswer('child-4a', 'vc-ctx-13', false, '2026-12-22', mockStorage);
      recordVocabChallengeAnswer('child-4a', 'invalid-id', true, '2026-12-22', mockStorage);
      markVocabChallengeRoundCompleted('child-4a', '2026-12-22', mockStorage);

      const progA = readVocabChallengeProgress('child-4a', mockStorage);
      const progB = readVocabChallengeProgress('child-4b', mockStorage);

      expect(progA.masteredIds).toEqual(['vc-odd-01']);
      expect(progA.wrongIds).toEqual(['vc-ctx-13']);
      expect(progA.roundsCompleted).toBe(1);
      expect(progB.masteredIds).toEqual([]);
      expect(progB.roundsCompleted).toBe(0);

      localMap.set('star-os:eye-care', '1');
      wipeSharedAuthCaches();
      expect(localMap.has(vocabChallengeStorageKey('child-4a'))).toBe(false);
      expect(localMap.get('star-os:eye-care')).toBe('1');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('v17 Module 2: 4 篇 PEP 4A 单元主题分级阅读与 evidence 精确子串校验', () => {
  it('新增 4 篇四上同步短文（共 12 篇），原有 8 篇零破坏，且每题 evidence 均为原文精确子串', () => {
    expect(englishReadingPassages).toHaveLength(8);
    expect(englishReadingPassages4A).toHaveLength(4);
    expect(allEnglishReadingPassages).toHaveLength(12);
    expect(READING_GRADE_FILTERS.map((f) => f.id)).toEqual([
      'all',
      '四上同步',
      '四下冲刺',
      '五上衔接'
    ]);
    expect(filterReadingPassagesByGrade('四上同步')).toHaveLength(4);

    expect(englishReadingPassages4A.map((p) => p.title)).toEqual([
      'My New Classroom',
      "What's in My Schoolbag?",
      'My Best Friend',
      "Dinner's Ready"
    ]);

    const seenPassageIds = new Set(englishReadingPassages.map((p) => p.id));
    const seenQuestionIds = new Set(
      englishReadingPassages.flatMap((p) => p.questions.map((q) => q.id))
    );

    for (const passage of englishReadingPassages4A) {
      expect(passage.gradeLabel).toBe('四上同步');
      expect(seenPassageIds.has(passage.id)).toBe(false);
      seenPassageIds.add(passage.id);

      expect(passage.paragraphs.length).toBeGreaterThanOrEqual(2);
      expect(passage.paragraphs.length).toBeLessThanOrEqual(3);
      expect(passage.translations).toHaveLength(passage.paragraphs.length);
      expect(passage.keyWords.length).toBeGreaterThanOrEqual(4);
      expect(passage.keyWords.length).toBeLessThanOrEqual(6);
      expect(passage.questions).toHaveLength(3);

      for (const q of passage.questions) {
        expect(seenQuestionIds.has(q.id), `duplicate q id: ${q.id}`).toBe(false);
        seenQuestionIds.add(q.id);
        expect(q.answerIndex).toBeGreaterThanOrEqual(0);
        expect(q.answerIndex).toBeLessThan(q.options.length);

        const matchedPara = passage.paragraphs.find((para) => para.includes(q.evidence));
        expect(
          matchedPara,
          `evidence must be exact substring in ${passage.id}: ${q.evidence}`
        ).toBeDefined();

        const segs = splitParagraphByEvidence(matchedPara!, q.evidence);
        expect(segs.some((s) => s.highlighted && s.text === q.evidence)).toBe(true);
      }
    }
  });
});

describe('v17 Module 3: 去 <dialog> 全屏电台、孩子极简专注模式与静态安全审计', () => {
  it('ListeningRadioModal 彻底移除 <dialog>，采用全屏覆盖层 + aria-modal + Esc 关闭 + 滚动锁定清理', async () => {
    const radioSrc = readFileSync(
      resolve(srcDir, 'components/ListeningRadioModal.vue'),
      'utf8'
    );
    expect(radioSrc).not.toMatch(/<dialog\b/i);
    expect(radioSrc).toContain('position: fixed');
    expect(radioSrc).toContain('inset: 0');
    expect(radioSrc).toContain('aria-modal="true"');
    expect(radioSrc).toContain("event.key === 'Escape'");
    expect(radioSrc).toContain('lockBodyScroll');
    expect(radioSrc).toContain('unlockBodyScroll');
    expect(radioSrc).toContain('onBeforeUnmount');
    expect(radioSrc).toContain('removeEventListener');

    const closedHtml = await renderComponent(ListeningRadioModal, {
      open: false,
      initialChannel: 'all',
      childId: 'child-4a'
    });
    expect(closedHtml).not.toContain('英语磨耳朵电台');

    const openHtml = await renderComponent(ListeningRadioModal, {
      open: true,
      initialChannel: '4A',
      childId: 'child-4a'
    });
    expect(openHtml).toContain('radio-fullscreen');
    expect(openHtml).toContain('aria-modal="true"');
    expect(openHtml).toContain('英语磨耳朵电台');
    expect(openHtml).not.toContain('<dialog');
  });

  it('App.vue 接入 star-island:child-focus-mode 双向同步与专注桌面提示，保持 7 项导航定义不变', () => {
    const appSrc = readFileSync(resolve(srcDir, 'App.vue'), 'utf8');
    expect(appSrc).toContain("'star-island:child-focus-mode'");
    expect(appSrc).toContain("event.key === CHILD_FOCUS_MODE_STORAGE_KEY");
    expect(appSrc).toContain('已同步羊驼专注桌面');
    expect(appSrc).toContain('🧸');
    expect(appSrc).toContain('toggleChildFocusMode');

    const navBlock = appSrc.match(/const nav = \[([\s\S]*?)\];/)?.[1] ?? '';
    expect((navBlock.match(/id:\s*'/g) ?? []).length).toBe(7);
  });

  it('全量静态安全审计与 SSR 渲染：0 v-html/innerHTML/confirm/prompt/input/textarea/dialog，且作答前无剧透', async () => {
    const filesToAudit = [
      'englishVocabChallenge.ts',
      'components/EnglishVocabChallengeLab.vue',
      'englishReadingPassages.ts',
      'components/EnglishReadingQuizLab.vue',
      'components/PhonicsGrammarLab.vue',
      'components/ListeningRadioModal.vue',
      'App.vue'
    ];
    for (const rel of filesToAudit) {
      const src = readFileSync(resolve(srcDir, rel), 'utf8');
      expect(src, `forbidden API found in ${rel}`).not.toMatch(
        /v-html|innerHTML|window\.confirm|window\.prompt|\bconfirm\s*\(|\bprompt\s*\(/
      );
    }

    const vcSrc = readFileSync(
      resolve(srcDir, 'components/EnglishVocabChallengeLab.vue'),
      'utf8'
    );
    expect(vcSrc).not.toMatch(/<input\b|<textarea\b|<dialog\b/i);
    expect(vcSrc).toContain('speechSynthesis.cancel()');
    expect(vcSrc).toContain('onBeforeUnmount');
    expect(vcSrc).toContain('body.eye-care');
    expect(vcSrc).toContain('markCrossAppTaskDone');

    const labSrc = readFileSync(resolve(srcDir, 'components/PhonicsGrammarLab.vue'), 'utf8');
    const modeBarBlock = labSrc.match(/<div class="lab-mode-bar"[\s\S]*?<\/div>/)?.[0] ?? '';
    expect((modeBarBlock.match(/role="tab"/g) ?? []).length).toBe(4);
    expect(labSrc).toContain('词汇选不同类 &amp; 选词（4A+4B）');

    // SSR 验证 EnglishVocabChallengeLab：作答前绝不泄露分类对比或完整句解析
    const vcHtml = await renderComponent(EnglishVocabChallengeLab, {
      childId: 'child-4a',
      vocabItems: []
    });
    expect(vcHtml).toContain('PEP 4A+4B 考场高频词汇 48 题');
    expect(vcHtml).toContain('4A 上册（24）');
    expect(vcHtml).toContain('4B 下册（24）');
    expect(vcHtml).not.toContain('分类对比：');
    expect(vcHtml).not.toContain('完整句：');

    // SSR 验证 PhonicsGrammarLab 挂载第 4 子模式
    const labHtml = await renderComponent(PhonicsGrammarLab, {
      initialMode: 'phonics',
      initialPhonicsSubMode: 'vocab-challenge',
      childId: 'child-4a',
      vocabItems: []
    });
    expect(labHtml).toContain('词汇选不同类 &amp; 选词（4A+4B）');
    expect(labHtml).toContain('PEP 4A+4B 考场高频词汇 48 题');

    // SSR 验证 EnglishReadingQuizLab 支持四上同步筛选与 4 篇新短文
    const readingHtml = await renderComponent(EnglishReadingQuizLab, {
      childId: 'child-4a',
      vocabItems: []
    });
    expect(readingHtml).toContain('四上同步');
    expect(readingHtml).toContain('四下冲刺');
    expect(readingHtml).toContain('五上衔接');
    expect(readingHtml).toContain('My New Classroom');
    expect(readingHtml).toContain("Dinner&#39;s Ready");
  });
});
