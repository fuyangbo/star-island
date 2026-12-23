import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import argon2 from 'argon2';
import { buildApp } from '../apps/api/src/app';
import { prismaStore } from '../apps/api/src/auth/store';
import {
  rowToPortalCloudState,
  toPrismaData,
} from '../apps/api/src/modules/portal';
import {
  extractG4MathUnitIds,
  G4_MATH_UNIT_RULES,
  matchesG4MathUnit,
} from '../apps/api/src/modules/reviews';
import {
  createEmptyPortalState,
  mergePortalStates,
  normalizePortalCloudState,
  portalCloudStateSchema,
  type PortalChineseMockExam,
  type PortalCloudState,
} from '../apps/api/src/portal/merge';
import {
  DIRTY_SYNC_KEY,
  shouldMergeLocalPortalState,
} from '../apps/portal/src/utils/authClient';
import { fetchMathSummary } from '../apps/portal/src/utils/crossSubjectApi';
import {
  applyPortalCloudState,
  claimAlpacaBadgeReward,
  createDefaultState,
  exportStateJson,
  importStateJson,
  recordCharAnnotationSession,
  recordChineseMockExam,
  recordGardenClozeSession,
  recordGuidedSessionComplete,
  recordMistakeSprintClear,
  recordReciteDictationResult,
  recordSpeedSprintResult,
  setChildFocusMode,
  toPortalCloudState,
} from '../apps/portal/src/store/progressStore';
import { testDatabase } from './support/database';

const origin = 'http://127.0.0.1:5186';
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
  await env.db.englishAuditEvent.deleteMany();
  await env.db.englishQuestionReview.deleteMany();
  await env.db.englishQuizAttempt.deleteMany();
  await env.db.englishGameCompletion.deleteMany();
  await env.db.englishLessonCompletion.deleteMany();
  await env.db.englishCompletion.deleteMany();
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

let loginClientCounter = 1;

async function loginAs(email: string, rawPassword: string) {
  const ipOctet = (loginClientCounter++ % 200) + 10;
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
  payload?: string | Record<string, unknown> | Buffer,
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
    headers: res.headers,
    data: res.json() as T,
  };
}

async function inviteParentIntoFamily(
  ownerSession: { cookie: string; csrfToken: string },
  familyId: string,
  email: string,
  nickname: string,
  rawPassword: string,
) {
  const invRes = await authedJson<{ token: string }>(
    ownerSession,
    'POST',
    `/api/families/${familyId}/invites`,
    {},
  );
  expect(invRes.status).toBe(201);

  const acceptRes = await app.inject({
    method: 'POST',
    url: '/api/invites/accept',
    headers: { origin },
    payload: {
      token: invRes.data.token,
      email,
      nickname,
      password: rawPassword,
    },
  });
  expect(acceptRes.statusCode).toBe(200);
  const body = acceptRes.json() as { csrfToken: string };
  return {
    cookie: cookiePair(acceptRes),
    csrfToken: body.csrfToken,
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

describe('portal cloud state sync (/api/portal/*)', () => {
  it('test_put_persists_explicit_unfavorite_and_grade_change_and_rejects_stale_revision_409', async () => {
    const { user: dad, family } = await seedUserWithFamily(
      'dad-portal@test.local',
      '爸爸',
      '小米家',
      ownerPassword,
    );
    const child = await env.db.child.create({
      data: {
        parentId: dad.id,
        familyId: family.id,
        nickname: '小米',
        grade: 4,
      },
    });
    const session = await loginAs('dad-portal@test.local', ownerPassword);

    // Initial GET when no portal_states row exists returns clamped empty state, revision 0, updatedAt null
    const initial = await authedJson<{
      state: PortalCloudState;
      revision: number;
      updatedAt: string | null;
    }>(session, 'GET', `/api/portal/children/${child.id}/state`);
    expect(initial.status).toBe(200);
    expect(initial.data.revision).toBe(0);
    expect(initial.data.updatedAt).toBeNull();
    expect(initial.data.state).toEqual(createEmptyPortalState(4));

    // Grade clamping check for grade 2 -> 4 and grade 8 -> 6
    const lowGradeChild = await env.db.child.create({
      data: {
        parentId: dad.id,
        familyId: family.id,
        nickname: '弟弟',
        grade: 2,
      },
    });
    const highGradeChild = await env.db.child.create({
      data: {
        parentId: dad.id,
        familyId: family.id,
        nickname: '姐姐',
        grade: 8,
      },
    });
    const lowRes = await authedJson<{ state: PortalCloudState }>(
      session,
      'GET',
      `/api/portal/children/${lowGradeChild.id}/state`,
    );
    const highRes = await authedJson<{ state: PortalCloudState }>(
      session,
      'GET',
      `/api/portal/children/${highGradeChild.id}/state`,
    );
    expect(lowRes.data.state.currentGrade).toBe(4);
    expect(highRes.data.state.currentGrade).toBe(6);

    // Write 2 favorite sentences and 1 story note with baseRevision 0
    const firstState: PortalCloudState = {
      currentGrade: 4,
      totalStars: 6,
      teacherRoundsCompleted: 1,
      completedLevels: {},
      chinese: {
        completedStoryIds: ['walking-tree'],
        storyNotes: { 'walking-tree': '小鹿把树枝带给小鸟乘凉' },
        favoriteSentences: ['春天的校园', '雨中奔跑'],
        readingDates: ['2026-12-01'],
      },
      dailyPlayDates: ['2026-12-01'],
      preferences: { soundEnabled: true, eyeCareMode: false },
    };

    const put1 = await authedJson<{
      state: PortalCloudState;
      revision: number;
      updatedAt: string;
    }>(session, 'PUT', `/api/portal/children/${child.id}/state`, {
      baseRevision: 0,
      state: firstState,
    });
    expect(put1.status).toBe(200);
    expect(put1.data.revision).toBe(1);
    expect(typeof put1.data.updatedAt).toBe('string');
    expect(put1.data.state.chinese.favoriteSentences).toEqual([
      '春天的校园',
      '雨中奔跑',
    ]);

    // Explicitly unfavorite 1 sentence, clear the note, and change grade to 5 with baseRevision 1
    const secondState: PortalCloudState = {
      ...firstState,
      currentGrade: 5,
      chinese: {
        ...firstState.chinese,
        storyNotes: {},
        favoriteSentences: ['春天的校园'],
      },
      preferences: { soundEnabled: false, eyeCareMode: true },
    };

    const put2 = await authedJson<{
      state: PortalCloudState;
      revision: number;
      updatedAt: string;
    }>(session, 'PUT', `/api/portal/children/${child.id}/state`, {
      baseRevision: 1,
      state: secondState,
    });
    expect(put2.status).toBe(200);
    expect(put2.data.revision).toBe(2);
    expect(put2.data.state.currentGrade).toBe(5);
    expect(put2.data.state.chinese.favoriteSentences).toEqual(['春天的校园']);
    expect(put2.data.state.chinese.storyNotes).toEqual({});
    expect(put2.data.state.preferences).toEqual({
      soundEnabled: false,
      eyeCareMode: true,
    });

    // GET confirms only 1 favorite remains and grade is 5
    const afterPut2 = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'GET', `/api/portal/children/${child.id}/state`);
    expect(afterPut2.status).toBe(200);
    expect(afterPut2.data.revision).toBe(2);
    expect(afterPut2.data.state.currentGrade).toBe(5);
    expect(afterPut2.data.state.chinese.favoriteSentences).toEqual([
      '春天的校园',
    ]);

    // Stale baseRevision (1 instead of 2) returns 409 directly with { message, state, revision }
    const stalePut = await authedJson<{
      message: string;
      state: PortalCloudState;
      revision: number;
    }>(session, 'PUT', `/api/portal/children/${child.id}/state`, {
      baseRevision: 1,
      state: { ...secondState, currentGrade: 6 },
    });
    expect(stalePut.status).toBe(409);
    expect(stalePut.data.message).toBe('云端进度已更新，请合并后重试');
    expect(stalePut.data.revision).toBe(2);
    expect(stalePut.data.state.currentGrade).toBe(5);
    expect(stalePut.data.state.chinese.favoriteSentences).toEqual([
      '春天的校园',
    ]);
  });

  it('test_merge_unions_levels_notes_favorites_and_never_drops_stars', async () => {
    const { user: dad, family } = await seedUserWithFamily(
      'dad-merge@test.local',
      '爸爸',
      '小米家',
      ownerPassword,
    );
    const child = await env.db.child.create({
      data: {
        parentId: dad.id,
        familyId: family.id,
        nickname: '小米',
        grade: 4,
      },
    });
    const session = await loginAs('dad-merge@test.local', ownerPassword);

    // Seed cloud state
    const cloudInitial: PortalCloudState = {
      currentGrade: 4,
      totalStars: 9,
      teacherRoundsCompleted: 1,
      completedLevels: {
        'bal-1': {
          completedAt: '2026-12-01',
          attempts: 1,
          starsEarned: 3,
        },
      },
      chinese: {
        completedStoryIds: ['walking-tree'],
        storyNotes: {
          'walking-tree': '笔记A',
          'story-2': '保留云端笔记',
        },
        favoriteSentences: ['春天的校园'],
        readingDates: ['2026-12-01'],
      },
      dailyPlayDates: ['2026-12-01'],
      preferences: { soundEnabled: true, eyeCareMode: false },
    };

    const seedPut = await authedJson<{ revision: number }>(
      session,
      'PUT',
      `/api/portal/children/${child.id}/state`,
      { baseRevision: 0, state: cloudInitial },
    );
    expect(seedPut.status).toBe(200);

    // Merge incoming state with overlapping bal-1 (lower stars, later date, higher attempts),
    // new pot-1, updated note for walking-tree, whitespace-only note for story-2, new favorite & dates,
    // and artificially low totalStars
    const incoming: PortalCloudState = {
      currentGrade: 5,
      totalStars: 5,
      teacherRoundsCompleted: 2,
      completedLevels: {
        'bal-1': {
          completedAt: '2026-12-03',
          attempts: 3,
          starsEarned: 2,
        },
        'pot-1': {
          completedAt: '2026-12-02',
          attempts: 1,
          starsEarned: 3,
        },
      },
      chinese: {
        completedStoryIds: ['walking-tree', 'story-2'],
        storyNotes: {
          'walking-tree': '笔记B',
          'story-2': '   ',
        },
        favoriteSentences: ['雨中奔跑', '春天的校园'],
        readingDates: ['2026-12-03', '2026-12-01'],
      },
      dailyPlayDates: ['2026-12-03', '2026-12-02'],
      preferences: { soundEnabled: false, eyeCareMode: true },
    };

    const mergeRes = await authedJson<{
      state: PortalCloudState;
      revision: number;
      updatedAt: string;
    }>(session, 'POST', `/api/portal/children/${child.id}/merge`, {
      state: incoming,
    });
    expect(mergeRes.status).toBe(200);
    expect(mergeRes.data.revision).toBe(2);
    expect(typeof mergeRes.data.updatedAt).toBe('string');

    const merged = mergeRes.data.state;
    expect(merged.completedLevels['bal-1']).toEqual({
      completedAt: '2026-12-01',
      attempts: 3,
      starsEarned: 3,
    });
    expect(merged.completedLevels['pot-1']).toEqual({
      completedAt: '2026-12-02',
      attempts: 1,
      starsEarned: 3,
    });
    expect(merged.chinese.completedStoryIds).toEqual([
      'walking-tree',
      'story-2',
    ]);
    expect(merged.chinese.storyNotes).toEqual({
      'walking-tree': '笔记B',
      'story-2': '保留云端笔记',
    });
    expect(merged.chinese.favoriteSentences).toEqual([
      '春天的校园',
      '雨中奔跑',
    ]);
    expect(merged.chinese.readingDates).toEqual(['2026-12-01', '2026-12-03']);
    expect(merged.dailyPlayDates).toEqual([
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
    ]);
    expect(merged.teacherRoundsCompleted).toBe(2);
    // Floor = (3 + 3) + 2*3 + 2*3 = 18
    expect(merged.totalStars).toBe(18);
    expect(merged.currentGrade).toBe(5);
    expect(merged.preferences).toEqual({
      soundEnabled: false,
      eyeCareMode: true,
    });

    // Pure mergePortalStates preserves higher cloud/incoming stars above floor
    const higherStarsMerged = mergePortalStates(
      { ...cloudInitial, totalStars: 30 },
      incoming,
    );
    expect(higherStarsMerged.totalStars).toBe(30);
  });

  it('enforces auth, family membership, and payload validation', async () => {
    const { user: dad, family } = await seedUserWithFamily(
      'dad-auth@test.local',
      '爸爸',
      '小米家',
      ownerPassword,
    );
    await seedUserWithFamily(
      'outsider@test.local',
      '外人',
      '别家',
      outsiderPassword,
    );
    const child = await env.db.child.create({
      data: {
        parentId: dad.id,
        familyId: family.id,
        nickname: '小米',
        grade: 4,
      },
    });

    const ownerSession = await loginAs('dad-auth@test.local', ownerPassword);
    const momSession = await inviteParentIntoFamily(
      ownerSession,
      family.id,
      'mom-auth@test.local',
      '妈妈',
      momPassword,
    );
    const outsiderSession = await loginAs(
      'outsider@test.local',
      outsiderPassword,
    );

    // Unauthenticated -> 401
    const unauthGet = await app.inject({
      method: 'GET',
      url: `/api/portal/children/${child.id}/state`,
    });
    expect(unauthGet.statusCode).toBe(401);

    const unauthPut = await app.inject({
      method: 'PUT',
      url: `/api/portal/children/${child.id}/state`,
      headers: { origin },
      payload: { baseRevision: 0, state: createEmptyPortalState(4) },
    });
    expect(unauthPut.statusCode).toBe(401);

    const unauthMerge = await app.inject({
      method: 'POST',
      url: `/api/portal/children/${child.id}/merge`,
      headers: { origin },
      payload: { state: createEmptyPortalState(4) },
    });
    expect(unauthMerge.statusCode).toBe(401);

    // Cross-family outsider -> 403
    const outGet = await authedJson(
      outsiderSession,
      'GET',
      `/api/portal/children/${child.id}/state`,
    );
    expect(outGet.status).toBe(403);

    const outPut = await authedJson(
      outsiderSession,
      'PUT',
      `/api/portal/children/${child.id}/state`,
      { baseRevision: 0, state: createEmptyPortalState(4) },
    );
    expect(outPut.status).toBe(403);

    const outMerge = await authedJson(
      outsiderSession,
      'POST',
      `/api/portal/children/${child.id}/merge`,
      { state: createEmptyPortalState(4) },
    );
    expect(outMerge.status).toBe(403);

    // Invited parent (non-owner member) CAN sync and merge
    const momMerge = await authedJson<{ revision: number }>(
      momSession,
      'POST',
      `/api/portal/children/${child.id}/merge`,
      {
        state: {
          ...createEmptyPortalState(4),
          teacherRoundsCompleted: 1,
          totalStars: 3,
        },
      },
    );
    expect(momMerge.status).toBe(200);
    expect(momMerge.data.revision).toBe(1);

    // Invalid state payload rejected with 400
    const badGrade = await authedJson(
      ownerSession,
      'PUT',
      `/api/portal/children/${child.id}/state`,
      {
        baseRevision: 1,
        state: { ...createEmptyPortalState(4), currentGrade: 3 },
      },
    );
    expect(badGrade.status).toBe(400);

    const badNoteSize = await authedJson(
      ownerSession,
      'POST',
      `/api/portal/children/${child.id}/merge`,
      {
        state: {
          ...createEmptyPortalState(4),
          chinese: {
            completedStoryIds: [],
            storyNotes: { s1: 'x'.repeat(1001) },
            favoriteSentences: [],
            readingDates: [],
          },
        },
      },
    );
    expect(badNoteSize.status).toBe(400);

    // Raw JSON with __proto__ / constructor / prototype keys rejected with 400
    for (const dangerousKey of ['__proto__', 'constructor', 'prototype']) {
      const dangerousNoteRes = await app.inject({
        method: 'PUT',
        url: `/api/portal/children/${child.id}/state`,
        headers: {
          cookie: ownerSession.cookie,
          origin,
          'x-csrf-token': ownerSession.csrfToken,
          'content-type': 'application/json',
        },
        payload: JSON.stringify({
          baseRevision: 1,
          state: {
            ...createEmptyPortalState(4),
            chinese: {
              completedStoryIds: [],
              storyNotes: JSON.parse(`{"${dangerousKey}":"bad"}`),
              favoriteSentences: [],
              readingDates: [],
            },
          },
        }),
      });
      expect(dangerousNoteRes.statusCode).toBe(400);

      const dangerousLevelRes = await app.inject({
        method: 'PUT',
        url: `/api/portal/children/${child.id}/state`,
        headers: {
          cookie: ownerSession.cookie,
          origin,
          'x-csrf-token': ownerSession.csrfToken,
          'content-type': 'application/json',
        },
        payload: JSON.stringify({
          baseRevision: 1,
          state: {
            ...createEmptyPortalState(4),
            completedLevels: JSON.parse(
              `{"${dangerousKey}":{"completedAt":"2026-12-01","attempts":1,"starsEarned":3}}`,
            ),
          },
        }),
      });
      expect(dangerousLevelRes.statusCode).toBe(400);
    }

    // Object.prototype property names like toString / valueOf / hasOwnProperty must work safely
    const protoCloud = {
      ...createEmptyPortalState(4),
      totalStars: 2,
      completedLevels: {
        toString: {
          completedAt: '2026-12-01',
          attempts: 1,
          starsEarned: 2,
        },
      },
      chinese: {
        completedStoryIds: [],
        storyNotes: {
          valueOf: '云端原型同名笔记',
        },
        favoriteSentences: [],
        readingDates: [],
      },
    };
    const protoIncoming = {
      ...createEmptyPortalState(4),
      totalStars: 3,
      completedLevels: {
        hasOwnProperty: {
          completedAt: '2026-12-02',
          attempts: 2,
          starsEarned: 3,
        },
      },
      chinese: {
        completedStoryIds: [],
        storyNotes: {
          toString: '客户端原型同名笔记',
        },
        favoriteSentences: [],
        readingDates: [],
      },
    };

    const pureProtoMerged = mergePortalStates(protoCloud, protoIncoming);
    expect(pureProtoMerged.totalStars).toBe(5);
    expect(Object.hasOwn(pureProtoMerged.completedLevels, 'toString')).toBe(
      true,
    );
    expect(
      Object.hasOwn(pureProtoMerged.completedLevels, 'hasOwnProperty'),
    ).toBe(true);
    expect(pureProtoMerged.chinese.storyNotes).toEqual({
      valueOf: '云端原型同名笔记',
      toString: '客户端原型同名笔记',
    });

    const protoPut = await authedJson<{ revision: number }>(
      ownerSession,
      'PUT',
      `/api/portal/children/${child.id}/state`,
      { baseRevision: 1, state: protoCloud },
    );
    expect(protoPut.status).toBe(200);

    const protoMerge = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(ownerSession, 'POST', `/api/portal/children/${child.id}/merge`, {
      state: protoIncoming,
    });
    expect(protoMerge.status).toBe(200);
    expect(protoMerge.data.state.totalStars).toBe(5);
    expect(protoMerge.data.state.completedLevels['toString']).toEqual({
      completedAt: '2026-12-01',
      attempts: 1,
      starsEarned: 2,
    });
    expect(protoMerge.data.state.completedLevels['hasOwnProperty']).toEqual({
      completedAt: '2026-12-02',
      attempts: 2,
      starsEarned: 3,
    });
    expect(protoMerge.data.state.chinese.storyNotes).toEqual({
      valueOf: '云端原型同名笔记',
      toString: '客户端原型同名笔记',
    });

    // Even if raw DB JSONB somehow contains unsafe prototype keys, rowToPortalCloudState filters them safely
    await env.db.$executeRawUnsafe(
      `UPDATE portal_states
       SET completed_levels = completed_levels || '{"constructor":{"completedAt":"2026-12-03","attempts":1,"starsEarned":1},"prototype":{"completedAt":"2026-12-03","attempts":1,"starsEarned":1},"__proto__":{"completedAt":"2026-12-03","attempts":1,"starsEarned":1}}'::jsonb,
           chinese_state = jsonb_set(
             chinese_state,
             '{storyNotes}',
             (chinese_state->'storyNotes') || '{"constructor":"bad","prototype":"bad","__proto__":"bad"}'::jsonb
           )
       WHERE child_id = $1::uuid`,
      child.id,
    );

    const sanitizedGet = await authedJson<{
      state: PortalCloudState;
    }>(ownerSession, 'GET', `/api/portal/children/${child.id}/state`);
    expect(sanitizedGet.status).toBe(200);
    expect(
      Object.hasOwn(sanitizedGet.data.state.completedLevels, 'constructor'),
    ).toBe(false);
    expect(
      Object.hasOwn(sanitizedGet.data.state.completedLevels, 'prototype'),
    ).toBe(false);
    expect(
      Object.hasOwn(sanitizedGet.data.state.completedLevels, '__proto__'),
    ).toBe(false);
    expect(
      Object.hasOwn(sanitizedGet.data.state.completedLevels, 'toString'),
    ).toBe(true);
    expect(
      Object.hasOwn(sanitizedGet.data.state.chinese.storyNotes, 'constructor'),
    ).toBe(false);
    expect(
      Object.hasOwn(sanitizedGet.data.state.chinese.storyNotes, 'prototype'),
    ).toBe(false);
    expect(
      Object.hasOwn(sanitizedGet.data.state.chinese.storyNotes, '__proto__'),
    ).toBe(false);
    expect(sanitizedGet.data.state.chinese.storyNotes).toEqual({
      valueOf: '云端原型同名笔记',
      toString: '客户端原型同名笔记',
    });
  });

  it('test_clean_boot_reads_cloud_without_rollback_and_dirty_boot_merges_offline_progress', async () => {
    const { user: dad, family } = await seedUserWithFamily(
      'dad-boot@test.local',
      '爸爸',
      '小米家',
      ownerPassword,
    );
    const child = await env.db.child.create({
      data: {
        parentId: dad.id,
        familyId: family.id,
        nickname: '小米',
        grade: 4,
      },
    });
    const session = await loginAs('dad-boot@test.local', ownerPassword);

    // Device A initially synced 2 favorites, 1 note, and grade 4 (revision 1)
    const deviceAStaleLocal: PortalCloudState = {
      currentGrade: 4,
      totalStars: 5,
      teacherRoundsCompleted: 1,
      completedLevels: {
        'bal-1': {
          completedAt: '2026-12-04',
          attempts: 1,
          starsEarned: 2,
        },
      },
      chinese: {
        completedStoryIds: ['walking-tree'],
        storyNotes: { 'walking-tree': '旧笔记' },
        favoriteSentences: ['春天的校园', '雨中奔跑'],
        readingDates: ['2026-12-04'],
      },
      dailyPlayDates: ['2026-12-04'],
      preferences: { soundEnabled: true, eyeCareMode: false },
    };
    const put1 = await authedJson<{ revision: number }>(
      session,
      'PUT',
      `/api/portal/children/${child.id}/state`,
      { baseRevision: 0, state: deviceAStaleLocal },
    );
    expect(put1.status).toBe(200);
    expect(put1.data.revision).toBe(1);

    // Device B explicitly deleted 1 favorite, cleared story note, and switched to grade 5 (revision 2)
    const deviceBUpdated: PortalCloudState = {
      ...deviceAStaleLocal,
      currentGrade: 5,
      chinese: {
        ...deviceAStaleLocal.chinese,
        storyNotes: {},
        favoriteSentences: ['春天的校园'],
      },
    };
    const put2 = await authedJson<{ revision: number }>(
      session,
      'PUT',
      `/api/portal/children/${child.id}/state`,
      { baseRevision: 1, state: deviceBUpdated },
    );
    expect(put2.status).toBe(200);
    expect(put2.data.revision).toBe(2);

    const cached = {
      userId: dad.id,
      nickname: '爸爸',
      activeChildId: child.id,
      childName: '小米',
    };
    const createMemoryStore = (init: Record<string, string> = {}) => {
      const m = new Map(Object.entries(init));
      return {
        getItem: (k: string) => m.get(k) ?? null,
        setItem: (k: string, v: string) => {
          m.set(k, v);
        },
        removeItem: (k: string) => {
          m.delete(k);
        },
      };
    };

    // Clean boot on Device A must choose GET /state instead of POST /merge, preventing removed favorite/note rollback
    const cleanStore = createMemoryStore();
    expect(
      shouldMergeLocalPortalState(cached, dad.id, child.id, cleanStore),
    ).toBe(false);

    const cleanRead = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'GET', `/api/portal/children/${child.id}/state`);
    expect(cleanRead.status).toBe(200);
    expect(cleanRead.data.revision).toBe(2);
    expect(cleanRead.data.state.currentGrade).toBe(5);
    expect(cleanRead.data.state.chinese.favoriteSentences).toEqual([
      '春天的校园',
    ]);
    expect(cleanRead.data.state.chinese.storyNotes).toEqual({});

    // Offline mutation on Device A sets DIRTY_SYNC_KEY='1' -> next boot runs POST /merge and preserves both sides
    const dirtyStore = createMemoryStore({ [DIRTY_SYNC_KEY]: '1' });
    expect(
      shouldMergeLocalPortalState(cached, dad.id, child.id, dirtyStore),
    ).toBe(true);

    const offlineProgress: PortalCloudState = {
      ...deviceAStaleLocal,
      totalStars: 8,
      completedLevels: {
        ...deviceAStaleLocal.completedLevels,
        'pot-1': {
          completedAt: '2026-12-05',
          attempts: 1,
          starsEarned: 3,
        },
      },
      dailyPlayDates: ['2026-12-04', '2026-12-05'],
    };
    const dirtyMerge = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'POST', `/api/portal/children/${child.id}/merge`, {
      state: offlineProgress,
    });
    expect(dirtyMerge.status).toBe(200);
    expect(dirtyMerge.data.revision).toBe(3);
    expect(dirtyMerge.data.state.completedLevels['pot-1']).toEqual({
      completedAt: '2026-12-05',
      attempts: 1,
      starsEarned: 3,
    });
    expect(dirtyMerge.data.state.totalStars).toBeGreaterThanOrEqual(8);
  });

  it('test_sentenceImitations_survive_GET_state_and_POST_merge_roundtrip', async () => {
    const { user: dad, family } = await seedUserWithFamily(
      'dad-imitations@test.local',
      '爸爸',
      '仿写之家',
      ownerPassword,
    );
    const child = await env.db.child.create({
      data: {
        parentId: dad.id,
        familyId: family.id,
        nickname: '小米',
        grade: 4,
      },
    });
    const session = await loginAs('dad-imitations@test.local', ownerPassword);

    const initialState: PortalCloudState = {
      currentGrade: 4,
      totalStars: 4,
      teacherRoundsCompleted: 0,
      completedLevels: {},
      chinese: {
        completedStoryIds: ['walking-tree'],
        storyNotes: { 'walking-tree': '很有想象力' },
        favoriteSentences: ['春天的校园'],
        readingDates: ['2026-12-08'],
        sentenceImitations: {
          春天的校园: '春风吹过操场，柳树抽出嫩绿的细芽。',
        },
      },
      dailyPlayDates: ['2026-12-08'],
      preferences: { soundEnabled: true, eyeCareMode: false },
    };

    const putRes = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'PUT', `/api/portal/children/${child.id}/state`, {
      baseRevision: 0,
      state: initialState,
    });
    expect(putRes.status).toBe(200);
    expect(putRes.data.state.chinese.sentenceImitations).toEqual({
      春天的校园: '春风吹过操场，柳树抽出嫩绿的细芽。',
    });

    const getRes = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'GET', `/api/portal/children/${child.id}/state`);
    expect(getRes.status).toBe(200);
    expect(getRes.data.state.chinese.sentenceImitations).toEqual({
      春天的校园: '春风吹过操场，柳树抽出嫩绿的细芽。',
    });

    // POST /merge without the cloud imitation must preserve existing cloud imitation AND merge new one
    const mergeRes = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'POST', `/api/portal/children/${child.id}/merge`, {
      state: {
        ...initialState,
        chinese: {
          ...initialState.chinese,
          sentenceImitations: {
            雨中奔跑: '细雨打在伞面上，像奏响一首轻快的歌。',
          },
        },
      },
    });
    expect(mergeRes.status).toBe(200);
    expect(mergeRes.data.state.chinese.sentenceImitations).toEqual({
      春天的校园: '春风吹过操场，柳树抽出嫩绿的细芽。',
      雨中奔跑: '细雨打在伞面上，像奏响一首轻快的歌。',
    });

    const afterMergeGet = await authedJson<{ state: PortalCloudState }>(
      session,
      'GET',
      `/api/portal/children/${child.id}/state`,
    );
    expect(afterMergeGet.status).toBe(200);
    expect(afterMergeGet.data.state.chinese.sentenceImitations).toEqual({
      春天的校园: '春风吹过操场，柳树抽出嫩绿的细芽。',
      雨中奔跑: '细雨打在伞面上，像奏响一首轻快的歌。',
    });

    // v5: chinese.reciteProgress roundtrip (PUT -> GET -> POST /merge union -> GET)
    const recitePut = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'PUT', `/api/portal/children/${child.id}/state`, {
      baseRevision: mergeRes.data.revision,
      state: {
        ...afterMergeGet.data.state,
        chinese: {
          ...afterMergeGet.data.state.chinese,
          reciteProgress: {
            'walking-tree': {
              mastered: [0, 2],
              total: 4,
              updatedAt: '2026-12-09',
            },
          },
        },
      },
    });
    expect(recitePut.status).toBe(200);
    expect(recitePut.data.state.chinese.reciteProgress).toEqual({
      'walking-tree': { mastered: [0, 2], total: 4, updatedAt: '2026-12-09' },
    });

    const reciteMerge = await authedJson<{ state: PortalCloudState }>(
      session,
      'POST',
      `/api/portal/children/${child.id}/merge`,
      {
        state: {
          ...recitePut.data.state,
          completedLevels: {
            'bal-1': { completedAt: '2026-12-09', attempts: 1, starsEarned: 3 },
          },
          totalStars: 7,
          chinese: {
            ...recitePut.data.state.chinese,
            reciteProgress: {
              'walking-tree': {
                mastered: [1, 2],
                total: 4,
                updatedAt: '2026-12-09',
              },
            },
          },
        },
      },
    );
    expect(reciteMerge.status).toBe(200);
    expect(reciteMerge.data.state.chinese.reciteProgress).toEqual({
      'walking-tree': {
        mastered: [0, 1, 2],
        total: 4,
        updatedAt: '2026-12-09',
      },
    });

    // v5: Unified stars ledger across portal (math + chinese) + english + mathReview
    await env.db.englishCompletion.create({
      data: {
        familyId: family.id,
        childId: child.id,
        date: '2026-12-09',
        kind: 'listen',
        expressions: '',
      },
    });
    await env.db.englishGameCompletion.create({
      data: {
        familyId: family.id,
        childId: child.id,
        date: '2026-12-09',
        gameId: 'listen-word',
        bookId: 'l1-1',
        level: 'easy',
      },
    });
    await env.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.parent_id', ${dad.id}, true)`;
      const paper = await tx.paper.create({
        data: {
          childId: child.id,
          title: '四年级单元测',
        },
      });
      const page = await tx.paperPage.create({
        data: {
          paperId: paper.id,
          pageNo: 1,
          originalFilePath: 'test/page-1.jpg',
          checksumSha256: 'a'.repeat(64),
          pixelWidth: 800,
          pixelHeight: 1000,
        },
      });
      const question = await tx.question.create({
        data: {
          paperId: paper.id,
          pageId: page.id,
          questionNo: '1',
          questionKey: 'p0-q1',
          boundingBox: { x: 0, y: 0, width: 100, height: 100 },
          stemText: '12 + 18 = ?',
          reviewDecision: 'confirmed_wrong',
          confirmedBy: dad.id,
          confirmedAt: new Date(),
        },
      });
      const mistake = await tx.mistake.create({
        data: {
          questionId: question.id,
          masteryState: 'reviewing',
        },
      });
      await tx.reviewEvent.create({
        data: {
          mistakeId: mistake.id,
          outcome: 'independent_correct',
          checkedBy: dad.id,
          idempotencyKey: 'test-stars-rev-1',
        },
      });
    });

    const starsRes = await authedJson<{
      childId: string;
      total: number;
      bySubject: {
        math: number;
        chinese: number;
        english: number;
        mathReview: number;
      };
    }>(session, 'GET', `/api/portal/children/${child.id}/stars`);
    expect(starsRes.status).toBe(200);
    expect(starsRes.data).toEqual({
      childId: child.id,
      total: 32,
      bySubject: {
        math: 3,
        chinese: 4,
        english: 20,
        mathReview: 5,
      },
    });

    const starsAliasRes = await authedJson<{ total: number }>(
      session,
      'GET',
      `/api/portal/stars?childId=${child.id}`,
    );
    expect(starsAliasRes.status).toBe(200);
    expect(starsAliasRes.data.total).toBe(32);

    // v5 audit: reciteProgress.rewarded survives PUT/GET/merge even when mastered is cleared
    const rewardedPut = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'PUT', `/api/portal/children/${child.id}/state`, {
      baseRevision: (
        await authedJson<{ revision: number }>(
          session,
          'GET',
          `/api/portal/children/${child.id}/state`,
        )
      ).data.revision,
      state: {
        ...reciteMerge.data.state,
        chinese: {
          ...reciteMerge.data.state.chinese,
          reciteProgress: {
            'walking-tree': {
              mastered: [],
              total: 4,
              updatedAt: '2026-12-09',
              rewarded: true,
            },
          },
        },
      },
    });
    expect(rewardedPut.status).toBe(200);
    expect(
      rewardedPut.data.state.chinese.reciteProgress?.['walking-tree'],
    ).toEqual({
      mastered: [],
      total: 4,
      updatedAt: '2026-12-09',
      rewarded: true,
    });

    // v5 audit: /stars endpoints enforce 401 unauthenticated & 403 cross-family isolation
    const unauthStars = await app.inject({
      method: 'GET',
      url: `/api/portal/children/${child.id}/stars`,
    });
    expect(unauthStars.statusCode).toBe(401);

    const unauthAliasStars = await app.inject({
      method: 'GET',
      url: `/api/portal/stars?childId=${child.id}`,
    });
    expect(unauthAliasStars.statusCode).toBe(401);

    await seedUserWithFamily(
      'stranger-stars@test.local',
      '其他家长',
      '其他家庭',
      ownerPassword,
    );
    const strangerSession = await loginAs(
      'stranger-stars@test.local',
      ownerPassword,
    );
    const forbiddenStars = await authedJson(
      strangerSession,
      'GET',
      `/api/portal/children/${child.id}/stars`,
    );
    expect(forbiddenStars.status).toBe(403);
    const forbiddenAliasStars = await authedJson(
      strangerSession,
      'GET',
      `/api/portal/stars?childId=${child.id}`,
    );
    expect(forbiddenAliasStars.status).toBe(403);
  });

  it('test_curriculumMistakes_and_dictationWrongWords_survive_PUT_GET_MERGE_roundtrip_and_reject_unsafe_keys', async () => {
    const { user: dad, family } = await seedUserWithFamily(
      'dad-wave1a@test.local',
      '爸爸',
      '错题听写之家',
      ownerPassword,
    );
    const child = await env.db.child.create({
      data: {
        parentId: dad.id,
        familyId: family.id,
        nickname: '小羊驼',
        grade: 4,
      },
    });
    const session = await loginAs('dad-wave1a@test.local', ownerPassword);

    const initialState: PortalCloudState = {
      ...createEmptyPortalState(4),
      curriculumMistakes: {
        'pep-g4u-u1-1': {
          count: 2,
          lastWrongAt: 1734150000000,
          mastered: false,
        },
        'pep-g4u-u2-1': {
          count: 1,
          lastWrongAt: 1734150100000,
          mastered: false,
        },
      },
      chinese: {
        completedStoryIds: ['walking-tree'],
        storyNotes: {},
        favoriteSentences: [],
        readingDates: ['2026-12-14'],
        dictationWrongWords: {
          'walking-tree': ['绿荫', '嫩叶'],
        },
      },
    };

    // PUT /state 持久化并完整返回两个新字段，且不污染 preferences 输出
    const putRes = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'PUT', `/api/portal/children/${child.id}/state`, {
      baseRevision: 0,
      state: initialState,
    });
    expect(putRes.status).toBe(200);
    expect(putRes.data.revision).toBe(1);
    expect(putRes.data.state.preferences).toEqual({
      soundEnabled: true,
      eyeCareMode: false,
    });
    expect(putRes.data.state.curriculumMistakes).toEqual(
      initialState.curriculumMistakes,
    );
    expect(putRes.data.state.chinese.dictationWrongWords).toEqual({
      'walking-tree': ['绿荫', '嫩叶'],
    });

    // GET /state 验证从数据库读出完整保真
    const getRes = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'GET', `/api/portal/children/${child.id}/state`);
    expect(getRes.status).toBe(200);
    expect(getRes.data.state.curriculumMistakes).toEqual(
      initialState.curriculumMistakes,
    );
    expect(getRes.data.state.chinese.dictationWrongWords).toEqual({
      'walking-tree': ['绿荫', '嫩叶'],
    });

    // POST /merge 验证确定性无损合并：
    // - pep-g4u-u1-1 同时间戳下 incoming 已攻克 -> mastered: true，保留 count: 2
    // - pep-g4u-u2-1 保留云端未攻克记录
    // - pep-g4u-u3-2 新增错题合并入库
    // - dictationWrongWords 合并并去重
    const mergeRes = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'POST', `/api/portal/children/${child.id}/merge`, {
      state: {
        ...createEmptyPortalState(4),
        curriculumMistakes: {
          'pep-g4u-u1-1': {
            count: 1,
            lastWrongAt: 1734150000000,
            mastered: true,
          },
          'pep-g4u-u3-2': {
            count: 1,
            lastWrongAt: 1734150200000,
            mastered: false,
          },
        },
        chinese: {
          completedStoryIds: [],
          storyNotes: {},
          favoriteSentences: [],
          readingDates: [],
          dictationWrongWords: {
            'walking-tree': ['嫩叶', '树枝'],
            'g4-pep-tide': ['人声鼎沸', '笼罩'],
          },
        },
      },
    });
    expect(mergeRes.status).toBe(200);
    expect(mergeRes.data.revision).toBe(2);
    expect(mergeRes.data.state.curriculumMistakes).toEqual({
      'pep-g4u-u1-1': {
        count: 2,
        lastWrongAt: 1734150000000,
        mastered: true,
      },
      'pep-g4u-u2-1': {
        count: 1,
        lastWrongAt: 1734150100000,
        mastered: false,
      },
      'pep-g4u-u3-2': {
        count: 1,
        lastWrongAt: 1734150200000,
        mastered: false,
      },
    });
    expect(mergeRes.data.state.chinese.dictationWrongWords).toEqual({
      'walking-tree': ['绿荫', '嫩叶', '树枝'],
      'g4-pep-tide': ['人声鼎沸', '笼罩'],
    });

    // 再次 GET 确认 merge 结果落库
    const afterMergeGet = await authedJson<{ state: PortalCloudState }>(
      session,
      'GET',
      `/api/portal/children/${child.id}/state`,
    );
    expect(afterMergeGet.status).toBe(200);
    expect(afterMergeGet.data.state.curriculumMistakes).toEqual(
      mergeRes.data.state.curriculumMistakes,
    );
    expect(afterMergeGet.data.state.chinese.dictationWrongWords).toEqual(
      mergeRes.data.state.chinese.dictationWrongWords,
    );

    // 拒绝危险键写入
    const badMistakeKeyRes = await app.inject({
      method: 'PUT',
      url: `/api/portal/children/${child.id}/state`,
      headers: {
        cookie: session.cookie,
        origin,
        'x-csrf-token': session.csrfToken,
        'content-type': 'application/json',
      },
      payload: JSON.stringify({
        baseRevision: 2,
        state: {
          ...createEmptyPortalState(4),
          curriculumMistakes: JSON.parse(
            '{"constructor":{"count":1,"lastWrongAt":1000,"mastered":false}}',
          ),
        },
      }),
    });
    expect(badMistakeKeyRes.statusCode).toBe(400);

    const badDictationKeyRes = await app.inject({
      method: 'PUT',
      url: `/api/portal/children/${child.id}/state`,
      headers: {
        cookie: session.cookie,
        origin,
        'x-csrf-token': session.csrfToken,
        'content-type': 'application/json',
      },
      payload: JSON.stringify({
        baseRevision: 2,
        state: {
          ...createEmptyPortalState(4),
          chinese: {
            completedStoryIds: [],
            storyNotes: {},
            favoriteSentences: [],
            readingDates: [],
            dictationWrongWords: JSON.parse('{"prototype":["绿荫"]}'),
          },
        },
      }),
    });
    expect(badDictationKeyRes.statusCode).toBe(400);
  });

  it('test_v9_mentalMath_focusStats_customDictationLists_poetryMasteredIds_roundtrip_merge_and_safety', async () => {
    const { user: dad, family } = await seedUserWithFamily(
      'dad-v9-sync@test.local',
      '爸爸',
      'v9云同步之家',
      ownerPassword,
    );
    const child = await env.db.child.create({
      data: {
        parentId: dad.id,
        familyId: family.id,
        nickname: '小羊驼',
        grade: 4,
      },
    });
    const session = await loginAs('dad-v9-sync@test.local', ownerPassword);

    const initialState: PortalCloudState = {
      ...createEmptyPortalState(4),
      mentalMath: {
        totalRounds: 5,
        bestAccuracy: 90,
        bestStreak: 8,
        bestSeconds: 52,
        daily: {
          '2026-12-13': {
            rounds: 2,
            bestAccuracy: 85,
            bestStreak: 6,
            totalCorrect: 17,
            totalQuestions: 20,
          },
          '2026-12-14': {
            rounds: 3,
            bestAccuracy: 90,
            bestStreak: 8,
            totalCorrect: 27,
            totalQuestions: 30,
          },
        },
      },
      focusStats: {
        totalSessions: 3,
        totalMinutes: 55,
        daily: {
          '2026-12-13': { sessions: 1, minutes: 20 },
          '2026-12-14': { sessions: 2, minutes: 35 },
        },
      },
      chinese: {
        completedStoryIds: ['walking-tree'],
        storyNotes: {},
        favoriteSentences: [],
        readingDates: ['2026-12-14'],
        customDictationLists: [
          {
            id: 'list-shared',
            title: '第一单元云端词单',
            words: ['宽阔', '笼罩', '宽阔'],
            createdAt: '2026-12-13',
          },
          {
            id: 'list-cloud-only',
            title: '云端旧词单',
            words: ['风平浪静'],
            createdAt: '2026-12-12',
          },
        ],
        poetryMasteredIds: ['poem-jingyesi', 'poem-chunxiao'],
      },
    };

    // 1. PUT /state 持久化并校验规范化输出，preferences 不泄露内部槽位
    const putRes = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'PUT', `/api/portal/children/${child.id}/state`, {
      baseRevision: 0,
      state: initialState,
    });
    expect(putRes.status).toBe(200);
    expect(putRes.data.revision).toBe(1);
    expect(putRes.data.state.preferences).toEqual({
      soundEnabled: true,
      eyeCareMode: false,
    });
    expect(putRes.data.state.mentalMath).toEqual(initialState.mentalMath);
    expect(putRes.data.state.focusStats).toEqual(initialState.focusStats);
    expect(putRes.data.state.chinese.customDictationLists).toEqual([
      {
        id: 'list-shared',
        title: '第一单元云端词单',
        words: ['宽阔', '笼罩'],
        createdAt: '2026-12-13',
      },
      {
        id: 'list-cloud-only',
        title: '云端旧词单',
        words: ['风平浪静'],
        createdAt: '2026-12-12',
      },
    ]);
    expect(putRes.data.state.chinese.poetryMasteredIds).toEqual([
      'poem-jingyesi',
      'poem-chunxiao',
    ]);

    // 2. GET /state 验证从数据库读取完整保真
    const getRes = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'GET', `/api/portal/children/${child.id}/state`);
    expect(getRes.status).toBe(200);
    expect(getRes.data.state.mentalMath).toEqual(initialState.mentalMath);
    expect(getRes.data.state.focusStats).toEqual(initialState.focusStats);
    expect(getRes.data.state.chinese.customDictationLists).toEqual(
      putRes.data.state.chinese.customDictationLists,
    );
    expect(getRes.data.state.chinese.poetryMasteredIds).toEqual([
      'poem-jingyesi',
      'poem-chunxiao',
    ]);

    // 3. POST /merge 验证确定性无损合并：
    // - mentalMath: 12-14 同日取 max，保留 12-13、新增 12-15，totalRounds 取 max(a,b,sumDaily)，bestSeconds 取正数最小值 45
    // - focusStats: 12-14 同日 sessions/minutes 各自取 max，保留 12-13、新增 12-15，totalSessions/totalMinutes 同步兜底
    // - customDictationLists: 同 id (list-shared) incoming 优先，保留云端 list-cloud-only，新增 list-local-only
    // - poetryMasteredIds: 去重并集
    const mergeRes = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'POST', `/api/portal/children/${child.id}/merge`, {
      state: {
        ...createEmptyPortalState(4),
        mentalMath: {
          totalRounds: 4,
          bestAccuracy: 95,
          bestStreak: 7,
          bestSeconds: 45,
          daily: {
            '2026-12-14': {
              rounds: 4,
              bestAccuracy: 95,
              bestStreak: 7,
              totalCorrect: 38,
              totalQuestions: 40,
            },
            '2026-12-15': {
              rounds: 2,
              bestAccuracy: 100,
              bestStreak: 10,
              totalCorrect: 20,
              totalQuestions: 20,
            },
          },
        },
        focusStats: {
          totalSessions: 2,
          totalMinutes: 40,
          daily: {
            '2026-12-14': { sessions: 3, minutes: 30 },
            '2026-12-15': { sessions: 1, minutes: 25 },
          },
        },
        chinese: {
          completedStoryIds: [],
          storyNotes: {},
          favoriteSentences: [],
          readingDates: [],
          customDictationLists: [
            {
              id: 'list-shared',
              title: '第一单元本地更新版',
              words: ['宽阔', '沸腾', '奇观'],
              createdAt: '2026-12-15',
            },
            {
              id: 'list-local-only',
              title: '第二单元新词单',
              words: ['豌豆', '舒适'],
              createdAt: '2026-12-15',
            },
          ],
          poetryMasteredIds: ['poem-chunxiao', 'poem-dengguanquelou'],
        },
      },
    });
    expect(mergeRes.status).toBe(200);
    expect(mergeRes.data.revision).toBe(2);
    expect(mergeRes.data.state.mentalMath).toEqual({
      totalRounds: 8, // sumDaily = 2 (12-13) + 4 (12-14) + 2 (12-15) = 8 > max(5, 4)
      bestAccuracy: 100,
      bestStreak: 10,
      bestSeconds: 45,
      daily: {
        '2026-12-15': {
          rounds: 2,
          bestAccuracy: 100,
          bestStreak: 10,
          totalCorrect: 20,
          totalQuestions: 20,
        },
        '2026-12-14': {
          rounds: 4,
          bestAccuracy: 95,
          bestStreak: 8,
          totalCorrect: 38,
          totalQuestions: 40,
        },
        '2026-12-13': {
          rounds: 2,
          bestAccuracy: 85,
          bestStreak: 6,
          totalCorrect: 17,
          totalQuestions: 20,
        },
      },
    });
    expect(mergeRes.data.state.focusStats).toEqual({
      totalSessions: 5, // sumDaily = 1 (12-13) + 3 (12-14) + 1 (12-15) = 5 > max(3, 2)
      totalMinutes: 80, // sumDaily = 20 + 35 + 25 = 80 > max(55, 40)
      daily: {
        '2026-12-15': { sessions: 1, minutes: 25 },
        '2026-12-14': { sessions: 3, minutes: 35 },
        '2026-12-13': { sessions: 1, minutes: 20 },
      },
    });
    expect(mergeRes.data.state.chinese.customDictationLists).toEqual([
      {
        id: 'list-shared',
        title: '第一单元本地更新版',
        words: ['宽阔', '沸腾', '奇观'],
        createdAt: '2026-12-15',
      },
      {
        id: 'list-local-only',
        title: '第二单元新词单',
        words: ['豌豆', '舒适'],
        createdAt: '2026-12-15',
      },
      {
        id: 'list-cloud-only',
        title: '云端旧词单',
        words: ['风平浪静'],
        createdAt: '2026-12-12',
      },
    ]);
    expect(mergeRes.data.state.chinese.poetryMasteredIds).toEqual([
      'poem-jingyesi',
      'poem-chunxiao',
      'poem-dengguanquelou',
    ]);

    // 4. 再次 GET 验证 merge 结果完整落库
    const afterMergeGet = await authedJson<{ state: PortalCloudState }>(
      session,
      'GET',
      `/api/portal/children/${child.id}/state`,
    );
    expect(afterMergeGet.status).toBe(200);
    expect(afterMergeGet.data.state.mentalMath).toEqual(
      mergeRes.data.state.mentalMath,
    );
    expect(afterMergeGet.data.state.focusStats).toEqual(
      mergeRes.data.state.focusStats,
    );
    expect(afterMergeGet.data.state.chinese.customDictationLists).toEqual(
      mergeRes.data.state.chinese.customDictationLists,
    );
    expect(afterMergeGet.data.state.chinese.poetryMasteredIds).toEqual(
      mergeRes.data.state.chinese.poetryMasteredIds,
    );

    // 5. 拒绝危险键写入（400）
    const badPayloads = [
      {
        ...createEmptyPortalState(4),
        chinese: {
          ...createEmptyPortalState(4).chinese,
          customDictationLists: [
            {
              id: 'constructor',
              title: '非法词单',
              words: ['测试'],
              createdAt: '2026-12-15',
            },
          ],
        },
      },
      {
        ...createEmptyPortalState(4),
        chinese: {
          ...createEmptyPortalState(4).chinese,
          poetryMasteredIds: ['__proto__'],
        },
      },
      {
        ...createEmptyPortalState(4),
        mentalMath: {
          totalRounds: 1,
          bestAccuracy: 100,
          bestStreak: 10,
          daily: JSON.parse(
            '{"__proto__":{"rounds":1,"bestAccuracy":100,"bestStreak":10,"totalCorrect":10,"totalQuestions":10}}',
          ),
        },
      },
      {
        ...createEmptyPortalState(4),
        focusStats: {
          totalSessions: 1,
          totalMinutes: 20,
          daily: JSON.parse('{"prototype":{"sessions":1,"minutes":20}}'),
        },
      },
    ];

    for (const badState of badPayloads) {
      const badRes = await app.inject({
        method: 'PUT',
        url: `/api/portal/children/${child.id}/state`,
        headers: {
          cookie: session.cookie,
          origin,
          'x-csrf-token': session.csrfToken,
          'content-type': 'application/json',
        },
        payload: JSON.stringify({
          baseRevision: 2,
          state: badState,
        }),
      });
      expect(badRes.statusCode).toBe(400);
    }

    // 6. 即使底层 DB JSONB 被注入非法键或超过 60 天记录，GET 仍安全过滤并按日期倒序保留 60 天
    const overflowDailyFocus: Record<
      string,
      { sessions: number; minutes: number }
    > = {
      constructor: { sessions: 9, minutes: 99 },
      prototype: { sessions: 9, minutes: 99 },
    };
    for (let i = 0; i < 65; i++) {
      const d = new Date(Date.UTC(2026, 9, 1 + i));
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
      overflowDailyFocus[key] = { sessions: 1, minutes: 20 };
    }
    await env.db.$executeRawUnsafe(
      `UPDATE portal_states
       SET preferences = preferences || jsonb_build_object('_focusStats', jsonb_build_object('totalSessions', 65, 'totalMinutes', 1300, 'daily', $2::jsonb)),
           chinese_state = chinese_state || '{"poetryMasteredIds":["__proto__","constructor","poem-safe"]}'::jsonb
       WHERE child_id = $1::uuid`,
      child.id,
      JSON.stringify(overflowDailyFocus),
    );

    const sanitizedGet = await authedJson<{ state: PortalCloudState }>(
      session,
      'GET',
      `/api/portal/children/${child.id}/state`,
    );
    expect(sanitizedGet.status).toBe(200);
    expect(sanitizedGet.data.state.chinese.poetryMasteredIds).toEqual([
      'poem-safe',
    ]);
    const focusDailyKeys = Object.keys(
      sanitizedGet.data.state.focusStats?.daily ?? {},
    );
    expect(focusDailyKeys).toHaveLength(60);
    expect(focusDailyKeys[0]).toBe('2026-12-04');
    expect(focusDailyKeys[59]).toBe('2026-10-06');
    expect(
      Object.hasOwn(
        sanitizedGet.data.state.focusStats?.daily ?? {},
        'constructor',
      ),
    ).toBe(false);
    expect(
      Object.hasOwn(
        sanitizedGet.data.state.focusStats?.daily ?? {},
        'prototype',
      ),
    ).toBe(false);
  });

  it('test_v10_mathMockExams_scienceCardIds_readingCoachIds_languageDrillStats_roundtrip_merge_compat_and_safety', async () => {
    // 1. 纯单元测试：老客户端 payload（不含 v10 字段）完全向后兼容
    const legacyPayload = createEmptyPortalState(5);
    const parsedLegacy = portalCloudStateSchema.parse(legacyPayload);
    const normalizedLegacy = normalizePortalCloudState(parsedLegacy);
    expect(normalizedLegacy.mathMockExams).toBeUndefined();
    expect(normalizedLegacy.scienceCardIds).toBeUndefined();
    expect(normalizedLegacy.chinese.readingCoachIds).toBeUndefined();
    expect(normalizedLegacy.chinese.languageDrillStats).toBeUndefined();

    // 2. 纯单元测试：toPrismaData 与 rowToPortalCloudState 往返一致，且对外 preferences 不泄露内部槽位
    const fullV10State: PortalCloudState = normalizePortalCloudState({
      ...createEmptyPortalState(5),
      mathMockExams: [
        {
          id: 'mock-older',
          grade: '5',
          term: '5A',
          score: 88,
          total: 100,
          durationSec: 1200,
          completedAt: '2026-12-10T09:00:00Z',
          weakTags: ['小数乘法', '小数乘法', '简易方程'],
        },
        {
          id: 'mock-newer',
          grade: '5',
          term: '5A',
          score: 96,
          total: 100,
          durationSec: 1050,
          completedAt: '2026-12-14T15:30:00Z',
          weakTags: ['多边形面积'],
        },
      ],
      scienceCardIds: ['sci-photosynthesis', 'sci-circuits', 'sci-circuits'],
      chinese: {
        ...createEmptyPortalState(5).chinese,
        readingCoachIds: ['rc-main-idea', 'rc-rhetoric', 'rc-main-idea'],
        languageDrillStats: {
          sessions: 4,
          totalQuestions: 40,
          correctQuestions: 34,
          bestStreak: 9,
          lastDate: '2026-12-14',
        },
      },
    });
    // normalize 按 completedAt 倒序排列并去重
    expect(fullV10State.mathMockExams?.map((e) => e.id)).toEqual([
      'mock-newer',
      'mock-older',
    ]);
    expect(fullV10State.mathMockExams?.[1]?.weakTags).toEqual([
      '小数乘法',
      '简易方程',
    ]);
    expect(fullV10State.scienceCardIds).toEqual([
      'sci-photosynthesis',
      'sci-circuits',
    ]);
    expect(fullV10State.chinese.readingCoachIds).toEqual([
      'rc-main-idea',
      'rc-rhetoric',
    ]);

    const now = new Date('2026-12-16T00:00:00Z');
    const prismaData = toPrismaData(fullV10State, 1, now);
    const persistedPrefs = prismaData.preferences as Record<string, unknown>;
    expect(persistedPrefs._mathMockExams).toEqual(fullV10State.mathMockExams);
    expect(persistedPrefs._scienceCardIds).toEqual(fullV10State.scienceCardIds);
    const roundTripped = rowToPortalCloudState(
      {
        currentGrade: prismaData.currentGrade,
        totalStars: prismaData.totalStars,
        teacherRoundsCompleted: prismaData.teacherRoundsCompleted,
        completedLevels: JSON.parse(
          JSON.stringify(prismaData.completedLevels),
        ) as never,
        chineseState: JSON.parse(
          JSON.stringify(prismaData.chineseState),
        ) as never,
        dailyPlayDates: prismaData.dailyPlayDates,
        preferences: JSON.parse(
          JSON.stringify(prismaData.preferences),
        ) as never,
        revision: prismaData.revision,
        updatedAt: prismaData.updatedAt,
      },
      5,
    );
    expect(roundTripped).toEqual(fullV10State);
    expect(roundTripped.preferences).toEqual({
      soundEnabled: true,
      eyeCareMode: false,
    });
    expect(Object.keys(roundTripped.preferences)).toEqual([
      'soundEnabled',
      'eyeCareMode',
    ]);

    // 3. HTTP 全链路测试：PUT / GET / POST merge + 40条/120条上限 + 危险键拦截
    const { user: dad, family } = await seedUserWithFamily(
      'dad-v10-sync@test.local',
      '爸爸',
      'v10云同步之家',
      ownerPassword,
    );
    const child = await env.db.child.create({
      data: {
        parentId: dad.id,
        familyId: family.id,
        nickname: '小羊驼五年级',
        grade: 5,
      },
    });
    const session = await loginAs('dad-v10-sync@test.local', ownerPassword);

    // 3a. 老客户端无新字段 PUT 正常通过
    const legacyPut = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'PUT', `/api/portal/children/${child.id}/state`, {
      baseRevision: 0,
      state: legacyPayload,
    });
    expect(legacyPut.status).toBe(200);
    expect(legacyPut.data.revision).toBe(1);

    // 3b. 写入完整 v10 状态并校验 preferences 不泄露内部槽位
    const putV10 = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'PUT', `/api/portal/children/${child.id}/state`, {
      baseRevision: 1,
      state: fullV10State,
    });
    expect(putV10.status).toBe(200);
    expect(putV10.data.revision).toBe(2);
    expect(putV10.data.state.mathMockExams).toEqual(fullV10State.mathMockExams);
    expect(putV10.data.state.scienceCardIds).toEqual(
      fullV10State.scienceCardIds,
    );
    expect(putV10.data.state.chinese.readingCoachIds).toEqual(
      fullV10State.chinese.readingCoachIds,
    );
    expect(putV10.data.state.chinese.languageDrillStats).toEqual(
      fullV10State.chinese.languageDrillStats,
    );
    expect(putV10.data.state.preferences).toEqual({
      soundEnabled: true,
      eyeCareMode: false,
    });
    expect(
      Object.hasOwn(
        putV10.data.state.preferences as unknown as Record<string, unknown>,
        '_mathMockExams',
      ),
    ).toBe(false);
    expect(
      Object.hasOwn(
        putV10.data.state.preferences as unknown as Record<string, unknown>,
        '_scienceCardIds',
      ),
    ).toBe(false);

    // 3c. 跨设备 merge：mathMockExams 按 id 去重 + completedAt 倒序，scienceCardIds / readingCoachIds 取并集，languageDrillStats 取最大与较晚日期
    const mergeRes = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'POST', `/api/portal/children/${child.id}/merge`, {
      state: {
        ...createEmptyPortalState(5),
        mathMockExams: [
          {
            id: 'mock-older',
            grade: '5',
            term: '5A',
            score: 92,
            total: 100,
            durationSec: 1100,
            completedAt: '2026-12-15T10:00:00Z',
            weakTags: ['植树问题'],
          },
          {
            id: 'mock-device-b',
            grade: '5',
            term: '5A',
            score: 94,
            total: 100,
            durationSec: 980,
            completedAt: '2026-12-12T08:00:00Z',
          },
        ],
        scienceCardIds: ['sci-circuits', 'sci-water-cycle'],
        chinese: {
          ...createEmptyPortalState(5).chinese,
          readingCoachIds: ['rc-rhetoric', 'rc-character-trait'],
          languageDrillStats: {
            sessions: 6,
            totalQuestions: 35,
            correctQuestions: 36,
            bestStreak: 12,
            lastDate: '2026-12-16',
          },
        },
      },
    });
    expect(mergeRes.status).toBe(200);
    expect(mergeRes.data.revision).toBe(3);
    expect(mergeRes.data.state.mathMockExams?.map((e) => e.id)).toEqual([
      'mock-older',
      'mock-newer',
      'mock-device-b',
    ]);
    expect(mergeRes.data.state.mathMockExams?.[0]?.score).toBe(92);
    expect(mergeRes.data.state.scienceCardIds).toEqual([
      'sci-photosynthesis',
      'sci-circuits',
      'sci-water-cycle',
    ]);
    expect(mergeRes.data.state.chinese.readingCoachIds).toEqual([
      'rc-main-idea',
      'rc-rhetoric',
      'rc-character-trait',
    ]);
    expect(mergeRes.data.state.chinese.languageDrillStats).toEqual({
      sessions: 6,
      totalQuestions: 40,
      correctQuestions: 35,
      bestStreak: 12,
      lastDate: '2026-12-16',
    });

    // 3d. GET 确认落库完全一致且 preferences 干净
    const getAfterMerge = await authedJson<{ state: PortalCloudState }>(
      session,
      'GET',
      `/api/portal/children/${child.id}/state`,
    );
    expect(getAfterMerge.status).toBe(200);
    expect(getAfterMerge.data.state).toEqual(mergeRes.data.state);
    expect(Object.keys(getAfterMerge.data.state.preferences)).toEqual([
      'soundEnabled',
      'eyeCareMode',
    ]);

    // 3e. 拒绝危险键写入（400）
    const badV10States = [
      {
        ...createEmptyPortalState(5),
        mathMockExams: [
          {
            id: '__proto__',
            grade: '5',
            term: '5A',
            score: 80,
            total: 100,
            durationSec: 600,
            completedAt: '2026-12-16',
          },
        ],
      },
      {
        ...createEmptyPortalState(5),
        mathMockExams: [
          {
            id: 'mock-ok',
            grade: '5',
            term: '5A',
            score: 80,
            total: 100,
            durationSec: 600,
            completedAt: '2026-12-16',
            weakTags: ['constructor'],
          },
        ],
      },
      {
        ...createEmptyPortalState(5),
        scienceCardIds: ['prototype'],
      },
      {
        ...createEmptyPortalState(5),
        chinese: {
          ...createEmptyPortalState(5).chinese,
          readingCoachIds: ['constructor'],
        },
      },
    ];
    for (const badState of badV10States) {
      const badRes = await app.inject({
        method: 'PUT',
        url: `/api/portal/children/${child.id}/state`,
        headers: {
          cookie: session.cookie,
          origin,
          'x-csrf-token': session.csrfToken,
          'content-type': 'application/json',
        },
        payload: JSON.stringify({ baseRevision: 3, state: badState }),
      });
      expect(badRes.statusCode).toBe(400);
    }

    // 3f. 合并超过 40 条模拟考与 120 条卡片 ID 时自动按规则截断
    const cloudManyExams = Array.from({ length: 30 }, (_, idx) => ({
      id: `exam-c-${idx}`,
      grade: '5',
      term: '5A',
      score: 85,
      total: 100,
      durationSec: 900,
      completedAt: `2026-11-${String(idx + 1).padStart(2, '0')}T10:00:00Z`,
    }));
    const incomingManyExams = Array.from({ length: 25 }, (_, idx) => ({
      id: `exam-i-${idx}`,
      grade: '5',
      term: '5A',
      score: 95,
      total: 100,
      durationSec: 800,
      completedAt: `2026-12-${String(idx + 1).padStart(2, '0')}T10:00:00Z`,
    }));
    const cappedMerged = mergePortalStates(
      {
        ...createEmptyPortalState(5),
        mathMockExams: cloudManyExams,
        scienceCardIds: Array.from({ length: 80 }, (_, i) => `sci-${i}`),
        chinese: {
          ...createEmptyPortalState(5).chinese,
          readingCoachIds: Array.from({ length: 80 }, (_, i) => `rc-${i}`),
        },
      },
      {
        ...createEmptyPortalState(5),
        mathMockExams: incomingManyExams,
        scienceCardIds: Array.from({ length: 80 }, (_, i) => `sci-${i + 50}`),
        chinese: {
          ...createEmptyPortalState(5).chinese,
          readingCoachIds: Array.from({ length: 80 }, (_, i) => `rc-${i + 50}`),
        },
      },
    );
    expect(cappedMerged.mathMockExams).toHaveLength(40);
    expect(cappedMerged.mathMockExams?.[0]?.id).toBe('exam-i-24');
    expect(cappedMerged.mathMockExams?.[39]?.id).toBe('exam-c-15');
    expect(cappedMerged.scienceCardIds).toHaveLength(120);
    expect(cappedMerged.chinese.readingCoachIds).toHaveLength(120);

    // 3g. L-3 回归：normalizePortalCloudState 钳制 languageDrillStats.correctQuestions <= totalQuestions
    const clampedState = normalizePortalCloudState({
      ...createEmptyPortalState(5),
      chinese: {
        ...createEmptyPortalState(5).chinese,
        languageDrillStats: {
          sessions: 2,
          totalQuestions: 12,
          correctQuestions: 19,
          bestStreak: 6,
          lastDate: '2026-12-16',
        },
      },
    });
    expect(clampedState.chinese.languageDrillStats?.correctQuestions).toBe(12);

    // 3h. L-2 回归：统一星数账本将 mathMockExams 奖励星（90%+ 3★、60%+ 2★、<60% 1★）归入 bySubject.math
    const starsChild = await env.db.child.create({
      data: {
        parentId: dad.id,
        familyId: family.id,
        nickname: '小羊驼模考星',
        grade: 5,
      },
    });
    const mockStarsPut = await authedJson<{ revision: number }>(
      session,
      'PUT',
      `/api/portal/children/${starsChild.id}/state`,
      {
        baseRevision: 0,
        state: {
          ...createEmptyPortalState(5),
          totalStars: 16, // 4 (level) + 3 (teacher) + 3 (95%) + 2 (70%) + 1 (50%) = 13 math + 3 chinese
          teacherRoundsCompleted: 1,
          completedLevels: {
            'bal-g5-1': {
              completedAt: '2026-12-16',
              attempts: 1,
              starsEarned: 4,
            },
          },
          mathMockExams: [
            {
              id: 'm-95',
              grade: '5',
              term: 'final',
              score: 95,
              total: 100,
              durationSec: 600,
              completedAt: '2026-12-16T08:00:00Z',
            },
            {
              id: 'm-70',
              grade: '5',
              term: 'midterm',
              score: 70,
              total: 100,
              durationSec: 700,
              completedAt: '2026-12-15T08:00:00Z',
            },
            {
              id: 'm-50',
              grade: '5',
              term: 'midterm',
              score: 50,
              total: 100,
              durationSec: 800,
              completedAt: '2026-12-14T08:00:00Z',
            },
          ],
        },
      },
    );
    expect(mockStarsPut.status).toBe(200);

    const unifiedStarsRes = await authedJson<{
      total: number;
      bySubject: { math: number; chinese: number; english: number; mathReview: number };
    }>(session, 'GET', `/api/portal/children/${starsChild.id}/stars`);
    expect(unifiedStarsRes.status).toBe(200);
    expect(unifiedStarsRes.data.total).toBe(16);
    expect(unifiedStarsRes.data.bySubject).toEqual({
      math: 13,
      chinese: 3,
      english: 0,
      mathReview: 0,
    });
  });

  it('test_v11_weeklyPlan_alpacaRoom_screenGuard_essayDrafts_roundtrip_merge_compat_and_safety', async () => {
    // 1. 纯单元测试：老客户端 payload（不含 v11 字段）完全向后兼容
    const legacyPayload = createEmptyPortalState(4);
    const parsedLegacy = portalCloudStateSchema.parse(legacyPayload);
    const normalizedLegacy = normalizePortalCloudState(parsedLegacy);
    expect(normalizedLegacy.weeklyPlan).toBeUndefined();
    expect(normalizedLegacy.alpacaRoom).toBeUndefined();
    expect(normalizedLegacy.screenGuard).toBeUndefined();
    expect(normalizedLegacy.chinese.essayDrafts).toBeUndefined();

    // 2. 纯单元测试：toPrismaData 与 rowToPortalCloudState 往返一致，且对外 preferences 不泄露内部槽位
    const fullV11State: PortalCloudState = normalizePortalCloudState({
      ...createEmptyPortalState(4),
      weeklyPlan: {
        enabled: true,
        templateId: 'g4-sprint',
        days: {
          '1': ['math-mental', 'chinese-recite', 'math-mental'],
          '2': ['english-words', 'math-level'],
          '7': [],
        },
        completedByDate: {
          '2026-12-15': ['math-mental'],
          '2026-12-16': ['chinese-recite', 'chinese-recite'],
        },
        updatedAt: '2026-12-16T08:00:00Z',
      },
      alpacaRoom: {
        unlockedIds: ['hat-star', 'scarf-cloud', 'hat-star'],
        equipped: {
          hat: 'hat-star',
          scarf: 'scarf-cloud',
          glasses: '',
        },
        spentStars: 45,
      },
      screenGuard: {
        enabled: true,
        dailyLimitMinutes: 45,
        bedtimeEnabled: true,
        bedtimeStart: '21:30',
        bedtimeEnd: '06:30',
        unlockPin: '2468',
        updatedAt: '2026-12-16T08:00:00Z',
      },
      chinese: {
        ...createEmptyPortalState(4).chinese,
        essayDrafts: [
          {
            id: 'draft-older',
            topicId: 'topic-spring',
            title: '春天的校园',
            outline: ['', '第二段经过', ''],
            draftText: '  春风轻轻吹过校园，玉兰花开了。',
            quotedSentences: ['好雨知时节', '好雨知时节'],
            updatedAt: '2026-12-14T09:00:00Z',
          },
          {
            id: 'draft-newer',
            topicId: 'topic-alpaca',
            title: '我的学习伙伴小羊驼',
            outline: ['认识小羊驼', '一起攻克应用题', '收获自信'],
            draftText: '每天放学后，我都会和小羊驼一起完成闯关任务。',
            updatedAt: '2026-12-16T07:30:00Z',
          },
        ],
      },
    });

    // normalize 应去重并按 updatedAt 倒序排列作文草稿
    expect(fullV11State.weeklyPlan?.days['1']).toEqual([
      'math-mental',
      'chinese-recite',
    ]);
    expect(fullV11State.alpacaRoom?.unlockedIds).toEqual([
      'hat-star',
      'scarf-cloud',
    ]);
    expect(fullV11State.alpacaRoom?.equipped).toEqual({
      hat: 'hat-star',
      scarf: 'scarf-cloud',
    });
    expect(fullV11State.chinese.essayDrafts?.map((d) => d.id)).toEqual([
      'draft-newer',
      'draft-older',
    ]);
    expect(fullV11State.chinese.essayDrafts?.[1]?.outline).toEqual([
      '',
      '第二段经过',
      '',
    ]);
    expect(fullV11State.chinese.essayDrafts?.[1]?.quotedSentences).toEqual([
      '好雨知时节',
    ]);

    const now = new Date('2026-12-16T09:00:00Z');
    const prismaData = toPrismaData(fullV11State, 1, now);
    const persistedPrefs = prismaData.preferences as Record<string, unknown>;
    expect(persistedPrefs._weeklyPlan).toEqual(fullV11State.weeklyPlan);
    expect(persistedPrefs._alpacaRoom).toEqual(fullV11State.alpacaRoom);
    expect(persistedPrefs._screenGuard).toEqual(fullV11State.screenGuard);

    const roundTripped = rowToPortalCloudState(
      {
        currentGrade: prismaData.currentGrade,
        totalStars: prismaData.totalStars,
        teacherRoundsCompleted: prismaData.teacherRoundsCompleted,
        completedLevels: JSON.parse(
          JSON.stringify(prismaData.completedLevels),
        ) as never,
        chineseState: JSON.parse(
          JSON.stringify(prismaData.chineseState),
        ) as never,
        dailyPlayDates: prismaData.dailyPlayDates,
        preferences: JSON.parse(
          JSON.stringify(prismaData.preferences),
        ) as never,
        revision: prismaData.revision,
        updatedAt: prismaData.updatedAt,
      },
      4,
    );
    expect(roundTripped).toEqual(fullV11State);
    expect(Object.keys(roundTripped.preferences)).toEqual([
      'soundEnabled',
      'eyeCareMode',
    ]);

    // 3. HTTP 全链路测试：老客户端兼容、PUT/GET、POST merge、上限截断、危险键拦截
    const { user: dad, family } = await seedUserWithFamily(
      'dad-v11-sync@test.local',
      '爸爸',
      'v11云同步之家',
      ownerPassword,
    );
    const child = await env.db.child.create({
      data: {
        parentId: dad.id,
        familyId: family.id,
        nickname: '小羊驼四年级',
        grade: 4,
      },
    });
    const session = await loginAs('dad-v11-sync@test.local', ownerPassword);

    // 3a. 老客户端无新字段 PUT 正常通过
    const legacyPut = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'PUT', `/api/portal/children/${child.id}/state`, {
      baseRevision: 0,
      state: legacyPayload,
    });
    expect(legacyPut.status).toBe(200);
    expect(legacyPut.data.revision).toBe(1);

    // 3b. 写入完整 v11 状态，验证对外 preferences 严禁泄露内部槽位
    const putV11 = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'PUT', `/api/portal/children/${child.id}/state`, {
      baseRevision: 1,
      state: fullV11State,
    });
    expect(putV11.status).toBe(200);
    expect(putV11.data.revision).toBe(2);
    expect(putV11.data.state.weeklyPlan).toEqual(fullV11State.weeklyPlan);
    expect(putV11.data.state.alpacaRoom).toEqual(fullV11State.alpacaRoom);
    expect(putV11.data.state.screenGuard).toEqual(fullV11State.screenGuard);
    expect(putV11.data.state.chinese.essayDrafts).toEqual(
      fullV11State.chinese.essayDrafts,
    );
    expect(Object.keys(putV11.data.state.preferences)).toEqual([
      'soundEnabled',
      'eyeCareMode',
    ]);
    for (const secretSlot of ['_weeklyPlan', '_alpacaRoom', '_screenGuard']) {
      expect(
        Object.hasOwn(
          putV11.data.state.preferences as unknown as Record<string, unknown>,
          secretSlot,
        ),
      ).toBe(false);
    }

    // 3c. 跨设备 merge：
    // - weeklyPlan：远端 updatedAt(08:00) 更新于本地(07:00)，配置取远端，但 completedByDate 按日期取并集不丢打卡
    // - alpacaRoom：unlockedIds 并集，spentStars 取 max，equipped 本地非空优先回退远端（且宽容未在 unlockedIds 里的穿戴）
    // - screenGuard：本地 updatedAt(09:30) 更新于远端(08:00)，本地胜出
    // - essayDrafts：同 id 取 updatedAt 较新者，新草稿合并并按 updatedAt 倒序
    const mergeRes = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'POST', `/api/portal/children/${child.id}/merge`, {
      state: {
        ...createEmptyPortalState(4),
        weeklyPlan: {
          enabled: false,
          templateId: 'exam-review',
          days: { '1': ['old-task'] },
          completedByDate: {
            '2026-12-16': ['math-mental', 'english-words'],
            '2026-12-14': ['science-card'],
          },
          updatedAt: '2026-12-16T07:00:00Z',
        },
        alpacaRoom: {
          unlockedIds: ['scarf-cloud', 'desk-wood'],
          equipped: {
            hat: '',
            desk: 'desk-wood',
            backdrop: 'backdrop-starry-special',
          },
          spentStars: 60,
        },
        screenGuard: {
          enabled: true,
          dailyLimitMinutes: 35,
          bedtimeEnabled: true,
          bedtimeStart: '21:00',
          bedtimeEnd: '07:00',
          unlockPin: '9999',
          updatedAt: '2026-12-16T09:30:00Z',
        },
        chinese: {
          ...createEmptyPortalState(4).chinese,
          essayDrafts: [
            {
              id: 'draft-older',
              topicId: 'topic-spring',
              title: '春天的校园（修订版）',
              outline: ['玉兰初开', '风筝满天', '春天的希望'],
              draftText: '修订后的完整正文内容。',
              updatedAt: '2026-12-16T10:00:00Z',
            },
            {
              id: 'draft-device-b',
              topicId: 'topic-reading',
              title: '读《昆虫记》有感',
              outline: ['', '第二段经过', ''],
              draftText: '法布尔观察昆虫真耐心。',
              updatedAt: '2026-12-15T12:00:00Z',
            },
          ],
        },
      },
    });
    expect(mergeRes.status).toBe(200);
    expect(mergeRes.data.revision).toBe(3);

    // weeklyPlan 校验：云端配置胜出，但打卡并集完整保留
    expect(mergeRes.data.state.weeklyPlan?.enabled).toBe(true);
    expect(mergeRes.data.state.weeklyPlan?.templateId).toBe('g4-sprint');
    expect(mergeRes.data.state.weeklyPlan?.days['1']).toEqual([
      'math-mental',
      'chinese-recite',
    ]);
    expect(mergeRes.data.state.weeklyPlan?.completedByDate).toEqual({
      '2026-12-16': ['chinese-recite', 'math-mental', 'english-words'],
      '2026-12-15': ['math-mental'],
      '2026-12-14': ['science-card'],
    });

    // alpacaRoom 校验
    expect(mergeRes.data.state.alpacaRoom).toEqual({
      unlockedIds: ['hat-star', 'scarf-cloud', 'desk-wood'],
      equipped: {
        hat: 'hat-star',
        scarf: 'scarf-cloud',
        desk: 'desk-wood',
        backdrop: 'backdrop-starry-special',
      },
      spentStars: 60,
    });

    // screenGuard 校验：本地较新胜出
    expect(mergeRes.data.state.screenGuard).toEqual({
      enabled: true,
      dailyLimitMinutes: 35,
      bedtimeEnabled: true,
      bedtimeStart: '21:00',
      bedtimeEnd: '07:00',
      unlockPin: '9999',
      updatedAt: '2026-12-16T09:30:00Z',
    });

    // essayDrafts 校验：按 id 去重取新 + 倒序
    expect(mergeRes.data.state.chinese.essayDrafts?.map((d) => d.id)).toEqual([
      'draft-older',
      'draft-newer',
      'draft-device-b',
    ]);
    expect(mergeRes.data.state.chinese.essayDrafts?.[0]?.title).toBe(
      '春天的校园（修订版）',
    );
    expect(mergeRes.data.state.chinese.essayDrafts?.[2]?.outline).toEqual([
      '',
      '第二段经过',
      '',
    ]);

    // 3d. GET 确认落库一致且 preferences 干净
    const getAfterMerge = await authedJson<{ state: PortalCloudState }>(
      session,
      'GET',
      `/api/portal/children/${child.id}/state`,
    );
    expect(getAfterMerge.status).toBe(200);
    expect(getAfterMerge.data.state).toEqual(mergeRes.data.state);
    expect(Object.keys(getAfterMerge.data.state.preferences)).toEqual([
      'soundEnabled',
      'eyeCareMode',
    ]);

    // 3e. 同时间戳本地优先 + 上限截断（completedByDate 30天 / unlockedIds 60个 / essayDrafts 24篇）
    const cloud35Dates: Record<string, string[]> = {};
    const incoming10Dates: Record<string, string[]> = {};
    for (let i = 1; i <= 25; i++) {
      cloud35Dates[`2026-11-${String(i).padStart(2, '0')}`] = ['c-task'];
    }
    for (let i = 1; i <= 15; i++) {
      incoming10Dates[`2026-12-${String(i).padStart(2, '0')}`] = ['i-task'];
    }
    const cloudDrafts = Array.from({ length: 18 }, (_, i) => ({
      id: `draft-c-${i}`,
      topicId: 't-1',
      title: `云端草稿 ${i}`,
      outline: ['提纲'],
      draftText: '云端正文',
      updatedAt: `2026-11-${String(i + 1).padStart(2, '0')}T10:00:00Z`,
    }));
    const incomingDrafts = [
      ...Array.from({ length: 14 }, (_, i) => ({
        id: `draft-i-${i}`,
        topicId: 't-2',
        title: `本地草稿 ${i}`,
        outline: ['提纲'],
        draftText: '本地正文',
        updatedAt: `2026-12-${String(i + 1).padStart(2, '0')}T10:00:00Z`,
      })),
      // 同 id 同时间戳：本地优先
      {
        id: 'draft-c-17',
        topicId: 't-1',
        title: '本地同时间戳胜出',
        outline: ['提纲'],
        draftText: '本地正文',
        updatedAt: '2026-11-18T10:00:00Z',
      },
    ];
    const tieAndCapMerged = mergePortalStates(
      {
        ...createEmptyPortalState(4),
        weeklyPlan: {
          enabled: false,
          templateId: 'g4-sprint',
          days: { '1': ['cloud-code'] },
          completedByDate: cloud35Dates,
          updatedAt: '2026-12-16T12:00:00Z',
        },
        alpacaRoom: {
          unlockedIds: Array.from({ length: 45 }, (_, i) => `item-c-${i}`),
          equipped: { hat: 'hat-cloud' },
          spentStars: 20,
        },
        screenGuard: {
          enabled: false,
          dailyLimitMinutes: 60,
          bedtimeEnabled: false,
          bedtimeStart: '22:00',
          bedtimeEnd: '06:00',
          updatedAt: '2026-12-16T12:00:00Z',
        },
        chinese: {
          ...createEmptyPortalState(4).chinese,
          essayDrafts: cloudDrafts,
        },
      },
      {
        ...createEmptyPortalState(4),
        weeklyPlan: {
          enabled: true,
          templateId: 'g5-bridge',
          days: { '1': ['local-code'] },
          completedByDate: incoming10Dates,
          updatedAt: '2026-12-16T12:00:00Z',
        },
        alpacaRoom: {
          unlockedIds: Array.from({ length: 40 }, (_, i) => `item-i-${i}`),
          equipped: { hat: 'hat-local' },
          spentStars: 15,
        },
        screenGuard: {
          enabled: true,
          dailyLimitMinutes: 30,
          bedtimeEnabled: true,
          bedtimeStart: '21:30',
          bedtimeEnd: '06:30',
          updatedAt: '2026-12-16T12:00:00Z',
        },
        chinese: {
          ...createEmptyPortalState(4).chinese,
          essayDrafts: incomingDrafts,
        },
      },
    );

    expect(tieAndCapMerged.weeklyPlan?.templateId).toBe('g5-bridge');
    expect(tieAndCapMerged.weeklyPlan?.enabled).toBe(true);
    expect(
      Object.keys(tieAndCapMerged.weeklyPlan?.completedByDate ?? {}),
    ).toHaveLength(30);
    expect(
      Object.keys(tieAndCapMerged.weeklyPlan?.completedByDate ?? {})[0],
    ).toBe('2026-12-15');
    expect(tieAndCapMerged.alpacaRoom?.unlockedIds).toHaveLength(60);
    expect(tieAndCapMerged.alpacaRoom?.spentStars).toBe(20);
    expect(tieAndCapMerged.alpacaRoom?.equipped.hat).toBe('hat-local');
    expect(tieAndCapMerged.screenGuard?.dailyLimitMinutes).toBe(30);
    expect(tieAndCapMerged.chinese.essayDrafts).toHaveLength(24);
    expect(tieAndCapMerged.chinese.essayDrafts?.[0]?.id).toBe('draft-i-13');
    expect(
      tieAndCapMerged.chinese.essayDrafts?.find((d) => d.id === 'draft-c-17')
        ?.title,
    ).toBe('本地同时间戳胜出');

    // 3f. 拒绝非法格式与危险键写入（400）
    const badV11Payloads = [
      // 非法星期键 '8'
      {
        ...createEmptyPortalState(4),
        weeklyPlan: {
          enabled: true,
          templateId: 'custom',
          days: { '8': ['math-mental'] },
        },
      },
      // 危险任务码 '__proto__'
      {
        ...createEmptyPortalState(4),
        weeklyPlan: {
          enabled: true,
          templateId: 'custom',
          days: { '1': ['__proto__'] },
        },
      },
      // 每天超过 6 个任务码
      {
        ...createEmptyPortalState(4),
        weeklyPlan: {
          enabled: true,
          templateId: 'custom',
          days: { '1': ['a', 'b', 'c', 'd', 'e', 'f', 'g'] },
        },
      },
      // alpacaRoom 危险键与非法槽位
      {
        ...createEmptyPortalState(4),
        alpacaRoom: {
          unlockedIds: ['constructor'],
          equipped: {},
          spentStars: 0,
        },
      },
      {
        ...createEmptyPortalState(4),
        alpacaRoom: {
          unlockedIds: ['hat-1'],
          equipped: { hat: 'prototype' },
          spentStars: 0,
        },
      },
      // screenGuard 非法时长/时间/PIN
      {
        ...createEmptyPortalState(4),
        screenGuard: {
          enabled: true,
          dailyLimitMinutes: 5,
          bedtimeEnabled: false,
          bedtimeStart: '21:30',
          bedtimeEnd: '06:30',
        },
      },
      {
        ...createEmptyPortalState(4),
        screenGuard: {
          enabled: true,
          dailyLimitMinutes: 40,
          bedtimeEnabled: true,
          bedtimeStart: '25:00',
          bedtimeEnd: '06:30',
        },
      },
      {
        ...createEmptyPortalState(4),
        screenGuard: {
          enabled: true,
          dailyLimitMinutes: 40,
          bedtimeEnabled: true,
          bedtimeStart: '21:30',
          bedtimeEnd: '06:30',
          unlockPin: '12ab',
        },
      },
      // essayDrafts 危险 id 与超长正文
      {
        ...createEmptyPortalState(4),
        chinese: {
          ...createEmptyPortalState(4).chinese,
          essayDrafts: [
            {
              id: 'constructor',
              topicId: 'topic-1',
              title: '非法草稿',
              outline: ['提纲'],
              draftText: '正文',
              updatedAt: '2026-12-16',
            },
          ],
        },
      },
      {
        ...createEmptyPortalState(4),
        chinese: {
          ...createEmptyPortalState(4).chinese,
          essayDrafts: [
            {
              id: 'draft-too-long',
              topicId: 'topic-1',
              title: '超长作文',
              outline: ['提纲'],
              draftText: '字'.repeat(2001),
              updatedAt: '2026-12-16',
            },
          ],
        },
      },
      // preferences 外部传入内部槽位应被 strict schema 拒绝
      {
        ...createEmptyPortalState(4),
        preferences: {
          soundEnabled: true,
          eyeCareMode: false,
          _weeklyPlan: { enabled: true, templateId: 'custom', days: {} },
        },
      },
    ];

    for (const badState of badV11Payloads) {
      const badRes = await app.inject({
        method: 'PUT',
        url: `/api/portal/children/${child.id}/state`,
        headers: {
          cookie: session.cookie,
          origin,
          'x-csrf-token': session.csrfToken,
          'content-type': 'application/json',
        },
        payload: JSON.stringify({ baseRevision: 3, state: badState }),
      });
      expect(badRes.statusCode).toBe(400);
    }

    // 3g. 底层 DB JSONB 即使存在污染键，GET 仍安全过滤
    await env.db.$executeRawUnsafe(
      `UPDATE portal_states
       SET preferences = preferences || jsonb_build_object(
             '_weeklyPlan',
             '{"enabled":true,"templateId":"g4-sprint","days":{"1":["__proto__","math-ok"],"9":["bad"],"constructor":["bad"]},"completedByDate":{"2026-12-16":["prototype","done-ok"],"__proto__":["bad"]}}'::jsonb,
             '_alpacaRoom',
             '{"unlockedIds":["__proto__","constructor","hat-safe"],"equipped":{"hat":"prototype","scarf":"scarf-safe"},"spentStars":12}'::jsonb
           ),
           chinese_state = chinese_state || jsonb_build_object(
             'essayDrafts',
             '[{"id":"__proto__","topicId":"t1","title":"bad","outline":[],"draftText":"","updatedAt":"2026-12-16"},{"id":"draft-safe","topicId":"t1","title":"安全草稿","outline":["一"],"draftText":"内容","updatedAt":"2026-12-16"}]'::jsonb
           )
       WHERE child_id = $1::uuid`,
      child.id,
    );

    const sanitizedGet = await authedJson<{ state: PortalCloudState }>(
      session,
      'GET',
      `/api/portal/children/${child.id}/state`,
    );
    expect(sanitizedGet.status).toBe(200);
    expect(sanitizedGet.data.state.weeklyPlan?.days).toEqual({
      '1': ['math-ok'],
    });
    expect(sanitizedGet.data.state.weeklyPlan?.completedByDate).toEqual({
      '2026-12-16': ['done-ok'],
    });
    expect(sanitizedGet.data.state.alpacaRoom).toEqual({
      unlockedIds: ['hat-safe'],
      equipped: { scarf: 'scarf-safe' },
      spentStars: 12,
    });
    expect(sanitizedGet.data.state.chinese.essayDrafts?.map((d) => d.id)).toEqual(
      ['draft-safe'],
    );
    expect(Object.keys(sanitizedGet.data.state.preferences)).toEqual([
      'soundEnabled',
      'eyeCareMode',
    ]);
  });

  it('test_v12_examSprint_wishRewards_classicalIds_wordClinicStats_sync_and_merge', async () => {
    // 1. 老版本 payload（不含任何 v12 新增字段）100% 兼容
    const legacyV11Payload = {
      ...createEmptyPortalState(4),
      totalStars: 20,
    };
    const parsedLegacy = portalCloudStateSchema.safeParse(legacyV11Payload);
    expect(parsedLegacy.success).toBe(true);

    // 2. normalize + toPrismaData / rowToPortalCloudState 往返保真 & 对外 preferences 隔离内部槽位
    const fullV12State = normalizePortalCloudState({
      ...createEmptyPortalState(5),
      totalStars: 88,
      examSprint: {
        enabled: true,
        examTitle: '  四年级期末冲刺  ',
        examDate: '2027-01-15',
        focusSubjects: ['math', 'math', 'english'],
        completedDays: [3, 1, 3, 2],
        updatedAt: '2026-12-17T08:00:00Z',
      },
      wishRewards: {
        enabled: true,
        wishes: [
          {
            id: 'wish-icecream',
            title: '周末冰淇淋',
            costStars: 30,
            icon: 'ice-cream',
            active: true,
          },
          {
            id: 'wish-icecream',
            title: '重复ID应被去重',
            costStars: 50,
            icon: 'gift',
            active: false,
          },
          {
            id: 'wish-book',
            title: '买一本漫画书',
            costStars: 120,
            icon: '   ', // 空白 icon 归一化回退 'gift'
            active: true,
          },
        ],
        redemptions: [
          {
            id: 'red-older',
            wishId: 'wish-icecream',
            wishTitle: '周末冰淇淋',
            costStars: 30,
            status: 'pending',
            requestedAt: '2026-12-15T10:00:00Z',
          },
          {
            id: 'red-newer',
            wishId: 'wish-book',
            wishTitle: '买一本漫画书',
            costStars: 120,
            status: 'redeemed',
            requestedAt: '2026-12-16T10:00:00Z',
            redeemedAt: '2026-12-16T12:00:00Z',
          },
        ],
        updatedAt: '2026-12-17T08:00:00Z',
      },
      chinese: {
        ...createEmptyPortalState(5).chinese,
        classicalIds: ['sima-guang', 'sima-guang', 'jing-wei'],
        wordClinicStats: {
          totalCorrect: 18,
          totalAnswered: 20,
          sessions: 4,
          lastDate: '2026-12-16',
        },
      },
    });

    expect(fullV12State.examSprint).toEqual({
      enabled: true,
      examTitle: '四年级期末冲刺',
      examDate: '2027-01-15',
      focusSubjects: ['math', 'english'],
      completedDays: [1, 2, 3],
      updatedAt: '2026-12-17T08:00:00Z',
    });
    expect(fullV12State.wishRewards?.wishes).toEqual([
      {
        id: 'wish-icecream',
        title: '周末冰淇淋',
        costStars: 30,
        icon: 'ice-cream',
        active: true,
      },
      {
        id: 'wish-book',
        title: '买一本漫画书',
        costStars: 120,
        icon: 'gift',
        active: true,
      },
    ]);
    expect(fullV12State.wishRewards?.redemptions.map((r) => r.id)).toEqual([
      'red-newer',
      'red-older',
    ]);
    expect(fullV12State.chinese.classicalIds).toEqual([
      'sima-guang',
      'jing-wei',
    ]);
    expect(fullV12State.chinese.wordClinicStats).toEqual({
      totalCorrect: 18,
      totalAnswered: 20,
      sessions: 4,
      lastDate: '2026-12-16',
    });

    const now = new Date('2026-12-17T09:00:00Z');
    const prismaData = toPrismaData(fullV12State, 1, now);
    const persistedPrefs = prismaData.preferences as Record<string, unknown>;
    expect(persistedPrefs._examSprint).toEqual(fullV12State.examSprint);
    expect(persistedPrefs._wishRewards).toEqual(fullV12State.wishRewards);

    const roundTripped = rowToPortalCloudState(
      {
        currentGrade: prismaData.currentGrade,
        totalStars: prismaData.totalStars,
        teacherRoundsCompleted: prismaData.teacherRoundsCompleted,
        completedLevels: JSON.parse(
          JSON.stringify(prismaData.completedLevels),
        ) as never,
        chineseState: JSON.parse(
          JSON.stringify(prismaData.chineseState),
        ) as never,
        dailyPlayDates: prismaData.dailyPlayDates,
        preferences: JSON.parse(
          JSON.stringify(prismaData.preferences),
        ) as never,
        revision: prismaData.revision,
        updatedAt: prismaData.updatedAt,
      },
      5,
    );
    expect(roundTripped).toEqual(fullV12State);
    expect(Object.keys(roundTripped.preferences)).toEqual([
      'soundEnabled',
      'eyeCareMode',
    ]);

    // 3. 纯函数合并规则深度验证
    // 3a. examSprint 同考期：主配置取 updatedAt 较新一方，completedDays 取并集排序
    const sameExamMerged = mergePortalStates(
      {
        ...createEmptyPortalState(4),
        examSprint: {
          enabled: true,
          examTitle: '旧标题',
          examDate: '2027-01-15',
          focusSubjects: ['math'],
          completedDays: [1, 2],
          updatedAt: '2026-12-17T08:00:00Z',
        },
      },
      {
        ...createEmptyPortalState(4),
        examSprint: {
          enabled: true,
          examTitle: '数学+语文冲刺',
          examDate: '2027-01-15',
          focusSubjects: ['math', 'chinese'],
          completedDays: [2, 4, 5],
          updatedAt: '2026-12-17T09:00:00Z',
        },
      },
    );
    expect(sameExamMerged.examSprint).toEqual({
      enabled: true,
      examTitle: '数学+语文冲刺',
      examDate: '2027-01-15',
      focusSubjects: ['math', 'chinese'],
      completedDays: [1, 2, 4, 5],
      updatedAt: '2026-12-17T09:00:00Z',
    });

    // 3b. examSprint 换考期：开启新一轮考试冲刺，completedDays 取较新一方覆盖旧考期
    const newExamMerged = mergePortalStates(
      {
        ...createEmptyPortalState(4),
        examSprint: {
          enabled: true,
          examTitle: '期中冲刺',
          examDate: '2026-11-10',
          focusSubjects: ['math', 'chinese', 'english'],
          completedDays: [1, 2, 3, 4, 5, 6, 7],
          updatedAt: '2026-11-09T20:00:00Z',
        },
      },
      {
        ...createEmptyPortalState(4),
        examSprint: {
          enabled: true,
          examTitle: '期末冲刺',
          examDate: '2027-01-15',
          focusSubjects: ['math', 'english'],
          completedDays: [1],
          updatedAt: '2026-12-17T09:00:00Z',
        },
      },
    );
    expect(newExamMerged.examSprint).toEqual({
      enabled: true,
      examTitle: '期末冲刺',
      examDate: '2027-01-15',
      focusSubjects: ['math', 'english'],
      completedDays: [1],
      updatedAt: '2026-12-17T09:00:00Z',
    });

    // 3c. wishRewards：终态（redeemed/cancelled）优先于 pending，同态取较新时间，且上限 40 条
    const cloudExtraRedemptions = Array.from({ length: 25 }, (_, i) => ({
      id: `red-cloud-${String(i).padStart(2, '0')}`,
      wishId: 'wish-a',
      wishTitle: '云端心愿',
      costStars: 20,
      status: 'redeemed' as const,
      requestedAt: `2026-11-${String((i % 25) + 1).padStart(2, '0')}T10:00:00Z`,
      redeemedAt: `2026-11-${String((i % 25) + 1).padStart(2, '0')}T11:00:00Z`,
    }));
    const incomingExtraRedemptions = Array.from({ length: 20 }, (_, i) => ({
      id: `red-local-${String(i).padStart(2, '0')}`,
      wishId: 'wish-b',
      wishTitle: '本地心愿',
      costStars: 25,
      status: 'pending' as const,
      requestedAt: `2026-12-${String((i % 20) + 1).padStart(2, '0')}T10:00:00Z`,
    }));

    const wishMerged = mergePortalStates(
      {
        ...createEmptyPortalState(4),
        wishRewards: {
          enabled: true,
          wishes: [
            {
              id: 'w-cloud',
              title: '云端较新心愿列表',
              costStars: 40,
              icon: 'star',
              active: true,
            },
          ],
          redemptions: [
            // 云端已核销（终态），即使本地是 pending 且 requestedAt 更新，仍须保留云端终态
            {
              id: 'red-conflict-1',
              wishId: 'w-cloud',
              wishTitle: '周末游乐场',
              costStars: 100,
              status: 'redeemed',
              requestedAt: '2026-12-25T10:00:00Z',
              redeemedAt: '2026-12-25T11:00:00Z',
            },
            // 云端 pending，本地已取消（终态），本地胜出
            {
              id: 'red-conflict-2',
              wishId: 'w-cloud',
              wishTitle: '看电影',
              costStars: 60,
              status: 'pending',
              requestedAt: '2026-12-24T10:00:00Z',
            },
            // 同状态 redeemed，云端 redeemedAt 更新，云端胜出
            {
              id: 'red-conflict-3',
              wishId: 'w-cloud',
              wishTitle: '买贴纸',
              costStars: 15,
              status: 'redeemed',
              requestedAt: '2026-12-23T10:00:00Z',
              redeemedAt: '2026-12-23T15:00:00Z',
            },
            ...cloudExtraRedemptions,
          ],
          updatedAt: '2026-12-26T10:00:00Z',
        },
      },
      {
        ...createEmptyPortalState(4),
        wishRewards: {
          enabled: false,
          wishes: [
            {
              id: 'w-old',
              title: '旧本地心愿',
              costStars: 10,
              icon: 'gift',
              active: true,
            },
          ],
          redemptions: [
            {
              id: 'red-conflict-1',
              wishId: 'w-cloud',
              wishTitle: '周末游乐场',
              costStars: 100,
              status: 'pending',
              requestedAt: '2026-12-25T10:00:00Z',
            },
            {
              id: 'red-conflict-2',
              wishId: 'w-cloud',
              wishTitle: '看电影',
              costStars: 60,
              status: 'cancelled',
              requestedAt: '2026-12-24T10:00:00Z',
              redeemedAt: '2026-12-24T12:00:00Z',
            },
            {
              id: 'red-conflict-3',
              wishId: 'w-cloud',
              wishTitle: '买贴纸（旧时间）',
              costStars: 15,
              status: 'redeemed',
              requestedAt: '2026-12-23T10:00:00Z',
              redeemedAt: '2026-12-23T12:00:00Z',
            },
            ...incomingExtraRedemptions,
          ],
          updatedAt: '2026-12-26T08:00:00Z',
        },
      },
    );

    expect(wishMerged.wishRewards?.enabled).toBe(true);
    expect(wishMerged.wishRewards?.wishes).toEqual([
      {
        id: 'w-cloud',
        title: '云端较新心愿列表',
        costStars: 40,
        icon: 'star',
        active: true,
      },
    ]);
    expect(wishMerged.wishRewards?.redemptions).toHaveLength(40);
    expect(
      wishMerged.wishRewards?.redemptions.find((r) => r.id === 'red-conflict-1')
        ?.status,
    ).toBe('redeemed');
    expect(
      wishMerged.wishRewards?.redemptions.find((r) => r.id === 'red-conflict-2')
        ?.status,
    ).toBe('cancelled');
    expect(
      wishMerged.wishRewards?.redemptions.find((r) => r.id === 'red-conflict-3')
        ?.redeemedAt,
    ).toBe('2026-12-23T15:00:00Z');
    // 第一条应为 requestedAt 最新的记录
    expect(wishMerged.wishRewards?.redemptions[0]?.id).toBe('red-conflict-1');

    // 3d. chinese.classicalIds 并集上限 32 条 & wordClinicStats 各项取最大值
    const chineseMerged = mergePortalStates(
      {
        ...createEmptyPortalState(4),
        chinese: {
          ...createEmptyPortalState(4).chinese,
          classicalIds: Array.from({ length: 20 }, (_, i) => `cls-c-${i}`),
          wordClinicStats: {
            totalCorrect: 30,
            totalAnswered: 35,
            sessions: 5,
            lastDate: '2026-12-18',
          },
        },
      },
      {
        ...createEmptyPortalState(4),
        chinese: {
          ...createEmptyPortalState(4).chinese,
          classicalIds: [
            'cls-c-0',
            ...Array.from({ length: 20 }, (_, i) => `cls-i-${i}`),
          ],
          wordClinicStats: {
            totalCorrect: 25,
            totalAnswered: 42,
            sessions: 7,
            lastDate: '2026-12-16',
          },
        },
      },
    );
    expect(chineseMerged.chinese.classicalIds).toHaveLength(32);
    expect(chineseMerged.chinese.classicalIds?.includes('cls-c-0')).toBe(true);
    expect(chineseMerged.chinese.classicalIds?.includes('cls-i-0')).toBe(true);
    expect(chineseMerged.chinese.wordClinicStats).toEqual({
      totalCorrect: 30,
      totalAnswered: 42,
      sessions: 7,
      lastDate: '2026-12-18',
    });

    // 4. HTTP 全链路测试：老客户端兼容、PUT/GET、POST merge、对外 preferences 干净、非法输入 400
    const { user: dad, family } = await seedUserWithFamily(
      'dad-v12-sync@test.local',
      '爸爸',
      'v12云同步之家',
      ownerPassword,
    );
    const child = await env.db.child.create({
      data: {
        parentId: dad.id,
        familyId: family.id,
        nickname: '小羊驼五年级',
        grade: 5,
      },
    });
    const session = await loginAs('dad-v12-sync@test.local', ownerPassword);

    // 4a. 老客户端无 v12 字段 PUT 正常通过
    const legacyPut = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'PUT', `/api/portal/children/${child.id}/state`, {
      baseRevision: 0,
      state: legacyV11Payload,
    });
    expect(legacyPut.status).toBe(200);
    expect(legacyPut.data.revision).toBe(1);
    expect(legacyPut.data.state.examSprint).toBeUndefined();
    expect(legacyPut.data.state.wishRewards).toBeUndefined();
    expect(legacyPut.data.state.chinese.classicalIds).toBeUndefined();
    expect(legacyPut.data.state.chinese.wordClinicStats).toBeUndefined();

    // 4b. 写入完整 v12 状态，对外 preferences 严禁泄露内部槽位
    const putV12 = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'PUT', `/api/portal/children/${child.id}/state`, {
      baseRevision: 1,
      state: fullV12State,
    });
    expect(putV12.status).toBe(200);
    expect(putV12.data.revision).toBe(2);
    expect(putV12.data.state.examSprint).toEqual(fullV12State.examSprint);
    expect(putV12.data.state.wishRewards).toEqual(fullV12State.wishRewards);
    expect(putV12.data.state.chinese.classicalIds).toEqual(
      fullV12State.chinese.classicalIds,
    );
    expect(putV12.data.state.chinese.wordClinicStats).toEqual(
      fullV12State.chinese.wordClinicStats,
    );
    expect(Object.keys(putV12.data.state.preferences)).toEqual([
      'soundEnabled',
      'eyeCareMode',
    ]);
    for (const secretSlot of ['_examSprint', '_wishRewards']) {
      expect(
        Object.hasOwn(
          putV12.data.state.preferences as unknown as Record<string, unknown>,
          secretSlot,
        ),
      ).toBe(false);
    }

    // 4c. POST merge 同考期并集 + wishRewards 终态覆盖 pending + classicalIds 并集 + wordClinicStats 取 max
    const mergeV12 = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'POST', `/api/portal/children/${child.id}/merge`, {
      state: {
        ...createEmptyPortalState(5),
        examSprint: {
          enabled: true,
          examTitle: '期末总复习',
          examDate: '2027-01-15',
          focusSubjects: ['math', 'chinese', 'english'],
          completedDays: [4, 5],
          updatedAt: '2026-12-17T10:00:00Z',
        },
        wishRewards: {
          enabled: true,
          wishes: [
            {
              id: 'wish-icecream',
              title: '周末冰淇淋',
              costStars: 30,
              icon: 'ice-cream',
              active: true,
            },
          ],
          redemptions: [
            {
              id: 'red-older',
              wishId: 'wish-icecream',
              wishTitle: '周末冰淇淋',
              costStars: 30,
              status: 'redeemed',
              requestedAt: '2026-12-15T10:00:00Z',
              redeemedAt: '2026-12-17T09:30:00Z',
            },
          ],
          updatedAt: '2026-12-17T10:00:00Z',
        },
        chinese: {
          ...createEmptyPortalState(5).chinese,
          classicalIds: ['jing-wei', 'wang-rong'],
          wordClinicStats: {
            totalCorrect: 22,
            totalAnswered: 25,
            sessions: 3,
            lastDate: '2026-12-17',
          },
        },
      },
    });
    expect(mergeV12.status).toBe(200);
    expect(mergeV12.data.revision).toBe(3);
    expect(mergeV12.data.state.examSprint).toEqual({
      enabled: true,
      examTitle: '期末总复习',
      examDate: '2027-01-15',
      focusSubjects: ['math', 'chinese', 'english'],
      completedDays: [1, 2, 3, 4, 5],
      updatedAt: '2026-12-17T10:00:00Z',
    });
    expect(
      mergeV12.data.state.wishRewards?.redemptions.find(
        (r) => r.id === 'red-older',
      )?.status,
    ).toBe('redeemed');
    expect(
      mergeV12.data.state.wishRewards?.redemptions.find(
        (r) => r.id === 'red-newer',
      )?.status,
    ).toBe('redeemed');
    expect(mergeV12.data.state.chinese.classicalIds).toEqual([
      'sima-guang',
      'jing-wei',
      'wang-rong',
    ]);
    expect(mergeV12.data.state.chinese.wordClinicStats).toEqual({
      totalCorrect: 22,
      totalAnswered: 25,
      sessions: 4,
      lastDate: '2026-12-17',
    });

    // 4d. GET 确认落库一致且 preferences 干净
    const getV12 = await authedJson<{ state: PortalCloudState }>(
      session,
      'GET',
      `/api/portal/children/${child.id}/state`,
    );
    expect(getV12.status).toBe(200);
    expect(getV12.data.state).toEqual(mergeV12.data.state);
    expect(Object.keys(getV12.data.state.preferences)).toEqual([
      'soundEnabled',
      'eyeCareMode',
    ]);

    // 4e. 拒绝非法格式、超上限、危险键及外部传入内部槽位（400）
    const badV12Payloads = [
      // examSprint 非法学科与非法天数
      {
        ...createEmptyPortalState(5),
        examSprint: {
          enabled: true,
          examTitle: '冲刺',
          examDate: '2027-01-15',
          focusSubjects: ['pe'],
          completedDays: [1],
          updatedAt: '2026-12-17T10:00:00Z',
        },
      },
      {
        ...createEmptyPortalState(5),
        examSprint: {
          enabled: true,
          examTitle: '冲刺',
          examDate: '2027-01-15',
          focusSubjects: ['math'],
          completedDays: [8],
          updatedAt: '2026-12-17T10:00:00Z',
        },
      },
      // wishRewards 星星超范围 / 危险 id / 非法状态
      {
        ...createEmptyPortalState(5),
        wishRewards: {
          enabled: true,
          wishes: [
            {
              id: 'w-1',
              title: '太便宜',
              costStars: 3,
              icon: 'gift',
              active: true,
            },
          ],
          redemptions: [],
          updatedAt: '2026-12-17T10:00:00Z',
        },
      },
      {
        ...createEmptyPortalState(5),
        wishRewards: {
          enabled: true,
          wishes: [
            {
              id: '__proto__',
              title: '危险ID',
              costStars: 20,
              icon: 'gift',
              active: true,
            },
          ],
          redemptions: [],
          updatedAt: '2026-12-17T10:00:00Z',
        },
      },
      {
        ...createEmptyPortalState(5),
        wishRewards: {
          enabled: true,
          wishes: [],
          redemptions: [
            {
              id: 'r-1',
              wishId: 'w-1',
              wishTitle: '非法状态',
              costStars: 20,
              status: 'unknown',
              requestedAt: '2026-12-17T10:00:00Z',
            },
          ],
          updatedAt: '2026-12-17T10:00:00Z',
        },
      },
      // classicalIds 超过 32 条或危险键
      {
        ...createEmptyPortalState(5),
        chinese: {
          ...createEmptyPortalState(5).chinese,
          classicalIds: ['constructor'],
        },
      },
      // preferences 外部传入内部槽位 _examSprint / _wishRewards 应被 strict schema 拒绝
      {
        ...createEmptyPortalState(5),
        preferences: {
          soundEnabled: true,
          eyeCareMode: false,
          _examSprint: { enabled: true },
        },
      },
      {
        ...createEmptyPortalState(5),
        preferences: {
          soundEnabled: true,
          eyeCareMode: false,
          _wishRewards: { enabled: true },
        },
      },
    ];

    for (const badState of badV12Payloads) {
      const badRes = await app.inject({
        method: 'PUT',
        url: `/api/portal/children/${child.id}/state`,
        headers: {
          cookie: session.cookie,
          origin,
          'x-csrf-token': session.csrfToken,
          'content-type': 'application/json',
        },
        payload: JSON.stringify({ baseRevision: 3, state: badState }),
      });
      expect(badRes.statusCode).toBe(400);
    }
  });

  it('test_v13_studyMinutesByDate_cultureCardIds_sentenceCraftStats_reciteReviewMap_sync_and_merge', async () => {
    // 1. 老版本 payload（不含任何 v13 新增字段）100% 兼容
    const legacyV12Payload = {
      ...createEmptyPortalState(5),
      totalStars: 36,
    };
    expect(portalCloudStateSchema.safeParse(legacyV12Payload).success).toBe(
      true,
    );

    // 2. normalize + toPrismaData / rowToPortalCloudState 往返保真 & 隐藏槽位隔离
    const fullV13State = normalizePortalCloudState({
      ...createEmptyPortalState(5),
      totalStars: 96,
      studyMinutesByDate: {
        '2026-12-18': 35,
        '2026-12-19': 50,
        '2026-12-20': 25,
      },
      cultureCardIds: ['  solar-terms-01  ', 'solar-terms-01', 'idiom-02'],
      chinese: {
        ...createEmptyPortalState(5).chinese,
        sentenceCraftStats: {
          totalCorrect: 28, // 故意大于 totalAnswered，归一化时应钳制到 20
          totalAnswered: 20,
          sessions: 4,
          lastDate: '2026-12-20',
        },
        reciteReviewMap: {
          '  poem-jingyesi  ': {
            stage: 2,
            nextReviewDate: '2026-12-23',
            lastReviewedAt: '2026-12-20T08:00:00Z',
            reviewCount: 3,
          },
          'cls-sima-guang': {
            stage: 1,
            nextReviewDate: '2026-12-22',
            lastReviewedAt: '2026-12-19T12:00:00Z',
            reviewCount: 1,
          },
        },
      },
    });

    expect(fullV13State.studyMinutesByDate).toEqual({
      '2026-12-20': 25,
      '2026-12-19': 50,
      '2026-12-18': 35,
    });
    expect(fullV13State.cultureCardIds).toEqual([
      'solar-terms-01',
      'idiom-02',
    ]);
    expect(fullV13State.chinese.sentenceCraftStats).toEqual({
      totalCorrect: 20,
      totalAnswered: 20,
      sessions: 4,
      lastDate: '2026-12-20',
    });
    expect(fullV13State.chinese.reciteReviewMap).toEqual({
      'poem-jingyesi': {
        stage: 2,
        nextReviewDate: '2026-12-23',
        lastReviewedAt: '2026-12-20T08:00:00Z',
        reviewCount: 3,
      },
      'cls-sima-guang': {
        stage: 1,
        nextReviewDate: '2026-12-22',
        lastReviewedAt: '2026-12-19T12:00:00Z',
        reviewCount: 1,
      },
    });

    const now = new Date('2026-12-20T09:00:00Z');
    const prismaData = toPrismaData(fullV13State, 1, now);
    const persistedPrefs = prismaData.preferences as Record<string, unknown>;
    expect(persistedPrefs._studyMinutesByDate).toEqual(
      fullV13State.studyMinutesByDate,
    );
    expect(persistedPrefs._cultureCardIds).toEqual(fullV13State.cultureCardIds);

    const roundTripped = rowToPortalCloudState(
      {
        currentGrade: prismaData.currentGrade,
        totalStars: prismaData.totalStars,
        teacherRoundsCompleted: prismaData.teacherRoundsCompleted,
        completedLevels: JSON.parse(
          JSON.stringify(prismaData.completedLevels),
        ) as never,
        chineseState: JSON.parse(
          JSON.stringify(prismaData.chineseState),
        ) as never,
        dailyPlayDates: prismaData.dailyPlayDates,
        preferences: JSON.parse(
          JSON.stringify(prismaData.preferences),
        ) as never,
        revision: prismaData.revision,
        updatedAt: prismaData.updatedAt,
      },
      5,
    );
    expect(roundTripped).toEqual(fullV13State);
    expect(Object.keys(roundTripped.preferences)).toEqual([
      'soundEnabled',
      'eyeCareMode',
    ]);

    // 3. 纯函数合并规则深度验证
    // 3a. studyMinutesByDate：同日取 max，合并超 14 天裁剪最旧日期
    const cloudStudy: Record<string, number> = {};
    const incomingStudy: Record<string, number> = {};
    for (let day = 1; day <= 10; day += 1) {
      cloudStudy[`2026-12-${String(day).padStart(2, '0')}`] = day * 3;
    }
    for (let day = 8; day <= 18; day += 1) {
      incomingStudy[`2026-12-${String(day).padStart(2, '0')}`] = 20;
    }
    // 12-09 云端 27 > 本地 20；12-08 云端 24 > 本地 20；12-10 云端 30 > 本地 20；12-18 仅本地 20
    incomingStudy['2026-12-09'] = 42; // 本地 42 > 云端 27

    // 3b. cultureCardIds：两端并集去重上限 48
    const cloudCards = Array.from({ length: 30 }, (_, i) => `card-c-${i}`);
    const incomingCards = [
      'card-c-0',
      'card-c-1',
      ...Array.from({ length: 28 }, (_, i) => `card-i-${i}`),
    ];

    // 3c. sentenceCraftStats：各项取 max（且保证 totalCorrect <= totalAnswered），lastDate 取较新
    // 3d. reciteReviewMap：同篇目 reviewCount 较大胜出；相同时 lastReviewedAt 较新胜出；上限 40 篇
    const cloudRecite: Record<
      string,
      {
        stage: number;
        nextReviewDate: string;
        lastReviewedAt: string;
        reviewCount: number;
      }
    > = {
      'poem-conflict-count': {
        stage: 3,
        nextReviewDate: '2026-12-27',
        lastReviewedAt: '2026-12-18T10:00:00Z',
        reviewCount: 5,
      },
      'poem-conflict-time': {
        stage: 2,
        nextReviewDate: '2026-12-23',
        lastReviewedAt: '2026-12-19T08:00:00Z',
        reviewCount: 3,
      },
    };
    const incomingRecite: Record<
      string,
      {
        stage: number;
        nextReviewDate: string;
        lastReviewedAt: string;
        reviewCount: number;
      }
    > = {
      'poem-conflict-count': {
        stage: 2,
        nextReviewDate: '2026-12-24',
        lastReviewedAt: '2026-12-20T12:00:00Z',
        reviewCount: 4, // 虽时间更新但 reviewCount 更小，应保留云端 5
      },
      'poem-conflict-time': {
        stage: 3,
        nextReviewDate: '2026-12-26',
        lastReviewedAt: '2026-12-20T15:00:00Z',
        reviewCount: 3, // reviewCount 相同但时间更新，应取本地
      },
    };
    for (let i = 0; i < 24; i += 1) {
      cloudRecite[`poem-c-${String(i).padStart(2, '0')}`] = {
        stage: 1,
        nextReviewDate: '2026-12-25',
        lastReviewedAt: `2026-11-${String((i % 24) + 1).padStart(2, '0')}T10:00:00Z`,
        reviewCount: 1,
      };
    }
    for (let i = 0; i < 22; i += 1) {
      incomingRecite[`poem-i-${String(i).padStart(2, '0')}`] = {
        stage: 2,
        nextReviewDate: '2026-12-28',
        lastReviewedAt: `2026-12-${String((i % 22) + 1).padStart(2, '0')}T10:00:00Z`,
        reviewCount: 2,
      };
    }

    const v13Merged = mergePortalStates(
      {
        ...createEmptyPortalState(5),
        studyMinutesByDate: cloudStudy,
        cultureCardIds: cloudCards,
        chinese: {
          ...createEmptyPortalState(5).chinese,
          sentenceCraftStats: {
            totalCorrect: 26,
            totalAnswered: 30,
            sessions: 8,
            lastDate: '2026-12-20',
          },
          reciteReviewMap: cloudRecite,
        },
      },
      {
        ...createEmptyPortalState(5),
        studyMinutesByDate: incomingStudy,
        cultureCardIds: incomingCards,
        chinese: {
          ...createEmptyPortalState(5).chinese,
          sentenceCraftStats: {
            totalCorrect: 22,
            totalAnswered: 35,
            sessions: 6,
            lastDate: '2026-12-19',
          },
          reciteReviewMap: incomingRecite,
        },
      },
    );

    // studyMinutesByDate：仅保留最近 14 天（2026-12-05..2026-12-18）
    const mergedStudyKeys = Object.keys(
      v13Merged.studyMinutesByDate ?? {},
    ).sort();
    expect(mergedStudyKeys).toHaveLength(14);
    expect(mergedStudyKeys[0]).toBe('2026-12-05');
    expect(mergedStudyKeys[mergedStudyKeys.length - 1]).toBe('2026-12-18');
    expect(v13Merged.studyMinutesByDate?.['2026-12-08']).toBe(24);
    expect(v13Merged.studyMinutesByDate?.['2026-12-09']).toBe(42);
    expect(v13Merged.studyMinutesByDate?.['2026-12-10']).toBe(30);
    expect(v13Merged.studyMinutesByDate?.['2026-12-18']).toBe(20);

    // cultureCardIds：去重并集上限 48
    expect(v13Merged.cultureCardIds).toHaveLength(48);
    expect(v13Merged.cultureCardIds?.includes('card-c-0')).toBe(true);
    expect(v13Merged.cultureCardIds?.includes('card-i-0')).toBe(true);

    // sentenceCraftStats
    expect(v13Merged.chinese.sentenceCraftStats).toEqual({
      totalCorrect: 26,
      totalAnswered: 35,
      sessions: 8,
      lastDate: '2026-12-20',
    });

    // reciteReviewMap：上限 40，冲突按 reviewCount / lastReviewedAt 裁决
    expect(Object.keys(v13Merged.chinese.reciteReviewMap ?? {})).toHaveLength(
      40,
    );
    expect(
      v13Merged.chinese.reciteReviewMap?.['poem-conflict-count'],
    ).toEqual({
      stage: 3,
      nextReviewDate: '2026-12-27',
      lastReviewedAt: '2026-12-18T10:00:00Z',
      reviewCount: 5,
    });
    expect(v13Merged.chinese.reciteReviewMap?.['poem-conflict-time']).toEqual({
      stage: 3,
      nextReviewDate: '2026-12-26',
      lastReviewedAt: '2026-12-20T15:00:00Z',
      reviewCount: 3,
    });

    // 4. HTTP 全链路测试：老客户端兼容、PUT/GET、POST merge、对外 preferences 干净、非法输入 400
    const { user: dad, family } = await seedUserWithFamily(
      'dad-v13-sync@test.local',
      '爸爸',
      'v13云同步之家',
      ownerPassword,
    );
    const child = await env.db.child.create({
      data: {
        parentId: dad.id,
        familyId: family.id,
        nickname: '小羊驼五年级v13',
        grade: 5,
      },
    });
    const session = await loginAs('dad-v13-sync@test.local', ownerPassword);

    // 4a. 老客户端无 v13 字段 PUT 正常通过
    const legacyPut = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'PUT', `/api/portal/children/${child.id}/state`, {
      baseRevision: 0,
      state: legacyV12Payload,
    });
    expect(legacyPut.status).toBe(200);
    expect(legacyPut.data.revision).toBe(1);
    expect(legacyPut.data.state.studyMinutesByDate).toBeUndefined();
    expect(legacyPut.data.state.cultureCardIds).toBeUndefined();
    expect(legacyPut.data.state.chinese.sentenceCraftStats).toBeUndefined();
    expect(legacyPut.data.state.chinese.reciteReviewMap).toBeUndefined();

    // 4b. 写入完整 v13 状态，对外 preferences 严禁泄露内部槽位
    const putV13 = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'PUT', `/api/portal/children/${child.id}/state`, {
      baseRevision: 1,
      state: fullV13State,
    });
    expect(putV13.status).toBe(200);
    expect(putV13.data.revision).toBe(2);
    expect(putV13.data.state.studyMinutesByDate).toEqual(
      fullV13State.studyMinutesByDate,
    );
    expect(putV13.data.state.cultureCardIds).toEqual(
      fullV13State.cultureCardIds,
    );
    expect(putV13.data.state.chinese.sentenceCraftStats).toEqual(
      fullV13State.chinese.sentenceCraftStats,
    );
    expect(putV13.data.state.chinese.reciteReviewMap).toEqual(
      fullV13State.chinese.reciteReviewMap,
    );
    expect(Object.keys(putV13.data.state.preferences)).toEqual([
      'soundEnabled',
      'eyeCareMode',
    ]);
    for (const secretSlot of ['_studyMinutesByDate', '_cultureCardIds']) {
      expect(
        Object.hasOwn(
          putV13.data.state.preferences as unknown as Record<string, unknown>,
          secretSlot,
        ),
      ).toBe(false);
    }

    // 4c. POST merge 跨设备合并
    const mergeV13 = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'POST', `/api/portal/children/${child.id}/merge`, {
      state: {
        ...createEmptyPortalState(5),
        studyMinutesByDate: {
          '2026-12-19': 40, // 小于云端 50，应保留 50
          '2026-12-20': 65, // 大于云端 25，应更新为 65
          '2026-12-21': 30,
        },
        cultureCardIds: ['idiom-02', 'festival-03'],
        chinese: {
          ...createEmptyPortalState(5).chinese,
          sentenceCraftStats: {
            totalCorrect: 24,
            totalAnswered: 28,
            sessions: 3,
            lastDate: '2026-12-21',
          },
          reciteReviewMap: {
            'poem-jingyesi': {
              stage: 3,
              nextReviewDate: '2026-12-27',
              lastReviewedAt: '2026-12-21T08:00:00Z',
              reviewCount: 4,
            },
            'cls-sima-guang': {
              stage: 1,
              nextReviewDate: '2026-12-22',
              lastReviewedAt: '2026-12-18T10:00:00Z',
              reviewCount: 1, // 同 reviewCount 但比云端旧，保留云端
            },
            'poem-chunxiao': {
              stage: 0,
              nextReviewDate: '2026-12-22',
              lastReviewedAt: '',
              reviewCount: 0,
            },
          },
        },
      },
    });
    expect(mergeV13.status).toBe(200);
    expect(mergeV13.data.revision).toBe(3);
    expect(mergeV13.data.state.studyMinutesByDate).toEqual({
      '2026-12-21': 30,
      '2026-12-20': 65,
      '2026-12-19': 50,
      '2026-12-18': 35,
    });
    expect(mergeV13.data.state.cultureCardIds).toEqual([
      'solar-terms-01',
      'idiom-02',
      'festival-03',
    ]);
    expect(mergeV13.data.state.chinese.sentenceCraftStats).toEqual({
      totalCorrect: 24,
      totalAnswered: 28,
      sessions: 4,
      lastDate: '2026-12-21',
    });
    expect(mergeV13.data.state.chinese.reciteReviewMap).toEqual({
      'poem-jingyesi': {
        stage: 3,
        nextReviewDate: '2026-12-27',
        lastReviewedAt: '2026-12-21T08:00:00Z',
        reviewCount: 4,
      },
      'cls-sima-guang': {
        stage: 1,
        nextReviewDate: '2026-12-22',
        lastReviewedAt: '2026-12-19T12:00:00Z',
        reviewCount: 1,
      },
      'poem-chunxiao': {
        stage: 0,
        nextReviewDate: '2026-12-22',
        lastReviewedAt: '',
        reviewCount: 0,
      },
    });

    // 4d. GET 确认落库一致且 preferences 干净
    const getV13 = await authedJson<{ state: PortalCloudState }>(
      session,
      'GET',
      `/api/portal/children/${child.id}/state`,
    );
    expect(getV13.status).toBe(200);
    expect(getV13.data.state).toEqual(mergeV13.data.state);
    expect(Object.keys(getV13.data.state.preferences)).toEqual([
      'soundEnabled',
      'eyeCareMode',
    ]);

    // 4e. 拒绝非法输入、超上限、危险键及外部传入内部槽位（400）
    const fifteenDaysStudy: Record<string, number> = {};
    for (let day = 1; day <= 15; day += 1) {
      fifteenDaysStudy[`2026-12-${String(day).padStart(2, '0')}`] = 10;
    }
    const fortyOneRecite: Record<
      string,
      {
        stage: number;
        nextReviewDate: string;
        lastReviewedAt: string;
        reviewCount: number;
      }
    > = {};
    for (let i = 0; i < 41; i += 1) {
      fortyOneRecite[`poem-${i}`] = {
        stage: 1,
        nextReviewDate: '2026-12-25',
        lastReviewedAt: '2026-12-20T08:00:00Z',
        reviewCount: 1,
      };
    }

    const badV13Payloads = [
      // studyMinutesByDate 非法日期键 / 超 480 / 负数 / 超 14 天
      {
        ...createEmptyPortalState(5),
        studyMinutesByDate: { '2026/12/20': 15 },
      },
      {
        ...createEmptyPortalState(5),
        studyMinutesByDate: { '2026-12-20': 481 },
      },
      {
        ...createEmptyPortalState(5),
        studyMinutesByDate: { '2026-12-20': -1 },
      },
      {
        ...createEmptyPortalState(5),
        studyMinutesByDate: fifteenDaysStudy,
      },
      // cultureCardIds 危险键 / 超 48 条 / 空字符串
      {
        ...createEmptyPortalState(5),
        cultureCardIds: ['constructor'],
      },
      {
        ...createEmptyPortalState(5),
        cultureCardIds: Array.from({ length: 49 }, (_, i) => `card-${i}`),
      },
      {
        ...createEmptyPortalState(5),
        cultureCardIds: ['   '],
      },
      // chinese.sentenceCraftStats 超 100000 / 非法 lastDate / 多余字段
      {
        ...createEmptyPortalState(5),
        chinese: {
          ...createEmptyPortalState(5).chinese,
          sentenceCraftStats: {
            totalCorrect: 100_001,
            totalAnswered: 100_001,
            sessions: 1,
            lastDate: '2026-12-20',
          },
        },
      },
      {
        ...createEmptyPortalState(5),
        chinese: {
          ...createEmptyPortalState(5).chinese,
          sentenceCraftStats: {
            totalCorrect: 5,
            totalAnswered: 5,
            sessions: 1,
            lastDate: '2026/12/20',
          },
        },
      },
      {
        ...createEmptyPortalState(5),
        chinese: {
          ...createEmptyPortalState(5).chinese,
          sentenceCraftStats: {
            totalCorrect: 5,
            totalAnswered: 5,
            sessions: 1,
            lastDate: '',
            extraField: true,
          },
        },
      },
      // chinese.reciteReviewMap 非法 stage / reviewCount / nextReviewDate / 危险键 / 超 40 篇
      {
        ...createEmptyPortalState(5),
        chinese: {
          ...createEmptyPortalState(5).chinese,
          reciteReviewMap: {
            'poem-1': {
              stage: 7,
              nextReviewDate: '2026-12-25',
              lastReviewedAt: '',
              reviewCount: 1,
            },
          },
        },
      },
      {
        ...createEmptyPortalState(5),
        chinese: {
          ...createEmptyPortalState(5).chinese,
          reciteReviewMap: {
            'poem-1': {
              stage: 1,
              nextReviewDate: '2026-12-25',
              lastReviewedAt: '',
              reviewCount: 501,
            },
          },
        },
      },
      {
        ...createEmptyPortalState(5),
        chinese: {
          ...createEmptyPortalState(5).chinese,
          reciteReviewMap: {
            'poem-1': {
              stage: 1,
              nextReviewDate: 'invalid-date',
              lastReviewedAt: '',
              reviewCount: 1,
            },
          },
        },
      },
      {
        ...createEmptyPortalState(5),
        chinese: {
          ...createEmptyPortalState(5).chinese,
          reciteReviewMap: {
            constructor: {
              stage: 1,
              nextReviewDate: '2026-12-25',
              lastReviewedAt: '',
              reviewCount: 1,
            },
          },
        },
      },
      {
        ...createEmptyPortalState(5),
        chinese: {
          ...createEmptyPortalState(5).chinese,
          reciteReviewMap: fortyOneRecite,
        },
      },
      // preferences 外部传入内部槽位 _studyMinutesByDate / _cultureCardIds 应被 strict schema 拒绝
      {
        ...createEmptyPortalState(5),
        preferences: {
          soundEnabled: true,
          eyeCareMode: false,
          _studyMinutesByDate: { '2026-12-20': 10 },
        },
      },
      {
        ...createEmptyPortalState(5),
        preferences: {
          soundEnabled: true,
          eyeCareMode: false,
          _cultureCardIds: ['card-1'],
        },
      },
    ];

    for (const badState of badV13Payloads) {
      const badRes = await app.inject({
        method: 'PUT',
        url: `/api/portal/children/${child.id}/state`,
        headers: {
          cookie: session.cookie,
          origin,
          'x-csrf-token': session.csrfToken,
          'content-type': 'application/json',
        },
        payload: JSON.stringify({ baseRevision: 3, state: badState }),
      });
      expect(badRes.statusCode).toBe(400);
    }
  });

  it('test_v14_charAnnotationStats_and_mistakeClearDates_sync_and_merge', async () => {
    // 1. 老版本 payload（不含任何 v14 新增字段）100% 兼容
    const legacyV13Payload = {
      ...createEmptyPortalState(4),
      totalStars: 24,
    };
    expect(portalCloudStateSchema.safeParse(legacyV13Payload).success).toBe(
      true,
    );

    // 2. Zod 解析校验：合法 v14 payload 通过，非法约束被拒绝
    const validV14Payload: PortalCloudState = {
      ...createEmptyPortalState(4),
      totalStars: 48,
      mistakeClearDates: ['2026-12-20', '2026-12-21', '2026-12-22'],
      chinese: {
        ...createEmptyPortalState(4).chinese,
        charAnnotationStats: {
          totalCorrect: 9,
          totalAnswered: 10,
          sessions: 2,
          masteredIds: ['char-01', 'ann-02'],
          lastDate: '2026-12-22',
        },
      },
    };
    expect(portalCloudStateSchema.safeParse(validV14Payload).success).toBe(
      true,
    );

    // totalCorrect > totalAnswered 应被 Zod 拒绝
    expect(
      portalCloudStateSchema.safeParse({
        ...validV14Payload,
        chinese: {
          ...validV14Payload.chinese,
          charAnnotationStats: {
            totalCorrect: 11,
            totalAnswered: 10,
            sessions: 2,
            masteredIds: ['char-01'],
            lastDate: '2026-12-22',
          },
        },
      }).success,
    ).toBe(false);

    // 3. 归一化非法值裁剪 + toPrismaData / rowToPortalCloudState 往返与 _mistakeClearDates 剥离
    const sixtyFiveDates = Array.from({ length: 65 }, (_, idx) => {
      const base = new Date(Date.UTC(2026, 9, 1 + idx));
      return base.toISOString().slice(0, 10);
    });
    const normalizedV14 = normalizePortalCloudState({
      ...createEmptyPortalState(4),
      totalStars: 60,
      mistakeClearDates: [
        'invalid-date',
        '2026/12/01',
        ...sixtyFiveDates.slice().reverse(),
        sixtyFiveDates[64]!,
      ],
      chinese: {
        ...createEmptyPortalState(4).chinese,
        charAnnotationStats: {
          totalCorrect: 250_000, // 超过上限且大于 totalAnswered，应先钳制到 100000 并 <= totalAnswered
          totalAnswered: 18,
          sessions: -3, // 负数应裁剪到 0
          masteredIds: [
            '  char-01  ',
            '',
            '   ',
            'constructor',
            'char-01',
            'x'.repeat(50), // 超过 40 字符裁剪到 40
            'ann-02',
          ],
          lastDate: '2026/12/22', // 非法日期裁剪为空串
        },
      },
    });

    expect(normalizedV14.mistakeClearDates).toEqual(sixtyFiveDates.slice(-60));
    expect(normalizedV14.chinese.charAnnotationStats).toEqual({
      totalCorrect: 18,
      totalAnswered: 18,
      sessions: 0,
      masteredIds: ['char-01', 'x'.repeat(40), 'ann-02'],
      lastDate: '',
    });

    // 写入 Prisma JSONB 后，_mistakeClearDates 存在 preferences JSONB 中，但对外反序列化严格剥离
    const now = new Date('2026-12-22T03:00:00Z');
    const prismaData = toPrismaData(validV14Payload, 1, now);
    const persistedPrefs = prismaData.preferences as Record<string, unknown>;
    expect(persistedPrefs._mistakeClearDates).toEqual(
      validV14Payload.mistakeClearDates,
    );
    expect(
      (prismaData.chineseState as Record<string, unknown>).charAnnotationStats,
    ).toEqual(validV14Payload.chinese.charAnnotationStats);

    // 即使数据库中 preferences 同时污染了 _mistakeClearDates 与 mistakeClearDates，对外 preferences 也必须严格剥离
    const pollutedRowPrefs = {
      ...persistedPrefs,
      mistakeClearDates: ['2026-12-19'],
    };
    const roundTripped = rowToPortalCloudState(
      {
        currentGrade: prismaData.currentGrade,
        totalStars: prismaData.totalStars,
        teacherRoundsCompleted: prismaData.teacherRoundsCompleted,
        completedLevels: JSON.parse(
          JSON.stringify(prismaData.completedLevels),
        ) as never,
        chineseState: JSON.parse(
          JSON.stringify(prismaData.chineseState),
        ) as never,
        dailyPlayDates: prismaData.dailyPlayDates,
        preferences: JSON.parse(JSON.stringify(pollutedRowPrefs)) as never,
        revision: prismaData.revision,
        updatedAt: prismaData.updatedAt,
      },
      4,
    );
    expect(roundTripped).toEqual(validV14Payload);
    expect(Object.keys(roundTripped.preferences)).toEqual([
      'soundEnabled',
      'eyeCareMode',
    ]);
    expect(
      Object.hasOwn(
        roundTripped.preferences as unknown as Record<string, unknown>,
        '_mistakeClearDates',
      ),
    ).toBe(false);
    expect(
      Object.hasOwn(
        roundTripped.preferences as unknown as Record<string, unknown>,
        'mistakeClearDates',
      ),
    ).toBe(false);

    // 4. 双向合并：charAnnotationStats (max + masteredIds 并集去重上限 120 + 较晚 lastDate) & mistakeClearDates (并集去重升序截断 60 天)
    const cloudMastered = Array.from({ length: 80 }, (_, i) => `char-c-${i}`);
    const incomingMastered = [
      'char-c-0',
      'char-c-1',
      ...Array.from({ length: 60 }, (_, i) => `char-i-${i}`),
    ];
    const cloudClearDates = sixtyFiveDates.slice(0, 40);
    const incomingClearDates = [
      sixtyFiveDates[35]!,
      sixtyFiveDates[39]!,
      ...sixtyFiveDates.slice(40, 65),
    ];

    const v14Merged = mergePortalStates(
      {
        ...createEmptyPortalState(4),
        mistakeClearDates: cloudClearDates,
        chinese: {
          ...createEmptyPortalState(4).chinese,
          charAnnotationStats: {
            totalCorrect: 18,
            totalAnswered: 20,
            sessions: 5,
            masteredIds: cloudMastered,
            lastDate: '2026-12-20',
          },
        },
      },
      {
        ...createEmptyPortalState(4),
        mistakeClearDates: incomingClearDates,
        chinese: {
          ...createEmptyPortalState(4).chinese,
          charAnnotationStats: {
            totalCorrect: 15,
            totalAnswered: 24,
            sessions: 3,
            masteredIds: incomingMastered,
            lastDate: '2026-12-22',
          },
        },
      },
    );

    expect(v14Merged.mistakeClearDates).toEqual(sixtyFiveDates.slice(-60));
    expect(v14Merged.mistakeClearDates).toHaveLength(60);
    expect(v14Merged.chinese.charAnnotationStats?.totalCorrect).toBe(18);
    expect(v14Merged.chinese.charAnnotationStats?.totalAnswered).toBe(24);
    expect(v14Merged.chinese.charAnnotationStats?.sessions).toBe(5);
    expect(v14Merged.chinese.charAnnotationStats?.lastDate).toBe('2026-12-22');
    expect(v14Merged.chinese.charAnnotationStats?.masteredIds).toHaveLength(
      120,
    );
    expect(
      v14Merged.chinese.charAnnotationStats?.masteredIds.slice(0, 3),
    ).toEqual(['char-c-0', 'char-c-1', 'char-c-2']);
    expect(
      v14Merged.chinese.charAnnotationStats?.masteredIds.slice(80, 83),
    ).toEqual(['char-i-0', 'char-i-1', 'char-i-2']);

    // 5. HTTP 全链路测试：老客户端兼容、PUT/GET、POST merge、对外 preferences 干净、非法输入 400
    const { user: dad, family } = await seedUserWithFamily(
      'dad-v14-sync@test.local',
      '爸爸',
      'v14云同步之家',
      ownerPassword,
    );
    const child = await env.db.child.create({
      data: {
        parentId: dad.id,
        familyId: family.id,
        nickname: '小羊驼四年级v14',
        grade: 4,
      },
    });
    const session = await loginAs('dad-v14-sync@test.local', ownerPassword);

    // 5a. 老客户端无 v14 字段 PUT 正常通过
    const legacyPut = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'PUT', `/api/portal/children/${child.id}/state`, {
      baseRevision: 0,
      state: legacyV13Payload,
    });
    expect(legacyPut.status).toBe(200);
    expect(legacyPut.data.revision).toBe(1);
    expect(legacyPut.data.state.mistakeClearDates).toBeUndefined();
    expect(legacyPut.data.state.chinese.charAnnotationStats).toBeUndefined();

    // 5b. PUT 完整 v14 状态，对外 preferences 严禁泄露 _mistakeClearDates / mistakeClearDates
    const putV14 = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'PUT', `/api/portal/children/${child.id}/state`, {
      baseRevision: 1,
      state: validV14Payload,
    });
    expect(putV14.status).toBe(200);
    expect(putV14.data.revision).toBe(2);
    expect(putV14.data.state.mistakeClearDates).toEqual(
      validV14Payload.mistakeClearDates,
    );
    expect(putV14.data.state.chinese.charAnnotationStats).toEqual(
      validV14Payload.chinese.charAnnotationStats,
    );
    expect(Object.keys(putV14.data.state.preferences)).toEqual([
      'soundEnabled',
      'eyeCareMode',
    ]);

    // 5c. POST merge 跨设备双向合并
    const mergeV14 = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'POST', `/api/portal/children/${child.id}/merge`, {
      state: {
        ...createEmptyPortalState(4),
        mistakeClearDates: ['2026-12-21', '2026-12-23'],
        chinese: {
          ...createEmptyPortalState(4).chinese,
          charAnnotationStats: {
            totalCorrect: 12,
            totalAnswered: 15,
            sessions: 4,
            masteredIds: ['ann-02', 'char-03'],
            lastDate: '2026-12-23',
          },
        },
      },
    });
    expect(mergeV14.status).toBe(200);
    expect(mergeV14.data.revision).toBe(3);
    expect(mergeV14.data.state.mistakeClearDates).toEqual([
      '2026-12-20',
      '2026-12-21',
      '2026-12-22',
      '2026-12-23',
    ]);
    expect(mergeV14.data.state.chinese.charAnnotationStats).toEqual({
      totalCorrect: 12,
      totalAnswered: 15,
      sessions: 4,
      masteredIds: ['char-01', 'ann-02', 'char-03'],
      lastDate: '2026-12-23',
    });

    // 5d. GET 确认落库一致且 preferences 干净
    const getV14 = await authedJson<{ state: PortalCloudState }>(
      session,
      'GET',
      `/api/portal/children/${child.id}/state`,
    );
    expect(getV14.status).toBe(200);
    expect(getV14.data.state).toEqual(mergeV14.data.state);
    expect(Object.keys(getV14.data.state.preferences)).toEqual([
      'soundEnabled',
      'eyeCareMode',
    ]);

    // 5e. 拒绝非法输入、超上限、危险键及外部传入内部槽位（400）
    const badV14Payloads = [
      // charAnnotationStats totalCorrect > totalAnswered
      {
        ...createEmptyPortalState(4),
        chinese: {
          ...createEmptyPortalState(4).chinese,
          charAnnotationStats: {
            totalCorrect: 6,
            totalAnswered: 5,
            sessions: 1,
            masteredIds: ['char-01'],
            lastDate: '2026-12-22',
          },
        },
      },
      // charAnnotationStats 超 100000
      {
        ...createEmptyPortalState(4),
        chinese: {
          ...createEmptyPortalState(4).chinese,
          charAnnotationStats: {
            totalCorrect: 100_001,
            totalAnswered: 100_001,
            sessions: 1,
            masteredIds: [],
            lastDate: '',
          },
        },
      },
      // charAnnotationStats masteredIds 含空串 / 超 40 字符 / 危险键 / 超 120 项
      {
        ...createEmptyPortalState(4),
        chinese: {
          ...createEmptyPortalState(4).chinese,
          charAnnotationStats: {
            totalCorrect: 1,
            totalAnswered: 1,
            sessions: 1,
            masteredIds: ['   '],
            lastDate: '2026-12-22',
          },
        },
      },
      {
        ...createEmptyPortalState(4),
        chinese: {
          ...createEmptyPortalState(4).chinese,
          charAnnotationStats: {
            totalCorrect: 1,
            totalAnswered: 1,
            sessions: 1,
            masteredIds: ['a'.repeat(41)],
            lastDate: '2026-12-22',
          },
        },
      },
      {
        ...createEmptyPortalState(4),
        chinese: {
          ...createEmptyPortalState(4).chinese,
          charAnnotationStats: {
            totalCorrect: 1,
            totalAnswered: 1,
            sessions: 1,
            masteredIds: ['constructor'],
            lastDate: '2026-12-22',
          },
        },
      },
      {
        ...createEmptyPortalState(4),
        chinese: {
          ...createEmptyPortalState(4).chinese,
          charAnnotationStats: {
            totalCorrect: 1,
            totalAnswered: 1,
            sessions: 1,
            masteredIds: Array.from({ length: 121 }, (_, i) => `char-${i}`),
            lastDate: '2026-12-22',
          },
        },
      },
      // charAnnotationStats 非法 lastDate / 多余字段
      {
        ...createEmptyPortalState(4),
        chinese: {
          ...createEmptyPortalState(4).chinese,
          charAnnotationStats: {
            totalCorrect: 1,
            totalAnswered: 1,
            sessions: 1,
            masteredIds: ['char-01'],
            lastDate: '2026/12/22',
          },
        },
      },
      {
        ...createEmptyPortalState(4),
        chinese: {
          ...createEmptyPortalState(4).chinese,
          charAnnotationStats: {
            totalCorrect: 1,
            totalAnswered: 1,
            sessions: 1,
            masteredIds: [],
            lastDate: '',
            extraField: 1,
          },
        },
      },
      // mistakeClearDates 非法日期格式 / 超过 60 天
      {
        ...createEmptyPortalState(4),
        mistakeClearDates: ['2026/12/22'],
      },
      {
        ...createEmptyPortalState(4),
        mistakeClearDates: sixtyFiveDates.slice(0, 61),
      },
      // preferences 外部传入内部槽位 _mistakeClearDates / mistakeClearDates 应被 strict schema 拒绝
      {
        ...createEmptyPortalState(4),
        preferences: {
          soundEnabled: true,
          eyeCareMode: false,
          _mistakeClearDates: ['2026-12-22'],
        },
      },
      {
        ...createEmptyPortalState(4),
        preferences: {
          soundEnabled: true,
          eyeCareMode: false,
          mistakeClearDates: ['2026-12-22'],
        },
      },
    ];

    for (const badState of badV14Payloads) {
      const badRes = await app.inject({
        method: 'PUT',
        url: `/api/portal/children/${child.id}/state`,
        headers: {
          cookie: session.cookie,
          origin,
          'x-csrf-token': session.csrfToken,
          'content-type': 'application/json',
        },
        payload: JSON.stringify({ baseRevision: 3, state: badState }),
      });
      expect(badRes.statusCode).toBe(400);
    }

    // 6. 前端 progressStore 契约验证：recordCharAnnotationSession / recordMistakeSprintClear / 序列化反序列化与切娃隔离
    let local = createDefaultState();
    // 正确率 < 50% 不发星，但累加战绩并写入 dailyPlayDates
    local = recordCharAnnotationSession(local, {
      correct: 1,
      total: 4,
      masteredIds: ['  char-01  ', '', 'char-01'],
      dateStr: '2026-12-20',
    });
    expect(local.totalStars).toBe(0);
    expect(local.dailyPlayDates).toContain('2026-12-20');
    expect(local.chinese.charAnnotationStats).toEqual({
      totalCorrect: 1,
      totalAnswered: 4,
      sessions: 1,
      masteredIds: ['char-01'],
      lastDate: '2026-12-20',
    });

    // 正确率 >= 50% 奖 +1 星，合并 masteredIds 并更新 lastDate
    local = recordCharAnnotationSession(local, {
      correct: 2,
      total: 4,
      masteredIds: ['char-01', 'ann-02'],
      dateStr: '2026-12-22',
    });
    expect(local.totalStars).toBe(1);
    expect(local.chinese.charAnnotationStats).toEqual({
      totalCorrect: 3,
      totalAnswered: 8,
      sessions: 2,
      masteredIds: ['char-01', 'ann-02'],
      lastDate: '2026-12-22',
    });

    // recordMistakeSprintClear：首次奖 +2 星，同日幂等不重复发星
    const sprint1 = recordMistakeSprintClear(local, '2026-12-22');
    expect(sprint1.rewardedStars).toBe(2);
    expect(sprint1.alreadyClearedToday).toBe(false);
    expect(sprint1.state.totalStars).toBe(3);
    expect(sprint1.state.mistakeClearDates).toEqual(['2026-12-22']);
    expect(sprint1.state.dailyPlayDates).toContain('2026-12-22');

    const sprintDup = recordMistakeSprintClear(sprint1.state, '2026-12-22');
    expect(sprintDup.rewardedStars).toBe(0);
    expect(sprintDup.alreadyClearedToday).toBe(true);
    expect(sprintDup.state).toBe(sprint1.state);
    expect(sprintDup.state.totalStars).toBe(3);

    // 序列化 -> 云端结构 -> 反序列化 & JSON 备份往返 & 切娃清空
    const cloudPayload = toPortalCloudState(sprint1.state);
    expect(portalCloudStateSchema.safeParse(cloudPayload).success).toBe(true);
    expect(cloudPayload.mistakeClearDates).toEqual(['2026-12-22']);
    expect(cloudPayload.chinese.charAnnotationStats).toEqual({
      totalCorrect: 3,
      totalAnswered: 8,
      sessions: 2,
      masteredIds: ['char-01', 'ann-02'],
      lastDate: '2026-12-22',
    });

    const restoredFromCloud = applyPortalCloudState(
      createDefaultState(),
      cloudPayload,
      '小羊驼',
    );
    expect(restoredFromCloud.mistakeClearDates).toEqual(['2026-12-22']);
    expect(restoredFromCloud.chinese.charAnnotationStats).toEqual(
      cloudPayload.chinese.charAnnotationStats,
    );

    const switchedChild = applyPortalCloudState(
      restoredFromCloud,
      toPortalCloudState(createDefaultState()),
      '二宝',
    );
    expect(switchedChild.mistakeClearDates).toBeUndefined();
    expect(switchedChild.chinese.charAnnotationStats).toBeUndefined();

    const imported = importStateJson(exportStateJson(sprint1.state));
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.state.mistakeClearDates).toEqual(['2026-12-22']);
      expect(imported.state.chinese.charAnnotationStats).toEqual(
        cloudPayload.chinese.charAnnotationStats,
      );
    }
  });

  it('v15: gardenClozeStats & guidedSessionDates sync, merge, strip internal prefs, validate & progressStore contract', async () => {
    // 1. 老客户端（v14 及更早，不含 v15 字段）schema 兼容
    const legacyV14Payload: PortalCloudState = {
      ...createEmptyPortalState(4),
      totalStars: 48,
      mistakeClearDates: ['2026-12-21'],
      dailyPlayDates: ['2026-12-21'],
    };
    expect(portalCloudStateSchema.safeParse(legacyV14Payload).success).toBe(
      true,
    );

    // 2. 合法 v15 payload schema 校验通过
    const validV15Payload: PortalCloudState = {
      ...createEmptyPortalState(4),
      totalStars: 72,
      mistakeClearDates: ['2026-12-20', '2026-12-22'],
      guidedSessionDates: ['2026-12-20', '2026-12-22'],
      chinese: {
        ...createEmptyPortalState(4).chinese,
        gardenClozeStats: {
          totalCorrect: 9,
          totalAnswered: 12,
          sessions: 3,
          masteredIds: ['cloze-u1-01', 'cloze-u2-03'],
          lastDate: '2026-12-22',
        },
      },
      dailyPlayDates: ['2026-12-20', '2026-12-22'],
    };
    expect(portalCloudStateSchema.safeParse(validV15Payload).success).toBe(
      true,
    );

    // 3. 规范化裁剪：gardenClozeStats 64 字符 / 120 上限 / totalCorrect <= totalAnswered & guidedSessionDates 60 天上限
    const sixtyFiveDates = Array.from({ length: 65 }, (_, i) => {
      const base = new Date(Date.UTC(2026, 9, 1 + i));
      const y = base.getUTCFullYear();
      const m = String(base.getUTCMonth() + 1).padStart(2, '0');
      const d = String(base.getUTCDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    });

    const overCapMastered = Array.from(
      { length: 130 },
      (_, i) => `cloze-item-${String(i).padStart(3, '0')}`,
    );
    const normalizedV15 = normalizePortalCloudState({
      ...createEmptyPortalState(4),
      totalStars: 72,
      guidedSessionDates: [
        'invalid-date',
        '2026/12/01',
        ...sixtyFiveDates.slice().reverse(),
        sixtyFiveDates[64]!,
      ],
      chinese: {
        ...createEmptyPortalState(4).chinese,
        gardenClozeStats: {
          totalCorrect: 250_000, // 超过上限且大于 totalAnswered，应钳制到 <= totalAnswered
          totalAnswered: 22,
          sessions: -5, // 负数应规范化为 0
          masteredIds: [
            '  cloze-01  ',
            '',
            '   ',
            'constructor',
            '__proto__',
            'prototype',
            'cloze-01',
            'g'.repeat(80), // 超过 64 字符应裁剪为 64
            ...overCapMastered,
          ],
          lastDate: '2026/12/22', // 非法日期应裁剪为空串
        },
      },
    });

    expect(normalizedV15.guidedSessionDates).toEqual(sixtyFiveDates.slice(-60));
    expect(normalizedV15.guidedSessionDates).toHaveLength(60);
    expect(normalizedV15.chinese.gardenClozeStats?.totalCorrect).toBe(22);
    expect(normalizedV15.chinese.gardenClozeStats?.totalAnswered).toBe(22);
    expect(normalizedV15.chinese.gardenClozeStats?.sessions).toBe(0);
    expect(normalizedV15.chinese.gardenClozeStats?.lastDate).toBe('');
    expect(normalizedV15.chinese.gardenClozeStats?.masteredIds).toHaveLength(
      120,
    );
    expect(
      normalizedV15.chinese.gardenClozeStats?.masteredIds.slice(0, 3),
    ).toEqual(['cloze-01', 'g'.repeat(64), 'cloze-item-000']);

    // 写入 Prisma JSONB 后，_guidedSessionDates 与 _mistakeClearDates 存在 preferences JSONB 中，但对外反序列化严格剥离
    const now = new Date('2026-12-22T06:00:00Z');
    const prismaData = toPrismaData(validV15Payload, 1, now);
    const persistedPrefs = prismaData.preferences as Record<string, unknown>;
    expect(persistedPrefs._guidedSessionDates).toEqual(
      validV15Payload.guidedSessionDates,
    );
    expect(persistedPrefs._mistakeClearDates).toEqual(
      validV15Payload.mistakeClearDates,
    );
    expect(
      (prismaData.chineseState as Record<string, unknown>).gardenClozeStats,
    ).toEqual(validV15Payload.chinese.gardenClozeStats);

    // 即使数据库中 preferences 同时污染了 _guidedSessionDates / guidedSessionDates / _mistakeClearDates / mistakeClearDates，对外 preferences 也必须严格剥离
    const pollutedRowPrefs = {
      ...persistedPrefs,
      guidedSessionDates: ['2026-12-18'],
      mistakeClearDates: ['2026-12-19'],
    };
    const roundTripped = rowToPortalCloudState(
      {
        currentGrade: prismaData.currentGrade,
        totalStars: prismaData.totalStars,
        teacherRoundsCompleted: prismaData.teacherRoundsCompleted,
        completedLevels: JSON.parse(
          JSON.stringify(prismaData.completedLevels),
        ) as never,
        chineseState: JSON.parse(
          JSON.stringify(prismaData.chineseState),
        ) as never,
        dailyPlayDates: prismaData.dailyPlayDates,
        preferences: JSON.parse(JSON.stringify(pollutedRowPrefs)) as never,
        revision: prismaData.revision,
        updatedAt: prismaData.updatedAt,
      },
      4,
    );
    expect(roundTripped).toEqual(validV15Payload);
    expect(Object.keys(roundTripped.preferences)).toEqual([
      'soundEnabled',
      'eyeCareMode',
    ]);
    for (const forbiddenKey of [
      '_guidedSessionDates',
      'guidedSessionDates',
      '_mistakeClearDates',
      'mistakeClearDates',
    ]) {
      expect(
        Object.hasOwn(
          roundTripped.preferences as unknown as Record<string, unknown>,
          forbiddenKey,
        ),
      ).toBe(false);
    }

    // 4. 双向合并单调性：gardenClozeStats (Math.max + masteredIds 并集去重上限 120 + 较大 lastDate) & guidedSessionDates (并集去重升序保留最新 60 天)
    const cloudMastered = Array.from({ length: 85 }, (_, i) => `cloze-c-${i}`);
    const incomingMastered = [
      'cloze-c-0',
      'cloze-c-1',
      ...Array.from({ length: 60 }, (_, i) => `cloze-i-${i}`),
    ];
    const cloudGuidedDates = sixtyFiveDates.slice(0, 42);
    const incomingGuidedDates = [
      sixtyFiveDates[38]!,
      sixtyFiveDates[41]!,
      ...sixtyFiveDates.slice(42, 65),
    ];

    const v15Merged = mergePortalStates(
      {
        ...createEmptyPortalState(4),
        guidedSessionDates: cloudGuidedDates,
        chinese: {
          ...createEmptyPortalState(4).chinese,
          gardenClozeStats: {
            totalCorrect: 21,
            totalAnswered: 24,
            sessions: 6,
            masteredIds: cloudMastered,
            lastDate: '2026-12-20',
          },
        },
      },
      {
        ...createEmptyPortalState(4),
        guidedSessionDates: incomingGuidedDates,
        chinese: {
          ...createEmptyPortalState(4).chinese,
          gardenClozeStats: {
            totalCorrect: 16,
            totalAnswered: 30,
            sessions: 4,
            masteredIds: incomingMastered,
            lastDate: '2026-12-22',
          },
        },
      },
    );

    expect(v15Merged.guidedSessionDates).toEqual(sixtyFiveDates.slice(-60));
    expect(v15Merged.guidedSessionDates).toHaveLength(60);
    expect(v15Merged.chinese.gardenClozeStats?.totalCorrect).toBe(21);
    expect(v15Merged.chinese.gardenClozeStats?.totalAnswered).toBe(30);
    expect(v15Merged.chinese.gardenClozeStats?.sessions).toBe(6);
    expect(v15Merged.chinese.gardenClozeStats?.lastDate).toBe('2026-12-22');
    expect(v15Merged.chinese.gardenClozeStats?.masteredIds).toHaveLength(120);
    expect(
      v15Merged.chinese.gardenClozeStats?.masteredIds.slice(0, 3),
    ).toEqual(['cloze-c-0', 'cloze-c-1', 'cloze-c-2']);
    expect(
      v15Merged.chinese.gardenClozeStats?.masteredIds.slice(85, 88),
    ).toEqual(['cloze-i-0', 'cloze-i-1', 'cloze-i-2']);

    // 5. HTTP 全链路测试：老客户端兼容、PUT/GET、POST merge、对外 preferences 严禁泄露内部槽位、非法输入 400
    const { user: dad, family } = await seedUserWithFamily(
      'dad-v15-sync@test.local',
      '爸爸',
      'v15云同步之家',
      ownerPassword,
    );
    const child = await env.db.child.create({
      data: {
        parentId: dad.id,
        familyId: family.id,
        nickname: '小羊驼四年级v15',
        grade: 4,
      },
    });
    const session = await loginAs('dad-v15-sync@test.local', ownerPassword);

    // 5a. 老客户端无 v15 字段 PUT 正常通过
    const legacyPut = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'PUT', `/api/portal/children/${child.id}/state`, {
      baseRevision: 0,
      state: legacyV14Payload,
    });
    expect(legacyPut.status).toBe(200);
    expect(legacyPut.data.revision).toBe(1);
    expect(legacyPut.data.state.guidedSessionDates).toBeUndefined();
    expect(legacyPut.data.state.chinese.gardenClozeStats).toBeUndefined();
    expect(legacyPut.data.state.mistakeClearDates).toEqual(['2026-12-21']);
    expect(Object.keys(legacyPut.data.state.preferences)).toEqual([
      'soundEnabled',
      'eyeCareMode',
    ]);

    // 5b. PUT 完整 v15 状态，对外 preferences 严禁泄露 _guidedSessionDates / _mistakeClearDates
    const putV15 = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'PUT', `/api/portal/children/${child.id}/state`, {
      baseRevision: 1,
      state: validV15Payload,
    });
    expect(putV15.status).toBe(200);
    expect(putV15.data.revision).toBe(2);
    expect(putV15.data.state.guidedSessionDates).toEqual(
      validV15Payload.guidedSessionDates,
    );
    expect(putV15.data.state.mistakeClearDates).toEqual(
      validV15Payload.mistakeClearDates,
    );
    expect(putV15.data.state.chinese.gardenClozeStats).toEqual(
      validV15Payload.chinese.gardenClozeStats,
    );
    expect(Object.keys(putV15.data.state.preferences)).toEqual([
      'soundEnabled',
      'eyeCareMode',
    ]);

    // 5c. POST merge 跨设备双向合并
    const mergeV15 = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'POST', `/api/portal/children/${child.id}/merge`, {
      state: {
        ...createEmptyPortalState(4),
        guidedSessionDates: ['2026-12-21', '2026-12-23'],
        chinese: {
          ...createEmptyPortalState(4).chinese,
          gardenClozeStats: {
            totalCorrect: 14,
            totalAnswered: 18,
            sessions: 5,
            masteredIds: ['cloze-u2-03', 'cloze-u3-01'],
            lastDate: '2026-12-23',
          },
        },
      },
    });
    expect(mergeV15.status).toBe(200);
    expect(mergeV15.data.revision).toBe(3);
    expect(mergeV15.data.state.guidedSessionDates).toEqual([
      '2026-12-20',
      '2026-12-21',
      '2026-12-22',
      '2026-12-23',
    ]);
    expect(mergeV15.data.state.chinese.gardenClozeStats).toEqual({
      totalCorrect: 14,
      totalAnswered: 18,
      sessions: 5,
      masteredIds: ['cloze-u1-01', 'cloze-u2-03', 'cloze-u3-01'],
      lastDate: '2026-12-23',
    });
    expect(Object.keys(mergeV15.data.state.preferences)).toEqual([
      'soundEnabled',
      'eyeCareMode',
    ]);

    // 5d. GET 确认落库一致且 preferences 严格干净（既不含 _guidedSessionDates 也不含 _mistakeClearDates）
    const getV15 = await authedJson<{ state: PortalCloudState }>(
      session,
      'GET',
      `/api/portal/children/${child.id}/state`,
    );
    expect(getV15.status).toBe(200);
    expect(getV15.data.state).toEqual(mergeV15.data.state);
    expect(Object.keys(getV15.data.state.preferences)).toEqual([
      'soundEnabled',
      'eyeCareMode',
    ]);

    // 5e. 拒绝非法输入、超上限、危险键及外部传入内部槽位（400）
    const badV15Payloads = [
      // gardenClozeStats totalCorrect > totalAnswered
      {
        ...createEmptyPortalState(4),
        chinese: {
          ...createEmptyPortalState(4).chinese,
          gardenClozeStats: {
            totalCorrect: 6,
            totalAnswered: 5,
            sessions: 1,
            masteredIds: ['cloze-01'],
            lastDate: '2026-12-22',
          },
        },
      },
      // gardenClozeStats 超 100000
      {
        ...createEmptyPortalState(4),
        chinese: {
          ...createEmptyPortalState(4).chinese,
          gardenClozeStats: {
            totalCorrect: 100_001,
            totalAnswered: 100_001,
            sessions: 1,
            masteredIds: [],
            lastDate: '',
          },
        },
      },
      // gardenClozeStats masteredIds 含空串 / 超 64 字符 / 危险键 / 超 120 项
      {
        ...createEmptyPortalState(4),
        chinese: {
          ...createEmptyPortalState(4).chinese,
          gardenClozeStats: {
            totalCorrect: 1,
            totalAnswered: 1,
            sessions: 1,
            masteredIds: ['   '],
            lastDate: '2026-12-22',
          },
        },
      },
      {
        ...createEmptyPortalState(4),
        chinese: {
          ...createEmptyPortalState(4).chinese,
          gardenClozeStats: {
            totalCorrect: 1,
            totalAnswered: 1,
            sessions: 1,
            masteredIds: ['a'.repeat(65)],
            lastDate: '2026-12-22',
          },
        },
      },
      {
        ...createEmptyPortalState(4),
        chinese: {
          ...createEmptyPortalState(4).chinese,
          gardenClozeStats: {
            totalCorrect: 1,
            totalAnswered: 1,
            sessions: 1,
            masteredIds: ['constructor'],
            lastDate: '2026-12-22',
          },
        },
      },
      {
        ...createEmptyPortalState(4),
        chinese: {
          ...createEmptyPortalState(4).chinese,
          gardenClozeStats: {
            totalCorrect: 1,
            totalAnswered: 1,
            sessions: 1,
            masteredIds: Array.from({ length: 121 }, (_, i) => `cloze-${i}`),
            lastDate: '2026-12-22',
          },
        },
      },
      // gardenClozeStats 非法 lastDate / 多余字段
      {
        ...createEmptyPortalState(4),
        chinese: {
          ...createEmptyPortalState(4).chinese,
          gardenClozeStats: {
            totalCorrect: 1,
            totalAnswered: 1,
            sessions: 1,
            masteredIds: ['cloze-01'],
            lastDate: '2026/12/22',
          },
        },
      },
      {
        ...createEmptyPortalState(4),
        chinese: {
          ...createEmptyPortalState(4).chinese,
          gardenClozeStats: {
            totalCorrect: 1,
            totalAnswered: 1,
            sessions: 1,
            masteredIds: [],
            lastDate: '',
            extraField: 1,
          },
        },
      },
      // guidedSessionDates 非法日期格式 / 超过 60 天
      {
        ...createEmptyPortalState(4),
        guidedSessionDates: ['2026/12/22'],
      },
      {
        ...createEmptyPortalState(4),
        guidedSessionDates: sixtyFiveDates.slice(0, 61),
      },
      // preferences 外部传入内部槽位 _guidedSessionDates / guidedSessionDates 应被 strict schema 拒绝
      {
        ...createEmptyPortalState(4),
        preferences: {
          soundEnabled: true,
          eyeCareMode: false,
          _guidedSessionDates: ['2026-12-22'],
        },
      },
      {
        ...createEmptyPortalState(4),
        preferences: {
          soundEnabled: true,
          eyeCareMode: false,
          guidedSessionDates: ['2026-12-22'],
        },
      },
    ];

    for (const badState of badV15Payloads) {
      const badRes = await app.inject({
        method: 'PUT',
        url: `/api/portal/children/${child.id}/state`,
        headers: {
          cookie: session.cookie,
          origin,
          'x-csrf-token': session.csrfToken,
          'content-type': 'application/json',
        },
        payload: JSON.stringify({ baseRevision: 3, state: badState }),
      });
      expect(badRes.statusCode).toBe(400);
    }

    // 6. 前端 progressStore 契约验证：默认值、recordGardenClozeSession / recordGuidedSessionComplete / 序列化反序列化与切娃重置
    let local = createDefaultState();
    expect(local.guidedSessionDates).toEqual([]);
    expect(local.chinese.gardenClozeStats).toBeUndefined();

    // recordGardenClozeSession：正确率 < 50% 不发星，但累加战绩并写入 dailyPlayDates 与 readingDates
    const clozeRes1 = recordGardenClozeSession(local, {
      correct: 1,
      total: 4,
      masteredIds: ['  cloze-u1-01  ', '', 'cloze-u1-01', 'constructor'],
      dateStr: '2026-12-20',
    });
    expect(clozeRes1.starsEarned).toBe(0);
    expect(clozeRes1.stats).toEqual({
      totalCorrect: 1,
      totalAnswered: 4,
      sessions: 1,
      masteredIds: ['cloze-u1-01'],
      lastDate: '2026-12-20',
    });
    local = clozeRes1.state;
    expect(local.totalStars).toBe(0);
    expect(local.dailyPlayDates).toContain('2026-12-20');
    expect(local.chinese.readingDates).toContain('2026-12-20');
    expect(local.chinese.gardenClozeStats).toEqual(clozeRes1.stats);

    // 正确率 >= 50% 奖 +1 星，合并 masteredIds（支持最长 64 字符）并更新 lastDate
    const longValidId = 'u'.repeat(64);
    const clozeRes2 = recordGardenClozeSession(local, {
      correct: 2,
      total: 4,
      masteredIds: ['cloze-u1-01', longValidId, 'z'.repeat(80)],
      dateStr: '2026-12-22',
    });
    expect(clozeRes2.starsEarned).toBe(1);
    expect(clozeRes2.stats).toEqual({
      totalCorrect: 3,
      totalAnswered: 8,
      sessions: 2,
      masteredIds: ['cloze-u1-01', longValidId, 'z'.repeat(64)],
      lastDate: '2026-12-22',
    });
    local = clozeRes2.state;
    expect(local.totalStars).toBe(1);

    // recordGuidedSessionComplete：首次奖 +3 星，同日幂等不重复发星
    const guided1 = recordGuidedSessionComplete(local, '2026-12-22');
    expect(guided1.awarded).toBe(true);
    expect(guided1.starsEarned).toBe(3);
    expect(guided1.date).toBe('2026-12-22');
    expect(guided1.totalDays).toBe(1);
    expect(guided1.state.totalStars).toBe(4);
    expect(guided1.state.guidedSessionDates).toEqual(['2026-12-22']);
    expect(guided1.state.dailyPlayDates).toContain('2026-12-22');

    const guidedDup = recordGuidedSessionComplete(guided1.state, '2026-12-22');
    expect(guidedDup.awarded).toBe(false);
    expect(guidedDup.starsEarned).toBe(0);
    expect(guidedDup.date).toBe('2026-12-22');
    expect(guidedDup.totalDays).toBe(1);
    expect(guidedDup.state).toBe(guided1.state);
    expect(guidedDup.state.totalStars).toBe(4);

    // 超过 60 天仅保留最新 60 天
    let rollingState = createDefaultState();
    for (const d of sixtyFiveDates) {
      rollingState = recordGuidedSessionComplete(rollingState, d).state;
    }
    expect(rollingState.guidedSessionDates).toEqual(sixtyFiveDates.slice(-60));
    expect(rollingState.guidedSessionDates).toHaveLength(60);

    // 序列化 -> 云端结构 -> 反序列化 & JSON 备份往返 & 切娃彻底重置
    const cloudPayload = toPortalCloudState(guided1.state);
    expect(portalCloudStateSchema.safeParse(cloudPayload).success).toBe(true);
    expect(cloudPayload.guidedSessionDates).toEqual(['2026-12-22']);
    expect(cloudPayload.chinese.gardenClozeStats).toEqual(clozeRes2.stats);

    const restoredFromCloud = applyPortalCloudState(
      createDefaultState(),
      cloudPayload,
      '小羊驼',
    );
    expect(restoredFromCloud.guidedSessionDates).toEqual(['2026-12-22']);
    expect(restoredFromCloud.chinese.gardenClozeStats).toEqual(clozeRes2.stats);

    const switchedChild = applyPortalCloudState(
      restoredFromCloud,
      toPortalCloudState(createDefaultState()),
      '二宝',
    );
    expect(switchedChild.guidedSessionDates).toEqual([]);
    expect(switchedChild.chinese.gardenClozeStats).toBeUndefined();

    const imported = importStateJson(exportStateJson(guided1.state));
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.state.guidedSessionDates).toEqual(['2026-12-22']);
      expect(imported.state.chinese.gardenClozeStats).toEqual(clozeRes2.stats);
    }
  });

  it('v16: childFocusMode & chinese.mockExams sync, merge, strip internal prefs, validate & progressStore contract', async () => {
    // 1. 老客户端（不含 childFocusMode 与 chinese.mockExams）schema 兼容
    const legacyPayload = {
      currentGrade: 4 as const,
      totalStars: 30,
      teacherRoundsCompleted: 0,
      completedLevels: {},
      chinese: {
        completedStoryIds: [],
        storyNotes: {},
        favoriteSentences: [],
        readingDates: ['2026-12-20'],
      },
      dailyPlayDates: ['2026-12-20'],
      preferences: { soundEnabled: true, eyeCareMode: false },
    };
    expect(portalCloudStateSchema.safeParse(legacyPayload).success).toBe(true);
    const normalizedLegacy = normalizePortalCloudState(legacyPayload);
    expect(normalizedLegacy.childFocusMode).toBe(false);
    expect(normalizedLegacy.chinese.mockExams).toBeUndefined();

    // 2. 合法 v16 payload schema 校验通过
    const validMockExams: PortalChineseMockExam[] = [
      {
        id: 'cme-2026-02',
        term: '4d',
        score: 94,
        total: 100,
        durationSec: 1120,
        completedAt: '2026-12-22T08:30:00Z',
        weakTags: ['修辞手法', '阅读理解'],
      },
      {
        id: 'cme-2026-01',
        term: '4u',
        score: 82,
        total: 100,
        durationSec: 980,
        completedAt: '2026-12-21',
        weakTags: ['多音字'],
      },
    ];
    const validV16Payload: PortalCloudState = {
      ...createEmptyPortalState(4),
      totalStars: 80,
      childFocusMode: true,
      chinese: {
        ...createEmptyPortalState(4).chinese,
        readingDates: ['2026-12-21', '2026-12-22'],
        mockExams: validMockExams,
      },
      dailyPlayDates: ['2026-12-21', '2026-12-22'],
    };
    expect(portalCloudStateSchema.safeParse(validV16Payload).success).toBe(
      true,
    );

    // 3. 规范化裁剪：超过 20 条按 completedAt 倒序裁剪最近 20 条，weakTags 最多 8 项且过滤危险键
    const twentyFiveExams: PortalChineseMockExam[] = Array.from(
      { length: 25 },
      (_, i) => ({
        id: `cme-bulk-${String(i + 1).padStart(2, '0')}`,
        term: i % 2 === 0 ? '4u' : '4d',
        score: 60 + (i % 41),
        total: 100,
        durationSec: 600 + i * 10,
        completedAt: `2026-12-${String((i % 25) + 1).padStart(2, '0')}T10:00:00Z`,
        weakTags: [
          '  易错字  ',
          'constructor',
          '__proto__',
          'tag-1',
          'tag-2',
          'tag-3',
          'tag-4',
          'tag-5',
          'tag-6',
          'tag-7',
          'tag-8',
          'tag-9',
        ],
      }),
    );
    const normalizedBulk = normalizePortalCloudState({
      ...createEmptyPortalState(4),
      childFocusMode: true,
      chinese: {
        ...createEmptyPortalState(4).chinese,
        mockExams: twentyFiveExams,
      },
    });
    expect(normalizedBulk.childFocusMode).toBe(true);
    expect(normalizedBulk.chinese.mockExams).toHaveLength(20);
    expect(normalizedBulk.chinese.mockExams?.[0]?.id).toBe('cme-bulk-25');
    expect(normalizedBulk.chinese.mockExams?.[19]?.id).toBe('cme-bulk-06');
    expect(normalizedBulk.chinese.mockExams?.[0]?.weakTags).toEqual([
      '易错字',
      'tag-1',
      'tag-2',
      'tag-3',
      'tag-4',
      'tag-5',
      'tag-6',
      'tag-7',
    ]);

    // 3b. normalizeChineseMockExam 强制 clamp score <= total，防止脏数据得分越界
    const normalizedClampedScore = normalizePortalCloudState({
      ...createEmptyPortalState(4),
      chinese: {
        ...createEmptyPortalState(4).chinese,
        mockExams: [
          {
            id: 'cme-clamp-score',
            term: '4u',
            score: 95,
            total: 80,
            durationSec: 600,
            completedAt: '2026-12-22T10:00:00Z',
          },
        ],
      },
    });
    expect(normalizedClampedScore.chinese.mockExams?.[0]).toEqual({
      id: 'cme-clamp-score',
      term: '4u',
      score: 80,
      total: 80,
      durationSec: 600,
      completedAt: '2026-12-22T10:00:00Z',
    });

    // 4. toPrismaData 与 rowToPortalCloudState 往返保真 & _childFocusMode 严格剥离不泄漏
    const now = new Date('2026-12-22T09:00:00Z');
    const prismaData = toPrismaData(validV16Payload, 1, now);
    const persistedPrefs = prismaData.preferences as Record<string, unknown>;
    expect(persistedPrefs._childFocusMode).toBe(true);
    expect(
      (prismaData.chineseState as Record<string, unknown>).mockExams,
    ).toEqual(validMockExams);

    // 即使数据库中 preferences 混入 _childFocusMode / childFocusMode，对外必须严格剥离并映射到顶层
    const pollutedPrefs = {
      ...persistedPrefs,
      childFocusMode: false,
    };
    const roundTripped = rowToPortalCloudState(
      {
        currentGrade: prismaData.currentGrade,
        totalStars: prismaData.totalStars,
        teacherRoundsCompleted: prismaData.teacherRoundsCompleted,
        completedLevels: JSON.parse(
          JSON.stringify(prismaData.completedLevels),
        ) as never,
        chineseState: JSON.parse(
          JSON.stringify(prismaData.chineseState),
        ) as never,
        dailyPlayDates: prismaData.dailyPlayDates,
        preferences: JSON.parse(JSON.stringify(pollutedPrefs)) as never,
        revision: prismaData.revision,
        updatedAt: prismaData.updatedAt,
      },
      4,
    );
    expect(roundTripped).toEqual(validV16Payload);
    expect(roundTripped.childFocusMode).toBe(true);
    expect(Object.keys(roundTripped.preferences)).toEqual([
      'soundEnabled',
      'eyeCareMode',
    ]);
    for (const forbiddenKey of ['_childFocusMode', 'childFocusMode']) {
      expect(
        Object.hasOwn(
          roundTripped.preferences as unknown as Record<string, unknown>,
          forbiddenKey,
        ),
      ).toBe(false);
    }

    // 5. Merge 策略验证：
    // 5a. childFocusMode：客户端显式 boolean 优先；老客户端未传时保留服务端已有 boolean；双端未传默认 false
    const cloudFocusOn: PortalCloudState = {
      ...createEmptyPortalState(4),
      childFocusMode: true,
    };
    expect(mergePortalStates(cloudFocusOn, legacyPayload).childFocusMode).toBe(
      true,
    );
    expect(
      mergePortalStates(cloudFocusOn, {
        ...createEmptyPortalState(4),
        childFocusMode: false,
      }).childFocusMode,
    ).toBe(false);
    expect(
      mergePortalStates(legacyPayload, legacyPayload).childFocusMode,
    ).toBe(false);

    // 5b. chinese.mockExams 双端并集按 id 去重（同 id 保留较新/高分/更完整记录），按 completedAt 倒序裁剪 20 条
    const cloudMockExams: PortalChineseMockExam[] = [
      {
        id: 'shared-exam',
        term: '4u',
        score: 80,
        total: 100,
        durationSec: 1000,
        completedAt: '2026-12-22T12:00:00Z',
      },
      ...Array.from({ length: 12 }, (_, i) => ({
        id: `cloud-exam-${String(i + 1).padStart(2, '0')}`,
        term: '4u' as const,
        score: 75,
        total: 100,
        durationSec: 900,
        completedAt: `2026-11-${String(i + 1).padStart(2, '0')}T08:00:00Z`,
      })),
    ];
    const incomingMockExams: PortalChineseMockExam[] = [
      {
        id: 'shared-exam',
        term: '4u',
        score: 92,
        total: 100,
        durationSec: 950,
        completedAt: '2026-12-22T12:00:00Z',
        weakTags: ['古诗默写'],
      },
      ...Array.from({ length: 12 }, (_, i) => ({
        id: `incoming-exam-${String(i + 1).padStart(2, '0')}`,
        term: '4d' as const,
        score: 88,
        total: 100,
        durationSec: 850,
        completedAt: `2026-12-${String(i + 1).padStart(2, '0')}T09:00:00Z`,
      })),
    ];
    const mergedMock = mergePortalStates(
      {
        ...createEmptyPortalState(4),
        chinese: {
          ...createEmptyPortalState(4).chinese,
          mockExams: cloudMockExams,
        },
      },
      {
        ...createEmptyPortalState(4),
        chinese: {
          ...createEmptyPortalState(4).chinese,
          mockExams: incomingMockExams,
        },
      },
    );
    expect(mergedMock.chinese.mockExams).toHaveLength(20);
    expect(mergedMock.chinese.mockExams?.[0]).toEqual({
      id: 'shared-exam',
      term: '4u',
      score: 92,
      total: 100,
      durationSec: 950,
      completedAt: '2026-12-22T12:00:00Z',
      weakTags: ['古诗默写'],
    });
    expect(mergedMock.chinese.mockExams?.[1]?.id).toBe('incoming-exam-12');
    expect(mergedMock.chinese.mockExams?.[19]?.id).toBe('cloud-exam-06');

    // 6. HTTP 全链路测试：老客户端兼容、PUT/GET、POST merge、strict 校验拒绝非法数据
    const { user: dad, family } = await seedUserWithFamily(
      'dad-v16-sync@test.local',
      '爸爸',
      'v16云同步之家',
      ownerPassword,
    );
    const child = await env.db.child.create({
      data: {
        parentId: dad.id,
        familyId: family.id,
        nickname: '小羊驼四年级v16',
        grade: 4,
      },
    });
    const session = await loginAs('dad-v16-sync@test.local', ownerPassword);

    // 6a. 老客户端无 v16 字段 PUT 正常通过，响应顶层 childFocusMode 为 false
    const legacyPut = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'PUT', `/api/portal/children/${child.id}/state`, {
      baseRevision: 0,
      state: legacyPayload,
    });
    expect(legacyPut.status).toBe(200);
    expect(legacyPut.data.revision).toBe(1);
    expect(legacyPut.data.state.childFocusMode).toBe(false);
    expect(legacyPut.data.state.chinese.mockExams).toBeUndefined();
    expect(Object.keys(legacyPut.data.state.preferences)).toEqual([
      'soundEnabled',
      'eyeCareMode',
    ]);

    // 6b. PUT 完整 v16 状态，对外 preferences 严格剥离 _childFocusMode
    const putV16 = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'PUT', `/api/portal/children/${child.id}/state`, {
      baseRevision: 1,
      state: validV16Payload,
    });
    expect(putV16.status).toBe(200);
    expect(putV16.data.revision).toBe(2);
    expect(putV16.data.state.childFocusMode).toBe(true);
    expect(putV16.data.state.chinese.mockExams).toEqual(validMockExams);
    expect(Object.keys(putV16.data.state.preferences)).toEqual([
      'soundEnabled',
      'eyeCareMode',
    ]);

    // 6c. POST merge 跨设备合并 mockExams 并同步 childFocusMode
    const mergeV16 = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'POST', `/api/portal/children/${child.id}/merge`, {
      state: {
        ...createEmptyPortalState(4),
        childFocusMode: false,
        chinese: {
          ...createEmptyPortalState(4).chinese,
          mockExams: [
            {
              id: 'cme-2026-03',
              term: '4d',
              score: 98,
              total: 100,
              durationSec: 880,
              completedAt: '2026-12-23T09:00:00Z',
              weakTags: ['病句修改'],
            },
          ],
        },
      },
    });
    expect(mergeV16.status).toBe(200);
    expect(mergeV16.data.revision).toBe(3);
    expect(mergeV16.data.state.childFocusMode).toBe(false);
    expect(
      mergeV16.data.state.chinese.mockExams?.map((item) => item.id),
    ).toEqual(['cme-2026-03', 'cme-2026-02', 'cme-2026-01']);
    expect(Object.keys(mergeV16.data.state.preferences)).toEqual([
      'soundEnabled',
      'eyeCareMode',
    ]);

    const getV16 = await authedJson<{ state: PortalCloudState }>(
      session,
      'GET',
      `/api/portal/children/${child.id}/state`,
    );
    expect(getV16.status).toBe(200);
    expect(getV16.data.state).toEqual(mergeV16.data.state);
    expect(Object.keys(getV16.data.state.preferences)).toEqual([
      'soundEnabled',
      'eyeCareMode',
    ]);

    // 6d. 拒绝非法输入与 preferences 中传入内部槽位（400）
    const badV16Payloads = [
      // 非法 term
      {
        ...createEmptyPortalState(4),
        chinese: {
          ...createEmptyPortalState(4).chinese,
          mockExams: [
            {
              id: 'bad-term',
              term: '5u',
              score: 80,
              total: 100,
              durationSec: 600,
              completedAt: '2026-12-22',
            },
          ],
        },
      },
      // score > total 被 refine 拒绝
      {
        ...createEmptyPortalState(4),
        chinese: {
          ...createEmptyPortalState(4).chinese,
          mockExams: [
            {
              id: 'bad-score-gt-total',
              term: '4u',
              score: 85,
              total: 80,
              durationSec: 600,
              completedAt: '2026-12-22T10:00:00Z',
            },
          ],
        },
      },
      // score > 100 / total < 1 / durationSec > 7200
      {
        ...createEmptyPortalState(4),
        chinese: {
          ...createEmptyPortalState(4).chinese,
          mockExams: [
            {
              id: 'bad-score',
              term: '4u',
              score: 101,
              total: 100,
              durationSec: 600,
              completedAt: '2026-12-22',
            },
          ],
        },
      },
      {
        ...createEmptyPortalState(4),
        chinese: {
          ...createEmptyPortalState(4).chinese,
          mockExams: [
            {
              id: 'bad-total',
              term: '4u',
              score: 80,
              total: 0,
              durationSec: 600,
              completedAt: '2026-12-22',
            },
          ],
        },
      },
      {
        ...createEmptyPortalState(4),
        chinese: {
          ...createEmptyPortalState(4).chinese,
          mockExams: [
            {
              id: 'bad-duration',
              term: '4u',
              score: 80,
              total: 100,
              durationSec: 7201,
              completedAt: '2026-12-22',
            },
          ],
        },
      },
      // weakTags 超过 8 项 / 含危险键
      {
        ...createEmptyPortalState(4),
        chinese: {
          ...createEmptyPortalState(4).chinese,
          mockExams: [
            {
              id: 'bad-tags-len',
              term: '4d',
              score: 80,
              total: 100,
              durationSec: 600,
              completedAt: '2026-12-22',
              weakTags: Array.from({ length: 9 }, (_, i) => `t-${i}`),
            },
          ],
        },
      },
      {
        ...createEmptyPortalState(4),
        chinese: {
          ...createEmptyPortalState(4).chinese,
          mockExams: [
            {
              id: 'bad-tag-key',
              term: '4d',
              score: 80,
              total: 100,
              durationSec: 600,
              completedAt: '2026-12-22',
              weakTags: ['constructor'],
            },
          ],
        },
      },
      // mockExams 超过 20 条
      {
        ...createEmptyPortalState(4),
        chinese: {
          ...createEmptyPortalState(4).chinese,
          mockExams: twentyFiveExams.slice(0, 21),
        },
      },
      // preferences 外部传入 _childFocusMode / childFocusMode 被 strict schema 拒绝
      {
        ...createEmptyPortalState(4),
        preferences: {
          soundEnabled: true,
          eyeCareMode: false,
          _childFocusMode: true,
        },
      },
      {
        ...createEmptyPortalState(4),
        preferences: {
          soundEnabled: true,
          eyeCareMode: false,
          childFocusMode: true,
        },
      },
    ];

    for (const badState of badV16Payloads) {
      const badRes = await app.inject({
        method: 'PUT',
        url: `/api/portal/children/${child.id}/state`,
        headers: {
          cookie: session.cookie,
          origin,
          'x-csrf-token': session.csrfToken,
          'content-type': 'application/json',
        },
        payload: JSON.stringify({ baseRevision: 3, state: badState }),
      });
      expect(badRes.statusCode).toBe(400);
    }

    // 7. 前端 progressStore 契约验证：setChildFocusMode / recordChineseMockExam / 序列化反序列化与切娃重置
    let local = createDefaultState();
    expect(local.childFocusMode).toBe(false);
    expect(local.chinese.mockExams).toBeUndefined();

    local = setChildFocusMode(local, true);
    expect(local.childFocusMode).toBe(true);
    // 同值幂等返回原引用
    expect(setChildFocusMode(local, true)).toBe(local);

    // score < 60 -> 0 星，仍写入 mockExams、dailyPlayDates、chinese.readingDates
    const mockLow = recordChineseMockExam(local, {
      id: 'cme-low',
      term: '4u',
      score: 55,
      total: 100,
      durationSec: 900,
      completedAt: '2026-12-20T10:00:00Z',
      weakTags: ['看拼音写词语'],
    });
    expect(mockLow.starsEarned).toBe(0);
    expect(mockLow.state.totalStars).toBe(0);
    expect(mockLow.state.dailyPlayDates).toContain('2026-12-20');
    expect(mockLow.state.chinese.readingDates).toContain('2026-12-20');
    expect(mockLow.entry.id).toBe('cme-low');

    // 60 <= score < 90 -> +2 星
    const mockPass = recordChineseMockExam(mockLow.state, {
      id: 'cme-pass',
      term: '4u',
      score: 76,
      total: 100,
      durationSec: 1020,
      completedAt: '2026-12-21T10:00:00Z',
    });
    expect(mockPass.starsEarned).toBe(2);
    expect(mockPass.state.totalStars).toBe(2);

    // score >= 90 -> +3 星，同 id 重复提交幂等不重复发星
    const mockHigh = recordChineseMockExam(mockPass.state, {
      id: 'cme-high',
      term: '4d',
      score: 95,
      total: 100,
      durationSec: 840,
      completedAt: '2026-12-22T10:00:00Z',
      weakTags: ['课内阅读'],
    });
    expect(mockHigh.starsEarned).toBe(3);
    expect(mockHigh.state.totalStars).toBe(5);

    const mockDup = recordChineseMockExam(mockHigh.state, {
      id: 'cme-high',
      term: '4d',
      score: 95,
      total: 100,
      durationSec: 840,
      completedAt: '2026-12-22T10:00:00Z',
    });
    expect(mockDup.starsEarned).toBe(0);
    expect(mockDup.state.totalStars).toBe(5);

    // 超过 20 条自动裁剪保留最近 20 条
    let rolling = createDefaultState();
    for (const item of twentyFiveExams) {
      rolling = recordChineseMockExam(rolling, item).state;
    }
    expect(rolling.chinese.mockExams).toHaveLength(20);
    expect(rolling.chinese.mockExams?.[0]?.id).toBe('cme-bulk-25');
    expect(rolling.chinese.mockExams?.[19]?.id).toBe('cme-bulk-06');

    // 序列化 -> 云端结构 -> 反序列化 & JSON 备份往返 & 切孩子彻底重置
    const cloudPayload = toPortalCloudState(mockHigh.state);
    expect(portalCloudStateSchema.safeParse(cloudPayload).success).toBe(true);
    expect(cloudPayload.childFocusMode).toBe(true);
    expect(cloudPayload.chinese.mockExams?.map((e) => e.id)).toEqual([
      'cme-high',
      'cme-pass',
      'cme-low',
    ]);

    const restoredFromCloud = applyPortalCloudState(
      createDefaultState(),
      cloudPayload,
      '小羊驼',
    );
    expect(restoredFromCloud.childFocusMode).toBe(true);
    expect(restoredFromCloud.chinese.mockExams).toEqual(
      cloudPayload.chinese.mockExams,
    );

    const switchedChild = applyPortalCloudState(
      restoredFromCloud,
      toPortalCloudState(createDefaultState()),
      '二宝',
    );
    expect(switchedChild.childFocusMode).toBe(false);
    expect(switchedChild.chinese.mockExams).toBeUndefined();

    const imported = importStateJson(exportStateJson(mockHigh.state));
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.state.childFocusMode).toBe(true);
      expect(imported.state.chinese.mockExams).toEqual(
        cloudPayload.chinese.mockExams,
      );
    }
  });

  it('v16: grade-4 17-unit mistake aggregation (reviews/today), unit filter (mistakes), & crossSubjectApi pendingUnitIds', async () => {
    // 1. 单元测试：17 个四年级单元前缀 + 关键词映射准确性
    expect(G4_MATH_UNIT_RULES).toHaveLength(17);
    expect(extractG4MathUnitIds(['四上·U1 大数的认识'])).toEqual(['g4u-u1']);
    expect(extractG4MathUnitIds(['g4u-u6', '三角形内角和'])).toEqual([
      'g4u-u6',
      'g4d-u5',
    ]);
    expect(
      extractG4MathUnitIds([
        '公顷换算',
        '量角器',
        '三位数乘两位数',
        '平行四边形',
        '除数是两位数',
        '条形统计图',
        '烙饼优化',
        '租船方案',
        '三视图',
        '运算律简便计算',
        '小数的意义',
        '小数加减',
        '轴对称与平移',
        '平均数',
        '鸡兔同笼',
      ]),
    ).toEqual([
      'g4u-u2',
      'g4u-u3',
      'g4u-u4',
      'g4u-u5',
      'g4u-u6',
      'g4u-u7',
      'g4u-u8',
      'g4d-u1',
      'g4d-u2',
      'g4d-u3',
      'g4d-u4',
      'g4d-u6',
      'g4d-u7',
      'g4d-u8',
      'g4d-u9',
    ]);
    // 显式四下·U8 平均数与条形统计图不会误判进四上·U7
    expect(extractG4MathUnitIds(['四下·U8 平均数与条形统计图'])).toEqual([
      'g4d-u8',
    ]);
    expect(matchesG4MathUnit(['四上·U6 除数是两位数的除法'], 'g4u-u6')).toBe(
      true,
    );
    expect(matchesG4MathUnit(['四上·U6 除数是两位数的除法'], 'g4u-u1')).toBe(
      false,
    );

    // 2. HTTP 端到端测试：GET /api/math/reviews/today 与 GET /api/math/mistakes?unit=...
    const { user: dad, family } = await seedUserWithFamily(
      'dad-v16-units@test.local',
      '爸爸',
      '四年级错题聚合之家',
      ownerPassword,
    );
    const child = await env.db.child.create({
      data: {
        parentId: dad.id,
        familyId: family.id,
        nickname: '数学小将',
        grade: 4,
      },
    });
    const session = await loginAs('dad-v16-units@test.local', ownerPassword);

    const paper = await env.db.paper.create({
      data: {
        childId: child.id,
        clientKey: randomUUID(),
        title: '四年级综合错题卷',
        correctionMode: 'mixed',
        status: 'completed',
      },
    });
    const page = await env.db.paperPage.create({
      data: {
        paperId: paper.id,
        pageNo: 1,
        originalFilePath: 'orig/p1.jpg',
        processingFilePath: 'proc/p1.jpg',
        checksumSha256: 'v16-checksum-1',
        qualityStatus: 'pass',
      },
    });

    const { q1, q2, q3Mastered } = await env.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT set_config('app.parent_id',${dad.id},true)`;
      const confirmedAt = new Date();
      const createdQ1 = await tx.question.create({
        data: {
          paperId: paper.id,
          pageId: page.id,
          questionKey: 'q-u6',
          questionNo: '1',
          boundingBox: { x1: 0, y1: 0, x2: 1, y2: 0.3 },
          stemText: '计算 672 ÷ 24',
          knowledgePoints: ['四上·U6 除数是两位数的除法'],
          reviewDecision: 'confirmed_wrong',
          confirmedBy: dad.id,
          confirmedAt,
        },
      });
      const createdQ2 = await tx.question.create({
        data: {
          paperId: paper.id,
          pageId: page.id,
          questionKey: 'q-d5',
          questionNo: '2',
          boundingBox: { x1: 0, y1: 0.3, x2: 1, y2: 0.6 },
          stemText: '等腰三角形顶角 40 度求底角',
          knowledgePoints: ['三角形内角和'],
          reviewDecision: 'confirmed_wrong',
          confirmedBy: dad.id,
          confirmedAt,
        },
      });
      const createdQ3 = await tx.question.create({
        data: {
          paperId: paper.id,
          pageId: page.id,
          questionKey: 'q-u1-mastered',
          questionNo: '3',
          boundingBox: { x1: 0, y1: 0.6, x2: 1, y2: 1 },
          stemText: '读出 30500800',
          knowledgePoints: ['g4u-u1'],
          reviewDecision: 'confirmed_wrong',
          confirmedBy: dad.id,
          confirmedAt,
        },
      });
      return { q1: createdQ1, q2: createdQ2, q3Mastered: createdQ3 };
    });

    const dueNow = new Date(Date.now() - 60_000);
    const m1 = await env.db.mistake.create({
      data: {
        questionId: q1.id,
        errorReasons: ['试商偏大'],
        masteryState: 'learning',
      },
    });
    const m2 = await env.db.mistake.create({
      data: {
        questionId: q2.id,
        errorReasons: ['审题漏看'],
        masteryState: 'reviewing',
      },
    });
    await env.db.mistake.create({
      data: {
        questionId: q3Mastered.id,
        errorReasons: ['读数漏零'],
        masteryState: 'mastered',
      },
    });
    await env.db.reviewSchedule.createMany({
      data: [
        { mistakeId: m1.id, dueAt: dueNow, stage: 0 },
        { mistakeId: m2.id, dueAt: dueNow, stage: 1 },
      ],
    });

    // GET /api/math/reviews/today 返回 pendingUnitIds 且仅包含未掌握的 g4u-u6 / g4d-u5（不含已掌握 g4u-u1）
    const todayRes = await authedJson<{
      items: Array<{
        id: string;
        knowledgePoints: string[];
        unitIds: string[];
      }>;
      pendingUnitIds: string[];
      recentActivityDates: string[];
      topErrorReasons: Array<{ reason: string; count: number }>;
    }>(session, 'GET', `/api/math/reviews/today?childId=${child.id}`);
    expect(todayRes.status).toBe(200);
    expect(todayRes.data.pendingUnitIds).toEqual(['g4u-u6', 'g4d-u5']);
    expect(todayRes.data.items).toHaveLength(2);
    const itemU6 = todayRes.data.items.find((it) => it.id === m1.id);
    expect(itemU6?.knowledgePoints).toEqual(['四上·U6 除数是两位数的除法']);
    expect(itemU6?.unitIds).toEqual(['g4u-u6']);

    // GET /api/math/mistakes?unit=g4u-u6 精准筛选并透出 knowledgePoints
    const mistakesU6 = await authedJson<{
      total: number;
      items: Array<{ id: string; knowledgePoints: string[] }>;
    }>(
      session,
      'GET',
      `/api/math/mistakes?childId=${child.id}&unit=g4u-u6`,
    );
    expect(mistakesU6.status).toBe(200);
    expect(mistakesU6.data.total).toBe(1);
    expect(mistakesU6.data.items[0]?.id).toBe(m1.id);
    expect(mistakesU6.data.items[0]?.knowledgePoints).toEqual([
      '四上·U6 除数是两位数的除法',
    ]);

    // GET /api/math/mistakes?unit=g4d-u5 按关键词匹配筛选
    const mistakesD5 = await authedJson<{
      total: number;
      items: Array<{ id: string; knowledgePoints: string[] }>;
    }>(
      session,
      'GET',
      `/api/math/mistakes?childId=${child.id}&unit=g4d-u5`,
    );
    expect(mistakesD5.status).toBe(200);
    expect(mistakesD5.data.total).toBe(1);
    expect(mistakesD5.data.items[0]?.id).toBe(m2.id);
    expect(mistakesD5.data.items[0]?.knowledgePoints).toEqual(['三角形内角和']);

    // 无效单元返回空列表
    const mistakesInvalid = await authedJson<{
      total: number;
      items: unknown[];
    }>(
      session,
      'GET',
      `/api/math/mistakes?childId=${child.id}&unit=unknown-unit`,
    );
    expect(mistakesInvalid.status).toBe(200);
    expect(mistakesInvalid.data.total).toBe(0);
    expect(mistakesInvalid.data.items).toEqual([]);

    // 3. 前端 crossSubjectApi.fetchMathSummary 解析并透传 pendingUnitIds
    const mockFetcher = (async (url: string | URL) => {
      const target = String(url);
      if (target.startsWith('/api/math/papers')) {
        return new Response(JSON.stringify({ papers: [{ pendingCount: 0 }] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      return new Response(JSON.stringify(todayRes.data), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }) as typeof fetch;

    const summary = await fetchMathSummary(
      child.id,
      '数学小将',
      'authenticated',
      mockFetcher,
    );
    expect(summary.status).toBe('connected');
    if (summary.status === 'connected') {
      expect(summary.pendingUnitIds).toEqual(['g4u-u6', 'g4d-u5']);
    }

    // 老后端不返回 pendingUnitIds 时默认空数组 []
    const legacyFetcher = (async (url: string | URL) => {
      const target = String(url);
      if (target.startsWith('/api/math/papers')) {
        return new Response(JSON.stringify({ papers: [] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      return new Response(
        JSON.stringify({
          items: [],
          recentActivityDates: [],
          topErrorReasons: [],
        }),
        {
          status: 200,
          headers: { 'content-type': 'application/json' },
        },
      );
    }) as typeof fetch;

    const legacySummary = await fetchMathSummary(
      child.id,
      '数学小将',
      'authenticated',
      legacyFetcher,
    );
    expect(legacySummary.status).toBe('connected');
    if (legacySummary.status === 'connected') {
      expect(legacySummary.pendingUnitIds).toEqual([]);
    }
  });

  it('v17: syncs classicBookStats via chinese_state JSONB with strict validation, lossless merge, and rowToPortalCloudState clamping', async () => {
    const { user: dad, family } = await seedUserWithFamily(
      'dad-v17-classic@test.local',
      '爸爸',
      '快乐读书吧之家',
      ownerPassword,
    );
    const child = await env.db.child.create({
      data: {
        parentId: dad.id,
        familyId: family.id,
        nickname: '爱读书的小羊驼',
        grade: 4,
      },
    });
    const session = await loginAs('dad-v17-classic@test.local', ownerPassword);

    // 1. PUT 写入 classicBookStats
    const firstState: PortalCloudState = {
      ...createEmptyPortalState(4),
      totalStars: 4,
      chinese: {
        ...createEmptyPortalState(4).chinese,
        classicBookStats: {
          masteredIds: ['myth-pangu', 'myth-jingwei'],
          totalAnswered: 6,
          totalCorrect: 5,
          roundsCompleted: 1,
          updatedAt: '2026-12-21',
        },
      },
    };
    const put1 = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'PUT', `/api/portal/children/${child.id}/state`, {
      baseRevision: 0,
      state: firstState,
    });
    expect(put1.status).toBe(200);
    expect(put1.data.revision).toBe(1);
    expect(put1.data.state.chinese.classicBookStats).toEqual({
      masteredIds: ['myth-pangu', 'myth-jingwei'],
      totalAnswered: 6,
      totalCorrect: 5,
      roundsCompleted: 1,
      updatedAt: '2026-12-21',
    });

    // 2. POST merge 合并另一台设备的 classicBookStats（去重并集、各计数取 max、updatedAt 取较晚）
    const incomingState: PortalCloudState = {
      ...createEmptyPortalState(4),
      totalStars: 6,
      chinese: {
        ...createEmptyPortalState(4).chinese,
        classicBookStats: {
          masteredIds: ['myth-jingwei', 'why-ice-floats'],
          totalAnswered: 10,
          totalCorrect: 9,
          roundsCompleted: 2,
          updatedAt: '2026-12-22',
        },
      },
    };
    const mergeRes = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'POST', `/api/portal/children/${child.id}/merge`, {
      state: incomingState,
    });
    expect(mergeRes.status).toBe(200);
    expect(mergeRes.data.revision).toBe(2);
    expect(mergeRes.data.state.chinese.classicBookStats).toEqual({
      masteredIds: ['myth-pangu', 'myth-jingwei', 'why-ice-floats'],
      totalAnswered: 10,
      totalCorrect: 9,
      roundsCompleted: 2,
      updatedAt: '2026-12-22',
    });

    // 3. GET 验证从 chinese_state JSONB 读取无损
    const getRes = await authedJson<{ state: PortalCloudState }>(
      session,
      'GET',
      `/api/portal/children/${child.id}/state`,
    );
    expect(getRes.status).toBe(200);
    expect(getRes.data.state.chinese.classicBookStats).toEqual({
      masteredIds: ['myth-pangu', 'myth-jingwei', 'why-ice-floats'],
      totalAnswered: 10,
      totalCorrect: 9,
      roundsCompleted: 2,
      updatedAt: '2026-12-22',
    });

    // 4. Zod 校验：拒绝 totalCorrect > totalAnswered、masteredIds > 80、危险键
    const badPayloads = [
      {
        ...createEmptyPortalState(4),
        chinese: {
          ...createEmptyPortalState(4).chinese,
          classicBookStats: {
            masteredIds: ['myth-pangu'],
            totalAnswered: 4,
            totalCorrect: 5,
            roundsCompleted: 1,
            updatedAt: '2026-12-22',
          },
        },
      },
      {
        ...createEmptyPortalState(4),
        chinese: {
          ...createEmptyPortalState(4).chinese,
          classicBookStats: {
            masteredIds: Array.from({ length: 81 }, (_, i) => `cb-${i}`),
            totalAnswered: 10,
            totalCorrect: 10,
            roundsCompleted: 1,
            updatedAt: '2026-12-22',
          },
        },
      },
      {
        ...createEmptyPortalState(4),
        chinese: {
          ...createEmptyPortalState(4).chinese,
          classicBookStats: {
            masteredIds: ['constructor'],
            totalAnswered: 1,
            totalCorrect: 1,
            roundsCompleted: 1,
            updatedAt: '2026-12-22',
          },
        },
      },
    ];
    for (const badState of badPayloads) {
      const badRes = await authedJson(
        session,
        'PUT',
        `/api/portal/children/${child.id}/state`,
        { baseRevision: 2, state: badState },
      );
      expect(badRes.status).toBe(400);
    }

    // 5. rowToPortalCloudState 容错清洗：totalCorrect > totalAnswered 自动 clamp，超 80 截断
    const dirtyParsed = rowToPortalCloudState(
      {
        currentGrade: 4,
        totalStars: 6,
        teacherRoundsCompleted: 0,
        completedLevels: {},
        chineseState: {
          completedStoryIds: [],
          storyNotes: {},
          favoriteSentences: [],
          readingDates: [],
          classicBookStats: {
            masteredIds: [
              '__proto__',
              ...Array.from({ length: 85 }, (_, i) => `k-${i}`),
            ],
            totalAnswered: 5,
            totalCorrect: 12,
            roundsCompleted: 1,
            updatedAt: '2026-12-22',
          },
        },
        dailyPlayDates: [],
        preferences: { soundEnabled: true, eyeCareMode: false },
        revision: 2,
        updatedAt: new Date(),
      },
      4,
    );
    expect(dirtyParsed.chinese.classicBookStats?.masteredIds).toHaveLength(80);
    expect(dirtyParsed.chinese.classicBookStats?.totalCorrect).toBe(5);
  });

  it('v18: syncs reciteDictationStats, speedSprintStats, and claimedBadgeIds with zero Prisma migration, strict preference stripping, and lossless cloud merge', async () => {
    const { user: dad, family } = await seedUserWithFamily(
      'dad-v18-sync@test.local',
      '爸爸',
      'v18 零迁移云同步之家',
      ownerPassword,
    );
    const child = await env.db.child.create({
      data: {
        parentId: dad.id,
        familyId: family.id,
        nickname: '小羊驼v18',
        grade: 4,
      },
    });
    const session = await loginAs('dad-v18-sync@test.local', ownerPassword);

    // 1. PUT 写入 reciteDictationStats（chinese_state JSONB）与 speedSprintStats / claimedBadgeIds（preferences JSONB 内部键）
    const firstState: PortalCloudState = {
      ...createEmptyPortalState(4),
      totalStars: 12,
      speedSprintStats: {
        bestScore: 82,
        bestStreak: 7,
        totalRounds: 2,
        totalAnswered: 20,
        totalCorrect: 16,
        weakCategoryIds: ['decimal-sub', 'unit-convert'],
        updatedAt: '2026-12-22',
      },
      claimedBadgeIds: ['badge-first-star', 'badge-streak-3'],
      chinese: {
        ...createEmptyPortalState(4).chinese,
        reciteDictationStats: {
          masteredBlankIds: ['poem-1-b1'],
          wrongBlankIds: ['poem-1-b2', 'poem-1-b3'],
          totalAnswered: 6,
          totalCorrect: 4,
          roundsCompleted: 1,
          updatedAt: '2026-12-22',
        },
      },
    };

    const put1 = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'PUT', `/api/portal/children/${child.id}/state`, {
      baseRevision: 0,
      state: firstState,
    });
    expect(put1.status).toBe(200);
    expect(put1.data.revision).toBe(1);
    expect(put1.data.state.chinese.reciteDictationStats).toEqual(
      firstState.chinese.reciteDictationStats,
    );
    expect(put1.data.state.speedSprintStats).toEqual(
      firstState.speedSprintStats,
    );
    expect(put1.data.state.claimedBadgeIds).toEqual([
      'badge-first-star',
      'badge-streak-3',
    ]);
    // 严格校验对外返回的 preferences 不包含内部槽位键
    expect(put1.data.state.preferences).toEqual({
      soundEnabled: true,
      eyeCareMode: false,
    });
    expect(Object.keys(put1.data.state.preferences)).toEqual([
      'soundEnabled',
      'eyeCareMode',
    ]);

    // 验证数据库行实际写入了 _speedSprintStats 和 _claimedBadgeIds，且未修改表结构
    const rawRow = await env.db.portalState.findUnique({
      where: { childId: child.id },
    });
    const rawPrefs = rawRow?.preferences as Record<string, unknown>;
    expect(rawPrefs._speedSprintStats).toBeDefined();
    expect(rawPrefs._claimedBadgeIds).toEqual([
      'badge-first-star',
      'badge-streak-3',
    ]);

    // 2. POST merge 跨设备无损合并
    const incomingState: PortalCloudState = {
      ...createEmptyPortalState(4),
      totalStars: 15,
      speedSprintStats: {
        bestScore: 94,
        bestStreak: 5,
        totalRounds: 3,
        totalAnswered: 30,
        totalCorrect: 26,
        weakCategoryIds: ['angle-measure'],
        updatedAt: '2026-12-23',
      },
      claimedBadgeIds: ['badge-streak-3', 'badge-speed-ace'],
      chinese: {
        ...createEmptyPortalState(4).chinese,
        reciteDictationStats: {
          masteredBlankIds: ['poem-1-b2', 'poem-2-b1'],
          wrongBlankIds: ['poem-2-b2'],
          totalAnswered: 10,
          totalCorrect: 9,
          roundsCompleted: 2,
          updatedAt: '2026-12-23',
        },
      },
    };

    const mergeRes = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'POST', `/api/portal/children/${child.id}/merge`, {
      state: incomingState,
    });
    expect(mergeRes.status).toBe(200);
    expect(mergeRes.data.revision).toBe(2);
    // masteredBlankIds 取并集；poem-1-b2 已被掌握，从 wrongBlankIds 自动剔除
    expect(mergeRes.data.state.chinese.reciteDictationStats).toEqual({
      masteredBlankIds: ['poem-1-b1', 'poem-1-b2', 'poem-2-b1'],
      wrongBlankIds: ['poem-2-b2', 'poem-1-b3'],
      totalAnswered: 10,
      totalCorrect: 9,
      roundsCompleted: 2,
      updatedAt: '2026-12-23',
    });
    // speedSprintStats 成绩/连击/计数取 max，weakCategoryIds 取较新记录
    expect(mergeRes.data.state.speedSprintStats).toEqual({
      bestScore: 94,
      bestStreak: 7,
      totalRounds: 3,
      totalAnswered: 30,
      totalCorrect: 26,
      weakCategoryIds: ['angle-measure'],
      updatedAt: '2026-12-23',
    });
    // claimedBadgeIds 取并集去重防跨设备重复领星
    expect(mergeRes.data.state.claimedBadgeIds).toEqual([
      'badge-first-star',
      'badge-streak-3',
      'badge-speed-ace',
    ]);
    expect(mergeRes.data.state.preferences).toEqual({
      soundEnabled: true,
      eyeCareMode: false,
    });

    // 3. GET 校验读取结果与偏好严格剥离
    const getRes = await authedJson<{ state: PortalCloudState }>(
      session,
      'GET',
      `/api/portal/children/${child.id}/state`,
    );
    expect(getRes.status).toBe(200);
    expect(getRes.data.state.chinese.reciteDictationStats).toEqual(
      mergeRes.data.state.chinese.reciteDictationStats,
    );
    expect(getRes.data.state.speedSprintStats).toEqual(
      mergeRes.data.state.speedSprintStats,
    );
    expect(getRes.data.state.claimedBadgeIds).toEqual([
      'badge-first-star',
      'badge-streak-3',
      'badge-speed-ace',
    ]);
    expect(Object.keys(getRes.data.state.preferences)).toEqual([
      'soundEnabled',
      'eyeCareMode',
    ]);

    // 4. Zod 校验：拒绝非法 payload（totalCorrect > totalAnswered、超上限、原型污染键、透传内部键到 preferences）
    const badPayloads = [
      {
        ...createEmptyPortalState(4),
        chinese: {
          ...createEmptyPortalState(4).chinese,
          reciteDictationStats: {
            masteredBlankIds: ['b1'],
            wrongBlankIds: [],
            totalAnswered: 3,
            totalCorrect: 5,
            roundsCompleted: 1,
            updatedAt: '2026-12-23',
          },
        },
      },
      {
        ...createEmptyPortalState(4),
        chinese: {
          ...createEmptyPortalState(4).chinese,
          reciteDictationStats: {
            masteredBlankIds: ['__proto__'],
            wrongBlankIds: [],
            totalAnswered: 1,
            totalCorrect: 1,
            roundsCompleted: 1,
            updatedAt: '2026-12-23',
          },
        },
      },
      {
        ...createEmptyPortalState(4),
        speedSprintStats: {
          bestScore: 101,
          bestStreak: 5,
          totalRounds: 1,
          totalAnswered: 5,
          totalCorrect: 5,
          weakCategoryIds: [],
          updatedAt: '2026-12-23',
        },
      },
      {
        ...createEmptyPortalState(4),
        speedSprintStats: {
          bestScore: 80,
          bestStreak: 5,
          totalRounds: 1,
          totalAnswered: 5,
          totalCorrect: 6,
          weakCategoryIds: [],
          updatedAt: '2026-12-23',
        },
      },
      {
        ...createEmptyPortalState(4),
        claimedBadgeIds: Array.from({ length: 33 }, (_, i) => `b-${i}`),
      },
      {
        ...createEmptyPortalState(4),
        preferences: {
          soundEnabled: true,
          eyeCareMode: false,
          _speedSprintStats: {},
        },
      },
      {
        ...createEmptyPortalState(4),
        preferences: {
          soundEnabled: true,
          eyeCareMode: false,
          _claimedBadgeIds: ['b1'],
        },
      },
    ];
    for (const badState of badPayloads) {
      const badRes = await app.inject({
        method: 'PUT',
        url: `/api/portal/children/${child.id}/state`,
        headers: {
          cookie: session.cookie,
          origin,
          'x-csrf-token': session.csrfToken,
          'content-type': 'application/json',
        },
        payload: JSON.stringify({ baseRevision: 2, state: badState }),
      });
      expect(badRes.statusCode).toBe(400);
    }

    // 5. 前端 progressStore -> toPortalCloudState 必须通过后端 portalCloudStateSchema 严格校验
    let local = createDefaultState();
    local = recordReciteDictationResult(local, {
      masteredBlankIds: ['p1-1'],
      wrongBlankIds: ['p1-2'],
      correctCount: 1,
      totalCount: 2,
      dateStr: '2026-12-23',
    }).state;
    local = recordSpeedSprintResult(local, {
      score: 90,
      streak: 8,
      correctCount: 9,
      totalCount: 10,
      weakCategoryIds: ['decimal-mul'],
      dateStr: '2026-12-23',
    }).state;
    local = claimAlpacaBadgeReward(local, 'badge-v18-hero', 4).state;

    const cloudPayload = toPortalCloudState(local);
    expect(portalCloudStateSchema.safeParse(cloudPayload).success).toBe(true);
    const prismaData = toPrismaData(cloudPayload, 1, new Date());
    const roundtripped = rowToPortalCloudState(
      {
        currentGrade: prismaData.currentGrade,
        totalStars: prismaData.totalStars,
        teacherRoundsCompleted: prismaData.teacherRoundsCompleted,
        completedLevels: prismaData.completedLevels as never,
        chineseState: prismaData.chineseState as never,
        dailyPlayDates: prismaData.dailyPlayDates,
        preferences: prismaData.preferences as never,
        revision: 1,
        updatedAt: new Date(),
      },
      4,
    );
    expect(roundtripped.chinese.reciteDictationStats).toEqual(
      cloudPayload.chinese.reciteDictationStats,
    );
    expect(roundtripped.speedSprintStats).toEqual(cloudPayload.speedSprintStats);
    expect(roundtripped.claimedBadgeIds).toEqual(['badge-v18-hero']);
    expect(Object.keys(roundtripped.preferences)).toEqual([
      'soundEnabled',
      'eyeCareMode',
    ]);

    // 6. 复错回流 & 严格互斥回归：PUT 与 POST /merge 保持 100% 一致
    const relapseIncoming: PortalCloudState = {
      ...createEmptyPortalState(4),
      chinese: {
        ...createEmptyPortalState(4).chinese,
        reciteDictationStats: {
          masteredBlankIds: ['poem-1-b2'],
          wrongBlankIds: ['poem-1-b1'], // poem-1-b1 曾在云端 masteredBlankIds 中，较新设备再次答错回流
          totalAnswered: 12,
          totalCorrect: 10,
          roundsCompleted: 3,
          updatedAt: '2026-12-25',
        },
      },
    };
    const relapseMerge = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'POST', `/api/portal/children/${child.id}/merge`, {
      state: relapseIncoming,
    });
    expect(relapseMerge.status).toBe(200);
    expect(
      relapseMerge.data.state.chinese.reciteDictationStats?.masteredBlankIds,
    ).not.toContain('poem-1-b1');
    expect(
      relapseMerge.data.state.chinese.reciteDictationStats?.wrongBlankIds,
    ).toContain('poem-1-b1');

    // PUT /state 若误传入重叠 masteredBlankIds 与 wrongBlankIds，归一化后亦严格互斥
    const overlapPut = await authedJson<{
      state: PortalCloudState;
      revision: number;
    }>(session, 'PUT', `/api/portal/children/${child.id}/state`, {
      baseRevision: relapseMerge.data.revision,
      state: {
        ...relapseMerge.data.state,
        chinese: {
          ...relapseMerge.data.state.chinese,
          reciteDictationStats: {
            masteredBlankIds: ['poem-1-b1', 'poem-1-b2'],
            wrongBlankIds: ['poem-1-b1'],
            totalAnswered: 12,
            totalCorrect: 10,
            roundsCompleted: 3,
            updatedAt: '2026-12-26',
          },
        },
      },
    });
    expect(overlapPut.status).toBe(200);
    expect(
      overlapPut.data.state.chinese.reciteDictationStats?.masteredBlankIds,
    ).toEqual(['poem-1-b2']);
    expect(
      overlapPut.data.state.chinese.reciteDictationStats?.wrongBlankIds,
    ).toEqual(['poem-1-b1']);
  });
});
