import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildGardenPrintPack,
  computeGardenClozeMastery,
  GARDEN_CLOZE_BANK,
  pickGardenClozeRound,
  splitGardenHighlight
} from './chineseGardenCloze';

function stripPunctuation(text: string): string {
  return text.replace(/[，。！？、；：“”‘’《》—…\s]/g, '');
}

describe('v15 语文四年级考前必拿分（16 单元园地日积月累 + 课文易错挖空与 A4 默写纸）', () => {
  it('题库完整性：48 题（四上 24 + 四下 24）、16 单元全覆盖（每单元至少 3 题）、两大题型各 24 题', () => {
    expect(GARDEN_CLOZE_BANK).toHaveLength(48);

    const ids = new Set<string>();
    const termCounts = { '4u': 0, '4d': 0 };
    const kindCounts = { 'garden-quote': 0, 'text-cloze': 0 };
    const unitCounts = new Map<string, number>();

    for (let i = 0; i < GARDEN_CLOZE_BANK.length; i += 1) {
      const item = GARDEN_CLOZE_BANK[i]!;
      const expectedTerm = i < 24 ? '4u' : '4d';
      const localNum = i < 24 ? i + 1 : i - 23;
      const expectedId = `gc-${expectedTerm}-${String(localNum).padStart(2, '0')}`;

      expect(item.id).toBe(expectedId);
      expect(ids.has(item.id)).toBe(false);
      ids.add(item.id);

      expect(item.term).toBe(expectedTerm);
      termCounts[item.term] += 1;

      expect(['garden-quote', 'text-cloze']).toContain(item.kind);
      kindCounts[item.kind] += 1;

      expect(item.unitNumber).toBeGreaterThanOrEqual(1);
      expect(item.unitNumber).toBeLessThanOrEqual(8);
      const unitKey = `${item.term}-${item.unitNumber}`;
      unitCounts.set(unitKey, (unitCounts.get(unitKey) ?? 0) + 1);

      expect(item.unitLabel.trim().length).toBeGreaterThanOrEqual(6);
      expect(item.sourceTitle.trim().length).toBeGreaterThanOrEqual(3);
      expect(item.prompt.trim().length).toBeGreaterThanOrEqual(10);
      expect(item.sentenceWithBlank.includes('______')).toBe(true);
      expect(item.errorTraps.trim().length).toBeGreaterThanOrEqual(8);
      expect(item.explanation.trim().length).toBeGreaterThanOrEqual(10);
      expect(item.fullSentence.trim().length).toBeGreaterThanOrEqual(6);
      expect(item.fullSentence.includes('______')).toBe(false);
    }

    expect(termCounts['4u']).toBe(24);
    expect(termCounts['4d']).toBe(24);
    expect(kindCounts['garden-quote']).toBe(24);
    expect(kindCounts['text-cloze']).toBe(24);

    // 16 个单元全覆盖且每单元至少 3 题
    expect(unitCounts.size).toBe(16);
    for (const term of ['4u', '4d'] as const) {
      for (let u = 1; u <= 8; u += 1) {
        const count = unitCounts.get(`${term}-${u}`) ?? 0;
        expect(count, `${term} 第 ${u} 单元应至少 3 题`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('防剧透、无重复选项且 correctIndex 在 0/1/2/3 间均衡分布（各 10~14 题）', () => {
    const correctIndexCounts = [0, 0, 0, 0];

    for (const item of GARDEN_CLOZE_BANK) {
      expect(item.options).toHaveLength(4);
      expect(new Set(item.options).size, `${item.id} 选项不能重复`).toBe(4);
      expect(item.correctIndex).toBeGreaterThanOrEqual(0);
      expect(item.correctIndex).toBeLessThanOrEqual(3);
      correctIndexCounts[item.correctIndex]! += 1;

      for (const opt of item.options) {
        expect(opt.trim().length).toBeGreaterThan(0);
        expect(opt.includes('干扰')).toBe(false);
        expect(opt.includes('占位')).toBe(false);
      }

      const answer = item.options[item.correctIndex];
      const coreAnswer = stripPunctuation(answer);

      // 答题前可见的题干、挖空句与出处不得泄露答案字词
      expect(
        item.prompt.includes(answer),
        `${item.id} prompt 不得包含完整答案`
      ).toBe(false);
      expect(
        stripPunctuation(item.prompt).includes(coreAnswer),
        `${item.id} prompt 不得泄露答案核心词`
      ).toBe(false);
      expect(
        item.sentenceWithBlank.includes(answer),
        `${item.id} sentenceWithBlank 不得包含完整答案`
      ).toBe(false);
      expect(
        stripPunctuation(item.sourceTitle).includes(coreAnswer),
        `${item.id} sourceTitle 不得泄露答案核心词`
      ).toBe(false);

      // 完整原句必须包含正确核心答案
      expect(
        stripPunctuation(item.fullSentence).includes(coreAnswer),
        `${item.id} fullSentence 应包含正确答案`
      ).toBe(true);

      // 纯文本拆分用于遮字与红字答案页
      const parts = splitGardenHighlight(item);
      const assembled = `${parts.before}${parts.highlight}${parts.after}`;
      expect(parts.highlight).toBe(answer);
      expect(assembled.includes('______')).toBe(false);
      expect(assembled.includes('。”。'), `${item.id} 拼装结果不得含重复句号「。”。」`).toBe(false);
      expect(assembled.includes('。。'), `${item.id} 拼装结果不得含重复句号「。。」`).toBe(false);
    }

    for (const count of correctIndexCounts) {
      expect(count).toBeGreaterThanOrEqual(10);
      expect(count).toBeLessThanOrEqual(14);
    }
  });

  it('pickGardenClozeRound 抽题筛选、均衡与排重逻辑准确', () => {
    const balanced = pickGardenClozeRound({ term: 'all', kind: 'all' }, 8, () => 0.37);
    expect(balanced).toHaveLength(8);
    expect(new Set(balanced.map((i) => i.id)).size).toBe(8);
    expect(balanced.filter((i) => i.term === '4u')).toHaveLength(4);
    expect(balanced.filter((i) => i.term === '4d')).toHaveLength(4);
    expect(balanced.filter((i) => i.kind === 'garden-quote')).toHaveLength(4);
    expect(balanced.filter((i) => i.kind === 'text-cloze')).toHaveLength(4);

    const upperOnly = pickGardenClozeRound({ term: '4u', kind: 'all' }, 8, () => 0.21);
    expect(upperOnly).toHaveLength(8);
    expect(upperOnly.every((i) => i.term === '4u')).toBe(true);
    expect(upperOnly.filter((i) => i.kind === 'garden-quote')).toHaveLength(4);
    expect(upperOnly.filter((i) => i.kind === 'text-cloze')).toHaveLength(4);

    const lowerQuotes = pickGardenClozeRound({ term: '4d', kind: 'garden-quote' }, 8, () => 0.53);
    expect(lowerQuotes).toHaveLength(8);
    expect(lowerQuotes.every((i) => i.term === '4d' && i.kind === 'garden-quote')).toBe(true);

    const singleUnit = pickGardenClozeRound({ term: '4u', unitNumber: 3 }, 8, () => 0.42);
    expect(singleUnit).toHaveLength(3);
    expect(singleUnit.every((i) => i.term === '4u' && i.unitNumber === 3)).toBe(true);

    // 优先抽取未掌握题目
    const excludeIds = GARDEN_CLOZE_BANK.filter((i) => i.term === '4u')
      .slice(0, 16)
      .map((i) => i.id);
    const freshPick = pickGardenClozeRound({ term: '4u', excludeIds }, 8, () => 0.19);
    expect(freshPick).toHaveLength(8);
    for (const item of freshPick) {
      expect(excludeIds.includes(item.id)).toBe(false);
    }

    expect(pickGardenClozeRound({}, 0)).toEqual([]);
  });

  it('computeGardenClozeMastery 与 buildGardenPrintPack 统计及打印包结构准确', () => {
    const mastery = computeGardenClozeMastery([
      'gc-4u-01',
      'gc-4u-01',
      'gc-4u-02',
      'gc-4d-01',
      'gc-4d-20',
      'non-existent-id'
    ]);
    expect(mastery.totalMastered).toBe(4);
    expect(mastery.totalBank).toBe(48);
    expect(mastery.upperMastered).toBe(2);
    expect(mastery.upperTotal).toBe(24);
    expect(mastery.lowerMastered).toBe(2);
    expect(mastery.lowerTotal).toBe(24);
    expect(mastery.quoteMastered).toBe(2);
    expect(mastery.quoteTotal).toBe(24);
    expect(mastery.clozeMastered).toBe(2);
    expect(mastery.clozeTotal).toBe(24);
    expect(mastery.units).toHaveLength(16);

    const allPack = buildGardenPrintPack('all');
    expect(allPack.totalCount).toBe(48);
    expect(allPack.items).toHaveLength(48);

    const upperPack = buildGardenPrintPack('4u');
    expect(upperPack.totalCount).toBe(24);
    expect(upperPack.items.every((item) => item.term === '4u')).toBe(true);

    const unitPack = buildGardenPrintPack('4d', 7);
    expect(unitPack.totalCount).toBe(3);
    expect(unitPack.title).toContain('四年级下册');
    expect(unitPack.title).toContain('第七单元');
    expect(unitPack.items.map((item) => item.index)).toEqual([1, 2, 3]);
    for (const item of unitPack.items) {
      expect(item.answerHighlight).toBe(item.answerText);
      expect(item.errorTraps.length).toBeGreaterThan(6);
    }
  });

  it('静态源码红线审计：零 <dialog>/<input/<textarea/v-html/innerHTML/confirm/prompt，且具备 Teleport A4 打印安全守卫', () => {
    const srcDir = resolve(__dirname, '..');
    const filesToScan = [
      'data/chineseGardenCloze.ts',
      'components/ChineseGardenClozePage.vue',
      'styles/chinese-v15.css'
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
        expect(re.test(content), `${rel} 不得包含禁用模式 ${re}`).toBe(false);
      }
    }

    const pageSrc = readFileSync(
      resolve(srcDir, 'components/ChineseGardenClozePage.vue'),
      'utf-8'
    );
    expect(pageSrc).toContain('← 返回语文');
    expect(pageSrc).toContain('createChineseSpeaker');
    expect(pageSrc).toContain('<Teleport to="body">');
    expect(pageSrc).toContain('isUnmounted');
    expect(pageSrc).toContain('60_000');
    expect(pageSrc).toContain('try {');
    expect(pageSrc).toContain('window.print()');
    expect(pageSrc).toContain('cleanupPrintMode');
    expect(pageSrc).toContain('v15-print-page--answer');

    const cssSrc = readFileSync(resolve(srcDir, 'styles/chinese-v15.css'), 'utf-8');
    expect(cssSrc).toContain('body.eye-care');
    expect(cssSrc).toContain('@media print');
    expect(cssSrc).toContain('break-before: page');
  });
});
