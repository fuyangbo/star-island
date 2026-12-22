import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ANNOTATION_PROOFREAD_BANK,
  CHAR_BREAKDOWN_BANK,
  computeCharAnnotationMasteryStats,
  pickAnnotationRound,
  pickCharPracticeRound,
  PROOFREAD_SYMBOLS
} from './chineseCharAnnotation';

describe('v14 语文四年级易错字部件拆解 + 批注修改符号 + 词句作品集全屏化', () => {
  it('板块 A：40 词易错字（四上 20 + 四下 20）ID 唯一、结构严谨且选项分布均衡', () => {
    expect(CHAR_BREAKDOWN_BANK).toHaveLength(40);

    const ids = new Set<string>();
    const termCounts = { 四上: 0, 四下: 0 };
    const correctIndexCounts = [0, 0, 0, 0];

    for (let i = 0; i < CHAR_BREAKDOWN_BANK.length; i += 1) {
      const item = CHAR_BREAKDOWN_BANK[i]!;
      const expectedId = `ca-char-${String(i + 1).padStart(2, '0')}`;
      expect(item.id).toBe(expectedId);
      expect(ids.has(item.id)).toBe(false);
      ids.add(item.id);

      expect(['四上', '四下']).toContain(item.term);
      termCounts[item.term] += 1;

      expect(item.unitTag.trim().length).toBeGreaterThan(3);
      expect(item.pinyin.trim().length).toBeGreaterThan(2);
      expect(item.targetWord.trim().length).toBeGreaterThanOrEqual(2);
      expect(Array.from(item.focusChar)).toHaveLength(1);
      expect(item.targetWord.includes(item.focusChar)).toBe(true);
      expect(item.maskedWord).toBe(item.targetWord.replace(item.focusChar, '□'));

      expect(item.parts.length).toBeGreaterThanOrEqual(2);
      for (const part of item.parts) {
        expect(part.trim().length).toBeGreaterThan(2);
      }
      expect(item.trapTip.trim().length).toBeGreaterThan(6);
      expect(item.exampleSentence.includes(item.targetWord)).toBe(true);

      // 4 个选项无重复、无禁用标注，且 options[correctIndex] 精确等于 focusChar
      expect(item.options).toHaveLength(4);
      expect(new Set(item.options).size).toBe(4);
      expect(item.correctIndex).toBeGreaterThanOrEqual(0);
      expect(item.correctIndex).toBeLessThan(4);
      expect(item.options[item.correctIndex]).toBe(item.focusChar);
      for (const opt of item.options) {
        expect(opt.includes('干扰')).toBe(false);
        expect(opt.trim().length).toBeGreaterThan(0);
      }

      correctIndexCounts[item.correctIndex]! += 1;
    }

    expect(termCounts['四上']).toBe(20);
    expect(termCounts['四下']).toBe(20);
    // 40 题正确答案位置严格均衡（每项 8..12，此处恰好各 10 题）
    for (const count of correctIndexCounts) {
      expect(count).toBeGreaterThanOrEqual(8);
      expect(count).toBeLessThanOrEqual(12);
    }
  });

  it('板块 B：24 题批注式阅读（12 题）与修改符号实操（12 题）ID 唯一且全部合法', () => {
    expect(ANNOTATION_PROOFREAD_BANK).toHaveLength(24);
    expect(PROOFREAD_SYMBOLS).toHaveLength(4);

    const ids = new Set<string>();
    const kindCounts = { annotation: 0, proofread: 0 };
    const symbolCounts = { replace: 0, insert: 0, delete: 0, swap: 0 };

    for (let i = 0; i < ANNOTATION_PROOFREAD_BANK.length; i += 1) {
      const item = ANNOTATION_PROOFREAD_BANK[i]!;
      const expectedId = `ca-anno-${String(i + 1).padStart(2, '0')}`;
      expect(item.id).toBe(expectedId);
      expect(ids.has(item.id)).toBe(false);
      ids.add(item.id);

      expect(['annotation', 'proofread']).toContain(item.kind);
      expect(['四上', '四下']).toContain(item.term);
      kindCounts[item.kind] += 1;

      expect(item.unitTag.trim().length).toBeGreaterThan(3);
      expect(item.prompt.trim().length).toBeGreaterThan(6);
      expect(item.passage.trim().length).toBeGreaterThan(6);
      expect(item.explanation.trim().length).toBeGreaterThan(10);

      expect([3, 4]).toContain(item.options.length);
      expect(new Set(item.options).size).toBe(item.options.length);
      expect(item.correctIndex).toBeGreaterThanOrEqual(0);
      expect(item.correctIndex).toBeLessThan(item.options.length);

      if (item.kind === 'proofread') {
        expect(item.symbolType).toBeDefined();
        symbolCounts[item.symbolType!] += 1;
        expect(item.errorType?.trim().length).toBeGreaterThan(2);
        expect(item.revisedSentence?.trim().length).toBeGreaterThan(6);
        expect(item.revisedSentence).not.toBe(item.passage);
      }
    }

    expect(kindCounts.annotation).toBe(12);
    expect(kindCounts.proofread).toBe(12);
    expect(symbolCounts.replace).toBe(3);
    expect(symbolCounts.insert).toBe(3);
    expect(symbolCounts.delete).toBe(3);
    expect(symbolCounts.swap).toBe(3);
  });

  it('抽题与掌握统计纯函数：pickCharPracticeRound / pickAnnotationRound / computeCharAnnotationMasteryStats 准确', () => {
    const allChars = pickCharPracticeRound('all', 8, () => 0.37);
    expect(allChars).toHaveLength(8);
    expect(new Set(allChars.map((c) => c.id)).size).toBe(8);
    expect(allChars.filter((c) => c.term === '四上')).toHaveLength(4);
    expect(allChars.filter((c) => c.term === '四下')).toHaveLength(4);

    const upperChars = pickCharPracticeRound('四上', 8, () => 0.21);
    expect(upperChars).toHaveLength(8);
    expect(upperChars.every((c) => c.term === '四上')).toBe(true);

    const lowerChars = pickCharPracticeRound('四下', 8, () => 0.63);
    expect(lowerChars).toHaveLength(8);
    expect(lowerChars.every((c) => c.term === '四下')).toBe(true);

    const allAnnos = pickAnnotationRound('all', 6, () => 0.43);
    expect(allAnnos).toHaveLength(6);
    expect(new Set(allAnnos.map((a) => a.id)).size).toBe(6);
    expect(allAnnos.filter((a) => a.kind === 'annotation')).toHaveLength(3);
    expect(allAnnos.filter((a) => a.kind === 'proofread')).toHaveLength(3);

    const onlyAnno = pickAnnotationRound('annotation', 6, () => 0.19);
    expect(onlyAnno).toHaveLength(6);
    expect(onlyAnno.every((a) => a.kind === 'annotation')).toBe(true);

    const onlyProof = pickAnnotationRound('proofread', 6, () => 0.81);
    expect(onlyProof).toHaveLength(6);
    expect(onlyProof.every((a) => a.kind === 'proofread')).toBe(true);

    const mastery = computeCharAnnotationMasteryStats([
      'ca-char-01',
      'ca-char-01',
      'ca-char-25',
      'ca-anno-03',
      'invalid-id'
    ]);
    expect(mastery).toEqual({
      charMastered: 2,
      charTotal: 40,
      annotationMastered: 1,
      annotationTotal: 24,
      totalMastered: 3,
      totalBank: 64
    });
  });

  it('静态安全与全屏规范审计：零 <dialog> / v-html / innerHTML / window.confirm / window.prompt', () => {
    const srcDir = resolve(__dirname, '..');
    const filesToScan = [
      'data/chineseCharAnnotation.ts',
      'components/ChineseCharAnnotationPage.vue',
      'components/ChinesePortfolioPage.vue',
      'styles/chinese-v14.css'
    ];

    const forbiddenPatterns = [
      /\bv-html\b/,
      /\binnerHTML\b/,
      /\bwindow\.confirm\b/,
      /\bwindow\.prompt\b/
    ];

    for (const rel of filesToScan) {
      const content = readFileSync(resolve(srcDir, rel), 'utf-8');
      for (const re of forbiddenPatterns) {
        expect(re.test(content), `${rel} 不得包含禁用模式 ${re}`).toBe(false);
      }
    }

    for (const vueRel of [
      'components/ChineseCharAnnotationPage.vue',
      'components/ChinesePortfolioPage.vue'
    ]) {
      const content = readFileSync(resolve(srcDir, vueRel), 'utf-8');
      expect(content).toContain('<section class="v14-chi-page"');
      expect(content).toContain('<h1');
      expect(content).toContain('← 返回语文');
      expect(content).not.toContain('<dialog');
    }

    // 确认作品集页面具备 IndexedDB 录音加载、删除与 URL.revokeObjectURL 内存清理
    const portfolioSrc = readFileSync(
      resolve(srcDir, 'components/ChinesePortfolioPage.vue'),
      'utf-8'
    );
    expect(portfolioSrc).toContain('listStoryRecordings');
    expect(portfolioSrc).toContain('deleteLessonRecording');
    expect(portfolioSrc).toContain('URL.revokeObjectURL');
    expect(portfolioSrc).toContain('<Teleport to="body">');
  });
});
