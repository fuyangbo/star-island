import { mkdir, unlink, realpath } from 'node:fs/promises';
import { createWriteStream, createReadStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { randomUUID, createHash } from 'node:crypto';
import { resolve, sep } from 'node:path';
import type { Readable } from 'node:stream';
import { compute } from './heavy.js';
import { AppError } from '../modules/errors.js';
let processingBusy = false;
export class ImageStorage {
  constructor(readonly root: string) {}
  async exclusive<T>(task: () => Promise<T>) {
    if (processingBusy)
      throw new AppError(429, '正在处理另一项任务，请稍后重试');
    processingBusy = true;
    try {
      return await task();
    } finally {
      processingBusy = false;
    }
  }
  async ingest(stream: Readable) {
    await mkdir(this.root, { recursive: true, mode: 0o700 });
    const key = randomUUID();
    const original = key + '.bin';
    const preview = key + '.jpg';
    try {
      await pipeline(
        stream,
        createWriteStream(resolve(this.root, original), {
          flags: 'wx',
          mode: 0o600,
        }),
      );
      const path = resolve(this.root, original);
      const info = await compute<{
        width: number;
        height: number;
        notes: string[];
        format: string;
      }>({ op: 'preview', path, previewPath: resolve(this.root, preview) });
      const hash = createHash('sha256');
      for await (const chunk of createReadStream(path)) hash.update(chunk);
      return {
        original,
        preview,
        width: info.width,
        height: info.height,
        checksum: hash.digest('hex'),
        notes: info.notes,
        format: info.format,
      };
    } catch (error) {
      await this.remove(original, preview);
      if (error instanceof AppError) throw error;
      throw new AppError(
        400,
        '图片无法解码、尺寸超过1260万像素，或上传中断；请调整后重试',
      );
    }
  }
  async file(key: string) {
    if (!/^[a-f0-9-]{36}\.(bin|jpg)$/.test(key))
      throw new AppError(404, '图片不存在');
    const path = await realpath(resolve(this.root, key)).catch(() => null);
    const root = await realpath(this.root);
    if (!path || !path.startsWith(root + sep))
      throw new AppError(404, '图片不存在');
    return path;
  }
  async remove(...keys: string[]) {
    await Promise.all(
      keys.map((k) => unlink(resolve(this.root, k)).catch(() => {})),
    );
  }
  /**
   * Safely remove relative file paths constrained under `this.root`.
   */
  async removeUnderRoot(...relativePaths: string[]) {
    const base = resolve(this.root);
    await Promise.all(
      relativePaths.map((relativePath) => {
        const target = resolve(base, relativePath);
        if (!target.startsWith(base + sep)) return Promise.resolve();
        return unlink(target).catch(() => {});
      }),
    );
  }
  /**
   * Remove generated print PDF files under `<root>/prints`.
   */
  async removePrints(...pdfNames: string[]) {
    await Promise.all(
      pdfNames.map((name) =>
        /^[a-f0-9-]{36}-(worksheet|answers)\.pdf$/.test(name)
          ? unlink(resolve(this.root, 'prints', name)).catch(() => {})
          : Promise.resolve(),
      ),
    );
  }
}
