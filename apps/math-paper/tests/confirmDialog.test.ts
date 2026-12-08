import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { describe, expect, it } from 'vitest';
import ConfirmDialog from '../src/components/ConfirmDialog.vue';

describe('ConfirmDialog native dialog component', () => {
  it('renders native <dialog> with masked password input in password mode', async () => {
    const app = createSSRApp(ConfirmDialog, {
      open: true,
      mode: 'password',
      tone: 'danger',
      title: '永久删除孩子全部数据',
      description: '请输入当前登录密码确认删除。',
      inputLabel: '当前登录密码',
      confirmText: '确认删除',
    });

    const html = await renderToString(app);
    expect(html).toContain('<dialog');
    expect(html).toContain('type="password"');
    expect(html).toContain('autocomplete="current-password"');
    expect(html).toContain('永久删除孩子全部数据');
  });
});
