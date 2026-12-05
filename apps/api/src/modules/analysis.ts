import type { FastifyInstance } from 'fastify';
import { Prisma, type PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { id, owner, parse, lockPaper, type Authenticate } from './context.js';
import { AppError } from './errors.js';
import { AiConfigs, aiConfigSchema } from '../analysis/config.js';
export type Enqueue = (id: string) => Promise<void>;
export async function registerAnalysis(
  app: FastifyInstance,
  db: PrismaClient,
  auth: Authenticate,
  root: string,
  enqueue?: Enqueue,
) {
  const configs = new AiConfigs(root);
  app.get('/api/ai/settings', async (req) => {
    const p = await owner(req, auth);
    const c = await configs.read(p);
    const runs = await db.analysisRun.findMany({
      where: {
        paperIdRef: { childIdRef: { parentId: p } },
        createdAt: {
          gte: new Date(new Date().toISOString().slice(0, 7) + '-01T00:00:00Z'),
        },
      },
      select: {
        reservedUsd: true,
        inputTokens: true,
        outputTokens: true,
        createdAt: true,
      },
    });
    const today = new Date().toISOString().slice(0, 10);
    const { apiKey, ...safe } = c;
    return {
      ...safe,
      hasKey: !!apiKey,
      queueAvailable: !!enqueue,
      usage: {
        monthReserved: runs.reduce((n, r) => n + Number(r.reservedUsd), 0),
        dayReserved: runs
          .filter((r) => r.createdAt.toISOString().startsWith(today))
          .reduce((n, r) => n + Number(r.reservedUsd), 0),
        inputTokens: runs.reduce((n, r) => n + (r.inputTokens ?? 0), 0),
        outputTokens: runs.reduce((n, r) => n + (r.outputTokens ?? 0), 0),
      },
    };
  });
  app.put('/api/ai/settings', async (req) => {
    const p = await owner(req, auth);
    await configs.save(p, parse(aiConfigSchema, req.body));
    return { ok: true };
  });
  app.post('/api/papers/:id/analyze', async (req) => {
    const p = await owner(req, auth);
    if (!enqueue) throw new AppError(503, '分析队列未启用，请使用手工录题');
    const input = parse(
      z
        .object({
          requestKey: z.uuid(),
          consentCloud: z.literal(true),
          consentCost: z.literal(true),
        })
        .strict(),
      req.body,
    );
    const config = await configs.read(p);
    if (!config.enabled || !config.apiKey)
      throw new AppError(409, '请先在设置中配置并启用AI服务');
    const paperId = id(req);
    const requestKey = p + ':' + input.requestKey;
    const run = await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM users WHERE id=${p}::uuid FOR UPDATE`;
      await lockPaper(tx, paperId);
      const paper = await tx.paper.findFirst({
        where: { id: paperId, childIdRef: { parentId: p } },
        include: { paper_pages_paper_id: true },
      });
      if (!paper) throw new AppError(404, '试卷不存在');
      const old = await tx.analysisRun.findUnique({ where: { requestKey } });
      if (old) {
        if (old.paperId !== paperId)
          throw new AppError(409, '请求标识已用于其他试卷');
        return old;
      }
      if (['queued', 'processing'].includes(paper.status))
        throw new AppError(409, '试卷正在分析，请查看进度');
      if (!paper.paper_pages_paper_id.length)
        throw new AppError(409, '请先上传试卷');
      const history = await tx.analysisRun.count({ where: { paperId } });
      if (history >= 5)
        throw new AppError(429, '同卷分析已达到5次限制，请转手工核对');
      const now = new Date();
      const month = new Date(now.toISOString().slice(0, 7) + '-01T00:00:00Z');
      const day = new Date(now.toISOString().slice(0, 10) + 'T00:00:00Z');
      const runs = await tx.analysisRun.findMany({
        where: {
          paperIdRef: { childIdRef: { parentId: p } },
          createdAt: { gte: month },
        },
        select: { reservedUsd: true, createdAt: true },
      });
      const reservation =
        config.pageReserveUsd * paper.paper_pages_paper_id.length;
      if (
        runs.reduce((n, r) => n + Number(r.reservedUsd), 0) + reservation >
          config.monthlyBudget ||
        runs
          .filter((r) => r.createdAt >= day)
          .reduce((n, r) => n + Number(r.reservedUsd), 0) +
          reservation >
          config.dailyBudget
      )
        throw new AppError(
          429,
          '已达到本地AI预算额度，请调整预算或改用手工录题',
        );
      const version = paper.processingVersion + 1;
      await tx.paper.update({
        where: { id: paperId },
        data: {
          processingVersion: version,
          status: 'queued',
          failureCode: null,
        },
      });
      const previous = await tx.analysisRun.findFirst({
        where: { paperId, state: 'failed' },
        orderBy: { createdAt: 'desc' },
      });
      return tx.analysisRun.create({
        data: {
          paperId,
          processingVersion: version,
          stage: 'layout',
          state: 'queued',
          modelId: config.model,
          requestKey,
          reservedUsd: reservation,
          resultJson: previous?.resultJson
            ? (previous.resultJson as Prisma.InputJsonValue)
            : undefined,
        },
      });
    });
    if (run.state === 'queued')
      try {
        await enqueue(run.id);
      } catch {
        await db.analysisRun.updateMany({
          where: { id: run.id, state: 'queued' },
          data: { state: 'failed', errorCode: 'QUEUE_UNAVAILABLE' },
        });
        await db.paper.updateMany({
          where: {
            id: paperId,
            processingVersion: run.processingVersion,
            status: 'queued',
          },
          data: { status: 'failed', failureCode: 'QUEUE_UNAVAILABLE' },
        });
        throw new AppError(503, '队列暂时不可用，尚未发送至AI，请稍后重试');
      }
    return { id: run.id, state: run.state };
  });
  app.get('/api/papers/:id/progress', async (req) => {
    const p = await owner(req, auth);
    const paper = await db.paper.findFirst({
      where: { id: id(req), childIdRef: { parentId: p } },
      include: { _count: { select: { paper_pages_paper_id: true } } },
    });
    if (!paper) throw new AppError(404, '试卷不存在');
    const run = await db.analysisRun.findFirst({
      where: { paperId: paper.id },
      orderBy: { createdAt: 'desc' },
    });
    const result = run?.resultJson as {
      pages?: Record<string, { coverageNotes?: string[] }>;
    } | null;
    return {
      status: paper.status,
      runId: run?.id,
      state: run?.state,
      errorCode: run?.errorCode,
      model: run?.modelId,
      pagesDone: Object.keys(result?.pages ?? {}).length,
      pagesTotal: paper._count.paper_pages_paper_id,
      coverageNotes: Object.values(result?.pages ?? {}).flatMap(
        (p) => p.coverageNotes ?? [],
      ),
      reservedUsd: run?.reservedUsd,
    };
  });
  app.post('/api/papers/:id/cancel-analysis', async (req) => {
    const p = await owner(req, auth);
    return db.$transaction(async (tx) => {
      await lockPaper(tx, id(req));
      const paper = await tx.paper.findFirst({
        where: { id: id(req), childIdRef: { parentId: p } },
      });
      if (!paper) throw new AppError(404, '试卷不存在');
      await tx.analysisRun.updateMany({
        where: { paperId: paper.id, state: { in: ['queued', 'running'] } },
        data: {
          state: 'failed',
          errorCode: 'CANCELLED',
          finishedAt: new Date(),
        },
      });
      await tx.paper.update({
        where: { id: paper.id },
        data: { status: 'needs_review', failureCode: null },
      });
      return { ok: true };
    });
  });
}
