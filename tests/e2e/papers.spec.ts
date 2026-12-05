import { test, expect } from '@playwright/test';
import sharp from 'sharp';
test('real local API: upload, rotate, draw, parent confirm, search and refresh', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/#/login');
  await page.getByLabel('邮箱', { exact: true }).fill('browser@fixture.test');
  await page.getByLabel('密码', { exact: true }).fill('local-browser-test-123');
  await page.getByRole('button', { name: '登录', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: '每一题，都值得弄懂。' }),
  ).toBeVisible();
  await page.goto('/#/settings');
  await page.getByLabel('孩子昵称').fill('手工收题-' + info.project.name);
  await page.getByRole('button', { name: '添加孩子' }).click();
  await expect(page.getByRole('status')).toHaveText('孩子档案已创建');
  await page.goto('/#/papers/new');
  await page.getByLabel('试卷名称').fill('匿名合成卷-' + info.project.name);
  await page
    .getByLabel('孩子', { exact: true })
    .selectOption({ label: '手工收题-' + info.project.name });
  await expect(
    page.getByLabel('从相册选择图片', { exact: true }),
  ).toBeEnabled();
  const image = await sharp(
    Buffer.from(
      '<svg width="1000" height="1400"><rect width="1000" height="1400" fill="white"/><text x="80" y="180" font-size="60">12 + 8 = ?</text><text x="80" y="360" font-size="60">9 x 7 = ?</text></svg>',
    ),
  )
    .png()
    .toBuffer();
  const albumChooserPromise = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: '从相册选择', exact: true }).click();
  const albumChooser = await albumChooserPromise;
  expect(albumChooser.isMultiple()).toBe(true);
  await albumChooser.setFiles({
    name: 'synthetic-math.png',
    mimeType: 'image/png',
    buffer: image,
  });
  await expect(
    page.getByRole('button', { name: '确认并识别整卷' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: '拍照上传', exact: true }),
  ).toBeEnabled();
  const cameraChooserPromise = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: '拍照上传', exact: true }).click();
  const cameraChooser = await cameraChooserPromise;
  expect(cameraChooser.isMultiple()).toBe(false);
  await expect(
    page.getByLabel('拍摄试卷图片', { exact: true }),
  ).toHaveAttribute('capture', 'environment');
  await cameraChooser.setFiles({
    name: 'same-camera-photo.png',
    mimeType: 'image/png',
    buffer: image,
  });
  await expect(page.getByText('same-camera-photo.png：重复图片')).toBeVisible();
  await expect(
    page.getByRole('button', { name: '拍照上传', exact: true }),
  ).toBeEnabled();
  for (let i = 0; i < 4; i++) {
    await page.getByRole('button', { name: '旋转90°' }).click();
    await expect(page.getByRole('button', { name: '旋转90°' })).toBeEnabled();
  }
  await page.getByRole('link', { name: '先遮挡隐私 / 暂用手工录题' }).click();
  await expect(page.getByRole('button', { name: '结束本卷核对' })).toHaveCount(
    0,
  );
  await page.getByRole('button', { name: '手动补充漏题', exact: true }).click();
  const surface = page.getByTestId('paper-canvas');
  await expect(surface.locator('img')).toBeVisible();
  await surface.scrollIntoViewIfNeeded();
  const rect = await surface.boundingBox();
  if (!rect) throw new Error('No canvas');
  await page.mouse.move(
    rect.x + rect.width * 0.04,
    rect.y + rect.height * 0.08,
  );
  await page.mouse.down();
  await page.mouse.move(rect.x + rect.width * 0.7, rect.y + rect.height * 0.2, {
    steps: 6,
  });
  await page.mouse.up();
  await page.getByLabel('题号', { exact: true }).fill('1');
  await page.getByLabel('题干转写（不填孩子旧答案）').fill('12 + 8 = ?');
  await page.getByRole('button', { name: '保存并核对这题' }).click();
  await expect(
    page.getByRole('heading', { name: '第1题 · 家长核对' }),
  ).toBeVisible();
  await page.getByLabel('家长最终决定').selectOption('confirmed_wrong');
  await page.getByLabel('计算', { exact: true }).check();
  await page.getByRole('button', { name: '保存家长决定' }).click();
  await expect(
    page.getByRole('heading', { name: '本页题目 · 1题' }),
  ).toBeVisible();
  await page.screenshot({
    path: `/tmp/math-phase-b-review-${info.project.name}.png`,
    fullPage: true,
  });
  await page.goto('/#/mistakes');
  await page.getByLabel('搜索题干').fill('12 + 8');
  await page.getByRole('button', { name: '筛选', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: '第1题', exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('heading', { name: '第1题', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: '查看原卷题图' }).click();
  await expect
    .poll(() =>
      page
        .getByAltText('第1题原卷裁图')
        .evaluate((img) => (img as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: `/tmp/math-phase-b-${info.project.name}.png`,
    fullPage: true,
  });
  await page.getByRole('link', { name: '查看原卷并重新核对' }).click();
  await expect(
    page.getByRole('heading', { name: '清洁题面与家长答案', exact: true }),
  ).toBeVisible();
  await page
    .getByLabel('孩子练习题面（不含答案）')
    .fill('计算：12 + 8 =（    ）');
  await page
    .getByLabel('家长核实的答案与解析（单独输出）')
    .fill('答案：20。先凑整，再计算。');
  await page
    .getByRole('checkbox', {
      name: '我确认孩子题面不包含旧答案、批改痕迹或正确解析',
    })
    .check();
  await page
    .getByRole('checkbox', { name: '我确认题意完整，答案已经核实' })
    .check();
  await page.getByRole('button', { name: '确认清洁题面可打印' }).click();
  await expect(page.getByRole('status')).toHaveText(
    '清洁题面已由家长确认，可以加入打印卷',
  );
  await page.goto('/#/print');
  await page.getByRole('checkbox').check();
  await page
    .getByRole('button', { name: '生成练习卷与答案', exact: true })
    .click();
  await expect(
    page.getByRole('link', { name: '孩子练习卷 PDF' }).first(),
  ).toBeVisible();
  const pdf = await page.request.get(
    (await page
      .getByRole('link', { name: '孩子练习卷 PDF' })
      .first()
      .getAttribute('href'))!,
  );
  expect(pdf.status()).toBe(200);
  expect((await pdf.body()).subarray(0, 4).toString()).toBe('%PDF');
  await page.screenshot({
    path: `/tmp/math-v1-print-${info.project.name}.png`,
    fullPage: true,
  });
  await page.goto('/#/reviews/today');
  await expect(
    page.getByText('计算：12 + 8 =（    ）', { exact: true }),
  ).toBeVisible();
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: '独立做对', exact: true }).click();
  await expect(
    page.getByText('今天没有到期题。确认错题后，会自动建立复习安排。'),
  ).toBeVisible();
  await page.screenshot({
    path: `/tmp/math-v1-review-${info.project.name}.png`,
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});
