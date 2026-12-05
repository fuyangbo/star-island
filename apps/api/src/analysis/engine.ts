import type { PrismaClient, Prisma } from '@prisma/client';
import { compute } from '../storage/heavy.js';
import { AiConfigs } from './config.js';
import {
  HttpVision,
  type VisionProvider,
  type Extraction,
} from './provider.js';
import { ImageStorage } from '../storage/images.js';
import { bboxSchema } from '@math/shared';
import { lockPaper } from '../modules/context.js';
type Checkpoint = {
  pages: Record<string, Extraction>;
  signatures: Record<string, string>;
  inflight?: string;
  inputTokens: number;
  outputTokens: number;
};
function checkpoint(value: unknown): Checkpoint {
  const v = value as Partial<Checkpoint> | null;
  return {
    pages: v?.pages ?? {},
    signatures: v?.signatures ?? {},
    inputTokens: v?.inputTokens ?? 0,
    outputTokens: v?.outputTokens ?? 0,
    ...(v?.inflight ? { inflight: v.inflight } : {}),
  };
}
export async function processRun(
  db: PrismaClient,
  root: string,
  runId: string,
  provider: VisionProvider = new HttpVision(),
) {
  const run = await db.analysisRun.findUnique({
    where: { id: runId },
    include: {
      paperIdRef: {
        include: {
          childIdRef: {
            include: {
              familyIdRef: {
                include: {
                  members: {
                    where: { role: 'owner' },
                    select: { userId: true },
                    take: 1,
                  },
                },
              },
            },
          },
          paper_pages_paper_id: { orderBy: { pageNo: 'asc' } },
        },
      },
    },
  });
  if (!run || run.state === 'completed' || run.state === 'failed') return;
  if (run.state === 'running') {
    await db.analysisRun.update({
      where: { id: runId },
      data: {
        state: 'failed',
        errorCode: 'INTERRUPTED_UNCERTAIN_CHARGE',
        finishedAt: new Date(),
      },
    });
    await db.paper.updateMany({
      where: { id: run.paperId, processingVersion: run.processingVersion },
      data: { status: 'failed', failureCode: 'INTERRUPTED_UNCERTAIN_CHARGE' },
    });
    return;
  }
  const child = run.paperIdRef.childIdRef;
  const ownerUserId = child.familyIdRef.members[0]?.userId;
  const config = await new AiConfigs(root).readForFamily(
    child.familyId,
    ownerUserId ?? child.parentId,
  );
  const cp = checkpoint(run.resultJson);
  const storage = new ImageStorage(root);
  try {
    if (!config.enabled || !config.apiKey) throw new Error('AI_NOT_CONFIGURED');
    await db.analysisRun.update({
      where: { id: runId },
      data: { state: 'running', startedAt: new Date() },
    });
    await db.paper.updateMany({
      where: { id: run.paperId, processingVersion: run.processingVersion },
      data: { status: 'processing' },
    });
    for (const page of run.paperIdRef.paper_pages_paper_id) {
      const live = await db.analysisRun.findUnique({
        where: { id: runId },
        select: { state: true },
      });
      if (live?.state !== 'running') return;
      const signature = `${page.checksumSha256}:${page.rotation}:${page.revision}`;
      if (cp.signatures[page.id] !== signature) delete cp.pages[page.id];
      cp.signatures[page.id] = signature;
      if (cp.pages[page.id]) continue;
      if (!page.processingFilePath) throw new Error('PAGE_MISSING');
      const image = await storage.exclusive(async () => {
        const path = await storage.file(page.processingFilePath!);
        const masks = Array.isArray(page.redactionMask)
          ? page.redactionMask.map((v) => bboxSchema.parse(v))
          : [];
        const result = await compute<{ base64: string }>({
          op: 'ai',
          path,
          rotation: page.rotation,
          masks,
        });
        return Buffer.from(result.base64, 'base64');
      });
      cp.inflight = page.id;
      await db.analysisRun.update({
        where: { id: runId },
        data: { resultJson: cp as unknown as Prisma.InputJsonValue },
      });
      const result = await provider.analyzePage(
        image,
        run.paperIdRef.correctionMode,
        config,
        runId + '-' + page.id,
      );
      cp.pages[page.id] = result.result;
      delete cp.inflight;
      cp.inputTokens += result.inputTokens;
      cp.outputTokens += result.outputTokens;
      await db.analysisRun.updateMany({
        where: { id: runId, state: 'running' },
        data: {
          resultJson: cp as unknown as Prisma.InputJsonValue,
          inputTokens: cp.inputTokens,
          outputTokens: cp.outputTokens,
        },
      });
    }
    if (Object.values(cp.pages).every((page) => page.questions.length === 0)) {
      // Empty checkpoints must be sent again on retry, rather than reused forever.
      cp.pages = {};
      cp.signatures = {};
      await db.analysisRun.update({
        where: { id: runId },
        data: { resultJson: cp as unknown as Prisma.InputJsonValue },
      });
      throw new Error('NO_QUESTIONS_DETECTED');
    }
    await db.$transaction(async (tx) => {
      await lockPaper(tx, run.paperId);
      const live = await tx.analysisRun.findUnique({ where: { id: runId } });
      const p = await tx.paper.findUnique({ where: { id: run.paperId } });
      if (
        live?.state !== 'running' ||
        !p ||
        p.processingVersion !== run.processingVersion
      )
        return;
      const existing = await tx.question.findMany({
        where: { paperId: run.paperId },
        select: { pageId: true, boundingBox: true },
      });
      for (const page of run.paperIdRef.paper_pages_paper_id) {
        const qs = cp.pages[page.id]?.questions ?? [];
        for (let i = 0; i < qs.length; i++) {
          const q = qs[i]!;
          const b = q.bbox;
          const overlaps = existing.some((e) => {
            if (e.pageId !== page.id) return false;
            const a = e.boundingBox as {
              x1: number;
              y1: number;
              x2: number;
              y2: number;
            };
            const intersection =
              Math.max(0, Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1)) *
              Math.max(0, Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1));
            const area = Math.min(
              (a.x2 - a.x1) * (a.y2 - a.y1),
              (b.x2 - b.x1) * (b.y2 - b.y1),
            );
            return intersection / area > 0.45;
          });
          if (overlaps) continue;
          await tx.question.upsert({
            where: {
              paperId_questionKey: {
                paperId: run.paperId,
                questionKey: `ai-${page.id}-${i}`,
              },
            },
            create: {
              paperId: run.paperId,
              pageId: page.id,
              questionKey: `ai-${page.id}-${i}`,
              questionNo: q.questionNo,
              boundingBox: q.bbox,
              markBoundingBox: q.teacherMarkBbox ?? undefined,
              stemText: q.stemText,
              studentAnswerText: q.studentAnswer,
              teacherMark: q.teacherMark,
              aiJudgment: q.aiJudgment,
              judgmentSource: q.source,
              uncertaintyReasons: q.uncertaintyReasons,
              knowledgePoints: q.knowledgePoints,
              aiExplanation: q.shortExplanation,
              reviewDecision: 'pending',
            },
            update: {},
          });
          existing.push({ pageId: page.id, boundingBox: b });
        }
      }
      await tx.analysisRun.update({
        where: { id: runId },
        data: { state: 'completed', finishedAt: new Date() },
      });
      await tx.paper.update({
        where: { id: run.paperId },
        data: {
          status: 'needs_review',
          failureCode: null,
          revision: { increment: 1 },
          updatedAt: new Date(),
        },
      });
    });
  } catch (e) {
    const code =
      e instanceof Error && /^PROVIDER_HTTP_\d{3}$/.test(e.message)
        ? e.message
        : e instanceof Error &&
            ['AI_NOT_CONFIGURED', 'NO_QUESTIONS_DETECTED'].includes(e.message)
          ? e.message
          : 'ANALYSIS_FAILED';
    await db.analysisRun.updateMany({
      where: { id: runId, state: { in: ['queued', 'running'] } },
      data: { state: 'failed', errorCode: code, finishedAt: new Date() },
    });
    await db.paper.updateMany({
      where: {
        id: run.paperId,
        processingVersion: run.processingVersion,
        status: { in: ['queued', 'processing'] },
      },
      data: { status: 'failed', failureCode: code },
    });
  }
}
