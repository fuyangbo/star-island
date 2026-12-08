import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { randomUUID } from 'node:crypto';
import argon2 from 'argon2';
import { buildApp } from '../apps/api/src/app';
import { newCsrfToken, type AuthStore } from '../apps/api/src/auth/store';

const origin = 'http://127.0.0.1:5186';
const parent = {
  id: randomUUID(),
  email: 'parent@example.test',
  nickname: '爸爸',
  role: 'parent',
};
const other = {
  id: randomUUID(),
  email: 'other@example.test',
  nickname: '妈妈',
  role: 'parent',
};
const password = 'test-only-password-123';

let app: Awaited<ReturnType<typeof buildApp>>;
let hashes: Map<string, string>;
let nicknames: Map<string, string>;
let sessions: Map<
  string,
  { userId: string; csrfToken: string; expiresAt: Date }
>;

beforeEach(async () => {
  sessions = new Map();
  const initialHash = await argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });
  hashes = new Map([
    [parent.id, initialHash],
    [other.id, initialHash],
  ]);
  nicknames = new Map([
    [parent.id, parent.nickname],
    [other.id, other.nickname],
  ]);

  const store: AuthStore = {
    findUser: async (email) => {
      const user = [parent, other].find((p) => p.email === email);
      if (!user) return null;
      return {
        ...user,
        nickname: nicknames.get(user.id) ?? user.nickname,
        passwordHash: hashes.get(user.id)!,
      };
    },
    findUserById: async (userId) => {
      const user = [parent, other].find((p) => p.id === userId);
      if (!user) return null;
      return {
        ...user,
        nickname: nicknames.get(user.id) ?? user.nickname,
        passwordHash: hashes.get(user.id)!,
      };
    },
    createSession: async (
      userId,
      tokenHash,
      expiresAt,
      csrfToken = newCsrfToken(),
    ) => {
      sessions.set(tokenHash, { userId, csrfToken, expiresAt });
      return { csrfToken };
    },
    getSession: async (tokenHash) => {
      const s = sessions.get(tokenHash);
      if (!s) return null;
      const user = s.userId === parent.id ? parent : other;
      return {
        user: { ...user, nickname: nicknames.get(user.id) ?? user.nickname },
        csrfToken: s.csrfToken,
        expiresAt: s.expiresAt,
      };
    },
    touchSession: async (tokenHash, expiresAt) => {
      const s = sessions.get(tokenHash);
      if (s) s.expiresAt = expiresAt;
    },
    deleteSession: async (key) => {
      sessions.delete(key);
    },
    rotatePasswordSessions: async (
      userId,
      passwordHash,
      tokenHash,
      expiresAt,
      csrfToken,
    ) => {
      hashes.set(userId, passwordHash);
      for (const [k, v] of sessions.entries()) {
        if (v.userId === userId) sessions.delete(k);
      }
      sessions.set(tokenHash, { userId, csrfToken, expiresAt });
    },
    updateNickname: async (userId, nickname) => {
      nicknames.set(userId, nickname);
      const user = userId === parent.id ? parent : other;
      return { ...user, nickname };
    },
    getMeData: async () => ({ families: [], children: [] }),
    health: async () => {},
  };
  app = await buildApp({ store, origin });
});

afterEach(async () => {
  await app.close();
});

const login = async (email = parent.email, pwd = password) =>
  app.inject({
    method: 'POST',
    url: '/api/auth/login',
    headers: { origin },
    payload: { email, password: pwd },
  });

function cookie(response: Awaited<ReturnType<typeof login>>) {
  return String(response.headers['set-cookie']).split(';')[0]!;
}

describe('parent authentication', () => {
  it('is healthy, returns 200 guest on /api/auth/me, and disables public registration', async () => {
    expect((await app.inject('/api/health')).statusCode).toBe(200);
    const guest = await app.inject('/api/auth/me');
    expect(guest.statusCode).toBe(200);
    expect(guest.json()).toEqual({
      authenticated: false,
      user: null,
      families: [],
      children: [],
      csrfToken: '',
    });
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/auth/register',
          headers: { origin },
          payload: { email: 'stranger@example.test', password },
        })
      ).statusCode,
    ).toBe(404);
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

  it('stores hashed session tokens, uses 30d Lax cookies, enforces CSRF and revokes logout', async () => {
    const response = await login();
    expect(response.statusCode).toBe(200);
    const header = String(response.headers['set-cookie']);
    expect(header).toContain('star_session=');
    expect(header).toContain('HttpOnly');
    expect(header).toContain('SameSite=Lax');
    expect(header).toContain('Max-Age=2592000');
    expect(header).not.toContain('Secure');

    const key = cookie(response);
    expect([...sessions.keys()][0]).not.toEqual(key.split('=')[1]);

    const me = await app.inject({
      url: '/api/auth/me',
      headers: { cookie: key },
    });
    expect(me.statusCode).toBe(200);
    expect(me.headers['cache-control']).toBe('no-store');
    const csrfToken = me.json().csrfToken as string;
    expect(me.json()).toEqual({
      authenticated: true,
      user: parent,
      families: [],
      children: [],
      csrfToken,
    });

    // Logout without CSRF token -> 403
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/auth/logout',
          headers: { origin, cookie: key },
        })
      ).statusCode,
    ).toBe(403);

    // Logout with valid CSRF token -> 204
    const logout = await app.inject({
      method: 'POST',
      url: '/api/auth/logout',
      headers: { origin, cookie: key, 'x-csrf-token': csrfToken },
    });
    expect(logout.statusCode).toBe(204);

    const afterLogout = await app.inject({
      url: '/api/auth/me',
      headers: { cookie: key },
    });
    expect(afterLogout.statusCode).toBe(200);
    expect(afterLogout.json().authenticated).toBe(false);
  });

  it('rejects CSRF including missing Origin and cross-site forms', async () => {
    for (const headers of [{}, { origin: 'https://attacker.test' }]) {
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
    }
  });

  it('rejects expired and forged sessions', async () => {
    const response = await login();
    for (const session of sessions.values()) session.expiresAt = new Date(0);
    const expired = await app.inject({
      url: '/api/auth/me',
      headers: { cookie: cookie(response) },
    });
    expect(expired.statusCode).toBe(200);
    expect(expired.json().authenticated).toBe(false);

    const forged = await app.inject({
      url: '/api/auth/me',
      headers: { cookie: 'star_session=forged' },
    });
    expect(forged.statusCode).toBe(200);
    expect(forged.json().authenticated).toBe(false);
  });

  it('limits login attempts', async () => {
    for (let i = 0; i < 5; i++) await login('missing@example.test');
    expect((await login()).statusCode).toBe(429);
  });

  it('rejects wrong password and rotates existing session', async () => {
    expect((await login(parent.email, 'a-wrong-password-123')).statusCode).toBe(
      401,
    );
    const first = cookie(await login());
    const rotated = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: { origin, cookie: first },
      payload: { email: parent.email, password },
    });
    expect(rotated.statusCode).toBe(200);
    const oldMe = await app.inject({
      url: '/api/auth/me',
      headers: { cookie: first },
    });
    expect(oldMe.statusCode).toBe(200);
    expect(oldMe.json().authenticated).toBe(false);
  });

  it('trusts Docker bridge proxy X-Forwarded-For without cross-client 429 false positives', async () => {
    for (let i = 0; i < 5; i++) {
      const fail = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        remoteAddress: '172.18.0.1',
        headers: { origin, 'x-forwarded-for': '203.0.113.10' },
        payload: { email: parent.email, password: 'a-wrong-password-123' },
      });
      expect(fail.statusCode).toBe(401);
    }

    const blockedClientA = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      remoteAddress: '172.18.0.1',
      headers: { origin, 'x-forwarded-for': '203.0.113.10' },
      payload: { email: parent.email, password },
    });
    expect(blockedClientA.statusCode).toBe(429);

    // Different client IP behind the same Docker bridge proxy must not be falsely rate-limited.
    const allowedClientB = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      remoteAddress: '172.18.0.1',
      headers: { origin, 'x-forwarded-for': '198.51.100.22' },
      payload: { email: parent.email, password },
    });
    expect(allowedClientB.statusCode).toBe(200);

    // Untrusted proxy IP cannot spoof X-Forwarded-For to bypass rate limit.
    for (let i = 0; i < 5; i++) {
      await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        remoteAddress: '198.51.100.99',
        headers: { origin, 'x-forwarded-for': `192.0.2.${i + 1}` },
        payload: { email: parent.email, password: 'a-wrong-password-123' },
      });
    }
    const spoofBlocked = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      remoteAddress: '198.51.100.99',
      headers: { origin, 'x-forwarded-for': '192.0.2.99' },
      payload: { email: parent.email, password },
    });
    expect(spoofBlocked.statusCode).toBe(429);
  });
});
