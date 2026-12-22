import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  advanceReciteEntry,
  buildMaskedLineDisplay,
  buildMonthCalendarGrid,
  buildTodayReciteQueue,
  computeReciteStatus,
  GRADE4_RECITE_ITEMS,
  STAGE_INTERVAL_DAYS,
  type ReciteReviewRecord
} from './chineseRecitePlan';
import {
  assembleRewriteTemplate,
  pickSentenceCraftRound,
  SENTENCE_CRAFT_BANK,
  SENTENCE_CRAFT_CATEGORIES,
  tokenizeHighlightSentence,
  type SentenceCraftCategory
} from './chineseSentenceCraft';

describe('v13 阶段 2B：四年级修辞句式工坊 + 古诗小古文抗遗忘背诵日历', () => {
  it('模块 1：40 道句式题 5 大类各 8 题、ID 唯一、选项合法且转述积木拼装与标准答案一致', () => {
    expect(SENTENCE_CRAFT_BANK).toHaveLength(40);
    expect(SENTENCE_CRAFT_CATEGORIES).toHaveLength(5);

    const ids = new Set<string>();
    const countsByCategory = new Map<SentenceCraftCategory, number>();

    for (const q of SENTENCE_CRAFT_BANK) {
      expect(ids.has(q.id)).toBe(false);
      ids.add(q.id);

      expect(q.categoryLabel.trim().length).toBeGreaterThan(0);
      expect(['四上', '四下']).toContain(q.gradeLabel);
      expect(q.sourceTag.trim().length).toBeGreaterThan(0);
      expect(q.focusTag.trim().length).toBeGreaterThan(0);
      expect(q.prompt.trim().length).toBeGreaterThan(4);
      expect(q.originalSentence.trim().length).toBeGreaterThan(4);
      expect(q.transformedSentence.trim().length).toBeGreaterThan(4);

      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.answerIndex).toBeGreaterThanOrEqual(0);
      expect(q.answerIndex).toBeLessThan(q.options.length);

      expect(q.threeStepFormula).toHaveLength(3);
      for (const step of q.threeStepFormula) {
        expect(step.trim().length).toBeGreaterThan(6);
      }

      expect(q.highlights.length).toBeGreaterThanOrEqual(1);
      for (const hl of q.highlights) {
        expect(hl.from.trim().length).toBeGreaterThan(0);
        expect(hl.to.trim().length).toBeGreaterThan(0);
        expect(hl.note.trim().length).toBeGreaterThan(2);
      }

      expect(q.explanation.trim().length).toBeGreaterThan(8);

      // 直述句改转述句 8 题必须全配点选改写积木，且正确积木拼接结果精确等于标准改写句
      if (q.category === 'reported-speech') {
        expect(q.rewriteSlots?.length).toBeGreaterThanOrEqual(2);
        expect(q.rewriteTemplate?.length).toBeGreaterThanOrEqual(3);
        const answerMap: Record<string, string> = {};
        for (const slot of q.rewriteSlots!) {
          expect(slot.choices.length).toBeGreaterThanOrEqual(2);
          expect(slot.choices).toContain(slot.answer);
          answerMap[slot.id] = slot.answer;
        }
        expect(assembleRewriteTemplate(q.rewriteTemplate!, answerMap)).toBe(
          q.transformedSentence
        );
      }

      countsByCategory.set(q.category, (countsByCategory.get(q.category) ?? 0) + 1);
    }

    const categories: SentenceCraftCategory[] = [
      'rhetoric',
      'rhetorical-q',
      'ba-bei-double',
      'reported-speech',
      'shrink-clinic'
    ];
    for (const cat of categories) {
      expect(countsByCategory.get(cat)).toBe(8);
    }

    // 校验 5 组标准 ID 格式
    const prefixes = ['sc-rhet', 'sc-q2s', 'sc-ba', 'sc-rep', 'sc-shr'];
    for (const prefix of prefixes) {
      for (let i = 1; i <= 8; i += 1) {
        const suffix = String(i).padStart(2, '0');
        expect(ids.has(`${prefix}-${suffix}`), `缺少题目 ID：${prefix}-${suffix}`).toBe(true);
      }
    }
  });

  it('模块 1：综合 8 题快练均衡覆盖全部 5 大类，单专项抽取与高亮切分无损准确', () => {
    const mixed = pickSentenceCraftRound('mixed', 8, () => 0.41);
    expect(mixed).toHaveLength(8);
    expect(new Set(mixed.map((q) => q.id)).size).toBe(8);
    expect(new Set(mixed.map((q) => q.category)).size).toBe(5);

    for (const cat of SENTENCE_CRAFT_CATEGORIES) {
      const round = pickSentenceCraftRound(cat.category, 8, () => 0.27);
      expect(round).toHaveLength(8);
      expect(round.every((q) => q.category === cat.category)).toBe(true);
      expect(new Set(round.map((q) => q.id)).size).toBe(8);
    }

    const sentence = '小明说：“今天我要把《观潮》背熟。”';
    const segments = tokenizeHighlightSentence(sentence, ['：“', '我', '。”']);
    expect(segments.map((s) => s.text).join('')).toBe(sentence);
    expect(segments.filter((s) => s.highlighted).map((s) => s.text)).toEqual([
      '：“',
      '我',
      '。”'
    ]);
  });

  it('模块 2：16 篇四年级必背古诗与小古文清单完整、ID 唯一、全文非空', () => {
    expect(GRADE4_RECITE_ITEMS).toHaveLength(16);
    expect(STAGE_INTERVAL_DAYS).toEqual([1, 2, 4, 7, 15, 30]);

    const expectedIds = [
      'rec-g4u-01',
      'rec-g4u-02',
      'rec-g4u-03',
      'rec-g4u-04',
      'rec-g4u-05',
      'rec-g4u-06',
      'rec-g4u-07',
      'rec-g4u-08',
      'rec-g4l-01',
      'rec-g4l-02',
      'rec-g4l-03',
      'rec-g4l-04',
      'rec-g4l-05',
      'rec-g4l-06',
      'rec-g4l-07',
      'rec-g4l-08'
    ];
    expect(GRADE4_RECITE_ITEMS.map((item) => item.id)).toEqual(expectedIds);

    const expectedTitles = [
      '暮江吟',
      '题西林壁',
      '雪梅',
      '出塞',
      '凉州词',
      '夏日绝句',
      '精卫填海',
      '王戎不取道旁李',
      '四时田园杂兴（其二十五）',
      '宿新市徐公店',
      '清平乐·村居',
      '墨梅',
      '芙蓉楼送辛渐',
      '塞下曲',
      '囊萤夜读',
      '铁杵成针'
    ];
    expect(GRADE4_RECITE_ITEMS.map((item) => item.title)).toEqual(expectedTitles);

    for (const item of GRADE4_RECITE_ITEMS) {
      expect(item.author.trim().length).toBeGreaterThan(0);
      expect(item.lines.length).toBeGreaterThanOrEqual(3);
      expect(item.fullText.trim().length).toBeGreaterThan(15);
      expect(item.lines.join('')).toBe(item.fullText);
      expect(item.keyNotes.trim().length).toBeGreaterThan(6);
      expect(item.themeNote.trim().length).toBeGreaterThan(6);

      const masked = buildMaskedLineDisplay(item.lines[0]!);
      expect(masked.firstChar).toBe(item.lines[0]![0]);
      expect(masked.maskedRest.includes('＿')).toBe(true);
    }
  });

  it('模块 2：艾宾浩斯 advanceReciteEntry 升级、卡壳降级次日复背与 computeReciteStatus 准确', () => {
    // 1. 全新篇目首次流利背出 → stage 1，+1 天
    const s1 = advanceReciteEntry(undefined, 'fluent', '2026-05-01');
    expect(s1).toEqual({
      stage: 1,
      nextReviewDate: '2026-05-02',
      lastReviewedAt: '2026-05-01',
      reviewCount: 1
    });
    expect(computeReciteStatus(undefined, '2026-05-01')).toBe('new');
    expect(computeReciteStatus(s1, '2026-05-01')).toBe('scheduled');
    expect(computeReciteStatus(s1, '2026-05-02')).toBe('due');

    // 2. 连续流利推进：stage 2(+2d) -> 3(+4d) -> 4(+7d) -> 5(+15d, mastered) -> 6(+30d) -> 封顶 6
    const s2 = advanceReciteEntry(s1, 'fluent', '2026-05-02');
    expect(s2.stage).toBe(2);
    expect(s2.nextReviewDate).toBe('2026-05-04');
    expect(s2.reviewCount).toBe(2);

    const s3 = advanceReciteEntry(s2, 'fluent', '2026-05-04');
    expect(s3.stage).toBe(3);
    expect(s3.nextReviewDate).toBe('2026-05-08');

    const s4 = advanceReciteEntry(s3, 'fluent', '2026-05-08');
    expect(s4.stage).toBe(4);
    expect(s4.nextReviewDate).toBe('2026-05-15');

    const s5 = advanceReciteEntry(s4, 'fluent', '2026-05-15');
    expect(s5.stage).toBe(5);
    expect(s5.nextReviewDate).toBe('2026-05-30');
    expect(computeReciteStatus(s5, '2026-05-15')).toBe('mastered');

    const s6 = advanceReciteEntry(s5, 'fluent', '2026-05-30');
    expect(s6.stage).toBe(6);
    expect(s6.nextReviewDate).toBe('2026-06-29');

    const s6Cap = advanceReciteEntry(s6, 'fluent', '2026-06-29');
    expect(s6Cap.stage).toBe(6);
    expect(s6Cap.nextReviewDate).toBe('2026-07-29');

    // 3. 卡壳降级且固定次日（+1 天）再复背
    const fuzzyFromS3 = advanceReciteEntry(s3, 'fuzzy', '2026-05-08');
    expect(fuzzyFromS3).toEqual({
      stage: 2,
      nextReviewDate: '2026-05-09',
      lastReviewedAt: '2026-05-08',
      reviewCount: 4
    });

    const fuzzyFromNew = advanceReciteEntry(undefined, 'fuzzy', '2026-05-08');
    expect(fuzzyFromNew).toEqual({
      stage: 0,
      nextReviewDate: '2026-05-09',
      lastReviewedAt: '2026-05-08',
      reviewCount: 1
    });
  });

  it('模块 2：buildTodayReciteQueue 严格按「今日到期 → 新篇目 → 已安排 → 已滚瓜烂熟」排序，月历网格正确', () => {
    const today = '2026-05-10';
    const reviewMap: Record<string, ReciteReviewRecord> = {
      'rec-g4u-01': {
        stage: 5,
        nextReviewDate: '2026-05-25',
        lastReviewedAt: '2026-05-10',
        reviewCount: 5
      },
      'rec-g4u-02': {
        stage: 2,
        nextReviewDate: '2026-05-13',
        lastReviewedAt: '2026-05-09',
        reviewCount: 2
      },
      'rec-g4u-05': {
        stage: 2,
        nextReviewDate: '2026-05-10',
        lastReviewedAt: '2026-05-08',
        reviewCount: 2
      },
      'rec-g4l-02': {
        stage: 1,
        nextReviewDate: '2026-05-08',
        lastReviewedAt: '2026-05-07',
        reviewCount: 1
      }
    };

    const queue = buildTodayReciteQueue(GRADE4_RECITE_ITEMS, reviewMap, today, 3);
    expect(queue).toHaveLength(16);

    // 前 2 项必须是今日到期（超期更久的 rec-g4l-02 排最前，其次今日到期的 rec-g4u-05）
    expect(queue[0]!.item.id).toBe('rec-g4l-02');
    expect(queue[0]!.status).toBe('due');
    expect(queue[1]!.item.id).toBe('rec-g4u-05');
    expect(queue[1]!.status).toBe('due');

    // 第 3 项为首个未开始新篇目 rec-g4u-03
    expect(queue[2]!.item.id).toBe('rec-g4u-03');
    expect(queue[2]!.status).toBe('new');

    // 今日推荐恰好为前 3 项（2 篇到期 + 1 篇新篇目）
    expect(queue.filter((r) => r.isTodayRecommended).map((r) => r.item.id)).toEqual([
      'rec-g4l-02',
      'rec-g4u-05',
      'rec-g4u-03'
    ]);

    // 末尾应依次为 scheduled（rec-g4u-02）与 mastered（rec-g4u-01）
    expect(queue[14]!.item.id).toBe('rec-g4u-02');
    expect(queue[14]!.status).toBe('scheduled');
    expect(queue[15]!.item.id).toBe('rec-g4u-01');
    expect(queue[15]!.status).toBe('mastered');

    // 本月背诵打卡小日历网格校验
    const cells = buildMonthCalendarGrid(2026, 4, reviewMap, today);
    expect([35, 42]).toContain(cells.length);
    const todayCell = cells.find((c) => c.dateKey === '2026-05-10');
    expect(todayCell?.isToday).toBe(true);
    expect(todayCell?.reviewedCount).toBe(1);
    const scheduledCell = cells.find((c) => c.dateKey === '2026-05-13');
    expect(scheduledCell?.scheduledCount).toBe(1);
  });

  it('安全与规范静态扫描：零 v-html / innerHTML / window.confirm / window.prompt，且采用独立全屏学习页', () => {
    const srcDir = resolve(__dirname, '..');
    const filesToScan = [
      'data/chineseSentenceCraft.ts',
      'data/chineseRecitePlan.ts',
      'components/ChineseSentenceCraftModal.vue',
      'components/ChineseReciteCalendarModal.vue',
      'styles/chinese-v13.css'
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
      'components/ChineseSentenceCraftModal.vue',
      'components/ChineseReciteCalendarModal.vue'
    ]) {
      const content = readFileSync(resolve(srcDir, vueRel), 'utf-8');
      expect(content).toContain('<section');
      expect(content).toContain('v13-page');
      expect(content).not.toContain('<dialog');
    }
  });
});
