import type { FastifyInstance } from 'fastify';
import type { Prisma, PrismaClient } from '@prisma/client';
import { z } from 'zod';
import {
  clampPortalGrade,
  createEmptyPortalState,
  isSafeKey,
  mergePortalStates,
  normalizePortalCloudState,
  portalCloudStateSchema,
  setSafeOwnProperty,
  type PortalCloudState,
  type PortalCurriculumMistakeEntry,
  type PortalLevelCompletion,
  type PortalReciteProgress,
} from '../portal/merge.js';
import {
  id,
  parse,
  requireAuth,
  requireChildAccess,
  type AuthResolver,
} from './context.js';
import { AppError } from './errors.js';

const putPortalStateBodySchema = z
  .object({
    baseRevision: z.number().int().min(0),
    state: portalCloudStateSchema,
  })
  .strict();

const mergePortalStateBodySchema = z
  .object({
    state: portalCloudStateSchema,
  })
  .strict();

type PortalStateRow = {
  currentGrade: number;
  totalStars: number;
  teacherRoundsCompleted: number;
  completedLevels: Prisma.JsonValue;
  chineseState: Prisma.JsonValue;
  dailyPlayDates: string[];
  preferences: Prisma.JsonValue;
  revision: number;
  updatedAt: Date;
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

function rowToPortalCloudState(
  row: PortalStateRow,
  fallbackGrade: number,
): PortalCloudState {
  const empty = createEmptyPortalState(fallbackGrade);

  const rawLevels = isPlainObject(row.completedLevels)
    ? row.completedLevels
    : {};
  const completedLevels: Record<string, PortalLevelCompletion> = {};
  for (const [levelId, val] of Object.entries(rawLevels)) {
    if (!isSafeKey(levelId) || !isPlainObject(val)) continue;
    if (
      typeof val.completedAt === 'string' &&
      typeof val.attempts === 'number' &&
      Number.isFinite(val.attempts) &&
      typeof val.starsEarned === 'number' &&
      Number.isFinite(val.starsEarned)
    ) {
      setSafeOwnProperty(completedLevels, levelId, {
        completedAt: val.completedAt,
        attempts: Math.max(0, Math.trunc(val.attempts)),
        starsEarned: Math.max(0, Math.trunc(val.starsEarned)),
      });
    }
  }

  const rawChinese = isPlainObject(row.chineseState) ? row.chineseState : {};
  const rawNotes = isPlainObject(rawChinese.storyNotes)
    ? rawChinese.storyNotes
    : {};
  const storyNotes: Record<string, string> = {};
  for (const [storyId, note] of Object.entries(rawNotes)) {
    if (!isSafeKey(storyId)) continue;
    if (typeof note === 'string' && note.trim()) {
      setSafeOwnProperty(storyNotes, storyId, note.trim());
    }
  }

  const rawImitations = isPlainObject(rawChinese.sentenceImitations)
    ? rawChinese.sentenceImitations
    : {};
  const sentenceImitations: Record<string, string> = {};
  for (const [title, text] of Object.entries(rawImitations)) {
    if (!isSafeKey(title)) continue;
    if (typeof text === 'string' && text.trim()) {
      setSafeOwnProperty(sentenceImitations, title, text.trim().slice(0, 400));
    }
  }

  const rawRecite = isPlainObject(rawChinese.reciteProgress)
    ? rawChinese.reciteProgress
    : {};
  const reciteProgress: Record<string, PortalReciteProgress> = {};
  for (const [storyId, val] of Object.entries(rawRecite)) {
    if (!isSafeKey(storyId) || !isPlainObject(val)) continue;
    const total =
      typeof val.total === 'number' && Number.isFinite(val.total)
        ? Math.min(200, Math.max(1, Math.trunc(val.total)))
        : 0;
    if (total <= 0 || !Array.isArray(val.mastered)) continue;
    const mastered = val.mastered
      .filter((item): item is number => typeof item === 'number' && Number.isFinite(item))
      .map((item) => Math.trunc(item))
      .filter((item) => item >= 0 && item < total);
    const rewarded = val.rewarded === true;
    if (mastered.length === 0 && !rewarded) continue;
    const updatedAt =
      typeof val.updatedAt === 'string' && val.updatedAt.trim()
        ? val.updatedAt.trim().slice(0, 40)
        : undefined;
    setSafeOwnProperty(reciteProgress, storyId, {
      mastered,
      total,
      ...(updatedAt ? { updatedAt } : {}),
      ...(rewarded ? { rewarded: true } : {}),
    });
  }

  const rawDictation = isPlainObject(rawChinese.dictationWrongWords)
    ? rawChinese.dictationWrongWords
    : {};
  const dictationWrongWords: Record<string, string[]> = {};
  let dictationStoryCount = 0;
  for (const [storyId, val] of Object.entries(rawDictation)) {
    if (dictationStoryCount >= 40) break;
    if (!isSafeKey(storyId) || !Array.isArray(val)) continue;
    const seen = new Set<string>();
    const words: string[] = [];
    for (const item of val) {
      if (words.length >= 20) break;
      if (typeof item !== 'string') continue;
      const cleaned = item.trim().slice(0, 24);
      if (!cleaned || seen.has(cleaned)) continue;
      seen.add(cleaned);
      words.push(cleaned);
    }
    if (words.length > 0) {
      setSafeOwnProperty(dictationWrongWords, storyId, words);
      dictationStoryCount += 1;
    }
  }

  const rawPrefs = isPlainObject(row.preferences) ? row.preferences : {};

  // 零 Prisma 迁移方案：curriculumMistakes 持久化在 preferences JSONB 内部槽位 `_curriculumMistakes`
  const rawMistakes = isPlainObject(rawPrefs._curriculumMistakes)
    ? rawPrefs._curriculumMistakes
    : isPlainObject(rawPrefs.curriculumMistakes)
      ? rawPrefs.curriculumMistakes
      : {};
  const curriculumMistakes: Record<string, PortalCurriculumMistakeEntry> = {};
  let mistakeCount = 0;
  for (const [levelId, val] of Object.entries(rawMistakes)) {
    if (mistakeCount >= 120) break;
    if (!isSafeKey(levelId) || !isPlainObject(val)) continue;
    if (
      typeof val.count === 'number' &&
      Number.isFinite(val.count) &&
      val.count >= 1 &&
      typeof val.lastWrongAt === 'number' &&
      Number.isFinite(val.lastWrongAt) &&
      val.lastWrongAt >= 0
    ) {
      setSafeOwnProperty(curriculumMistakes, levelId, {
        count: Math.min(10_000, Math.max(1, Math.trunc(val.count))),
        lastWrongAt: Math.min(
          10_000_000_000_000,
          Math.max(0, Math.trunc(val.lastWrongAt)),
        ),
        mastered: val.mastered === true,
      });
      mistakeCount += 1;
    }
  }

  return normalizePortalCloudState({
    currentGrade: clampPortalGrade(row.currentGrade ?? empty.currentGrade),
    totalStars: Math.max(0, Math.trunc(row.totalStars)),
    teacherRoundsCompleted: Math.max(0, Math.trunc(row.teacherRoundsCompleted)),
    completedLevels,
    ...(Object.keys(curriculumMistakes).length > 0
      ? { curriculumMistakes }
      : {}),
    chinese: {
      completedStoryIds: toStringArray(rawChinese.completedStoryIds),
      storyNotes,
      favoriteSentences: toStringArray(rawChinese.favoriteSentences),
      readingDates: toStringArray(rawChinese.readingDates),
      ...(Object.keys(sentenceImitations).length > 0
        ? { sentenceImitations }
        : {}),
      ...(Object.keys(reciteProgress).length > 0 ? { reciteProgress } : {}),
      ...(Object.keys(dictationWrongWords).length > 0
        ? { dictationWrongWords }
        : {}),
    },
    dailyPlayDates: toStringArray(row.dailyPlayDates),
    preferences: {
      soundEnabled: rawPrefs.soundEnabled !== false,
      eyeCareMode: rawPrefs.eyeCareMode === true,
    },
  });
}

function toPrismaData(state: PortalCloudState, revision: number, now: Date) {
  const persistedPreferences = {
    soundEnabled: state.preferences.soundEnabled,
    eyeCareMode: state.preferences.eyeCareMode,
    ...(state.curriculumMistakes &&
    Object.keys(state.curriculumMistakes).length > 0
      ? { _curriculumMistakes: state.curriculumMistakes }
      : {}),
  };
  return {
    currentGrade: state.currentGrade,
    totalStars: state.totalStars,
    teacherRoundsCompleted: state.teacherRoundsCompleted,
    completedLevels: state.completedLevels as unknown as Prisma.InputJsonValue,
    chineseState: state.chinese as unknown as Prisma.InputJsonValue,
    dailyPlayDates: state.dailyPlayDates,
    preferences: persistedPreferences as unknown as Prisma.InputJsonValue,
    revision,
    updatedAt: now,
  };
}

async function computeUnifiedChildStars(
  db: PrismaClient,
  childId: string,
  familyId: string,
  fallbackGrade: number,
) {
  const [portalRow, englishTaskCount, englishGameDates, mathReviewCorrectCount] =
    await Promise.all([
      db.portalState.findUnique({ where: { childId } }),
      db.englishCompletion.count({ where: { familyId, childId } }),
      db.englishGameCompletion.findMany({
        where: { familyId, childId },
        distinct: ['date'],
        select: { date: true },
      }),
      db.reviewEvent.count({
        where: {
          outcome: 'independent_correct',
          mistakeIdRef: {
            questionIdRef: {
              paperIdRef: {
                childId,
                childIdRef: { familyId },
              },
            },
          },
        },
      }),
    ]);

  let math = 0;
  let chinese = 0;
  if (portalRow) {
    const parsed = rowToPortalCloudState(portalRow, fallbackGrade);
    const levelStars = Object.values(parsed.completedLevels).reduce(
      (sum, rec) => sum + rec.starsEarned,
      0,
    );
    const rawMath = levelStars + parsed.teacherRoundsCompleted * 3;
    const portalTotal = Math.max(0, Math.trunc(parsed.totalStars));
    math = Math.min(portalTotal, rawMath);
    chinese = Math.max(0, portalTotal - math);
  }

  const english = englishTaskCount * 10 + englishGameDates.length * 10;
  const mathReview = mathReviewCorrectCount * 5;
  const total = math + chinese + english + mathReview;

  return {
    childId,
    total,
    bySubject: {
      math,
      chinese,
      english,
      mathReview,
    },
  };
}

/**
 * Register main portal cloud sync routes (`/api/portal/children/:childId/{state,merge,stars}`).
 */
export async function registerPortalRoutes(
  app: FastifyInstance,
  db: PrismaClient,
  auth: AuthResolver,
) {
  app.get('/api/portal/stars', async (req) => {
    const ctx = await requireAuth(req, auth);
    const q = parse(z.object({ childId: z.uuid() }), req.query);
    const access = await requireChildAccess(db, ctx.user.id, q.childId);
    return computeUnifiedChildStars(
      db,
      access.child.id,
      access.child.familyId,
      access.child.grade,
    );
  });

  app.get('/api/portal/children/:childId/stars', async (req) => {
    const ctx = await requireAuth(req, auth);
    const childId = id(req, 'childId');
    const access = await requireChildAccess(db, ctx.user.id, childId);
    return computeUnifiedChildStars(
      db,
      access.child.id,
      access.child.familyId,
      access.child.grade,
    );
  });

  app.get('/api/portal/children/:childId/state', async (req) => {
    const ctx = await requireAuth(req, auth);
    const childId = id(req, 'childId');
    const access = await requireChildAccess(db, ctx.user.id, childId);

    const existing = await db.portalState.findUnique({
      where: { childId },
    });
    if (!existing) {
      return {
        state: createEmptyPortalState(access.child.grade),
        revision: 0,
        updatedAt: null,
      };
    }

    return {
      state: rowToPortalCloudState(existing, access.child.grade),
      revision: existing.revision,
      updatedAt: existing.updatedAt.toISOString(),
    };
  });

  app.put('/api/portal/children/:childId/state', async (req, reply) => {
    const ctx = await requireAuth(req, auth);
    const childId = id(req, 'childId');
    await requireChildAccess(db, ctx.user.id, childId);
    const input = parse(putPortalStateBodySchema, req.body);
    const nextState = normalizePortalCloudState(input.state);

    const outcome = await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM children WHERE id = ${childId}::uuid FOR UPDATE`;
      const liveChild = await tx.child.findUnique({
        where: { id: childId },
        select: { id: true, grade: true },
      });
      if (!liveChild) {
        throw new AppError(404, '孩子档案不存在');
      }

      const existing = await tx.portalState.findUnique({
        where: { childId },
      });
      const currentRevision = existing?.revision ?? 0;

      if (currentRevision !== input.baseRevision) {
        const currentState = existing
          ? rowToPortalCloudState(existing, liveChild.grade)
          : createEmptyPortalState(liveChild.grade);
        return {
          conflict: true as const,
          state: currentState,
          revision: currentRevision,
        };
      }

      const nextRevision = currentRevision + 1;
      const now = new Date();
      const payload = toPrismaData(nextState, nextRevision, now);
      const saved = await tx.portalState.upsert({
        where: { childId },
        create: { childId, ...payload },
        update: payload,
      });

      return {
        conflict: false as const,
        state: rowToPortalCloudState(saved, liveChild.grade),
        revision: saved.revision,
        updatedAt: saved.updatedAt.toISOString(),
      };
    });

    if (outcome.conflict) {
      return reply.code(409).send({
        message: '云端进度已更新，请合并后重试',
        state: outcome.state,
        revision: outcome.revision,
      });
    }

    return {
      state: outcome.state,
      revision: outcome.revision,
      updatedAt: outcome.updatedAt,
    };
  });

  app.post('/api/portal/children/:childId/merge', async (req) => {
    const ctx = await requireAuth(req, auth);
    const childId = id(req, 'childId');
    await requireChildAccess(db, ctx.user.id, childId);
    const input = parse(mergePortalStateBodySchema, req.body);

    return db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM children WHERE id = ${childId}::uuid FOR UPDATE`;
      const liveChild = await tx.child.findUnique({
        where: { id: childId },
        select: { id: true, grade: true },
      });
      if (!liveChild) {
        throw new AppError(404, '孩子档案不存在');
      }

      const existing = await tx.portalState.findUnique({
        where: { childId },
      });
      const currentRevision = existing?.revision ?? 0;
      const cloudState = existing
        ? rowToPortalCloudState(existing, liveChild.grade)
        : createEmptyPortalState(liveChild.grade);

      const merged = mergePortalStates(cloudState, input.state);
      const nextRevision = currentRevision + 1;
      const now = new Date();
      const payload = toPrismaData(merged, nextRevision, now);

      const saved = await tx.portalState.upsert({
        where: { childId },
        create: { childId, ...payload },
        update: payload,
      });

      return {
        state: merged,
        revision: saved.revision,
        updatedAt: saved.updatedAt.toISOString(),
      };
    });
  });
}
