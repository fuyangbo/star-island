import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { chapters } from '../../api/src/english/curriculum.ts';
import { gameAudioPaths } from '../../api/src/english/games.ts';
import { books } from './domain';
import { grammarTopics, phonicsGroups } from './phonicsGrammarData';
import CurriculumPage from './components/CurriculumPage.vue';
import LearningPage from './components/LearningPage.vue';
import PhonicsGrammarLab from './components/PhonicsGrammarLab.vue';

const srcDir = dirname(fileURLToPath(import.meta.url));
const audioDir = resolve(srcDir, '../public/audio');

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
  props: Record<string, unknown>,
): Promise<string> {
  const app = createSSRApp({
    render: () => h(component, props),
  });
  return renderToString(app);
}

describe('v10 5A audio asset completeness (16 follow pairs + 192 game clips)', () => {
  const chapters5A = chapters.filter((c) => c.term === '5A');

  it('verifies all 16 5A follow audio/JSON files and all 192 5A game audio files exist and are non-empty', () => {
    expect(chapters5A).toHaveLength(16);
    let gameClipCount = 0;

    for (const chapter of chapters5A) {
      const followAudio = resolve(audioDir, `${chapter.id}-follow.m4a`);
      const followJson = resolve(audioDir, `${chapter.id}-follow.json`);
      expect(existsSync(followAudio), `missing ${followAudio}`).toBe(true);
      expect(statSync(followAudio).size).toBeGreaterThan(0);
      expect(existsSync(followJson), `missing ${followJson}`).toBe(true);
      expect(statSync(followJson).size).toBeGreaterThan(0);

      const clips = gameAudioPaths(chapter.id);
      expect(clips).toHaveLength(12);
      for (const relPath of clips!) {
        const absPath = resolve(srcDir, '../public', relPath.replace(/^\//, ''));
        expect(existsSync(absPath), `missing ${absPath}`).toBe(true);
        expect(statSync(absPath).size).toBeGreaterThan(0);
        gameClipCount += 1;
      }
    }

    expect(gameClipCount).toBe(192);
  });
});

describe('v10 Phonics & Grammar data integrity', () => {
  it('validates 12 Phonics groups (each 4 example words + 2 quiz questions with unique IDs and valid answerIndex)', () => {
    expect(phonicsGroups).toHaveLength(12);
    const groupIds = new Set<string>();
    const quizIds = new Set<string>();

    for (const group of phonicsGroups) {
      expect(groupIds.has(group.id), `duplicate group id: ${group.id}`).toBe(false);
      groupIds.add(group.id);
      expect(group.pattern.trim().length).toBeGreaterThan(0);
      expect(group.phonetic.trim().length).toBeGreaterThan(0);
      expect(group.rule.trim().length).toBeGreaterThan(0);

      expect(group.exampleWords).toHaveLength(4);
      for (const word of group.exampleWords) {
        expect(word.split.join('')).toBe(word.word);
        expect(word.zh.trim().length).toBeGreaterThan(0);
        expect(word.highlight.trim().length).toBeGreaterThan(0);
      }

      expect(group.miniQuiz).toHaveLength(2);
      for (const q of group.miniQuiz) {
        expect(quizIds.has(q.id), `duplicate phonics quiz id: ${q.id}`).toBe(false);
        quizIds.add(q.id);
        expect(q.options.length).toBeGreaterThanOrEqual(3);
        expect(Number.isInteger(q.answerIndex)).toBe(true);
        expect(q.answerIndex).toBeGreaterThanOrEqual(0);
        expect(q.answerIndex).toBeLessThan(q.options.length);
        expect(q.explanation.trim().length).toBeGreaterThan(0);
      }
    }

    expect(quizIds.size).toBe(24);

    // L-3 回归：24 道自然拼读小测正确答案均匀分布于 A/B/C/D，避免扎堆在 A
    const indexCounts = [0, 0, 0, 0];
    for (const group of phonicsGroups) {
      for (const q of group.miniQuiz) {
        indexCounts[q.answerIndex] = (indexCounts[q.answerIndex] ?? 0) + 1;
      }
    }
    for (const count of indexCounts) {
      expect(count).toBeGreaterThanOrEqual(4);
      expect(count).toBeLessThanOrEqual(8);
    }
  });

  it('validates 6 Grammar topics (5 questions each = 30 total, all unique IDs and valid answerIndex)', () => {
    expect(grammarTopics).toHaveLength(6);
    expect(grammarTopics.map((t) => t.id)).toEqual([
      'present-simple',
      'present-continuous',
      'there-be',
      'modal-can',
      'prepositions',
      'wh-questions',
    ]);

    const questionIds = new Set<string>();
    for (const topic of grammarTopics) {
      expect(topic.title.trim().length).toBeGreaterThan(0);
      expect(topic.badge.trim().length).toBeGreaterThan(0);
      expect(topic.mnemonic.trim().length).toBeGreaterThan(0);
      expect(topic.examples.length).toBeGreaterThanOrEqual(2);
      expect(topic.questions).toHaveLength(5);

      for (const q of topic.questions) {
        expect(questionIds.has(q.id), `duplicate grammar question id: ${q.id}`).toBe(false);
        questionIds.add(q.id);
        expect(q.options.length).toBeGreaterThanOrEqual(3);
        expect(Number.isInteger(q.answerIndex)).toBe(true);
        expect(q.answerIndex).toBeGreaterThanOrEqual(0);
        expect(q.answerIndex).toBeLessThan(q.options.length);
        expect(q.explanation.trim().length).toBeGreaterThan(0);
      }
    }

    expect(questionIds.size).toBe(30);
  });
});

describe('v10 5A UI isolation & PhonicsGrammarLab SSR rendering', () => {
  it('isolates 5A Units 1-4 from 4A Units 1-4 on CurriculumPage without mixing chapters', async () => {
    const html5A = await renderComponent(CurriculumPage, {
      selected: '5a-u1-l1',
      lessonRecords: [],
      saving: false,
      selectChapter: async () => {},
      vocabItems: [],
    });

    expect(html5A).toContain('4A 上学期');
    expect(html5A).toContain('4B 下学期');
    expect(html5A).toContain('5A 五上衔接');
    expect(html5A).toContain('当前章节 · 5A');
    expect(html5A).toContain('unit-tab-5A-1');
    expect(html5A).toContain('unit-panel-5A-1');
    expect(html5A).toContain('Teachers and Friends');
    expect(html5A).toContain('What can you do?');
    expect(html5A).not.toContain('Fun Outdoors');
    expect(html5A).not.toContain('Camping');

    const html4A = await renderComponent(CurriculumPage, {
      selected: '4a-u1-l1',
      lessonRecords: [],
      saving: false,
      selectChapter: async () => {},
      vocabItems: [],
    });

    expect(html4A).toContain('unit-tab-4A-1');
    expect(html4A).toContain('Fun Outdoors');
    expect(html4A).toContain('Camping');
    expect(html4A).not.toContain('Teachers and Friends');
    expect(html4A).not.toContain('What can you do?');
  });

  it('renders 5A lesson with SyncedNarration, 5A term label, and recorded game audio vocab collection on LearningPage', async () => {
    const lesson5A = books.find((b) => b.id === '5a-u1-l1')!;
    expect(lesson5A).toBeDefined();
    expect(lesson5A.term).toBe('5A');

    const listenHtml = await renderComponent(LearningPage, {
      kind: 'listen',
      book: lesson5A,
      done: false,
      expressions: '',
      returnLabel: '校内课程',
      draftScope: 'child-1',
      vocabItems: [],
    });
    expect(listenHtml).toContain('5A Unit 1 · Lesson 1');
    expect(listenHtml).toContain('synced-narration');
    expect(listenHtml).toContain('5a-u1-l1-follow.m4a');
    expect(listenHtml).toContain('点一下收藏，自动带上原声与课名');
    expect(listenHtml).not.toContain('课本原音频');
    expect(listenHtml).not.toContain('课本原页');
  });

  it('renders PhonicsGrammarLab in phonics and grammar modes without forbidden APIs', async () => {
    const phonicsHtml = await renderComponent(PhonicsGrammarLab, {
      initialMode: 'phonics',
      vocabItems: [
        {
          id: 'vb-train',
          en: 'train',
          zh: '火车',
          mastered: false,
          addedAt: '2026-12-16',
        },
      ],
    });
    expect(phonicsHtml).toContain('自然拼读 Phonics');
    expect(phonicsHtml).toContain('语法情景微练');
    expect(phonicsHtml).toContain('ai / ay');
    expect(phonicsHtml).toContain('a-e / i-e (开音节魔法e)');
    expect(phonicsHtml).toContain('已收宝盒');
    expect(phonicsHtml).toContain('即时拼读小测');

    const grammarHtml = await renderComponent(PhonicsGrammarLab, {
      initialMode: 'grammar',
      vocabItems: [],
    });
    expect(grammarHtml).toContain('一般现在时与第三人称单数');
    expect(grammarHtml).toContain('情态动词 can 与动词原形');
    expect(grammarHtml).toContain('顺口溜记忆口诀');
    expect(grammarHtml).toContain('Sarah is hard-working.');

    const source = readFileSync(
      resolve(srcDir, 'components/PhonicsGrammarLab.vue'),
      'utf8',
    );
    expect(source).not.toMatch(/v-html|innerHTML|window\.confirm|window\.prompt/);
    expect(source).toContain('window.speechSynthesis.cancel()');
  });
});
