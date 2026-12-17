export type EquationCategory = 'balance' | 'one-step' | 'two-step' | 'word';

export interface EquationCategoryMeta {
  id: EquationCategory;
  label: string;
  shortLabel: string;
  description: string;
}

export interface BalanceTrayItem {
  /** x-block: 单个未知数积木; x-group: 含括号整体积木; weight: 数字砝码; minus-weight: 虚线待抵消减量 */
  kind: 'x-block' | 'x-group' | 'weight' | 'minus-weight';
  label: string;
  /** 重复渲染块数（如 3 个 x 积木块） */
  count?: number;
}

export interface EquationStep1Option {
  id: string;
  label: string;
  isCorrect: boolean;
  feedback: string;
}

export type EquationFormula =
  | { kind: 'ax_plus_b'; a: number; b: number; rhs: number }
  | { kind: 'x_div_a'; a: number; rhs: number }
  | { kind: 'a_minus_x'; a: number; rhs: number }
  | { kind: 'k_times_x_plus_b'; k: number; b: number; rhs: number }
  | { kind: 'x_plus_kx'; k: number; rhs: number };

export interface EquationBalanceLevel {
  id: string;
  category: EquationCategory;
  categoryLabel: string;
  unitLabel: string;
  title: string;
  /** 关卡卡片副标题（不剧透列式与答案） */
  cardPreview: string;
  /** 情境或题干说明（严禁剧透答案） */
  story: string;
  /** 题目展示方程（看天平/应用题在第一步通过后再亮出标准方程） */
  equationText: string;
  /** 是否在第一步完成前隐藏 equationText（看天平写方程 & 应用题设 x 列方程为 true） */
  hideEquationBeforeStep1: boolean;
  /** 第一步选对后展示的化简/确立方程 */
  afterStep1Equation: string;
  /** 第一步操作名称标签（展示在天平横梁上方动画提示条） */
  step1OperationBadge: string;
  /** 第一步问题引导 */
  step1Prompt: string;
  /** 3 个精选选项（含且仅含 1 个正确选项，不剧透答案） */
  step1Options: [EquationStep1Option, EquationStep1Option, EquationStep1Option];
  /** 初始左右托盘模型 */
  initialLeft: BalanceTrayItem[];
  initialRight: BalanceTrayItem[];
  /** 第一步变形/建模式后左右托盘模型 */
  afterStep1Left: BalanceTrayItem[];
  afterStep1Right: BalanceTrayItem[];
  /** 精确代数公式定义（供零浮点误差代入检验与单元测试） */
  formula: EquationFormula;
  /** 标准数值解 */
  solution: number;
  /** 标准答案展示文本 */
  solutionText: string;
  /** 答案单位（可选，应用题带单位） */
  unit?: string;
  /** 是否允许小数点输入（按关卡开启） */
  allowDecimal: boolean;
  /** 星星奖励 */
  stars: number;
  /** 错因标签（第一步/第二步） */
  step1ErrorTag: string;
  step2ErrorTag: string;
  /** 不剧透思路锦囊 */
  hint: string;
  /** 通关后的分步解方程复盘 */
  breakdownSteps: string[];
}

export interface EquationSubstitutionCheck {
  ok: boolean;
  empty?: boolean;
  invalid?: boolean;
  userValue: number | null;
  lhsValue: number | null;
  rhsValue: number;
  lhsExpressionText: string;
  rhsExpressionText: string;
  /** 天平倾斜方向：left-heavy(左边重)、right-heavy(右边重)、balanced(平衡) */
  tilt: 'left-heavy' | 'right-heavy' | 'balanced';
  feedback: string;
}

export const EQUATION_CATEGORIES: readonly EquationCategoryMeta[] = [
  {
    id: 'balance',
    label: '看天平写方程',
    shortLabel: '天平建式',
    description: '观察左右托盘的平衡关系，把实物积木翻译成含有未知数 x 的方程'
  },
  {
    id: 'one-step',
    label: '一步等式变形',
    shortLabel: '一步解方程',
    description: '运用等式性质 1 和性质 2，含小数加减乘除与减数未知数'
  },
  {
    id: 'two-step',
    label: '两步与含括号方程',
    shortLabel: '两步与括号',
    description: '先把含 x 的项或括号看作一个整体，分步拆解变简单'
  },
  {
    id: 'word',
    label: '生活应用题列方程',
    shortLabel: '应用题列式',
    description: '和倍、购物找零、相遇路程，找出等量关系设 x 列方程'
  }
] as const;

export const EQUATION_BALANCE_LEVELS: readonly EquationBalanceLevel[] = [
  // ==================== 1. 看天平写方程 / 识别等式性质（4 关） ====================
  {
    id: 'eq-bal-1',
    category: 'balance',
    categoryLabel: '看天平写方程',
    unitLabel: '五上·简易方程·天平建式',
    title: '砝码配平初体验',
    cardPreview: '左盘：x 与 12 ｜ 右盘：35',
    story: '天平正处于水平平衡状态：左盘放了 1 块未知重量的 x 积木和 1 个 12g 砝码，右盘放着 1 个 35g 砝码。请先看天平选出对应的方程！',
    equationText: 'x + 12 = 35',
    hideEquationBeforeStep1: true,
    afterStep1Equation: 'x + 12 = 35 → 两边同时减去 12',
    step1OperationBadge: '天平左右相等：x + 12 = 35',
    step1Prompt: '第 1 步：哪一个方程准确表示了这架平衡的天平？',
    step1Options: [
      {
        id: 'a',
        label: 'x + 12 = 35',
        isCorrect: true,
        feedback: '列式准确！左盘两样东西合起来是 x + 12，和右盘 35 相等。现在想象两边同时拿走 12，算出 x 吧！'
      },
      {
        id: 'b',
        label: 'x - 12 = 35',
        isCorrect: false,
        feedback: '仔细看左盘哦：12g 砝码是和 x 积木放在一起的，合起来应该用加法，不是减法。'
      },
      {
        id: 'c',
        label: '12x = 35',
        isCorrect: false,
        feedback: '左盘只有 1 块 x 积木再加 12g，不是 12 块 x 积木相乘哦。'
      }
    ],
    initialLeft: [
      { kind: 'x-block', label: 'x', count: 1 },
      { kind: 'weight', label: '12' }
    ],
    initialRight: [{ kind: 'weight', label: '35' }],
    afterStep1Left: [{ kind: 'x-block', label: 'x', count: 1 }],
    afterStep1Right: [{ kind: 'weight', label: '35 - 12' }],
    formula: { kind: 'ax_plus_b', a: 1, b: 12, rhs: 35 },
    solution: 23,
    solutionText: '23',
    allowDecimal: false,
    stars: 2,
    step1ErrorTag: '看天平列方程符号混淆',
    step2ErrorTag: '一步加法方程求解失误',
    hint: '想让左盘只剩下 x，需要把左右两边同时拿走 12g，看看右盘 35 拿走 12 后还剩多少。',
    breakdownSteps: [
      '由天平平衡列出方程：x + 12 = 35。',
      '根据等式性质 1，两边同时减去 12：x + 12 - 12 = 35 - 12。',
      '算出 x = 23，代入原式检验：23 + 12 = 35，左右相等！'
    ]
  },
  {
    id: 'eq-bal-2',
    category: 'balance',
    categoryLabel: '看天平写方程',
    unitLabel: '五上·简易方程·天平建式',
    title: '三块积木等重配平',
    cardPreview: '左盘：3 块 x ｜ 右盘：42',
    story: '左盘整齐码着 3 块完全相同的 x 积木，右盘放着总重 42g 的砝码，天平正好水平。选出表示这座天平的方程！',
    equationText: '3x = 42',
    hideEquationBeforeStep1: true,
    afterStep1Equation: '3x = 42 → 两边同时除以 3',
    step1OperationBadge: '3 个相同的 x 等于 42',
    step1Prompt: '第 1 步：根据天平左右托盘，应该列出哪个方程？',
    step1Options: [
      {
        id: 'a',
        label: 'x + 3 = 42',
        isCorrect: false,
        feedback: '左盘是 3 块一模一样的 x 积木，表示 3 个 x 相加（也就是 3x），而不是 x 加上 3g 砝码哦。'
      },
      {
        id: 'b',
        label: '3x = 42',
        isCorrect: true,
        feedback: '漂亮！3 块相同的 x 积木写作 3x。接下来把左右两盘同时平均分成 3 份，就能算出 1 块 x 有多重！'
      },
      {
        id: 'c',
        label: 'x ÷ 3 = 42',
        isCorrect: false,
        feedback: '左盘有 3 块完整的 x，是乘法关系 3x，不是把 x 分成 3 份哦。'
      }
    ],
    initialLeft: [{ kind: 'x-block', label: 'x', count: 3 }],
    initialRight: [{ kind: 'weight', label: '42' }],
    afterStep1Left: [{ kind: 'x-block', label: 'x', count: 1 }],
    afterStep1Right: [{ kind: 'weight', label: '42 ÷ 3' }],
    formula: { kind: 'ax_plus_b', a: 3, b: 0, rhs: 42 },
    solution: 14,
    solutionText: '14',
    allowDecimal: false,
    stars: 2,
    step1ErrorTag: '倍数关系方程列式错误',
    step2ErrorTag: '一步乘法方程求解失误',
    hint: '3 块相同的积木合起来重 42，两边同时除以 3 就能得到 1 块 x 的重量。',
    breakdownSteps: [
      '左盘 3 个 x 等于右盘 42，列方程：3x = 42。',
      '根据等式性质 2，两边同时除以 3：3x ÷ 3 = 42 ÷ 3。',
      '算出 x = 14，检验：3 × 14 = 42，天平完美平衡！'
    ]
  },
  {
    id: 'eq-bal-3',
    category: 'balance',
    categoryLabel: '看天平写方程',
    unitLabel: '五上·简易方程·天平建式',
    title: '小数砝码精密配平',
    cardPreview: '左盘：x 与 8.5 ｜ 右盘：20',
    story: '精密天平的左盘放着 1 块 x 积木和 1 个 8.5g 的小数砝码，右盘放着 20g 砝码，天平正好平衡。先选出正确的方程吧！',
    equationText: 'x + 8.5 = 20',
    hideEquationBeforeStep1: true,
    afterStep1Equation: 'x + 8.5 = 20 → 两边同时减去 8.5',
    step1OperationBadge: '精密天平：x + 8.5 = 20',
    step1Prompt: '第 1 步：以下哪个方程与精密天平的状态一致？',
    step1Options: [
      {
        id: 'a',
        label: '8.5x = 20',
        isCorrect: false,
        feedback: '8.5 是单独放在左盘的数字砝码，和 x 是相加关系，不是相乘哦。'
      },
      {
        id: 'b',
        label: 'x - 8.5 = 20',
        isCorrect: false,
        feedback: '左盘同时放了 x 和 8.5，合并重量用加法哦。'
      },
      {
        id: 'c',
        label: 'x + 8.5 = 20',
        isCorrect: true,
        feedback: '精准捕捉到小数砝码！现在两边同时拿走 8.5，注意小数减法要对齐小数点哦！'
      }
    ],
    initialLeft: [
      { kind: 'x-block', label: 'x', count: 1 },
      { kind: 'weight', label: '8.5' }
    ],
    initialRight: [{ kind: 'weight', label: '20' }],
    afterStep1Left: [{ kind: 'x-block', label: 'x', count: 1 }],
    afterStep1Right: [{ kind: 'weight', label: '20 - 8.5' }],
    formula: { kind: 'ax_plus_b', a: 1, b: 8.5, rhs: 20 },
    solution: 11.5,
    solutionText: '11.5',
    allowDecimal: true,
    stars: 2,
    step1ErrorTag: '小数天平列式错误',
    step2ErrorTag: '小数减法解方程失误',
    hint: '把 20 写成 20.0，再减去 8.5，十分位记得借位哦。',
    breakdownSteps: [
      '由左盘 x 与 8.5 等于右盘 20，得方程：x + 8.5 = 20。',
      '两边同时减去 8.5：x = 20 - 8.5 = 11.5。',
      '代入检验：11.5 + 8.5 = 20，左右相等！'
    ]
  },
  {
    id: 'eq-bal-4',
    category: 'balance',
    categoryLabel: '看天平写方程',
    unitLabel: '五上·简易方程·天平建式',
    title: '等式性质双操作识别',
    cardPreview: '左盘：2 块 x 与 6 ｜ 右盘：24',
    story: '左盘放着 2 块相同的 x 积木和 1 个 6g 砝码，右盘是 24g 砝码，天平平衡。先看图选出对应方程，再推算 x 的值！',
    equationText: '2x + 6 = 24',
    hideEquationBeforeStep1: true,
    afterStep1Equation: '2x + 6 = 24 → 先同时减 6 得 2x = 18',
    step1OperationBadge: '先去砝码 6：左盘剩 2x，右盘剩 18',
    step1Prompt: '第 1 步：哪一个方程符合天平现在的配重？',
    step1Options: [
      {
        id: 'a',
        label: '2x + 6 = 24',
        isCorrect: true,
        feedback: '完全正确！2 块 x 加上 6g 等于 24g。先同时拿走 6g 剩下 2x = 18，再平均分成 2 份算出 x！'
      },
      {
        id: 'b',
        label: '2(x + 6) = 24',
        isCorrect: false,
        feedback: '数一数 6g 砝码有几个？左盘只有 1 个 6g，不是每个 x 都配了 6g 哦。'
      },
      {
        id: 'c',
        label: '6x + 2 = 24',
        isCorrect: false,
        feedback: '再看看天平：是 2 块 x 积木和 6g 砝码，不要把块数和砝码数字写反了。'
      }
    ],
    initialLeft: [
      { kind: 'x-block', label: 'x', count: 2 },
      { kind: 'weight', label: '6' }
    ],
    initialRight: [{ kind: 'weight', label: '24' }],
    afterStep1Left: [{ kind: 'x-block', label: 'x', count: 2 }],
    afterStep1Right: [{ kind: 'weight', label: '18' }],
    formula: { kind: 'ax_plus_b', a: 2, b: 6, rhs: 24 },
    solution: 9,
    solutionText: '9',
    allowDecimal: false,
    stars: 2,
    step1ErrorTag: '复合天平列式错误',
    step2ErrorTag: '两步方程初体验失误',
    hint: '先把左右两盘同时拿走 6g，得到 2x = 18，再把 18 平均分成 2 份。',
    breakdownSteps: [
      '由天平列方程：2x + 6 = 24。',
      '两边同时减去 6，得 2x = 18。',
      '两边同时除以 2，得 x = 9。检验：2 × 9 + 6 = 24。'
    ]
  },

  // ==================== 2. 一步等式变形解方程（4 关） ====================
  {
    id: 'eq-one-1',
    category: 'one-step',
    categoryLabel: '一步等式变形',
    unitLabel: '五上·简易方程·一步变形',
    title: '小数减法反向补回',
    cardPreview: 'x - 4.5 = 8.2',
    story: '天平左盘原本是 x，拿走了 4.5 后与右盘的 8.2 保持平衡。要让左盘恢复成完整的 x，第一步该怎么保持天平平衡？',
    equationText: 'x - 4.5 = 8.2',
    hideEquationBeforeStep1: false,
    afterStep1Equation: 'x = 8.2 + 4.5',
    step1OperationBadge: '等式性质 1：两边同时加上 4.5',
    step1Prompt: '第 1 步：选择正确的等式变形操作，让左盘只留下 x：',
    step1Options: [
      {
        id: 'a',
        label: '两边同时减去 4.5',
        isCorrect: false,
        feedback: '左盘已经是 x - 4.5 了，再减去 4.5 会变成 x - 9，无法把 -4.5 抵消掉哦。'
      },
      {
        id: 'b',
        label: '两边同时加上 4.5',
        isCorrect: true,
        feedback: '太聪明啦！减 4.5 再加 4.5 正好抵消，左盘恢复成 x，右盘变成 8.2 + 4.5！'
      },
      {
        id: 'c',
        label: '左边加 4.5，右边减 4.5',
        isCorrect: false,
        feedback: '天平两边必须做完全相同的操作才能保持平衡，一边加一边减就会歪掉哦！'
      }
    ],
    initialLeft: [
      { kind: 'x-block', label: 'x', count: 1 },
      { kind: 'minus-weight', label: '- 4.5' }
    ],
    initialRight: [{ kind: 'weight', label: '8.2' }],
    afterStep1Left: [{ kind: 'x-block', label: 'x', count: 1 }],
    afterStep1Right: [
      { kind: 'weight', label: '8.2' },
      { kind: 'weight', label: '+ 4.5' }
    ],
    formula: { kind: 'ax_plus_b', a: 1, b: -4.5, rhs: 8.2 },
    solution: 12.7,
    solutionText: '12.7',
    allowDecimal: true,
    stars: 2,
    step1ErrorTag: '等式性质 1 加减方向选反',
    step2ErrorTag: '小数加法解方程失误',
    hint: '把 8.2 和 4.5 小数点对齐相加，先算十分位 2 + 5，再算个位 8 + 4。',
    breakdownSteps: [
      '原方程：x - 4.5 = 8.2。',
      '两边同时加上 4.5：x - 4.5 + 4.5 = 8.2 + 4.5。',
      '算出 x = 12.7，代入检验：12.7 - 4.5 = 8.2。'
    ]
  },
  {
    id: 'eq-one-2',
    category: 'one-step',
    categoryLabel: '一步等式变形',
    unitLabel: '五上·简易方程·一步变形',
    title: '小数系数等式性质 2',
    cardPreview: '2.5x = 15',
    story: '左盘放着 2.5 个 x 的等重组合，与右盘的 15 恰好平衡。选出一步化简到单个 x 的等式操作！',
    equationText: '2.5x = 15',
    hideEquationBeforeStep1: false,
    afterStep1Equation: 'x = 15 ÷ 2.5',
    step1OperationBadge: '等式性质 2：两边同时除以 2.5',
    step1Prompt: '第 1 步：要消去 x 前面的乘数 2.5，应该怎么变形？',
    step1Options: [
      {
        id: 'a',
        label: '两边同时减去 2.5',
        isCorrect: false,
        feedback: '2.5 和 x 是乘法关系（2.5 × x），减去 2.5 不能消掉乘数哦。'
      },
      {
        id: 'b',
        label: '两边同时乘 2.5',
        isCorrect: false,
        feedback: '两边再乘 2.5 会变成 6.25x，反而让系数变得更复杂啦。'
      },
      {
        id: 'c',
        label: '两边同时除以 2.5',
        isCorrect: true,
        feedback: '正确！根据等式性质 2，两边同时除以 2.5（非零数），就能直接算 15 ÷ 2.5 了！'
      }
    ],
    initialLeft: [{ kind: 'x-group', label: '2.5x' }],
    initialRight: [{ kind: 'weight', label: '15' }],
    afterStep1Left: [{ kind: 'x-block', label: 'x', count: 1 }],
    afterStep1Right: [{ kind: 'weight', label: '15 ÷ 2.5' }],
    formula: { kind: 'ax_plus_b', a: 2.5, b: 0, rhs: 15 },
    solution: 6,
    solutionText: '6',
    allowDecimal: true,
    stars: 2,
    step1ErrorTag: '等式性质 2 乘除方向错',
    step2ErrorTag: '除数是小数的除法失误',
    hint: '算 15 ÷ 2.5 时，被除数和除数可以同时扩大 10 倍，变成 150 ÷ 25！',
    breakdownSteps: [
      '原方程：2.5x = 15。',
      '两边同时除以 2.5：x = 15 ÷ 2.5 = 150 ÷ 25 = 6。',
      '代入检验：2.5 × 6 = 15，天平平衡！'
    ]
  },
  {
    id: 'eq-one-3',
    category: 'one-step',
    categoryLabel: '一步等式变形',
    unitLabel: '五上·简易方程·一步变形',
    title: '除法方程巧还原',
    cardPreview: 'x ÷ 4 = 6.5',
    story: '把未知量 x 平均分成 4 份后，每 1 份正好和右盘的 6.5 平衡。想还原出完整的 x，第一步该怎样操作天平？',
    equationText: 'x ÷ 4 = 6.5',
    hideEquationBeforeStep1: false,
    afterStep1Equation: 'x = 6.5 × 4',
    step1OperationBadge: '等式性质 2：两边同时乘 4',
    step1Prompt: '第 1 步：要消去“÷ 4”，天平两边应同时做什么？',
    step1Options: [
      {
        id: 'a',
        label: '两边同时乘 4',
        isCorrect: true,
        feedback: '非常棒！每份重 6.5，两边同时扩大到 4 倍，左盘还原成完整的 x，右盘是 6.5 × 4！'
      },
      {
        id: 'b',
        label: '两边同时除以 4',
        isCorrect: false,
        feedback: '左盘已经是 x ÷ 4 了，再除以 4 会越分越小哦。'
      },
      {
        id: 'c',
        label: '两边同时加上 4',
        isCorrect: false,
        feedback: '“÷ 4”是除法关系，需要用乘法“× 4”来还原，不能用加法哦。'
      }
    ],
    initialLeft: [{ kind: 'x-group', label: 'x ÷ 4' }],
    initialRight: [{ kind: 'weight', label: '6.5' }],
    afterStep1Left: [{ kind: 'x-block', label: 'x', count: 1 }],
    afterStep1Right: [{ kind: 'weight', label: '6.5 × 4' }],
    formula: { kind: 'x_div_a', a: 4, rhs: 6.5 },
    solution: 26,
    solutionText: '26',
    allowDecimal: true,
    stars: 2,
    step1ErrorTag: '除法方程还原操作选错',
    step2ErrorTag: '小数乘法解方程失误',
    hint: '可以把 6.5 × 4 拆成 6 × 4 和 0.5 × 4，再合起来！',
    breakdownSteps: [
      '原方程：x ÷ 4 = 6.5。',
      '两边同时乘 4：x ÷ 4 × 4 = 6.5 × 4。',
      '算出 x = 26，检验：26 ÷ 4 = 6.5，左右相等！'
    ]
  },
  {
    id: 'eq-one-4',
    category: 'one-step',
    categoryLabel: '一步等式变形',
    unitLabel: '五上·简易方程·一步变形',
    title: '减数是 x 的反转技巧',
    cardPreview: '18 - x = 7.4',
    story: '高频易错题来啦！18 减去未知数 x 等于 7.4。当减数是 x 时，先把“- x”请到天平另一边会更稳妥，选出规范的第一步变形！',
    equationText: '18 - x = 7.4',
    hideEquationBeforeStep1: false,
    afterStep1Equation: '18 = 7.4 + x → 再同时减去 7.4',
    step1OperationBadge: '两边同时加上 x：7.4 + x = 18',
    step1Prompt: '第 1 步：面对“18 - x = 7.4”，第一步最稳妥的等式变形是？',
    step1Options: [
      {
        id: 'a',
        label: '两边同时加上 18',
        isCorrect: false,
        feedback: '两边同时加 18 会变成 36 - x = 25.4，反而把数字变大了，还是没消掉“- x”哦。'
      },
      {
        id: 'b',
        label: '两边同时加上 x，转化为 7.4 + x = 18',
        isCorrect: true,
        feedback: '教科书级规范变形！把“- x”转化为“+ x”后，再两边同时减去 7.4 就轻松求出 x 了！'
      },
      {
        id: 'c',
        label: '直接算 18 + 7.4',
        isCorrect: false,
        feedback: '注意哦！如果 x 比 18 还大，18 - x 怎么会等于 7.4 呢？减数应该比被减数小。'
      }
    ],
    initialLeft: [
      { kind: 'weight', label: '18' },
      { kind: 'minus-weight', label: '- x' }
    ],
    initialRight: [{ kind: 'weight', label: '7.4' }],
    afterStep1Left: [{ kind: 'weight', label: '18' }],
    afterStep1Right: [
      { kind: 'weight', label: '7.4' },
      { kind: 'x-block', label: 'x', count: 1 }
    ],
    formula: { kind: 'a_minus_x', a: 18, rhs: 7.4 },
    solution: 10.6,
    solutionText: '10.6',
    allowDecimal: true,
    stars: 3,
    step1ErrorTag: '减数为未知数变形失误',
    step2ErrorTag: '小数退位减法失误',
    hint: '由 7.4 + x = 18，两边同时减去 7.4，也就是算 18.0 - 7.4。',
    breakdownSteps: [
      '原方程：18 - x = 7.4。',
      '两边同时加上 x，得 18 = 7.4 + x，即 7.4 + x = 18。',
      '两边同时减去 7.4，得 x = 18 - 7.4 = 10.6。检验：18 - 10.6 = 7.4！'
    ]
  },

  // ==================== 3. 两步及含括号方程（4 关） ====================
  {
    id: 'eq-two-1',
    category: 'two-step',
    categoryLabel: '两步与括号',
    unitLabel: '五上·简易方程·两步与括号',
    title: '先去常数再分份',
    cardPreview: '2x + 7 = 25',
    story: '左盘有 2 块 x 积木和 1 个 7g 砝码，右盘是 25g 砝码。先把 2x 看作一个整体，选出最省力的第一步操作！',
    equationText: '2x + 7 = 25',
    hideEquationBeforeStep1: false,
    afterStep1Equation: '2x = 18',
    step1OperationBadge: '两边同时减去 7 → 2x = 18',
    step1Prompt: '第 1 步：把 2x 看作一个整体，先怎么操作天平？',
    step1Options: [
      {
        id: 'a',
        label: '两边同时除以 2，得 x + 7 = 12.5',
        isCorrect: false,
        feedback: '注意哦！如果两边同时除以 2，左盘的 7 也要一起除以 2，写 x + 7 就漏除啦！先减 7 更简单。'
      },
      {
        id: 'b',
        label: '两边同时加上 7，得 2x = 32',
        isCorrect: false,
        feedback: '左盘是 + 7，再加 7 会变成 + 14，应该用减法把它拿走哦。'
      },
      {
        id: 'c',
        label: '两边同时减去 7，得 2x = 18',
        isCorrect: true,
        feedback: '步骤超清晰！先拿走两边各 7g，天平化简为 2x = 18，现在算出 x 吧！'
      }
    ],
    initialLeft: [
      { kind: 'x-block', label: 'x', count: 2 },
      { kind: 'weight', label: '7' }
    ],
    initialRight: [{ kind: 'weight', label: '25' }],
    afterStep1Left: [{ kind: 'x-block', label: 'x', count: 2 }],
    afterStep1Right: [{ kind: 'weight', label: '18' }],
    formula: { kind: 'ax_plus_b', a: 2, b: 7, rhs: 25 },
    solution: 9,
    solutionText: '9',
    allowDecimal: false,
    stars: 3,
    step1ErrorTag: '两步方程先消常数顺序错',
    step2ErrorTag: '两步方程求解失误',
    hint: '已经化简到 2x = 18，两边同时除以 2 就能算出 x 啦！',
    breakdownSteps: [
      '原方程：2x + 7 = 25。',
      '把 2x 看作整体，两边同时减去 7：2x = 18。',
      '两边同时除以 2：x = 9。检验：2 × 9 + 7 = 25！'
    ]
  },
  {
    id: 'eq-two-2',
    category: 'two-step',
    categoryLabel: '两步与括号',
    unitLabel: '五上·简易方程·两步与括号',
    title: '括号打包看整体',
    cardPreview: '3(x - 4) = 27',
    story: '左盘有 3 个完全相同的“(x - 4)”打包盒，右盘是 27g 砝码。先把括号里的 (x - 4) 当成一个整体，第一步怎么化简最巧妙？',
    equationText: '3(x - 4) = 27',
    hideEquationBeforeStep1: false,
    afterStep1Equation: 'x - 4 = 9',
    step1OperationBadge: '把 (x - 4) 看作整体，两边同时除以 3',
    step1Prompt: '第 1 步：面对含括号方程 3(x - 4) = 27，第一步最巧妙的变形是？',
    step1Options: [
      {
        id: 'a',
        label: '两边同时除以 3，得 x - 4 = 9',
        isCorrect: true,
        feedback: '太赞了！3 盒合起来重 27，两边同时除以 3 立刻得到 1 盒重 9（x - 4 = 9），接着两边同时加 4 算出 x！'
      },
      {
        id: 'b',
        label: '两边同时加上 4，得 3x = 31',
        isCorrect: false,
        feedback: '4 被关在括号里，外面还乘着 3 呢（其实是少了 3 个 4），不能直接只加 1 个 4 哦！'
      },
      {
        id: 'c',
        label: '去括号得 3x - 4 = 27',
        isCorrect: false,
        feedback: '乘法分配律要照顾到括号里的每一项，3 只乘了 x 却忘了乘 4 哦。'
      }
    ],
    initialLeft: [{ kind: 'x-group', label: 'x - 4', count: 3 }],
    initialRight: [{ kind: 'weight', label: '27' }],
    afterStep1Left: [
      { kind: 'x-block', label: 'x', count: 1 },
      { kind: 'minus-weight', label: '- 4' }
    ],
    afterStep1Right: [{ kind: 'weight', label: '9' }],
    formula: { kind: 'k_times_x_plus_b', k: 3, b: -4, rhs: 27 },
    solution: 13,
    solutionText: '13',
    allowDecimal: false,
    stars: 3,
    step1ErrorTag: '含括号方程整体变形错',
    step2ErrorTag: '含括号方程求解失误',
    hint: '已经得到 x - 4 = 9，两边同时加上 4 就能求出 x！',
    breakdownSteps: [
      '原方程：3(x - 4) = 27。',
      '把 (x - 4) 看作整体，两边同时除以 3：x - 4 = 9。',
      '两边同时加上 4：x = 13。检验：3 × (13 - 4) = 3 × 9 = 27！'
    ]
  },
  {
    id: 'eq-two-3',
    category: 'two-step',
    categoryLabel: '两步与括号',
    unitLabel: '五上·简易方程·两步与括号',
    title: '先补减数再均分',
    cardPreview: '5x - 12 = 38',
    story: '左盘放着 5 块 x 积木并减去 12，右盘放着 38，天平刚好平衡。先消掉“- 12”，让左盘只剩下 5 块完整的 x 吧！',
    equationText: '5x - 12 = 38',
    hideEquationBeforeStep1: false,
    afterStep1Equation: '5x = 50',
    step1OperationBadge: '两边同时加上 12 → 5x = 50',
    step1Prompt: '第 1 步：选出把 5x - 12 = 38 化成一步方程的正确操作：',
    step1Options: [
      {
        id: 'a',
        label: '两边同时减去 12，得 5x = 26',
        isCorrect: false,
        feedback: '左盘本来就少了 12（- 12），要补回来得用加法，不是再减 12 哦。'
      },
      {
        id: 'b',
        label: '两边同时加上 12，得 5x = 50',
        isCorrect: true,
        feedback: '精准配平！38 + 12 正好凑成整十数 50，接下来从 5x = 50 算出 x 就一目了然啦！'
      },
      {
        id: 'c',
        label: '两边同时除以 5，得 x - 12 = 7.6',
        isCorrect: false,
        feedback: '两边同时除以 5 时，- 12 也要除以 5，不能保留 - 12 不变哦。'
      }
    ],
    initialLeft: [
      { kind: 'x-block', label: 'x', count: 5 },
      { kind: 'minus-weight', label: '- 12' }
    ],
    initialRight: [{ kind: 'weight', label: '38' }],
    afterStep1Left: [{ kind: 'x-block', label: 'x', count: 5 }],
    afterStep1Right: [{ kind: 'weight', label: '50' }],
    formula: { kind: 'ax_plus_b', a: 5, b: -12, rhs: 38 },
    solution: 10,
    solutionText: '10',
    allowDecimal: false,
    stars: 3,
    step1ErrorTag: '两步方程加减还原方向错',
    step2ErrorTag: '两步方程求解失误',
    hint: '由 5x = 50，两边同时除以 5，想一想 5 乘几等于 50。',
    breakdownSteps: [
      '原方程：5x - 12 = 38。',
      '两边同时加上 12：5x = 38 + 12 = 50。',
      '两边同时除以 5：x = 10。检验：5 × 10 - 12 = 38！'
    ]
  },
  {
    id: 'eq-two-4',
    category: 'two-step',
    categoryLabel: '两步与括号',
    unitLabel: '五上·简易方程·两步与括号',
    title: '小数括号综合闯关',
    cardPreview: '4(x + 2.5) = 26',
    story: '左盘有 4 组完全相同的“(x + 2.5)”积木组合，右盘是 26g 砝码。先把括号整体除以 4，再算小数减法！',
    equationText: '4(x + 2.5) = 26',
    hideEquationBeforeStep1: false,
    afterStep1Equation: 'x + 2.5 = 6.5',
    step1OperationBadge: '两边同时除以 4 → x + 2.5 = 6.5',
    step1Prompt: '第 1 步：把 (x + 2.5) 当成一个整体，第一步应该怎么变形？',
    step1Options: [
      {
        id: 'a',
        label: '两边同时减去 2.5，得 4x = 23.5',
        isCorrect: false,
        feedback: '注意括号里有 4 个 2.5，只减 1 个 2.5 不能消掉括号里的数哦。'
      },
      {
        id: 'b',
        label: '去括号得 4x + 2.5 = 26',
        isCorrect: false,
        feedback: '展开括号时 4 必须同时乘 x 和 2.5，漏乘 2.5 是常见陷阱哦！'
      },
      {
        id: 'c',
        label: '两边同时除以 4，得 x + 2.5 = 6.5',
        isCorrect: true,
        feedback: '思路清晰！26 ÷ 4 = 6.5，现在只需两边同时减去 2.5，就能解出 x！'
      }
    ],
    initialLeft: [{ kind: 'x-group', label: 'x + 2.5', count: 4 }],
    initialRight: [{ kind: 'weight', label: '26' }],
    afterStep1Left: [
      { kind: 'x-block', label: 'x', count: 1 },
      { kind: 'weight', label: '2.5' }
    ],
    afterStep1Right: [{ kind: 'weight', label: '6.5' }],
    formula: { kind: 'k_times_x_plus_b', k: 4, b: 2.5, rhs: 26 },
    solution: 4,
    solutionText: '4',
    allowDecimal: true,
    stars: 3,
    step1ErrorTag: '含小数括号方程变形错',
    step2ErrorTag: '含小数括号方程求解失误',
    hint: '已经化简到 x + 2.5 = 6.5，两边同时减去 2.5，小数部分刚好抵消！',
    breakdownSteps: [
      '原方程：4(x + 2.5) = 26。',
      '两边同时除以 4：x + 2.5 = 6.5。',
      '两边同时减去 2.5：x = 4。检验：4 × (4 + 2.5) = 4 × 6.5 = 26！'
    ]
  },

  // ==================== 4. 生活应用题设 x 列方程（3 关） ====================
  {
    id: 'eq-word-1',
    category: 'word',
    categoryLabel: '应用题列式',
    unitLabel: '五上·简易方程·列方程解应用题',
    title: '校园花坛和倍问题',
    cardPreview: '和倍关系 · 共 48 盆花',
    story: '校园花坛里月季花和郁金香一共有 48 盆，月季花的盆数是郁金香的 3 倍。设郁金香有 x 盆，请先列出正确的方程，再求出郁金香有多少盆！',
    equationText: 'x + 3x = 48',
    hideEquationBeforeStep1: true,
    afterStep1Equation: 'x + 3x = 48 → 合并同类项得 4x = 48',
    step1OperationBadge: '等量关系：郁金香 + 月季花 = 48 盆',
    step1Prompt: '第 1 步：设郁金香有 x 盆，月季花有 3x 盆，下面哪个方程正确？',
    step1Options: [
      {
        id: 'a',
        label: 'x + 3x = 48',
        isCorrect: true,
        feedback: '找准等量关系啦！1 个 x 加 3 个 x 一共是 4x，由 4x = 48 就能算出郁金香的盆数！'
      },
      {
        id: 'b',
        label: '3x = 48',
        isCorrect: false,
        feedback: '48 盆是两种花合起来的总数，不能只算月季花的 3x，别忘了加上郁金香的 1 个 x 哦！'
      },
      {
        id: 'c',
        label: '3x - x = 48',
        isCorrect: false,
        feedback: '题目说的是“一共有 48 盆”，表示两种花相加的和，不是相差哦。'
      }
    ],
    initialLeft: [
      { kind: 'x-block', label: '郁金香 x', count: 1 },
      { kind: 'x-group', label: '月季 3x' }
    ],
    initialRight: [{ kind: 'weight', label: '48 盆' }],
    afterStep1Left: [{ kind: 'x-block', label: 'x', count: 4 }],
    afterStep1Right: [{ kind: 'weight', label: '48' }],
    formula: { kind: 'x_plus_kx', k: 3, rhs: 48 },
    solution: 12,
    solutionText: '12',
    unit: '盆',
    allowDecimal: false,
    stars: 3,
    step1ErrorTag: '和倍问题漏加 1 倍量',
    step2ErrorTag: '和倍方程计算失误',
    hint: 'x + 3x 合并起来等于 4x，再把 48 平均分成 4 份即可。',
    breakdownSteps: [
      '设郁金香有 x 盆，则月季花有 3x 盆。',
      '列方程：x + 3x = 48，合并得 4x = 48。',
      '两边同时除以 4：x = 12。检验：12 + 3 × 12 = 48（盆）！'
    ]
  },
  {
    id: 'eq-word-2',
    category: 'word',
    categoryLabel: '应用题列式',
    unitLabel: '五上·简易方程·列方程解应用题',
    title: '文具店购物找零',
    cardPreview: '购物找零 · 付 50 元找回 14 元',
    story: '乐乐在文具店买了 4 本单价相同的笔记本，付给收银员 50 元，找回 14 元。设每本笔记本 x 元，先列出等量方程再求出单价！',
    equationText: '4x + 14 = 50',
    hideEquationBeforeStep1: true,
    afterStep1Equation: '4x + 14 = 50 → 两边同时减 14 得 4x = 36',
    step1OperationBadge: '总价 + 找回的钱 = 付出的钱',
    step1Prompt: '第 1 步：根据“4 本笔记本的价钱 + 找回 14 元 = 付出的 50 元”，选出正确方程：',
    step1Options: [
      {
        id: 'a',
        label: '4x - 14 = 50',
        isCorrect: false,
        feedback: '4 本笔记本的钱比 50 元少，减去 14 不会等于 50 元哦；应该是笔记本总价加上找回的 14 元等于 50 元。'
      },
      {
        id: 'b',
        label: '4x + 14 = 50',
        isCorrect: true,
        feedback: '等量关系抓得非常稳！先从 50 里去掉找回的 14 元得到 4x = 36，再算每本多少钱！'
      },
      {
        id: 'c',
        label: '4(x + 14) = 50',
        isCorrect: false,
        feedback: '找回的 14 元是一共找回的总钱数，不是每买一本都找回 14 元哦。'
      }
    ],
    initialLeft: [
      { kind: 'x-block', label: 'x 元', count: 4 },
      { kind: 'weight', label: '找回 14' }
    ],
    initialRight: [{ kind: 'weight', label: '付出 50' }],
    afterStep1Left: [{ kind: 'x-block', label: 'x', count: 4 }],
    afterStep1Right: [{ kind: 'weight', label: '36' }],
    formula: { kind: 'ax_plus_b', a: 4, b: 14, rhs: 50 },
    solution: 9,
    solutionText: '9',
    unit: '元',
    allowDecimal: false,
    stars: 3,
    step1ErrorTag: '购物找零等量关系列错',
    step2ErrorTag: '购物方程求解失误',
    hint: '4 本笔记本一共花了 50 - 14 = 36 元，再除以 4 就知道每本多少元啦！',
    breakdownSteps: [
      '设每本笔记本 x 元，等量关系：买书总价 + 找回金额 = 付出金额。',
      '列方程：4x + 14 = 50，两边同时减 14 得 4x = 36。',
      '两边同时除以 4：x = 9。检验：4 × 9 + 14 = 50（元）！'
    ]
  },
  {
    id: 'eq-word-3',
    category: 'word',
    categoryLabel: '应用题列式',
    unitLabel: '五上·简易方程·列方程解应用题',
    title: '双车相对相遇路程',
    cardPreview: '相遇路程 · 相距 390 千米',
    story: '甲、乙两车同时从相距 390 千米的两地相对开出，经过 3 小时相遇。已知甲车每小时行 62 千米，设乙车每小时行 x 千米，先列方程再求乙车速度！',
    equationText: '3(62 + x) = 390',
    hideEquationBeforeStep1: true,
    afterStep1Equation: '3(62 + x) = 390 → 两边同时除以 3 得 62 + x = 130',
    step1OperationBadge: '速度和 × 相遇时间 = 总路程',
    step1Prompt: '第 1 步：利用“速度和 × 相遇时间 = 总路程”，选出正确的方程：',
    step1Options: [
      {
        id: 'a',
        label: '62 + 3x = 390',
        isCorrect: false,
        feedback: '两车是同时开出 3 小时相遇的，甲车也行驶了 3 小时，不能漏乘甲车的时间 3 哦！'
      },
      {
        id: 'b',
        label: '3(62 - x) = 390',
        isCorrect: false,
        feedback: '两车“相对开出”是越来越近，每小时合起来走的路程应该是速度相加，不是相减哦。'
      },
      {
        id: 'c',
        label: '3(62 + x) = 390',
        isCorrect: true,
        feedback: '太稳了！先把 (62 + x) 看作速度和，两边同时除以 3 得速度和 130 千米/时，再减去甲车速度就能求出 x！'
      }
    ],
    initialLeft: [{ kind: 'x-group', label: '62 + x', count: 3 }],
    initialRight: [{ kind: 'weight', label: '390 km' }],
    afterStep1Left: [
      { kind: 'weight', label: '62' },
      { kind: 'x-block', label: 'x', count: 1 }
    ],
    afterStep1Right: [{ kind: 'weight', label: '130' }],
    formula: { kind: 'k_times_x_plus_b', k: 3, b: 62, rhs: 390 },
    solution: 68,
    solutionText: '68',
    unit: '千米/时',
    allowDecimal: false,
    stars: 3,
    step1ErrorTag: '相遇问题速度和列式错',
    step2ErrorTag: '相遇方程求解失误',
    hint: '由 62 + x = 130，两边同时减去 62 就能求出乙车每小时行多少千米！',
    breakdownSteps: [
      '设乙车每小时行 x 千米，两车速度和为 (62 + x) 千米/时。',
      '列方程：3(62 + x) = 390，两边同时除以 3 得 62 + x = 130。',
      '两边同时减去 62：x = 68。检验：3 × (62 + 68) = 3 × 130 = 390（千米）！'
    ]
  }
] as const;

/** 消除 JS 浮点尾差，格式化用于展示与比较 */
export function roundEquationNumber(val: number, digits = 6): number {
  const factor = 10 ** digits;
  return Math.round(val * factor) / factor;
}

export function formatEquationNumber(val: number): string {
  const clean = roundEquationNumber(val, 4);
  if (Object.is(clean, -0)) return '0';
  return String(clean);
}

/**
 * 解析孩子输入的数字（支持全角数字、中文小数点与首尾空格）。
 */
export function parseEquationInput(raw: string): number | null {
  if (typeof raw !== 'string') return null;
  const normalized = raw
    .trim()
    .replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/[．。]/g, '.')
    .replace(/[,，\s]/g, '');
  if (!normalized || !/^\d+(?:\.\d+)?$/.test(normalized)) {
    return null;
  }
  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}

/**
 * 独立根据代数公式计算左右两边数值及代入算式文本（严禁使用 eval）。
 */
export function evaluateEquationSides(
  formula: EquationFormula,
  xVal: number
): { lhs: number; rhs: number; lhsText: string; rhsText: string } {
  const xStr = formatEquationNumber(xVal);

  switch (formula.kind) {
    case 'ax_plus_b': {
      const lhs = roundEquationNumber(formula.a * xVal + formula.b);
      const aPart = formula.a === 1 ? xStr : `${formula.a} × ${xStr}`;
      const bPart =
        formula.b === 0
          ? ''
          : formula.b > 0
            ? ` + ${formula.b}`
            : ` - ${Math.abs(formula.b)}`;
      return {
        lhs,
        rhs: formula.rhs,
        lhsText: `${aPart}${bPart} = ${formatEquationNumber(lhs)}`,
        rhsText: formatEquationNumber(formula.rhs)
      };
    }
    case 'x_div_a': {
      const lhs = roundEquationNumber(xVal / formula.a);
      return {
        lhs,
        rhs: formula.rhs,
        lhsText: `${xStr} ÷ ${formula.a} = ${formatEquationNumber(lhs)}`,
        rhsText: formatEquationNumber(formula.rhs)
      };
    }
    case 'a_minus_x': {
      const lhs = roundEquationNumber(formula.a - xVal);
      return {
        lhs,
        rhs: formula.rhs,
        lhsText: `${formula.a} - ${xStr} = ${formatEquationNumber(lhs)}`,
        rhsText: formatEquationNumber(formula.rhs)
      };
    }
    case 'k_times_x_plus_b': {
      const lhs = roundEquationNumber(formula.k * (xVal + formula.b));
      const inner =
        formula.b >= 0
          ? `${xStr} + ${formula.b}`
          : `${xStr} - ${Math.abs(formula.b)}`;
      return {
        lhs,
        rhs: formula.rhs,
        lhsText: `${formula.k} × (${inner}) = ${formatEquationNumber(lhs)}`,
        rhsText: formatEquationNumber(formula.rhs)
      };
    }
    case 'x_plus_kx': {
      const lhs = roundEquationNumber(xVal + formula.k * xVal);
      return {
        lhs,
        rhs: formula.rhs,
        lhsText: `${xStr} + ${formula.k} × ${xStr} = ${formatEquationNumber(lhs)}`,
        rhsText: formatEquationNumber(formula.rhs)
      };
    }
  }
}

/**
 * 代入检验：把孩子算出的 x 值代回原方程左右两边，并计算天平倾斜方向与友好反馈。
 */
export function verifyEquationSubstitution(
  level: EquationBalanceLevel,
  rawInput: string
): EquationSubstitutionCheck {
  const trimmed = (rawInput ?? '').trim();
  if (!trimmed) {
    return {
      ok: false,
      empty: true,
      userValue: null,
      lhsValue: null,
      rhsValue: level.formula.rhs,
      lhsExpressionText: '',
      rhsExpressionText: formatEquationNumber(level.formula.rhs),
      tilt: 'balanced',
      feedback: '先用下方数字键盘输入你算出的 x，再点击「代入天平检验」哦！'
    };
  }

  const parsed = parseEquationInput(trimmed);
  if (parsed === null) {
    return {
      ok: false,
      invalid: true,
      userValue: null,
      lhsValue: null,
      rhsValue: level.formula.rhs,
      lhsExpressionText: '',
      rhsExpressionText: formatEquationNumber(level.formula.rhs),
      tilt: 'balanced',
      feedback: '这里只需要填数字（必要时带小数点），检查一下有没有多余字符哦。'
    };
  }

  const { lhs, rhs, lhsText, rhsText } = evaluateEquationSides(level.formula, parsed);
  const diff = roundEquationNumber(lhs - rhs, 5);

  if (Math.abs(diff) <= 1e-4) {
    return {
      ok: true,
      userValue: parsed,
      lhsValue: lhs,
      rhsValue: rhs,
      lhsExpressionText: lhsText,
      rhsExpressionText: rhsText,
      tilt: 'balanced',
      feedback: `代入检验完全相等！左边 ${lhsText}，右边 = ${rhsText}，天平稳稳平衡，恭喜通关！`
    };
  }

  const tilt: 'left-heavy' | 'right-heavy' = diff > 0 ? 'left-heavy' : 'right-heavy';
  const compareWord = diff > 0 ? '重了一些（偏大）' : '轻了一些（偏小）';
  return {
    ok: false,
    userValue: parsed,
    lhsValue: lhs,
    rhsValue: rhs,
    lhsExpressionText: lhsText,
    rhsExpressionText: rhsText,
    tilt,
    feedback: `代入检验发现天平歪啦：左边算得 ${formatEquationNumber(lhs)}，比右边 ${rhsText} ${compareWord}，再调整一下 x 的值试试！`
  };
}
