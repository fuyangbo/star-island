import { timingSafeEqual } from 'node:crypto';
import Fastify, { type FastifyRequest } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import cookie from '@fastify/cookie';
import rateLimit from '@fastify/rate-limit';
import { loginSchema, passwordChangeSchema, profileSchema } from '@math/shared';
import {
  dummyPasswordHash,
  hashPassword,
  verifyPassword,
} from './auth/password.js';
import {
  SESSION_MAX_AGE_SECONDS,
  SESSION_RENEW_THRESHOLD_MS,
  SESSION_TTL_MS,
  hashToken,
  newCsrfToken,
  newToken,
  type AuthStore,
} from './auth/store.js';
import { registerAccount } from './modules/account.js';
import { registerAnalysis, type Enqueue } from './modules/analysis.js';
import { registerChildren } from './modules/children.js';
import {
  parse,
  requireAuth,
  type AuthContext,
  type AuthResolver,
} from './modules/context.js';
import { registerEditing } from './modules/editing.js';
import {
  registerEnglishRoutes,
  type EnglishAssetsConfig,
} from './modules/english.js';
import { AppError } from './modules/errors.js';
import {
  registerFamilies,
  type SessionCookieConfig,
} from './modules/families.js';
import { registerPaperRoutes } from './modules/papers.js';
import { registerPortalRoutes } from './modules/portal.js';
import { registerPrinting } from './modules/printing.js';
import { registerReviews } from './modules/reviews.js';
import { ImageStorage } from './storage/images.js';

type Options = {
  enqueue?: Enqueue;
  store: AuthStore;
  db?: PrismaClient;
  storageRoot?: string;
  englishAssets?: EnglishAssetsConfig;
  origin: string;
  secureCookie?: boolean;
  logger?: boolean;
  redisHealth?: () => Promise<unknown>;
};

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const SLIDE_SKIP_PATHS = new Set([
  '/api/auth/login',
  '/api/auth/logout',
  '/api/auth/password',
]);

function constantTimeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

export async function buildApp({
  store,
  enqueue,
  db,
  storageRoot,
  englishAssets,
  origin,
  secureCookie = false,
  logger = false,
  redisHealth,
}: Options) {
  const parsedTrustProxy = process.env.TRUST_PROXY
    ? process.env.TRUST_PROXY.split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : [];
  const trustProxy: string[] =
    parsedTrustProxy.length > 0
      ? parsedTrustProxy
      : ['127.0.0.1', '::1', '172.16.0.0/12'];

  const app = Fastify({
    logger: logger
      ? {
          redact: [
            'req.headers.cookie',
            'req.headers.authorization',
            'req.headers["x-csrf-token"]',
            'req.body.password',
            'req.body.apiKey',
            'req.body.currentPassword',
            'req.body.newPassword',
            'req.body.token',
            'res.headers["set-cookie"]',
          ],
        }
      : false,
    bodyLimit: 256 * 1024,
    trustProxy,
  });

  await app.register(cookie);
  await app.register(rateLimit, { global: false });

  const storage = new ImageStorage(
    storageRoot ?? process.env.PRIVATE_STORAGE_PATH ?? './data/private',
  );

  // Always verify an Argon2 hash, including an unknown user, to reduce account enumeration.
  const dummyHash = await dummyPasswordHash(newToken());

  const cookieName = secureCookie ? '__Host-star_session' : 'star_session';
  const cookieConfig: SessionCookieConfig = {
    name: cookieName,
    options: {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      secure: secureCookie,
      maxAge: SESSION_MAX_AGE_SECONDS,
    },
  };
  const clearCookieOptions = {
    path: '/',
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: secureCookie,
  };

  const requestAuthCache = new WeakMap<
    FastifyRequest,
    Promise<AuthContext | null>
  >();

  const resolveAuth = (req: FastifyRequest): Promise<AuthContext | null> => {
    const cached = requestAuthCache.get(req);
    if (cached) return cached;

    const promise = (async (): Promise<AuthContext | null> => {
      const rawToken = req.cookies[cookieName];
      if (!rawToken) return null;
      const sessionTokenHash = hashToken(rawToken);
      const session = await store.getSession(sessionTokenHash);
      if (!session) return null;
      if (session.expiresAt.getTime() <= Date.now()) {
        await store.deleteSession(sessionTokenHash);
        return null;
      }
      return {
        user: session.user,
        sessionTokenHash,
        csrfToken: session.csrfToken,
        expiresAt: session.expiresAt,
      };
    })();

    requestAuthCache.set(req, promise);
    return promise;
  };

  const authResolver: AuthResolver = resolveAuth;

  app.addHook('onRequest', async (req, reply) => {
    const mutating = !SAFE_METHODS.has(req.method);
    if (mutating && req.headers.origin !== origin) {
      return reply
        .code(403)
        .send({ message: '请求来源无效，请从应用页面操作' });
    }

    const pathname = req.url.split('?')[0] ?? req.url;
    const authCtx = await resolveAuth(req);

    if (mutating) {
      const csrfExempt =
        pathname === '/api/auth/login' ||
        pathname === '/api/invites/preview' ||
        (pathname === '/api/invites/accept' && !authCtx);
      if (authCtx && !csrfExempt) {
        const headerToken = req.headers['x-csrf-token'];
        if (
          typeof headerToken !== 'string' ||
          !constantTimeEquals(headerToken, authCtx.csrfToken)
        ) {
          return reply
            .code(403)
            .send({ message: '安全令牌无效，请刷新页面后重试' });
        }
      }
    }

    if (
      authCtx &&
      !SLIDE_SKIP_PATHS.has(pathname) &&
      authCtx.expiresAt.getTime() - Date.now() < SESSION_RENEW_THRESHOLD_MS
    ) {
      const newExpiresAt = new Date(Date.now() + SESSION_TTL_MS);
      await store.touchSession(authCtx.sessionTokenHash, newExpiresAt);
      authCtx.expiresAt = newExpiresAt;
      const rawToken = req.cookies[cookieName];
      if (rawToken) {
        reply.setCookie(cookieName, rawToken, {
          ...cookieConfig.options,
          expires: newExpiresAt,
        });
      }
    }
  });

  app.addHook('onSend', async (req, reply) => {
    if (req.url.startsWith('/api/') && !reply.hasHeader('Cache-Control')) {
      reply.header('Cache-Control', 'no-store');
    }
  });

  app.setErrorHandler((error, req, reply) => {
    if (error instanceof AppError) {
      return reply.code(error.statusCode).send({ message: error.message });
    }
    const failure = error as { code?: string; statusCode?: number };
    if (failure.code === 'P2002') {
      return reply
        .code(409)
        .send({ message: '重复提交或内容已更新，请刷新重试' });
    }
    req.log.error({ code: failure.code }, 'request failed');
    return reply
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
    service: 'star-api',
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

  app.get('/api/auth/me', async (req) => {
    const authCtx = await resolveAuth(req);
    if (!authCtx) {
      return {
        authenticated: false,
        user: null,
        families: [],
        children: [],
        csrfToken: '',
      };
    }
    const { families, children } = await store.getMeData(authCtx.user.id);
    return {
      authenticated: true,
      user: authCtx.user,
      families,
      children,
      csrfToken: authCtx.csrfToken,
    };
  });

  app.post(
    '/api/auth/login',
    { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const input = loginSchema.safeParse(req.body);
      if (!input.success) {
        return reply.code(400).send({ message: '请输入有效邮箱和8–128位密码' });
      }
      const user = await store.findUser(input.data.email);
      const valid = await verifyPassword(
        storage,
        user?.passwordHash ?? dummyHash,
        input.data.password,
      );
      if (!user || !valid) {
        return reply.code(401).send({ message: '邮箱或密码错误' });
      }

      const token = newToken();
      const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
      const { csrfToken } = await store.createSession(
        user.id,
        hashToken(token),
        expiresAt,
      );

      const previous = req.cookies[cookieName];
      if (previous) await store.deleteSession(hashToken(previous));

      reply.setCookie(cookieName, token, {
        ...cookieConfig.options,
        expires: expiresAt,
      });

      return {
        user: {
          id: user.id,
          email: user.email,
          nickname: user.nickname,
          role: user.role,
        },
        csrfToken,
      };
    },
  );

  app.post('/api/auth/logout', async (req, reply) => {
    const rawToken = req.cookies[cookieName];
    if (rawToken) await store.deleteSession(hashToken(rawToken));
    return reply.clearCookie(cookieName, clearCookieOptions).code(204).send();
  });

  app.post(
    '/api/auth/password',
    { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const ctx = await requireAuth(req, authResolver);
      const input = parse(passwordChangeSchema, req.body);
      const user = await store.findUserById(ctx.user.id);
      if (
        !user ||
        !(await verifyPassword(
          storage,
          user.passwordHash,
          input.currentPassword,
        ))
      ) {
        throw new AppError(403, '当前密码错误');
      }

      const passwordHash = await hashPassword(storage, input.newPassword);
      const newSessionToken = newToken();
      const newCsrf = newCsrfToken();
      const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

      await store.rotatePasswordSessions(
        ctx.user.id,
        passwordHash,
        hashToken(newSessionToken),
        expiresAt,
        newCsrf,
      );

      reply.setCookie(cookieName, newSessionToken, {
        ...cookieConfig.options,
        expires: expiresAt,
      });
      return { ok: true, csrfToken: newCsrf };
    },
  );

  app.patch('/api/auth/profile', async (req) => {
    const ctx = await requireAuth(req, authResolver);
    const input = parse(profileSchema, req.body);
    const user = await store.updateNickname(ctx.user.id, input.nickname);
    return { user };
  });

  if (db) {
    const resolvedEnglishAssets: EnglishAssetsConfig = englishAssets ?? {
      textbookPath:
        process.env.TEXTBOOK_PATH ?? '/app/data/english-assets/textbook',
      textbookAudioPath:
        process.env.TEXTBOOK_AUDIO_PATH ??
        '/app/data/english-assets/textbook-audio',
    };
    await registerFamilies(app, db, authResolver, storage, cookieConfig);
    await registerChildren(app, db, authResolver, storage);
    await registerPaperRoutes(app, db, authResolver, storage);
    await registerReviews(app, db, authResolver);
    await registerEditing(app, db, authResolver);
    await registerPrinting(app, db, authResolver, storage.root);
    await registerAccount(app, db, authResolver, storage);
    await registerAnalysis(app, db, authResolver, storage.root, enqueue);
    await registerEnglishRoutes(app, db, authResolver, resolvedEnglishAssets);
    await registerPortalRoutes(app, db, authResolver);
  }

  return app;
}
