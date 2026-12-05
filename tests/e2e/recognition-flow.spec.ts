import { test, expect, type Page } from '@playwright/test';
async function fixture(
  page: Page,
  uncertainFirst = false,
  committedOnLoss = false,
) {
  const id = 'flow-paper';
  let uploaded = false;
  let phase = 'draft';
  const keys: string[] = [];
  const paperPage = {
    id: 'flow-page',
    pageNo: 1,
    revision: 0,
    rotation: 0,
    imageUrl: '/flow-fixture.svg',
    originalUrl: '/flow-fixture.svg',
    qualityNotes: [],
    redactionMask: [],
  };
  const question = {
    id: 'flow-question',
    pageId: 'flow-page',
    questionNo: '1',
    stemText: '12 + 8 = ?',
    revision: 0,
    reviewDecision: 'pending',
    aiJudgment: 'uncertain',
    boundingBox: { x1: 0.1, y1: 0.1, x2: 0.8, y2: 0.4 },
  };
  await page.route('**/flow-fixture.svg*', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"><rect width="600" height="800" fill="white"/><text x="60" y="150" font-size="30">12 + 8 = ?</text></svg>',
    }),
  );
  await page.route('http://127.0.0.1:5186/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    let data: unknown = {};
    if (path === '/api/auth/me')
      data = { user: { id: 'parent', email: 'fixture@example.test' } };
    else if (path === '/api/children')
      data = { children: [{ id: 'child', nickname: '小岛', grade: 4 }] };
    else if (path === '/api/papers' && route.request().method() === 'POST')
      data = { paper: { id } };
    else if (path === `/api/papers/${id}/pages`) {
      uploaded = true;
      data = { page: paperPage };
    } else if (path === `/api/papers/${id}`)
      data = {
        id,
        childId: 'child',
        revision: 0,
        title: '流程合成卷',
        correctionMode: 'mixed',
        status: phase === 'completed' ? 'needs_review' : phase,
        pages: uploaded ? [paperPage] : [],
        questions: phase === 'completed' ? [question] : [],
        pendingCount: phase === 'completed' ? 1 : 0,
        confirmedWrongCount: 0,
      };
    else if (path === `/api/papers/${id}/analyze`) {
      const body = route.request().postDataJSON();
      expect(body).toMatchObject({ consentCloud: true, consentCost: true });
      keys.push(body.requestKey);
      // A lost response must not cause a second billable task on retry.
      phase =
        uncertainFirst && keys.length === 1 && !committedOnLoss
          ? 'draft'
          : 'queued';
      if (uncertainFirst && keys.length === 1) {
        await route.abort();
        return;
      }
      data = { id: 'run', state: 'queued' };
    } else if (path === `/api/papers/${id}/progress`)
      data = {
        status: phase === 'completed' ? 'needs_review' : phase,
        state: phase,
        pagesDone: phase === 'completed' ? 1 : 0,
        pagesTotal: 1,
        coverageNotes: [],
      };
    await route.fulfill({ json: data });
  });
  await page.goto('/#/papers/new');
  await expect(
    page.getByRole('button', { name: '从相册选择', exact: true }),
  ).toBeEnabled();
  await page.getByLabel('从相册选择图片', { exact: true }).setInputFiles({
    name: 'fixture.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.from('synthetic fixture'),
  });
  const start = page.getByRole('button', {
    name: '确认并识别整卷',
    exact: true,
  });
  await expect(start).toBeEnabled();
  return {
    keys,
    start,
    finish: () => {
      phase = 'completed';
    },
  };
}
test('one confirmation submits once, refresh only resumes progress, then opens parent review', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const { keys, start, finish } = await fixture(page);
  expect(keys).toHaveLength(0);
  page.once('dialog', (dialog) => dialog.dismiss());
  await start.click();
  expect(keys).toHaveLength(0);
  page.once('dialog', (dialog) => dialog.accept());
  await start.click();
  await expect(page).toHaveURL(/\/progress\?follow=1$/);
  await expect(
    page.getByRole('heading', { name: '正在排队', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: '开始整卷识别', exact: true }),
  ).toHaveCount(0);
  expect(keys).toHaveLength(1);
  await page.reload();
  await expect(
    page.getByRole('heading', { name: '正在排队', exact: true }),
  ).toBeVisible();
  expect(keys).toHaveLength(1);
  finish();
  await expect(page).toHaveURL(/\/review$/);
  await expect(
    page.getByRole('heading', { name: '本页题目 · 1题' }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: /第1题 · 待家长核对/ }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: '结束本卷核对' }),
  ).toBeDisabled();
  expect(keys).toHaveLength(1);
  expect(errors).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: `/tmp/math-flow-review-${info.project.name}.png`,
    fullPage: true,
  });
});
test('retry after a lost submission response reuses its idempotency key', async ({
  page,
}) => {
  const { keys, start } = await fixture(page, true);
  page.once('dialog', (dialog) => dialog.accept());
  await start.click();
  await expect(page.getByRole('alert')).toBeVisible();
  expect(keys).toHaveLength(1);
  page.once('dialog', (dialog) => dialog.accept());
  await start.click();
  await expect(page).toHaveURL(/\/progress\?follow=1$/);
  expect(keys).toHaveLength(2);
  expect(new Set(keys).size).toBe(1);
});

test('a lost response after acceptance resumes the queued task without another submission', async ({
  page,
}) => {
  const { keys, start } = await fixture(page, true, true);
  page.once('dialog', (dialog) => dialog.accept());
  await start.click();
  await expect(page.getByRole('alert')).toBeVisible();
  page.once('dialog', (dialog) => dialog.accept());
  await start.click();
  await expect(page).toHaveURL(/\/progress\?follow=1$/);
  expect(keys).toHaveLength(1);
});
