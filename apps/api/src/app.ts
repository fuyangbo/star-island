import { registerEditing } from './modules/editing.js';
import { registerReviews } from './modules/reviews.js';
import { registerPrinting } from './modules/printing.js';
import { registerAccount } from './modules/account.js';
import { registerAnalysis, type Enqueue } from './modules/analysis.js';
import Fastify from 'fastify';
import type { PrismaClient } from '@prisma/client';
import { registerPaperRoutes } from './modules/papers.js';
import { ImageStorage } from './storage/images.js';
import { AppError } from './modules/errors.js';
import cookie from '@fastify/cookie';
import rateLimit from '@fastify/rate-limit';
import argon2 from 'argon2';
import { loginSchema, childSchema } from '@math/shared';
import { hashToken, newToken, type AuthStore } from './auth/store.js';

type Options = {
  enqueue?: Enqueue;
  store: AuthStore;
  db?: PrismaClient;
  storageRoot?: string;
  origin: string;
  secureCookie?: boolean;
  logger?: boolean;
  redisHealth?: () => Promise<unknown>;
};
export async function buildApp({
  store,
  enqueue,
  db,
  storageRoot,
  origin,
  secureCookie = false,
  logger = false,
  redisHealth,
}: Options) {
  const app = Fastify({
    logger: logger
      ? {
          redact: [
            'req.headers.cookie',
            'req.headers.authorization',
            'req.body.password',
            'req.body.apiKey',
            'req.body.currentPassword',
            'req.body.newPassword',
            'res.headers.set-cookie',
          ],
        }
      : false,
    bodyLimit: 65536,
    trustProxy: false,
  });
  await app.register(cookie);
  await app.register(rateLimit, { global: false });
  // Always verify an Argon2 hash, including an unknown user, to reduce account enumeration.
  const dummyHash = await argon2.hash(newToken(), {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });
  const cookieOptions = {
    path: '/',
    httpOnly: true,
    sameSite: 'strict' as const,
    secure: secureCookie,
  };
  const authenticate = async (token: string | undefined) => {
    if (!token) return null;
    const session = await store.getSession(hashToken(token));
    if (!session) return null;
    if (session.expiresAt.getTime() <= Date.now()) {
      await store.deleteSession(hashToken(token));
      return null;
    }
    return session.user;
  };
  app.addHook('onRequest', async (req, reply) => {
    if (
      ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) &&
      req.headers.origin !== origin
    ) {
      return reply
        .code(403)
        .send({ message: '请求来源无效，请从应用页面操作' });
    }
  });
  app.setErrorHandler((error, req, reply) => {
    if (error instanceof AppError)
      return reply.code(error.statusCode).send({ message: error.message });
    const failure = error as { code?: string; statusCode?: number };
    if (failure.code === 'P2002')
      return reply
        .code(409)
        .send({ message: '重复提交或内容已更新，请刷新重试' });
    req.log.error({ code: failure.code }, 'request failed');
    reply
      .code(
        failure.statusCode && failure.statusCode < 500
          ? failure.statusCode
          : 500,
      )
      .send({
        message:
          failure.statusCode === 429
            ? '尝试过于频繁，请稍后再试'
            : '请求失败，请稍后重试',
      });
  });
  app.get('/api/health', async () => ({
    status: 'ok',
    service: 'math-api',
    phase: db ? 2 : 1,
  }));
  app.get('/api/ready', async (_req, reply) => {
    try {
      await store.health();
      if (redisHealth) await redisHealth();
      return { status: 'ready' };
    } catch {
      return reply.code(503).send({ status: 'unavailable' });
    }
  });
  app.post(
    '/api/auth/login',
    { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const input = loginSchema.safeParse(req.body);
      if (!input.success)
        return reply.code(400).send({ message: '请输入有效邮箱和8–128位密码' });
      const user = await store.findUser(input.data.email);
      const valid = await new ImageStorage('').exclusive(() =>
        argon2.verify(user?.passwordHash ?? dummyHash, input.data.password),
      );
      if (!user || !valid)
        return reply.code(401).send({ message: '邮箱或密码错误' });
      const token = newToken();
      const expiresAt = new Date(Date.now() + 7 * 86400000);
      await store.createSession(user.id, hashToken(token), expiresAt);
      const previous = req.cookies.math_session;
      if (previous) await store.deleteSession(hashToken(previous));
      reply
        .header('Cache-Control', 'no-store')
        .setCookie('math_session', token, {
          ...cookieOptions,
          expires: expiresAt,
        });
      return { user: { id: user.id, email: user.email } };
    },
  );
  app.get('/api/auth/me', async (req, reply) => {
    reply.header('Cache-Control', 'no-store');
    const user = await authenticate(req.cookies.math_session);
    return user ? { user } : reply.code(401).send({ message: '请先登录' });
  });
  app.post('/api/auth/logout', async (req, reply) => {
    if (req.cookies.math_session)
      await store.deleteSession(hashToken(req.cookies.math_session));
    return reply.clearCookie('math_session', cookieOptions).code(204).send();
  });
  app.get('/api/children', async (req, reply) => {
    reply.header('Cache-Control', 'no-store');
    const user = await authenticate(req.cookies.math_session);
    if (!user) return reply.code(401).send({ message: '请先登录' });
    return { children: await store.children(user.id) };
  });
  app.post('/api/children', async (req, reply) => {
    const user = await authenticate(req.cookies.math_session);
    if (!user) return reply.code(401).send({ message: '请先登录' });
    const input = childSchema.safeParse(req.body);
    if (!input.success)
      return reply.code(400).send({ message: '请填写昵称和1–9年级' });
    return reply
      .code(201)
      .send({ child: await store.createChild(user.id, input.data) });
  });
  if (db) {
    const storage = new ImageStorage(
      storageRoot ?? process.env.PRIVATE_STORAGE_PATH ?? './data/private',
    );
    await registerPaperRoutes(app, db, authenticate, storage);
    await registerReviews(app, db, authenticate);
    await registerEditing(app, db, authenticate);
    await registerPrinting(app, db, authenticate, storage.root);
    await registerAccount(app, db, authenticate, storage);
    await registerAnalysis(app, db, authenticate, storage.root, enqueue);
    app.addHook('onSend', async (req, reply) => {
      if (req.url.startsWith('/api/'))
        reply.header('Cache-Control', 'no-store');
    });
  }
  return app;
}
