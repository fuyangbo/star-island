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

export interface G4MathUnitRule {
  unitId: string;
  label: string;
  keywords: readonly string[];
}

/**
 * 四年级人教版 17 单元统一前缀与关键词映射规则（零数据库迁移，复用 Question.knowledgePoints）。
 */
export const G4_MATH_UNIT_RULES: readonly G4MathUnitRule[] = [
  {
    unitId: 'g4u-u1',
    label: '四上·U1 大数的认识',
    keywords: ['大数的认识', '大数', '亿以内', '亿以上', '万亿改写', '数位顺序', '算盘'],
  },
  {
    unitId: 'g4u-u2',
    label: '四上·U2 公顷和平方千米',
    keywords: ['公顷和平方千米', '公顷', '平方千米', '土地面积'],
  },
  {
    unitId: 'g4u-u3',
    label: '四上·U3 角的度量',
    keywords: ['角的度量', '量角', '平角', '周角', '锐角', '钝角', '钟面夹角', '折纸求角'],
  },
  {
    unitId: 'g4u-u4',
    label: '四上·U4 三位数乘两位数',
    keywords: ['三位数乘两位数', '积的变化规律', '单价路程', '路程模型', '速度时间路程'],
  },
  {
    unitId: 'g4u-u5',
    label: '四上·U5 平行四边形和梯形',
    keywords: ['平行四边形和梯形', '平行四边形', '梯形', '平行与垂直', '点到直线距离'],
  },
  {
    unitId: 'g4u-u6',
    label: '四上·U6 除数是两位数的除法',
    keywords: ['除数是两位数的除法', '除数是两位数', '两位数除法', '试商', '商的变化规律', '商不变'],
  },
  {
    unitId: 'g4u-u7',
    label: '四上·U7 条形统计图',
    keywords: ['条形统计图', '以一当多'],
  },
  {
    unitId: 'g4u-u8',
    label: '四上·U8 数学广角·优化',
    keywords: ['数学广角·优化', '烙饼', '优化', '沏茶', '田忌赛马', '统筹'],
  },
  {
    unitId: 'g4d-u1',
    label: '四下·U1 四则运算',
    keywords: ['四则运算', '租船', '中括号', '混合运算'],
  },
  {
    unitId: 'g4d-u2',
    label: '四下·U2 观察物体（二）',
    keywords: ['观察物体', '三视图', '视图计数'],
  },
  {
    unitId: 'g4d-u3',
    label: '四下·U3 运算律',
    keywords: ['运算律', '运算定律', '简便', '乘法分配律', '乘法结合律', '乘法交换律', '加法结合律', '加法交换律'],
  },
  {
    unitId: 'g4d-u4',
    label: '四下·U4 小数的意义和性质',
    keywords: ['小数的意义和性质', '小数的意义', '小数的性质', '小数点移动', '复名数'],
  },
  {
    unitId: 'g4d-u5',
    label: '四下·U5 三角形',
    keywords: ['三角形', '三边关系', '内角和'],
  },
  {
    unitId: 'g4d-u6',
    label: '四下·U6 小数的加法和减法',
    keywords: ['小数的加法和减法', '小数加减', '小数加法', '小数减法', '小数凑整'],
  },
  {
    unitId: 'g4d-u7',
    label: '四下·U7 图形的运动（二）',
    keywords: ['图形的运动', '轴对称', '平移', '割补面积'],
  },
  {
    unitId: 'g4d-u8',
    label: '四下·U8 平均数与条形统计图',
    keywords: ['平均数与条形统计图', '平均数', '复式条形统计图', '移多补少'],
  },
  {
    unitId: 'g4d-u9',
    label: '四下·U9 数学广角·鸡兔同笼',
    keywords: ['鸡兔同笼', '假设法', '抬脚法'],
  },
] as const;

const G4_MATH_UNIT_ID_SET = new Set<string>(
  G4_MATH_UNIT_RULES.map((rule) => rule.unitId),
);

const G4_MATH_UNIT_LABEL_MAP = new Map<string, string>(
  G4_MATH_UNIT_RULES.map((rule) => [rule.unitId, rule.label]),
);

const CN_DIGIT_TO_NUM: Record<string, string> = {
  '1': '1',
  '2': '2',
  '3': '3',
  '4': '4',
  '5': '5',
  '6': '6',
  '7': '7',
  '8': '8',
  '9': '9',
  一: '1',
  二: '2',
  三: '3',
  四: '4',
  五: '5',
  六: '6',
  七: '7',
  八: '8',
  九: '9',
};

const EXPLICIT_UNIT_CODE_RE = /\bg4([ud])-u([1-9])\b/gi;
const EXPLICIT_CN_UNIT_CODE_RE =
  /四(?:年级)?([上下])(?:册)?\s*[·.\-_\s]*u([1-9])(?![0-9])/gi;
const EXPLICIT_CN_UNIT_ORDINAL_RE =
  /四(?:年级)?([上下])(?:册)?\s*第([1-9一二三四五六七八九])单元/g;

export function isValidG4MathUnitId(unitId: string): boolean {
  return G4_MATH_UNIT_ID_SET.has(unitId.trim().toLowerCase());
}

/**
 * 将四年级数学单元 ID（g4u-u1..g4u-u8 / g4d-u1..g4d-u9）映射为会被 matchesG4MathUnit 100% 命中的标准中文标签。
 */
export function getG4MathUnitLabel(unitId: string): string | null {
  if (typeof unitId !== 'string') return null;
  return G4_MATH_UNIT_LABEL_MAP.get(unitId.trim().toLowerCase()) ?? null;
}

function matchExplicitG4UnitIds(tag: string): string[] {
  const found: string[] = [];
  const addIfValid = (candidate: string) => {
    const normalized = candidate.toLowerCase();
    if (G4_MATH_UNIT_ID_SET.has(normalized)) {
      found.push(normalized);
    }
  };

  for (const match of tag.matchAll(EXPLICIT_UNIT_CODE_RE)) {
    const term = match[1]?.toLowerCase();
    const num = match[2];
    if (term && num) addIfValid(`g4${term}-u${num}`);
  }
  for (const match of tag.matchAll(EXPLICIT_CN_UNIT_CODE_RE)) {
    const term = match[1] === '上' ? 'u' : 'd';
    const num = match[2];
    if (num) addIfValid(`g4${term}-u${num}`);
  }
  for (const match of tag.matchAll(EXPLICIT_CN_UNIT_ORDINAL_RE)) {
    const term = match[1] === '上' ? 'u' : 'd';
    const num = match[2] ? CN_DIGIT_TO_NUM[match[2]] : undefined;
    if (num) addIfValid(`g4${term}-u${num}`);
  }
  return found;
}

/**
 * 从 Question.knowledgePoints 数组中提取去重后的四年级 17 单元 ID（按教材单元顺序输出）。
 */
export function extractG4MathUnitIds(
  knowledgePoints: readonly string[] | null | undefined,
): string[] {
  if (!Array.isArray(knowledgePoints) || knowledgePoints.length === 0) {
    return [];
  }
  const matched = new Set<string>();
  for (const rawTag of knowledgePoints) {
    if (typeof rawTag !== 'string') continue;
    const tag = rawTag.trim();
    if (!tag) continue;

    // 1. 优先识别显式规范前缀（如 g4u-u1、四上·U1 大数的认识、四下第5单元）
    const explicitIds = matchExplicitG4UnitIds(tag);
    if (explicitIds.length > 0) {
      for (const uid of explicitIds) matched.add(uid);
      continue;
    }

    // 2. 无显式单元前缀时，按四年级核心知识点关键词映射
    const hasAverageOrDoubleBar =
      tag.includes('平均数') || tag.includes('复式条形统计图');
    for (const rule of G4_MATH_UNIT_RULES) {
      if (rule.unitId === 'g4u-u7' && hasAverageOrDoubleBar) continue;
      if (rule.keywords.some((kw) => tag.includes(kw))) {
        matched.add(rule.unitId);
      }
    }
  }

  return G4_MATH_UNIT_RULES.map((rule) => rule.unitId).filter((uid) =>
    matched.has(uid),
  );
}

/**
 * 判断某题的 knowledgePoints 是否命中指定的四年级单元 ID。
 */
export function matchesG4MathUnit(
  knowledgePoints: readonly string[] | null | undefined,
  unitId: string,
): boolean {
  const normalized = unitId.trim().toLowerCase();
  if (!G4_MATH_UNIT_ID_SET.has(normalized)) return false;
  return extractG4MathUnitIds(knowledgePoints).includes(normalized);
}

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
      return {
        items: [],
        recentActivityDates: [],
        topErrorReasons: [],
        pendingUnitIds: [],
      };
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
                  knowledgePoints: true,
                  paperId: true,
                  paperIdRef: { select: { title: true } },
                  pageIdRef: { select: { processingFilePath: true } },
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
        select: {
          errorReasons: true,
          questionIdRef: {
            select: {
              knowledgePoints: true,
            },
          },
        },
        take: 200,
      }),
    ]);

    const recentActivityDates = [
      ...new Set(recentEvents.map((ev) => formatBeijingDate(ev.performedAt))),
    ].sort();

    const reasonCounts = new Map<string, number>();
    const pendingUnitSet = new Set<string>();
    for (const row of activeMistakeReasons) {
      for (const reason of row.errorReasons ?? []) {
        const clean = reason.trim();
        if (!clean || clean === '待明确') continue;
        reasonCounts.set(clean, (reasonCounts.get(clean) ?? 0) + 1);
      }
      for (const uid of extractG4MathUnitIds(
        row.questionIdRef?.knowledgePoints,
      )) {
        pendingUnitSet.add(uid);
      }
    }
    const topErrorReasons = [...reasonCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([reason, count]) => ({ reason, count }));

    const mappedItems = items.map((s) => {
      const q = s.mistakeIdRef.questionIdRef;
      const knowledgePoints = q.knowledgePoints ?? [];
      const unitIds = extractG4MathUnitIds(knowledgePoints);
      for (const uid of unitIds) pendingUnitSet.add(uid);
      const hasImage = Boolean(q.pageIdRef?.processingFilePath);
      const cleanReady = q.printableStatus === 'ready';
      const stemText = !hasImage
        ? (q.cleanStemText ?? q.stemText ?? null)
        : cleanReady
          ? q.cleanStemText
          : null;
      return {
        id: s.mistakeId,
        dueAt: s.dueAt,
        stage: s.stage,
        questionId: s.mistakeIdRef.questionId,
        questionNo: q.questionNo,
        paperId: q.paperId,
        title: q.paperIdRef.title,
        errorReasons: s.mistakeIdRef.errorReasons ?? [],
        knowledgePoints,
        unitIds,
        cleanReady,
        hasImage,
        stemText,
      };
    });

    const pendingUnitIds = G4_MATH_UNIT_RULES.map((rule) => rule.unitId).filter(
      (uid) => pendingUnitSet.has(uid),
    );

    return {
      items: mappedItems,
      recentActivityDates,
      topErrorReasons,
      pendingUnitIds,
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
            questionIdRef: {
              include: {
                pageIdRef: { select: { processingFilePath: true } },
              },
            },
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
    const hasImage = Boolean(q.pageIdRef?.processingFilePath);
    return {
      id: m.id,
      errorReasons: m.errorReasons,
      masteryState: m.masteryState,
      hasImage,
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
        hasImage,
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
