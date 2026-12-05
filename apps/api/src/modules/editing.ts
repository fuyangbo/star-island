import type { FastifyInstance } from 'fastify';
import { Prisma, type PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { bboxSchema } from '@math/shared';
import {
  id,
  owner,
  parse,
  ownQuestion,
  lockPaper,
  type Authenticate,
} from './context.js';
import { AppError } from './errors.js';
const geometry = z.object({
  questionNo: z.string().trim().min(1).max(30),
  boundingBox: bboxSchema,
  knowledgePoints: z.array(z.string().trim().min(1).max(60)).max(10),
});
export async function registerEditing(
  app: FastifyInstance,
  db: PrismaClient,
  auth: Authenticate,
) {
  async function editable(
    tx: Prisma.TransactionClient,
    qid: string,
    p: string,
  ) {
    const initial = await ownQuestion(tx, qid, p);
    await lockPaper(tx, initial.paperId);
    const paper = await tx.paper.findUniqueOrThrow({
      where: { id: initial.paperId },
    });
    if (['queued', 'processing'].includes(paper.status))
      throw new AppError(409, '请先取消分析后编辑');
    return ownQuestion(tx, qid, p);
  }
  app.patch('/api/papers/:id/pages/:pageId/redaction', async (req) => {
    const p = await owner(req, auth);
    const input = parse(
      z
        .object({
          revision: z.number().int().nonnegative(),
          masks: z.array(bboxSchema).max(30),
        })
        .strict(),
      req.body,
    );
    return db.$transaction(async (tx) => {
      await lockPaper(tx, id(req));
      const paper = await tx.paper.findFirst({
        where: { id: id(req), childIdRef: { parentId: p } },
      });
      if (!paper) throw new AppError(404, '试卷不存在');
      if (['queued', 'processing'].includes(paper.status))
        throw new AppError(409, '请先取消分析');
      const page = await tx.paperPage.findFirst({
        where: { id: id(req, 'pageId'), paperId: paper.id },
      });
      if (!page) throw new AppError(404, '页面不存在');
      if (page.revision !== input.revision)
        throw new AppError(409, '页面已更新');
      await tx.paperPage.update({
        where: { id: page.id },
        data: { redactionMask: input.masks, revision: { increment: 1 } },
      });
      return { ok: true };
    });
  });
  app.patch('/api/questions/:id/geometry', async (req) => {
    const p = await owner(req, auth);
    const input = parse(
      geometry.extend({ revision: z.number().int().nonnegative() }).strict(),
      req.body,
    );
    return db.$transaction(async (tx) => {
      const q = await editable(tx, id(req), p);
      if (q.revision !== input.revision)
        throw new AppError(409, '题目已更新，请刷新');
      const { revision, ...data } = input;
      await tx.question.update({
        where: { id: q.id },
        data: {
          ...data,
          revision: revision + 1,
          printableStatus: 'blocked',
          cleanStemText: null,
          cleanAnswerText: null,
          updatedAt: new Date(),
        },
      });
      await tx.reviewAudit.create({
        data: {
          questionId: q.id,
          actorUserId: p,
          eventType: 'geometry_or_topics_changed',
          notes: '修改题号、题框或知识点；清洁题面需重新确认',
        },
      });
      await tx.paper.update({
        where: { id: q.paperId },
        data: { status: 'needs_review' },
      });
      return { ok: true };
    });
  });
  app.delete('/api/questions/:id', async (req) => {
    const p = await owner(req, auth);
    const input = parse(
      z
        .object({
          revision: z.number().int().nonnegative(),
          confirm: z.literal('DELETE'),
        })
        .strict(),
      req.body,
    );
    return db.$transaction(async (tx) => {
      const q = await editable(tx, id(req), p);
      if (q.revision !== input.revision) throw new AppError(409, '题目已更新');
      if (
        q.reviewDecision === 'confirmed_wrong' ||
        q.reviewDecision === 'confirmed_correct'
      )
        throw new AppError(409, '请先改为待定或忽略，再删除题目');
      await tx.question.delete({ where: { id: q.id } });
      await tx.paper.update({
        where: { id: q.paperId },
        data: { status: 'needs_review' },
      });
      return { ok: true };
    });
  });
  app.post('/api/questions/:id/split', async (req) => {
    const p = await owner(req, auth);
    const input = parse(
      z
        .object({
          revision: z.number().int().nonnegative(),
          parts: z
            .array(
              geometry.extend({ stemText: z.string().trim().min(1).max(5000) }),
            )
            .min(2)
            .max(10),
        })
        .strict(),
      req.body,
    );
    return db.$transaction(async (tx) => {
      const q = await editable(tx, id(req), p);
      if (q.revision !== input.revision) throw new AppError(409, '题目已更新');
      if (!['pending', 'skipped'].includes(q.reviewDecision))
        throw new AppError(409, '已确认题请先改为待定后再拆分');
      const box = bboxSchema.parse(q.boundingBox);
      for (const part of input.parts)
        if (
          part.boundingBox.x1 < box.x1 ||
          part.boundingBox.y1 < box.y1 ||
          part.boundingBox.x2 > box.x2 ||
          part.boundingBox.y2 > box.y2
        )
          throw new AppError(400, '子题框必须在原题框内');
      await tx.question.delete({ where: { id: q.id } });
      const ids = [];
      for (const part of input.parts) {
        const created = await tx.question.create({
          data: {
            ...part,
            paperId: q.paperId,
            pageId: q.pageId,
            questionKey: randomUUID(),
            manuallyCreated: true,
            judgmentSource: 'manual',
          },
        });
        await tx.reviewAudit.create({
          data: {
            questionId: created.id,
            actorUserId: p,
            eventType: 'manual_split',
            notes: '拆分自 ' + q.id,
          },
        });
        ids.push(created.id);
      }
      await tx.paper.update({
        where: { id: q.paperId },
        data: { status: 'needs_review' },
      });
      return { ids };
    });
  });
  app.post('/api/papers/:id/questions/merge', async (req) => {
    const p = await owner(req, auth);
    const input = parse(
      z
        .object({
          questions: z
            .array(
              z
                .object({
                  id: z.uuid(),
                  revision: z.number().int().nonnegative(),
                })
                .strict(),
            )
            .min(2)
            .max(10),
          questionNo: z.string().trim().min(1).max(30),
        })
        .strict(),
      req.body,
    );
    if (
      new Set(input.questions.map((q) => q.id)).size !== input.questions.length
    )
      throw new AppError(400, '请勿重复选择');
    return db.$transaction(async (tx) => {
      const paper = await tx.paper.findFirst({
        where: { id: id(req), childIdRef: { parentId: p } },
      });
      if (!paper) throw new AppError(404, '试卷不存在');
      await lockPaper(tx, paper.id);
      const live = await tx.paper.findUniqueOrThrow({
        where: { id: paper.id },
      });
      if (['queued', 'processing'].includes(live.status))
        throw new AppError(409, '请先取消分析');
      const qs = await tx.question.findMany({
        where: {
          id: { in: input.questions.map((q) => q.id) },
          paperId: paper.id,
        },
        orderBy: { createdAt: 'asc' },
      });
      if (
        qs.length !== input.questions.length ||
        new Set(qs.map((q) => q.pageId)).size !== 1
      )
        throw new AppError(400, '只能合并同页题目');
      if (
        qs.some(
          (q) =>
            !['pending', 'skipped'].includes(q.reviewDecision) ||
            q.revision !== input.questions.find((i) => i.id === q.id)?.revision,
        )
      )
        throw new AppError(409, '仅可合并未确认且版本一致的题目');
      const boxes = qs.map((q) => bboxSchema.parse(q.boundingBox));
      const newQ = await tx.question.create({
        data: {
          paperId: paper.id,
          pageId: qs[0]!.pageId,
          questionNo: input.questionNo,
          questionKey: randomUUID(),
          boundingBox: {
            x1: Math.min(...boxes.map((b) => b.x1)),
            y1: Math.min(...boxes.map((b) => b.y1)),
            x2: Math.max(...boxes.map((b) => b.x2)),
            y2: Math.max(...boxes.map((b) => b.y2)),
          },
          stemText: qs.map((q) => q.stemText ?? '').join('\n'),
          knowledgePoints: [...new Set(qs.flatMap((q) => q.knowledgePoints))],
          manuallyCreated: true,
          judgmentSource: 'manual',
        },
      });
      await tx.reviewAudit.create({
        data: {
          questionId: newQ.id,
          actorUserId: p,
          eventType: 'manual_merge',
          notes: '合并自 ' + qs.map((q) => q.id).join(','),
        },
      });
      await tx.question.deleteMany({
        where: { id: { in: qs.map((q) => q.id) } },
      });
      await tx.paper.update({
        where: { id: paper.id },
        data: { status: 'needs_review' },
      });
      return { id: newQ.id };
    });
  });
}
