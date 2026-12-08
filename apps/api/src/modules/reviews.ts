import type { FastifyInstance } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import {
  getUserFamilyIds,
  id,
  lockPaper,
  parse,
  requireAuth,
  requireChildAccess,
  type AuthResolver,
} from './context.js';
import {
  DAY_MS,
  beijingDayStart,
  beijingDayStartAfter,
  formatBeijingDate,
} from '../utils/beijingTime.js';
import { AppError } from './errors.js';

const outcomes = z.enum([
  'independent_correct',
  'wrong',
  'needed_help',
  'skipped',
]);

const MASTERED_STAGE = 4;

function masteryStateForStage(
  stage: number,
): 'learning' | 'reviewing' | 'mastered' {
  if (stage <= 0) return 'learning';
  if (stage >= MASTERED_STAGE) return 'mastered';
  return 'reviewing';
}

export async function registerReviews(
  app: FastifyInstance,
  db: PrismaClient,
  auth: AuthResolver,
) {
  const familyOwned = (familyIds: string[]) => ({
    questionIdRef: {
      paperIdRef: { childIdRef: { familyId: { in: familyIds } } },
    },
  });

  app.get('/api/math/reviews/today', async (req) => {
    const ctx = await requireAuth(req, auth);
    const q = parse(z.object({ childId: z.uuid().optional() }), req.query);
    const familyIds = await getUserFamilyIds(db, ctx.user.id);
    if (!familyIds.length) {
      return { items: [], recentActivityDates: [], topErrorReasons: [] };
    }

    const now = new Date();
    const tomorrowStart = beijingDayStartAfter(1, now);
    const monthStartDate = new Date(now.getTime() - 30 * DAY_MS);
    const [items, recentEvents, activeMistakeReasons] = await Promise.all([
      db.reviewSchedule.findMany({
        where: {
          dueAt: { lt: tomorrowStart },
          mistakeIdRef: {
            ...familyOwned(familyIds),
            masteryState: { in: ['learning', 'reviewing'] },
            questionIdRef: {
              paperIdRef: {
                childId: q.childId,
                childIdRef: { familyId: { in: familyIds } },
              },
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
      }),
      db.reviewEvent.findMany({
        where: {
          performedAt: { gte: monthStartDate },
          mistakeIdRef: {
            questionIdRef: {
              paperIdRef: {
                childId: q.childId,
                childIdRef: { familyId: { in: familyIds } },
              },
            },
          },
        },
        select: { performedAt: true },
        take: 200,
      }),
      db.mistake.findMany({
        where: {
          ...familyOwned(familyIds),
          masteryState: { in: ['learning', 'reviewing'] },
          questionIdRef: {
            paperIdRef: {
              childId: q.childId,
              childIdRef: { familyId: { in: familyIds } },
            },
          },
        },
        select: { errorReasons: true },
        take: 200,
      }),
    ]);

    const recentActivityDates = [
      ...new Set(recentEvents.map((ev) => formatBeijingDate(ev.performedAt))),
    ].sort();

    const reasonCounts = new Map<string, number>();
    for (const row of activeMistakeReasons) {
      for (const reason of row.errorReasons ?? []) {
        const clean = reason.trim();
        if (!clean || clean === '待明确') continue;
        reasonCounts.set(clean, (reasonCounts.get(clean) ?? 0) + 1);
      }
    }
    const topErrorReasons = [...reasonCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([reason, count]) => ({ reason, count }));

    return {
      items: items.map((s) => ({
        id: s.mistakeId,
        dueAt: s.dueAt,
        stage: s.stage,
        questionId: s.mistakeIdRef.questionId,
        questionNo: s.mistakeIdRef.questionIdRef.questionNo,
        paperId: s.mistakeIdRef.questionIdRef.paperId,
        title: s.mistakeIdRef.questionIdRef.paperIdRef.title,
        errorReasons: s.mistakeIdRef.errorReasons ?? [],
        cleanReady: s.mistakeIdRef.questionIdRef.printableStatus === 'ready',
        stemText:
          s.mistakeIdRef.questionIdRef.printableStatus === 'ready'
            ? s.mistakeIdRef.questionIdRef.cleanStemText
            : null,
      })),
      recentActivityDates,
      topErrorReasons,
    };
  });

  app.post('/api/math/reviews/snooze', async (req) => {
    const ctx = await requireAuth(req, auth);
    const input = parse(
      z
        .object({
          childId: z.uuid(),
          days: z.number().int().min(1).max(7).default(1),
        })
        .strict(),
      req.body,
    );
    return db.$transaction(async (tx) => {
      const access = await requireChildAccess(tx, ctx.user.id, input.childId);
      const now = new Date();
      const tomorrowStart = beijingDayStartAfter(1, now);
      const nextDueAt = beijingDayStartAfter(input.days, now);
      const result = await tx.reviewSchedule.updateMany({
        where: {
          dueAt: { lt: tomorrowStart },
          mistakeIdRef: {
            masteryState: { in: ['learning', 'reviewing'] },
            questionIdRef: {
              paperIdRef: {
                childId: input.childId,
                childIdRef: { familyId: access.familyId },
              },
            },
          },
        },
        data: {
          dueAt: nextDueAt,
          updatedAt: now,
        },
      });
      return {
        snoozedCount: result.count,
        nextDueAt: nextDueAt.toISOString(),
      };
    });
  });

  app.get('/api/math/mistakes/:id', async (req) => {
    const ctx = await requireAuth(req, auth);
    const familyIds = await getUserFamilyIds(db, ctx.user.id);
    const m = familyIds.length
      ? await db.mistake.findFirst({
          where: { id: id(req), ...familyOwned(familyIds) },
          include: {
            questionIdRef: true,
            review_schedules_mistake_id: true,
            review_events_mistake_id: {
              orderBy: { performedAt: 'desc' },
              take: 100,
            },
          },
        })
      : null;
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

  app.post('/api/math/mistakes/:id/reviews', async (req) => {
    const ctx = await requireAuth(req, auth);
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
      const familyIds = await getUserFamilyIds(tx, ctx.user.id);
      const m = familyIds.length
        ? await tx.mistake.findFirst({
            where: { id: mid, ...familyOwned(familyIds) },
            include: { questionIdRef: true },
          })
        : null;
      if (!m) throw new AppError(404, '错题不存在');
      await lockPaper(tx, m.questionIdRef.paperId);
      const prior = await tx.reviewEvent.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
      });
      if (prior) {
        if (
          prior.mistakeId !== mid ||
          prior.checkedBy !== ctx.user.id ||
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
      const now = new Date();
      if (s.dueAt.getTime() >= beijingDayStartAfter(1, now).getTime())
        throw new AppError(409, '尚未到复习时间');
      const correct = input.outcome === 'independent_correct';
      const stage = correct
        ? Math.min(4, s.stage + 1)
        : input.outcome === 'skipped'
          ? s.stage
          : 0;
      const days = correct ? ([3, 4, 14, 365][s.stage] ?? 365) : 1;
      const dueAt = beijingDayStartAfter(days, now);
      await tx.reviewEvent.create({
        data: {
          mistakeId: mid,
          checkedBy: ctx.user.id,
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
          updatedAt: now,
        },
      });
      await tx.mistake.update({
        where: { id: mid },
        data: {
          masteryState:
            stage === MASTERED_STAGE
              ? 'mastered'
              : correct
                ? 'reviewing'
                : input.outcome === 'skipped'
                  ? m.masteryState
                  : 'learning',
          updatedAt: now,
        },
      });
      return { ok: true, replayed: false };
    });
  });

  app.patch('/api/math/mistakes/:id/schedule', async (req) => {
    const ctx = await requireAuth(req, auth);
    const input = parse(
      z
        .object({ dueAt: z.iso.datetime(), paused: z.boolean().default(false) })
        .strict(),
      req.body,
    );
    const now = new Date();
    const alignedDueAt = beijingDayStart(new Date(input.dueAt));
    const todayStart = beijingDayStart(now);
    const maxDueAt = beijingDayStartAfter(366, now);
    if (
      alignedDueAt.getTime() < todayStart.getTime() ||
      alignedDueAt.getTime() > maxDueAt.getTime()
    )
      throw new AppError(400, '请选择未来一年内的复习时间');
    const mid = id(req);
    return db.$transaction(async (tx) => {
      const familyIds = await getUserFamilyIds(tx, ctx.user.id);
      const m = familyIds.length
        ? await tx.mistake.findFirst({
            where: { id: mid, ...familyOwned(familyIds) },
            include: { questionIdRef: true },
          })
        : null;
      if (!m) throw new AppError(404, '错题不存在');
      await lockPaper(tx, m.questionIdRef.paperId);
      const schedule = await tx.reviewSchedule.findUnique({
        where: { mistakeId: m.id },
      });
      if (!schedule) throw new AppError(404, '复习安排不存在');
      await tx.reviewSchedule.update({
        where: { mistakeId: m.id },
        data: { dueAt: alignedDueAt, updatedAt: now },
      });
      await tx.mistake.update({
        where: { id: m.id },
        data: {
          masteryState: input.paused
            ? 'paused'
            : masteryStateForStage(schedule.stage),
          updatedAt: now,
        },
      });
      return { ok: true };
    });
  });
}
