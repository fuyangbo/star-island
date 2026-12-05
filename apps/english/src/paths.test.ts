import { describe, expect, it } from 'vitest';
import { buildApiUrl, buildAssetUrl, normalizeBase } from './paths';

describe('english web unified /api and sub-path helpers', () => {
  it('builds unified /api/* URLs without duplicating /api prefixes', () => {
    expect(buildApiUrl('/auth/me', '/api')).toBe('/api/auth/me');
    expect(buildApiUrl('/auth/me', '/api/')).toBe('/api/auth/me');
    expect(buildApiUrl('/english/children/c1/state', '/api')).toBe(
      '/api/english/children/c1/state'
    );
    expect(buildApiUrl('/api/english/children/c1/textbook/4a/pages/2', '/api')).toBe(
      '/api/english/children/c1/textbook/4a/pages/2'
    );
    expect(buildApiUrl('/api/english/children/c1/textbook-audio/4a/1', '/api')).toBe(
      '/api/english/children/c1/textbook-audio/4a/1'
    );
  });

  it('builds static asset URLs for / and /english/ bases without duplicating prefix', () => {
    expect(normalizeBase('/english')).toBe('/english/');
    expect(buildAssetUrl('/audio/garden-follow.m4a', '/')).toBe('/audio/garden-follow.m4a');
    expect(buildAssetUrl('/audio/garden-follow.m4a', '/english/')).toBe(
      '/english/audio/garden-follow.m4a'
    );
    expect(buildAssetUrl('/images/learning-island-v2.webp', '/english/')).toBe(
      '/english/images/learning-island-v2.webp'
    );
    expect(buildAssetUrl('/english/audio/garden-follow.m4a', '/english/')).toBe(
      '/english/audio/garden-follow.m4a'
    );
  });
});
