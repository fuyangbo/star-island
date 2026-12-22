export type ThinkingModelCategory = 'chicken-rabbit' | 'average-bar' | 'optimize-plan';

export interface ThinkingModelCategoryMeta {
  id: ThinkingModelCategory;
  label: string;
  shortLabel: string;
  description: string;
}

export interface ThinkingStep1Option {
  id: 'a' | 'b' | 'c';
  label: string;
  isCorrect: boolean;
  feedback: string;
}

export interface ChickenRabbitVisual {
  kind: 'chicken-rabbit';
  /** 总头数/总辆数/总船数/总题数/总枚数 */
  totalCount: number;
  /** 实际总脚数/总轮数/总人数/总得分/总面值 */
  totalValue: number;
  lowLabel: string;
  highLabel: string;
  lowEmoji: string;
  highEmoji: string;
  /** 低值项单值（答错扣分题为负数，例如 -2） */
  lowValue: number;
  /** 高值项单值（例如 4、3、6、8、5） */
  highValue: number;
  unitCountLabel: string;
  unitValueLabel: string;
  /** 舞台默认全部假设成哪一种（普通题假设为少脚/低值，得分倒扣题假设为全答对/高值） */
  assumeMode: 'low' | 'high';
  /** 最终要求的是哪一种的数量 */
  askTarget: 'high' | 'low';
}

export interface AverageSingleVisual {
  kind: 'average-single';
  mode: 'find-avg' | 'find-missing' | 'target-fill';
  items: Array<{ label: string; value: number | null }>;
  /** 已知的平均数/目标平均数（find-avg 时为 null，绝不提前剧透） */
  knownAvg: number | null;
  unitLabel: string;
  barTone: 'mint' | 'sky' | 'amber';
}

export interface AverageCompareVisual {
  kind: 'average-compare';
  groupAName: string;
  groupAValues: number[];
  groupBName: string;
  groupBValues: number[];
  unitLabel: string;
}

export interface GroupedBarVisual {
  kind: 'grouped-bar';
  seriesALabel: string;
  seriesBLabel: string;
  groups: Array<{ label: string; valueA: number; valueB: number }>;
  unitLabel: string;
}

export interface TeaGanttVisual {
  kind: 'tea-gantt';
  serialBefore: Array<{ name: string; mins: number }>;
  mainStep: { name: string; mins: number };
  parallelSteps: Array<{ name: string; mins: number }>;
  serialAfter: Array<{ name: string; mins: number }>;
}

export interface PancakeGanttVisual {
  kind: 'pancake-gantt';
  pancakeCount: number;
  timePerSide: number;
  /** 统筹后每一轮平底锅两个槽位放什么（例如 ['1正', '2正']） */
  optimalRounds: Array<[string, string]>;
  /** 普通未统筹排法（展示空锅浪费） */
  naiveRounds: Array<[string, string | null]>;
}

export interface QueueGanttVisual {
  kind: 'queue-gantt';
  /** 题目初始顺序 */
  people: Array<{ name: string; mins: number }>;
}

export type ThinkingVisualSpec =
  | ChickenRabbitVisual
  | AverageSingleVisual
  | AverageCompareVisual
  | GroupedBarVisual
  | TeaGanttVisual
  | PancakeGanttVisual
  | QueueGanttVisual;

export interface ThinkingModelLevel {
  id: string;
  category: ThinkingModelCategory;
  categoryLabel: string;
  unitLabel: string;
  title: string;
  cardPreview: string;
  story: string;
  visual: ThinkingVisualSpec;
  assistBtnLabel: string;
  assistActiveLabel: string;
  step1Prompt: string;
  step1Options: [ThinkingStep1Option, ThinkingStep1Option, ThinkingStep1Option];
  step2Label: string;
  step2Unit: string;
  step2Placeholder: string;
  answerValue: number;
  answerText: string;
  verifiedFormula: string;
  stars: number;
  step1ErrorTag: string;
  step2ErrorTag: string;
  hint: string;
  breakdownSteps: string[];
}

export interface ThinkingAnswerCheck {
  ok: boolean;
  empty?: boolean;
  invalid?: boolean;
  userValue: number | null;
  feedback: string;
}

export const THINKING_MODEL_CATEGORIES: readonly ThinkingModelCategoryMeta[] = [
  {
    id: 'chicken-rabbit',
    label: '四下·鸡兔同笼假设法',
    shortLabel: '鸡兔同笼',
    description: '全部假设变身找总差值与单项差，一招通吃鸡兔、车轮、租船、得分倒扣与邮票'
  },
  {
    id: 'average-bar',
    label: '四下·平均数与复式条形图',
    shortLabel: '平均数与条形图',
    description: '移多补少拉平求平均、已知平均反求缺项、人数不等比平均与复式条形图净差'
  },
  {
    id: 'optimize-plan',
    label: '四上·烙饼沏茶统筹优化',
    shortLabel: '统筹优化',
    description: '并行工序省时间、满锅交替烙饼法、短时间优先排队，建立高效统筹思维'
  }
] as const;

// ==================== 独立数学真值求解引擎 ====================

/**
 * 鸡兔同笼通用二元一次方程真值引擎：
 * nLow + nHigh = totalCount
 * nLow * lowValue + nHigh * highValue = totalValue
 */
export function solveChickenRabbitTruth(spec: ChickenRabbitVisual): {
  highCount: number;
  lowCount: number;
  diffPerSwap: number;
  assumedTotal: number;
  totalDiff: number;
  answer: number;
} {
  const diffPerSwap = spec.highValue - spec.lowValue;
  const highCount = (spec.totalValue - spec.totalCount * spec.lowValue) / diffPerSwap;
  const lowCount = spec.totalCount - highCount;
  const assumedTotal =
    spec.assumeMode === 'low'
      ? spec.totalCount * spec.lowValue
      : spec.totalCount * spec.highValue;
  const totalDiff = Math.abs(spec.totalValue - assumedTotal);
  const answer = spec.askTarget === 'high' ? highCount : lowCount;
  return { highCount, lowCount, diffPerSwap, assumedTotal, totalDiff, answer };
}

/**
 * 平均数与复式条形图独立真值引擎
 */
export function solveAverageBarTruth(
  spec: AverageSingleVisual | AverageCompareVisual | GroupedBarVisual
): number {
  if (spec.kind === 'average-single') {
    const knownVals = spec.items
      .map((i) => i.value)
      .filter((v): v is number => v !== null);
    if (spec.mode === 'find-avg') {
      const sum = knownVals.reduce((acc, v) => acc + v, 0);
      return sum / spec.items.length;
    }
    const totalTarget = (spec.knownAvg ?? 0) * spec.items.length;
    const knownSum = knownVals.reduce((acc, v) => acc + v, 0);
    return totalTarget - knownSum;
  }

  if (spec.kind === 'average-compare') {
    const avgA = spec.groupAValues.reduce((a, b) => a + b, 0) / spec.groupAValues.length;
    const avgB = spec.groupBValues.reduce((a, b) => a + b, 0) / spec.groupBValues.length;
    return Math.max(avgA, avgB);
  }

  // grouped-bar：返回系列 B 总和减系列 A 总和（如女生总数比男生总数多几人）
  const sumA = spec.groups.reduce((acc, g) => acc + g.valueA, 0);
  const sumB = spec.groups.reduce((acc, g) => acc + g.valueB, 0);
  return sumB - sumA;
}

/**
 * 统筹优化独立真值引擎（沏茶并行、烙饼 n*t、排队加权和）
 */
export function solveOptimizePlanTruth(
  spec: TeaGanttVisual | PancakeGanttVisual | QueueGanttVisual
): number {
  if (spec.kind === 'tea-gantt') {
    const before = spec.serialBefore.reduce((acc, s) => acc + s.mins, 0);
    const parallel = spec.parallelSteps.reduce((acc, s) => acc + s.mins, 0);
    const after = spec.serialAfter.reduce((acc, s) => acc + s.mins, 0);
    return before + Math.max(spec.mainStep.mins, parallel) + after;
  }

  if (spec.kind === 'pancake-gantt') {
    if (spec.pancakeCount <= 1) return spec.timePerSide * 2;
    return spec.pancakeCount * spec.timePerSide;
  }

  // queue-gantt：短时间优先排队，总等候时间（含接水）= sum(d_i * (k - i))
  const sorted = [...spec.people].sort((a, b) => a.mins - b.mins);
  const n = sorted.length;
  return sorted.reduce((acc, p, idx) => acc + p.mins * (n - idx), 0);
}

/**
 * 统一真值求解入口
 */
export function computeThinkingTruthValue(visual: ThinkingVisualSpec): number {
  switch (visual.kind) {
    case 'chicken-rabbit':
      return solveChickenRabbitTruth(visual).answer;
    case 'average-single':
    case 'average-compare':
    case 'grouped-bar':
      return solveAverageBarTruth(visual);
    case 'tea-gantt':
    case 'pancake-gantt':
    case 'queue-gantt':
      return solveOptimizePlanTruth(visual);
  }
}

// ==================== 15 关精编题库 ====================
// 正确选项索引分布严格均衡：index 0 (5 关), index 1 (5 关), index 2 (5 关)
// index 0: cr-1, cr-4, avg-2, avg-5, opt-3
// index 1: cr-2, cr-5, avg-1, avg-4, opt-2
// index 2: cr-3, cr-6, avg-3, opt-1, opt-4

export const THINKING_MODEL_LEVELS: readonly ThinkingModelLevel[] = [
  // ==================== 一、鸡兔同笼假设法（6 关，四下 U9） ====================
  {
    id: 'think-cr-1',
    category: 'chicken-rabbit',
    categoryLabel: '四下·鸡兔同笼假设法',
    unitLabel: '四下·数学广角·标准鸡兔同笼求兔',
    title: '鸡兔同笼初体验：先假设全是鸡',
    cardPreview: '共 8 个头 · 共 26 条腿 · 求兔的只数',
    story:
      '小羊驼的农场笼子里关着鸡和兔一共 8 只，从下面数一共 26 条腿。已知每只鸡 2 条腿，每只兔 4 条腿。用「假设法」一步步算出笼子里有几只兔吧！',
    visual: {
      kind: 'chicken-rabbit',
      totalCount: 8,
      totalValue: 26,
      lowLabel: '鸡',
      highLabel: '兔',
      lowEmoji: '🐔',
      highEmoji: '🐰',
      lowValue: 2,
      highValue: 4,
      unitCountLabel: '只',
      unitValueLabel: '条腿',
      assumeMode: 'low',
      askTarget: 'high'
    },
    assistBtnLabel: '🐔 全部假设变成腿少的（全是鸡）',
    assistActiveLabel: '✓ 已变身全是鸡：共 16 条腿，比实际少算 10 条腿！每换 1 只兔多 2 条腿',
    step1Prompt: '第 1 步：把 8 只动物全部假设成鸡（每只 2 条腿），多出来的 10 条腿怎么变成兔的只数？',
    step1Options: [
      {
        id: 'a',
        label: '每把 1 只鸡换成 1 只兔多出 2 条腿，用腿数差 10 除以 2 得出兔的只数',
        isCorrect: true,
        feedback: '假设法抓得太准啦！全部当成腿少的鸡，算出的差值除以单只腿差，直接得到的就是腿多的兔！快来算出兔有几只吧！'
      },
      {
        id: 'b',
        label: '每只兔有 4 条腿，直接用多出来的 10 条腿除以 4 得出兔的只数',
        isCorrect: false,
        feedback: '仔细想一想：原来的鸡身上已经有 2 条腿了，换成兔时只需要再补上 4 − 2 = 2 条腿，不是补 4 条哦！'
      },
      {
        id: 'c',
        label: '用总腿数 26 直接除以 4，剩下的余数就是鸡的只数',
        isCorrect: false,
        feedback: '笼子里既有鸡又有兔，直接除以 4 没法保证头数正好凑成 8 只哦，点一下变身按钮试试假设法！'
      }
    ],
    step2Label: '第 2 步：笼子里有兔',
    step2Unit: '只',
    step2Placeholder: '输入兔的只数',
    answerValue: 5,
    answerText: '5',
    verifiedFormula: '兔 = (26 - 8 × 2) ÷ (4 - 2) = 10 ÷ 2 = 5（只）',
    stars: 2,
    step1ErrorTag: '假设法错除以单只总腿数而非腿数差',
    step2ErrorTag: '鸡兔同笼假设法求兔计算失误',
    hint: '先算全部当成鸡共有多少条腿，再用实际总腿数减去它，最后除以兔比鸡多的腿数差。',
    breakdownSteps: [
      '假设 8 只全是鸡，一共只有 8 × 2 = 16（条）腿，比实际的 26 条腿少了 26 − 16 = 10（条）。',
      '每把 1 只鸡换成 1 只兔，腿会增加 4 − 2 = 2（条），所以兔有 10 ÷ 2 = 5（只），鸡有 8 − 5 = 3（只）。'
    ]
  },
  {
    id: 'think-cr-2',
    category: 'chicken-rabbit',
    categoryLabel: '四下·鸡兔同笼假设法',
    unitLabel: '四下·数学广角·鸡兔同笼反求鸡',
    title: '火眼金睛辨所求：算完兔别忘求鸡',
    cardPreview: '共 10 只 · 共 28 条腿 · 求鸡的只数',
    story:
      '草坪围栏里一共有鸡和兔 10 只，大家一起数了数，地上共有 28 条腿。注意看清问题：这次问的是围栏里有几只「鸡」哦！',
    visual: {
      kind: 'chicken-rabbit',
      totalCount: 10,
      totalValue: 28,
      lowLabel: '鸡',
      highLabel: '兔',
      lowEmoji: '🐔',
      highEmoji: '🐰',
      lowValue: 2,
      highValue: 4,
      unitCountLabel: '只',
      unitValueLabel: '条腿',
      assumeMode: 'low',
      askTarget: 'low'
    },
    assistBtnLabel: '🐔 全部假设变成腿少的（全是鸡）',
    assistActiveLabel: '✓ 已变身全是鸡：共 20 条腿，少算 8 条腿 → 先求兔，再用总只数减兔得鸡',
    step1Prompt: '第 1 步：如果先假设 10 只全是鸡，用多出的 8 条腿除以 2 算出来的是谁的只数？',
    step1Options: [
      {
        id: 'a',
        label: '直接算出来就是鸡的只数，不用再减了',
        isCorrect: false,
        feedback: '小心这个经典大坑！假设全是「鸡」时，我们把多出来的腿拿去把鸡换成「兔」，所以先算出来的是兔哦！'
      },
      {
        id: 'b',
        label: '先算出来的是兔的只数，再用总只数 10 减去兔的只数才是鸡',
        isCorrect: true,
        feedback: '记住口诀「假设谁，先算出另一种」！先算出兔，再用总头数 10 减掉兔，就能稳稳拿到鸡的只数！'
      },
      {
        id: 'c',
        label: '用 28 减去 20 得到的 8 就是鸡的只数',
        isCorrect: false,
        feedback: '8 是多出来的「腿数差」，还没有除以每只相差的 2 条腿呢！'
      }
    ],
    step2Label: '第 2 步：围栏里一共有鸡',
    step2Unit: '只',
    step2Placeholder: '输入鸡的只数',
    answerValue: 6,
    answerText: '6',
    verifiedFormula: '兔 = (28 - 10 × 2) ÷ 2 = 4（只），鸡 = 10 - 4 = 6（只）',
    stars: 3,
    step1ErrorTag: '假设全是鸡误把兔的只数当成鸡',
    step2ErrorTag: '鸡兔同笼求鸡未用总头数减兔',
    hint: '假设全部是鸡后，先用多出的腿数除以两只脚差算出兔的数量，再用总头数减去兔的数量。',
    breakdownSteps: [
      '假设 10 只全是鸡：共有 10 × 2 = 20（条）腿，比实际少 28 − 20 = 8（条）。',
      '每换 1 只兔多 2 条腿，所以兔有 8 ÷ 2 = 4（只）；最后别忘求鸡：10 − 4 = 6（只）。'
    ]
  },
  {
    id: 'think-cr-3',
    category: 'chicken-rabbit',
    categoryLabel: '四下·鸡兔同笼假设法',
    unitLabel: '四下·数学广角·三轮车与自行车',
    title: '校园车棚数车轮：三轮车有几辆？',
    cardPreview: '共 12 辆车 · 共 29 个轮子 · 2 轮 vs 3 轮',
    story:
      '校园车棚里停着自行车（每辆 2 个轮子）和三轮车（每辆 3 个轮子）一共 12 辆，保安叔叔数出地面上共有 29 个轮子。车棚里停了几辆三轮车？',
    visual: {
      kind: 'chicken-rabbit',
      totalCount: 12,
      totalValue: 29,
      lowLabel: '自行车',
      highLabel: '三轮车',
      lowEmoji: '🚲',
      highEmoji: '🛺',
      lowValue: 2,
      highValue: 3,
      unitCountLabel: '辆',
      unitValueLabel: '个轮子',
      assumeMode: 'low',
      askTarget: 'high'
    },
    assistBtnLabel: '🚲 全部假设变成轮子少的（全是自行车）',
    assistActiveLabel: '✓ 已变身全是自行车：共 24 个轮子，每换 1 辆三轮车多 1 个轮子',
    step1Prompt: '第 1 步：把 12 辆车全部假设成 2 轮自行车，为什么这次算三轮车特别快？',
    step1Options: [
      {
        id: 'a',
        label: '因为每换 1 辆三轮车多 2 个轮子，需要把轮子差除以 2',
        isCorrect: false,
        feedback: '自行车是 2 个轮子，三轮车是 3 个轮子，两者之间只相差 3 − 2 = 1 个轮子，不是差 2 个哦！'
      },
      {
        id: 'b',
        label: '因为轮子总数 29 减去总辆数 12 就直接等于三轮车辆数',
        isCorrect: false,
        feedback: '每辆自行车有 2 个轮子，12 辆自行车共有 12 × 2 = 24 个轮子，要先用 29 减去 24 哦！'
      },
      {
        id: 'c',
        label: '因为三轮车比自行车只多 1 个轮子，多出来的轮子差除以 1 就是三轮车辆数',
        isCorrect: true,
        feedback: '一眼看透本质！每多 1 个轮子就对应 1 辆三轮车。快算出 29 比 24 多了几个轮子吧！'
      }
    ],
    step2Label: '第 2 步：车棚里有三轮车',
    step2Unit: '辆',
    step2Placeholder: '输入三轮车辆数',
    answerValue: 5,
    answerText: '5',
    verifiedFormula: '三轮车 = (29 - 12 × 2) ÷ (3 - 2) = 5（辆）',
    stars: 3,
    step1ErrorTag: '自行车与三轮车轮子差错算为2',
    step2ErrorTag: '车轮假设法计算失误',
    hint: '先算出十二辆全按自行车计有多少个轮子，再用总轮数减去它，除以两种车单个轮数之差。',
    breakdownSteps: [
      '把自行车看作「2 脚鸡」、三轮车看作「3 脚兔」：假设 12 辆全是自行车，共有 12 × 2 = 24（个）轮子。',
      '实际多出 29 − 24 = 5（个）轮子；每换 1 辆三轮车多 3 − 2 = 1 个轮子，因此三轮车有 5 ÷ 1 = 5（辆）。'
    ]
  },
  {
    id: 'think-cr-4',
    category: 'chicken-rabbit',
    categoryLabel: '四下·鸡兔同笼假设法',
    unitLabel: '四下·数学广角·大小船租船载人',
    title: '春游湖上租大小船：正好坐满不空座',
    cardPreview: '44 名同学 · 租 9 条船 · 大船 6 人 / 小船 4 人',
    story:
      '四年级 44 名同学去划船，一共租了 9 条船，每条船都正好坐满。大船每条坐 6 人，小船每条坐 4 人。他们一共租了几条大船？',
    visual: {
      kind: 'chicken-rabbit',
      totalCount: 9,
      totalValue: 44,
      lowLabel: '小船',
      highLabel: '大船',
      lowEmoji: '🛶',
      highEmoji: '⛵',
      lowValue: 4,
      highValue: 6,
      unitCountLabel: '条',
      unitValueLabel: '人',
      assumeMode: 'low',
      askTarget: 'high'
    },
    assistBtnLabel: '🛶 全部假设变成载人少的（全租小船）',
    assistActiveLabel: '✓ 已变身全租小船：能坐 36 人，还有 8 人没座位！每换 1 条大船多坐 2 人',
    step1Prompt: '第 1 步：把 9 条船全部假设成小船（每条 4 人），怎么算出租了几条大船？',
    step1Options: [
      {
        id: 'a',
        label: '全租小船能坐 36 人，多出的 8 人除以每条大船比小船多坐的 2 人',
        isCorrect: true,
        feedback: '模型迁移满级！船的条数 = 总头数，人数 = 总脚数。把 8 人安顿进换来的大船，马上算出几条大船吧！'
      },
      {
        id: 'b',
        label: '全租小船能坐 36 人，多出的 8 人直接除以大船载客数 6',
        isCorrect: false,
        feedback: '换船时原本小船上已经坐了 4 人，换成大船后只能额外再多坐 6 − 4 = 2 人，要除以 2 哦！'
      },
      {
        id: 'c',
        label: '直接用 44 除以大船和小船人数之和 10',
        isCorrect: false,
        feedback: '大船和小船的条数不一定一样多，不能简单打包除以 10，用假设法最稳妥！'
      }
    ],
    step2Label: '第 2 步：他们一共租了大船',
    step2Unit: '条',
    step2Placeholder: '输入大船条数',
    answerValue: 4,
    answerText: '4',
    verifiedFormula: '大船 = (44 - 9 × 4) ÷ (6 - 4) = 8 ÷ 2 = 4（条）',
    stars: 3,
    step1ErrorTag: '租船问题误除以单船载客量而非载客差',
    step2ErrorTag: '租船假设法求大船计算失误',
    hint: '先算九条船全按小船坐下的人数，再用总人数减去它，最后除以大船比小船多坐的人数差。',
    breakdownSteps: [
      '假设 9 条全是小船：只能坐 9 × 4 = 36（人），还剩下 44 − 36 = 8（人）没有座位。',
      '每把 1 条小船换成 1 条大船，可以多坐 6 − 4 = 2（人），所以需要换 8 ÷ 2 = 4（条）大船，小船有 5 条。'
    ]
  },
  {
    id: 'think-cr-5',
    category: 'chicken-rabbit',
    categoryLabel: '四下·鸡兔同笼假设法',
    unitLabel: '四下·数学广角·答对加分答错倒扣分',
    title: '抢答赛防坑王：答对加分、答错倒扣分！',
    cardPreview: '共 10 题 · 对 +8 分 · 错 −2 分 · 得 60 分',
    story:
      '数学知识抢答赛一共 10 道题，答对 1 题得 8 分，答错 1 题不但不得分，还要倒扣 2 分。乐乐答完 10 题最终得了 60 分，乐乐答错了多少道题？',
    visual: {
      kind: 'chicken-rabbit',
      totalCount: 10,
      totalValue: 60,
      lowLabel: '答错',
      highLabel: '答对',
      lowEmoji: '❌',
      highEmoji: '✅',
      lowValue: -2,
      highValue: 8,
      unitCountLabel: '道',
      unitValueLabel: '分',
      assumeMode: 'high',
      askTarget: 'low'
    },
    assistBtnLabel: '✅ 全部假设变成答对满分（10 题全对）',
    assistActiveLabel: '✓ 假设全对得 80 分，实际少 20 分！注意：错 1 题比对 1 题共差 8 + 2 = 10 分',
    step1Prompt: '第 1 步：超级易错点！如果把 1 道「答对」换成「答错」，总分一共会减少多少分？',
    step1Options: [
      {
        id: 'a',
        label: '减少 8 − 2 = 6 分，因为只要把加分和扣分相减就行',
        isCorrect: false,
        feedback: '中招啦！如果本来能拿 +8 分，答错后不但 8 分飞走了，还要从口袋里再掏出 2 分倒扣，损失可比 8 分还多呢！'
      },
      {
        id: 'b',
        label: '减少 8 + 2 = 10 分，因为既没拿到 8 分，又被倒扣了 2 分',
        isCorrect: true,
        feedback: '绝杀防坑王！一正一负相差「相加」：8 + 2 = 10 分！用总分差 20 除以 10，立马算出答错几道题！'
      },
      {
        id: 'c',
        label: '只减少 2 分，因为规则说答错一题扣 2 分',
        isCorrect: false,
        feedback: '别忘了我们在假设「全对」时，已经提前给这题加上 8 分啦！从 +8 分变成 −2 分，一共掉了 10 分哦！'
      }
    ],
    step2Label: '第 2 步：乐乐一共答错了',
    step2Unit: '道',
    step2Placeholder: '输入答错题数',
    answerValue: 2,
    answerText: '2',
    verifiedFormula: '答错 = (10 × 8 - 60) ÷ (8 + 2) = 20 ÷ 10 = 2（道）',
    stars: 4,
    step1ErrorTag: '答对加分答错扣分差值错按相减算',
    step2ErrorTag: '倒扣分鸡兔变式计算失误',
    hint: '先算出十道全对的满分，再算出比实际得分多出的总分差，最后除以答对加分与答错扣分相加的总分差。',
    breakdownSteps: [
      '假设 10 题全答对，应得 10 × 8 = 80（分），比实际 60 分多算了 80 − 60 = 20（分）。',
      '关键避坑：每把 1 道答对换成答错，8 分没拿到还倒扣 2 分，一共相差 8 + 2 = 10（分），所以答错 20 ÷ 10 = 2（道）。'
    ]
  },
  {
    id: 'think-cr-6',
    category: 'chicken-rabbit',
    categoryLabel: '四下·鸡兔同笼假设法',
    unitLabel: '四下·数学广角·邮票面值经典题',
    title: '集邮册里的秘密：2 角与 5 角邮票',
    cardPreview: '共 11 枚邮票 · 总面值 43 角 · 求 5 角枚数',
    story:
      '小羊驼收集了 2 角和 5 角两种纪念邮票一共 11 枚，算下来总面值正好是 43 角。请你用假设法找出其中 5 角邮票有几枚！',
    visual: {
      kind: 'chicken-rabbit',
      totalCount: 11,
      totalValue: 43,
      lowLabel: '2角邮票',
      highLabel: '5角邮票',
      lowEmoji: '📩',
      highEmoji: '📮',
      lowValue: 2,
      highValue: 5,
      unitCountLabel: '枚',
      unitValueLabel: '角',
      assumeMode: 'low',
      askTarget: 'high'
    },
    assistBtnLabel: '📩 全部假设变成面值小的（全是 2 角）',
    assistActiveLabel: '✓ 已变身全是 2 角：共 22 角，差 21 角！每换 1 枚 5 角邮票多 3 角',
    step1Prompt: '第 1 步：把 11 枚邮票全当成 2 角（共 22 角），比实际少 21 角，下一步怎么算 5 角邮票？',
    step1Options: [
      {
        id: 'a',
        label: '用面值差 21 除以 5 角，直接算出 5 角邮票枚数',
        isCorrect: false,
        feedback: '每把 1 枚 2 角换成 5 角，面值并不是增加 5 角，而是只增加 5 − 2 = 3 角哦！'
      },
      {
        id: 'b',
        label: '用总面值 43 减去 22 后，还要再用总枚数 11 减一次',
        isCorrect: false,
        feedback: '假设全是 2 角时，用差值除以单枚面值差直接得到的正是另一种（5 角邮票），不用再减总枚数哦！'
      },
      {
        id: 'c',
        label: '每把 1 枚 2 角换成 5 角多出 3 角，用 21 除以 3 直接得出 5 角邮票枚数',
        isCorrect: true,
        feedback: '融会贯通！面值问题就是穿上新衣服的鸡兔同笼。算出 21 除以 3 的结果吧！'
      }
    ],
    step2Label: '第 2 步：其中 5 角邮票有',
    step2Unit: '枚',
    step2Placeholder: '输入 5 角邮票枚数',
    answerValue: 7,
    answerText: '7',
    verifiedFormula: '5角邮票 = (43 - 11 × 2) ÷ (5 - 2) = 21 ÷ 3 = 7（枚）',
    stars: 3,
    step1ErrorTag: '邮票面值问题误除以大面值而非面值差',
    step2ErrorTag: '邮票面值假设法计算失误',
    hint: '先算十一枚全按两角算有多少角，再用总面值减去它，最后除以两类邮票的单枚面值差。',
    breakdownSteps: [
      '假设 11 枚全是 2 角邮票，总面值是 11 × 2 = 22（角），比实际的 43 角少了 43 − 22 = 21（角）。',
      '每把 1 枚 2 角换成 5 角，面值增加 5 − 2 = 3（角），所以 5 角邮票有 21 ÷ 3 = 7（枚），2 角邮票有 4 枚。'
    ]
  },

  // ==================== 二、平均数移多补少 & 复式条形图（5 关，四下 U8） ====================
  {
    id: 'think-avg-1',
    category: 'average-bar',
    categoryLabel: '四下·平均数与复式条形图',
    unitLabel: '四下·平均数·移多补少拉平求平均',
    title: '环保小队集水瓶：移多补少一键拉平',
    cardPreview: '4 人收集 14、12、11、15 个 · 求平均数',
    story:
      '环保小队 4 位同学周日收集矿泉水瓶：乐乐 14 个、天天 12 个、朵朵 11 个、米米 15 个。通过「移多补少」让四人一样多，平均每人收集了多少个？',
    visual: {
      kind: 'average-single',
      mode: 'find-avg',
      items: [
        { label: '乐乐', value: 14 },
        { label: '天天', value: 12 },
        { label: '朵朵', value: 11 },
        { label: '米米', value: 15 }
      ],
      knownAvg: null,
      unitLabel: '个',
      barTone: 'mint'
    },
    assistBtnLabel: '✨ 演示移多补少拉平',
    assistActiveLabel: '✓ 已高亮高出平齐线的“溢出块”：把高柱多出的格移到矮柱空缺处就齐平啦',
    step1Prompt: '第 1 步：关于这 4 位同学收集瓶子的「平均数」，下面哪个理解完全正确？',
    step1Options: [
      {
        id: 'a',
        label: '平均数就是把 4 人收集的瓶子全部加起来得到的总和 52',
        isCorrect: false,
        feedback: '52 是 4 个人的「总个数」哦！平均数是把总数公平地平分给 4 个人，每人能分到的个数。'
      },
      {
        id: 'b',
        label: '平均数一定在最少 11 和最多 15 之间，等于总数 52 除以 4 人',
        isCorrect: true,
        feedback: '太精准啦！移多补少不改变总数，既可以通过柱子搬块拉平，也可以用「总数量 ÷ 总份数」稳稳算出来！'
      },
      {
        id: 'c',
        label: '平均数一定是 4 人中某一位同学实际收集的个数',
        isCorrect: false,
        feedback: '平均数是虚拟拉平后的代表值，不一定正好等于某位同学原本收集的数量哦！'
      }
    ],
    step2Label: '第 2 步：平均每人收集矿泉水瓶',
    step2Unit: '个',
    step2Placeholder: '输入平均个数',
    answerValue: 13,
    answerText: '13',
    verifiedFormula: '平均数 = (14 + 12 + 11 + 15) ÷ 4 = 52 ÷ 4 = 13（个）',
    stars: 2,
    step1ErrorTag: '平均数概念与总数混淆',
    step2ErrorTag: '求平均数忘记除以总人数或加法失误',
    hint: '把四位同学的瓶子数量全部加起来求总和，再平均分成四份；或者看多出的高柱刚好能把矮柱补平到哪一格。',
    breakdownSteps: [
      '「先合再分」法：4 人总数 = 14 + 12 + 11 + 15 = 52（个），平均每人 = 52 ÷ 4 = 13（个）。',
      '「移多补少」法：乐乐给天天 1 个（都变 13），米米给朵朵 2 个（也都变 13），四人正好齐平！'
    ]
  },
  {
    id: 'think-avg-2',
    category: 'average-bar',
    categoryLabel: '四下·平均数与复式条形图',
    unitLabel: '四下·平均数·已知平均数反求缺项',
    title: '神秘的第四位队员：已知平均反推成绩',
    cardPreview: '4 人平均 90 下 · 前三人 88 / 92 / 85 · 求第 4 人',
    story:
      '跳绳小组共有 4 名队员，裁判宣布他们 4 人的平均成绩正好是 90 下。已知前三位队员分别跳了 88 下、92 下、85 下，第 4 位队员跳了多少下？',
    visual: {
      kind: 'average-single',
      mode: 'find-missing',
      items: [
        { label: '1号', value: 88 },
        { label: '2号', value: 92 },
        { label: '3号', value: 85 },
        { label: '4号', value: null }
      ],
      knownAvg: 90,
      unitLabel: '下',
      barTone: 'sky'
    },
    assistBtnLabel: '✨ 演示移多补少拉平（看与 90 线的盈亏）',
    assistActiveLabel: '✓ 1号少 2、2号多 2 刚好抵消，3号还缺 5 下，全靠 4 号高出 90 线来补齐！',
    step1Prompt: '第 1 步：已知 4 人平均成绩是 90 下，怎么准确反推出第 4 位队员的成绩？',
    step1Options: [
      {
        id: 'a',
        label: '先用 90 × 4 算出 4 人总成绩，再减去前三位队员的总和',
        isCorrect: true,
        feedback: '逆推思路无敌！也可以用移多补少检查：前三人一共比 90 线欠了 5 下，所以 4 号必须比 90 多出 5 下！'
      },
      {
        id: 'b',
        label: '直接把 88、92、85 加起来除以 3，就是第 4 位队员的成绩',
        isCorrect: false,
        feedback: '前三人除以 3 算的是前三个人的平均数，还没用到题目给的「4 人平均 90 下」这个关键条件呢！'
      },
      {
        id: 'c',
        label: '用 90 × 3 算出总数，再减去前三位队员的总和',
        isCorrect: false,
        feedback: '一共有 4 位队员参加计算平均数，求总成绩一定要用平均数乘以总人数 4，不是乘 3 哦！'
      }
    ],
    step2Label: '第 2 步：第 4 位队员跳了',
    step2Unit: '下',
    step2Placeholder: '输入第 4 人成绩',
    answerValue: 95,
    answerText: '95',
    verifiedFormula: '第 4 人 = 90 × 4 - (88 + 92 + 85) = 360 - 265 = 95（下）',
    stars: 3,
    step1ErrorTag: '已知平均数反求缺项乘错人数或漏算总数',
    step2ErrorTag: '反求最后一人成绩减法失误',
    hint: '用四人平均成绩乘以总人数算出四人总和，再减去前三位已经跳完的总和；也能看前三人总共欠平均线几下。',
    breakdownSteps: [
      '「总数反推」法：4 人总成绩 = 90 × 4 = 360（下）；前 3 人共跳 88 + 92 + 85 = 265（下）；第 4 人 = 360 − 265 = 95（下）。',
      '「移多补少」秒算：88 少 2 与 92 多 2 抵消，85 比 90 少 5，因此第 4 人必须多 5，即 90 + 5 = 95（下）。'
    ]
  },
  {
    id: 'think-avg-3',
    category: 'average-bar',
    categoryLabel: '四下·平均数与复式条形图',
    unitLabel: '四下·平均数·人数不等比平均不比总数',
    title: '人数不等怎么比公平？甲乙两队踢毽子',
    cardPreview: '甲队 4 人共 72 个 vs 乙队 3 人共 60 个',
    story:
      '踢毽子友谊赛：甲队派出 4 人，分别踢了 19、15、16、22 个（共 72 个）；乙队只派出 3 人，分别踢了 21、18、21 个（共 60 个）。哪队整体水平更高？获胜队平均每人踢了多少个？',
    visual: {
      kind: 'average-compare',
      groupAName: '甲队（4人）',
      groupAValues: [19, 15, 16, 22],
      groupBName: '乙队（3人）',
      groupBValues: [21, 18, 21],
      unitLabel: '个'
    },
    assistBtnLabel: '✨ 演示移多补少拉平两队柱状图',
    assistActiveLabel: '✓ 已拉平两队水平虚线：人数不同必须比各自平均线高度，看哪条线更高！',
    step1Prompt: '第 1 步：甲队总数 72 个比乙队 60 个多，为什么不能直接判甲队赢？',
    step1Options: [
      {
        id: 'a',
        label: '应该比谁的最高个人成绩大，甲队有 22 个所以甲队赢',
        isCorrect: false,
        feedback: '团体赛评价的是「整队水平」，单看一个人最高分不能代表全队表现哦！'
      },
      {
        id: 'b',
        label: '甲队比乙队多踢了 12 个，总数高就说明甲队一定赢',
        isCorrect: false,
        feedback: '甲队有 4 个人而乙队只有 3 个人！人多的一队总数天然容易高，这样比对乙队不公平哦！'
      },
      {
        id: 'c',
        label: '两队人数不相等，必须分别算出每队的平均每人个数，谁的平均数高谁赢',
        isCorrect: true,
        feedback: '超级公平的统计思维！分别算出甲队 72 ÷ 4 和乙队 60 ÷ 3，把获胜队更高的那个平均数填进来吧！'
      }
    ],
    step2Label: '第 2 步：获胜队平均每人踢了',
    step2Unit: '个',
    step2Placeholder: '输入获胜队平均数',
    answerValue: 20,
    answerText: '20',
    verifiedFormula: '甲队 72 ÷ 4 = 18，乙队 60 ÷ 3 = 20 → 乙队胜（20 个）',
    stars: 3,
    step1ErrorTag: '人数不等两组比较误比总数或单人最高分',
    step2ErrorTag: '两组平均数计算或取高值失误',
    hint: '分别用甲队总数除以甲队人数、乙队总数除以乙队人数，比较两个结果，填出较高的那个。',
    breakdownSteps: [
      '当两组人数不相等时，比总数不公平，必须用「平均数」反映整体水平。',
      '甲队平均 = 72 ÷ 4 = 18（个），乙队平均 = 60 ÷ 3 = 20（个），20 > 18，所以乙队获胜！'
    ]
  },
  {
    id: 'think-avg-4',
    category: 'average-bar',
    categoryLabel: '四下·平均数与复式条形图',
    unitLabel: '四下·复式条形统计图·读取与求净差',
    title: '读懂复式条形图：社团男女生人数大比拼',
    cardPreview: '绘画 / 合唱 / 编程 3 社团 · 女生比男生多几人',
    story:
      '四（1）班课外社团复式条形统计图画出了 3 个社团的人数：绘画社（男 12、女 18），合唱社（男 10、女 19），编程社（男 21、女 14）。这三个社团合起来，女生比男生多几人？',
    visual: {
      kind: 'grouped-bar',
      seriesALabel: '男生',
      seriesBLabel: '女生',
      groups: [
        { label: '绘画社', valueA: 12, valueB: 18 },
        { label: '合唱社', valueA: 10, valueB: 19 },
        { label: '编程社', valueA: 21, valueB: 14 }
      ],
      unitLabel: '人'
    },
    assistBtnLabel: '✨ 演示复式柱高对比与每组差值',
    assistActiveLabel: '✓ 注意看清图例方向：绘画女多 6、合唱女多 9，但编程社是男多 7 人哦！',
    step1Prompt: '第 1 步：要算三个社团合起来「女生比男生多几人」，下面哪种算法绝对不会掉进符号坑？',
    step1Options: [
      {
        id: 'a',
        label: '算出每个社团高柱减矮柱的差（6、9、7），然后把这三个差全部加起来',
        isCorrect: false,
        feedback: '大坑预警！绘画社和合唱社是女生多，但编程社是「男生」比女生多 7 人，不能把 7 也当成女生多而加进去哦！'
      },
      {
        id: 'b',
        label: '先分别算出女生总人数和男生总人数，再用女生总人数减去男生总人数',
        isCorrect: true,
        feedback: '最稳妥零失误！也可以逐项带方向相抵：女生多的 6 + 9，减去男生反超的 7！快来算出结果吧！'
      },
      {
        id: 'c',
        label: '只看柱子最高的那一个社团，用它里面女生减去男生就行',
        isCorrect: false,
        feedback: '题目问的是「三个社团合起来」的总差值，三个社团的数据都要用上哦！'
      }
    ],
    step2Label: '第 2 步：三个社团女生一共比男生多',
    step2Unit: '人',
    step2Placeholder: '输入多出的人数',
    answerValue: 8,
    answerText: '8',
    verifiedFormula: '女生 (18+19+14=51) - 男生 (12+10+21=43) = 8（人）',
    stars: 3,
    step1ErrorTag: '复式条形图逐项求差忽略方向正负',
    step2ErrorTag: '复式条形图汇总求差计算失误',
    hint: '先把三个社团的女生人数加起来，再把三个社团的男生人数加起来，最后用女生总数减去男生总数。',
    breakdownSteps: [
      '先看清复式条形图的图例颜色：女生总数 = 18 + 19 + 14 = 51（人），男生总数 = 12 + 10 + 21 = 43（人）。',
      '女生比男生多：51 − 43 = 8（人）；用逐项净差验算：6 + 9 − 7 = 8（人），完全一致！'
    ]
  },
  {
    id: 'think-avg-5',
    category: 'average-bar',
    categoryLabel: '四下·平均数与复式条形图',
    unitLabel: '四下·平均数·多日阅读达标补齐',
    title: '5 天阅读打卡冲刺：最后一天要读多少页？',
    cardPreview: '目标 5 天平均 24 页 · 前 4 天 22/25/20/23',
    story:
      '小羊驼参加了 5 天阅读挑战，目标是「平均每天读 24 页」。前 4 天他分别读了 22 页、25 页、20 页、23 页。为了正好达到目标，第 5 天他至少要读多少页？',
    visual: {
      kind: 'average-single',
      mode: 'target-fill',
      items: [
        { label: '第1天', value: 22 },
        { label: '第2天', value: 25 },
        { label: '第3天', value: 20 },
        { label: '第4天', value: 23 },
        { label: '第5天', value: null }
      ],
      knownAvg: 24,
      unitLabel: '页',
      barTone: 'amber'
    },
    assistBtnLabel: '✨ 演示移多补少拉平（看前 4 天总缺口）',
    assistActiveLabel: '✓ 第 2 天多 1 页，但第 1、3、4 天共欠 7 页，净缺 6 页要靠第 5 天补平！',
    step1Prompt: '第 1 步：要让 5 天平均每天正好读 24 页，第 5 天要读的页数应该怎么算？',
    step1Options: [
      {
        id: 'a',
        label: '先算 5 天目标总页数 24 × 5 = 120 页，再减去前 4 天已经读完的 90 页',
        isCorrect: true,
        feedback: '思路亮堂！还可以用移多补少口算验算：前 4 天一共净欠目标线 6 页，所以第 5 天要读 24 再加 6！'
      },
      {
        id: 'b',
        label: '前 4 天已经读了 4 天，第 5 天只要刚好读满目标 24 页就能达标',
        isCorrect: false,
        feedback: '看看前 4 天的柱子：大多数都在 24 页虚线下面，欠下的页数如果不补上，5 天平均就不到 24 页哦！'
      },
      {
        id: 'c',
        label: '把前 4 天的页数相加得到 90 页，再除以 4 就行',
        isCorrect: false,
        feedback: '90 除以 4 是前 4 天已经读的平均数，还没算第 5 天需要补多少页才能拉升到 24 页呢！'
      }
    ],
    step2Label: '第 2 步：第 5 天至少要读',
    step2Unit: '页',
    step2Placeholder: '输入第 5 天页数',
    answerValue: 30,
    answerText: '30',
    verifiedFormula: '第 5 天 = 24 × 5 - (22 + 25 + 20 + 23) = 120 - 90 = 30（页）',
    stars: 3,
    step1ErrorTag: '平均数补齐达标忽略前期欠账缺口',
    step2ErrorTag: '阅读达标补齐总页数减法失误',
    hint: '先用五天目标平均数乘天数得到目标总页数，再减去前四天已经读完的总页数。',
    breakdownSteps: [
      '5 天达标总页数 = 24 × 5 = 120（页）；前 4 天已读 = 22 + 25 + 20 + 23 = 90（页）。',
      '第 5 天至少要读 = 120 − 90 = 30（页）；验算：前 4 天净欠 6 页，24 + 6 = 30（页）。'
    ]
  },

  // ==================== 三、烙饼与沏茶统筹优化（4 关，四上 U8） ====================
  {
    id: 'think-opt-1',
    category: 'optimize-plan',
    categoryLabel: '四上·烙饼沏茶统筹优化',
    unitLabel: '四上·数学广角优化·沏茶并行统筹',
    title: '招待客人的艺术：沏茶最短要几分钟？',
    cardPreview: '洗壶 1 · 接水 1 · 烧水 8 · 洗杯 2 · 找茶 1 · 沏茶 1',
    story:
      '客人来访，小羊驼想尽快沏好茶。已知：洗水壶 1 分钟，接水 1 分钟，烧水 8 分钟，洗茶杯 2 分钟，找茶叶 1 分钟，沏茶 1 分钟。合理统筹同时做事，最少需要几分钟？',
    visual: {
      kind: 'tea-gantt',
      serialBefore: [
        { name: '洗水壶', mins: 1 },
        { name: '接水', mins: 1 }
      ],
      mainStep: { name: '烧水', mins: 8 },
      parallelSteps: [
        { name: '洗茶杯', mins: 2 },
        { name: '找茶叶', mins: 1 }
      ],
      serialAfter: [{ name: '沏茶', mins: 1 }]
    },
    assistBtnLabel: '⏱️ 展开并行统筹时间轴',
    assistActiveLabel: '✓ 已重叠并轨！烧水 8 分钟期间，顺手完成洗茶杯(2分)与找茶叶(1分)，零额外耗时',
    step1Prompt: '第 1 步：观察工序流程图，哪些事情可以趁着「烧水 8 分钟」同时完成来省时间？',
    step1Options: [
      {
        id: 'a',
        label: '洗水壶、接水和烧水可以全部同时开始，省下 2 分钟',
        isCorrect: false,
        feedback: '先后逻辑要遵守生活常识哦：水壶还没洗、水还没接进壶里，可不能直接空锅烧水呀！'
      },
      {
        id: 'b',
        label: '烧水时可以同时沏茶，因为只要有茶叶就能先泡上',
        isCorrect: false,
        feedback: '必须等水彻底烧开后才能冲泡沏茶，所以「沏茶」一定要排在「烧水」后面！'
      },
      {
        id: 'c',
        label: '烧水 8 分钟期间可以同时洗茶杯(2分)和找茶叶(1分)，只算主线 4 步的时间',
        isCorrect: true,
        feedback: '统筹大师上线！洗茶杯和找茶叶加起来才 3 分钟，完全躲进 8 分钟烧水里！快把主线 4 步时间加起来吧！'
      }
    ],
    step2Label: '第 2 步：统筹后沏茶最少需要',
    step2Unit: '分钟',
    step2Placeholder: '输入最短分钟数',
    answerValue: 11,
    answerText: '11',
    verifiedFormula: '洗水壶 1 + 接水 1 + 烧水 8（同步洗杯找茶） + 沏茶 1 = 11（分钟）',
    stars: 2,
    step1ErrorTag: '沏茶工序先后顺序与可并行任务识别错误',
    step2ErrorTag: '沏茶统筹时间误累加并行步骤或漏算沏茶',
    hint: '把必须依次进行的洗水壶、接水、烧水和沏茶四段主线用时相加，并行任务不重复计入。',
    breakdownSteps: [
      '必须按顺序走的主线：洗水壶（1 分）→ 接水（1 分）→ 烧水（8 分）→ 沏茶（1 分）。',
      '烧水 8 分钟期间同步洗茶杯（2 分）和找茶叶（1 分），3 ≤ 8 不额外占时间，总计 1 + 1 + 8 + 1 = 11（分钟）。'
    ]
  },
  {
    id: 'think-opt-2',
    category: 'optimize-plan',
    categoryLabel: '四上·烙饼沏茶统筹优化',
    unitLabel: '四上·数学广角优化·3张饼轮流交替烙',
    title: '经典 3 张饼难题：绝不让平底锅空一半！',
    cardPreview: '每次最多烙 2 张 · 单面 3 分钟 · 烙 3 张饼',
    story:
      '一口平底锅每次最多同时烙 2 张饼，两面都要烙，每面需要 3 分钟。妈妈要烙 3 张香酥饼，怎样轮流交替放进锅里最省时间？最少需要几分钟？',
    visual: {
      kind: 'pancake-gantt',
      pancakeCount: 3,
      timePerSide: 3,
      naiveRounds: [
        ['1号正', '2号正'],
        ['1号反', '2号反'],
        ['3号正', null],
        ['3号反', null]
      ],
      optimalRounds: [
        ['1号正', '2号正'],
        ['1号反', '3号正'],
        ['2号反', '3号反']
      ]
    },
    assistBtnLabel: '⏱️ 展开并行统筹时间轴（满锅交替法）',
    assistActiveLabel: '✓ 已满锅交替！3 次每次锅里都放满 2 张，消灭空锅浪费！',
    step1Prompt: '第 1 步：为什么普通做法烙 3 张饼需要 4 次，而「轮流交替法」只需要 3 次？',
    step1Options: [
      {
        id: 'a',
        label: '因为交替法把第 3 张饼只烙了一面就端上桌',
        isCorrect: false,
        feedback: '哈哈，只烙一面饼还没熟呢！交替法里 3 张饼的正反两面全都踏踏实实烙满 3 分钟啦。'
      },
      {
        id: 'b',
        label: '因为交替法让每一次锅里都放满 2 张饼不空位，6 个面只需烙 3 次',
        isCorrect: true,
        feedback: '黄金铁律记牢了！「锅里不空位，时间最节省」！每次 3 分钟、一共烙 3 次，快算出最少几分钟吧！'
      },
      {
        id: 'c',
        label: '因为把 3 张饼叠在一起，平底锅一次就能烙 3 张',
        isCorrect: false,
        feedback: '平底锅每次最多只能同时放 2 张饼哦，靠的是第 2 次「把 2 号先拿出来，让 3 号进来补位」！'
      }
    ],
    step2Label: '第 2 步：烙熟 3 张饼最少需要',
    step2Unit: '分钟',
    step2Placeholder: '输入最短分钟数',
    answerValue: 9,
    answerText: '9',
    verifiedFormula: '3 张饼共 6 个面，每次烙 2 面共 3 次：3 × 3 = 9（分钟）',
    stars: 3,
    step1ErrorTag: '3张饼未理解满锅轮流交替原理',
    step2ErrorTag: '3张饼误按2+1拆算成4次12分钟',
    hint: '每张饼有两面，三张饼共有六个面，每次锅里满放两面只需要烙三次，再用次数乘以单面用时。',
    breakdownSteps: [
      '3 张饼交替法：第 1 次「1正 + 2正」，第 2 次「1反 + 3正」（1号出锅），第 3 次「2反 + 3反」（全熟）。',
      '每次锅里都满放 2 张饼，共烙 3 次，每次 3 分钟，最短时间 = 3 × 3 = 9（分钟），比普通 12 分钟省了 3 分钟！'
    ]
  },
  {
    id: 'think-opt-3',
    category: 'optimize-plan',
    categoryLabel: '四上·烙饼沏茶统筹优化',
    unitLabel: '四上·数学广角优化·5张饼通用拆分公式',
    title: '烙饼大师进阶：5 张饼的通用最省时方案',
    cardPreview: '每次最多烙 2 张 · 单面 2 分钟 · 烙 5 张饼',
    story:
      '早餐店平底锅每次最多同时烙 2 张葱油饼，两面都要烙，每面需要 2 分钟。现在顾客点了 5 张饼，怎样组合最省时间？最少需要几分钟？',
    visual: {
      kind: 'pancake-gantt',
      pancakeCount: 5,
      timePerSide: 2,
      naiveRounds: [
        ['1号正', '2号正'],
        ['1号反', '2号反'],
        ['3号正', '4号正'],
        ['3号反', '4号反'],
        ['5号正', null],
        ['5号反', null]
      ],
      optimalRounds: [
        ['1号正', '2号正'],
        ['1号反', '2号反'],
        ['3号正', '4号正'],
        ['3号反', '5号正'],
        ['4号反', '5号反']
      ]
    },
    assistBtnLabel: '⏱️ 展开并行统筹时间轴（2 张 + 3 张交替）',
    assistActiveLabel: '✓ 已拆分：前 2 张烙 2 次 + 后 3 张交替烙 3 次，共 5 次满锅零浪费！',
    step1Prompt: '第 1 步：要烙 5 张饼（单数张），怎样拆分才能保证每一次锅里都不空位？',
    step1Options: [
      {
        id: 'a',
        label: '拆成「2 张一起烙（2 次）+ 剩下 3 张交替烙（3 次）」，一共只烙 5 次',
        isCorrect: true,
        feedback: '通解公式到手！凡是 ≥ 2 张饼，都能拆成若干个 2 张和最后 3 张，最少次数 = 饼的张数！快算总分钟数吧！'
      },
      {
        id: 'b',
        label: '拆成「2 张 + 2 张 + 单独 1 张」，一共烙 6 次最省时间',
        isCorrect: false,
        feedback: '最后单独烙 1 张会让锅空出一半位置 2 次！把最后 3 张合并起来用「3 张交替法」能少烙 1 次哦！'
      },
      {
        id: 'c',
        label: '每张饼正反两面各算一次，一共要按十次逐面烙完',
        isCorrect: false,
        feedback: '十个面确实都要烙，但平底锅每次可以同时烙 2 个面，最少次数是总面数的一半哦！'
      }
    ],
    step2Label: '第 2 步：烙熟 5 张饼最少需要',
    step2Unit: '分钟',
    step2Placeholder: '输入最短分钟数',
    answerValue: 10,
    answerText: '10',
    verifiedFormula: '5 张 = 2 张(2次) + 3 张交替(3次) = 5 次 × 2 分钟 = 10（分钟）',
    stars: 4,
    step1ErrorTag: '奇数张烙饼未拆分为2张加3张交替法',
    step2ErrorTag: '5张饼最短时间误算成6次或忘乘单面时长',
    hint: '把五张饼拆成先烙两张再把剩下三张交替烙，一共满锅烙五次，再用次数乘每面所需分钟数。',
    breakdownSteps: [
      '拆分策略：前 2 张同时烙正反需要 2 次；后 3 张轮流交替烙需要 3 次，全程无空锅，共 5 次。',
      '通用公式（张数 ≥ 2）：最短时间 = 饼的张数 × 每面时间 = 5 × 2 = 10（分钟）。'
    ]
  },
  {
    id: 'think-opt-4',
    category: 'optimize-plan',
    categoryLabel: '四上·烙饼沏茶统筹优化',
    unitLabel: '四上·数学广角优化·排队等候总时间最短',
    title: '饮水机排队秘籍：谁排第一总等待最少？',
    cardPreview: '3 人接水用时 2 分 / 5 分 / 3 分 · 求总等候最少',
    story:
      '饮水机只有 1 个水龙头，3 位同学排队接水：小甲需要 2 分钟，小乙需要 5 分钟，小丙需要 3 分钟。要使 3 人「等候时间的总和」（每人自己的接水时间 + 排队等待时间）最少，最短总和是多少分钟？',
    visual: {
      kind: 'queue-gantt',
      people: [
        { name: '小甲', mins: 2 },
        { name: '小乙', mins: 5 },
        { name: '小丙', mins: 3 }
      ]
    },
    assistBtnLabel: '⏱️ 展开并行统筹时间轴（短时间优先重排）',
    assistActiveLabel: '✓ 已重排：小甲(2分) → 小丙(3分) → 小乙(5分)，3人共同经历2分、2人经历3分、1人经历5分',
    step1Prompt: '第 1 步：为了让 3 个人的等候时间总和最少，应该按什么顺序排队？',
    step1Options: [
      {
        id: 'a',
        label: '把接水最慢的小乙（5 分）排在最前面，先解决大任务',
        isCorrect: false,
        feedback: '试试看：小乙排第一的话，后面小甲和小丙都要干等 5 分钟，这 5 分钟会被算进 3 个人的时间里，太吃亏啦！'
      },
      {
        id: 'b',
        label: '按原来顺序 2 → 5 → 3 排队，不管怎么排总时间都一样',
        isCorrect: false,
        feedback: '全部接完的总耗时都是 10 分钟，但「3 人等候时间的总和」和顺序大有关系！点一下重排时间轴对比看看！'
      },
      {
        id: 'c',
        label: '短时间优先：按 2 分 → 3 分 → 5 分排队，让最省时的排在最前面',
        isCorrect: true,
        feedback: '排队统筹核心法宝「短的排前面，长的放最后」！把三个人各自的时间（或加权和 2×3 + 3×2 + 5×1）算出来吧！'
      }
    ],
    step2Label: '第 2 步：三人等候时间总和最少是',
    step2Unit: '分钟',
    step2Placeholder: '输入最短总和',
    answerValue: 17,
    answerText: '17',
    verifiedFormula: '顺序 2→3→5：2×3 + 3×2 + 5×1 = 6 + 6 + 5 = 17（分钟）',
    stars: 4,
    step1ErrorTag: '排队优化未遵循短时间优先原则',
    step2ErrorTag: '排队等候总时间误算成单纯接水总和或未重排',
    hint: '按用时从短到长排好队后，第一人的时间会被三人共同经历，第二人的时间被两人经历，第三人仅自己经历，全部相加。',
    breakdownSteps: [
      '原则「用时短的排前面」：最优顺序为 小甲（2分）→ 小丙（3分）→ 小乙（5分）。',
      '逐人计算：小甲 2 分，小丙等 2 + 接 3 = 5 分，小乙等 5 + 接 5 = 10 分，总和 = 2 + 5 + 10 = 17（分钟）；等价于 2×3 + 3×2 + 5×1 = 17（分钟）。'
    ]
  }
] as const;

// ==================== 精准错答纠偏与判题引擎 ====================

function normalizeIntString(raw: string): string {
  return raw
    .trim()
    .replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0));
}

export function evaluateThinkingModelAnswer(
  level: ThinkingModelLevel,
  rawInput: string
): ThinkingAnswerCheck {
  const cleaned = normalizeIntString(rawInput);
  if (!cleaned) {
    return {
      ok: false,
      empty: true,
      userValue: null,
      feedback: '先用下方数字键盘点选你的答案，再点击验证哦！'
    };
  }

  if (!/^\d+$/.test(cleaned)) {
    return {
      ok: false,
      invalid: true,
      userValue: null,
      feedback: '请输入准确的整数答案哦。'
    };
  }

  const num = Number(cleaned);
  if (num === level.answerValue) {
    return {
      ok: true,
      userValue: num,
      feedback: `太棒了！${level.verifiedFormula}`
    };
  }

  // ---------- 1. 鸡兔同笼专项精准纠偏 ----------
  if (level.visual.kind === 'chicken-rabbit') {
    const truth = solveChickenRabbitTruth(level.visual);
    const otherCount =
      level.visual.askTarget === 'high' ? truth.lowCount : truth.highCount;
    const otherLabel =
      level.visual.askTarget === 'high' ? level.visual.lowLabel : level.visual.highLabel;
    const askLabel =
      level.visual.askTarget === 'high' ? level.visual.highLabel : level.visual.lowLabel;

    if (num === otherCount) {
      return {
        ok: false,
        userValue: num,
        feedback: `${num}${level.step2Unit}是「${otherLabel}」的数量哦！看清题目问的是「${askLabel}」，再核对一下是不是把两种对象算反啦！`
      };
    }

    if (num === truth.totalDiff) {
      return {
        ok: false,
        userValue: num,
        feedback: `${num} 是全部假设变身后相差的「总差值」，别忘了再除以每换 1 个相差的 ${truth.diffPerSwap}，才能得到${askLabel}的数量哦！`
      };
    }

    if (num === truth.assumedTotal) {
      return {
        ok: false,
        userValue: num,
        feedback: `${num} 是全部假设变身后的总${level.visual.unitValueLabel}，还要和实际总量 ${level.visual.totalValue} 求差，再除以单项差值哦！`
      };
    }

    if (level.id === 'think-cr-5') {
      if (num === 10) {
        return {
          ok: false,
          userValue: num,
          feedback: '10 分是「答错 1 题比答对 1 题一共相差的分数（8 + 2）」，还要用总分差 20 除以 10 才得到答错的题数哦！'
        };
      }
      if (num === 3 || num === 4) {
        return {
          ok: false,
          userValue: num,
          feedback: '小心倒扣分陷阱！答错 1 题比答对 1 题不是差 8 − 2 = 6 分，而是既没拿到 8 分又倒扣 2 分，共差 8 + 2 = 10 分！'
        };
      }
    }
  }

  // ---------- 2. 平均数与复式条形图专项精准纠偏 ----------
  if (level.id === 'think-avg-1') {
    if (num === 52) {
      return {
        ok: false,
        userValue: num,
        feedback: '52 个是 4 位同学收集的「总数」，不是平均每人收集的个数哦！别忘了再除以 4 人！'
      };
    }
    if (num === 11 || num === 15) {
      return {
        ok: false,
        userValue: num,
        feedback: `${num} 是单人的极端数量，移多补少拉平后，平均数会落在 11 和 15 之间哦！`
      };
    }
  }

  if (level.id === 'think-avg-2') {
    if (num === 360) {
      return {
        ok: false,
        userValue: num,
        feedback: '360 下是 4 位队员合起来的「总成绩」，还要减去前三位队员跳的总和 265 下哦！'
      };
    }
    if (num === 265) {
      return {
        ok: false,
        userValue: num,
        feedback: '265 下只是前三位队员的总和，要用 4 人总成绩 360 下减去 265 下才得到第 4 位队员！'
      };
    }
  }

  if (level.id === 'think-avg-3') {
    if (num === 18) {
      return {
        ok: false,
        userValue: num,
        feedback: '18 个是甲队的平均每人成绩哦！再算算乙队 3 人共 60 个的平均数，比一比哪队更高！'
      };
    }
    if (num === 72 || num === 60) {
      return {
        ok: false,
        userValue: num,
        feedback: `${num} 是全队的「总个数」，两队人数不等不能直接填总数，题目问的是获胜队「平均每人」踢了多少个哦！`
      };
    }
  }

  if (level.id === 'think-avg-4') {
    if (num === 22) {
      return {
        ok: false,
        userValue: num,
        feedback: '22 是把 6、9、7 全加起来啦！注意看编程社图例：编程社是「男生比女生多 7 人」，算女生比男生多几人时要减去 7 哦！'
      };
    }
    if (num === 51 || num === 43) {
      return {
        ok: false,
        userValue: num,
        feedback: `${num} 人是单性别的总人数，还要用女生总人数 51 减去男生总人数 43 才能算出多几人哦！`
      };
    }
    if (num === 94) {
      return {
        ok: false,
        userValue: num,
        feedback: '94 人是男女生合起来的全部人数，题目问的是女生比男生「多几人」，要用减法哦！'
      };
    }
  }

  if (level.id === 'think-avg-5') {
    if (num === 120) {
      return {
        ok: false,
        userValue: num,
        feedback: '120 页是 5 天合起来的目标总页数，别忘了减去前 4 天已经读完的 90 页！'
      };
    }
    if (num === 90) {
      return {
        ok: false,
        userValue: num,
        feedback: '90 页是前 4 天已经读完的页数，用 5 天目标总页数 120 减去 90 才是第 5 天要读的页数哦！'
      };
    }
    if (num === 24) {
      return {
        ok: false,
        userValue: num,
        feedback: '前 4 天一共比目标少读了 6 页，如果第 5 天只读 24 页，就没办法把前面欠下的 6 页补齐啦！'
      };
    }
  }

  // ---------- 3. 统筹优化专项精准纠偏 ----------
  if (level.id === 'think-opt-1') {
    if (num === 14) {
      return {
        ok: false,
        userValue: num,
        feedback: '14 分钟是把所有工序一个接一个串起来做的时间！烧水 8 分钟时可以同时洗茶杯和找茶叶，不用多算这 3 分钟哦！'
      };
    }
    if (num === 10) {
      return {
        ok: false,
        userValue: num,
        feedback: '差了一小步！水烧开之后，还要花 1 分钟把茶叶泡进开水里「沏茶」呢！'
      };
    }
  }

  if (level.id === 'think-opt-2') {
    if (num === 12) {
      return {
        ok: false,
        userValue: num,
        feedback: '12 分钟是先烙 2 张再单独烙第 3 张（烙了 4 次），最后 2 次锅里空了一半位置！试试「3 张轮流交替烙」，只需 3 次哦！'
      };
    }
    if (num === 6) {
      return {
        ok: false,
        userValue: num,
        feedback: '6 分钟只能烙 2 次（共 4 个面），3 张饼一共有 6 个面需要烙熟，至少要烙 3 次哦！'
      };
    }
    if (num === 18) {
      return {
        ok: false,
        userValue: num,
        feedback: '18 分钟是每次只放 1 张饼的时间，平底锅每次可以同时烙 2 张呢！'
      };
    }
  }

  if (level.id === 'think-opt-3') {
    if (num === 12) {
      return {
        ok: false,
        userValue: num,
        feedback: '12 分钟是拆成「2 张 + 2 张 + 单独 1 张」烙了 6 次，最后 1 张空锅浪费了！改成「2 张 + 3 张交替」，一共只需 5 次！'
      };
    }
    if (num === 5) {
      return {
        ok: false,
        userValue: num,
        feedback: '5 是最少需要烙的「次数」，每面还需要 2 分钟，别忘了乘以单面用时 2 分钟哦！'
      };
    }
    if (num === 20) {
      return {
        ok: false,
        userValue: num,
        feedback: '20 分钟是每次只放 1 张饼的时间，平底锅每次可以同时烙 2 张哦！'
      };
    }
  }

  if (level.id === 'think-opt-4') {
    if (num === 10) {
      return {
        ok: false,
        userValue: num,
        feedback: '10 分钟只是 3 人接完水的「总耗时」，题目问的是 3 人各自「等候时间（等+接）的总和」，别忘了把后面人的等待时间算进去！'
      };
    }
    if (num === 23) {
      return {
        ok: false,
        userValue: num,
        feedback: '23 分钟是把最慢的 5 分钟排在最前面算出来的！慢的人排在前面会让后面所有人都干等，要把用时最短的排在最前面哦！'
      };
    }
    if (num === 19) {
      return {
        ok: false,
        userValue: num,
        feedback: '19 分钟是按原顺序 2 → 5 → 3 排队的总和，把 3 分钟排在 5 分钟前面还能再省 2 分钟呢！'
      };
    }
  }

  return {
    ok: false,
    userValue: num,
    feedback: `你填的是 ${num}${level.step2Unit}，再点开上方交互教具或思路锦囊检查一下吧！`
  };
}
