import type { FastifyInstance } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import { deleteConfirmSchema } from '@math/shared';
import { verifyPassword } from '../auth/password.js';
import {
  accessiblePaper,
  getUserFamilyIds,
  id,
  lockPaper,
  parse,
  requireAuth,
  type AuthResolver,
} from './context.js';
import { AppError } from './errors.js';
import type { ImageStorage } from '../storage/images.js';

const ACTIVE_PAPER_STATUSES = ['queued', 'processing', 'analyzing'];

export async function registerAccount(
  app: FastifyInstance,
  db: PrismaClient,
  auth: AuthResolver,
  storage: ImageStorage,
) {
  app.get('/api/math/data/export', async (req, reply) => {
    const ctx = await requireAuth(req, auth);
    const familyIds = await getUserFamilyIds(db, ctx.user.id);
    const children = familyIds.length
      ? await db.child.findMany({
          where: { familyId: { in: familyIds } },
          orderBy: { createdAt: 'asc' },
          include: {
            papers_child_id: {
              include: {
                paper_pages_paper_id: true,
                questions_paper_id: {
                  include: {
                    review_audits_question_id: true,
                    mistakes_question_id: {
                      include: {
                        review_events_mistake_id: true,
                        review_schedules_mistake_id: true,
                      },
                    },
                  },
                },
                analysis_runs_paper_id: {
                  select: {
                    id: true,
                    stage: true,
                    state: true,
                    modelId: true,
                    inputTokens: true,
                    outputTokens: true,
                    reservedUsd: true,
                    errorCode: true,
                    createdAt: true,
                  },
                },
              },
            },
            print_jobs_child_id: {
              select: {
                id: true,
                title: true,
                status: true,
                questionIds: true,
                cleanPrintVerified: true,
                worksheetPdfPath: true,
                answersPdfPath: true,
                errorCode: true,
                createdAt: true,
              },
            },
          },
        })
      : [];

    const safe = children.map((c) => ({
      ...c,
      papers_child_id: c.papers_child_id.map((paper) => ({
        ...paper,
        paper_pages_paper_id: paper.paper_pages_paper_id.map(
          ({ originalFilePath, processingFilePath, ...page }) => ({
            ...page,
            originalUrl: `/api/math/papers/${paper.id}/pages/${page.id}/image?original=1`,
            previewUrl: `/api/math/papers/${paper.id}/pages/${page.id}/image`,
            originalIncluded: !!originalFilePath,
            previewIncluded: !!processingFilePath,
          }),
        ),
        questions_paper_id: paper.questions_paper_id.map(
          ({ cleanQuestionPath, ...q }) => ({
            ...q,
            imageUrl: `/api/math/questions/${q.id}/image`,
            hasLegacyCleanImage: !!cleanQuestionPath,
          }),
        ),
      })),
      print_jobs_child_id: c.print_jobs_child_id.map(
        ({ worksheetPdfPath, answersPdfPath, ...job }) => ({
          ...job,
          worksheetUrl:
            job.status === 'ready' && worksheetPdfPath
              ? `/api/math/print-jobs/${job.id}/worksheet`
              : null,
          answersUrl:
            job.status === 'ready' && answersPdfPath
              ? `/api/math/print-jobs/${job.id}/answers`
              : null,
        }),
      ),
    }));

    return reply
      .header('Cache-Control', 'no-store')
      .header(
        'Content-Disposition',
        'attachment; filename="math-growth-data.json"',
      )
      .send({
        version: 1,
        exportedAt: new Date(),
        note: '结构化数据导出；原图需通过登录后的originalUrl另行下载，不含API密钥/密码/会话',
        children: safe,
      });
  });

  app.delete(
    '/api/math/papers/:id',
    { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (req) => {
    const ctx = await requireAuth(req, auth);
    const target = id(req);
    const input = parse(deleteConfirmSchema, req.body);

    const familyIds = await getUserFamilyIds(db, ctx.user.id);
    await accessiblePaper(db, target, familyIds);

    const user = await db.user.findUniqueOrThrow({
      where: { id: ctx.user.id },
      select: { passwordHash: true },
    });
    if (!(await verifyPassword(storage, user.passwordHash, input.password))) {
      throw new AppError(403, '密码错误');
    }

    const files = await db.$transaction(async (tx) => {
      await lockPaper(tx, target);
      const txFamilyIds = await getUserFamilyIds(tx, ctx.user.id);
      const paper = txFamilyIds.length
        ? await tx.paper.findFirst({
            where: {
              id: target,
              childIdRef: { familyId: { in: txFamilyIds } },
            },
            include: {
              paper_pages_paper_id: true,
              questions_paper_id: {
                select: { id: true, cleanQuestionPath: true },
              },
            },
          })
        : null;
      if (!paper) throw new AppError(404, '试卷不存在');

      const runningCount = await tx.analysisRun.count({
        where: { paperId: paper.id, state: { in: ['queued', 'running'] } },
      });
      if (ACTIVE_PAPER_STATUSES.includes(paper.status) || runningCount > 0) {
        throw new AppError(409, '分析中暂不能删除，请先取消分析');
      }

      const qids = paper.questions_paper_id.map((q) => q.id);
      const jobs = qids.length
        ? await tx.printJob.findMany({
            where: {
              childId: paper.childId,
              questionIds: { hasSome: qids },
            },
          })
        : [];
      if (jobs.length) {
        await tx.printJob.deleteMany({
          where: { id: { in: jobs.map((j) => j.id) } },
        });
      }
      await tx.paper.delete({ where: { id: target } });

      return {
        images: paper.paper_pages_paper_id.flatMap((pg) => [
          pg.originalFilePath,
          ...(pg.processingFilePath ? [pg.processingFilePath] : []),
        ]),
        crops: paper.questions_paper_id
          .map((q) => q.cleanQuestionPath)
          .filter((path): path is string => !!path),
        prints: jobs.flatMap((j) =>
          [j.worksheetPdfPath, j.answersPdfPath].filter(
            (f): f is string => !!f,
          ),
        ),
      };
    });

    await storage.remove(...files.images);
    await Promise.all([
      storage.removeUnderRoot(...files.crops),
      storage.removePrints(...files.prints),
    ]);
    return { ok: true };
  });
}
