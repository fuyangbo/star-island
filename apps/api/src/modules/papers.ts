import type { FastifyInstance, FastifyRequest } from 'fastify';
import multipart from '@fastify/multipart';
import { Prisma, type PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { compute } from '../storage/heavy.js';
import { z } from 'zod';
import {
  bboxSchema,
  paperSchema,
  paperPatchSchema,
  manualQuestionSchema,
  questionReviewSchema,
} from '@math/shared';
import {
  accessiblePaper,
  findAccessibleQuestion,
  getUserFamilyIds,
  id,
  requireAuth,
  requireChildAccess,
  type AuthResolver,
} from './context.js';
import { AppError } from './errors.js';
import { ImageStorage } from '../storage/images.js';
import {
  getG4MathUnitLabel,
  isValidG4MathUnitId,
  matchesG4MathUnit,
} from './reviews.js';

const QUICK_MISTAKE_PAPER_TITLE = '快速手录错题本';
const QUICK_MISTAKE_PAPER_CLIENT_KEY = '00000000-0000-4000-8000-000000000017';
const QUICK_MISTAKE_VIRTUAL_PATH = 'quick://manual';
const QUICK_MISTAKE_CHECKSUM = '0'.repeat(64);

export const quickMistakeSchema = z
  .object({
    childId: z.uuid(),
    stemText: z.string().trim().min(2).max(1800),
    unitId: z
      .string()
      .trim()
      .max(32)
      .optional()
      .refine(
        (val) => !val || isValidG4MathUnitId(val),
        '无效的四年级单元标识',
      ),
    errorReasons: z
      .array(z.string().trim().min(1).max(30))
      .min(1)
      .max(5)
      .default(['计算']),
    answerText: z.string().trim().max(800).optional(),
    parentNotes: z.string().trim().max(600).optional(),
    questionNo: z.string().trim().max(20).optional(),
  })
  .strict();

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const p = schema.safeParse(value);
  if (!p.success)
    throw new AppError(400, '填写内容无效，请检查日期、题框和必填项');
  return p.data;
}

const pageSelect = {
  id: true,
  pageNo: true,
  rotation: true,
  revision: true,
  pixelWidth: true,
  pixelHeight: true,
  qualityStatus: true,
  qualityNotes: true,
  redactionMask: true,
} as const;

function summary(
  p: {
    id: string;
    childId: string;
    title: string;
    takenOn: Date | null;
    correctionMode: string;
    status: string;
    revision: number;
    createdAt: Date;
  },
  pages: number,
  pending: number,
  wrong: number,
) {
  return {
    ...p,
    pageCount: pages,
    pendingCount: pending,
    confirmedWrongCount: wrong,
  };
}

export async function registerPaperRoutes(
  app: FastifyInstance,
  db: PrismaClient,
  auth: AuthResolver,
  storage: ImageStorage,
) {
  await app.register(multipart, {
    limits: { fileSize: 20 * 1024 * 1024, files: 1, fields: 0, parts: 1 },
    throwFileSizeLimit: true,
  });

  app.addHook('onRequest', async (req, reply) => {
    if (req.url.startsWith('/api/math/')) {
      reply.header('Cache-Control', 'no-store');
    }
  });

  async function actor(req: FastifyRequest) {
    return (await requireAuth(req, auth)).user.id;
  }

  app.post('/api/math/papers', async (req) => {
    const userId = await actor(req);
    const input = parse(paperSchema, req.body);
    await requireChildAccess(db, userId, input.childId);
    const { takenOn, ...data } = input;
    return {
      paper: await db.paper.upsert({
        where: {
          childId_clientKey: {
            childId: input.childId,
            clientKey: input.clientKey,
          },
        },
        create: { ...data, takenOn: takenOn ? new Date(takenOn) : null },
        update: {},
        select: { id: true },
      }),
    };
  });

  app.get('/api/math/papers', async (req) => {
    const userId = await actor(req);
    const q = parse(z.object({ childId: z.uuid().optional() }), req.query);
    const familyIds = await getUserFamilyIds(db, userId);
    if (!familyIds.length) return { papers: [] };
    const list = await db.paper.findMany({
      where: {
        childId: q.childId,
        childIdRef: { familyId: { in: familyIds } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        _count: { select: { paper_pages_paper_id: true } },
        questions_paper_id: { select: { reviewDecision: true } },
      },
    });
    return {
      papers: list.map((p) =>
        summary(
          {
            id: p.id,
            childId: p.childId,
            title: p.title,
            takenOn: p.takenOn,
            correctionMode: p.correctionMode,
            status: p.status,
            revision: p.revision,
            createdAt: p.createdAt,
          },
          p._count.paper_pages_paper_id,
          p.questions_paper_id.filter(
            (item) => item.reviewDecision === 'pending',
          ).length,
          p.questions_paper_id.filter(
            (item) => item.reviewDecision === 'confirmed_wrong',
          ).length,
        ),
      ),
    };
  });

  app.get('/api/math/papers/:id', async (req) => {
    const userId = await actor(req);
    const familyIds = await getUserFamilyIds(db, userId);
    const p = await accessiblePaper(db, id(req), familyIds);
    const pages = await db.paperPage.findMany({
      where: { paperId: p.id },
      orderBy: { pageNo: 'asc' },
      select: pageSelect,
    });
    const questions = await db.question.findMany({
      where: { paperId: p.id },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        pageId: true,
        questionNo: true,
        boundingBox: true,
        stemText: true,
        reviewDecision: true,
        aiJudgment: true,
        studentAnswerText: true,
        teacherMark: true,
        aiExplanation: true,
        uncertaintyReasons: true,
        knowledgePoints: true,
        printableStatus: true,
        cleanStemText: true,
        cleanAnswerText: true,
        parentNotes: true,
        revision: true,
        mistakes_question_id: { select: { errorReasons: true } },
      },
    });
    return {
      ...summary(
        {
          id: p.id,
          childId: p.childId,
          title: p.title,
          takenOn: p.takenOn,
          correctionMode: p.correctionMode,
          status: p.status,
          revision: p.revision,
          createdAt: p.createdAt,
        },
        pages.length,
        questions.filter((q) => q.reviewDecision === 'pending').length,
        questions.filter((q) => q.reviewDecision === 'confirmed_wrong').length,
      ),
      pages: pages.map((page) => ({
        ...page,
        imageUrl: `/api/math/papers/${p.id}/pages/${page.id}/image`,
        originalUrl: `/api/math/papers/${p.id}/pages/${page.id}/image?original=1`,
      })),
      questions: questions.map(({ mistakes_question_id, ...q }) => ({
        ...q,
        errorReasons: mistakes_question_id?.errorReasons ?? [],
      })),
    };
  });

  app.patch('/api/math/papers/:id', async (req) => {
    const userId = await actor(req);
    const paperId = id(req);
    const input = parse(paperPatchSchema, req.body);
    return db.$transaction(async (tx) => {
      const familyIds = await getUserFamilyIds(tx, userId);
      const p = await accessiblePaper(tx, paperId, familyIds, true);
      if (p.revision !== input.revision)
        throw new AppError(409, '试卷已更新，请刷新后操作');
      const { revision, takenOn, ...data } = input;
      await tx.paper.update({
        where: { id: p.id },
        data: {
          ...data,
          takenOn: takenOn ? new Date(takenOn) : null,
          revision: revision + 1,
          updatedAt: new Date(),
        },
      });
      return { ok: true };
    });
  });

  app.post(
    '/api/math/papers/:id/pages',
    { bodyLimit: 21 * 1024 * 1024 },
    async (req) => {
      const userId = await actor(req);
      const paperId = id(req);
      await accessiblePaper(db, paperId, await getUserFamilyIds(db, userId));
      return storage.exclusive(async () => {
        const file = await req.file();
        if (!file) throw new AppError(400, '请选择图片');
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype))
          throw new AppError(400, '仅支持 JPG、PNG、WebP');
        const image = await storage
          .ingest(file.file)
          .catch((error: unknown) => {
            if (file.file.truncated)
              throw new AppError(413, '单张图片不能超过20MB');
            throw error;
          });
        if (file.file.truncated) {
          await storage.remove(image.original, image.preview);
          throw new AppError(413, '单张图片不能超过20MB');
        }
        try {
          return await db.$transaction(async (tx) => {
            const familyIds = await getUserFamilyIds(tx, userId);
            await accessiblePaper(tx, paperId, familyIds, true);
            const existing = await tx.paperPage.findUnique({
              where: {
                paperId_checksumSha256: {
                  paperId,
                  checksumSha256: image.checksum,
                },
              },
              select: pageSelect,
            });
            if (existing) {
              await storage.remove(image.original, image.preview);
              return { page: existing, duplicate: true };
            }
            const count = await tx.paperPage.count({ where: { paperId } });
            if (count >= 6) throw new AppError(400, '每份试卷最多6页');
            const page = await tx.paperPage.create({
              data: {
                paperId,
                pageNo: count + 1,
                originalFilePath: image.original,
                processingFilePath: image.preview,
                pixelWidth: image.width,
                pixelHeight: image.height,
                checksumSha256: image.checksum,
                qualityStatus: image.notes.length ? 'retake_suggested' : 'pass',
                qualityNotes: image.notes,
              },
              select: pageSelect,
            });
            await tx.paper.update({
              where: { id: paperId },
              data: {
                status: 'needs_review',
                revision: { increment: 1 },
                updatedAt: new Date(),
              },
            });
            return { page, duplicate: false };
          });
        } catch (error) {
          await storage.remove(image.original, image.preview);
          throw error;
        }
      });
    },
  );

  app.get('/api/math/papers/:id/pages/:pageId/image', async (req, reply) => {
    const userId = await actor(req);
    const paperId = id(req);
    const pageId = id(req, 'pageId');
    await accessiblePaper(db, paperId, await getUserFamilyIds(db, userId));
    const page = await db.paperPage.findFirst({
      where: { id: pageId, paperId },
    });
    if (!page) throw new AppError(404, '页面不存在');
    const query = parse(
      z.object({
        original: z.literal('1').optional(),
        v: z.string().min(1).max(64).optional(),
        rev: z.string().min(1).max(64).optional(),
        revision: z.string().min(1).max(64).optional(),
      }),
      req.query,
    );
    const original = query.original === '1';
    const hasVersionQuery = Boolean(query.v ?? query.revision ?? query.rev);
    const key = original ? page.originalFilePath : page.processingFilePath;
    if (!key) throw new AppError(404, '图片不存在');
    const path = await storage.file(key);
    reply.header('X-Content-Type-Options', 'nosniff');
    if (original) {
      const meta = await storage.exclusive(() =>
        compute<{ format: string }>({ op: 'metadata', path }),
      );
      return reply
        .type(meta.format === 'jpeg' ? 'image/jpeg' : `image/${meta.format}`)
        .send(createReadStream(path));
    }
    reply.type('image/jpeg');
    if (!page.rotation) {
      if (hasVersionQuery) {
        reply.header('Cache-Control', 'private, max-age=300');
      }
      return reply.send(createReadStream(path));
    }
    const data = await storage.exclusive(() =>
      compute<{ base64: string }>({
        op: 'rotate',
        path,
        rotation: page.rotation,
      }),
    );
    if (hasVersionQuery) {
      reply.header('Cache-Control', 'private, max-age=300');
    }
    return reply.send(Buffer.from(data.base64, 'base64'));
  });

  app.get('/api/math/questions/:id/image', async (req, reply) => {
    const userId = await actor(req);
    const familyIds = await getUserFamilyIds(db, userId);
    const q = await findAccessibleQuestion(db, id(req), familyIds);
    const query = parse(
      z.object({
        v: z.string().min(1).max(64).optional(),
        rev: z.string().min(1).max(64).optional(),
        revision: z.string().min(1).max(64).optional(),
      }),
      req.query,
    );
    const hasVersionQuery = Boolean(query.v ?? query.revision ?? query.rev);
    const page = await db.paperPage.findUniqueOrThrow({
      where: { id: q.pageId },
    });
    if (!page.processingFilePath) throw new AppError(404, '图片不存在');
    const path = await storage.file(page.processingFilePath);
    const b = parse(bboxSchema, q.boundingBox);
    const width = page.rotation % 180 ? page.pixelHeight! : page.pixelWidth!;
    const height = page.rotation % 180 ? page.pixelWidth! : page.pixelHeight!;
    const left = Math.min(width - 1, Math.floor(b.x1 * width));
    const top = Math.min(height - 1, Math.floor(b.y1 * height));
    const data = await storage.exclusive(() =>
      compute<{ base64: string }>({
        op: 'crop',
        path,
        rotation: page.rotation,
        region: {
          left,
          top,
          width: Math.max(1, Math.ceil(b.x2 * width) - left),
          height: Math.max(1, Math.ceil(b.y2 * height) - top),
        },
      }),
    );
    reply
      .type('image/jpeg')
      .header('X-Content-Type-Options', 'nosniff');
    if (hasVersionQuery) {
      reply.header('Cache-Control', 'private, max-age=300');
    }
    return reply.send(Buffer.from(data.base64, 'base64'));
  });

  app.patch('/api/math/papers/:id/pages/order', async (req) => {
    const userId = await actor(req);
    const paperId = id(req);
    const input = parse(
      z
        .object({
          revision: z.number().int().nonnegative(),
          pageIds: z.array(z.uuid()).max(6),
        })
        .strict(),
      req.body,
    );
    return db.$transaction(async (tx) => {
      const familyIds = await getUserFamilyIds(tx, userId);
      const p = await accessiblePaper(tx, paperId, familyIds, true);
      if (p.revision !== input.revision)
        throw new AppError(409, '试卷已更新，请刷新后排序');
      const pages = await tx.paperPage.findMany({
        where: { paperId },
        select: { id: true },
      });
      if (
        new Set(input.pageIds).size !== pages.length ||
        pages.length !== input.pageIds.length ||
        pages.some((item) => !input.pageIds.includes(item.id))
      )
        throw new AppError(400, '必须提交本卷全部页面，不能重复');
      for (let i = 0; i < input.pageIds.length; i++)
        await tx.paperPage.update({
          where: { id: input.pageIds[i] },
          data: { pageNo: i + 100 },
        });
      for (let i = 0; i < input.pageIds.length; i++)
        await tx.paperPage.update({
          where: { id: input.pageIds[i] },
          data: { pageNo: i + 1 },
        });
      await tx.paper.update({
        where: { id: paperId },
        data: { revision: { increment: 1 }, updatedAt: new Date() },
      });
      return { ok: true };
    });
  });

  app.patch('/api/math/papers/:id/pages/:pageId', async (req) => {
    const userId = await actor(req);
    const paperId = id(req);
    const pageId = id(req, 'pageId');
    const input = parse(
      z
        .object({
          revision: z.number().int().nonnegative(),
          rotation: z.union([
            z.literal(0),
            z.literal(90),
            z.literal(180),
            z.literal(270),
          ]),
        })
        .strict(),
      req.body,
    );
    return db.$transaction(async (tx) => {
      const familyIds = await getUserFamilyIds(tx, userId);
      await accessiblePaper(tx, paperId, familyIds, true);
      const page = await tx.paperPage.findFirst({
        where: { id: pageId, paperId },
      });
      if (!page) throw new AppError(404, '页面不存在');
      if (page.revision !== input.revision)
        throw new AppError(409, '页面已更新，请刷新');
      if (await tx.question.count({ where: { pageId } }))
        throw new AppError(409, '此页已有题框，不能旋转；请在录题前调整方向');
      await tx.paperPage.update({
        where: { id: pageId },
        data: { rotation: input.rotation, revision: { increment: 1 } },
      });
      return { ok: true };
    });
  });

  app.delete('/api/math/papers/:id/pages/:pageId', async (req) => {
    const userId = await actor(req);
    const paperId = id(req);
    const pageId = id(req, 'pageId');
    const input = parse(
      z.object({ revision: z.number().int().nonnegative() }).strict(),
      req.body,
    );
    let files: string[] = [];
    await db.$transaction(async (tx) => {
      const familyIds = await getUserFamilyIds(tx, userId);
      await accessiblePaper(tx, paperId, familyIds, true);
      const page = await tx.paperPage.findFirst({
        where: { id: pageId, paperId },
      });
      if (!page) throw new AppError(404, '页面不存在');
      if (page.revision !== input.revision)
        throw new AppError(409, '页面已更新，请刷新');
      if (await tx.question.count({ where: { pageId } }))
        throw new AppError(409, '此页已有题目，不能删除');
      await tx.paperPage.delete({ where: { id: pageId } });
      files = [
        page.originalFilePath,
        ...(page.processingFilePath ? [page.processingFilePath] : []),
      ];
      const rest = await tx.paperPage.findMany({
        where: { paperId },
        orderBy: { pageNo: 'asc' },
      });
      for (let i = 0; i < rest.length; i++)
        await tx.paperPage.update({
          where: { id: rest[i]!.id },
          data: { pageNo: i + 1 },
        });
      await tx.paper.update({
        where: { id: paperId },
        data: { revision: { increment: 1 }, updatedAt: new Date() },
      });
    });
    await storage.remove(...files);
    return { ok: true };
  });

  app.post('/api/math/papers/:id/questions/manual', async (req) => {
    const userId = await actor(req);
    const paperId = id(req);
    const input = parse(manualQuestionSchema, req.body);
    return db.$transaction(async (tx) => {
      const familyIds = await getUserFamilyIds(tx, userId);
      await accessiblePaper(tx, paperId, familyIds, true);
      if (
        !(await tx.paperPage.findFirst({
          where: { id: input.pageId, paperId },
        }))
      )
        throw new AppError(404, '页面不存在');
      const question = await tx.question.upsert({
        where: {
          paperId_questionKey: { paperId, questionKey: input.questionKey },
        },
        create: {
          ...input,
          paperId,
          manuallyCreated: true,
          judgmentSource: 'manual',
          aiJudgment: 'uncertain',
        },
        update: {},
        select: { id: true },
      });
      await tx.paper.update({
        where: { id: paperId },
        data: { status: 'needs_review', updatedAt: new Date() },
      });
      return { question };
    });
  });

  app.patch('/api/math/questions/:id', async (req) => {
    const userId = await actor(req);
    const qid = id(req);
    const input = parse(questionReviewSchema, req.body);
    return db.$transaction(async (tx) => {
      const familyIds = await getUserFamilyIds(tx, userId);
      const initial = await findAccessibleQuestion(tx, qid, familyIds);
      await accessiblePaper(tx, initial.paperId, familyIds, true);
      const q = await findAccessibleQuestion(tx, qid, familyIds);
      if (q.revision !== input.revision) {
        const m = await tx.mistake.findUnique({ where: { questionId: qid } });
        if (
          q.revision === input.revision + 1 &&
          q.reviewDecision === input.reviewDecision &&
          q.stemText === input.stemText &&
          q.parentNotes === input.parentNotes &&
          JSON.stringify(m?.errorReasons ?? []) ===
            JSON.stringify(input.errorReasons)
        )
          return { ok: true, replayed: true };
        throw new AppError(409, '题目已被修改，请刷新后核对');
      }
      await tx.$queryRaw`SELECT set_config('app.parent_id',${userId},true)`;
      if (input.reviewDecision !== 'confirmed_wrong')
        await tx.mistake.deleteMany({ where: { questionId: qid } });
      const confirmed = ['confirmed_wrong', 'confirmed_correct'].includes(
        input.reviewDecision,
      );
      await tx.question.update({
        where: { id: qid },
        data: {
          reviewDecision: input.reviewDecision,
          ...(q.stemText !== input.stemText
            ? {
                printableStatus: 'blocked',
                cleanStemText: null,
                cleanAnswerText: null,
              }
            : {}),
          stemText: input.stemText,
          parentNotes: input.parentNotes,
          confirmedBy: confirmed ? userId : null,
          confirmedAt: confirmed ? new Date() : null,
          revision: { increment: 1 },
          updatedAt: new Date(),
        },
      });
      if (input.reviewDecision === 'confirmed_wrong') {
        const mistake = await tx.mistake.upsert({
          where: { questionId: qid },
          create: { questionId: qid, errorReasons: input.errorReasons },
          update: { errorReasons: input.errorReasons, updatedAt: new Date() },
        });
        await tx.reviewSchedule.upsert({
          where: { mistakeId: mistake.id },
          create: { mistakeId: mistake.id, dueAt: new Date() },
          update: {},
        });
      }
      await tx.reviewAudit.create({
        data: {
          questionId: qid,
          actorUserId: userId,
          oldDecision: q.reviewDecision,
          newDecision: input.reviewDecision,
          eventType: 'parent_review',
          notes: input.parentNotes,
        },
      });
      await tx.paper.update({
        where: { id: q.paperId },
        data: { status: 'needs_review', updatedAt: new Date() },
      });
      return { ok: true, replayed: false };
    });
  });

  app.post('/api/math/papers/:id/complete-review', async (req) => {
    const userId = await actor(req);
    const paperId = id(req);
    return db.$transaction(async (tx) => {
      const familyIds = await getUserFamilyIds(tx, userId);
      await accessiblePaper(tx, paperId, familyIds, true);
      const count = await tx.question.count({ where: { paperId } });
      if (
        !count ||
        (await tx.question.count({
          where: { paperId, reviewDecision: 'pending' },
        }))
      )
        throw new AppError(409, '请检查全卷覆盖，并处理所有待定题后再结束核对');
      await tx.paper.update({
        where: { id: paperId },
        data: { status: 'completed', updatedAt: new Date() },
      });
      return { ok: true };
    });
  });

  app.post('/api/math/mistakes/quick', async (req) => {
    const userId = await actor(req);
    const input = parse(quickMistakeSchema, req.body);
    await requireChildAccess(db, userId, input.childId);

    const unitLabel = input.unitId ? getG4MathUnitLabel(input.unitId) : null;
    if (input.unitId && !unitLabel) {
      throw new AppError(400, '无效的四年级单元标识');
    }

    const knowledgePoints = unitLabel ? [unitLabel] : [];
    const errorReasons = [...new Set(input.errorReasons)];
    const cleanAns = input.answerText?.trim() || '';
    const printableStatus = cleanAns ? 'ready' : 'blocked';
    const cleanStemText = cleanAns ? input.stemText : null;
    const cleanAnswerText = cleanAns ? cleanAns : null;
    const parentNotes = input.parentNotes?.trim() || null;

    return db.$transaction(async (tx) => {
      await requireChildAccess(tx, userId, input.childId);
      // 串行化同一孩子的极速手录操作，保证虚拟卷/虚拟页幂等且手录题号连续不撞车
      await tx.$queryRaw`SELECT id FROM children WHERE id = ${input.childId}::uuid FOR UPDATE`;
      await tx.$queryRaw`SELECT set_config('app.parent_id', ${userId}, true)`;

      const paper = await tx.paper.upsert({
        where: {
          childId_clientKey: {
            childId: input.childId,
            clientKey: QUICK_MISTAKE_PAPER_CLIENT_KEY,
          },
        },
        create: {
          childId: input.childId,
          clientKey: QUICK_MISTAKE_PAPER_CLIENT_KEY,
          title: QUICK_MISTAKE_PAPER_TITLE,
          correctionMode: 'unmarked',
          status: 'completed',
        },
        update: {},
      });

      const page = await tx.paperPage.upsert({
        where: {
          paperId_pageNo: {
            paperId: paper.id,
            pageNo: 1,
          },
        },
        create: {
          paperId: paper.id,
          pageNo: 1,
          originalFilePath: QUICK_MISTAKE_VIRTUAL_PATH,
          processingFilePath: null,
          checksumSha256: QUICK_MISTAKE_CHECKSUM,
          qualityStatus: 'pass',
        },
        update: {},
      });

      let questionNo = input.questionNo?.trim();
      if (!questionNo) {
        const existingQuestions = await tx.question.findMany({
          where: { paperId: paper.id },
          select: { questionNo: true },
        });
        let maxSeq = 0;
        for (const row of existingQuestions) {
          const match = /^手录#(\d+)$/.exec(row.questionNo.trim());
          if (match) {
            const num = Number.parseInt(match[1]!, 10);
            if (Number.isFinite(num) && num > maxSeq) {
              maxSeq = num;
            }
          }
        }
        questionNo = `手录#${maxSeq + 1}`;
      }
      const now = new Date();

      const question = await tx.question.create({
        data: {
          paperId: paper.id,
          pageId: page.id,
          questionNo,
          questionKey: randomUUID(),
          boundingBox: { x1: 0, y1: 0, x2: 1, y2: 1 },
          stemText: input.stemText,
          aiJudgment: 'incorrect',
          judgmentSource: 'manual',
          reviewDecision: 'confirmed_wrong',
          parentNotes,
          printableStatus,
          cleanStemText,
          cleanAnswerText,
          knowledgePoints,
          manuallyCreated: true,
          confirmedBy: userId,
          confirmedAt: now,
        },
      });

      const mistake = await tx.mistake.create({
        data: {
          questionId: question.id,
          errorReasons,
        },
      });

      await tx.reviewSchedule.create({
        data: {
          mistakeId: mistake.id,
          dueAt: now,
        },
      });

      await tx.reviewAudit.create({
        data: {
          questionId: question.id,
          actorUserId: userId,
          oldDecision: 'pending',
          newDecision: 'confirmed_wrong',
          eventType: 'quick_manual_entry',
          notes: parentNotes,
        },
      });

      return {
        ok: true,
        mistake: {
          id: mistake.id,
          questionId: question.id,
          paperId: paper.id,
          pageId: page.id,
          childId: input.childId,
          title: paper.title,
          questionNo: question.questionNo,
          stemText: question.stemText,
          knowledgePoints: question.knowledgePoints,
          errorReasons: mistake.errorReasons,
          masteryState: mistake.masteryState,
          printableStatus: question.printableStatus,
          hasImage: false,
          imageUrl: `/api/math/questions/${question.id}/image`,
        },
      };
    });
  });

  app.get('/api/math/mistakes', async (req) => {
    const userId = await actor(req);
    const q = parse(
      z.object({
        childId: z.uuid().optional(),
        search: z.string().max(100).default(''),
        reason: z.string().max(30).optional(),
        unit: z.string().trim().max(32).optional(),
        state: z
          .enum(['learning', 'reviewing', 'mastered', 'paused'])
          .optional(),
        page: z.coerce.number().int().min(1).default(1),
      }),
      req.query,
    );
    const familyIds = await getUserFamilyIds(db, userId);
    if (!familyIds.length) return { total: 0, page: q.page, items: [] };
    const where: Prisma.MistakeWhereInput = {
      masteryState: q.state,
      errorReasons: q.reason ? { has: q.reason } : undefined,
      questionIdRef: {
        paperIdRef: {
          childId: q.childId,
          childIdRef: { familyId: { in: familyIds } },
        },
        stemText: q.search
          ? { contains: q.search, mode: 'insensitive' }
          : undefined,
      },
    };

    const unitFilter = q.unit ? q.unit.trim().toLowerCase() : '';
    const mistakeInclude = {
      questionIdRef: {
        select: {
          id: true,
          paperId: true,
          pageId: true,
          questionNo: true,
          stemText: true,
          knowledgePoints: true,
          printableStatus: true,
          paperIdRef: { select: { title: true, childId: true } },
          pageIdRef: { select: { processingFilePath: true } },
        },
      },
    } as const;

    let total: number;
    let items: Array<Prisma.MistakeGetPayload<{ include: typeof mistakeInclude }>>;

    if (unitFilter) {
      if (!isValidG4MathUnitId(unitFilter)) {
        return { total: 0, page: q.page, items: [] };
      }
      const candidates = await db.mistake.findMany({
        where,
        take: 500,
        orderBy: { confirmedAt: 'desc' },
        include: mistakeInclude,
      });
      const matched = candidates.filter((m) =>
        matchesG4MathUnit(m.questionIdRef.knowledgePoints, unitFilter),
      );
      total = matched.length;
      const offset = (q.page - 1) * 20;
      items = matched.slice(offset, offset + 20);
    } else {
      [total, items] = await db.$transaction([
        db.mistake.count({ where }),
        db.mistake.findMany({
          where,
          skip: (q.page - 1) * 20,
          take: 20,
          orderBy: { confirmedAt: 'desc' },
          include: mistakeInclude,
        }),
      ]);
    }

    return {
      total,
      page: q.page,
      items: items.map((m) => ({
        id: m.id,
        questionId: m.questionId,
        paperId: m.questionIdRef.paperId,
        pageId: m.questionIdRef.pageId,
        childId: m.questionIdRef.paperIdRef.childId,
        title: m.questionIdRef.paperIdRef.title,
        questionNo: m.questionIdRef.questionNo,
        stemText: m.questionIdRef.stemText,
        knowledgePoints: m.questionIdRef.knowledgePoints ?? [],
        errorReasons: m.errorReasons,
        masteryState: m.masteryState,
        confirmedAt: m.confirmedAt,
        hasImage: Boolean(m.questionIdRef.pageIdRef?.processingFilePath),
        imageUrl: `/api/math/questions/${m.questionId}/image`,
        printableStatus: m.questionIdRef.printableStatus,
      })),
    };
  });
}
