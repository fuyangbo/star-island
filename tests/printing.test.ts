import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPrintJobSchema } from '../apps/api/src/modules/printing';
import { makePdfs as makePdfsViaSubprocess } from '../apps/api/src/storage/pdf';
import {
  makePdfs as renderPdfsDirect,
  type PrintQuestion,
} from '../apps/api/src/storage/pdf-render';

function countPdfPages(pdf: Buffer): number {
  const latin1 = pdf.toString('latin1');
  const matches = latin1.match(/\/Type\s*\/Page\b(?!s)/g);
  return matches ? matches.length : 0;
}

function encodePdfUtf16BeBuffer(text: string): Buffer {
  const bytes = Buffer.alloc(2 + text.length * 2);
  bytes[0] = 0xfe;
  bytes[1] = 0xff;
  for (let i = 0; i < text.length; i++) {
    bytes.writeUInt16BE(text.charCodeAt(i), 2 + i * 2);
  }
  return bytes;
}

function containsPdfTextMetadata(pdf: Buffer, text: string): boolean {
  const utf16Buf = encodePdfUtf16BeBuffer(text);
  const hex = utf16Buf.toString('hex');
  return (
    pdf.includes(utf16Buf) || pdf.toString('latin1').toLowerCase().includes(hex)
  );
}

const fiveQuestions: PrintQuestion[] = [
  {
    questionNo: '1',
    cleanStemText: '计算：325 + 478 - 196 = （    ）',
    cleanAnswerText: '答案：607。先算 325 + 478 = 803，再算 803 - 196 = 607。',
  },
  {
    questionNo: '2',
    cleanStemText: '竖式计算：46 × 28 = （    ）',
    cleanAnswerText: '答案：1288。',
  },
  {
    questionNo: '3',
    cleanStemText:
      '学校买来 360 本故事书，平均分给 6 个年级，每个年级有 4 个班，平均每班分到多少本？',
    cleanAnswerText: '答案：15 本。360 ÷ 6 ÷ 4 = 15（本）。',
  },
  {
    questionNo: '4',
    cleanStemText: '一个长方形花坛长 18 米，宽 12 米，它的周长是多少米？',
    cleanAnswerText: '答案：60 米。（18 + 12）× 2 = 60（米）。',
  },
  {
    questionNo: '5',
    cleanStemText: '比较大小并填空：2 千米 50 米 = （    ）米。',
    cleanAnswerText: '答案：2050 米。',
  },
];

describe('A4 print-jobs schema compatibility and dual spacing PDF engine', () => {
  let workDir: string;

  beforeAll(async () => {
    workDir = await mkdtemp(join(tmpdir(), 'star-print-test-'));
  });

  afterAll(async () => {
    if (workDir) {
      await rm(workDir, { recursive: true, force: true });
    }
  });

  it('defaults spacing to standard for backward-compatible POST /api/math/print-jobs payloads', () => {
    const basePayload = {
      childId: randomUUID(),
      requestKey: randomUUID(),
      title: '四年级错题重练卷',
      questionIds: [randomUUID()],
    };

    const legacyParsed = createPrintJobSchema.parse(basePayload);
    expect(legacyParsed.spacing).toBe('standard');

    const standardParsed = createPrintJobSchema.parse({
      ...basePayload,
      spacing: 'standard',
    });
    expect(standardParsed.spacing).toBe('standard');

    const spaciousParsed = createPrintJobSchema.parse({
      ...basePayload,
      spacing: 'spacious',
    });
    expect(spaciousParsed.spacing).toBe('spacious');

    expect(() =>
      createPrintJobSchema.parse({ ...basePayload, spacing: 'giant' }),
    ).toThrow();
    expect(() =>
      createPrintJobSchema.parse({ ...basePayload, extraField: true }),
    ).toThrow();
  });

  it('renders valid standard and spacious PDFs where spacious triggers more pages for 5 questions', async () => {
    const standardFiles = await renderPdfsDirect(
      workDir,
      'direct-standard',
      '数学错题重练卷',
      fiveQuestions,
      'standard',
    );
    const spaciousFiles = await renderPdfsDirect(
      workDir,
      'direct-spacious',
      '数学错题重练卷',
      fiveQuestions,
      'spacious',
    );

    const standardWorksheet = await readFile(
      join(workDir, standardFiles.worksheet),
    );
    const standardAnswers = await readFile(
      join(workDir, standardFiles.answers),
    );
    const spaciousWorksheet = await readFile(
      join(workDir, spaciousFiles.worksheet),
    );
    const spaciousAnswers = await readFile(
      join(workDir, spaciousFiles.answers),
    );
    expect(spaciousWorksheet.subarray(0, 5).toString()).toBe('%PDF-');
    expect(spaciousAnswers.subarray(0, 5).toString()).toBe('%PDF-');

    const longStem =
      '一块大型长方形生态农场准备划分成若干实验种植区，已知东西方向总长度是 640 米，南北方向总宽度是 375 米。'.repeat(
        18,
      );
    const longQuestions: PrintQuestion[] = [
      {
        questionNo: '1',
        cleanStemText: longStem,
        cleanAnswerText: '面积 24 公顷，共需围栏 2030 米。',
      },
      {
        questionNo: '2',
        cleanStemText: '简便计算：125 × 32 × 25。',
        cleanAnswerText: '100000',
      },
    ];
    const longSpacious = await renderPdfsDirect(
      workDir,
      'direct-long-spacious',
      '超长题干大留白测试卷',
      longQuestions,
      'spacious',
    );
    const longSpaciousBuf = await readFile(
      join(workDir, longSpacious.worksheet),
    );
    expect(longSpaciousBuf.subarray(0, 5).toString()).toBe('%PDF-');
    // 超长首题不应产生仅含标题的空白第 1 页，同时草稿区换页后总页数 >= 2 且合理
    const longPages = countPdfPages(longSpaciousBuf);
    expect(longPages).toBeGreaterThanOrEqual(2);
    expect(longPages).toBeLessThanOrEqual(3);

    expect(standardWorksheet.subarray(0, 4).toString('latin1')).toBe('%PDF');
    expect(standardAnswers.subarray(0, 4).toString('latin1')).toBe('%PDF');
    expect(spaciousWorksheet.subarray(0, 4).toString('latin1')).toBe('%PDF');
    expect(spaciousAnswers.subarray(0, 4).toString('latin1')).toBe('%PDF');

    const standardPages = countPdfPages(standardWorksheet);
    const spaciousPages = countPdfPages(spaciousWorksheet);
    expect(standardPages).toBe(1);
    expect(spaciousPages).toBeGreaterThan(standardPages);
    expect(spaciousPages).toBeGreaterThanOrEqual(2);

    // 验证 PDF Author 已收口为「羊驼学习机 · 错题重练」
    expect(
      containsPdfTextMetadata(spaciousWorksheet, '羊驼学习机 · 错题重练'),
    ).toBe(true);
    expect(containsPdfTextMetadata(spaciousWorksheet, '数学成长岛')).toBe(
      false,
    );
  }, 30000);

  it('propagates spacing through pdf.ts -> heavy.ts -> compute.ts -> pdf-render.ts', async () => {
    const standardFiles = await makePdfsViaSubprocess(
      workDir,
      'ipc-standard',
      '跨进程标准卷',
      fiveQuestions,
      'standard',
    );
    const spaciousFiles = await makePdfsViaSubprocess(
      workDir,
      'ipc-spacious',
      '跨进程大留白卷',
      fiveQuestions,
      'spacious',
    );

    const standardPdf = await readFile(join(workDir, standardFiles.worksheet));
    const spaciousPdf = await readFile(join(workDir, spaciousFiles.worksheet));

    expect(standardPdf.subarray(0, 4).toString('latin1')).toBe('%PDF');
    expect(spaciousPdf.subarray(0, 4).toString('latin1')).toBe('%PDF');
    expect(countPdfPages(spaciousPdf)).toBeGreaterThan(
      countPdfPages(standardPdf),
    );
  }, 30000);
});
