import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import {
  RADIO_CHANNELS,
  RADIO_RATES,
  RADIO_SLEEP_OPTIONS,
  buildRadioPlaylist,
  filterRadioTracks,
  formatAudioTime,
  formatSleepCountdown,
  getNextTrackIndex,
  getPrevTrackIndex
} from './listeningRadio';
import {
  countPassageWords,
  englishReadingPassages,
  splitParagraphByEvidence
} from './englishReadingPassages';
import ListeningRadioModal from './components/ListeningRadioModal.vue';
import EnglishReadingQuizLab from './components/EnglishReadingQuizLab.vue';
import PhonicsGrammarLab from './components/PhonicsGrammarLab.vue';
import CurriculumPage from './components/CurriculumPage.vue';
import { wipeSharedAuthCaches } from './account';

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

describe('v11 Listening Radio playlist builder & playback navigation', () => {
  it('builds 76 real verified audio tracks (16 4A + 16 4B + 16 5A + 16 5B + 12 readers) with valid URLs and existing .m4a files', () => {
    const playlist = buildRadioPlaylist({ baseUrl: '/english/' });
    expect(playlist).toHaveLength(76);

    expect(filterRadioTracks(playlist, 'all')).toHaveLength(76);
    expect(filterRadioTracks(playlist, '4A')).toHaveLength(16);
    expect(filterRadioTracks(playlist, '4B')).toHaveLength(16);
    expect(filterRadioTracks(playlist, '5A')).toHaveLength(16);
    expect(filterRadioTracks(playlist, '5B')).toHaveLength(16);
    expect(filterRadioTracks(playlist, 'readers')).toHaveLength(12);

    const ids = new Set<string>();
    for (const track of playlist) {
      expect(ids.has(track.id), `duplicate radio track id: ${track.id}`).toBe(false);
      ids.add(track.id);
      expect(track.title.trim().length).toBeGreaterThan(0);
      expect(track.subtitle.trim().length).toBeGreaterThan(0);
      expect(track.badge.trim().length).toBeGreaterThan(0);
      expect(track.audioSrc).toMatch(/^\/audio\/.+\.m4a$/);
      expect(track.audioUrl).toBe(`/english${track.audioSrc}`);

      const absPath = resolve(publicDir, track.audioSrc.replace(/^\//, ''));
      expect(existsSync(absPath), `missing audio asset: ${absPath}`).toBe(true);
      expect(statSync(absPath).size, `empty audio asset: ${absPath}`).toBeGreaterThan(1000);
    }

    expect(RADIO_CHANNELS.map((c) => c.id)).toEqual(['all', '4A', '4B', '5A', '5B', 'readers']);
    expect(RADIO_RATES.map((r) => r.value)).toEqual([0.75, 0.85, 1.0]);
    expect(RADIO_SLEEP_OPTIONS.map((o) => o.minutes)).toEqual([0, 10, 15, 20, 30]);
  });

  it('handles sequence, repeat-one, manual skip, wrap-around, empty list, and time formatting accurately', () => {
    // Sequence mode wrap-around
    expect(getNextTrackIndex(0, 60, 'sequence', false)).toBe(1);
    expect(getNextTrackIndex(59, 60, 'sequence', false)).toBe(0);
    // Repeat-one natural end vs manual click
    expect(getNextTrackIndex(5, 60, 'repeat-one', false)).toBe(5);
    expect(getNextTrackIndex(5, 60, 'repeat-one', true)).toBe(6);
    expect(getNextTrackIndex(59, 60, 'repeat-one', true)).toBe(0);
    // Previous track wrap-around
    expect(getPrevTrackIndex(0, 60)).toBe(59);
    expect(getPrevTrackIndex(12, 60)).toBe(11);
    // Single-track and empty boundaries
    expect(getNextTrackIndex(0, 1, 'sequence', false)).toBe(0);
    expect(getPrevTrackIndex(0, 1)).toBe(0);
    expect(getNextTrackIndex(0, 0, 'sequence', false)).toBe(-1);
    expect(getPrevTrackIndex(0, 0)).toBe(-1);
    // Formatting helpers
    expect(formatAudioTime(0)).toBe('00:00');
    expect(formatAudioTime(-5)).toBe('00:00');
    expect(formatAudioTime(Number.NaN)).toBe('00:00');
    expect(formatAudioTime(75.9)).toBe('01:15');
    expect(formatSleepCountdown(601)).toBe('10:01');
    expect(formatSleepCountdown(0)).toBe('00:00');
  });
});

describe('v11 Grade-5 Exam English Reading Passages integrity', () => {
  it('validates 8 passages (65–110 words each), 32 unique questions (2 tf + 2 choice each), exact evidence match, and balanced answers', () => {
    expect(englishReadingPassages).toHaveLength(8);

    const passageIds = new Set<string>();
    const questionIds = new Set<string>();
    const tfCounts = [0, 0];
    const choiceCounts = [0, 0, 0, 0];

    for (const passage of englishReadingPassages) {
      expect(passageIds.has(passage.id), `duplicate passage id: ${passage.id}`).toBe(false);
      passageIds.add(passage.id);

      expect(['四下冲刺', '五上衔接']).toContain(passage.gradeLabel);
      expect(passage.title.trim().length).toBeGreaterThan(0);
      expect(passage.zhTitle.trim().length).toBeGreaterThan(0);
      expect(passage.paragraphs.length).toBeGreaterThanOrEqual(2);
      expect(passage.translations).toHaveLength(passage.paragraphs.length);
      for (const zh of passage.translations) {
        expect(zh.trim().length).toBeGreaterThan(0);
      }

      const words = countPassageWords(passage.paragraphs);
      expect(words, `${passage.id} word count ${words}`).toBeGreaterThanOrEqual(65);
      expect(words, `${passage.id} word count ${words}`).toBeLessThanOrEqual(110);

      expect(passage.keyWords).toHaveLength(4);
      for (const kw of passage.keyWords) {
        expect(kw.en.trim().length).toBeGreaterThan(0);
        expect(kw.zh.trim().length).toBeGreaterThan(0);
      }

      expect(passage.questions).toHaveLength(4);
      const tfQs = passage.questions.filter((q) => q.type === 'tf');
      const choiceQs = passage.questions.filter((q) => q.type === 'choice');
      expect(tfQs).toHaveLength(2);
      expect(choiceQs).toHaveLength(2);

      for (const q of passage.questions) {
        expect(questionIds.has(q.id), `duplicate question id: ${q.id}`).toBe(false);
        questionIds.add(q.id);
        expect(q.prompt.trim().length).toBeGreaterThan(0);
        expect(q.explanation.trim().length).toBeGreaterThan(0);
        expect(q.evidence.trim().length).toBeGreaterThan(0);

        expect(Number.isInteger(q.answerIndex)).toBe(true);
        expect(q.answerIndex).toBeGreaterThanOrEqual(0);
        expect(q.answerIndex).toBeLessThan(q.options.length);

        const matchedInParagraph = passage.paragraphs.some((p) => p.includes(q.evidence));
        expect(matchedInParagraph, `evidence not found in ${passage.id}: ${q.evidence}`).toBe(true);

        if (q.type === 'tf') {
          expect(q.options).toHaveLength(2);
          tfCounts[q.answerIndex] = (tfCounts[q.answerIndex] ?? 0) + 1;
        } else {
          expect(q.options.length).toBeGreaterThanOrEqual(3);
          choiceCounts[q.answerIndex] = (choiceCounts[q.answerIndex] ?? 0) + 1;
        }
      }
    }

    expect(questionIds.size).toBe(32);
    // Balanced answer distribution
    expect(tfCounts).toEqual([8, 8]);
    expect(choiceCounts).toEqual([4, 4, 4, 4]);
  });

  it('highlights matching evidence safely as plain segments without HTML injection', () => {
    const segs = splitParagraphByEvidence(
      'Hello! Mr Li is our maths teacher. He is kind.',
      'Mr Li is our maths teacher.'
    );
    expect(segs).toEqual([
      { text: 'Hello! ', highlighted: false },
      { text: 'Mr Li is our maths teacher.', highlighted: true },
      { text: ' He is kind.', highlighted: false }
    ]);
    expect(splitParagraphByEvidence('Plain text.', 'not present')).toEqual([
      { text: 'Plain text.', highlighted: false }
    ]);
  });
});

describe('v11 Security, Logout Cache Cleanup & SSR Rendering', () => {
  it('contains zero v-html, innerHTML, window.confirm, or window.prompt in all v11 files and cleans up audio/speech/timers', () => {
    const filesToAudit = [
      'listeningRadio.ts',
      'englishReadingPassages.ts',
      'components/ListeningRadioModal.vue',
      'components/EnglishReadingQuizLab.vue',
      'components/PhonicsGrammarLab.vue',
      'App.vue'
    ];

    for (const rel of filesToAudit) {
      const source = readFileSync(resolve(srcDir, rel), 'utf8');
      expect(source, `forbidden API in ${rel}`).not.toMatch(
        /v-html|innerHTML|window\.confirm|window\.prompt/
      );
    }

    const radioSrc = readFileSync(resolve(srcDir, 'components/ListeningRadioModal.vue'), 'utf8');
    expect(radioSrc).not.toContain('<dialog');
    expect(radioSrc).toContain('aria-modal="true"');
    expect(radioSrc).toContain('position: fixed');
    expect(radioSrc).toContain('Escape');
    expect(radioSrc).toContain('onBeforeUnmount');
    expect(radioSrc).toContain('clearInterval(sleepInterval)');
    expect(radioSrc).toContain('clearTimeout(autoSkipTimer)');
    expect(radioSrc).toContain('window.speechSynthesis.cancel()');
    expect(radioSrc).toContain('resetErrorCounter: false, forceAdvance: true');
    expect(radioSrc).toContain('props.initialChannel !== activeChannel.value');

    const readingSrc = readFileSync(
      resolve(srcDir, 'components/EnglishReadingQuizLab.vue'),
      'utf8'
    );
    expect(readingSrc).toContain('onBeforeUnmount');
    expect(readingSrc).toContain('window.speechSynthesis.cancel()');

    // Bottom navigation in App.vue stays at 7 items (never bloated to 8/9)
    const appSrc = readFileSync(resolve(srcDir, 'App.vue'), 'utf8');
    const navBlock = appSrc.match(/const nav = \[([\s\S]*?)\];/)?.[1] ?? '';
    const navItemCount = (navBlock.match(/id:\s*'/g) ?? []).length;
    expect(navItemCount).toBe(7);
  });

  it('wipes per-child english reading quiz and screen guard local caches on logout', () => {
    const localMap = new Map<string, string>([
      ['star-os:english-reading-quiz:child-1', '{"my-new-teachers":{"bestScore":4,"total":4}}'],
      ['star-os:english-reading-quiz:guest', '{"amys-bedroom":{"bestScore":3,"total":4}}'],
      ['star-os:screen-usage:child-1', '{"date":"2026-12-16","usedSeconds":600}'],
      ['star-os:screen-unlock:child-1', '{"untilMs":9999999999999}'],
      ['star-os:eye-care', '1']
    ]);
    vi.stubGlobal('localStorage', {
      get length() {
        return localMap.size;
      },
      key: (i: number) => [...localMap.keys()][i] ?? null,
      getItem: (k: string) => localMap.get(k) ?? null,
      setItem: (k: string, v: string) => localMap.set(k, v),
      removeItem: (k: string) => localMap.delete(k)
    });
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
      wipeSharedAuthCaches();
      expect(localMap.has('star-os:english-reading-quiz:child-1')).toBe(false);
      expect(localMap.has('star-os:english-reading-quiz:guest')).toBe(false);
      expect(localMap.has('star-os:screen-usage:child-1')).toBe(false);
      expect(localMap.has('star-os:screen-unlock:child-1')).toBe(false);
      expect(localMap.get('star-os:eye-care')).toBe('1');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('renders ListeningRadioModal, EnglishReadingQuizLab, PhonicsGrammarLab (3 tabs), and CurriculumPage cleanly via SSR', async () => {
    const radioHtml = await renderComponent(ListeningRadioModal, {
      open: true,
      initialChannel: 'all',
      childId: 'child-1'
    });
    expect(radioHtml).toContain('英语磨耳朵电台');
    expect(radioHtml).toContain('共 76 首真实原声');
    expect(radioHtml).toContain('熄屏省眼模式');
    expect(radioHtml).toContain('顺序连播');
    expect(radioHtml).toContain('10 分钟');
    expect(radioHtml).toContain('Camping');

    const readingHtml = await renderComponent(EnglishReadingQuizLab, {
      childId: 'child-1',
      vocabItems: [
        {
          id: 'vb-funny',
          en: 'funny',
          zh: '风趣的',
          mastered: false,
          addedAt: '2026-12-16'
        }
      ]
    });
    expect(readingHtml).toContain('My New Teachers');
    expect(readingHtml).toContain('Helpful Robot Robin');
    expect(readingHtml).toContain('考场小测（2 判断 + 2 选择）');
    expect(readingHtml).toContain('已收');
    // Translations collapsed by default to encourage pure-English reading
    expect(readingHtml).toContain('中文参考译文');
    expect(readingHtml).not.toContain('你好！我是陈洁');

    const labHtml = await renderComponent(PhonicsGrammarLab, {
      initialMode: 'phonics',
      childId: 'child-1',
      vocabItems: []
    });
    expect(labHtml).toContain('自然拼读 Phonics');
    expect(labHtml).toContain('语法情景微练');
    expect(labHtml).toContain('考场阅读理解');

    const curriculumHtml = await renderComponent(CurriculumPage, {
      selected: '5a-u1-l1',
      lessonRecords: [],
      saving: false,
      selectChapter: async () => {},
      vocabItems: []
    });
    expect(curriculumHtml).toContain('磨耳朵电台（5A 连播）');
  });
});
