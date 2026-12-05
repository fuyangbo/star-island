import { test, expect } from '@playwright/test';

test('whole-page recognition creates questions before manual review (API fixture)', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  let analyzed = false;
  let submissions = 0;
  const paperId = 'whole-page-paper';
  const paperPage = {
    id: 'page-1',
    pageNo: 1,
    revision: 0,
    rotation: 0,
    imageUrl: '/fixture-paper.svg',
    originalUrl: '/fixture-paper.svg',
    qualityNotes: [],
    redactionMask: [],
  };
  const questions = [1, 2].map((n) => ({
    id: `question-${n}`,
    pageId: 'page-1',
    questionNo: String(n),
    revision: 0,
    stemText: n === 1 ? '12 + 8 = ?' : '9 × 7 = ?',
    boundingBox: {
      x1: 0.1,
      y1: 0.1 + (n - 1) * 0.3,
      x2: 0.8,
      y2: 0.3 + (n - 1) * 0.3,
    },
    reviewDecision: 'pending',
    aiJudgment: 'uncertain',
  }));
  await page.route('**/fixture-paper.svg*', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"><rect width="600" height="800" fill="white"/><text x="60" y="160" font-size="36">12 + 8 = ?</text><text x="60" y="400" font-size="36">9 × 7 = ?</text></svg>',
    }),
  );
  await page.route('http://127.0.0.1:5186/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    let data: unknown = {};
    if (path === '/api/auth/me')
      data = { user: { id: 'parent', email: 'whole-page@fixture.test' } };
    else if (path === '/api/children') data = { children: [] };
    else if (path === `/api/papers/${paperId}`)
      data = {
        id: paperId,
        title: '整页识别演示卷',
        status: analyzed ? 'needs_review' : 'draft',
        pages: [paperPage],
        questions: analyzed ? questions : [],
        pendingCount: analyzed ? 2 : 0,
        confirmedWrongCount: 0,
      };
    else if (path === `/api/papers/${paperId}/progress`)
      data = {
        status: analyzed ? 'needs_review' : 'draft',
        state: analyzed ? 'completed' : undefined,
        pagesTotal: 1,
        pagesDone: analyzed ? 1 : 0,
        coverageNotes: [],
      };
    else if (path === `/api/papers/${paperId}/analyze`) {
      expect(route.request().postDataJSON()).toMatchObject({
        consentCloud: true,
        consentCost: true,
      });
      analyzed = true;
      submissions++;
      data = { id: 'run', state: 'queued' };
    }
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify(data),
    });
  });
  await page.goto(`/#/papers/${paperId}/review`);
  await expect(
    page.getByText('还没有识别结果。先识别整张试卷，无需逐题手动框选。'),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: '结束本卷核对' })).toHaveCount(
    0,
  );
  await page.getByRole('link', { name: '开始整卷识别', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: '整卷自动识别', exact: true }),
  ).toBeVisible();
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: '开始整卷识别', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/papers/${paperId}/review`));
  await expect(
    page.getByRole('heading', { name: '本页题目 · 2题' }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: /第1题 · 待家长核对/ }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: '结束本卷核对' }),
  ).toBeDisabled();
  await expect
    .poll(() =>
      page
        .getByTestId('paper-canvas')
        .locator('img')
        .evaluate((image) => (image as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(0);
  expect(submissions).toBe(1);
  expect(errors).toEqual([]);
  expect(await page.locator('vite-error-overlay').count()).toBe(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: `/tmp/math-whole-page-${info.project.name}.png`,
    fullPage: true,
  });
});
