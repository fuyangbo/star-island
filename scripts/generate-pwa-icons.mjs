#!/usr/bin/env node
/**
 * 从 apps/portal/public/icon.svg 生成 iPadOS / iOS / Android PWA 所需的 PNG 图标。
 */
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const publicDir = join(root, 'apps/portal/public');
const svgPath = join(publicDir, 'icon.svg');

const svgBuffer = await readFile(svgPath);

const outputs = [
  { name: 'apple-touch-icon.png', size: 180 },
  { name: 'icon-192.png', size: 192 },
  { name: 'icon-512.png', size: 512 },
];

for (const { name, size } of outputs) {
  await sharp(svgBuffer, { density: 384 })
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toFile(join(publicDir, name));
  console.log(`Generated ${name} (${size}x${size})`);
}
