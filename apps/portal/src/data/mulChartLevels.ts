/**
 * 羊驼学习机 v17 · 四年级数学收官双实验室
 * 「三位数乘两位数竖式对位板 · 积的变化规律与促销排雷 · 单/复式条形统计图互动画图」
 *
 * 覆盖人教版四年级最后 2 个未覆盖单元（四上 U4、四上 U7 & 四下 U8），共 15 关（ID 严格为 mulchart-1 .. mulchart-15）：
 *  - 专题一 mul-vertical（mulchart-1..5，四上第 4 单元）：三位数乘两位数分步竖式对位板
 *  - 专题二 mul-rule（mulchart-6..10，四上第 4 单元）：积的变化规律 & 常见数量关系促销排雷
 *  - 专题三 bar-chart（mulchart-11..15，四上第 7 单元 & 四下第 8 单元）：单/复式条形统计图互动画图与读数分析
 *
 * 所有竖式部分积、最终积、积的变化规律、促销实付总价与统计图柱子总和/差值均由导出纯函数实时计算，杜绝手算误差。
 */

export type MulChartMode = 'mul-vertical' | 'mul-rule' | 'bar-chart';

export interface MulChartModeMeta {
  id: MulChartMode;
  label: string;
  shortLabel: string;
  unitBadge: string;
  description: string;
}

export interface MulChartChoiceOption {
  id: 'a' | 'b' | 'c' | 'd';
  label: string;
  isCorrect: boolean;
  feedback: string;
}

export interface MulChartMistakeTip {
  valueText: string;
  feedback: string;
}

// ==================== 专题一：三位数乘两位数竖式对位板 ====================

export interface MulVerticalVisual {
  kind: 'mul-vertical';
  factorA: number;
  factorB: number;
  /** standard: 常规分步竖式；trailing-zero: 因数末尾有 0 的简便写法竖式 */
  style: 'standard' | 'trailing-zero';
  /** 要展示的易错警示徽标 */
  focusTag: string;
}

export interface MulVerticalStepSpec {
  id: 'partial1' | 'partial2' | 'final';
  title: string;
  prompt: string;
  placeholder: string;
  expected: number;
  /** 高亮说明（如“末位必须对齐十位”或“把末尾 0 一并落下来”） */
  alignBadge: string;
  commonMistakes: readonly MulChartMistakeTip[];
}

export interface MulVerticalTruth {
  factorA: number;
  factorB: number;
  style: 'standard' | 'trailing-zero';
  coreA: number;
  coreB: number;
  trailingZerosA: number;
  trailingZerosB: number;
  totalTrailingZeros: number;
  onesDigit: number;
  tensDigit: number;
  /** 第一部分积（个位相乘，或单步核心相乘） */
  partial1: number;
  /** 第二部分积核心值（十位数字 × coreA，显示时末位对齐十位；当 coreB < 10 时为 0） */
  partial2Core: number;
  /** 第二部分积真实位值（partial2Core × 10） */
  partial2Shifted: number;
  /** 去掉末尾 0 后的核心乘积 */
  coreProduct: number;
  /** 最终准确乘积 */
  finalProduct: number;
  /** 是否需要两行部分积（coreB >= 10） */
  hasTwoPartials: boolean;
}

// ==================== 专题二：积的变化规律 & 常见数量关系促销排雷 ====================

export type MulRuleSceneKind = 'factor-scale' | 'area-scale' | 'speed-roundtrip' | 'promo-bundle';

export interface MulRuleFactorScaleVisual {
  kind: 'mul-rule';
  scene: 'factor-scale';
  baseA: number;
  baseB: number;
  targetA: number;
  targetB: number;
  /** 倍数变化描述，例如 "×2" / "÷2" / "不变" */
  changeALabel: string;
  changeBLabel: string;
}

export interface MulRuleAreaScaleVisual {
  kind: 'mul-rule';
  scene: 'area-scale';
  baseArea: number;
  baseWidth: number;
  targetWidth: number;
  unitName: string;
}

export interface MulRuleSpeedRoundtripVisual {
  kind: 'mul-rule';
  scene: 'speed-roundtrip';
  goSpeed: number;
  goHours: number;
  returnSpeed: number;
  speedUnit: string;
  timeUnit: string;
  distanceUnit: string;
}

export interface MulRulePromoBundleVisual {
  kind: 'mul-rule';
  scene: 'promo-bundle';
  unitPrice: number;
  buyCount: number;
  freeCount: number;
  needTotal: number;
  itemName: string;
}

export type MulRuleVisual =
  | MulRuleFactorScaleVisual
  | MulRuleAreaScaleVisual
  | MulRuleSpeedRoundtripVisual
  | MulRulePromoBundleVisual;

// ==================== 专题三：单/复式条形统计图互动画图读数 ====================

export interface BarChartSeries {
  id: string;
  name: string;
  tone: 'mint' | 'sky' | 'coral' | 'amber';
  values: readonly number[];
}

export interface BarChartTargetEdit {
  seriesIndex: number;
  categoryIndex: number;
  initialValue: number;
  targetValue: number;
  prompt: string;
}

export type BarChartQuestionMetric =
  | { kind: 'max-minus-min'; seriesIndex: number }
  | { kind: 'sum-all'; seriesIndex: number }
  | { kind: 'max-series-diff' }
  | { kind: 'category-diff'; seriesIndex: number; catA: number; catB: number }
  | { kind: 'series-total-compare' };

export interface BarChartVisual {
  kind: 'bar-chart';
  chartType: 'single' | 'grouped';
  chartTitle: string;
  unit: string;
  /** 每 1 格代表多少（以一当二 / 以一当五 / 以一当四 / 以一当十） */
  stepPerGrid: number;
  maxGridValue: number;
  categories: readonly string[];
  series: readonly BarChartSeries[];
  /** 需要孩子动手调高度补画的那一根柱子 */
  targetEdit: BarChartTargetEdit;
  /** 独立真值校验用的指标定义 */
  metric: BarChartQuestionMetric;
}

export type MulChartVisualSpec = MulVerticalVisual | MulRuleVisual | BarChartVisual;

// ==================== 统一关卡定义 ====================

export interface MulChartLevel {
  id: string;
  mode: MulChartMode;
  modeLabel: string;
  unitLabel: string;
  title: string;
  cardPreview: string;
  story: string;
  visual: MulChartVisualSpec;
  /** 答题方式：vertical-steps 为竖式分步小键盘；choice 为 4 选 1；keypad 为单步数字小键盘 */
  answerMode: 'vertical-steps' | 'choice' | 'keypad';
  /** 竖式专题的分步填写配置 */
  verticalSteps?: readonly MulVerticalStepSpec[];
  /** 4 选 1 题的选项 */
  questionPrompt: string;
  choiceOptions?: [
    MulChartChoiceOption,
    MulChartChoiceOption,
    MulChartChoiceOption,
    MulChartChoiceOption
  ];
  /** 数字键盘作答标签与单位 */
  keypadLabel?: string;
  keypadUnit?: string;
  keypadPlaceholder?: string;
  commonMistakes?: readonly MulChartMistakeTip[];
  /** 标准答案文本（数值或正确选项 id） */
  answerText: string;
  /** 若为数值类问题，记录标准数值答案 */
  answerValue: number;
  verifiedFormula: string;
  stars: number;
  errorTag: string;
  /** 两级按需锦囊：[一级方向线索, 二级拆解步骤]，均严格不剧透答案 */
  hints: [string, string];
  breakdownSteps: readonly string[];
}

export interface MulChartAnswerCheck {
  ok: boolean;
  empty?: boolean;
  invalid?: boolean;
  userText: string;
  feedback: string;
}

export const MUL_CHART_MODES: readonly MulChartModeMeta[] = [
  {
    id: 'mul-vertical',
    label: '四上·三位数乘两位数竖式对位板',
    shortLabel: '竖式对位板',
    unitBadge: '四上第 4 单元',
    description: '个位十位彩色对齐列，攻克中间有 0、末尾有 0 简便竖式与连续进位易错坑'
  },
  {
    id: 'mul-rule',
    label: '四上·积的变化规律与促销排雷',
    shortLabel: '积的规律与促销',
    unitBadge: '四上第 4 单元',
    description: '因数倍增天平、面积伸缩、往返行程与“买三送一”打包图示，秒杀期末应用陷阱'
  },
  {
    id: 'bar-chart',
    label: '四上下·单/复式条形统计图画图读数',
    shortLabel: '单/复式条形图',
    unitBadge: '四上 U7 & 四下 U8',
    description: '亲手拨动柱子高度完成“以一当二/当五”补画，读懂复式双柱差值与总和趋势'
  }
] as const;

// ==================== 纯数学真值计算引擎 ====================

function splitTrailingZeros(n: number): { core: number; zeros: number } {
  if (n === 0) return { core: 0, zeros: 0 };
  let core = Math.abs(Math.trunc(n));
  let zeros = 0;
  while (core > 0 && core % 10 === 0) {
    core = Math.trunc(core / 10);
    zeros += 1;
  }
  return { core, zeros };
}

/**
 * 专题一纯函数：精确计算三位数乘两位数的竖式拆解与真值
 */
export function computeMulVerticalTruth(
  factorA: number,
  factorB: number,
  style: 'standard' | 'trailing-zero'
): MulVerticalTruth {
  const splitA =
    style === 'trailing-zero' ? splitTrailingZeros(factorA) : { core: factorA, zeros: 0 };
  const splitB =
    style === 'trailing-zero' ? splitTrailingZeros(factorB) : { core: factorB, zeros: 0 };

  const coreA = splitA.core;
  const coreB = splitB.core;
  const onesDigit = coreB % 10;
  const tensDigit = Math.floor(coreB / 10);
  const hasTwoPartials = coreB >= 10;

  const partial1 = coreA * onesDigit;
  const partial2Core = hasTwoPartials ? coreA * tensDigit : 0;
  const partial2Shifted = partial2Core * 10;
  const coreProduct = coreA * coreB;
  const finalProduct = factorA * factorB;

  return {
    factorA,
    factorB,
    style,
    coreA,
    coreB,
    trailingZerosA: splitA.zeros,
    trailingZerosB: splitB.zeros,
    totalTrailingZeros: splitA.zeros + splitB.zeros,
    onesDigit,
    tensDigit,
    partial1,
    partial2Core,
    partial2Shifted,
    coreProduct,
    finalProduct,
    hasTwoPartials
  };
}

/**
 * 专题二纯函数：精确计算积的变化规律 / 面积倍增 / 行程往返 / 买几送一促销总价
 */
export function computeMulRuleTruth(visual: MulRuleVisual): number {
  switch (visual.scene) {
    case 'factor-scale':
      return visual.targetA * visual.targetB;
    case 'area-scale':
      return (visual.baseArea * visual.targetWidth) / visual.baseWidth;
    case 'speed-roundtrip': {
      const distance = visual.goSpeed * visual.goHours;
      return distance / visual.returnSpeed;
    }
    case 'promo-bundle': {
      const groupSize = visual.buyCount + visual.freeCount;
      const fullGroups = Math.floor(visual.needTotal / groupSize);
      const remainder = visual.needTotal % groupSize;
      const paidItems = fullGroups * visual.buyCount + Math.min(remainder, visual.buyCount);
      return paidItems * visual.unitPrice;
    }
  }
}

/**
 * 专题三纯函数：精确计算条形统计图的目标指标值（总和 / 极差 / 最大双柱差 / 类目差 / 复式总和差）
 */
export function computeBarChartMetric(visual: BarChartVisual): number {
  const m = visual.metric;
  switch (m.kind) {
    case 'max-minus-min': {
      const vals = visual.series[m.seriesIndex]?.values ?? [];
      if (vals.length === 0) return 0;
      return Math.max(...vals) - Math.min(...vals);
    }
    case 'sum-all': {
      const vals = visual.series[m.seriesIndex]?.values ?? [];
      return vals.reduce((acc, v) => acc + v, 0);
    }
    case 'max-series-diff': {
      const s0 = visual.series[0]?.values ?? [];
      const s1 = visual.series[1]?.values ?? [];
      let maxDiff = 0;
      for (let i = 0; i < Math.min(s0.length, s1.length); i += 1) {
        const diff = Math.abs((s0[i] ?? 0) - (s1[i] ?? 0));
        if (diff > maxDiff) maxDiff = diff;
      }
      return maxDiff;
    }
    case 'category-diff': {
      const vals = visual.series[m.seriesIndex]?.values ?? [];
      return Math.abs((vals[m.catA] ?? 0) - (vals[m.catB] ?? 0));
    }
    case 'series-total-compare': {
      const sum0 = (visual.series[0]?.values ?? []).reduce((a, b) => a + b, 0);
      const sum1 = (visual.series[1]?.values ?? []).reduce((a, b) => a + b, 0);
      return Math.abs(sum1 - sum0);
    }
  }
}

/**
 * 统一真值调度器
 */
export function computeMulChartTruth(visual: MulChartVisualSpec): number {
  switch (visual.kind) {
    case 'mul-vertical':
      return computeMulVerticalTruth(visual.factorA, visual.factorB, visual.style).finalProduct;
    case 'mul-rule':
      return computeMulRuleTruth(visual);
    case 'bar-chart':
      return computeBarChartMetric(visual);
  }
}

/**
 * 通用整数输入判题器（支持竖式每一步与统计图小键盘作答）
 */
export function evaluateNumericStepAnswer(
  expected: number,
  rawInput: string,
  commonMistakes: readonly MulChartMistakeTip[] = [],
  unit = '',
  successFormula?: string
): MulChartAnswerCheck {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      ok: false,
      empty: true,
      userText: '',
      feedback: '先点击下方数字键盘输入结果，再点「提交验证」哦！'
    };
  }

  if (!/^\d+$/.test(trimmed)) {
    return {
      ok: false,
      invalid: true,
      userText: trimmed,
      feedback: '这里需要输入整数哦，请检查一下有没有误触符号。'
    };
  }

  const normalized = String(Number(trimmed));
  if (normalized === String(expected)) {
    return {
      ok: true,
      userText: normalized,
      feedback: successFormula ? `太棒了！${successFormula}` : '这一步算得又准又稳！'
    };
  }

  for (const tip of commonMistakes) {
    if (normalized === String(Number(tip.valueText))) {
      return {
        ok: false,
        userText: normalized,
        feedback: tip.feedback
      };
    }
  }

  return {
    ok: false,
    userText: normalized,
    feedback: `你填写的是 ${normalized}${unit ? ` ${unit}` : ''}，再对照上方的对位列或刻度线检查一下，也可以按需打开「一级锦囊」看看线索哦！`
  };
}

// ==================== 15 关完整题库（严格 ID: mulchart-1 .. mulchart-15） ====================

interface LevelSeed extends Omit<MulChartLevel, 'answerValue' | 'answerText'> {
  overrideAnswerText?: string;
}

function buildLevel(seed: LevelSeed): MulChartLevel {
  const truthNum = computeMulChartTruth(seed.visual);
  const { overrideAnswerText, ...rest } = seed;
  return {
    ...rest,
    answerValue: truthNum,
    answerText: overrideAnswerText ?? String(truthNum)
  };
}

export const MUL_CHART_LEVELS: readonly MulChartLevel[] = [
  // ==================== 专题一：三位数乘两位数竖式对位板（mulchart-1 .. mulchart-5） ====================
  buildLevel({
    id: 'mulchart-1',
    mode: 'mul-vertical',
    modeLabel: '四上·竖式对位板',
    unitLabel: '四上第 4 单元·三位数乘两位数',
    title: '标准竖式起手式：十位乘积要错位！',
    cardPreview: '145 × 12 · 个位十位彩色对齐列',
    story:
      '小羊驼乘坐高铁去研学，列车每小时行驶 145 千米，连续行驶 12 小时。请在竖式对位板上按三步算出总路程，特别盯紧第二步十位相乘的对位列！',
    visual: {
      kind: 'mul-vertical',
      factorA: 145,
      factorB: 12,
      style: 'standard',
      focusTag: '十位相乘末位对齐十位'
    },
    answerMode: 'vertical-steps',
    questionPrompt: '请依次完成三步竖式填写，最后算出 145 × 12 的最终积：',
    verticalSteps: [
      {
        id: 'partial1',
        title: '第 1 步：个位 2 × 145',
        prompt: '先用两位数个位上的 2 去乘 145，第一部分积是多少？（末位对齐个位）',
        placeholder: '输入 145 × 2 的结果',
        expected: 290,
        alignBadge: '末位对齐个位',
        commonMistakes: [
          {
            valueText: '280',
            feedback: '检查个位 5 × 2 = 10 进 1 啦！十位 4 × 2 = 8 还要加上进位的 1 哦！'
          },
          {
            valueText: '29',
            feedback: '别漏掉个位 5 × 2 = 10 留下的占位 0 哦！'
          }
        ]
      },
      {
        id: 'partial2',
        title: '第 2 步：十位 1(个十) × 145',
        prompt: '再用十位上的 1 去乘 145，得到多少个“十”？（只需填核心三位数，板子会自动帮它末位对齐十位！）',
        placeholder: '输入 145 × 1 的结果',
        expected: 145,
        alignBadge: '末位对齐十位！',
        commonMistakes: [
          {
            valueText: '1450',
            feedback: '对位板已经在个位留好了虚线 0 占位格，这里只需填入“多少个十”也就是 145 × 1 的核心数字哦！'
          }
        ]
      },
      {
        id: 'final',
        title: '第 3 步：两层部分积对齐相加',
        prompt: '把第一层的 290 与第二层对齐十位后的 1450 加起来，最终积是多少？',
        placeholder: '输入 145 × 12 的最终积',
        expected: 1740,
        alignBadge: '相同数位对齐相加',
        commonMistakes: [
          {
            valueText: '435',
            feedback: '糟糕！你把 145 直接和 290 末位对齐相加啦（290 + 145 = 435）！第二行表示 145 个十，末位在十位，实际是 1450 哦！'
          },
          {
            valueText: '1640',
            feedback: '十位 9 + 5 = 14 满十向百位进 1，百位 2 + 4 还要加上进位 1 哦！'
          }
        ]
      }
    ],
    verifiedFormula: '145 × 12 = 290 + 1450 = 1740',
    stars: 2,
    errorTag: '三位数乘两位数十位未错位对齐',
    hints: [
      '先把两位数 12 拆成「2 个一」和「1 个十」，分别与 145 相乘。',
      '第一层算 145 × 2（末位在个位），第二层算 145 × 1 个十（即 1450，末位在十位），最后按数位对齐把两层加起来！'
    ],
    breakdownSteps: [
      '先用个位上的 2 乘 145：5×2=10 进 1，4×2+1=9，1×2=2，第一部分积是 290。',
      '再用十位上的 1 乘 145 得 145 个十，末位 5 必须对齐十位（相当于 1450）。',
      '把 290 与 1450 按相同数位对齐相加，最终积是 1740。'
    ]
  }),

  buildLevel({
    id: 'mulchart-2',
    mode: 'mul-vertical',
    modeLabel: '四上·竖式对位板',
    unitLabel: '四上第 4 单元·因数中间有 0',
    title: '中间有 0 排雷：0 也要乘，进位直接落！',
    cardPreview: '206 × 34 · 中间 0 绝不能跳过',
    story:
      '学校采购 34 套科普实验箱，每套 206 元。注意 206 的十位藏着一个“0”！乘的时候既不能跳过它，也不能把进位忘在半路，快上竖式对位板排雷！',
    visual: {
      kind: 'mul-vertical',
      factorA: 206,
      factorB: 34,
      style: 'standard',
      focusTag: '中间的 0 也要相乘，有进位直接落'
    },
    answerMode: 'vertical-steps',
    questionPrompt: '紧盯十位上的 0 与进位，分三步算出 206 × 34：',
    verticalSteps: [
      {
        id: 'partial1',
        title: '第 1 步：个位 4 × 206',
        prompt: '先算 206 × 4：个位 6 × 4 = 24 进 2，十位 0 × 4 + 2 写几？第一部分积是多少？',
        placeholder: '输入 206 × 4 的结果',
        expected: 824,
        alignBadge: '0×4+进位2=2',
        commonMistakes: [
          {
            valueText: '804',
            feedback: '漏加进位啦！个位 6 × 4 = 24 向十位进了 2，十位 0 × 4 = 0，再加上进位的 2 应该写 2 哦！'
          },
          {
            valueText: '104',
            feedback: '是不是把中间的 0 漏掉当成 26 × 4 来算了？206 的 2 在百位，2 × 4 = 800 呢！'
          }
        ]
      },
      {
        id: 'partial2',
        title: '第 2 步：十位 3(个十) × 206',
        prompt: '再算 206 × 3（核心三位数，末位对齐十位）：6 × 3 = 18 进 1，十位 0 × 3 + 1 写几？',
        placeholder: '输入 206 × 3 的结果',
        expected: 618,
        alignBadge: '末位对齐十位！',
        commonMistakes: [
          {
            valueText: '608',
            feedback: '个位 6 × 3 = 18 向十位进了 1，十位 0 × 3 + 1 要把进位的 1 落下来哦！'
          },
          {
            valueText: '78',
            feedback: '别把 206 中间的 0 吞掉当成 26 × 3！百位 2 乘 3 是 6 百哦！'
          },
          {
            valueText: '6180',
            feedback: '对位板已经预留了个位虚线格，这里只填“多少个十”（即 206 × 3 的三位数）就行！'
          }
        ]
      },
      {
        id: 'final',
        title: '第 3 步：对齐相加求总价',
        prompt: '把 824 与对齐十位后的 6180 相加，注意连续进位，最终积是多少？',
        placeholder: '输入 206 × 34 的最终积',
        expected: 7004,
        alignBadge: '十位、百位连续进位',
        commonMistakes: [
          {
            valueText: '1442',
            feedback: '第二层的 618 表示 618 个十（6180），不能和 824 末位对齐直接加哦！'
          },
          {
            valueText: '884',
            feedback: '你把 206 漏掉中间的 0 算成 26 × 34 啦！快看竖式百位上的 2！'
          },
          {
            valueText: '6904',
            feedback: '十位 2 + 8 = 10 进 1，百位 8 + 1 + 1 = 10 又要向千位进 1 哦！'
          }
        ]
      }
    ],
    verifiedFormula: '206 × 34 = 824 + 6180 = 7004',
    stars: 3,
    errorTag: '因数中间有 0 漏乘或忘加进位',
    hints: [
      '口诀：中间有 0 也要乘，0 乘任何数都得 0，有进位就直接把进位落下来！',
      '先把 206 × 4 与 206 × 3 分别算准，相加时留意十位 2+8=10、百位 8+1+1=10 会产生连续进位。'
    ],
    breakdownSteps: [
      '个位 4 × 206：6×4=24 写 4 进 2，十位 0×4+2=2，百位 2×4=8，得 824。',
      '十位 3 × 206：6×3=18 写 8 进 1，十位 0×3+1=1，百位 2×3=6，得 618 个十（6180）。',
      '824 + 6180：个位 4，十位 2+8=10 进 1，百位 8+1+1=10 进 1，千位 6+1=7，得 7004。'
    ]
  }),

  buildLevel({
    id: 'mulchart-3',
    mode: 'mul-vertical',
    modeLabel: '四上·竖式对位板',
    unitLabel: '四上第 4 单元·因数末尾有 0',
    title: '双末尾 0 简便竖式：先算非 0，再把 0 落下来！',
    cardPreview: '240 × 30 · 虚线隔开末尾 0',
    story:
      '社区图书馆准备买 30 个书架，每个书架能摆 240 本书。两个因数末尾都有 0！竖式对位板已用虚线把末尾 0 隔到右边，体验超省力的简便竖式吧！',
    visual: {
      kind: 'mul-vertical',
      factorA: 240,
      factorB: 30,
      style: 'trailing-zero',
      focusTag: '两个因数末尾共有 2 个 0'
    },
    answerMode: 'vertical-steps',
    questionPrompt: '先算虚线左边的非 0 部分，再把右边所有末尾 0 落下来：',
    verticalSteps: [
      {
        id: 'partial1',
        title: '第 1 步：先算虚线左边的 24 × 3',
        prompt: '把 240 和 30 末尾的 0 先用虚线隔开，只算 24 × 3 等于多少？',
        placeholder: '输入 24 × 3 的结果',
        expected: 72,
        alignBadge: '先算 0 前面的数',
        commonMistakes: [
          {
            valueText: '62',
            feedback: '个位 4 × 3 = 12 向十位进了 1，十位 2 × 3 = 6 别忘加进位 1 哦！'
          },
          {
            valueText: '7200',
            feedback: '这一步先只填虚线左边 24 × 3 的得数，下一步再把末尾的 0 一起落下来！'
          }
        ]
      },
      {
        id: 'final',
        title: '第 2 步：把末尾的 0 全部落下来',
        prompt: '240 末尾有 1 个 0，30 末尾有 1 个 0，一共要落几个 0？最终积是多少？',
        placeholder: '输入 240 × 30 的最终积',
        expected: 7200,
        alignBadge: '末尾一并落下 2 个 0',
        commonMistakes: [
          {
            valueText: '720',
            feedback: '漏落了一个 0！240 末尾有 1 个 0，30 末尾还有 1 个 0，合起来一共要落下 2 个 0 哦！'
          },
          {
            valueText: '72',
            feedback: '虚线右边的两个 0 还没落下来呢！千万别把末尾的 0 丢在竖式外面！'
          },
          {
            valueText: '72000',
            feedback: '多写了一个 0 哦！数一数虚线右边两个因数一共只有 2 个 0！'
          }
        ]
      }
    ],
    verifiedFormula: '240 × 30：先算 24 × 3 = 72，再落 2 个 0 → 7200',
    stars: 2,
    errorTag: '因数末尾有 0 漏落 0',
    hints: [
      '简便竖式两步法：先把 0 前面的数字对齐相乘，再数清两个因数末尾一共有几个 0。',
      '左边算 24 × 3，右边 240 和 30 各自贡献 1 个 0，在得数后面添上同样个数的 0！'
    ],
    breakdownSteps: [
      '把 240 的 24 与 30 的 3 对齐，虚线把末尾的两个 0 隔在右侧。',
      '先算 24 × 3 = 72。',
      '两个因数末尾一共有 1 + 1 = 2 个 0，在 72 后面落 2 个 0，得 7200。'
    ]
  }),

  buildLevel({
    id: 'mulchart-4',
    mode: 'mul-vertical',
    modeLabel: '四上·竖式对位板',
    unitLabel: '四上第 4 单元·末尾有 0 进阶',
    title: '末尾 0 超级坑：乘完又多出一个 0！',
    cardPreview: '350 × 26 · 积的末尾到底几个 0？',
    story:
      '水果店把每袋净重 350 克的小包装苹果，每 26 袋装成一个大礼盒，一个大礼盒共重多少克？',
    visual: {
      kind: 'mul-vertical',
      factorA: 350,
      factorB: 26,
      style: 'trailing-zero',
      focusTag: '乘完产生新 0，别漏落原来的 0！'
    },
    answerMode: 'vertical-steps',
    questionPrompt: '用虚线隔开 350 末尾的 0，分三步算出 350 × 26：',
    verticalSteps: [
      {
        id: 'partial1',
        title: '第 1 步：个位 6 × 35',
        prompt: '先算虚线左边 35 × 6 等于多少？',
        placeholder: '输入 35 × 6 的结果',
        expected: 210,
        alignBadge: '5×6=30 产生新 0',
        commonMistakes: [
          {
            valueText: '180',
            feedback: '5 × 6 = 30 进了 3，十位 3 × 6 = 18 别忘加进位 3 哦！'
          }
        ]
      },
      {
        id: 'partial2',
        title: '第 2 步：十位 2(个十) × 35',
        prompt: '再算 35 × 2（填核心两位数，板子自动末位对齐十位）：',
        placeholder: '输入 35 × 2 的结果',
        expected: 70,
        alignBadge: '末位对齐十位！',
        commonMistakes: [
          {
            valueText: '700',
            feedback: '这一栏只需填 35 × 2 的核心数字，板子已经帮它向左错开对齐十位啦！'
          }
        ]
      },
      {
        id: 'final',
        title: '第 3 步：相加后再落 350 末尾的 0',
        prompt: '先把 210 + 700 算好，再把虚线右边 350 的那个末尾 0 落下来，最终积是多少？',
        placeholder: '输入 350 × 26 的最终积',
        expected: 9100,
        alignBadge: '原末尾 0 绝不漏落！',
        commonMistakes: [
          {
            valueText: '910',
            feedback: '经典陷阱抓到啦！910 只是 35 × 26 的积，那个 0 是 5 × 6 算出来的，350 虚线右边原本的 0 还没落下来呢！'
          },
          {
            valueText: '2800',
            feedback: '第二层的 70 对齐的是十位（代表 700），不能和 210 末位对齐相加哦！'
          },
          {
            valueText: '8100',
            feedback: '百位 2 + 7 = 9，再仔细算算 210 + 700 哦！'
          }
        ]
      }
    ],
    verifiedFormula: '350 × 26：先算 35 × 26 = 910，再落 1 个 0 → 9100',
    stars: 3,
    errorTag: '因数末尾有 0 且乘积新添 0 时漏落 0',
    hints: [
      '把 350 拆成 35 和末尾的 1 个 0，先安心把 35 × 26 算清楚。',
      '记住：35 × 26 的结果本身末尾带 1 个 0，但虚线右边 350 的那个 0 必须再落下来，所以最终积末尾有 2 个 0！'
    ],
    breakdownSteps: [
      '用虚线隔开 350 末尾的 0，先算 35 × 26：第一部分积 35 × 6 = 210。',
      '第二部分积 35 × 2 = 70 个十（即 700），210 + 700 = 910。',
      '把虚线右边原本的 1 个 0 落到 910 后面，最终积为 9100（末尾共有 2 个 0）！'
    ]
  }),

  buildLevel({
    id: 'mulchart-5',
    mode: 'mul-vertical',
    modeLabel: '四上·竖式对位板',
    unitLabel: '四上第 4 单元·连续进位攻坚',
    title: '连续进位大挑战：每一列进位稳稳接住！',
    cardPreview: '287 × 15 · 连续进位叠加',
    story:
      '星际影院每排有 15 个座位，升级后的巨幕厅共有 287 排连排观影位（按 287 × 15 计算）。这道题会出现多次连续进位，看看你能不能零失误一次通关！',
    visual: {
      kind: 'mul-vertical',
      factorA: 287,
      factorB: 15,
      style: 'standard',
      focusTag: '连续进位，小心标清每一列进位'
    },
    answerMode: 'vertical-steps',
    questionPrompt: '步步为营，三步攻克连续进位 287 × 15：',
    verticalSteps: [
      {
        id: 'partial1',
        title: '第 1 步：个位 5 × 287',
        prompt: '先用个位上的 5 乘 287，留意从个位到百位的连续进位，第一部分积是多少？',
        placeholder: '输入 287 × 5 的结果',
        expected: 1435,
        alignBadge: '连续进位 3 和 4',
        commonMistakes: [
          {
            valueText: '1405',
            feedback: '个位 7 × 5 = 35 进了 3，十位 8 × 5 = 40 加上进位 3 应该是 43，十位写 3 哦！'
          },
          {
            valueText: '1035',
            feedback: '十位 8 × 5 + 3 = 43 向百位进了 4，百位 2 × 5 = 10 别忘加上进位 4 哦！'
          }
        ]
      },
      {
        id: 'partial2',
        title: '第 2 步：十位 1(个十) × 287',
        prompt: '再用十位上的 1 乘 287（填核心三位数，自动末位对齐十位）：',
        placeholder: '输入 287 × 1 的结果',
        expected: 287,
        alignBadge: '末位对齐十位！',
        commonMistakes: [
          {
            valueText: '2870',
            feedback: '这里只需填入 287 × 1 的核心三位数，对位板会自动把 7 对齐到十位！'
          }
        ]
      },
      {
        id: 'final',
        title: '第 3 步：错位对齐相加求总积',
        prompt: '把 1435 与对齐十位后的 2870 对齐相加（留意十位、百位连续进位）：',
        placeholder: '输入 287 × 15 的最终积',
        expected: 4305,
        alignBadge: '十位、百位连续进位',
        commonMistakes: [
          {
            valueText: '1722',
            feedback: '忘记错位啦！第二层 287 是十位相乘得到的 2870，不能和 1435 末位对齐相加哦！'
          },
          {
            valueText: '4205',
            feedback: '十位 3 + 7 = 10 向百位进了 1，百位 4 + 8 + 1 = 13，百位写 3 进 1 哦！'
          },
          {
            valueText: '3305',
            feedback: '百位 4 + 8 + 1 = 13 向千位进了 1，千位 1 + 2 还要加进位 1 哦！'
          }
        ]
      }
    ],
    verifiedFormula: '287 × 15 = 1435 + 2870 = 4305',
    stars: 3,
    errorTag: '连续进位加法或乘法漏加进位',
    hints: [
      '算 287 × 5 时从个位往左推，每算完一位立刻记清向下一位进了几。',
      '相加 1435 + 2870 时，十位 3+7=10 进 1，百位 4+8+1=13 进 1，千位 1+2+1 就能算出准确得数！'
    ],
    breakdownSteps: [
      '个位 5 × 287 = 1435（连续进位：进 3、进 4）。',
      '十位 1 × 287 = 287 个十，末位对齐十位，即 2870。',
      '1435 + 2870 = 4305（个位 5，十位 10 写 0 进 1，百位 13 写 3 进 1，千位 4）。'
    ]
  }),

  // ==================== 专题二：积的变化规律 & 常见数量关系促销排雷（mulchart-6 .. mulchart-10） ====================
  buildLevel({
    id: 'mulchart-6',
    mode: 'mul-rule',
    modeLabel: '四上·积的变化规律',
    unitLabel: '四上第 4 单元·积的变化规律',
    title: '因数倍增天平：一个不变，另一个乘 2！',
    cardPreview: '已知 18 × 24 = 432，秒算 18 × 48',
    story:
      '数学魔术师在天平左边放上算式 18 × 24，右边放上它的积 432。现在 18 保持不变，把 24 变成 48。拨动天平按钮观察变化，不列竖式直接秒算结果！',
    visual: {
      kind: 'mul-rule',
      scene: 'factor-scale',
      baseA: 18,
      baseB: 24,
      targetA: 18,
      targetB: 48,
      changeALabel: '不变',
      changeBLabel: '×2'
    },
    answerMode: 'choice',
    questionPrompt: '已知 18 × 24 = 432，那么 18 × 48 的积是多少？',
    choiceOptions: [
      {
        id: 'a',
        label: '648',
        isCorrect: false,
        feedback: '48 是 24 的 2 倍而不是 1.5 倍哦！积也要跟着乘 2 才对。'
      },
      {
        id: 'b',
        label: '864',
        isCorrect: true,
        feedback: '秒杀成功！一个因数 18 不变，另一个因数 24 乘 2 变成 48，积也乘 2：432 × 2 = 864！'
      },
      {
        id: 'c',
        label: '456',
        isCorrect: false,
        feedback: '小心！24 变成 48 不是“积加 24”，而是乘 2 倍，积应该整体乘 2 哦！'
      },
      {
        id: 'd',
        label: '1728',
        isCorrect: false,
        feedback: '1728 是 432 × 4 啦！这里只有 24 乘了 2，18 并没有乘 2 哦。'
      }
    ],
    verifiedFormula: '18 不变，24 × 2 = 48 → 积 432 × 2 = 864',
    stars: 2,
    errorTag: '积的变化规律把倍数变化误当加法',
    hints: [
      '先对比两个算式：18 和 18 完全没变，24 变成 48 是乘了几？',
      '规律：一个因数不变，另一个因数乘几，积也跟着乘相同的数，只需口算 432 × 2！'
    ],
    breakdownSteps: [
      '对比原式 18 × 24 = 432 与目标式 18 × 48：第一个因数 18 不变，第二个因数 24 × 2 = 48。',
      '根据积的变化规律，积也要跟着乘 2。',
      '口算 432 × 2 = 864，根本不用重新列竖式！'
    ]
  }),

  buildLevel({
    id: 'mulchart-7',
    mode: 'mul-rule',
    modeLabel: '四上·积的变化规律',
    unitLabel: '四上第 4 单元·积不变的秘密',
    title: '天平反向抵消：一个乘 2，一个除以 2！',
    cardPreview: '已知 18 × 24 = 432，秒算 36 × 12',
    story:
      '还是已知 18 × 24 = 432！这次魔术师同时改了两个因数：把 18 扩大到 2 倍变成 36，同时把 24 缩小到一半变成 12。天平会向哪边倾斜呢？',
    visual: {
      kind: 'mul-rule',
      scene: 'factor-scale',
      baseA: 18,
      baseB: 24,
      targetA: 36,
      targetB: 12,
      changeALabel: '×2',
      changeBLabel: '÷2'
    },
    answerMode: 'choice',
    questionPrompt: '已知 18 × 24 = 432，那么 36 × 12 的积是多少？',
    choiceOptions: [
      {
        id: 'a',
        label: '864',
        isCorrect: false,
        feedback: '你只看到 18 × 2 = 36，忘了另一边的 24 同时除以 2 变成了 12 哦！'
      },
      {
        id: 'b',
        label: '216',
        isCorrect: false,
        feedback: '你只看到 24 ÷ 2 = 12，别忘了前面的 18 同时乘了 2 哦！'
      },
      {
        id: 'c',
        label: '432',
        isCorrect: true,
        feedback: '火眼金睛！一个因数乘 2、另一个因数除以 2，一增一减正好抵消，积保持不变仍是 432！'
      },
      {
        id: 'd',
        label: '1296',
        isCorrect: false,
        feedback: '36 是 18 乘 2，12 是 24 除以 2，一乘一除不会让积变成原来的 3 倍哦。'
      }
    ],
    verifiedFormula: '(18 × 2) × (24 ÷ 2) = 36 × 12 = 432（积不变）',
    stars: 2,
    errorTag: '忽略两个因数相反变化相互抵消',
    hints: [
      '分别看看两个因数的变化：18 → 36 是乘几？24 → 12 是除以几？',
      '一个因数乘 2 让积变大 2 倍，另一个因数除以 2 又让积缩回一半，合起来积会怎么变？'
    ],
    breakdownSteps: [
      '观察因数变化：18 × 2 = 36，同时 24 ÷ 2 = 12。',
      '积不变规律：一个因数乘几（0 除外），另一个因数除以相同的数，积不变。',
      '因此 36 × 12 = 18 × 24 = 432！'
    ]
  }),

  buildLevel({
    id: 'mulchart-8',
    mode: 'mul-rule',
    modeLabel: '四上·面积倍增应用',
    unitLabel: '四上第 4 单元·积的变化规律应用',
    title: '草坪扩建巧算：长不变，宽从 8 米增到 24 米！',
    cardPreview: '原面积 240 m² · 宽 8m → 24m',
    story:
      '校园里一块长方形绿地原来面积是 240 平方米，宽是 8 米。现在准备扩建绿地：保持「长不变」，把宽扩大到 24 米。拖动上方伸缩按钮，不用先求长也能秒算新面积！',
    visual: {
      kind: 'mul-rule',
      scene: 'area-scale',
      baseArea: 240,
      baseWidth: 8,
      targetWidth: 24,
      unitName: '平方米'
    },
    answerMode: 'choice',
    questionPrompt: '长不变，宽从 8 米增加到 24 米后，扩大后的绿地面积是多少平方米？',
    choiceOptions: [
      {
        id: 'a',
        label: '720 平方米',
        isCorrect: true,
        feedback: '太聪明了！24 ÷ 8 = 3，长不变、宽扩大到原来的 3 倍，面积也扩大到 3 倍：240 × 3 = 720 平方米！'
      },
      {
        id: 'b',
        label: '480 平方米',
        isCorrect: false,
        feedback: '480 是原来的 2 倍（宽 16 米），但题目里宽增加到了 24 米，是 8 米的 3 倍哦！'
      },
      {
        id: 'c',
        label: '960 平方米',
        isCorrect: false,
        feedback: '960 是原来的 4 倍啦！算一算 24 ÷ 8 等于几倍哦。'
      },
      {
        id: 'd',
        label: '256 平方米',
        isCorrect: false,
        feedback: '面积 = 长 × 宽，不能直接用原面积 240 加上宽增加的 16 米哦！'
      }
    ],
    verifiedFormula: '宽扩大 24 ÷ 8 = 3 倍，长不变 → 新面积 = 240 × 3 = 720（平方米）',
    stars: 3,
    errorTag: '面积倍增误将宽的增量直接加到面积上',
    hints: [
      '长方形面积 = 长 × 宽，这里“长”就是不变的那个因数！',
      '算一算新宽 24 米是原宽 8 米的几倍，再用原面积 240 乘这个倍数就能直接得出新面积。'
    ],
    breakdownSteps: [
      '长方形面积 = 长 × 宽。题目中「长不变」，宽从 8 米变为 24 米，24 ÷ 8 = 3 倍。',
      '根据积的变化规律：一个因数不变，另一个因数乘 3，积（面积）也乘 3。',
      '扩大后的面积 = 240 × 3 = 720 平方米（也可先算长 = 240 ÷ 8 = 30 米，再算 30 × 24 = 720 平方米验算）。'
    ]
  }),

  buildLevel({
    id: 'mulchart-9',
    mode: 'mul-rule',
    modeLabel: '四上·常见数量关系',
    unitLabel: '四上第 4 单元·速度×时间=路程',
    title: '往返行程大揭秘：原路返回只要几小时？',
    cardPreview: '去程 60 km/h × 4h · 返程 80 km/h',
    story:
      '公益货车给山区小学送图书：去时速度是 60 千米/时，用了 4 小时到达。卸完书后原路返回，道路畅通，速度提高到 80 千米/时。切换往返轨道看看，返回只需要几小时？',
    visual: {
      kind: 'mul-rule',
      scene: 'speed-roundtrip',
      goSpeed: 60,
      goHours: 4,
      returnSpeed: 80,
      speedUnit: '千米/时',
      timeUnit: '小时',
      distanceUnit: '千米'
    },
    answerMode: 'choice',
    questionPrompt: '去程速度 60 千米/时用了 4 小时，原路返回速度 80 千米/时，返回需要多少小时？',
    choiceOptions: [
      {
        id: 'a',
        label: '2 小时',
        isCorrect: false,
        feedback: '80 × 2 = 160 千米，还没走完去程的全长呢！先算出去程总路程是多少千米。'
      },
      {
        id: 'b',
        label: '4 小时',
        isCorrect: false,
        feedback: '返回速度比去程更快，走相同的路程花的时间一定会比 4 小时少哦！'
      },
      {
        id: 'c',
        label: '5 小时',
        isCorrect: false,
        feedback: '速度变快了，时间反而变长是不合理的哦！记住：路程一定时，速度越快时间越短。'
      },
      {
        id: 'd',
        label: '3 小时',
        isCorrect: true,
        feedback: '完全正确！先算总路程 60 × 4 = 240 千米，再算返回时间 240 ÷ 80 = 3 小时！'
      }
    ],
    verifiedFormula: '路程 = 60 × 4 = 240 千米 → 返回时间 = 240 ÷ 80 = 3 小时',
    stars: 3,
    errorTag: '行程往返未抓住路程相等求时间',
    hints: [
      '抓住关键词“原路返回”：去程和返程的总路程是完全一样的！',
      '第一步用「速度 × 时间 = 路程」算出去程总路程（60 × 4），第二步用「路程 ÷ 返程速度（80）」求返回时间。'
    ],
    breakdownSteps: [
      '第一步求总路程：速度 × 时间 = 路程 → 60 × 4 = 240（千米）。',
      '因为是原路返回，返程路程同样是 240 千米。',
      '第二步求返程时间：路程 ÷ 速度 = 时间 → 240 ÷ 80 = 3（小时）。'
    ]
  }),

  buildLevel({
    id: 'mulchart-10',
    mode: 'mul-rule',
    modeLabel: '四上·商场促销排雷',
    unitLabel: '四上第 4 单元·单价×数量=总价',
    title: '“买三送一”防坑战：带走 12 本最少花多少元？',
    cardPreview: '原价 16 元/本 · 买 3 送 1 · 共需 12 本',
    story:
      '书店科普绘本每本 16 元，周末推出「买 3 本送 1 本」活动！妈妈想给班级图书角一共带走 12 本绘本。点击上方打包台“+1 组（付3得4）”亲自装袋，算算最少要付多少钱！',
    visual: {
      kind: 'mul-rule',
      scene: 'promo-bundle',
      unitPrice: 16,
      buyCount: 3,
      freeCount: 1,
      needTotal: 12,
      itemName: '绘本'
    },
    answerMode: 'choice',
    questionPrompt: '每本 16 元，“买 3 本送 1 本”，一共带走 12 本最少要花多少钱？',
    choiceOptions: [
      {
        id: 'a',
        label: '192 元',
        isCorrect: false,
        feedback: '192 元是 12 × 16 按原价全付啦！快用打包台装袋，赠送的那几本是免费不用掏钱的！'
      },
      {
        id: 'b',
        label: '144 元',
        isCorrect: true,
        feedback: '排雷满分！每组付 3 本得 4 本，12 本刚好分成 3 组，只需付 3 × 3 = 9 本的钱：16 × 9 = 144 元！'
      },
      {
        id: 'c',
        label: '128 元',
        isCorrect: false,
        feedback: '128 元只付了 8 本的钱，买 8 本最多只能送 2 本（共 10 本），凑不够 12 本哦！'
      },
      {
        id: 'd',
        label: '176 元',
        isCorrect: false,
        feedback: '你只减掉了 1 本免费绘本（付 11 本）！每买 3 本就送 1 本，12 本里能享受好几组赠送呢！'
      }
    ],
    verifiedFormula: '12 ÷ (3 + 1) = 3 组，实付 3 × 3 = 9 本 → 16 × 9 = 144 元',
    stars: 3,
    errorTag: '买几送一促销未按分组计算实付数量',
    hints: [
      '把“买 3 送 1”捆成 1 个大礼包：每拿走 1 个礼包一共能得 4 本，但只需付 3 本的钱！',
      '先算 12 本一共需要拿几个“4 本礼包”（12 ÷ 4），再乘每个礼包要付的钱（16 × 3）！'
    ],
    breakdownSteps: [
      '把「买 3 送 1」看作 1 组：每组带走 3 + 1 = 4 本，实际只付 3 本的钱（16 × 3 = 48 元）。',
      '一共要带走 12 本，共需 12 ÷ 4 = 3 组。',
      '总花费 = 48 × 3 = 144 元（等价于实付 9 本 × 16 元 = 144 元，平均每本仅 12 元）！'
    ]
  }),

  // ==================== 专题三：单/复式条形统计图互动画图读数（mulchart-11 .. mulchart-15） ====================
  buildLevel({
    id: 'mulchart-11',
    mode: 'bar-chart',
    modeLabel: '四上·单式条形统计图',
    unitLabel: '四上第 7 单元·以一当二',
    title: '以一当二补画柱子：早餐最爱差几人？',
    cardPreview: '1 格代表 2 人 · 补画「牛奶」= 12 人',
    story:
      '四（1）班统计了最喜欢的早餐，纵轴每 1 格代表 2 人！统计表写着：包子 8 人、牛奶 12 人、豆浆 6 人、鸡蛋 10 人。请先点击「+2 / −2」把缺失的「牛奶」柱子拨到 12 人，再回答问题！',
    visual: {
      kind: 'bar-chart',
      chartType: 'single',
      chartTitle: '四（1）班最喜欢的早餐人数统计图',
      unit: '人',
      stepPerGrid: 2,
      maxGridValue: 14,
      categories: ['包子', '牛奶', '豆浆', '鸡蛋'],
      series: [
        {
          id: 'breakfast',
          name: '人数',
          tone: 'mint',
          values: [8, 12, 6, 10]
        }
      ],
      targetEdit: {
        seriesIndex: 0,
        categoryIndex: 1,
        initialValue: 2,
        targetValue: 12,
        prompt: '把「牛奶」柱子调到 12 人（纵轴每 1 格 = 2 人，应占 6 格）'
      },
      metric: { kind: 'max-minus-min', seriesIndex: 0 }
    },
    answerMode: 'keypad',
    questionPrompt: '补画完「牛奶」柱子后，喜欢人数最多的早餐比最少的多几人？',
    keypadLabel: '最多比最少多',
    keypadUnit: '人',
    keypadPlaceholder: '输入相差人数',
    commonMistakes: [
      {
        valueText: '3',
        feedback: '注意看纵轴刻度！两根柱子高度差了 3 个格子，但这里「以一当二」，每 1 格代表 2 人，3 格是 3 × 2 人哦！'
      },
      {
        valueText: '12',
        feedback: '12 人是喜欢牛奶的最多人数，别忘了还要减去最少的豆浆人数哦！'
      }
    ],
    verifiedFormula: '最多（牛奶 12 人）− 最少（豆浆 6 人）= 6 人（相差 3 格）',
    stars: 2,
    errorTag: '条形图以一当二时误将格数直接当人数',
    hints: [
      '先调准「牛奶」柱子到 12 人，再找出图里最高的那根柱子和最矮的那根柱子。',
      '读出最高柱子（牛奶）和最矮柱子（豆浆）对应的纵轴数值，用大数减去小数即可！'
    ],
    breakdownSteps: [
      '纵轴每 1 格代表 2 人，所以 12 人需要画 12 ÷ 2 = 6 格。',
      '观察四根柱子：最高是牛奶（12 人），最矮是豆浆（6 人）。',
      '人数差 = 12 − 6 = 6 人（图上高出 3 格，3 × 2 = 6 人）。'
    ]
  }),

  buildLevel({
    id: 'mulchart-12',
    mode: 'bar-chart',
    modeLabel: '四上·单式条形统计图',
    unitLabel: '四上第 7 单元·以一当五',
    title: '以一当五求总量：四天一共借出多少本书？',
    cardPreview: '1 格代表 5 本 · 补画「周二」= 35 本',
    story:
      '图书馆记录了四年级四天的借书量，每 1 格代表 5 本！已知周一 20 本、周二 35 本、周三 25 本、周四 30 本。请先把「周二」柱子调到 35 本，再算出四天借书总本数！',
    visual: {
      kind: 'bar-chart',
      chartType: 'single',
      chartTitle: '四年级周一至周四借阅图书数量统计图',
      unit: '本',
      stepPerGrid: 5,
      maxGridValue: 40,
      categories: ['周一', '周二', '周三', '周四'],
      series: [
        {
          id: 'books',
          name: '借阅量',
          tone: 'sky',
          values: [20, 35, 25, 30]
        }
      ],
      targetEdit: {
        seriesIndex: 0,
        categoryIndex: 1,
        initialValue: 10,
        targetValue: 35,
        prompt: '把「周二」柱子调到 35 本（每 1 格 = 5 本，应占 7 格）'
      },
      metric: { kind: 'sum-all', seriesIndex: 0 }
    },
    answerMode: 'keypad',
    questionPrompt: '补画完周二的柱子后，这四天一共借阅了多少本图书？',
    keypadLabel: '四天共借阅',
    keypadUnit: '本',
    keypadPlaceholder: '输入四天总本数',
    commonMistakes: [
      {
        valueText: '22',
        feedback: '22 是四根柱子一共占的总格数！每 1 格代表 5 本书，还要乘 5 哦！'
      },
      {
        valueText: '100',
        feedback: '再巧算凑整核对一下：20 + 30 = 50，35 + 25 等于 60 不是 50 哦！'
      },
      {
        valueText: '75',
        feedback: '是不是漏加了刚补画上去的周二 35 本？把四天全部加起来哦！'
      }
    ],
    verifiedFormula: '20 + 35 + 25 + 30 = (20 + 30) + (35 + 25) = 50 + 60 = 110 本',
    stars: 2,
    errorTag: '条形图求和漏算或误算格数',
    hints: [
      '先把「周二」柱子准确调到 35 本，确认四根柱子读数分别是 20、35、25、30。',
      '用加法凑整技巧：先把 20 和 30 凑成 50，再把 35 和 25 凑成 60，最后把两组加起来！'
    ],
    breakdownSteps: [
      '每 1 格代表 5 本，35 ÷ 5 = 7 格，将周二柱子拨到第 7 条网格线（35）。',
      '四天借书量分别为 20、35、25、30 本。',
      '凑整求和：(20 + 30) + (35 + 25) = 50 + 60 = 110 本。'
    ]
  }),

  buildLevel({
    id: 'mulchart-13',
    mode: 'bar-chart',
    modeLabel: '四上·单式条形统计图',
    unitLabel: '四上第 7 单元·以一当五读图判断',
    title: '环保回收读图官：格数与数量绝不混淆！',
    cardPreview: '1 格代表 5 千克 · 补画「五月」= 40 千克',
    story:
      '社区环保站统计了 3~6 月回收旧纸箱的重量（每 1 格代表 5 千克）：三月 15 千克、四月 25 千克、五月 40 千克、六月 35 千克。先补画「五月」柱子，再揪出唯一完全正确的分析！',
    visual: {
      kind: 'bar-chart',
      chartType: 'single',
      chartTitle: '社区环保站 3~6 月旧纸箱回收量统计图',
      unit: '千克',
      stepPerGrid: 5,
      maxGridValue: 45,
      categories: ['三月', '四月', '五月', '六月'],
      series: [
        {
          id: 'recycle',
          name: '回收重量',
          tone: 'amber',
          values: [15, 25, 40, 35]
        }
      ],
      targetEdit: {
        seriesIndex: 0,
        categoryIndex: 2,
        initialValue: 15,
        targetValue: 40,
        prompt: '把「五月」柱子调到 40 千克（每 1 格 = 5 千克，应占 8 格）'
      },
      metric: { kind: 'category-diff', seriesIndex: 0, catA: 2, catB: 0 }
    },
    answerMode: 'choice',
    questionPrompt: '补画完「五月」柱子后，下面哪一句读图分析完全正确？',
    choiceOptions: [
      {
        id: 'a',
        label: '五月比三月多回收 25 千克，柱子正好高出 5 个格子',
        isCorrect: true,
        feedback: '火眼金睛！五月 40 千克 − 三月 15 千克 = 25 千克，25 ÷ 5 = 5 格，格数和数量完全吻合！'
      },
      {
        id: 'b',
        label: '每 1 格代表 10 千克，四个月总共回收 100 千克',
        isCorrect: false,
        feedback: '看看纵轴刻度 0, 5, 10, 15… 每 1 格代表的是 5 千克，不是 10 千克哦！'
      },
      {
        id: 'c',
        label: '六月是回收量最多的月份，比四月多 15 千克',
        isCorrect: false,
        feedback: '补画完五月（40 千克）后，五月比六月（35 千克）还高，而且六月只比四月多 10 千克呢！'
      },
      {
        id: 'd',
        label: '五月比三月多回收 5 千克，因为柱子正好高了 5 格',
        isCorrect: false,
        feedback: '掉进“以一当五”陷阱啦！柱子高了 5 格，但每 1 格代表 5 千克，应该是 5 × 5 千克哦！'
      }
    ],
    verifiedFormula: '五月 40 − 三月 15 = 25 千克（25 ÷ 5 = 5 格）',
    stars: 3,
    errorTag: '以一当五条形图把相差格数误作相差数量',
    hints: [
      '先调准「五月」到 40 千克，再盯紧纵轴刻度：相邻两条网格线之间相差 5 千克！',
      '逐项验算：看看哪一项同时把“相差多少千克”和“高出几个格子”都说对了。'
    ],
    breakdownSteps: [
      '纵轴刻度为 0, 5, 10, 15…，每 1 格代表 5 千克，五月 40 千克占 8 格。',
      '对比三月（15 千克，3 格）和五月（40 千克，8 格）：高出 8 − 3 = 5 格。',
      '5 格 × 5 千克/格 = 25 千克，因此五月比三月多回收 25 千克！'
    ]
  }),

  buildLevel({
    id: 'mulchart-14',
    mode: 'bar-chart',
    modeLabel: '四下·复式条形统计图',
    unitLabel: '四下第 8 单元·复式双柱对比',
    title: '复式条形图首秀：哪个社团男女生相差最多？',
    cardPreview: '男女生双柱并排 · 补画合唱团女生 = 24 人',
    story:
      '欢迎来到四下重头戏——复式条形统计图！蓝色柱代表男生，珊瑚粉柱代表女生，每 1 格代表 4 人。请先把「合唱团·女生」柱子拨到 24 人，再找出男女生人数相差最多的社团相差多少人！',
    visual: {
      kind: 'bar-chart',
      chartType: 'grouped',
      chartTitle: '四年级社团男女生报名人数复式统计图',
      unit: '人',
      stepPerGrid: 4,
      maxGridValue: 28,
      categories: ['编程社', '合唱团', '轮滑社', '美术社'],
      series: [
        {
          id: 'boys',
          name: '男生',
          tone: 'sky',
          values: [20, 8, 16, 12]
        },
        {
          id: 'girls',
          name: '女生',
          tone: 'coral',
          values: [12, 24, 16, 20]
        }
      ],
      targetEdit: {
        seriesIndex: 1,
        categoryIndex: 1,
        initialValue: 12,
        targetValue: 24,
        prompt: '把「合唱团 · 女生」粉柱调到 24 人（每 1 格 = 4 人，应占 6 格）'
      },
      metric: { kind: 'max-series-diff' }
    },
    answerMode: 'keypad',
    questionPrompt: '补画完合唱团女生柱子后，男女生人数相差最多的那个社团，相差多少人？',
    keypadLabel: '最大相差人数',
    keypadUnit: '人',
    keypadPlaceholder: '输入男女生最大人数差',
    commonMistakes: [
      {
        valueText: '8',
        feedback: '8 人是编程社和美术社的男女生差哦！再看一眼刚调高的「合唱团」双柱高度差，是不是悬殊得多？'
      },
      {
        valueText: '4',
        feedback: '4 是合唱团双柱相差的格子数！别忘看纵轴每 1 格代表 4 人，4 格是 4 × 4 人哦！'
      },
      {
        valueText: '24',
        feedback: '24 是合唱团女生的人数，题目问的是男生和女生「相差」多少人，要减去合唱团男生 8 人哦！'
      }
    ],
    verifiedFormula: '合唱团：女生 24 人 − 男生 8 人 = 16 人（四社团差值 8 / 16 / 0 / 8）',
    stars: 3,
    errorTag: '复式条形图双柱横向差值漏读图例或刻度',
    hints: [
      '先调准「合唱团·女生」到 24 人，再横向扫一遍 4 组并排双柱：哪一组两根柱子的高低落差最明显？',
      '找到高低落差最大的「合唱团」，读出女生柱子和男生柱子的数值，大数减小数即可！'
    ],
    breakdownSteps: [
      '先看图例区分：蓝柱是男生、粉柱是女生，每 1 格代表 4 人。',
      '逐组算差值：编程社 20−12=8 人，合唱团 24−8=16 人，轮滑社 16−16=0 人，美术社 20−12=8 人。',
      '因此男女生相差最多的是合唱团，相差 16 人！'
    ]
  }),

  buildLevel({
    id: 'mulchart-15',
    mode: 'bar-chart',
    modeLabel: '四下·复式条形统计图',
    unitLabel: '四下第 8 单元·复式总和与趋势',
    title: '收官压轴：两班四季阅读量谁更胜一筹？',
    cardPreview: '一班 vs 二班双柱 · 补画三季度一班 = 60 本',
    story:
      '四年级收官压轴关！这是四（1）班与四（2）班四个季度共读本数的复式条形统计图（每 1 格代表 10 本）。先补画「第三季度·四（1）班」到 60 本，再汇总两班全年数据选出唯一正确结论！',
    visual: {
      kind: 'bar-chart',
      chartType: 'grouped',
      chartTitle: '四（1）班与四（2）班四个季度共读本数统计图',
      unit: '本',
      stepPerGrid: 10,
      maxGridValue: 70,
      categories: ['第一季度', '第二季度', '第三季度', '第四季度'],
      series: [
        {
          id: 'class1',
          name: '四（1）班',
          tone: 'mint',
          values: [30, 50, 60, 40]
        },
        {
          id: 'class2',
          name: '四（2）班',
          tone: 'sky',
          values: [40, 40, 50, 60]
        }
      ],
      targetEdit: {
        seriesIndex: 0,
        categoryIndex: 2,
        initialValue: 30,
        targetValue: 60,
        prompt: '把「第三季度 · 四（1）班」薄荷柱调到 60 本（每 1 格 = 10 本，占 6 格）'
      },
      metric: { kind: 'series-total-compare' }
    },
    answerMode: 'choice',
    questionPrompt: '补画完第三季度四（1）班柱子后，对比两班全年阅读数据，哪项结论完全正确？',
    choiceOptions: [
      {
        id: 'a',
        label: '四（1）班全年一共读了 190 本，比四（2）班多 10 本',
        isCorrect: false,
        feedback: '把两个班的数据看反啦！算一算薄荷柱四（1）班：30 + 50 + 60 + 40 等于多少本呢？'
      },
      {
        id: 'b',
        label: '两个班在第三季度阅读量相同，都是 50 本',
        isCorrect: false,
        feedback: '第三季度补画完后，四（1）班是 60 本，四（2）班是 50 本，一班高出 1 格哦！'
      },
      {
        id: 'c',
        label: '两个班每个季度的阅读量都在不断下降',
        isCorrect: false,
        feedback: '看看四（2）班的晴空柱：40 → 40 → 50 → 60，一路稳步上升，可没有下降哦！'
      },
      {
        id: 'd',
        label: '四（2）班全年共读 190 本，比四（1）班的 180 本多 10 本',
        isCorrect: true,
        feedback: '完美收官！一班 30+50+60+40=180 本，二班 40+40+50+60=190 本，二班全年多 10 本！'
      }
    ],
    verifiedFormula: '一班 30+50+60+40=180 本，二班 40+40+50+60=190 本，二班多 10 本',
    stars: 3,
    errorTag: '复式条形图分系列汇总与图例看反',
    hints: [
      '先调准「第三季度·四（1）班」到 60 本，再按图例颜色分别把两个班 4 个季度的数据加起来。',
      '四（1）班只加薄荷色柱（30+50+60+40），四（2）班只加晴空色柱（40+40+50+60），比一比两个总和谁更大！'
    ],
    breakdownSteps: [
      '看清图例：薄荷绿是四（1）班，晴空蓝是四（2）班，每 1 格代表 10 本。',
      '四（1）班全年总计：30 + 50 + 60 + 40 = 180（本）；四（2）班全年总计：40 + 40 + 50 + 60 = 190（本）。',
      '190 − 180 = 10（本），四（2）班全年多 10 本，且第四季度保持上升趋势！'
    ]
  })
];
