import { it, expect } from 'vitest';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, rm, access, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { Redis } from 'ioredis';
import sharp from 'sharp';
import { analysisQueue, analysisWorker } from '../apps/api/src/analysis/queue';
import { AiConfigs } from '../apps/api/src/analysis/config';
import { testDatabase } from './support/database';
const binary =
  process.env.TEST_REDIS_BINARY ??
  spawnSync('which', ['redis-server'], { encoding: 'utf8' }).stdout.trim();
const requireRedis =
  process.env.CI === 'true' || process.env.REQUIRE_REDIS_TEST === '1';
if (!binary && !requireRedis) {
  console.warn(
    '[queue.test] 本地未检测到 redis-server，已跳过真实 Redis/BullMQ 测试（设置 TEST_REDIS_BINARY 或 REQUIRE_REDIS_TEST=1 可强制执行）',
  );
}
it.skipIf(!binary && !requireRedis)(
  'real Redis/BullMQ deduplicates jobs and commits only pending AI suggestions',
  async () => {
  if (!binary)
    throw new Error(
      '请安装本地redis-server或设置TEST_REDIS_BINARY后运行真实队列测试',
    );
  await access(binary);
  const dir = await mkdtemp(join(tmpdir(), 'math-redis-'));
  const probe = createServer();
  await new Promise<void>((resolve) => probe.listen(0, '127.0.0.1', resolve));
  const addr = probe.address();
  if (!addr || typeof addr === 'string') throw new Error('NO_PORT');
  const port = addr.port;
  await new Promise<void>((resolve) => probe.close(() => resolve()));
  const redis = spawn(
    binary,
    [
      '--bind',
      '127.0.0.1',
      '--port',
      String(port),
      '--dir',
      dir,
      '--save',
      '',
      '--appendonly',
      'no',
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  );
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error('REDIS_START_TIMEOUT')),
      5000,
    );
    redis.stdout?.on('data', (chunk) => {
      if (String(chunk).includes('Ready to accept connections')) {
        clearTimeout(timer);
        resolve();
      }
    });
    redis.once('exit', () => {
      clearTimeout(timer);
      reject(new Error('REDIS_START_FAILED'));
    });
  });
  const client = new Redis(`redis://127.0.0.1:${port}`, {
    lazyConnect: true,
    retryStrategy: () => 100,
    maxRetriesPerRequest: 10,
  });
  client.on('error', () => {});
  let env: Awaited<ReturnType<typeof testDatabase>> | undefined;
  let queue: ReturnType<typeof analysisQueue> | undefined;
  let worker: ReturnType<typeof analysisWorker> | undefined;
  try {
    await client.connect();
    await client.ping();
    env = await testDatabase();
    const db = env.db;
    const parent = await db.user.create({
      data: { email: 'queue@fixture.test', passwordHash: 'not-login' },
    });
    const family = await db.family.create({ data: { name: '队列测试家庭' } });
    await db.familyMember.create({
      data: { familyId: family.id, userId: parent.id, role: 'owner' },
    });
    const child = await db.child.create({
      data: {
        familyId: family.id,
        parentId: parent.id,
        nickname: '队列合成样例',
        grade: 4,
      },
    });
    const paper = await db.paper.create({
      data: {
        childId: child.id,
        title: '队列测试',
        status: 'queued',
        processingVersion: 1,
      },
    });
    const key = randomUUID() + '.jpg';
    await writeFile(
      join(env.root, key),
      await sharp({
        create: { width: 100, height: 100, channels: 3, background: 'white' },
      })
        .jpeg()
        .toBuffer(),
    );
    await db.paperPage.create({
      data: {
        paperId: paper.id,
        pageNo: 1,
        originalFilePath: key,
        processingFilePath: key,
        pixelWidth: 100,
        pixelHeight: 100,
        checksumSha256: 'b'.repeat(64),
      },
    });
    await new AiConfigs(env.root).saveForFamily(family.id, {
      enabled: true,
      baseUrl: 'https://api.openai.com/v1',
      model: 'fixture',
      apiMode: 'responses',
      apiKey: 'fixture-key',
      dailyBudget: 2,
      monthlyBudget: 10,
      pageReserveUsd: 0.25,
    });
    const run = await db.analysisRun.create({
      data: {
        paperId: paper.id,
        processingVersion: 1,
        stage: 'layout',
        state: 'queued',
        requestKey: randomUUID(),
      },
    });
    let calls = 0;
    queue = analysisQueue(`redis://127.0.0.1:${port}`);
    worker = analysisWorker(db, env.root, `redis://127.0.0.1:${port}`, {
      analyzePage: async () => {
        calls++;
        return {
          result: {
            questions: [
              {
                questionNo: '1',
                bbox: { x1: 0, y1: 0, x2: 1, y2: 1 },
                stemText: '1+1=?',
                studentAnswer: null,
                teacherMark: 'none',
                teacherMarkBbox: null,
                aiJudgment: 'unanswered',
                source: 'ai_solution',
                uncertaintyReasons: ['请家长确认'],
                knowledgePoints: [],
                shortExplanation: null,
              },
            ],
            coverageNotes: [],
          },
          inputTokens: 10,
          outputTokens: 10,
        };
      },
    });
    await client.ping();
    await new Promise<void>((resolve) => setTimeout(resolve, 100));
    await Promise.all([queue.enqueue(run.id), queue.enqueue(run.id)]);
    await expect
      .poll(
        async () =>
          db.analysisRun.findUnique({
            where: { id: run.id },
            select: { state: true },
          }),
        { timeout: 10000 },
      )
      .toMatchObject({ state: 'completed' });
    expect(calls).toBe(1);
    expect(await db.question.count()).toBe(1);
    expect(await db.mistake.count()).toBe(0);
    expect((await db.question.findFirstOrThrow()).reviewDecision).toBe(
      'pending',
    );
  } finally {
    await worker?.close();
    await queue?.close();
    client.disconnect();
    redis.kill('SIGTERM');
    await new Promise<void>((resolve) => redis.once('exit', () => resolve()));
    await env?.close();
    await rm(dir, { recursive: true, force: true });
  }
}, 30000);
