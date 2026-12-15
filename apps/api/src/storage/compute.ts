export {};
// Short lived media processor. Never loads Prisma, sessions, Redis or API keys.
let text = '';
for await (const chunk of process.stdin) {
  text += String(chunk);
  if (text.length > 128 * 1024) throw new Error('INPUT_TOO_LARGE');
}
const input = JSON.parse(text);
const sharp = (await import('sharp')).default;
sharp.concurrency(1);
sharp.cache(false);
let output: unknown;
if (input.op === 'metadata') {
  const meta = await sharp(input.path, {
    limitInputPixels: 12600000,
  }).metadata();
  output = { format: meta.format };
} else if (input.op === 'preview') {
  const { preview } = await import('./image-preview.js');
  output = await preview(input.path, input.previewPath);
} else if (input.op === 'pdf') {
  const { makePdfs } = await import('./pdf-render.js');
  output = await makePdfs(
    input.root,
    input.key,
    input.title,
    input.questions,
    input.spacing ?? 'standard',
  );
} else if (input.op === 'crop') {
  const image = await sharp(input.path)
    .rotate(input.rotation)
    .extract(input.region)
    .jpeg()
    .toBuffer();
  output = { base64: image.toString('base64') };
} else if (input.op === 'rotate') {
  const image = await sharp(input.path)
    .rotate(input.rotation)
    .jpeg()
    .toBuffer();
  output = { base64: image.toString('base64') };
} else if (input.op === 'ai') {
  const image = await sharp(input.path)
    .rotate(input.rotation)
    .resize({
      width: 1600,
      height: 1600,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .jpeg({ quality: 85 })
    .toBuffer();
  const masks = input.masks as {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  }[];
  if (!masks.length) output = { base64: image.toString('base64') };
  else {
    const meta = await sharp(image).metadata();
    const width = meta.width!,
      height = meta.height!;
    const rects = masks
      .map(
        (b) =>
          `<rect x="${Math.floor(b.x1 * width)}" y="${Math.floor(b.y1 * height)}" width="${Math.ceil((b.x2 - b.x1) * width) + 2}" height="${Math.ceil((b.y2 - b.y1) * height) + 2}" fill="black"/>`,
      )
      .join('');
    const data = await sharp(image)
      .composite([
        {
          input: Buffer.from(
            `<svg width="${width}" height="${height}">${rects}</svg>`,
          ),
        },
      ])
      .jpeg({ quality: 85 })
      .toBuffer();
    output = { base64: data.toString('base64') };
  }
} else throw new Error('UNKNOWN_OPERATION');
process.stdout.write(JSON.stringify(output));
