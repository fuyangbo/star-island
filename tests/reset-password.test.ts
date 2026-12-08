import { describe, expect, it } from 'vitest';
import argon2 from 'argon2';
import {
  parseResetArgs,
  resetParentPassword,
} from '../scripts/reset-parent-password.mjs';
import { testDatabase } from './support/database';

describe('reset-parent-password script', () => {
  it('parses CLI flags and falls back to env vars with lowercase email', () => {
    expect(
      parseResetArgs(['--email', 'Parent@Example.COM', '--password=NewPass1234'], {}),
    ).toEqual({
      email: 'parent@example.com',
      password: 'NewPass1234',
    });

    expect(
      parseResetArgs([], {
        RESET_EMAIL: '  MOM@Home.CN ',
        RESET_PASSWORD: 'SecretValue99',
      }),
    ).toEqual({
      email: 'mom@home.cn',
      password: 'SecretValue99',
    });
  });

  it('rejects invalid email or short password before touching the database', async () => {
    const fakeDb = {} as never;
    await expect(
      resetParentPassword(fakeDb, { email: 'not-an-email', password: 'ValidPassword1' }),
    ).rejects.toThrow('有效的家长邮箱');
    await expect(
      resetParentPassword(fakeDb, { email: 'a@b.cn', password: 'short' }),
    ).rejects.toThrow('不能少于 8 位');
    await expect(
      resetParentPassword(fakeDb, { email: 'a@b.cn', password: 'A'.repeat(129) }),
    ).rejects.toThrow('不能超过 128 位');
  });

  it('updates password hash with Argon2id and revokes all active sessions', async () => {
    const env = await testDatabase();
    try {
      const oldHash = await argon2.hash('OldPassword123', { type: argon2.argon2id });
      const user = await env.db.user.create({
        data: {
          email: 'reset-target@example.com',
          nickname: '测试家长',
          passwordHash: oldHash,
        },
      });
      await env.db.session.create({
        data: {
          userId: user.id,
          tokenHash: 'session-hash-to-revoke-1',
          csrfToken: 'csrf-1',
          expiresAt: new Date(Date.now() + 3600_000),
        },
      });

      const result = await resetParentPassword(env.db, {
        email: 'RESET-TARGET@EXAMPLE.COM',
        password: 'BrandNewPassword!99',
      });

      expect(result.email).toBe('reset-target@example.com');
      expect(result.revokedSessions).toBe(1);

      const updated = await env.db.user.findUniqueOrThrow({
        where: { id: user.id },
      });
      expect(await argon2.verify(updated.passwordHash, 'BrandNewPassword!99')).toBe(
        true,
      );
      expect(await argon2.verify(updated.passwordHash, 'OldPassword123')).toBe(
        false,
      );
      expect(
        await env.db.session.count({ where: { userId: user.id } }),
      ).toBe(0);
    } finally {
      await env.close();
    }
  });
});
