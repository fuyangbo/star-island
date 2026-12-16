import { parseCurriculumNumber } from '../engine/curriculumEngine';
import type { GradeLevel } from '../types/game';

export type TapeCategory =
  | 'sum-diff'
  | 'sum-multiple'
  | 'diff-multiple'
  | 'unitary'
  | 'motion'
  | 'bridge';

export type TapeBarColor = 'mint' | 'sky' | 'amber' | 'violet';

export interface TapeCategoryMeta {
  id: TapeCategory;
  label: string;
  shortLabel: string;
  summary: string;
}

export interface TapeBarConfig {
  id: string;
  label: string;
  /** 标准目标份数（用于线段等分渲染与搭图验证） */
  units: number;
  /** 进入关卡时的初始份数 */
  initialUnits: number;
  /** 是否允许学生通过 +1 份 / -1 份 调整 */
  adjustable?: boolean;
  minUnits?: number;
  maxUnits?: number;
  /** 每个等分格内的文字提示 */
  unitChipLabel?: string;
  /** 额外差量段文本（如“多 12 本”“少 6 个”） */
  extraLabel?: string;
  /** 额外差量段形态：plus 为实线加段，minus 为虚线缺口段 */
  extraKind?: 'plus' | 'minus';
  /** 是否在学生选中正确数量关系标注后高亮/展示差量段 */
  extraNeedsTag?: boolean;
  color: TapeBarColor;
}

export interface TapeTagChoice {
  id: string;
  label: string;
}

export interface TapeBuildGoal {
  instruction: string;
  targetBarUnits: Record<string, number>;
  tagPrompt: string;
  tagChoices: TapeTagChoice[];
  correctTagId: string;
  braceLabel: string;
  braceKind: 'total' | 'diff' | 'span';
}

export interface TapeStepWrongHint {
  match: number;
  message: string;
}

export interface TapeStepField {
  id: string;
  prompt: string;
  formulaHint?: string;
  answer: number;
  unit: string;
  wrongHints?: TapeStepWrongHint[];
}

export interface TapeDiagramLevel {
  id: string;
  grade: GradeLevel;
  category: TapeCategory;
  categoryLabel: string;
  title: string;
  story: string;
  bars: TapeBarConfig[];
  buildGoal: TapeBuildGoal;
  steps: [TapeStepField, TapeStepField];
  hint: string;
  solutionSummary: string;
  stars: number;
}

export interface TapeBuildEvaluation {
  ok: boolean;
  wrongBarIds: string[];
  tagWrong: boolean;
  feedback: string;
}

export interface TapeStepEvaluation {
  ok: boolean;
  wrongStepIds: string[];
  feedback: string;
}

export const TAPE_CATEGORIES: readonly TapeCategoryMeta[] = [
  {
    id: 'sum-diff',
    label: '和差问题',
    shortLabel: '和差',
    summary: '已知两数之和与差，截长补短变一样长'
  },
  {
    id: 'sum-multiple',
    label: '和倍问题',
    shortLabel: '和倍',
    summary: '找准 1 倍量，总和对应「几倍 + 1」份'
  },
  {
    id: 'diff-multiple',
    label: '差倍问题',
    shortLabel: '差倍',
    summary: '对齐起点看多出几份，差量对应「几倍 - 1」份'
  },
  {
    id: 'unitary',
    label: '归一与归总',
    shortLabel: '归一',
    summary: '先求 1 份单量（归一），或先求不变总量（归总）'
  },
  {
    id: 'motion',
    label: '相遇与追及',
    shortLabel: '行程',
    summary: '相向看速度和，同向看速度差与路程差'
  },
  {
    id: 'bridge',
    label: '鸡兔与倍比进阶',
    shortLabel: '进阶',
    summary: '鸡兔同笼腿差转换、小数与分数倍比化整份'
  }
] as const;

export const TAPE_DIAGRAM_LEVELS: readonly TapeDiagramLevel[] = [
  // ==================== 1. 和差问题（3 题） ====================
  {
    id: 'tape-sd-1',
    grade: 4,
    category: 'sum-diff',
    categoryLabel: '和差问题',
    title: '图书角的故事书与科普书',
    story:
      '班级图书角共有故事书和科普书 84 本，其中故事书比科普书多 12 本。科普书和故事书各有多少本？',
    bars: [
      {
        id: 'sci',
        label: '科普书',
        units: 1,
        initialUnits: 1,
        adjustable: false,
        unitChipLabel: '1份',
        color: 'mint'
      },
      {
        id: 'story',
        label: '故事书',
        units: 1,
        initialUnits: 2,
        adjustable: true,
        minUnits: 1,
        maxUnits: 4,
        unitChipLabel: '1份',
        extraLabel: '多 12 本',
        extraKind: 'plus',
        extraNeedsTag: true,
        color: 'sky'
      }
    ],
    buildGoal: {
      instruction:
        '「多 12 本」不是「2 倍」哦！先把故事书的整份调成与科普书相同的 1 份，再选出正确的数量关系标注。',
      targetBarUnits: { story: 1 },
      tagPrompt: '为线段图贴上正确的总量与差量标注：',
      tagChoices: [
        { id: 'sum84-diff12', label: '共 84 本，故事书多出 12 本' },
        { id: 'sum84-2x', label: '共 84 本，故事书是科普书的 2 倍' },
        { id: 'diff84-12', label: '相差 84 本，故事书多出 12 本' }
      ],
      correctTagId: 'sum84-diff12',
      braceLabel: '一共 84 本',
      braceKind: 'total'
    },
    steps: [
      {
        id: 'step1',
        prompt: '先去掉故事书多出的 12 本，两份一样长，算 1 份（科普书）有多少本？',
        formulaHint: '(84 - 12) ÷ 2',
        answer: 36,
        unit: '本',
        wrongHints: [
          { match: 42, message: '84 ÷ 2 是两样同样多时的本数，记得先减去多出的 12 本再平均分！' },
          { match: 72, message: '72 本是两份科普书合起来的本数，别忘了再除以 2 哦！' }
        ]
      },
      {
        id: 'step2',
        prompt: '再加上多出的 12 本，故事书有多少本？',
        formulaHint: '科普书 + 12',
        answer: 48,
        unit: '本',
        wrongHints: [
          { match: 24, message: '故事书比科普书多 12 本，应该用加法而不是减法哦！' }
        ]
      }
    ],
    hint: '把故事书多出的 12 本盖住，剩下的 72 本正好是 2 条一样长的「科普书」线段！',
    solutionSummary: '小数 = (和 - 差) ÷ 2 = (84 - 12) ÷ 2 = 36（本）；大数 = 36 + 12 = 48（本）。',
    stars: 2
  },
  {
    id: 'tape-sd-2',
    grade: 4,
    category: 'sum-diff',
    categoryLabel: '和差问题',
    title: '跳绳接力的两队总分',
    story:
      '阳光队和彩虹队在跳绳接力赛中共得了 136 分，彩虹队比阳光队少 18 分。阳光队得了多少分？',
    bars: [
      {
        id: 'rainbow',
        label: '彩虹队',
        units: 1,
        initialUnits: 1,
        adjustable: false,
        unitChipLabel: '1份',
        color: 'amber'
      },
      {
        id: 'sun',
        label: '阳光队',
        units: 1,
        initialUnits: 2,
        adjustable: true,
        minUnits: 1,
        maxUnits: 4,
        unitChipLabel: '1份',
        extraLabel: '多 18 分',
        extraKind: 'plus',
        extraNeedsTag: true,
        color: 'mint'
      }
    ],
    buildGoal: {
      instruction:
        '「彩虹队比阳光队少 18 分」也就是「阳光队比彩虹队多 18 分」。把阳光队整份调成 1 份，再选出正确的关系标注。',
      targetBarUnits: { sun: 1 },
      tagPrompt: '怎么把两条线段补成 2 个「阳光队」？',
      tagChoices: [
        { id: 'add18-two-sun', label: '共 136 分，给彩虹队补 18 分变成 2 个阳光队' },
        { id: 'sub18-two-sun', label: '共 136 分，减去 18 分直接就是 2 个阳光队' },
        { id: 'double-sun', label: '阳光队是彩虹队的 2 倍' }
      ],
      correctTagId: 'add18-two-sun',
      braceLabel: '两队共 136 分',
      braceKind: 'total'
    },
    steps: [
      {
        id: 'step1',
        prompt: '把彩虹队补上 18 分，变成 2 个阳光队，此时总分是多少分？',
        formulaHint: '136 + 18',
        answer: 154,
        unit: '分',
        wrongHints: [
          { match: 118, message: '136 - 18 得到的是 2 个彩虹队，这里我们要先凑 2 个阳光队哦！' }
        ]
      },
      {
        id: 'step2',
        prompt: '由此算出阳光队实际得了多少分？',
        formulaHint: '154 ÷ 2',
        answer: 77,
        unit: '分',
        wrongHints: [
          { match: 59, message: '59 分是彩虹队的得分，阳光队还要比彩虹队多 18 分哦！' }
        ]
      }
    ],
    hint: '求大数用「补齐法」：给较短的彩虹队补上 18 分，总分就变成 2 个阳光队的分数。',
    solutionSummary: '大数 = (和 + 差) ÷ 2 = (136 + 18) ÷ 2 = 77（分）；验算：彩虹队 59 分，77 + 59 = 136 分。',
    stars: 2
  },
  {
    id: 'tape-sd-3',
    grade: 5,
    category: 'sum-diff',
    categoryLabel: '和差问题',
    title: '两袋草莓的移多补少',
    story:
      '甲、乙两袋草莓共重 9.6 千克。如果从甲袋拿出 0.8 千克放到乙袋，两袋就一样重了。原来甲袋草莓重多少千克？',
    bars: [
      {
        id: 'bagB',
        label: '原来乙袋',
        units: 1,
        initialUnits: 1,
        adjustable: false,
        unitChipLabel: '1份',
        color: 'sky'
      },
      {
        id: 'bagA',
        label: '原来甲袋',
        units: 1,
        initialUnits: 2,
        adjustable: true,
        minUnits: 1,
        maxUnits: 4,
        unitChipLabel: '1份',
        extraLabel: '多 1.6 kg',
        extraKind: 'plus',
        extraNeedsTag: true,
        color: 'violet'
      }
    ],
    buildGoal: {
      instruction:
        '把甲袋整份调成 1 份，再想一想：甲给乙 0.8 千克后才一样重，原来甲比乙多多少千克？',
      targetBarUnits: { bagA: 1 },
      tagPrompt: '选出原来甲、乙两袋的真实重量差：',
      tagChoices: [
        { id: 'diff-08', label: '共 9.6 千克，原来甲比乙多 0.8 千克' },
        { id: 'diff-16', label: '共 9.6 千克，原来甲比乙多 1.6 千克（0.8 × 2）' },
        { id: 'double', label: '共 9.6 千克，原来甲是乙的 2 倍' }
      ],
      correctTagId: 'diff-16',
      braceLabel: '两袋共重 9.6 千克',
      braceKind: 'total'
    },
    steps: [
      {
        id: 'step1',
        prompt: '甲袋拿出 0.8 千克给乙袋才一样重，原来甲袋比乙袋多多少千克？',
        formulaHint: '0.8 × 2',
        answer: 1.6,
        unit: '千克',
        wrongHints: [
          { match: 0.8, message: '甲减少 0.8 的同时乙也增加了 0.8，所以原来的差是 0.8 × 2 哦！' }
        ]
      },
      {
        id: 'step2',
        prompt: '用和差公式算出原来甲袋草莓重多少千克？',
        formulaHint: '(9.6 + 1.6) ÷ 2',
        answer: 5.6,
        unit: '千克',
        wrongHints: [
          { match: 4, message: '4 千克是原来乙袋的重量，甲袋更重一些哦！' },
          { match: 5.2, message: '如果误把差当成 0.8 会算出 5.2，试试用真实差 1.6 再算一次！' }
        ]
      }
    ],
    hint: '移多补少秘诀：移动 0.8 千克才拉平，说明原来的差距是移动量的 2 倍，即 1.6 千克。',
    solutionSummary: '原来相差 = 0.8 × 2 = 1.6（千克）；原来甲袋 = (9.6 + 1.6) ÷ 2 = 5.6（千克）。',
    stars: 3
  },

  // ==================== 2. 和倍问题（3 题） ====================
  {
    id: 'tape-sm-1',
    grade: 4,
    category: 'sum-multiple',
    categoryLabel: '和倍问题',
    title: '果园里的苹果树与梨树',
    story:
      '阳光果园里种了苹果树和梨树一共 96 棵，其中苹果树的棵数是梨树的 3 倍。梨树和苹果树各有多少棵？',
    bars: [
      {
        id: 'pear',
        label: '梨树（1倍）',
        units: 1,
        initialUnits: 1,
        adjustable: false,
        unitChipLabel: '1份',
        color: 'mint'
      },
      {
        id: 'apple',
        label: '苹果树',
        units: 3,
        initialUnits: 1,
        adjustable: true,
        minUnits: 1,
        maxUnits: 6,
        unitChipLabel: '1份',
        color: 'amber'
      }
    ],
    buildGoal: {
      instruction: '把梨树看作 1 份，点击「+1 份」把苹果树搭成梨树的 3 倍，再选出正确的份数和。',
      targetBarUnits: { apple: 3 },
      tagPrompt: '看图数一数，96 棵一共对应几份？',
      tagChoices: [
        { id: 'sum-3', label: '一共 3 份 = 96 棵' },
        { id: 'sum-4', label: '一共 1 + 3 = 4 份 = 96 棵' },
        { id: 'diff-2', label: '相差 3 - 1 = 2 份 = 96 棵' }
      ],
      correctTagId: 'sum-4',
      braceLabel: '共 4 份 · 96 棵',
      braceKind: 'total'
    },
    steps: [
      {
        id: 'step1',
        prompt: '两种树合起来是 4 份，先算 1 份（梨树）有多少棵？',
        formulaHint: '96 ÷ (1 + 3)',
        answer: 24,
        unit: '棵',
        wrongHints: [
          { match: 32, message: '96 ÷ 3 漏掉了梨树本身的 1 份哦！总共是 1 + 3 = 4 份。' }
        ]
      },
      {
        id: 'step2',
        prompt: '再算苹果树（3 份）有多少棵？',
        formulaHint: '24 × 3',
        answer: 72,
        unit: '棵'
      }
    ],
    hint: '别忘了把梨树自己的 1 份也算进总份数：1 + 3 = 4 份，对应 96 棵。',
    solutionSummary: '1 份（梨树）= 96 ÷ (1 + 3) = 24（棵）；苹果树 = 24 × 3 = 72（棵）。',
    stars: 2
  },
  {
    id: 'tape-sm-2',
    grade: 4,
    category: 'sum-multiple',
    categoryLabel: '和倍问题',
    title: '文具店的彩笔与画册',
    story:
      '买一盒水彩笔和一本画册一共花了 115 元，水彩笔的价钱比画册的 4 倍还多 5 元。画册和水彩笔各多少元？',
    bars: [
      {
        id: 'book',
        label: '画册（1倍）',
        units: 1,
        initialUnits: 1,
        adjustable: false,
        unitChipLabel: '1份',
        color: 'sky'
      },
      {
        id: 'pen',
        label: '水彩笔',
        units: 4,
        initialUnits: 1,
        adjustable: true,
        minUnits: 1,
        maxUnits: 6,
        unitChipLabel: '1份',
        extraLabel: '多 5 元',
        extraKind: 'plus',
        extraNeedsTag: true,
        color: 'violet'
      }
    ],
    buildGoal: {
      instruction: '把水彩笔的整倍数搭成 4 份，再选出怎么把「多出的 5 元」变成整份。',
      targetBarUnits: { pen: 4 },
      tagPrompt: '怎样消去零头，算出整份对应的总钱数？',
      tagChoices: [
        { id: 'sub5-5parts', label: '先减 5 元，剩下 1 + 4 = 5 整份 = 110 元' },
        { id: 'add5-4parts', label: '先加 5 元，凑成 4 整份 = 120 元' },
        { id: 'div4', label: '直接用 115 ÷ 4 算 1 份' }
      ],
      correctTagId: 'sub5-5parts',
      braceLabel: '一共 115 元（多 5 元）',
      braceKind: 'total'
    },
    steps: [
      {
        id: 'step1',
        prompt: '先去掉多出的 5 元，再除以 5 整份，画册（1 份）多少元？',
        formulaHint: '(115 - 5) ÷ (1 + 4)',
        answer: 22,
        unit: '元',
        wrongHints: [
          { match: 110, message: '110 元是 5 整份合起来的钱数，别忘了再除以 5 哦！' },
          { match: 23, message: '115 ÷ 5 忘记先减去多出的 5 元零头啦！' }
        ]
      },
      {
        id: 'step2',
        prompt: '再算水彩笔（4 份再加 5 元）多少元？',
        formulaHint: '22 × 4 + 5',
        answer: 93,
        unit: '元',
        wrongHints: [
          { match: 88, message: '88 元只是 4 份的钱，记得把多出的 5 元加回来哦！' }
        ]
      }
    ],
    hint: '「多几就先减几」：从 115 元里先拿走 5 元，剩下的 110 元正好是 5 整份。',
    solutionSummary: '画册 = (115 - 5) ÷ (1 + 4) = 22（元）；水彩笔 = 22 × 4 + 5 = 93（元）。',
    stars: 3
  },
  {
    id: 'tape-sm-3',
    grade: 5,
    category: 'sum-multiple',
    categoryLabel: '和倍问题',
    title: '海洋馆的企鹅与海豚模型',
    story:
      '海洋馆纪念品店卖出企鹅和海豚模型共 126 个，海豚模型的数量比企鹅的 2 倍少 6 个。企鹅模型卖出多少个？',
    bars: [
      {
        id: 'penguin',
        label: '企鹅模型',
        units: 1,
        initialUnits: 1,
        adjustable: false,
        unitChipLabel: '1份',
        color: 'mint'
      },
      {
        id: 'dolphin',
        label: '海豚模型',
        units: 2,
        initialUnits: 1,
        adjustable: true,
        minUnits: 1,
        maxUnits: 5,
        unitChipLabel: '1份',
        extraLabel: '少 6 个',
        extraKind: 'minus',
        extraNeedsTag: true,
        color: 'sky'
      }
    ],
    buildGoal: {
      instruction: '先画出海豚满 2 份的轮廓，再选出怎么补齐「少 6 个」的虚线缺口。',
      targetBarUnits: { dolphin: 2 },
      tagPrompt: '为了凑满 1 + 2 = 3 整份，总数 126 个应该怎么变？',
      tagChoices: [
        { id: 'add6-3parts', label: '补上 6 个，凑满 3 整份 = 132 个' },
        { id: 'sub6-3parts', label: '减去 6 个，剩下 3 整份 = 120 个' },
        { id: 'div2', label: '直接用 126 ÷ 2 算企鹅个数' }
      ],
      correctTagId: 'add6-3parts',
      braceLabel: '实卖 126 个（补 6 凑满 3 份）',
      braceKind: 'total'
    },
    steps: [
      {
        id: 'step1',
        prompt: '把海豚缺少的 6 个补上，凑满 3 整份后总数变成多少个？',
        formulaHint: '126 + 6',
        answer: 132,
        unit: '个',
        wrongHints: [
          { match: 120, message: '海豚是「少 6 个」，想凑满整 2 份需要补上 6 个（加法）哦！' }
        ]
      },
      {
        id: 'step2',
        prompt: '算出 1 份（企鹅模型）卖出多少个？',
        formulaHint: '132 ÷ (1 + 2)',
        answer: 44,
        unit: '个',
        wrongHints: [
          { match: 42, message: '126 ÷ 3 没有先补上缺口的 6 个哦！' }
        ]
      }
    ],
    hint: '「少几就先补几」：给海豚补上 6 个缺口后，总数变成 132 个，正好对应 3 整份。',
    solutionSummary: '补满 3 份总数 = 126 + 6 = 132（个）；企鹅模型 = 132 ÷ (1 + 2) = 44（个）。',
    stars: 3
  },

  // ==================== 3. 差倍问题（3 题） ====================
  {
    id: 'tape-dm-1',
    grade: 4,
    category: 'diff-multiple',
    categoryLabel: '差倍问题',
    title: '科普展板与手抄报',
    story:
      '校园科技节上，手抄报的份数是科普展板的 4 倍，手抄报比科普展板多 54 份。科普展板和手抄报各有多少份？',
    bars: [
      {
        id: 'board',
        label: '科普展板',
        units: 1,
        initialUnits: 1,
        adjustable: false,
        unitChipLabel: '1份',
        color: 'mint'
      },
      {
        id: 'poster',
        label: '手抄报',
        units: 4,
        initialUnits: 1,
        adjustable: true,
        minUnits: 1,
        maxUnits: 6,
        unitChipLabel: '1份',
        color: 'sky'
      }
    ],
    buildGoal: {
      instruction: '把手抄报搭成 4 份，对比两条线段长度，看看多出的 54 份对应几份。',
      targetBarUnits: { poster: 4 },
      tagPrompt: '多出来的 54 份正好对应线段图里的几份？',
      tagChoices: [
        { id: 'diff-3', label: '多出 4 - 1 = 3 份 = 54 份' },
        { id: 'sum-5', label: '合起来 4 + 1 = 5 份 = 54 份' },
        { id: 'diff-4', label: '多出 4 份 = 54 份' }
      ],
      correctTagId: 'diff-3',
      braceLabel: '多出 3 份 · 54 份',
      braceKind: 'diff'
    },
    steps: [
      {
        id: 'step1',
        prompt: '多出的 3 份对应 54 份，先算 1 份（科普展板）有多少份？',
        formulaHint: '54 ÷ (4 - 1)',
        answer: 18,
        unit: '份'
      },
      {
        id: 'step2',
        prompt: '再算手抄报（4 份）有多少份？',
        formulaHint: '18 × 4',
        answer: 72,
        unit: '份'
      }
    ],
    hint: '把两条线段左端对齐，手抄报比科普展板多出 3 份，这 3 份就是 54 份。',
    solutionSummary: '1 份（科普展板）= 54 ÷ (4 - 1) = 18（份）；手抄报 = 18 × 4 = 72（份）。',
    stars: 2
  },
  {
    id: 'tape-dm-2',
    grade: 4,
    category: 'diff-multiple',
    categoryLabel: '差倍问题',
    title: '爸爸与小羊驼的年龄差',
    story:
      '今年爸爸的年龄比小羊驼大 27 岁，而且爸爸的年龄正好是小羊驼的 4 倍。今年小羊驼和爸爸各多少岁？',
    bars: [
      {
        id: 'kid',
        label: '小羊驼',
        units: 1,
        initialUnits: 1,
        adjustable: false,
        unitChipLabel: '1份',
        color: 'amber'
      },
      {
        id: 'dad',
        label: '爸爸',
        units: 4,
        initialUnits: 1,
        adjustable: true,
        minUnits: 1,
        maxUnits: 6,
        unitChipLabel: '1份',
        color: 'violet'
      }
    ],
    buildGoal: {
      instruction: '把爸爸的年龄搭成小羊驼的 4 份，再标出 27 岁年龄差对应的份数。',
      targetBarUnits: { dad: 4 },
      tagPrompt: '年龄差 27 岁对应几份？',
      tagChoices: [
        { id: 'age-diff-3', label: '相差 4 - 1 = 3 份 = 27 岁' },
        { id: 'age-sum-5', label: '总和 4 + 1 = 5 份 = 27 岁' },
        { id: 'age-diff-4', label: '相差 4 份 = 27 岁' }
      ],
      correctTagId: 'age-diff-3',
      braceLabel: '相差 3 份 · 27 岁',
      braceKind: 'diff'
    },
    steps: [
      {
        id: 'step1',
        prompt: '先算 1 份，今年小羊驼多少岁？',
        formulaHint: '27 ÷ (4 - 1)',
        answer: 9,
        unit: '岁'
      },
      {
        id: 'step2',
        prompt: '再算爸爸今年多少岁？',
        formulaHint: '9 × 4',
        answer: 36,
        unit: '岁'
      }
    ],
    hint: '4 份比 1 份多 3 份，用年龄差 27 岁除以 3 份，立刻得到小羊驼的年龄！',
    solutionSummary: '小羊驼 = 27 ÷ (4 - 1) = 9（岁）；爸爸 = 9 × 4 = 36（岁）。',
    stars: 2
  },
  {
    id: 'tape-dm-3',
    grade: 5,
    category: 'diff-multiple',
    categoryLabel: '差倍问题',
    title: '两根丝带剪去同样长',
    story:
      '红丝带长 58 米，蓝丝带长 22 米。两根丝带同时剪去同样长的一段后，剩下的红丝带长度是蓝丝带的 3 倍。剩下的蓝丝带长多少米？每根剪去了多少米？',
    bars: [
      {
        id: 'blue',
        label: '剩下蓝丝带',
        units: 1,
        initialUnits: 1,
        adjustable: false,
        unitChipLabel: '1份',
        color: 'sky'
      },
      {
        id: 'red',
        label: '剩下红丝带',
        units: 3,
        initialUnits: 1,
        adjustable: true,
        minUnits: 1,
        maxUnits: 5,
        unitChipLabel: '1份',
        color: 'amber'
      }
    ],
    buildGoal: {
      instruction:
        '把剩下的红丝带搭成剩下蓝丝带的 3 份，再选出最关键的「同减差不变」标注！',
      targetBarUnits: { red: 3 },
      tagPrompt: '两根同时剪去同样长的一段，什么量一定不变？',
      tagChoices: [
        { id: 'same-diff', label: '长度差不变：58 - 22 = 36 米，对应 3 - 1 = 2 份' },
        { id: 'same-sum', label: '总长度不变：58 + 22 = 80 米，对应 4 份' },
        { id: 'diff-3', label: '长度差 36 米对应 3 份' }
      ],
      correctTagId: 'same-diff',
      braceLabel: '差不变 · 36 米 = 2 份',
      braceKind: 'diff'
    },
    steps: [
      {
        id: 'step1',
        prompt: '长度差 36 米保持不变，对应 2 份，剩下的蓝丝带长多少米？',
        formulaHint: '(58 - 22) ÷ (3 - 1)',
        answer: 18,
        unit: '米',
        wrongHints: [
          { match: 12, message: '36 ÷ 3 忘了减去蓝丝带自己的 1 份，差是 3 - 1 = 2 份哦！' }
        ]
      },
      {
        id: 'step2',
        prompt: '原来蓝丝带 22 米，现在剩 18 米，每根丝带剪去了多少米？',
        formulaHint: '22 - 18',
        answer: 4,
        unit: '米'
      }
    ],
    hint: '同增同减差不变！不管剪掉多少米，红丝带永远比蓝丝带长 58 - 22 = 36 米。',
    solutionSummary: '长度差 = 58 - 22 = 36（米）；剩蓝丝带 = 36 ÷ (3 - 1) = 18（米）；剪去 = 22 - 18 = 4（米）。',
    stars: 3
  },

  // ==================== 4. 归一与归总（3 题） ====================
  {
    id: 'tape-un-1',
    grade: 4,
    category: 'unitary',
    categoryLabel: '归一与归总',
    title: '3D 打印机做星光徽章',
    story:
      '创客教室的 3D 打印机 3 小时能打印 45 枚星光徽章。照这样计算，打印 7 小时一共能打印多少枚徽章？',
    bars: [
      {
        id: 'known3',
        label: '已知 3 小时',
        units: 3,
        initialUnits: 3,
        adjustable: false,
        unitChipLabel: '1时',
        color: 'mint'
      },
      {
        id: 'target7',
        label: '目标 7 小时',
        units: 7,
        initialUnits: 3,
        adjustable: true,
        minUnits: 1,
        maxUnits: 8,
        unitChipLabel: '1时',
        color: 'sky'
      }
    ],
    buildGoal: {
      instruction: '每 1 格代表 1 小时的产量，把目标线段调成 7 小时（7 格），再选出解题思路。',
      targetBarUnits: { target7: 7 },
      tagPrompt: '「照这样计算」说明每小时产量相同，先算什么？',
      tagChoices: [
        { id: 'unit-first', label: '先求 1 小时打几枚（归一），再乘 7' },
        { id: 'mul-first', label: '先算 45 × 3，再除以 7' },
        { id: 'add-7', label: '直接用 45 + 7' }
      ],
      correctTagId: 'unit-first',
      braceLabel: '3 格 = 45 枚 → 求 7 格',
      braceKind: 'span'
    },
    steps: [
      {
        id: 'step1',
        prompt: '先归一，平均每小时能打印多少枚徽章？',
        formulaHint: '45 ÷ 3',
        answer: 15,
        unit: '枚'
      },
      {
        id: 'step2',
        prompt: '照这样计算，7 小时一共能打印多少枚徽章？',
        formulaHint: '15 × 7',
        answer: 105,
        unit: '枚'
      }
    ],
    hint: '3 格一共是 45 枚，先算出 1 格（1 小时）是 15 枚，再乘 7 格就搞定了。',
    solutionSummary: '1 小时产量 = 45 ÷ 3 = 15（枚）；7 小时产量 = 15 × 7 = 105（枚）。',
    stars: 2
  },
  {
    id: 'tape-un-2',
    grade: 4,
    category: 'unitary',
    categoryLabel: '归一与归总',
    title: '读同一本科学画册（归总）',
    story:
      '小羊驼读一本科学画册，如果每天读 18 页，需要 6 天读完。如果想要 4 天读完，平均每天要读多少页？',
    bars: [
      {
        id: 'plan6',
        label: '原计划 6 天',
        units: 6,
        initialUnits: 6,
        adjustable: false,
        unitChipLabel: '18页',
        color: 'amber'
      },
      {
        id: 'plan4',
        label: '新计划 4 天',
        units: 4,
        initialUnits: 6,
        adjustable: true,
        minUnits: 1,
        maxUnits: 8,
        unitChipLabel: '?页',
        color: 'violet'
      }
    ],
    buildGoal: {
      instruction: '新计划只需要 4 天，把新计划线段调成 4 格，再选出不变量。',
      targetBarUnits: { plan4: 4 },
      tagPrompt: '两种读法读的是同一本书，哪个量保持不变？',
      tagChoices: [
        { id: 'same-total', label: '全书总页数不变（归总），先求总页数再除以 4' },
        { id: 'same-day', label: '每天读的页数不变，18 × 4' },
        { id: 'div-6', label: '先算 18 ÷ 6，再乘 4' }
      ],
      correctTagId: 'same-total',
      braceLabel: '全书总页数相同',
      braceKind: 'span'
    },
    steps: [
      {
        id: 'step1',
        prompt: '先归总，这本科学画册一共有多少页？',
        formulaHint: '18 × 6',
        answer: 108,
        unit: '页'
      },
      {
        id: 'step2',
        prompt: '把 108 页平均分在 4 天读完，每天要读多少页？',
        formulaHint: '108 ÷ 4',
        answer: 27,
        unit: '页',
        wrongHints: [
          { match: 12, message: '天数变少了，每天读的页数应该比 18 页更多才对哦！' }
        ]
      }
    ],
    hint: '归总问题抓「总量不变」：6 天 × 每天 18 页 = 总页数，再把总页数平均分给 4 天。',
    solutionSummary: '总页数 = 18 × 6 = 108（页）；新计划每天读 = 108 ÷ 4 = 27（页）。',
    stars: 2
  },
  {
    id: 'tape-un-3',
    grade: 5,
    category: 'unitary',
    categoryLabel: '归一与归总',
    title: '面包房烤牛角包（小数归一）',
    story:
      '社区面包房用 2.5 千克面粉正好可以烤出 20 个牛角包。照这样计算，准备 6.5 千克面粉可以烤出多少个牛角包？',
    bars: [
      {
        id: 'flourKnown',
        label: '2.5 kg 面粉',
        units: 2,
        initialUnits: 2,
        adjustable: false,
        unitChipLabel: '1kg',
        extraLabel: '+ 0.5kg',
        extraKind: 'plus',
        color: 'mint'
      },
      {
        id: 'flourTarget',
        label: '6.5 kg 面粉',
        units: 6,
        initialUnits: 2,
        adjustable: true,
        minUnits: 1,
        maxUnits: 8,
        unitChipLabel: '1kg',
        extraLabel: '+ 0.5kg',
        extraKind: 'plus',
        extraNeedsTag: true,
        color: 'amber'
      }
    ],
    buildGoal: {
      instruction: '每整格代表 1 千克面粉，把目标面粉调成 6 整格（另带 0.5 千克），再选出小数归一思路。',
      targetBarUnits: { flourTarget: 6 },
      tagPrompt: '怎样先求出 1 千克面粉的产量？',
      tagChoices: [
        { id: 'dec-unit', label: '20 ÷ 2.5 算出每千克烤几个，再乘 6.5' },
        { id: 'dec-mul', label: '20 × 2.5 再除以 6.5' },
        { id: 'dec-add', label: '直接用 20 + 6.5' }
      ],
      correctTagId: 'dec-unit',
      braceLabel: '2.5 kg → 20 个，求 6.5 kg',
      braceKind: 'span'
    },
    steps: [
      {
        id: 'step1',
        prompt: '先算每 1 千克面粉能烤出多少个牛角包？',
        formulaHint: '20 ÷ 2.5',
        answer: 8,
        unit: '个'
      },
      {
        id: 'step2',
        prompt: '6.5 千克面粉一共可以烤出多少个牛角包？',
        formulaHint: '8 × 6.5',
        answer: 52,
        unit: '个'
      }
    ],
    hint: '算 20 ÷ 2.5 时可以把被除数和除数同时乘 10，变成 200 ÷ 25 = 8！',
    solutionSummary: '每千克产量 = 20 ÷ 2.5 = 8（个）；6.5 千克产量 = 8 × 6.5 = 52（个）。',
    stars: 3
  },

  // ==================== 5. 相遇与追及（3 题） ====================
  {
    id: 'tape-mo-1',
    grade: 4,
    category: 'motion',
    categoryLabel: '相遇与追及',
    title: '绿道相向骑行求全程',
    story:
      '甲、乙两名小骑手分别从绿道两端同时出发，相向而行，经过 4 分钟正好相遇。甲每分钟骑 210 米，乙每分钟骑 190 米。这条绿道全长多少米？',
    bars: [
      {
        id: 'jia',
        label: '甲骑 4 分钟',
        units: 4,
        initialUnits: 1,
        adjustable: true,
        minUnits: 1,
        maxUnits: 6,
        unitChipLabel: '210m',
        color: 'sky'
      },
      {
        id: 'yi',
        label: '乙骑 4 分钟',
        units: 4,
        initialUnits: 1,
        adjustable: true,
        minUnits: 1,
        maxUnits: 6,
        unitChipLabel: '190m',
        color: 'mint'
      }
    ],
    buildGoal: {
      instruction: '两人同时出发 4 分钟相遇，把甲和乙的线段都搭成 4 格（代表各骑了 4 分钟）。',
      targetBarUnits: { jia: 4, yi: 4 },
      tagPrompt: '相向而行求全程，最巧妙的关系式是什么？',
      tagChoices: [
        { id: 'sum-speed', label: '全程 = (甲速 + 乙速) × 相遇时间 4 分钟' },
        { id: 'diff-speed', label: '全程 = (甲速 - 乙速) × 4 分钟' },
        { id: 'one-speed', label: '全程 = 210 × 4' }
      ],
      correctTagId: 'sum-speed',
      braceLabel: '两人路程之和 = 绿道全长',
      braceKind: 'total'
    },
    steps: [
      {
        id: 'step1',
        prompt: '先算两人每分钟一共骑多少米（速度和）？',
        formulaHint: '210 + 190',
        answer: 400,
        unit: '米'
      },
      {
        id: 'step2',
        prompt: '经过 4 分钟相遇，这条绿道全长多少米？',
        formulaHint: '400 × 4',
        answer: 1600,
        unit: '米'
      }
    ],
    hint: '把甲、乙每分钟骑的合起来打包算：210 + 190 = 400 米，凑整百算得又快又准！',
    solutionSummary: '速度和 = 210 + 190 = 400（米/分）；绿道全长 = 400 × 4 = 1600（米）。',
    stars: 2
  },
  {
    id: 'tape-mo-2',
    grade: 5,
    category: 'motion',
    categoryLabel: '相遇与追及',
    title: '两列高铁相向求时间',
    story:
      'A、B 两城相距 1350 千米。慢车从 A 城出发，每小时行 150 千米；快车速度是慢车的 2 倍，同时从 B 城相向出发。两车几小时后相遇？',
    bars: [
      {
        id: 'slow',
        label: '慢车时速',
        units: 1,
        initialUnits: 1,
        adjustable: false,
        unitChipLabel: '150',
        color: 'mint'
      },
      {
        id: 'fast',
        label: '快车时速',
        units: 2,
        initialUnits: 1,
        adjustable: true,
        minUnits: 1,
        maxUnits: 5,
        unitChipLabel: '150',
        color: 'amber'
      }
    ],
    buildGoal: {
      instruction: '先根据「快车速度是慢车的 2 倍」把快车时速搭成 2 份，再选出速度和。',
      targetBarUnits: { fast: 2 },
      tagPrompt: '两车相向而行，每小时一共拉近多少千米？',
      tagChoices: [
        { id: 'speed-3x', label: '速度和 = 1 + 2 = 3 份 = 450 千米/时' },
        { id: 'speed-1x', label: '速度差 = 2 - 1 = 1 份 = 150 千米/时' },
        { id: 'speed-half', label: '速度和 = 150 ÷ 2' }
      ],
      correctTagId: 'speed-3x',
      braceLabel: '全程 1350 千米 · 相向而行',
      braceKind: 'span'
    },
    steps: [
      {
        id: 'step1',
        prompt: '两车每小时一共行多少千米（速度和）？',
        formulaHint: '150 × (1 + 2)',
        answer: 450,
        unit: '千米/时',
        wrongHints: [
          { match: 300, message: '300 千米/时只是快车一列的速度，别忘了加上慢车的 150 哦！' }
        ]
      },
      {
        id: 'step2',
        prompt: '全程 1350 千米，两车几小时后相遇？',
        formulaHint: '1350 ÷ 450',
        answer: 3,
        unit: '小时'
      }
    ],
    hint: '快车每小时 300 千米，和慢车每小时合行 450 千米，看 1350 里有几个 450！',
    solutionSummary: '速度和 = 150 + 150 × 2 = 450（千米/时）；相遇时间 = 1350 ÷ 450 = 3（小时）。',
    stars: 3
  },
  {
    id: 'tape-mo-3',
    grade: 5,
    category: 'motion',
    categoryLabel: '相遇与追及',
    title: '兄弟俩同向追及问题',
    story:
      '弟弟先从家步行出发走了 240 米后，哥哥骑车从家沿同一条路去追弟弟。弟弟每分钟走 60 米，哥哥骑车速度是弟弟的 3 倍。哥哥几分钟能追上弟弟？',
    bars: [
      {
        id: 'younger',
        label: '弟弟速度',
        units: 1,
        initialUnits: 1,
        adjustable: false,
        unitChipLabel: '60m',
        color: 'sky'
      },
      {
        id: 'older',
        label: '哥哥速度',
        units: 3,
        initialUnits: 1,
        adjustable: true,
        minUnits: 1,
        maxUnits: 5,
        unitChipLabel: '60m',
        color: 'violet'
      }
    ],
    buildGoal: {
      instruction: '哥哥速度是弟弟的 3 倍，先把哥哥速度搭成 3 份，再观察每分钟能追近几份。',
      targetBarUnits: { older: 3 },
      tagPrompt: '同向追及看速度差：哥哥每分钟比弟弟多走多少米？',
      tagChoices: [
        { id: 'chase-2x', label: '每分钟追近 3 - 1 = 2 份 = 120 米' },
        { id: 'chase-4x', label: '每分钟共行 3 + 1 = 4 份 = 240 米' },
        { id: 'chase-3x', label: '每分钟追近 3 份 = 180 米' }
      ],
      correctTagId: 'chase-2x',
      braceLabel: '初始路程差 240 米',
      braceKind: 'diff'
    },
    steps: [
      {
        id: 'step1',
        prompt: '哥哥每分钟比弟弟多走多少米（速度差）？',
        formulaHint: '60 × (3 - 1)',
        answer: 120,
        unit: '米/分',
        wrongHints: [
          { match: 180, message: '180 米/分是哥哥自己的速度，追及要减去弟弟同时往前走的 60 米哦！' }
        ]
      },
      {
        id: 'step2',
        prompt: '要追平 240 米的路程差，哥哥需要几分钟？',
        formulaHint: '240 ÷ 120',
        answer: 2,
        unit: '分钟'
      }
    ],
    hint: '追及时间 = 路程差 ÷ 速度差。哥哥每分钟追近 120 米，追 240 米只要 2 分钟！',
    solutionSummary: '速度差 = 60 × (3 - 1) = 120（米/分）；追及时间 = 240 ÷ 120 = 2（分钟）。',
    stars: 3
  },

  // ==================== 6. 鸡兔同笼与小数/分数倍比（3 题） ====================
  {
    id: 'tape-br-1',
    grade: 4,
    category: 'bridge',
    categoryLabel: '鸡兔与倍比进阶',
    title: '生态园的丹顶鹤与小鹿',
    story:
      '生态园里丹顶鹤（2 条腿）和小鹿（4 条腿）一共有 14 只，数一数一共有 40 条腿。小鹿有多少只？',
    bars: [
      {
        id: 'crane',
        label: '1 只丹顶鹤',
        units: 2,
        initialUnits: 2,
        adjustable: false,
        unitChipLabel: '1腿',
        color: 'mint'
      },
      {
        id: 'deer',
        label: '1 只小鹿',
        units: 4,
        initialUnits: 2,
        adjustable: true,
        minUnits: 1,
        maxUnits: 6,
        unitChipLabel: '1腿',
        color: 'amber'
      }
    ],
    buildGoal: {
      instruction: '1 只小鹿有 4 条腿，先把小鹿的腿数线段搭成 4 格，看清每换 1 只多几条腿。',
      targetBarUnits: { deer: 4 },
      tagPrompt: '用假设法：假设 14 只全是丹顶鹤，怎么推算小鹿？',
      tagChoices: [
        { id: 'assume-crane', label: '全是鹤只有 28 条腿，每换 1 只小鹿多 2 条腿' },
        { id: 'assume-wrong1', label: '全是鹤有 56 条腿，每换 1 只小鹿少 2 条腿' },
        { id: 'assume-wrong2', label: '每换 1 只小鹿直接多 4 条腿' }
      ],
      correctTagId: 'assume-crane',
      braceLabel: '共 14 只 · 实际 40 条腿',
      braceKind: 'diff'
    },
    steps: [
      {
        id: 'step1',
        prompt: '假设 14 只全是丹顶鹤，比实际的 40 条腿少算了多少条腿？',
        formulaHint: '40 - 14 × 2',
        answer: 12,
        unit: '条',
        wrongHints: [
          { match: 28, message: '28 条是全是鹤时的腿数，还要用实际 40 条减去 28 条看差了多少！' }
        ]
      },
      {
        id: 'step2',
        prompt: '每把 1 只鹤换成 1 只鹿多 2 条腿，小鹿有多少只？',
        formulaHint: '12 ÷ (4 - 2)',
        answer: 6,
        unit: '只',
        wrongHints: [
          { match: 8, message: '8 只是丹顶鹤的只数哦，小鹿有 14 - 8 = 6 只！' }
        ]
      }
    ],
    hint: '每把 1 只 2 条腿的鹤换成 4 条腿的鹿，总腿数就增加 2 条；需要增加 12 条，换 6 只！',
    solutionSummary: '总腿差 = 40 - 14 × 2 = 12（条）；小鹿 = 12 ÷ (4 - 2) = 6（只），丹顶鹤 8 只。',
    stars: 3
  },
  {
    id: 'tape-br-2',
    grade: 5,
    category: 'bridge',
    categoryLabel: '鸡兔与倍比进阶',
    title: '校园义卖的小数倍比',
    story:
      '四年级和五年级在爱心义卖中共筹款 450 元，五年级的筹款额是四年级的 1.5 倍。四年级筹款多少元？',
    bars: [
      {
        id: 'grade4',
        label: '四年级（1倍）',
        units: 2,
        initialUnits: 2,
        adjustable: false,
        unitChipLabel: '0.5倍',
        color: 'sky'
      },
      {
        id: 'grade5',
        label: '五年级（1.5倍）',
        units: 3,
        initialUnits: 1,
        adjustable: true,
        minUnits: 1,
        maxUnits: 6,
        unitChipLabel: '0.5倍',
        color: 'violet'
      }
    ],
    buildGoal: {
      instruction:
        '把 0.5 倍看作 1 小格，四年级是 2 小格，请把五年级（1.5 倍）搭成对应的整小格数！',
      targetBarUnits: { grade5: 3 },
      tagPrompt: '化小数倍为整小格，两个年级一共占几小格？',
      tagChoices: [
        { id: 'five-cells', label: '共 2 + 3 = 5 小格（2.5 倍）= 450 元' },
        { id: 'three-cells', label: '共 1 + 1.5 = 3 小格 = 450 元' },
        { id: 'one-cell', label: '相差 1 小格 = 450 元' }
      ],
      correctTagId: 'five-cells',
      braceLabel: '共 5 小格 · 450 元',
      braceKind: 'total'
    },
    steps: [
      {
        id: 'step1',
        prompt: '5 小格合起来是 450 元，先算 1 小格（0.5 倍）是多少元？',
        formulaHint: '450 ÷ (2 + 3)',
        answer: 90,
        unit: '元'
      },
      {
        id: 'step2',
        prompt: '四年级占 2 小格，四年级筹款多少元？',
        formulaHint: '90 × 2',
        answer: 180,
        unit: '元',
        wrongHints: [
          { match: 270, message: '270 元是五年级（3 小格）的筹款额，题目问的是四年级哦！' }
        ]
      }
    ],
    hint: '把 1.5 倍拆成 3 个「半份」，四年级是 2 个「半份」，合起来正好 5 个一样的「半份」！',
    solutionSummary: '1 小格 = 450 ÷ 5 = 90（元）；四年级 = 90 × 2 = 180（元），五年级 = 270（元）。',
    stars: 3
  },
  {
    id: 'tape-br-3',
    grade: 6,
    category: 'bridge',
    categoryLabel: '鸡兔与倍比进阶',
    title: '冒险书的分数倍比阅读',
    story:
      '小羊驼两天一共读完了一本 140 页的冒险书，第二天读的页数是第一天的 3/4。第一天读了多少页？',
    bars: [
      {
        id: 'day1',
        label: '第一天（单位1）',
        units: 4,
        initialUnits: 4,
        adjustable: false,
        unitChipLabel: '1/4',
        color: 'mint'
      },
      {
        id: 'day2',
        label: '第二天（3/4）',
        units: 3,
        initialUnits: 1,
        adjustable: true,
        minUnits: 1,
        maxUnits: 6,
        unitChipLabel: '1/4',
        color: 'amber'
      }
    ],
    buildGoal: {
      instruction: '把第一天看作 4 份，第二天是第一天的 3/4，请把第二天搭成正确的份数！',
      targetBarUnits: { day2: 3 },
      tagPrompt: '两天一共读的 140 页对应线段图中的几份？',
      tagChoices: [
        { id: 'seven-parts', label: '共 4 + 3 = 7 份 = 140 页' },
        { id: 'one-part', label: '相差 4 - 3 = 1 份 = 140 页' },
        { id: 'four-parts', label: '一共 4 份 = 140 页' }
      ],
      correctTagId: 'seven-parts',
      braceLabel: '共 7 份 · 140 页',
      braceKind: 'total'
    },
    steps: [
      {
        id: 'step1',
        prompt: '两天合起来是 7 份，先算 1 份是多少页？',
        formulaHint: '140 ÷ (4 + 3)',
        answer: 20,
        unit: '页'
      },
      {
        id: 'step2',
        prompt: '第一天占 4 份，第一天读了多少页？',
        formulaHint: '20 × 4',
        answer: 80,
        unit: '页',
        wrongHints: [
          { match: 60, message: '60 页是第二天（3 份）读的页数，第一天占 4 份哦！' }
        ]
      }
    ],
    hint: '见到分数「3/4」就用份数法：分母 4 是第一天的份数，分子 3 是第二天的份数！',
    solutionSummary: '1 份 = 140 ÷ (4 + 3) = 20（页）；第一天 = 20 × 4 = 80（页），第二天 60 页。',
    stars: 3
  }
];

export function evaluateTapeBuild(
  level: TapeDiagramLevel,
  barUnits: Record<string, number>,
  selectedTagId: string
): TapeBuildEvaluation {
  const wrongBarIds: string[] = [];
  for (const [barId, expectedUnits] of Object.entries(level.buildGoal.targetBarUnits)) {
    if (barUnits[barId] !== expectedUnits) {
      wrongBarIds.push(barId);
    }
  }
  const tagWrong = selectedTagId !== level.buildGoal.correctTagId;

  if (wrongBarIds.length === 0 && !tagWrong) {
    return {
      ok: true,
      wrongBarIds: [],
      tagWrong: false,
      feedback: '线段图搭得太准了！现在看着自己画的图，分两步算出答案吧！'
    };
  }

  if (wrongBarIds.length > 0 && tagWrong) {
    return {
      ok: false,
      wrongBarIds,
      tagWrong: true,
      feedback: '先用「+1 份 / -1 份」把高亮的线段份数调对，再选出正确的数量关系标注哦！'
    };
  }

  if (wrongBarIds.length > 0) {
    return {
      ok: false,
      wrongBarIds,
      tagWrong: false,
      feedback: '数量关系选对啦！再仔细读题，把高亮线段的份数调整准确吧。'
    };
  }

  return {
    ok: false,
    wrongBarIds: [],
    tagWrong: true,
    feedback: '线段份数搭得真好！再检查一下下方的数量关系标注胶囊哦。'
  };
}

export function evaluateTapeSteps(
  level: TapeDiagramLevel,
  inputs: Record<string, string>
): TapeStepEvaluation {
  const wrongStepIds: string[] = [];
  let diagnosticMessage: string | null = null;

  for (const step of level.steps) {
    const raw = (inputs[step.id] ?? '').trim();
    if (!raw) {
      wrongStepIds.push(step.id);
      if (!diagnosticMessage) {
        diagnosticMessage = '还有步骤空位没填完哦，两步都算出来再提交检查吧！';
      }
      continue;
    }
    const parsed = parseCurriculumNumber(raw);
    if (parsed === null) {
      wrongStepIds.push(step.id);
      if (!diagnosticMessage) {
        diagnosticMessage = '空位里只需要输入数字（支持小数），检查一下输入内容哦。';
      }
      continue;
    }
    if (Math.abs(parsed - step.answer) > 1e-6) {
      wrongStepIds.push(step.id);
      if (!diagnosticMessage && step.wrongHints) {
        const hit = step.wrongHints.find((h) => Math.abs(parsed - h.match) <= 1e-6);
        if (hit) {
          diagnosticMessage = hit.message;
        }
      }
    }
  }

  if (wrongStepIds.length === 0) {
    return {
      ok: true,
      wrongStepIds: [],
      feedback: '太棒了！画图建模 + 分步计算全部一次精准拿下！'
    };
  }

  return {
    ok: false,
    wrongStepIds,
    feedback:
      diagnosticMessage ?? '高亮标出的步骤再对着线段图验算一下，卡壳可以点「💡 思路提示」哦！'
  };
}
