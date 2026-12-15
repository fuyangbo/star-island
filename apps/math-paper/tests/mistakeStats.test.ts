import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { describe, expect, it } from 'vitest';
import MistakeDiagnosisCard from '../src/components/MistakeDiagnosisCard.vue';
import {
  OFFICIAL_ERROR_REASONS,
  computeMistakeDiagnosis,
  getCompanionTip,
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
    expect(filledHtml).not.toContain('步骤遗漏');

    const emptyApp = createSSRApp(MistakeDiagnosisCard, {
      items: [],
    });
    const emptyHtml = await renderToString(emptyApp);
    expect(emptyHtml).toContain('暂无已确认错题');
  });
});
