import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildReciteDictationRound,
  computeReciteDictationStars,
  getBlanksForReciteItem,
  RECITE_DICTATION_BLANKS,
  RECITE_DICTATION_POEM_PACKS,
  splitLineByBlank,
  splitLineByMultipleBlanks
} from './chineseReciteDictation';
import { GRADE4_RECITE_ITEMS } from './chineseRecitePlan';

const TONE_MARK_RE = /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/;
const HANZI_ONLY_RE = /^[\u4e00-\u9fff]+$/;
const EXT_B_RE = /[\u{20000}-\u{2A6DF}\u{2A700}-\u{2EBEF}]/u;

describe('v18 Stage 2B：四年级 16 篇古诗 / 小古文关键字挖空默写验收台 + A4 巩固纸', () => {
  it('100% 精准覆盖 GRADE4_RECITE_ITEMS 全部 16 篇，每篇 6 空共 96 个唯一 blankId', () => {
    expect(GRADE4_RECITE_ITEMS).toHaveLength(16);
    expect(RECITE_DICTATION_POEM_PACKS).toHaveLength(16);
    expect(RECITE_DICTATION_BLANKS).toHaveLength(96);

    const reciteIdSet = new Set(GRADE4_RECITE_ITEMS.map((item) => item.id));
    const blankIdSet = new Set<string>();

    for (const pack of RECITE_DICTATION_POEM_PACKS) {
      expect(reciteIdSet.has(pack.item.id)).toBe(true);
      expect(
        pack.blanks,
        `《${pack.item.title}》(${pack.item.id}) 必须精准配置 6 个易错关键字`
      ).toHaveLength(6);

      for (const blank of pack.blanks) {
        expect(blankIdSet.has(blank.id), `blankId 重复：${blank.id}`).toBe(false);
        blankIdSet.add(blank.id);
        expect(blank.reciteId).toBe(pack.item.id);
      }
    }

    expect(blankIdSet.size).toBe(96);

    // 确认四上 8 篇（48 空）+ 四下 8 篇（48 空）均衡覆盖
    const g4uPacks = RECITE_DICTATION_POEM_PACKS.filter((p) => p.item.term === 'g4u');
    const g4lPacks = RECITE_DICTATION_POEM_PACKS.filter((p) => p.item.term === 'g4l');
    expect(g4uPacks).toHaveLength(8);
    expect(g4lPacks).toHaveLength(8);
  });

  it('全部 96 个挖空项：target 精确命中原句、拼音音节 1:1 匹配、3 个等长互异干扰项、无生僻字与双句号', () => {
    const reciteMap = new Map(GRADE4_RECITE_ITEMS.map((item) => [item.id, item]));

    for (const blank of RECITE_DICTATION_BLANKS) {
      const reciteItem = reciteMap.get(blank.reciteId);
      expect(reciteItem, `${blank.id} 的 reciteId 不存在：${blank.reciteId}`).toBeDefined();

      // lineIndex 合法且 target 必须是该句精确子串
      expect(blank.lineIndex).toBeGreaterThanOrEqual(0);
      expect(blank.lineIndex).toBeLessThan(reciteItem!.lines.length);
      const line = reciteItem!.lines[blank.lineIndex]!;
      expect(
        line.includes(blank.target),
        `${blank.id} 的 target「${blank.target}」不是原句「${line}」的精确子串`
      ).toBe(true);

      // target 为 1–2 个标准常用汉字
      const targetChars = Array.from(blank.target);
      expect(targetChars.length).toBeGreaterThanOrEqual(1);
      expect(targetChars.length).toBeLessThanOrEqual(2);
      expect(HANZI_ONLY_RE.test(blank.target), `${blank.id} target 非纯常用汉字`).toBe(true);

      // splitLineByBlank 还原无损
      const seg = splitLineByBlank(line, blank.target);
      expect(seg.before + seg.target + seg.after).toBe(line);
      expect(seg.target).toBe(blank.target);

      // 拼音带准确声调且音节数与汉字数严格 1:1 匹配
      const syllables = blank.pinyin.trim().split(/\s+/);
      expect(syllables).toHaveLength(targetChars.length);
      for (const syl of syllables) {
        expect(
          TONE_MARK_RE.test(syl),
          `${blank.id}「${blank.target}」拼音音节 "${syl}" 缺少准确声调`
        ).toBe(true);
      }

      // 3 个干扰项：与 target 等长、绝不包含 target、4 项互不相同、纯常用汉字
      expect(blank.distractors).toHaveLength(3);
      const allFour = [blank.target, ...blank.distractors];
      expect(new Set(allFour).size, `${blank.id} 选项存在重复或与 target 相同`).toBe(4);
      for (const d of blank.distractors) {
        expect(
          Array.from(d).length,
          `${blank.id} 干扰项「${d}」长度与「${blank.target}」不一致`
        ).toBe(targetChars.length);
        expect(HANZI_ONLY_RE.test(d), `${blank.id} 干扰项「${d}」含非汉字字符`).toBe(true);
      }

      // 易错字提示非空、无生僻 Ext B 字符、无双句号瑕疵
      expect(blank.tip.trim().length).toBeGreaterThanOrEqual(12);
      expect(EXT_B_RE.test(blank.tip), `${blank.id} tip 含生僻 Ext B 字符`).toBe(false);
      expect(blank.tip.includes('。”。'), `${blank.id} tip 含双句号`).toBe(false);
      expect(blank.tip.includes('。。'), `${blank.id} tip 含双句号`).toBe(false);
    }

    // 校验每句多挖空无重叠，切分后可 100% 还原原句
    for (const pack of RECITE_DICTATION_POEM_PACKS) {
      pack.item.lines.forEach((line, lineIdx) => {
        const lineBlanks = pack.blanks.filter((b) => b.lineIndex === lineIdx);
        const pieces = splitLineByMultipleBlanks(line, lineBlanks);
        const reconstructed = pieces.map((p) => p.text).join('');
        expect(reconstructed).toBe(line);
        const blankPieceCount = pieces.filter((p) => p.kind === 'blank').length;
        expect(blankPieceCount).toBe(lineBlanks.length);
      });
    }
  });

  it('抽题引擎（单篇验收 / 综合抽测 / 🔥 错字回炉）与算星函数行为精准、选项分散无剧透', () => {
    // 1. 单篇逐句验收：精确 6 题，且选项均含唯一正确答案
    const poemRound = buildReciteDictationRound({ reciteId: 'rec-g4u-01', seedOffset: 1 });
    expect(poemRound).toHaveLength(6);
    expect(poemRound.map((q) => q.blank.id)).toEqual(
      getBlanksForReciteItem('rec-g4u-01').map((b) => b.id)
    );
    for (const q of poemRound) {
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.options[q.correctIndex]).toBe(q.blank.target);
      // 挖空前后片段不含答案剧透（因为所有 target 在各自句中仅出现 1 次）
      expect(q.segment.before.includes(q.blank.target)).toBe(false);
      expect(q.segment.after.includes(q.blank.target)).toBe(false);
    }

    // 2. 错字回炉模式：优先抽取 wrongBlankIds 且标记 isWrongRetry
    const wrongIds = ['rd-g4u-01-6', 'rd-g4u-07-6', 'rd-g4l-03-5'];
    const masteredIds = ['rd-g4u-01-1', 'rd-g4u-01-2'];
    const wrongRound = buildReciteDictationRound({
      scope: 'wrong',
      wrongBlankIds: wrongIds,
      masteredBlankIds: masteredIds,
      count: 8,
      seedOffset: 2
    });
    expect(wrongRound).toHaveLength(8);
    expect(new Set(wrongRound.map((q) => q.blank.id)).size).toBe(8);
    expect(wrongRound.slice(0, 3).map((q) => q.blank.id)).toEqual(wrongIds);
    expect(wrongRound.slice(0, 3).every((q) => q.isWrongRetry)).toBe(true);
    expect(wrongRound.some((q) => masteredIds.includes(q.blank.id))).toBe(false);

    // 答案位置 A/B/C/D 严格均匀分散 [2, 2, 2, 2]
    const posDist = [0, 0, 0, 0];
    for (const q of wrongRound) {
      posDist[q.correctIndex]! += 1;
    }
    expect(posDist).toEqual([2, 2, 2, 2]);

    // 3. 四上 / 四下分学期抽考隔离
    const roundG4u = buildReciteDictationRound({ scope: 'g4u', count: 8 });
    expect(roundG4u).toHaveLength(8);
    expect(roundG4u.every((q) => q.reciteItem.term === 'g4u')).toBe(true);

    const roundG4l = buildReciteDictationRound({ scope: 'g4l', count: 8 });
    expect(roundG4l).toHaveLength(8);
    expect(roundG4l.every((q) => q.reciteItem.term === 'g4l')).toBe(true);

    // 4. 算星规则：>=80% 得 2 星、>=50% 得 1 星、否则 0 星
    expect(computeReciteDictationStars(6, 6)).toBe(2);
    expect(computeReciteDictationStars(5, 6)).toBe(2);
    expect(computeReciteDictationStars(4, 6)).toBe(1);
    expect(computeReciteDictationStars(3, 6)).toBe(1);
    expect(computeReciteDictationStars(2, 6)).toBe(0);
    expect(computeReciteDictationStars(7, 8)).toBe(2);
    expect(computeReciteDictationStars(6, 8)).toBe(1);
    expect(computeReciteDictationStars(4, 8)).toBe(1);
    expect(computeReciteDictationStars(3, 8)).toBe(0);
    expect(computeReciteDictationStars(0, 0)).toBe(0);
  });

  it('静态安全红线审计：0 禁用元素/API、独立打印类名 is-v18-recite-dictation-printing、护眼覆盖与无剧透渲染', () => {
    const srcDir = resolve(__dirname, '..');
    const filesToScan = [
      'data/chineseReciteDictation.ts',
      'components/ChineseReciteDictationPage.vue',
      'styles/chinese-v18.css'
    ];

    const forbiddenPatterns = [
      /<dialog\b/i,
      /<input\b/i,
      /<textarea\b/i,
      /\bv-html\b/,
      /\binnerHTML\b/,
      /\bwindow\.confirm\b/,
      /\bwindow\.prompt\b/
    ];

    for (const rel of filesToScan) {
      const content = readFileSync(resolve(srcDir, rel), 'utf-8');
      for (const re of forbiddenPatterns) {
        expect(re.test(content), `${rel} 违反安全红线：命中 ${re}`).toBe(false);
      }
    }

    const vueSrc = readFileSync(
      resolve(srcDir, 'components/ChineseReciteDictationPage.vue'),
      'utf-8'
    );
    // 独立打印隔离守卫校验
    expect(vueSrc).toContain('is-v18-recite-dictation-printing');
    expect(vueSrc).not.toContain('is-v17-pinyin-sheet-printing');
    expect(vueSrc).not.toContain('is-cn-printing');
    expect(vueSrc).toContain('<Teleport to="body">');
    expect(vueSrc).toContain('v18-recite-print-sheet');
    expect(vueSrc).toContain(':disabled="isPrinting || printItems.length === 0"');
    expect(vueSrc).toContain('afterprint');
    expect(vueSrc).toContain("matchMedia('print')");
    expect(vueSrc).toContain('60_000');
    expect(vueSrc).toContain('isUnmounted');
    expect(vueSrc).toContain('cleanupPrintMode');
    expect(vueSrc).toContain('onBeforeUnmount');

    // 语音与切孩子清理校验
    expect(vueSrc).toContain('createChineseSpeaker');
    expect(vueSrc).toContain('speaker.dispose()');
    expect(vueSrc).toContain('[() => props.stats, () => props.childName]');
    expect(vueSrc).toContain("emit('back')");
    expect(vueSrc).toContain("emit('complete'");

    // CSS 护眼样式与独立打印隔离规则校验
    const cssSrc = readFileSync(resolve(srcDir, 'styles/chinese-v18.css'), 'utf-8');
    expect(cssSrc).toContain('body.eye-care');
    expect(cssSrc).toContain('@media print');
    expect(cssSrc).toContain('body.is-v18-recite-dictation-printing {');
    expect(cssSrc).toContain('background: #ffffff !important;');
    expect(cssSrc).toContain(
      'body.is-v18-recite-dictation-printing > *:not(.v18-recite-print-sheet)'
    );
    expect(cssSrc).toContain(
      'body.is-v18-recite-dictation-printing .v18-recite-print-sheet'
    );
    expect(cssSrc).toContain('break-before: page');
  });
});
