import EmbeddedPostgres from 'embedded-postgres';
import { PrismaClient } from '@prisma/client';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { createServer } from 'node:net';
import { randomBytes } from 'node:crypto';
export async function testDatabase() {
  const socket = createServer();
  await new Promise<void>((resolve) => socket.listen(0, '127.0.0.1', resolve));
  const address = socket.address();
  if (!address || typeof address === 'string')
    throw new Error('port unavailable');
  const port = address.port;
  await new Promise<void>((resolve) => socket.close(() => resolve()));
  const root = await mkdtemp('/tmp/math-b-');
  const password = randomBytes(20).toString('hex');
  const pg = new EmbeddedPostgres({
    databaseDir: join(root, 'db'),
    user: 'math_test',
    password,
    port,
    persistent: true,
    createPostgresUser: false,
    postgresFlags: ['-h', '127.0.0.1', '-k', root],
    onLog: () => {},
    onError: () => {},
  });
  try {
    await pg.initialise();
    await pg.start();
    await pg.createDatabase('math_test');
    const client = pg.getPgClient('math_test');
    await client.connect();
    try {
      const directory = new URL('../../prisma/migrations/', import.meta.url);
      for (const name of (await readdir(directory))
        .filter((n) => /^\d/.test(n))
        .sort())
        await client.query(
          await readFile(new URL(name + '/migration.sql', directory), 'utf8'),
        );
    } finally {
      await client.end();
    }
    const db = new PrismaClient({
      datasourceUrl: `postgresql://math_test:${password}@127.0.0.1:${port}/math_test`,
    });
    return {
      db,
      root,
      async close() {
        await db.$disconnect();
        await pg.stop();
        await rm(root, { recursive: true, force: true });
      },
    };
  } catch (error) {
    await pg.stop().catch(() => {});
    await rm(root, { recursive: true, force: true });
    throw error;
  }
}
