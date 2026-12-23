import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildPinyinQuizRound,
  CLASSIC_BOOK_CARDS,
  CLASSIC_BOOK_QUESTIONS,
  computeClassicBookStars,
  pickClassicBookRound,
  PINYIN_UNIT_PACKS,
  PINYIN_WORD_BANK,
  splitPinyinCells
} from './chineseClassicBooks';

const TONE_MARK_RE = /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/;

function stripPunctuation(text: string): string {
  return text.replace(/[，。！？、；：“”‘’《》—…（）()\s]/g, '');
}

describe('v17 Stage 2B：快乐读书吧必考名著导读 + 看拼音写词语 A4 田字格专项纸', () => {
  it('快乐读书吧 24 张名著导览卡（四上神话 12 + 四下科普 12）结构完整、ID 唯一、无双句号瑕疵', () => {
    expect(CLASSIC_BOOK_CARDS).toHaveLength(24);

    const cards4u = CLASSIC_BOOK_CARDS.filter((c) => c.term === '4u');
    const cards4d = CLASSIC_BOOK_CARDS.filter((c) => c.term === '4d');
    expect(cards4u).toHaveLength(12);
    expect(cards4d).toHaveLength(12);

    const cardIds = new Set<string>();
    for (const card of CLASSIC_BOOK_CARDS) {
      expect(cardIds.has(card.id), `导览卡 ID 重复：${card.id}`).toBe(false);
      cardIds.add(card.id);

      expect(card.bookTitle.trim().length).toBeGreaterThanOrEqual(4);
      expect(card.authorOrigin.trim().length).toBeGreaterThanOrEqual(4);
      expect(card.topicTitle.trim().length).toBeGreaterThanOrEqual(3);
      expect(card.coreIdea.trim().length).toBeGreaterThanOrEqual(20);
      expect(card.mnemonic.trim().length).toBeGreaterThanOrEqual(10);
      expect(card.examTip.trim().length).toBeGreaterThanOrEqual(12);
      expect(card.readAloudText.trim().length).toBeGreaterThanOrEqual(16);

      for (const text of [
        card.coreIdea,
        card.mnemonic,
        card.examTip,
        card.readAloudText
      ]) {
        expect(text.includes('。”。'), `${card.id} 含双句号「。”。」`).toBe(false);
        expect(text.includes('。。'), `${card.id} 含双句号「。。」`).toBe(false);
      }
    }

    // 确认四上指定 12 个必考神话主题全覆盖
    const topics4u = cards4u.map((c) => c.topicTitle);
    for (const required of [
      '盘古开天地',
      '女娲补天',
      '精卫填海',
      '夸父逐日',
      '后羿射日',
      '神农尝百草',
      '仓颉造字',
      '大禹治水',
      '普罗米修斯盗火',
      '赫拉克勒斯十二伟绩',
      '雅典娜与雅典城',
      '北欧雷神托尔与奥丁'
    ]) {
      expect(topics4u).toContain(required);
    }

    // 确认四下指定 4 部必考科普书目全覆盖
    const books4d = new Set(cards4d.map((c) => c.bookTitle));
    expect(books4d).toEqual(
      new Set([
        '《十万个为什么》',
        '《看看我们的地球》',
        '《灰尘的旅行》',
        '《人类起源的演化过程》'
      ])
    );
  });

  it('快乐读书吧 36 道期末必考选择题：ID 唯一、选项均衡 [9,9,9,9]、零剧透、无双句号', () => {
    expect(CLASSIC_BOOK_QUESTIONS).toHaveLength(36);

    const q4u = CLASSIC_BOOK_QUESTIONS.filter((q) => q.term === '4u');
    const q4d = CLASSIC_BOOK_QUESTIONS.filter((q) => q.term === '4d');
    expect(q4u).toHaveLength(18);
    expect(q4d).toHaveLength(18);

    const cardIdSet = new Set(CLASSIC_BOOK_CARDS.map((c) => c.id));
    const qIdSet = new Set<string>();
    const totalDist = [0, 0, 0, 0];
    const dist4u = [0, 0, 0, 0];
    const dist4d = [0, 0, 0, 0];

    for (const q of CLASSIC_BOOK_QUESTIONS) {
      expect(qIdSet.has(q.id), `题目 ID 重复：${q.id}`).toBe(false);
      qIdSet.add(q.id);
      expect(cardIdSet.has(q.cardId), `${q.id} 关联的导览卡不存在：${q.cardId}`).toBe(true);

      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size, `${q.id} 存在重复选项`).toBe(4);
      expect(q.explanation.trim().length).toBeGreaterThanOrEqual(16);

      totalDist[q.correctIndex]! += 1;
      if (q.term === '4u') dist4u[q.correctIndex]! += 1;
      else dist4d[q.correctIndex]! += 1;

      for (const text of [q.prompt, q.explanation, ...q.options]) {
        expect(text.includes('。”。'), `${q.id} 含双句号「。”。」`).toBe(false);
        expect(text.includes('。。'), `${q.id} 含双句号「。。」`).toBe(false);
        expect(text.includes('占位')).toBe(false);
        expect(text.includes('干扰')).toBe(false);
      }

      // 防剧透校验：题干不得直接包含完整正确选项
      const correctOpt = q.options[q.correctIndex];
      expect(
        q.prompt.includes(correctOpt),
        `${q.id} 题干直接剧透正确选项「${correctOpt}」`
      ).toBe(false);
      const strippedOpt = stripPunctuation(correctOpt);
      if (strippedOpt.length >= 4) {
        expect(
          stripPunctuation(q.prompt).includes(strippedOpt),
          `${q.id} 题干剧透正确选项核心文本`
        ).toBe(false);
      }
    }

    expect(totalDist).toEqual([9, 9, 9, 9]);
    for (const count of [...dist4u, ...dist4d]) {
      expect(count).toBeGreaterThanOrEqual(4);
      expect(count).toBeLessThanOrEqual(5);
    }
  });

  it('快乐读书吧错题回炉抽题与算星逻辑正确无误', () => {
    const wrongIds = ['cbq-4u-03', 'cbq-4d-06'];
    const masteredIds = ['cbq-4u-01', 'cbq-4u-02'];
    const round = pickClassicBookRound({ filter: 'all', wrongIds, masteredIds }, 8);

    expect(round).toHaveLength(8);
    expect(new Set(round.map((q) => q.id)).size).toBe(8);
    // 错题必须排在最前优先回炉
    expect(round.slice(0, 2).map((q) => q.id)).toEqual(wrongIds);
    // 未掌握题目优先于已掌握题目
    expect(round.some((q) => masteredIds.includes(q.id))).toBe(false);

    const only4u = pickClassicBookRound({ filter: '4u' }, 8);
    expect(only4u).toHaveLength(8);
    expect(only4u.every((q) => q.term === '4u')).toBe(true);

    expect(computeClassicBookStars(8, 8)).toBe(2);
    expect(computeClassicBookStars(7, 8)).toBe(2);
    expect(computeClassicBookStars(6, 8)).toBe(1);
    expect(computeClassicBookStars(4, 8)).toBe(1);
    expect(computeClassicBookStars(3, 8)).toBe(0);
    expect(computeClassicBookStars(0, 0)).toBe(0);
  });

  it('16 单元 128 个看拼音写词语必考词：拼音声调非空、逐字音节对齐、无重复词、干扰项与语境防剧透', () => {
    expect(PINYIN_UNIT_PACKS).toHaveLength(16);
    expect(PINYIN_WORD_BANK).toHaveLength(128);

    const unitIds = new Set<string>();
    const wordIds = new Set<string>();
    const uniqueWords = new Set<string>();

    for (const unit of PINYIN_UNIT_PACKS) {
      expect(unitIds.has(unit.unitId), `单元 ID 重复：${unit.unitId}`).toBe(false);
      unitIds.add(unit.unitId);
      expect(unit.words).toHaveLength(8);

      for (const item of unit.words) {
        expect(wordIds.has(item.id), `词条 ID 重复：${item.id}`).toBe(false);
        wordIds.add(item.id);
        expect(uniqueWords.has(item.word), `词语重复：${item.word}`).toBe(false);
        uniqueWords.add(item.word);

        expect(item.unitId).toBe(unit.unitId);
        expect(item.term).toBe(unit.term);
        expect(item.unitNumber).toBe(unit.unitNumber);

        // 拼音必须非空、含准确声调且音节数与汉字数严格 1:1 匹配
        const chars = Array.from(item.word.trim());
        const syllables = item.pinyin.trim().split(/\s+/);
        expect(item.pinyin.trim().length).toBeGreaterThan(0);
        expect(TONE_MARK_RE.test(item.pinyin), `${item.word} 拼音缺少声调：${item.pinyin}`).toBe(
          true
        );
        expect(
          syllables.length,
          `${item.word}(${chars.length}字) 与拼音 "${item.pinyin}"(${syllables.length}音节) 数量不一致`
        ).toBe(chars.length);

        // splitPinyinCells 1:1 拆分校验
        const cells = splitPinyinCells(item);
        expect(cells).toHaveLength(chars.length);
        for (const cell of cells) {
          expect(cell.char.length).toBe(1);
          expect(cell.syllable.length).toBeGreaterThan(0);
        }

        // 易错提醒与防剧透语境校验
        expect(item.trapTip.trim().length).toBeGreaterThanOrEqual(8);
        expect(item.contextHint.trim().length).toBeGreaterThanOrEqual(8);
        expect(
          item.contextHint.includes(item.word),
          `${item.id} 语境例句不得剧透原词「${item.word}」`
        ).toBe(false);
        expect(item.trapTip.includes('。”。')).toBe(false);
        expect(item.trapTip.includes('。。')).toBe(false);
        expect(item.contextHint.includes('。”。')).toBe(false);
        expect(item.contextHint.includes('。。')).toBe(false);

        // 3 个形近/同音干扰项校验
        expect(item.distractors).toHaveLength(3);
        const allChoices = [item.word, ...item.distractors];
        expect(new Set(allChoices).size, `${item.id} 混淆项存在重复或与原词相同`).toBe(4);
        for (const d of item.distractors) {
          expect(
            Array.from(d).length,
            `${item.id} 干扰项「${d}」字数应与「${item.word}」一致`
          ).toBe(chars.length);
        }
      }
    }

    // 热身抽题与答案分散性校验
    const quizRound = buildPinyinQuizRound(PINYIN_WORD_BANK, 8, 2);
    expect(quizRound).toHaveLength(8);
    const posDist = [0, 0, 0, 0];
    for (const q of quizRound) {
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.options[q.correctIndex]).toBe(q.item.word);
      posDist[q.correctIndex]! += 1;
    }
    expect(posDist).toEqual([2, 2, 2, 2]);
  });

  it('静态源码安全审计：零禁用标签/弹窗、独立打印类名 is-v17-pinyin-sheet-printing 与护眼样式全覆盖', () => {
    const srcDir = resolve(__dirname, '..');
    const filesToScan = [
      'data/chineseClassicBooks.ts',
      'components/ChineseClassicBooksPage.vue',
      'components/ChinesePinyinSheetPage.vue',
      'styles/chinese-v17.css'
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

    // 快乐读书吧组件资源清理与事件契约审计
    const booksSrc = readFileSync(
      resolve(srcDir, 'components/ChineseClassicBooksPage.vue'),
      'utf-8'
    );
    expect(booksSrc).toContain('createChineseSpeaker');
    expect(booksSrc).toContain('speaker.dispose()');
    expect(booksSrc).toContain('onBeforeUnmount');
    expect(booksSrc).toContain("emit('back')");
    expect(booksSrc).toContain("emit('complete'");
    expect(booksSrc).toContain('← 返回语文');

    // 看拼音写词语组件独立打印隔离守卫审计
    const pinyinSrc = readFileSync(
      resolve(srcDir, 'components/ChinesePinyinSheetPage.vue'),
      'utf-8'
    );
    expect(pinyinSrc).toContain('is-v17-pinyin-sheet-printing');
    expect(pinyinSrc).not.toContain('is-cn-printing');
    expect(pinyinSrc).not.toContain('is-v15-');
    expect(pinyinSrc).not.toContain('is-v16-');
    expect(pinyinSrc).toContain('<Teleport to="body">');
    expect(pinyinSrc).toContain('v17-pinyin-print-sheet');
    expect(pinyinSrc).toContain('isUnmounted');
    expect(pinyinSrc).toContain('60_000');
    expect(pinyinSrc).toContain('afterprint');
    expect(pinyinSrc).toContain("matchMedia('print')");
    expect(pinyinSrc).toContain('try {');
    expect(pinyinSrc).toContain('window.print()');
    expect(pinyinSrc).toContain('cleanupPrintMode');
    expect(pinyinSrc).toContain('speaker.dispose()');
    expect(pinyinSrc).toContain('onBeforeUnmount');
    expect(pinyinSrc).toContain("emit('back')");

    // CSS 护眼模式与独立打印隔离规则审计
    const cssSrc = readFileSync(resolve(srcDir, 'styles/chinese-v17.css'), 'utf-8');
    expect(cssSrc).toContain('body.eye-care');
    expect(cssSrc).toContain('@media print');
    expect(cssSrc).toContain(
      'body.is-v17-pinyin-sheet-printing > *:not(.v17-pinyin-print-sheet)'
    );
    expect(cssSrc).toContain(
      'body.is-v17-pinyin-sheet-printing .v17-pinyin-print-sheet'
    );
    expect(cssSrc).toContain('break-before: page');
  });
});
