import {
  beforeAll,
  afterAll,
  beforeEach,
  afterEach,
  describe,
  it,
  expect,
} from 'vitest';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import argon2 from 'argon2';
import { buildApp } from '../apps/api/src/app';
import { hashToken, prismaStore } from '../apps/api/src/auth/store';
import { testDatabase } from './support/database';

const origin = 'http://127.0.0.1:5186';
const password = 'test-only-password-123';

let env: Awaited<ReturnType<typeof testDatabase>>;
let app: Awaited<ReturnType<typeof buildApp>>;

async function resetDb() {
  await env.db.familyInvite.deleteMany();
  await env.db.familyMember.deleteMany();
  await env.db.printJob.deleteMany();
  await env.db.paper.deleteMany();
  await env.db.child.deleteMany();
  await env.db.family.deleteMany();
  await env.db.session.deleteMany();
  await env.db.user.deleteMany();
}

async function seedOwner(
  email = 'dad@example.test',
  nickname = '爸爸',
  familyName = '小米家',
) {
  const passwordHash = await argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });
  const user = await env.db.user.create({
    data: { email, nickname, passwordHash },
  });
  const family = await env.db.family.create({
    data: { name: familyName },
  });
  await env.db.familyMember.create({
    data: { familyId: family.id, userId: user.id, role: 'owner' },
  });
  return { user, family };
}

function cookiePair(res: { headers: Record<string, unknown> }) {
  const raw = res.headers['set-cookie'];
  const first = Array.isArray(raw) ? raw[0] : raw;
  return String(first).split(';')[0]!;
}

beforeAll(async () => {
  env = await testDatabase();
}, 30000);

afterAll(async () => {
  await env?.close();
});

beforeEach(async () => {
  await resetDb();
  app = await buildApp({
    store: prismaStore(env.db),
    db: env.db,
    storageRoot: join(env.root, 'private'),
    origin,
  });
});

afterEach(async () => {
  await app?.close();
});

describe('unified auth, 30d sliding session, csrf, family & children', () => {
  it('test_auth_me_returns_200_guest_when_logged_out_and_no_public_register', async () => {
    const me = await app.inject({ url: '/api/auth/me' });
    expect(me.statusCode).toBe(200);
    expect(me.headers['cache-control']).toBe('no-store');
    expect(me.json()).toEqual({
      authenticated: false,
      user: null,
      families: [],
      children: [],
      csrfToken: '',
    });

    const forged = await app.inject({
      url: '/api/auth/me',
      headers: { cookie: 'star_session=forged-token' },
    });
    expect(forged.statusCode).toBe(200);
    expect(forged.json()).toEqual({
      authenticated: false,
      user: null,
      families: [],
      children: [],
      csrfToken: '',
    });

    const reg = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      headers: { origin },
      payload: { email: 'new@example.test', password },
    });
    expect(reg.statusCode).toBe(404);
  });

  it('test_login_sets_30day_lax_cookie_and_enforces_origin_plus_csrf', async () => {
    const { user, family } = await seedOwner();

    const loginRes = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: { origin },
      payload: { email: user.email, password },
    });
    expect(loginRes.statusCode).toBe(200);

    const setCookie = String(loginRes.headers['set-cookie']);
    expect(setCookie).toContain('star_session=');
    expect(setCookie).toContain('Max-Age=2592000');
    expect(setCookie).toContain('SameSite=Lax');
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('Path=/');
    expect(setCookie).not.toContain('Secure');

    const cookie = cookiePair(loginRes);
    const meRes = await app.inject({
      url: '/api/auth/me',
      headers: { cookie },
    });
    expect(meRes.statusCode).toBe(200);
    const meBody = meRes.json();
    expect(meBody.authenticated).toBe(true);
    expect(meBody.user).toEqual({
      id: user.id,
      email: user.email,
      nickname: '爸爸',
      role: 'parent',
    });
    expect(meBody.families).toHaveLength(1);
    expect(meBody.families[0]).toMatchObject({
      id: family.id,
      name: '小米家',
      role: 'owner',
    });
    expect(meBody.csrfToken).toMatch(/^[a-f0-9]{64}$/);

    // Missing Origin -> 403
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/children',
          headers: { cookie, 'x-csrf-token': meBody.csrfToken },
          payload: { nickname: '小米', grade: 4 },
        })
      ).statusCode,
    ).toBe(403);

    // Forged Origin -> 403
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/children',
          headers: {
            origin: 'https://evil.example',
            cookie,
            'x-csrf-token': meBody.csrfToken,
          },
          payload: { nickname: '小米', grade: 4 },
        })
      ).statusCode,
    ).toBe(403);

    // Missing X-CSRF-Token -> 403
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/children',
          headers: { origin, cookie },
          payload: { nickname: '小米', grade: 4 },
        })
      ).statusCode,
    ).toBe(403);

    // Invalid X-CSRF-Token -> 403
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/children',
          headers: { origin, cookie, 'x-csrf-token': '0'.repeat(64) },
          payload: { nickname: '小米', grade: 4 },
        })
      ).statusCode,
    ).toBe(403);

    // Valid Origin + X-CSRF-Token -> 201
    const created = await app.inject({
      method: 'POST',
      url: '/api/children',
      headers: { origin, cookie, 'x-csrf-token': meBody.csrfToken },
      payload: { nickname: '小米', grade: 4 },
    });
    expect(created.statusCode).toBe(201);
    expect(created.json().child).toMatchObject({
      familyId: family.id,
      nickname: '小米',
      grade: 4,
    });

    // Secure cookie app emits __Host-star_session with Secure
    const secureApp = await buildApp({
      store: prismaStore(env.db),
      db: env.db,
      storageRoot: join(env.root, 'private'),
      origin,
      secureCookie: true,
    });
    try {
      const secureLogin = await secureApp.inject({
        method: 'POST',
        url: '/api/auth/login',
        headers: { origin },
        payload: { email: user.email, password },
      });
      expect(secureLogin.statusCode).toBe(200);
      const secureHeader = String(secureLogin.headers['set-cookie']);
      expect(secureHeader).toContain('__Host-star_session=');
      expect(secureHeader).toContain('Secure');
      expect(secureHeader).toContain('Max-Age=2592000');
      expect(secureHeader).toContain('SameSite=Lax');
      expect(secureHeader).toContain('HttpOnly');
      expect(secureHeader).toContain('Path=/');
    } finally {
      await secureApp.close();
    }
  });

  it('test_sliding_session_renewal_when_under_15_days', async () => {
    const { user } = await seedOwner();
    const loginRes = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: { origin },
      payload: { email: user.email, password },
    });
    const cookie = cookiePair(loginRes);
    const rawToken = cookie.split('=')[1]!;
    const tokenHash = hashToken(rawToken);

    // Fresh 30-day session (>= 15d remaining) should NOT emit Set-Cookie on GET /api/auth/me
    const freshMe = await app.inject({
      url: '/api/auth/me',
      headers: { cookie },
    });
    expect(freshMe.statusCode).toBe(200);
    expect(freshMe.headers['set-cookie']).toBeUndefined();

    // Set expires_at to 10 days from now (< 15 days)
    const tenDaysFromNow = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
    await env.db.session.update({
      where: { tokenHash },
      data: { expiresAt: tenDaysFromNow },
    });

    const beforeCall = Date.now();
    const renewedMe = await app.inject({
      url: '/api/auth/me',
      headers: { cookie },
    });
    expect(renewedMe.statusCode).toBe(200);
    expect(renewedMe.json().authenticated).toBe(true);

    const refreshedSetCookie = String(renewedMe.headers['set-cookie']);
    expect(refreshedSetCookie).toContain(`star_session=${rawToken}`);
    expect(refreshedSetCookie).toContain('Max-Age=2592000');

    const updatedSession = await env.db.session.findUniqueOrThrow({
      where: { tokenHash },
    });
    const expectedMin = beforeCall + 29 * 24 * 60 * 60 * 1000;
    expect(updatedSession.expiresAt.getTime()).toBeGreaterThan(expectedMin);
  });

  it('test_invite_accept_registers_new_parent_and_enforces_owner_only_delete_child', async () => {
    const { user: ownerUser, family } = await seedOwner();

    const ownerLogin = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: { origin },
      payload: { email: ownerUser.email, password },
    });
    const ownerCookie = cookiePair(ownerLogin);
    const ownerCsrf = ownerLogin.json().csrfToken as string;

    // Create child
    const childRes = await app.inject({
      method: 'POST',
      url: '/api/children',
      headers: { origin, cookie: ownerCookie, 'x-csrf-token': ownerCsrf },
      payload: { nickname: '小米', grade: 4 },
    });
    expect(childRes.statusCode).toBe(201);
    const childId = childRes.json().child.id as string;

    // Create private files (page image + print pdf) linked to this child
    const storageRoot = join(env.root, 'private');
    await mkdir(join(storageRoot, 'prints'), { recursive: true });
    const origKey = `${randomUUID()}.bin`;
    const prevKey = `${randomUUID()}.jpg`;
    await writeFile(join(storageRoot, origKey), 'orig-bytes');
    await writeFile(join(storageRoot, prevKey), 'prev-bytes');

    const paper = await env.db.paper.create({
      data: { childId, title: '期中试卷', status: 'processing' },
    });
    await env.db.paperPage.create({
      data: {
        paperId: paper.id,
        pageNo: 1,
        originalFilePath: origKey,
        processingFilePath: prevKey,
        checksumSha256: 'a'.repeat(64),
      },
    });
    const jobId = randomUUID();
    const wsPdf = `${jobId}-worksheet.pdf`;
    const ansPdf = `${jobId}-answers.pdf`;
    await writeFile(join(storageRoot, 'prints', wsPdf), '%PDF-1.4');
    await writeFile(join(storageRoot, 'prints', ansPdf), '%PDF-1.4');
    await env.db.printJob.create({
      data: {
        id: jobId,
        parentId: ownerUser.id,
        childId,
        status: 'ready',
        questionIds: [],
        cleanPrintVerified: true,
        worksheetPdfPath: wsPdf,
        answersPdfPath: ansPdf,
      },
    });

    // Owner generates 24h one-time invite
    const inviteRes = await app.inject({
      method: 'POST',
      url: `/api/families/${family.id}/invites`,
      headers: { origin, cookie: ownerCookie, 'x-csrf-token': ownerCsrf },
    });
    expect(inviteRes.statusCode).toBe(201);
    const inviteToken = inviteRes.json().token as string;
    expect(inviteToken.length).toBeGreaterThan(20);

    // Unauthenticated preview
    const previewRes = await app.inject({
      method: 'POST',
      url: '/api/invites/preview',
      headers: { origin },
      payload: { token: inviteToken },
    });
    expect(previewRes.statusCode).toBe(200);
    expect(previewRes.json()).toMatchObject({
      familyId: family.id,
      familyName: '小米家',
    });

    // Existing email cannot consume invite when unauthenticated -> 409 and invite remains usable
    const conflictAccept = await app.inject({
      method: 'POST',
      url: '/api/invites/accept',
      headers: { origin },
      payload: {
        token: inviteToken,
        email: ownerUser.email,
        nickname: '重复邮箱',
        password,
      },
    });
    expect(conflictAccept.statusCode).toBe(409);

    // Unauthenticated new parent accepts invite -> atomic user + member + 30d session
    const momPassword = 'mom-only-password-456';
    const acceptRes = await app.inject({
      method: 'POST',
      url: '/api/invites/accept',
      headers: { origin },
      payload: {
        token: inviteToken,
        email: 'mom@example.test',
        nickname: '妈妈',
        password: momPassword,
      },
    });
    expect(acceptRes.statusCode).toBe(200);
    const acceptBody = acceptRes.json();
    expect(acceptBody.authenticated).toBe(true);
    expect(acceptBody.familyId).toBe(family.id);
    expect(acceptBody.user).toMatchObject({
      email: 'mom@example.test',
      nickname: '妈妈',
      role: 'parent',
    });
    expect(acceptBody.csrfToken).toMatch(/^[a-f0-9]{64}$/);
    const momCookie = cookiePair(acceptRes);
    const momCsrf = acceptBody.csrfToken as string;
    expect(String(acceptRes.headers['set-cookie'])).toContain(
      'Max-Age=2592000',
    );

    // Reusing consumed invite token -> 409/404
    const replayRes = await app.inject({
      method: 'POST',
      url: '/api/invites/accept',
      headers: { origin },
      payload: {
        token: inviteToken,
        email: 'third@example.test',
        nickname: '路人',
        password: momPassword,
      },
    });
    expect([404, 409]).toContain(replayRes.statusCode);

    // Logged-in accept WITHOUT X-CSRF-Token MUST be rejected with 403 (Pre-flight Ruling 5)
    const loggedInNoCsrf = await app.inject({
      method: 'POST',
      url: '/api/invites/accept',
      headers: { origin, cookie: momCookie },
      payload: { token: inviteToken },
    });
    expect(loggedInNoCsrf.statusCode).toBe(403);

    // Invited parent sees the family child
    const momChildren = await app.inject({
      url: '/api/children',
      headers: { cookie: momCookie },
    });
    expect(momChildren.statusCode).toBe(200);
    expect(momChildren.json().children).toHaveLength(1);
    expect(momChildren.json().children[0].id).toBe(childId);

    // Invited parent can edit child nickname/grade
    const patchChild = await app.inject({
      method: 'PATCH',
      url: `/api/children/${childId}`,
      headers: { origin, cookie: momCookie, 'x-csrf-token': momCsrf },
      payload: { grade: 5 },
    });
    expect(patchChild.statusCode).toBe(200);
    expect(patchChild.json().child.grade).toBe(5);

    // Invited parent CANNOT delete child even with their own correct password + DELETE confirm -> 403
    const momDelete = await app.inject({
      method: 'DELETE',
      url: `/api/children/${childId}`,
      headers: { origin, cookie: momCookie, 'x-csrf-token': momCsrf },
      payload: { password: momPassword, confirm: 'DELETE' },
    });
    expect(momDelete.statusCode).toBe(403);

    // Owner with wrong password -> 403
    const badPwDelete = await app.inject({
      method: 'DELETE',
      url: `/api/children/${childId}`,
      headers: { origin, cookie: ownerCookie, 'x-csrf-token': ownerCsrf },
      payload: { password: 'wrong-password-123', confirm: 'DELETE' },
    });
    expect(badPwDelete.statusCode).toBe(403);

    // Owner blocked with 409 while paper is analyzing/processing
    const analyzingDelete = await app.inject({
      method: 'DELETE',
      url: `/api/children/${childId}`,
      headers: { origin, cookie: ownerCookie, 'x-csrf-token': ownerCsrf },
      payload: { password, confirm: 'DELETE' },
    });
    expect(analyzingDelete.statusCode).toBe(409);

    // Mark paper completed; owner deletes child -> 200 and cleans DB + private files
    await env.db.paper.update({
      where: { id: paper.id },
      data: { status: 'completed' },
    });
    const ownerDelete = await app.inject({
      method: 'DELETE',
      url: `/api/children/${childId}`,
      headers: { origin, cookie: ownerCookie, 'x-csrf-token': ownerCsrf },
      payload: { password, confirm: 'DELETE' },
    });
    expect(ownerDelete.statusCode).toBe(200);
    expect(await env.db.child.count({ where: { id: childId } })).toBe(0);
    expect(await env.db.paper.count({ where: { id: paper.id } })).toBe(0);
    expect(await env.db.printJob.count({ where: { id: jobId } })).toBe(0);

    for (const removedPath of [
      join(storageRoot, origKey),
      join(storageRoot, prevKey),
      join(storageRoot, 'prints', wsPdf),
      join(storageRoot, 'prints', ansPdf),
    ]) {
      await expect(stat(removedPath)).rejects.toThrow();
    }
  });

  it('test_change_password_revokes_other_sessions_and_preserves_security', async () => {
    const { user } = await seedOwner();

    const loginA = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: { origin },
      payload: { email: user.email, password },
    });
    const cookieA = cookiePair(loginA);
    const csrfA = loginA.json().csrfToken as string;

    const loginB = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: { origin },
      payload: { email: user.email, password },
    });
    const cookieB = cookiePair(loginB);

    // Wrong current password -> 403
    const badChange = await app.inject({
      method: 'POST',
      url: '/api/auth/password',
      headers: { origin, cookie: cookieA, 'x-csrf-token': csrfA },
      payload: {
        currentPassword: 'wrong-password-123',
        newPassword: 'new-password-789',
      },
    });
    expect(badChange.statusCode).toBe(403);

    // Correct current password -> 200 + rotated session cookie + revokes old sessions
    const newPassword = 'new-password-789';
    const okChange = await app.inject({
      method: 'POST',
      url: '/api/auth/password',
      headers: { origin, cookie: cookieA, 'x-csrf-token': csrfA },
      payload: { currentPassword: password, newPassword },
    });
    expect(okChange.statusCode).toBe(200);
    const rotatedCookie = cookiePair(okChange);
    const rotatedCsrf = okChange.json().csrfToken as string;
    expect(rotatedCookie).not.toBe(cookieA);
    expect(rotatedCsrf).toMatch(/^[a-f0-9]{64}$/);
    expect(rotatedCsrf).not.toBe(csrfA);

    // Both old sessions A and B are immediately revoked
    expect(
      (
        await app.inject({ url: '/api/auth/me', headers: { cookie: cookieA } })
      ).json().authenticated,
    ).toBe(false);
    expect(
      (
        await app.inject({ url: '/api/auth/me', headers: { cookie: cookieB } })
      ).json().authenticated,
    ).toBe(false);
    expect(
      (
        await app.inject({
          url: '/api/children',
          headers: { cookie: cookieB },
        })
      ).statusCode,
    ).toBe(401);

    // New rotated session works with new CSRF token
    const profileRes = await app.inject({
      method: 'PATCH',
      url: '/api/auth/profile',
      headers: { origin, cookie: rotatedCookie, 'x-csrf-token': rotatedCsrf },
      payload: { nickname: '大爸爸' },
    });
    expect(profileRes.statusCode).toBe(200);
    expect(profileRes.json().user.nickname).toBe('大爸爸');

    // Old password rejected, new password accepted
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/auth/login',
          headers: { origin },
          payload: { email: user.email, password },
        })
      ).statusCode,
    ).toBe(401);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/auth/login',
          headers: { origin },
          payload: { email: user.email, password: newPassword },
        })
      ).statusCode,
    ).toBe(200);
  });

  it('test_family_roles_transfer_owner_remove_leave_and_revoke', async () => {
    const { user: dad, family } = await seedOwner();
    const momHash = await argon2.hash(password, {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
    const mom = await env.db.user.create({
      data: {
        email: 'mom@example.test',
        nickname: '妈妈',
        passwordHash: momHash,
      },
    });

    const dadLogin = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: { origin },
      payload: { email: dad.email, password },
    });
    const dadCookie = cookiePair(dadLogin);
    const dadCsrf = dadLogin.json().csrfToken as string;

    const momLogin = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: { origin },
      payload: { email: mom.email, password },
    });
    const momCookie = cookiePair(momLogin);
    const momCsrf = momLogin.json().csrfToken as string;

    // Owner creates and revokes an invite
    const inv1 = await app.inject({
      method: 'POST',
      url: `/api/families/${family.id}/invites`,
      headers: { origin, cookie: dadCookie, 'x-csrf-token': dadCsrf },
    });
    const token1 = inv1.json().token as string;
    const revokeRes = await app.inject({
      method: 'POST',
      url: `/api/families/${family.id}/invites/revoke`,
      headers: { origin, cookie: dadCookie, 'x-csrf-token': dadCsrf },
    });
    expect(revokeRes.statusCode).toBe(200);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/invites/preview',
          headers: { origin },
          payload: { token: token1 },
        })
      ).statusCode,
    ).toBe(404);

    // Owner creates second invite; logged-in mom accepts with CSRF
    const inv2 = await app.inject({
      method: 'POST',
      url: `/api/families/${family.id}/invites`,
      headers: { origin, cookie: dadCookie, 'x-csrf-token': dadCsrf },
    });
    const token2 = inv2.json().token as string;

    const momAccept = await app.inject({
      method: 'POST',
      url: '/api/invites/accept',
      headers: { origin, cookie: momCookie, 'x-csrf-token': momCsrf },
      payload: { token: token2 },
    });
    expect(momAccept.statusCode).toBe(200);

    // Mom creates a child (parentId = mom.id)
    const momChild = await app.inject({
      method: 'POST',
      url: '/api/children',
      headers: { origin, cookie: momCookie, 'x-csrf-token': momCsrf },
      payload: { familyId: family.id, nickname: '小宝', grade: 2 },
    });
    expect(momChild.statusCode).toBe(201);
    const childId = momChild.json().child.id as string;

    // Owner cannot leave directly -> 409
    expect(
      (
        await app.inject({
          method: 'POST',
          url: `/api/families/${family.id}/leave`,
          headers: { origin, cookie: dadCookie, 'x-csrf-token': dadCsrf },
        })
      ).statusCode,
    ).toBe(409);

    // Mom cannot rename family or transfer owner -> 403
    expect(
      (
        await app.inject({
          method: 'PATCH',
          url: `/api/families/${family.id}`,
          headers: { origin, cookie: momCookie, 'x-csrf-token': momCsrf },
          payload: { name: '新家名' },
        })
      ).statusCode,
    ).toBe(403);

    // Owner transfers ownership to mom atomically (satisfies one_owner_per_family)
    const transfer = await app.inject({
      method: 'POST',
      url: `/api/families/${family.id}/transfer-owner`,
      headers: { origin, cookie: dadCookie, 'x-csrf-token': dadCsrf },
      payload: { userId: mom.id },
    });
    expect(transfer.statusCode).toBe(200);

    // Mom (now owner) renames family and removes dad (now parent)
    expect(
      (
        await app.inject({
          method: 'PATCH',
          url: `/api/families/${family.id}`,
          headers: { origin, cookie: momCookie, 'x-csrf-token': momCsrf },
          payload: { name: '快乐家庭' },
        })
      ).statusCode,
    ).toBe(200);

    // Dad creates a child before being removed; removing dad reassigns child.parentId to mom (owner)
    const dadChild = await app.inject({
      method: 'POST',
      url: '/api/children',
      headers: { origin, cookie: dadCookie, 'x-csrf-token': dadCsrf },
      payload: { familyId: family.id, nickname: '二宝', grade: 1 },
    });
    expect(dadChild.statusCode).toBe(201);
    const dadChildId = dadChild.json().child.id as string;

    const removeDad = await app.inject({
      method: 'POST',
      url: `/api/families/${family.id}/members/${dad.id}/remove`,
      headers: { origin, cookie: momCookie, 'x-csrf-token': momCsrf },
    });
    expect(removeDad.statusCode).toBe(200);
    expect(
      (await env.db.child.findUniqueOrThrow({ where: { id: dadChildId } }))
        .parentId,
    ).toBe(mom.id);
    expect(
      (await env.db.child.findUniqueOrThrow({ where: { id: childId } }))
        .parentId,
    ).toBe(mom.id);

    // Dad no longer has a family, so POST /api/children MUST NOT implicitly create a family -> 403
    const noFamilyChild = await app.inject({
      method: 'POST',
      url: '/api/children',
      headers: { origin, cookie: dadCookie, 'x-csrf-token': dadCsrf },
      payload: { nickname: '孤儿家庭测试', grade: 3 },
    });
    expect(noFamilyChild.statusCode).toBe(403);
    expect(await env.db.familyMember.count({ where: { userId: dad.id } })).toBe(
      0,
    );
  });

  it('test_cross_family_isolation_leave_concurrent_invite_cleanup_and_body_limit', async () => {
    const { user: dad, family: famA } = await seedOwner(
      'fam-a@example.test',
      '甲爸',
      '甲家',
    );
    const { user: outsider, family: famB } = await seedOwner(
      'fam-b@example.test',
      '乙爸',
      '乙家',
    );

    const dadLogin = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: { origin },
      payload: { email: dad.email, password },
    });
    const dadCookie = cookiePair(dadLogin);
    const dadCsrf = dadLogin.json().csrfToken as string;

    const outLogin = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: { origin },
      payload: { email: outsider.email, password },
    });
    const outCookie = cookiePair(outLogin);
    const outCsrf = outLogin.json().csrfToken as string;

    // Cross-family isolation & forged parentId rejection
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/children',
          headers: { origin, cookie: dadCookie, 'x-csrf-token': dadCsrf },
          payload: { nickname: '越权字段', grade: 4, parentId: outsider.id },
        })
      ).statusCode,
    ).toBe(400);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/children',
          headers: { origin, cookie: outCookie, 'x-csrf-token': outCsrf },
          payload: { familyId: famA.id, nickname: '跨家插入', grade: 4 },
        })
      ).statusCode,
    ).toBe(403);

    const famAChildRes = await app.inject({
      method: 'POST',
      url: '/api/children',
      headers: { origin, cookie: dadCookie, 'x-csrf-token': dadCsrf },
      payload: { nickname: '甲娃', grade: 4 },
    });
    expect(famAChildRes.statusCode).toBe(201);
    const famAChildId = famAChildRes.json().child.id as string;

    expect(
      (
        await app.inject({
          url: `/api/families/${famA.id}`,
          headers: { cookie: outCookie },
        })
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await app.inject({
          method: 'PATCH',
          url: `/api/children/${famAChildId}`,
          headers: { origin, cookie: outCookie, 'x-csrf-token': outCsrf },
          payload: { nickname: '篡改' },
        })
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await app.inject({
          url: '/api/children',
          headers: { cookie: outCookie },
        })
      ).json().children,
    ).toHaveLength(0);

    // Body limit 256 KiB enforced
    const oversized = await app.inject({
      method: 'PATCH',
      url: '/api/auth/profile',
      headers: { origin, cookie: dadCookie, 'x-csrf-token': dadCsrf },
      payload: { nickname: 'x'.repeat(300 * 1024) },
    });
    expect(oversized.statusCode).toBe(413);

    // Already-member accept does NOT consume invite, then concurrent new-user accept allows only 1 winner
    const inv = await app.inject({
      method: 'POST',
      url: `/api/families/${famA.id}/invites`,
      headers: { origin, cookie: dadCookie, 'x-csrf-token': dadCsrf },
    });
    const invToken = inv.json().token as string;

    const selfAccept = await app.inject({
      method: 'POST',
      url: '/api/invites/accept',
      headers: { origin, cookie: dadCookie, 'x-csrf-token': dadCsrf },
      payload: { token: invToken },
    });
    expect(selfAccept.statusCode).toBe(200);
    expect(selfAccept.json().alreadyMember).toBe(true);
    expect(
      (
        await env.db.familyInvite.findUniqueOrThrow({
          where: { tokenHash: hashToken(invToken) },
        })
      ).usedAt,
    ).toBeNull();

    // Concurrent race on unused invite (pre-seed a fresh app instance so rateLimit/exclusive lock tests DB atomicity)
    const [r1, r2] = await Promise.all([
      app.inject({
        method: 'POST',
        url: '/api/invites/accept',
        headers: { origin },
        payload: {
          token: invToken,
          email: 'race1@example.test',
          nickname: '竞态1',
          password,
        },
      }),
      app.inject({
        method: 'POST',
        url: '/api/invites/accept',
        headers: { origin },
        payload: {
          token: invToken,
          email: 'race2@example.test',
          nickname: '竞态2',
          password,
        },
      }),
    ]);
    const codes = [r1.statusCode, r2.statusCode].sort();
    expect(
      [200, 409].every((c, idx) => codes[idx] === c) || codes[1] === 429,
    ).toBe(true);
    expect(codes[0]).toBe(200);

    // Concurrent authenticated invite race hits DB conditional update directly -> strictly [200, 409]
    const { user: raceUser } = await seedOwner(
      'fam-c@example.test',
      '丙爸',
      '丙家',
    );
    const raceLogin = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: { origin },
      payload: { email: raceUser.email, password },
    });
    const raceCookie = cookiePair(raceLogin);
    const raceCsrf = raceLogin.json().csrfToken as string;
    const invRace = await app.inject({
      method: 'POST',
      url: `/api/families/${famA.id}/invites`,
      headers: { origin, cookie: dadCookie, 'x-csrf-token': dadCsrf },
    });
    const [a1, a2] = await Promise.all([
      app.inject({
        method: 'POST',
        url: '/api/invites/accept',
        headers: { origin, cookie: outCookie, 'x-csrf-token': outCsrf },
        payload: { token: invRace.json().token },
      }),
      app.inject({
        method: 'POST',
        url: '/api/invites/accept',
        headers: { origin, cookie: raceCookie, 'x-csrf-token': raceCsrf },
        payload: { token: invRace.json().token },
      }),
    ]);
    expect([a1.statusCode, a2.statusCode].sort()).toEqual([200, 409]);
    // Clean up membership if outCookie won, so the next step tests outCookie joining fresh
    await env.db.familyMember.deleteMany({
      where: { familyId: famA.id, userId: { in: [outsider.id, raceUser.id] } },
    });

    // Outsider joins famA via fresh invite, creates child, then leaves -> child.parentId reassigned to dad (owner)
    const inv2 = await app.inject({
      method: 'POST',
      url: `/api/families/${famA.id}/invites`,
      headers: { origin, cookie: dadCookie, 'x-csrf-token': dadCsrf },
    });
    const joinRes = await app.inject({
      method: 'POST',
      url: '/api/invites/accept',
      headers: { origin },
      payload: { token: inv2.json().token },
    });
    expect(joinRes.statusCode).toBe(400); // unauthenticated missing email/nickname/password

    const authedJoin = await app.inject({
      method: 'POST',
      url: '/api/invites/accept',
      headers: { origin, cookie: outCookie, 'x-csrf-token': outCsrf },
      payload: { token: inv2.json().token },
    });
    expect(authedJoin.statusCode).toBe(200);

    const outChildInA = await app.inject({
      method: 'POST',
      url: '/api/children',
      headers: { origin, cookie: outCookie, 'x-csrf-token': outCsrf },
      payload: { familyId: famA.id, nickname: '乙在甲家建的娃', grade: 3 },
    });
    expect(outChildInA.statusCode).toBe(201);
    const outChildInAId = outChildInA.json().child.id as string;

    const leaveRes = await app.inject({
      method: 'POST',
      url: `/api/families/${famA.id}/leave`,
      headers: { origin, cookie: outCookie, 'x-csrf-token': outCsrf },
    });
    expect(leaveRes.statusCode).toBe(200);
    expect(
      (await env.db.child.findUniqueOrThrow({ where: { id: outChildInAId } }))
        .parentId,
    ).toBe(dad.id);
    expect(
      (
        await app.inject({
          url: '/api/children',
          headers: { cookie: outCookie },
        })
      ).json().children,
    ).toHaveLength(0);

    // Lazy throttled cleanup on a fresh store instance cleans expired sessions and >7d invites
    const eightDaysAgo = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);
    const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
    const expiredSessHash = hashToken('expired-sess');
    const oldInviteHash = hashToken('old-invite');
    const recentExpiredInviteHash = hashToken('recent-expired-invite');

    await env.db.session.create({
      data: {
        userId: dad.id,
        tokenHash: expiredSessHash,
        csrfToken: 'a'.repeat(64),
        expiresAt: twoDaysAgo,
      },
    });
    await env.db.familyInvite.createMany({
      data: [
        {
          tokenHash: oldInviteHash,
          familyId: famB.id,
          creatorId: outsider.id,
          expiresAt: eightDaysAgo,
        },
        {
          tokenHash: recentExpiredInviteHash,
          familyId: famB.id,
          creatorId: outsider.id,
          expiresAt: twoDaysAgo,
        },
      ],
    });

    const freshApp = await buildApp({
      store: prismaStore(env.db),
      db: env.db,
      storageRoot: join(env.root, 'private'),
      origin,
    });
    try {
      await freshApp.inject({
        url: '/api/auth/me',
        headers: { cookie: dadCookie },
      });
      expect(
        await env.db.session.findUnique({
          where: { tokenHash: expiredSessHash },
        }),
      ).toBeNull();
      expect(
        await env.db.familyInvite.findUnique({
          where: { tokenHash: oldInviteHash },
        }),
      ).toBeNull();
      expect(
        await env.db.familyInvite.findUnique({
          where: { tokenHash: recentExpiredInviteHash },
        }),
      ).not.toBeNull();
    } finally {
      await freshApp.close();
    }
  });

  it('test_concurrent_transfer_owner_vs_remove_and_leave_preserves_single_owner', async () => {
    const { user: dad, family } = await seedOwner(
      'tx-dad@example.test',
      '锁爸爸',
      '并发家庭',
    );
    const momHash = await argon2.hash(password, {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
    const mom = await env.db.user.create({
      data: {
        email: 'tx-mom@example.test',
        nickname: '锁妈妈',
        passwordHash: momHash,
      },
    });
    await env.db.familyMember.create({
      data: { familyId: family.id, userId: mom.id, role: 'parent' },
    });
    const child = await env.db.child.create({
      data: {
        familyId: family.id,
        parentId: mom.id,
        nickname: '并发娃',
        grade: 4,
      },
    });

    const dadLogin = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: { origin },
      payload: { email: dad.email, password },
    });
    const dadCookie = cookiePair(dadLogin);
    const dadCsrf = dadLogin.json().csrfToken as string;

    const momLogin = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: { origin },
      payload: { email: mom.email, password },
    });
    const momCookie = cookiePair(momLogin);
    const momCsrf = momLogin.json().csrfToken as string;

    // 1. Deterministic READ COMMITTED race: hold lock during ownership transfer while remove & leave pass pre-tx checks and wait on FOR UPDATE.
    let signalLocked!: () => void;
    const lockedPromise = new Promise<void>((resolve) => {
      signalLocked = resolve;
    });
    let releaseCommit!: () => void;
    const commitGate = new Promise<void>((resolve) => {
      releaseCommit = resolve;
    });

    const transferTx = env.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT user_id FROM family_members WHERE family_id = ${family.id}::uuid ORDER BY user_id ASC FOR UPDATE`;
      signalLocked();
      await commitGate;
      await tx.familyMember.update({
        where: { familyId_userId: { familyId: family.id, userId: dad.id } },
        data: { role: 'parent' },
      });
      await tx.familyMember.update({
        where: { familyId_userId: { familyId: family.id, userId: mom.id } },
        data: { role: 'owner' },
      });
    });

    await lockedPromise;

    const removePromise = app.inject({
      method: 'POST',
      url: `/api/families/${family.id}/members/${mom.id}/remove`,
      headers: { origin, cookie: dadCookie, 'x-csrf-token': dadCsrf },
    });
    const leavePromise = app.inject({
      method: 'POST',
      url: `/api/families/${family.id}/leave`,
      headers: { origin, cookie: momCookie, 'x-csrf-token': momCsrf },
    });

    const deadline = Date.now() + 3000;
    while (Date.now() < deadline) {
      const waiting = await env.db.$queryRaw<{ count: bigint }[]>`
        SELECT count(*) AS count
        FROM pg_stat_activity
        WHERE state = 'active'
          AND wait_event_type = 'Lock'
          AND query LIKE '%family_members%'
      `;
      if (Number(waiting[0]?.count ?? 0) >= 2) break;
      await new Promise((r) => setTimeout(r, 15));
    }

    releaseCommit();
    const [, removeRes, leaveRes] = await Promise.all([
      transferTx,
      removePromise,
      leavePromise,
    ]);

    expect(removeRes.statusCode).toBe(403);
    expect(leaveRes.statusCode).toBe(409);

    const membersAfterOverlap = await env.db.familyMember.findMany({
      where: { familyId: family.id },
      orderBy: { role: 'asc' },
    });
    expect(membersAfterOverlap.map((m) => [m.userId, m.role])).toEqual([
      [mom.id, 'owner'],
      [dad.id, 'parent'],
    ]);
    expect(
      (await env.db.child.findUniqueOrThrow({ where: { id: child.id } }))
        .parentId,
    ).toBe(mom.id);

    // 2. HTTP-level concurrent transfer-owner (mom -> dad) vs leave (dad): one succeeds, one fails cleanly, single owner preserved.
    const [httpTransfer, httpLeave] = await Promise.all([
      app.inject({
        method: 'POST',
        url: `/api/families/${family.id}/transfer-owner`,
        headers: { origin, cookie: momCookie, 'x-csrf-token': momCsrf },
        payload: { userId: dad.id },
      }),
      app.inject({
        method: 'POST',
        url: `/api/families/${family.id}/leave`,
        headers: { origin, cookie: dadCookie, 'x-csrf-token': dadCsrf },
      }),
    ]);

    const sortedCodes = [httpTransfer.statusCode, httpLeave.statusCode].sort();
    expect(
      (sortedCodes[0] === 200 && sortedCodes[1] === 409) ||
        (sortedCodes[0] === 200 && sortedCodes[1] === 404),
    ).toBe(true);

    const owners = await env.db.familyMember.findMany({
      where: { familyId: family.id, role: 'owner' },
    });
    expect(owners).toHaveLength(1);
    const remainingMembers = await env.db.familyMember.findMany({
      where: { familyId: family.id },
    });
    const liveChild = await env.db.child.findUniqueOrThrow({
      where: { id: child.id },
    });
    expect(remainingMembers.some((m) => m.userId === liveChild.parentId)).toBe(
      true,
    );
  });

  it('test_zero_family_self_healing_creation_limit_3_and_print_job_reassignment_on_leave_or_remove', async () => {
    const { user: dad, family: famA } = await seedOwner(
      'm03-dad@example.test',
      '甲爸',
      '主家庭A',
    );
    const { user: mom, family: famB } = await seedOwner(
      'm03-mom@example.test',
      '妈妈',
      '妈妈原家B',
    );

    const dadLogin = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: { origin },
      payload: { email: dad.email, password },
    });
    const dadCookie = cookiePair(dadLogin);
    const dadCsrf = dadLogin.json().csrfToken as string;

    const momLogin = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: { origin },
      payload: { email: mom.email, password },
    });
    const momCookie = cookiePair(momLogin);
    const momCsrf = momLogin.json().csrfToken as string;

    // Unauthenticated POST /api/families -> 401
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/families',
          headers: { origin },
          payload: { name: '未登录家' },
        })
      ).statusCode,
    ).toBe(401);

    // Put dad into 0-family state (simulating all memberships removed)
    await env.db.familyMember.deleteMany({ where: { userId: dad.id } });
    const zeroMe = await app.inject({
      url: '/api/auth/me',
      headers: { cookie: dadCookie },
    });
    expect(zeroMe.json().families).toHaveLength(0);

    // 1st family created with default name (0 -> 1) -> self-heals child creation
    const create1 = await app.inject({
      method: 'POST',
      url: '/api/families',
      headers: { origin, cookie: dadCookie, 'x-csrf-token': dadCsrf },
      payload: {},
    });
    expect(create1.statusCode).toBe(201);
    const healedFamId = create1.json().family.id as string;
    expect(create1.json().family.name).toBe('甲爸的家庭');
    expect(create1.json().family.role).toBe('owner');
    expect(create1.json().family.members[0].userId).toBe(dad.id);

    const childAfterHeal = await app.inject({
      method: 'POST',
      url: '/api/children',
      headers: { origin, cookie: dadCookie, 'x-csrf-token': dadCsrf },
      payload: { nickname: '自愈娃', grade: 4 },
    });
    expect(childAfterHeal.statusCode).toBe(201);
    const childAId = childAfterHeal.json().child.id as string;

    // 2nd and 3rd families succeed; 4th family hits < 3 limit (409)
    const create2 = await app.inject({
      method: 'POST',
      url: '/api/families',
      headers: { origin, cookie: dadCookie, 'x-csrf-token': dadCsrf },
      payload: { name: '二宝小屋' },
    });
    expect(create2.statusCode).toBe(201);
    expect(create2.json().family.name).toBe('二宝小屋');

    const create3 = await app.inject({
      method: 'POST',
      url: '/api/families',
      headers: { origin, cookie: dadCookie, 'x-csrf-token': dadCsrf },
      payload: { name: '三宝之家' },
    });
    expect(create3.statusCode).toBe(201);

    const create4 = await app.inject({
      method: 'POST',
      url: '/api/families',
      headers: { origin, cookie: dadCookie, 'x-csrf-token': dadCsrf },
      payload: { name: '超限第四家' },
    });
    expect(create4.statusCode).toBe(409);

    // Dad already belongs to 3 families -> accepting an invite to a 4th family must also fail 409 without consuming the invite
    const momInvForDad = await app.inject({
      method: 'POST',
      url: `/api/families/${famB.id}/invites`,
      headers: { origin, cookie: momCookie, 'x-csrf-token': momCsrf },
    });
    expect(momInvForDad.statusCode).toBe(201);
    const dadAccept4th = await app.inject({
      method: 'POST',
      url: '/api/invites/accept',
      headers: { origin, cookie: dadCookie, 'x-csrf-token': dadCsrf },
      payload: { token: momInvForDad.json().token },
    });
    expect(dadAccept4th.statusCode).toBe(409);
    const invitePreviewStillValid = await app.inject({
      method: 'POST',
      url: '/api/invites/preview',
      headers: { origin },
      payload: { token: momInvForDad.json().token },
    });
    expect(invitePreviewStillValid.statusCode).toBe(200);

    // Mom joins dad's healed family, owns printJob in healedFamId AND printJob in her own famB
    const inv1 = await app.inject({
      method: 'POST',
      url: `/api/families/${healedFamId}/invites`,
      headers: { origin, cookie: dadCookie, 'x-csrf-token': dadCsrf },
    });
    expect(inv1.statusCode).toBe(201);

    const join1 = await app.inject({
      method: 'POST',
      url: '/api/invites/accept',
      headers: { origin, cookie: momCookie, 'x-csrf-token': momCsrf },
      payload: { token: inv1.json().token },
    });
    expect(join1.statusCode).toBe(200);

    const childBRes = await app.inject({
      method: 'POST',
      url: '/api/children',
      headers: { origin, cookie: momCookie, 'x-csrf-token': momCsrf },
      payload: { familyId: famB.id, nickname: 'B家娃', grade: 3 },
    });
    expect(childBRes.statusCode).toBe(201);
    const childBId = childBRes.json().child.id as string;

    const jobA1 = await env.db.printJob.create({
      data: {
        parentId: mom.id,
        childId: childAId,
        title: 'A家打印单1',
        questionIds: [],
      },
    });
    const jobB = await env.db.printJob.create({
      data: {
        parentId: mom.id,
        childId: childBId,
        title: 'B家打印单',
        questionIds: [],
      },
    });

    // Mom leaves healedFamId -> jobA1 reassigned to dad (owner), jobB stays owned by mom
    const leaveRes = await app.inject({
      method: 'POST',
      url: `/api/families/${healedFamId}/leave`,
      headers: { origin, cookie: momCookie, 'x-csrf-token': momCsrf },
    });
    expect(leaveRes.statusCode).toBe(200);
    expect(
      (await env.db.printJob.findUniqueOrThrow({ where: { id: jobA1.id } }))
        .parentId,
    ).toBe(dad.id);
    expect(
      (await env.db.printJob.findUniqueOrThrow({ where: { id: jobB.id } }))
        .parentId,
    ).toBe(mom.id);

    // Mom rejoins healedFamId, creates another printJob, then dad removes mom -> jobA2 reassigned to dad
    const inv2 = await app.inject({
      method: 'POST',
      url: `/api/families/${healedFamId}/invites`,
      headers: { origin, cookie: dadCookie, 'x-csrf-token': dadCsrf },
    });
    expect(inv2.statusCode).toBe(201);
    const join2 = await app.inject({
      method: 'POST',
      url: '/api/invites/accept',
      headers: { origin, cookie: momCookie, 'x-csrf-token': momCsrf },
      payload: { token: inv2.json().token },
    });
    expect(join2.statusCode).toBe(200);

    const jobA2 = await env.db.printJob.create({
      data: {
        parentId: mom.id,
        childId: childAId,
        title: 'A家打印单2',
        questionIds: [],
      },
    });

    const removeRes = await app.inject({
      method: 'POST',
      url: `/api/families/${healedFamId}/members/${mom.id}/remove`,
      headers: { origin, cookie: dadCookie, 'x-csrf-token': dadCsrf },
    });
    expect(removeRes.statusCode).toBe(200);
    expect(
      (await env.db.printJob.findUniqueOrThrow({ where: { id: jobA2.id } }))
        .parentId,
    ).toBe(dad.id);

    // Even if mom's user row is subsequently deleted, healedFamId print jobs survive cleanly
    await env.db.user.delete({ where: { id: mom.id } });
    expect(
      await env.db.printJob.count({ where: { id: { in: [jobA1.id, jobA2.id] } } }),
    ).toBe(2);
    // Unused seeded famA keeps test isolation clean
    expect(famA.id).toBeTruthy();
  });
});
