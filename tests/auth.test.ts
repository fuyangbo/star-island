import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { randomUUID } from 'node:crypto';
import argon2 from 'argon2';
import { buildApp } from '../apps/api/src/app';
import type { AuthStore } from '../apps/api/src/auth/store';
const origin = 'http://127.0.0.1:5186';
const parent = { id: randomUUID(), email: 'parent@example.test' };
const other = { id: randomUUID(), email: 'other@example.test' };
const password = 'test-only-password-123';
let app: Awaited<ReturnType<typeof buildApp>>;
let sessions: Map<string, { userId: string; expiresAt: Date }>;
let children: {
  id: string;
  parentId: string;
  nickname: string;
  grade: number;
  textbookVersion: string | null;
}[];
beforeEach(async () => {
  sessions = new Map();
  children = [];
  const hash = await argon2.hash(password);
  const store: AuthStore = {
    findUser: async (email) => {
      const user = [parent, other].find((p) => p.email === email);
      return user ? { ...user, passwordHash: hash } : null;
    },
    createSession: async (userId, tokenHash, expiresAt) => {
      sessions.set(tokenHash, { userId, expiresAt });
    },
    getSession: async (tokenHash) => {
      const s = sessions.get(tokenHash);
      if (!s) return null;
      return {
        user: s.userId === parent.id ? parent : other,
        expiresAt: s.expiresAt,
      };
    },
    deleteSession: async (key) => {
      sessions.delete(key);
    },
    children: async (id) => children.filter((c) => c.parentId === id),
    createChild: async (parentId, data) => {
      const child = {
        id: randomUUID(),
        parentId,
        ...data,
        textbookVersion: data.textbookVersion ?? null,
      };
      children.push(child);
      return child;
    },
    health: async () => {},
  };
  app = await buildApp({ store, origin });
});
afterEach(async () => {
  await app.close();
});
const login = async (email = parent.email) =>
  app.inject({
    method: 'POST',
    url: '/api/auth/login',
    headers: { origin },
    payload: { email, password },
  });
function cookie(response: Awaited<ReturnType<typeof login>>) {
  return String(response.headers['set-cookie']).split(';')[0]!;
}
describe('parent authentication', () => {
  it('is healthy but protects private routes', async () => {
    expect((await app.inject('/api/health')).statusCode).toBe(200);
    expect((await app.inject('/api/auth/me')).statusCode).toBe(401);
    expect((await app.inject('/api/children')).statusCode).toBe(401);
  });
  it('rejects invalid inputs and unknown users with generic errors', async () => {
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/auth/login',
          headers: { origin },
          payload: { email: 'bad', password: 'short' },
        })
      ).statusCode,
    ).toBe(400);
    const response = await login('missing@example.test');
    expect(response.statusCode).toBe(401);
    expect(response.json()).toEqual({ message: '邮箱或密码错误' });
  });
  it('stores hashed session tokens, uses private cookies and revokes logout', async () => {
    const response = await login();
    expect(response.statusCode).toBe(200);
    const header = String(response.headers['set-cookie']);
    expect(header).toContain('HttpOnly');
    expect(header).toContain('SameSite=Strict');
    expect(header).not.toContain('Secure');
    const key = cookie(response);
    expect([...sessions.keys()][0]).not.toEqual(key.split('=')[1]);
    const me = await app.inject({
      url: '/api/auth/me',
      headers: { cookie: key },
    });
    expect(me.json()).toEqual({ user: parent });
    expect(me.headers['cache-control']).toBe('no-store');
    await app.inject({
      method: 'POST',
      url: '/api/auth/logout',
      headers: { origin, cookie: key },
    });
    expect(
      (await app.inject({ url: '/api/auth/me', headers: { cookie: key } }))
        .statusCode,
    ).toBe(401);
  });
  it('rejects CSRF including missing Origin and cross-site forms', async () => {
    for (const headers of [{}, { origin: 'https://attacker.test' }])
      expect(
        (
          await app.inject({
            method: 'POST',
            url: '/api/auth/login',
            headers,
            payload: { email: parent.email, password },
          })
        ).statusCode,
      ).toBe(403);
  });
  it('rejects expired and forged sessions', async () => {
    const response = await login();
    for (const session of sessions.values()) session.expiresAt = new Date(0);
    expect(
      (
        await app.inject({
          url: '/api/auth/me',
          headers: { cookie: cookie(response) },
        })
      ).statusCode,
    ).toBe(401);
    expect(
      (
        await app.inject({
          url: '/api/auth/me',
          headers: { cookie: 'math_session=forged' },
        })
      ).statusCode,
    ).toBe(401);
  });
  it('isolates children and refuses forged parentId', async () => {
    const a = cookie(await login());
    const b = cookie(await login(other.email));
    const created = await app.inject({
      method: 'POST',
      url: '/api/children',
      headers: { origin, cookie: a },
      payload: { nickname: '小岛', grade: 4 },
    });
    expect(created.statusCode).toBe(201);
    expect(
      (
        await app.inject({ url: '/api/children', headers: { cookie: a } })
      ).json().children,
    ).toHaveLength(1);
    expect(
      (
        await app.inject({ url: '/api/children', headers: { cookie: b } })
      ).json().children,
    ).toHaveLength(0);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/children',
          headers: { origin, cookie: b },
          payload: { nickname: '越权', grade: 4, parentId: parent.id },
        })
      ).statusCode,
    ).toBe(400);
  });
  it('limits login attempts', async () => {
    for (let i = 0; i < 5; i++) await login('missing@example.test');
    expect((await login()).statusCode).toBe(429);
  });
  it('rejects wrong password and rotates existing session', async () => {
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/auth/login',
          headers: { origin },
          payload: { email: parent.email, password: 'a-wrong-password-123' },
        })
      ).statusCode,
    ).toBe(401);
    const first = cookie(await login());
    const rotated = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: { origin, cookie: first },
      payload: { email: parent.email, password },
    });
    expect(rotated.statusCode).toBe(200);
    expect(
      (await app.inject({ url: '/api/auth/me', headers: { cookie: first } }))
        .statusCode,
    ).toBe(401);
  });
});
