import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { describe, expect, it } from 'vitest';
import MistakeDiagnosisCard from '../src/components/MistakeDiagnosisCard.vue';
import {
  OFFICIAL_ERROR_REASONS,
  computeMistakeDiagnosis,
  getCompanionTip,
  pickFocusedMistakesForReason,
} from '../src/utils/mistakeStats';

describe('computeMistakeDiagnosis and MistakeDiagnosisCard', () => {
  it('returns empty zeroed diagnosis and gentle guide when input is empty', () => {
    const result = computeMistakeDiagnosis([]);

    expect(result.totalMistakes).toBe(0);
    expect(result.reasons).toHaveLength(OFFICIAL_ERROR_REASONS.length);
    expect(result.reasons.every((r) => r.count === 0 && r.percent === 0)).toBe(
      true,
    );
    expect(result.activeReasons).toEqual([]);
    expect(result.topReason).toBeNull();
    expect(result.mastery).toEqual({
      learning: 0,
      reviewing: 0,
      mastered: 0,
      paused: 0,
    });
    expect(result.masteredRate).toBe(0);
    expect(result.companionTip).toContain('暂无已确认错题');
  });

  it('aggregates 7 official error reasons sorted descending and 4 mastery states', () => {
    const result = computeMistakeDiagnosis([
      { errorReasons: ['计算', '计算'], masteryState: 'learning' },
      { errorReasons: ['计算', '审题'], masteryState: 'reviewing' },
      { errorReasons: ['计算'], masteryState: 'mastered' },
      { errorReasons: ['审题'], masteryState: 'mastered' },
      { errorReasons: ['应用题关系'], masteryState: 'paused' },
      { errorReasons: [], masteryState: 'unknown-state' },
      { errorReasons: ['未知自定义标签'], masteryState: 'learning' },
    ]);

    expect(result.totalMistakes).toBe(7);
    expect(result.mastery).toEqual({
      learning: 3,
      reviewing: 1,
      mastered: 2,
      paused: 1,
    });
    expect(result.masteredRate).toBe(29);

    // 错因出现总次数：计算(3) + 审题(2) + 待明确(2) + 应用题关系(1) = 8
    expect(result.activeReasons).toEqual([
      { reason: '计算', count: 3, percent: 38 },
      { reason: '审题', count: 2, percent: 25 },
      { reason: '待明确', count: 2, percent: 25 },
      { reason: '应用题关系', count: 1, percent: 13 },
    ]);
    expect(result.topReason?.reason).toBe('计算');
    expect(result.companionTip).toContain('计算');
    expect(result.companionTip).toContain('草稿');
  });

  it('provides tailored companion tips for every official reason', () => {
    expect(getCompanionTip('审题')).toContain('圈画');
    expect(getCompanionTip('应用题关系')).toContain('线段图');
    expect(getCompanionTip('单位')).toContain('单位');
    expect(getCompanionTip('步骤遗漏')).toContain('四步');
    expect(getCompanionTip('知识不牢')).toContain('课本例题');
    expect(getCompanionTip('待明确')).toContain('待明确');
  });

  it('renders MistakeDiagnosisCard via SSR for populated and empty datasets', async () => {
    const filledApp = createSSRApp(MistakeDiagnosisCard, {
      items: [
        { errorReasons: ['审题'], masteryState: 'learning' },
        { errorReasons: ['审题'], masteryState: 'mastered' },
        { errorReasons: ['单位'], masteryState: 'reviewing' },
      ],
      selectedReason: '审题',
      scopeLabel: '当前视图统计',
    });
    const filledHtml = await renderToString(filledApp);

    expect(filledHtml).toContain('错因诊断看板');
    expect(filledHtml).toContain('当前视图统计');
    expect(filledHtml).toContain('审题');
    expect(filledHtml).toContain('单位');
    expect(filledHtml).toContain('已筛选 · 再点取消');
    expect(filledHtml).toContain('已掌握 33%');
    expect(filledHtml).toContain('一键出专攻卷');
    expect(filledHtml).not.toContain('步骤遗漏');

    const emptyApp = createSSRApp(MistakeDiagnosisCard, {
      items: [],
    });
    const emptyHtml = await renderToString(emptyApp);
    expect(emptyHtml).toContain('暂无已确认错题');
  });
});

describe('pickFocusedMistakesForReason', () => {
  it('filters by reason, excludes archived mistakes, and prioritizes mastery & readiness & staleness', () => {
    const result = pickFocusedMistakesForReason(
      [
        {
          id: 'm-archived',
          errorReasons: ['计算'],
          masteryState: 'learning',
          printableStatus: 'ready',
          archived: true,
        },
        {
          id: 'm-archived-at',
          errorReasons: ['计算'],
          masteryState: 'learning',
          printableStatus: 'ready',
          archivedAt: '2026-04-01T00:00:00Z',
        },
        {
          id: 'm-other-reason',
          errorReasons: ['审题'],
          masteryState: 'learning',
          printableStatus: 'ready',
        },
        {
          id: 'm-mastered',
          errorReasons: ['计算'],
          masteryState: 'mastered',
          printableStatus: 'ready',
          confirmedAt: '2026-04-12T00:00:00Z',
        },
        {
          id: 'm-paused',
          errorReasons: ['计算'],
          masteryState: 'paused',
          printableStatus: 'ready',
          confirmedAt: '2026-04-11T00:00:00Z',
        },
        {
          id: 'm-reviewing-recent',
          errorReasons: ['计算'],
          masteryState: 'reviewing',
          printableStatus: 'ready',
          lastReviewedAt: '2026-04-10T00:00:00Z',
        },
        {
          id: 'm-reviewing-stale',
          errorReasons: ['计算'],
          masteryState: 'reviewing',
          printableStatus: 'ready',
          lastReviewedAt: '2026-04-02T00:00:00Z',
        },
        {
          id: 'm-learning-pending',
          errorReasons: ['计算'],
          masteryState: 'learning',
          printableStatus: 'pending',
          confirmedAt: '2026-04-12T00:00:00Z',
        },
        {
          id: 'm-learning-ready-old',
          errorReasons: ['计算'],
          masteryState: 'learning',
          printableStatus: 'ready',
          confirmedAt: '2026-04-05T00:00:00Z',
        },
        {
          id: 'm-learning-ready-new',
          errorReasons: ['计算'],
          masteryState: 'learning',
          printableStatus: 'ready',
          confirmedAt: '2026-04-12T00:00:00Z',
        },
        // 重复 ID 应被自动去重
        {
          id: 'm-learning-ready-new',
          errorReasons: ['计算'],
          masteryState: 'learning',
          printableStatus: 'ready',
        },
      ],
      '计算',
      8,
    );

    expect(result.reason).toBe('计算');
    expect(result.matchedTotal).toBe(7);
    expect(result.unmasteredCount).toBe(6);
    expect(result.readyCount).toBe(6);
    expect(result.pickedCount).toBe(7);
    expect(result.mistakeIds).toEqual([
      'm-learning-ready-new',
      'm-learning-ready-old',
      'm-learning-pending',
      'm-reviewing-stale',
      'm-reviewing-recent',
      'm-paused',
      'm-mastered',
    ]);
  });

  it('supports uppercase mastery labels and enforces default limit=8 and custom limits', () => {
    const dataset = [
      { id: 'u-mastered', errorReasons: ['审题'], mastery: 'MASTERED' },
      { id: 'u-paused', errorReasons: ['审题'], mastery: 'PAUSED' },
      { id: 'u-reviewing', errorReasons: ['审题'], mastery: 'REVIEWING' },
      { id: 'u-not-understood', errorReasons: ['审题'], mastery: 'NOT_UNDERSTOOD' },
      ...Array.from({ length: 8 }, (_, idx) => ({
        id: `extra-${idx + 1}`,
        errorReasons: ['审题'],
        mastery: 'NOT_UNDERSTOOD',
        confirmedAt: `2026-04-${String(10 + idx).padStart(2, '0')}T00:00:00Z`,
      })),
    ];

    const defaultPicked = pickFocusedMistakesForReason(dataset, '审题');
    expect(defaultPicked.mistakeIds).toHaveLength(8);
    expect(defaultPicked.matchedTotal).toBe(12);
    expect(defaultPicked.mistakeIds[0]).toBe('extra-8');

    const topFour = pickFocusedMistakesForReason(
      dataset.slice(0, 4),
      '审题',
      4,
    );
    expect(topFour.mistakeIds).toEqual([
      'u-not-understood',
      'u-reviewing',
      'u-paused',
      'u-mastered',
    ]);
  });

  it('matches untagged mistakes when picking for 待明确', () => {
    const picked = pickFocusedMistakesForReason(
      [
        { id: 'm-empty', errorReasons: [], masteryState: 'learning' },
        { id: 'm-explicit', errorReasons: ['待明确'], masteryState: 'reviewing' },
        { id: 'm-calc', errorReasons: ['计算'], masteryState: 'learning' },
      ],
      '待明确',
    );
    expect(picked.mistakeIds).toEqual(['m-empty', 'm-explicit']);
    expect(picked.matchedTotal).toBe(2);
  });
});
