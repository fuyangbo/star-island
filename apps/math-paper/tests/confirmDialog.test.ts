import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { describe, expect, it } from 'vitest';
import ConfirmDialog from '../src/components/ConfirmDialog.vue';
import { confirmAction, resolveConfirmDialog } from '../src/utils/confirm';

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

  it('uses global confirmState when mounted without an explicit open prop', async () => {
    const promise = confirmAction({
      title: '今天先休息一下？',
      description: '将今日到期错题推迟到明天。',
      confirmText: '确认推迟到明天',
    });

    try {
      const app = createSSRApp(ConfirmDialog);
      const html = await renderToString(app);
      expect(html).toContain('今天先休息一下？');
      expect(html).toContain('确认推迟到明天');
    } finally {
      resolveConfirmDialog(false);
    }

    await expect(promise).resolves.toBe(false);
  });
});
