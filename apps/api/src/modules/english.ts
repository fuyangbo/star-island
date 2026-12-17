import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { Prisma, PrismaClient } from '@prisma/client';
import type { UnifiedChild } from '@math/shared';
import { z } from 'zod';
import { resolveSafeAssetPath, sendAudio } from '../english/audio-stream.js';
import { chapters, isChapter, textbook, units } from '../english/curriculum.js';
import { isOriginalReader, originalReaders } from '../english/readers.js';
import {
  gameAnswers,
  gameBooks,
  gameIds,
  gameInfo,
  type GameId,
} from '../english/games.js';
import {
  REVIEW_INTERVAL_DAYS,
  buildQuiz,
  hasQuizForChapter,
  publicQuestionView,
  questionKey,
  quizView,
  validChoices,
  type QuizQuestion,
} from '../english/quiz.js';
import { textbookTrackNumbers } from '../english/textbook.js';
import {
  DAY_MS,
  beijingDayStartAfter,
  isValidHistoryDate,
  todayBeijing,
} from '../english/time.js';
import {
  id,
  requireAuth,
  requireChildAccess,
  type AuthResolver,
  type DbClient,
} from './context.js';
import { AppError } from './errors.js';

export type EnglishAssetsConfig = {
  textbookPath: string;
  textbookAudioPath: string;
};

const kinds = ['listen', 'read', 'speak', 'words'] as const;
type Kind = (typeof kinds)[number];

const VOCAB_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export interface EnglishVocabItem {
  id: string;
  en: string;
  zh: string;
  audio?: string;
  source?: string;
  mastered?: boolean;
  addedAt: string;
  reviewStage?: number;
  nextReviewDate?: string;
  lastReviewedAt?: string;
}

export const englishVocabItemSchema = z.object({
  id: z.string().trim().min(1).max(80).optional(),
  en: z.string().trim().min(1).max(140),
  zh: z.string().trim().min(1).max(140),
  audio: z.string().trim().max(180).optional(),
  source: z.string().trim().max(80).optional(),
  mastered: z.boolean().optional(),
  addedAt: z.string().trim().max(32).optional(),
  reviewStage: z.number().int().min(0).max(5).optional(),
  nextReviewDate: z.string().trim().regex(VOCAB_DATE_PATTERN).optional(),
  lastReviewedAt: z.string().trim().max(32).optional(),
});

interface EnglishProfile {
  grade: number;
  schoolTextbook: string;
  readingSeries: string;
  readingLevel: string;
  schoolLesson?: string;
  vocabBox?: EnglishVocabItem[];
}

interface EnglishTask {
  id: Kind;
  title: string;
  minutes: number;
  points: number;
}

const defaultProfile: EnglishProfile = {
  grade: 4,
  schoolTextbook: '',
  readingSeries: '牛津阅读树',
  readingLevel: '',
};

const defaultTasks: EnglishTask[] = [
  { id: 'listen', title: '听故事', minutes: 5, points: 10 },
  { id: 'read', title: '阅读', minutes: 8, points: 10 },
  { id: 'speak', title: '口语复述', minutes: 5, points: 10 },
  { id: 'words', title: '表达积累', minutes: 2, points: 10 },
];

const MAX_MERGED_EXPRESSIONS_LEN = 2000;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function mergeDailyExpressions(
  existing: string,
  incoming: string,
  maxLen = MAX_MERGED_EXPRESSIONS_LEN,
): string {
  const prev = existing.trim();
  const next = incoming.trim();
  if (!prev || prev === next) {
    return (next || prev).slice(0, maxLen);
  }
  const seen = new Set<string>();
  const mergedLines: string[] = [];
  for (const raw of [...prev.split(/\r?\n/), ...next.split(/\r?\n/)]) {
    const line = raw.trim();
    if (!line || seen.has(line)) continue;
    seen.add(line);
    mergedLines.push(line);
  }
  const combined = mergedLines.join('\n');
  if (combined.length <= maxLen) return combined;

  const fitted: string[] = [];
  let currentLen = 0;
  for (const line of mergedLines) {
    const addedLen = fitted.length === 0 ? line.length : line.length + 1;
    if (currentLen + addedLen > maxLen) break;
    fitted.push(line);
    currentLen += addedLen;
  }
  return fitted.length > 0 ? fitted.join('\n') : combined.slice(0, maxLen);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function requireObjectBody(req: FastifyRequest): Record<string, unknown> {
  if (!isPlainObject(req.body)) {
    throw new AppError(400, '请提交正确的数据。');
  }
  return req.body;
}

function requireText(value: unknown, label: string, min = 1, max = 80): string {
  if (
    typeof value !== 'string' ||
    value.trim().length < min ||
    value.trim().length > max
  ) {
    throw new AppError(400, `${label}请填写 ${min}–${max} 个字符。`);
  }
  return value.trim();
}

function normalizeVocabBox(raw: unknown): EnglishVocabItem[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: EnglishVocabItem[] = [];
  for (const item of raw) {
    if (!isPlainObject(item)) continue;
    const en = typeof item.en === 'string' ? item.en.trim().slice(0, 140) : '';
    const zh = typeof item.zh === 'string' ? item.zh.trim().slice(0, 140) : '';
    if (!en || !zh) continue;
    const key = en.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const idVal =
      typeof item.id === 'string' && item.id.trim()
        ? item.id.trim().slice(0, 80)
        : `vb-${key.replace(/[^a-z0-9]+/g, '-').slice(0, 48)}`;
    const audio =
      typeof item.audio === 'string' && item.audio.trim().startsWith('/')
        ? item.audio.trim().slice(0, 180)
        : undefined;
    const source =
      typeof item.source === 'string' && item.source.trim()
        ? item.source.trim().slice(0, 80)
        : undefined;
    const addedAt =
      typeof item.addedAt === 'string' && item.addedAt.trim()
        ? item.addedAt.trim().slice(0, 32)
        : todayBeijing();
    const reviewStage =
      typeof item.reviewStage === 'number' &&
      Number.isInteger(item.reviewStage) &&
      item.reviewStage >= 0 &&
      item.reviewStage <= 5
        ? item.reviewStage
        : undefined;
    const nextReviewDate =
      typeof item.nextReviewDate === 'string' &&
      VOCAB_DATE_PATTERN.test(item.nextReviewDate.trim())
        ? item.nextReviewDate.trim()
        : undefined;
    const lastReviewedAt =
      typeof item.lastReviewedAt === 'string' && item.lastReviewedAt.trim()
        ? item.lastReviewedAt.trim().slice(0, 32)
        : undefined;
    out.push({
      id: idVal,
      en,
      zh,
      ...(audio ? { audio } : {}),
      ...(source ? { source } : {}),
      mastered: Boolean(item.mastered),
      addedAt,
      ...(reviewStage !== undefined ? { reviewStage } : {}),
      ...(nextReviewDate ? { nextReviewDate } : {}),
      ...(lastReviewedAt ? { lastReviewedAt } : {}),
    });
    if (out.length >= 150) break;
  }
  return out;
}

function normalizeProfile(raw: unknown, childGrade: number): EnglishProfile {
  const source = isPlainObject(raw) ? raw : {};
  const fallbackGrade =
    Number.isInteger(childGrade) && childGrade >= 1 && childGrade <= 6
      ? childGrade
      : defaultProfile.grade;
  const rawGrade = source.grade;
  const grade =
    typeof rawGrade === 'number' &&
    Number.isInteger(rawGrade) &&
    rawGrade >= 1 &&
    rawGrade <= 6
      ? rawGrade
      : fallbackGrade;
  const vocabBox = normalizeVocabBox(source.vocabBox);

  return {
    schoolLesson:
      typeof source.schoolLesson === 'string' && isChapter(source.schoolLesson)
        ? source.schoolLesson
        : '',
    grade,
    schoolTextbook:
      typeof source.schoolTextbook === 'string'
        ? source.schoolTextbook
        : defaultProfile.schoolTextbook,
    readingSeries:
      typeof source.readingSeries === 'string'
        ? source.readingSeries
        : defaultProfile.readingSeries,
    readingLevel:
      typeof source.readingLevel === 'string'
        ? source.readingLevel
        : defaultProfile.readingLevel,
    ...(vocabBox.length > 0 ? { vocabBox } : {}),
  };
}

function normalizeTasks(raw: unknown): EnglishTask[] {
  const list = Array.isArray(raw) ? raw : [];
  return defaultTasks.map((task) => {
    const match = list.find(
      (entry) => isPlainObject(entry) && entry.id === task.id,
    ) as Record<string, unknown> | undefined;
    const minutes =
      match &&
      typeof match.minutes === 'number' &&
      Number.isInteger(match.minutes) &&
      match.minutes >= 1 &&
      match.minutes <= 60
        ? match.minutes
        : task.minutes;
    return { ...task, minutes };
  });
}

function validateProfile(value: unknown): EnglishProfile {
  if (!isPlainObject(value)) {
    throw new AppError(400, '请选择小学 1–6 年级。');
  }
  const grade = value.grade;
  if (
    typeof grade !== 'number' ||
    !Number.isInteger(grade) ||
    grade < 1 ||
    grade > 6
  ) {
    throw new AppError(400, '请选择小学 1–6 年级。');
  }
  for (const key of [
    'schoolTextbook',
    'readingSeries',
    'readingLevel',
  ] as const) {
    const field = value[key];
    const maxLen = key === 'readingLevel' ? 40 : 80;
    if (typeof field !== 'string' || field.length > maxLen) {
      throw new AppError(400, '教材或阅读级别格式不正确。');
    }
  }
  if (
    value.schoolLesson !== undefined &&
    value.schoolLesson !== '' &&
    !isChapter(value.schoolLesson)
  ) {
    throw new AppError(400, '请选择有效的教材章节。');
  }
  return {
    schoolLesson:
      typeof value.schoolLesson === 'string' ? value.schoolLesson : '',
    grade,
    schoolTextbook: value.schoolTextbook as string,
    readingSeries: value.readingSeries as string,
    readingLevel: value.readingLevel as string,
  };
}

function validateTasks(value: unknown): EnglishTask[] {
  if (!Array.isArray(value) || value.length !== 4) {
    throw new AppError(400, '需要四项学习任务。');
  }
  return defaultTasks.map((task) => {
    const matches = value.filter(
      (entry): entry is Record<string, unknown> =>
        isPlainObject(entry) && entry.id === task.id,
    );
    const match = matches[0];
    if (
      matches.length !== 1 ||
      !match ||
      typeof match.minutes !== 'number' ||
      !Number.isInteger(match.minutes) ||
      match.minutes < 1 ||
      match.minutes > 60
    ) {
      throw new AppError(400, '每项学习时长需为 1–60 分钟。');
    }
    return { ...task, minutes: match.minutes };
  });
}

async function loadEnglishState(db: DbClient, child: UnifiedChild) {
  const [completions, gameRows, lessonRows] = await Promise.all([
    db.englishCompletion.findMany({
      where: { familyId: child.familyId, childId: child.id },
      orderBy: [{ date: 'asc' }, { kind: 'asc' }],
      select: { date: true, kind: true, expressions: true },
    }),
    db.englishGameCompletion.findMany({
      where: { familyId: child.familyId, childId: child.id },
      orderBy: [{ date: 'asc' }, { gameId: 'asc' }],
      select: { date: true, gameId: true },
    }),
    db.englishLessonCompletion.findMany({
      where: { familyId: child.familyId, childId: child.id },
      orderBy: [{ date: 'asc' }, { lessonId: 'asc' }, { kind: 'asc' }],
      select: { date: true, lessonId: true, kind: true },
    }),
  ]);

  const days = new Map<
    string,
    { date: string; completed: Kind[]; expressions: string }
  >();
  for (const row of completions) {
    const day = days.get(row.date) ?? {
      date: row.date,
      completed: [],
      expressions: '',
    };
    const kind = row.kind as Kind;
    day.completed.push(kind);
    if (kind === 'words') day.expressions = row.expressions;
    days.set(row.date, day);
  }

  const gameDays = new Map<string, { date: string; games: string[] }>();
  for (const row of gameRows) {
    const day = gameDays.get(row.date) ?? { date: row.date, games: [] };
    day.games.push(row.gameId);
    gameDays.set(row.date, day);
  }

  const lessonDays = new Map<
    string,
    { date: string; lessonId: string; completed: Kind[] }
  >();
  for (const row of lessonRows) {
    const key = `${row.date}:${row.lessonId}`;
    const day = lessonDays.get(key) ?? {
      date: row.date,
      lessonId: row.lessonId,
      completed: [],
    };
    day.completed.push(row.kind as Kind);
    lessonDays.set(key, day);
  }

  return {
    lessonRecords: [...lessonDays.values()],
    gameRecords: [...gameDays.values()],
    child: {
      id: child.id,
      familyId: child.familyId,
      name: child.nickname,
      nickname: child.nickname,
    },
    profile: normalizeProfile(child.englishProfile, child.grade),
    tasks: normalizeTasks(child.englishTasks),
    records: [...days.values()],
    totalStars: completions.length * 10 + gameDays.size * 10,
    serverDate: todayBeijing(),
  };
}

async function loadLearningOverview(
  db: DbClient,
  childId: string,
  familyId: string,
  nowMs = Date.now(),
) {
  const weekStartDate = new Date(nowMs - 7 * DAY_MS);
  const monthStartDate = new Date(nowMs - 30 * DAY_MS);
  const monthStartKey = todayBeijing(monthStartDate);

  const [
    attempts,
    reviewRows,
    learnedRows,
    taskCount,
    reviewCount,
    recentCompletions,
  ] = await Promise.all([
    db.englishQuizAttempt.findMany({
      where: { childId, familyId, submittedAt: { not: null } },
      orderBy: [{ submittedAt: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        lessonId: true,
        submittedAt: true,
        score: true,
        questions: true,
        choices: true,
      },
    }),
    db.englishQuestionReview.findMany({
      where: { childId, familyId },
      select: {
        questionKey: true,
        sourceAttempt: true,
        stage: true,
        dueAt: true,
        reviewedAt: true,
        version: true,
      },
    }),
    db.englishLessonCompletion.findMany({
      where: { childId, familyId },
      distinct: ['lessonId', 'kind'],
      select: { lessonId: true, kind: true },
    }),
    db.englishCompletion.count({
      where: { childId, familyId, createdAt: { gte: weekStartDate } },
    }),
    db.englishQuestionReview.count({
      where: { childId, familyId, reviewedAt: { gte: weekStartDate } },
    }),
    db.englishCompletion.findMany({
      where: { childId, familyId, date: { gte: monthStartKey } },
      distinct: ['date'],
      select: { date: true },
    }),
  ]);

  const latest = new Map<
    string,
    {
      attemptId: string;
      lessonId: string;
      submittedAtMs: number;
      skill: QuizQuestion['skill'];
      correct: boolean;
      question: ReturnType<typeof publicQuestionView> | null;
    }
  >();
  const lessonLatest = new Map<
    string,
    { submittedAtMs: number; score: number | null }
  >();
  const lessonAttemptCounts = new Map<string, number>();
  const lessonLearned = new Map<string, string[]>();
  for (const row of learnedRows) {
    const list = lessonLearned.get(row.lessonId) ?? [];
    list.push(row.kind);
    lessonLearned.set(row.lessonId, list);
  }

  const activityDateSet = new Set<string>();
  for (const row of recentCompletions) {
    if (row.date >= monthStartKey) activityDateSet.add(row.date);
  }

  let weekQuizzes = 0;
  const recentTrend: {
    id: string;
    lessonId: string;
    score: number | null;
    date: number;
  }[] = [];

  for (const row of attempts) {
    const submittedAtMs = row.submittedAt!.getTime();
    lessonLatest.set(row.lessonId, { submittedAtMs, score: row.score });
    lessonAttemptCounts.set(
      row.lessonId,
      (lessonAttemptCounts.get(row.lessonId) ?? 0) + 1,
    );
    if (submittedAtMs >= weekStartDate.getTime()) weekQuizzes += 1;
    if (submittedAtMs >= monthStartDate.getTime()) {
      activityDateSet.add(todayBeijing(row.submittedAt!));
    }

    recentTrend.push({
      id: row.id,
      lessonId: row.lessonId,
      score: row.score,
      date: submittedAtMs,
    });
    if (recentTrend.length > 10) recentTrend.shift();

    const choices = (isPlainObject(row.choices) ? row.choices : {}) as Record<
      string,
      string
    >;
    const questions = (Array.isArray(row.questions)
      ? row.questions
      : []) as unknown as QuizQuestion[];
    for (const q of questions) {
      const correct = choices[q.id] === q.answer;
      latest.set(questionKey(row.lessonId, q), {
        attemptId: row.id,
        lessonId: row.lessonId,
        submittedAtMs,
        skill: q.skill,
        correct,
        question: correct ? null : publicQuestionView(q),
      });
    }
  }

  const states = new Map(reviewRows.map((row) => [row.questionKey, row]));
  const pending = [...latest]
    .filter(([, v]) => !v.correct && v.question !== null)
    .map(([key, v]) => {
      const saved = states.get(key);
      const valid = saved?.sourceAttempt === v.attemptId;
      const stage = valid ? saved.stage : 0;
      const dueAt = valid ? saved.dueAt.getTime() : v.submittedAtMs;
      return {
        key,
        lessonId: v.lessonId,
        sourceAttempt: v.attemptId,
        stage,
        dueAt,
        version: saved?.version ?? 0,
        question: v.question!,
      };
    })
    .filter((item) => item.stage < 4)
    .sort((a, b) => a.dueAt - b.dueAt);

  const pendingByLesson = new Map<string, number>();
  for (const item of pending) {
    pendingByLesson.set(
      item.lessonId,
      (pendingByLesson.get(item.lessonId) ?? 0) + 1,
    );
  }

  const lessons = chapters.map((chapter) => {
    const row = lessonLatest.get(chapter.id);
    const wrong = pendingByLesson.get(chapter.id) ?? 0;
    return {
      id: chapter.id,
      completed: lessonLearned.get(chapter.id) ?? [],
      title: chapter.title,
      unit: chapter.unit,
      lesson: chapter.lesson,
      testedAt: row ? row.submittedAtMs : null,
      score: row?.score ?? null,
      attempts: lessonAttemptCounts.get(chapter.id) ?? 0,
      pending: wrong,
      status: !row
        ? '待测验'
        : row.score! >= 80 && wrong === 0
          ? '测验达标'
          : '继续巩固',
    };
  });

  const skills = (['词汇听辨', '整句听辨', '课文理解'] as const).map(
    (skill) => {
      let total = 0;
      let correct = 0;
      for (const v of latest.values()) {
        if (v.skill === skill) {
          total += 1;
          if (v.correct) correct += 1;
        }
      }
      return {
        skill,
        total,
        correct,
      };
    },
  );

  const readerCompletedIds = new Set(
    learnedRows
      .filter((v) => isOriginalReader(v.lessonId))
      .map((v) => v.lessonId),
  );

  for (const review of reviewRows) {
    if (
      review.reviewedAt &&
      review.reviewedAt.getTime() >= monthStartDate.getTime()
    ) {
      activityDateSet.add(todayBeijing(review.reviewedAt));
    }
  }
  const activityDates = [...activityDateSet].sort();

  return {
    lessons,
    skills,
    pending,
    due: pending.filter((item) => item.dueAt <= nowMs).length,
    readerCompletedCount: readerCompletedIds.size,
    readerTotalCount: originalReaders.length,
    activityDates,
    week: {
      tasks: taskCount,
      quizzes: weekQuizzes,
      reviews: reviewCount,
    },
    trend: recentTrend,
    serverTime: nowMs,
  };
}

/**
 * Register all unified `/api/english/*` learning, quiz, spaced review, and 4A textbook streaming routes.
 */
export async function registerEnglishRoutes(
  app: FastifyInstance,
  db: PrismaClient,
  auth: AuthResolver,
  assets: EnglishAssetsConfig,
) {
  async function requireChild(req: FastifyRequest) {
    const ctx = await requireAuth(req, auth);
    const childId = id(req, 'childId');
    const access = await requireChildAccess(db, ctx.user.id, childId);
    return { ctx, childId, access };
  }

  app.get('/api/english/curriculum', async (req) => {
    await requireAuth(req, auth);
    return {
      textbook,
      units,
      chapters,
    };
  });

  app.get('/api/english/games', async (req) => {
    await requireAuth(req, auth);
    return {
      games: gameInfo,
      books: gameBooks,
    };
  });

  app.get('/api/english/children/:childId/state', async (req) => {
    const { access } = await requireChild(req);
    return loadEnglishState(db, access.child);
  });

  app.get('/api/english/children/:childId/overview', async (req) => {
    const { childId, access } = await requireChild(req);
    return loadLearningOverview(db, childId, access.familyId);
  });

  app.put('/api/english/children/:childId/plan', async (req) => {
    const { ctx, childId, access } = await requireChild(req);
    const input = requireObjectBody(req);
    const validatedProfile = validateProfile(input.profile);
    const tasks = validateTasks(input.tasks);

    const savedProfile = await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM children WHERE id = ${childId}::uuid FOR UPDATE`;
      const live = await tx.child.findUniqueOrThrow({
        where: { id: childId },
        select: { grade: true, englishProfile: true },
      });
      const existing = normalizeProfile(live.englishProfile, live.grade);
      const mergedProfile: EnglishProfile = {
        ...validatedProfile,
        ...(existing.vocabBox?.length ? { vocabBox: existing.vocabBox } : {}),
      };
      await tx.child.update({
        where: { id: childId },
        data: {
          englishProfile: mergedProfile as unknown as Prisma.InputJsonValue,
          englishTasks: tasks as unknown as Prisma.InputJsonValue,
          updatedAt: new Date(),
        },
      });
      await tx.englishAuditEvent.create({
        data: {
          familyId: access.familyId,
          actorId: ctx.user.id,
          action: 'plan-updated',
          targetId: childId,
        },
      });
      return mergedProfile;
    });

    return loadEnglishState(db, {
      ...access.child,
      englishProfile: savedProfile as unknown as Record<string, unknown>,
      englishTasks: tasks as unknown[],
    });
  });

  app.post('/api/english/children/:childId/chapter', async (req) => {
    const { childId, access } = await requireChild(req);
    const input = requireObjectBody(req);
    if (!isChapter(input.lessonId)) {
      throw new AppError(400, '请选择有效的教材章节。');
    }
    const lessonId = input.lessonId;

    const updatedProfile = await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM children WHERE id = ${childId}::uuid FOR UPDATE`;
      const live = await tx.child.findUniqueOrThrow({
        where: { id: childId },
        select: { grade: true, englishProfile: true },
      });
      const targetChapter = chapters.find((entry) => entry.id === lessonId);
      const schoolTextbook =
        targetChapter?.term === '5B'
          ? 'PEP 5B'
          : targetChapter?.term === '5A'
            ? 'PEP 5A'
            : targetChapter?.term === '4B'
              ? 'WUCHANG SHIYAN 4B'
              : 'WUCHANG SHIYAN 4A';
      const profile: EnglishProfile = {
        ...normalizeProfile(live.englishProfile, live.grade),
        schoolTextbook,
        schoolLesson: lessonId,
      };
      await tx.child.update({
        where: { id: childId },
        data: {
          englishProfile: profile as unknown as Prisma.InputJsonValue,
          updatedAt: new Date(),
        },
      });
      return profile;
    });

    return loadEnglishState(db, {
      ...access.child,
      englishProfile: updatedProfile as unknown as Record<string, unknown>,
    });
  });

  app.put('/api/english/children/:childId/vocab', async (req) => {
    const { childId, access } = await requireChild(req);
    const input = requireObjectBody(req);
    if (!Array.isArray(input.items)) {
      throw new AppError(400, '请提供有效的生词卡片列表。');
    }
    const vocabBox = normalizeVocabBox(input.items);

    const updatedProfile = await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM children WHERE id = ${childId}::uuid FOR UPDATE`;
      const live = await tx.child.findUniqueOrThrow({
        where: { id: childId },
        select: { grade: true, englishProfile: true },
      });
      const base = normalizeProfile(live.englishProfile, live.grade);
      const profile: EnglishProfile = {
        ...base,
        vocabBox,
      };
      await tx.child.update({
        where: { id: childId },
        data: {
          englishProfile: profile as unknown as Prisma.InputJsonValue,
          updatedAt: new Date(),
        },
      });
      return profile;
    });

    return {
      vocabBox: updatedProfile.vocabBox ?? [],
      state: await loadEnglishState(db, {
        ...access.child,
        englishProfile: updatedProfile as unknown as Record<string, unknown>,
      }),
    };
  });

  app.post('/api/english/children/:childId/tasks/:kind', async (req) => {
    const { childId, access } = await requireChild(req);
    const rawKind = (req.params as Record<string, string>).kind ?? '';
    if (!kinds.includes(rawKind as Kind)) {
      throw new AppError(400, '任务类型不正确。');
    }
    const kind = rawKind as Kind;
    const input = req.body === undefined ? {} : requireObjectBody(req);
    const expressions =
      kind === 'words' ? requireText(input.expressions, '新表达', 1, 500) : '';

    if (
      input.bookId !== undefined &&
      (typeof input.bookId !== 'string' ||
        (!isOriginalReader(input.bookId) && !isChapter(input.bookId)))
    ) {
      throw new AppError(400, '学习章节不正确。');
    }

    const todayStr = todayBeijing();
    await db.$transaction(async (tx) => {
      let finalExpressions = expressions;
      if (kind === 'words') {
        await tx.$queryRaw`SELECT id FROM children WHERE id = ${childId}::uuid FOR UPDATE`;
        const existing = await tx.englishCompletion.findUnique({
          where: {
            childId_date_kind: { childId, date: todayStr, kind },
          },
          select: { expressions: true },
        });
        if (
          existing &&
          existing.expressions.trim() &&
          existing.expressions !== expressions
        ) {
          finalExpressions = mergeDailyExpressions(
            existing.expressions,
            expressions,
          );
        }
      }

      await tx.englishCompletion.upsert({
        where: {
          childId_date_kind: { childId, date: todayStr, kind },
        },
        create: {
          familyId: access.familyId,
          childId,
          date: todayStr,
          kind,
          expressions: finalExpressions,
          source: 'learning',
        },
        update: {
          expressions: finalExpressions,
        },
      });

      if (isChapter(input.bookId) || isOriginalReader(input.bookId)) {
        await tx.englishLessonCompletion.createMany({
          data: [
            {
              familyId: access.familyId,
              childId,
              date: todayStr,
              lessonId: input.bookId,
              kind,
            },
          ],
          skipDuplicates: true,
        });
      }
    });

    return loadEnglishState(db, access.child);
  });

  app.post('/api/english/children/:childId/games/:gameId', async (req) => {
    const { childId, access } = await requireChild(req);
    const rawGame = (req.params as Record<string, string>).gameId ?? '';
    if (!gameIds.includes(rawGame as GameId)) {
      throw new AppError(400, '游戏类型不正确。');
    }
    const game = rawGame as GameId;
    const input = requireObjectBody(req);
    const bookId = typeof input.bookId === 'string' ? input.bookId : '';
    const level = typeof input.level === 'string' ? input.level : '';
    const expected = gameAnswers(game, bookId, level);

    if (
      !expected ||
      !Array.isArray(input.answers) ||
      input.answers.length !== expected.length ||
      !expected.every((ans, i) => ans === (input.answers as unknown[])[i])
    ) {
      throw new AppError(400, '请完成这局游戏后再打卡。');
    }

    await db.englishGameCompletion.createMany({
      data: [
        {
          familyId: access.familyId,
          childId,
          date: todayBeijing(),
          gameId: game,
          bookId,
          level,
        },
      ],
      skipDuplicates: true,
    });

    return loadEnglishState(db, access.child);
  });

  app.get('/api/english/children/:childId/quizzes', async (req) => {
    const { childId, access } = await requireChild(req);
    const lessonId = (req.query as Record<string, unknown>).lessonId;
    if (!isChapter(lessonId)) {
      throw new AppError(400, '请选择有效章节。');
    }
    if (!hasQuizForChapter(lessonId)) {
      throw new AppError(
        400,
        '当前仅 4A 与 5B 课次支持听音选择测验，4B 与 5A 请使用本课同步游戏练习。',
      );
    }
    const rows = await db.englishQuizAttempt.findMany({
      where: { familyId: access.familyId, childId, lessonId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 20,
      select: {
        id: true,
        lessonId: true,
        createdAt: true,
        submittedAt: true,
        score: true,
      },
    });
    return rows.map((row) => ({
      id: row.id,
      lessonId: row.lessonId,
      createdAt: row.createdAt.getTime(),
      submittedAt: row.submittedAt ? row.submittedAt.getTime() : null,
      score: row.score,
    }));
  });

  app.post('/api/english/children/:childId/quizzes', async (req, reply) => {
    const { childId, access } = await requireChild(req);
    const input = requireObjectBody(req);
    if (!isChapter(input.lessonId)) {
      throw new AppError(400, '请选择有效章节。');
    }
    const lessonId = input.lessonId;
    if (!hasQuizForChapter(lessonId)) {
      throw new AppError(
        400,
        '当前仅 4A 与 5B 课次支持听音选择测验，4B 与 5A 请使用本课同步游戏练习。',
      );
    }
    const requestKey = requireText(input.requestKey, '请求标识', 16, 80);

    const existing = await db.englishQuizAttempt.findUnique({
      where: { childId_requestKey: { childId, requestKey } },
    });
    if (existing) {
      if (existing.lessonId !== lessonId) {
        throw new AppError(409, '请重新开始本课测验。');
      }
      return quizView(existing);
    }

    const previous = await db.englishQuizAttempt.findFirst({
      where: { childId, familyId: access.familyId, lessonId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    const prevQuestions = previous
      ? (previous.questions as unknown as QuizQuestion[])
      : [];
    const grade = normalizeProfile(
      access.child.englishProfile,
      access.child.grade,
    ).grade;
    const questions = buildQuiz(lessonId, prevQuestions, grade);

    try {
      const created = await db.englishQuizAttempt.create({
        data: {
          familyId: access.familyId,
          childId,
          lessonId,
          questions: questions as unknown as Prisma.InputJsonValue,
          choices: {},
          requestKey,
        },
      });
      return reply.code(201).send(quizView(created));
    } catch (err) {
      if ((err as { code?: string }).code === 'P2002') {
        const raced = await db.englishQuizAttempt.findUnique({
          where: { childId_requestKey: { childId, requestKey } },
        });
        if (raced) {
          if (raced.lessonId !== lessonId) {
            throw new AppError(409, '请重新开始本课测验。');
          }
          return quizView(raced);
        }
      }
      throw err;
    }
  });

  app.get('/api/english/children/:childId/quizzes/:attemptId', async (req) => {
    const { childId, access } = await requireChild(req);
    const attemptId = id(req, 'attemptId');
    const row = await db.englishQuizAttempt.findFirst({
      where: { id: attemptId, familyId: access.familyId, childId },
    });
    if (!row) throw new AppError(404, '找不到这次测验。');
    return quizView(row);
  });

  app.put(
    '/api/english/children/:childId/quizzes/:attemptId/answers',
    async (req) => {
      const { childId, access } = await requireChild(req);
      const attemptId = id(req, 'attemptId');
      const input = requireObjectBody(req);

      const row = await db.englishQuizAttempt.findFirst({
        where: { id: attemptId, familyId: access.familyId, childId },
      });
      if (!row) throw new AppError(404, '找不到这次测验。');
      if (row.submittedAt) {
        throw new AppError(409, '这次测验已交卷，请重新练习。');
      }

      const questions = row.questions as unknown as QuizQuestion[];
      if (!validChoices(questions, input.choices, false)) {
        throw new AppError(400, '答案选项不正确。');
      }
      if (!Number.isInteger(input.version) || input.version !== row.version) {
        throw new AppError(409, '另一台设备已更新答案，请重新加载这次测验。');
      }

      const updated = await db.englishQuizAttempt.updateMany({
        where: {
          id: row.id,
          familyId: access.familyId,
          childId,
          version: row.version,
          submittedAt: null,
        },
        data: {
          choices: input.choices as unknown as Prisma.InputJsonValue,
          version: { increment: 1 },
        },
      });
      if (updated.count !== 1) {
        throw new AppError(409, '测验已更新，请重新加载。');
      }

      const fresh = await db.englishQuizAttempt.findUniqueOrThrow({
        where: { id: row.id },
      });
      return quizView(fresh);
    },
  );

  app.post(
    '/api/english/children/:childId/quizzes/:attemptId/submit',
    async (req) => {
      const { childId, access } = await requireChild(req);
      const attemptId = id(req, 'attemptId');

      return db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM children WHERE id = ${childId}::uuid FOR UPDATE`;

        const exists = await tx.englishQuizAttempt.findFirst({
          where: { id: attemptId, familyId: access.familyId, childId },
          select: { id: true },
        });
        if (!exists) throw new AppError(404, '找不到这次测验。');

        await tx.$queryRaw`SELECT id FROM english_quiz_attempts WHERE id = ${attemptId}::uuid FOR UPDATE`;
        const row = await tx.englishQuizAttempt.findUniqueOrThrow({
          where: { id: attemptId },
        });
        if (row.submittedAt) return quizView(row);

        const input = requireObjectBody(req);
        const questions = row.questions as unknown as QuizQuestion[];
        if (!validChoices(questions, input.choices, true)) {
          throw new AppError(400, '请答完全部题目后再交卷。');
        }
        if (!Number.isInteger(input.version) || input.version !== row.version) {
          throw new AppError(409, '答案已变化，请重新加载测验。');
        }

        const choices = input.choices;
        const correctCount = questions.filter(
          (q) => choices[q.id] === q.answer,
        ).length;
        const score = Math.round((correctCount / questions.length) * 100);
        const submittedAt = new Date();

        const updated = await tx.englishQuizAttempt.updateMany({
          where: {
            id: row.id,
            familyId: access.familyId,
            childId,
            version: row.version,
            submittedAt: null,
          },
          data: {
            choices: choices as unknown as Prisma.InputJsonValue,
            score,
            submittedAt,
            version: { increment: 1 },
          },
        });
        if (updated.count !== 1) {
          throw new AppError(409, '测验状态已变化，请重新加载。');
        }

        const wrongQuestions = questions.filter(
          (q) => choices[q.id] !== q.answer,
        );
        for (const q of wrongQuestions) {
          const qKey = questionKey(row.lessonId, q);
          await tx.englishQuestionReview.upsert({
            where: {
              childId_questionKey: { childId, questionKey: qKey },
            },
            create: {
              familyId: access.familyId,
              childId,
              questionKey: qKey,
              sourceAttempt: row.id,
              stage: 0,
              dueAt: submittedAt,
              reviewedAt: new Date(0),
              version: 0,
            },
            update: {
              sourceAttempt: row.id,
              stage: 0,
              dueAt: submittedAt,
              version: { increment: 1 },
            },
          });
        }

        const fresh = await tx.englishQuizAttempt.findUniqueOrThrow({
          where: { id: row.id },
        });
        return quizView(fresh);
      });
    },
  );

  app.post(
    '/api/english/children/:childId/reviews/:questionKey',
    async (req) => {
      const { childId, access } = await requireChild(req);
      const key = requireText(
        (req.params as Record<string, string>).questionKey,
        '题目编号',
        1,
        80,
      );
      const input = requireObjectBody(req);

      return db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM children WHERE id = ${childId}::uuid FOR UPDATE`;

        const nowMs = Date.now();
        const existingReview = await tx.englishQuestionReview.findUnique({
          where: { childId_questionKey: { childId, questionKey: key } },
          select: {
            sourceAttempt: true,
            stage: true,
            dueAt: true,
            version: true,
          },
        });
        if (existingReview && existingReview.stage >= 4) {
          throw new AppError(409, '这道题已经完成或记录已变化，请刷新错题本。');
        }

        const targetAttemptId =
          existingReview?.sourceAttempt ??
          (typeof input.sourceAttempt === 'string' &&
          UUID_PATTERN.test(input.sourceAttempt)
            ? input.sourceAttempt
            : null);
        if (!targetAttemptId) {
          throw new AppError(409, '这道题已经完成或记录已变化，请刷新错题本。');
        }

        const attemptRow = await tx.englishQuizAttempt.findFirst({
          where: {
            id: targetAttemptId,
            childId,
            familyId: access.familyId,
            submittedAt: { not: null },
          },
          select: {
            id: true,
            lessonId: true,
            submittedAt: true,
            createdAt: true,
            questions: true,
            choices: true,
          },
        });
        if (!attemptRow || !attemptRow.submittedAt) {
          throw new AppError(409, '这道题已经完成或记录已变化，请刷新错题本。');
        }

        const questions = (Array.isArray(attemptRow.questions)
          ? attemptRow.questions
          : []) as unknown as QuizQuestion[];
        const attemptChoices = (
          isPlainObject(attemptRow.choices) ? attemptRow.choices : {}
        ) as Record<string, string>;
        const q = questions.find(
          (entry) => questionKey(attemptRow.lessonId, entry) === key,
        );
        if (!q || attemptChoices[q.id] === q.answer) {
          throw new AppError(409, '这道题已经完成或记录已变化，请刷新错题本。');
        }

        // Check only same-lesson submitted attempts at/after target attempt to detect newer overrides without full-table scan.
        const laterAttempts = await tx.englishQuizAttempt.findMany({
          where: {
            childId,
            familyId: access.familyId,
            lessonId: attemptRow.lessonId,
            submittedAt: { not: null, gte: attemptRow.submittedAt },
          },
          orderBy: [
            { submittedAt: 'asc' },
            { createdAt: 'asc' },
            { id: 'asc' },
          ],
          select: {
            id: true,
            submittedAt: true,
            createdAt: true,
            questions: true,
            choices: true,
          },
        });
        const targetSubmittedMs = attemptRow.submittedAt.getTime();
        const targetCreatedMs = attemptRow.createdAt.getTime();
        let laterMatchedCorrect: boolean | null = null;
        for (const later of laterAttempts) {
          const lSub = later.submittedAt!.getTime();
          const lCre = later.createdAt.getTime();
          const isStrictlyAfter =
            lSub > targetSubmittedMs ||
            (lSub === targetSubmittedMs &&
              (lCre > targetCreatedMs ||
                (lCre === targetCreatedMs && later.id > attemptRow.id)));
          if (!isStrictlyAfter) continue;
          const lQuestions = (Array.isArray(later.questions)
            ? later.questions
            : []) as unknown as QuizQuestion[];
          const lMatch = lQuestions.find(
            (entry) => questionKey(attemptRow.lessonId, entry) === key,
          );
          if (!lMatch) continue;
          const lChoices = (
            isPlainObject(later.choices) ? later.choices : {}
          ) as Record<string, string>;
          laterMatchedCorrect = lChoices[lMatch.id] === lMatch.answer;
        }
        if (laterMatchedCorrect === true) {
          throw new AppError(409, '这道题已经完成或记录已变化，请刷新错题本。');
        }
        if (laterMatchedCorrect === false) {
          throw new AppError(409, '另一台设备已更新复习记录，请重新加载。');
        }

        const currentVersion = existingReview?.version ?? 0;
        const currentStage = existingReview?.stage ?? 0;
        const currentDueAtMs = existingReview
          ? existingReview.dueAt.getTime()
          : targetSubmittedMs;

        if (
          input.sourceAttempt !== attemptRow.id ||
          !Number.isInteger(input.version) ||
          input.version !== currentVersion
        ) {
          throw new AppError(409, '另一台设备已更新复习记录，请重新加载。');
        }
        if (currentDueAtMs > nowMs) {
          throw new AppError(409, '本题还没到复习时间，请按计划再来。');
        }

        if (
          typeof input.choice !== 'string' ||
          !q.options.some((option) => option.id === input.choice)
        ) {
          throw new AppError(400, '请选择有效答案。');
        }

        const correct = input.choice === q.answer;
        const stage = correct ? currentStage + 1 : 0;
        const days = REVIEW_INTERVAL_DAYS[stage]!;
        const dueAtDate = beijingDayStartAfter(days, new Date(nowMs));
        const dueAtMs = dueAtDate.getTime();

        if (existingReview) {
          const updated = await tx.englishQuestionReview.updateMany({
            where: {
              childId,
              questionKey: key,
              version: currentVersion,
            },
            data: {
              sourceAttempt: attemptRow.id,
              stage,
              dueAt: dueAtDate,
              reviewedAt: new Date(nowMs),
              version: currentVersion + 1,
            },
          });
          if (updated.count !== 1) {
            throw new AppError(409, '另一台设备已更新复习记录，请重新加载。');
          }
        } else {
          await tx.englishQuestionReview.create({
            data: {
              familyId: access.familyId,
              childId,
              questionKey: key,
              sourceAttempt: attemptRow.id,
              stage,
              dueAt: dueAtDate,
              reviewedAt: new Date(nowMs),
              version: currentVersion + 1,
            },
          });
        }

        return {
          correct,
          answer: q.answer,
          explanation: q.explanation,
          stage,
          dueAt: dueAtMs,
        };
      });
    },
  );

  app.post('/api/english/children/:childId/import', async (req) => {
    const { ctx, childId, access } = await requireChild(req);
    const input = requireObjectBody(req);
    if (!Array.isArray(input.records) || input.records.length > 1000) {
      throw new AppError(400, '一次最多导入 1000 天记录。');
    }

    const maxDate = todayBeijing();
    const entries: { date: string; kind: Kind; expressions: string }[] = [];

    for (const value of input.records) {
      if (!isPlainObject(value) || !Array.isArray(value.completed)) {
        throw new AppError(400, '导入的日期或任务不正确。');
      }
      if (!isValidHistoryDate(value.date, maxDate)) {
        if (
          typeof value.date === 'string' &&
          /^\d{4}-\d{2}-\d{2}$/.test(value.date) &&
          value.date >= '2020-01-01' &&
          value.date <= maxDate
        ) {
          throw new AppError(400, '导入日期不存在。');
        }
        throw new AppError(400, '导入的日期或任务不正确。');
      }
      for (const rawKind of new Set(value.completed)) {
        if (!kinds.includes(rawKind as Kind)) {
          throw new AppError(400, '导入任务类型不正确。');
        }
        const kind = rawKind as Kind;
        entries.push({
          date: value.date,
          kind,
          expressions:
            kind === 'words' && typeof value.expressions === 'string'
              ? value.expressions.slice(0, 500)
              : '',
        });
      }
    }

    const imported = await db.$transaction(async (tx) => {
      let inserted = 0;
      if (entries.length) {
        const res = await tx.englishCompletion.createMany({
          data: entries.map((entry) => ({
            familyId: access.familyId,
            childId,
            date: entry.date,
            kind: entry.kind,
            expressions: entry.expressions,
            source: 'demo-import',
          })),
          skipDuplicates: true,
        });
        inserted = res.count;
      }
      await tx.englishAuditEvent.create({
        data: {
          familyId: access.familyId,
          actorId: ctx.user.id,
          action: 'demo-imported',
          targetId: childId,
        },
      });
      return inserted;
    });

    const stateData = await loadEnglishState(db, access.child);
    return {
      ...stateData,
      imported,
      skipped: entries.length - imported,
    };
  });

  app.get(
    '/api/english/children/:childId/textbook-audio/4a/:track',
    async (req, reply) => {
      await requireChild(req);
      const trackParam = (req.params as Record<string, string>).track ?? '';
      if (!/^\d+$/.test(trackParam)) {
        throw new AppError(400, '课本音轨编号无效。');
      }
      const trackNum = Number(trackParam);
      if (
        !Number.isSafeInteger(trackNum) ||
        !textbookTrackNumbers.has(trackNum)
      ) {
        throw new AppError(404, '没有这个课本音轨。');
      }
      const filePath = await resolveSafeAssetPath(
        assets.textbookAudioPath,
        `track-${trackNum}.mp3`,
      );
      return sendAudio(reply, filePath, req.headers.range, 'audio/mpeg');
    },
  );

  app.get(
    '/api/english/children/:childId/textbook/4a/pages/:page',
    async (req, reply) => {
      await requireChild(req);
      const pageParam = (req.params as Record<string, string>).page ?? '';
      if (!/^\d+$/.test(pageParam)) {
        throw new AppError(400, '课本页码无效。');
      }
      const pageNum = Number(pageParam);
      if (!Number.isSafeInteger(pageNum) || pageNum < 2 || pageNum > 43) {
        throw new AppError(404, '没有这个课本页码。');
      }
      const filePath = await resolveSafeAssetPath(
        assets.textbookPath,
        `pages/page-${pageNum}.jpg`,
      );
      return sendAudio(reply, filePath, req.headers.range, 'image/jpeg');
    },
  );

  app.get(
    '/api/english/children/:childId/textbook/4a/pdf',
    async (req, reply) => {
      await requireChild(req);
      const filePath = await resolveSafeAssetPath(
        assets.textbookPath,
        'book.pdf',
      );
      return sendAudio(reply, filePath, req.headers.range, 'application/pdf');
    },
  );
}
