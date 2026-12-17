import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';
import {
  mkdir,
  mkdtemp,
  readFile,
  rm,
  stat,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { join } from 'node:path';
import argon2 from 'argon2';
import { buildApp } from '../apps/api/src/app';
import { prismaStore } from '../apps/api/src/auth/store';
import { chapters, isChapter, units } from '../apps/api/src/english/curriculum';
import {
  gameAnswers,
  gameAudioPaths,
  gameBooks,
  gameIds,
} from '../apps/api/src/english/games';
import {
  buildQuestionBank,
  hasQuizForChapter,
  questionKey,
  type QuizQuestion,
} from '../apps/api/src/english/quiz';
import {
  isOriginalReader,
  originalReaders,
} from '../apps/api/src/english/readers';
import { beijingDayStartAfter } from '../apps/api/src/english/time';
import { testDatabase } from './support/database';

const origin = 'http://127.0.0.1:5186';
const ownerPassword = 'owner-password-123';
const momPassword = 'mom-password-456';
const outsiderPassword = 'outsider-password-789';

let env: Awaited<ReturnType<typeof testDatabase>>;
let app: Awaited<ReturnType<typeof buildApp>>;
let assetsRoot: string;
let textbookPath: string;
let textbookAudioPath: string;

function cookiePair(res: { headers: Record<string, unknown> }) {
  const raw = res.headers['set-cookie'];
  const first = Array.isArray(raw) ? raw[0] : raw;
  return String(first).split(';')[0]!;
}

async function resetDb() {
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

async function loginAs(email: string, rawPassword: string) {
  const res = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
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
    rawPayload: res.rawPayload,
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
}, 30000);

afterAll(async () => {
  await env?.close();
});

beforeEach(async () => {
  await resetDb();
  assetsRoot = await mkdtemp('/tmp/english-assets-test-');
  textbookPath = join(assetsRoot, 'textbook');
  textbookAudioPath = join(assetsRoot, 'textbook-audio');
  await mkdir(join(textbookPath, '4a', 'pages'), { recursive: true });
  await mkdir(join(textbookAudioPath, '4a'), { recursive: true });

  app = await buildApp({
    store: prismaStore(env.db),
    db: env.db,
    storageRoot: join(env.root, 'private'),
    englishAssets: {
      textbookPath,
      textbookAudioPath,
    },
    origin,
  });
});

afterEach(async () => {
  await app?.close();
  if (assetsRoot) {
    await rm(assetsRoot, { recursive: true, force: true });
  }
});

describe('unified english api routes under /api/english/*', () => {
  it('test_english_learning_plan_tasks_games_and_overview', async () => {
    const { family } = await seedUserWithFamily(
      'dad@example.test',
      '爸爸',
      '小米家',
      ownerPassword,
    );
    await seedUserWithFamily(
      'outsider@example.test',
      '外人',
      '外人家',
      outsiderPassword,
    );

    const dad = await loginAs('dad@example.test', ownerPassword);
    const outsider = await loginAs('outsider@example.test', outsiderPassword);
    const mom = await inviteParentIntoFamily(
      dad,
      family.id,
      'mom@example.test',
      '妈妈',
      momPassword,
    );

    // Catalog routes require unified auth (401 when guest, 200 + no-store when authenticated)
    const guestCurriculum = await app.inject({
      url: '/api/english/curriculum',
    });
    expect(guestCurriculum.statusCode).toBe(401);
    expect(guestCurriculum.headers['cache-control']).toBe('no-store');

    const guestGames = await app.inject({ url: '/api/english/games' });
    expect(guestGames.statusCode).toBe(401);
    expect(guestGames.headers['cache-control']).toBe('no-store');

    const curriculum = await authedJson<{ chapters: unknown[] }>(
      dad,
      'GET',
      '/api/english/curriculum',
    );
    expect(curriculum.status).toBe(200);
    expect(curriculum.headers['cache-control']).toBe('no-store');
    expect(curriculum.data.chapters).toHaveLength(64);

    const gamesCatalog = await authedJson<{
      games: unknown[];
      books: unknown[];
    }>(mom, 'GET', '/api/english/games');
    expect(gamesCatalog.status).toBe(200);
    expect(gamesCatalog.headers['cache-control']).toBe('no-store');
    expect(gamesCatalog.data.games).toHaveLength(4);
    expect(gamesCatalog.data.books.length).toBeGreaterThanOrEqual(18);

    // Create child via unified /api/children (starts with empty englishProfile / englishTasks)
    const childRes = await authedJson<{ child: { id: string } }>(
      dad,
      'POST',
      '/api/children',
      { nickname: '小米', grade: 4 },
    );
    expect(childRes.status).toBe(201);
    const childId = childRes.data.child.id;
    const base = `/api/english/children/${childId}`;

    // Unauthenticated rejected with 401
    expect((await app.inject({ url: `${base}/state` })).statusCode).toBe(401);

    // Initial state normalizes default profile and 4 tasks
    const initialState = await authedJson<{
      child: { id: string; familyId: string; name: string };
      profile: {
        grade: number;
        schoolTextbook: string;
        readingSeries: string;
        readingLevel: string;
      };
      tasks: { id: string; minutes: number; points: number }[];
      totalStars: number;
      serverDate: string;
    }>(dad, 'GET', `${base}/state`);
    expect(initialState.status).toBe(200);
    expect(initialState.headers['cache-control']).toBe('no-store');
    expect(initialState.data.child.id).toBe(childId);
    expect(initialState.data.child.familyId).toBe(family.id);
    expect(initialState.data.child.name).toBe('小米');
    expect(initialState.data.profile.grade).toBe(4);
    expect(initialState.data.profile.readingSeries).toBe('牛津阅读树');
    expect(initialState.data.tasks).toHaveLength(4);
    expect(initialState.data.totalStars).toBe(0);
    expect(initialState.data.serverDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    // Invalid plan rejected with 400
    const badPlan = await authedJson(dad, 'PUT', `${base}/plan`, {
      profile: {
        grade: 9,
        schoolTextbook: '',
        readingSeries: 'RAZ',
        readingLevel: '',
      },
      tasks: initialState.data.tasks,
    });
    expect(badPlan.status).toBe(400);

    // Valid plan persisted to PostgreSQL + audit event
    const updatedTasks = initialState.data.tasks.map((t) =>
      t.id === 'listen' ? { ...t, minutes: 10 } : t,
    );
    const planRes = await authedJson<{
      profile: {
        grade: number;
        readingSeries: string;
        readingLevel: string;
        schoolLesson: string;
      };
      tasks: { id: string; minutes: number }[];
    }>(dad, 'PUT', `${base}/plan`, {
      profile: {
        grade: 5,
        schoolTextbook: 'WUCHANG SHIYAN 4A',
        readingSeries: 'RAZ',
        readingLevel: 'G',
        schoolLesson: '4a-u1-l1',
      },
      tasks: updatedTasks,
    });
    expect(planRes.status).toBe(200);
    expect(planRes.data.profile.grade).toBe(5);
    expect(planRes.data.profile.readingSeries).toBe('RAZ');
    expect(planRes.data.tasks.find((t) => t.id === 'listen')?.minutes).toBe(10);

    const audits = await env.db.englishAuditEvent.findMany({
      where: { familyId: family.id },
    });
    expect(audits.some((a) => a.action === 'plan-updated')).toBe(true);

    // Chapter switch preserves other profile fields
    expect(
      (await authedJson(dad, 'POST', `${base}/chapter`, { lessonId: 'bad' }))
        .status,
    ).toBe(400);
    const chapterRes = await authedJson<{
      profile: {
        schoolLesson: string;
        schoolTextbook: string;
        readingSeries: string;
      };
    }>(mom, 'POST', `${base}/chapter`, { lessonId: '4a-u1-l3' });
    expect(chapterRes.status).toBe(200);
    expect(chapterRes.data.profile.schoolLesson).toBe('4a-u1-l3');
    expect(chapterRes.data.profile.schoolTextbook).toBe('WUCHANG SHIYAN 4A');
    expect(chapterRes.data.profile.readingSeries).toBe('RAZ');

    // Daily tasks + idempotency
    const listenRes = await authedJson<{
      totalStars: number;
      lessonRecords: { lessonId: string; completed: string[] }[];
    }>(dad, 'POST', `${base}/tasks/listen`, { bookId: '4a-u1-l3' });
    expect(listenRes.status).toBe(200);
    expect(listenRes.data.totalStars).toBe(10);
    expect(listenRes.data.lessonRecords[0]?.completed).toEqual(['listen']);

    const listenRepeat = await authedJson<{ totalStars: number }>(
      dad,
      'POST',
      `${base}/tasks/listen`,
      { bookId: '4a-u1-l3' },
    );
    expect(listenRepeat.data.totalStars).toBe(10);

    expect(
      (
        await authedJson(dad, 'POST', `${base}/tasks/words`, {
          expressions: '   ',
          bookId: '4a-u1-l3',
        })
      ).status,
    ).toBe(400);

    const wordsRes = await authedJson<{
      totalStars: number;
      records: { completed: string[]; expressions: string }[];
    }>(mom, 'POST', `${base}/tasks/words`, {
      expressions: 'feel brave',
      bookId: '4a-u1-l3',
    });
    expect(wordsRes.status).toBe(200);
    expect(wordsRes.data.totalStars).toBe(20);
    expect(wordsRes.data.records[0]?.expressions).toBe('feel brave');

    // Games validation and daily single star reward across games
    expect(
      (
        await authedJson(dad, 'POST', `${base}/games/listen-word`, {
          bookId: 'garden',
          level: 'easy',
          answers: ['wrong'],
        })
      ).status,
    ).toBe(400);

    for (const gid of gameIds) {
      const gameRes = await authedJson<{
        totalStars: number;
        gameRecords: { games: string[] }[];
      }>(dad, 'POST', `${base}/games/${gid}`, {
        bookId: 'garden',
        level: 'easy',
        answers: gameAnswers(gid, 'garden', 'easy')!,
      });
      expect(gameRes.status).toBe(200);
      expect(gameRes.data.totalStars).toBe(30);
    }

    // Legacy import + validation + idempotency
    expect(
      (
        await authedJson(dad, 'POST', `${base}/import`, {
          records: [{ date: '2026-02-30', completed: ['read'] }],
        })
      ).status,
    ).toBe(400);

    const importRecords = [
      { date: '2026-01-01', completed: ['listen', 'read'], expressions: '' },
    ];
    const import1 = await authedJson<{
      imported: number;
      skipped: number;
      totalStars: number;
    }>(dad, 'POST', `${base}/import`, { records: importRecords });
    expect(import1.status).toBe(200);
    expect(import1.data.imported).toBe(2);
    expect(import1.data.skipped).toBe(0);
    expect(import1.data.totalStars).toBe(50);

    const import2 = await authedJson<{
      imported: number;
      skipped: number;
      totalStars: number;
    }>(dad, 'POST', `${base}/import`, { records: importRecords });
    expect(import2.status).toBe(200);
    expect(import2.data.imported).toBe(0);
    expect(import2.data.skipped).toBe(2);
    expect(import2.data.totalStars).toBe(50);

    // Invited parent mom sees identical state & overview in PostgreSQL
    const momState = await authedJson<{
      totalStars: number;
      gameRecords: { games: string[] }[];
    }>(mom, 'GET', `${base}/state`);
    expect(momState.status).toBe(200);
    expect(momState.data.totalStars).toBe(50);
    expect(momState.data.gameRecords[0]?.games).toHaveLength(4);

    const momOverview = await authedJson<{
      week: { tasks: number; quizzes: number; reviews: number };
      lessons: { id: string; completed: string[] }[];
    }>(mom, 'GET', `${base}/overview`);
    expect(momOverview.status).toBe(200);
    expect(momOverview.data.week.tasks).toBe(4);
    expect(
      momOverview.data.lessons.find((l) => l.id === '4a-u1-l3')?.completed,
    ).toEqual(expect.arrayContaining(['listen', 'words']));

    // Cross-family outsider is blocked with 403 on every child endpoint
    expect((await authedJson(outsider, 'GET', `${base}/state`)).status).toBe(
      403,
    );
    expect((await authedJson(outsider, 'GET', `${base}/overview`)).status).toBe(
      403,
    );
    expect(
      (
        await authedJson(outsider, 'PUT', `${base}/plan`, {
          profile: planRes.data.profile,
          tasks: updatedTasks,
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await authedJson(outsider, 'POST', `${base}/chapter`, {
          lessonId: '4a-u1-l1',
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await authedJson(outsider, 'POST', `${base}/tasks/read`, {
          bookId: 'garden',
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await authedJson(outsider, 'POST', `${base}/games/listen-word`, {
          bookId: 'garden',
          level: 'easy',
          answers: gameAnswers('listen-word', 'garden', 'easy'),
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await authedJson(outsider, 'POST', `${base}/import`, {
          records: importRecords,
        })
      ).status,
    ).toBe(403);
  });

  it('test_english_quiz_idempotency_optimistic_lock_and_spaced_review', async () => {
    const { family } = await seedUserWithFamily(
      'dad@example.test',
      '爸爸',
      '小米家',
      ownerPassword,
    );
    await seedUserWithFamily(
      'outsider@example.test',
      '外人',
      '外人家',
      outsiderPassword,
    );

    const dad = await loginAs('dad@example.test', ownerPassword);
    const outsider = await loginAs('outsider@example.test', outsiderPassword);
    const mom = await inviteParentIntoFamily(
      dad,
      family.id,
      'mom@example.test',
      '妈妈',
      momPassword,
    );

    const childRes = await authedJson<{ child: { id: string } }>(
      dad,
      'POST',
      '/api/children',
      { nickname: '小米', grade: 4 },
    );
    const childId = childRes.data.child.id;
    const base = `/api/english/children/${childId}`;

    // Start quiz with requestKey
    const requestKey = 'quiz-req-key-00000001';
    const start1 = await authedJson<{
      id: string;
      lessonId: string;
      version: number;
      score: number | null;
      submittedAt: number | null;
      questions: {
        id: string;
        options: { id: string; text: string }[];
        answer?: string;
        explanation?: string;
      }[];
      report?: unknown;
    }>(dad, 'POST', `${base}/quizzes`, { lessonId: '4a-u1-l3', requestKey });
    expect(start1.status).toBe(201);
    const attempt = start1.data;
    expect(attempt.questions).toHaveLength(6);
    expect(attempt.score).toBeNull();
    expect(attempt.submittedAt).toBeNull();
    expect(attempt.report).toBeUndefined();
    expect(attempt.version).toBe(0);
    for (const q of attempt.questions) {
      expect(q.answer).toBeUndefined();
      expect(q.explanation).toBeUndefined();
    }

    // Idempotent replay returns same attempt
    const replay = await authedJson<{ id: string }>(
      dad,
      'POST',
      `${base}/quizzes`,
      { lessonId: '4a-u1-l3', requestKey },
    );
    expect(replay.data.id).toBe(attempt.id);

    // Same requestKey with different lessonId returns 409
    const mismatchLesson = await authedJson(dad, 'POST', `${base}/quizzes`, {
      lessonId: '4a-u1-l4',
      requestKey,
    });
    expect(mismatchLesson.status).toBe(409);

    // GET quiz detail hides answers before submit; outsider gets 403
    expect(
      (await authedJson(outsider, 'GET', `${base}/quizzes/${attempt.id}`))
        .status,
    ).toBe(403);
    const detailBefore = await authedJson<{
      questions: { answer?: string; explanation?: string }[];
    }>(mom, 'GET', `${base}/quizzes/${attempt.id}`);
    expect(detailBefore.status).toBe(200);
    for (const q of detailBefore.data.questions) {
      expect(q.answer).toBeUndefined();
      expect(q.explanation).toBeUndefined();
    }

    // Incomplete submit returns 400
    expect(
      (
        await authedJson(dad, 'POST', `${base}/quizzes/${attempt.id}/submit`, {
          version: 0,
          choices: {},
        })
      ).status,
    ).toBe(400);

    // Read ground-truth answers from PG to build 4 right + 2 wrong choices
    const pgAttempt = await env.db.englishQuizAttempt.findUniqueOrThrow({
      where: { id: attempt.id },
    });
    const snapshot = pgAttempt.questions as unknown as QuizQuestion[];
    const choices = Object.fromEntries(
      snapshot.map((q, idx) => [
        q.id,
        idx < 2 ? q.options.find((o) => o.id !== q.answer)!.id : q.answer,
      ]),
    );

    // Invalid choice ID rejected with 400
    expect(
      (
        await authedJson(dad, 'PUT', `${base}/quizzes/${attempt.id}/answers`, {
          version: 0,
          choices: { ...choices, [snapshot[0]!.id]: 'fabricated-option-id' },
        })
      ).status,
    ).toBe(400);

    // Valid draft save increments version
    const saved = await authedJson<{
      version: number;
      report?: unknown;
      questions: { answer?: string }[];
    }>(dad, 'PUT', `${base}/quizzes/${attempt.id}/answers`, {
      version: 0,
      choices,
    });
    expect(saved.status).toBe(200);
    expect(saved.data.version).toBe(1);
    expect(saved.data.report).toBeUndefined();
    expect(saved.data.questions[0]?.answer).toBeUndefined();

    // Stale version on draft save returns 409
    const stalePut = await authedJson(
      mom,
      'PUT',
      `${base}/quizzes/${attempt.id}/answers`,
      { version: 0, choices },
    );
    expect(stalePut.status).toBe(409);

    // Stale version on submit returns 409
    expect(
      (
        await authedJson(dad, 'POST', `${base}/quizzes/${attempt.id}/submit`, {
          version: 0,
          choices,
        })
      ).status,
    ).toBe(409);

    // Submit with valid version grades on server (ignores client score)
    const submitted = await authedJson<{
      score: number;
      submittedAt: number;
      report: {
        correct: number;
        details: {
          id: string;
          answer: string;
          explanation: string;
          correct: boolean;
        }[];
      };
    }>(dad, 'POST', `${base}/quizzes/${attempt.id}/submit`, {
      version: 1,
      choices,
      score: 100,
    });
    expect(submitted.status).toBe(200);
    expect(submitted.data.score).toBe(67);
    expect(typeof submitted.data.submittedAt).toBe('number');
    expect(submitted.data.report.correct).toBe(4);
    expect(
      submitted.data.report.details.filter((d) => !d.correct),
    ).toHaveLength(2);
    expect(submitted.data.report.details[0]?.answer).toBeTruthy();
    expect(submitted.data.report.details[0]?.explanation).toBeTruthy();

    // Draft save after submit returns 409
    expect(
      (
        await authedJson(dad, 'PUT', `${base}/quizzes/${attempt.id}/answers`, {
          version: 2,
          choices,
        })
      ).status,
    ).toBe(409);

    // Re-submit is idempotent
    expect(
      (
        await authedJson<{ score: number }>(
          dad,
          'POST',
          `${base}/quizzes/${attempt.id}/submit`,
          {},
        )
      ).data.score,
    ).toBe(67);

    // Wrong questions were upserted into english_question_reviews
    const reviewRows = await env.db.englishQuestionReview.findMany({
      where: { childId },
    });
    expect(reviewRows).toHaveLength(2);
    expect(reviewRows.every((r) => r.stage === 0)).toBe(true);
    expect(reviewRows.every((r) => r.sourceAttempt === attempt.id)).toBe(true);

    // Overview lists 2 pending due questions without revealing answers
    const overview1 = await authedJson<{
      due: number;
      week: { quizzes: number; reviews: number };
      pending: {
        key: string;
        sourceAttempt: string;
        stage: number;
        dueAt: number;
        version: number;
        question: { id: string; answer?: string; explanation?: string };
      }[];
    }>(mom, 'GET', `${base}/overview`);
    expect(overview1.status).toBe(200);
    expect(overview1.data.pending).toHaveLength(2);
    expect(overview1.data.due).toBe(2);
    expect(overview1.data.week.quizzes).toBe(1);
    expect(overview1.data.week.reviews).toBe(0);
    expect(overview1.data.pending[0]?.question.answer).toBeUndefined();
    expect(overview1.data.pending[0]?.question.explanation).toBeUndefined();

    // Advance Ebbinghaus stages for item0: 0 -> 1 (+1d) -> 2 (+3d) -> 3 (+7d) -> 4 (mastered)
    const item0 = overview1.data.pending[0]!;
    const q0 = snapshot.find((q) => q.id === item0.question.id)!;
    expect(item0.key).toBe(questionKey('4a-u1-l3', q0));

    // Outsider blocked with 403
    expect(
      (
        await authedJson(outsider, 'POST', `${base}/reviews/${item0.key}`, {
          choice: q0.answer,
          sourceAttempt: item0.sourceAttempt,
          version: item0.version,
        })
      ).status,
    ).toBe(403);

    // Invalid option returns 400
    expect(
      (
        await authedJson(dad, 'POST', `${base}/reviews/${item0.key}`, {
          choice: 'invalid',
          sourceAttempt: item0.sourceAttempt,
          version: item0.version,
        })
      ).status,
    ).toBe(400);

    // Stage 0 -> 1 (+1 day)
    const beforeStep1 = Date.now();
    const rev1 = await authedJson<{
      correct: boolean;
      answer: string;
      explanation: string;
      stage: number;
      dueAt: number;
    }>(mom, 'POST', `${base}/reviews/${item0.key}`, {
      choice: q0.answer,
      sourceAttempt: item0.sourceAttempt,
      version: item0.version,
    });
    expect(rev1.status).toBe(200);
    expect(rev1.data.correct).toBe(true);
    expect(rev1.data.answer).toBe(q0.answer);
    expect(rev1.data.stage).toBe(1);
    const expectedDue1 = [
      beijingDayStartAfter(1, new Date(beforeStep1)).getTime(),
      beijingDayStartAfter(1, new Date()).getTime(),
    ];
    expect(expectedDue1).toContain(rev1.data.dueAt);

    // Stale version returns 409
    expect(
      (
        await authedJson(dad, 'POST', `${base}/reviews/${item0.key}`, {
          choice: q0.answer,
          sourceAttempt: item0.sourceAttempt,
          version: item0.version,
        })
      ).status,
    ).toBe(409);

    // Not yet due returns 409 even with updated version
    expect(
      (
        await authedJson(dad, 'POST', `${base}/reviews/${item0.key}`, {
          choice: q0.answer,
          sourceAttempt: item0.sourceAttempt,
          version: item0.version + 1,
        })
      ).status,
    ).toBe(409);

    // Simulate dueAt arriving for stages 2 (+3d), 3 (+7d), 4 (+7d)
    for (const [expectedStage, expectedDays] of [
      [2, 3],
      [3, 7],
      [4, 7],
    ] as const) {
      await env.db.englishQuestionReview.update({
        where: {
          childId_questionKey: { childId, questionKey: item0.key },
        },
        data: { dueAt: new Date(Date.now() - 1000) },
      });
      const current = (
        await authedJson<{
          pending: { key: string; version: number; stage: number }[];
        }>(dad, 'GET', `${base}/overview`)
      ).data.pending.find((p) => p.key === item0.key)!;
      const before = Date.now();
      const next = await authedJson<{ stage: number; dueAt: number }>(
        dad,
        'POST',
        `${base}/reviews/${item0.key}`,
        {
          choice: q0.answer,
          sourceAttempt: item0.sourceAttempt,
          version: current.version,
        },
      );
      expect(next.status).toBe(200);
      expect(next.data.stage).toBe(expectedStage);
      const expectedDue = [
        beijingDayStartAfter(expectedDays, new Date(before)).getTime(),
        beijingDayStartAfter(expectedDays, new Date()).getTime(),
      ];
      expect(expectedDue).toContain(next.data.dueAt);
    }

    // Wrong review resets stage to 0 (+1d) and stage-4 mastered item leaves pending
    const overviewAfterMastery = await authedJson<{
      due: number;
      week: { reviews: number };
      pending: {
        key: string;
        sourceAttempt: string;
        version: number;
        question: { id: string };
      }[];
    }>(dad, 'GET', `${base}/overview`);
    expect(overviewAfterMastery.data.pending).toHaveLength(1);
    expect(overviewAfterMastery.data.due).toBe(1);

    const item1 = overviewAfterMastery.data.pending[0]!;
    const q1 = snapshot.find((q) => q.id === item1.question.id)!;
    const wrongChoice = q1.options.find((o) => o.id !== q1.answer)!.id;
    const resetRev = await authedJson<{
      correct: boolean;
      stage: number;
      dueAt: number;
    }>(dad, 'POST', `${base}/reviews/${item1.key}`, {
      choice: wrongChoice,
      sourceAttempt: item1.sourceAttempt,
      version: item1.version,
    });
    expect(resetRev.status).toBe(200);
    expect(resetRev.data.correct).toBe(false);
    expect(resetRev.data.stage).toBe(0);

    const listRes = await authedJson<{ id: string; score: number }[]>(
      dad,
      'GET',
      `${base}/quizzes?lessonId=4a-u1-l3`,
    );
    expect(listRes.status).toBe(200);
    expect(listRes.data).toHaveLength(1);
    expect(listRes.data[0]?.score).toBe(67);
  });

  it('test_english_quiz_submit_and_review_concurrent_lock_and_stale_version_409', async () => {
    const { family } = await seedUserWithFamily(
      'dad@example.test',
      '爸爸',
      '小米家',
      ownerPassword,
    );
    const dad = await loginAs('dad@example.test', ownerPassword);
    const mom = await inviteParentIntoFamily(
      dad,
      family.id,
      'mom@example.test',
      '妈妈',
      momPassword,
    );

    const childRes = await authedJson<{ child: { id: string } }>(
      dad,
      'POST',
      '/api/children',
      { nickname: '小米', grade: 4 },
    );
    const childId = childRes.data.child.id;
    const base = `/api/english/children/${childId}`;

    // Attempt 1: fail the shared comprehension question (guaranteed present on every 4a-u1-l3 quiz)
    const a1Res = await authedJson<{ id: string; version: number }>(
      dad,
      'POST',
      `${base}/quizzes`,
      { lessonId: '4a-u1-l3', requestKey: 'concurrent-req-a1-0001' },
    );
    expect(a1Res.status).toBe(201);
    const a1Row = await env.db.englishQuizAttempt.findUniqueOrThrow({
      where: { id: a1Res.data.id },
    });
    const a1Questions = a1Row.questions as unknown as QuizQuestion[];
    const a1Comp = a1Questions.find((q) => q.audio.kind === 'textbook')!;
    const a1Choices = Object.fromEntries(
      a1Questions.map((q) => [
        q.id,
        q.id === a1Comp.id
          ? q.options.find((o) => o.id !== q.answer)!.id
          : q.answer,
      ]),
    );
    const a1Submit = await authedJson(
      dad,
      'POST',
      `${base}/quizzes/${a1Res.data.id}/submit`,
      { version: a1Res.data.version, choices: a1Choices },
    );
    expect(a1Submit.status).toBe(200);

    const overview1 = await authedJson<{
      pending: { key: string; sourceAttempt: string; version: number }[];
    }>(mom, 'GET', `${base}/overview`);
    const pendingComp = overview1.data.pending.find(
      (p) => p.key === questionKey('4a-u1-l3', a1Comp),
    )!;
    expect(pendingComp.sourceAttempt).toBe(a1Res.data.id);
    expect(pendingComp.version).toBe(0);

    // Attempt 2: start a second quiz on the same lesson and fail the same comprehension question
    const a2Res = await authedJson<{ id: string; version: number }>(
      dad,
      'POST',
      `${base}/quizzes`,
      { lessonId: '4a-u1-l3', requestKey: 'concurrent-req-a2-0001' },
    );
    expect(a2Res.status).toBe(201);
    const a2Row = await env.db.englishQuizAttempt.findUniqueOrThrow({
      where: { id: a2Res.data.id },
    });
    const a2Questions = a2Row.questions as unknown as QuizQuestion[];
    const a2Comp = a2Questions.find((q) => q.audio.kind === 'textbook')!;
    expect(questionKey('4a-u1-l3', a2Comp)).toBe(pendingComp.key);
    const a2Choices = Object.fromEntries(
      a2Questions.map((q) => [
        q.id,
        q.id === a2Comp.id
          ? q.options.find((o) => o.id !== q.answer)!.id
          : q.answer,
      ]),
    );

    // Concurrently submit Attempt 2 while mom attempts to review Attempt 1's version=0
    const [a2Submit, concurrentReview] = await Promise.all([
      authedJson<{ submittedAt: number }>(
        dad,
        'POST',
        `${base}/quizzes/${a2Res.data.id}/submit`,
        { version: a2Res.data.version, choices: a2Choices },
      ),
      authedJson<{ stage: number }>(
        mom,
        'POST',
        `${base}/reviews/${pendingComp.key}`,
        {
          choice: a1Comp.answer,
          sourceAttempt: pendingComp.sourceAttempt,
          version: pendingComp.version,
        },
      ),
    ]);

    expect(a2Submit.status).toBe(200);
    expect([200, 409]).toContain(concurrentReview.status);

    // Under monotonic child lock, the persisted review MUST reflect Attempt 2 reset (stage 0, sourceAttempt=A2)
    const persisted = await env.db.englishQuestionReview.findUniqueOrThrow({
      where: {
        childId_questionKey: { childId, questionKey: pendingComp.key },
      },
    });
    expect(persisted.sourceAttempt).toBe(a2Res.data.id);
    expect(persisted.stage).toBe(0);
    expect(persisted.version).toBeGreaterThanOrEqual(1);

    // Stale A1 sourceAttempt or stale version=0 must always be rejected with 409
    expect(
      (
        await authedJson(mom, 'POST', `${base}/reviews/${pendingComp.key}`, {
          choice: a2Comp.answer,
          sourceAttempt: a1Res.data.id,
          version: 0,
        })
      ).status,
    ).toBe(409);
    expect(
      (
        await authedJson(mom, 'POST', `${base}/reviews/${pendingComp.key}`, {
          choice: a2Comp.answer,
          sourceAttempt: a2Res.data.id,
          version: 0,
        })
      ).status,
    ).toBe(409);

    // Reviewing with the current Attempt 2 sourceAttempt & version succeeds
    const validReview = await authedJson<{ stage: number }>(
      mom,
      'POST',
      `${base}/reviews/${pendingComp.key}`,
      {
        choice: a2Comp.answer,
        sourceAttempt: a2Res.data.id,
        version: persisted.version,
      },
    );
    expect(validReview.status).toBe(200);
    expect(validReview.data.stage).toBe(1);
  });

  it('test_english_textbook_4a_range_206_416_and_whitelist_security', async () => {
    const { family } = await seedUserWithFamily(
      'dad@example.test',
      '爸爸',
      '小米家',
      ownerPassword,
    );
    await seedUserWithFamily(
      'outsider@example.test',
      '外人',
      '外人家',
      outsiderPassword,
    );

    const dad = await loginAs('dad@example.test', ownerPassword);
    const outsider = await loginAs('outsider@example.test', outsiderPassword);
    const mom = await inviteParentIntoFamily(
      dad,
      family.id,
      'mom@example.test',
      '妈妈',
      momPassword,
    );

    const childRes = await authedJson<{ child: { id: string } }>(
      dad,
      'POST',
      '/api/children',
      { nickname: '小米', grade: 4 },
    );
    const childId = childRes.data.child.id;

    // Seed private 4A MP3 / JPG / PDF files and an outside symlink target
    const mp3Bytes = Buffer.from(
      Array.from({ length: 1000 }, (_, i) => i % 256),
    );
    const jpgBytes = Buffer.from(
      Array.from({ length: 512 }, (_, i) => (i + 7) % 256),
    );
    const pdfBytes = Buffer.from(
      Array.from({ length: 2048 }, (_, i) => (i + 13) % 256),
    );
    await writeFile(join(textbookAudioPath, '4a', 'track-6.mp3'), mp3Bytes);
    await writeFile(join(textbookPath, '4a', 'pages', 'page-2.jpg'), jpgBytes);
    await writeFile(join(textbookPath, '4a', 'book.pdf'), pdfBytes);

    const outsideSecret = join(assetsRoot, 'secret.txt');
    await writeFile(outsideSecret, Buffer.from('top-secret-outside-root'));
    await symlink(outsideSecret, join(textbookAudioPath, '4a', 'track-10.mp3'));

    const audioUrl = `/api/english/children/${childId}/textbook-audio/4a/6`;
    const pageUrl = `/api/english/children/${childId}/textbook/4a/pages/2`;
    const pdfUrl = `/api/english/children/${childId}/textbook/4a/pdf`;

    // Unauthenticated requests get 401
    expect((await app.inject({ url: audioUrl })).statusCode).toBe(401);
    expect((await app.inject({ url: pageUrl })).statusCode).toBe(401);
    expect((await app.inject({ url: pdfUrl })).statusCode).toBe(401);

    // Cross-family outsider gets 403
    expect(
      (
        await app.inject({
          url: audioUrl,
          headers: { cookie: outsider.cookie },
        })
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await app.inject({
          url: pageUrl,
          headers: { cookie: outsider.cookie },
        })
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await app.inject({
          url: pdfUrl,
          headers: { cookie: outsider.cookie },
        })
      ).statusCode,
    ).toBe(403);

    // Full MP3 download
    const fullAudio = await app.inject({
      url: audioUrl,
      headers: { cookie: dad.cookie },
    });
    expect(fullAudio.statusCode).toBe(200);
    expect(fullAudio.headers['content-type']).toBe('audio/mpeg');
    expect(fullAudio.headers['cache-control']).toBe('no-store');
    expect(fullAudio.rawPayload).toEqual(mp3Bytes);

    // Range: bytes=0-15 -> 206 + exact Content-Range + Cache-Control: no-store
    const audioRange = await app.inject({
      url: audioUrl,
      headers: { cookie: mom.cookie, range: 'bytes=0-15' },
    });
    expect(audioRange.statusCode).toBe(206);
    expect(audioRange.headers['content-range']).toBe('bytes 0-15/1000');
    expect(audioRange.headers['cache-control']).toBe('no-store');
    expect(audioRange.rawPayload).toEqual(mp3Bytes.subarray(0, 16));

    // Out-of-range -> 416
    const audioOutOfRange = await app.inject({
      url: audioUrl,
      headers: { cookie: dad.cookie, range: 'bytes=2000-' },
    });
    expect(audioOutOfRange.statusCode).toBe(416);
    expect(audioOutOfRange.headers['content-range']).toBe('bytes */1000');
    expect(audioOutOfRange.headers['cache-control']).toBe('no-store');

    // Suffix & malformed Range
    const audioSuffix = await app.inject({
      url: audioUrl,
      headers: { cookie: dad.cookie, range: 'bytes=-50' },
    });
    expect(audioSuffix.statusCode).toBe(206);
    expect(audioSuffix.headers['content-range']).toBe('bytes 950-999/1000');
    expect(audioSuffix.rawPayload).toEqual(mp3Bytes.subarray(950));

    const audioMalformed = await app.inject({
      url: audioUrl,
      headers: { cookie: dad.cookie, range: 'bytes=abc' },
    });
    expect(audioMalformed.statusCode).toBe(416);
    expect(audioMalformed.headers['cache-control']).toBe('no-store');

    // Page image 206 + 416
    const pageRange = await app.inject({
      url: pageUrl,
      headers: { cookie: dad.cookie, range: 'bytes=0-15' },
    });
    expect(pageRange.statusCode).toBe(206);
    expect(pageRange.headers['content-type']).toBe('image/jpeg');
    expect(pageRange.headers['content-range']).toBe('bytes 0-15/512');
    expect(pageRange.headers['cache-control']).toBe('no-store');
    expect(pageRange.rawPayload).toEqual(jpgBytes.subarray(0, 16));

    const pageOutOfRange = await app.inject({
      url: pageUrl,
      headers: { cookie: dad.cookie, range: 'bytes=999-' },
    });
    expect(pageOutOfRange.statusCode).toBe(416);

    // PDF 206 + 416
    const pdfRange = await app.inject({
      url: pdfUrl,
      headers: { cookie: mom.cookie, range: 'bytes=0-15' },
    });
    expect(pdfRange.statusCode).toBe(206);
    expect(pdfRange.headers['content-type']).toBe('application/pdf');
    expect(pdfRange.headers['content-range']).toBe('bytes 0-15/2048');
    expect(pdfRange.headers['cache-control']).toBe('no-store');
    expect(pdfRange.rawPayload).toEqual(pdfBytes.subarray(0, 16));

    const pdfOutOfRange = await app.inject({
      url: pdfUrl,
      headers: { cookie: dad.cookie, range: 'bytes=5000-' },
    });
    expect(pdfOutOfRange.statusCode).toBe(416);

    // Invalid track/page whitelist & path traversal & symlink escape rejected with 400/404
    const encodedTraversal = await app.inject({
      url: `/api/english/children/${childId}/textbook-audio/4a/..%2Fetc%2Fpasswd`,
      headers: { cookie: dad.cookie },
    });
    expect([400, 404]).toContain(encodedTraversal.statusCode);
    expect(encodedTraversal.headers['cache-control']).toBe('no-store');

    const rawTraversal = await app.inject({
      url: `/api/english/children/${childId}/textbook-audio/4a/../etc/passwd`,
      headers: { cookie: dad.cookie },
    });
    expect([400, 404]).toContain(rawTraversal.statusCode);

    const unknownTrack = await app.inject({
      url: `/api/english/children/${childId}/textbook-audio/4a/999`,
      headers: { cookie: dad.cookie },
    });
    expect(unknownTrack.statusCode).toBe(404);

    const symlinkEscape = await app.inject({
      url: `/api/english/children/${childId}/textbook-audio/4a/10`,
      headers: { cookie: dad.cookie },
    });
    expect(symlinkEscape.statusCode).toBe(404);

    const invalidPageLow = await app.inject({
      url: `/api/english/children/${childId}/textbook/4a/pages/1`,
      headers: { cookie: dad.cookie },
    });
    expect(invalidPageLow.statusCode).toBe(404);

    const invalidPageHigh = await app.inject({
      url: `/api/english/children/${childId}/textbook/4a/pages/999`,
      headers: { cookie: dad.cookie },
    });
    expect(invalidPageHigh.statusCode).toBe(404);

    const encodedPageTraversal = await app.inject({
      url: `/api/english/children/${childId}/textbook/4a/pages/..%2F..%2Fetc%2Fpasswd`,
      headers: { cookie: dad.cookie },
    });
    expect([400, 404]).toContain(encodedPageTraversal.statusCode);
  });

  it('test_english_twelve_graded_readers_games_and_per_book_isolation', async () => {
    await seedUserWithFamily(
      'dad@example.test',
      '爸爸',
      '小米家',
      ownerPassword,
    );
    const dad = await loginAs('dad@example.test', ownerPassword);

    const childRes = await authedJson<{ child: { id: string } }>(
      dad,
      'POST',
      '/api/children',
      { nickname: '小米', grade: 4 },
    );
    expect(childRes.status).toBe(201);
    const childId = childRes.data.child.id;
    const base = `/api/english/children/${childId}`;

    const readerIds = [
      'garden',
      'rain',
      'library',
      'market',
      'stargazing',
      'baking',
      'museum',
      'bicycle',
      'greenhouse',
      'bridge',
      'lighthouse',
      'orchestra',
    ] as const;
    const newReaderIds = [
      'library',
      'market',
      'stargazing',
      'baking',
      'museum',
      'bicycle',
      'greenhouse',
      'bridge',
      'lighthouse',
      'orchestra',
    ] as const;

    // Single source of truth invariants: order, level/translations, and legacy audio timing compatibility
    expect(originalReaders.map((r) => r.id)).toEqual([...readerIds]);
    expect(new Set(originalReaders.map((r) => r.level))).toEqual(
      new Set([1, 2, 3, 4, 5, 6]),
    );
    for (const reader of originalReaders) {
      expect(isOriginalReader(reader.id)).toBe(true);
      expect(reader.paragraphs.length).toBeGreaterThanOrEqual(3);
      expect(reader.translations).toHaveLength(reader.paragraphs.length);
      expect(reader.audioSrc).toBe(`/audio/${reader.id}-follow.m4a`);
      expect(reader.timingsSrc).toBe(`/audio/${reader.id}-follow.json`);
    }
    expect(isOriginalReader('4a-u1-l1')).toBe(false);
    expect(isOriginalReader('unknown')).toBe(false);
    expect(isOriginalReader(null)).toBe(false);

    for (const legacyId of ['garden', 'rain'] as const) {
      const reader = originalReaders.find((r) => r.id === legacyId)!;
      const timingRaw = await readFile(
        join(
          process.cwd(),
          'apps/english/public/audio',
          `${legacyId}-follow.json`,
        ),
        'utf8',
      );
      const timing = JSON.parse(timingRaw) as { text: string };
      expect(`${reader.title}.\n\n${reader.paragraphs.join('\n\n')}`).toBe(
        timing.text,
      );
    }

    const gamesCatalog = await authedJson<{
      games: { id: string }[];
      books: {
        id: string;
        level?: number;
        words: { en: string; zh: string }[];
        easySentences: string[];
        sentences: string[];
        steps: string[];
      }[];
    }>(dad, 'GET', '/api/english/games');
    expect(gamesCatalog.status).toBe(200);
    expect(gamesCatalog.data.books).toHaveLength(76);
    expect(
      gamesCatalog.data.books.find((b) => b.id === 'greenhouse')?.level,
    ).toBe(5);
    expect(
      gamesCatalog.data.books.find((b) => b.id === 'orchestra')?.level,
    ).toBe(6);

    const catalogIds = gamesCatalog.data.books.map((b) => b.id);
    for (const readerId of readerIds) {
      expect(catalogIds).toContain(readerId);
      const readerBook = gamesCatalog.data.books.find(
        (b) => b.id === readerId,
      )!;
      expect(readerBook.words).toHaveLength(6);
      expect(new Set(readerBook.words.map((w) => w.en)).size).toBe(6);
      expect(new Set(readerBook.words.map((w) => w.zh)).size).toBe(6);
      expect(readerBook.steps).toHaveLength(4);
      expect(new Set(readerBook.steps).size).toBe(4);
      expect(readerBook.easySentences).toHaveLength(3);
      expect(readerBook.sentences).toHaveLength(3);
      for (const sentence of [
        ...readerBook.easySentences,
        ...readerBook.sentences,
      ]) {
        expect(sentence).toMatch(/^[^,!?""“”‘’]+$/);
        expect(sentence.endsWith('.')).toBe(true);
        expect(sentence.trim()).toBe(sentence);
        expect(sentence).not.toMatch(/\s{2,}/);
      }
    }

    for (const bookId of newReaderIds) {
      for (const gid of gameIds) {
        for (const level of ['easy', 'challenge'] as const) {
          const expected = gameAnswers(gid, bookId, level);
          expect(expected).not.toBeNull();
          expect(expected!.length).toBeGreaterThan(0);

          const res = await authedJson<{
            totalStars: number;
            gameRecords: { games: string[] }[];
          }>(dad, 'POST', `${base}/games/${gid}`, {
            bookId,
            level,
            answers: expected!,
          });
          expect(res.status).toBe(200);
        }
      }
    }

    // Invalid bookId still rejected with 400
    const badTask = await authedJson(dad, 'POST', `${base}/tasks/listen`, {
      bookId: 'unknown-reader',
    });
    expect(badTask.status).toBe(400);

    // Per-book completion tracking for readers ('library', 'greenhouse', 'orchestra') without polluting 4A overview
    for (const readerId of ['library', 'greenhouse', 'orchestra'] as const) {
      const listenReader = await authedJson<{
        totalStars: number;
        lessonRecords: {
          date: string;
          lessonId: string;
          completed: string[];
        }[];
      }>(dad, 'POST', `${base}/tasks/listen`, { bookId: readerId });
      expect(listenReader.status).toBe(200);
      const record = listenReader.data.lessonRecords.find(
        (r) => r.lessonId === readerId,
      );
      expect(record).toBeDefined();
      expect(record?.completed).toContain('listen');
    }

    const overview = await authedJson<{
      lessons: { id: string; status: string; completed: string[] }[];
      readerCompletedCount: number;
      readerTotalCount: number;
      activityDates: string[];
    }>(dad, 'GET', `${base}/overview`);
    expect(overview.status).toBe(200);
    expect(overview.data.lessons).toHaveLength(64);
    expect(overview.data.lessons.some((l) => l.id === 'library')).toBe(false);
    expect(overview.data.lessons.some((l) => l.id === 'greenhouse')).toBe(
      false,
    );
    expect(overview.data.lessons.some((l) => l.id === 'orchestra')).toBe(false);
    expect(
      overview.data.lessons.every(
        (l) =>
          l.id.startsWith('4a-') ||
          l.id.startsWith('4b-') ||
          l.id.startsWith('5a-') ||
          l.id.startsWith('5b-'),
      ),
    ).toBe(true);
    expect(overview.data.readerCompletedCount).toBe(3);
    expect(overview.data.readerTotalCount).toBe(12);
    expect(overview.data.activityDates.length).toBeGreaterThanOrEqual(1);
    expect(overview.data.activityDates[0]).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const masteredLessons = overview.data.lessons.filter(
      (l) => l.status === '测验达标',
    );
    expect(masteredLessons).toHaveLength(0);
  });

  it('test_beijingDayStartAfter_same_day_words_merge_and_review_override_after_correct_attempt', async () => {
    // 1. Beijing calendar-day midnight alignment across late-night and year boundary
    const lateBeijing = new Date('2026-12-08T15:50:00.000Z'); // 2026-12-08 23:50:00+08:00
    expect(beijingDayStartAfter(1, lateBeijing).toISOString()).toBe(
      '2026-12-08T16:00:00.000Z',
    ); // 2026-12-09 00:00:00+08:00
    expect(beijingDayStartAfter(3, lateBeijing).toISOString()).toBe(
      '2026-12-10T16:00:00.000Z',
    ); // 2026-12-11 00:00:00+08:00

    const yearEndBeijing = new Date('2026-12-30T17:10:00.000Z'); // 2026-12-31 01:10:00+08:00
    expect(beijingDayStartAfter(3, yearEndBeijing).toISOString()).toBe(
      '2027-01-02T16:00:00.000Z',
    ); // 2027-01-03 00:00:00+08:00

    // 2. Same-day multi-lesson `words` check-in merges line-by-line with deduplication and <= 2000 char bound
    await seedUserWithFamily(
      'dad-merge-words@example.test',
      '爸爸',
      '小米家',
      ownerPassword,
    );
    const dad = await loginAs('dad-merge-words@example.test', ownerPassword);
    const childRes = await authedJson<{ child: { id: string } }>(
      dad,
      'POST',
      '/api/children',
      { nickname: '小米', grade: 4 },
    );
    const childId = childRes.data.child.id;
    const base = `/api/english/children/${childId}`;

    const words1 = await authedJson<{
      totalStars: number;
      records: { expressions: string }[];
      lessonRecords: { lessonId: string; completed: string[] }[];
    }>(dad, 'POST', `${base}/tasks/words`, {
      expressions: 'feel brave\ngrill hamburgers',
      bookId: '4a-u1-l3',
    });
    expect(words1.status).toBe(200);
    expect(words1.data.totalStars).toBe(10);
    expect(words1.data.records[0]?.expressions).toBe(
      'feel brave\ngrill hamburgers',
    );

    const words2 = await authedJson<{
      totalStars: number;
      records: { expressions: string }[];
      lessonRecords: { lessonId: string; completed: string[] }[];
    }>(dad, 'POST', `${base}/tasks/words`, {
      expressions: 'grill hamburgers\nquiet shelf',
      bookId: 'library',
    });
    expect(words2.status).toBe(200);
    expect(words2.data.totalStars).toBe(10);
    expect(words2.data.records[0]?.expressions).toBe(
      'feel brave\ngrill hamburgers\nquiet shelf',
    );
    expect(
      words2.data.lessonRecords
        .filter((r) => r.completed.includes('words'))
        .map((r) => r.lessonId)
        .sort(),
    ).toEqual(['4a-u1-l3', 'library']);

    // Repeated submissions up to length cap stay bounded <= 2000 chars without truncation crash
    for (let i = 0; i < 6; i++) {
      const chunk = Array.from(
        { length: 10 },
        (_, j) => `expr-batch-${i}-item-${j}-${'x'.repeat(18)}`,
      ).join('\n');
      const res = await authedJson<{ records: { expressions: string }[] }>(
        dad,
        'POST',
        `${base}/tasks/words`,
        { expressions: chunk, bookId: '4a-u1-l3' },
      );
      expect(res.status).toBe(200);
      expect(res.data.records[0]!.expressions.length).toBeLessThanOrEqual(2000);
    }

    // 3. Targeted review check still rejects 409 when a later quiz attempt answered the question correctly
    const a1 = await authedJson<{ id: string; version: number }>(
      dad,
      'POST',
      `${base}/quizzes`,
      { lessonId: '4a-u1-l3', requestKey: 'override-check-req-1' },
    );
    const a1Row = await env.db.englishQuizAttempt.findUniqueOrThrow({
      where: { id: a1.data.id },
    });
    const a1Questions = a1Row.questions as unknown as QuizQuestion[];
    const a1Comp = a1Questions.find((q) => q.audio.kind === 'textbook')!;
    const a1Choices = Object.fromEntries(
      a1Questions.map((q) => [
        q.id,
        q.id === a1Comp.id
          ? q.options.find((o) => o.id !== q.answer)!.id
          : q.answer,
      ]),
    );
    await authedJson(dad, 'POST', `${base}/quizzes/${a1.data.id}/submit`, {
      version: a1.data.version,
      choices: a1Choices,
    });

    const a2 = await authedJson<{ id: string; version: number }>(
      dad,
      'POST',
      `${base}/quizzes`,
      { lessonId: '4a-u1-l3', requestKey: 'override-check-req-2' },
    );
    const a2Row = await env.db.englishQuizAttempt.findUniqueOrThrow({
      where: { id: a2.data.id },
    });
    const a2Questions = a2Row.questions as unknown as QuizQuestion[];
    const a2Comp = a2Questions.find((q) => q.audio.kind === 'textbook')!;
    const a2Choices = Object.fromEntries(
      a2Questions.map((q) => [q.id, q.answer]),
    );
    await authedJson(dad, 'POST', `${base}/quizzes/${a2.data.id}/submit`, {
      version: a2.data.version,
      choices: a2Choices,
    });

    const staleReviewRes = await authedJson(
      dad,
      'POST',
      `${base}/reviews/${questionKey('4a-u1-l3', a1Comp)}`,
      {
        choice: a2Comp.answer,
        sourceAttempt: a1.data.id,
        version: 0,
      },
    );
    expect(staleReviewRes.status).toBe(409);

    // 4. PUT /vocab saves vocabBox, and subsequent PUT /plan atomically preserves vocabBox without wiping it
    const vocabSave = await authedJson<{
      vocabBox: { en: string; zh: string; mastered: boolean }[];
    }>(dad, 'PUT', `${base}/vocab`, {
      items: [
        { en: 'curious', zh: '好奇的', source: '4A Unit 1', mastered: false },
        { en: 'gentle breeze', zh: '微风', source: '绘本', mastered: true },
      ],
    });
    expect(vocabSave.status).toBe(200);
    expect(vocabSave.data.vocabBox).toHaveLength(2);

    const planRes = await authedJson<{
      profile: {
        grade: number;
        vocabBox?: { en: string; zh: string; mastered: boolean }[];
      };
    }>(dad, 'PUT', `${base}/plan`, {
      profile: {
        grade: 5,
        schoolTextbook: 'WUCHANG SHIYAN 4A',
        readingSeries: '牛津阅读树',
        readingLevel: 'L3',
      },
      tasks: [
        { id: 'listen', minutes: 6 },
        { id: 'read', minutes: 10 },
        { id: 'speak', minutes: 5 },
        { id: 'words', minutes: 4 },
      ],
    });
    expect(planRes.status).toBe(200);
    expect(planRes.data.profile.grade).toBe(5);
    expect(planRes.data.profile.vocabBox?.map((v) => v.en)).toEqual([
      'curious',
      'gentle breeze',
    ]);

    const stateAfterPlan = await authedJson<{
      profile: { vocabBox?: { en: string; zh: string }[] };
    }>(dad, 'GET', `${base}/state`);
    expect(stateAfterPlan.status).toBe(200);
    expect(stateAfterPlan.data.profile.vocabBox?.map((v) => v.en)).toEqual([
      'curious',
      'gentle breeze',
    ]);
  });

  it('test_vocabBox_ebbinghaus_review_fields_survive_PUT_vocab_PUT_plan_GET_state', async () => {
    await seedUserWithFamily(
      'dad-vocab-ebbinghaus@example.test',
      '爸爸',
      '艾宾浩斯之家',
      ownerPassword,
    );
    const dad = await loginAs(
      'dad-vocab-ebbinghaus@example.test',
      ownerPassword,
    );
    const childRes = await authedJson<{ child: { id: string } }>(
      dad,
      'POST',
      '/api/children',
      { nickname: '小羊驼', grade: 4 },
    );
    expect(childRes.status).toBe(201);
    const childId = childRes.data.child.id;
    const base = `/api/english/children/${childId}`;

    type VocabCard = {
      id: string;
      en: string;
      zh: string;
      mastered: boolean;
      addedAt: string;
      reviewStage?: number;
      nextReviewDate?: string;
      lastReviewedAt?: string;
    };

    const longTs = '2026-12-15T08:30:45.123456789012345Z';
    const vocabSave = await authedJson<{
      vocabBox: VocabCard[];
      state: { profile: { vocabBox?: VocabCard[] } };
    }>(dad, 'PUT', `${base}/vocab`, {
      items: [
        {
          id: 'vb-stage0',
          en: 'explore',
          zh: '探索',
          source: '4A Unit 2',
          mastered: false,
          addedAt: '2026-12-15',
          reviewStage: 0,
          nextReviewDate: '2026-12-16',
          lastReviewedAt: longTs,
        },
        {
          id: 'vb-stage3',
          en: 'wonderful',
          zh: '精彩的',
          source: '绘本',
          mastered: false,
          addedAt: '2026-12-10',
          reviewStage: 3,
          nextReviewDate: '2026-12-22',
          lastReviewedAt: '2026-12-15',
        },
        {
          id: 'vb-legacy',
          en: 'sunshine',
          zh: '阳光',
          mastered: true,
          addedAt: '2026-12-01',
        },
        {
          id: 'vb-invalid-meta',
          en: 'horizon',
          zh: '地平线',
          mastered: false,
          addedAt: '2026-12-15',
          reviewStage: 9,
          nextReviewDate: '2026/12/16',
          lastReviewedAt: '   ',
        },
      ],
    });
    expect(vocabSave.status).toBe(200);
    expect(vocabSave.data.vocabBox).toHaveLength(4);
    expect(vocabSave.data.vocabBox[0]).toMatchObject({
      id: 'vb-stage0',
      en: 'explore',
      reviewStage: 0,
      nextReviewDate: '2026-12-16',
      lastReviewedAt: longTs.slice(0, 32),
    });
    expect(vocabSave.data.vocabBox[1]).toMatchObject({
      id: 'vb-stage3',
      en: 'wonderful',
      reviewStage: 3,
      nextReviewDate: '2026-12-22',
      lastReviewedAt: '2026-12-15',
    });
    expect(vocabSave.data.vocabBox[2]?.reviewStage).toBeUndefined();
    expect(vocabSave.data.vocabBox[2]?.nextReviewDate).toBeUndefined();
    expect(vocabSave.data.vocabBox[2]?.lastReviewedAt).toBeUndefined();
    expect(vocabSave.data.vocabBox[3]?.reviewStage).toBeUndefined();
    expect(vocabSave.data.vocabBox[3]?.nextReviewDate).toBeUndefined();
    expect(vocabSave.data.vocabBox[3]?.lastReviewedAt).toBeUndefined();

    // PUT /plan 行锁保留 vocabBox 时，三个艾宾浩斯复习字段同样无损保留
    const planRes = await authedJson<{
      profile: { grade: number; vocabBox?: VocabCard[] };
    }>(dad, 'PUT', `${base}/plan`, {
      profile: {
        grade: 5,
        schoolTextbook: 'WUCHANG SHIYAN 4A',
        readingSeries: '牛津阅读树',
        readingLevel: 'L4',
      },
      tasks: [
        { id: 'listen', minutes: 8 },
        { id: 'read', minutes: 10 },
        { id: 'speak', minutes: 5 },
        { id: 'words', minutes: 5 },
      ],
    });
    expect(planRes.status).toBe(200);
    expect(planRes.data.profile.grade).toBe(5);
    expect(planRes.data.profile.vocabBox).toEqual(vocabSave.data.vocabBox);

    // GET /state 往返读取完全一致
    const stateRes = await authedJson<{
      profile: { vocabBox?: VocabCard[] };
    }>(dad, 'GET', `${base}/state`);
    expect(stateRes.status).toBe(200);
    expect(stateRes.data.profile.vocabBox).toEqual(vocabSave.data.vocabBox);
  });

  it('test_5a_curriculum_chapters_games_and_audio_paths', async () => {
    // 1. 静态课程目录与 isChapter 校验
    const units5A = units.filter((u) => u.term === '5A');
    expect(units5A).toHaveLength(4);
    expect(units5A.map((u) => u.id)).toEqual([1, 2, 3, 4]);

    const chapters5A = chapters.filter((c) => c.term === '5A');
    expect(chapters5A).toHaveLength(16);
    expect(isChapter('5a-u1-l1')).toBe(true);
    expect(isChapter('5a-u4-l4')).toBe(true);
    expect(isChapter('5a-u5-l1')).toBe(false);

    for (const ch of chapters5A) {
      expect(ch.id).toBe(`5a-u${ch.unit}-l${ch.lesson}`);
      expect(ch.audioSrc).toBe(`/audio/${ch.id}-follow.m4a`);
      expect(ch.timingsSrc).toBe(`/audio/${ch.id}-follow.json`);
      expect(ch.words).toHaveLength(6);
      expect(new Set(ch.words.map((w) => w.en)).size).toBe(6);
      expect(new Set(ch.words.map((w) => w.zh)).size).toBe(6);
      expect(ch.paragraphs).toHaveLength(4);
      expect(ch.translations).toHaveLength(4);
      expect(ch.easySentences).toHaveLength(3);
      expect(ch.sentences).toHaveLength(3);
      expect(ch.steps).toHaveLength(4);

      const gameBook = gameBooks.find((b) => b.id === ch.id);
      expect(gameBook).toBeDefined();
      expect(gameBook?.title).toBe(
        `5A U${ch.unit} L${ch.lesson} · ${ch.title}`,
      );

      for (const gid of gameIds) {
        expect(gameAnswers(gid, ch.id, 'easy')?.length).toBeGreaterThan(0);
        expect(gameAnswers(gid, ch.id, 'challenge')?.length).toBeGreaterThan(0);
      }
      const audioPaths = gameAudioPaths(ch.id);
      expect(audioPaths).toHaveLength(12);
      expect(audioPaths?.[0]).toBe(`/audio/games/${ch.id}-word-0.m4a`);
      expect(audioPaths?.[6]).toBe(`/audio/games/${ch.id}-easy-sentence-0.m4a`);
      expect(audioPaths?.[9]).toBe(
        `/audio/games/${ch.id}-challenge-sentence-0.m4a`,
      );
    }

    // 2. HTTP API 校验：/api/english/curriculum、/api/english/games、切换 5A 章节与通关 5A 游戏
    await seedUserWithFamily(
      'dad-5a@example.test',
      '爸爸',
      '五上英语之家',
      ownerPassword,
    );
    const dad = await loginAs('dad-5a@example.test', ownerPassword);
    const childRes = await authedJson<{ child: { id: string } }>(
      dad,
      'POST',
      '/api/children',
      { nickname: '小羊驼五上', grade: 5 },
    );
    expect(childRes.status).toBe(201);
    const childId = childRes.data.child.id;
    const base = `/api/english/children/${childId}`;

    const curriculumRes = await authedJson<{
      units: { id: number; term: string; title: string }[];
      chapters: {
        id: string;
        term: string;
        audioSrc: string;
        timingsSrc: string;
      }[];
    }>(dad, 'GET', '/api/english/curriculum');
    expect(curriculumRes.status).toBe(200);
    const api5AChapters = curriculumRes.data.chapters.filter(
      (c) => c.term === '5A',
    );
    expect(api5AChapters).toHaveLength(16);
    expect(api5AChapters[0]).toMatchObject({
      id: '5a-u1-l1',
      term: '5A',
      audioSrc: '/audio/5a-u1-l1-follow.m4a',
      timingsSrc: '/audio/5a-u1-l1-follow.json',
    });

    const gamesRes = await authedJson<{
      books: { id: string; title: string }[];
    }>(dad, 'GET', '/api/english/games');
    expect(gamesRes.status).toBe(200);
    const api5AGameBooks = gamesRes.data.books.filter((b) =>
      b.id.startsWith('5a-'),
    );
    expect(api5AGameBooks).toHaveLength(16);

    const switchRes = await authedJson<{
      profile: { schoolLesson: string };
    }>(dad, 'POST', `${base}/chapter`, { lessonId: '5a-u1-l1' });
    expect(switchRes.status).toBe(200);
    expect(switchRes.data.profile.schoolLesson).toBe('5a-u1-l1');

    for (const gid of gameIds) {
      const playRes = await authedJson<{ totalStars: number }>(
        dad,
        'POST',
        `${base}/games/${gid}`,
        {
          bookId: '5a-u1-l1',
          level: 'challenge',
          answers: gameAnswers(gid, '5a-u1-l1', 'challenge')!,
        },
      );
      expect(playRes.status).toBe(200);
      expect(playRes.data.totalStars).toBe(10);
    }

    // 3. H-1 回归：4B / 5A 课次暂不支持听音选择测验，POST 与 GET quizzes 必须返回 400（绝不 500）
    expect(hasQuizForChapter('4a-u1-l1')).toBe(true);
    expect(hasQuizForChapter('4b-u5-l1')).toBe(false);
    expect(hasQuizForChapter('5a-u1-l1')).toBe(false);
    expect(() => buildQuestionBank('5a-u1-l1')).toThrow(/not supported/i);
    expect(() => buildQuestionBank('4b-u5-l1')).toThrow(/not supported/i);

    for (const unsupportedLessonId of ['5a-u1-l1', '4b-u5-l1']) {
      const postUnsupported = await authedJson<{ error?: string; message?: string }>(
        dad,
        'POST',
        `${base}/quizzes`,
        {
          lessonId: unsupportedLessonId,
          requestKey: `req-unsupported-${unsupportedLessonId}-0001`,
        },
      );
      expect(postUnsupported.status).toBe(400);
      expect(postUnsupported.data.message ?? postUnsupported.data.error).toContain(
        '当前仅 4A 与 5B 课次支持听音选择测验',
      );

      const getUnsupported = await authedJson<{ error?: string; message?: string }>(
        dad,
        'GET',
        `${base}/quizzes?lessonId=${encodeURIComponent(unsupportedLessonId)}`,
      );
      expect(getUnsupported.status).toBe(400);
      expect(getUnsupported.data.message ?? getUnsupported.data.error).toContain(
        '当前仅 4A 与 5B 课次支持听音选择测验',
      );
    }
  });

  it('test_5b_curriculum_quizzes_games_and_disk_audio_assets', async () => {
    // 1. 静态课程目录总量 64 课，其中 5B 4 单元 16 课
    expect(chapters).toHaveLength(64);
    const units5B = units.filter((u) => u.term === '5B');
    expect(units5B).toHaveLength(4);
    expect(units5B.map((u) => u.id)).toEqual([1, 2, 3, 4]);

    const chapters5B = chapters.filter((c) => c.term === '5B');
    expect(chapters5B).toHaveLength(16);
    expect(isChapter('5b-u1-l1')).toBe(true);
    expect(isChapter('5b-u4-l4')).toBe(true);
    expect(isChapter('5b-u5-l1')).toBe(false);

    const audioDir = join(process.cwd(), 'apps/english/public/audio');
    const gamesAudioDir = join(audioDir, 'games');

    for (const ch of chapters5B) {
      expect(ch.id).toBe(`5b-u${ch.unit}-l${ch.lesson}`);
      expect(ch.audioSrc).toBe(`/audio/${ch.id}-follow.m4a`);
      expect(ch.timingsSrc).toBe(`/audio/${ch.id}-follow.json`);
      expect(ch.words).toHaveLength(6);
      expect(new Set(ch.words.map((w) => w.en)).size).toBe(6);
      expect(new Set(ch.words.map((w) => w.zh)).size).toBe(6);
      expect(ch.paragraphs).toHaveLength(4);
      expect(ch.translations).toHaveLength(4);
      expect(ch.easySentences).toHaveLength(3);
      expect(ch.sentences).toHaveLength(3);
      expect(ch.steps).toHaveLength(4);

      // 跟读 .m4a (>10KB) 与 .json 真实存在于磁盘且合法可读
      const followAudioStat = await stat(join(audioDir, `${ch.id}-follow.m4a`));
      expect(followAudioStat.size).toBeGreaterThan(10240);

      const timingRaw = await readFile(
        join(audioDir, `${ch.id}-follow.json`),
        'utf8',
      );
      const timing = JSON.parse(timingRaw) as {
        version: number;
        text: string;
        duration: number;
        words: { offset: number; length: number; start: number; end: number }[];
      };
      expect(timing.version).toBe(1);
      expect(timing.duration).toBeGreaterThan(0);
      expect(timing.words.length).toBeGreaterThan(0);
      expect(timing.text).toBe(
        `${ch.title}.\n\n${ch.paragraphs.join('\n\n')}`,
      );

      // 12 个游戏真音频 + 1 个课文理解测验音频全部存在于磁盘
      const gameBook = gameBooks.find((b) => b.id === ch.id);
      expect(gameBook).toBeDefined();
      expect(gameBook?.title).toBe(
        `5B U${ch.unit} L${ch.lesson} · ${ch.title}`,
      );
      for (const gid of gameIds) {
        expect(gameAnswers(gid, ch.id, 'easy')?.length).toBeGreaterThan(0);
        expect(gameAnswers(gid, ch.id, 'challenge')?.length).toBeGreaterThan(0);
      }

      const audioPaths = gameAudioPaths(ch.id);
      expect(audioPaths).toHaveLength(12);
      for (const relPath of audioPaths!) {
        const filename = relPath.replace(/^\/audio\/games\//, '');
        const clipStat = await stat(join(gamesAudioDir, filename));
        expect(clipStat.size).toBeGreaterThan(1000);
      }

      const compStat = await stat(
        join(gamesAudioDir, `${ch.id}-comprehension.m4a`),
      );
      expect(compStat.size).toBeGreaterThan(10240);

      // 5B 题库完整可用（19 题）
      expect(hasQuizForChapter(ch.id)).toBe(true);
      const bank = buildQuestionBank(ch.id);
      expect(bank).toHaveLength(19);
      for (const q of bank) {
        expect(q.options).toHaveLength(4);
        expect(q.options.some((o) => o.id === q.answer)).toBe(true);
        expect(q.audio.kind).toBe('practice');
      }
    }

    // 2. HTTP API 校验：curriculum / games / chapter / 游戏通关 / 5B 测验创建与交卷
    await seedUserWithFamily(
      'dad-5b@example.test',
      '爸爸',
      '五下英语之家',
      ownerPassword,
    );
    const dad = await loginAs('dad-5b@example.test', ownerPassword);
    const childRes = await authedJson<{ child: { id: string } }>(
      dad,
      'POST',
      '/api/children',
      { nickname: '小羊驼五下', grade: 5 },
    );
    expect(childRes.status).toBe(201);
    const childId = childRes.data.child.id;
    const base = `/api/english/children/${childId}`;

    const curriculumRes = await authedJson<{
      units: { id: number; term: string; title: string }[];
      chapters: {
        id: string;
        term: string;
        audioSrc: string;
        timingsSrc: string;
      }[];
    }>(dad, 'GET', '/api/english/curriculum');
    expect(curriculumRes.status).toBe(200);
    expect(curriculumRes.data.chapters).toHaveLength(64);
    const api5BChapters = curriculumRes.data.chapters.filter(
      (c) => c.term === '5B',
    );
    expect(api5BChapters).toHaveLength(16);
    expect(api5BChapters[0]).toMatchObject({
      id: '5b-u1-l1',
      term: '5B',
      audioSrc: '/audio/5b-u1-l1-follow.m4a',
      timingsSrc: '/audio/5b-u1-l1-follow.json',
    });

    const gamesRes = await authedJson<{
      books: { id: string; title: string }[];
    }>(dad, 'GET', '/api/english/games');
    expect(gamesRes.status).toBe(200);
    const api5BGameBooks = gamesRes.data.books.filter((b) =>
      b.id.startsWith('5b-'),
    );
    expect(api5BGameBooks).toHaveLength(16);

    const switchRes = await authedJson<{
      profile: { schoolLesson: string; schoolTextbook: string };
    }>(dad, 'POST', `${base}/chapter`, { lessonId: '5b-u1-l1' });
    expect(switchRes.status).toBe(200);
    expect(switchRes.data.profile.schoolLesson).toBe('5b-u1-l1');
    expect(switchRes.data.profile.schoolTextbook).toBe('PEP 5B');

    // 通关 5B 全部 4 类游戏
    for (const gid of gameIds) {
      const playRes = await authedJson<{ totalStars: number }>(
        dad,
        'POST',
        `${base}/games/${gid}`,
        {
          bookId: '5b-u2-l2',
          level: 'challenge',
          answers: gameAnswers(gid, '5b-u2-l2', 'challenge')!,
        },
      );
      expect(playRes.status).toBe(200);
      expect(playRes.data.totalStars).toBe(10);
    }

    // 校验 5B 四个单元测验均可正常创建、拉取并交卷
    for (const lessonId of [
      '5b-u1-l1',
      '5b-u2-l1',
      '5b-u3-l1',
      '5b-u4-l4',
    ] as const) {
      const startQuiz = await authedJson<{
        id: string;
        lessonId: string;
        version: number;
        questions: {
          id: string;
          skill: string;
          options: { id: string; text: string }[];
          audio: { kind: string; file?: string };
        }[];
      }>(dad, 'POST', `${base}/quizzes`, {
        lessonId,
        requestKey: `req-5b-quiz-${lessonId}-0001`,
      });
      expect(startQuiz.status).toBe(201);
      expect(startQuiz.data.lessonId).toBe(lessonId);
      expect(startQuiz.data.questions).toHaveLength(6);
      expect(
        startQuiz.data.questions.some((q) => q.skill === '课文理解'),
      ).toBe(true);
      for (const q of startQuiz.data.questions) {
        expect(q.options).toHaveLength(4);
        expect(q.audio.kind).toBe('practice');
        expect(q.audio.file).toBeTruthy();
        const fileStat = await stat(join(gamesAudioDir, q.audio.file!));
        expect(fileStat.size).toBeGreaterThan(1000);
      }

      const listQuiz = await authedJson<{ id: string; lessonId: string }[]>(
        dad,
        'GET',
        `${base}/quizzes?lessonId=${encodeURIComponent(lessonId)}`,
      );
      expect(listQuiz.status).toBe(200);
      expect(listQuiz.data.some((r) => r.id === startQuiz.data.id)).toBe(true);

      // 读真值提交全对交卷
      const pgAttempt = await env.db.englishQuizAttempt.findUniqueOrThrow({
        where: { id: startQuiz.data.id },
      });
      const snapshot = pgAttempt.questions as unknown as QuizQuestion[];
      const allCorrect = Object.fromEntries(
        snapshot.map((q) => [q.id, q.answer]),
      );
      const submitRes = await authedJson<{
        score: number;
        report: { correct: number };
      }>(dad, 'POST', `${base}/quizzes/${startQuiz.data.id}/submit`, {
        version: startQuiz.data.version,
        choices: allCorrect,
      });
      expect(submitRes.status).toBe(200);
      expect(submitRes.data.score).toBe(100);
      expect(submitRes.data.report.correct).toBe(6);
    }
  });
});
