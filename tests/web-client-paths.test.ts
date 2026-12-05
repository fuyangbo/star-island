import { describe, expect, it } from 'vitest';
import {
  buildApiUrl,
  rewriteExportJson,
} from '../apps/math-paper/src/api/client';

describe('math web sub-path API URL helpers', () => {
  it('builds API URLs for /api and /math-api without duplicating prefixes', () => {
    expect(buildApiUrl('/auth/me', '/api')).toBe('/api/auth/me');
    expect(buildApiUrl('/auth/me', '/math-api')).toBe('/math-api/auth/me');
    expect(buildApiUrl('/auth/me', '/math-api/')).toBe('/math-api/auth/me');
    expect(
      buildApiUrl('/api/papers/p1/pages/pg1/image?original=1', '/math-api'),
    ).toBe('/math-api/papers/p1/pages/pg1/image?original=1');
    expect(buildApiUrl('/api/questions/q1/image', '/math-api')).toBe(
      '/math-api/questions/q1/image',
    );
    expect(buildApiUrl('/math-api/questions/q1/image', '/math-api')).toBe(
      '/math-api/questions/q1/image',
    );
  });

  it('rewrites hardcoded /api/papers/ paths in exported JSON only when API_BASE is prefixed', () => {
    const raw = JSON.stringify({
      papers: [
        {
          pages: [
            {
              originalUrl: '/api/papers/p1/pages/pg1/image?original=1',
              previewUrl: '/api/papers/p1/pages/pg1/image',
            },
          ],
        },
      ],
    });

    expect(rewriteExportJson(raw, '/api')).toBe(raw);
    const rewritten = JSON.parse(rewriteExportJson(raw, '/math-api')) as {
      papers: { pages: { originalUrl: string; previewUrl: string }[] }[];
    };
    expect(rewritten.papers[0]!.pages[0]!.originalUrl).toBe(
      '/math-api/papers/p1/pages/pg1/image?original=1',
    );
    expect(rewritten.papers[0]!.pages[0]!.previewUrl).toBe(
      '/math-api/papers/p1/pages/pg1/image',
    );
  });
});
