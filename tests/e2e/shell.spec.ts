import { test, expect } from '@playwright/test';
test('login, child form, navigation and responsive shell (API fixture)', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (event) => {
    if (
      ['error', 'warning'].includes(event.type()) &&
      !event.text().includes('401 (Unauthorized)')
    )
      errors.push(event.text());
  });
  let loggedIn = false;
  const children: {
    id: string;
    nickname: string;
    grade: number;
    textbookVersion: null;
  }[] = [];
  await page.route('http://127.0.0.1:5186/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    let status = 200;
    let data: unknown = {};
    if (path === '/api/auth/me') {
      status = loggedIn ? 200 : 401;
      data = { user: { id: 'parent', email: 'parent@example.test' } };
    } else if (path === '/api/auth/login') {
      loggedIn = true;
      data = { user: { id: 'parent', email: 'parent@example.test' } };
    } else if (path === '/api/children') {
      if (route.request().method() === 'POST') {
        const body = route.request().postDataJSON() as {
          nickname: string;
          grade: number;
        };
        children.push({ id: 'child', ...body, textbookVersion: null });
        status = 201;
        data = { child: children[0] };
      } else data = { children };
    } else if (path === '/api/papers') {
      data = { papers: [] };
    } else if (
      path === '/api/reviews/today' ||
      path === '/api/mistakes' ||
      path === '/api/print-jobs'
    ) {
      data = { items: [], total: 0 };
    } else if (path === '/api/ai/settings') {
      data = {
        enabled: false,
        baseUrl: 'https://api.openai.com/v1',
        model: '',
        apiMode: 'responses',
        dailyBudget: 2,
        monthlyBudget: 10,
        pageReserveUsd: 0.25,
        hasKey: false,
        queueAvailable: false,
        usage: {
          monthReserved: 0,
          dayReserved: 0,
          inputTokens: 0,
          outputTokens: 0,
        },
      };
    } else if (path === '/api/auth/logout') {
      loggedIn = false;
      status = 204;
    }
    await route.fulfill({ status, json: status === 204 ? undefined : data });
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '家长登录' })).toBeVisible();
  await page.getByLabel('邮箱', { exact: true }).fill('parent@example.test');
  await page.getByLabel('密码', { exact: true }).fill('test-password-123');
  await page.getByRole('button', { name: '登录', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: '每一题，都值得弄懂。' }),
  ).toBeVisible();
  await page.getByRole('link', { name: '建立孩子档案' }).click();
  await page.getByLabel('孩子昵称').fill('小岛');
  await page.getByRole('button', { name: '添加孩子' }).click();
  await expect(page.getByRole('status')).toHaveText('孩子档案已创建');
  await page
    .getByRole('navigation', {
      name: testInfo.project.name === 'mobile' ? '移动端导航' : '主要导航',
    })
    .getByRole('link', { name: '首页', exact: true })
    .click();
  await expect(page.getByLabel('正在陪伴')).toHaveValue('child');
  for (const label of ['复习', '打印']) {
    await page
      .getByRole('navigation', {
        name: testInfo.project.name === 'mobile' ? '移动端导航' : '主要导航',
      })
      .getByRole('link', { name: label, exact: true })
      .click();
    await expect(
      page.getByRole('heading', {
        name: label === '复习' ? '今日复习' : 'A4 打印',
        exact: true,
      }),
    ).toBeVisible();
  }
  await page.goto('/#/');
  await expect(
    page.getByRole('heading', { name: '每一题，都值得弄懂。' }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: `/tmp/math-${testInfo.project.name}.png`,
    fullPage: true,
  });
  expect(errors).toEqual([]);
  await page.getByRole('button', { name: '退出登录' }).click();
  await expect(page.getByRole('heading', { name: '家长登录' })).toBeVisible();
});
