import type { FastifyRequest } from 'fastify';
import type { Prisma, PrismaClient } from '@prisma/client';
import { z } from 'zod';
import type { AuthUser, UnifiedChild } from '@math/shared';
import { childPublicSelect, toUnifiedChild } from '../auth/store.js';
import { AppError } from './errors.js';

export type DbClient = Prisma.TransactionClient | PrismaClient;

export type AuthContext = {
  user: AuthUser;
  sessionTokenHash: string;
  csrfToken: string;
  expiresAt: Date;
};

export type AuthResolver = (req: FastifyRequest) => Promise<AuthContext | null>;

export function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const p = schema.safeParse(value);
  if (!p.success) throw new AppError(400, '填写内容无效，请检查必填项');
  return p.data;
}

export function id(req: FastifyRequest, name = 'id') {
  return parse(z.uuid(), (req.params as Record<string, string>)[name]);
}

/**
 * Require an authenticated unified session context on the current request.
 */
export async function requireAuth(
  req: FastifyRequest,
  auth: AuthResolver,
): Promise<AuthContext> {
  const ctx = await auth(req);
  if (!ctx) throw new AppError(401, '请先登录');
  return ctx;
}

/**
 * List all family IDs that the given user belongs to.
 */
export async function getUserFamilyIds(
  db: DbClient,
  userId: string,
): Promise<string[]> {
  const memberships = await db.familyMember.findMany({
    where: { userId },
    select: { familyId: true },
    orderBy: { createdAt: 'asc' },
  });
  return memberships.map((m) => m.familyId);
}

/**
 * Resolve a target family ID for the user (validating membership when provided, or picking their primary family).
 */
export async function resolveUserFamilyId(
  db: DbClient,
  userId: string,
  requestedFamilyId?: string,
): Promise<string> {
  if (requestedFamilyId) {
    await requireFamilyMember(db, userId, requestedFamilyId);
    return requestedFamilyId;
  }
  const first = await db.familyMember.findFirst({
    where: { userId },
    orderBy: { createdAt: 'asc' },
    select: { familyId: true },
  });
  if (!first) throw new AppError(403, '您尚未加入任何家庭');
  return first.familyId;
}

/**
 * Verify that the given user belongs to the target family and return their role.
 */
export async function requireFamilyMember(
  db: DbClient,
  userId: string,
  familyId: string,
): Promise<{ role: 'owner' | 'parent' }> {
  const member = await db.familyMember.findUnique({
    where: { familyId_userId: { familyId, userId } },
    select: { role: true },
  });
  if (!member) throw new AppError(403, '无权访问该家庭');
  return { role: member.role as 'owner' | 'parent' };
}

/**
 * Verify that the given user is the owner of the target family.
 */
export async function requireFamilyOwner(
  db: DbClient,
  userId: string,
  familyId: string,
): Promise<void> {
  const { role } = await requireFamilyMember(db, userId, familyId);
  if (role !== 'owner') {
    throw new AppError(403, '仅家庭创建者可执行此操作');
  }
}

/**
 * Resolve a child record and ensure the user is a member of that child's family.
 */
export async function requireChildAccess(
  db: DbClient,
  userId: string,
  childId: string,
): Promise<{
  child: UnifiedChild;
  familyId: string;
  role: 'owner' | 'parent';
}> {
  const row = await db.child.findUnique({
    where: { id: childId },
    select: childPublicSelect,
  });
  if (!row) throw new AppError(404, '孩子档案不存在');
  const { role } = await requireFamilyMember(db, userId, row.familyId);
  return {
    child: toUnifiedChild(row),
    familyId: row.familyId,
    role,
  };
}

/**
 * Resolve a paper scoped to the user's families, optionally acquiring a FOR UPDATE lock and rejecting active analysis.
 */
export async function accessiblePaper(
  db: DbClient,
  paperId: string,
  familyIds: string[],
  lock = false,
) {
  if (lock) {
    await lockPaper(db as Prisma.TransactionClient, paperId);
  }
  const p = familyIds.length
    ? await db.paper.findFirst({
        where: { id: paperId, childIdRef: { familyId: { in: familyIds } } },
      })
    : null;
  if (!p) throw new AppError(404, '试卷不存在');
  if (lock && ['queued', 'processing', 'analyzing'].includes(p.status)) {
    throw new AppError(409, '分析中请先取消任务后再编辑试卷');
  }
  return p;
}

/**
 * Resolve a question scoped to the user's families.
 */
export async function findAccessibleQuestion(
  db: DbClient,
  questionId: string,
  familyIds: string[],
) {
  const q = familyIds.length
    ? await db.question.findFirst({
        where: {
          id: questionId,
          paperIdRef: { childIdRef: { familyId: { in: familyIds } } },
        },
      })
    : null;
  if (!q) throw new AppError(404, '题目不存在');
  return q;
}

export async function lockPaper(db: Prisma.TransactionClient, paperId: string) {
  await db.$queryRaw`SELECT id FROM papers WHERE id=${paperId}::uuid FOR UPDATE`;
}
