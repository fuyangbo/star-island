import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';

type ClassifyFn = (
  req: {
    method: string;
    url: string;
    mode?: string;
    headers?: { has(name: string): boolean };
  },
  origin: string,
) => 'bypass' | 'network-first' | 'cache-first';

type SwRequest = {
  method: string;
  url: string;
  mode?: string;
  headers?: { has(name: string): boolean };
};

type SwResponse = {
  ok: boolean;
  type: string;
  status: number;
  body: string;
  headers: Record<string, string>;
  clone(): SwResponse;
};

type MatchCall = {
  cacheName: string;
  key: string;
  options?: { ignoreSearch?: boolean };
};

function createResponse(
  body: string,
  init: {
    status?: number;
    ok?: boolean;
    type?: string;
    headers?: Record<string, string>;
  } = {},
): SwResponse {
  const status = init.status ?? 200;
  const ok = init.ok ?? (status >= 200 && status < 300);
  const type = init.type ?? 'basic';
  const headers = init.headers ?? {};
  const res: SwResponse = {
    ok,
    type,
    status,
    body,
    headers,
    clone: () => createResponse(body, { status, ok, type, headers }),
  };
  return res;
}

class MemoryCache {
  private entries = new Map<string, SwResponse>();

  constructor(
    private readonly name: string,
    private readonly matchCalls: MatchCall[],
  ) {}

  private normalizeKey(req: string | SwRequest): string {
    return typeof req === 'string' ? req : req.url;
  }

  async put(req: string | SwRequest, res: SwResponse): Promise<void> {
    const key = this.normalizeKey(req);
    // 保持 LRU/插入顺序便于验证裁剪行为
    if (this.entries.has(key)) {
      this.entries.delete(key);
    }
    this.entries.set(key, res);
  }

  async match(
    req: string | SwRequest,
    options?: { ignoreSearch?: boolean },
  ): Promise<SwResponse | undefined> {
    const rawKey = this.normalizeKey(req);
    this.matchCalls.push({ cacheName: this.name, key: rawKey, options });
    if (this.entries.has(rawKey)) {
      return this.entries.get(rawKey);
    }
    if (options?.ignoreSearch) {
      const targetPath = new URL(rawKey, 'https://star.7niao.top').pathname;
      for (const [k, v] of this.entries.entries()) {
        if (new URL(k, 'https://star.7niao.top').pathname === targetPath) {
          return v;
        }
      }
    }
    return undefined;
  }

  async keys(): Promise<string[]> {
    return [...this.entries.keys()];
  }

  async delete(req: string | SwRequest): Promise<boolean> {
    return this.entries.delete(this.normalizeKey(req));
  }
}

function createSwHarness(
  origin = 'https://star.7niao.top',
  initialCaches: Record<string, Record<string, string>> = {},
) {
  const source = readFileSync(resolve(__dirname, '../public/sw.js'), 'utf8');
  const buckets = new Map<string, MemoryCache>();
  const matchCalls: MatchCall[] = [];

  for (const [cacheName, items] of Object.entries(initialCaches)) {
    const bucket = new MemoryCache(cacheName, matchCalls);
    for (const [k, v] of Object.entries(items)) {
      void bucket.put(k, createResponse(v));
    }
    buckets.set(cacheName, bucket);
  }

  const caches = {
    async open(name: string): Promise<MemoryCache> {
      let bucket = buckets.get(name);
      if (!bucket) {
        bucket = new MemoryCache(name, matchCalls);
        buckets.set(name, bucket);
      }
      return bucket;
    },
    async keys(): Promise<string[]> {
      return [...buckets.keys()];
    },
    async delete(name: string): Promise<boolean> {
      return buckets.delete(name);
    },
  };

  let fetchImpl: (input: string | SwRequest) => Promise<SwResponse> = async (
    input,
  ) => {
    const url = typeof input === 'string' ? input : input.url;
    return createResponse(`live:${url}`);
  };

  let skipWaitingCalled = false;
  let claimCalled = false;
  const listeners = new Map<string, (event: unknown) => void>();

  class MockResponse {
    ok: boolean;
    type: string;
    status: number;
    body: string;
    headers: Record<string, string>;

    constructor(
      body: string,
      init: { status?: number; headers?: Record<string, string> } = {},
    ) {
      this.body = body;
      this.status = init.status ?? 200;
      this.ok = this.status >= 200 && this.status < 300;
      this.type = 'basic';
      this.headers = init.headers ?? {};
    }

    clone(): MockResponse {
      return new MockResponse(this.body, {
        status: this.status,
        headers: this.headers,
      });
    }
  }

  const selfMock = {
    location: { origin },
    addEventListener(type: string, handler: (event: unknown) => void) {
      listeners.set(type, handler);
    },
    async skipWaiting() {
      skipWaitingCalled = true;
    },
    clients: {
      async claim() {
        claimCalled = true;
      },
    },
  };

  const sandbox: Record<string, unknown> = {
    URL,
    Response: MockResponse,
    caches,
    self: selfMock,
    fetch: (input: string | SwRequest) => fetchImpl(input),
  };
  vm.createContext(sandbox);
  vm.runInContext(
    `${source}\n;globalThis.__exports = { classifyRequest, resolveShellPath, SHELL_HTML_CACHE, STATIC_ASSET_CACHE, MAX_STATIC_ENTRIES };`,
    sandbox,
  );

  const exported = sandbox.__exports as {
    classifyRequest: ClassifyFn;
    resolveShellPath: (input: string | SwRequest) => string;
    SHELL_HTML_CACHE: string;
    STATIC_ASSET_CACHE: string;
    MAX_STATIC_ENTRIES: number;
  };

  async function dispatchLifecycle(type: 'install' | 'activate') {
    const handler = listeners.get(type);
    if (!handler) throw new Error(`Missing ${type} listener`);
    const tasks: Promise<unknown>[] = [];
    handler({
      waitUntil(promise: Promise<unknown>) {
        tasks.push(promise);
      },
    });
    await Promise.all(tasks);
  }

  function dispatchMessage(data: unknown) {
    const handler = listeners.get('message');
    if (!handler) throw new Error('Missing message listener');
    handler({ data });
  }

  async function dispatchFetch(
    request: SwRequest,
  ): Promise<SwResponse | undefined> {
    const handler = listeners.get('fetch');
    if (!handler) throw new Error('Missing fetch listener');
    let responsePromise: Promise<SwResponse> | undefined;
    const tasks: Promise<unknown>[] = [];
    handler({
      request,
      respondWith(promise: Promise<SwResponse>) {
        responsePromise = promise;
      },
      waitUntil(promise: Promise<unknown>) {
        tasks.push(promise);
      },
    });
    const res = responsePromise ? await responsePromise : undefined;
    await Promise.all(tasks);
    return res;
  }

  return {
    exported,
    buckets,
    matchCalls,
    setFetch(fn: (input: string | SwRequest) => Promise<SwResponse>) {
      fetchImpl = fn;
    },
    dispatchLifecycle,
    dispatchMessage,
    dispatchFetch,
    get skipWaitingCalled() {
      return skipWaitingCalled;
    },
    get claimCalled() {
      return claimCalled;
    },
  };
}

describe('Portal Service Worker routing rules', () => {
  const origin = 'https://star.7niao.top';

  it('always bypasses /api/*, non-GET, cross-origin, sw.js, Range and audio/video requests', () => {
    const { exported } = createSwHarness(origin);
    const classify = exported.classifyRequest;

    expect(
      classify({ method: 'GET', url: `${origin}/api/auth/me` }, origin),
    ).toBe('bypass');
    expect(
      classify({ method: 'GET', url: `${origin}/api/portal/state` }, origin),
    ).toBe('bypass');
    expect(
      classify({ method: 'POST', url: `${origin}/assets/app.js` }, origin),
    ).toBe('bypass');
    expect(
      classify(
        { method: 'GET', url: 'https://cdn.other.com/assets/a.js' },
        origin,
      ),
    ).toBe('bypass');
    expect(classify({ method: 'GET', url: `${origin}/sw.js` }, origin)).toBe(
      'bypass',
    );
    expect(
      classify(
        {
          method: 'GET',
          url: `${origin}/english/audio/orchestra-follow.m4a`,
          headers: { has: (h) => h.toLowerCase() === 'range' },
        },
        origin,
      ),
    ).toBe('bypass');
    // 非 Range 的 .m4a/.mp3/.mp4 音视频流也不纳入 SW 静态缓存
    expect(
      classify(
        { method: 'GET', url: `${origin}/english/audio/orchestra-follow.m4a` },
        origin,
      ),
    ).toBe('bypass');
    expect(
      classify({ method: 'GET', url: `${origin}/assets/intro.mp4` }, origin),
    ).toBe('bypass');
    expect(
      classify(
        { method: 'GET', url: `${origin}/english/assets/song.mp3` },
        origin,
      ),
    ).toBe('bypass');
  });

  it('uses network-first for HTML navigations and cache-first for hashed bundles and icons', () => {
    const { exported } = createSwHarness(origin);
    const classify = exported.classifyRequest;

    expect(
      classify({ method: 'GET', url: `${origin}/`, mode: 'navigate' }, origin),
    ).toBe('network-first');
    expect(
      classify(
        { method: 'GET', url: `${origin}/english/`, mode: 'navigate' },
        origin,
      ),
    ).toBe('network-first');
    expect(
      classify(
        { method: 'GET', url: `${origin}/math-paper/`, mode: 'navigate' },
        origin,
      ),
    ).toBe('network-first');
    expect(
      classify(
        { method: 'GET', url: `${origin}/assets/index-abc123.js` },
        origin,
      ),
    ).toBe('cache-first');
    expect(
      classify(
        { method: 'GET', url: `${origin}/english/assets/index-xyz.css` },
        origin,
      ),
    ).toBe('cache-first');
    expect(
      classify(
        { method: 'GET', url: `${origin}/math-paper/assets/index-123.js` },
        origin,
      ),
    ).toBe('cache-first');
    expect(
      classify(
        { method: 'GET', url: `${origin}/apple-touch-icon.png` },
        origin,
      ),
    ).toBe('cache-first');
    expect(
      classify(
        { method: 'GET', url: `${origin}/english/audio/orchestra-follow.json` },
        origin,
      ),
    ).toBe('cache-first');
  });

  it('normalizes shell fallback keys across portal, english, and math-paper prefixes', () => {
    const { exported } = createSwHarness(origin);
    expect(exported.resolveShellPath(`${origin}/`)).toBe('/');
    expect(exported.resolveShellPath(`${origin}/?tab=math`)).toBe('/');
    expect(exported.resolveShellPath(`${origin}/chinese/reading`)).toBe('/');
    expect(exported.resolveShellPath(`${origin}/english`)).toBe('/english/');
    expect(exported.resolveShellPath(`${origin}/english/reader/1`)).toBe(
      '/english/',
    );
    expect(exported.resolveShellPath(`${origin}/math-paper`)).toBe(
      '/math-paper/',
    );
    expect(exported.resolveShellPath(`${origin}/math-paper/?child=1`)).toBe(
      '/math-paper/',
    );
  });

  it('soft-prewarms root shell on install without forcing skipWaiting, cleans old caches on activate, and handles SKIP_WAITING message', async () => {
    const harnessOk = createSwHarness(origin, {
      'star-island-pages-v4': { '/': 'old-shell' },
      'star-island-assets-v4': { '/assets/old.js': 'old-js' },
      'other-stale-cache': { '/a.js': 'old-js' },
    });
    harnessOk.setFetch(async () => createResponse('<html>portal-shell</html>'));
    await harnessOk.dispatchLifecycle('install');
    expect(harnessOk.skipWaitingCalled).toBe(false);
    const pageBucket = harnessOk.buckets.get('star-island-pages-v12');
    expect(await pageBucket?.keys()).toEqual(['/']);

    // 非 SKIP_WAITING 消息不会触发 skipWaiting
    harnessOk.dispatchMessage({ type: 'PING' });
    expect(harnessOk.skipWaitingCalled).toBe(false);

    // 收到 SKIP_WAITING 指令后主动调用 self.skipWaiting()
    harnessOk.dispatchMessage({ type: 'SKIP_WAITING' });
    expect(harnessOk.skipWaitingCalled).toBe(true);

    await harnessOk.dispatchLifecycle('activate');
    expect(harnessOk.claimCalled).toBe(true);
    expect(harnessOk.buckets.has('star-island-pages-v4')).toBe(false);
    expect(harnessOk.buckets.has('star-island-assets-v4')).toBe(false);
    expect(harnessOk.buckets.has('other-stale-cache')).toBe(false);
    expect(harnessOk.buckets.has('star-island-pages-v12')).toBe(true);

    // 预热失败时也不阻塞 SW 安装
    const harnessFail = createSwHarness(origin);
    harnessFail.setFetch(async () => {
      throw new Error('offline during install');
    });
    await harnessFail.dispatchLifecycle('install');
    expect(harnessFail.skipWaitingCalled).toBe(false);
  });

  it('keeps HTML shell bucket isolated and never evicted when static assets exceed 160 entries', async () => {
    const harness = createSwHarness(origin);
    expect(harness.exported.SHELL_HTML_CACHE).toBe('star-island-pages-v12');
    expect(harness.exported.STATIC_ASSET_CACHE).toBe('star-island-assets-v12');
    expect(harness.exported.MAX_STATIC_ENTRIES).toBe(160);

    harness.setFetch(async (input) => {
      const url = typeof input === 'string' ? input : input.url;
      return createResponse(`shell:${url}`);
    });

    await harness.dispatchFetch({
      method: 'GET',
      url: `${origin}/?tab=math`,
      mode: 'navigate',
    });
    await harness.dispatchFetch({
      method: 'GET',
      url: `${origin}/english/reader/1`,
      mode: 'navigate',
    });
    await harness.dispatchFetch({
      method: 'GET',
      url: `${origin}/math-paper/`,
      mode: 'navigate',
    });

    // 连续拉取 170 个静态资源，触发 MAX_STATIC_ENTRIES = 160 淘汰
    for (let i = 0; i < 170; i += 1) {
      await harness.dispatchFetch({
        method: 'GET',
        url: `${origin}/assets/chunk-${i}.js`,
      });
    }

    const shellBucket = harness.buckets.get('star-island-pages-v12');
    const assetBucket = harness.buckets.get('star-island-assets-v12');
    expect(await shellBucket?.keys()).toEqual([
      '/',
      '/english/',
      '/math-paper/',
    ]);
    expect((await assetBucket?.keys())?.length).toBe(160);
    // 最早的静态资源被淘汰，最新的静态资源仍在
    expect(
      await assetBucket?.match(`${origin}/assets/chunk-0.js`),
    ).toBeUndefined();
    expect(
      await assetBucket?.match(`${origin}/assets/chunk-169.js`),
    ).toBeDefined();
  });

  it('falls back precisely by sub-app prefix with ignoreSearch on offline navigations', async () => {
    const harness = createSwHarness(origin);
    harness.setFetch(async (input) => {
      const url = typeof input === 'string' ? input : input.url;
      const pathname = new URL(url).pathname;
      if (pathname.startsWith('/english'))
        return createResponse('<html>english-shell</html>');
      if (pathname.startsWith('/math-paper'))
        return createResponse('<html>math-shell</html>');
      return createResponse('<html>portal-shell</html>');
    });

    await harness.dispatchFetch({
      method: 'GET',
      url: `${origin}/`,
      mode: 'navigate',
    });
    await harness.dispatchFetch({
      method: 'GET',
      url: `${origin}/english/`,
      mode: 'navigate',
    });
    await harness.dispatchFetch({
      method: 'GET',
      url: `${origin}/math-paper/`,
      mode: 'navigate',
    });

    // 模拟断网
    harness.setFetch(async () => {
      throw new Error('Network offline');
    });

    const englishRes = await harness.dispatchFetch({
      method: 'GET',
      url: `${origin}/english/reader/1`,
      mode: 'navigate',
    });
    expect(englishRes?.status).toBe(200);
    expect(englishRes?.body).toBe('<html>english-shell</html>');

    const mathRes = await harness.dispatchFetch({
      method: 'GET',
      url: `${origin}/math-paper/`,
      mode: 'navigate',
    });
    expect(mathRes?.status).toBe(200);
    expect(mathRes?.body).toBe('<html>math-shell</html>');

    const portalQueryRes = await harness.dispatchFetch({
      method: 'GET',
      url: `${origin}/?tab=math`,
      mode: 'navigate',
    });
    expect(portalQueryRes?.status).toBe(200);
    expect(portalQueryRes?.body).toBe('<html>portal-shell</html>');

    // 验证全部通过 SHELL_HTML_CACHE 匹配且显式传递 { ignoreSearch: true }
    const shellMatches = harness.matchCalls.filter(
      (call) => call.cacheName === 'star-island-pages-v12',
    );
    expect(shellMatches).toEqual([
      {
        cacheName: 'star-island-pages-v12',
        key: '/english/',
        options: { ignoreSearch: true },
      },
      {
        cacheName: 'star-island-pages-v12',
        key: '/math-paper/',
        options: { ignoreSearch: true },
      },
      {
        cacheName: 'star-island-pages-v12',
        key: '/',
        options: { ignoreSearch: true },
      },
    ]);

    // 若英语壳尚未缓存，离线访问 /english/reader/1 时不得错误回退主门户 '/'
    const partialHarness = createSwHarness(origin, {
      'star-island-pages-v12': { '/': '<html>portal-shell</html>' },
    });
    partialHarness.setFetch(async () => {
      throw new Error('Network offline');
    });
    const missedEnglishRes = await partialHarness.dispatchFetch({
      method: 'GET',
      url: `${origin}/english/reader/1`,
      mode: 'navigate',
    });
    expect(missedEnglishRes?.status).toBe(503);
  });
});
