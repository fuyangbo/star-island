import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { createPinia } from 'pinia';
import { describe, expect, it } from 'vitest';
import Settings from '../src/pages/Settings.vue';

describe('math-paper Settings page (zero-Vant native controls)', () => {
  it('renders native submit button and accessible tablist without Vant classes', async () => {
    const app = createSSRApp(Settings);
    app.use(createPinia());
    const html = await renderToString(app);

    expect(html).toContain('role="tablist"');
    expect(html).toContain('添加孩子');
    expect(html).toContain('class="primary-link settings-submit"');
    expect(html).not.toContain('van-button');
  });
});
