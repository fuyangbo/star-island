import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import {
  RADIO_CHANNELS,
  buildRadioPlaylist,
  filterRadioTracks
} from './listeningRadio';
import {
  ENGLISH_WRITING_DRAFT_PREFIX,
  assembleWritingSentences,
  englishWritingTopics,
  evaluateWritingTrafficLight,
  readWritingDrafts,
  splitEssaySentences,
  writeWritingDraft
} from './englishWritingTopics';
import { books, isLessonQuizSupported, resolveBookTerm } from './domain';
import { wipeSharedAuthCaches } from './account';
import {
  CROSS_APP_CHECKIN_KEY_PREFIX,
  markCrossAppTaskDone,
  readCrossAppTasksDone
} from '../../../packages/shared/src/crossAppCheckin.ts';
import CurriculumPage from './components/CurriculumPage.vue';
import ListeningRadioModal from './components/ListeningRadioModal.vue';
import PhonicsGrammarLab from './components/PhonicsGrammarLab.vue';
import EnglishWritingStudio from './components/EnglishWritingStudio.vue';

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

describe('v12 5B curriculum, quiz guard, and 76-track Listening Radio', () => {
  it('expands listening radio to 76 tracks with 16 verified 5B tracks (/audio/5b-*) and 5B channel option', () => {
    const playlist = buildRadioPlaylist({ baseUrl: '/english/' });
    expect(playlist).toHaveLength(76);

    const tracks5B = filterRadioTracks(playlist, '5B');
    expect(tracks5B).toHaveLength(16);
    expect(tracks5B[0]?.id).toBe('5b-u1-l1');
    expect(tracks5B[15]?.id).toBe('5b-u4-l4');

    for (const track of tracks5B) {
      expect(track.channel).toBe('5B');
      expect(track.audioSrc).toMatch(/^\/audio\/5b-u[1-4]-l[1-4]-follow\.m4a$/);
      expect(track.audioUrl).toBe(`/english${track.audioSrc}`);

      const absPath = resolve(publicDir, track.audioSrc.replace(/^\//, ''));
      expect(existsSync(absPath), `missing 5B audio asset: ${absPath}`).toBe(true);
      expect(statSync(absPath).size).toBeGreaterThan(1000);
    }

    const channel5B = RADIO_CHANNELS.find((c) => c.id === '5B');
    expect(channel5B).toBeDefined();
    expect(channel5B?.label).toContain('5B');
  });

  it('allows 4A and 5B lessons into quiz while keeping 4B and 5A routed to games', () => {
    const b4A = books.find((b) => b.id === '4a-u1-l1');
    const b4B = books.find((b) => b.id === '4b-u5-l1');
    const b5A = books.find((b) => b.id === '5a-u1-l1');
    const b5B = books.find((b) => b.id === '5b-u2-l2');

    expect(resolveBookTerm(b4A)).toBe('4A');
    expect(resolveBookTerm(b4B)).toBe('4B');
    expect(resolveBookTerm(b5A)).toBe('5A');
    expect(resolveBookTerm(b5B)).toBe('5B');

    expect(isLessonQuizSupported(b4A)).toBe(true);
    expect(isLessonQuizSupported(b5B)).toBe(true);
    expect(isLessonQuizSupported('5b-u4-l4')).toBe(true);
    expect(isLessonQuizSupported(b4B)).toBe(false);
    expect(isLessonQuizSupported(b5A)).toBe(false);
    expect(isLessonQuizSupported('4b-u8-l4')).toBe(false);
    expect(isLessonQuizSupported('5a-u4-l4')).toBe(false);
    expect(isLessonQuizSupported(undefined)).toBe(false);
  });
});

describe('v12 Grade-5 English Writing Studio data & traffic-light grammar checker', () => {
  it('validates 8 unique writing topics with 3 prompts, 5 sentence builder slots, 5-6 sentence sample essays, and 6 keywords each', () => {
    expect(englishWritingTopics).toHaveLength(8);
    expect(englishWritingTopics.map((t) => t.id)).toEqual([
      'writing-01',
      'writing-02',
      'writing-03',
      'writing-04',
      'writing-05',
      'writing-06',
      'writing-07',
      'writing-08'
    ]);

    const topicIds = new Set<string>();
    const slotIds = new Set<string>();
    const optionIds = new Set<string>();

    for (const topic of englishWritingTopics) {
      expect(topicIds.has(topic.id)).toBe(false);
      topicIds.add(topic.id);

      expect(topic.title.trim().length).toBeGreaterThan(0);
      expect(topic.cnTitle.trim().length).toBeGreaterThan(0);
      expect(topic.gradeHint.trim().length).toBeGreaterThan(0);
      expect(topic.tenseTip.trim().length).toBeGreaterThan(0);
      expect(topic.prompts).toHaveLength(3);
      expect(topic.keyWords).toHaveLength(6);
      expect(topic.sampleEssay.en.length).toBeGreaterThanOrEqual(5);
      expect(topic.sampleEssay.en.length).toBeLessThanOrEqual(6);
      expect(topic.sampleEssay.zh).toHaveLength(topic.sampleEssay.en.length);

      expect(topic.sentenceBuilders).toHaveLength(5);
      topic.sentenceBuilders.forEach((slot, idx) => {
        expect(slot.stepIndex).toBe(idx + 1);
        expect(slotIds.has(slot.id)).toBe(false);
        slotIds.add(slot.id);
        expect(slot.options.length).toBeGreaterThanOrEqual(3);
        expect(slot.options.length).toBeLessThanOrEqual(4);
        for (const opt of slot.options) {
          expect(optionIds.has(opt.id)).toBe(false);
          optionIds.add(opt.id);
          expect(opt.en.trim().length).toBeGreaterThan(0);
          expect(opt.zh.trim().length).toBeGreaterThan(0);
        }
      });

      // Assembling the first option of all 5 slots must pass the traffic-light check cleanly
      const picked = Object.fromEntries(
        topic.sentenceBuilders.map((slot) => [slot.id, slot.options[0]!.id])
      );
      const assembled = assembleWritingSentences(topic, picked);
      const report = evaluateWritingTrafficLight(assembled, topic);
      expect(report.passed, `assembled essay should pass for ${topic.id}`).toBe(true);
      expect(report.sentenceCount).toBeGreaterThanOrEqual(5);
      expect(report.level).toBe('green');
    }
  });

  it('detects missing punctuation, missing capitalization, fewer than 5 sentences, and all-pass essays accurately', () => {
    const seasonTopic = englishWritingTopics.find((t) => t.id === 'writing-02')!;

    // 1) Fewer than 5 sentences
    const shortEssay = 'I like spring best.\nThe weather is warm and sunny.\nBecause I can go on a picnic.';
    const shortReport = evaluateWritingTrafficLight(shortEssay, seasonTopic);
    expect(shortReport.passed).toBe(false);
    expect(shortReport.sentenceCount).toBe(3);
    expect(shortReport.items.find((i) => i.id === 'sentence-count')?.status).toBe('amber');

    // 2) Missing capitalization on multiple sentences
    const lowerCapEssay = [
      'there are four seasons in a year, and I like spring best.',
      'the weather is warm and sunny.',
      'There are green trees everywhere.',
      'I like it because I can go on a picnic.',
      'Spring is really pretty!'
    ].join('\n');
    const lowerCapReport = evaluateWritingTrafficLight(lowerCapEssay, seasonTopic);
    expect(lowerCapReport.passed).toBe(false);
    expect(lowerCapReport.items.find((i) => i.id === 'capitalization')?.status).toBe('red');
    expect(lowerCapReport.items.find((i) => i.id === 'capitalization')?.detail).toContain('1、2');

    // 3) Missing ending punctuation on sentence 4
    const noPuncEssay = [
      'There are four seasons in a year, and I like spring best.',
      'The weather is warm and sunny.',
      'There are green trees and lovely flowers everywhere.',
      'I like spring because I can go on a picnic',
      'Spring is wonderful!'
    ].join('\n');
    const noPuncReport = evaluateWritingTrafficLight(noPuncEssay, seasonTopic);
    expect(noPuncReport.passed).toBe(false);
    expect(noPuncReport.items.find((i) => i.id === 'punctuation')?.status).toBe('amber');
    expect(noPuncReport.items.find((i) => i.id === 'punctuation')?.detail).toContain('4');

    // 4) All pass (including Mr. abbreviation preservation)
    const fullEssay = [
      'There are four seasons in a year, and I like spring best.',
      'Mr. Li says the weather is warm and sunny in spring.',
      'There are green trees and lovely flowers everywhere.',
      'I love spring because I can go on a picnic with my family.',
      'How pretty this season is!'
    ].join(' ');
    expect(splitEssaySentences(fullEssay)).toHaveLength(5);
    const passReport = evaluateWritingTrafficLight(fullEssay, seasonTopic);
    expect(passReport.passed).toBe(true);
    expect(passReport.level).toBe('green');
    expect(passReport.items.every((i) => i.status === 'green')).toBe(true);
  });

  it('uses word-boundary matching so "at" does not false-match eat/Saturday in My School Day', () => {
    const schoolDayTopic = englishWritingTopics.find((t) => t.id === 'writing-03')!;
    expect(schoolDayTopic.title).toBe('My School Day');

    // "eat" / "Saturday" contain substring "at", must NOT match keyword "at"
    const falseMatchReport = evaluateWritingTrafficLight('I eat on Saturday.', schoolDayTopic);
    const falsePatternItem = falseMatchReport.items.find((i) => i.id === 'topic-pattern');
    expect(falsePatternItem?.status).toBe('red');

    // Standalone "at" (and "get up") must match accurately
    const trueMatchReport = evaluateWritingTrafficLight('I get up at 7:00.', schoolDayTopic);
    const truePatternItem = trueMatchReport.items.find((i) => i.id === 'topic-pattern');
    expect(truePatternItem?.status).toBe('green');
    expect(truePatternItem?.detail).toContain('at');
    expect(truePatternItem?.detail).toContain('get up');
  });

  it('isolates writing drafts per child and wipes english-writing-drafts + crossAppCheckin symmetrically on logout', () => {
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
      writeWritingDraft(
        'child-a',
        {
          topicId: 'writing-02',
          selectedOptionIds: { 'w02-s1': 'w02-s1-a' },
          text: 'There are four seasons in a year, and I like spring best.',
          updatedAt: '2026-12-17',
          completed: true
        },
        mockStorage
      );
      writeWritingDraft(
        'child-b',
        {
          topicId: 'writing-01',
          selectedOptionIds: {},
          text: 'My weekend is happy.',
          updatedAt: '2026-12-17',
          completed: false
        },
        mockStorage
      );

      expect(readWritingDrafts('child-a', mockStorage)['writing-02']?.completed).toBe(true);
      expect(readWritingDrafts('child-b', mockStorage)['writing-02']).toBeUndefined();
      expect(readWritingDrafts('child-b', mockStorage)['writing-01']?.text).toBe('My weekend is happy.');

      markCrossAppTaskDone('child-a', 'english-writing', '2026-12-17', mockStorage);
      markCrossAppTaskDone('child-a', 'english-lab', '2026-12-17', mockStorage);
      expect(readCrossAppTasksDone('child-a', '2026-12-17', mockStorage)).toEqual([
        'english-writing',
        'english-lab'
      ]);

      // Preserve eye-care preference across logout
      localMap.set('star-os:eye-care', '1');

      wipeSharedAuthCaches();

      expect(localMap.has(`${ENGLISH_WRITING_DRAFT_PREFIX}child-a`)).toBe(false);
      expect(localMap.has(`${ENGLISH_WRITING_DRAFT_PREFIX}child-b`)).toBe(false);
      expect(localMap.has(`${CROSS_APP_CHECKIN_KEY_PREFIX}:child-a:2026-12-17`)).toBe(false);
      expect(localMap.get('star-os:eye-care')).toBe('1');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('v12 Security, ScreenGuard integration, and SSR rendering', () => {
  it('enforces forbidden-API redline, 7-item bottom nav, screenGuard wiring, and writing print class cleanup', () => {
    const filesToAudit = [
      'englishWritingTopics.ts',
      'components/EnglishWritingStudio.vue',
      'components/PhonicsGrammarLab.vue',
      'components/CurriculumPage.vue',
      'components/ListeningRadioModal.vue',
      'App.vue'
    ];
    for (const rel of filesToAudit) {
      const source = readFileSync(resolve(srcDir, rel), 'utf8');
      expect(source, `forbidden API in ${rel}`).not.toMatch(
        /v-html|innerHTML|window\.confirm|window\.prompt/
      );
    }

    const appSrc = readFileSync(resolve(srcDir, 'App.vue'), 'utf8');
    // Strictly 7 nav items
    const navBlock = appSrc.match(/const nav = \[([\s\S]*?)\];/)?.[1] ?? '';
    expect((navBlock.match(/id:\s*'/g) ?? []).length).toBe(7);

    // Screen guard integration checks
    expect(appSrc).toContain('readScreenGuardConfig');
    expect(appSrc).toContain('subscribeScreenGuardSync');
    expect(appSrc).toContain('addDailyUsageSeconds(childKey, 15)');
    expect(appSrc).toContain('grantTemporaryUnlock(screenGuardChildKey.value, 15)');
    expect(appSrc).toContain(':inert="showScreenGuardOverlay"');
    expect(appSrc).toContain('markCrossAppTaskDone');

    const studioSrc = readFileSync(resolve(srcDir, 'components/EnglishWritingStudio.vue'), 'utf8');
    expect(studioSrc).toContain('is-v12-en-writing-printing');
    expect(studioSrc).toContain('afterprint');
    expect(studioSrc).toContain('cleanupPrintMode');
    expect(studioSrc).toContain('english-writing');
    expect(studioSrc).toContain('english-lab');
  });

  it('renders 5B CurriculumPage, 76-track ListeningRadioModal, 4-tab PhonicsGrammarLab, and EnglishWritingStudio via SSR', async () => {
    const html5B = await renderComponent(CurriculumPage, {
      selected: '5b-u2-l1',
      lessonRecords: [],
      saving: false,
      selectChapter: async () => {},
      vocabItems: []
    });
    expect(html5B).toContain('5B 五下');
    expect(html5B).toContain('当前章节 · 5B');
    expect(html5B).toContain('听写选择与评分');
    expect(html5B).toContain('磨耳朵电台（5B 连播）');
    expect(html5B).toContain('My Favourite Season');

    const radioHtml = await renderComponent(ListeningRadioModal, {
      open: true,
      initialChannel: '5B',
      childId: 'child-1'
    });
    expect(radioHtml).toContain('共 76 首真实原声');
    expect(radioHtml).toContain('5B 五下');
    expect(radioHtml).toContain('Morning Routines');

    const labHtml = await renderComponent(PhonicsGrammarLab, {
      initialMode: 'phonics',
      childId: 'child-1',
      vocabItems: []
    });
    expect(labHtml).toContain('写话工坊');
    expect(labHtml).toContain('8 题');

    const studioHtml = await renderComponent(EnglishWritingStudio, {
      childId: 'child-1',
      childName: '小羊驼',
      vocabItems: []
    });
    expect(studioHtml).toContain('My Weekend');
    expect(studioHtml).toContain('My Favourite Season');
    expect(studioHtml).toContain('My Dream Job');
    expect(studioHtml).toContain('语法红绿灯体检');
    expect(studioHtml).toContain('带范文描红抄写版');
    expect(studioHtml).toContain('空白四线三格默写版');
  });
});
