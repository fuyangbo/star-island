import sharp from 'sharp';
import { AppError } from '../modules/errors.js';
sharp.concurrency(1);
sharp.cache(false);
export async function preview(path: string, previewPath: string) {
  const metadata = await sharp(path, {
    limitInputPixels: 12_600_000,
  }).metadata();
  if (
    !['jpeg', 'png', 'webp'].includes(metadata.format ?? '') ||
    (metadata.pages ?? 1) !== 1
  )
    throw new AppError(400, '仅支持单张 JPG、PNG 或 WebP 图片');
  const info = await sharp(path, { limitInputPixels: 12_600_000 })
    .rotate()
    .resize({
      width: 2400,
      height: 2400,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .jpeg({ quality: 90 })
    .toFile(previewPath);
  const small = await sharp(previewPath)
    .resize({ width: 360, height: 360, fit: 'inside' })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const stats = await sharp(small.data, { raw: small.info }).stats();
  const notes: string[] = [];
  if (Math.min(info.width, info.height) < 800)
    notes.push('图片尺寸偏小，建议重拍');
  if ((stats.channels[0]?.mean ?? 255) < 60)
    notes.push('图片较暗，建议补光重拍');
  let sum = 0,
    sum2 = 0,
    count = 0;
  const w = small.info.width,
    h = small.info.height;
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const v =
        4 * small.data[i]! -
        small.data[i - 1]! -
        small.data[i + 1]! -
        small.data[i - w]! -
        small.data[i + w]!;
      sum += v;
      sum2 += v * v;
      count++;
    }
  if (count && sum2 / count - (sum / count) ** 2 < 25)
    notes.push('边缘细节较少，可能模糊；请人工放大检查');
  return {
    width: info.width,
    height: info.height,
    notes,
    format: metadata.format!,
  };
}
