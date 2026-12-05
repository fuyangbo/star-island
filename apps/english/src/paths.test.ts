import { describe, expect, it } from 'vitest';
import { buildApiUrl, buildAssetUrl, rewriteAppLink } from './paths';

describe('english web sub-path helpers', () => {
  it('builds API URLs for root and sub-path deployments without double /api prefixes', () => {
    expect(buildApiUrl('/auth/me', '/api')).toBe('/api/auth/me');
    expect(buildApiUrl('/auth/me', '/english-api')).toBe('/english-api/auth/me');
    expect(buildApiUrl('/auth/me', '/english-api/')).toBe('/english-api/auth/me');
    expect(buildApiUrl('/api/children/c1/textbook/4a', '/english-api')).toBe(
      '/english-api/children/c1/textbook/4a'
    );
    expect(buildApiUrl('/english-api/children/c1/textbook/4a', '/english-api')).toBe(
      '/english-api/children/c1/textbook/4a'
    );
  });

  it('builds static asset URLs for / and /english/ bases without duplicating prefix', () => {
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

  it('rewrites backend invite and child-binding links into the mounted sub-path idempotently', () => {
    expect(rewriteAppLink('https://star.7niao.top/#/bind?code=123', '/english/')).toBe(
      'https://star.7niao.top/english/#/bind?code=123'
    );
    expect(rewriteAppLink('https://star.7niao.top/#/invite?token=xyz', '/english/')).toBe(
      'https://star.7niao.top/english/#/invite?token=xyz'
    );
    expect(rewriteAppLink('https://star.7niao.top/english/#/bind?code=123', '/english/')).toBe(
      'https://star.7niao.top/english/#/bind?code=123'
    );
    expect(rewriteAppLink('https://english.7niao.top/#/bind?code=123', '/')).toBe(
      'https://english.7niao.top/#/bind?code=123'
    );
  });
});
