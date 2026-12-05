import type { FastifyInstance } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import { createReadStream } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';
import {
  id,
  owner,
  parse,
  ownQuestion,
  lockPaper,
  type Authenticate,
} from './context.js';
import { AppError } from './errors.js';
import { makePdfs } from '../storage/pdf.js';
import { ImageStorage } from '../storage/images.js';
export async function registerPrinting(
  app: FastifyInstance,
  db: PrismaClient,
  auth: Authenticate,
  root: string,
) {
  app.patch('/api/questions/:id/clean', async (req) => {
    const p = await owner(req, auth);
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
      const initial = await ownQuestion(tx, qid, p);
      await lockPaper(tx, initial.paperId);
      const q = await ownQuestion(tx, qid, p);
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
          actorUserId: p,
          eventType: 'clean_text_verified',
          notes: '家长确认独立重建题面完整且无旧答案；原卷未用于打印',
        },
      });
      return { ok: true };
    });
  });
  app.post('/api/print-jobs', async (req) => {
    const p = await owner(req, auth);
    const input = parse(
      z
        .object({
          childId: z.uuid(),
          requestKey: z.uuid(),
          title: z.string().trim().min(1).max(60),
          questionIds: z.array(z.uuid()).min(1).max(10),
        })
        .strict(),
      req.body,
    );
    if (new Set(input.questionIds).size !== input.questionIds.length)
      throw new AppError(400, '题目不可重复');
    const requestKey = p + ':' + input.requestKey;
    let job = await db.printJob.findUnique({ where: { requestKey } });
    if (job) {
      if (
        job.childId !== input.childId ||
        job.title !== input.title ||
        JSON.stringify(job.questionIds) !== JSON.stringify(input.questionIds)
      )
        throw new AppError(409, '重复请求内容不一致');
      return { id: job.id, status: job.status };
    }
    const created = await db.$transaction(async (tx) => {
      if (
        !(await tx.child.findFirst({
          where: { id: input.childId, parentId: p },
        }))
      )
        throw new AppError(404, '孩子不存在');
      const qs = await tx.question.findMany({
        where: {
          id: { in: input.questionIds },
          paperIdRef: { childId: input.childId, childIdRef: { parentId: p } },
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
          parentId: p,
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
        qs: input.questionIds.map((id) => qs.find((q) => q.id === id)!),
      };
    });
    job = created.j;
    try {
      const files = await new ImageStorage(root).exclusive(() =>
        makePdfs(resolve(root, 'prints'), job.id, input.title, created.qs),
      );
      await db.printJob.update({
        where: { id: job.id },
        data: {
          status: 'ready',
          worksheetPdfPath: files.worksheet,
          answersPdfPath: files.answers,
        },
      });
      return { id: job.id, status: 'ready' };
    } catch {
      await db.printJob.update({
        where: { id: job.id },
        data: { status: 'failed', errorCode: 'PDF_FAILED' },
      });
      throw new AppError(503, '打印生成失败或正在生成其他卷，请重新生成');
    }
  });
  app.get('/api/print-jobs', async (req) => {
    const p = await owner(req, auth);
    return {
      items: await db.printJob.findMany({
        where: { parentId: p },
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
      }),
    };
  });
  app.get('/api/print-jobs/:id', async (req) => {
    const p = await owner(req, auth);
    const j = await db.printJob.findFirst({
      where: { id: id(req), parentId: p },
      select: { id: true, status: true, title: true, errorCode: true },
    });
    if (!j) throw new AppError(404, '打印记录不存在');
    return j;
  });
  app.get('/api/print-jobs/:id/:kind', async (req, reply) => {
    const p = await owner(req, auth);
    const kind = parse(
      z.enum(['worksheet', 'answers']),
      (req.params as { kind: string }).kind,
    );
    const j = await db.printJob.findFirst({
      where: { id: id(req), parentId: p, status: 'ready' },
    });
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
