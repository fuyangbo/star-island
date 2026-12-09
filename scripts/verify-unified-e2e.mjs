import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, mkdtemp, rm, stat, writeFile } from 'node:fs/promises';
import http from 'node:http';
import { createServer as createNetServer } from 'node:net';
import { tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';
import { chromium } from '@playwright/test';
import argon2 from 'argon2';
import EmbeddedPostgres from 'embedded-postgres';
import sharp from 'sharp';
import { buildApp } from '../apps/api/dist/app.js';
import { prismaStore } from '../apps/api/dist/auth/store.js';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const unifiedDistDir = join(root, 'unified-dist');
const screenshotDir =
  process.env.E2E_SCREENSHOT_DIR || join(root, '.local/e2e-screenshots');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.m4a': 'audio/mp4',
  '.mp3': 'audio/mpeg',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ico': 'image/x-icon',
};

async function findFreePort() {
  const probe = createNetServer();
  await new Promise((resolveListen) =>
    probe.listen(0, '127.0.0.1', resolveListen),
  );
  const address = probe.address();
  assert(address && typeof address !== 'string');
  const { port } = address;
  await new Promise((resolveClose, rejectClose) =>
    probe.close((err) => (err ? rejectClose(err) : resolveClose())),
  );
  return port;
}

function runPrismaMigrate(databaseUrl, dbPassword) {
  return new Promise((resolveRun, rejectRun) => {
    const child = spawn('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
      cwd: root,
      env: { ...process.env, DATABASE_URL: databaseUrl },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    child.stdout.on('data', (chunk) => {
      output += chunk.toString();
    });
    child.stderr.on('data', (chunk) => {
      output += chunk.toString();
    });
    child.once('error', rejectRun);
    child.once('exit', (code) => {
      if (code === 0) resolveRun();
      else rejectRun(new Error(output.replaceAll(dbPassword, '[redacted]')));
    });
  });
}

async function resolveStaticFile(pathname) {
  const cleanPath = decodeURIComponent(pathname);
  const serveSafe = async (rel) => {
    const candidate = resolve(unifiedDistDir, rel.replace(/^\/+/, ''));
    if (
      candidate !== unifiedDistDir &&
      !candidate.startsWith(unifiedDistDir + sep)
    ) {
      return null;
    }
    const info = await stat(candidate).catch(() => null);
    if (info?.isFile()) return candidate;
    return null;
  };

  const direct = await serveSafe(cleanPath);
  if (direct) return direct;

  if (cleanPath.startsWith('/english/')) {
    return serveSafe('english/index.html');
  }
  if (cleanPath.startsWith('/math-paper/')) {
    return serveSafe('math-paper/index.html');
  }
  return serveSafe('index.html');
}

async function createMockEnglishAssets(assetsDir) {
  const pagesDir = join(assetsDir, 'textbook/4a/pages');
  const audioDir = join(assetsDir, 'textbook-audio/4a');
  await mkdir(pagesDir, { recursive: true });
  await mkdir(audioDir, { recursive: true });

  const sampleJpg = await sharp({
    create: {
      width: 24,
      height: 24,
      channels: 3,
      background: { r: 240, g: 246, b: 255 },
    },
  })
    .jpeg()
    .toBuffer();

  for (const pageNo of [2, 3, 4, 5]) {
    await writeFile(join(pagesDir, `page-${pageNo}.jpg`), sampleJpg);
  }
  await writeFile(
    join(assetsDir, 'textbook/4a/book.pdf'),
    Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n'),
  );

  const mockMp3 = Buffer.alloc(4096, 0x55);
  Buffer.from('ID3\x03\x00\x00\x00\x00\x00\x00MOCK4AAUDIO').copy(mockMp3, 0);
  for (const trackNo of [3, 4, 5, 6, 7, 8, 9]) {
    await writeFile(join(audioDir, `track-${trackNo}.mp3`), mockMp3);
  }
}

async function resolveBrowserLaunchOptions() {
  const candidates = [
    process.env.PLAYWRIGHT_CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter(Boolean);
  for (const executablePath of candidates) {
    const exists = await stat(executablePath).catch(() => null);
    if (exists?.isFile()) {
      return { headless: true, executablePath };
    }
  }
  return { headless: true };
}

async function assertNoHorizontalOverflow(page, label) {
  for (const vp of [
    { name: 'landscape', width: 1180, height: 820 },
    { name: 'portrait', width: 820, height: 1180 },
  ]) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.waitForTimeout(120);
    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    assert(
      metrics.scrollWidth <= metrics.innerWidth,
      `[${label} @ ${vp.name} ${vp.width}x${vp.height}] 发生横向溢出: scrollWidth=${metrics.scrollWidth} > innerWidth=${metrics.innerWidth}`,
    );
  }
  await page.setViewportSize({ width: 1180, height: 820 });
  await page.evaluate(
    () =>
      new Promise((resolveFrame) =>
        requestAnimationFrame(() => requestAnimationFrame(resolveFrame)),
      ),
  );
  await page.waitForTimeout(150);
}

await stat(join(unifiedDistDir, 'index.html')).catch(() => {
  throw new Error(
    '缺少 unified-dist/index.html，请先执行 bash scripts/build-unified.sh',
  );
});
await stat(join(root, 'apps/api/dist/app.js')).catch(() => {
  throw new Error(
    '缺少 apps/api/dist/app.js，请先执行 pnpm --filter @star/api build',
  );
});

await mkdir(screenshotDir, { recursive: true });
const tempDir = await mkdtemp(join(tmpdir(), 'star-unified-e2e-'));
const pgPort = await findFreePort();
const dbPassword = randomBytes(16).toString('hex');
const databaseUrl = `postgresql://star_e2e:${dbPassword}@127.0.0.1:${pgPort}/star_e2e?connection_limit=4`;

const pg = new EmbeddedPostgres({
  databaseDir: join(tempDir, 'pg-data'),
  user: 'star_e2e',
  password: dbPassword,
  port: pgPort,
  persistent: false,
  createPostgresUser: false,
  postgresFlags: ['-h', '127.0.0.1', '-k', tempDir],
  onLog: () => {},
  onError: () => {},
});

let db;
let apiApp;
let proxyServer;
let browser;

try {
  console.log('==> [1/6] 启动临时 PostgreSQL 并执行全部 Prisma 迁移...');
  await pg.initialise();
  await pg.start();
  await pg.createDatabase('star_e2e');
  await runPrismaMigrate(databaseUrl, dbPassword);

  db = new PrismaClient({ datasourceUrl: databaseUrl });
  const testEmail = 'parent@example.com';
  const testPassword = 'StarIsland2026!';
  const passwordHash = await argon2.hash(testPassword, {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });

  const user = await db.user.create({
    data: { email: testEmail, passwordHash, nickname: '爸爸' },
  });
  const family = await db.family.create({ data: { name: '小米家' } });
  await db.familyMember.create({
    data: { familyId: family.id, userId: user.id, role: 'owner' },
  });
  const child = await db.child.create({
    data: {
      parentId: user.id,
      familyId: family.id,
      nickname: '小米',
      grade: 4,
      englishProfile: {
        grade: 4,
        schoolTextbook: 'wuchang-4a',
        schoolLesson: '4a-u1-l1',
      },
      englishTasks: ['listen', 'read', 'speak', 'words'],
    },
  });

  const privateDir = join(tempDir, 'private');
  const assetsDir = join(tempDir, 'english-assets');
  await mkdir(privateDir, { recursive: true });
  await createMockEnglishAssets(assetsDir);

  let inject503AuthMe = false;
  let apiPort = 0;

  proxyServer = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
    const { pathname } = reqUrl;

    if (pathname === '/api/auth/me' && inject503AuthMe) {
      res.writeHead(503, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(JSON.stringify({ status: 'unavailable' }));
      return;
    }

    if (pathname.startsWith('/api/')) {
      const upstreamReq = http.request(
        {
          hostname: '127.0.0.1',
          port: apiPort,
          path: reqUrl.pathname + reqUrl.search,
          method: req.method,
          headers: req.headers,
        },
        (upstreamRes) => {
          res.writeHead(upstreamRes.statusCode ?? 502, upstreamRes.headers);
          upstreamRes.pipe(res);
        },
      );
      upstreamReq.on('error', (err) => {
        if (!res.headersSent) {
          res.writeHead(502, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ message: err.message }));
        }
      });
      req.pipe(upstreamReq);
      return;
    }

    if (pathname === '/english') {
      res.writeHead(301, { Location: '/english/' });
      res.end();
      return;
    }
    if (pathname === '/math-paper') {
      res.writeHead(301, { Location: '/math-paper/' });
      res.end();
      return;
    }

    const filePath = await resolveStaticFile(pathname);
    if (!filePath) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const ext = extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    });
    createReadStream(filePath).pipe(res);
  });

  await new Promise((resolveListen) =>
    proxyServer.listen(0, '127.0.0.1', resolveListen),
  );
  const proxyAddr = proxyServer.address();
  assert(proxyAddr && typeof proxyAddr !== 'string');
  const proxyPort = proxyAddr.port;
  const baseUrl = `http://127.0.0.1:${proxyPort}`;

  apiApp = await buildApp({
    store: prismaStore(db),
    db,
    storageRoot: privateDir,
    englishAssets: {
      textbookPath: join(assetsDir, 'textbook'),
      textbookAudioPath: join(assetsDir, 'textbook-audio'),
    },
    origin: baseUrl,
    secureCookie: false,
    logger: false,
  });
  const apiAddr = await apiApp.listen({ host: '127.0.0.1', port: 0 });
  apiPort = Number(new URL(apiAddr).port);

  console.log(
    `==> [2/6] 启动本地统一服务 ${baseUrl} (API :${apiPort}) 与无头 Chrome...`,
  );
  browser = await chromium.launch(await resolveBrowserLaunchOptions());
  const context = await browser.newContext({
    viewport: { width: 1180, height: 820 },
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();

  const unexpectedConsoleErrors = [];
  const pageErrors = [];
  const http401Responses = [];
  const unexpectedHttp500s = [];

  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text();
    if (inject503AuthMe && text.includes('503')) return;
    unexpectedConsoleErrors.push(text);
  });
  page.on('response', (res) => {
    if (res.status() === 401) {
      http401Responses.push(`${res.status()} ${res.url()}`);
    } else if (
      res.status() >= 500 &&
      !(
        inject503AuthMe &&
        res.url().includes('/api/auth/me') &&
        res.status() === 503
      )
    ) {
      unexpectedHttp500s.push(`${res.status()} ${res.url()}`);
    }
  });

  // 1. 未登录态访问 /、/english/、/math-paper/
  console.log(
    '==> [3/6] 验收 1: 未登录访问 /、/english/、/math-paper/ 均落地 AuthGate 且零 401/错误...',
  );
  await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
  await page
    .getByRole('heading', { name: '家长登录学习机' })
    .waitFor({ state: 'visible' });
  await assertNoHorizontalOverflow(page, 'AuthGate');
  await page.screenshot({
    path: join(screenshotDir, '01-auth-gate-ipad.png'),
    fullPage: false,
  });

  await page.goto(`${baseUrl}/english/#/curriculum`, {
    waitUntil: 'networkidle',
  });
  await page.waitForFunction(
    () =>
      window.location.pathname === '/' &&
      window.location.search.includes('next='),
  );
  await page
    .getByRole('heading', { name: '家长登录学习机' })
    .waitFor({ state: 'visible' });
  await page
    .getByText('登录后将直达：英语成长岛')
    .waitFor({ state: 'visible' });

  await page.goto(`${baseUrl}/math-paper/#/mistakes`, {
    waitUntil: 'networkidle',
  });
  await page.waitForFunction(
    () =>
      window.location.pathname === '/' &&
      window.location.search.includes('next='),
  );
  await page
    .getByRole('heading', { name: '家长登录学习机' })
    .waitFor({ state: 'visible' });
  await page
    .getByText('登录后将直达：数学整卷错题本')
    .waitFor({ state: 'visible' });

  assert.deepEqual(http401Responses, [], '未登录访问不应产生任何 HTTP 401');
  assert.deepEqual(
    unexpectedConsoleErrors,
    [],
    '未登录访问不应产生任何控制台错误',
  );

  // 2. 登录、写语文笔记、数学思维通关、云端同步与刷新/清 localStorage 恢复
  console.log(
    '==> [4/6] 验收 2: 统一登录 → 语文笔记 + 数学思维通关 → 清缓存云端还原 + 家庭中心...',
  );
  await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
  await page.locator('#login-email').fill(testEmail);
  await page.locator('#login-password').fill(testPassword);
  await page.getByRole('button', { name: '登录并进入学习机' }).click();

  await page.locator('.os1-stage').waitFor({ state: 'visible' });
  await assertNoHorizontalOverflow(page, 'PortalDesktop');

  const cachedAfterLogin = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('star-os:cached-session') || 'null'),
  );
  assert.equal(cachedAfterLogin?.childName, '小米');
  assert.equal(cachedAfterLogin?.activeChildId, child.id);

  // 语文精读笔记
  await page.locator('.os1-rail-item', { hasText: '语文' }).click();
  await page
    .getByRole('heading', { name: /语文成长岛/ })
    .waitFor({ state: 'visible' });
  await page.getByRole('button', { name: /开始今日精读/ }).click();
  await page.locator('#cn-lesson-dialog-title').waitFor({ state: 'visible' });
  const testNote = '树叶跟着小鹿走过森林和小溪，我也学会了找关键句！';
  await page.locator('dialog[open] .cn-textarea').fill(testNote);
  await page.getByRole('button', { name: /保存想法/ }).click();
  await page.locator('.cn-saved-banner').waitFor({ state: 'visible' });
  await page.getByRole('button', { name: '关闭阅读弹窗' }).click();

  // 数学思维第一关：bal-g4-1（小熊的蜂蜜罐 18g = 10 + 5 + 3）
  await page.locator('.os1-rail-item', { hasText: '数学' }).click();
  await page.getByRole('button', { name: '去玩天平' }).click();
  await page
    .getByRole('heading', { name: '小熊的蜂蜜罐' })
    .waitFor({ state: 'visible' });

  const cloudPutPromise = page.waitForResponse(
    (res) =>
      res.url().includes(`/api/portal/children/${child.id}/state`) &&
      res.request().method() === 'PUT' &&
      res.status() === 200,
    { timeout: 10000 },
  );
  await page.getByRole('button', { name: /10克/ }).click();
  await page.getByRole('button', { name: /5克/ }).click();
  await page.getByRole('button', { name: /3克/ }).click();
  await page.getByText('✅ 已点亮').waitFor({ state: 'visible' });
  await cloudPutPromise;

  await page.getByRole('button', { name: '回到星星桌面' }).click();
  await page.locator('.os1-rail-item', { hasText: 'AI智学' }).click();
  await page.locator('.os1-progress-pill', { hasText: /已点亮 1\// }).waitFor({ state: 'visible' });
  await page.getByText(/本年级已读 1\//).waitFor({ state: 'visible' });
  await page.screenshot({
    path: join(screenshotDir, '02-portal-desktop-ipad.png'),
    fullPage: false,
  });

  // 刷新与清 localStorage['star-island:v1'] 后云端还原
  await page.reload({ waitUntil: 'networkidle' });
  await page.locator('.os1-progress-pill', { hasText: /已点亮 1\// }).waitFor({ state: 'visible' });
  await page.getByText(/本年级已读 1\//).waitFor({ state: 'visible' });

  await page.evaluate(() => localStorage.removeItem('star-island:v1'));
  await page.reload({ waitUntil: 'networkidle' });
  await page.locator('.os1-progress-pill', { hasText: /已点亮 1\// }).waitFor({ state: 'visible' });
  await page.getByText(/本年级已读 1\//).waitFor({ state: 'visible' });
  await page.locator('.os1-rail-item', { hasText: '语文' }).click();
  await page.getByRole('button', { name: /开始今日精读|重温今日精读/ }).click();
  await page
    .locator('dialog[open] .cn-reader-toc-item.done:visible, dialog[open] .cn-story-chip.done:visible')
    .first()
    .click();
  const restoredNote = await page.locator('dialog[open] .cn-textarea').inputValue();
  assert.equal(restoredNote, testNote, '清缓存后语文笔记未从云端还原');
  await page.getByRole('button', { name: '关闭阅读弹窗' }).click();
  await page.locator('.os1-rail-item', { hasText: '成长档案' }).click();
  await page
    .getByText(/数学思维 1\/\d+ 关 · 语文精读 1\//)
    .waitFor({ state: 'visible' });

  // 家庭与账号中心弹窗截图
  await page.locator('.os1-rail-item', { hasText: 'AI智学' }).click();
  await page.getByRole('button', { name: '打开家庭与账号中心' }).click();
  const familyDialog = page.locator('dialog[open]');
  await familyDialog
    .locator('#parent-corner-title')
    .waitFor({ state: 'visible' });
  await familyDialog.getByText('小米（4年级）').waitFor({ state: 'visible' });
  await familyDialog.getByText('已实时同步').waitFor({ state: 'visible' });
  await page.screenshot({
    path: join(screenshotDir, '03-family-center-ipad.png'),
    fullPage: false,
  });
  await familyDialog.getByRole('button', { name: '关闭', exact: true }).click();

  // 3. 503 离线伴学模式与恢复后自动合并
  console.log('==> [5/6] 验收 3: 503 离线伴学降级与恢复联网自动无损合并...');
  inject503AuthMe = true;
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('.os1-offline-banner').waitFor({ state: 'visible' });
  await assertNoHorizontalOverflow(page, 'OfflineCompanion');
  await page.screenshot({
    path: join(screenshotDir, '04-offline-companion-ipad.png'),
    fullPage: false,
  });

  // 离线状态继续语文收藏 + 数学思维第 2 关（36g - 10g = 20 + 5 + 1）
  await page.locator('.os1-rail-item', { hasText: '语文' }).click();
  await page.getByRole('button', { name: /去看金句/ }).click();
  await page.locator('dialog[open] .cn-heart-btn').first().click();
  await page.locator('dialog[open]').getByText('♥ 已藏').first().waitFor({ state: 'visible' });
  await page.getByRole('button', { name: '关闭金句弹窗' }).click();

  await page.locator('.os1-rail-item', { hasText: '数学' }).click();
  await page.getByRole('button', { name: '去玩天平' }).click();
  await page
    .getByRole('heading', { name: '已经放好的蛋糕盘' })
    .waitFor({ state: 'visible' });
  await page.getByRole('button', { name: /20克/ }).click();
  await page.getByRole('button', { name: /5克/ }).click();
  await page.getByRole('button', { name: /1克/ }).click();
  await page.getByText('✅ 已点亮').waitFor({ state: 'visible' });
  await page.getByRole('button', { name: '回到星星桌面' }).click();

  const dirtyBeforeRecovery = await page.evaluate(() =>
    localStorage.getItem('star-os:dirty-sync'),
  );
  assert.equal(
    dirtyBeforeRecovery,
    '1',
    '离线修改后应设置 star-os:dirty-sync = 1',
  );

  inject503AuthMe = false;
  const mergePromise = page.waitForResponse(
    (res) =>
      res.url().includes(`/api/portal/children/${child.id}/merge`) &&
      res.request().method() === 'POST' &&
      res.status() === 200,
    { timeout: 10000 },
  );
  await page.reload({ waitUntil: 'networkidle' });
  await mergePromise;
  assert.equal(await page.locator('.os1-offline-banner').count(), 0);
  const dirtyAfterRecovery = await page.evaluate(() =>
    localStorage.getItem('star-os:dirty-sync'),
  );
  assert.equal(dirtyAfterRecovery, null, '恢复联网自动合并后应清除 dirty-sync');

  const cloudRow = await db.portalState.findUniqueOrThrow({
    where: { childId: child.id },
  });
  assert.equal(cloudRow.totalStars, 7);
  assert(
    Object.hasOwn(cloudRow.completedLevels, 'bal-g4-1') &&
      Object.hasOwn(cloudRow.completedLevels, 'bal-g4-2'),
    '离线通关记录应合并上云',
  );

  // 4. 免二次登录直达 /english/ 与 /math-paper/
  console.log(
    '==> [6/6] 验收 4 & 5: 单点免登直达英语(Range 206)/数学(A4打印) 与退出彻底清缓存...',
  );
  await page.goto(`${baseUrl}/english/`, { waitUntil: 'networkidle' });
  assert.equal(new URL(page.url()).pathname, '/english/');
  await page
    .locator('.account-banner')
    .getByText('小米')
    .waitFor({ state: 'visible' });
  await assertNoHorizontalOverflow(page, 'EnglishApp');

  const audioCheck = await page.evaluate(async (cid) => {
    const resp = await fetch(
      `/api/english/children/${cid}/textbook-audio/4a/3`,
      {
        headers: { Range: 'bytes=0-15' },
        credentials: 'same-origin',
      },
    );
    const buf = await resp.arrayBuffer();
    return {
      status: resp.status,
      contentRange: resp.headers.get('content-range'),
      cacheControl: resp.headers.get('cache-control'),
      byteLength: buf.byteLength,
    };
  }, child.id);
  assert.equal(audioCheck.status, 206, '4A 音频 Range 请求应返回 HTTP 206');
  assert.match(audioCheck.contentRange ?? '', /^bytes 0-15\/\d+$/);
  assert.equal(audioCheck.cacheControl, 'no-store');
  assert.equal(audioCheck.byteLength, 16);

  await page.goto(`${baseUrl}/math-paper/`, { waitUntil: 'networkidle' });
  assert.equal(new URL(page.url()).pathname, '/math-paper/');
  await page
    .getByRole('heading', { name: '每一题，都值得弄懂。' })
    .waitFor({ state: 'visible' });
  assert.equal(await page.locator('#child').inputValue(), child.id);
  await assertNoHorizontalOverflow(page, 'MathPaperApp');

  await page.emulateMedia({ media: 'print' });
  const printBgImage = await page.evaluate(
    () => getComputedStyle(document.body).backgroundImage,
  );
  assert.equal(
    printBgImage,
    'none',
    '打印媒体样式下 body backgroundImage 应为 none',
  );
  await page.emulateMedia({ media: 'screen' });

  // 5. 退出登录清空全部 4 个 localStorage 键，拦截子模块，503 下不可离线进入
  await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: '打开家庭与账号中心' }).click();
  await page
    .locator('dialog[open]')
    .getByRole('button', { name: '退出当前账号' })
    .click();
  await page
    .getByRole('heading', { name: '家长登录学习机' })
    .waitFor({ state: 'visible' });

  const storageAfterLogout = await page.evaluate(() => ({
    cachedSession: localStorage.getItem('star-os:cached-session'),
    portalState: localStorage.getItem('star-island:v1'),
    dirtySync: localStorage.getItem('star-os:dirty-sync'),
    activeChild: localStorage.getItem('star-os:active-child'),
  }));
  assert.deepEqual(storageAfterLogout, {
    cachedSession: null,
    portalState: null,
    dirtySync: null,
    activeChild: null,
  });

  await page.goto(`${baseUrl}/english/`, { waitUntil: 'networkidle' });
  await page.waitForFunction(
    () =>
      window.location.pathname === '/' &&
      window.location.search.includes('next=%2Fenglish%2F'),
  );
  await page
    .getByRole('heading', { name: '家长登录学习机' })
    .waitFor({ state: 'visible' });

  await page.goto(`${baseUrl}/math-paper/`, { waitUntil: 'networkidle' });
  await page.waitForFunction(
    () =>
      window.location.pathname === '/' &&
      window.location.search.includes('next=%2Fmath-paper%2F'),
  );
  await page
    .getByRole('heading', { name: '家长登录学习机' })
    .waitFor({ state: 'visible' });

  inject503AuthMe = true;
  await page.goto(`${baseUrl}/`, { waitUntil: 'domcontentloaded' });
  await page
    .getByText(/网络打了个盹，暂时连不上/)
    .waitFor({ state: 'visible' });
  assert.equal(
    await page.locator('.os1-offline-banner').count(),
    0,
    '已退出登录状态下 503 不得进入离线伴学模式',
  );
  inject503AuthMe = false;

  assert.deepEqual(
    pageErrors,
    [],
    `发现未捕获页面错误: ${pageErrors.join('; ')}`,
  );
  assert.deepEqual(
    http401Responses,
    [],
    `发现 HTTP 401 响应: ${http401Responses.join('; ')}`,
  );
  assert.deepEqual(
    unexpectedHttp500s,
    [],
    `发现非预期 5xx 响应: ${unexpectedHttp500s.join('; ')}`,
  );
  assert.deepEqual(
    unexpectedConsoleErrors,
    [],
    `发现控制台错误: ${unexpectedConsoleErrors.join('; ')}`,
  );

  console.log(
    '==> PASS: 本地全链路无头 Chrome iPad E2E 全部 6 项验收通过 (0 console errors, 0 401, 0 overflow)！',
  );
  console.log(`==> 截图已保存至: ${screenshotDir}`);
} finally {
  await browser?.close();
  await apiApp?.close();
  if (proxyServer) {
    await new Promise((resolveClose) =>
      proxyServer.close(() => resolveClose()),
    );
  }
  await db?.$disconnect();
  await pg.stop().catch(() => {});
  await rm(tempDir, { recursive: true, force: true });
}
