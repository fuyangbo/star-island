import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CULTURE_CARDS,
  CULTURE_CATEGORIES,
  getCultureCardById,
  getCultureCardsByCategory,
  getDailyCultureCard,
  type CultureCategory
} from './cultureCards';
import {
  buildPosterMetricsSummary,
  GROWTH_CARD_HEIGHT,
  GROWTH_CARD_WIDTH,
  truncatePosterText,
  wrapTextLines,
  type GrowthCardPosterPayload
} from '../utils/growthCardCanvas';

describe('v13 阶段 2D：中华文化与古诗地理 3 分钟图卡 + 纯前端 Canvas 2D 成长纪念卡', () => {
  it('模块 1：24 张中华文化与古诗地理图卡 4 大类各 6 张、ID 规范唯一、每卡 3 条知识点与 2 道合法问答', () => {
    expect(CULTURE_CARDS).toHaveLength(24);
    expect(CULTURE_CATEGORIES).toHaveLength(4);

    const cardIds = new Set<string>();
    const quizIds = new Set<string>();
    const countsByCategory = new Map<CultureCategory, number>();
    const validAccents = new Set(['mint', 'sky', 'apricot', 'lavender']);

    for (const card of CULTURE_CARDS) {
      expect(cardIds.has(card.id), `重复图卡 ID：${card.id}`).toBe(false);
      cardIds.add(card.id);

      expect(card.categoryLabel.trim().length).toBeGreaterThan(0);
      expect(card.title.trim().length).toBeGreaterThan(1);
      expect(card.subtitle.trim().length).toBeGreaterThan(4);
      expect(card.gradeLink.trim().length).toBeGreaterThan(2);
      expect(card.badgeEmoji.trim().length).toBeGreaterThan(0);
      expect(validAccents.has(card.accentTone)).toBe(true);
      expect(card.poemOrQuote.trim().length).toBeGreaterThan(6);

      // 每卡恰好 3 条非空知识点
      expect(card.facts).toHaveLength(3);
      for (const fact of card.facts) {
        expect(fact.trim().length).toBeGreaterThan(12);
      }

      // 每卡恰好 2 道 3 选 1 合法问答
      expect(card.quizzes).toHaveLength(2);
      for (const quiz of card.quizzes) {
        expect(quizIds.has(quiz.id), `重复问答 ID：${quiz.id}`).toBe(false);
        quizIds.add(quiz.id);

        expect(quiz.prompt.trim().length).toBeGreaterThan(5);
        expect(quiz.options).toHaveLength(3);
        expect(new Set(quiz.options.map((o) => o.trim())).size).toBe(3);
        for (const opt of quiz.options) {
          expect(opt.trim().length).toBeGreaterThan(0);
        }
        expect([0, 1, 2]).toContain(quiz.answerIndex);
        expect(quiz.explanation.trim().length).toBeGreaterThan(6);
      }

      countsByCategory.set(card.category, (countsByCategory.get(card.category) ?? 0) + 1);
    }

    // 校验 4 大类各 6 张与标准 ID 编号
    const categoryPrefixes: Array<{ category: CultureCategory; prefix: string }> = [
      { category: 'geo', prefix: 'cul-geo' },
      { category: 'solar', prefix: 'cul-solar' },
      { category: 'classic', prefix: 'cul-classic' },
      { category: 'history', prefix: 'cul-history' }
    ];

    for (const { category, prefix } of categoryPrefixes) {
      expect(countsByCategory.get(category)).toBe(6);
      expect(getCultureCardsByCategory(category)).toHaveLength(6);
      for (let i = 1; i <= 6; i += 1) {
        const expectedId = `${prefix}-${String(i).padStart(2, '0')}`;
        expect(cardIds.has(expectedId), `缺少标准图卡 ID：${expectedId}`).toBe(true);
        expect(getCultureCardById(expectedId)?.id).toBe(expectedId);
      }
    }

    expect(getCultureCardsByCategory('all')).toHaveLength(24);
    const dailyA = getDailyCultureCard(new Date(2026, 11, 21));
    const dailyB = getDailyCultureCard(new Date(2026, 11, 21));
    expect(dailyA.id).toBe(dailyB.id);
    expect(cardIds.has(dailyA.id)).toBe(true);
  });

  it('模块 2：buildPosterMetricsSummary 正常归一化完整成长数据并保持高清尺寸常量', () => {
    expect(GROWTH_CARD_WIDTH).toBe(900);
    expect(GROWTH_CARD_HEIGHT).toBe(1280);

    const payload: GrowthCardPosterPayload = {
      childName: '朵朵',
      gradeLabel: '四年级',
      dateRangeLabel: '2026年12月 · 本周成长纪念卡',
      totalStars: 128,
      weekStudyMinutes: 175,
      dailyMinutes7: [
        { date: '2026-12-15', label: '周一', minutes: 25 },
        { date: '2026-12-16', label: '周二', minutes: 30 },
        { date: '2026-12-17', label: '周三', minutes: 20 },
        { date: '2026-12-18', label: '周四', minutes: 15 },
        { date: '2026-12-19', label: '周五', minutes: 35 },
        { date: '2026-12-20', label: '周六', minutes: 25 },
        { date: '2026-12-21', label: '周日', minutes: 25 }
      ],
      mathSummary: '同步与思维已点亮 34 关',
      chineseSummary: '精读 8 课 · 小古文 4 篇 · 背诵 6 篇',
      englishSummary: '课本听读与生词宝盒持续打卡',
      cultureAndScienceSummary: '科学 6 卡 · 文化地理 5 卡',
      alpacaStyleLabel: '薄荷书房 · 博士帽羊驼',
      highlightBadges: ['古诗小达人', '数学思维星', '科学好奇官', '连续打卡7天'],
      parentPraise: '每天主动规划时间，进步肉眼可见！'
    };

    const summary = buildPosterMetricsSummary(payload);
    expect(summary.childName).toBe('朵朵');
    expect(summary.gradeLabel).toBe('四年级');
    expect(summary.totalStars).toBe(128);
    expect(summary.weekStudyMinutes).toBe(175);
    expect(summary.averageDailyMinutes).toBe(25);
    expect(summary.maxDailyMinutes).toBe(35);
    expect(summary.dailyMinutes7).toHaveLength(7);
    expect(summary.dailyMinutes7[4]?.minutes).toBe(35);
    expect(summary.alpacaStyleLabel).toBe('薄荷书房 · 博士帽羊驼');
    expect(summary.highlightBadges).toHaveLength(4);
    expect(summary.badgeCount).toBe(4);
    expect(summary.subjects).toHaveLength(4);
    expect(summary.subjects[0]?.summary).toBe('同步与思维已点亮 34 关');
    expect(summary.parentPraise).toBe('每天主动规划时间，进步肉眼可见！');
  });

  it('模块 2：buildPosterMetricsSummary 对超长文本、空数组、越界长度与负分钟数健壮归一化', () => {
    const messyPayload: GrowthCardPosterPayload = {
      childName: '超级无敌厉害的四年级小小探索家朵朵小朋友名字特别长',
      gradeLabel: '   ',
      dateRangeLabel:
        '2026年12月第3周到第4周超长标题描述文本用于测试是否被安全截断不会溢出卡片边界',
      totalStars: -42,
      weekStudyMinutes: -100,
      dailyMinutes7: [],
      mathSummary:
        '这是一段非常非常非常非常非常非常非常非常非常非常非常非常长的数学学习足迹描述文本',
      chineseSummary: '',
      englishSummary: '   ',
      cultureAndScienceSummary: '科学探索 12 卡 · 文化地理 24 卡全集齐啦啦啦啦啦啦啦啦啦啦啦啦啦',
      alpacaStyleLabel: '暖阳窗边花园 · 魔法星星尖帽 · 彩虹护目镜 · 暖暖小斗篷超长装扮描述',
      highlightBadges: [
        '   ',
        '徽章一',
        '徽章一', // 重复应去重
        '超级无敌长到会撑破胶囊边界的亮点勋章文案名称',
        '徽章三',
        '徽章四',
        '徽章五应被截断'
      ],
      parentPraise:
        '这是一段特别特别特别特别特别特别特别特别特别特别特别特别特别特别特别特别特别特别长的温暖家长夸夸寄语文本内容'
    };

    const summary = buildPosterMetricsSummary(messyPayload);
    expect(Array.from(summary.childName).length).toBeLessThanOrEqual(14);
    expect(summary.childName.endsWith('…')).toBe(true);
    expect(summary.gradeLabel).toBe('四年级'); // 空白回退默认值
    expect(Array.from(summary.dateRangeLabel).length).toBeLessThanOrEqual(30);
    expect(summary.totalStars).toBe(0);
    expect(summary.weekStudyMinutes).toBe(0);
    expect(summary.averageDailyMinutes).toBe(0);
    expect(summary.maxDailyMinutes).toBe(10); // 防除零保底 >= 10
    expect(summary.dailyMinutes7).toHaveLength(7);
    expect(summary.dailyMinutes7.every((d) => d.minutes === 0 && d.label.length > 0)).toBe(true);

    // 4 科摘要皆非空且长度受控
    for (const subj of summary.subjects) {
      expect(subj.summary.length).toBeGreaterThan(0);
      expect(Array.from(subj.summary).length).toBeLessThanOrEqual(34);
    }

    // 勋章去空、去重、最多 4 枚且每枚受控
    expect(summary.highlightBadges).toHaveLength(4);
    expect(summary.badgeCount).toBe(4);
    expect(new Set(summary.highlightBadges).size).toBe(4);
    for (const badge of summary.highlightBadges) {
      expect(Array.from(badge).length).toBeLessThanOrEqual(14);
    }

    expect(Array.from(summary.alpacaStyleLabel).length).toBeLessThanOrEqual(24);
    expect(Array.from(summary.parentPraise).length).toBeLessThanOrEqual(58);

    // 部分天数（3 天）与超出 7 天（9 天）以及负分钟/NaN 校验
    const shortDaily = buildPosterMetricsSummary({
      ...messyPayload,
      weekStudyMinutes: 0,
      dailyMinutes7: [
        { date: '2026-12-19', label: '周五', minutes: -15 },
        { date: '2026-12-20', label: '', minutes: Number.NaN },
        { date: '2026-12-21', label: '周日', minutes: 42.6 }
      ]
    });
    expect(shortDaily.dailyMinutes7).toHaveLength(7);
    expect(shortDaily.dailyMinutes7.every((d) => d.minutes >= 0 && d.label.length > 0)).toBe(true);
    expect(shortDaily.dailyMinutes7[6]?.minutes).toBe(43);
    expect(shortDaily.weekStudyMinutes).toBe(43); // 当 weekStudyMinutes 为 0 时自动汇总近 7 天有效分钟

    const longDaily = buildPosterMetricsSummary({
      ...messyPayload,
      dailyMinutes7: Array.from({ length: 9 }, (_, i) => ({
        date: `2026-12-${String(10 + i).padStart(2, '0')}`,
        label: `D${i + 1}`,
        minutes: i * 10
      }))
    });
    expect(longDaily.dailyMinutes7).toHaveLength(7);
    expect(longDaily.dailyMinutes7[0]?.label).toBe('D3');
    expect(longDaily.dailyMinutes7[6]?.label).toBe('D9');

    expect(truncatePosterText('abcdef', 4)).toBe('abc…');
    expect(truncatePosterText('', 8, '默认')).toBe('默认');
  });

  it('模块 2：wrapTextLines 在 maxLines=1 超宽时自动裁剪并追加省略号，不生硬截断', () => {
    const mockCtx = {
      measureText: (str: string) => ({ width: Array.from(str).length * 20 }) as TextMetrics
    };

    // 单行超宽：maxWidth=120 最多容纳 6 个字符（5 字 + '…'）
    const singleOverflow = wrapTextLines(mockCtx, '超级无敌长的小羊驼成长昵称', 120, 1);
    expect(singleOverflow).toHaveLength(1);
    expect(singleOverflow[0]).toBe('超级无敌长…');
    expect(mockCtx.measureText(singleOverflow[0]!).width).toBeLessThanOrEqual(120);

    // 单行未超宽：完整保留原文本不加省略号
    const singleFit = wrapTextLines(mockCtx, '朵朵', 120, 1);
    expect(singleFit).toEqual(['朵朵']);

    // 多行超宽：末行同样优雅带省略号
    const multiOverflow = wrapTextLines(mockCtx, '第一行五个字第二行超长需要带省略号', 100, 2);
    expect(multiOverflow).toHaveLength(2);
    expect(multiOverflow[0]).toBe('第一行五个');
    expect(multiOverflow[1]!.endsWith('…')).toBe(true);
    expect(mockCtx.measureText(multiOverflow[1]!).width).toBeLessThanOrEqual(100);
  });

  it('安全与规范静态扫描：零 v-html / innerHTML / window.confirm / window.prompt，且使用独立全屏页与护眼样式', () => {
    const modalSource = readFileSync(
      resolve(__dirname, '../components/CultureDiscoveryModal.vue'),
      'utf-8'
    );
    const canvasSource = readFileSync(
      resolve(__dirname, '../utils/growthCardCanvas.ts'),
      'utf-8'
    );
    const dataSource = readFileSync(resolve(__dirname, './cultureCards.ts'), 'utf-8');
    const styleSource = readFileSync(
      resolve(__dirname, '../styles/culture-v13.css'),
      'utf-8'
    );

    const forbiddenPatterns = [
      /\bv-html\b/,
      /\binnerHTML\b/,
      /\bwindow\.confirm\b/,
      /\bwindow\.prompt\b/
    ];

    for (const [label, src] of [
      ['CultureDiscoveryModal.vue', modalSource],
      ['growthCardCanvas.ts', canvasSource],
      ['cultureCards.ts', dataSource]
    ] as const) {
      for (const pattern of forbiddenPatterns) {
        expect(pattern.test(src), `${label} 命中禁用模式 ${pattern}`).toBe(false);
      }
    }

    // 校验已改造为独立全屏页（零 <dialog> 弹窗遮罩）与护眼/响应式规范
    expect(modalSource).toContain('<section');
    expect(modalSource).toContain('v13-cul-page');
    expect(modalSource).not.toContain('<dialog');
    expect(styleSource).toContain('body.eye-care');
    expect(styleSource).toContain('@media (max-width: 600px)');
  });
});
