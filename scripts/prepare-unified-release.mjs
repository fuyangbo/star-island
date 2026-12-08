import {
  chmod,
  cp,
  mkdir,
  readdir,
  readFile,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import { createRequire } from 'node:module';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const require = createRequire(join(root, 'package.json'));
const { parse: parseYaml } = require('yaml');

const lock = parseYaml(await readFile(join(root, 'pnpm-lock.yaml'), 'utf8'));
const runtimeLock = JSON.parse(
  await readFile(
    join(root, 'infra/production/runtime-package-lock.json'),
    'utf8',
  ),
);
const pinned = runtimeLock.packages?.['']?.dependencies ?? {};

const dependencies = {};
const registerDep = (name, version, source) => {
  if (name in dependencies && dependencies[name] !== version) {
    throw new Error(
      `后端依赖版本冲突 (${name}): ${dependencies[name]} vs ${version} (${source})`,
    );
  }
  dependencies[name] = version;
};

for (const importer of ['apps/api', 'apps/worker', 'packages/shared']) {
  const importerDeps = lock.importers?.[importer]?.dependencies ?? {};
  for (const [name, value] of Object.entries(importerDeps)) {
    if (name === '@math/shared') continue;
    const cleanVersion = String(value.version).split('(')[0];
    registerDep(name, cleanVersion, importer);
  }
}

const rootDeps = lock.importers?.['.']?.dependencies ?? {};
for (const [name, value] of Object.entries(rootDeps)) {
  const cleanVersion = String(value.version).split('(')[0];
  registerDep(name, cleanVersion, '.');
}

const rootPrismaVersion =
  lock.importers?.['.']?.devDependencies?.prisma?.version;
if (!rootPrismaVersion) {
  throw new Error('pnpm-lock.yaml 缺少 root devDependencies.prisma');
}
registerDep(
  'prisma',
  String(rootPrismaVersion).split('(')[0],
  '.devDependencies',
);
registerDep('@math/shared', 'file:./packages/shared', 'workspace');

const depKeys = Object.keys(dependencies).sort();
const pinnedKeys = Object.keys(pinned).sort();
const drift = [];

for (const key of depKeys) {
  if (!(key in pinned)) {
    drift.push(`新增未授权依赖: ${key}@${dependencies[key]}`);
  } else if (pinned[key] !== dependencies[key]) {
    drift.push(
      `版本漂移 (${key}): lock=${dependencies[key]} vs pinned=${pinned[key]}`,
    );
  }
}
for (const key of pinnedKeys) {
  if (!(key in dependencies)) {
    drift.push(`缺少锁文件依赖: ${key}@${pinned[key]}`);
  }
}
if (drift.length > 0) {
  throw new Error(
    `零新生产依赖校验失败，请保持与 infra/production/runtime-package-lock.json 100% 一致：\n- ${drift.join('\n- ')}`,
  );
}

const externalCount = depKeys.filter((k) => k !== '@math/shared').length;
if (externalCount !== 12) {
  throw new Error(`预期 12 个外部生产依赖，实际为 ${externalCount} 个`);
}

const sortedDependencies = Object.fromEntries(
  depKeys.map((k) => [k, dependencies[k]]),
);

async function assertExists(filePath, hint) {
  const info = await stat(filePath).catch(() => null);
  if (!info) {
    throw new Error(`缺少必要产物: ${filePath}${hint ? ` (${hint})` : ''}`);
  }
}

await assertExists(
  join(root, 'packages/shared/dist/index.js'),
  '请先运行 pnpm --filter @math/shared build',
);
await assertExists(
  join(root, 'apps/api/dist/server.js'),
  '请先运行 pnpm --filter @star/api build',
);
await assertExists(
  join(root, 'apps/worker/dist/index.js'),
  '请先运行 pnpm --filter @star/worker build',
);

const prismaClientEntry = require.resolve('@prisma/client');
const prismaClientSrc = resolve(
  dirname(prismaClientEntry),
  '..',
  '..',
  '.prisma',
  'client',
);
await assertExists(
  join(prismaClientSrc, 'index.js'),
  '请先运行 pnpm db:generate',
);
await assertExists(
  join(prismaClientSrc, 'libquery_engine-debian-openssl-3.0.x.so.node'),
  '请确保 prisma/schema.prisma 的 binaryTargets 包含 debian-openssl-3.0.x 并运行 pnpm db:generate',
);

const stage = join(root, 'release/v2-unified-payload');
await rm(stage, { recursive: true, force: true });
await mkdir(stage, { recursive: true });
await mkdir(join(stage, 'data/private'), { recursive: true });
await mkdir(join(stage, 'data/english-assets'), { recursive: true });

await writeFile(
  join(stage, 'package.json'),
  `${JSON.stringify(
    {
      name: 'math-growth-runtime',
      private: true,
      type: 'module',
      dependencies: sortedDependencies,
    },
    null,
    2,
  )}\n`,
);

await cp(join(root, 'apps/api/dist'), join(stage, 'api'), { recursive: true });
await cp(join(root, 'apps/worker/dist'), join(stage, 'worker'), {
  recursive: true,
});

await mkdir(join(stage, 'packages/shared'), { recursive: true });
await cp(
  join(root, 'packages/shared/dist'),
  join(stage, 'packages/shared/dist'),
  { recursive: true },
);
await writeFile(
  join(stage, 'packages/shared/package.json'),
  `${JSON.stringify(
    {
      name: '@math/shared',
      version: '0.1.0',
      type: 'module',
      exports: './dist/index.js',
      dependencies: { zod: sortedDependencies.zod },
    },
    null,
    2,
  )}\n`,
);

await cp(join(root, 'prisma'), join(stage, 'prisma'), { recursive: true });
await cp(join(root, 'assets'), join(stage, 'assets'), { recursive: true });
await mkdir(join(stage, 'scripts'), { recursive: true });
await cp(
  join(root, 'scripts/migrate-english-sqlite.mjs'),
  join(stage, 'scripts/migrate-english-sqlite.mjs'),
);
await cp(
  join(root, 'scripts/reset-parent-password.mjs'),
  join(stage, 'scripts/reset-parent-password.mjs'),
);

const prismaOverlayDir = join(stage, 'prisma-client-overlay/.prisma/client');
await mkdir(prismaOverlayDir, { recursive: true });
await cp(prismaClientSrc, prismaOverlayDir, {
  recursive: true,
  filter: (src) => !basename(src).toLowerCase().includes('darwin'),
});

const overlayFiles = await readdir(prismaOverlayDir);
if (overlayFiles.some((f) => f.toLowerCase().includes('darwin'))) {
  throw new Error('prisma-client-overlay 中仍包含 darwin 二进制文件！');
}
for (const requiredPrismaFile of [
  'index.js',
  'default.js',
  'index.d.ts',
  'package.json',
  'schema.prisma',
  'libquery_engine-debian-openssl-3.0.x.so.node',
]) {
  await assertExists(join(prismaOverlayDir, requiredPrismaFile));
}

const prodDir = join(root, 'infra/production');
const prodEntries = await readdir(prodDir);
const infraCopies = [
  ['compose.safe.yml', 'compose.safe.yml'],
  ['backup.sh', 'backup.sh'],
  ['html_star.7niao.top.conf', 'html_star.7niao.top.conf'],
  ['runtime-package-lock.json', 'package-lock.json'],
  ['resource-check.py', 'resource-check.py'],
  ['resource-guard.py', 'resource-guard.py'],
];
for (const entry of prodEntries.sort()) {
  if (/^math-growth.*\.(service|timer)$/.test(entry)) {
    infraCopies.push([entry, entry]);
  }
}

for (const [srcName, dstName] of infraCopies) {
  await cp(join(prodDir, srcName), join(stage, dstName));
}
await chmod(join(stage, 'backup.sh'), 0o755);

async function cleanAppleJunk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.name === '.DS_Store' || entry.name.startsWith('._')) {
      await rm(full, { recursive: true, force: true });
      continue;
    }
    if (entry.isDirectory()) {
      await cleanAppleJunk(full);
    }
  }
}
await cleanAppleJunk(stage);

const requiredOutputs = [
  'package.json',
  'package-lock.json',
  'api/server.js',
  'api/app.js',
  'worker/index.js',
  'packages/shared/package.json',
  'packages/shared/dist/index.js',
  'prisma/schema.prisma',
  'prisma/seed.ts',
  'prisma/migrations/202612040001_unified_backend_sso/migration.sql',
  'scripts/migrate-english-sqlite.mjs',
  'scripts/reset-parent-password.mjs',
  'prisma-client-overlay/.prisma/client/index.js',
  'prisma-client-overlay/.prisma/client/default.js',
  'prisma-client-overlay/.prisma/client/libquery_engine-debian-openssl-3.0.x.so.node',
  'compose.safe.yml',
  'backup.sh',
  'html_star.7niao.top.conf',
  'resource-check.py',
  'resource-guard.py',
  'math-growth.service',
  'math-growth-guard.service',
  'math-growth-guard.timer',
  'math-growth-backup.service',
  'math-growth-backup.timer',
];
for (const rel of requiredOutputs) {
  await assertExists(join(stage, rel));
}

console.log(
  '==> 零新生产依赖校验通过 (12 外部依赖 + @math/shared 与 runtime-package-lock.json 完全一致)',
);
console.log(
  `==> Prisma Client overlay 已就绪 (${overlayFiles.length} 个文件，已剔除所有 darwin 引擎)`,
);
console.log(`==> 生产发布热更包已生成至: ${stage}`);
console.log(
  `==> 包含运维配置 (${infraCopies.length} 项): ${infraCopies.map(([, dst]) => dst).join(', ')}`,
);
