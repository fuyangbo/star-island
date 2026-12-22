import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import {
  ENGLISH_FINAL_MOCK_PAPERS,
  ENGLISH_SENTENCE_ORDER_BANK,
  EXAM_SUITE_STORAGE_PREFIX,
  FINAL_MOCK_HISTORY_LIMIT,
  FINAL_MOCK_PART_META,
  buildExpectedSentence,
  evaluateFinalMockPaper,
  evaluateSentenceOrder,
  examSuiteStorageKey,
  markSentenceOrderRoundCompleted,
  pickSentenceOrderDeck,
  readExamSuiteProgress,
  recordFinalMockAttempt,
  recordSentenceOrderProgress,
  resolveDefaultFinalMockPaperId,
  splitUnderlineSegment,
  type FinalMockPartId
} from './englishExamSuite';
import { wipeSharedAuthCaches } from './account';
import EnglishSentenceOrderLab from './components/EnglishSentenceOrderLab.vue';
import EnglishFinalMockLab from './components/EnglishFinalMockLab.vue';
import PhonicsGrammarLab from './components/PhonicsGrammarLab.vue';
import EnglishListeningMockPage from './components/EnglishListeningMockPage.vue';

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

describe('v15 Module 1: PEP 4A+4B 连词成句 & 句型转换 30 题题库与评估引擎', () => {
  it('包含 30 题唯一 ID（so-01~so-30），4A/4B 各 15 题，order 18 题 + transform 12 题，且打乱严格有效不等于答案', () => {
    expect(ENGLISH_SENTENCE_ORDER_BANK).toHaveLength(30);
    expect(ENGLISH_SENTENCE_ORDER_BANK.filter((i) => i.term === '4A')).toHaveLength(15);
    expect(ENGLISH_SENTENCE_ORDER_BANK.filter((i) => i.term === '4B')).toHaveLength(15);
    expect(ENGLISH_SENTENCE_ORDER_BANK.filter((i) => i.kind === 'order')).toHaveLength(18);
    expect(ENGLISH_SENTENCE_ORDER_BANK.filter((i) => i.kind === 'transform')).toHaveLength(12);

    const seenIds = new Set<string>();
    const punctSet = new Set<string>();

    ENGLISH_SENTENCE_ORDER_BANK.forEach((item, idx) => {
      const expectedId = `so-${String(idx + 1).padStart(2, '0')}`;
      expect(item.id).toBe(expectedId);
      expect(seenIds.has(item.id)).toBe(false);
      seenIds.add(item.id);

      expect(item.unitLabel.trim().length).toBeGreaterThan(2);
      expect(item.promptZh.trim().length).toBeGreaterThan(2);
      expect(item.grammarRule.trim().length).toBeGreaterThan(5);
      expect(item.capitalTip.trim().length).toBeGreaterThan(5);
      expect(['.', '?', '!']).toContain(item.punctuation);
      punctSet.add(item.punctuation);

      if (item.kind === 'transform') {
        expect((item.sourceSentence ?? '').trim().length).toBeGreaterThan(4);
      }

      // 标准词序首字母必须大写，audioText 必须与拼装结果完全一致
      expect(item.targetWords.length).toBeGreaterThanOrEqual(4);
      const firstChar = item.targetWords[0]!.charAt(0);
      expect(firstChar >= 'A' && firstChar <= 'Z', `${item.id} first word must be capitalized`).toBe(
        true
      );
      expect(item.audioText).toBe(buildExpectedSentence(item));

      // scrambledWords 与 targetWords 词集一致（忽略大小写），且顺序绝不等于原答案顺序
      expect(item.scrambledWords).toHaveLength(item.targetWords.length);
      const targetLower = item.targetWords.map((w) => w.toLowerCase());
      const scrambledLower = item.scrambledWords.map((w) => w.toLowerCase());
      expect([...scrambledLower].sort()).toEqual([...targetLower].sort());
      expect(
        scrambledLower.join(' '),
        `${item.id} scrambledWords must not equal targetWords order`
      ).not.toBe(targetLower.join(' '));
    });

    // 覆盖三种句末标点
    expect(punctSet.has('.')).toBe(true);
    expect(punctSet.has('?')).toBe(true);
    expect(punctSet.has('!')).toBe(true);
  });

  it('evaluateSentenceOrder 独立精准检测词序、句首大写与句尾标点', () => {
    const item = ENGLISH_SENTENCE_ORDER_BANK.find((i) => i.id === 'so-04')!; // What is in your schoolbag?

    // 1. 全对
    const pass = evaluateSentenceOrder(item, item.targetWords, item.punctuation);
    expect(pass.orderOk).toBe(true);
    expect(pass.capitalOk).toBe(true);
    expect(pass.punctuationOk).toBe(true);
    expect(pass.allCorrect).toBe(true);

    // 2. 词序和标点正确，但首词未大写
    const lowerFirst = ['what', ...item.targetWords.slice(1)];
    const missCap = evaluateSentenceOrder(item, lowerFirst, item.punctuation);
    expect(missCap.orderOk).toBe(true);
    expect(missCap.capitalOk).toBe(false);
    expect(missCap.punctuationOk).toBe(true);
    expect(missCap.allCorrect).toBe(false);
    expect(missCap.capitalFeedback).toContain('大写');

    // 3. 词序和大写正确，但标点选错
    const wrongPunct = evaluateSentenceOrder(item, item.targetWords, '.');
    expect(wrongPunct.orderOk).toBe(true);
    expect(wrongPunct.capitalOk).toBe(true);
    expect(wrongPunct.punctuationOk).toBe(false);
    expect(wrongPunct.allCorrect).toBe(false);

    // 4. 词序打乱
    const wrongOrder = evaluateSentenceOrder(item, item.scrambledWords, item.punctuation);
    expect(wrongOrder.orderOk).toBe(false);
    expect(wrongOrder.allCorrect).toBe(false);
  });

  it('pickSentenceOrderDeck 默认按条件抽取 6 题且无重复', () => {
    const deckAll = pickSentenceOrderDeck('all', 'all', 6, 2026);
    expect(deckAll).toHaveLength(6);
    expect(new Set(deckAll.map((i) => i.id)).size).toBe(6);
    expect(deckAll.some((i) => i.kind === 'order')).toBe(true);
    expect(deckAll.some((i) => i.kind === 'transform')).toBe(true);

    const deck4B = pickSentenceOrderDeck('4B', 'transform', 6, 77);
    expect(deck4B).toHaveLength(6);
    expect(deck4B.every((i) => i.term === '4B' && i.kind === 'transform')).toBe(true);
  });
});

describe('v15 Module 2: 2 套 20 分钟 4A/4B 期末全真综合小测校验', () => {
  it('共 2 套（4A & 4B），每套固定 20 题、5 大题型各 4 题、总分 100、时长 20 分钟、选项索引 0/1/2/3 完全均衡', () => {
    expect(ENGLISH_FINAL_MOCK_PAPERS).toHaveLength(2);
    expect(ENGLISH_FINAL_MOCK_PAPERS.map((p) => p.term)).toEqual(['4A', '4B']);
    expect(resolveDefaultFinalMockPaperId('4a-u2-l1')).toBe('paper-4a');
    expect(resolveDefaultFinalMockPaperId('4b-u5-l2')).toBe('paper-4b');

    const expectedParts: FinalMockPartId[] = [
      'phonics',
      'grammar',
      'dialogue',
      'reading',
      'sentence-order'
    ];
    expect(FINAL_MOCK_PART_META.map((m) => m.id)).toEqual(expectedParts);

    for (const paper of ENGLISH_FINAL_MOCK_PAPERS) {
      expect(paper.durationSeconds).toBe(1200);
      expect(paper.totalPoints).toBe(100);
      expect(paper.questions).toHaveLength(20);

      const sumPoints = paper.questions.reduce((acc, q) => acc + q.points, 0);
      expect(sumPoints).toBe(100);

      // 短文词数在 60~80 词之间
      const wordCount = paper.readingPassage.text
        .trim()
        .split(/\s+/)
        .filter(Boolean).length;
      expect(wordCount, `${paper.id} reading passage word count=${wordCount}`).toBeGreaterThanOrEqual(60);
      expect(wordCount, `${paper.id} reading passage word count=${wordCount}`).toBeLessThanOrEqual(80);

      // 5 大题型各 4 题
      const partCounts = new Map<FinalMockPartId, number>();
      const answerDist = [0, 0, 0, 0];
      const seenIds = new Set<string>();

      paper.questions.forEach((q, idx) => {
        expect(q.index).toBe(idx + 1);
        expect(seenIds.has(q.id)).toBe(false);
        seenIds.add(q.id);
        expect(q.points).toBe(5);
        expect(q.options).toHaveLength(4);
        expect(new Set(q.options.map((o) => o.trim())).size).toBe(4);
        expect([0, 1, 2, 3]).toContain(q.answerIndex);
        expect(q.explanation.trim().length).toBeGreaterThan(8);
        expect(q.vocabTarget.en.trim().length).toBeGreaterThan(1);
        expect(q.vocabTarget.zh.trim().length).toBeGreaterThan(1);

        // 防剧透：题干不泄露音标或答案解析
        expect(q.prompt).not.toMatch(/\/[eæaɪəʊʌɔɜɑ]/);

        if (q.part === 'phonics') {
          expect(q.wordUnderlines).toHaveLength(4);
          for (const spec of q.wordUnderlines!) {
            expect(spec.word.includes(spec.underline)).toBe(true);
            const seg = splitUnderlineSegment(spec.word, spec.underline);
            expect(seg.match).toBe(spec.underline);
            expect(seg.before + seg.match + seg.after).toBe(spec.word);
          }
        }

        partCounts.set(q.part, (partCounts.get(q.part) ?? 0) + 1);
        answerDist[q.answerIndex] = (answerDist[q.answerIndex] ?? 0) + 1;
      });

      for (const pid of expectedParts) {
        expect(partCounts.get(pid), `${paper.id} part ${pid} should have 4 questions`).toBe(4);
      }

      // 正确项索引 0/1/2/3 严格均衡分布（各 5 题）
      expect(answerDist, `${paper.id} answer distribution must be balanced`).toEqual([5, 5, 5, 5]);
    }
  });

  it('evaluateFinalMockPaper 精准计算总分与五大题型细分得分', () => {
    const paper = ENGLISH_FINAL_MOCK_PAPERS[0]!;
    const allRight: Record<string, number> = {};
    for (const q of paper.questions) allRight[q.id] = q.answerIndex;

    const fullEval = evaluateFinalMockPaper(paper, allRight);
    expect(fullEval.score).toBe(100);
    expect(fullEval.correctCount).toBe(20);
    expect(fullEval.wrongIds).toEqual([]);
    expect(fullEval.partScores.every((p) => p.points === 20 && p.correct === 4)).toBe(true);

    // 故意错 3 题 -> 85 分
    const partialAnswers = { ...allRight };
    partialAnswers[paper.questions[0]!.id] = (paper.questions[0]!.answerIndex + 1) % 4;
    partialAnswers[paper.questions[5]!.id] = (paper.questions[5]!.answerIndex + 1) % 4;
    partialAnswers[paper.questions[19]!.id] = (paper.questions[19]!.answerIndex + 1) % 4;
    const partialEval = evaluateFinalMockPaper(paper, partialAnswers);
    expect(partialEval.score).toBe(85);
    expect(partialEval.correctCount).toBe(17);
    expect(partialEval.wrongIds).toHaveLength(3);
  });
});

describe('v15 Module 3: childId 隔离持久化、登出自动清理、安全审计与 SSR 验证', () => {
  it('按 childId 隔离存储，历史成绩上限 20 条，且登出时自动清理 star-english:v15-exam-suite:* 并保留护眼模式', () => {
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
      expect(examSuiteStorageKey('child-4a')).toBe(`${EXAM_SUITE_STORAGE_PREFIX}child-4a`);
      expect(examSuiteStorageKey('')).toBe(`${EXAM_SUITE_STORAGE_PREFIX}guest`);

      recordSentenceOrderProgress('child-4a', 'so-01', true, '2026-12-22', mockStorage);
      markSentenceOrderRoundCompleted('child-4a', '2026-12-22', mockStorage);

      // 连续写入 25 条历史记录，校验严格保留最近 20 条
      for (let i = 1; i <= 25; i += 1) {
        recordFinalMockAttempt(
          'child-4a',
          {
            id: `att-${i}`,
            paperId: i % 2 === 0 ? 'paper-4b' : 'paper-4a',
            term: i % 2 === 0 ? '4B' : '4A',
            title: 'Mock',
            score: 80 + (i % 4) * 5,
            correctCount: 16,
            total: 20,
            wrongIds: [],
            elapsedSeconds: 600,
            partScores: [],
            date: '2026-12-22'
          },
          mockStorage
        );
      }

      const progressA = readExamSuiteProgress('child-4a', mockStorage);
      const progressB = readExamSuiteProgress('child-4b', mockStorage);

      expect(progressA.masteredSentenceIds).toEqual(['so-01']);
      expect(progressA.sentenceRoundsCompleted).toBe(1);
      expect(progressA.finalMockHistory).toHaveLength(FINAL_MOCK_HISTORY_LIMIT);
      expect(progressA.finalMockHistory[0]!.id).toBe('att-25');

      // child-4b 严格隔离
      expect(progressB.masteredSentenceIds).toEqual([]);
      expect(progressB.finalMockHistory).toEqual([]);

      localMap.set('star-os:eye-care', '1');
      wipeSharedAuthCaches();

      expect(localMap.has(examSuiteStorageKey('child-4a'))).toBe(false);
      expect(localMap.get('star-os:eye-care')).toBe('1');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('源码红线静态审计：0 v-html/innerHTML/confirm/prompt、0 原生 input/textarea、完整打印竞态保护与 4 主 tab 零膨胀', () => {
    const filesToAudit = [
      'englishExamSuite.ts',
      'components/EnglishSentenceOrderLab.vue',
      'components/EnglishFinalMockLab.vue',
      'components/PhonicsGrammarLab.vue',
      'components/EnglishListeningMockPage.vue'
    ];

    for (const rel of filesToAudit) {
      const source = readFileSync(resolve(srcDir, rel), 'utf8');
      expect(source, `forbidden API found in ${rel}`).not.toMatch(
        /v-html|innerHTML|window\.confirm|window\.prompt|\bconfirm\s*\(|\bprompt\s*\(/
      );
    }

    // 两个新交互组件严格零原生 <input> / <textarea>
    for (const rel of [
      'components/EnglishSentenceOrderLab.vue',
      'components/EnglishFinalMockLab.vue'
    ]) {
      const src = readFileSync(resolve(srcDir, rel), 'utf8');
      expect(src, `native input/textarea forbidden in ${rel}`).not.toMatch(/<input\b|<textarea\b/i);
      expect(src).toContain('speechSynthesis.cancel()');
      expect(src).toContain('body.eye-care');
    }

    // 打印清理与竞态保护源码检查
    const finalMockSrc = readFileSync(resolve(srcDir, 'components/EnglishFinalMockLab.vue'), 'utf8');
    expect(finalMockSrc).toContain('<Teleport to="body">');
    expect(finalMockSrc).toContain('isUnmounted');
    expect(finalMockSrc).toContain('60_000');
    expect(finalMockSrc).toContain('afterprint');
    expect(finalMockSrc).toContain('clearInterval');
    expect(finalMockSrc).toContain('break-before: page');

    // PhonicsGrammarLab 仍严格为 4 个主 tab
    const labSrc = readFileSync(resolve(srcDir, 'components/PhonicsGrammarLab.vue'), 'utf8');
    const modeBarBlock = labSrc.match(/<div class="lab-mode-bar"[\s\S]*?<\/div>/)?.[0] ?? '';
    expect((modeBarBlock.match(/role="tab"/g) ?? []).length).toBe(4);
    expect(labSrc).toContain('连词成句 &amp; 句型（4A+4B）');
  });

  it('SSR 正常渲染词卡工坊、20 分钟期末综合小测及挂入入口，且交卷前严格防剧透', async () => {
    const soHtml = await renderComponent(EnglishSentenceOrderLab, {
      childId: 'child-4a',
      vocabItems: []
    });
    expect(soHtml).toContain('连词成句 &amp; 句型转换词卡工坊');
    expect(soHtml).toContain('Aa 首词大写');
    expect(soHtml).toContain('退一词');
    expect(soHtml).toContain('重排');
    expect(soHtml).toContain('句号（陈述句）');
    expect(soHtml).toContain('问号（疑问句）');
    expect(soHtml).toContain('感叹号（感叹句）');
    // 未提交前不得出现朗读标准句按钮或语法小口诀，严格防剧透
    expect(soHtml).not.toContain('听正确读音');
    expect(soHtml).not.toContain('语法小口诀');

    const fmHtml = await renderComponent(EnglishFinalMockLab, {
      childId: 'child-4a',
      childName: '小羊驼',
      schoolLesson: '4a-u1-l1',
      vocabItems: []
    });
    expect(fmHtml).toContain('4A 期末全真模拟（20 题 · 20 分钟）');
    expect(fmHtml).toContain('4B 期末全真模拟（20 题 · 20 分钟）');
    expect(fmHtml).toContain('20:00');
    expect(fmHtml).toContain('打印 A4 模拟卷 + 家长答案');
    expect(fmHtml).toContain('Part 1 · 语音辨音');
    expect(fmHtml).toContain('Part 4 · 短文阅读理解');
    expect(fmHtml).toContain('Part 5 · 连词成句实战');
    expect(fmHtml).toContain("Lily&#39;s School");
    // 交卷前不得剧透解析或短文中文大意
    expect(fmHtml).not.toContain('精讲解析：');
    expect(fmHtml).not.toContain('Part 4 短文中文大意复盘');

    // PhonicsGrammarLab 新增二级入口渲染
    const labHtml = await renderComponent(PhonicsGrammarLab, {
      initialMode: 'grammar',
      initialGrammarSubMode: 'sentence-order',
      childId: 'child-4a',
      vocabItems: []
    });
    expect(labHtml).toContain('连词成句 &amp; 句型（4A+4B）');
    expect(labHtml).toContain('连词成句 &amp; 句型转换词卡工坊');

    // EnglishListeningMockPage 顶部双模式切换（默认听力 + 可切期末全真综合小测）
    const mockFinalHtml = await renderComponent(EnglishListeningMockPage, {
      childId: 'child-4a',
      childName: '小羊驼',
      schoolLesson: '4b-u3-l1',
      initialMockMode: 'final-exam',
      vocabItems: []
    });
    expect(mockFinalHtml).toContain('跨单元听力小测');
    expect(mockFinalHtml).toContain('20 分钟 4A/4B 期末全真综合小测');
    expect(mockFinalHtml).toContain('PEP 4B 四年级下册期末全真综合小测');
  });
});
