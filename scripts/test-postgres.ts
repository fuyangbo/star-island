import EmbeddedPostgres from 'embedded-postgres';
import { PrismaClient } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:net';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import argon2 from 'argon2';
import { buildApp } from '../apps/api/src/app.js';
import { prismaStore } from '../apps/api/src/auth/store.js';

// Dedicated random-port cluster in a disposable temporary directory only.
const probe = createServer();
await new Promise<void>((resolve) => probe.listen(0, '127.0.0.1', resolve));
const address = probe.address();
assert(address && typeof address !== 'string');
const port = address.port;
await new Promise<void>((resolve, reject) =>
  probe.close((error) => (error ? reject(error) : resolve())),
);
const directory = await mkdtemp(join(tmpdir(), 'math-pg-'));
const dbPassword = randomBytes(24).toString('hex');
const databaseUrl = `postgresql://math_test:${dbPassword}@127.0.0.1:${port}/math_test`;
const pg = new EmbeddedPostgres({
  databaseDir: join(directory, 'db'),
  user: 'math_test',
  password: dbPassword,
  port,
  persistent: true,
  createPostgresUser: false,
  postgresFlags: ['-h', '127.0.0.1', '-k', directory],
  onLog: () => {},
  onError: () => {},
});
function prismaCommand(args: string[]) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn('pnpm', ['exec', 'prisma', ...args], {
      env: { ...process.env, DATABASE_URL: databaseUrl },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    child.stdout.on('data', (chunk: Buffer) => {
      output += chunk.toString();
    });
    child.stderr.on('data', (chunk: Buffer) => {
      output += chunk.toString();
    });
    child.once('error', reject);
    child.once('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(output.replaceAll(dbPassword, '[redacted]')));
    });
  });
}
let db: PrismaClient | undefined;
let app: Awaited<ReturnType<typeof buildApp>> | undefined;
try {
  await pg.initialise();
  await pg.start();
  await pg.createDatabase('math_test');
  await prismaCommand(['migrate', 'deploy']);
  await prismaCommand(['migrate', 'deploy']); // repeated deploy is safe
  console.log('PASS: Prisma migrations apply and repeat safely');
  await prismaCommand([
    'migrate',
    'diff',
    '--from-url',
    databaseUrl,
    '--to-schema-datamodel',
    'prisma/schema.prisma',
    '--exit-code',
  ]);
  console.log('PASS: migrated PostgreSQL structure matches Prisma schema');
  db = new PrismaClient({ datasourceUrl: databaseUrl });
  const password = randomBytes(20).toString('hex');
  const parent = await db.user.create({
    data: {
      email: 'integration@example.test',
      passwordHash: await argon2.hash(password),
    },
  });
  const origin = 'http://127.0.0.1:5186';
  app = await buildApp({ store: prismaStore(db), origin, secureCookie: true });
  const address = await app.listen({ host: '127.0.0.1', port: 0 });
  assert.equal((await fetch(address + '/api/health')).status, 200);
  console.log('PASS: real HTTP health endpoint on loopback');
  const login = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    headers: { origin },
    payload: { email: parent.email, password },
  });
  assert.equal(login.statusCode, 200);
  const cookie = String(login.headers['set-cookie']).split(';')[0]!;
  assert.match(String(login.headers['set-cookie']), /Secure/);
  assert.equal(await db.session.count(), 1);
  const child = await app.inject({
    method: 'POST',
    url: '/api/children',
    headers: { origin, cookie },
    payload: { nickname: '真实数据库测试', grade: 4 },
  });
  assert.equal(child.statusCode, 201);
  assert.equal((await db.child.findFirstOrThrow()).parentId, parent.id);
  await app.close();
  await db.$disconnect();
  db = new PrismaClient({ datasourceUrl: databaseUrl });
  app = await buildApp({ store: prismaStore(db), origin });
  const me = await app.inject({ url: '/api/auth/me', headers: { cookie } });
  assert.equal(me.statusCode, 200);
  assert.equal(me.json().user.id, parent.id);
  assert.equal(
    (await app.inject({ url: '/api/children', headers: { cookie } })).json()
      .children.length,
    1,
  );
  console.log(
    'PASS: parent login, Secure cookie, child ownership and session persistence after API recreation',
  );
  const logout = await app.inject({
    method: 'POST',
    url: '/api/auth/logout',
    headers: { origin, cookie },
  });
  assert.equal(logout.statusCode, 204);
  assert.equal(await db.session.count(), 0);
  assert.equal(
    (await app.inject({ url: '/api/auth/me', headers: { cookie } })).statusCode,
    401,
  );
  console.log('PASS: logout removes the persisted session');
} finally {
  await app?.close();
  await db?.$disconnect();
  await pg.stop();
  await rm(directory, { recursive: true, force: true });
}
