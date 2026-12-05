import { beforeAll, afterAll, it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { join } from 'node:path';
import { readFile, writeFile, stat } from 'node:fs/promises';
import sharp from 'sharp';
import argon2 from 'argon2';
import { ImageStorage } from '../apps/api/src/storage/images';
import { buildApp } from '../apps/api/src/app';
import { hashToken, prismaStore } from '../apps/api/src/auth/store';
import { testDatabase } from './support/database';
import { processRun } from '../apps/api/src/analysis/engine';
import {
  extractedSchema,
  HttpVision,
  type VisionProvider,
} from '../apps/api/src/analysis/provider';
import { AiConfigs } from '../apps/api/src/analysis/config';

let env: Awaited<ReturnType<typeof testDatabase>>,
  app: Awaited<ReturnType<typeof buildApp>>,
  parentId: string,
  familyId: string,
  childId: string,
  paperId: string,
  pageId: string,
  qid: string,
  mid: string;

const origin = 'http://127.0.0.1:5186';
const ownerCsrf = 'a'.repeat(64);
const otherCsrf = 'b'.repeat(64);
const headers = {
  origin,
  cookie: 'star_session=owner-token',
  'x-csrf-token': ownerCsrf,
};
const other = {
  origin,
  cookie: 'star_session=other-token',
  'x-csrf-token': otherCsrf,
};

const queued: string[] = [];
const base = {
  enabled: true,
  baseUrl: 'https://api.openai.com/v1',
  model: 'test-vision',
  apiMode: 'responses',
  apiKey: 'fixture-key-only',
  dailyBudget: 2,
  monthlyBudget: 10,
  pageReserveUsd: 0.25,
};
const sample = {
  questions: [
    {
      questionNo: '1',
      bbox: { x1: 0.1, y1: 0.1, x2: 0.8, y2: 0.3 },
      stemText: '12 + 8 = ?',
      studentAnswer: '19',
      teacherMark: 'wrong',
      teacherMarkBbox: null,
      aiJudgment: 'incorrect',
      source: 'teacher_mark',
      uncertaintyReasons: [],
      knowledgePoints: ['两位数加法'],
      shortExplanation: '12加8等于20，教师错误标记需家长确认',
    },
  ],
  coverageNotes: ['请检查页面下半部是否有漏题'],
};
let sentImage: Buffer;
const provider: VisionProvider = {
  analyzePage: async (image) => {
    sentImage = image;
    return {
      result: extractedSchema.parse(sample),
      inputTokens: 100,
      outputTokens: 100,
    };
  },
};

async function call(
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
  url: string,
  payload?: Record<string, unknown>,
  h = headers,
) {
  return app.inject({ method, url, headers: h, payload });
}

async function detail() {
  return (await call('GET', '/api/math/papers/' + paperId)).json();
}

beforeAll(async () => {
  env = await testDatabase();
  const db = env.db;
  parentId = (
    await db.user.create({
      data: {
        email: 'workflow@fixture.test',
        passwordHash: await argon2.hash('fixture-password-123'),
      },
    })
  ).id;
  const p2 = await db.user.create({
    data: { email: 'other@fixture.test', passwordHash: 'no-login' },
  });
  familyId = (await db.family.create({ data: { name: '合成测试家庭' } })).id;
  const otherFamily = await db.family.create({ data: { name: '其他家庭' } });
  await db.familyMember.createMany({
    data: [
      { familyId, userId: parentId, role: 'owner' },
      { familyId: otherFamily.id, userId: p2.id, role: 'owner' },
    ],
  });
  for (const [id, token, csrfToken] of [
    [parentId, 'owner-token', ownerCsrf],
    [p2.id, 'other-token', otherCsrf],
  ])
    await db.session.create({
      data: {
        userId: id!,
        tokenHash: hashToken(token!),
        csrfToken: csrfToken!,
        expiresAt: new Date(Date.now() + 86400000),
      },
    });
  childId = (
    await db.child.create({
      data: { familyId, parentId, nickname: '临时合成测试', grade: 4 },
    })
  ).id;
  paperId = (await db.paper.create({ data: { childId, title: '合成验收卷' } }))
    .id;
  const key = randomUUID();
  await writeFile(
    join(env.root, key + '.jpg'),
    await sharp({
      create: { width: 1000, height: 1400, channels: 3, background: 'white' },
    })
      .jpeg()
      .toBuffer(),
  );
  pageId = (
    await db.paperPage.create({
      data: {
        paperId,
        pageNo: 1,
        originalFilePath: key + '.jpg',
        processingFilePath: key + '.jpg',
        pixelWidth: 1000,
        pixelHeight: 1400,
        checksumSha256: 'a'.repeat(64),
      },
    })
  ).id;
  app = await buildApp({
    store: prismaStore(db),
    db,
    storageRoot: env.root,
    origin,
    enqueue: async (id) => {
      queued.push(id);
    },
  });
}, 30000);

afterAll(async () => {
  await app?.close();
  await env?.close();
});

it('encrypts AI keys and enforces parent isolation and provider host restrictions', async () => {
  expect(
    (
      await call('PUT', '/api/math/ai/settings', {
        ...base,
        baseUrl: 'http://127.0.0.1',
      })
    ).statusCode,
  ).toBe(400);
  expect(
    (
      await call('PUT', '/api/math/ai/settings', {
        ...base,
        baseUrl: 'https://api.deepseek.com',
        model: 'deepseek-flash',
        apiMode: 'chat',
      })
    ).statusCode,
  ).toBe(200);
  expect(
    (
      await call('PUT', '/api/math/ai/settings', {
        ...base,
        baseUrl: 'https://chatapi.weixin.qq.com/openai/v1',
        model: 'Deepseek-v4-flash',
        apiMode: 'chat',
      })
    ).statusCode,
  ).toBe(200);
  expect((await call('PUT', '/api/math/ai/settings', base)).statusCode).toBe(
    200,
  );
  const raw = await readFile(
    join(env.root, 'config', `family-${familyId}.json`),
    'utf8',
  );
  expect(raw).not.toContain(base.apiKey);
  expect(
    (await stat(join(env.root, 'config', 'master.key'))).mode & 0o777,
  ).toBe(0o600);
  const c = await call('GET', '/api/math/ai/settings');
  expect(c.json().hasKey).toBe(true);
  expect(c.body).not.toContain(base.apiKey);
  expect(
    (await call('GET', '/api/math/ai/settings', undefined, other)).json()
      .hasKey,
  ).toBe(false);
});

it('redacts selected personal information only in cloud copies', async () => {
  expect(
    (
      await call(
        'PATCH',
        `/api/math/papers/${paperId}/pages/${pageId}/redaction`,
        { revision: 0, masks: [{ x1: 0, y1: 0, x2: 0.1, y2: 0.05 }] },
        other,
      )
    ).statusCode,
  ).toBe(404);
  expect(
    (
      await call(
        'PATCH',
        `/api/math/papers/${paperId}/pages/${pageId}/redaction`,
        {
          revision: 0,
          masks: [{ x1: 0, y1: 0, x2: 0.1, y2: 0.05 }],
        },
      )
    ).statusCode,
  ).toBe(200);
});

it('queues idempotently and keeps AI suggestions out of mistakes until parent confirms', async () => {
  const body = {
    requestKey: randomUUID(),
    consentCloud: true,
    consentCost: true,
  };
  expect(
    (
      await call('POST', `/api/math/papers/${paperId}/analyze`, {
        ...body,
        consentCloud: false,
      })
    ).statusCode,
  ).toBe(400);
  expect(
    (await call('POST', `/api/math/papers/${paperId}/analyze`, body, other))
      .statusCode,
  ).toBe(404);
  const a = await call('POST', `/api/math/papers/${paperId}/analyze`, body);
  expect(a.statusCode).toBe(200);
  const retry = await call('POST', `/api/math/papers/${paperId}/analyze`, body);
  expect(retry.json().id).toBe(a.json().id);
  expect(await env.db.analysisRun.count()).toBe(1);
  await processRun(env.db, env.root, a.json().id, provider);
  expect(await env.db.mistake.count()).toBe(0);
  const pixel = await sharp(sentImage)
    .extract({ left: 0, top: 0, width: 10, height: 10 })
    .raw()
    .toBuffer();
  expect(pixel[0]).toBeLessThan(10);
  expect((await detail()).questions[0].reviewDecision).toBe('pending');
  qid = (await detail()).questions[0].id;
  const review = await call('PATCH', `/api/math/questions/${qid}`, {
    revision: 0,
    reviewDecision: 'confirmed_wrong',
    stemText: '家长改题 12 + 8 = ?',
    parentNotes: '已核实',
    errorReasons: ['计算'],
  });
  expect(review.statusCode).toBe(200);
  mid = (await env.db.mistake.findUniqueOrThrow({ where: { questionId: qid } }))
    .id;
  expect(await env.db.reviewSchedule.count()).toBe(1);
});

it('AI reruns preserve parent text and decision, invalid output remains uncertain/fails closed', async () => {
  const a = await call('POST', `/api/math/papers/${paperId}/analyze`, {
    requestKey: randomUUID(),
    consentCloud: true,
    consentCost: true,
  });
  await processRun(env.db, env.root, a.json().id, provider);
  const q = await env.db.question.findUniqueOrThrow({ where: { id: qid } });
  expect(q.stemText).toContain('家长改题');
  expect(q.reviewDecision).toBe('confirmed_wrong');
  expect(await env.db.question.count()).toBe(1);
  expect(await env.db.mistake.count()).toBe(1);
  expect(() =>
    extractedSchema.parse({
      ...sample,
      questions: [
        { ...sample.questions[0], bbox: { x1: 2, y1: 0, x2: 1, y2: 1 } },
      ],
    }),
  ).toThrow();
});

it('reviews are parent checked, replay-safe and do not count helped work as mastery', async () => {
  const s = await env.db.reviewSchedule.findUniqueOrThrow({
    where: { mistakeId: mid },
  });
  const body = {
    outcome: 'independent_correct',
    expectedStage: s.stage,
    expectedDueAt: s.dueAt.toISOString(),
    idempotencyKey: randomUUID(),
    notes: '独立完成',
  };
  expect(
    (await call('POST', `/api/math/mistakes/${mid}/reviews`, body, other))
      .statusCode,
  ).toBe(404);
  for (let i = 0; i < 2; i++)
    expect(
      (await call('POST', `/api/math/mistakes/${mid}/reviews`, body))
        .statusCode,
    ).toBe(200);
  expect(await env.db.reviewEvent.count()).toBe(1);
  expect(
    (
      await env.db.reviewSchedule.findUniqueOrThrow({
        where: { mistakeId: mid },
      })
    ).stage,
  ).toBe(1);
  expect(
    (
      await call('POST', `/api/math/mistakes/${mid}/reviews`, {
        ...body,
        idempotencyKey: randomUUID(),
      })
    ).statusCode,
  ).toBe(409);
  await env.db.reviewSchedule.update({
    where: { mistakeId: mid },
    data: { dueAt: new Date(Date.now() - 1000) },
  });
  const next = await env.db.reviewSchedule.findUniqueOrThrow({
    where: { mistakeId: mid },
  });
  expect(
    (
      await call('POST', `/api/math/mistakes/${mid}/reviews`, {
        ...body,
        outcome: 'needed_help',
        idempotencyKey: randomUUID(),
        expectedStage: 1,
        expectedDueAt: next.dueAt.toISOString(),
      })
    ).statusCode,
  ).toBe(200);
  expect(
    (
      await env.db.reviewSchedule.findUniqueOrThrow({
        where: { mistakeId: mid },
      })
    ).stage,
  ).toBe(0);
  expect(
    (await env.db.mistake.findUniqueOrThrow({ where: { id: mid } }))
      .masteryState,
  ).toBe('learning');
});

it('blocks unverified printing, generates separate private PDFs after explicit clean approval', async () => {
  const payload = {
    childId,
    requestKey: randomUUID(),
    title: '数学练习测试',
    questionIds: [qid],
  };
  expect((await call('POST', '/api/math/print-jobs', payload)).statusCode).toBe(
    409,
  );
  const clean = {
    revision: 1,
    cleanStemText: '计算：12 + 8 =（    ）',
    cleanAnswerText: '答案：20。先凑整，再计算。',
    confirmedNoOldAnswer: true,
    confirmedComplete: true,
  };
  expect(
    (
      await call('PATCH', `/api/math/questions/${qid}/clean`, {
        ...clean,
        confirmedNoOldAnswer: false,
      })
    ).statusCode,
  ).toBe(400);
  expect(
    (await call('PATCH', `/api/math/questions/${qid}/clean`, clean, other))
      .statusCode,
  ).toBe(404);
  expect(
    (await call('PATCH', `/api/math/questions/${qid}/clean`, clean)).statusCode,
  ).toBe(200);
  const result = await call('POST', '/api/math/print-jobs', payload);
  expect(result.statusCode, result.body).toBe(200);
  const job = result.json().id;
  expect((await call('POST', '/api/math/print-jobs', payload)).json().id).toBe(
    job,
  );
  expect(
    (
      await call(
        'GET',
        `/api/math/print-jobs/${job}/worksheet`,
        undefined,
        other,
      )
    ).statusCode,
  ).toBe(404);
  const worksheet = await call('GET', `/api/math/print-jobs/${job}/worksheet`),
    answers = await call('GET', `/api/math/print-jobs/${job}/answers`);
  expect(worksheet.headers['content-type']).toContain('application/pdf');
  expect(worksheet.rawPayload.subarray(0, 4).toString()).toBe('%PDF');
  expect(worksheet.headers['cache-control']).toBe('no-store');
  await writeFile('/tmp/math-v1-worksheet.pdf', worksheet.rawPayload);
  await writeFile('/tmp/math-v1-answers.pdf', answers.rawPayload);
}, 30000);

it('geometry changes invalidate clean approval; split/merge cannot bypass confirmed state', async () => {
  const q = await env.db.question.findUniqueOrThrow({ where: { id: qid } });
  const geometry = {
    revision: q.revision,
    questionNo: '1',
    boundingBox: { x1: 0.05, y1: 0.1, x2: 0.9, y2: 0.35 },
    knowledgePoints: ['两位数加法'],
  };
  expect(
    (await call('PATCH', `/api/math/questions/${qid}/geometry`, geometry))
      .statusCode,
  ).toBe(200);
  expect(
    (await env.db.question.findUniqueOrThrow({ where: { id: qid } }))
      .printableStatus,
  ).toBe('blocked');
  expect(
    (
      await call('DELETE', `/api/math/questions/${qid}`, {
        revision: q.revision + 1,
        confirm: 'DELETE',
      })
    ).statusCode,
  ).toBe(409);
  const manual = await call(
    'POST',
    `/api/math/papers/${paperId}/questions/manual`,
    {
      questionKey: randomUUID(),
      pageId,
      questionNo: '2',
      boundingBox: { x1: 0.1, y1: 0.5, x2: 0.8, y2: 0.9 },
      stemText: '两道子题',
    },
  );
  const part = {
    questionNo: '2(1)',
    boundingBox: { x1: 0.1, y1: 0.5, x2: 0.8, y2: 0.7 },
    knowledgePoints: [],
    stemText: '9 × 7 = ?',
  };
  const split = await call(
    'POST',
    `/api/math/questions/${manual.json().question.id}/split`,
    {
      revision: 0,
      parts: [
        part,
        {
          ...part,
          questionNo: '2(2)',
          boundingBox: { x1: 0.1, y1: 0.7, x2: 0.8, y2: 0.9 },
        },
      ],
    },
  );
  expect(split.statusCode, split.body).toBe(200);
  const merge = await call(
    'POST',
    `/api/math/papers/${paperId}/questions/merge`,
    {
      questions: split.json().ids.map((id: string) => ({ id, revision: 0 })),
      questionNo: '2',
    },
  );
  expect(merge.statusCode, merge.body).toBe(200);
  expect(
    (
      await env.db.question.findUniqueOrThrow({
        where: { id: merge.json().id },
      })
    ).reviewDecision,
  ).toBe('pending');
});

it('budget reservation limits submissions and cancellation prevents late results', async () => {
  await new AiConfigs(env.root).saveForFamily(familyId, {
    ...base,
    apiMode: 'responses',
    dailyBudget: 0.5,
  } as Parameters<AiConfigs['saveForFamily']>[1]);
  expect(
    (
      await call('POST', `/api/math/papers/${paperId}/analyze`, {
        requestKey: randomUUID(),
        consentCloud: true,
        consentCost: true,
      })
    ).statusCode,
  ).toBe(429);
  await new AiConfigs(env.root).saveForFamily(familyId, {
    ...base,
    apiMode: 'responses',
  } as Parameters<AiConfigs['saveForFamily']>[1]);
  const run = await call('POST', `/api/math/papers/${paperId}/analyze`, {
    requestKey: randomUUID(),
    consentCloud: true,
    consentCost: true,
  });
  await call('POST', `/api/math/papers/${paperId}/cancel-analysis`);
  let calls = 0;
  await processRun(env.db, env.root, run.json().id, {
    analyzePage: async () => {
      calls++;
      return provider.analyzePage(Buffer.alloc(0), 'mixed', base as never, '');
    },
  });
  expect(calls).toBe(0);
});

it('exports no credentials or private paths and rejects cross-family deletion', async () => {
  const result = await call('GET', '/api/math/data/export');
  expect(result.statusCode).toBe(200);
  for (const forbidden of [
    'fixture-key-only',
    'passwordHash',
    'tokenHash',
    'originalFilePath',
    'processingFilePath',
  ])
    expect(result.body).not.toContain(forbidden);
  expect(
    (
      await call(
        'DELETE',
        `/api/math/papers/${paperId}`,
        {
          password: 'fixture-password-123',
          confirm: 'DELETE',
        },
        other,
      )
    ).statusCode,
  ).toBe(404);
  expect(
    (
      await call('DELETE', `/api/math/papers/${paperId}`, {
        password: 'wrong',
        confirm: 'DELETE',
      })
    ).statusCode,
  ).toBe(403);
  expect(
    (
      await call('DELETE', `/api/math/papers/${paperId}`, {
        password: 'fixture-password-123',
        confirm: 'DELETE',
      })
    ).statusCode,
  ).toBe(200);
  expect(await env.db.paperPage.count()).toBe(0);
  expect(await env.db.mistake.count()).toBe(0);
  expect(await env.db.reviewEvent.count()).toBe(0);
});

it('serializes memory-intensive password verification with media work', async () => {
  const response = await new ImageStorage(env.root).exclusive(() =>
    call('POST', '/api/auth/login', {
      email: 'workflow@fixture.test',
      password: 'fixture-password-123',
    }),
  );
  expect(response.statusCode).toBe(429);
});

it('password change revokes persisted sessions and checks current password', async () => {
  expect(
    (
      await call('POST', '/api/auth/password', {
        currentPassword: 'wrong',
        newPassword: 'different-password-123',
      })
    ).statusCode,
  ).toBe(403);
  expect(
    (
      await call('POST', '/api/auth/password', {
        currentPassword: 'fixture-password-123',
        newPassword: 'different-password-123',
      })
    ).statusCode,
  ).toBe(200);
  const meAfter = await call('GET', '/api/auth/me');
  expect(meAfter.statusCode).toBe(200);
  expect(meAfter.json().authenticated).toBe(false);
  expect((await call('GET', '/api/math/papers')).statusCode).toBe(401);
  expect(
    await argon2.verify(
      (await env.db.user.findUniqueOrThrow({ where: { id: parentId } }))
        .passwordHash,
      'different-password-123',
    ),
  ).toBe(true);
});

it('provider validates official response payloads and refuses invalid model output', async () => {
  let body: Record<string, unknown> = {};
  const transport: typeof fetch = async (_url, init) => {
    body = JSON.parse(String(init?.body));
    return new Response(
      JSON.stringify({
        status: 'completed',
        output: [
          { content: [{ type: 'output_text', text: JSON.stringify(sample) }] },
        ],
        usage: { input_tokens: 1, output_tokens: 2 },
      }),
    );
  };
  const result = await new HttpVision(transport).analyzePage(
    Buffer.from('fake-fixture'),
    'mixed',
    base as never,
    randomUUID(),
  );
  expect(result.result.questions[0]?.aiJudgment).toBe('incorrect');
  expect(body.store).toBe(false);
  const bad: typeof fetch = async () =>
    new Response(
      JSON.stringify({
        status: 'completed',
        output: [{ content: [{ type: 'output_text', text: '{}' }] }],
      }),
    );
  await expect(
    new HttpVision(bad).analyzePage(
      Buffer.from('fixture'),
      'mixed',
      base as never,
      randomUUID(),
    ),
  ).rejects.toThrow();
  expect(queued.length).toBeGreaterThan(0);
});

it('reports an empty whole-paper extraction and actually retries the images', async () => {
  await new AiConfigs(env.root).saveForFamily(familyId, base as never);
  const p = await env.db.paper.create({
    data: {
      childId,
      title: 'Whole-page empty-result regression',
      status: 'queued',
      processingVersion: 1,
    },
  });
  const file = randomUUID() + '.jpg';
  await writeFile(
    join(env.root, file),
    await sharp({
      create: { width: 600, height: 800, channels: 3, background: 'white' },
    })
      .jpeg()
      .toBuffer(),
  );
  for (let i = 1; i <= 2; i++)
    await env.db.paperPage.create({
      data: {
        paperId: p.id,
        pageNo: i,
        originalFilePath: file,
        processingFilePath: file,
        pixelWidth: 600,
        pixelHeight: 800,
        checksumSha256: String(i).repeat(64),
      },
    });
  const run = await env.db.analysisRun.create({
    data: {
      paperId: p.id,
      processingVersion: 1,
      stage: 'layout',
      state: 'queued',
      modelId: base.model,
      requestKey: randomUUID(),
    },
  });
  let calls = 0;
  await processRun(env.db, env.root, run.id, {
    analyzePage: async () => {
      calls++;
      return {
        result: { questions: [], coverageNotes: [] },
        inputTokens: 1,
        outputTokens: 1,
      };
    },
  });
  expect(calls).toBe(2);
  const failed = await env.db.analysisRun.findUniqueOrThrow({
    where: { id: run.id },
  });
  expect(failed.state).toBe('failed');
  expect(failed.errorCode).toBe('NO_QUESTIONS_DETECTED');
  expect((failed.resultJson as { pages: object }).pages).toEqual({});
  const retry = await env.db.analysisRun.create({
    data: {
      paperId: p.id,
      processingVersion: 2,
      stage: 'layout',
      state: 'queued',
      modelId: base.model,
      requestKey: randomUUID(),
      resultJson: failed.resultJson as Prisma.InputJsonValue,
    },
  });
  await env.db.paper.update({
    where: { id: p.id },
    data: { status: 'queued', processingVersion: 2 },
  });
  await processRun(env.db, env.root, retry.id, {
    analyzePage: async (image, mode, config, key) => {
      calls++;
      return provider.analyzePage(image, mode, config, key);
    },
  });
  expect(calls).toBe(4);
  expect(
    (await env.db.analysisRun.findUniqueOrThrow({ where: { id: retry.id } }))
      .state,
  ).toBe('completed');
  expect(
    await env.db.question.count({
      where: { paperId: p.id, reviewDecision: 'pending' },
    }),
  ).toBe(2);
});
