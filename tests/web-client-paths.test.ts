import { describe, expect, it } from 'vitest';
import { buildApiUrl } from '../apps/math-paper/src/api/client';

describe('math web unified /api/* URL helpers', () => {
  it('builds API URLs for /api and /api/math/* without duplicating prefixes', () => {
    expect(buildApiUrl('/auth/me', '/api')).toBe('/api/auth/me');
    expect(buildApiUrl('/auth/me', '/api/')).toBe('/api/auth/me');
    expect(buildApiUrl('/children', '/api')).toBe('/api/children');
    expect(buildApiUrl('/math/papers', '/api')).toBe('/api/math/papers');
    expect(
      buildApiUrl('/api/math/papers/p1/pages/pg1/image?original=1', '/api'),
    ).toBe('/api/math/papers/p1/pages/pg1/image?original=1');
    expect(buildApiUrl('/api/math/questions/q1/image', '/api')).toBe(
      '/api/math/questions/q1/image',
    );
    expect(buildApiUrl('/api/math/print-jobs/j1/worksheet', '/api')).toBe(
      '/api/math/print-jobs/j1/worksheet',
    );
  });
});
