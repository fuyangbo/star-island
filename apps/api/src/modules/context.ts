import type { FastifyRequest } from 'fastify';
import type { Prisma, PrismaClient } from '@prisma/client';
import { z } from 'zod';
import type { Parent } from '@math/shared';
import { AppError } from './errors.js';
export type Authenticate = (
  token: string | undefined,
) => Promise<Parent | null>;
export function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const p = schema.safeParse(value);
  if (!p.success) throw new AppError(400, '填写内容无效，请检查必填项');
  return p.data;
}
export function id(req: FastifyRequest, name = 'id') {
  return parse(z.uuid(), (req.params as Record<string, string>)[name]);
}
export async function owner(req: FastifyRequest, auth: Authenticate) {
  const p = await auth(req.cookies.math_session);
  if (!p) throw new AppError(401, '请先登录');
  return p.id;
}
export async function ownQuestion(
  db: Prisma.TransactionClient | PrismaClient,
  qid: string,
  parentId: string,
) {
  const q = await db.question.findFirst({
    where: { id: qid, paperIdRef: { childIdRef: { parentId } } },
  });
  if (!q) throw new AppError(404, '题目不存在');
  return q;
}
export async function lockPaper(db: Prisma.TransactionClient, paperId: string) {
  await db.$queryRaw`SELECT id FROM papers WHERE id=${paperId}::uuid FOR UPDATE`;
}
