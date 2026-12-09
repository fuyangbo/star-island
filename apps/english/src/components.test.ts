import { afterAll, describe, expect, it } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { books } from './domain';
import BookFeature from './components/BookFeature.vue';
import CurriculumPage from './components/CurriculumPage.vue';
import LearningPage from './components/LearningPage.vue';
import VocabFlashcards from './components/VocabFlashcards.vue';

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
    expect(populatedHtml).toContain('全部（2）');
    expect(populatedHtml).toContain('待巩固（1）');
    expect(populatedHtml).toContain('已掌握（1）');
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
});
