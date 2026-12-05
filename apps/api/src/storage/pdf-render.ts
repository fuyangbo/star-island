import PDFDocument from 'pdfkit';
import { createWriteStream, existsSync } from 'node:fs';
import { mkdir, unlink } from 'node:fs/promises';
import { finished } from 'node:stream/promises';
import { resolve } from 'node:path';
export type PrintQuestion = {
  questionNo: string;
  cleanStemText: string | null;
  cleanAnswerText: string | null;
};
let busy = false;
export async function makePdfs(
  root: string,
  key: string,
  title: string,
  questions: PrintQuestion[],
) {
  if (busy) throw new Error('PRINT_BUSY');
  busy = true;
  const files = [key + '-worksheet.pdf', key + '-answers.pdf'];
  try {
    await mkdir(root, { recursive: true, mode: 0o700 });
    for (let kind = 0; kind < 2; kind++) {
      const doc = new PDFDocument({
        size: 'A4',
        margin: 48,
        bufferPages: true,
        info: { Title: kind ? '家长答案页' : title, Author: '数学成长岛' },
      });
      const output = createWriteStream(resolve(root, files[kind]!), {
        mode: 0o600,
        flags: 'wx',
      });
      const done = finished(output);
      doc.on('error', (error) => output.destroy(error));
      doc.pipe(output);
      doc.font(
        process.env.PDF_FONT_PATH ??
          (existsSync(resolve('assets/fonts/MathGrowthSans.ttf'))
            ? resolve('assets/fonts/MathGrowthSans.ttf')
            : resolve('../../assets/fonts/MathGrowthSans.ttf')),
      );
      doc
        .fillColor('#173e35')
        .fontSize(20)
        .text(kind ? '家长答案页' : title, { width: 499 });
      doc
        .moveDown(0.4)
        .fillColor('#567068')
        .fontSize(10)
        .text(
          new Date().toLocaleDateString('zh-CN', {
            timeZone: 'Asia/Shanghai',
          }) +
            ' · ' +
            (kind
              ? '请与孩子练习卷分开保管'
              : '姓名：____________  日期：____________'),
        );
      doc.moveDown(1);
      for (let i = 0; i < questions.length; i++) {
        const q = questions[i]!;
        const text = kind ? q.cleanAnswerText! : q.cleanStemText!;
        doc.fontSize(12);
        const height = doc.heightOfString(`${i + 1}. ${text}`, {
          width: 499,
          lineGap: 4,
        });
        const blank = kind ? 24 : 110;
        if (doc.y + height + blank > 760) doc.addPage();
        doc
          .fillColor('#183a32')
          .fontSize(12)
          .text(`${i + 1}. ${text}`, { width: 499, lineGap: 4 });
        doc.moveDown();
        if (!kind) {
          doc.strokeColor('#d9e4df');
          const y = doc.y + 70;
          doc.moveTo(48, y).lineTo(547, y).stroke();
          doc.y = y + 24;
        }
      }
      const range = doc.bufferedPageRange();
      for (let i = 0; i < range.count; i++) {
        doc.switchToPage(i);
        doc
          .fillColor('#657b73')
          .fontSize(9)
          .text(
            `数学成长岛 · ${kind ? '家长答案' : '独立练习'} · ${i + 1} / ${range.count}`,
            48,
            777,
            { width: 499, align: 'center', lineBreak: false },
          );
      }
      doc.end();
      await done;
    }
    return { worksheet: files[0]!, answers: files[1]! };
  } catch (e) {
    await Promise.all(
      files.map((f) => unlink(resolve(root, f)).catch(() => {})),
    );
    throw e;
  } finally {
    busy = false;
  }
}
