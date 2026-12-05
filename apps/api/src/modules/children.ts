import type { FastifyInstance } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import { unlink } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import {
  childPatchSchema,
  childSchema,
  deleteConfirmSchema,
} from '@math/shared';
import { verifyPassword } from '../auth/password.js';
import { childPublicSelect, toUnifiedChild } from '../auth/store.js';
import type { ImageStorage } from '../storage/images.js';
import {
  id,
  lockPaper,
  parse,
  requireAuth,
  requireChildAccess,
  requireFamilyMember,
  type AuthResolver,
} from './context.js';
import { AppError } from './errors.js';

const ACTIVE_PAPER_STATUSES = ['queued', 'processing', 'analyzing'];

/**
 * Safely delete a relative file path constrained under `rootDir`.
 */
async function unlinkUnderRoot(rootDir: string, relativePath: string) {
  const base = resolve(rootDir);
  const target = resolve(base, relativePath);
  if (!target.startsWith(base + sep)) return;
  await unlink(target).catch(() => {});
}

/**
 * Register unified child profile routes across all families a parent belongs to.
 */
export async function registerChildren(
  app: FastifyInstance,
  db: PrismaClient,
  auth: AuthResolver,
  storage: ImageStorage,
) {
  app.get('/api/children', async (req) => {
    const ctx = await requireAuth(req, auth);
    const memberships = await db.familyMember.findMany({
      where: { userId: ctx.user.id },
      select: { familyId: true },
    });
    const familyIds = memberships.map((m) => m.familyId);
    if (!familyIds.length) return { children: [] };

    const rows = await db.child.findMany({
      where: { familyId: { in: familyIds } },
      select: childPublicSelect,
      orderBy: { createdAt: 'asc' },
    });
    return { children: rows.map(toUnifiedChild) };
  });

  app.post('/api/children', async (req, reply) => {
    const ctx = await requireAuth(req, auth);
    const input = parse(childSchema, req.body);

    let familyId = input.familyId;
    if (familyId) {
      await requireFamilyMember(db, ctx.user.id, familyId);
    } else {
      const firstMembership = await db.familyMember.findFirst({
        where: { userId: ctx.user.id },
        orderBy: { createdAt: 'asc' },
        select: { familyId: true },
      });
      if (!firstMembership) {
        throw new AppError(403, '您尚未加入任何家庭，无法创建孩子档案');
      }
      familyId = firstMembership.familyId;
    }

    const row = await db.child.create({
      data: {
        familyId,
        parentId: ctx.user.id,
        nickname: input.nickname,
        grade: input.grade,
        textbookVersion: input.textbookVersion ?? null,
      },
      select: childPublicSelect,
    });
    return reply.code(201).send({ child: toUnifiedChild(row) });
  });

  app.patch('/api/children/:childId', async (req) => {
    const ctx = await requireAuth(req, auth);
    const childId = id(req, 'childId');
    await requireChildAccess(db, ctx.user.id, childId);
    const input = parse(childPatchSchema, req.body);

    const row = await db.child.update({
      where: { id: childId },
      data: {
        ...(input.nickname !== undefined ? { nickname: input.nickname } : {}),
        ...(input.grade !== undefined ? { grade: input.grade } : {}),
        ...(input.textbookVersion !== undefined
          ? { textbookVersion: input.textbookVersion }
          : {}),
        updatedAt: new Date(),
      },
      select: childPublicSelect,
    });
    return { child: toUnifiedChild(row) };
  });

  app.delete('/api/children/:childId', async (req) => {
    const ctx = await requireAuth(req, auth);
    const childId = id(req, 'childId');
    const access = await requireChildAccess(db, ctx.user.id, childId);
    if (access.role !== 'owner') {
      throw new AppError(403, '仅家庭创建者可删除孩子档案');
    }

    const input = parse(deleteConfirmSchema, req.body);
    const actor = await db.user.findUniqueOrThrow({
      where: { id: ctx.user.id },
      select: { passwordHash: true },
    });
    if (!(await verifyPassword(storage, actor.passwordHash, input.password))) {
      throw new AppError(403, '密码错误');
    }

    const files = await db.$transaction(async (tx) => {
      const existingChild = await tx.child.findUnique({
        where: { id: childId },
        select: { id: true },
      });
      if (!existingChild) throw new AppError(404, '孩子档案不存在');

      const papers = await tx.paper.findMany({
        where: { childId },
        include: {
          paper_pages_paper_id: true,
          questions_paper_id: { select: { cleanQuestionPath: true } },
        },
      });

      for (const p of papers) {
        await lockPaper(tx, p.id);
        const livePaper = await tx.paper.findUnique({
          where: { id: p.id },
          select: { status: true },
        });
        const runningCount = await tx.analysisRun.count({
          where: { paperId: p.id, state: { in: ['queued', 'running'] } },
        });
        if (
          (livePaper && ACTIVE_PAPER_STATUSES.includes(livePaper.status)) ||
          runningCount > 0
        ) {
          throw new AppError(
            409,
            '该孩子有试卷正在分析中，请先取消分析后再删除',
          );
        }
      }

      const jobs = await tx.printJob.findMany({
        where: { childId },
        select: { id: true, worksheetPdfPath: true, answersPdfPath: true },
      });

      await tx.printJob.deleteMany({ where: { childId } });
      await tx.child.delete({ where: { id: childId } });

      return {
        images: papers.flatMap((p) =>
          p.paper_pages_paper_id.flatMap((pg) => [
            pg.originalFilePath,
            ...(pg.processingFilePath ? [pg.processingFilePath] : []),
          ]),
        ),
        crops: papers.flatMap((p) =>
          p.questions_paper_id
            .map((q) => q.cleanQuestionPath)
            .filter((path): path is string => !!path),
        ),
        prints: jobs.flatMap((j) =>
          [j.worksheetPdfPath, j.answersPdfPath].filter(
            (f): f is string => !!f,
          ),
        ),
      };
    });

    await storage.remove(...files.images);
    await Promise.all([
      ...files.crops.map((cropPath) => unlinkUnderRoot(storage.root, cropPath)),
      ...files.prints.map((pdfName) =>
        /^[a-f0-9-]{36}-(worksheet|answers)\.pdf$/.test(pdfName)
          ? unlink(resolve(storage.root, 'prints', pdfName)).catch(() => {})
          : Promise.resolve(),
      ),
    ]);

    return { ok: true };
  });
}
