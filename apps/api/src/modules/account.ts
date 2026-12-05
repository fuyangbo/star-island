import type { FastifyInstance } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import argon2 from 'argon2';
import { z } from 'zod';
import { unlink } from 'node:fs/promises';
import { resolve } from 'node:path';
import { id, owner, parse, lockPaper, type Authenticate } from './context.js';
import { AppError } from './errors.js';
import type { ImageStorage } from '../storage/images.js';
export async function registerAccount(
  app: FastifyInstance,
  db: PrismaClient,
  auth: Authenticate,
  storage: ImageStorage,
) {
  app.post(
    '/api/auth/password',
    { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const p = await owner(req, auth);
      const input = parse(
        z
          .object({
            currentPassword: z.string().min(1).max(128),
            newPassword: z.string().min(8).max(128),
          })
          .strict(),
        req.body,
      );
      const user = await db.user.findUniqueOrThrow({ where: { id: p } });
      if (
        !(await storage.exclusive(() =>
          argon2.verify(user.passwordHash, input.currentPassword),
        ))
      )
        throw new AppError(403, '当前密码错误');
      const passwordHash = await storage.exclusive(() =>
        argon2.hash(input.newPassword, {
          type: argon2.argon2id,
          memoryCost: 19456,
          timeCost: 2,
          parallelism: 1,
        }),
      );
      await db.$transaction([
        db.user.update({
          where: { id: p },
          data: { passwordHash, updatedAt: new Date() },
        }),
        db.session.deleteMany({ where: { userId: p } }),
      ]);
      return reply
        .clearCookie('math_session', { path: '/' })
        .send({ ok: true });
    },
  );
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
      papers_child_id: c.papers_child_id.map((p) => ({
        ...p,
        paper_pages_paper_id: p.paper_pages_paper_id.map(
          ({ originalFilePath, processingFilePath, ...page }) => ({
            ...page,
            originalUrl: `/api/papers/${p.id}/pages/${page.id}/image?original=1`,
            previewUrl: `/api/papers/${p.id}/pages/${page.id}/image`,
            originalIncluded: !!originalFilePath,
            previewIncluded: !!processingFilePath,
          }),
        ),
        questions_paper_id: p.questions_paper_id.map(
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
  async function remove(
    parentId: string,
    kind: 'paper' | 'child',
    target: string,
    password: string,
  ) {
    const user = await db.user.findUniqueOrThrow({ where: { id: parentId } });
    if (
      !(await storage.exclusive(() =>
        argon2.verify(user.passwordHash, password),
      ))
    )
      throw new AppError(403, '密码错误');
    const files = await db.$transaction(async (tx) => {
      const papers = await tx.paper.findMany({
        where:
          kind === 'paper'
            ? { id: target, childIdRef: { parentId } }
            : { childId: target, childIdRef: { parentId } },
        include: { paper_pages_paper_id: true },
      });
      if (kind === 'paper' && !papers.length)
        throw new AppError(404, '试卷不存在');
      if (
        kind === 'child' &&
        !(await tx.child.findFirst({ where: { id: target, parentId } }))
      )
        throw new AppError(404, '孩子不存在');
      for (const p of papers) {
        await lockPaper(tx, p.id);
        if (['queued', 'processing'].includes(p.status))
          throw new AppError(409, '分析中暂不能删除，请先取消分析');
      }
      const childIds = [...new Set(papers.map((p) => p.childId))];
      const qids = await tx.question.findMany({
        where: { paperId: { in: papers.map((p) => p.id) } },
        select: { id: true },
      });
      const jobs = await tx.printJob.findMany({
        where:
          kind === 'child'
            ? { parentId, childId: target }
            : {
                parentId,
                childId: { in: childIds },
                questionIds: { hasSome: qids.map((q) => q.id) },
              },
      });
      await tx.printJob.deleteMany({
        where: { id: { in: jobs.map((j) => j.id) } },
      });
      if (kind === 'paper') await tx.paper.delete({ where: { id: target } });
      else await tx.child.delete({ where: { id: target } });
      return {
        images: papers.flatMap((p) =>
          p.paper_pages_paper_id.flatMap((pg) => [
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
  }
  for (const kind of ['paper', 'child'] as const)
    app.delete(
      `/api/${kind === 'paper' ? 'papers' : 'children'}/:id`,
      async (req) => {
        const p = await owner(req, auth);
        const input = parse(
          z
            .object({
              password: z.string().min(1).max(128),
              confirm: z.literal('DELETE'),
            })
            .strict(),
          req.body,
        );
        return remove(p, kind, id(req), input.password);
      },
    );
}
