import { PrismaClient } from '@prisma/client';
// Standalone consumer for deployments with enough capacity. Small server uses
// the same consumer inside the capped API process instead of another container.
const source = import.meta.url.endsWith('.ts');
const modulePath = new URL(
  source
    ? '../../api/src/analysis/queue.ts'
    : import.meta.url.includes('/dist/')
      ? '../../api/dist/analysis/queue.js'
      : '../api/analysis/queue.js',
  import.meta.url,
).href;
const { analysisWorker } = await import(modulePath);
const db = new PrismaClient();
const worker = analysisWorker(
  db,
  process.env.PRIVATE_STORAGE_PATH ?? './data/private',
  process.env.REDIS_URL ?? 'redis://127.0.0.1:56379',
);
async function close() {
  await worker.close();
  await db.$disconnect();
}
process.once('SIGINT', () => void close());
process.once('SIGTERM', () => void close());
