import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { mkdtemp } from 'node:fs/promises';
import sharp from 'sharp';
import argon2 from 'argon2';
import { buildApp } from '../apps/api/src/app';
import { hashToken, prismaStore } from '../apps/api/src/auth/store';
import { AiConfigs } from '../apps/api/src/analysis/config';
import {
  beijingDayStart,
  beijingDayStartAfter,
  beijingMonthStart,
  formatBeijingDate,
} from '../apps/api/src/utils/beijingTime';
import { testDatabase } from './support/database';

describe('beijingTime utility', () => {
  it('computes Beijing calendar day/month starts accurately across midnight, month, leap year and year boundaries', () => {
    // 2026-12-08 23:59:59.999+08:00 === 2026-12-08T15:59:59.999Z
    const beforeMidnight = new Date('2026-12-08T15:59:59.999Z');
    expect(formatBeijingDate(beforeMidnight)).toBe('2026-12-08');
    expect(beijingDayStart(beforeMidnight).toISOString()).toBe(
      '2026-12-07T16:00:00.000Z',
    );

    // 2026-12-09 00:00:00.000+08:00 === 2026-12-08T16:00:00.000Z
    const atMidnight = new Date('2026-12-08T16:00:00.000Z');
    expect(formatBeijingDate(atMidnight)).toBe('2026-12-09');
    expect(beijingDayStart(atMidnight).toISOString()).toBe(
      '2026-12-08T16:00:00.000Z',
    );

    // 昨晚 21:30 复习推迟 1 天 -> 次日北京时间 00:00:00+08:00，早于次日 19:30
    const lastNightReview = new Date('2026-12-07T21:30:00+08:00');
    const nextDayDue = beijingDayStartAfter(1, lastNightReview);
    expect(nextDayDue.toISOString()).toBe('2026-12-07T16:00:00.000Z');
    expect(nextDayDue.getTime()).toBeLessThan(
      new Date('2026-12-08T19:30:00+08:00').getTime(),
    );

    // 跨月边界：2026-04-30 23:59+08:00 vs 2026-05-01 00:00+08:00
    expect(
      beijingMonthStart(new Date('2026-04-30T15:59:59.999Z')).toISOString(),
    ).toBe('2026-03-31T16:00:00.000Z');
    expect(
      beijingMonthStart(new Date('2026-04-30T16:00:00.000Z')).toISOString(),
    ).toBe('2026-04-30T16:00:00.000Z');

    // 闰年 2 月 29 日与跨年边界
    expect(
      beijingDayStartAfter(
        1,
        new Date('2024-02-29T23:00:00+08:00'),
      ).toISOString(),
    ).toBe('2024-02-29T16:00:00.000Z');
    expect(
      beijingDayStartAfter(
        1,
        new Date('2026-12-31T22:00:00+08:00'),
      ).toISOString(),
    ).toBe('2026-12-31T16:00:00.000Z');

    expect(() => beijingDayStartAfter(1.5)).toThrow(RangeError);
    expect(() => beijingDayStart(new Date('invalid'))).toThrow(RangeError);
  });
});

describe('AiConfigs decryption failure degradation and self-healing', () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    vi.restoreAllMocks();
    await Promise.all(
      tempDirs
        .splice(0)
        .map((dir) => rm(dir, { recursive: true, force: true })),
    );
  });

  it('degrades to empty apiKey on master.key mismatch, corrupted ciphertext, or broken JSON without leaking secrets', async () => {
    const root = await mkdtemp('/tmp/ai-config-heal-');
    tempDirs.push(root);
    const configs = new AiConfigs(root);
    const familyId = randomUUID();
    const secretKey = 'sk-super-secret-do-not-leak';

    await configs.saveForFamily(familyId, {
      enabled: true,
      baseUrl: 'https://api.openai.com/v1',
      model: 'gpt-test',
      apiMode: 'responses',
      apiKey: secretKey,
      dailyBudget: 3,
      monthlyBudget: 20,
      pageReserveUsd: 0.25,
    });

    // 1. 模拟 master.key 轮换或失配
    await writeFile(join(root, 'config', 'master.key'), randomBytes(32), {
      mode: 0o600,
    });
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const mismatched = await configs.readForFamily(familyId);
    expect(mismatched.apiKey).toBe('');
    expect(mismatched.model).toBe('gpt-test');
    expect(mismatched.dailyBudget).toBe(3);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls.flat().join(' ')).not.toContain(secretKey);

    // 未提供新密钥时 enabled=true 校验拦阻为 400（而非 500）
    await expect(
      configs.saveForFamily(familyId, {
        ...mismatched,
        apiKey: '',
      }),
    ).rejects.toThrow('请填写API密钥');

    // 重新填入新 API Key 覆盖保存后即可完成自愈
    await configs.saveForFamily(familyId, {
      ...mismatched,
      apiKey: 'sk-healed-key-1',
    });
    const healed = await configs.readForFamily(familyId);
    expect(healed.apiKey).toBe('sk-healed-key-1');

    // 2. 密文字符串格式损坏或 AuthTag 被篡改
    const configPath = join(root, 'config', `family-${familyId}.json`);
    await writeFile(
      configPath,
      JSON.stringify({
        config: {
          enabled: true,
          baseUrl: 'https://api.deepseek.com',
          model: 'deepseek-chat',
          apiMode: 'chat',
          dailyBudget: 2,
          monthlyBudget: 10,
          pageReserveUsd: 0.2,
        },
        secret: 'corrupted.secret',
      }),
    );
    const badCipherRead = await configs.readForFamily(familyId);
    expect(badCipherRead.apiKey).toBe('');
    expect(badCipherRead.model).toBe('deepseek-chat');

    await configs.saveForFamily(familyId, {
      ...badCipherRead,
      apiKey: 'sk-healed-key-2',
    });
    expect((await configs.readForFamily(familyId)).apiKey).toBe(
      'sk-healed-key-2',
    );

    // 3. 配置文件 JSON 损坏
    await writeFile(configPath, '{broken-json');
    const brokenJsonRead = await configs.readForFamily(familyId);
    expect(brokenJsonRead.apiKey ?? '').toBe('');
    expect(brokenJsonRead.enabled).toBe(false);

    await configs.saveForFamily(familyId, {
      ...brokenJsonRead,
      enabled: true,
      model: 'gpt-recovered',
      apiKey: 'sk-healed-key-3',
    });
    const finalRead = await configs.readForFamily(familyId);
    expect(finalRead.apiKey).toBe('sk-healed-key-3');
    expect(finalRead.model).toBe('gpt-recovered');
  });
});

describe('Math reviews Beijing alignment, batch snooze, AI budget timezone and settings self-healing API', () => {
  let env: Awaited<ReturnType<typeof testDatabase>>;
  let app: Awaited<ReturnType<typeof buildApp>>;

  const origin = 'http://127.0.0.1:5186';
  const ownerCsrf = '1'.repeat(64);
  const outsiderCsrf = '2'.repeat(64);
  const ownerHeaders = {
    origin,
    cookie: 'star_session=reviews-owner-token',
    'x-csrf-token': ownerCsrf,
  };
  const outsiderHeaders = {
    origin,
    cookie: 'star_session=reviews-outsider-token',
    'x-csrf-token': outsiderCsrf,
  };

  let ownerId: string;
  let familyId: string;
  let child1Id: string;
  let child2Id: string;
  let alignPaperId: string;
  let alignPageId: string;
  let snoozePaperId: string;
  let snoozePageId: string;
  let child2PaperId: string;
  let child2PageId: string;

  async function call(
    method: 'GET' | 'POST' | 'PATCH' | 'PUT',
    url: string,
    payload?: Record<string, unknown>,
    headers = ownerHeaders,
  ) {
    return app.inject({ method, url, headers, payload });
  }

  async function createMistakeWithSchedule(opts: {
    targetPaperId: string;
    targetPageId: string;
    questionNo: string;
    stage: number;
    dueAt: Date;
    masteryState: 'learning' | 'reviewing' | 'mastered' | 'paused';
  }) {
    const manualRes = await call(
      'POST',
      `/api/math/papers/${opts.targetPaperId}/questions/manual`,
      {
        questionKey: randomUUID(),
        pageId: opts.targetPageId,
        questionNo: opts.questionNo,
        boundingBox: { x1: 0.1, y1: 0.1, x2: 0.5, y2: 0.2 },
        stemText: `测试题 ${opts.questionNo}`,
      },
    );
    expect(manualRes.statusCode, manualRes.body).toBe(200);
    const questionId = manualRes.json().question.id as string;

    const confirmRes = await call(
      'PATCH',
      `/api/math/questions/${questionId}`,
      {
        revision: 0,
        reviewDecision: 'confirmed_wrong',
        stemText: `测试题 ${opts.questionNo}`,
        parentNotes: '测试核对',
        errorReasons: ['计算'],
      },
    );
    expect(confirmRes.statusCode, confirmRes.body).toBe(200);

    const m = await env.db.mistake.update({
      where: { questionId },
      data: { masteryState: opts.masteryState },
    });
    await env.db.reviewSchedule.update({
      where: { mistakeId: m.id },
      data: {
        stage: opts.stage,
        dueAt: opts.dueAt,
      },
    });
    return m;
  }

  beforeAll(async () => {
    env = await testDatabase();
    const db = env.db;

    ownerId = (
      await db.user.create({
        data: {
          email: 'reviews-owner@fixture.test',
          passwordHash: await argon2.hash('fixture-password-123'),
        },
      })
    ).id;
    const outsiderId = (
      await db.user.create({
        data: {
          email: 'reviews-outsider@fixture.test',
          passwordHash: 'no-login',
        },
      })
    ).id;

    familyId = (await db.family.create({ data: { name: '复习测试家庭' } })).id;
    const otherFamilyId = (
      await db.family.create({ data: { name: '外部测试家庭' } })
    ).id;

    await db.familyMember.createMany({
      data: [
        { familyId, userId: ownerId, role: 'owner' },
        { familyId: otherFamilyId, userId: outsiderId, role: 'owner' },
      ],
    });

    await db.session.createMany({
      data: [
        {
          userId: ownerId,
          tokenHash: hashToken('reviews-owner-token'),
          csrfToken: ownerCsrf,
          expiresAt: new Date(Date.now() + 86_400_000),
        },
        {
          userId: outsiderId,
          tokenHash: hashToken('reviews-outsider-token'),
          csrfToken: outsiderCsrf,
          expiresAt: new Date(Date.now() + 86_400_000),
        },
      ],
    });

    child1Id = (
      await db.child.create({
        data: { familyId, parentId: ownerId, nickname: '大宝', grade: 4 },
      })
    ).id;
    child2Id = (
      await db.child.create({
        data: { familyId, parentId: ownerId, nickname: '二宝', grade: 2 },
      })
    ).id;

    alignPaperId = (
      await db.paper.create({
        data: { childId: child1Id, title: '大宝对齐卷' },
      })
    ).id;
    snoozePaperId = (
      await db.paper.create({
        data: { childId: child1Id, title: '大宝推迟卷' },
      })
    ).id;
    child2PaperId = (
      await db.paper.create({
        data: { childId: child2Id, title: '二宝数学卷' },
      })
    ).id;

    const imgBuf = await sharp({
      create: { width: 400, height: 600, channels: 3, background: 'white' },
    })
      .jpeg()
      .toBuffer();
    await mkdir(env.root, { recursive: true });
    const img1 = `${randomUUID()}.jpg`;
    const img2 = `${randomUUID()}.jpg`;
    const img3 = `${randomUUID()}.jpg`;
    await writeFile(join(env.root, img1), imgBuf);
    await writeFile(join(env.root, img2), imgBuf);
    await writeFile(join(env.root, img3), imgBuf);

    alignPageId = (
      await db.paperPage.create({
        data: {
          paperId: alignPaperId,
          pageNo: 1,
          originalFilePath: img1,
          processingFilePath: img1,
          pixelWidth: 400,
          pixelHeight: 600,
          checksumSha256: 'a'.repeat(64),
        },
      })
    ).id;
    snoozePageId = (
      await db.paperPage.create({
        data: {
          paperId: snoozePaperId,
          pageNo: 1,
          originalFilePath: img3,
          processingFilePath: img3,
          pixelWidth: 400,
          pixelHeight: 600,
          checksumSha256: 'c'.repeat(64),
        },
      })
    ).id;
    child2PageId = (
      await db.paperPage.create({
        data: {
          paperId: child2PaperId,
          pageNo: 1,
          originalFilePath: img2,
          processingFilePath: img2,
          pixelWidth: 400,
          pixelHeight: 600,
          checksumSha256: 'b'.repeat(64),
        },
      })
    ).id;

    app = await buildApp({
      store: prismaStore(db),
      db,
      storageRoot: env.root,
      origin,
      enqueue: async () => {},
    });
  }, 30000);

  afterAll(async () => {
    await app?.close();
    await env?.close();
  });

  it('aligns review dueAt to Beijing calendar day starts and preserves stage-derived masteryState on schedule patch', async () => {
    const now = new Date();
    const m = await createMistakeWithSchedule({
      targetPaperId: alignPaperId,
      targetPageId: alignPageId,
      questionNo: 'align-1',
      stage: 0,
      dueAt: now,
      masteryState: 'learning',
    });

    // 今日内入库的题应立即可在 /api/math/reviews/today 查到
    const todayRes = await call(
      'GET',
      `/api/math/reviews/today?childId=${child1Id}`,
    );
    expect(todayRes.statusCode).toBe(200);
    expect(
      todayRes.json().items.some((item: { id: string }) => item.id === m.id),
    ).toBe(true);

    // 独立做对：stage 0 -> 1，dueAt 精准对齐到 beijingDayStartAfter(3)
    const correctRes = await call(
      'POST',
      `/api/math/mistakes/${m.id}/reviews`,
      {
        outcome: 'independent_correct',
        idempotencyKey: randomUUID(),
        notes: '独立做对',
        expectedStage: 0,
        expectedDueAt: now.toISOString(),
      },
    );
    expect(correctRes.statusCode).toBe(200);

    const afterCorrect = await env.db.reviewSchedule.findUniqueOrThrow({
      where: { mistakeId: m.id },
    });
    expect(afterCorrect.stage).toBe(1);
    expect(afterCorrect.dueAt.toISOString()).toBe(
      beijingDayStartAfter(3).toISOString(),
    );

    // 设为今日零点后提交 wrong：stage -> 0，masteryState -> learning，dueAt 对齐到 beijingDayStartAfter(1)
    const todayZero = beijingDayStart();
    await env.db.reviewSchedule.update({
      where: { mistakeId: m.id },
      data: { dueAt: todayZero },
    });
    const wrongRes = await call('POST', `/api/math/mistakes/${m.id}/reviews`, {
      outcome: 'wrong',
      idempotencyKey: randomUUID(),
      notes: '重做仍错',
      expectedStage: 1,
      expectedDueAt: todayZero.toISOString(),
    });
    expect(wrongRes.statusCode).toBe(200);

    const afterWrongSchedule = await env.db.reviewSchedule.findUniqueOrThrow({
      where: { mistakeId: m.id },
    });
    const afterWrongMistake = await env.db.mistake.findUniqueOrThrow({
      where: { id: m.id },
    });
    expect(afterWrongSchedule.stage).toBe(0);
    expect(afterWrongSchedule.dueAt.toISOString()).toBe(
      beijingDayStartAfter(1).toISOString(),
    );
    expect(afterWrongMistake.masteryState).toBe('learning');

    // PATCH schedule 拒绝昨天日期
    const yesterdayRes = await call(
      'PATCH',
      `/api/math/mistakes/${m.id}/schedule`,
      {
        dueAt: new Date(beijingDayStart().getTime() - 60_000).toISOString(),
        paused: false,
      },
    );
    expect(yesterdayRes.statusCode).toBe(400);

    // PATCH schedule 传入目标日中午，应归一化为北京零点且 stage=0 时保持 learning（不被硬编码为 reviewing）
    const targetNoon = new Date(
      beijingDayStartAfter(2).getTime() + 12 * 3600_000,
    );
    const patchRes = await call(
      'PATCH',
      `/api/math/mistakes/${m.id}/schedule`,
      {
        dueAt: targetNoon.toISOString(),
        paused: false,
      },
    );
    expect(patchRes.statusCode).toBe(200);

    const patchedSchedule = await env.db.reviewSchedule.findUniqueOrThrow({
      where: { mistakeId: m.id },
    });
    const patchedMistake = await env.db.mistake.findUniqueOrThrow({
      where: { id: m.id },
    });
    expect(patchedSchedule.dueAt.toISOString()).toBe(
      beijingDayStartAfter(2).toISOString(),
    );
    expect(patchedMistake.masteryState).toBe('learning');

    // 验证暂停 -> 恢复在不同 stage 下的 masteryState 还原准确性
    const reviewingMistake = await createMistakeWithSchedule({
      targetPaperId: alignPaperId,
      targetPageId: alignPageId,
      questionNo: 'stage-2',
      stage: 2,
      dueAt: beijingDayStart(),
      masteryState: 'reviewing',
    });
    const masteredMistake = await createMistakeWithSchedule({
      targetPaperId: alignPaperId,
      targetPageId: alignPageId,
      questionNo: 'stage-4',
      stage: 4,
      dueAt: beijingDayStart(),
      masteryState: 'mastered',
    });

    await call('PATCH', `/api/math/mistakes/${reviewingMistake.id}/schedule`, {
      dueAt: beijingDayStartAfter(1).toISOString(),
      paused: true,
    });
    expect(
      (
        await env.db.mistake.findUniqueOrThrow({
          where: { id: reviewingMistake.id },
        })
      ).masteryState,
    ).toBe('paused');
    await call('PATCH', `/api/math/mistakes/${reviewingMistake.id}/schedule`, {
      dueAt: beijingDayStartAfter(1).toISOString(),
      paused: false,
    });
    expect(
      (
        await env.db.mistake.findUniqueOrThrow({
          where: { id: reviewingMistake.id },
        })
      ).masteryState,
    ).toBe('reviewing');

    await call('PATCH', `/api/math/mistakes/${masteredMistake.id}/schedule`, {
      dueAt: beijingDayStartAfter(1).toISOString(),
      paused: true,
    });
    await call('PATCH', `/api/math/mistakes/${masteredMistake.id}/schedule`, {
      dueAt: beijingDayStartAfter(1).toISOString(),
      paused: false,
    });
    expect(
      (
        await env.db.mistake.findUniqueOrThrow({
          where: { id: masteredMistake.id },
        })
      ).masteryState,
    ).toBe('mastered');

    // 将本用例生成的题目移至未来日期，避免干扰后续 snooze 用例计数
    await env.db.reviewSchedule.updateMany({
      where: {
        mistakeId: { in: [reviewingMistake.id, masteredMistake.id] },
      },
      data: { dueAt: beijingDayStartAfter(10) },
    });
  });

  it('batch snoozes due active reviews in one transaction without altering masteryState or unrelated records', async () => {
    const todayZero = beijingDayStart();
    const overdue = beijingDayStartAfter(-2);
    const future = beijingDayStartAfter(5);

    const dueLearning = await createMistakeWithSchedule({
      targetPaperId: snoozePaperId,
      targetPageId: snoozePageId,
      questionNo: 'snz-1',
      stage: 0,
      dueAt: todayZero,
      masteryState: 'learning',
    });
    const overdueReviewing = await createMistakeWithSchedule({
      targetPaperId: snoozePaperId,
      targetPageId: snoozePageId,
      questionNo: 'snz-2',
      stage: 2,
      dueAt: overdue,
      masteryState: 'reviewing',
    });
    const duePaused = await createMistakeWithSchedule({
      targetPaperId: snoozePaperId,
      targetPageId: snoozePageId,
      questionNo: 'snz-3',
      stage: 1,
      dueAt: todayZero,
      masteryState: 'paused',
    });
    const dueMastered = await createMistakeWithSchedule({
      targetPaperId: snoozePaperId,
      targetPageId: snoozePageId,
      questionNo: 'snz-4',
      stage: 4,
      dueAt: todayZero,
      masteryState: 'mastered',
    });
    const futureReviewing = await createMistakeWithSchedule({
      targetPaperId: snoozePaperId,
      targetPageId: snoozePageId,
      questionNo: 'snz-5',
      stage: 1,
      dueAt: future,
      masteryState: 'reviewing',
    });
    const child2Due = await createMistakeWithSchedule({
      targetPaperId: child2PaperId,
      targetPageId: child2PageId,
      questionNo: 'snz-c2',
      stage: 0,
      dueAt: todayZero,
      masteryState: 'learning',
    });

    // 未登录 / 跨家庭 / 不存在孩子 / 非法天数边界校验
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/math/reviews/snooze',
          headers: { origin },
          payload: { childId: child1Id },
        })
      ).statusCode,
    ).toBe(401);
    expect(
      (
        await call(
          'POST',
          '/api/math/reviews/snooze',
          { childId: child1Id },
          outsiderHeaders,
        )
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await call('POST', '/api/math/reviews/snooze', {
          childId: randomUUID(),
        })
      ).statusCode,
    ).toBe(404);
    for (const invalidDays of [0, 8, 1.5]) {
      expect(
        (
          await call('POST', '/api/math/reviews/snooze', {
            childId: child1Id,
            days: invalidDays,
          })
        ).statusCode,
      ).toBe(400);
    }

    // 默认 days=1 批量推迟
    const snoozeRes = await call('POST', '/api/math/reviews/snooze', {
      childId: child1Id,
    });
    expect(snoozeRes.statusCode).toBe(200);
    expect(snoozeRes.json()).toEqual({
      snoozedCount: 2,
      nextDueAt: beijingDayStartAfter(1).toISOString(),
    });

    const expectedTomorrow = beijingDayStartAfter(1).toISOString();
    expect(
      (
        await env.db.reviewSchedule.findUniqueOrThrow({
          where: { mistakeId: dueLearning.id },
        })
      ).dueAt.toISOString(),
    ).toBe(expectedTomorrow);
    expect(
      (
        await env.db.mistake.findUniqueOrThrow({
          where: { id: dueLearning.id },
        })
      ).masteryState,
    ).toBe('learning');

    expect(
      (
        await env.db.reviewSchedule.findUniqueOrThrow({
          where: { mistakeId: overdueReviewing.id },
        })
      ).dueAt.toISOString(),
    ).toBe(expectedTomorrow);
    expect(
      (
        await env.db.mistake.findUniqueOrThrow({
          where: { id: overdueReviewing.id },
        })
      ).masteryState,
    ).toBe('reviewing');

    // paused、mastered、future 以及另一个孩子均不受影响
    expect(
      (
        await env.db.reviewSchedule.findUniqueOrThrow({
          where: { mistakeId: duePaused.id },
        })
      ).dueAt.toISOString(),
    ).toBe(todayZero.toISOString());
    expect(
      (
        await env.db.reviewSchedule.findUniqueOrThrow({
          where: { mistakeId: dueMastered.id },
        })
      ).dueAt.toISOString(),
    ).toBe(todayZero.toISOString());
    expect(
      (
        await env.db.reviewSchedule.findUniqueOrThrow({
          where: { mistakeId: futureReviewing.id },
        })
      ).dueAt.toISOString(),
    ).toBe(future.toISOString());
    expect(
      (
        await env.db.reviewSchedule.findUniqueOrThrow({
          where: { mistakeId: child2Due.id },
        })
      ).dueAt.toISOString(),
    ).toBe(todayZero.toISOString());

    // 今日复习列表已清空，重复推迟幂等返回 0
    const todayAfter = await call(
      'GET',
      `/api/math/reviews/today?childId=${child1Id}`,
    );
    expect(todayAfter.json().items).toHaveLength(0);

    const repeatRes = await call('POST', '/api/math/reviews/snooze', {
      childId: child1Id,
      days: 3,
    });
    expect(repeatRes.statusCode).toBe(200);
    expect(repeatRes.json().snoozedCount).toBe(0);

    // 验证指定 days=3 精确推迟 3 个北京自然日
    await env.db.reviewSchedule.update({
      where: { mistakeId: dueLearning.id },
      data: { dueAt: todayZero },
    });
    const threeDaysRes = await call('POST', '/api/math/reviews/snooze', {
      childId: child1Id,
      days: 3,
    });
    expect(threeDaysRes.statusCode).toBe(200);
    expect(threeDaysRes.json()).toEqual({
      snoozedCount: 1,
      nextDueAt: beijingDayStartAfter(3).toISOString(),
    });
    expect(
      (
        await env.db.reviewSchedule.findUniqueOrThrow({
          where: { mistakeId: dueLearning.id },
        })
      ).dueAt.toISOString(),
    ).toBe(beijingDayStartAfter(3).toISOString());
  });

  it('aligns AI daily and monthly budgets to Beijing midnight and allows settings self-healing via HTTP API', async () => {
    const initialConfig = {
      enabled: true,
      baseUrl: 'https://api.openai.com/v1',
      model: 'gpt-budget-test',
      apiMode: 'responses' as const,
      apiKey: 'sk-initial-key',
      dailyBudget: 1.0,
      monthlyBudget: 5.0,
      pageReserveUsd: 0.4,
    };
    expect(
      (await call('PUT', '/api/math/ai/settings', initialConfig)).statusCode,
    ).toBe(200);

    const dayStart = beijingDayStart();
    const monthStart = beijingMonthStart();
    const hasEarlierDaysInMonth = dayStart.getTime() > monthStart.getTime();

    // 上月最后 1 分钟（北京时间）：不计入本月也不计入本日
    await env.db.analysisRun.create({
      data: {
        paperId: alignPaperId,
        processingVersion: 1,
        stage: 'layout',
        state: 'completed',
        reservedUsd: 3.0,
        requestKey: randomUUID(),
        createdAt: new Date(monthStart.getTime() - 60_000),
      },
    });
    // 昨日最后 1 分钟（北京时间 23:59）：不计入本日；仅当非月初 1 号时计入本月
    await env.db.analysisRun.create({
      data: {
        paperId: alignPaperId,
        processingVersion: 2,
        stage: 'layout',
        state: 'completed',
        reservedUsd: 0.8,
        requestKey: randomUUID(),
        createdAt: new Date(dayStart.getTime() - 60_000),
      },
    });
    // 今日第 1 分钟（北京时间 00:01）：计入本日与本月
    await env.db.analysisRun.create({
      data: {
        paperId: alignPaperId,
        processingVersion: 3,
        stage: 'layout',
        state: 'completed',
        reservedUsd: 0.5,
        requestKey: randomUUID(),
        createdAt: new Date(dayStart.getTime() + 60_000),
      },
    });

    const settingsRes = await call('GET', '/api/math/ai/settings');
    expect(settingsRes.statusCode).toBe(200);
    const settingsBody = settingsRes.json();
    expect(settingsBody.hasKey).toBe(true);
    expect(settingsBody.usage.dayReserved).toBeCloseTo(0.5, 5);
    expect(settingsBody.usage.monthReserved).toBeCloseTo(
      hasEarlierDaysInMonth ? 1.3 : 0.5,
      5,
    );

    // 今日已用 0.5 + 0.4 = 0.9 <= 1.0，第一次分析可通过；再一次 1.3 > 1.0 触发 429
    const analyze1 = await call(
      'POST',
      `/api/math/papers/${alignPaperId}/analyze`,
      {
        requestKey: randomUUID(),
        consentCloud: true,
        consentCost: true,
      },
    );
    expect(analyze1.statusCode).toBe(200);
    await env.db.paper.update({
      where: { id: alignPaperId },
      data: { status: 'needs_review' },
    });

    const analyze2 = await call(
      'POST',
      `/api/math/papers/${alignPaperId}/analyze`,
      {
        requestKey: randomUUID(),
        consentCloud: true,
        consentCost: true,
      },
    );
    expect(analyze2.statusCode).toBe(429);

    // 破坏 master.key 模拟旧密文无法解密：GET /api/math/ai/settings 应安全返回 200 (hasKey: false)，PUT 重填新 Key 可自愈
    await writeFile(join(env.root, 'config', 'master.key'), randomBytes(32), {
      mode: 0o600,
    });
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const degradedGet = await call('GET', '/api/math/ai/settings');
    expect(degradedGet.statusCode).toBe(200);
    expect(degradedGet.json().hasKey).toBe(false);
    expect(degradedGet.json().model).toBe('gpt-budget-test');
    expect(warnSpy).toHaveBeenCalled();

    // 密钥失效状态下发起分析返回 409（提示配置密钥），不崩溃为 500
    const analyzeAfterCorrupt = await call(
      'POST',
      `/api/math/papers/${alignPaperId}/analyze`,
      {
        requestKey: randomUUID(),
        consentCloud: true,
        consentCost: true,
      },
    );
    expect(analyzeAfterCorrupt.statusCode).toBe(409);

    // 不填新 Key 且 enabled=true 时明确返回 400
    const saveWithoutKey = await call('PUT', '/api/math/ai/settings', {
      ...initialConfig,
      apiKey: '',
    });
    expect(saveWithoutKey.statusCode).toBe(400);

    // 填入新 Key 完成覆写自愈
    const healPut = await call('PUT', '/api/math/ai/settings', {
      ...initialConfig,
      apiKey: 'sk-self-healed-api-key',
    });
    expect(healPut.statusCode).toBe(200);

    const healedGet = await call('GET', '/api/math/ai/settings');
    expect(healedGet.statusCode).toBe(200);
    expect(healedGet.json().hasKey).toBe(true);
    const savedFile = await readFile(
      join(env.root, 'config', `family-${familyId}.json`),
      'utf8',
    );
    expect(savedFile).not.toContain('sk-self-healed-api-key');

    warnSpy.mockRestore();
  });
});
