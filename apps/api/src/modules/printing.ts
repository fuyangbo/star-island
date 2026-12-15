import type { FastifyInstance } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import { createReadStream } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';
import {
  accessiblePaper,
  findAccessibleQuestion,
  getUserFamilyIds,
  id,
  parse,
  requireAuth,
  requireChildAccess,
  type AuthResolver,
} from './context.js';
import { AppError } from './errors.js';
import { makePdfs } from '../storage/pdf.js';
import { ImageStorage } from '../storage/images.js';

export const createPrintJobSchema = z
  .object({
    childId: z.uuid(),
    requestKey: z.uuid(),
    title: z.string().trim().min(1).max(60),
    questionIds: z.array(z.uuid()).min(1).max(10),
    spacing: z.enum(['standard', 'spacious']).optional().default('standard'),
  })
  .strict();

function printJobUrls(jobId: string, status: string) {
  return {
    worksheetUrl:
      status === 'ready' ? `/api/math/print-jobs/${jobId}/worksheet` : null,
    answersUrl:
      status === 'ready' ? `/api/math/print-jobs/${jobId}/answers` : null,
  };
}

export async function registerPrinting(
  app: FastifyInstance,
  db: PrismaClient,
  auth: AuthResolver,
  root: string,
) {
  const storage = new ImageStorage(root);

  app.patch('/api/math/questions/:id/clean', async (req) => {
    const ctx = await requireAuth(req, auth);
    const qid = id(req);
    const input = parse(
      z
        .object({
          revision: z.number().int().nonnegative(),
          cleanStemText: z.string().trim().min(1).max(1800),
          cleanAnswerText: z.string().trim().min(1).max(1800),
          confirmedNoOldAnswer: z.literal(true),
          confirmedComplete: z.literal(true),
        })
        .strict(),
      req.body,
    );
    return db.$transaction(async (tx) => {
      const familyIds = await getUserFamilyIds(tx, ctx.user.id);
      const initial = await findAccessibleQuestion(tx, qid, familyIds);
      await accessiblePaper(tx, initial.paperId, familyIds, true);
      const q = await findAccessibleQuestion(tx, qid, familyIds);
      if (q.revision !== input.revision)
        throw new AppError(409, '题目已更新，请刷新');
      if (q.reviewDecision !== 'confirmed_wrong')
        throw new AppError(409, '请先由家长确认为错');
      await tx.question.update({
        where: { id: qid },
        data: {
          cleanStemText: input.cleanStemText,
          cleanAnswerText: input.cleanAnswerText,
          printableStatus: 'ready',
          revision: { increment: 1 },
          updatedAt: new Date(),
        },
      });
      await tx.reviewAudit.create({
        data: {
          questionId: qid,
          actorUserId: ctx.user.id,
          eventType: 'clean_text_verified',
          notes: '家长确认独立重建题面完整且无旧答案；原卷未用于打印',
        },
      });
      return { ok: true };
    });
  });

  app.post('/api/math/print-jobs', async (req) => {
    const ctx = await requireAuth(req, auth);
    const input = parse(createPrintJobSchema, req.body);
    if (new Set(input.questionIds).size !== input.questionIds.length)
      throw new AppError(400, '题目不可重复');
    const { familyId } = await requireChildAccess(
      db,
      ctx.user.id,
      input.childId,
    );
    const requestKey = familyId + ':' + input.requestKey;
    let job = await db.printJob.findUnique({ where: { requestKey } });
    if (job) {
      if (
        job.childId !== input.childId ||
        job.title !== input.title ||
        JSON.stringify(job.questionIds) !== JSON.stringify(input.questionIds)
      )
        throw new AppError(409, '重复请求内容不一致');
      return {
        id: job.id,
        status: job.status,
        ...printJobUrls(job.id, job.status),
      };
    }
    const created = await db.$transaction(async (tx) => {
      await requireChildAccess(tx, ctx.user.id, input.childId);
      const qs = await tx.question.findMany({
        where: {
          id: { in: input.questionIds },
          paperIdRef: { childId: input.childId },
          reviewDecision: 'confirmed_wrong',
          printableStatus: 'ready',
        },
      });
      if (
        qs.length !== input.questionIds.length ||
        qs.some((q) => !q.cleanStemText || !q.cleanAnswerText)
      )
        throw new AppError(409, '仅可选择家长确认的清洁题面与答案');
      const j = await tx.printJob.create({
        data: {
          parentId: ctx.user.id,
          childId: input.childId,
          requestKey,
          title: input.title,
          questionIds: input.questionIds,
          status: 'processing',
          cleanPrintVerified: true,
        },
      });
      return {
        j,
        qs: input.questionIds.map((qid) => qs.find((q) => q.id === qid)!),
      };
    });
    job = created.j;
    try {
      const files = await storage.exclusive(() =>
        makePdfs(
          resolve(root, 'prints'),
          job.id,
          input.title,
          created.qs,
          input.spacing,
        ),
      );
      await db.printJob.update({
        where: { id: job.id },
        data: {
          status: 'ready',
          worksheetPdfPath: files.worksheet,
          answersPdfPath: files.answers,
        },
      });
      return {
        id: job.id,
        status: 'ready',
        ...printJobUrls(job.id, 'ready'),
      };
    } catch {
      await db.printJob.update({
        where: { id: job.id },
        data: { status: 'failed', errorCode: 'PDF_FAILED' },
      });
      throw new AppError(503, '打印生成失败或正在生成其他卷，请重新生成');
    }
  });

  app.get('/api/math/print-jobs', async (req) => {
    const ctx = await requireAuth(req, auth);
    const q = parse(z.object({ childId: z.uuid().optional() }), req.query);
    const familyIds = await getUserFamilyIds(db, ctx.user.id);
    if (!familyIds.length) return { items: [] };
    const rows = await db.printJob.findMany({
      where: {
        childId: q.childId,
        childIdRef: { familyId: { in: familyIds } },
      },
      orderBy: { createdAt: 'desc' },
      take: 30,
      select: {
        id: true,
        title: true,
        status: true,
        createdAt: true,
        childId: true,
        questionIds: true,
      },
    });
    return {
      items: rows.map((item) => ({
        ...item,
        ...printJobUrls(item.id, item.status),
      })),
    };
  });

  app.get('/api/math/print-jobs/:id', async (req) => {
    const ctx = await requireAuth(req, auth);
    const familyIds = await getUserFamilyIds(db, ctx.user.id);
    const j = familyIds.length
      ? await db.printJob.findFirst({
          where: {
            id: id(req),
            childIdRef: { familyId: { in: familyIds } },
          },
          select: { id: true, status: true, title: true, errorCode: true },
        })
      : null;
    if (!j) throw new AppError(404, '打印记录不存在');
    return { ...j, ...printJobUrls(j.id, j.status) };
  });

  app.get('/api/math/print-jobs/:id/:kind', async (req, reply) => {
    const ctx = await requireAuth(req, auth);
    const kind = parse(
      z.enum(['worksheet', 'answers']),
      (req.params as { kind: string }).kind,
    );
    const familyIds = await getUserFamilyIds(db, ctx.user.id);
    const j = familyIds.length
      ? await db.printJob.findFirst({
          where: {
            id: id(req),
            childIdRef: { familyId: { in: familyIds } },
            status: 'ready',
          },
        })
      : null;
    if (!j) throw new AppError(404, '打印文件不存在');
    const name = kind === 'worksheet' ? j.worksheetPdfPath : j.answersPdfPath;
    if (!name || name !== `${j.id}-${kind}.pdf`)
      throw new AppError(404, '文件不存在');
    return reply
      .header('Cache-Control', 'no-store')
      .header('X-Content-Type-Options', 'nosniff')
      .header('Content-Disposition', `inline; filename="math-${kind}.pdf"`)
      .type('application/pdf')
      .send(createReadStream(resolve(root, 'prints', name)));
  });
}
