import { analysisQueue, analysisWorker } from './analysis/queue.js';
import { PrismaClient } from '@prisma/client';
import { Redis } from 'ioredis';
import { buildApp } from './app.js';
import { prismaStore } from './auth/store.js';
const db = new PrismaClient();
const redis = new Redis(process.env.REDIS_URL ?? 'redis://127.0.0.1:56379', {
  lazyConnect: true,
  maxRetriesPerRequest: 1,
  enableOfflineQueue: false,
});
redis.on('error', () => {});
await redis.connect().catch(() => {});
const origin = process.env.APP_ORIGIN ?? 'http://127.0.0.1:5186';
const secureCookie = process.env.COOKIE_SECURE === 'true';
if (
  process.env.NODE_ENV === 'production' &&
  (!secureCookie || !origin.startsWith('https://'))
)
  throw new Error('Production requires HTTPS and secure cookies');
const queue = analysisQueue(process.env.REDIS_URL ?? 'redis://127.0.0.1:56379');
const worker =
  process.env.RUN_ANALYSIS_WORKER === 'true'
    ? analysisWorker(
        db,
        process.env.PRIVATE_STORAGE_PATH ?? './data/private',
        process.env.REDIS_URL ?? 'redis://127.0.0.1:56379',
      )
    : undefined;
const app = await buildApp({
  enqueue: queue.enqueue,
  store: prismaStore(db),
  db,
  englishAssets: {
    textbookPath:
      process.env.TEXTBOOK_PATH ?? '/app/data/english-assets/textbook',
    textbookAudioPath:
      process.env.TEXTBOOK_AUDIO_PATH ??
      '/app/data/english-assets/textbook-audio',
  },
  origin,
  secureCookie,
  logger: true,
  redisHealth: () => redis.ping(),
});
const close = async () => {
  await worker?.close();
  await queue.close();
  await app.close();
  await db.$disconnect();
  redis.disconnect();
};
process.once('SIGINT', () => void close());
process.once('SIGTERM', () => void close());
await app.listen({
  host: process.env.HOST ?? '127.0.0.1',
  port: Number(process.env.PORT ?? 3016),
});
