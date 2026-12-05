import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import EmbeddedPostgres from 'embedded-postgres';
import { PrismaClient } from '@prisma/client';
import { spawn } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const MIGRATE_SCRIPT = join(
  process.cwd(),
  'scripts',
  'migrate-english-sqlite.mjs',
);

const SQLITE_DDL = `
  PRAGMA foreign_keys=ON;
  CREATE TABLE users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    nickname TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    recovery_hash TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE families (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE members (
    family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK(role IN ('owner','parent')),
    PRIMARY KEY(family_id,user_id)
  );
  CREATE UNIQUE INDEX one_owner ON members(family_id) WHERE role='owner';
  CREATE TABLE children (
    id TEXT PRIMARY KEY,
    family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    profile TEXT NOT NULL,
    tasks TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    UNIQUE(family_id,id)
  );
  CREATE TABLE sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
    family_id TEXT,
    child_id TEXT,
    csrf TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    FOREIGN KEY(family_id,child_id) REFERENCES children(family_id,id) ON DELETE CASCADE,
    CHECK ((user_id IS NOT NULL AND family_id IS NULL AND child_id IS NULL) OR (user_id IS NULL AND family_id IS NOT NULL AND child_id IS NOT NULL))
  );
  CREATE TABLE invites (
    token_hash TEXT PRIMARY KEY,
    family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
    creator_id TEXT NOT NULL REFERENCES users(id),
    expires_at INTEGER NOT NULL,
    used_at INTEGER
  );
  CREATE TABLE pairings (
    token_hash TEXT PRIMARY KEY,
    family_id TEXT NOT NULL,
    child_id TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    used_at INTEGER,
    FOREIGN KEY(family_id,child_id) REFERENCES children(family_id,id) ON DELETE CASCADE
  );
  CREATE TABLE completions (
    family_id TEXT NOT NULL,
    child_id TEXT NOT NULL,
    date TEXT NOT NULL,
    kind TEXT NOT NULL CHECK(kind IN ('listen','read','speak','words')),
    expressions TEXT NOT NULL DEFAULT '',
    source TEXT NOT NULL DEFAULT 'learning',
    created_at INTEGER NOT NULL,
    PRIMARY KEY(child_id,date,kind),
    FOREIGN KEY(family_id,child_id) REFERENCES children(family_id,id) ON DELETE CASCADE
  );
  CREATE TABLE audit_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    family_id TEXT NOT NULL REFERENCES families(id),
    actor_id TEXT NOT NULL,
    action TEXT NOT NULL,
    target_id TEXT,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE game_completions (
    family_id TEXT NOT NULL,
    child_id TEXT NOT NULL,
    date TEXT NOT NULL,
    game_id TEXT NOT NULL CHECK(game_id IN ('listen-word','sentence','story-order','word-garden')),
    book_id TEXT NOT NULL,
    level TEXT NOT NULL CHECK(level IN ('easy','challenge')),
    created_at INTEGER NOT NULL,
    PRIMARY KEY(child_id,date,game_id),
    FOREIGN KEY(family_id,child_id) REFERENCES children(family_id,id) ON DELETE CASCADE
  );
  CREATE TABLE lesson_completions (
    family_id TEXT NOT NULL,
    child_id TEXT NOT NULL,
    date TEXT NOT NULL,
    lesson_id TEXT NOT NULL,
    kind TEXT NOT NULL CHECK(kind IN ('listen','read','speak','words')),
    created_at INTEGER NOT NULL,
    PRIMARY KEY(child_id,date,lesson_id,kind),
    FOREIGN KEY(family_id,child_id) REFERENCES children(family_id,id) ON DELETE CASCADE
  );
  CREATE TABLE quiz_attempts (
    id TEXT PRIMARY KEY,
    family_id TEXT NOT NULL,
    child_id TEXT NOT NULL,
    lesson_id TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    submitted_at INTEGER,
    version INTEGER NOT NULL DEFAULT 0,
    questions TEXT NOT NULL,
    choices TEXT NOT NULL DEFAULT '{}',
    score INTEGER,
    request_key TEXT NOT NULL,
    UNIQUE(child_id,request_key),
    FOREIGN KEY(family_id,child_id) REFERENCES children(family_id,id) ON DELETE CASCADE
  );
  CREATE INDEX quiz_child_lesson ON quiz_attempts(child_id,lesson_id,created_at);
  CREATE TABLE question_reviews (
    child_id TEXT NOT NULL,
    family_id TEXT NOT NULL,
    question_key TEXT NOT NULL,
    source_attempt TEXT NOT NULL,
    stage INTEGER NOT NULL,
    due_at INTEGER NOT NULL,
    reviewed_at INTEGER NOT NULL,
    version INTEGER NOT NULL,
    PRIMARY KEY(child_id,question_key),
    FOREIGN KEY(family_id,child_id) REFERENCES children(family_id,id) ON DELETE CASCADE
  );
  PRAGMA user_version=5;
`;

let pg: EmbeddedPostgres;
let db: PrismaClient;
let pgRoot: string;
let databaseUrl: string;
let workDir: string;

async function startLocalPostgres() {
  const probe = createServer();
  await new Promise<void>((resolve) => probe.listen(0, '127.0.0.1', resolve));
  const address = probe.address();
  if (!address || typeof address === 'string') {
    throw new Error('port unavailable');
  }
  const port = address.port;
  await new Promise<void>((resolve) => probe.close(() => resolve()));

  pgRoot = await mkdtemp(join(tmpdir(), 'star-mig-pg-'));
  const password = randomBytes(20).toString('hex');
  pg = new EmbeddedPostgres({
    databaseDir: join(pgRoot, 'db'),
    user: 'math_test',
    password,
    port,
    persistent: true,
    createPostgresUser: false,
    postgresFlags: ['-h', '127.0.0.1', '-k', pgRoot],
    onLog: () => {},
    onError: () => {},
  });

  await pg.initialise();
  await pg.start();
  await pg.createDatabase('math_test');

  const client = pg.getPgClient('math_test');
  await client.connect();
  try {
    const migrationsDir = new URL('../prisma/migrations/', import.meta.url);
    for (const name of (await readdir(migrationsDir))
      .filter((n) => /^\d/.test(n))
      .sort()) {
      await client.query(
        await readFile(new URL(name + '/migration.sql', migrationsDir), 'utf8'),
      );
    }
  } finally {
    await client.end();
  }

  databaseUrl = `postgresql://math_test:${password}@127.0.0.1:${port}/math_test`;
  db = new PrismaClient({ datasourceUrl: databaseUrl });
}

function runMigrationCli(args: string[]) {
  return new Promise<{ code: number | null; stdout: string; stderr: string }>(
    (resolve, reject) => {
      const child = spawn(process.execPath, [MIGRATE_SCRIPT, ...args], {
        env: { ...process.env, DATABASE_URL: databaseUrl },
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      let stdout = '';
      let stderr = '';
      child.stdout.on('data', (chunk: Buffer) => {
        stdout += chunk.toString();
      });
      child.stderr.on('data', (chunk: Buffer) => {
        stderr += chunk.toString();
      });
      child.once('error', reject);
      child.once('exit', (code) => resolve({ code, stdout, stderr }));
    },
  );
}

async function resetPg() {
  await db.portalState.deleteMany();
  await db.englishAuditEvent.deleteMany();
  await db.englishQuestionReview.deleteMany();
  await db.englishQuizAttempt.deleteMany();
  await db.englishGameCompletion.deleteMany();
  await db.englishLessonCompletion.deleteMany();
  await db.englishCompletion.deleteMany();
  await db.familyInvite.deleteMany();
  await db.familyMember.deleteMany();
  await db.printJob.deleteMany();
  await db.paper.deleteMany();
  await db.child.deleteMany();
  await db.family.deleteMany();
  await db.session.deleteMany();
  await db.user.deleteMany();
}

beforeAll(async () => {
  await startLocalPostgres();
  workDir = await mkdtemp(join(tmpdir(), 'star-mig-sqlite-'));
}, 30000);

afterAll(async () => {
  await db?.$disconnect();
  await pg?.stop().catch(() => {});
  if (pgRoot) await rm(pgRoot, { recursive: true, force: true });
  if (workDir) await rm(workDir, { recursive: true, force: true });
});

beforeEach(async () => {
  await resetPg();
});

describe('scripts/migrate-english-sqlite.mjs', () => {
  it('test_sqlite_migration_is_idempotent_and_preserves_all_6_tables_and_profile', async () => {
    const sqlitePath = join(workDir, `island-happy-${randomUUID()}.sqlite`);
    const sqlite = new DatabaseSync(sqlitePath);

    const srcUserId = randomUUID();
    const srcFamilyId = randomUUID();
    const srcChildId = '7253b761-bc76-4a3f-a277-766ee3603b41';
    const attempt1 = randomUUID();
    const attempt2 = randomUUID();
    const attempt3 = randomUUID();

    const srcProfile = {
      grade: 4,
      schoolTextbook: 'WUCHANG SHIYAN 4A',
      readingSeries: '牛津阅读树',
      readingLevel: 'L3',
      schoolLesson: '4a-u1-l2',
    };
    const srcTasks = [
      { id: 'listen', title: '听故事', minutes: 10, points: 10 },
      { id: 'read', title: '阅读', minutes: 12, points: 10 },
      { id: 'speak', title: '口语复述', minutes: 6, points: 10 },
      { id: 'words', title: '表达积累', minutes: 5, points: 10 },
    ];
    const sampleQuestions1 = [
      {
        id: 'q1',
        skill: '词汇听辨',
        prompt: '听录音选单词',
        options: [
          { id: 'opt1', text: 'ski' },
          { id: 'opt2', text: 'surf' },
        ],
        answer: 'opt1',
        explanation: '录音是 ski',
        page: 6,
        audio: { kind: 'practice', file: '4a-u1-l2-word-0.m4a' },
        source: '本课主题词汇',
      },
    ];
    const sampleChoices1 = { q1: 'opt2' };

    try {
      sqlite.exec(SQLITE_DDL);
      sqlite
        .prepare('INSERT INTO users VALUES(?,?,?,?,?,?)')
        .run(srcUserId, 'baba', '爸爸', 'hash', 'rhash', 1733000000000);
      sqlite
        .prepare('INSERT INTO families VALUES(?,?,?)')
        .run(srcFamilyId, '小米家', 1733000001000);
      sqlite
        .prepare('INSERT INTO members VALUES(?,?,?)')
        .run(srcFamilyId, srcUserId, 'owner');
      sqlite
        .prepare('INSERT INTO children VALUES(?,?,?,?,?,?)')
        .run(
          srcChildId,
          srcFamilyId,
          '小米',
          JSON.stringify(srcProfile),
          JSON.stringify(srcTasks),
          1733000002000,
        );

      sqlite
        .prepare('INSERT INTO completions VALUES(?,?,?,?,?,?,?)')
        .run(
          srcFamilyId,
          srcChildId,
          '2026-12-01',
          'words',
          'go skating, surf',
          'learning',
          1733010000000,
        );

      sqlite
        .prepare('INSERT INTO lesson_completions VALUES(?,?,?,?,?,?)')
        .run(
          srcFamilyId,
          srcChildId,
          '2026-12-01',
          '4a-u1-l2',
          'listen',
          1733010100000,
        );

      sqlite
        .prepare('INSERT INTO game_completions VALUES(?,?,?,?,?,?,?)')
        .run(
          srcFamilyId,
          srcChildId,
          '2026-12-01',
          'listen-word',
          'garden',
          'easy',
          1733010200000,
        );

      const insertQuiz = sqlite.prepare(
        'INSERT INTO quiz_attempts VALUES(?,?,?,?,?,?,?,?,?,?,?)',
      );
      insertQuiz.run(
        attempt1,
        srcFamilyId,
        srcChildId,
        '4a-u1-l2',
        1733020000123,
        1733020060456,
        1,
        JSON.stringify(sampleQuestions1),
        JSON.stringify(sampleChoices1),
        83,
        'req-key-000000000001',
      );
      insertQuiz.run(
        attempt2,
        srcFamilyId,
        srcChildId,
        '4a-u1-l1',
        1733030000000,
        1733030050000,
        1,
        JSON.stringify([{ id: 'q2', answer: 'optA' }]),
        JSON.stringify({ q2: 'optA' }),
        100,
        'req-key-000000000002',
      );
      insertQuiz.run(
        attempt3,
        srcFamilyId,
        srcChildId,
        '4a-u1-l3',
        1733040000000,
        null,
        0,
        JSON.stringify([{ id: 'q3', answer: 'optB' }]),
        '{}',
        null,
        'req-key-000000000003',
      );

      sqlite
        .prepare('INSERT INTO question_reviews VALUES(?,?,?,?,?,?,?,?)')
        .run(
          srcChildId,
          srcFamilyId,
          'qkey-hash-1',
          attempt1,
          1,
          1733106460456,
          1733020100000,
          1,
        );

      const insertAudit = sqlite.prepare(
        'INSERT INTO audit_events(family_id,actor_id,action,target_id,created_at) VALUES(?,?,?,?,?)',
      );
      insertAudit.run(
        srcFamilyId,
        srcUserId,
        'family-created',
        null,
        1733000001123,
      );
      insertAudit.run(
        srcFamilyId,
        srcUserId,
        'child-created',
        srcChildId,
        1733000002456,
      );
      // Add duplicate identical audit event in the same millisecond to verify multiplicity idempotency
      insertAudit.run(
        srcFamilyId,
        srcUserId,
        'child-created',
        srcChildId,
        1733000002456,
      );
    } finally {
      sqlite.close();
    }

    // Seed target PG with existing math family + owner ('家长') + child ('小米')
    const pgUser = await db.user.create({
      data: {
        email: 'parent@test.local',
        nickname: '家长',
        passwordHash: 'argon2-hash',
      },
    });
    const pgFamily = await db.family.create({
      data: { name: '小米家' },
    });
    await db.familyMember.create({
      data: { familyId: pgFamily.id, userId: pgUser.id, role: 'owner' },
    });
    const pgChild = await db.child.create({
      data: {
        parentId: pgUser.id,
        familyId: pgFamily.id,
        nickname: '小米',
        grade: 4,
      },
    });

    // Run 1
    const run1 = await runMigrationCli(['--sqlite', sqlitePath]);
    expect(run1.code).toBe(0);
    expect(run1.stdout).toContain('english_quiz_attempts');
    expect(run1.stdout).toContain('english_audit_events');

    // Run 2 (must be strictly idempotent — zero duplicates)
    const run2 = await runMigrationCli(['--sqlite', sqlitePath]);
    expect(run2.code).toBe(0);

    // Verify all 6 tables exact counts
    expect(await db.englishCompletion.count()).toBe(1);
    expect(await db.englishLessonCompletion.count()).toBe(1);
    expect(await db.englishGameCompletion.count()).toBe(1);
    expect(await db.englishQuizAttempt.count()).toBe(3);
    expect(await db.englishQuestionReview.count()).toBe(1);
    expect(await db.englishAuditEvent.count()).toBe(3);

    // Verify backfilled user nickname & child profile/tasks
    const updatedUser = await db.user.findUniqueOrThrow({
      where: { id: pgUser.id },
    });
    expect(updatedUser.nickname).toBe('爸爸');

    const updatedChild = await db.child.findUniqueOrThrow({
      where: { id: pgChild.id },
    });
    expect(updatedChild.englishProfile).toEqual(srcProfile);
    expect(updatedChild.englishTasks).toEqual(srcTasks);

    // Verify existing non-empty profile is NOT overwritten unless --overwrite-profile is passed
    await db.child.update({
      where: { id: pgChild.id },
      data: { englishProfile: { grade: 5, schoolTextbook: 'CUSTOM' } },
    });
    const runPreserve = await runMigrationCli(['--sqlite', sqlitePath]);
    expect(runPreserve.code).toBe(0);
    expect(
      (await db.child.findUniqueOrThrow({ where: { id: pgChild.id } }))
        .englishProfile,
    ).toEqual({ grade: 5, schoolTextbook: 'CUSTOM' });

    const runOverwrite = await runMigrationCli([
      '--sqlite',
      sqlitePath,
      '--overwrite-profile',
    ]);
    expect(runOverwrite.code).toBe(0);
    expect(
      (await db.child.findUniqueOrThrow({ where: { id: pgChild.id } }))
        .englishProfile,
    ).toEqual(srcProfile);

    // Verify quiz attempts exact UUIDs, scores, choices, questions JSON, timestamps
    const pgAttempt1 = await db.englishQuizAttempt.findUniqueOrThrow({
      where: { id: attempt1 },
    });
    expect(pgAttempt1.familyId).toBe(pgFamily.id);
    expect(pgAttempt1.childId).toBe(pgChild.id);
    expect(pgAttempt1.score).toBe(83);
    expect(pgAttempt1.questions).toEqual(sampleQuestions1);
    expect(pgAttempt1.choices).toEqual(sampleChoices1);
    expect(pgAttempt1.createdAt.getTime()).toBe(1733020000123);
    expect(pgAttempt1.submittedAt?.getTime()).toBe(1733020060456);

    const pgAttempt3 = await db.englishQuizAttempt.findUniqueOrThrow({
      where: { id: attempt3 },
    });
    expect(pgAttempt3.submittedAt).toBeNull();
    expect(pgAttempt3.score).toBeNull();

    // Verify question review preserved sourceAttempt reference
    const pgReview = await db.englishQuestionReview.findUniqueOrThrow({
      where: {
        childId_questionKey: {
          childId: pgChild.id,
          questionKey: 'qkey-hash-1',
        },
      },
    });
    expect(pgReview.sourceAttempt).toBe(attempt1);
    expect(pgReview.stage).toBe(1);

    // Verify completions, lesson_completions, game_completions, audit_events
    const pgCompletion = await db.englishCompletion.findFirstOrThrow();
    expect(pgCompletion.familyId).toBe(pgFamily.id);
    expect(pgCompletion.childId).toBe(pgChild.id);
    expect(pgCompletion.expressions).toBe('go skating, surf');

    const pgAuditEvents = await db.englishAuditEvent.findMany({
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    expect(pgAuditEvents).toHaveLength(3);
    expect(pgAuditEvents[0]!.actorId).toBe(pgUser.id);
    expect(pgAuditEvents[0]!.targetId).toBeNull();
    expect(pgAuditEvents[0]!.createdAt.getTime()).toBe(1733000001123);
    expect(pgAuditEvents[1]!.targetId).toBe(pgChild.id);
    expect(pgAuditEvents[2]!.targetId).toBe(pgChild.id);
    expect(pgAuditEvents[2]!.createdAt.getTime()).toBe(1733000002456);
  });

  it('test_sqlite_migration_fails_fast_on_multiple_children_or_name_mismatch', async () => {
    const sqliteMultiPath = join(
      workDir,
      `island-multi-${randomUUID()}.sqlite`,
    );
    const sqlite = new DatabaseSync(sqliteMultiPath);
    const srcUserId = randomUUID();
    const srcFamilyId = randomUUID();
    const child1Id = randomUUID();
    const child2Id = randomUUID();

    try {
      sqlite.exec(SQLITE_DDL);
      sqlite
        .prepare('INSERT INTO users VALUES(?,?,?,?,?,?)')
        .run(srcUserId, 'baba', '爸爸', 'hash', 'rhash', 1733000000000);
      sqlite
        .prepare('INSERT INTO families VALUES(?,?,?)')
        .run(srcFamilyId, '小米家', 1733000001000);
      sqlite
        .prepare('INSERT INTO members VALUES(?,?,?)')
        .run(srcFamilyId, srcUserId, 'owner');
      sqlite
        .prepare('INSERT INTO children VALUES(?,?,?,?,?,?)')
        .run(child1Id, srcFamilyId, '小米', '{"grade":4}', '[]', 1733000002000);
      sqlite
        .prepare('INSERT INTO children VALUES(?,?,?,?,?,?)')
        .run(
          child2Id,
          srcFamilyId,
          '测试宝宝',
          '{"grade":4}',
          '[]',
          1733000003000,
        );
      sqlite
        .prepare('INSERT INTO completions VALUES(?,?,?,?,?,?,?)')
        .run(
          srcFamilyId,
          child1Id,
          '2026-12-01',
          'listen',
          '',
          'learning',
          1733010000000,
        );
      sqlite
        .prepare('INSERT INTO completions VALUES(?,?,?,?,?,?,?)')
        .run(
          srcFamilyId,
          child2Id,
          '2026-12-01',
          'read',
          '',
          'learning',
          1733010000000,
        );
    } finally {
      sqlite.close();
    }

    // Seed PG with mismatched child name '大明'
    const pgUser = await db.user.create({
      data: {
        email: 'parent-fail@test.local',
        nickname: '家长',
        passwordHash: 'argon2-hash',
      },
    });
    const pgFamily = await db.family.create({
      data: { name: '大明家' },
    });
    await db.familyMember.create({
      data: { familyId: pgFamily.id, userId: pgUser.id, role: 'owner' },
    });
    const mismatchChild = await db.child.create({
      data: {
        parentId: pgUser.id,
        familyId: pgFamily.id,
        nickname: '大明',
        grade: 4,
      },
    });

    // Case 1: 2 children in SQLite without --source-child-id -> non-zero exit & zero writes
    const failMulti = await runMigrationCli(['--sqlite', sqliteMultiPath]);
    expect(failMulti.code).not.toBe(0);
    expect(failMulti.stderr).toContain('exactly 1 child');
    expect(await db.englishCompletion.count()).toBe(0);
    expect(
      (await db.user.findUniqueOrThrow({ where: { id: pgUser.id } })).nickname,
    ).toBe('家长');

    // Case 2: --source-child-id given ('小米'), but PG has no child named '小米' -> non-zero exit & zero writes
    const failMismatch = await runMigrationCli([
      '--sqlite',
      sqliteMultiPath,
      '--source-child-id',
      child1Id,
    ]);
    expect(failMismatch.code).not.toBe(0);
    expect(failMismatch.stderr).toContain('nickname "小米"');
    expect(await db.englishCompletion.count()).toBe(0);
    expect(
      (await db.child.findUniqueOrThrow({ where: { id: mismatchChild.id } }))
        .englishProfile,
    ).toEqual({});

    // Case 2b: PG has 2 children with matching nickname '小米' without --target-child-id -> non-zero exit & zero writes
    await db.child.create({
      data: {
        parentId: pgUser.id,
        familyId: pgFamily.id,
        nickname: '小米',
        grade: 4,
      },
    });
    await db.child.create({
      data: {
        parentId: pgUser.id,
        familyId: pgFamily.id,
        nickname: '小米',
        grade: 5,
      },
    });
    const failDupTarget = await runMigrationCli([
      '--sqlite',
      sqliteMultiPath,
      '--source-child-id',
      child1Id,
    ]);
    expect(failDupTarget.code).not.toBe(0);
    expect(failDupTarget.stderr).toContain('found 2');
    expect(await db.englishCompletion.count()).toBe(0);

    // Case 3: explicit --source-child-id + --target-child-id migrates only child1Id's rows
    const okExplicit = await runMigrationCli([
      '--sqlite',
      sqliteMultiPath,
      '--source-child-id',
      child1Id,
      '--target-child-id',
      mismatchChild.id,
    ]);
    expect(okExplicit.code).toBe(0);
    expect(await db.englishCompletion.count()).toBe(1);
    const row = await db.englishCompletion.findFirstOrThrow();
    expect(row.kind).toBe('listen');
    expect(row.childId).toBe(mismatchChild.id);
  });

  it('toValidDate rejects null, empty strings, booleans, non-finite numbers, and invalid Dates', async () => {
    const mod = (await import(pathToFileURL(MIGRATE_SCRIPT).href)) as {
      toValidDate: (ms: unknown, label: string) => Date;
    };
    const { toValidDate } = mod;

    expect(toValidDate(0, 'epoch').getTime()).toBe(0);
    expect(toValidDate(1733010000000, 'valid_ms').getTime()).toBe(
      1733010000000,
    );
    expect(toValidDate('1733010000000', 'valid_str').getTime()).toBe(
      1733010000000,
    );

    for (const bad of [
      null,
      undefined,
      '',
      '   ',
      true,
      false,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      1e20,
      'not-a-timestamp',
      [],
      {},
    ]) {
      expect(() => toValidDate(bad, 'test_field')).toThrow(
        /Invalid millisecond timestamp/,
      );
    }
  });
});
