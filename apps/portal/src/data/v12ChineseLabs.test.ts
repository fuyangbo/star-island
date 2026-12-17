import { describe, expect, it } from 'vitest';
import {
  CLASSICAL_TEXTS,
  evaluatePauseBreaks,
  formatClassicalBreaks,
  tokenizeClassicalText
} from './chineseClassicalTexts';
import {
  collectCleanedWrongWords,
  pickWordClinicRound,
  WORD_CLINIC_BANK,
  WORD_CLINIC_CATEGORIES,
  type WordClinicCategory
} from './chineseWordClinic';

describe('v12 阶段 2B：小古文精读断句 + 多音字/形近字/易错笔顺诊所完整校验', () => {
  it('模块 1：10 篇必考小古文 ID 唯一、释义齐全、断句索引合法且文意 3 题有效', () => {
    expect(CLASSICAL_TEXTS).toHaveLength(10);

    const expectedIds = [
      'cls-01',
      'cls-02',
      'cls-03',
      'cls-04',
      'cls-05',
      'cls-06',
      'cls-07',
      'cls-08',
      'cls-09',
      'cls-10'
    ];
    expect(CLASSICAL_TEXTS.map((t) => t.id)).toEqual(expectedIds);

    const ids = new Set<string>();
    const pauseIds = new Set<string>();
    const quizIds = new Set<string>();

    for (const entry of CLASSICAL_TEXTS) {
      expect(ids.has(entry.id)).toBe(false);
      ids.add(entry.id);

      expect(entry.title.trim().length).toBeGreaterThan(0);
      expect(entry.gradeLabel.trim().length).toBeGreaterThan(0);
      expect(entry.source.trim().length).toBeGreaterThan(0);
      expect(entry.themeTag.trim().length).toBeGreaterThan(0);
      expect(entry.rawText.trim().length).toBeGreaterThan(15);

      // 逐句朗读重点与白话译文完整
      expect(entry.sentences.length).toBeGreaterThanOrEqual(2);
      for (const s of entry.sentences) {
        expect(s.original.trim().length).toBeGreaterThan(0);
        expect(s.pinyinFocus.trim().length).toBeGreaterThan(0);
        expect(s.translation.trim().length).toBeGreaterThan(4);
      }

      // 每篇 5–7 个核心词条，且都出现在原文中并能无损分词
      expect(entry.glossaries.length).toBeGreaterThanOrEqual(5);
      expect(entry.glossaries.length).toBeLessThanOrEqual(7);
      const glossaryWords = new Set<string>();
      for (const g of entry.glossaries) {
        expect(glossaryWords.has(g.word)).toBe(false);
        glossaryWords.add(g.word);
        expect(entry.rawText.includes(g.word), `${entry.id} 词条「${g.word}」应在原文中`).toBe(
          true
        );
        expect(g.pinyin.trim().length).toBeGreaterThan(0);
        expect(g.meaning.trim().length).toBeGreaterThan(0);
        expect(g.modernNote.trim().length).toBeGreaterThan(4);
      }

      const tokens = tokenizeClassicalText(entry.rawText, entry.glossaries);
      expect(tokens.map((t) => t.text).join('')).toBe(entry.rawText);
      expect(tokens.some((t) => Boolean(t.glossary))).toBe(true);

      // 1–2 句高频断句考点，pure 汉字且 correctBreaks 严格落在 1..plainChars.length-1 内
      expect(entry.pauseQuiz.length).toBeGreaterThanOrEqual(1);
      expect(entry.pauseQuiz.length).toBeLessThanOrEqual(2);
      for (const p of entry.pauseQuiz) {
        expect(pauseIds.has(p.id)).toBe(false);
        pauseIds.add(p.id);
        expect(/^[\u4e00-\u9fa5]+$/.test(p.plainChars), `${p.id} 应为纯汉字串`).toBe(true);
        expect(p.plainChars.length).toBeGreaterThanOrEqual(4);
        expect(p.correctBreaks.length).toBeGreaterThanOrEqual(1);
        expect(new Set(p.correctBreaks).size).toBe(p.correctBreaks.length);
        for (let i = 0; i < p.correctBreaks.length; i += 1) {
          const b = p.correctBreaks[i]!;
          expect(Number.isInteger(b)).toBe(true);
          expect(b, `${p.id} 断句索引 >= 1`).toBeGreaterThanOrEqual(1);
          expect(b, `${p.id} 断句索引 <= length-1`).toBeLessThanOrEqual(p.plainChars.length - 1);
          if (i > 0) {
            expect(b).toBeGreaterThan(p.correctBreaks[i - 1]!);
          }
        }
        expect(p.explain.trim().length).toBeGreaterThan(8);
      }

      // 3 道文意闯关选择题
      expect(entry.comprehensionQuiz).toHaveLength(3);
      for (const q of entry.comprehensionQuiz) {
        expect(quizIds.has(q.id)).toBe(false);
        quizIds.add(q.id);
        expect(q.kindLabel.trim().length).toBeGreaterThan(0);
        expect(q.prompt.trim().length).toBeGreaterThan(5);
        expect(q.options).toHaveLength(3);
        expect(new Set(q.options).size).toBe(3);
        expect(q.answerIndex).toBeGreaterThanOrEqual(0);
        expect(q.answerIndex).toBeLessThan(q.options.length);
        expect(q.explain.trim().length).toBeGreaterThan(6);
      }
    }
  });

  it('模块 1：核心名句断句格式化与判分逻辑准确无误', () => {
    const sima = CLASSICAL_TEXTS.find((t) => t.id === 'cls-01')!;
    expect(
      formatClassicalBreaks(sima.pauseQuiz[1]!.plainChars, sima.pauseQuiz[1]!.correctBreaks)
    ).toBe('光 / 持石 / 击瓮 / 破之');

    const yangshi = CLASSICAL_TEXTS.find((t) => t.id === 'cls-10')!;
    const keyPause = yangshi.pauseQuiz[1]!;
    expect(formatClassicalBreaks(keyPause.plainChars, keyPause.correctBreaks)).toBe(
      '未闻 / 孔雀 / 是夫子家 / 禽'
    );

    expect(evaluatePauseBreaks([2, 4, 8], keyPause.correctBreaks)).toEqual({
      exactMatch: true,
      hitCount: 3,
      extraBreaks: [],
      missedBreaks: []
    });

    expect(evaluatePauseBreaks([2, 6], keyPause.correctBreaks)).toEqual({
      exactMatch: false,
      hitCount: 1,
      extraBreaks: [6],
      missedBreaks: [4, 8]
    });
  });

  it('模块 2：48 道字词诊所题目覆盖三大类别、ID 唯一、含有效听写词条', () => {
    expect(WORD_CLINIC_BANK).toHaveLength(48);
    expect(WORD_CLINIC_CATEGORIES).toHaveLength(3);

    const ids = new Set<string>();
    const countsByCategory = new Map<WordClinicCategory, number>();

    for (const q of WORD_CLINIC_BANK) {
      expect(ids.has(q.id)).toBe(false);
      ids.add(q.id);

      expect(q.categoryLabel.trim().length).toBeGreaterThan(0);
      expect(['四年级', '五年级']).toContain(q.gradeLabel);
      expect(q.focusTag.trim().length).toBeGreaterThan(0);
      expect(q.prompt.trim().length).toBeGreaterThan(6);
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.answerIndex).toBeGreaterThanOrEqual(0);
      expect(q.answerIndex).toBeLessThan(q.options.length);
      expect(q.mnemonic.trim().length).toBeGreaterThan(8);
      expect(q.explanation.trim().length).toBeGreaterThan(8);

      // 每题都携带清洗后的有效汉字词条，便于直接收入听写复习池
      expect(q.wrongWordEntry).toBe(q.wrongWordEntry.trim());
      expect(/^[\u4e00-\u9fa5]{2,4}$/.test(q.wrongWordEntry), `${q.id} wrongWordEntry 合法`).toBe(
        true
      );

      countsByCategory.set(q.category, (countsByCategory.get(q.category) ?? 0) + 1);
    }

    expect(countsByCategory.get('polyphone')).toBe(18);
    expect(countsByCategory.get('similar')).toBe(18);
    expect(countsByCategory.get('stroke')).toBe(12);

    // 验证 ID 格式规范
    for (let i = 1; i <= 18; i += 1) {
      const suffix = String(i).padStart(2, '0');
      expect(ids.has(`wc-poly-${suffix}`)).toBe(true);
      expect(ids.has(`wc-similar-${suffix}`)).toBe(true);
    }
    for (let i = 1; i <= 12; i += 1) {
      const suffix = String(i).padStart(2, '0');
      expect(ids.has(`wc-stroke-${suffix}`)).toBe(true);
    }
  });

  it('模块 2：混合快刷均衡覆盖三大类别，错词清洗去重准确', () => {
    const mixed = pickWordClinicRound('mixed', 8, () => 0.37);
    expect(mixed).toHaveLength(8);
    expect(new Set(mixed.map((q) => q.id)).size).toBe(8);
    expect(new Set(mixed.map((q) => q.category)).size).toBe(3);

    for (const cat of ['polyphone', 'similar', 'stroke'] as const) {
      const round = pickWordClinicRound(cat, 8, () => 0.25);
      expect(round).toHaveLength(8);
      expect(round.every((q) => q.category === cat)).toBe(true);
      expect(new Set(round.map((q) => q.id)).size).toBe(8);
    }

    const cleaned = collectCleanedWrongWords([
      { wrongWordEntry: ' 勉强 ' },
      { wrongWordEntry: '分辨' },
      { wrongWordEntry: '勉强' },
      { wrongWordEntry: '   ' },
      { wrongWordEntry: '横贯' }
    ]);
    expect(cleaned).toEqual(['勉强', '分辨', '横贯']);
  });
});
