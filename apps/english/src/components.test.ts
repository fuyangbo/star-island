import { afterAll, describe, expect, it } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { books } from './domain';
import BookFeature from './components/BookFeature.vue';
import CurriculumPage from './components/CurriculumPage.vue';
import LearningOverview from './components/LearningOverview.vue';
import LearningPage from './components/LearningPage.vue';
import VocabFlashcards from './components/VocabFlashcards.vue';
import FocusTimerWidget from './components/FocusTimerWidget.vue';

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

describe('BookFeature and LearningPage reader UI', () => {
  it('keeps #/today BookFeature concise while preserving garden illustration', async () => {
    const garden = books.find((b) => b.id === 'garden')!;
    const html = await renderComponent(BookFeature, {
      book: garden,
      stars: 30,
      showReward: true,
    });

    expect(html).toContain('今日阅读');
    expect(html).toContain('garden-cover.jpg');
    expect(html).toContain('开始阅读');
    expect(html).toContain('30 颗星星');
    expect(html).not.toContain('🎧 听读绘本');
    expect(html).not.toContain('🗣️ 口语复述');
  });

  it('renders reading shelf BookFeature with levelLabel, coverTone, 3-task status badge, and 4 actions', async () => {
    const library = books.find((b) => b.id === 'library')!;

    const emptyHtml = await renderComponent(BookFeature, {
      book: library,
      showQuickActions: true,
      completedKinds: [],
    });
    expect(emptyHtml).toContain('待开启');
    expect(emptyHtml).not.toMatch(/class="[^"]*book-status-badge[^"]*(?:started|completed)|class="[^"]*(?:started|completed)[^"]*book-status-badge/);

    const readOnlyHtml = await renderComponent(BookFeature, {
      book: library,
      showQuickActions: true,
      completedKinds: ['read'],
    });
    expect(readOnlyHtml).toContain('✓ 已读 · 1/3');
    expect(readOnlyHtml).toMatch(/class="[^"]*started[^"]*book-status-badge[^"]*"/);
    expect(readOnlyHtml).toContain('lucide-check');

    const twoDoneHtml = await renderComponent(BookFeature, {
      book: library,
      showQuickActions: true,
      completedKinds: ['listen', 'speak'],
    });
    expect(twoDoneHtml).toContain('Level 2 · 四年级衔接');
    expect(twoDoneHtml).toContain('tone-violet');
    expect(twoDoneHtml).not.toContain('garden-cover.jpg');
    expect(twoDoneHtml).toContain('✓ 已读 · 2/3');
    expect(twoDoneHtml).toMatch(/class="[^"]*started[^"]*book-status-badge[^"]*"/);
    expect(twoDoneHtml).toContain('<span aria-hidden="true">🎧</span><span>听读绘本</span>');
    expect(twoDoneHtml).toContain('<span aria-hidden="true">🗣️</span><span>口语复述</span>');
    expect(twoDoneHtml).toContain('<span aria-hidden="true">✍️</span><span>记表达</span>');
    expect(twoDoneHtml).toContain('<span aria-hidden="true">🎮</span><span>玩本绘本游戏</span>');

    const allDoneHtml = await renderComponent(BookFeature, {
      book: library,
      showQuickActions: true,
      completedKinds: ['listen', 'speak', 'words'],
    });
    expect(allDoneHtml).toContain('✓ 已学完 3/3');
    expect(allDoneHtml).toMatch(/class="[^"]*completed[^"]*book-status-badge[^"]*"/);

    const bothListenAndReadHtml = await renderComponent(BookFeature, {
      book: library,
      showQuickActions: true,
      completedKinds: ['listen', 'read', 'speak', 'words'],
    });
    expect(bothListenAndReadHtml).toContain('✓ 已学完 3/3');
    expect(bothListenAndReadHtml).toMatch(/class="[^"]*completed[^"]*book-status-badge[^"]*"/);
  });

  it('shows SyncedNarration for original readers on both listen and read tasks', async () => {
    const library = books.find((b) => b.id === 'library')!;
    const readHtml = await renderComponent(LearningPage, {
      kind: 'read',
      book: library,
      done: false,
      expressions: '',
      returnLabel: '阅读书架',
      draftScope: 'child-1',
    });
    const listenHtml = await renderComponent(LearningPage, {
      kind: 'listen',
      book: library,
      done: false,
      expressions: '',
      returnLabel: '阅读书架',
      draftScope: 'child-1',
    });

    expect(readHtml).toContain('synced-narration');
    expect(readHtml).toContain('Level 2 · 四年级衔接');
    expect(listenHtml).toContain('synced-narration');

    const unitLesson = books.find((b) => b.id === '4a-u1-l1')!;
    const unitReadHtml = await renderComponent(LearningPage, {
      kind: 'read',
      book: unitLesson,
      done: false,
      expressions: '',
      returnLabel: '校内课程',
      draftScope: 'child-1',
    });
    expect(unitReadHtml).not.toContain('synced-narration');
  });

  it('renders Level 6 reader orchestra on BookFeature and LearningPage listen/read tasks', async () => {
    const orchestra = books.find((b) => b.id === 'orchestra')!;

    const shelfHtml = await renderComponent(BookFeature, {
      book: orchestra,
      showQuickActions: true,
      completedKinds: [],
    });
    expect(shelfHtml).toContain('Level 6 · 高阶挑战');
    expect(shelfHtml).toContain('tone-amber');
    expect(shelfHtml).toContain('LEVEL 6 · STAR ISLAND');
    expect(shelfHtml).toContain('待开启');

    const readHtml = await renderComponent(LearningPage, {
      kind: 'read',
      book: orchestra,
      done: false,
      expressions: '',
      returnLabel: '阅读书架',
      draftScope: 'child-1',
    });
    const listenHtml = await renderComponent(LearningPage, {
      kind: 'listen',
      book: orchestra,
      done: false,
      expressions: '',
      returnLabel: '阅读书架',
      draftScope: 'child-1',
    });

    expect(readHtml).toContain('synced-narration');
    expect(readHtml).toContain('Level 6 · 高阶挑战');
    expect(readHtml).toContain('tone-amber');
    expect(listenHtml).toContain('synced-narration');
  });

  it('renders one-click vocab collection buttons on LearningPage and CurriculumPage', async () => {
    const garden = books.find((b) => b.id === 'garden')!;
    const learningHtml = await renderComponent(LearningPage, {
      kind: 'read',
      book: garden,
      done: false,
      expressions: '',
      returnLabel: '阅读书架',
      draftScope: 'child-1',
      vocabItems: [
        {
          id: 'vb-garden',
          en: 'garden',
          zh: '花园',
          audio: '/audio/games/garden-word-0.m4a',
          source: 'A Day in the Garden',
          mastered: false,
          addedAt: '2026-12-08'
        }
      ]
    });
    expect(learningHtml).toContain('重点词句 · 收入生词宝盒');
    expect(learningHtml).toContain('已在宝盒');
    expect(learningHtml).toContain('+ 收入宝盒');

    const curriculumHtml = await renderComponent(CurriculumPage, {
      selected: '4a-u1-l1',
      lessonRecords: [],
      saving: false,
      selectChapter: async () => {},
      vocabItems: [
        {
          id: 'vb-climb',
          en: 'climb',
          zh: '攀爬',
          mastered: false,
          addedAt: '2026-12-08'
        }
      ]
    });
    expect(curriculumHtml).toContain('本课重点词（点按收入宝盒）');
    expect(curriculumHtml).toContain('<span aria-hidden="true">✓ </span>已收');
    expect(curriculumHtml).toContain('+ 宝盒');
    expect(learningHtml).toContain('star-back-btn');
  });

  it('renders VocabFlashcards with modes, filters, and empty/non-empty states without v-html', async () => {
    const emptyHtml = await renderComponent(VocabFlashcards, {
      items: []
    });
    expect(emptyHtml).toContain('个人生词好句闪卡宝盒');
    expect(emptyHtml).toContain('star-back-btn');
    expect(emptyHtml).toContain('star-empty-state');
    expect(emptyHtml).toContain('宝盒里还没有词卡');
    expect(emptyHtml).toContain('去阅读绘本收词');

    const populatedHtml = await renderComponent(VocabFlashcards, {
      items: [
        {
          id: 'vb-bee',
          en: 'bee',
          zh: '蜜蜂',
          audio: '/audio/games/garden-word-3.m4a',
          source: 'A Day in the Garden',
          mastered: false,
          addedAt: '2026-12-08'
        },
        {
          id: 'vb-leaf',
          en: 'leaf',
          zh: '叶子',
          mastered: true,
          addedAt: '2026-12-07'
        }
      ]
    });
    expect(populatedHtml).toMatch(/<span aria-hidden="true"[^>]*>🎧<\/span><span[^>]*>听音猜义<\/span>/);
    expect(populatedHtml).toMatch(/<span aria-hidden="true"[^>]*>👀<\/span><span[^>]*>看中想英<\/span>/);
    expect(populatedHtml).toContain('🔥 今日待巩固（1）');
    expect(populatedHtml).toContain('全部（2）');
    expect(populatedHtml).toContain('待巩固（1）');
    expect(populatedHtml).toContain('已掌握（1）');
    expect(populatedHtml).toContain('🖨️ 打印 A4 词单');
    expect(populatedHtml).toContain('今日待巩固');
    expect(populatedHtml).toContain('播放发音，猜猜意思');
    expect(populatedHtml).toContain('原声词句音频');
    expect(populatedHtml).toContain('标记已掌握');
  });

  it('supports custom unified/fallback starLabel on BookFeature reward band', async () => {
    const garden = books.find((b) => b.id === 'garden')!;
    const unifiedHtml = await renderComponent(BookFeature, {
      book: garden,
      stars: 125,
      starLabel: '颗全科星星',
      showReward: true
    });
    expect(unifiedHtml).toContain('125 颗全科星星');

    const fallbackHtml = await renderComponent(BookFeature, {
      book: garden,
      stars: 40,
      starLabel: '颗英语星',
      showReward: true
    });
    expect(fallbackHtml).toContain('40 颗英语星');
  });

  it('renders 4A/4B term switch pills on CurriculumPage and auto-selects 4B term for 4b lessons', async () => {
    const html4B = await renderComponent(CurriculumPage, {
      selected: '4b-u5-l1',
      lessonRecords: [],
      saving: false,
      selectChapter: async () => {},
      vocabItems: []
    });
    expect(html4B).toContain('4A 上学期');
    expect(html4B).toContain('4B 下学期');
    expect(html4B).toContain('当前章节 · 4B');
    expect(html4B).toContain('A Day Out');
    expect(html4B).toContain('On Vacation');
    expect(html4B).not.toContain('Fun Outdoors');
  });

  it('renders SyncedNarration for 4B lessons on both listen and read without 4A textbook tabs', async () => {
    const lesson4B = books.find((b) => b.id === '4b-u5-l1')!;
    expect(lesson4B.audioSrc).toContain('/audio/4b-u5-l1-follow.m4a');
    expect(lesson4B.timingsSrc).toContain('/audio/4b-u5-l1-follow.json');

    const listenHtml = await renderComponent(LearningPage, {
      kind: 'listen',
      book: lesson4B,
      done: false,
      expressions: '',
      returnLabel: '校内课程',
      draftScope: 'child-1'
    });
    expect(listenHtml).toContain('4B Unit 5 · Lesson 1');
    expect(listenHtml).toContain('synced-narration');
    expect(listenHtml).toContain('4b-u5-l1-follow.m4a');
    expect(listenHtml).not.toContain('课本原音频');
    expect(listenHtml).not.toContain('课本原页');

    const readHtml = await renderComponent(LearningPage, {
      kind: 'read',
      book: lesson4B,
      done: false,
      expressions: '',
      returnLabel: '校内课程',
      draftScope: 'child-1'
    });
    expect(readHtml).toContain('synced-narration');
    expect(readHtml).toContain('4b-u5-l1-follow.m4a');
    expect(readHtml).not.toContain('课本原页');
  });

  it('renders Web Speech fallback controls for a lesson without audioSrc and degrades gracefully when unsupported', async () => {
    const lesson4B = books.find((b) => b.id === '4b-u5-l1')!;
    const lessonWithoutAudio = { ...lesson4B, audioSrc: undefined, timingsSrc: undefined };

    // Without speechSynthesis in Node SSR window
    const fallbackHtml = await renderComponent(LearningPage, {
      kind: 'listen',
      book: lessonWithoutAudio,
      done: false,
      expressions: '',
      returnLabel: '校内课程',
      draftScope: 'child-1'
    });
    expect(fallbackHtml).toContain('4B Unit 5 · Lesson 1');
    expect(fallbackHtml).not.toContain('tts-bar');
    expect(fallbackHtml).toContain('当前浏览器暂不支持语音朗读');
    expect(fallbackHtml).toContain('Mia and Sam spent a fun day in the city.');

    // With speechSynthesis available
    const g = globalThis as unknown as {
      window?: Record<string, unknown>;
      SpeechSynthesisUtterance?: unknown;
    };
    const prevWin = g.window;
    const prevUtterance = g.SpeechSynthesisUtterance;
    g.window = {
      ...(prevWin ?? {}),
      speechSynthesis: { cancel: () => {}, speak: () => {} }
    };
    g.SpeechSynthesisUtterance = class {
      text: string;
      lang = '';
      rate = 1;
      constructor(text: string) {
        this.text = text;
      }
    };
    try {
      const ttsHtml = await renderComponent(LearningPage, {
        kind: 'listen',
        book: lessonWithoutAudio,
        done: false,
        expressions: '',
        returnLabel: '校内课程',
        draftScope: 'child-1'
      });
      expect(ttsHtml).toContain('tts-bar');
      expect(ttsHtml).toContain('▶ 朗读全篇');
      expect(ttsHtml).toContain('慢速 0.8×');
      expect(ttsHtml).toContain('正常 1.0×');
      expect(ttsHtml).toContain('tts-line-btn');
    } finally {
      g.window = prevWin;
      if (prevUtterance === undefined) {
        delete g.SpeechSynthesisUtterance;
      } else {
        g.SpeechSynthesisUtterance = prevUtterance;
      }
    }
  });

  it('renders desktop keyboard shortcut hint on VocabFlashcards', async () => {
    const html = await renderComponent(VocabFlashcards, {
      items: [
        {
          id: 'vb-noodles',
          en: 'noodles',
          zh: '面条',
          mastered: false,
          addedAt: '2026-12-10'
        }
      ]
    });
    expect(html).toContain('vocab-shortcut-hint');
    expect(html).toMatch(/<kbd[^>]*>Space<\/kbd>/);
    expect(html).toMatch(/<kbd[^>]*>←<\/kbd>/);
    expect(html).toMatch(/<kbd[^>]*>→<\/kbd>/);
  });

  it('renders VocabFlashcards study mode toggle and spelling mode slots, tiles, and controls', async () => {
    const html = await renderComponent(VocabFlashcards, {
      initialStudyView: 'spelling',
      items: [
        {
          id: 'vb-ice-cream',
          en: 'ice cream',
          zh: '冰淇淋',
          audio: '/audio/games/4b-u5-l3-word-0.m4a',
          source: '4B U5L3 · Reading: The Missing Wallet',
          mastered: false,
          addedAt: '2026-12-15'
        }
      ]
    });
    expect(html).toContain('翻卡记忆');
    expect(html).toContain('听音拼词');
    expect(html).toContain('冰淇淋');
    expect(html).toContain('听读音');
    expect(html).toContain('原声词句音频');
    expect(html).toContain('spelling-slots-board');
    expect(html).toContain('spelling-tiles-grid');
    expect(html).toContain('退格');
    expect(html).toContain('清空');
    expect(html).toContain('提示一字母');
    expect(html).toContain('提交核对');
    expect(html).toContain('共 8 个字母');
  });

  it('marks 4B lesson vocab collection as having recorded game audio on LearningPage', async () => {
    const lesson4B = books.find((b) => b.id === '4b-u5-l1')!;
    const html = await renderComponent(LearningPage, {
      kind: 'read',
      book: lesson4B,
      done: false,
      expressions: '',
      returnLabel: '校内课程',
      draftScope: 'child-1',
      vocabItems: []
    });
    expect(html).toContain('点一下收藏，自动带上原声与课名');
  });

  it('renders FocusTimerWidget pill with 20:00 default countdown', async () => {
    const html = await renderComponent(FocusTimerWidget, {});
    expect(html).toContain('star-focus-wrap');
    expect(html).toContain('star-focus-pill');
    expect(html).toContain('专注');
    expect(html).toContain('20:00');
  });

  it('renders Ebbinghaus stage badge in VocabFlashcards and due-vocab shortcut strip in LearningOverview', async () => {
    const vocabHtml = await renderComponent(VocabFlashcards, {
      todayDate: '2026-12-15',
      initialFilter: 'all',
      items: [
        {
          id: 'vb-stage',
          en: 'journey',
          zh: '旅程',
          mastered: false,
          reviewStage: 2,
          nextReviewDate: '2026-12-19',
          lastReviewedAt: '2026-12-15',
          addedAt: '2026-12-10'
        }
      ]
    });
    expect(vocabHtml).toContain('第 2 轮 · 2026-12-19 复测');
    expect(vocabHtml).toContain('🔥 今日待巩固（0）');
    expect(vocabHtml).toContain('🖨️ 打印 A4 词单');

    const overviewWithDue = await renderComponent(LearningOverview, {
      mode: 'report',
      vocabDueCount: 3
    });
    expect(overviewWithDue).toContain('🔥 今日待巩固');
    expect(overviewWithDue).toContain('3');
    expect(overviewWithDue).toContain('去生词宝盒复习 →');

    const overviewNoDue = await renderComponent(LearningOverview, {
      mode: 'report',
      vocabDueCount: 0
    });
    expect(overviewNoDue).not.toContain('vocab-due-strip');
  });
});
