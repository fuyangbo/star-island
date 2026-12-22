export type FractionDecimalCategory =
  | 'decimal-sense'
  | 'unit-shift'
  | 'same-denom'
  | 'bridge-equiv';

export interface FractionDecimalCategoryMeta {
  id: FractionDecimalCategory;
  label: string;
  shortLabel: string;
  description: string;
  isBridgeGrade5?: boolean;
}

export interface FractionStep1Option {
  id: 'a' | 'b' | 'c';
  label: string;
  isCorrect: boolean;
  feedback: string;
}

export type FractionVisualModel =
  | {
      kind: 'ten-bar';
      totalParts: 10;
      shadedParts: number;
      /** 完整涂满的整条个数（用于 1又4/10 这类带分数） */
      wholeBars?: number;
    }
  | {
      kind: 'hundred-grid';
      totalParts: 100;
      shadedParts: number;
    }
  | {
      kind: 'decimal-jump';
      startValueText: string;
      startUnit: string;
      targetUnit: string;
      operation: 'divide' | 'multiply';
      factor: 10 | 100 | 1000;
      shiftSteps: 1 | 2 | 3;
      direction: 'left' | 'right';
    }
  | {
      kind: 'same-denom-bar';
      denom: number;
      partA: number;
      partB: number;
      operation: 'add' | 'sub-from-one';
      labelA: string;
      labelB: string;
    }
  | {
      kind: 'equiv-bars';
      topDenom: number;
      topNum: number;
      bottomDenom: number;
      bottomNum: number;
      groupSize: number;
    }
  | {
      kind: 'common-denom-bars';
      operation: 'add' | 'sub';
      firstDenom: number;
      firstNum: number;
      secondDenom: number;
      secondNum: number;
      commonDenom: number;
      convertedFirstNum: number;
    };

/** 精确有理数真值定义（供单元测试无浮点误差校验） */
export type FractionTruthSpec =
  | { kind: 'ratio'; numerator: number; denominator: number }
  | { kind: 'decimal-scale'; baseNumerator: number; baseDenominator: number; factor: number; op: 'mul' | 'div' }
  | { kind: 'same-denom-sum-num'; a: number; b: number }
  | { kind: 'one-minus-num'; denom: number; subNum: number }
  | { kind: 'same-denom-decimal'; a: number; b: number; denom: number }
  | { kind: 'reduce-num'; num: number; denom: number; divisor: number }
  | { kind: 'common-sum-num'; n1: number; d1: number; n2: number; d2: number; targetDenom: number }
  | { kind: 'common-reduced-num'; n1: number; d1: number; n2: number; d2: number; op: 'add' | 'sub' }
  | { kind: 'common-reduced-denom'; n1: number; d1: number; n2: number; d2: number; op: 'add' | 'sub' };

export interface FractionDecimalLevel {
  id: string;
  category: FractionDecimalCategory;
  categoryLabel: string;
  unitLabel: string;
  /** 是否属于升五衔接拓展关卡 */
  isBridgeGrade5: boolean;
  title: string;
  /** 卡片预览文案（严禁剧透最终答案） */
  cardPreview: string;
  /** 情境题干 */
  story: string;
  /** 可视化模型配置 */
  visual: FractionVisualModel;
  /** 交互按钮文案（切分对比 / 跳步演示 / 合并动画） */
  transformBtnLabel: string;
  transformActiveLabel: string;
  /** Step 1 提示与 3 选 1 选项 */
  step1Prompt: string;
  step1Options: [FractionStep1Option, FractionStep1Option, FractionStep1Option];
  /** Step 2 数字键盘输入配置 */
  step2Label: string;
  step2Unit: string;
  step2Placeholder: string;
  allowDecimal: boolean;
  /** 精确数学真值 */
  truthSpec: FractionTruthSpec;
  answerValue: number;
  answerText: string;
  /** 通关后图形验证表达式 */
  verifiedFormula: string;
  stars: number;
  step1ErrorTag: string;
  step2ErrorTag: string;
  /** 不剧透思路锦囊 */
  hint: string;
  /** 通关分步复盘 */
  breakdownSteps: string[];
}

export interface FractionAnswerCheck {
  ok: boolean;
  empty?: boolean;
  invalid?: boolean;
  hasTrailingZeros?: boolean;
  userValue: number | null;
  feedback: string;
}

export const FRACTION_DECIMAL_CATEGORIES: readonly FractionDecimalCategoryMeta[] = [
  {
    id: 'decimal-sense',
    label: '四下小数意义',
    shortLabel: '四下小数意义',
    description: '通过十格条与百格方阵建立十分之一、百分之一与小数的直观桥梁'
  },
  {
    id: 'unit-shift',
    label: '单位与移点',
    shortLabel: '单位与移点',
    description: '掌握厘米/米、克/千克名数换算与小数点左右移动规律'
  },
  {
    id: 'same-denom',
    label: '同分母运算',
    shortLabel: '同分母运算',
    description: '分母不变分子相加减，攻克「1 减几分之几」与分数转小数'
  },
  {
    id: 'bridge-equiv',
    label: '升五通分约分',
    shortLabel: '升五通分约分',
    description: '双分数条对齐直观约分，大格切小格体验异分母通分入门',
    isBridgeGrade5: true
  }
] as const;

export const FRACTION_DECIMAL_LEVELS: readonly FractionDecimalLevel[] = [
  // ==================== 1. 四下核心：小数的意义与十分/百分网格（4 关） ====================
  {
    id: 'frac-dec-1',
    category: 'decimal-sense',
    categoryLabel: '四下小数意义',
    unitLabel: '四下·小数的意义·十分网格',
    isBridgeGrade5: false,
    title: '十格条里的一位小数',
    cardPreview: '把 1 平均分 10 份 · 涂色 3 份',
    story:
      '小羊驼把 1 整条薄荷巧克力平均切成了 10 小格，给其中 3 小格涂上了果酱。先用分数表示涂色部分，再把它写成一位小数吧！',
    visual: { kind: 'ten-bar', totalParts: 10, shadedParts: 3 },
    transformBtnLabel: '🔍 切分对比：看每 1 小格大小',
    transformActiveLabel: '✓ 已标出每 1 小格 = 1/10（0.1）',
    step1Prompt: '第 1 步：把 1 平均分成 10 份，涂色的 3 份用分数怎么表示？',
    step1Options: [
      {
        id: 'a',
        label: '3/10',
        isCorrect: true,
        feedback: '太准了！总份数 10 写分母，涂色份数 3 写分子。现在把 3 个 0.1 写成小数吧！'
      },
      {
        id: 'b',
        label: '3/100',
        isCorrect: false,
        feedback: '数一数总份数哦：这条巧克力一共平均分成了 10 格，不是 100 格。'
      },
      {
        id: 'c',
        label: '1/3',
        isCorrect: false,
        feedback: '分母应该是总份数，分子才是涂色份数，别把 3 放到分母去了。'
      }
    ],
    step2Label: '第 2 步：把涂色部分写成小数 =',
    step2Unit: '',
    step2Placeholder: '输入一位小数',
    allowDecimal: true,
    truthSpec: { kind: 'ratio', numerator: 3, denominator: 10 },
    answerValue: 0.3,
    answerText: '0.3',
    verifiedFormula: '3/10 = 0.3',
    stars: 2,
    step1ErrorTag: '十分位分数读写混淆',
    step2ErrorTag: '十分之几改写一位小数失误',
    hint: '每一小格代表十分之一也就是零点一，三个这样的单位合起来写成「零点几」？',
    breakdownSteps: [
      '把单位「1」平均分成 10 份，每份是 1/10，也就是 0.1。',
      '涂色了 3 份，即 3 个 0.1，所以 3/10 = 0.3。'
    ]
  },
  {
    id: 'frac-dec-2',
    category: 'decimal-sense',
    categoryLabel: '四下小数意义',
    unitLabel: '四下·小数的意义·百格方阵',
    isBridgeGrade5: false,
    title: '百格方阵与两位小数',
    cardPreview: '10×10 百格图 · 涂色 25 格',
    story:
      '正方形大画板被平均分成了 100 个小方格（每列 10 格），小羊驼涂满了 2 整列又多 5 格，一共 25 小格。请先把涂色部分写成百分数形式的分数，再写成小数！',
    visual: { kind: 'hundred-grid', totalParts: 100, shadedParts: 25 },
    transformBtnLabel: '🔍 切分对比：高亮每 10 格一列',
    transformActiveLabel: '✓ 已高亮：每满 1 整列 = 10 格（十分位）',
    step1Prompt: '第 1 步：这 25 个小方格占整个百格图的几分之几？',
    step1Options: [
      {
        id: 'a',
        label: '25/10',
        isCorrect: false,
        feedback: '大正方形里一共有 100 个小方格，分母应该是 100 而不是 10 哦。'
      },
      {
        id: 'b',
        label: '25/100',
        isCorrect: true,
        feedback: '非常棒！分母 100 表示两位小数。2 整列放十分位，零散 5 格放百分位，试试写出这个小数！'
      },
      {
        id: 'c',
        label: '2/50',
        isCorrect: false,
        feedback: '数清楚涂色总数是 25 格，总格数是 100 格哦。'
      }
    ],
    step2Label: '第 2 步：把 25/100 写成两位小数 =',
    step2Unit: '',
    step2Placeholder: '输入两位小数',
    allowDecimal: true,
    truthSpec: { kind: 'ratio', numerator: 25, denominator: 100 },
    answerValue: 0.25,
    answerText: '0.25',
    verifiedFormula: '25/100 = 0.25',
    stars: 2,
    step1ErrorTag: '百分位分母误写为10',
    step2ErrorTag: '百分之几十几改写两位小数失误',
    hint: '分母是一百对应小数点后两位：整列数写在十分位，多出的零散格写在百分位。',
    breakdownSteps: [
      '把「1」平均分成 100 份，1 份是 1/100 = 0.01。',
      '25 格里有 2 个 0.1 和 5 个 0.01，合起来就是 25/100 = 0.25。'
    ]
  },
  {
    id: 'frac-dec-3',
    category: 'decimal-sense',
    categoryLabel: '四下小数意义',
    unitLabel: '四下·小数的意义·0占位防错',
    isBridgeGrade5: false,
    title: '百格图里的 0 占位哨兵',
    cardPreview: '100 格里涂 7 格 · 别漏十分位的 0',
    story:
      '百格方阵中只涂色了 7 个小方格，连 1 整列（10 格）都还没涂满！先选出对应的分数，再写出正确的两位小数。',
    visual: { kind: 'hundred-grid', totalParts: 100, shadedParts: 7 },
    transformBtnLabel: '🔍 切分对比：看是否满 1 整列',
    transformActiveLabel: '✓ 满 1 列才是 0.1，这里不满 1 列，十分位要写 0',
    step1Prompt: '第 1 步：百格图中涂色的 7 个小格用分数表示是？',
    step1Options: [
      {
        id: 'a',
        label: '7/10',
        isCorrect: false,
        feedback: '7/10 要涂满 7 整列（70 个小格），这里只有 7 个小格哦。'
      },
      {
        id: 'b',
        label: '70/100',
        isCorrect: false,
        feedback: '数一数涂色格子：只有第一列里的 7 格，没有 70 格。'
      },
      {
        id: 'c',
        label: '7/100',
        isCorrect: true,
        feedback: '观察真仔细！7 格连 1 整列都没满，写成小数时十分位一定要请“0 哨兵”来占位！'
      }
    ],
    step2Label: '第 2 步：把 7/100 写成小数 =',
    step2Unit: '',
    step2Placeholder: '注意十分位占位',
    allowDecimal: true,
    truthSpec: { kind: 'ratio', numerator: 7, denominator: 100 },
    answerValue: 0.07,
    answerText: '0.07',
    verifiedFormula: '7/100 = 0.07',
    stars: 3,
    step1ErrorTag: '十分位与百分位视觉混淆',
    step2ErrorTag: '两位小数遗漏十分位0占位',
    hint: '分母是一百说明小数点后面必须有两位数字，不满一列时十分位记得补零占位。',
    breakdownSteps: [
      '百格图 1 小格是 0.01，7 小格就是 7/100。',
      '十分位不够 1 列要写 0 占位，百分位写 7，因此 7/100 = 0.07（不是 0.7）。'
    ]
  },
  {
    id: 'frac-dec-4',
    category: 'decimal-sense',
    categoryLabel: '四下小数意义',
    unitLabel: '四下·小数的意义·大于1的小数',
    isBridgeGrade5: false,
    title: '满 1 整条再加十分之几',
    cardPreview: '1 整条 + 第 2 条里的 4 格',
    story:
      '实验台上有两条完全一样的十格能量条：第 1 条全部涂满表示整数「1」，第 2 条涂了 4 小格。把它们合起来写成带分数和小数！',
    visual: { kind: 'ten-bar', totalParts: 10, shadedParts: 4, wholeBars: 1 },
    transformBtnLabel: '🔍 切分对比：看整数部分与小数部分',
    transformActiveLabel: '✓ 第 1 条满 10/10 = 1，第 2 条为 4/10',
    step1Prompt: '第 1 步：这两条能量条合起来用带分数怎么表示？',
    step1Options: [
      {
        id: 'a',
        label: '1又4/10',
        isCorrect: true,
        feedback: '非常准确！1 整条是整数部分 1，剩下的 4 格是 4/10。合起来写成小数是多少呢？'
      },
      {
        id: 'b',
        label: '1又4/100',
        isCorrect: false,
        feedback: '第 2 条能量条平均分成了 10 份而不是 100 份哦。'
      },
      {
        id: 'c',
        label: '4/10',
        isCorrect: false,
        feedback: '别忘了前面还有 1 整条涂满的能量条（整数 1）哦！'
      }
    ],
    step2Label: '第 2 步：把 1又4/10 写成小数 =',
    step2Unit: '',
    step2Placeholder: '输入带整数的小数',
    allowDecimal: true,
    truthSpec: { kind: 'ratio', numerator: 14, denominator: 10 },
    answerValue: 1.4,
    answerText: '1.4',
    verifiedFormula: '1又4/10 = 1.4',
    stars: 3,
    step1ErrorTag: '带分数遗漏整数部分',
    step2ErrorTag: '大于1的带分数改写小数失误',
    hint: '整条的数量写在小数点左边作个位，零散的十分之几写在小数点右边作十分位。',
    breakdownSteps: [
      '第 1 条满 10 格就是 1，第 2 条涂 4 格是 4/10 = 0.4。',
      '整数部分和小数部分合起来：1 + 0.4 = 1.4。'
    ]
  },

  // ==================== 2. 四下核心：名数换算与小数点搬家（3 关） ====================
  {
    id: 'frac-unit-1',
    category: 'unit-shift',
    categoryLabel: '单位与移点',
    unitLabel: '四下·小数点移动·长度单位换算',
    isBridgeGrade5: false,
    title: '厘米变米：小数点向左跳',
    cardPreview: '35 厘米 = ? 米（进率 100）',
    story:
      '小羊驼剪下了一段长 35 厘米的彩带。已知 1 米 = 100 厘米，把「低级单位厘米」改写成「高级单位米」，结果是多少米？',
    visual: {
      kind: 'decimal-jump',
      startValueText: '35',
      startUnit: '厘米',
      targetUnit: '米',
      operation: 'divide',
      factor: 100,
      shiftSteps: 2,
      direction: 'left'
    },
    transformBtnLabel: '🔍 跳步演示：看进率与移动方向',
    transformActiveLabel: '✓ 厘米 → 米（除以 100）：小数点向左跳 2 步',
    step1Prompt: '第 1 步：把 35 厘米换算成「米」，应该怎样列式并移动小数点？',
    step1Options: [
      {
        id: 'a',
        label: '35 × 100（小数点向右移 2 位）',
        isCorrect: false,
        feedback: '厘米比米小，35 厘米不到 1 米，数值应该变小而不是变大哦。'
      },
      {
        id: 'b',
        label: '35 ÷ 100（小数点向左移 2 位）',
        isCorrect: true,
        feedback: '口诀用得真顺！低变高除以进率 100，小数点从 5 后面向左跳 2 步，整数部分补 0。'
      },
      {
        id: 'c',
        label: '35 ÷ 10（小数点向左移 1 位）',
        isCorrect: false,
        feedback: '1 米 = 100 厘米，不是 10 厘米，所以进率是 100 要移动 2 位哦。'
      }
    ],
    step2Label: '第 2 步：35 厘米 =',
    step2Unit: '米',
    step2Placeholder: '输入换算后的米数',
    allowDecimal: true,
    truthSpec: { kind: 'decimal-scale', baseNumerator: 35, baseDenominator: 1, factor: 100, op: 'div' },
    answerValue: 0.35,
    answerText: '0.35',
    verifiedFormula: '35 厘米 = 35 ÷ 100 = 0.35 米',
    stars: 3,
    step1ErrorTag: '长度单位进率或移点方向混淆',
    step2ErrorTag: '除以100小数点左移两位失误',
    hint: '把小数点放在个位数字右侧，向左跳过两位后前面没有整数了，记得用零补足个位。',
    breakdownSteps: [
      '低级单位（厘米）换算成高级单位（米），要除以进率 100。',
      '35.0 的小数点向左移动 2 位，整数部分写 0 占位，得到 0.35 米。'
    ]
  },
  {
    id: 'frac-unit-2',
    category: 'unit-shift',
    categoryLabel: '单位与移点',
    unitLabel: '四下·小数点移动·质量单位换算',
    isBridgeGrade5: false,
    title: '克变千克：左跳三步巧化简',
    cardPreview: '650 克 = ? 千克（进率 1000）',
    story:
      '厨房电子秤上放着一袋 650 克的葡萄干。已知 1 千克 = 1000 克，把它改写成用「千克」作单位的小数是多少？',
    visual: {
      kind: 'decimal-jump',
      startValueText: '650',
      startUnit: '克',
      targetUnit: '千克',
      operation: 'divide',
      factor: 1000,
      shiftSteps: 3,
      direction: 'left'
    },
    transformBtnLabel: '🔍 跳步演示：看进率 1000 左跳 3 步',
    transformActiveLabel: '✓ 克 → 千克（除以 1000）：小数点向左跳 3 步',
    step1Prompt: '第 1 步：把 650 克换算成「千克」，小数点应该怎么移动？',
    step1Options: [
      {
        id: 'a',
        label: '除以 100，向左移 2 位',
        isCorrect: false,
        feedback: '1 千克 = 1000 克，有 3 个零，所以要移动 3 位哦。'
      },
      {
        id: 'b',
        label: '乘 1000，向右移 3 位',
        isCorrect: false,
        feedback: '克换成千克是从小单位到大单位，应该用除法，小数点向左移。'
      },
      {
        id: 'c',
        label: '除以 1000，向左移 3 位',
        isCorrect: true,
        feedback: '完全正确！把 650 的小数点向左跳 3 位，别忘了小数末尾的 0 还可以根据小数性质去掉哦！'
      }
    ],
    step2Label: '第 2 步：650 克 =',
    step2Unit: '千克',
    step2Placeholder: '输入换算后的千克数',
    allowDecimal: true,
    truthSpec: { kind: 'decimal-scale', baseNumerator: 650, baseDenominator: 1, factor: 1000, op: 'div' },
    answerValue: 0.65,
    answerText: '0.65',
    verifiedFormula: '650 克 = 650 ÷ 1000 = 0.65 千克',
    stars: 3,
    step1ErrorTag: '克与千克进率1000移动位数失误',
    step2ErrorTag: '除以1000左移三位或化简失误',
    hint: '从最右边数字后面向左数三位点上小数点，个位补零，小数最末尾的零可以省略。',
    breakdownSteps: [
      '1 千克 = 1000 克，克变千克需要除以 1000，小数点向左移动 3 位。',
      '650 ÷ 1000 = 0.650，根据小数的性质去掉末尾的 0，最简写成 0.65 千克。'
    ]
  },
  {
    id: 'frac-unit-3',
    category: 'unit-shift',
    categoryLabel: '单位与移点',
    unitLabel: '四下·小数点移动·扩大100倍',
    isBridgeGrade5: false,
    title: '百张贴纸叠多厚（× 100）',
    cardPreview: '0.48 × 100 = ?（向右移点）',
    story:
      '一张星空贴纸厚 0.48 毫米。如果把 100 张完全相同的贴纸整齐叠在一起，总厚度是多少毫米？',
    visual: {
      kind: 'decimal-jump',
      startValueText: '0.48',
      startUnit: '毫米/张',
      targetUnit: '毫米（100 张）',
      operation: 'multiply',
      factor: 100,
      shiftSteps: 2,
      direction: 'right'
    },
    transformBtnLabel: '🔍 跳步演示：看 × 100 右跳 2 步',
    transformActiveLabel: '✓ 扩大到原数的 100 倍：小数点向右跳 2 步',
    step1Prompt: '第 1 步：计算 0.48 × 100，小数点应该向哪边移动几位？',
    step1Options: [
      {
        id: 'a',
        label: '向右移动 2 位',
        isCorrect: true,
        feedback: '抓得准！乘 100 就是把原数扩大到 100 倍，小数点向右跳 2 步，跳过十分位和百分位！'
      },
      {
        id: 'b',
        label: '向左移动 2 位',
        isCorrect: false,
        feedback: '100 张贴纸肯定比 1 张厚得多，向左移动会越变越小哦。'
      },
      {
        id: 'c',
        label: '向右移动 1 位',
        isCorrect: false,
        feedback: '乘 10 才向右移 1 位，这里是乘 100（两个 0），要移动 2 位。'
      }
    ],
    step2Label: '第 2 步：0.48 × 100 =',
    step2Unit: '毫米',
    step2Placeholder: '输入总厚度',
    allowDecimal: true,
    truthSpec: { kind: 'decimal-scale', baseNumerator: 48, baseDenominator: 100, factor: 100, op: 'mul' },
    answerValue: 48,
    answerText: '48',
    verifiedFormula: '0.48 × 100 = 48 毫米',
    stars: 3,
    step1ErrorTag: '乘100小数点移动方向或位数错误',
    step2ErrorTag: '小数点右移后前导0未去掉',
    hint: '把小数点往右跳过两位数字后，最前面的无效零去掉，变成一个整数。',
    breakdownSteps: [
      '计算 0.48 × 100，小数点向右移动 2 位，分别越过 4 和 8。',
      '去掉最高位多余的 0，得到总厚度 48 毫米。'
    ]
  },

  // ==================== 3. 四下核心：同分母分数加减与 1 减几分之几（3 关） ====================
  {
    id: 'frac-same-1',
    category: 'same-denom',
    categoryLabel: '同分母运算',
    unitLabel: '四下·分数直观运算·同分母加法',
    isBridgeGrade5: false,
    title: '披萨八等分合并计',
    cardPreview: '3/8 + 2/8 = ?/8',
    story:
      '一张水果披萨平均切成了 8 块。上午吃了 3/8，下午又吃了 2/8。看分数条想一想，一共吃了这张披萨的八分之几？',
    visual: {
      kind: 'same-denom-bar',
      denom: 8,
      partA: 3,
      partB: 2,
      operation: 'add',
      labelA: '上午 3/8',
      labelB: '下午 2/8'
    },
    transformBtnLabel: '🔍 合并演示：把两次吃的拼一起',
    transformActiveLabel: '✓ 已合并：每块还是 1/8，数数一共占几块',
    step1Prompt: '第 1 步：计算 3/8 + 2/8 时，下面哪条法则才正确？',
    step1Options: [
      {
        id: 'a',
        label: '分子相加，分母也相加（分母变 16）',
        isCorrect: false,
        feedback: '披萨一直都是 8 等分，每块大小没有变小，分母千万不能相加哦！'
      },
      {
        id: 'b',
        label: '分母不变，只把分子相加（3 + 2）',
        isCorrect: true,
        feedback: '答对了！分数单位都是 1/8，3 个 1/8 加 2 个 1/8，只要把分子加起来就行。'
      },
      {
        id: 'c',
        label: '分子相乘，分母不变',
        isCorrect: false,
        feedback: '上午和下午合起来求总数要用加法，不是乘法哦。'
      }
    ],
    step2Label: '第 2 步：3/8 + 2/8 = □ / 8，请填分子 =',
    step2Unit: '/ 8',
    step2Placeholder: '输入分子',
    allowDecimal: false,
    truthSpec: { kind: 'same-denom-sum-num', a: 3, b: 2 },
    answerValue: 5,
    answerText: '5',
    verifiedFormula: '3/8 + 2/8 = 5/8',
    stars: 2,
    step1ErrorTag: '同分母加法误将分母相加',
    step2ErrorTag: '同分母加法分子计算失误',
    hint: '分母八保持不变，只要把上午吃的份数和下午吃的份数加在一起。',
    breakdownSteps: [
      '同分母分数相加：分母 8 不变（每份大小不变），分子 3 + 2 = 5。',
      '所以一共吃了 5/8 张披萨。'
    ]
  },
  {
    id: 'frac-same-2',
    category: 'same-denom',
    categoryLabel: '同分母运算',
    unitLabel: '四下·分数直观运算·1减几分之几',
    isBridgeGrade5: false,
    title: '把「1」切开再做减法',
    cardPreview: '1 - 3/7 = ?/7',
    story:
      '小羊驼有一整块长条奶酪（看作「1」），平均分成 7 份后分享出去了 3/7。剩下的部分占整块奶酪的七分之几？',
    visual: {
      kind: 'same-denom-bar',
      denom: 7,
      partA: 7,
      partB: 3,
      operation: 'sub-from-one',
      labelA: '整块 1（7 格）',
      labelB: '送出 3/7'
    },
    transformBtnLabel: '🔍 切分演示：把「1」切成 7 等份',
    transformActiveLabel: '✓ 已切分：1 = 7/7，虚线框是拿走的 3 格',
    step1Prompt: '第 1 步：计算 1 - 3/7 时，最关键的第一步是把「1」改写成？',
    step1Options: [
      {
        id: 'a',
        label: '改写成 1/7',
        isCorrect: false,
        feedback: '1/7 只是 7 份里的 1 小份，整块「1」应该包含全部 7 份哦。'
      },
      {
        id: 'b',
        label: '改写成 3/7',
        isCorrect: false,
        feedback: '3/7 是要减掉的部分，不是整块「1」。'
      },
      {
        id: 'c',
        label: '改写成 7/7',
        isCorrect: true,
        feedback: '太聪明了！减数的分母是 7，我们就把「1」变成 7/7，这样分母相同就能直接相减啦！'
      }
    ],
    step2Label: '第 2 步：1 - 3/7 = □ / 7，请填分子 =',
    step2Unit: '/ 7',
    step2Placeholder: '输入剩下份数',
    allowDecimal: false,
    truthSpec: { kind: 'one-minus-num', denom: 7, subNum: 3 },
    answerValue: 4,
    answerText: '4',
    verifiedFormula: '1 - 3/7 = 7/7 - 3/7 = 4/7',
    stars: 3,
    step1ErrorTag: '1减几分之几不会转化1',
    step2ErrorTag: '1减几分之几分子相减失误',
    hint: '把整块看成七份，拿走三份后，数一数还剩下几份亮着的小格。',
    breakdownSteps: [
      '看减数的分母是 7，先把整数 1 写成 7/7。',
      '7/7 - 3/7 = (7 - 3)/7 = 4/7，所以还剩 4 份。'
    ]
  },
  {
    id: 'frac-same-3',
    category: 'same-denom',
    categoryLabel: '同分母运算',
    unitLabel: '四下·分数与小数桥梁·十分之几相加',
    isBridgeGrade5: false,
    title: '分数加法变身小数尺',
    cardPreview: '5/10 + 3/10 = ?（写成小数）',
    story:
      '两段彩绳的长度分别是 5/10 米和 3/10 米。先把它们接在一起算出是十分之几米，再用小数写出总长度！',
    visual: {
      kind: 'same-denom-bar',
      denom: 10,
      partA: 5,
      partB: 3,
      operation: 'add',
      labelA: '第一段 5/10',
      labelB: '第二段 3/10'
    },
    transformBtnLabel: '🔍 合并演示：拼接十分格彩绳',
    transformActiveLabel: '✓ 已拼接：共占十格条中的几格，就是零点几',
    step1Prompt: '第 1 步：先把 5/10 + 3/10 算成分数，结果是？',
    step1Options: [
      {
        id: 'a',
        label: '8/10',
        isCorrect: true,
        feedback: '算得快又准！5 个十分之一加 3 个十分之一等于 8/10。现在跨过桥梁，把它写成小数吧！'
      },
      {
        id: 'b',
        label: '8/20',
        isCorrect: false,
        feedback: '同分母相加分母 10 不变，不要把两个 10 加成 20 哦。'
      },
      {
        id: 'c',
        label: '15/10',
        isCorrect: false,
        feedback: '分子是 5 加 3，不是 5 乘 3 哦。'
      }
    ],
    step2Label: '第 2 步：把总长度写成小数 =',
    step2Unit: '米',
    step2Placeholder: '输入一位小数',
    allowDecimal: true,
    truthSpec: { kind: 'same-denom-decimal', a: 5, b: 3, denom: 10 },
    answerValue: 0.8,
    answerText: '0.8',
    verifiedFormula: '5/10 + 3/10 = 8/10 = 0.8 米',
    stars: 3,
    step1ErrorTag: '十分之几加法分母误相加',
    step2ErrorTag: '十分之几结果改写小数失误',
    hint: '把两段份数合起来得到十分之八，也就是八个零点一，写成一位小数。',
    breakdownSteps: [
      '同分母分数相加：5/10 + 3/10 = 8/10（米）。',
      '分数转小数桥梁：8/10 = 0.8 米（同时 0.5 + 0.3 = 0.8，两条路结果完全一样！）。'
    ]
  },

  // ==================== 4. 升五衔接：相等分数与直观约分（3 关） ====================
  {
    id: 'frac-eq-1',
    category: 'bridge-equiv',
    categoryLabel: '升五通分约分',
    unitLabel: '升五衔接·分数基本性质·直观约分',
    isBridgeGrade5: true,
    title: '双条对齐：2/4 合并成一半',
    cardPreview: '2/4 = ?/2（升五约分入门）',
    story:
      '上面分数条把 1 分成 4 份涂了 2 份（2/4），下面等长分数条只分成 2 份。点击「切分对比」，看看把每 2 小格合为 1 大格后，2/4 等于二分之几？',
    visual: {
      kind: 'equiv-bars',
      topDenom: 4,
      topNum: 2,
      bottomDenom: 2,
      bottomNum: 1,
      groupSize: 2
    },
    transformBtnLabel: '🔍 切分对比：对齐上下两根分数条',
    transformActiveLabel: '✓ 已对齐：每 2 个小格刚好合并成 1 个大格',
    step1Prompt: '第 1 步：要把 2/4 化简成分母是 2 的相等分数，分子和分母应同时？',
    step1Options: [
      {
        id: 'a',
        label: '分子和分母同时减 2',
        isCorrect: false,
        feedback: '分数的基本性质是同时乘或除以相同的数（0 除外），同减一个数大小会改变哦。'
      },
      {
        id: 'b',
        label: '分子和分母同时除以 2',
        isCorrect: true,
        feedback: '棒极了！分母 4 ÷ 2 = 2，分子也跟着除以 2，大小丝毫不变！快填入新分子吧。'
      },
      {
        id: 'c',
        label: '分子不变，只把分母除以 2',
        isCorrect: false,
        feedback: '如果只把分母变小而分子不变，涂色长度就会变长一倍，就不相等啦。'
      }
    ],
    step2Label: '第 2 步：2/4 = □ / 2，请填分子 =',
    step2Unit: '/ 2',
    step2Placeholder: '输入化简后的分子',
    allowDecimal: false,
    truthSpec: { kind: 'reduce-num', num: 2, denom: 4, divisor: 2 },
    answerValue: 1,
    answerText: '1',
    verifiedFormula: '2/4 = (2÷2)/(4÷2) = 1/2',
    stars: 3,
    step1ErrorTag: '分数基本性质误用同加同减',
    step2ErrorTag: '直观约分分子除法计算失误',
    hint: '看对齐后的下方分数条，涂色部分正好占两份中的几大份？把原分子除以二即可。',
    breakdownSteps: [
      '从上下等长分数条可以看出，2/4 的涂色长度与下方大格完全对齐。',
      '分子分母同时除以公因数 2：2/4 = 1/2（也就是 0.5）。'
    ]
  },
  {
    id: 'frac-eq-2',
    category: 'bridge-equiv',
    categoryLabel: '升五通分约分',
    unitLabel: '升五衔接·分数基本性质·约分进阶',
    isBridgeGrade5: true,
    title: '八格变四格：6/8 巧约分',
    cardPreview: '6/8 = ?/4（分子分母同除）',
    story:
      '上方分数条涂了 6/8，下方等长分数条平均分成 4 份。对比上下两条涂色长度，把 6/8 约分成分母是 4 的最简分数！',
    visual: {
      kind: 'equiv-bars',
      topDenom: 8,
      topNum: 6,
      bottomDenom: 4,
      bottomNum: 3,
      groupSize: 2
    },
    transformBtnLabel: '🔍 切分对比：每 2 小格合 1 大格',
    transformActiveLabel: '✓ 已对齐：8 份变 4 份，每 2 小格合为 1 大格',
    step1Prompt: '第 1 步：从分母 8 变成 4，分子和分母需要同时除以几？',
    step1Options: [
      {
        id: 'a',
        label: '同时除以 4',
        isCorrect: false,
        feedback: '8 ÷ 4 = 2，而且 6 不能被 4 整除哦，再看看 8 到 4 除以几。'
      },
      {
        id: 'b',
        label: '同时除以 3',
        isCorrect: false,
        feedback: '8 不能被 3 整除，我们需要找 6 和 8 共同的因数。'
      },
      {
        id: 'c',
        label: '同时除以 2',
        isCorrect: true,
        feedback: '精准找到公因数 2！8 ÷ 2 = 4，现在算算分子 6 ÷ 2 等于几吧！'
      }
    ],
    step2Label: '第 2 步：6/8 = □ / 4，请填分子 =',
    step2Unit: '/ 4',
    step2Placeholder: '输入最简分子',
    allowDecimal: false,
    truthSpec: { kind: 'reduce-num', num: 6, denom: 8, divisor: 2 },
    answerValue: 3,
    answerText: '3',
    verifiedFormula: '6/8 = (6÷2)/(8÷2) = 3/4',
    stars: 3,
    step1ErrorTag: '约分公因数选择错误',
    step2ErrorTag: '6/8约分分子计算失误',
    hint: '上方每两个小格合并成下方一个大格，六个小格一共可以合并成几个大格？',
    breakdownSteps: [
      '6 和 8 的最大公因数是 2，每 2 小格合并成 1 大格。',
      '分子分母同除以 2：6/8 = 3/4（写成小数是 0.75）。'
    ]
  },
  {
    id: 'frac-eq-3',
    category: 'bridge-equiv',
    categoryLabel: '升五通分约分',
    unitLabel: '升五衔接·分数基本性质·最大公因数约分',
    isBridgeGrade5: true,
    title: '十二格变三格：4/12 一次约简',
    cardPreview: '4/12 = ?/3（最大公因数）',
    story:
      '上方分数条平均分成 12 小格涂了 4 格（4/12），下方等长分数条平均分成 3 大格。点击对齐看看，4/12 等于三分之几？',
    visual: {
      kind: 'equiv-bars',
      topDenom: 12,
      topNum: 4,
      bottomDenom: 3,
      bottomNum: 1,
      groupSize: 4
    },
    transformBtnLabel: '🔍 切分对比：看每几小格合 1 大格',
    transformActiveLabel: '✓ 已对齐：每 4 小格合并成 1 大格',
    step1Prompt: '第 1 步：要把 4/12 一步约分成分母是 3 的最简分数，需要同时除以几？',
    step1Options: [
      {
        id: 'a',
        label: '同时除以 4（每 4 小格合 1 大格）',
        isCorrect: true,
        feedback: '一步到位！4 是 4 和 12 的最大公因数，12 ÷ 4 = 3，那分子 4 ÷ 4 等于多少呢？'
      },
      {
        id: 'b',
        label: '同时除以 3（每 3 小格合 1 大格）',
        isCorrect: false,
        feedback: '12 ÷ 3 = 4，而且分子 4 不能被 3 整除哦。'
      },
      {
        id: 'c',
        label: '同时除以 2（每 2 小格合 1 大格）',
        isCorrect: false,
        feedback: '同除以 2 只能得到 2/6，分母还没变成 3，可以再除以更大的公因数哦。'
      }
    ],
    step2Label: '第 2 步：4/12 = □ / 3，请填分子 =',
    step2Unit: '/ 3',
    step2Placeholder: '输入最简分子',
    allowDecimal: false,
    truthSpec: { kind: 'reduce-num', num: 4, denom: 12, divisor: 4 },
    answerValue: 1,
    answerText: '1',
    verifiedFormula: '4/12 = (4÷4)/(12÷4) = 1/3',
    stars: 4,
    step1ErrorTag: '未用最大公因数一步约分',
    step2ErrorTag: '4/12约分分子误写',
    hint: '分子和分母同时除以四，四个小格刚好合成下方多少个大格？',
    breakdownSteps: [
      '4 和 12 的最大公因数是 4，每 4 个 1/12 拼起来刚好等于 1 个 1/3。',
      '分子分母同除以 4：4/12 = 1/3。'
    ]
  },

  // ==================== 5. 升五衔接：异分母通分入门（3 关） ====================
  {
    id: 'frac-add-1',
    category: 'bridge-equiv',
    categoryLabel: '升五通分约分',
    unitLabel: '升五衔接·异分母加减·大格切小格',
    isBridgeGrade5: true,
    title: '大格切小格：1/2 + 1/4',
    cardPreview: '1/2 + 1/4 = ?/4（通分入门）',
    story:
      '蓝条涂了 1/2，绿条涂了 1/4，两根条的格子大小不一样，没法直接把分子相加！点击「把大格切小格」，把 1/2 切成和 1/4 一样大的格子再合并！',
    visual: {
      kind: 'common-denom-bars',
      operation: 'add',
      firstDenom: 2,
      firstNum: 1,
      secondDenom: 4,
      secondNum: 1,
      commonDenom: 4,
      convertedFirstNum: 2
    },
    transformBtnLabel: '✂️ 把大格切小格（通分成 4 等份）',
    transformActiveLabel: '✓ 已切分：1/2 变成 2/4，现在两根格子一样大了',
    step1Prompt: '第 1 步：把 1/2 切小格通分后，原算式 1/2 + 1/4 变成了？',
    step1Options: [
      {
        id: 'a',
        label: '1/4 + 1/4',
        isCorrect: false,
        feedback: '仔细看切分后的第一条：原来 1 大格切开后变成了 2 小格，不是 1 小格哦。'
      },
      {
        id: 'b',
        label: '2/4 + 1/4',
        isCorrect: true,
        feedback: '切分通分成功！1/2 = 2/4，现在分母都是 4 了，快算出合起来是四分之几吧！'
      },
      {
        id: 'c',
        label: '2/6 + 1/6',
        isCorrect: false,
        feedback: '4 已经是 2 的倍数啦，直接把 2 等份切成 4 等份最省事，不用把分母相加变 6 哦。'
      }
    ],
    step2Label: '第 2 步：1/2 + 1/4 = □ / 4，请填分子 =',
    step2Unit: '/ 4',
    step2Placeholder: '输入通分相加后的分子',
    allowDecimal: false,
    truthSpec: { kind: 'common-sum-num', n1: 1, d1: 2, n2: 1, d2: 4, targetDenom: 4 },
    answerValue: 3,
    answerText: '3',
    verifiedFormula: '1/2 + 1/4 = 2/4 + 1/4 = 3/4',
    stars: 4,
    step1ErrorTag: '异分母通分分子未同步扩大',
    step2ErrorTag: '通分后同分母加法失误',
    hint: '把切出的两小格和绿条的一小格合在一起，看看一共占了四格中的几格。',
    breakdownSteps: [
      '异分母不能直接相加，先通分：把 1/2 的每大格一分为二，得到 2/4。',
      '同分母相加：2/4 + 1/4 = 3/4（写成小数就是 0.5 + 0.25 = 0.75）。'
    ]
  },
  {
    id: 'frac-add-2',
    category: 'bridge-equiv',
    categoryLabel: '升五通分约分',
    unitLabel: '升五衔接·异分母加减·通分再约分',
    isBridgeGrade5: true,
    title: '通分又约分：1/3 + 1/6',
    cardPreview: '1/3 + 1/6 = ?/2（化为最简）',
    story:
      '第一条涂了 1/3，第二条涂了 1/6。先点击「把大格切小格」把 1/3 换成六分之几，再把合起来的结果化简成最简分数「二分之几」！',
    visual: {
      kind: 'common-denom-bars',
      operation: 'add',
      firstDenom: 3,
      firstNum: 1,
      secondDenom: 6,
      secondNum: 1,
      commonDenom: 6,
      convertedFirstNum: 2
    },
    transformBtnLabel: '✂️ 把大格切小格（通分成 6 等份）',
    transformActiveLabel: '✓ 已切分：1/3 变成 2/6，合起来正好占满一半',
    step1Prompt: '第 1 步：把 1/3 切小格通分后，算式 1/3 + 1/6 变成了？',
    step1Options: [
      {
        id: 'a',
        label: '1/6 + 1/6',
        isCorrect: false,
        feedback: '把每 1 大格（1/3）平均切成 2 小格，涂色部分会变成 2 个 1/6 哦。'
      },
      {
        id: 'b',
        label: '3/6 + 1/6',
        isCorrect: false,
        feedback: '6 ÷ 3 = 2，所以分子 1 只要乘 2 就够了，不是乘 3 哦。'
      },
      {
        id: 'c',
        label: '2/6 + 1/6',
        isCorrect: true,
        feedback: '通分漂亮！2/6 + 1/6 = 3/6，看图形它正好占了整条的一半，快把最简分数「□ / 2」的分子填进去吧！'
      }
    ],
    step2Label: '第 2 步：1/3 + 1/6 约成最简 = □ / 2，请填分子 =',
    step2Unit: '/ 2',
    step2Placeholder: '输入最简分子',
    allowDecimal: false,
    truthSpec: { kind: 'common-reduced-num', n1: 1, d1: 3, n2: 1, d2: 6, op: 'add' },
    answerValue: 1,
    answerText: '1',
    verifiedFormula: '1/3 + 1/6 = 2/6 + 1/6 = 3/6 = 1/2',
    stars: 4,
    step1ErrorTag: '1/3通分成六分之几倍数出错',
    step2ErrorTag: '异分母结果3/6未约分到最简',
    hint: '六份里占了三份，分子分母同时除以三化简，正好是整条的一半。',
    breakdownSteps: [
      '先把 1/3 切小格通分：1/3 = 2/6。',
      '相加得 2/6 + 1/6 = 3/6，分子分母同除以 3 约成最简分数 1/2。'
    ]
  },
  {
    id: 'frac-add-3',
    category: 'bridge-equiv',
    categoryLabel: '升五通分约分',
    unitLabel: '升五衔接·异分母减法·切分相减',
    isBridgeGrade5: true,
    title: '异分母减法：2/3 - 1/6',
    cardPreview: '2/3 - 1/6 = 1/?（通分相减）',
    story:
      '一根能量棒涂了 2/3，现在要剪掉 1/6。先点击「把大格切小格」把 2/3 切成六分之几，再剪掉 1 格并把结果化简成最简分数「1 / □」！',
    visual: {
      kind: 'common-denom-bars',
      operation: 'sub',
      firstDenom: 3,
      firstNum: 2,
      secondDenom: 6,
      secondNum: 1,
      commonDenom: 6,
      convertedFirstNum: 4
    },
    transformBtnLabel: '✂️ 把大格切小格（2/3 变六分之几）',
    transformActiveLabel: '✓ 已切分：2/3 变成 4/6，虚线标记要减去的 1/6',
    step1Prompt: '第 1 步：把 2/3 切小格通分后，减法算式 2/3 - 1/6 变成了？',
    step1Options: [
      {
        id: 'a',
        label: '4/6 - 1/6',
        isCorrect: true,
        feedback: '切得太准了！2 大格各切一刀变成 4 小格（4/6），减掉 1/6 剩 3/6，再约分成「1 / □」填出分母吧！'
      },
      {
        id: 'b',
        label: '2/6 - 1/6',
        isCorrect: false,
        feedback: '分母 3 乘 2 变成 6，分子 2 也要同步乘 2 变成 4 哦。'
      },
      {
        id: 'c',
        label: '3/6 - 1/6',
        isCorrect: false,
        feedback: '每 1 个 1/3 变成 2 个 1/6，那 2 个 1/3 应该变成 4 个 1/6。'
      }
    ],
    step2Label: '第 2 步：2/3 - 1/6 约成最简 = 1 / □，请填分母 =',
    step2Unit: '（分母）',
    step2Placeholder: '输入最简分母',
    allowDecimal: false,
    truthSpec: { kind: 'common-reduced-denom', n1: 2, d1: 3, n2: 1, d2: 6, op: 'sub' },
    answerValue: 2,
    answerText: '2',
    verifiedFormula: '2/3 - 1/6 = 4/6 - 1/6 = 3/6 = 1/2',
    stars: 4,
    step1ErrorTag: '异分母减法通分分子遗漏乘2',
    step2ErrorTag: '异分母减法结果约分分母失误',
    hint: '四小格减掉一小格剩三小格（六分之三），把分子分母同时除以三，看看分母变成几。',
    breakdownSteps: [
      '把 2/3 通分成同分母：2/3 = (2×2)/(3×2) = 4/6。',
      '同分母相减：4/6 - 1/6 = 3/6，分子分母同除以 3 化简成 1/2，所以最简分母是 2。'
    ]
  }
] as const;

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.trunc(a));
  let y = Math.abs(Math.trunc(b));
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

/** 根据精确真值规约独立计算每关标准数值解（用于单测数学验证） */
export function computeFractionTruthValue(spec: FractionTruthSpec): number {
  switch (spec.kind) {
    case 'ratio':
      return Number((spec.numerator / spec.denominator).toFixed(6));
    case 'decimal-scale': {
      const base = spec.baseNumerator / spec.baseDenominator;
      const val = spec.op === 'mul' ? base * spec.factor : base / spec.factor;
      return Number(val.toFixed(6));
    }
    case 'same-denom-sum-num':
      return spec.a + spec.b;
    case 'one-minus-num':
      return spec.denom - spec.subNum;
    case 'same-denom-decimal':
      return Number(((spec.a + spec.b) / spec.denom).toFixed(6));
    case 'reduce-num':
      return spec.num / spec.divisor;
    case 'common-sum-num':
      return (spec.n1 * (spec.targetDenom / spec.d1)) + (spec.n2 * (spec.targetDenom / spec.d2));
    case 'common-reduced-num': {
      const commonD = spec.d1 * spec.d2;
      const rawN =
        spec.op === 'add'
          ? spec.n1 * spec.d2 + spec.n2 * spec.d1
          : spec.n1 * spec.d2 - spec.n2 * spec.d1;
      return rawN / gcd(rawN, commonD);
    }
    case 'common-reduced-denom': {
      const commonD = spec.d1 * spec.d2;
      const rawN =
        spec.op === 'add'
          ? spec.n1 * spec.d2 + spec.n2 * spec.d1
          : spec.n1 * spec.d2 - spec.n2 * spec.d1;
      return commonD / gcd(rawN, commonD);
    }
  }
}

function normalizeNumericString(raw: string): string {
  return raw
    .trim()
    .replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/[。．]/g, '.');
}

/** 校验孩子在第 2 步输入的数值答案（兼容全角字符与小数等价尾零） */
export function evaluateFractionDecimalAnswer(
  level: FractionDecimalLevel,
  rawInput: string
): FractionAnswerCheck {
  const cleaned = normalizeNumericString(rawInput);
  if (!cleaned) {
    return {
      ok: false,
      empty: true,
      userValue: null,
      feedback: '先用下方数字键盘输入你的答案，再点击验证哦！'
    };
  }

  const pattern = level.allowDecimal ? /^\d+(\.\d+)?$/ : /^\d+$/;
  if (!pattern.test(cleaned)) {
    return {
      ok: false,
      invalid: true,
      userValue: null,
      feedback: level.allowDecimal
        ? '请输入规范的数字或小数（例如 0.25 或 48）。'
        : '这一关请填入整数（不需要小数点）哦。'
    };
  }

  const num = Number(cleaned);
  if (!Number.isFinite(num)) {
    return {
      ok: false,
      invalid: true,
      userValue: null,
      feedback: '数字格式不太对，请清空后重新点选数字。'
    };
  }

  if (Math.abs(num - level.answerValue) < 1e-6) {
    const hasTrailingZeros =
      cleaned.includes('.') &&
      (cleaned.endsWith('0') || (Number.isInteger(level.answerValue) && cleaned.includes('.')));
    return {
      ok: true,
      hasTrailingZeros,
      userValue: num,
      feedback: hasTrailingZeros
        ? `答对啦！${level.verifiedFormula}（小提示：小数末尾的 0 可以化简写成 ${level.answerText} 哦！）`
        : `完全正确！${level.verifiedFormula}`
    };
  }

  // 针对常见易错给出不剧透的温柔纠偏
  if (level.id === 'frac-dec-3' && Math.abs(num - 0.7) < 1e-6) {
    return {
      ok: false,
      userValue: num,
      feedback: '0.7 表示 70/100（7 整列）哦！这里只有 7 小格不满 1 列，十分位要补 0 占位。'
    };
  }

  if (level.category === 'unit-shift') {
    const offByTen =
      Math.abs(num * 10 - level.answerValue) < 1e-6 ||
      Math.abs(num / 10 - level.answerValue) < 1e-6;
    if (offByTen) {
      return {
        ok: false,
        userValue: num,
        feedback: '数字选对啦，但小数点少移或多移了 1 位！再看一看进率里有几个 0。'
      };
    }
  }

  return {
    ok: false,
    userValue: num,
    feedback: `你填的是 ${cleaned}，和图形显示的份数还差一点点，点一下上方的对比按钮再数一数吧！`
  };
}
