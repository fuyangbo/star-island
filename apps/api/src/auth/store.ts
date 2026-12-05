import type { Prisma, PrismaClient } from '@prisma/client';
import { createHash, randomBytes } from 'node:crypto';
import type { AuthUser, FamilyView, UnifiedChild } from '@math/shared';

export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const SESSION_RENEW_THRESHOLD_MS = 15 * 24 * 60 * 60 * 1000;
export const SESSION_MAX_AGE_SECONDS = 2592000;
export const INVITE_TTL_MS = 24 * 60 * 60 * 1000;
export const CLEANUP_INTERVAL_MS = 60 * 60 * 1000;
export const EXPIRED_INVITE_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

export const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');

export const newToken = () => randomBytes(32).toString('base64url');

export const newCsrfToken = () => randomBytes(32).toString('hex');

export type StoredUser = AuthUser & { passwordHash: string };

export const childPublicSelect = {
  id: true,
  familyId: true,
  nickname: true,
  grade: true,
  textbookVersion: true,
  englishProfile: true,
  englishTasks: true,
} as const;

/**
 * Normalize a Prisma child projection into the unified API child shape.
 */
export function toUnifiedChild(row: {
  id: string;
  familyId: string;
  nickname: string;
  grade: number;
  textbookVersion: string | null;
  englishProfile: Prisma.JsonValue;
  englishTasks: Prisma.JsonValue;
}): UnifiedChild {
  const englishProfile =
    row.englishProfile &&
    typeof row.englishProfile === 'object' &&
    !Array.isArray(row.englishProfile)
      ? (row.englishProfile as Record<string, unknown>)
      : {};
  const englishTasks = Array.isArray(row.englishTasks) ? row.englishTasks : [];
  return {
    id: row.id,
    familyId: row.familyId,
    nickname: row.nickname,
    grade: row.grade,
    textbookVersion: row.textbookVersion,
    englishProfile,
    englishTasks,
  };
}

export interface AuthStore {
  findUser(email: string): Promise<StoredUser | null>;
  findUserById(userId: string): Promise<StoredUser | null>;
  createSession(
    userId: string,
    tokenHash: string,
    expiresAt: Date,
    csrfToken?: string,
  ): Promise<{ csrfToken: string }>;
  getSession(
    tokenHash: string,
  ): Promise<{ user: AuthUser; csrfToken: string; expiresAt: Date } | null>;
  touchSession(tokenHash: string, expiresAt: Date): Promise<void>;
  deleteSession(tokenHash: string): Promise<void>;
  rotatePasswordSessions(
    userId: string,
    passwordHash: string,
    tokenHash: string,
    expiresAt: Date,
    csrfToken: string,
  ): Promise<void>;
  updateNickname(userId: string, nickname: string): Promise<AuthUser>;
  getMeData(userId: string): Promise<{
    families: FamilyView[];
    children: UnifiedChild[];
  }>;
  health(): Promise<void>;
}

const userPublicSelect = {
  id: true,
  email: true,
  nickname: true,
  role: true,
} as const;

export function prismaStore(db: PrismaClient): AuthStore {
  let lastCleanupAt = 0;

  async function cleanupIfDue() {
    const now = Date.now();
    if (now - lastCleanupAt < CLEANUP_INTERVAL_MS) return;
    lastCleanupAt = now;
    const nowDate = new Date(now);
    const inviteCutoff = new Date(now - EXPIRED_INVITE_RETENTION_MS);
    await Promise.all([
      db.session.deleteMany({
        where: { expiresAt: { lte: nowDate } },
      }),
      db.familyInvite.deleteMany({
        where: {
          OR: [
            { expiresAt: { lte: inviteCutoff } },
            { usedAt: { lte: inviteCutoff } },
          ],
        },
      }),
    ]).catch(() => {});
  }

  return {
    findUser: (email) =>
      db.user.findUnique({
        where: { email },
        select: { ...userPublicSelect, passwordHash: true },
      }),
    findUserById: (userId) =>
      db.user.findUnique({
        where: { id: userId },
        select: { ...userPublicSelect, passwordHash: true },
      }),
    createSession: async (
      userId,
      tokenHash,
      expiresAt,
      csrfToken = newCsrfToken(),
    ) => {
      await cleanupIfDue();
      await db.session.create({
        data: {
          userId,
          tokenHash,
          csrfToken,
          expiresAt,
        },
      });
      return { csrfToken };
    },
    getSession: async (tokenHash) => {
      await cleanupIfDue();
      const session = await db.session.findUnique({
        where: { tokenHash },
        include: { user: { select: userPublicSelect } },
      });
      if (!session) return null;
      return {
        user: session.user,
        csrfToken: session.csrfToken,
        expiresAt: session.expiresAt,
      };
    },
    touchSession: async (tokenHash, expiresAt) => {
      await db.session.updateMany({
        where: { tokenHash },
        data: { expiresAt },
      });
    },
    deleteSession: async (tokenHash) => {
      await db.session.deleteMany({ where: { tokenHash } });
    },
    rotatePasswordSessions: async (
      userId,
      passwordHash,
      tokenHash,
      expiresAt,
      csrfToken,
    ) => {
      await db.$transaction([
        db.user.update({
          where: { id: userId },
          data: { passwordHash, updatedAt: new Date() },
        }),
        db.session.deleteMany({ where: { userId } }),
        db.session.create({
          data: { userId, tokenHash, csrfToken, expiresAt },
        }),
      ]);
    },
    updateNickname: (userId, nickname) =>
      db.user.update({
        where: { id: userId },
        data: { nickname, updatedAt: new Date() },
        select: userPublicSelect,
      }),
    getMeData: async (userId) => {
      const memberships = await db.familyMember.findMany({
        where: { userId },
        orderBy: { createdAt: 'asc' },
        include: {
          family: {
            include: {
              members: {
                orderBy: { createdAt: 'asc' },
                include: {
                  user: {
                    select: { id: true, email: true, nickname: true },
                  },
                },
              },
            },
          },
        },
      });

      const families: FamilyView[] = memberships.map((m) => ({
        id: m.family.id,
        name: m.family.name,
        role: m.role as 'owner' | 'parent',
        members: m.family.members.map((member) => ({
          userId: member.userId,
          email: member.user.email,
          nickname: member.user.nickname,
          role: member.role as 'owner' | 'parent',
          createdAt: member.createdAt.toISOString(),
        })),
      }));

      const familyIds = families.map((f) => f.id);
      const childRows = familyIds.length
        ? await db.child.findMany({
            where: { familyId: { in: familyIds } },
            select: childPublicSelect,
            orderBy: { createdAt: 'asc' },
          })
        : [];

      return {
        families,
        children: childRows.map(toUnifiedChild),
      };
    },
    health: async () => {
      await db.$queryRaw`SELECT 1`;
    },
  };
}
