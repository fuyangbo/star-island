import { afterAll, describe, expect, it } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { books } from './domain';
import BookFeature from './components/BookFeature.vue';
import LearningPage from './components/LearningPage.vue';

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

  it('renders reading shelf BookFeature with levelLabel, coverTone, status badge, and 4 actions', async () => {
    const library = books.find((b) => b.id === 'library')!;
    const html = await renderComponent(BookFeature, {
      book: library,
      showQuickActions: true,
      completedKinds: ['listen', 'speak'],
    });

    expect(html).toContain('Level 2 · 四年级衔接');
    expect(html).toContain('tone-violet');
    expect(html).not.toContain('garden-cover.jpg');
    expect(html).toContain('✓ 已读 · 2/4');
    expect(html).toContain('🎧 听读绘本');
    expect(html).toContain('🗣️ 口语复述');
    expect(html).toContain('✍️ 记表达');
    expect(html).toContain('🎮 玩本绘本游戏');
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
});
