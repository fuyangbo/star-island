import type { PrismaClient } from '@prisma/client';
import { createHash, randomBytes } from 'node:crypto';
export const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');
export const newToken = () => randomBytes(32).toString('base64url');
export interface AuthStore {
  findUser(
    email: string,
  ): Promise<{ id: string; email: string; passwordHash: string } | null>;
  createSession(
    userId: string,
    tokenHash: string,
    expiresAt: Date,
  ): Promise<void>;
  getSession(
    tokenHash: string,
  ): Promise<{ user: { id: string; email: string }; expiresAt: Date } | null>;
  deleteSession(tokenHash: string): Promise<void>;
  children(parentId: string): Promise<
    {
      id: string;
      nickname: string;
      grade: number;
      textbookVersion: string | null;
    }[]
  >;
  createChild(
    parentId: string,
    data: { nickname: string; grade: number; textbookVersion?: string },
  ): Promise<{
    id: string;
    nickname: string;
    grade: number;
    textbookVersion: string | null;
  }>;
  health(): Promise<void>;
}
export function prismaStore(db: PrismaClient): AuthStore {
  return {
    findUser: (email) => db.user.findUnique({ where: { email } }),
    createSession: async (userId, tokenHash, expiresAt) => {
      await db.session.create({ data: { userId, tokenHash, expiresAt } });
    },
    getSession: async (tokenHash) => {
      const session = await db.session.findUnique({ where: { tokenHash } });
      if (!session) return null;
      const user = await db.user.findUnique({
        where: { id: session.userId },
        select: { id: true, email: true },
      });
      return user ? { user, expiresAt: session.expiresAt } : null;
    },
    deleteSession: async (tokenHash) => {
      await db.session.deleteMany({ where: { tokenHash } });
    },
    children: (parentId) =>
      db.child.findMany({
        where: { parentId },
        select: {
          id: true,
          nickname: true,
          grade: true,
          textbookVersion: true,
        },
        orderBy: { createdAt: 'asc' },
      }),
    createChild: (parentId, data) =>
      db.child.create({
        data: { parentId, ...data },
        select: {
          id: true,
          nickname: true,
          grade: true,
          textbookVersion: true,
        },
      }),
    health: async () => {
      await db.$queryRaw`SELECT 1`;
    },
  };
}
