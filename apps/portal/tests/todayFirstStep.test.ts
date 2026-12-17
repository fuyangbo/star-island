import { describe, expect, it } from 'vitest';
import {
  buildTodayFirstStep,
  buildTodayOptionalTasks,
  buildWeeklyGrowthSummary,
  getLocalWeekRange,
  mapErrorReasonToWorkshop,
  recommendWorkshopByErrorReasons,
  resolveTodayWeeklyPlanChecklist,
  type TodayFirstStepInput
} from '../src/engine/portalInsights';
import { createWeeklyPlanFromTemplate, findWeeklyTaskItem } from '../src/data/weeklyPlanTemplates';
import { getCatalogStoriesForGrade } from '../src/data/chineseCatalog';
import { BALANCE_CATALOG, POTION_CATALOG } from '../src/data/levelsCatalog';

const doneRecord = (completedAt = '2026-12-01', starsEarned = 2) => ({
  completedAt,
  attempts: 1,
  starsEarned
});

const baseInput: TodayFirstStepInput = {
  grade: 4,
  completedLevels: {},
  completedStoryIds: [],
  readingDates: [],
  dueMathReviews: 0,
  topErrorReasons: [],
  mathMistakesHref: '/math-paper/',
  todayKey: '2026-12-08'
};

describe('错因 → 数学思维工坊映射', () => {
  it('把高频错因映射到对口工坊', () => {
    expect(mapErrorReasonToWorkshop('计算')?.workshopId).toBe('potion');
    expect(mapErrorReasonToWorkshop('计算错误')?.workshopId).toBe('potion');
    expect(mapErrorReasonToWorkshop('应用题关系')?.workshopId).toBe('balance');
    expect(mapErrorReasonToWorkshop('审题/步骤遗漏')?.workshopId).toBe('logic');
    expect(mapErrorReasonToWorkshop('知识不牢')?.workshopId).toBe('geometry');
    expect(mapErrorReasonToWorkshop('单位')?.workshopId).toBe('geometry');
  });

  it('提示语带上错因与工坊名；无法识别或空白返回 null', () => {
    const mapped = mapErrorReasonToWorkshop('计算');
    expect(mapped?.workshopLabel).toBe('魔药拆拼台');
    expect(mapped?.hint).toContain('「计算」');
    expect(mapped?.hint).toContain('魔药拆拼台');
    expect(mapErrorReasonToWorkshop('未知原因XYZ')).toBeNull();
    expect(mapErrorReasonToWorkshop('   ')).toBeNull();
  });

  it('按次数优先挑选第一个可映射的错因，跳过无法识别项与 0 次项', () => {
    const rec = recommendWorkshopByErrorReasons([
      { reason: '粗糙笔迹', count: 9 },
      { reason: '应用题关系', count: 3 },
      { reason: '计算', count: 5 },
      { reason: '审题', count: 0 }
    ]);
    expect(rec).toMatchObject({ reason: '计算', count: 5, workshopId: 'potion' });
    expect(recommendWorkshopByErrorReasons([])).toBeNull();
    expect(recommendWorkshopByErrorReasons(undefined)).toBeNull();
    expect(recommendWorkshopByErrorReasons([{ reason: '粗糙笔迹', count: 2 }])).toBeNull();
  });

  it('同次数时保持后端给出的原顺序（稳定）', () => {
    const rec = recommendWorkshopByErrorReasons([
      { reason: '应用题关系', count: 2 },
      { reason: '计算', count: 2 }
    ]);
    expect(rec?.workshopId).toBe('balance');
  });
});

describe('「今日第一步」唯一主行动优先级', () => {
  it('① 到期数学错题优先，并跳到孩子专注复习路由；高频错因作为副提示', () => {
    const step = buildTodayFirstStep({
      ...baseInput,
      dueMathReviews: 3,
      dueEnglishReviews: 8,
      topErrorReasons: [{ reason: '计算', count: 4 }]
    });
    expect(step.kind).toBe('math-review');
    expect(step.dedupeKey).toBe('math-review');
    expect(step.title).toContain('3 道');
    expect(step.detail).toContain('魔药拆拼台');
    expect(step.target).toEqual({
      type: 'submodule',
      href: '/math-paper/#/reviews/today?mode=child',
      label: '数学今日错题复习'
    });
  });

  it('② 无数学到期错题且英语待巩固 >= 5 时，优先推荐羊驼英语（高于错因工坊）', () => {
    const step = buildTodayFirstStep({
      ...baseInput,
      dueEnglishReviews: 5,
      englishHref: '/english/',
      topErrorReasons: [{ reason: '计算', count: 4 }]
    });
    expect(step.kind).toBe('english-review');
    expect(step.dedupeKey).toBe('english-review');
    expect(step.title).toContain('5 道');
    expect(step.target).toEqual({
      type: 'submodule',
      href: '/english/',
      label: '羊驼英语'
    });

    // 英语待巩固 < 5 时不抢占第一步，回落到高频错因工坊
    const belowThreshold = buildTodayFirstStep({
      ...baseInput,
      dueEnglishReviews: 4,
      topErrorReasons: [{ reason: '计算', count: 4 }]
    });
    expect(belowThreshold.kind).toBe('error-reason-workshop');
  });

  it('③ 没有到期错题与英语高待巩固时，高频错因靶向对应工坊的第一个未通关关卡', () => {
    const [first, second] = POTION_CATALOG.filter((l) => l.grade === 4);
    const step = buildTodayFirstStep({
      ...baseInput,
      completedLevels: { [first!.id]: doneRecord() },
      topErrorReasons: [{ reason: '计算', count: 4 }]
    });
    expect(step.kind).toBe('error-reason-workshop');
    expect(step.dedupeKey).toBe(`math:${second!.id}`);
    expect(step.target).toEqual({
      type: 'math-level',
      workshopId: 'potion',
      levelId: second!.id
    });
  });

  it('③ 靶向工坊本年级全部通关时回到第一关复习', () => {
    const levels = BALANCE_CATALOG.filter((l) => l.grade === 4);
    const step = buildTodayFirstStep({
      ...baseInput,
      completedLevels: Object.fromEntries(levels.map((l) => [l.id, doneRecord()])),
      topErrorReasons: [{ reason: '应用题关系', count: 2 }]
    });
    expect(step.target).toEqual({
      type: 'math-level',
      workshopId: 'balance',
      levelId: levels[0]!.id
    });
  });

  it('④ 无错题无错因且今天没读语文时，推荐未完成的语文精读', () => {
    const story = getCatalogStoriesForGrade(4)[0]!;
    const step = buildTodayFirstStep(baseInput);
    expect(step.kind).toBe('chinese-reading');
    expect(step.dedupeKey).toBe(`chinese:${story.id}`);
    expect(step.target).toEqual({ type: 'chinese-story', storyId: story.id });
    expect(step.title).toContain(story.title);
  });

  it('⑤ 今天已经读过语文，则推荐数学关卡', () => {
    const step = buildTodayFirstStep({ ...baseInput, readingDates: ['2026-12-08'] });
    expect(step.kind).toBe('math-level');
    expect(step.dedupeKey).toBe('math:bal-g4-1');
    expect(step.target).toMatchObject({ type: 'math-level', workshopId: 'balance', levelId: 'bal-g4-1' });
  });

  it('⑤ 本年级语文精读全部完成时同样回落到数学关卡', () => {
    const step = buildTodayFirstStep({
      ...baseInput,
      completedStoryIds: getCatalogStoriesForGrade(4).map((s) => s.id)
    });
    expect(step.kind).toBe('math-level');
  });

  it('非法 / 负数到期题数不会误触发错题复习或英语优先', () => {
    expect(buildTodayFirstStep({ ...baseInput, dueMathReviews: -2, dueEnglishReviews: -9 }).kind).not.toBe('math-review');
    expect(buildTodayFirstStep({ ...baseInput, dueMathReviews: Number.NaN, dueEnglishReviews: Number.NaN }).kind).toBe('chinese-reading');
  });

  it('⓪ 家长每周陪学任务单开启且今日有未完成任务时优先驱动今日第一步，全完成后回退智能推荐', () => {
    // 2026-12-08 为周二（weekdayKey = '2'）
    const plan = createWeeklyPlanFromTemplate('g4-sprint', true);
    plan.days['2'] = ['math-decimal', 'chinese-essay'];

    const step1 = buildTodayFirstStep({
      ...baseInput,
      dueMathReviews: 3,
      weeklyPlan: plan,
      todayKey: '2026-12-08'
    });
    expect(step1.kind).toBe('weekly-plan');
    expect(step1.kicker).toBe('家长今日陪学第 1 步');
    expect(step1.weeklyTaskCode).toBe('math-decimal');
    expect(step1.target).toEqual({ type: 'portal-route', route: 'decimal-vertical' });

    // 完成第 1 项后自动推进到第 2 项
    const step2 = buildTodayFirstStep({
      ...baseInput,
      dueMathReviews: 3,
      weeklyPlan: {
        ...plan,
        completedByDate: { '2026-12-08': ['math-decimal'] }
      },
      todayKey: '2026-12-08'
    });
    expect(step2.kind).toBe('weekly-plan');
    expect(step2.weeklyTaskCode).toBe('chinese-essay');
    expect(step2.target).toEqual({ type: 'chinese-tool', tool: 'essay' });

    // 今日任务全部完成后，无缝回退到原有智能推荐（数学到期错题优先）
    const fallback = buildTodayFirstStep({
      ...baseInput,
      dueMathReviews: 3,
      weeklyPlan: {
        ...plan,
        completedByDate: { '2026-12-08': ['math-decimal', 'chinese-essay'] }
      },
      todayKey: '2026-12-08'
    });
    expect(fallback.kind).toBe('math-review');

    // 任务单关闭时也不影响原有智能推荐
    const disabled = buildTodayFirstStep({
      ...baseInput,
      dueMathReviews: 3,
      weeklyPlan: { ...plan, enabled: false },
      todayKey: '2026-12-08'
    });
    expect(disabled.kind).toBe('math-review');

    const checklist = resolveTodayWeeklyPlanChecklist(
      {
        ...plan,
        completedByDate: { '2026-12-08': ['math-decimal'] }
      },
      { todayKey: '2026-12-08' }
    );
    expect(checklist.doneCount).toBe(1);
    expect(checklist.totalCount).toBe(2);
    expect(checklist.items.map((i) => i.code)).toEqual(['math-decimal', 'chinese-essay']);

    // M2 回归：英语拼读语法与阅读直达 /english/#/lab
    expect(findWeeklyTaskItem('english-lab')?.target).toEqual({
      type: 'submodule',
      href: '/english/#/lab',
      label: '英语拼读语法与阅读'
    });
  });

  it('「今天还可以」清单自动排除与「今日第一步」相同目标（dedupeKey）并最多返回 3 项', () => {
    const storyStep = buildTodayFirstStep(baseInput);
    expect(storyStep.kind).toBe('chinese-reading');
    const listWhenStoryFirst = buildTodayOptionalTasks({
      grade: 4,
      completedLevels: {},
      completedStoryIds: [],
      readingDates: [],
      dueMathReviews: 0,
      mathConnected: true,
      pendingMathPapers: 1,
      englishConnected: true,
      dueEnglishReviews: 2,
      englishHref: '/english/',
      mathMistakesHref: '/math-paper/',
      firstStepDedupeKey: storyStep.dedupeKey,
      todayKey: '2026-12-08'
    });
    expect(listWhenStoryFirst.length).toBeLessThanOrEqual(3);
    expect(listWhenStoryFirst.some((item) => item.dedupeKey === storyStep.dedupeKey)).toBe(false);

    const engStep = buildTodayFirstStep({ ...baseInput, dueEnglishReviews: 6 });
    expect(engStep.kind).toBe('english-review');
    const listWhenEnglishFirst = buildTodayOptionalTasks({
      grade: 4,
      completedLevels: { 'bal-g4-1': doneRecord('2026-12-08') },
      completedStoryIds: [],
      readingDates: [],
      dueMathReviews: 0,
      mathConnected: false,
      englishConnected: true,
      dueEnglishReviews: 6,
      englishHref: '/english/',
      mathMistakesHref: '/math-paper/',
      firstStepDedupeKey: engStep.dedupeKey,
      todayKey: '2026-12-08'
    });
    expect(listWhenEnglishFirst.some((item) => item.dedupeKey === 'english-review')).toBe(false);
    expect(listWhenEnglishFirst.find((item) => item.id === 'opt-math')?.doneToday).toBe(true);
    expect(listWhenEnglishFirst.find((item) => item.id === 'opt-chinese')?.doneToday).toBe(false);
  });
});

describe('每周成长纪念：本周小勋章', () => {
  // 2026-12-08 是周二，本周为 12-07（周一）至 12-13（周日）
  const tuesday = new Date(2026, 11, 8);

  it('以周一至周日划分本自然周', () => {
    expect(getLocalWeekRange(tuesday)).toEqual({ startKey: '2026-12-07', endKey: '2026-12-13' });
    expect(getLocalWeekRange(new Date(2026, 11, 13))).toEqual({
      startKey: '2026-12-07',
      endKey: '2026-12-13'
    });
    expect(getLocalWeekRange(new Date(2026, 11, 14)).startKey).toBe('2026-12-14');
  });

  it('只统计本周内的足迹，并汇总四科天数', () => {
    const summary = buildWeeklyGrowthSummary(
      {
        completedLevels: {
          a: doneRecord('2026-12-07', 2),
          b: doneRecord('2026-12-08', 3),
          old: doneRecord('2026-12-01', 3)
        },
        dailyPlayDates: ['2026-12-07', '2026-12-08', '2026-11-30'],
        chineseReadingDates: ['2026-12-08'],
        englishDates: ['2026-12-09', 'bad-date'],
        mathReviewDates: ['2026-12-10']
      },
      tuesday
    );
    expect(summary).toMatchObject({
      weekStartKey: '2026-12-07',
      weekEndKey: '2026-12-13',
      activeDays: 4,
      mathLevelsDone: 2,
      mathStars: 5,
      chineseReadDays: 1,
      englishActiveDays: 1,
      mathReviewDays: 1
    });
  });

  it('按优先级给出勋章：坚持 > 思维 > 阅读 > 仿写 > 启航 > 等待', () => {
    const empty = { completedLevels: {}, dailyPlayDates: [], chineseReadingDates: [] };
    expect(buildWeeklyGrowthSummary(empty, tuesday).badge.id).toBe('waiting');
    expect(
      buildWeeklyGrowthSummary({ ...empty, dailyPlayDates: ['2026-12-08'] }, tuesday).badge.id
    ).toBe('starter');
    expect(
      buildWeeklyGrowthSummary({ ...empty, sentenceImitations: { 春天的校园: '我写的' } }, tuesday).badge.id
    ).toBe('writer');
    expect(
      buildWeeklyGrowthSummary(
        { ...empty, chineseReadingDates: ['2026-12-07', '2026-12-08', '2026-12-09'] },
        tuesday
      ).badge.id
    ).toBe('reader');
    expect(
      buildWeeklyGrowthSummary(
        {
          ...empty,
          completedLevels: {
            a: doneRecord('2026-12-07'),
            b: doneRecord('2026-12-07'),
            c: doneRecord('2026-12-08')
          }
        },
        tuesday
      ).badge.id
    ).toBe('thinker');
    expect(
      buildWeeklyGrowthSummary(
        {
          ...empty,
          dailyPlayDates: ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11']
        },
        tuesday
      ).badge.id
    ).toBe('steady');
  });
});
