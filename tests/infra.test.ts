import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { expect, it } from 'vitest';
it('limits published infrastructure ports to loopback and keeps private data out of web', () => {
  const compose = parse(
    readFileSync(
      new URL('../infra/docker-compose.yml', import.meta.url),
      'utf8',
    ),
  ) as { services: Record<string, { ports?: string[]; volumes?: string[] }> };
  expect(Object.keys(compose.services)).toEqual(
    expect.arrayContaining([
      'postgres',
      'redis',
      'api',
      'worker',
      'web',
      'reverse-proxy',
      'migrate',
    ]),
  );
  for (const service of Object.values(compose.services))
    for (const port of service.ports ?? [])
      expect(port).toMatch(/^127\.0\.0\.1:/);
  expect(compose.services.web?.volumes ?? []).toEqual([]);
  expect(
    compose.services['reverse-proxy']?.volumes?.some((v) =>
      v.includes('private-data'),
    ),
  ).toBe(false);
});

it('hardens production nginx X-Forwarded-For and explicit security headers on all Cache-Control locations', () => {
  const conf = readFileSync(
    new URL('../infra/production/html_star.7niao.top.conf', import.meta.url),
    'utf8',
  );
  expect(conf).toContain('proxy_set_header X-Forwarded-For $remote_addr;');
  expect(conf).not.toContain('$proxy_add_x_forwarded_for');

  const locationBlocks = conf.match(/location\s+[^{]+\{[^}]*\}/g) ?? [];
  const cachedBlocks = locationBlocks.filter((block) =>
    block.includes('add_header Cache-Control'),
  );
  expect(cachedBlocks.length).toBe(9);
  for (const block of cachedBlocks) {
    expect(block).toContain(
      'add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;',
    );
    expect(block).toContain('add_header X-Content-Type-Options "nosniff" always;');
    expect(block).toContain('add_header X-Frame-Options "SAMEORIGIN" always;');
    expect(block).toContain(
      'add_header Referrer-Policy "strict-origin-when-cross-origin" always;',
    );
    expect(block).not.toContain('static-site-hardening.conf');
  }
});
