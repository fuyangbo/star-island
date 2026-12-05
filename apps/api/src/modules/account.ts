import type { FastifyInstance } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import { unlink } from 'node:fs/promises';
import { resolve } from 'node:path';
import { deleteConfirmSchema } from '@math/shared';
import { verifyPassword } from '../auth/password.js';
import { id, owner, parse, lockPaper, type Authenticate } from './context.js';
import { AppError } from './errors.js';
import type { ImageStorage } from '../storage/images.js';

export async function registerAccount(
  app: FastifyInstance,
  db: PrismaClient,
  auth: Authenticate,
  storage: ImageStorage,
) {
  app.get('/api/data/export', async (req, reply) => {
    const p = await owner(req, auth);
    const children = await db.child.findMany({
      where: { parentId: p },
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
      },
    });
    const safe = children.map((c) => ({
      ...c,
      papers_child_id: c.papers_child_id.map((paper) => ({
        ...paper,
        paper_pages_paper_id: paper.paper_pages_paper_id.map(
          ({ originalFilePath, processingFilePath, ...page }) => ({
            ...page,
            originalUrl: `/api/papers/${paper.id}/pages/${page.id}/image?original=1`,
            previewUrl: `/api/papers/${paper.id}/pages/${page.id}/image`,
            originalIncluded: !!originalFilePath,
            previewIncluded: !!processingFilePath,
          }),
        ),
        questions_paper_id: paper.questions_paper_id.map(
          ({ cleanQuestionPath, ...q }) => ({
            ...q,
            hasLegacyCleanImage: !!cleanQuestionPath,
          }),
        ),
      })),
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

  app.delete('/api/papers/:id', async (req) => {
    const p = await owner(req, auth);
    const target = id(req);
    const input = parse(deleteConfirmSchema, req.body);
    const user = await db.user.findUniqueOrThrow({ where: { id: p } });
    if (!(await verifyPassword(storage, user.passwordHash, input.password))) {
      throw new AppError(403, '密码错误');
    }

    const files = await db.$transaction(async (tx) => {
      const papers = await tx.paper.findMany({
        where: { id: target, childIdRef: { parentId: p } },
        include: { paper_pages_paper_id: true },
      });
      if (!papers.length) throw new AppError(404, '试卷不存在');
      for (const paper of papers) {
        await lockPaper(tx, paper.id);
        if (['queued', 'processing'].includes(paper.status)) {
          throw new AppError(409, '分析中暂不能删除，请先取消分析');
        }
      }
      const childIds = [...new Set(papers.map((paper) => paper.childId))];
      const qids = await tx.question.findMany({
        where: { paperId: { in: papers.map((paper) => paper.id) } },
        select: { id: true },
      });
      const jobs = await tx.printJob.findMany({
        where: {
          parentId: p,
          childId: { in: childIds },
          questionIds: { hasSome: qids.map((q) => q.id) },
        },
      });
      await tx.printJob.deleteMany({
        where: { id: { in: jobs.map((j) => j.id) } },
      });
      await tx.paper.delete({ where: { id: target } });
      return {
        images: papers.flatMap((paper) =>
          paper.paper_pages_paper_id.flatMap((pg) => [
            pg.originalFilePath,
            ...(pg.processingFilePath ? [pg.processingFilePath] : []),
          ]),
        ),
        prints: jobs.flatMap((j) =>
          [j.worksheetPdfPath, j.answersPdfPath].filter(
            (f): f is string => !!f,
          ),
        ),
      };
    });

    await storage.remove(...files.images);
    await Promise.all(
      files.prints.map((f) =>
        /^[a-f0-9-]{36}-(worksheet|answers)\.pdf$/.test(f)
          ? unlink(resolve(storage.root, 'prints', f)).catch(() => {})
          : Promise.resolve(),
      ),
    );
    return { ok: true };
  });
}
