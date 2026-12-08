import type { FastifyInstance } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import {
  familyPatchSchema,
  familyTransferOwnerSchema,
  inviteAcceptAuthedSchema,
  inviteAcceptRegisterSchema,
  invitePreviewSchema,
} from '@math/shared';
import { hashPassword } from '../auth/password.js';
import {
  INVITE_TTL_MS,
  SESSION_TTL_MS,
  hashToken,
  newCsrfToken,
  newToken,
} from '../auth/store.js';
import type { ImageStorage } from '../storage/images.js';
import {
  id,
  parse,
  requireAuth,
  requireFamilyMember,
  requireFamilyOwner,
  type AuthResolver,
  type DbClient,
} from './context.js';
import { AppError } from './errors.js';

async function lockFamilyMembers(tx: DbClient, familyId: string) {
  await tx.$queryRaw`SELECT user_id FROM family_members WHERE family_id = ${familyId}::uuid ORDER BY user_id ASC FOR UPDATE`;
}

const familyCreateSchema = z
  .object({
    name: z.string().trim().min(1).max(40).optional(),
  })
  .strict();

export type SessionCookieConfig = {
  name: string;
  options: {
    path: string;
    httpOnly: boolean;
    sameSite: 'lax';
    secure: boolean;
    maxAge: number;
  };
};

async function validateActiveInvite(
  db: PrismaClient,
  tokenHash: string,
  usedStatusCode: 409 | 410,
) {
  const invite = await db.familyInvite.findUnique({
    where: { tokenHash },
    include: { family: { select: { id: true, name: true } } },
  });
  if (!invite) throw new AppError(404, '邀请链接不存在或已失效');
  if (invite.usedAt) throw new AppError(usedStatusCode, '该邀请链接已被使用');
  if (invite.expiresAt.getTime() <= Date.now()) {
    throw new AppError(410, '该邀请链接已过期');
  }
  return invite;
}

/**
 * Register family management and invitation routes.
 */
export async function registerFamilies(
  app: FastifyInstance,
  db: PrismaClient,
  auth: AuthResolver,
  storage: ImageStorage,
  cookieConfig: SessionCookieConfig,
) {
  app.post('/api/families', async (req, reply) => {
    const ctx = await requireAuth(req, auth);
    const input = parse(familyCreateSchema, req.body ?? {});

    const createdFamily = await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${ctx.user.id}::uuid FOR UPDATE`;
      const actor = await tx.user.findUnique({
        where: { id: ctx.user.id },
        select: { id: true, email: true, nickname: true },
      });
      if (!actor) throw new AppError(401, '账号不存在或会话已失效');

      const familyCount = await tx.familyMember.count({
        where: { userId: ctx.user.id },
      });
      if (familyCount >= 3) {
        throw new AppError(409, '每位家长最多可加入或创建 3 个家庭');
      }

      const defaultName = `${(actor.nickname || '家长').trim().slice(0, 36)}的家庭`;
      const family = await tx.family.create({
        data: { name: input.name ?? defaultName },
        select: { id: true, name: true },
      });
      const member = await tx.familyMember.create({
        data: {
          familyId: family.id,
          userId: actor.id,
          role: 'owner',
        },
        select: { createdAt: true },
      });

      return {
        id: family.id,
        name: family.name,
        role: 'owner' as const,
        members: [
          {
            userId: actor.id,
            email: actor.email,
            nickname: actor.nickname,
            role: 'owner' as const,
            createdAt: member.createdAt.toISOString(),
          },
        ],
      };
    });

    return reply.code(201).send({ family: createdFamily });
  });

  app.get('/api/families/:familyId', async (req) => {
    const ctx = await requireAuth(req, auth);
    const familyId = id(req, 'familyId');
    const { role } = await requireFamilyMember(db, ctx.user.id, familyId);
    const family = await db.family.findUnique({
      where: { id: familyId },
      include: {
        members: {
          orderBy: { createdAt: 'asc' },
          include: {
            user: { select: { id: true, email: true, nickname: true } },
          },
        },
      },
    });
    if (!family) throw new AppError(404, '家庭不存在');
    return {
      family: {
        id: family.id,
        name: family.name,
        role,
        members: family.members.map((m) => ({
          userId: m.userId,
          email: m.user.email,
          nickname: m.user.nickname,
          role: m.role as 'owner' | 'parent',
          createdAt: m.createdAt.toISOString(),
        })),
      },
    };
  });

  app.patch('/api/families/:familyId', async (req) => {
    const ctx = await requireAuth(req, auth);
    const familyId = id(req, 'familyId');
    await requireFamilyOwner(db, ctx.user.id, familyId);
    const input = parse(familyPatchSchema, req.body);
    const family = await db.family.update({
      where: { id: familyId },
      data: { name: input.name },
      select: { id: true, name: true },
    });
    return { family };
  });

  app.post('/api/families/:familyId/invites', async (req, reply) => {
    const ctx = await requireAuth(req, auth);
    const familyId = id(req, 'familyId');
    await requireFamilyOwner(db, ctx.user.id, familyId);
    const token = newToken();
    const expiresAt = new Date(Date.now() + INVITE_TTL_MS);
    await db.familyInvite.create({
      data: {
        tokenHash: hashToken(token),
        familyId,
        creatorId: ctx.user.id,
        expiresAt,
      },
    });
    return reply.code(201).send({
      token,
      familyId,
      expiresAt: expiresAt.toISOString(),
    });
  });

  app.post('/api/families/:familyId/invites/revoke', async (req) => {
    const ctx = await requireAuth(req, auth);
    const familyId = id(req, 'familyId');
    await requireFamilyOwner(db, ctx.user.id, familyId);
    const result = await db.familyInvite.deleteMany({
      where: { familyId, usedAt: null },
    });
    return { ok: true, revokedCount: result.count };
  });

  app.post(
    '/api/invites/preview',
    { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (req) => {
      const input = parse(invitePreviewSchema, req.body);
      const invite = await validateActiveInvite(db, hashToken(input.token), 410);
      return {
        familyId: invite.family.id,
        familyName: invite.family.name,
        expiresAt: invite.expiresAt.toISOString(),
      };
    },
  );

  app.post(
    '/api/invites/accept',
    { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (req, reply) => {
    const authCtx = await auth(req);

    if (authCtx) {
      const input = parse(inviteAcceptAuthedSchema, req.body);
      const tokenHash = hashToken(input.token);
      const result = await db.$transaction(async (tx) => {
        const invite = await tx.familyInvite.findUnique({
          where: { tokenHash },
          select: { familyId: true, usedAt: true, expiresAt: true },
        });
        if (!invite) throw new AppError(404, '邀请链接不存在或已失效');
        if (invite.usedAt) throw new AppError(409, '该邀请链接已被使用');
        if (invite.expiresAt.getTime() <= Date.now()) {
          throw new AppError(410, '该邀请链接已过期');
        }

        const existingMember = await tx.familyMember.findUnique({
          where: {
            familyId_userId: {
              familyId: invite.familyId,
              userId: authCtx.user.id,
            },
          },
          select: { role: true },
        });
        if (existingMember) {
          return { familyId: invite.familyId, alreadyMember: true };
        }

        await tx.$queryRaw`SELECT id FROM users WHERE id = ${authCtx.user.id}::uuid FOR UPDATE`;
        const familyCount = await tx.familyMember.count({
          where: { userId: authCtx.user.id },
        });
        if (familyCount >= 3) {
          throw new AppError(409, '每位家长最多可加入或创建 3 个家庭');
        }

        const now = new Date();
        const consumed = await tx.familyInvite.updateMany({
          where: { tokenHash, usedAt: null, expiresAt: { gt: now } },
          data: { usedAt: now },
        });
        if (consumed.count !== 1) {
          throw new AppError(409, '该邀请链接已被使用或已失效');
        }

        await tx.familyMember.create({
          data: {
            familyId: invite.familyId,
            userId: authCtx.user.id,
            role: 'parent',
          },
        });
        return { familyId: invite.familyId, alreadyMember: false };
      });

      return {
        authenticated: true,
        familyId: result.familyId,
        user: authCtx.user,
        csrfToken: authCtx.csrfToken,
        alreadyMember: result.alreadyMember,
      };
    }

    const input = parse(inviteAcceptRegisterSchema, req.body);
    const tokenHash = hashToken(input.token);
    await validateActiveInvite(db, tokenHash, 409);

    const existingUser = await db.user.findUnique({
      where: { email: input.email },
      select: { id: true },
    });
    if (existingUser) {
      throw new AppError(409, '该邮箱已注册，请先登录后再接受邀请');
    }

    const passwordHash = await hashPassword(storage, input.password);
    const sessionToken = newToken();
    const sessionTokenHash = hashToken(sessionToken);
    const csrfToken = newCsrfToken();
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

    const created = await db.$transaction(async (tx) => {
      const racedUser = await tx.user.findUnique({
        where: { email: input.email },
        select: { id: true },
      });
      if (racedUser) {
        throw new AppError(409, '该邮箱已注册，请先登录后再接受邀请');
      }

      const now = new Date();
      const consumed = await tx.familyInvite.updateMany({
        where: { tokenHash, usedAt: null, expiresAt: { gt: now } },
        data: { usedAt: now },
      });
      if (consumed.count !== 1) {
        const live = await tx.familyInvite.findUnique({
          where: { tokenHash },
          select: { usedAt: true, expiresAt: true },
        });
        if (!live) throw new AppError(404, '邀请链接不存在或已失效');
        if (live.usedAt) throw new AppError(409, '该邀请链接已被使用');
        throw new AppError(410, '该邀请链接已过期');
      }

      const invite = await tx.familyInvite.findUniqueOrThrow({
        where: { tokenHash },
        select: { familyId: true },
      });

      let user;
      try {
        user = await tx.user.create({
          data: {
            email: input.email,
            nickname: input.nickname,
            passwordHash,
            role: 'parent',
          },
          select: { id: true, email: true, nickname: true, role: true },
        });
      } catch (err) {
        if ((err as { code?: string }).code === 'P2002') {
          throw new AppError(409, '该邮箱已注册，请先登录后再接受邀请');
        }
        throw err;
      }

      await tx.familyMember.create({
        data: {
          familyId: invite.familyId,
          userId: user.id,
          role: 'parent',
        },
      });

      await tx.session.create({
        data: {
          userId: user.id,
          tokenHash: sessionTokenHash,
          csrfToken,
          expiresAt,
        },
      });

      return { familyId: invite.familyId, user };
    });

    reply.setCookie(cookieConfig.name, sessionToken, {
      ...cookieConfig.options,
      expires: expiresAt,
    });

    return {
      authenticated: true,
      familyId: created.familyId,
      user: created.user,
      csrfToken,
    };
  });

  app.post('/api/families/:familyId/members/:userId/remove', async (req) => {
    const ctx = await requireAuth(req, auth);
    const familyId = id(req, 'familyId');
    const targetUserId = id(req, 'userId');
    await requireFamilyOwner(db, ctx.user.id, familyId);
    if (targetUserId === ctx.user.id) {
      throw new AppError(400, '不能移除家庭创建者自己');
    }

    await db.$transaction(async (tx) => {
      await lockFamilyMembers(tx, familyId);

      const actor = await tx.familyMember.findUnique({
        where: { familyId_userId: { familyId, userId: ctx.user.id } },
        select: { role: true },
      });
      if (!actor || actor.role !== 'owner') {
        throw new AppError(403, '仅家庭创建者可执行此操作');
      }

      const target = await tx.familyMember.findUnique({
        where: { familyId_userId: { familyId, userId: targetUserId } },
        select: { role: true },
      });
      if (!target) throw new AppError(404, '家庭成员不存在');
      if (target.role !== 'parent') {
        throw new AppError(403, '不能移除家庭创建者');
      }

      await tx.child.updateMany({
        where: { familyId, parentId: targetUserId },
        data: { parentId: ctx.user.id, updatedAt: new Date() },
      });

      await tx.printJob.updateMany({
        where: {
          parentId: targetUserId,
          childIdRef: { familyId },
        },
        data: { parentId: ctx.user.id },
      });

      const deleted = await tx.familyMember.deleteMany({
        where: { familyId, userId: targetUserId, role: 'parent' },
      });
      if (deleted.count !== 1) {
        throw new AppError(409, '家庭成员状态已变更，请刷新重试');
      }
    });

    return { ok: true };
  });

  app.post('/api/families/:familyId/leave', async (req) => {
    const ctx = await requireAuth(req, auth);
    const familyId = id(req, 'familyId');
    const { role } = await requireFamilyMember(db, ctx.user.id, familyId);
    if (role === 'owner') {
      throw new AppError(409, '家庭创建者不能直接离开家庭，请先转让创建者权限');
    }

    await db.$transaction(async (tx) => {
      await lockFamilyMembers(tx, familyId);

      const actor = await tx.familyMember.findUnique({
        where: { familyId_userId: { familyId, userId: ctx.user.id } },
        select: { role: true },
      });
      if (!actor) throw new AppError(403, '无权访问该家庭');
      if (actor.role === 'owner') {
        throw new AppError(
          409,
          '家庭创建者不能直接离开家庭，请先转让创建者权限',
        );
      }

      const ownerMember = await tx.familyMember.findFirst({
        where: { familyId, role: 'owner' },
        select: { userId: true },
      });
      if (!ownerMember || ownerMember.userId === ctx.user.id) {
        throw new AppError(409, '未找到有效的其他家庭创建者，无法退出');
      }

      await tx.child.updateMany({
        where: { familyId, parentId: ctx.user.id },
        data: { parentId: ownerMember.userId, updatedAt: new Date() },
      });

      await tx.printJob.updateMany({
        where: {
          parentId: ctx.user.id,
          childIdRef: { familyId },
        },
        data: { parentId: ownerMember.userId },
      });

      const deleted = await tx.familyMember.deleteMany({
        where: { familyId, userId: ctx.user.id, role: 'parent' },
      });
      if (deleted.count !== 1) {
        throw new AppError(409, '家庭成员状态已变更，请刷新重试');
      }
    });

    return { ok: true };
  });

  app.post('/api/families/:familyId/transfer-owner', async (req) => {
    const ctx = await requireAuth(req, auth);
    const familyId = id(req, 'familyId');
    await requireFamilyOwner(db, ctx.user.id, familyId);
    const input = parse(familyTransferOwnerSchema, req.body);
    const targetUserId = (input.targetUserId ?? input.userId)!;
    if (targetUserId === ctx.user.id) {
      throw new AppError(400, '不能将创建者权限转让给自己');
    }

    await db.$transaction(async (tx) => {
      await lockFamilyMembers(tx, familyId);

      const actor = await tx.familyMember.findUnique({
        where: { familyId_userId: { familyId, userId: ctx.user.id } },
        select: { role: true },
      });
      if (!actor || actor.role !== 'owner') {
        throw new AppError(403, '仅家庭创建者可执行此操作');
      }

      const target = await tx.familyMember.findUnique({
        where: { familyId_userId: { familyId, userId: targetUserId } },
        select: { role: true },
      });
      if (!target) throw new AppError(404, '目标家庭成员不存在');

      // Demote current owner first to satisfy the one_owner_per_family partial unique index.
      await tx.familyMember.update({
        where: { familyId_userId: { familyId, userId: ctx.user.id } },
        data: { role: 'parent' },
      });
      await tx.familyMember.update({
        where: { familyId_userId: { familyId, userId: targetUserId } },
        data: { role: 'owner' },
      });
    });

    return { ok: true };
  });
}
