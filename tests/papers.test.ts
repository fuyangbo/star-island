import { beforeAll, afterAll, it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { hashToken, prismaStore } from '../apps/api/src/auth/store';
import { buildApp } from '../apps/api/src/app';
import { AppError } from '../apps/api/src/modules/errors';
import { ImageStorage } from '../apps/api/src/storage/images';
import { testDatabase } from './support/database';

let env: Awaited<ReturnType<typeof testDatabase>>,
  app: Awaited<ReturnType<typeof buildApp>>,
  childId: string,
  parentId: string,
  paperId: string,
  pageId: string,
  qid: string,
  otherPaperId: string;

const origin = 'http://127.0.0.1:5186';
const ownerCsrf = 'a'.repeat(64);
const otherCsrf = 'b'.repeat(64);
const headers = {
  origin,
  cookie: 'star_session=owner-token',
  'x-csrf-token': ownerCsrf,
};
const other = {
  origin,
  cookie: 'star_session=other-token',
  'x-csrf-token': otherCsrf,
};

let image: Buffer;

function multipartImage(data: Buffer, mime = 'image/png') {
  const boundary = 'math-test-boundary';
  return {
    headers: {
      ...headers,
      'content-type': 'multipart/form-data; boundary=' + boundary,
    },
    payload: Buffer.concat([
      Buffer.from(
        '--' +
          boundary +
          '\r\nContent-Disposition: form-data; name="file"; filename="paper.png"\r\nContent-Type: ' +
          mime +
          '\r\n\r\n',
      ),
      data,
      Buffer.from('\r\n--' + boundary + '--\r\n'),
    ]),
  };
}

beforeAll(async () => {
  env = await testDatabase();
  parentId = (
    await env.db.user.create({
      data: { email: 'parent@fixture.test', passwordHash: 'not-for-login' },
    })
  ).id;
  const second = await env.db.user.create({
    data: { email: 'other@fixture.test', passwordHash: 'not-for-login' },
  });
  const family1 = await env.db.family.create({ data: { name: '家庭一' } });
  const family2 = await env.db.family.create({ data: { name: '家庭二' } });
  await env.db.familyMember.createMany({
    data: [
      { familyId: family1.id, userId: parentId, role: 'owner' },
      { familyId: family2.id, userId: second.id, role: 'owner' },
    ],
  });
  await env.db.session.createMany({
    data: [
      {
        userId: parentId,
        tokenHash: hashToken('owner-token'),
        csrfToken: ownerCsrf,
        expiresAt: new Date(Date.now() + 86400000),
      },
      {
        userId: second.id,
        tokenHash: hashToken('other-token'),
        csrfToken: otherCsrf,
        expiresAt: new Date(Date.now() + 86400000),
      },
    ],
  });
  childId = (
    await env.db.child.create({
      data: {
        familyId: family1.id,
        parentId,
        nickname: '本地样例',
        grade: 4,
      },
    })
  ).id;
  const c2 = await env.db.child.create({
    data: {
      familyId: family2.id,
      parentId: second.id,
      nickname: '其他家庭',
      grade: 4,
    },
  });
  otherPaperId = (
    await env.db.paper.create({
      data: { childId: c2.id, title: '其他家庭私有卷' },
    })
  ).id;
  app = await buildApp({
    store: prismaStore(env.db),
    db: env.db,
    storageRoot: join(env.root, 'private'),
    origin,
  });
  image = await sharp(
    Buffer.from(
      '<svg width="1000" height="1400"><rect width="1000" height="1400" fill="white"/><text x="80" y="140" font-size="60">12 + 8 = ?</text></svg>',
    ),
  )
    .png()
    .toBuffer();
}, 30000);

afterAll(async () => {
  await app?.close();
  await env?.close();
});

it('creates an idempotent draft and rejects forged child ownership', async () => {
  const key = randomUUID();
  const payload = {
    childId,
    clientKey: key,
    title: '混合数学卷',
    correctionMode: 'mixed',
  };
  const first = await app.inject({
    method: 'POST',
    url: '/api/math/papers',
    headers,
    payload,
  });
  expect(first.statusCode).toBe(200);
  paperId = first.json().paper.id;
  const again = await app.inject({
    method: 'POST',
    url: '/api/math/papers',
    headers,
    payload,
  });
  expect(again.json().paper.id).toBe(paperId);
  expect(
    (
      await app.inject({
        method: 'POST',
        url: '/api/math/papers',
        headers: other,
        payload,
      })
    ).statusCode,
  ).toBe(403);
});

it('uploads by stream, retains originals privately, deduplicates retries', async () => {
  const response = await app.inject({
    method: 'POST',
    url: `/api/math/papers/${paperId}/pages`,
    ...multipartImage(image),
  });
  expect(response.statusCode).toBe(200);
  pageId = response.json().page.id;
  expect(response.json().page.qualityNotes).toBeInstanceOf(Array);
  const again = await app.inject({
    method: 'POST',
    url: `/api/math/papers/${paperId}/pages`,
    ...multipartImage(image),
  });
  expect(again.json().duplicate).toBe(true);
  expect(again.json().page.id).toBe(pageId);
  expect((await readdir(join(env.root, 'private'))).length).toBe(2);
  const detail = await app.inject({
    url: `/api/math/papers/${paperId}`,
    headers,
  });
  expect(detail.body).not.toContain('originalFilePath');
  expect(detail.body).not.toContain('processingFilePath');
  expect(detail.json().pages[0].imageUrl).toBe(
    `/api/math/papers/${paperId}/pages/${pageId}/image`,
  );
  expect(detail.json().pages[0].originalUrl).toBe(
    `/api/math/papers/${paperId}/pages/${pageId}/image?original=1`,
  );
  const original = await app.inject({
    url: `/api/math/papers/${paperId}/pages/${pageId}/image?original=1`,
    headers,
  });
  expect(original.rawPayload).toEqual(image);
  expect(original.headers['cache-control']).toBe('no-store');
});

it('blocks unauthenticated, cross-parent, cross-paper image access', async () => {
  for (const target of [
    `/api/math/papers/${paperId}`,
    `/api/math/papers/${paperId}/pages/${pageId}/image`,
  ]) {
    expect((await app.inject({ url: target })).statusCode).toBe(401);
    expect((await app.inject({ url: target, headers: other })).statusCode).toBe(
      404,
    );
  }
  expect(
    (
      await app.inject({
        url: `/api/math/papers/${otherPaperId}/pages/${pageId}/image`,
        headers: other,
      })
    ).statusCode,
  ).toBe(404);
});

it('rejects spoofed/invalid files and leaves no orphan', async () => {
  const previous = await readdir(join(env.root, 'private'));
  for (const data of [Buffer.from('<svg/>'), Buffer.from('broken png')])
    expect(
      (
        await app.inject({
          method: 'POST',
          url: `/api/math/papers/${paperId}/pages`,
          ...multipartImage(data),
        })
      ).statusCode,
    ).toBe(400);
  expect(await readdir(join(env.root, 'private'))).toEqual(previous);
});

it('rotates with optimistic locking and validates complete ordering', async () => {
  const rotate = await app.inject({
    method: 'PATCH',
    url: `/api/math/papers/${paperId}/pages/${pageId}`,
    headers,
    payload: { rotation: 90, revision: 0 },
  });
  expect(rotate.statusCode).toBe(200);
  expect(
    (
      await app.inject({
        method: 'PATCH',
        url: `/api/math/papers/${paperId}/pages/${pageId}`,
        headers,
        payload: { rotation: 180, revision: 0 },
      })
    ).statusCode,
  ).toBe(409);
  const pic = await app.inject({
    url: `/api/math/papers/${paperId}/pages/${pageId}/image`,
    headers,
  });
  const metadata = await sharp(pic.rawPayload).metadata();
  expect(metadata.width).toBe(1400);
  expect(metadata.height).toBe(1000);
  const rev = (await env.db.paper.findUniqueOrThrow({ where: { id: paperId } }))
    .revision;
  expect(
    (
      await app.inject({
        method: 'PATCH',
        url: `/api/math/papers/${paperId}/pages/order`,
        headers,
        payload: { revision: rev, pageIds: [pageId, pageId] },
      })
    ).statusCode,
  ).toBe(400);
  expect(
    (
      await app.inject({
        method: 'PATCH',
        url: `/api/math/papers/${paperId}/pages/order`,
        headers,
        payload: { revision: rev, pageIds: [pageId] },
      })
    ).statusCode,
  ).toBe(200);
});

it('creates pending manual questions once and refuses invalid/cross-paper boxes', async () => {
  const payload = {
    pageId,
    questionKey: randomUUID(),
    questionNo: '1',
    stemText: '12 + 8 = ?',
    boundingBox: { x1: 0.1, y1: 0.1, x2: 0.6, y2: 0.3 },
  };
  const response = await app.inject({
    method: 'POST',
    url: `/api/math/papers/${paperId}/questions/manual`,
    headers,
    payload,
  });
  expect(response.statusCode).toBe(200);
  qid = response.json().question.id;
  expect(
    (
      await app.inject({
        method: 'POST',
        url: `/api/math/papers/${paperId}/questions/manual`,
        headers,
        payload,
      })
    ).json().question.id,
  ).toBe(qid);
  expect(await env.db.mistake.count()).toBe(0);
  expect(
    (
      await app.inject({
        method: 'POST',
        url: `/api/math/papers/${otherPaperId}/questions/manual`,
        headers: other,
        payload,
      })
    ).statusCode,
  ).toBe(404);
  expect(
    (
      await app.inject({
        method: 'POST',
        url: `/api/math/papers/${paperId}/questions/manual`,
        headers,
        payload: {
          ...payload,
          boundingBox: { x1: 0.9, x2: 0.1, y1: 0, y2: 1 },
        },
      })
    ).statusCode,
  ).toBe(400);
  expect(
    (
      await app.inject({
        method: 'PATCH',
        url: `/api/math/papers/${paperId}/pages/${pageId}`,
        headers,
        payload: { rotation: 0, revision: 1 },
      })
    ).statusCode,
  ).toBe(409);
});

it('confirmation is atomic, audited, replay-safe and isolated; completion rejects pending', async () => {
  expect(
    (
      await app.inject({
        method: 'POST',
        url: `/api/math/papers/${paperId}/complete-review`,
        headers,
      })
    ).statusCode,
  ).toBe(409);
  const payload = {
    revision: 0,
    reviewDecision: 'confirmed_wrong',
    stemText: '12 + 8 = ?',
    parentNotes: '独立订正',
    errorReasons: ['计算'],
  };
  expect(
    (
      await app.inject({
        method: 'PATCH',
        url: `/api/math/questions/${qid}`,
        headers: other,
        payload,
      })
    ).statusCode,
  ).toBe(404);
  for (let i = 0; i < 2; i++)
    expect(
      (
        await app.inject({
          method: 'PATCH',
          url: `/api/math/questions/${qid}`,
          headers,
          payload,
        })
      ).statusCode,
    ).toBe(200);
  expect(await env.db.mistake.count()).toBe(1);
  expect(await env.db.reviewSchedule.count()).toBe(1);
  expect(await env.db.reviewAudit.count()).toBe(1);
  const mistakes = await app.inject({
    url: '/api/math/mistakes?reason=计算',
    headers,
  });
  expect(mistakes.json().total).toBe(1);
  expect(mistakes.json().items[0].imageUrl).toBe(
    `/api/math/questions/${qid}/image`,
  );
  expect(
    (await app.inject({ url: '/api/math/mistakes', headers: other })).json()
      .total,
  ).toBe(0);
  expect(
    (
      await app.inject({
        method: 'POST',
        url: `/api/math/papers/${paperId}/complete-review`,
        headers,
      })
    ).statusCode,
  ).toBe(200);
});

it('stale edits cannot overwrite parent decisions; correcting removes formal mistake', async () => {
  expect(
    (
      await app.inject({
        method: 'PATCH',
        url: `/api/math/questions/${qid}`,
        headers,
        payload: {
          revision: 0,
          reviewDecision: 'confirmed_correct',
          stemText: 'different',
        },
      })
    ).statusCode,
  ).toBe(409);
  const response = await app.inject({
    method: 'PATCH',
    url: `/api/math/questions/${qid}`,
    headers,
    payload: {
      revision: 1,
      reviewDecision: 'confirmed_correct',
      stemText: '12 + 8 = ?',
      parentNotes: '重新核实',
      errorReasons: [],
    },
  });
  expect(response.statusCode).toBe(200);
  expect(await env.db.mistake.count()).toBe(0);
  expect(await env.db.reviewSchedule.count()).toBe(0);
  expect(await env.db.reviewAudit.count()).toBe(2);
});

it('duplicate image and max-page boundary remain safe under parallel retry', async () => {
  const payload = multipartImage(image);
  const results = await Promise.all([
    app.inject({
      method: 'POST',
      url: `/api/math/papers/${paperId}/pages`,
      ...payload,
    }),
    app.inject({
      method: 'POST',
      url: `/api/math/papers/${paperId}/pages`,
      ...payload,
    }),
  ]);
  expect(results.some((r) => r.statusCode === 200)).toBe(true);
  expect(results.every((r) => [200, 429].includes(r.statusCode))).toBe(true);
  expect(await env.db.paperPage.count({ where: { paperId } })).toBe(1);
});

it('enforces 20MiB, six-page limit and cleans rejected uploads', async () => {
  const create = await app.inject({
    method: 'POST',
    url: '/api/math/papers',
    headers,
    payload: { childId, clientKey: randomUUID(), title: '边界测试卷' },
  });
  const pid = create.json().paper.id;
  const oversize = await app.inject({
    method: 'POST',
    url: `/api/math/papers/${pid}/pages`,
    ...multipartImage(Buffer.alloc(20 * 1024 * 1024 + 1)),
  });
  expect(oversize.statusCode).toBe(413);
  for (let i = 0; i < 7; i++) {
    const buf = await sharp({
      create: {
        width: 200,
        height: 300,
        channels: 3,
        background: { r: 230 + i, g: 250, b: 250 },
      },
    })
      .png()
      .toBuffer();
    const result = await app.inject({
      method: 'POST',
      url: `/api/math/papers/${pid}/pages`,
      ...multipartImage(buf),
    });
    expect(result.statusCode).toBe(i < 6 ? 200 : 400);
  }
  expect(await env.db.paperPage.count({ where: { paperId: pid } })).toBe(6);
  expect((await readdir(join(env.root, 'private'))).length).toBe(14);
});

it('serves only owner-authorized question crops after page rotation', async () => {
  const response = await app.inject({
    url: `/api/math/questions/${qid}/image`,
    headers,
  });
  expect(response.statusCode).toBe(200);
  expect(response.headers['cache-control']).toBe('no-store');
  const metadata = await sharp(response.rawPayload).metadata();
  expect(metadata.width).toBe(700);
  expect(metadata.height).toBe(200);

  const versionedCrop = await app.inject({
    url: `/api/math/questions/${qid}/image?v=1`,
    headers,
  });
  expect(versionedCrop.statusCode).toBe(200);
  expect(versionedCrop.headers['cache-control']).toBe('private, max-age=300');

  const versionedPagePreview = await app.inject({
    url: `/api/math/papers/${paperId}/pages/${pageId}/image?v=1`,
    headers,
  });
  expect(versionedPagePreview.statusCode).toBe(200);
  expect(versionedPagePreview.headers['cache-control']).toBe(
    'private, max-age=300',
  );

  const paperJson = await app.inject({
    url: `/api/math/papers/${paperId}`,
    headers,
  });
  expect(paperJson.statusCode).toBe(200);
  expect(paperJson.headers['cache-control']).toBe('no-store');

  const unauthCrop = await app.inject({
    url: `/api/math/questions/${qid}/image`,
    headers: other,
  });
  expect(unauthCrop.statusCode).toBe(404);
  expect(unauthCrop.headers['cache-control']).toBe('no-store');
});

it('queues concurrent question image requests cleanly and enforces bounded exclusive FIFO queue', async () => {
  const concurrentImages = await Promise.all(
    Array.from({ length: 5 }, () =>
      app.inject({
        url: `/api/math/questions/${qid}/image?v=1`,
        headers,
      }),
    ),
  );
  for (const res of concurrentImages) {
    expect(res.statusCode).toBe(200);
    expect(res.headers['cache-control']).toBe('private, max-age=300');
    expect(res.rawPayload.length).toBeGreaterThan(100);
  }

  // Bounded FIFO exclusive queue: concurrency=1, FIFO completion, exception safety, overflow 429, timeout 429
  const bounded = new ImageStorage(join(env.root, 'private'), {
    maxQueue: 3,
    queueTimeoutMs: 120,
  });
  let active = 0;
  let maxActive = 0;
  const order: string[] = [];
  let releaseFirst!: () => void;
  const firstGate = new Promise<void>((resolve) => {
    releaseFirst = resolve;
  });

  const t1 = bounded.exclusive(async () => {
    active += 1;
    maxActive = Math.max(maxActive, active);
    order.push('t1:start');
    await firstGate;
    order.push('t1:end');
    active -= 1;
    return 'one';
  });
  const t2 = bounded.exclusive(async () => {
    active += 1;
    maxActive = Math.max(maxActive, active);
    order.push('t2:fail');
    active -= 1;
    throw new Error('boom');
  });
  const t3 = bounded.exclusive(async () => {
    active += 1;
    maxActive = Math.max(maxActive, active);
    order.push('t3:ok');
    active -= 1;
    return 'three';
  });
  const t4 = bounded.exclusive(async () => {
    active += 1;
    maxActive = Math.max(maxActive, active);
    order.push('t4:ok');
    active -= 1;
    return 'four';
  });

  // Queue now has 1 running + 3 waiting (= maxQueue); a 5th concurrent task must immediately fail with 429.
  await expect(bounded.exclusive(async () => 'overflow')).rejects.toMatchObject({
    statusCode: 429,
  });

  releaseFirst();
  const settled = await Promise.allSettled([t1, t2, t3, t4]);
  expect(settled[0]).toEqual({ status: 'fulfilled', value: 'one' });
  expect(settled[1]).toMatchObject({ status: 'rejected' });
  expect(settled[2]).toEqual({ status: 'fulfilled', value: 'three' });
  expect(settled[3]).toEqual({ status: 'fulfilled', value: 'four' });
  expect(maxActive).toBe(1);
  expect(order).toEqual(['t1:start', 't1:end', 't2:fail', 't3:ok', 't4:ok']);

  // Queue timeout must reject timed-out waiter with 429 and cleanly recover for subsequent work.
  let releaseSlow!: () => void;
  const slowGate = new Promise<void>((resolve) => {
    releaseSlow = resolve;
  });
  const slowTask = bounded.exclusive(async () => {
    await slowGate;
    return 'slow-done';
  });
  const timedOutWaiter = bounded.exclusive(async () => 'never-runs');
  const timeoutErr = await timedOutWaiter.catch((err: unknown) => err);
  expect(timeoutErr).toBeInstanceOf(AppError);
  expect((timeoutErr as AppError).statusCode).toBe(429);

  releaseSlow();
  await expect(slowTask).resolves.toBe('slow-done');
  await expect(bounded.exclusive(async () => 'recovered')).resolves.toBe(
    'recovered',
  );
});
