export type SmartCalcCategory = 'friends' | 'distributive' | 'chain' | 'decimal-mix';

export interface SmartCalcCategoryMeta {
  id: SmartCalcCategory;
  label: string;
  shortLabel: string;
  description: string;
}

export interface SmartCalcStrategyOption {
  id: string;
  /** 变形拆式文本（严禁剧透最终得数） */
  label: string;
  isCorrect: boolean;
  feedback: string;
}

/**
 * 精确有理/十进制算式语法树（供 BigInt 精确验算，杜绝浮点误差）
 */
export type ExactExprNode =
  | { kind: 'num'; raw: string }
  | { kind: 'bin'; op: '+' | '-' | '*' | '/'; left: ExactExprNode; right: ExactExprNode };

export interface SmartCalcLevel {
  id: string;
  category: SmartCalcCategory;
  categoryLabel: string;
  unitLabel: string;
  title: string;
  /** 原始算式展示 */
  expression: string;
  /** 所用运算律/性质名称 */
  lawName: string;
  /** 精确算式 AST */
  exprAst: ExactExprNode;
  /** 标准答案文本（最简形式） */
  answerText: string;
  /** 标准数值（供数值对比） */
  answerValue: number;
  /** 是否开启小数点按键 */
  allowDecimal: boolean;
  /** Step 1：3 选 1 巧算拆式 */
  strategyOptions: [SmartCalcStrategyOption, SmartCalcStrategyOption, SmartCalcStrategyOption];
  /** 普通竖式步数 vs 巧算步数 */
  conventionalSteps: number;
  smartSteps: number;
  /** 过关后的步数对比鼓励语 */
  compareSummary: string;
  /** 星星奖励 */
  stars: number;
  /** 错因标签 */
  step1ErrorTag: string;
  step2ErrorTag: string;
  /** 不剧透提示 */
  hint: string;
  /** 完整巧算脱式步骤（过关后 / 打印答案页展示） */
  solutionSteps: string[];
}

export interface SmartCalcAnswerCheck {
  ok: boolean;
  empty?: boolean;
  invalid?: boolean;
  hasTrailingZeros?: boolean;
  feedback: string;
}

export interface SmartCalcPrintSheet {
  sheetId: string;
  title: string;
  createdAt: string;
  items: SmartCalcLevel[];
}

export const SMART_CALC_CATEGORIES: readonly SmartCalcCategoryMeta[] = [
  {
    id: 'friends',
    label: '凑整好朋友',
    shortLabel: '凑整好朋友',
    description: '牢记 25×4=100、125×8=1000，巧用交换律与结合律拆数凑整'
  },
  {
    id: 'distributive',
    label: '乘法分配律',
    shortLabel: '乘法分配律',
    description: '顺用拆“99/101”，逆用提公因数与隐形“×1”'
  },
  {
    id: 'chain',
    label: '连减与连除性质',
    shortLabel: '连减与连除',
    description: '连续减去两个数等于减去它们的和，连续除以两个数等于除以它们的积'
  },
  {
    id: 'decimal-mix',
    label: '小数凑整综合',
    shortLabel: '小数巧算综合',
    description: '把整数运算律迁移到小数加减乘中，秒出结果不列长竖式'
  }
] as const;

const N = (raw: string): ExactExprNode => ({ kind: 'num', raw });
const ADD = (left: ExactExprNode, right: ExactExprNode): ExactExprNode => ({
  kind: 'bin',
  op: '+',
  left,
  right
});
const SUB = (left: ExactExprNode, right: ExactExprNode): ExactExprNode => ({
  kind: 'bin',
  op: '-',
  left,
  right
});
const MUL = (left: ExactExprNode, right: ExactExprNode): ExactExprNode => ({
  kind: 'bin',
  op: '*',
  left,
  right
});
const DIV = (left: ExactExprNode, right: ExactExprNode): ExactExprNode => ({
  kind: 'bin',
  op: '/',
  left,
  right
});

export const SMART_CALC_LEVELS: readonly SmartCalcLevel[] = [
  // ==================== 1. 凑整好朋友（5 关） ====================
  {
    id: 'calc-fr-1',
    category: 'friends',
    categoryLabel: '凑整好朋友',
    unitLabel: '运算律·凑整好朋友',
    title: '25 与 4 的百倍握手',
    expression: '25 × 17 × 4',
    lawName: '乘法交换律',
    exprAst: MUL(MUL(N('25'), N('17')), N('4')),
    answerText: '1700',
    answerValue: 1700,
    allowDecimal: false,
    strategyOptions: [
      {
        id: 'a',
        label: '(25 × 4) × 17',
        isCorrect: true,
        feedback: '太敏锐啦！25 和 4 是凑整好朋友（积是 100），先乘起来再乘 17，直接口算！'
      },
      {
        id: 'b',
        label: '25 × (17 + 4)',
        isCorrect: false,
        feedback: '原式全是乘法，不能把 ×4 擅自改成 +4 哦。'
      },
      {
        id: 'c',
        label: '(25 + 4) × 17',
        isCorrect: false,
        feedback: '25 和 4 是连乘关系，应该用 25 × 4 凑成 100，不是相加哦。'
      }
    ],
    conventionalSteps: 5,
    smartSteps: 2,
    compareSummary: '普通竖式要先算 25×17 再乘 4（共 5 步）；用交换律先凑 100，只要 2 步口算就搞定！',
    stars: 2,
    step1ErrorTag: '乘法交换律凑整识别错',
    step2ErrorTag: '整百数乘法口算失误',
    hint: '25 × 4 = 100，把 100 乘以 17，只要在 17 后面添两个 0！',
    solutionSteps: ['25 × 17 × 4', '= (25 × 4) × 17', '= 100 × 17', '= 1700']
  },
  {
    id: 'calc-fr-2',
    category: 'friends',
    categoryLabel: '凑整好朋友',
    unitLabel: '运算律·凑整好朋友',
    title: '125 与 8 的千倍搭档',
    expression: '125 × 29 × 8',
    lawName: '乘法交换律',
    exprAst: MUL(MUL(N('125'), N('29')), N('8')),
    answerText: '29000',
    answerValue: 29000,
    allowDecimal: false,
    strategyOptions: [
      {
        id: 'a',
        label: '125 × (29 + 8)',
        isCorrect: false,
        feedback: '连乘算式里不能把乘号变成加号哦，找找 125 的乘法好朋友是谁？'
      },
      {
        id: 'b',
        label: '(125 × 8) × 29',
        isCorrect: true,
        feedback: '一眼锁定 125 × 8 = 1000！乘以 29 瞬间出答案，数清楚末尾有几个 0 哦！'
      },
      {
        id: 'c',
        label: '(125 × 29) + 8',
        isCorrect: false,
        feedback: '最后一个 8 是乘数，不是加数，不能改成 + 8 哦。'
      }
    ],
    conventionalSteps: 6,
    smartSteps: 2,
    compareSummary: '普通竖式三位数乘两位数要算 6 步；先配对 125×8=1000，只要 2 步！',
    stars: 2,
    step1ErrorTag: '125×8 黄金搭档识别错',
    step2ErrorTag: '整千数末尾添零数错',
    hint: '125 × 8 = 1000，给 29 后面稳稳添上 3 个 0 即可。',
    solutionSteps: ['125 × 29 × 8', '= (125 × 8) × 29', '= 1000 × 29', '= 29000']
  },
  {
    id: 'calc-fr-3',
    category: 'friends',
    categoryLabel: '凑整好朋友',
    unitLabel: '运算律·凑整好朋友',
    title: '一拆双凑王牌组合',
    expression: '25 × 32 × 125',
    lawName: '拆数 + 乘法结合律',
    exprAst: MUL(MUL(N('25'), N('32')), N('125')),
    answerText: '100000',
    answerValue: 100000,
    allowDecimal: false,
    strategyOptions: [
      {
        id: 'a',
        label: '(25 × 4) + (8 × 125)',
        isCorrect: false,
        feedback: '32 拆成 4 × 8 后，两组括号之间仍然是乘号，不能变成加号哦！'
      },
      {
        id: 'b',
        label: '25 × (4 + 8) × 125',
        isCorrect: false,
        feedback: '4 + 8 = 12，不等于 32！应该把 32 拆成乘法 4 × 8。'
      },
      {
        id: 'c',
        label: '(25 × 4) × (8 × 125)',
        isCorrect: true,
        feedback: '王牌操作！把 32 拆成 4 × 8，正好同时喂饱 25 和 125，快算算 100 × 1000 吧！'
      }
    ],
    conventionalSteps: 7,
    smartSteps: 2,
    compareSummary: '硬算两轮大乘法至少 7 步；拆 32 = 4×8 双凑整，2 步直达！',
    stars: 3,
    step1ErrorTag: '拆数结合律乘加符号混用',
    step2ErrorTag: '100×1000 末尾零数错',
    hint: '左边凑出 100（2 个 0），右边凑出 1000（3 个 0），相乘一共几个 0？',
    solutionSteps: ['25 × 32 × 125', '= 25 × (4 × 8) × 125', '= (25 × 4) × (8 × 125)', '= 100 × 1000', '= 100000']
  },
  {
    id: 'calc-fr-4',
    category: 'friends',
    categoryLabel: '凑整好朋友',
    unitLabel: '运算律·凑整好朋友',
    title: '拆 88 巧配 125',
    expression: '125 × 88',
    lawName: '拆数 + 乘法结合律',
    exprAst: MUL(N('125'), N('88')),
    answerText: '11000',
    answerValue: 11000,
    allowDecimal: false,
    strategyOptions: [
      {
        id: 'a',
        label: '(125 × 8) × 11',
        isCorrect: true,
        feedback: '妙极了！把 88 拆成 8 × 11，125 × 8 立刻变身 1000，再乘 11 轻松秒杀！'
      },
      {
        id: 'b',
        label: '125 × 8 + 11',
        isCorrect: false,
        feedback: '88 = 8 × 11，拆开后仍是连乘，不能把 × 11 写成 + 11 哦。'
      },
      {
        id: 'c',
        label: '125 × 80 + 8',
        isCorrect: false,
        feedback: '如果按加法拆成 80 + 8，后面的 8 也必须乘 125，漏乘就变小啦！'
      }
    ],
    conventionalSteps: 5,
    smartSteps: 2,
    compareSummary: '普通竖式三位数乘两位数要算 5 步；拆成 8×11 后只要 2 步！',
    stars: 2,
    step1ErrorTag: '拆数凑整方法混淆',
    step2ErrorTag: '整千数乘法口算失误',
    hint: '125 × 8 = 1000，用 1000 去乘 11，数清末尾有几个 0。',
    solutionSteps: ['125 × 88', '= 125 × (8 × 11)', '= (125 × 8) × 11', '= 1000 × 11', '= 11000']
  },
  {
    id: 'calc-fr-5',
    category: 'friends',
    categoryLabel: '凑整好朋友',
    unitLabel: '运算律·凑整好朋友',
    title: '拆 44 巧配 25',
    expression: '25 × 44',
    lawName: '拆数 + 乘法结合律',
    exprAst: MUL(N('25'), N('44')),
    answerText: '1100',
    answerValue: 1100,
    allowDecimal: false,
    strategyOptions: [
      {
        id: 'a',
        label: '25 × 40 + 4',
        isCorrect: false,
        feedback: '若拆成 40 + 4，4 也要乘 25，直接 + 4 漏掉了 25 倍哦。'
      },
      {
        id: 'b',
        label: '(25 × 4) × 11',
        isCorrect: true,
        feedback: '干得漂亮！把 44 拆成 4 × 11，先算 25 × 4 = 100，再乘 11 一秒出结果！'
      },
      {
        id: 'c',
        label: '25 × 4 + 11',
        isCorrect: false,
        feedback: '44 是 4 × 11 而不是 4 + 11，乘号不能丢哦。'
      }
    ],
    conventionalSteps: 4,
    smartSteps: 2,
    compareSummary: '普通竖式要算 4 步进位；拆出 4×11 后 2 步口算无进位压力！',
    stars: 2,
    step1ErrorTag: '25×4 拆数凑整失误',
    step2ErrorTag: '整百数乘法口算失误',
    hint: '先算 25 × 4 = 100，再乘 11 即可。',
    solutionSteps: ['25 × 44', '= 25 × (4 × 11)', '= (25 × 4) × 11', '= 100 × 11', '= 1100']
  },

  // ==================== 2. 乘法分配律顺用与逆用（5 关） ====================
  {
    id: 'calc-dist-1',
    category: 'distributive',
    categoryLabel: '乘法分配律',
    unitLabel: '运算律·乘法分配律',
    title: '隐形“× 1”逆用凑百',
    expression: '4.8 × 99 + 4.8',
    lawName: '乘法分配律逆用（补 ×1）',
    exprAst: ADD(MUL(N('4.8'), N('99')), N('4.8')),
    answerText: '480',
    answerValue: 480,
    allowDecimal: true,
    strategyOptions: [
      {
        id: 'a',
        label: '4.8 × (99 + 4.8)',
        isCorrect: false,
        feedback: '后面的 4.8 其实藏着一个“× 1”，提出公因数 4.8 后括号里应该留 1，不是 4.8 哦！'
      },
      {
        id: 'b',
        label: '4.8 × 99 + 1',
        isCorrect: false,
        feedback: '后面的 4.8 是 4.8 × 1，不能直接把 4.8 缩水成 1 哦。'
      },
      {
        id: 'c',
        label: '4.8 × (99 + 1)',
        isCorrect: true,
        feedback: '火眼金睛！看穿了后面藏着的 4.8 × 1，括号里 99 + 1 刚好凑成 100，快算吧！'
      }
    ],
    conventionalSteps: 6,
    smartSteps: 2,
    compareSummary: '硬算小数乘 99 再加 4.8 需要 6 步；补上“×1”提出公因数，2 步搞定！',
    stars: 3,
    step1ErrorTag: '乘法分配律漏看隐形×1',
    step2ErrorTag: '小数乘 100 移位失误',
    hint: '99 + 1 = 100，把 4.8 的小数点向右移动两位即可。',
    solutionSteps: ['4.8 × 99 + 4.8', '= 4.8 × 99 + 4.8 × 1', '= 4.8 × (99 + 1)', '= 4.8 × 100', '= 480']
  },
  {
    id: 'calc-dist-2',
    category: 'distributive',
    categoryLabel: '乘法分配律',
    unitLabel: '运算律·乘法分配律',
    title: '拆分 101 顺用分配律',
    expression: '36 × 101',
    lawName: '乘法分配律顺用',
    exprAst: MUL(N('36'), N('101')),
    answerText: '3636',
    answerValue: 3636,
    allowDecimal: false,
    strategyOptions: [
      {
        id: 'a',
        label: '36 × 100 + 36 × 1',
        isCorrect: true,
        feedback: '标准示范！把 101 拆成 100 + 1，让 36 分别乘 100 和 1 再相加，谁也没漏掉！'
      },
      {
        id: 'b',
        label: '36 × 100 + 1',
        isCorrect: false,
        feedback: '经典大坑！36 乘了 100，可别忘了 36 还要乘 1，只加 1 会少算 35 哦！'
      },
      {
        id: 'c',
        label: '36 × 100 × 1',
        isCorrect: false,
        feedback: '101 = 100 + 1，不是 100 × 1 哦。'
      }
    ],
    conventionalSteps: 5,
    smartSteps: 2,
    compareSummary: '三位数乘法竖式要写 5 步；拆成 100 + 1 分配相乘，2 步心算零失误！',
    stars: 2,
    step1ErrorTag: '乘法分配律顺用漏乘',
    step2ErrorTag: '整百数加法口算失误',
    hint: '分别算出 36 个百和 1 个 36，拼在一起就是答案！',
    solutionSteps: ['36 × 101', '= 36 × (100 + 1)', '= 36 × 100 + 36 × 1', '= 3600 + 36', '= 3636']
  },
  {
    id: 'calc-dist-3',
    category: 'distributive',
    categoryLabel: '乘法分配律',
    unitLabel: '运算律·乘法分配律',
    title: '提取公因数小数凑百',
    expression: '7.6 × 28 + 7.6 × 72',
    lawName: '乘法分配律逆用',
    exprAst: ADD(MUL(N('7.6'), N('28')), MUL(N('7.6'), N('72'))),
    answerText: '760',
    answerValue: 760,
    allowDecimal: true,
    strategyOptions: [
      {
        id: 'a',
        label: '(7.6 + 7.6) × (28 + 72)',
        isCorrect: false,
        feedback: '公因数 7.6 只需要提取一次放在括号外，写成 (7.6 + 7.6) 就多翻了一倍哦！'
      },
      {
        id: 'b',
        label: '7.6 × (28 + 72)',
        isCorrect: true,
        feedback: '抓得太准了！公因数 7.6 提出来只写一次，28 + 72 刚好凑成 100！'
      },
      {
        id: 'c',
        label: '7.6 × 28 + 72',
        isCorrect: false,
        feedback: '72 原本也乘着 7.6，去掉 7.6 会让结果少一大截哦。'
      }
    ],
    conventionalSteps: 7,
    smartSteps: 2,
    compareSummary: '列两个小数竖式再相加要 7 步；提取公因数凑整 100，只要 2 步！',
    stars: 2,
    step1ErrorTag: '公因数重复提取错',
    step2ErrorTag: '小数乘整百移位失误',
    hint: '28 + 72 = 100，把 7.6 扩大 100 倍（小数点右移两位）即可。',
    solutionSteps: ['7.6 × 28 + 7.6 × 72', '= 7.6 × (28 + 72)', '= 7.6 × 100', '= 760']
  },
  {
    id: 'calc-dist-4',
    category: 'distributive',
    categoryLabel: '乘法分配律',
    unitLabel: '运算律·乘法分配律',
    title: '化 99 为整百减一',
    expression: '99 × 45',
    lawName: '乘法分配律（减法拆分）',
    exprAst: MUL(N('99'), N('45')),
    answerText: '4455',
    answerValue: 4455,
    allowDecimal: false,
    strategyOptions: [
      {
        id: 'a',
        label: '100 × 45 - 1',
        isCorrect: false,
        feedback: '少了 1 个 45，不是只少 1 哦！45 也要和 1 相乘才对。'
      },
      {
        id: 'b',
        label: '100 × 45 + 1 × 45',
        isCorrect: false,
        feedback: '99 比 100 少 1，应该写成 100 - 1，不是 100 + 1 哦。'
      },
      {
        id: 'c',
        label: '100 × 45 - 1 × 45',
        isCorrect: true,
        feedback: '漂亮！把 99 变成 (100 - 1)，用 4500 减去 45，退位减法细心算！'
      }
    ],
    conventionalSteps: 5,
    smartSteps: 2,
    compareSummary: '两位数乘 99 竖式进位繁琐（5 步）；改写为整百减 1 个 45，2 步到位！',
    stars: 3,
    step1ErrorTag: '凑整减法分配律漏乘',
    step2ErrorTag: '整百退位减法失误',
    hint: '先算 100 × 45 = 4500，再从 4500 里减去 45。',
    solutionSteps: ['99 × 45', '= (100 - 1) × 45', '= 100 × 45 - 1 × 45', '= 4500 - 45', '= 4455']
  },
  {
    id: 'calc-dist-5',
    category: 'distributive',
    categoryLabel: '乘法分配律',
    unitLabel: '运算律·乘法分配律',
    title: '分配律减法逆用',
    expression: '6.4 × 105 - 6.4 × 5',
    lawName: '乘法分配律逆用（减法）',
    exprAst: SUB(MUL(N('6.4'), N('105')), MUL(N('6.4'), N('5'))),
    answerText: '640',
    answerValue: 640,
    allowDecimal: true,
    strategyOptions: [
      {
        id: 'a',
        label: '6.4 × (105 - 5)',
        isCorrect: true,
        feedback: '又快又准！105 个 6.4 减去 5 个 6.4，正好剩下 100 个 6.4！'
      },
      {
        id: 'b',
        label: '6.4 × (105 + 5)',
        isCorrect: false,
        feedback: '看清中间的符号是减号，提出公因数 6.4 后括号里也要保持减号哦。'
      },
      {
        id: 'c',
        label: '(6.4 - 6.4) × (105 - 5)',
        isCorrect: false,
        feedback: '公因数 6.4 只能提一次，如果写成 6.4 - 6.4 就直接变成 0 啦！'
      }
    ],
    conventionalSteps: 6,
    smartSteps: 2,
    compareSummary: '分头算两道小数乘法再相减要 6 步；逆用分配律凑 100，只要 2 步！',
    stars: 2,
    step1ErrorTag: '减法乘法分配律符号错',
    step2ErrorTag: '小数乘 100 移位失误',
    hint: '105 - 5 = 100，把 6.4 扩大 100 倍即可。',
    solutionSteps: ['6.4 × 105 - 6.4 × 5', '= 6.4 × (105 - 5)', '= 6.4 × 100', '= 640']
  },

  // ==================== 3. 连减与连除性质（4 关） ====================
  {
    id: 'calc-ch-1',
    category: 'chain',
    categoryLabel: '连减与连除',
    unitLabel: '运算律·连减与连除',
    title: '连减变加凑整百',
    expression: '456 - 78 - 122',
    lawName: '减法的性质',
    exprAst: SUB(SUB(N('456'), N('78')), N('122')),
    answerText: '256',
    answerValue: 256,
    allowDecimal: false,
    strategyOptions: [
      {
        id: 'a',
        label: '456 - (122 - 78)',
        isCorrect: false,
        feedback: '减号后面添括号，括号里面的减号要变成加号！连续减两次是一共减去两个数的和。'
      },
      {
        id: 'b',
        label: '456 - (78 + 122)',
        isCorrect: true,
        feedback: '减法性质掌握得超牢！78 + 122 刚好凑成整百数 200，一减就出答案！'
      },
      {
        id: 'c',
        label: '456 + (78 + 122)',
        isCorrect: false,
        feedback: '括号外面的减号不能改成加号，否则越减越大啦！'
      }
    ],
    conventionalSteps: 4,
    smartSteps: 2,
    compareSummary: '依次两次退位减法要 4 步；打包成减去 200，2 步零退位！',
    stars: 2,
    step1ErrorTag: '连减添括号忘记变号',
    step2ErrorTag: '整百减法计算失误',
    hint: '括号里 78 + 122 = 200，用 456 减去 200 就能口算！',
    solutionSteps: ['456 - 78 - 122', '= 456 - (78 + 122)', '= 456 - 200', '= 256']
  },
  {
    id: 'calc-ch-2',
    category: 'chain',
    categoryLabel: '连减与连除',
    unitLabel: '运算律·连减与连除',
    title: '小数连减打包凑十',
    expression: '18.6 - 3.7 - 6.3',
    lawName: '小数减法的性质',
    exprAst: SUB(SUB(N('18.6'), N('3.7')), N('6.3')),
    answerText: '8.6',
    answerValue: 8.6,
    allowDecimal: true,
    strategyOptions: [
      {
        id: 'a',
        label: '18.6 - (6.3 - 3.7)',
        isCorrect: false,
        feedback: '减号后面加括号，括号里的减号必须变加号，才能把两个减数合起来！'
      },
      {
        id: 'b',
        label: '(18.6 - 3.7) + 6.3',
        isCorrect: false,
        feedback: '6.3 前面是减号，不能变成 + 6.3 哦。'
      },
      {
        id: 'c',
        label: '18.6 - (3.7 + 6.3)',
        isCorrect: true,
        feedback: '太顺畅啦！3.7 + 6.3 凑成整数 10，18.6 减 10 小数部分直接保留！'
      }
    ],
    conventionalSteps: 5,
    smartSteps: 2,
    compareSummary: '连做两次小数退位减法容易出错（5 步）；先合体凑 10，2 步零退位！',
    stars: 2,
    step1ErrorTag: '小数连减添括号变号错',
    step2ErrorTag: '小数减整十口算失误',
    hint: '3.7 + 6.3 = 10，用 18.6 减去 10，小数点后的 .6 不变！',
    solutionSteps: ['18.6 - 3.7 - 6.3', '= 18.6 - (3.7 + 6.3)', '= 18.6 - 10', '= 8.6']
  },
  {
    id: 'calc-ch-3',
    category: 'chain',
    categoryLabel: '连减与连除',
    unitLabel: '运算律·连减与连除',
    title: '连除变乘凑整十',
    expression: '720 ÷ 15 ÷ 6',
    lawName: '除法的性质',
    exprAst: DIV(DIV(N('720'), N('15')), N('6')),
    answerText: '8',
    answerValue: 8,
    allowDecimal: false,
    strategyOptions: [
      {
        id: 'a',
        label: '720 ÷ (15 × 6)',
        isCorrect: true,
        feedback: '除法性质用得真溜！先算 15 × 6 = 90，720 ÷ 90 用乘法口诀直接秒答！'
      },
      {
        id: 'b',
        label: '720 ÷ (15 ÷ 6)',
        isCorrect: false,
        feedback: '除号后面添括号，括号里的除号要变成乘号哦！连续除两次等于除以它们的积。'
      },
      {
        id: 'c',
        label: '720 ÷ (15 + 6)',
        isCorrect: false,
        feedback: '除法性质是“除以两个除数的积”，不是和哦。'
      }
    ],
    conventionalSteps: 5,
    smartSteps: 2,
    compareSummary: '先竖式算 720÷15 再除以 6 需要 5 步；改成除以 90，用口诀 2 步搞定！',
    stars: 3,
    step1ErrorTag: '连除添括号忘记变乘号',
    step2ErrorTag: '整十除法口算失误',
    hint: '15 × 6 = 90，把 720 ÷ 90 转化为 72 ÷ 9，用乘法口诀就能算出来！',
    solutionSteps: ['720 ÷ 15 ÷ 6', '= 720 ÷ (15 × 6)', '= 720 ÷ 90', '= 8']
  },
  {
    id: 'calc-ch-4',
    category: 'chain',
    categoryLabel: '连减与连除',
    unitLabel: '运算律·连减与连除',
    title: '连除凑百秒缩位',
    expression: '4200 ÷ 25 ÷ 4',
    lawName: '除法的性质',
    exprAst: DIV(DIV(N('4200'), N('25')), N('4')),
    answerText: '42',
    answerValue: 42,
    allowDecimal: false,
    strategyOptions: [
      {
        id: 'a',
        label: '4200 ÷ (25 + 4)',
        isCorrect: false,
        feedback: '连除打包是把两个除数相乘，不是相加哦！'
      },
      {
        id: 'b',
        label: '4200 ÷ (25 × 4)',
        isCorrect: true,
        feedback: '完美配合！25 和 4 再次相遇凑出 100，4200 除以 100 直接划掉两个 0！'
      },
      {
        id: 'c',
        label: '4200 × 4 ÷ 25',
        isCorrect: false,
        feedback: '4 前面是除号，不能把它变成乘 4 哦。'
      }
    ],
    conventionalSteps: 6,
    smartSteps: 2,
    compareSummary: '四位数除以 25 再除以 4 竖式要算 6 步；合并除以 100，2 步直出！',
    stars: 2,
    step1ErrorTag: '连除凑百性质误用',
    step2ErrorTag: '除以 100 去零失误',
    hint: '25 × 4 = 100，把 4200 缩小到它的百分之一即可。',
    solutionSteps: ['4200 ÷ 25 ÷ 4', '= 4200 ÷ (25 × 4)', '= 4200 ÷ 100', '= 42']
  },

  // ==================== 4. 加减乘小数凑整综合（4 关） ====================
  {
    id: 'calc-mix-1',
    category: 'decimal-mix',
    categoryLabel: '小数巧算综合',
    unitLabel: '运算律·小数凑整综合',
    title: '小数加法双双凑十',
    expression: '3.7 + 6.8 + 6.3 + 3.2',
    lawName: '加法交换律与结合律',
    exprAst: ADD(ADD(ADD(N('3.7'), N('6.8')), N('6.3')), N('3.2')),
    answerText: '20',
    answerValue: 20,
    allowDecimal: true,
    strategyOptions: [
      {
        id: 'a',
        label: '(3.7 + 6.3) - (6.8 + 3.2)',
        isCorrect: false,
        feedback: '四项之间全是加号，分组后中间仍然应该是加号，不能变成减号哦。'
      },
      {
        id: 'b',
        label: '(3.7 + 6.8) - (6.3 - 3.2)',
        isCorrect: false,
        feedback: '看清原式全是加法，既不能改符号，也应该挑小数部分相加凑 1 的搭档配对！'
      },
      {
        id: 'c',
        label: '(3.7 + 6.3) + (6.8 + 3.2)',
        isCorrect: true,
        feedback: '小数部分 0.7 配 0.3、0.8 配 0.2，两组都正好凑成整数 10，太爽啦！'
      }
    ],
    conventionalSteps: 6,
    smartSteps: 2,
    compareSummary: '从左到右连加三次小数进位要 6 步；两两配对凑整十，2 步轻松搞定！',
    stars: 2,
    step1ErrorTag: '小数加法凑整配对错',
    step2ErrorTag: '整十相加口算失误',
    hint: '第一组 3.7 + 6.3 = 10，第二组 6.8 + 3.2 = 10，合起来是多少？',
    solutionSteps: [
      '3.7 + 6.8 + 6.3 + 3.2',
      '= (3.7 + 6.3) + (6.8 + 3.2)',
      '= 10 + 10',
      '= 20'
    ]
  },
  {
    id: 'calc-mix-2',
    category: 'decimal-mix',
    categoryLabel: '小数巧算综合',
    unitLabel: '运算律·小数凑整综合',
    title: '0.25 巧拆 4.4 凑 1',
    expression: '0.25 × 4.4',
    lawName: '小数拆数 + 乘法结合律',
    exprAst: MUL(N('0.25'), N('4.4')),
    answerText: '1.1',
    answerValue: 1.1,
    allowDecimal: true,
    strategyOptions: [
      {
        id: 'a',
        label: '(0.25 × 4) × 1.1',
        isCorrect: true,
        feedback: '高手操作！把 4.4 拆成 4 × 1.1，0.25 × 4 正好等于 1，答案一眼看出！'
      },
      {
        id: 'b',
        label: '0.25 × 4 + 0.4',
        isCorrect: false,
        feedback: '如果把 4.4 拆成 4 + 0.4，后面的 0.4 也必须乘 0.25，漏乘就错啦！'
      },
      {
        id: 'c',
        label: '(0.25 × 4) × 0.4',
        isCorrect: false,
        feedback: '4 × 0.4 = 1.6，并不等于 4.4！把 4.4 拆成乘法应该是 4 × 1.1。'
      }
    ],
    conventionalSteps: 5,
    smartSteps: 2,
    compareSummary: '竖式算两位小数乘一位小数要数 3 位小数（5 步）；拆成 4×1.1 凑出 1，2 步直达！',
    stars: 3,
    step1ErrorTag: '小数乘法拆数凑 1 错',
    step2ErrorTag: '小数乘法得数失误',
    hint: '先算 0.25 × 4 = 1，再乘以把 4.4 除以 4 得到的那个小数因数即可！',
    solutionSteps: ['0.25 × 4.4', '= 0.25 × (4 × 1.1)', '= (0.25 × 4) × 1.1', '= 1 × 1.1', '= 1.1']
  },
  {
    id: 'calc-mix-3',
    category: 'decimal-mix',
    categoryLabel: '小数巧算综合',
    unitLabel: '运算律·小数凑整综合',
    title: '12.5 分配展开双凑整',
    expression: '12.5 × (8 + 0.8)',
    lawName: '小数乘法分配律',
    exprAst: MUL(N('12.5'), ADD(N('8'), N('0.8'))),
    answerText: '110',
    answerValue: 110,
    allowDecimal: true,
    strategyOptions: [
      {
        id: 'a',
        label: '12.5 × 8 + 0.8',
        isCorrect: false,
        feedback: '去括号时 12.5 不仅要乘 8，还要乘 0.8，不能把 0.8 落单哦！'
      },
      {
        id: 'b',
        label: '12.5 × 8 + 12.5 × 0.8',
        isCorrect: true,
        feedback: '非常标准！12.5 × 8 = 100，12.5 × 0.8 = 10，加起来一步出答案！'
      },
      {
        id: 'c',
        label: '12.5 × 8 × 0.8',
        isCorrect: false,
        feedback: '括号里是 8 + 0.8（加法），展开后两项之间也必须是加号，不是乘号哦。'
      }
    ],
    conventionalSteps: 5,
    smartSteps: 2,
    compareSummary: '先算 8.8 再列竖式乘 12.5 要 5 步；分配展开各凑整百整十，2 步秒解！',
    stars: 3,
    step1ErrorTag: '小数乘法分配律漏乘',
    step2ErrorTag: '小数整百整十求和失误',
    hint: '12.5 × 8 = 100，那么 12.5 × 0.8 是它的十分之一（也就是 10），两者相加即可。',
    solutionSteps: [
      '12.5 × (8 + 0.8)',
      '= 12.5 × 8 + 12.5 × 0.8',
      '= 100 + 10',
      '= 110'
    ]
  },
  {
    id: 'calc-mix-4',
    category: 'decimal-mix',
    categoryLabel: '小数巧算综合',
    unitLabel: '运算律·小数凑整综合',
    title: '拆 10.2 巧算小数乘法',
    expression: '6.5 × 10.2',
    lawName: '拆数 + 小数乘法分配律',
    exprAst: MUL(N('6.5'), N('10.2')),
    answerText: '66.3',
    answerValue: 66.3,
    allowDecimal: true,
    strategyOptions: [
      {
        id: 'a',
        label: '6.5 × 10 + 0.2',
        isCorrect: false,
        feedback: '把 10.2 拆成 10 + 0.2 后，6.5 也要和 0.2 相乘，不能只加 0.2 哦！'
      },
      {
        id: 'b',
        label: '6.5 × 10 - 6.5 × 0.2',
        isCorrect: false,
        feedback: '10.2 比 10 多 0.2，拆成 10 + 0.2，中间应该用加号而不是减号哦。'
      },
      {
        id: 'c',
        label: '6.5 × 10 + 6.5 × 0.2',
        isCorrect: true,
        feedback: '拆分精准！6.5 × 10 = 65，6.5 × 0.2 = 1.3，小数点对齐相加就通关啦！'
      }
    ],
    conventionalSteps: 5,
    smartSteps: 2,
    compareSummary: '竖式算 6.5×10.2 要写两层积并数位对齐（5 步）；拆成 10+0.2 只要 2 步！',
    stars: 3,
    step1ErrorTag: '小数拆分分配律漏乘',
    step2ErrorTag: '小数加法求和失误',
    hint: '分别算出 6.5 × 10 = 65 和 6.5 × 0.2 = 1.3，然后相加！',
    solutionSteps: [
      '6.5 × 10.2',
      '= 6.5 × (10 + 0.2)',
      '= 6.5 × 10 + 6.5 × 0.2',
      '= 65 + 1.3',
      '= 66.3'
    ]
  }
] as const;

// ==================== BigInt 精确十进制/有理数验算工具（零浮点误差） ====================

export interface ExactDecimal {
  /** 定点整数值 = value * 10^scale */
  scaled: bigint;
  scale: number;
}

export function parseExactDecimalString(raw: string): ExactDecimal | null {
  if (typeof raw !== 'string') return null;
  const normalized = raw
    .trim()
    .replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/[．。]/g, '.')
    .replace(/[,，\s]/g, '');
  const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(normalized);
  if (!match) return null;
  const sign = match[1] === '-' ? -1n : 1n;
  const intPart = match[2] ?? '0';
  const fracPart = match[3] ?? '';
  const digits = `${intPart}${fracPart}`;
  return {
    scaled: sign * BigInt(digits),
    scale: fracPart.length
  };
}

export function formatExactDecimal(dec: ExactDecimal): string {
  const negative = dec.scaled < 0n;
  let absScaled = negative ? -dec.scaled : dec.scaled;
  let scale = dec.scale;
  while (scale > 0 && absScaled % 10n === 0n) {
    absScaled /= 10n;
    scale -= 1;
  }
  const digits = absScaled.toString();
  if (scale === 0) {
    return `${negative && absScaled !== 0n ? '-' : ''}${digits}`;
  }
  const padded = digits.padStart(scale + 1, '0');
  const intPart = padded.slice(0, padded.length - scale);
  const fracPart = padded.slice(padded.length - scale);
  return `${negative ? '-' : ''}${intPart}.${fracPart}`;
}

export function areExactDecimalsEqual(a: ExactDecimal, b: ExactDecimal): boolean {
  const maxScale = Math.max(a.scale, b.scale);
  const aScaled = a.scaled * 10n ** BigInt(maxScale - a.scale);
  const bScaled = b.scaled * 10n ** BigInt(maxScale - b.scale);
  return aScaled === bScaled;
}

interface ExactRational {
  num: bigint;
  den: bigint;
}

function gcdBigInt(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x === 0n ? 1n : x;
}

function normalizeRational(num: bigint, den: bigint): ExactRational {
  if (den === 0n) throw new Error('Division by zero in ExactExprNode');
  const sign = den < 0n ? -1n : 1n;
  const g = gcdBigInt(num, den);
  return { num: (sign * num) / g, den: (sign * den) / g };
}

function evalAstToRational(node: ExactExprNode): ExactRational {
  if (node.kind === 'num') {
    const parsed = parseExactDecimalString(node.raw);
    if (!parsed) throw new Error(`Invalid numeric literal: ${node.raw}`);
    return normalizeRational(parsed.scaled, 10n ** BigInt(parsed.scale));
  }
  const l = evalAstToRational(node.left);
  const r = evalAstToRational(node.right);
  switch (node.op) {
    case '+':
      return normalizeRational(l.num * r.den + r.num * l.den, l.den * r.den);
    case '-':
      return normalizeRational(l.num * r.den - r.num * l.den, l.den * r.den);
    case '*':
      return normalizeRational(l.num * r.num, l.den * r.den);
    case '/':
      return normalizeRational(l.num * r.den, l.den * r.num);
  }
}

/**
 * 用纯 BigInt 有理数精确计算任意关卡算式的标准十进制最简文本（绝对无浮点误差）。
 */
export function computeExactSmartCalcExpr(node: ExactExprNode): string {
  const rat = evalAstToRational(node);
  let d = rat.den;
  let pow2 = 0;
  let pow5 = 0;
  while (d % 2n === 0n) {
    d /= 2n;
    pow2 += 1;
  }
  while (d % 5n === 0n) {
    d /= 5n;
    pow5 += 1;
  }
  if (d !== 1n) {
    throw new Error(`Non-terminating decimal rational: ${rat.num}/${rat.den}`);
  }
  const scale = Math.max(pow2, pow5);
  const mul = 2n ** BigInt(scale - pow2) * 5n ** BigInt(scale - pow5);
  return formatExactDecimal({ scaled: rat.num * mul, scale });
}

/**
 * 校验孩子提交的巧算得数（BigInt 精确比对，支持等价尾零如 480.0 === 480）。
 */
export function evaluateSmartCalcAnswer(
  level: SmartCalcLevel,
  rawInput: string
): SmartCalcAnswerCheck {
  const trimmed = (rawInput ?? '').trim();
  if (!trimmed) {
    return {
      ok: false,
      empty: true,
      feedback: '先用下方数字键盘填入你算出的得数再提交哦！'
    };
  }

  const parsedUser = parseExactDecimalString(trimmed);
  if (!parsedUser) {
    return {
      ok: false,
      invalid: true,
      feedback: '这里只需要输入数字（需要时加小数点），检查一下格式哦。'
    };
  }

  const expected = parseExactDecimalString(level.answerText);
  if (!expected) {
    return { ok: false, feedback: '题目标准答案配置异常' };
  }

  if (areExactDecimalsEqual(parsedUser, expected)) {
    const canonicalUser = formatExactDecimal(parsedUser);
    const hasTrailingZeros = trimmed.includes('.') && canonicalUser !== trimmed;
    return {
      ok: true,
      hasTrailingZeros,
      feedback: hasTrailingZeros
        ? `算得完全准确！末尾多余的 0 可以化简写成 ${level.answerText}，更简洁哦！`
        : '太棒了！又快又准，运算律已经变成你的超能力啦！'
    };
  }

  return {
    ok: false,
    feedback: '结果差一点点！再核对一下凑整后的小数点位置或末尾 0 的个数，也可以点「思路提示」哦。'
  };
}

function shuffleWithRng<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i]!;
    arr[i] = arr[j]!;
    arr[j] = tmp;
  }
  return arr;
}

/**
 * 均衡抽题：按 4 大运算律分类均衡抽取指定数量的不重复题目（用于 3 分钟挑战 & A4 打印卷）。
 */
export function pickBalancedSmartCalcQuestions(
  count: number,
  rng: () => number = Math.random
): SmartCalcLevel[] {
  const clamped = Math.max(1, Math.min(count, SMART_CALC_LEVELS.length));
  const byCat = SMART_CALC_CATEGORIES.map((cat) =>
    shuffleWithRng(
      SMART_CALC_LEVELS.filter((lvl) => lvl.category === cat.id),
      rng
    )
  );

  const picked: SmartCalcLevel[] = [];
  const pickedIds = new Set<string>();
  let round = 0;

  while (picked.length < clamped) {
    let addedInRound = false;
    for (const bucket of byCat) {
      if (picked.length >= clamped) break;
      const item = bucket[round];
      if (item && !pickedIds.has(item.id)) {
        picked.push(item);
        pickedIds.add(item.id);
        addedInRound = true;
      }
    }
    if (!addedInRound) break;
    round += 1;
  }

  return shuffleWithRng(picked, rng);
}

/** 生成 3 分钟巧算挑战赛 8 题不重复题组 */
export function buildSmartCalcChallengeDeck(
  count = 8,
  rng: () => number = Math.random
): SmartCalcLevel[] {
  return pickBalancedSmartCalcQuestions(count, rng);
}

/** 生成 A4 巧算专练卷（默认 12 题不重复，覆盖 4 大运算律） */
export function buildSmartCalcPrintSheet(
  count = 12,
  rng: () => number = Math.random
): SmartCalcPrintSheet {
  const items = pickBalancedSmartCalcQuestions(count, rng);
  const now = new Date();
  const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate()
  ).padStart(2, '0')}-${String(now.getHours()).padStart(2, '0')}${String(
    now.getMinutes()
  ).padStart(2, '0')}`;
  return {
    sheetId: `SC-${stamp}`,
    title: '运算律简便计算 A4 巧算专练卷',
    createdAt: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`,
    items
  };
}
