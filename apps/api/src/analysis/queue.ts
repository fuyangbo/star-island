import { Queue, Worker } from 'bullmq';
import { Redis } from 'ioredis';
import type { PrismaClient } from '@prisma/client';
import { QUEUE_NAME } from '@math/shared';
import type { VisionProvider } from './provider.js';
import { processRun } from './engine.js';
export function analysisQueue(url: string) {
  const connection = new Redis(url, {
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
  });
  connection.on('error', () => {});
  const queue = new Queue(QUEUE_NAME, { connection });
  return {
    enqueue: async (id: string) => {
      await queue.waitUntilReady();
      await queue.add(
        'analyze',
        { runId: id },
        {
          jobId: id,
          attempts: 1,
          removeOnComplete: { count: 100 },
          removeOnFail: { count: 100 },
        },
      );
    },
    close: async () => {
      await queue.close();
      connection.disconnect();
    },
  };
}
export function analysisWorker(
  db: PrismaClient,
  root: string,
  url: string,
  provider?: VisionProvider,
) {
  const connection = new Redis(url, { maxRetriesPerRequest: null });
  connection.on('error', () => {});
  const worker = new Worker(
    QUEUE_NAME,
    async (job) => {
      await processRun(db, root, String(job.data.runId), provider);
    },
    { connection, concurrency: 1, maxStalledCount: 0, lockDuration: 300000 },
  );
  worker.on('error', () => {});
  worker.on('failed', async (job) => {
    if (job?.data.runId) {
      await db.analysisRun
        .updateMany({
          where: { id: job.data.runId, state: { in: ['queued', 'running'] } },
          data: {
            state: 'failed',
            errorCode: 'WORKER_INTERRUPTED',
            finishedAt: new Date(),
          },
        })
        .catch(() => {});
      await db.paper
        .updateMany({
          where: {
            analysis_runs_paper_id: { some: { id: job.data.runId } },
            status: { in: ['queued', 'processing'] },
          },
          data: { status: 'failed', failureCode: 'WORKER_INTERRUPTED' },
        })
        .catch(() => {});
    }
  });
  return {
    close: async () => {
      await worker.close();
      connection.disconnect();
    },
  };
}
