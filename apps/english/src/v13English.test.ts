import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { chapters } from '../../api/src/english/curriculum.ts';
import {
  GRADE4_WORD_FORM_CATEGORIES,
  WORD_FORMS_STORAGE_PREFIX,
  getWordFormQuestionsByCategory,
  markWordFormRoundCompleted,
  pickGrade4QuickDeck,
  readWordFormsProgress,
  recordWordFormAnswer,
  wordFormCategories,
  wordFormQuestions,
  type WordFormCategory
} from './englishWordForms';
import {
  DEFAULT_LISTENING_MOCK_SCOPE,
  EASY_SENTENCE_ZH,
  LISTENING_MOCK_SCOPES,
  LISTENING_MOCK_STORAGE_PREFIX,
  generateListeningMockPaper,
  readListeningMockHistory,
  resolveDefaultListeningScope,
  saveListeningMockAttempt,
  type ListeningMockScope
} from './englishListeningMock';
import { wipeSharedAuthCaches } from './account';
import PhonicsGrammarLab from './components/PhonicsGrammarLab.vue';
import EnglishListeningMockPage from './components/EnglishListeningMockPage.vue';
import CurriculumPage from './components/CurriculumPage.vue';

const srcDir = dirname(fileURLToPath(import.meta.url));
const publicDir = resolve(srcDir, '../public');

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

describe('v13 Module 1: Grade-4 Core Word Forms 60-Question Practice', () => {
  it('contains exactly 60 unique questions across 6 categories (10 each) with deduplicated 4 options and valid answerIndex', () => {
    expect(wordFormCategories).toHaveLength(6);
    expect(wordFormQuestions).toHaveLength(60);

    const expectedCategories: WordFormCategory[] = [
      'plural',
      'be-verb',
      'pronoun',
      'verb-s-ing',
      'article-demo',
      'grade5-ext'
    ];
    expect(wordFormCategories.map((c) => c.id)).toEqual(expectedCategories);

    for (const cat of expectedCategories) {
      const group = getWordFormQuestionsByCategory(cat);
      expect(group, `category ${cat} must have 10 questions`).toHaveLength(10);
    }

    const seenIds = new Set<string>();
    wordFormQuestions.forEach((q, idx) => {
      expect(seenIds.has(q.id), `duplicate word-form question id: ${q.id}`).toBe(false);
      seenIds.add(q.id);

      expect(q.options).toHaveLength(4);
      const uniqueOptions = new Set(q.options.map((opt) => opt.trim().toLowerCase()));
      expect(uniqueOptions.size, `options must be deduplicated for ${q.id}`).toBe(4);

      expect(q.answerIndex).toBeGreaterThanOrEqual(0);
      expect(q.answerIndex).toBeLessThanOrEqual(3);
      expect(Number.isInteger(q.answerIndex)).toBe(true);
      expect(q.prompt.trim().length).toBeGreaterThan(0);
      expect(q.ruleTip.trim().length).toBeGreaterThan(0);
      expect(q.vocabWord.en.trim().length).toBeGreaterThan(0);
      expect(q.vocabWord.zh.trim().length).toBeGreaterThan(0);

      // First 50 are Grade 4 core; last 10 are Grade 5 extension
      if (idx < 50) {
        expect(q.isGrade5Ext, `question #${idx + 1} (${q.id}) must be Grade 4 core`).toBe(false);
        expect(q.category).not.toBe('grade5-ext');
      } else {
        expect(q.isGrade5Ext, `question #${idx + 1} (${q.id}) must be Grade 5 ext`).toBe(true);
        expect(q.category).toBe('grade5-ext');
      }
    });
  });

  it('draws default Grade-4 10-question quick deck strictly from the first 50 questions balanced across 5 Grade-4 categories', () => {
    const first50Ids = new Set(wordFormQuestions.slice(0, 50).map((q) => q.id));

    for (const seed of [1, 42, 2026, 9999]) {
      const deck = pickGrade4QuickDeck(10, seed);
      expect(deck).toHaveLength(10);
      const uniqueIds = new Set(deck.map((q) => q.id));
      expect(uniqueIds.size).toBe(10);

      const perCatCount = new Map<WordFormCategory, number>();
      for (const q of deck) {
        expect(first50Ids.has(q.id), `quick deck must stay inside first 50: ${q.id}`).toBe(true);
        expect(q.isGrade5Ext).toBe(false);
        perCatCount.set(q.category, (perCatCount.get(q.category) ?? 0) + 1);
      }

      for (const cat of GRADE4_WORD_FORM_CATEGORIES) {
        expect(perCatCount.get(cat), `balanced 2 questions for ${cat}`).toBe(2);
      }
    }
  });

  it('isolates word-form progress per child in localStorage', () => {
    const map = new Map<string, string>();
    const store = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => {
        map.set(k, v);
      },
      removeItem: (k: string) => {
        map.delete(k);
      }
    };

    recordWordFormAnswer('child-4a', 'wf-plural-01', true, '2026-12-21', store);
    recordWordFormAnswer('child-4a', 'wf-be-02', false, '2026-12-21', store);
    markWordFormRoundCompleted('child-4a', '2026-12-21', store);

    recordWordFormAnswer('child-4b', 'wf-art-01', true, '2026-12-21', store);

    const progressA = readWordFormsProgress('child-4a', store);
    const progressB = readWordFormsProgress('child-4b', store);

    expect(progressA.correctIds).toEqual(['wf-plural-01']);
    expect(progressA.attemptedIds).toContain('wf-be-02');
    expect(progressA.roundsCompleted).toBe(1);
    expect(progressB.correctIds).toEqual(['wf-art-01']);
    expect(progressB.roundsCompleted).toBe(0);
  });
});

describe('v13 Module 2: Cross-Unit Listening Mock Exam & 100% Real Audio Verification', () => {
  it('covers 100% of 64 chapters easySentences translations and defaults to Grade-4 scopes', () => {
    expect(DEFAULT_LISTENING_MOCK_SCOPE).toBe('4A+4B');
    expect(LISTENING_MOCK_SCOPES.map((s) => s.id)).toEqual(['4A+4B', '4A', '4B', '5A', '5B']);
    expect(resolveDefaultListeningScope('4a-u2-l1')).toBe('4A');
    expect(resolveDefaultListeningScope('4b-u6-l3')).toBe('4B');
    expect(resolveDefaultListeningScope('5a-u1-l1')).toBe('4A+4B');
    expect(resolveDefaultListeningScope('')).toBe('4A+4B');

    expect(chapters).toHaveLength(64);
    for (const ch of chapters) {
      const zhList = EASY_SENTENCE_ZH[ch.id];
      expect(zhList, `missing EASY_SENTENCE_ZH for ${ch.id}`).toBeDefined();
      expect(zhList).toHaveLength(ch.easySentences.length);
      for (const zh of zhList!) {
        expect(zh.trim().length).toBeGreaterThan(2);
      }
    }
  });

  it('generates valid 10-question papers for 4A / 4B / 4A+4B / 5A / 5B where 100% of referenced .m4a files exist on disk', () => {
    const allScopes: ListeningMockScope[] = ['4A', '4B', '4A+4B', '5A', '5B'];

    for (const scope of allScopes) {
      for (const seed of [7, 108, 2026]) {
        const paper = generateListeningMockPaper(scope, { seed, baseUrl: '/english/' });
        expect(paper.scope).toBe(scope);
        expect(paper.totalPoints).toBe(100);
        expect(paper.questions).toHaveLength(10);

        const part1 = paper.questions.filter((q) => q.part === 'word');
        const part2 = paper.questions.filter((q) => q.part === 'easy-sentence');
        const part3 = paper.questions.filter((q) => q.part === 'challenge-tf');
        expect(part1).toHaveLength(4);
        expect(part2).toHaveLength(3);
        expect(part3).toHaveLength(3);

        // Part 3 must include both True and False
        const tfAnswers = new Set(part3.map((q) => q.answerIndex));
        expect(tfAnswers.has(0) && tfAnswers.has(1)).toBe(true);

        const qIds = new Set<string>();
        for (const q of paper.questions) {
          expect(qIds.has(q.id)).toBe(false);
          qIds.add(q.id);

          if (q.part === 'challenge-tf') {
            expect(q.options).toHaveLength(2);
            expect(q.statementZh?.trim().length).toBeGreaterThan(2);
          } else {
            expect(q.options).toHaveLength(4);
          }
          expect(new Set(q.options).size).toBe(q.options.length);
          expect(q.answerIndex).toBeGreaterThanOrEqual(0);
          expect(q.answerIndex).toBeLessThan(q.options.length);

          // Disk existence check for primary question audio
          expect(q.audioPath).toMatch(/^\/audio\/games\/[45][ab]-u\d-l\d-(word|easy-sentence|challenge-sentence)-\d\.m4a$/);
          expect(q.audioUrl).toBe(`/english${q.audioPath}`);
          const absAudio = resolve(publicDir, q.audioPath.replace(/^\//, ''));
          expect(existsSync(absAudio), `missing audio file on disk: ${absAudio}`).toBe(true);
          expect(statSync(absAudio).size, `audio file too small: ${absAudio}`).toBeGreaterThan(500);

          // Disk existence check for linked vocab audio
          const absVocabAudio = resolve(publicDir, q.vocabTarget.audio.replace(/^\//, ''));
          expect(existsSync(absVocabAudio), `missing vocab audio on disk: ${absVocabAudio}`).toBe(true);
        }
      }
    }
  });

  it('verifies all 64 chapters game audio pools (word / easy-sentence / challenge-sentence) exist on disk', () => {
    for (const ch of chapters) {
      for (let i = 0; i < ch.words.length; i += 1) {
        const p = resolve(publicDir, `audio/games/${ch.id}-word-${i}.m4a`);
        expect(existsSync(p), `missing ${p}`).toBe(true);
      }
      for (let i = 0; i < ch.easySentences.length; i += 1) {
        const p = resolve(publicDir, `audio/games/${ch.id}-easy-sentence-${i}.m4a`);
        expect(existsSync(p), `missing ${p}`).toBe(true);
      }
      for (let i = 0; i < ch.sentences.length; i += 1) {
        const p = resolve(publicDir, `audio/games/${ch.id}-challenge-sentence-${i}.m4a`);
        expect(existsSync(p), `missing ${p}`).toBe(true);
      }
    }
  });
});

describe('v13 Auth cache symmetric wipe, security redlines, nav/tab caps, and SSR', () => {
  it('symmetrically wipes star-os:english-word-forms:* and star-os:english-listening-mock:* on logout while preserving eye-care', () => {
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
      recordWordFormAnswer('child-1', 'wf-plural-01', true, '2026-12-21', mockStorage);
      saveListeningMockAttempt(
        'child-1',
        {
          id: 'attempt-1',
          scope: '4A+4B',
          mode: 'exam',
          score: 90,
          correctCount: 9,
          total: 10,
          wrongCount: 1,
          date: '2026-12-21'
        },
        mockStorage
      );
      expect(readWordFormsProgress('child-1', mockStorage).correctIds).toEqual(['wf-plural-01']);
      expect(readListeningMockHistory('child-1', mockStorage)).toHaveLength(1);

      localMap.set('star-os:eye-care', '1');
      wipeSharedAuthCaches();

      expect(localMap.has(`${WORD_FORMS_STORAGE_PREFIX}child-1`)).toBe(false);
      expect(localMap.has(`${LISTENING_MOCK_STORAGE_PREFIX}child-1`)).toBe(false);
      expect(localMap.get('star-os:eye-care')).toBe('1');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('enforces 0 forbidden APIs, 7-item bottom nav, and 4-tab PhonicsGrammarLab', () => {
    const filesToAudit = [
      'englishWordForms.ts',
      'englishListeningMock.ts',
      'components/EnglishListeningMockPage.vue',
      'components/PhonicsGrammarLab.vue',
      'components/CurriculumPage.vue',
      'App.vue',
      'account.ts'
    ];
    for (const rel of filesToAudit) {
      const source = readFileSync(resolve(srcDir, rel), 'utf8');
      expect(source, `forbidden API in ${rel}`).not.toMatch(
        /v-html|innerHTML|window\.confirm|window\.prompt/
      );
    }

    const appSrc = readFileSync(resolve(srcDir, 'App.vue'), 'utf8');
    const navBlock = appSrc.match(/const nav = \[([\s\S]*?)\];/)?.[1] ?? '';
    expect((navBlock.match(/id:\s*'/g) ?? []).length).toBe(7);
    expect(appSrc).toContain('/listening-mock');
    expect(appSrc).toContain('EnglishListeningMockPage');

    const labSrc = readFileSync(resolve(srcDir, 'components/PhonicsGrammarLab.vue'), 'utf8');
    const modeBarBlock = labSrc.match(/<div class="lab-mode-bar"[\s\S]*?<\/div>/)?.[0] ?? '';
    expect((modeBarBlock.match(/role="tab"/g) ?? []).length).toBe(4);
    expect(labSrc).toContain('情景语法 30 题');
    expect(labSrc).toContain('四年级词形变化 60 题');
  });

  it('renders PhonicsGrammarLab word-forms subview, EnglishListeningMockPage, and CurriculumPage cleanly via SSR', async () => {
    const wfHtml = await renderComponent(PhonicsGrammarLab, {
      initialMode: 'grammar',
      initialGrammarSubMode: 'word-forms',
      childId: 'child-4a',
      vocabItems: []
    });
    expect(wfHtml).toContain('情景语法 30 题');
    expect(wfHtml).toContain('四年级词形变化 60 题');
    expect(wfHtml).toContain('四年级高频 10 题快刷');
    expect(wfHtml).toContain('速查口诀卡');
    expect(wfHtml).toContain('升五拓展');
    expect(wfHtml).toContain('开始综合听力模考');

    const mockHtml = await renderComponent(EnglishListeningMockPage, {
      childId: 'child-4a',
      childName: '小羊驼',
      schoolLesson: '4a-u1-l1',
      vocabItems: []
    });
    expect(mockHtml).toContain('跨单元综合听力模拟小测');
    expect(mockHtml).toContain('4A+4B 综合');
    expect(mockHtml).toContain('4A 上学期');
    expect(mockHtml).toContain('4B 下学期');
    expect(mockHtml).toContain('5A 五上');
    expect(mockHtml).toContain('5B 五下');
    expect(mockHtml).toContain('考场模式');
    expect(mockHtml).toContain('练习模式');
    expect(mockHtml).toContain('Part 1 · 听音选词');

    const curriculumHtml = await renderComponent(CurriculumPage, {
      selected: '4a-u1-l1',
      lessonRecords: [],
      saving: false,
      selectChapter: async () => {},
      vocabItems: []
    });
    expect(curriculumHtml).toContain('4A 综合听力模考');
  });
});
