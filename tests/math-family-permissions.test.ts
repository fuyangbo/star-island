import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import argon2 from 'argon2';
import sharp from 'sharp';
import { buildApp } from '../apps/api/src/app';
import { prismaStore } from '../apps/api/src/auth/store';
import { AiConfigs, type AiConfig } from '../apps/api/src/analysis/config';
import { processRun } from '../apps/api/src/analysis/engine';
import {
  extractedSchema,
  type VisionProvider,
} from '../apps/api/src/analysis/provider';
import { testDatabase } from './support/database';

const origin = 'http://127.0.0.1:5186';
const ownerPassword = 'owner-password-123';
const momPassword = 'mom-password-456';
const outsiderPassword = 'outsider-password-789';

let env: Awaited<ReturnType<typeof testDatabase>>;
let app: Awaited<ReturnType<typeof buildApp>>;
let storageRoot: string;
const queuedRuns: string[] = [];

function cookiePair(res: { headers: Record<string, unknown> }) {
  const raw = res.headers['set-cookie'];
  const first = Array.isArray(raw) ? raw[0] : raw;
  return String(first).split(';')[0]!;
}

function multipartPng(
  data: Buffer,
  headers: Record<string, string>,
  filename = 'paper.png',
) {
  const boundary = 'math-family-test-boundary';
  return {
    headers: {
      ...headers,
      'content-type': 'multipart/form-data; boundary=' + boundary,
    },
    payload: Buffer.concat([
      Buffer.from(
        '--' +
          boundary +
          `\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: image/png\r\n\r\n`,
      ),
      data,
      Buffer.from('\r\n--' + boundary + '--\r\n'),
    ]),
  };
}

async function resetDb() {
  await env.db.familyInvite.deleteMany();
  await env.db.familyMember.deleteMany();
  await env.db.printJob.deleteMany();
  await env.db.reviewEvent.deleteMany();
  await env.db.reviewSchedule.deleteMany();
  await env.db.mistake.deleteMany();
  await env.db.reviewAudit.deleteMany();
  await env.db.analysisRun.deleteMany();
  await env.db.question.deleteMany();
  await env.db.paperPage.deleteMany();
  await env.db.paper.deleteMany();
  await env.db.child.deleteMany();
  await env.db.family.deleteMany();
  await env.db.session.deleteMany();
  await env.db.user.deleteMany();
}

async function seedUserWithFamily(
  email: string,
  nickname: string,
  familyName: string,
  rawPassword: string,
) {
  const passwordHash = await argon2.hash(rawPassword, {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });
  const user = await env.db.user.create({
    data: { email, nickname, passwordHash },
  });
  const family = await env.db.family.create({
    data: { name: familyName },
  });
  await env.db.familyMember.create({
    data: { familyId: family.id, userId: user.id, role: 'owner' },
  });
  return { user, family };
}

async function loginAs(email: string, rawPassword: string) {
  const res = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    headers: { origin },
    payload: { email, password: rawPassword },
  });
  expect(res.statusCode).toBe(200);
  const cookie = cookiePair(res);
  const csrf = res.json().csrfToken as string;
  return {
    cookie,
    csrf,
    headers: { origin, cookie, 'x-csrf-token': csrf },
  };
}

const sampleAiConfig: AiConfig = {
  enabled: true,
  baseUrl: 'https://api.openai.com/v1',
  model: 'gpt-4o-mini',
  apiMode: 'responses',
  apiKey: 'sk-family-secret-key-001',
  dailyBudget: 2,
  monthlyBudget: 10,
  pageReserveUsd: 0.25,
};

const mockVisionProvider: VisionProvider = {
  analyzePage: async () => ({
    result: extractedSchema.parse({
      questions: [
        {
          questionNo: '1',
          bbox: { x1: 0.1, y1: 0.1, x2: 0.8, y2: 0.35 },
          stemText: '24 ÷ 6 = ?',
          studentAnswer: '3',
          teacherMark: 'wrong',
          teacherMarkBbox: null,
          aiJudgment: 'incorrect',
          source: 'teacher_mark',
          uncertaintyReasons: [],
          knowledgePoints: ['表内除法'],
          shortExplanation: '24除以6等于4',
        },
      ],
      coverageNotes: [],
    }),
    inputTokens: 120,
    outputTokens: 60,
  }),
};

beforeAll(async () => {
  env = await testDatabase();
  storageRoot = join(env.root, 'private');
}, 30000);

afterAll(async () => {
  await env?.close();
});

beforeEach(async () => {
  await resetDb();
  queuedRuns.length = 0;
  app = await buildApp({
    store: prismaStore(env.db),
    db: env.db,
    storageRoot,
    origin,
    enqueue: async (runId) => {
      queuedRuns.push(runId);
    },
  });
});

afterEach(async () => {
  await app?.close();
});

describe('math routes under /api/math/* and family-shared permissions', () => {
  it('test_invited_parent_can_upload_review_confirm_mistake_and_print_but_cannot_edit_ai_settings', async () => {
    const { user: dad, family } = await seedUserWithFamily(
      'dad-math@example.test',
      '爸爸',
      '小米家',
      ownerPassword,
    );
    const { user: outsider, family: outsiderFamily } = await seedUserWithFamily(
      'outsider-math@example.test',
      '外人',
      '外人家',
      outsiderPassword,
    );

    const dadAuth = await loginAs(dad.email, ownerPassword);
    const outsiderAuth = await loginAs(outsider.email, outsiderPassword);

    // Owner creates child 小米
    const childRes = await app.inject({
      method: 'POST',
      url: '/api/children',
      headers: dadAuth.headers,
      payload: { familyId: family.id, nickname: '小米', grade: 4 },
    });
    expect(childRes.statusCode).toBe(201);
    const childId = childRes.json().child.id as string;

    // Owner configures family AI settings -> stored in family-<familyId>.json
    const putAiOwner = await app.inject({
      method: 'PUT',
      url: '/api/math/ai/settings',
      headers: dadAuth.headers,
      payload: sampleAiConfig,
    });
    expect(putAiOwner.statusCode).toBe(200);
    const familyConfigRaw = await readFile(
      join(storageRoot, 'config', `family-${family.id}.json`),
      'utf8',
    );
    expect(familyConfigRaw).not.toContain(sampleAiConfig.apiKey!);

    // Owner invites mom; mom registers via invite and becomes 'parent'
    const invRes = await app.inject({
      method: 'POST',
      url: `/api/families/${family.id}/invites`,
      headers: dadAuth.headers,
    });
    expect(invRes.statusCode).toBe(201);
    const inviteToken = invRes.json().token as string;

    const momAccept = await app.inject({
      method: 'POST',
      url: '/api/invites/accept',
      headers: { origin },
      payload: {
        token: inviteToken,
        email: 'mom-math@example.test',
        nickname: '妈妈',
        password: momPassword,
      },
    });
    expect(momAccept.statusCode).toBe(200);
    const momId = momAccept.json().user.id as string;
    const momAuth = {
      cookie: cookiePair(momAccept),
      csrf: momAccept.json().csrfToken as string,
      headers: {
        origin,
        cookie: cookiePair(momAccept),
        'x-csrf-token': momAccept.json().csrfToken as string,
      },
    };

    // Invited parent CAN read GET /api/math/ai/settings (masked, never returning plaintext key)
    const momGetAi = await app.inject({
      url: '/api/math/ai/settings',
      headers: { cookie: momAuth.cookie },
    });
    expect(momGetAi.statusCode).toBe(200);
    expect(momGetAi.json().hasKey).toBe(true);
    expect(momGetAi.json().model).toBe('gpt-4o-mini');
    expect(momGetAi.body).not.toContain(sampleAiConfig.apiKey!);

    // Invited parent CANNOT edit PUT /api/math/ai/settings -> 403
    const momPutAi = await app.inject({
      method: 'PUT',
      url: '/api/math/ai/settings',
      headers: momAuth.headers,
      payload: { ...sampleAiConfig, model: 'gpt-4.1' },
    });
    expect(momPutAi.statusCode).toBe(403);

    // Outsider cannot read/write owner's family AI settings via ?familyId= -> 403
    expect(
      (
        await app.inject({
          url: `/api/math/ai/settings?familyId=${family.id}`,
          headers: { cookie: outsiderAuth.cookie },
        })
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await app.inject({
          method: 'PUT',
          url: `/api/math/ai/settings?familyId=${family.id}`,
          headers: outsiderAuth.headers,
          payload: sampleAiConfig,
        })
      ).statusCode,
    ).toBe(403);

    // Invited parent creates paper & uploads page
    const paperRes = await app.inject({
      method: 'POST',
      url: '/api/math/papers',
      headers: momAuth.headers,
      payload: {
        childId,
        clientKey: randomUUID(),
        title: '四年级期中数学卷',
        correctionMode: 'mixed',
      },
    });
    expect(paperRes.statusCode).toBe(200);
    const paperId = paperRes.json().paper.id as string;

    const png = await sharp(
      Buffer.from(
        '<svg width="1000" height="1400"><rect width="1000" height="1400" fill="white"/><text x="60" y="120" font-size="48">35 + 47 = ?</text></svg>',
      ),
    )
      .png()
      .toBuffer();

    const uploadRes = await app.inject({
      method: 'POST',
      url: `/api/math/papers/${paperId}/pages`,
      ...multipartPng(png, momAuth.headers),
    });
    expect(uploadRes.statusCode).toBe(200);
    const pageId = uploadRes.json().page.id as string;

    // Verify /api/math/ URLs on paper detail and page image access
    const detailRes = await app.inject({
      url: `/api/math/papers/${paperId}`,
      headers: { cookie: momAuth.cookie },
    });
    expect(detailRes.statusCode).toBe(200);
    expect(detailRes.json().pages[0].imageUrl).toBe(
      `/api/math/papers/${paperId}/pages/${pageId}/image`,
    );
    expect(detailRes.json().pages[0].originalUrl).toBe(
      `/api/math/papers/${paperId}/pages/${pageId}/image?original=1`,
    );

    const imgRes = await app.inject({
      url: detailRes.json().pages[0].imageUrl,
      headers: { cookie: momAuth.cookie },
    });
    expect(imgRes.statusCode).toBe(200);
    expect(imgRes.headers['cache-control']).toBe('no-store');

    // Invited parent can run AI analysis using family-shared config, and usage aggregates by family
    const analyzeRes = await app.inject({
      method: 'POST',
      url: `/api/math/papers/${paperId}/analyze`,
      headers: momAuth.headers,
      payload: {
        requestKey: randomUUID(),
        consentCloud: true,
        consentCost: true,
      },
    });
    expect(analyzeRes.statusCode).toBe(200);
    const runId = analyzeRes.json().id as string;
    await processRun(env.db, storageRoot, runId, mockVisionProvider);

    const ownerAiUsage = await app.inject({
      url: '/api/math/ai/settings',
      headers: { cookie: dadAuth.cookie },
    });
    expect(ownerAiUsage.statusCode).toBe(200);
    expect(ownerAiUsage.json().usage.dayReserved).toBeGreaterThan(0);

    // Invited parent creates a manual question and confirms confirmed_wrong -> triggers pass
    const manualRes = await app.inject({
      method: 'POST',
      url: `/api/math/papers/${paperId}/questions/manual`,
      headers: momAuth.headers,
      payload: {
        pageId,
        questionKey: randomUUID(),
        questionNo: '2',
        boundingBox: { x1: 0.1, y1: 0.45, x2: 0.8, y2: 0.7 },
        stemText: '35 + 47 = ?',
      },
    });
    expect(manualRes.statusCode).toBe(200);
    const manualQid = manualRes.json().question.id as string;

    const confirmRes = await app.inject({
      method: 'PATCH',
      url: `/api/math/questions/${manualQid}`,
      headers: momAuth.headers,
      payload: {
        revision: 0,
        reviewDecision: 'confirmed_wrong',
        stemText: '35 + 47 = ?',
        parentNotes: '妈妈核对确认错题',
        errorReasons: ['计算'],
      },
    });
    expect(confirmRes.statusCode).toBe(200);

    const confirmedQ = await env.db.question.findUniqueOrThrow({
      where: { id: manualQid },
    });
    expect(confirmedQ.confirmedBy).toBe(momId);
    expect(confirmedQ.reviewDecision).toBe('confirmed_wrong');

    const mistake = await env.db.mistake.findUniqueOrThrow({
      where: { questionId: manualQid },
    });

    // Mistakes list exposes /api/math/questions/:id/image URL
    const mistakesRes = await app.inject({
      url: `/api/math/mistakes?childId=${childId}`,
      headers: { cookie: momAuth.cookie },
    });
    expect(mistakesRes.statusCode).toBe(200);
    expect(mistakesRes.json().total).toBe(1);
    expect(mistakesRes.json().items[0].imageUrl).toBe(
      `/api/math/questions/${manualQid}/image`,
    );

    const cropRes = await app.inject({
      url: mistakesRes.json().items[0].imageUrl,
      headers: { cookie: dadAuth.cookie },
    });
    expect(cropRes.statusCode).toBe(200);

    // Invited parent marks clean stem/answer & creates A4 print job -> /api/math/print-jobs/... URLs
    const cleanRes = await app.inject({
      method: 'PATCH',
      url: `/api/math/questions/${manualQid}/clean`,
      headers: momAuth.headers,
      payload: {
        revision: 1,
        cleanStemText: '计算：35 + 47 =（    ）',
        cleanAnswerText: '答案：82。',
        confirmedNoOldAnswer: true,
        confirmedComplete: true,
      },
    });
    expect(cleanRes.statusCode).toBe(200);

    const printRes = await app.inject({
      method: 'POST',
      url: '/api/math/print-jobs',
      headers: momAuth.headers,
      payload: {
        childId,
        requestKey: randomUUID(),
        title: '小米家庭共享练习卷',
        questionIds: [manualQid],
      },
    });
    expect(printRes.statusCode).toBe(200);
    const jobId = printRes.json().id as string;
    expect(printRes.json().worksheetUrl).toBe(
      `/api/math/print-jobs/${jobId}/worksheet`,
    );
    expect(printRes.json().answersUrl).toBe(
      `/api/math/print-jobs/${jobId}/answers`,
    );

    // Owner can also view print job list, detail, and download PDFs created by invited parent
    const dadJobs = await app.inject({
      url: '/api/math/print-jobs',
      headers: { cookie: dadAuth.cookie },
    });
    expect(dadJobs.statusCode).toBe(200);
    expect(dadJobs.json().items).toHaveLength(1);
    expect(dadJobs.json().items[0].worksheetUrl).toBe(
      `/api/math/print-jobs/${jobId}/worksheet`,
    );

    const worksheetPdf = await app.inject({
      url: `/api/math/print-jobs/${jobId}/worksheet`,
      headers: { cookie: dadAuth.cookie },
    });
    expect(worksheetPdf.statusCode).toBe(200);
    expect(worksheetPdf.rawPayload.subarray(0, 4).toString()).toBe('%PDF');

    // Invited parent can review mistake, reschedule, and export family data with /api/math/ URLs
    const todayReviews = await app.inject({
      url: `/api/math/reviews/today?childId=${childId}`,
      headers: { cookie: momAuth.cookie },
    });
    expect(todayReviews.statusCode).toBe(200);
    expect(todayReviews.json().items).toHaveLength(1);
    expect(todayReviews.json().items[0].id).toBe(mistake.id);

    const mistakeDetail = await app.inject({
      url: `/api/math/mistakes/${mistake.id}`,
      headers: { cookie: momAuth.cookie },
    });
    expect(mistakeDetail.statusCode).toBe(200);
    const schedule = mistakeDetail.json().schedule as {
      stage: number;
      dueAt: string;
    };

    const submitReview = await app.inject({
      method: 'POST',
      url: `/api/math/mistakes/${mistake.id}/reviews`,
      headers: momAuth.headers,
      payload: {
        outcome: 'independent_correct',
        idempotencyKey: randomUUID(),
        notes: '妈妈检查独立做对',
        expectedStage: schedule.stage,
        expectedDueAt: schedule.dueAt,
      },
    });
    expect(submitReview.statusCode).toBe(200);
    const reviewEvent = await env.db.reviewEvent.findFirstOrThrow({
      where: { mistakeId: mistake.id },
    });
    expect(reviewEvent.checkedBy).toBe(momId);

    const reschedule = await app.inject({
      method: 'PATCH',
      url: `/api/math/mistakes/${mistake.id}/schedule`,
      headers: momAuth.headers,
      payload: {
        dueAt: new Date(Date.now() + 2 * 86400000).toISOString(),
        paused: false,
      },
    });
    expect(reschedule.statusCode).toBe(200);

    // Invited parent can also redact, edit geometry, split, merge, and complete review
    const redactRes = await app.inject({
      method: 'PATCH',
      url: `/api/math/papers/${paperId}/pages/${pageId}/redaction`,
      headers: momAuth.headers,
      payload: {
        revision: 0,
        masks: [{ x1: 0, y1: 0, x2: 0.1, y2: 0.05 }],
      },
    });
    expect(redactRes.statusCode).toBe(200);

    const extraManual = await app.inject({
      method: 'POST',
      url: `/api/math/papers/${paperId}/questions/manual`,
      headers: momAuth.headers,
      payload: {
        pageId,
        questionKey: randomUUID(),
        questionNo: '3',
        boundingBox: { x1: 0.1, y1: 0.72, x2: 0.8, y2: 0.92 },
        stemText: '拆分测试题',
      },
    });
    expect(extraManual.statusCode).toBe(200);
    const splitRes = await app.inject({
      method: 'POST',
      url: `/api/math/questions/${extraManual.json().question.id}/split`,
      headers: momAuth.headers,
      payload: {
        revision: 0,
        parts: [
          {
            questionNo: '3(1)',
            boundingBox: { x1: 0.1, y1: 0.72, x2: 0.8, y2: 0.82 },
            knowledgePoints: [],
            stemText: '1 + 1 = ?',
          },
          {
            questionNo: '3(2)',
            boundingBox: { x1: 0.1, y1: 0.82, x2: 0.8, y2: 0.92 },
            knowledgePoints: [],
            stemText: '2 + 2 = ?',
          },
        ],
      },
    });
    expect(splitRes.statusCode).toBe(200);
    const mergeRes = await app.inject({
      method: 'POST',
      url: `/api/math/papers/${paperId}/questions/merge`,
      headers: momAuth.headers,
      payload: {
        questions: splitRes.json().ids.map((qid: string) => ({
          id: qid,
          revision: 0,
        })),
        questionNo: '3',
      },
    });
    expect(mergeRes.statusCode).toBe(200);

    const mergedQid = mergeRes.json().id as string;
    const aiQuestions = detailRes.json().questions as Array<{ id: string }>;
    for (const qToConfirm of [
      mergedQid,
      ...aiQuestions.map((item) => item.id),
    ]) {
      expect(
        (
          await app.inject({
            method: 'PATCH',
            url: `/api/math/questions/${qToConfirm}`,
            headers: momAuth.headers,
            payload: {
              revision: 0,
              reviewDecision: 'confirmed_correct',
              stemText: '核对题干',
              parentNotes: '妈妈确认',
              errorReasons: [],
            },
          })
        ).statusCode,
      ).toBe(200);
    }

    // Also confirm the AI-extracted question created by processRun earlier
    const liveQuestions = await env.db.question.findMany({
      where: { paperId, reviewDecision: 'pending' },
    });
    for (const pendingQ of liveQuestions) {
      expect(
        (
          await app.inject({
            method: 'PATCH',
            url: `/api/math/questions/${pendingQ.id}`,
            headers: momAuth.headers,
            payload: {
              revision: pendingQ.revision,
              reviewDecision: 'confirmed_correct',
              stemText: pendingQ.stemText ?? '核对题干',
              parentNotes: '已核对',
              errorReasons: [],
            },
          })
        ).statusCode,
      ).toBe(200);
    }

    expect(
      (
        await app.inject({
          method: 'POST',
          url: `/api/math/papers/${paperId}/complete-review`,
          headers: momAuth.headers,
        })
      ).statusCode,
    ).toBe(200);

    const exportRes = await app.inject({
      url: '/api/math/data/export',
      headers: { cookie: momAuth.cookie },
    });
    expect(exportRes.statusCode).toBe(200);
    expect(exportRes.body).not.toContain(sampleAiConfig.apiKey!);
    expect(exportRes.body).not.toContain('passwordHash');
    expect(exportRes.body).not.toContain('originalFilePath');
    const exported = exportRes.json();
    expect(exported.children).toHaveLength(1);
    expect(
      exported.children[0].papers_child_id[0].paper_pages_paper_id[0]
        .previewUrl,
    ).toBe(`/api/math/papers/${paperId}/pages/${pageId}/image`);
    expect(exported.children[0].print_jobs_child_id[0].worksheetUrl).toBe(
      `/api/math/print-jobs/${jobId}/worksheet`,
    );

    // Cross-family outsider cannot read or mutate ANY resource
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/math/papers',
          headers: outsiderAuth.headers,
          payload: {
            childId,
            clientKey: randomUUID(),
            title: '越权试卷',
            correctionMode: 'mixed',
          },
        })
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await app.inject({
          url: `/api/math/papers/${paperId}`,
          headers: { cookie: outsiderAuth.cookie },
        })
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await app.inject({
          url: `/api/math/mistakes/${mistake.id}`,
          headers: { cookie: outsiderAuth.cookie },
        })
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await app.inject({
          url: `/api/math/print-jobs/${jobId}/worksheet`,
          headers: { cookie: outsiderAuth.cookie },
        })
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await app.inject({
          url: '/api/math/data/export',
          headers: { cookie: outsiderAuth.cookie },
        })
      ).json().children,
    ).toHaveLength(0);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/math/print-jobs',
          headers: outsiderAuth.headers,
          payload: {
            childId,
            requestKey: randomUUID(),
            title: '越权打印',
            questionIds: [manualQid],
          },
        })
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await app.inject({
          url: '/api/math/print-jobs',
          headers: { cookie: outsiderAuth.cookie },
        })
      ).json().items,
    ).toHaveLength(0);
    expect(
      (
        await app.inject({
          url: `/api/math/print-jobs/${jobId}`,
          headers: { cookie: outsiderAuth.cookie },
        })
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await app.inject({
          method: 'DELETE',
          url: `/api/math/papers/${paperId}`,
          headers: outsiderAuth.headers,
          payload: { password: outsiderPassword, confirm: 'DELETE' },
        })
      ).statusCode,
    ).toBe(404);
    expect(outsiderFamily.id).not.toBe(family.id);

    // Budget is aggregated at family level: owner lowers dailyBudget to 0.30, so owner's next analyze fails with 429 because mom already spent 0.25
    expect(
      (
        await app.inject({
          method: 'PUT',
          url: '/api/math/ai/settings',
          headers: dadAuth.headers,
          payload: { ...sampleAiConfig, dailyBudget: 0.3 },
        })
      ).statusCode,
    ).toBe(200);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: `/api/math/papers/${paperId}/analyze`,
          headers: dadAuth.headers,
          payload: {
            requestKey: randomUUID(),
            consentCloud: true,
            consentCost: true,
          },
        })
      ).statusCode,
    ).toBe(429);

    // Restore budget, start analysis to verify DELETE blocks with 409 while analyzing, then cancel
    expect(
      (
        await app.inject({
          method: 'PUT',
          url: '/api/math/ai/settings',
          headers: dadAuth.headers,
          payload: sampleAiConfig,
        })
      ).statusCode,
    ).toBe(200);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: `/api/math/papers/${paperId}/analyze`,
          headers: dadAuth.headers,
          payload: {
            requestKey: randomUUID(),
            consentCloud: true,
            consentCost: true,
          },
        })
      ).statusCode,
    ).toBe(200);
    expect(
      (
        await app.inject({
          method: 'DELETE',
          url: `/api/math/papers/${paperId}`,
          headers: momAuth.headers,
          payload: { password: momPassword, confirm: 'DELETE' },
        })
      ).statusCode,
    ).toBe(409);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: `/api/math/papers/${paperId}/cancel-analysis`,
          headers: momAuth.headers,
        })
      ).statusCode,
    ).toBe(200);

    // Seed a legacy cropped question image to verify paper deletion removes crop files too
    await mkdir(join(storageRoot, 'crops'), { recursive: true });
    const cropRelPath = `crops/${manualQid}.jpg`;
    await writeFile(join(storageRoot, cropRelPath), Buffer.from('crop'));
    await env.db.question.update({
      where: { id: manualQid },
      data: { cleanQuestionPath: cropRelPath },
    });

    const pageRow = await env.db.paperPage.findUniqueOrThrow({
      where: { id: pageId },
    });
    const jobRow = await env.db.printJob.findUniqueOrThrow({
      where: { id: jobId },
    });

    // Invited parent DELETE /api/math/papers/:id with wrong password -> 403
    const badDel = await app.inject({
      method: 'DELETE',
      url: `/api/math/papers/${paperId}`,
      headers: momAuth.headers,
      payload: { password: ownerPassword, confirm: 'DELETE' },
    });
    expect(badDel.statusCode).toBe(403);

    // Invited parent DELETE /api/math/papers/:id with own password + 'DELETE' -> 200 and cleans DB + disk
    const okDel = await app.inject({
      method: 'DELETE',
      url: `/api/math/papers/${paperId}`,
      headers: momAuth.headers,
      payload: { password: momPassword, confirm: 'DELETE' },
    });
    expect(okDel.statusCode).toBe(200);

    expect(await env.db.paper.count({ where: { id: paperId } })).toBe(0);
    expect(await env.db.printJob.count({ where: { id: jobId } })).toBe(0);
    for (const removed of [
      join(storageRoot, pageRow.originalFilePath),
      join(storageRoot, pageRow.processingFilePath!),
      join(storageRoot, cropRelPath),
      join(storageRoot, 'prints', jobRow.worksheetPdfPath!),
      join(storageRoot, 'prints', jobRow.answersPdfPath!),
    ]) {
      await expect(stat(removed)).rejects.toThrow();
    }
  }, 30000);

  it('test_ai_config_reads_legacy_parent_file_as_fallback', async () => {
    const { user: dad, family } = await seedUserWithFamily(
      'legacy-dad@example.test',
      '老爸爸',
      '老家庭',
      ownerPassword,
    );

    // Save legacy <ownerId>.json WITHOUT family-<familyId>.json
    const configs = new AiConfigs(storageRoot);
    await configs.save(dad.id, sampleAiConfig);

    await expect(
      stat(join(storageRoot, 'config', `family-${family.id}.json`)),
    ).rejects.toThrow();

    const loaded = await configs.readForFamily(family.id, dad.id);
    expect(loaded).toMatchObject({
      enabled: true,
      baseUrl: sampleAiConfig.baseUrl,
      model: sampleAiConfig.model,
      apiMode: sampleAiConfig.apiMode,
      apiKey: sampleAiConfig.apiKey,
      dailyBudget: sampleAiConfig.dailyBudget,
      monthlyBudget: sampleAiConfig.monthlyBudget,
      pageReserveUsd: sampleAiConfig.pageReserveUsd,
    });

    // Verify HTTP GET /api/math/ai/settings and worker processRun also use legacy fallback transparently
    const dadAuth = await loginAs(dad.email, ownerPassword);
    const getRes = await app.inject({
      url: '/api/math/ai/settings',
      headers: { cookie: dadAuth.cookie },
    });
    expect(getRes.statusCode).toBe(200);
    expect(getRes.json().hasKey).toBe(true);
    expect(getRes.json().model).toBe(sampleAiConfig.model);
    expect(getRes.body).not.toContain(sampleAiConfig.apiKey!);

    const child = await env.db.child.create({
      data: {
        familyId: family.id,
        parentId: dad.id,
        nickname: '小米',
        grade: 4,
      },
    });
    const paper = await env.db.paper.create({
      data: {
        childId: child.id,
        title: '旧配置回退测试卷',
        status: 'queued',
        processingVersion: 1,
      },
    });
    const pageKey = randomUUID() + '.jpg';
    await mkdir(storageRoot, { recursive: true });
    await writeFile(
      join(storageRoot, pageKey),
      await sharp({
        create: { width: 800, height: 1000, channels: 3, background: 'white' },
      })
        .jpeg()
        .toBuffer(),
    );
    await env.db.paperPage.create({
      data: {
        paperId: paper.id,
        pageNo: 1,
        originalFilePath: pageKey,
        processingFilePath: pageKey,
        pixelWidth: 800,
        pixelHeight: 1000,
        checksumSha256: 'c'.repeat(64),
      },
    });
    const run = await env.db.analysisRun.create({
      data: {
        paperId: paper.id,
        processingVersion: 1,
        stage: 'layout',
        state: 'queued',
        requestKey: randomUUID(),
      },
    });

    await processRun(env.db, storageRoot, run.id, mockVisionProvider);
    const completedRun = await env.db.analysisRun.findUniqueOrThrow({
      where: { id: run.id },
    });
    expect(completedRun.state).toBe('completed');

    // Saving via saveForFamily without resending apiKey preserves legacy encrypted key in family-<familyId>.json
    await configs.saveForFamily(
      family.id,
      { ...sampleAiConfig, apiKey: '', dailyBudget: 5 },
      dad.id,
    );
    const savedFamily = await configs.readForFamily(family.id, dad.id);
    expect(savedFamily.dailyBudget).toBe(5);
    expect(savedFamily.apiKey).toBe(sampleAiConfig.apiKey);
    await stat(join(storageRoot, 'config', `family-${family.id}.json`));

    // Verify family-<familyId>.json takes precedence over legacy <ownerId>.json when both exist
    await configs.save(dad.id, { ...sampleAiConfig, dailyBudget: 1 });
    expect((await configs.readForFamily(family.id, dad.id)).dailyBudget).toBe(
      5,
    );
  }, 30000);
});
