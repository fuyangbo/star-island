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
  origin: string
) => 'bypass' | 'network-first' | 'cache-first';

function loadClassifier(): ClassifyFn {
  const source = readFileSync(resolve(__dirname, '../public/sw.js'), 'utf8');
  const sandbox: Record<string, unknown> = { URL };
  vm.createContext(sandbox);
  vm.runInContext(`${source}\n;globalThis.__classify = classifyRequest;`, sandbox);
  return sandbox.__classify as ClassifyFn;
}

describe('Portal Service Worker routing rules', () => {
  const classify = loadClassifier();
  const origin = 'https://star.7niao.top';

  it('always bypasses /api/*, non-GET, cross-origin, sw.js, and Range audio requests', () => {
    expect(classify({ method: 'GET', url: `${origin}/api/auth/me` }, origin)).toBe('bypass');
    expect(classify({ method: 'GET', url: `${origin}/api/portal/state` }, origin)).toBe('bypass');
    expect(classify({ method: 'POST', url: `${origin}/assets/app.js` }, origin)).toBe('bypass');
    expect(classify({ method: 'GET', url: 'https://cdn.other.com/assets/a.js' }, origin)).toBe('bypass');
    expect(classify({ method: 'GET', url: `${origin}/sw.js` }, origin)).toBe('bypass');
    expect(
      classify(
        {
          method: 'GET',
          url: `${origin}/english/audio/orchestra-follow.m4a`,
          headers: { has: (h) => h.toLowerCase() === 'range' }
        },
        origin
      )
    ).toBe('bypass');
    // 非 Range 的 .m4a 音频也不纳入 SW 静态缓存，交由浏览器 HTTP 缓存管理
    expect(
      classify({ method: 'GET', url: `${origin}/english/audio/orchestra-follow.m4a` }, origin)
    ).toBe('bypass');
  });

  it('uses network-first for HTML navigations and cache-first for hashed bundles and icons', () => {
    expect(classify({ method: 'GET', url: `${origin}/`, mode: 'navigate' }, origin)).toBe(
      'network-first'
    );
    expect(classify({ method: 'GET', url: `${origin}/english/`, mode: 'navigate' }, origin)).toBe(
      'network-first'
    );
    expect(classify({ method: 'GET', url: `${origin}/assets/index-abc123.js` }, origin)).toBe(
      'cache-first'
    );
    expect(
      classify({ method: 'GET', url: `${origin}/english/assets/index-xyz.css` }, origin)
    ).toBe('cache-first');
    expect(
      classify({ method: 'GET', url: `${origin}/math-paper/assets/index-123.js` }, origin)
    ).toBe('cache-first');
    expect(classify({ method: 'GET', url: `${origin}/apple-touch-icon.png` }, origin)).toBe(
      'cache-first'
    );
    expect(
      classify({ method: 'GET', url: `${origin}/english/audio/orchestra-follow.json` }, origin)
    ).toBe('cache-first');
  });
});
