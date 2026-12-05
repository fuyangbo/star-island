import type { FastifyInstance, FastifyRequest } from 'fastify';
import multipart from '@fastify/multipart';
import { Prisma, type PrismaClient } from '@prisma/client';
import { createReadStream } from 'node:fs';
import { compute } from '../storage/heavy.js';
import { z } from 'zod';
import {
  bboxSchema,
  paperSchema,
  paperPatchSchema,
  manualQuestionSchema,
  questionReviewSchema,
  type Parent,
} from '@math/shared';
import { AppError } from './errors.js';
import { ImageStorage } from '../storage/images.js';
type Tx = Prisma.TransactionClient;
function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const p = schema.safeParse(value);
  if (!p.success)
    throw new AppError(400, '填写内容无效，请检查日期、题框和必填项');
  return p.data;
}
function id(req: FastifyRequest, name = 'id') {
  return parse(z.uuid(), (req.params as Record<string, string>)[name]);
}
async function paper(db: Tx, paperId: string, parentId: string, lock = false) {
  if (lock)
    await db.$queryRaw`SELECT id FROM papers WHERE id=${paperId}::uuid FOR UPDATE`;
  const p = await db.paper.findFirst({
    where: { id: paperId, childIdRef: { parentId } },
  });
  if (!p) throw new AppError(404, '试卷不存在');
  if (lock && ['queued', 'processing'].includes(p.status))
    throw new AppError(409, '分析中请先取消任务后再编辑试卷');
  return p;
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
  authenticate: (token: string | undefined) => Promise<Parent | null>,
  storage: ImageStorage,
) {
  await app.register(multipart, {
    limits: { fileSize: 20 * 1024 * 1024, files: 1, fields: 0, parts: 1 },
    throwFileSizeLimit: true,
  });
  app.addHook('onRequest', async (req, reply) => {
    if (/^\/api\/(papers|questions|mistakes|overview)/.test(req.url))
      reply.header('Cache-Control', 'no-store');
  });
  async function parent(req: FastifyRequest) {
    const p = await authenticate(req.cookies.math_session);
    if (!p) throw new AppError(401, '请先登录');
    return p.id;
  }
  app.post('/api/papers', async (req) => {
    const owner = await parent(req);
    const input = parse(paperSchema, req.body);
    if (
      !(await db.child.findFirst({
        where: { id: input.childId, parentId: owner },
      }))
    )
      throw new AppError(404, '孩子档案不存在');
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
  app.get('/api/papers', async (req) => {
    const owner = await parent(req);
    const q = parse(z.object({ childId: z.uuid().optional() }), req.query);
    const list = await db.paper.findMany({
      where: { childId: q.childId, childIdRef: { parentId: owner } },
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
          p.questions_paper_id.filter((q) => q.reviewDecision === 'pending')
            .length,
          p.questions_paper_id.filter(
            (q) => q.reviewDecision === 'confirmed_wrong',
          ).length,
        ),
      ),
    };
  });
  app.get('/api/papers/:id', async (req) => {
    const owner = await parent(req);
    const p = await paper(db, id(req), owner);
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
        imageUrl: `/api/papers/${p.id}/pages/${page.id}/image`,
        originalUrl: `/api/papers/${p.id}/pages/${page.id}/image?original=1`,
      })),
      questions: questions.map(({ mistakes_question_id, ...q }) => ({
        ...q,
        errorReasons: mistakes_question_id?.errorReasons ?? [],
      })),
    };
  });
  app.patch('/api/papers/:id', async (req) => {
    const owner = await parent(req),
      paperId = id(req),
      input = parse(paperPatchSchema, req.body);
    return db.$transaction(async (tx) => {
      const p = await paper(tx, paperId, owner, true);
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
    '/api/papers/:id/pages',
    { bodyLimit: 21 * 1024 * 1024 },
    async (req) => {
      const owner = await parent(req),
        paperId = id(req);
      await paper(db, paperId, owner);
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
            await paper(tx, paperId, owner, true);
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
  app.get('/api/papers/:id/pages/:pageId/image', async (req, reply) => {
    const owner = await parent(req),
      paperId = id(req),
      pageId = id(req, 'pageId');
    await paper(db, paperId, owner);
    const page = await db.paperPage.findFirst({
      where: { id: pageId, paperId },
    });
    if (!page) throw new AppError(404, '页面不存在');
    const original =
      parse(z.object({ original: z.literal('1').optional() }), req.query)
        .original === '1';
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
    if (!page.rotation) return reply.send(createReadStream(path));
    const data = await storage.exclusive(() =>
      compute<{ base64: string }>({
        op: 'rotate',
        path,
        rotation: page.rotation,
      }),
    );
    return reply.send(Buffer.from(data.base64, 'base64'));
  });
  app.get('/api/questions/:id/image', async (req, reply) => {
    const owner = await parent(req);
    const q = await db.question.findFirst({
      where: { id: id(req), paperIdRef: { childIdRef: { parentId: owner } } },
    });
    if (!q) throw new AppError(404, '题目不存在');
    const page = await db.paperPage.findUniqueOrThrow({
      where: { id: q.pageId },
    });
    if (!page.processingFilePath) throw new AppError(404, '图片不存在');
    const path = await storage.file(page.processingFilePath);
    const b = parse(bboxSchema, q.boundingBox);
    const width = page.rotation % 180 ? page.pixelHeight! : page.pixelWidth!;
    const height = page.rotation % 180 ? page.pixelWidth! : page.pixelHeight!;
    const left = Math.min(width - 1, Math.floor(b.x1 * width)),
      top = Math.min(height - 1, Math.floor(b.y1 * height));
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
    return reply
      .type('image/jpeg')
      .header('X-Content-Type-Options', 'nosniff')
      .send(Buffer.from(data.base64, 'base64'));
  });
  app.patch('/api/papers/:id/pages/order', async (req) => {
    const owner = await parent(req),
      paperId = id(req);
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
      const p = await paper(tx, paperId, owner, true);
      if (p.revision !== input.revision)
        throw new AppError(409, '试卷已更新，请刷新后排序');
      const pages = await tx.paperPage.findMany({
        where: { paperId },
        select: { id: true },
      });
      if (
        new Set(input.pageIds).size !== pages.length ||
        pages.length !== input.pageIds.length ||
        pages.some((p) => !input.pageIds.includes(p.id))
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
  app.patch('/api/papers/:id/pages/:pageId', async (req) => {
    const owner = await parent(req),
      paperId = id(req),
      pageId = id(req, 'pageId');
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
      await paper(tx, paperId, owner, true);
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
  app.delete('/api/papers/:id/pages/:pageId', async (req) => {
    const owner = await parent(req),
      paperId = id(req),
      pageId = id(req, 'pageId');
    const input = parse(
      z.object({ revision: z.number().int().nonnegative() }).strict(),
      req.body,
    );
    let files: string[] = [];
    await db.$transaction(async (tx) => {
      await paper(tx, paperId, owner, true);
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
  app.post('/api/papers/:id/questions/manual', async (req) => {
    const owner = await parent(req),
      paperId = id(req),
      input = parse(manualQuestionSchema, req.body);
    return db.$transaction(async (tx) => {
      await paper(tx, paperId, owner, true);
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
  app.patch('/api/questions/:id', async (req) => {
    const owner = await parent(req),
      qid = id(req),
      input = parse(questionReviewSchema, req.body);
    return db.$transaction(async (tx) => {
      const initial = await tx.question.findFirst({
        where: { id: qid, paperIdRef: { childIdRef: { parentId: owner } } },
      });
      if (!initial) throw new AppError(404, '题目不存在');
      await paper(tx, initial.paperId, owner, true);
      const q = await tx.question.findUniqueOrThrow({ where: { id: qid } });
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
      await tx.$queryRaw`SELECT set_config('app.parent_id',${owner},true)`;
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
          confirmedBy: confirmed ? owner : null,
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
          actorUserId: owner,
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
  app.post('/api/papers/:id/complete-review', async (req) => {
    const owner = await parent(req),
      paperId = id(req);
    return db.$transaction(async (tx) => {
      await paper(tx, paperId, owner, true);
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
  app.get('/api/mistakes', async (req) => {
    const owner = await parent(req);
    const q = parse(
      z.object({
        childId: z.uuid().optional(),
        search: z.string().max(100).default(''),
        reason: z.string().max(30).optional(),
        state: z
          .enum(['learning', 'reviewing', 'mastered', 'paused'])
          .optional(),
        page: z.coerce.number().int().min(1).default(1),
      }),
      req.query,
    );
    const where: Prisma.MistakeWhereInput = {
      masteryState: q.state,
      errorReasons: q.reason ? { has: q.reason } : undefined,
      questionIdRef: {
        paperIdRef: { childId: q.childId, childIdRef: { parentId: owner } },
        stemText: q.search
          ? { contains: q.search, mode: 'insensitive' }
          : undefined,
      },
    };
    const [total, items] = await db.$transaction([
      db.mistake.count({ where }),
      db.mistake.findMany({
        where,
        skip: (q.page - 1) * 20,
        take: 20,
        orderBy: { confirmedAt: 'desc' },
        include: {
          questionIdRef: {
            select: {
              id: true,
              paperId: true,
              pageId: true,
              questionNo: true,
              stemText: true,
              printableStatus: true,
              paperIdRef: { select: { title: true, childId: true } },
            },
          },
        },
      }),
    ]);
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
        errorReasons: m.errorReasons,
        masteryState: m.masteryState,
        confirmedAt: m.confirmedAt,
        imageUrl: `/api/questions/${m.questionId}/image`,
        printableStatus: m.questionIdRef.printableStatus,
      })),
    };
  });
}
