import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import argon2 from 'argon2';
import { buildApp } from '../apps/api/src/app';
import { prismaStore } from '../apps/api/src/auth/store';
import {
  G4_MATH_UNIT_RULES,
  getG4MathUnitLabel,
  matchesG4MathUnit,
} from '../apps/api/src/modules/reviews';
import { ImageStorage } from '../apps/api/src/storage/images';
import { testDatabase } from './support/database';

const origin = 'http://127.0.0.1:5187';
const ownerPassword = 'owner-password-123';
const momPassword = 'mom-password-456';
const outsiderPassword = 'outsider-password-789';

let env: Awaited<ReturnType<typeof testDatabase>>;
let app: Awaited<ReturnType<typeof buildApp>>;

function cookiePair(res: { headers: Record<string, unknown> }) {
  const raw = res.headers['set-cookie'];
  const first = Array.isArray(raw) ? raw[0] : raw;
  return String(first).split(';')[0]!;
}

async function resetDb() {
  await env.db.portalState.deleteMany();
  await env.db.familyInvite.deleteMany();
  await env.db.familyMember.deleteMany();
  await env.db.printJob.deleteMany();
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

let ipCounter = 1;

async function loginAs(email: string, rawPassword: string) {
  const ipOctet = (ipCounter++ % 200) + 10;
  const res = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    remoteAddress: `127.0.0.${ipOctet}`,
    headers: { origin },
    payload: { email, password: rawPassword },
  });
  expect(res.statusCode).toBe(200);
  const body = res.json() as { csrfToken: string };
  return {
    cookie: cookiePair(res),
    csrfToken: body.csrfToken,
  };
}

async function authedJson<T = Record<string, unknown>>(
  session: { cookie: string; csrfToken: string },
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  url: string,
  payload?: Record<string, unknown>,
) {
  const headers: Record<string, string> = {
    cookie: session.cookie,
  };
  if (method !== 'GET') {
    headers.origin = origin;
    headers['x-csrf-token'] = session.csrfToken;
  }
  const res = await app.inject({
    method,
    url,
    headers,
    ...(payload !== undefined ? { payload } : {}),
  });
  return {
    status: res.statusCode,
    data: res.json() as T,
  };
}

beforeAll(async () => {
  env = await testDatabase();
  app = await buildApp({
    store: prismaStore(env.db),
    db: env.db,
    origin,
  });
}, 30000);

afterAll(async () => {
  await app?.close();
  await env?.close();
});

beforeEach(async () => {
  await resetDb();
});

describe('v17 quick manual mistake entry & helpers', () => {
  it('getG4MathUnitLabel maps all 17 units to labels 100% matched by matchesG4MathUnit', () => {
    expect(G4_MATH_UNIT_RULES).toHaveLength(17);
    for (const rule of G4_MATH_UNIT_RULES) {
      const label = getG4MathUnitLabel(rule.unitId);
      expect(label).toBeTruthy();
      expect(matchesG4MathUnit([label!], rule.unitId)).toBe(true);
      // 大小写和前后空格也能正确解析
      expect(getG4MathUnitLabel(`  ${rule.unitId.toUpperCase()}  `)).toBe(label);
    }
    expect(getG4MathUnitLabel('')).toBeNull();
    expect(getG4MathUnitLabel('g5u-u1')).toBeNull();
    expect(getG4MathUnitLabel('invalid')).toBeNull();
  });

  it('ImageStorage.remove safely skips quick:// virtual paths', async () => {
    const storage = new ImageStorage(join(tmpdir(), `quick-mistake-${randomUUID()}`));
    await expect(
      storage.remove('quick://manual', 'quick://anything', ''),
    ).resolves.toBeUndefined();
    await expect(
      storage.removeUnderRoot('quick://manual', ''),
    ).resolves.toBeUndefined();
  });

  it('POST /api/math/mistakes/quick creates virtual paper/page, sets printableStatus, exposes hasImage, and enforces family permissions', async () => {
    const { user: dad, family } = await seedUserWithFamily(
      'dad-quick@test.local',
      '爸爸',
      '极速录题之家',
      ownerPassword,
    );
    await seedUserWithFamily(
      'outsider-quick@test.local',
      '外人',
      '别家',
      outsiderPassword,
    );
    const child = await env.db.child.create({
      data: {
        parentId: dad.id,
        familyId: family.id,
        nickname: '小羊驼',
        grade: 4,
      },
    });

    const ownerSession = await loginAs('dad-quick@test.local', ownerPassword);
    const outsiderSession = await loginAs(
      'outsider-quick@test.local',
      outsiderPassword,
    );

    // 邀请妈妈加入同一家庭
    const invRes = await authedJson<{ token: string }>(
      ownerSession,
      'POST',
      `/api/families/${family.id}/invites`,
      {},
    );
    expect(invRes.status).toBe(201);
    const acceptRes = await app.inject({
      method: 'POST',
      url: '/api/invites/accept',
      headers: { origin },
      payload: {
        token: invRes.data.token,
        email: 'mom-quick@test.local',
        nickname: '妈妈',
        password: momPassword,
      },
    });
    expect(acceptRes.statusCode).toBe(200);
    const momSession = {
      cookie: cookiePair(acceptRes),
      csrfToken: (acceptRes.json() as { csrfToken: string }).csrfToken,
    };

    // 1. 权限拦截：未登录 401、外人 403
    const unauth = await app.inject({
      method: 'POST',
      url: '/api/math/mistakes/quick',
      headers: { origin },
      payload: { childId: child.id, stemText: '计算 125 × 88' },
    });
    expect(unauth.statusCode).toBe(401);

    const forbidden = await authedJson(
      outsiderSession,
      'POST',
      '/api/math/mistakes/quick',
      { childId: child.id, stemText: '计算 125 × 88' },
    );
    expect(forbidden.status).toBe(403);

    // 2. 参数校验：非法 unitId / 过短 stemText -> 400
    const badUnit = await authedJson(
      ownerSession,
      'POST',
      '/api/math/mistakes/quick',
      {
        childId: child.id,
        stemText: '计算 125 × 88',
        unitId: 'invalid-unit',
      },
    );
    expect(badUnit.status).toBe(400);

    const shortStem = await authedJson(
      ownerSession,
      'POST',
      '/api/math/mistakes/quick',
      {
        childId: child.id,
        stemText: '1',
      },
    );
    expect(shortStem.status).toBe(400);

    // 3. 带 answerText + unitId 极速录第 1 题 -> printableStatus='ready', hasImage=false
    const q1Res = await authedJson<{
      ok: boolean;
      mistake: {
        id: string;
        questionId: string;
        paperId: string;
        pageId: string;
        childId: string;
        title: string;
        questionNo: string;
        stemText: string;
        knowledgePoints: string[];
        errorReasons: string[];
        masteryState: string;
        printableStatus: string;
        hasImage: boolean;
        imageUrl: string;
      };
    }>(ownerSession, 'POST', '/api/math/mistakes/quick', {
      childId: child.id,
      stemText: '用简便方法计算：125 × 88',
      unitId: 'g4d-u3',
      errorReasons: ['运算律混淆', '计算'],
      answerText: '125 × 8 × 11 = 1000 × 11 = 11000',
      parentNotes: '把 88 拆成 8 × 11',
    });
    expect(q1Res.status).toBe(200);
    expect(q1Res.data.ok).toBe(true);
    const m1 = q1Res.data.mistake;
    expect(m1.childId).toBe(child.id);
    expect(m1.title).toBe('快速手录错题本');
    expect(m1.questionNo).toBe('手录#1');
    expect(m1.knowledgePoints).toEqual([getG4MathUnitLabel('g4d-u3')]);
    expect(m1.errorReasons).toEqual(['运算律混淆', '计算']);
    expect(m1.masteryState).toBe('learning');
    expect(m1.printableStatus).toBe('ready');
    expect(m1.hasImage).toBe(false);
    expect(m1.imageUrl).toBe(`/api/math/questions/${m1.questionId}/image`);

    // 4. 妈妈（同家庭成员）不带 answerText 极速录第 2 题 -> 复用同一虚拟卷与虚拟页，printableStatus='blocked'，默认错因 ['计算']
    const q2Res = await authedJson<{
      ok: boolean;
      mistake: {
        id: string;
        questionId: string;
        paperId: string;
        pageId: string;
        questionNo: string;
        knowledgePoints: string[];
        errorReasons: string[];
        printableStatus: string;
        hasImage: boolean;
      };
    }>(momSession, 'POST', '/api/math/mistakes/quick', {
      childId: child.id,
      stemText: '一个等腰三角形顶角 50 度，底角是多少度？',
      unitId: 'g4d-u5',
    });
    expect(q2Res.status).toBe(200);
    const m2 = q2Res.data.mistake;
    expect(m2.paperId).toBe(m1.paperId);
    expect(m2.pageId).toBe(m1.pageId);
    expect(m2.questionNo).toBe('手录#2');
    expect(m2.errorReasons).toEqual(['计算']);
    expect(m2.printableStatus).toBe('blocked');
    expect(m2.hasImage).toBe(false);

    // 5. 同时创建一道正常带图片的错题，对比 hasImage 区分
    const realPaper = await env.db.paper.create({
      data: {
        childId: child.id,
        clientKey: randomUUID(),
        title: '单元测试卷',
        correctionMode: 'mixed',
        status: 'completed',
      },
    });
    const realPage = await env.db.paperPage.create({
      data: {
        paperId: realPaper.id,
        pageNo: 1,
        originalFilePath: 'real-orig.bin',
        processingFilePath: 'real-proc.jpg',
        checksumSha256: 'a'.repeat(64),
        qualityStatus: 'pass',
      },
    });
    const realMistake = await env.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT set_config('app.parent_id', ${dad.id}, true)`;
      const realQ = await tx.question.create({
        data: {
          paperId: realPaper.id,
          pageId: realPage.id,
          questionNo: '3',
          questionKey: randomUUID(),
          boundingBox: { x1: 0, y1: 0, x2: 1, y2: 0.5 },
          stemText: '图片拍照题',
          reviewDecision: 'confirmed_wrong',
          confirmedBy: dad.id,
          confirmedAt: new Date(),
        },
      });
      const rm = await tx.mistake.create({
        data: { questionId: realQ.id, errorReasons: ['粗心'] },
      });
      await tx.reviewSchedule.create({
        data: { mistakeId: rm.id, dueAt: new Date() },
      });
      return rm;
    });

    // 6. GET /api/math/mistakes 透出 hasImage 并支持按单元过滤极速录题
    const listRes = await authedJson<{
      total: number;
      items: Array<{ id: string; hasImage: boolean; imageUrl: string }>;
    }>(ownerSession, 'GET', `/api/math/mistakes?childId=${child.id}`);
    expect(listRes.status).toBe(200);
    expect(listRes.data.total).toBe(3);
    expect(listRes.data.items.find((i) => i.id === m1.id)?.hasImage).toBe(false);
    expect(listRes.data.items.find((i) => i.id === m2.id)?.hasImage).toBe(false);
    expect(
      listRes.data.items.find((i) => i.id === realMistake.id)?.hasImage,
    ).toBe(true);

    const unitFilterRes = await authedJson<{
      total: number;
      items: Array<{ id: string }>;
    }>(
      ownerSession,
      'GET',
      `/api/math/mistakes?childId=${child.id}&unit=g4d-u3`,
    );
    expect(unitFilterRes.status).toBe(200);
    expect(unitFilterRes.data.total).toBe(1);
    expect(unitFilterRes.data.items[0]?.id).toBe(m1.id);

    // 7. GET /api/math/reviews/today 透出 hasImage、stemText 与 pendingUnitIds
    const todayRes = await authedJson<{
      items: Array<{
        id: string;
        hasImage: boolean;
        cleanReady: boolean;
        stemText: string | null;
      }>;
      pendingUnitIds: string[];
    }>(ownerSession, 'GET', `/api/math/reviews/today?childId=${child.id}`);
    expect(todayRes.status).toBe(200);
    expect(todayRes.data.pendingUnitIds).toEqual(['g4d-u3', 'g4d-u5']);
    const todayM1 = todayRes.data.items.find((i) => i.id === m1.id);
    expect(todayM1?.hasImage).toBe(false);
    expect(todayM1?.cleanReady).toBe(true);
    expect(todayM1?.stemText).toBe('用简便方法计算：125 × 88');
    // 无答案极速手录题在今日复习中也应直接返回纯文本 stemText，同时保持 cleanReady=false 不可打印
    const todayM2 = todayRes.data.items.find((i) => i.id === m2.id);
    expect(todayM2?.hasImage).toBe(false);
    expect(todayM2?.cleanReady).toBe(false);
    expect(todayM2?.stemText).toBe('一个等腰三角形顶角 50 度，底角是多少度？');
    const todayReal = todayRes.data.items.find((i) => i.id === realMistake.id);
    expect(todayReal?.hasImage).toBe(true);
    expect(todayReal?.cleanReady).toBe(false);
    expect(todayReal?.stemText).toBeNull();

    // 8. GET /api/math/mistakes/:id 透出 hasImage
    const detailQuick = await authedJson<{
      id: string;
      hasImage: boolean;
      question: { hasImage: boolean; cleanStemText: string | null; cleanAnswerText: string | null };
    }>(ownerSession, 'GET', `/api/math/mistakes/${m1.id}`);
    expect(detailQuick.status).toBe(200);
    expect(detailQuick.data.hasImage).toBe(false);
    expect(detailQuick.data.question.hasImage).toBe(false);
    expect(detailQuick.data.question.cleanStemText).toBe(
      '用简便方法计算：125 × 88',
    );
    expect(detailQuick.data.question.cleanAnswerText).toBe(
      '125 × 8 × 11 = 1000 × 11 = 11000',
    );

    const detailReal = await authedJson<{
      id: string;
      hasImage: boolean;
      question: { hasImage: boolean };
    }>(ownerSession, 'GET', `/api/math/mistakes/${realMistake.id}`);
    expect(detailReal.status).toBe(200);
    expect(detailReal.data.hasImage).toBe(true);
    expect(detailReal.data.question.hasImage).toBe(true);

    // 9. 验证审阅日志 ReviewAudit 已记录 quick_manual_entry
    const audits = await env.db.reviewAudit.findMany({
      where: { questionId: m1.questionId },
    });
    expect(audits).toHaveLength(1);
    expect(audits[0]?.eventType).toBe('quick_manual_entry');
    expect(audits[0]?.oldDecision).toBe('pending');
    expect(audits[0]?.newDecision).toBe('confirmed_wrong');
    expect(audits[0]?.notes).toBe('把 88 拆成 8 × 11');

    // 10. 回归校验：存在同名普通拍照卷「快速手录错题本」时绝不误命中，且删除 手录#1 后新题号递增为 手录#3 不撞号
    const sameTitlePhotoPaper = await env.db.paper.create({
      data: {
        childId: child.id,
        clientKey: randomUUID(),
        title: '快速手录错题本',
        correctionMode: 'mixed',
        status: 'completed',
      },
    });
    await env.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT set_config('app.parent_id', ${dad.id}, true)`;
      await tx.question.delete({ where: { id: m1.questionId } });
    });
    const q3Res = await authedJson<{
      ok: boolean;
      mistake: { paperId: string; questionNo: string };
    }>(ownerSession, 'POST', '/api/math/mistakes/quick', {
      childId: child.id,
      stemText: '一辆汽车每小时行驶 75 千米，4 小时行驶多少千米？',
      unitId: 'g4u-u4',
    });
    expect(q3Res.status).toBe(200);
    expect(q3Res.data.mistake.paperId).toBe(m1.paperId);
    expect(q3Res.data.mistake.paperId).not.toBe(sameTitlePhotoPaper.id);
    expect(q3Res.data.mistake.questionNo).toBe('手录#3');
  });
});
