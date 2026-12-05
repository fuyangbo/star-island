import { createReadStream } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import { basename, join, resolve, sep } from 'node:path';
import type { FastifyReply } from 'fastify';
import { AppError } from '../modules/errors.js';

/**
 * Resolve a whitelisted asset file under `rootDir`, checking both `<root>/4a/<rel>` and `<root>/<rel>`
 * and enforcing `path.resolve` + `realpath` containment against traversal and symlink escapes.
 */
export async function resolveSafeAssetPath(
  rootDir: string,
  relativePath: string,
): Promise<string> {
  const resolvedRoot = resolve(rootDir);
  const realRoot = await realpath(resolvedRoot).catch(() => null);
  if (!realRoot) {
    throw new AppError(404, '该教材资源暂未上传，请稍后重试。');
  }

  const candidates =
    basename(resolvedRoot) === '4a'
      ? [relativePath]
      : [join('4a', relativePath), relativePath];

  for (const rel of candidates) {
    const candidate = resolve(resolvedRoot, rel);
    if (
      candidate !== resolvedRoot &&
      !candidate.startsWith(resolvedRoot + sep)
    ) {
      continue;
    }
    const realCandidate = await realpath(candidate).catch(() => null);
    if (!realCandidate || !realCandidate.startsWith(realRoot + sep)) {
      continue;
    }
    const file = await stat(realCandidate).catch(() => null);
    if (file?.isFile() && file.size > 0) {
      return realCandidate;
    }
  }

  throw new AppError(404, '该教材资源暂未上传，请稍后重试。');
}

/**
 * Stream a private textbook audio, image, or PDF asset with HTTP Byte Range (206/416) support
 * and `Cache-Control: no-store`.
 */
export async function sendAudio(
  reply: FastifyReply,
  filePath: string,
  range?: string,
  contentType = 'audio/mpeg',
) {
  const file = await stat(filePath).catch(() => null);
  if (!file?.isFile() || file.size === 0) {
    throw new AppError(404, '该教材资源暂未上传，请稍后重试。');
  }

  reply
    .header('Cache-Control', 'no-store')
    .header('X-Content-Type-Options', 'nosniff')
    .header('Content-Type', contentType)
    .header('Accept-Ranges', 'bytes')
    .header('Content-Disposition', 'inline');

  let start = 0;
  let end = file.size - 1;

  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (!match || (!match[1] && !match[2])) {
      return reply
        .code(416)
        .header('Content-Range', `bytes */${file.size}`)
        .send();
    }
    if (!match[1]) {
      const suffix = Number(match[2]);
      start = Math.max(0, file.size - suffix);
      if (!Number.isSafeInteger(suffix) || suffix <= 0) start = file.size;
    } else {
      start = Number(match[1]);
      end = match[2] ? Math.min(Number(match[2]), file.size - 1) : end;
    }
    if (
      !Number.isSafeInteger(start) ||
      !Number.isSafeInteger(end) ||
      start >= file.size ||
      start < 0 ||
      end < start
    ) {
      return reply
        .code(416)
        .header('Content-Range', `bytes */${file.size}`)
        .send();
    }
    reply
      .code(206)
      .header('Content-Range', `bytes ${start}-${end}/${file.size}`);
  }

  reply.header('Content-Length', end - start + 1);
  return reply.send(createReadStream(filePath, { start, end }));
}
