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
