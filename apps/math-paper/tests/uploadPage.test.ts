import { createPinia, setActivePinia } from 'pinia';
import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { createMemoryHistory, createRouter } from 'vue-router';
import { describe, expect, it } from 'vitest';
import Upload from '../src/pages/Upload.vue';

describe('Upload page mobile capture SSR', () => {
  it('renders Upload page with mint checklist tips bar, capture inputs, and native preview dialog', async () => {
    const pinia = createPinia();
    setActivePinia(pinia);
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', component: Upload },
        { path: '/papers/new', component: Upload },
        { path: '/settings', component: Upload },
      ],
    });
    await router.push('/papers/new');
    await router.isReady();

    const app = createSSRApp(Upload);
    app.use(pinia);
    app.use(router);
    const html = await renderToString(app);

    expect(html).toContain('mp-upload-tips-bar');
    expect(html).toContain('已拍 0 / 6 页');
    expect(html).toContain('横平竖直');
    expect(html).toContain('capture="environment"');
    expect(html).toContain('mp-page-preview-dialog');
  });
});
