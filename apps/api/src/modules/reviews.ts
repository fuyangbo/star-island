import type { FastifyInstance } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { id, owner, parse, lockPaper, type Authenticate } from './context.js';
import { AppError } from './errors.js';
const outcomes = z.enum([
  'independent_correct',
  'wrong',
  'needed_help',
  'skipped',
]);
export async function registerReviews(
  app: FastifyInstance,
  db: PrismaClient,
  auth: Authenticate,
) {
  const owned = (parentId: string) => ({
    questionIdRef: { paperIdRef: { childIdRef: { parentId } } },
  });
  app.get('/api/reviews/today', async (req) => {
    const p = await owner(req, auth);
    const q = parse(z.object({ childId: z.uuid().optional() }), req.query);
    const items = await db.reviewSchedule.findMany({
      where: {
        dueAt: { lte: new Date() },
        mistakeIdRef: {
          ...owned(p),
          masteryState: { in: ['learning', 'reviewing'] },
          questionIdRef: {
            paperIdRef: { childId: q.childId, childIdRef: { parentId: p } },
          },
        },
      },
      orderBy: { dueAt: 'asc' },
      take: 30,
      include: {
        mistakeIdRef: {
          include: {
            questionIdRef: {
              select: {
                id: true,
                questionNo: true,
                stemText: true,
                cleanStemText: true,
                printableStatus: true,
                paperId: true,
                paperIdRef: { select: { title: true } },
              },
            },
          },
        },
      },
    });
    return {
      items: items.map((s) => ({
        id: s.mistakeId,
        dueAt: s.dueAt,
        stage: s.stage,
        questionId: s.mistakeIdRef.questionId,
        questionNo: s.mistakeIdRef.questionIdRef.questionNo,
        paperId: s.mistakeIdRef.questionIdRef.paperId,
        title: s.mistakeIdRef.questionIdRef.paperIdRef.title,
        cleanReady: s.mistakeIdRef.questionIdRef.printableStatus === 'ready',
        stemText:
          s.mistakeIdRef.questionIdRef.printableStatus === 'ready'
            ? s.mistakeIdRef.questionIdRef.cleanStemText
            : null,
      })),
    };
  });
  app.get('/api/mistakes/:id', async (req) => {
    const p = await owner(req, auth);
    const m = await db.mistake.findFirst({
      where: { id: id(req), ...owned(p) },
      include: {
        questionIdRef: true,
        review_schedules_mistake_id: true,
        review_events_mistake_id: {
          orderBy: { performedAt: 'desc' },
          take: 100,
        },
      },
    });
    if (!m) throw new AppError(404, '错题不存在');
    const q = m.questionIdRef;
    return {
      id: m.id,
      errorReasons: m.errorReasons,
      masteryState: m.masteryState,
      question: {
        id: q.id,
        paperId: q.paperId,
        questionNo: q.questionNo,
        stemText: q.stemText,
        cleanStemText: q.printableStatus === 'ready' ? q.cleanStemText : null,
        cleanAnswerText:
          q.printableStatus === 'ready' ? q.cleanAnswerText : null,
        parentNotes: q.parentNotes,
        knowledgePoints: q.knowledgePoints,
      },
      schedule: m.review_schedules_mistake_id,
      events: m.review_events_mistake_id,
    };
  });
  app.post('/api/mistakes/:id/reviews', async (req) => {
    const p = await owner(req, auth);
    const input = parse(
      z
        .object({
          outcome: outcomes,
          idempotencyKey: z.uuid(),
          notes: z.string().max(2000).default(''),
          expectedStage: z.number().int().min(0).max(4),
          expectedDueAt: z.iso.datetime(),
        })
        .strict(),
      req.body,
    );
    const mid = id(req);
    return db.$transaction(async (tx) => {
      const m = await tx.mistake.findFirst({
        where: { id: mid, ...owned(p) },
        include: { questionIdRef: true },
      });
      if (!m) throw new AppError(404, '错题不存在');
      await lockPaper(tx, m.questionIdRef.paperId);
      const prior = await tx.reviewEvent.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
      });
      if (prior) {
        if (
          prior.mistakeId !== mid ||
          prior.checkedBy !== p ||
          prior.outcome !== input.outcome ||
          prior.notes !== input.notes
        )
          throw new AppError(409, '重复请求内容不一致');
        return { ok: true, replayed: true };
      }
      const s = await tx.reviewSchedule.findUnique({
        where: { mistakeId: mid },
      });
      if (
        !s ||
        s.stage !== input.expectedStage ||
        s.dueAt.toISOString() !== input.expectedDueAt
      )
        throw new AppError(409, '复习安排已更新，请刷新');
      if (s.dueAt.getTime() > Date.now())
        throw new AppError(409, '尚未到复习时间');
      const correct = input.outcome === 'independent_correct';
      const stage = correct
        ? Math.min(4, s.stage + 1)
        : input.outcome === 'skipped'
          ? s.stage
          : 0;
      const days = correct ? ([3, 4, 14, 365][s.stage] ?? 365) : 1;
      const dueAt = new Date(Date.now() + days * 86400000);
      await tx.reviewEvent.create({
        data: {
          mistakeId: mid,
          checkedBy: p,
          outcome: input.outcome,
          notes: input.notes,
          idempotencyKey: input.idempotencyKey,
        },
      });
      await tx.reviewSchedule.update({
        where: { mistakeId: mid },
        data: {
          stage,
          dueAt,
          lastOutcome: input.outcome,
          updatedAt: new Date(),
        },
      });
      await tx.mistake.update({
        where: { id: mid },
        data: {
          masteryState:
            stage === 4
              ? 'mastered'
              : correct
                ? 'reviewing'
                : input.outcome === 'skipped'
                  ? m.masteryState
                  : 'learning',
          updatedAt: new Date(),
        },
      });
      return { ok: true, replayed: false };
    });
  });
  app.patch('/api/mistakes/:id/schedule', async (req) => {
    const p = await owner(req, auth);
    const input = parse(
      z
        .object({ dueAt: z.iso.datetime(), paused: z.boolean().default(false) })
        .strict(),
      req.body,
    );
    if (
      new Date(input.dueAt).getTime() < Date.now() - 60000 ||
      new Date(input.dueAt).getTime() > Date.now() + 366 * 86400000
    )
      throw new AppError(400, '请选择未来一年内的复习时间');
    return db.$transaction(async (tx) => {
      const m = await tx.mistake.findFirst({
        where: { id: id(req), ...owned(p) },
        include: { questionIdRef: true },
      });
      if (!m) throw new AppError(404, '错题不存在');
      await lockPaper(tx, m.questionIdRef.paperId);
      await tx.reviewSchedule.update({
        where: { mistakeId: m.id },
        data: { dueAt: new Date(input.dueAt), updatedAt: new Date() },
      });
      await tx.mistake.update({
        where: { id: m.id },
        data: { masteryState: input.paused ? 'paused' : 'reviewing' },
      });
      return { ok: true };
    });
  });
}
