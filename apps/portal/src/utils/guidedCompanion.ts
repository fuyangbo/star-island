import { getBeijingDateKey } from '../../../../packages/shared/src/focusTimer';
import {
  GARDEN_CLOZE_BANK,
  splitGardenHighlight,
  type GardenClozeItem,
  type GardenTerm
} from '../data/chineseGardenCloze';
import type { StarIslandState } from '../types/game';
import {
  buildGrade4Heatmap,
  buildMistakeSprintDeck,
  type CrossSubjectOverview,
  type Grade4HeatmapReport,
  type HeatmapNode,
  type MistakeSprintQuestion
} from './grade4Heatmap';

/* ==================== 一、今日 15 分钟自动串场陪学流类型 ==================== */

export type CompanionSubject = 'mixed' | 'math' | 'chinese' | 'english';
export type CompanionQuestionSubject = 'math' | 'chinese' | 'english';

export interface GuidedCompanionQuestion {
  id: string;
  stationIndex: 0 | 1 | 2 | 3;
  subject: CompanionQuestionSubject;
  subjectLabel: string;
  sourceLabel: string;
  question: string;
  sentenceWithBlank?: string;
  hint: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
  fromRealMistake?: boolean;
  mistakeKey?: string;
  gardenId?: string;
}

export interface GuidedCompanionStation {
  id: string;
  index: 0 | 1 | 2 | 3;
  title: string;
  shortTitle: string;
  badge: string;
  subject: CompanionSubject;
  estimatedMinutes: number;
  focusReason: string;
  encouragement: string;
  questions: GuidedCompanionQuestion[];
}

export interface GuidedCompanionPlan {
  generatedDate: string;
  estimatedMinutes: 15;
  totalQuestions: 14;
  todayAlreadyDone: boolean;
  focusSummary: string;
  highlightedGaps: string[];
  stations: [
    GuidedCompanionStation,
    GuidedCompanionStation,
    GuidedCompanionStation,
    GuidedCompanionStation
  ];
}

/* ==================== 二、周末三科合一 A4 复习卷类型 ==================== */

export type WeekendPackTerm = '4u' | '4d' | 'both';
export type WeekendPackSize = 'light' | 'standard';

export interface WeekendPackOptions {
  term: WeekendPackTerm;
  size: WeekendPackSize;
  childName?: string;
  state?: StarIslandState;
  crossSubject?: CrossSubjectOverview | null;
  seed?: number;
}

export interface WeekendMathItem {
  id: string;
  index: number;
  term: GardenTerm;
  unitLabel: string;
  category: 'calc' | 'apply';
  categoryLabel: string;
  question: string;
  answer: string;
  keyStep: string;
}

export interface WeekendChineseClozeItem {
  id: string;
  index: number;
  term: GardenTerm;
  unitLabel: string;
  sourceTitle: string;
  kindLabel: string;
  prompt: string;
  sentenceWithBlank: string;
  answerText: string;
  answerBefore: string;
  answerHighlight: string;
  answerAfter: string;
  errorTraps: string;
}

export interface WeekendChineseDictationItem {
  id: string;
  index: number;
  term: GardenTerm;
  unitLabel: string;
  pinyin: string;
  hint: string;
  word: string;
  trapNote: string;
  boxCount: number;
}

export interface WeekendEnglishVocabItem {
  id: string;
  index: number;
  term: GardenTerm;
  unitLabel: string;
  chineseMeaning: string;
  partTip: string;
  answer: string;
  phoneticOrTip: string;
}

export interface WeekendEnglishChoiceItem {
  id: string;
  index: number;
  term: GardenTerm;
  unitLabel: string;
  prompt: string;
  options: [string, string, string];
  answerLetter: 'A' | 'B' | 'C';
  answerText: string;
  translation: string;
  tip: string;
}

export interface WeekendEnglishReorderItem {
  id: string;
  index: number;
  term: GardenTerm;
  unitLabel: string;
  scrambledWords: string;
  chineseMeaning: string;
  answer: string;
  tip: string;
}

export interface WeekendReviewPack {
  packTitle: string;
  subtitle: string;
  term: WeekendPackTerm;
  termLabel: string;
  size: WeekendPackSize;
  sizeLabel: string;
  childName: string;
  generatedDate: string;
  estimatedMinutes: number;
  seed: number;
  totalCount: number;
  weakFocusUnits: string[];
  parentCheckTips: string[];
  mathSection: {
    title: string;
    subtitle: string;
    calcItems: WeekendMathItem[];
    applyItems: WeekendMathItem[];
    items: WeekendMathItem[];
    totalCount: number;
  };
  chineseSection: {
    title: string;
    subtitle: string;
    clozeItems: WeekendChineseClozeItem[];
    dictationItems: WeekendChineseDictationItem[];
    totalCount: number;
  };
  englishSection: {
    title: string;
    subtitle: string;
    vocabItems: WeekendEnglishVocabItem[];
    choiceItems: WeekendEnglishChoiceItem[];
    reorderItems: WeekendEnglishReorderItem[];
    totalCount: number;
  };
}

/* ==================== 内置题库 A：四年级数学重点攻坚（16 题，correctIndex 各 4 题） ==================== */

interface GuidedMathBankItem {
  id: string;
  unitId: string;
  labId?: string;
  sourceLabel: string;
  question: string;
  hint: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
}

export const GUIDED_MATH_BANK: readonly GuidedMathBankItem[] = [
  {
    id: 'gm-g4u-u1',
    unitId: 'g4u-u1',
    labId: 'math-lab-number-division',
    sourceLabel: '四上·大数的近似数',
    question: '某湿地保护区面积约 4080500 平方米，用“四舍五入”法省略万位后面的尾数约是多少？',
    hint: '省略万位后面的尾数，关键看千位上的数字是小于 5 还是大于等于 5。',
    options: ['408 万', '409 万', '4080 万', '41 万'],
    correctIndex: 0,
    explanation: '4080500 的千位是 0（小于 5），直接舍去万位后面的尾数，约等于 408 万。'
  },
  {
    id: 'gm-g4u-u2',
    unitId: 'g4u-u2',
    sourceLabel: '四上·公顷与平方米',
    question: '小学新建一块长 200 米、宽 150 米的绿茵操场，它的占地面积是多少公顷？',
    hint: '先算出长方形平方米数，再牢记 1 公顷 = 10000 平方米，把末尾 4 个零去掉。',
    options: ['30 公顷', '3 公顷', '300 公顷', '0.3 公顷'],
    correctIndex: 1,
    explanation: '200 × 150 = 30000 平方米，30000 ÷ 10000 = 3 公顷。'
  },
  {
    id: 'gm-g4u-u3',
    unitId: 'g4u-u3',
    labId: 'math-lab-geometry-space',
    sourceLabel: '四上·折纸角的计算',
    question: '把长方形纸的一边往内折起，已知重合形成的两个等角各是 35°，旁边剩下的平角补角是多少度？',
    hint: '平角一共 180°，折叠会让原角和折过去的角完全重合，一共占去两个 35°。',
    options: ['70°', '145°', '110°', '125°'],
    correctIndex: 2,
    explanation: '两个重合角共 35° × 2 = 70°，用平角 180° 减去 70°，得到剩下角为 110°。'
  },
  {
    id: 'gm-g4u-u4',
    unitId: 'g4u-u4',
    sourceLabel: '四上·行程乘法计算',
    question: '一列城际动车每小时行驶 240 千米，照这样连续行驶 15 小时，一共行驶多少千米？',
    hint: '可以用拆数口算：先算 10 小时的路程，再加上 5 小时（即一半）的路程。',
    options: ['2600 千米', '3200 千米', '3400 千米', '3600 千米'],
    correctIndex: 3,
    explanation: '240 × 15 = 240 × 10 + 240 × 5 = 2400 + 1200 = 3600 千米。'
  },
  {
    id: 'gm-g4u-u5',
    unitId: 'g4u-u5',
    labId: 'math-lab-geometry-space',
    sourceLabel: '四上·梯形周长计算',
    question: '一个等腰梯形的上底是 6 厘米，下底是 12 厘米，一条腰长 7 厘米，它的周长是多少厘米？',
    hint: '等腰梯形有两条长度相等的腰，算周长别忘了把上下底和两条腰全部相加。',
    options: ['32 厘米', '25 厘米', '30 厘米', '36 厘米'],
    correctIndex: 0,
    explanation: '周长 = 上底 + 下底 + 两条腰 = 6 + 12 + 7 + 7 = 32 厘米。'
  },
  {
    id: 'gm-g4u-u6',
    unitId: 'g4u-u6',
    labId: 'math-lab-number-division',
    sourceLabel: '四上·除数试商调商',
    question: '笔算 432 ÷ 48 时，把除数 48 看作 50 试商，初商 8 后发现余数等于除数，调商后正确的商是多少？',
    hint: '用“五入法”把除数看大了，初商容易偏小，要把商往大调 1 再检验乘积。',
    options: ['7', '9', '10', '11'],
    correctIndex: 1,
    explanation: '48 × 8 = 384，余数 48 等于除数说明商偏小，调大 1 得 9，验算 48 × 9 = 432 刚好整除。'
  },
  {
    id: 'gm-g4u-u8',
    unitId: 'g4u-u8',
    labId: 'math-lab-thinking-models',
    sourceLabel: '四上·沏茶统筹优化',
    question: '帮家人沏茶：洗水壶 1 分钟，接水 1 分钟，烧水 8 分钟，洗茶杯 2 分钟，拿茶叶 1 分钟，沏茶 1 分钟。合理安排最短需几分钟？',
    hint: '先找出必须按先后顺序做的步骤，再把洗茶杯、拿茶叶安排在烧水等待期间同时完成。',
    options: ['14 分钟', '13 分钟', '11 分钟', '10 分钟'],
    correctIndex: 2,
    explanation: '主线耗时：洗水壶 1 + 接水 1 + 烧水 8（同时完成洗茶杯与拿茶叶）+ 沏茶 1 = 11 分钟。'
  },
  {
    id: 'gm-g4d-u1',
    unitId: 'g4d-u1',
    sourceLabel: '四下·四则运算顺序',
    question: '按正确运算顺序计算 240 ÷ (16 + 8) × 5，最终得数是多少？',
    hint: '先算小括号里面的加法；括号算完后，乘除同级要严格从左往右依次算。',
    options: ['2', '20', '35', '50'],
    correctIndex: 3,
    explanation: '先算 16 + 8 = 24，再从左往右算 240 ÷ 24 = 10，最后 10 × 5 = 50。'
  },
  {
    id: 'gm-g4d-u3a',
    unitId: 'g4d-u3',
    labId: 'math-lab-smart-calc',
    sourceLabel: '四下·乘法拆数巧算',
    question: '运用乘法结合律巧算 125 × 32 × 25，把 32 拆成 8 × 4 分别凑整，最终积是多少？',
    hint: '记住黄金好朋友：125 × 8 凑成一千，25 × 4 凑成一百，再把两个整百整千相乘。',
    options: ['100000', '10000', '40000', '125000'],
    correctIndex: 0,
    explanation: '125 × 32 × 25 = (125 × 8) × (4 × 25) = 1000 × 100 = 100000。'
  },
  {
    id: 'gm-g4d-u3b',
    unitId: 'g4d-u3',
    labId: 'math-lab-smart-calc',
    sourceLabel: '四下·连减性质巧算',
    question: '观察连减算式 456 - 137 - 63，下面哪一步简便变形完全正确？',
    hint: '一个数连续减去两个数，等于减去这两个减数的和，括号里要把减号变加号。',
    options: [
      '456 - (137 - 63)',
      '456 - (137 + 63)',
      '456 + (137 - 63)',
      '(456 - 137) + 63'
    ],
    correctIndex: 1,
    explanation: '根据减法性质，456 - 137 - 63 = 456 - (137 + 63) = 456 - 200 = 256。'
  },
  {
    id: 'gm-g4d-u4',
    unitId: 'g4d-u4',
    labId: 'math-lab-fraction-decimal',
    sourceLabel: '四下·小数的性质',
    question: '下面四个数中，把“0”去掉之后数值大小依然完全不变的是哪一个？',
    hint: '回顾小数的基本性质：只有小数部分最末尾的零去掉后，大小才不会改变。',
    options: ['30.6', '3.06', '3.60', '360'],
    correctIndex: 2,
    explanation: '3.60 的 0 在小数末尾，去掉后变为 3.6 大小不变；其余数的 0 在整数部分或十分位，去掉会改变大小。'
  },
  {
    id: 'gm-g4d-u5',
    unitId: 'g4d-u5',
    labId: 'math-lab-geometry-space',
    sourceLabel: '四下·三角形内角和',
    question: '一个等腰三角形的顶角是 80°，它的其中一个底角是多少度？',
    hint: '三角形内角和是 180°，先减去顶角，再把剩下的度数平均分给两个相等的底角。',
    options: ['80°', '60°', '40°', '50°'],
    correctIndex: 3,
    explanation: '(180° - 80°) ÷ 2 = 100° ÷ 2 = 50°，所以每个底角都是 50°。'
  },
  {
    id: 'gm-g4d-u6',
    unitId: 'g4d-u6',
    labId: 'math-lab-decimal-vertical',
    sourceLabel: '四下·小数退位减法',
    question: '小数减法竖式排雷：计算 8.4 - 2.65，正确得数是多少？',
    hint: '先把一位小数末尾补成两位小数，小数点对齐后再从百分位开始连续借位减。',
    options: ['5.75', '5.85', '6.25', '6.75'],
    correctIndex: 0,
    explanation: '把 8.4 写成 8.40，竖式计算 8.40 - 2.65 = 5.75（验算：5.75 + 2.65 = 8.40）。'
  },
  {
    id: 'gm-g4d-u7',
    unitId: 'g4d-u7',
    sourceLabel: '四下·平移求图形面积',
    question: '一块长 12 米、宽 6 米的长方形草坪中间修了一条宽 2 米的竖直小路，平移合拼后实际绿地面积是多少？',
    hint: '把小路左右两块绿地向中间平移拼成一个完整新长方形，看看新长方形的长变成几米。',
    options: ['72 平方米', '60 平方米', '56 平方米', '48 平方米'],
    correctIndex: 1,
    explanation: '平移合拼后新长方形长 12 - 2 = 10 米、宽仍为 6 米，面积 = 10 × 6 = 60 平方米。'
  },
  {
    id: 'gm-g4d-u8',
    unitId: 'g4d-u8',
    labId: 'math-lab-thinking-models',
    sourceLabel: '四下·平均数移多补少',
    question: '乐乐前 3 次单元测验平均分是 92 分，第 4 次考了 96 分，这 4 次测验的平均分是多少分？',
    hint: '用“移多补少”最快：第 4 次比原来的平均分多出几分？把多出的分数平摊到 4 次里。',
    options: ['94 分', '95 分', '93 分', '92.5 分'],
    correctIndex: 2,
    explanation: '第 4 次多出 96 - 92 = 4 分，平均分给 4 次每次加 1 分，新平均分为 92 + 1 = 93 分。'
  },
  {
    id: 'gm-g4d-u9',
    unitId: 'g4d-u9',
    labId: 'math-lab-thinking-models',
    sourceLabel: '四下·鸡兔同笼假设法',
    question: '车棚里停着两轮自行车和四轮小轿车共 12 辆，一共数出 38 个轮子，小轿车有多少辆？',
    hint: '先假设 12 辆全是两轮车算出总轮数，再把相差的轮数除以每辆车相差的 2 个轮子。',
    options: ['5 辆', '6 辆', '8 辆', '7 辆'],
    correctIndex: 3,
    explanation: '假设全是自行车共有 12 × 2 = 24 个轮子，比实际少 38 - 24 = 14 个轮子，小轿车有 14 ÷ (4 - 2) = 7 辆。'
  }
];

/* ==================== 内置题库 B：PEP 四年级 4A+4B 英语收尾（12 题，correctIndex 各 3 题） ==================== */

interface GuidedEnglishBankItem {
  id: string;
  category: 'phonics' | 'dialogue' | 'sentence';
  term: GardenTerm;
  keywords: string[];
  sourceLabel: string;
  question: string;
  hint: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
}

export const GUIDED_ENGLISH_BANK: readonly GuidedEnglishBankItem[] = [
  // 语音辨音（4 题）
  {
    id: 'ge-ph-1',
    category: 'phonics',
    term: '4u',
    keywords: ['kite', 'nine', 'like', 'phonics'],
    sourceLabel: "4A Let's spell · 语音辨音",
    question: '语音辨音：下列哪组单词中元音字母 i 的发音完全相同？',
    hint: '留意“i + 辅音 + 不发音 e”的相对开音节组合，它常发字母本身读音 /aɪ/。',
    options: ['kite / nine', 'big / like', 'pig / rice', 'six / five'],
    correctIndex: 0,
    explanation: 'kite 和 nine 都是 i-e 结构，字母 i 都发 /aɪ/；其余三组均把短音 /ɪ/ 与 /aɪ/ 混在了一起。'
  },
  {
    id: 'ge-ph-2',
    category: 'phonics',
    term: '4d',
    keywords: ['card', 'arm', 'car', 'farm', 'phonics'],
    sourceLabel: "4B Let's spell · 语音辨音",
    question: '语音辨音：下列哪组单词中字母组合 ar 的发音完全相同？',
    hint: '字母组合 ar 通常发长元音 /ɑː/，但紧跟在字母 w 后面时发音会发生变化哦。',
    options: ['warm / car', 'card / arm', 'far / war', 'farm / warm'],
    correctIndex: 1,
    explanation: 'card 和 arm 中的 ar 都发 /ɑː/；warm 和 war 中的 ar 在 w 后发 /ɔː/。'
  },
  {
    id: 'ge-ph-3',
    category: 'phonics',
    term: '4d',
    keywords: ['nurse', 'bird', 'girl', 'shirt', 'phonics'],
    sourceLabel: "4B Let's spell · 语音辨音",
    question: '语音辨音：下列哪组单词中元音字母加 r 组合（ir / ur / er / or）的发音完全相同？',
    hint: '想想 PEP 四下学过的核心规律：ir 和 ur 字母组合在重读音节中都常发 /ɜː/。',
    options: ['bird / fork', 'girl / tiger', 'nurse / bird', 'shirt / ruler'],
    correctIndex: 2,
    explanation: 'nurse 中的 ur 与 bird 中的 ir 都发 /ɜː/；fork 中的 or 发 /ɔː/，tiger/ruler 词尾 er 发 /ə/。'
  },
  {
    id: 'ge-ph-4',
    category: 'phonics',
    term: '4u',
    keywords: ['note', 'rose', 'nose', 'home', 'phonics'],
    sourceLabel: "4A Let's spell · 语音辨音",
    question: '语音辨音：下列哪组单词中元音字母 o 的发音完全相同？',
    hint: '区分闭音节短音 /ɒ/ 与“o + 辅音 + 不发音 e”结构的长音 /əʊ/。',
    options: ['dog / nose', 'box / home', 'hot / coke', 'note / rose'],
    correctIndex: 3,
    explanation: 'note 和 rose 都是 o-e 开音节结构，字母 o 都发 /əʊ/；dog/box/hot 中的 o 发短音 /ɒ/。'
  },
  // 情景对话（4 题）
  {
    id: 'ge-dl-1',
    category: 'dialogue',
    term: '4u',
    keywords: ['classroom', 'clean', 'school'],
    sourceLabel: '4A Unit 1 · 校园情景对话',
    question: '情景对话：大扫除开始了，你想热情邀请同学一起打扫教室，应该说哪一句？',
    hint: '英文中提出“让我们一起做某事”常用祈使句型开头，语气亲切自然。',
    options: [
      "Let's clean the classroom!",
      'Excuse me, where is it?',
      'Here you are.',
      'Good night!'
    ],
    correctIndex: 0,
    explanation: "Let's + 动词原形表示“让我们一起……”，Let's clean the classroom! 意为“我们一起打扫教室吧！”。"
  },
  {
    id: 'ge-dl-2',
    category: 'dialogue',
    term: '4d',
    keywords: ['library', 'floor', 'second', 'school'],
    sourceLabel: '4B Unit 1 · 校园问答对话',
    question: '情景对话：新同学问你 “Is the library on the second floor?”，如果确实在二楼，规范回答是：',
    hint: '一般疑问句用 Is 开头且主语是单数，肯定回答要保持人称代词和 be 动词前后一致。',
    options: ['No, it is.', 'Yes, it is.', 'Yes, they are.', 'It is a computer.'],
    correctIndex: 1,
    explanation: 'Is the library...? 用单数 it 指代 library，肯定简略回答为 Yes, it is.。'
  },
  {
    id: 'ge-dl-3',
    category: 'dialogue',
    term: '4d',
    keywords: ['coat', 'shoes', 'cheap', 'shopping', 'try'],
    sourceLabel: '4B Unit 6 · 购物情景对话',
    question: '情景对话：在服装店里看到一件喜欢的外套，你想礼貌询问“我可以试穿它吗？”，应该说：',
    hint: '向店员请求许可通常用情态动词 Can 开头，“试穿”对应固定短语 try ... on。',
    options: [
      'How many coats?',
      'What time is it?',
      'Can I try it on?',
      'Where is the farm?'
    ],
    correctIndex: 2,
    explanation: 'Can I try it on? 是四下购物单元核心句型，意为“我能试穿一下吗？”。'
  },
  {
    id: 'ge-dl-4',
    category: 'dialogue',
    term: '4u',
    keywords: ['dinner', 'beef', 'noodles', 'food'],
    sourceLabel: '4A Unit 5 · 餐桌情景对话',
    question: '情景对话：晚饭前你想礼貌询问小伙伴“晚餐想吃些什么？”，应该说哪一句？',
    hint: '表达“想要什么”常用礼貌搭配 would like，且注意问的是晚餐时间。',
    options: [
      'What colour is it?',
      'Who is that boy?',
      'How old are you?',
      'What would you like for dinner?'
    ],
    correctIndex: 3,
    explanation: 'What would you like for dinner? 意为“你晚餐想吃点什么？”，答句常用 I’d like some...。'
  },
  // 连词成句择优（4 题）
  {
    id: 'ge-st-1',
    category: 'sentence',
    term: '4d',
    keywords: ['time', 'breakfast', 'clock'],
    sourceLabel: '4B Unit 2 · 连词成句择优',
    question: '连词成句择优：把「time / is / what / it / ?」排成语序完全正确的特殊疑问句：',
    hint: '先放疑问短语询问“几点”，再接“be 动词 + 主语”的倒装语序，注意句首大写。',
    options: [
      'What time is it?',
      'What is it time?',
      'It is what time?',
      'Time is what it?'
    ],
    correctIndex: 0,
    explanation: '询问时间固定句型为 What time is it?（现在几点了？），What time 整体放在句首。'
  },
  {
    id: 'ge-st-2',
    category: 'sentence',
    term: '4d',
    keywords: ['clothes', 'pants', 'whose', 'these'],
    sourceLabel: '4B Unit 5 · 连词成句择优',
    question: '连词成句择优：把「these / whose / pants / are / ?」排成正确的英文问句：',
    hint: '询问“谁的物品”时，疑问词要紧跟所修饰的名词，再接复数 be 动词和指示代词。',
    options: [
      'Whose are pants these?',
      'Whose pants are these?',
      'Pants whose are these?',
      'Are these pants whose?'
    ],
    correctIndex: 1,
    explanation: 'Whose pants 作为整体疑问部分置于句首，后接 are these?，意为“这些是谁的裤子？”。'
  },
  {
    id: 'ge-st-3',
    category: 'sentence',
    term: '4d',
    keywords: ['library', 'school', 'book'],
    sourceLabel: '4B Unit 1 · 连词成句择优',
    question: '连词成句择优：把「the / go / library / to / .」排成规范的校园祈使句：',
    hint: '祈使句通常直接以动词原形开头，“去某个地点”使用固定搭配“动词 + 介词 + the + 地点”。',
    options: [
      'To the library go.',
      'Library go to the.',
      'Go to the library.',
      'Go the to library.'
    ],
    correctIndex: 2,
    explanation: '祈使句动词原形 Go 放句首，搭配固定短语 go to the library（去图书馆）。'
  },
  {
    id: 'ge-st-4',
    category: 'sentence',
    term: '4d',
    keywords: ['weather', 'sunny', 'warm', 'today'],
    sourceLabel: '4B Unit 3 · 连词成句择优',
    question: '连词成句择优：把「sunny / today / is / it / .」排成正确的天气陈述句：',
    hint: '描述天气的陈述句用主语 + be 动词 + 天气形容词，时间副词通常放在句尾。',
    options: [
      'Today sunny is it.',
      'Is it sunny today.',
      'It sunny is today.',
      'It is sunny today.'
    ],
    correctIndex: 3,
    explanation: '英文描述天气的标准语序为 It is + 天气形容词 + 时间状语：It is sunny today.。'
  }
];

/* ==================== 内部辅助函数 ==================== */

function stripPunctuationForCheck(text: string): string {
  return text.replace(/[，。！？、；：“”‘’《》—…\s?!.,'"]/g, '').toLowerCase();
}

function deterministicHash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function sanitizeNoSpoilerText(rawText: string, answerText: string, fallback: string): string {
  const cleanRaw = rawText.trim();
  const cleanAns = stripPunctuationForCheck(answerText);
  if (!cleanRaw) return fallback;
  if (cleanAns.length >= 2 && stripPunctuationForCheck(cleanRaw).includes(cleanAns)) {
    return fallback;
  }
  return cleanRaw;
}

function normalizeFourOptions(
  rawOptions: readonly string[],
  rawCorrectIndex: number
): { options: [string, string, string, string]; correctIndex: 0 | 1 | 2 | 3 } {
  const safeIdx = Math.max(0, Math.min(rawOptions.length - 1, rawCorrectIndex));
  const correctValue = (rawOptions[safeIdx] ?? '待确认选项').trim() || '待确认选项';
  const unique: string[] = [];
  for (const item of rawOptions) {
    const cleaned = item.trim();
    if (cleaned && !unique.includes(cleaned)) {
      unique.push(cleaned);
    }
  }
  if (!unique.includes(correctValue)) {
    unique.unshift(correctValue);
  }
  const backups = ['以上都不对', '需要再验算', '条件不充分', '无法直接确定'];
  for (const backup of backups) {
    if (unique.length >= 4) break;
    if (!unique.includes(backup)) unique.push(backup);
  }
  const sliced = unique.slice(0, 4) as [string, string, string, string];
  const finalIdx = sliced.indexOf(correctValue);
  const clampedIdx = (finalIdx >= 0 && finalIdx <= 3 ? finalIdx : 0) as 0 | 1 | 2 | 3;
  return { options: sliced, correctIndex: clampedIdx };
}

function adaptSprintQuestion(
  q: MistakeSprintQuestion,
  idx: number
): GuidedCompanionQuestion {
  const { options, correctIndex } = normalizeFourOptions(q.options, q.correctIndex);
  const answerText = options[correctIndex];
  const safeSource = sanitizeNoSpoilerText(
    q.sourceLabel,
    answerText,
    `${q.subjectLabel} · 跨科热身清错`
  );
  const safeHint = sanitizeNoSpoilerText(
    q.hint,
    answerText,
    '静下心再读一遍题干关键词，先排除明显不合理的选项。'
  );

  return {
    id: `gc-s1-${idx + 1}-${q.id}`,
    stationIndex: 0,
    subject: q.subject,
    subjectLabel: q.subjectLabel,
    sourceLabel: safeSource,
    question: q.question,
    hint: safeHint,
    options,
    correctIndex,
    explanation: q.explanation,
    fromRealMistake: q.fromRealMistake,
    mistakeKey: q.mistakeKey
  };
}

function adaptGardenClozeQuestion(item: GardenClozeItem, idx: number): GuidedCompanionQuestion {
  const safeHint =
    item.kind === 'garden-quote'
      ? '先抓题干中的情景关键词与作者线索，默念整句诗词名言再选出最贴切的一项。'
      : '先通读整句再逐字核对四个选项的偏旁部首，警惕同音字和形近字陷阱。';
  const kindTag = item.kind === 'garden-quote' ? '语文园地·日积月累' : '课文易错字挖空';

  return {
    id: `gc-s3-${idx + 1}-${item.id}`,
    stationIndex: 2,
    subject: 'chinese',
    subjectLabel: '语文',
    sourceLabel: `${item.unitLabel} · ${kindTag}`,
    question: item.prompt,
    sentenceWithBlank: item.sentenceWithBlank,
    hint: safeHint,
    options: [...item.options] as [string, string, string, string],
    correctIndex: item.correctIndex,
    explanation: `${item.explanation} 易错提醒：${item.errorTraps}`,
    gardenId: item.id
  };
}

function extractPriorityNodes(heatmap: Grade4HeatmapReport, subject: 'math' | 'chinese' | 'english'): HeatmapNode[] {
  const group = heatmap.subjects.find((g) => g.id === subject);
  if (!group) return [];
  const weak = group.nodes.filter((n) => n.status === 'weak');
  const learningMistake = group.nodes.filter((n) => n.status === 'learning' && n.hasPendingMistake);
  const learningOther = group.nodes.filter((n) => n.status === 'learning' && !n.hasPendingMistake);
  return [...learningMistake, ...weak, ...learningOther];
}

function pickStation2MathQuestions(
  heatmap: Grade4HeatmapReport,
  usedQuestions: Set<string>,
  seed: number
): { questions: GuidedCompanionQuestion[]; matchedLabels: string[] } {
  const priorityNodes = extractPriorityNodes(heatmap, 'math');
  const picked: GuidedMathBankItem[] = [];
  const matchedLabels: string[] = [];
  const usedIds = new Set<string>();

  for (const node of priorityNodes) {
    if (picked.length >= 4) break;
    const unitKey = node.id.startsWith('math-unit-') ? node.id.replace('math-unit-', '') : '';
    const candidate = GUIDED_MATH_BANK.find(
      (item) =>
        !usedIds.has(item.id) &&
        !usedQuestions.has(item.question) &&
        ((unitKey && item.unitId === unitKey) || item.labId === node.id)
    );
    if (candidate) {
      picked.push(candidate);
      usedIds.add(candidate.id);
      matchedLabels.push(`${node.shortCode} ${node.label}`);
    }
  }

  // 不足 4 题时按四上+四下均衡核心考点轮换补齐
  const start = seed % GUIDED_MATH_BANK.length;
  for (let offset = 0; offset < GUIDED_MATH_BANK.length && picked.length < 4; offset += 1) {
    const candidate = GUIDED_MATH_BANK[(start + offset) % GUIDED_MATH_BANK.length]!;
    if (usedIds.has(candidate.id) || usedQuestions.has(candidate.question)) continue;
    picked.push(candidate);
    usedIds.add(candidate.id);
  }

  const questions: GuidedCompanionQuestion[] = picked.map((item, idx) => ({
    id: `gc-s2-${idx + 1}-${item.id}`,
    stationIndex: 1,
    subject: 'math',
    subjectLabel: '数学',
    sourceLabel: item.sourceLabel,
    question: item.question,
    hint: item.hint,
    options: [...item.options] as [string, string, string, string],
    correctIndex: item.correctIndex,
    explanation: item.explanation
  }));

  return { questions, matchedLabels };
}

function pickStation3ChineseQuestions(
  state: StarIslandState,
  seed: number
): { questions: GuidedCompanionQuestion[]; freshCount: number } {
  const masteredSet = new Set(state.chinese.gardenClozeStats?.masteredIds ?? []);

  const sortByFresh = (list: GardenClozeItem[]): GardenClozeItem[] => {
    const rotated = list.map((item, idx) => ({
      item,
      fresh: masteredSet.has(item.id) ? 1 : 0,
      order: (idx + seed) % Math.max(1, list.length)
    }));
    rotated.sort((a, b) => a.fresh - b.fresh || a.order - b.order);
    return rotated.map((entry) => entry.item);
  };

  // 尽量均衡抽取：四上日积月累 1 + 四上易错字 1 + 四下日积月累 1 + 四下易错字 1
  const buckets: GardenClozeItem[][] = [
    sortByFresh(GARDEN_CLOZE_BANK.filter((i) => i.term === '4u' && i.kind === 'garden-quote')),
    sortByFresh(GARDEN_CLOZE_BANK.filter((i) => i.term === '4u' && i.kind === 'text-cloze')),
    sortByFresh(GARDEN_CLOZE_BANK.filter((i) => i.term === '4d' && i.kind === 'garden-quote')),
    sortByFresh(GARDEN_CLOZE_BANK.filter((i) => i.term === '4d' && i.kind === 'text-cloze'))
  ];

  const chosen: GardenClozeItem[] = [];
  const chosenIds = new Set<string>();
  for (const bucket of buckets) {
    const first = bucket.find((item) => !chosenIds.has(item.id));
    if (first) {
      chosen.push(first);
      chosenIds.add(first.id);
    }
  }

  for (const item of sortByFresh([...GARDEN_CLOZE_BANK])) {
    if (chosen.length >= 4) break;
    if (!chosenIds.has(item.id)) {
      chosen.push(item);
      chosenIds.add(item.id);
    }
  }

  const freshCount = chosen.filter((item) => !masteredSet.has(item.id)).length;
  return {
    questions: chosen.map((item, idx) => adaptGardenClozeQuestion(item, idx)),
    freshCount
  };
}

function pickStation4EnglishQuestions(
  crossSubject: CrossSubjectOverview | null | undefined,
  usedQuestions: Set<string>,
  seed: number
): GuidedCompanionQuestion[] {
  const rawWeakWords = Array.isArray(crossSubject?.english?.weakWords)
    ? crossSubject.english.weakWords.map((w) => String(w).trim().toLowerCase()).filter(Boolean)
    : [];

  const categories: Array<'phonics' | 'dialogue' | 'sentence'> = ['phonics', 'dialogue', 'sentence'];
  const picked: GuidedEnglishBankItem[] = [];
  const usedIds = new Set<string>();

  for (const cat of categories) {
    const pool = GUIDED_ENGLISH_BANK.filter(
      (item) => item.category === cat && !usedIds.has(item.id) && !usedQuestions.has(item.question)
    );
    if (pool.length === 0) continue;
    const weakMatched = pool.find((item) =>
      rawWeakWords.some((w) => item.keywords.some((kw) => w.includes(kw) || kw.includes(w)))
    );
    const chosen = weakMatched ?? pool[seed % pool.length]!;
    picked.push(chosen);
    usedIds.add(chosen.id);
  }

  for (let i = 0; i < GUIDED_ENGLISH_BANK.length && picked.length < 3; i += 1) {
    const candidate = GUIDED_ENGLISH_BANK[(seed + i) % GUIDED_ENGLISH_BANK.length]!;
    if (!usedIds.has(candidate.id) && !usedQuestions.has(candidate.question)) {
      picked.push(candidate);
      usedIds.add(candidate.id);
    }
  }

  return picked.map((item, idx) => ({
    id: `gc-s4-${idx + 1}-${item.id}`,
    stationIndex: 3,
    subject: 'english',
    subjectLabel: '英语',
    sourceLabel: item.sourceLabel,
    question: item.question,
    hint: item.hint,
    options: [...item.options] as [string, string, string, string],
    correctIndex: item.correctIndex,
    explanation: item.explanation
  }));
}

/* ==================== 一、主入口：buildGuidedCompanionPlan ==================== */

export function buildGuidedCompanionPlan(
  state: StarIslandState,
  crossSubject?: CrossSubjectOverview | null
): GuidedCompanionPlan {
  const todayKey = getBeijingDateKey();
  const todayAlreadyDone = Array.isArray(state.guidedSessionDates)
    ? state.guidedSessionDates.includes(todayKey)
    : false;

  const heatmap = buildGrade4Heatmap(state, crossSubject);
  const sprintDeck = buildMistakeSprintDeck(state, crossSubject);

  const seed =
    deterministicHash(`${todayKey}-${state.childName || 'alpaca'}`) +
    (state.guidedSessionDates?.length ?? 0) +
    (state.dailyPlayDates?.length ?? 0);

  // 第 1 站：跨科热身清错（3 题，约 3 分钟）
  const station1Questions = sprintDeck.questions.slice(0, 3).map((q, idx) => adaptSprintQuestion(q, idx));
  const usedQuestions = new Set<string>(station1Questions.map((q) => q.question));

  // 第 2 站：数学四年级重点攻坚（4 题，约 5 分钟）
  const { questions: station2Questions, matchedLabels: mathMatchedLabels } =
    pickStation2MathQuestions(heatmap, usedQuestions, seed);
  for (const q of station2Questions) usedQuestions.add(q.question);

  // 第 3 站：语文日积月累与易错字（4 题，约 4 分钟）
  const { questions: station3Questions, freshCount: chineseFreshCount } =
    pickStation3ChineseQuestions(state, seed);

  // 第 4 站：英语 4A+4B 语音句型收尾（3 题，约 3 分钟）
  const station4Questions = pickStation4EnglishQuestions(crossSubject, usedQuestions, seed);

  // 汇总命中的薄弱节点供家长「今日为何这样排课」说明
  const mathPriority = extractPriorityNodes(heatmap, 'math');
  const zhPriority = extractPriorityNodes(heatmap, 'chinese');
  const enPriority = extractPriorityNodes(heatmap, 'english');

  const highlightedGaps: string[] = [];
  const realMistakeCount = station1Questions.filter((q) => q.fromRealMistake).length;
  if (realMistakeCount > 0) {
    highlightedGaps.push(`待清错题 ${realMistakeCount} 项`);
  }
  if (mathPriority[0]) {
    highlightedGaps.push(`数学·${mathPriority[0].label}`);
  }
  if (mathPriority[1]) {
    highlightedGaps.push(`数学·${mathPriority[1].label}`);
  }
  if (zhPriority[0]) {
    highlightedGaps.push(`语文·${zhPriority[0].label}`);
  }
  if (enPriority[0]) {
    highlightedGaps.push(`英语·${enPriority[0].label}`);
  }

  const focusSummary =
    highlightedGaps.length > 0
      ? `系统扫描四年级全科热力图，今日优先串场攻克：${highlightedGaps.slice(0, 4).join('、')}，3+5+4+3 分钟轻节奏无缝衔接。`
      : '全科考点当前全部绿灯达标！今日按四年级高频核心考点自动编排 15 分钟三科保鲜串场，稳固手感。';

  const stations: GuidedCompanionPlan['stations'] = [
    {
      id: 'station-1-warmup',
      index: 0,
      title: '第 1 站 · 跨科热身清错',
      shortTitle: '热身清错',
      badge: realMistakeCount > 0 ? `精准回炉 ${realMistakeCount} 题` : '四年级防错热身',
      subject: 'mixed',
      estimatedMinutes: 3,
      focusReason:
        realMistakeCount > 0
          ? '先花 3 分钟清空最容易反复踩坑的跨科错题，快速进入学习状态。'
          : '错题本已清空！用 3 道跨科精选防错题温柔热身，唤醒语数英手感。',
      encouragement: '第 1 站完成！休息 3 秒眨眨眼，马上进入下一站「数学重点攻坚」。',
      questions: station1Questions
    },
    {
      id: 'station-2-math',
      index: 1,
      title: '第 2 站 · 数学四年级重点攻坚',
      shortTitle: '数学攻坚',
      badge: '4 题 · 人教四年级',
      subject: 'math',
      estimatedMinutes: 5,
      focusReason:
        mathMatchedLabels.length > 0
          ? `紧扣热力图待强化单元（${mathMatchedLabels.slice(0, 2).join('、')}），集中拿下核心计算与思维题。`
          : '精选四年级大数试商、运算律巧算、图形角度与鸡兔平均 4 道核心题保鲜。',
      encouragement: '第 2 站完成！休息 3 秒眨眨眼，马上进入下一站「语文日积月累」。',
      questions: station2Questions
    },
    {
      id: 'station-3-chinese',
      index: 2,
      title: '第 3 站 · 语文日积月累与易错字',
      shortTitle: '语文积累',
      badge: chineseFreshCount > 0 ? `新题 ${chineseFreshCount} 题` : '全册复刷巩固',
      subject: 'chinese',
      estimatedMinutes: 4,
      focusReason:
        chineseFreshCount > 0
          ? '优先挑选还未掌握的语文园地名言诗句与必背课文易错字，抢占考前基础分。'
          : '48 题园地题库已全部通关，本轮精选四上+四下高频考点滚瓜烂熟复刷。',
      encouragement: '第 3 站完成！休息 3 秒眨眨眼，马上进入最后一站「英语语音句型收尾」。',
      questions: station3Questions
    },
    {
      id: 'station-4-english',
      index: 3,
      title: '第 4 站 · 英语 4A+4B 语音句型收尾',
      shortTitle: '英语收尾',
      badge: '3 题 · 语音+对话+句序',
      subject: 'english',
      estimatedMinutes: 3,
      focusReason: '以 PEP 四年级语音辨音、情景问答和连词成句轻松收官，练出地道语感。',
      encouragement: '全部 4 站圆满通关！正在为家长生成今日陪学成长回执。',
      questions: station4Questions
    }
  ];

  return {
    generatedDate: todayKey,
    estimatedMinutes: 15,
    totalQuestions: 14,
    todayAlreadyDone,
    focusSummary,
    highlightedGaps,
    stations
  };
}

/* ==================== 二、周末三科合一 A4 复习卷题库与构建器 ==================== */

interface RawWeekendMathItem {
  id: string;
  term: GardenTerm;
  unitLabel: string;
  category: 'calc' | 'apply';
  question: string;
  answer: string;
  keyStep: string;
}

const WEEKEND_MATH_BANK: readonly RawWeekendMathItem[] = [
  // ---------- 四上：计算/巧算/单位换算（6 题） ----------
  {
    id: 'wm-4u-c1',
    term: '4u',
    unitLabel: '四上·大数的认识',
    category: 'calc',
    question: '写出下面大数的读法并省略万位后的尾数：30508200 读作（ ________ ），约等于（ ______ ）万。',
    answer: '三千零五十万八千二百；3051 万',
    keyStep: '先四位分级 3050｜8200；省略万位看千位 8 ≥ 5 向前进 1。'
  },
  {
    id: 'wm-4u-c2',
    term: '4u',
    unitLabel: '四上·公顷与平方千米',
    category: 'calc',
    question: '单位换算：6 平方千米 =（ ______ ）公顷；450000 平方米 =（ ______ ）公顷。',
    answer: '600；45',
    keyStep: '牢记进率：1 平方千米 = 100 公顷，1 公顷 = 10000 平方米。'
  },
  {
    id: 'wm-4u-c3',
    term: '4u',
    unitLabel: '四上·三位数乘两位数',
    category: 'calc',
    question: '竖式或巧算：248 × 25 =（ ______ ）；306 × 40 =（ ______ ）。',
    answer: '6200；12240',
    keyStep: '248 × 25 = 62 × (4 × 25) = 6200；306 × 4 = 1224，末尾补 1 个 0 得 12240。'
  },
  {
    id: 'wm-4u-c4',
    term: '4u',
    unitLabel: '四上·除数是两位数的除法',
    category: 'calc',
    question: '列竖式计算并验算：576 ÷ 18 =（ ______ ）；740 ÷ 36 =（ ______ ）……（ ______ ）。',
    answer: '32；20 余 20',
    keyStep: '576 ÷ 18：57 里有 3 个 18 余 3，36 ÷ 18 = 2；740 = 36 × 20 + 20。'
  },
  {
    id: 'wm-4u-c5',
    term: '4u',
    unitLabel: '四上·商的变化规律',
    category: 'calc',
    question: '巧算：800 ÷ 25 =（ ______ ）；若 A ÷ B = 18，则 (A × 3) ÷ (B × 3) =（ ______ ）。',
    answer: '32；18',
    keyStep: '被除数与除数同乘 4 得 3200 ÷ 100 = 32；同乘 3 商不变仍为 18。'
  },
  {
    id: 'wm-4u-c6',
    term: '4u',
    unitLabel: '四上·角的度量换算',
    category: 'calc',
    question: '1 个周角 =（ ______ ）个平角 =（ ______ ）个直角；钟面 5:00 时针与分针较小夹角是（ ______ ）°。',
    answer: '2；4；150°',
    keyStep: '周角 360°、平角 180°、直角 90°；钟面每大格 30°，5 × 30° = 150°。'
  },
  // ---------- 四上：应用与图形填空/解答（6 题） ----------
  {
    id: 'wm-4u-a1',
    term: '4u',
    unitLabel: '四上·公顷应用题',
    category: 'apply',
    question: '一块长 500 米、宽 200 米的长方形水稻试验田，面积是多少公顷？如果每公顷收稻谷 8 吨，一共可收多少吨？',
    answer: '10 公顷；80 吨',
    keyStep: '500 × 200 = 100000 平方米 = 10 公顷；10 × 8 = 80 吨。'
  },
  {
    id: 'wm-4u-a2',
    term: '4u',
    unitLabel: '四上·平行四边形周长',
    category: 'apply',
    question: '用一根长 48 厘米的铁丝围成一个平行四边形，其中一条边长 14 厘米，与它相邻的另一条边长多少厘米？',
    answer: '10 厘米',
    keyStep: '先求一组邻边之和 48 ÷ 2 = 24 厘米，再减 14 厘米得 10 厘米。'
  },
  {
    id: 'wm-4u-a3',
    term: '4u',
    unitLabel: '四上·买三送一促销',
    category: 'apply',
    question: '故事书每本 24 元，书店开展“买 3 本送 1 本”活动。妈妈带 216 元，最多能买回多少本故事书？',
    answer: '12 本',
    keyStep: '先算原价可买 216 ÷ 24 = 9 本；9 ÷ 3 = 3 组赠送 3 本，共 9 + 3 = 12 本。'
  },
  {
    id: 'wm-4u-a4',
    term: '4u',
    unitLabel: '四上·余数最大求被除数',
    category: 'apply',
    question: '在算式 □ ÷ 28 = 14 …… △ 中，余数 △ 最大是多少？此时被除数 □ 是多少？',
    answer: '余数最大 27；被除数 419',
    keyStep: '余数小于除数，最大取 28 - 1 = 27；□ = 28 × 14 + 27 = 392 + 27 = 419。'
  },
  {
    id: 'wm-4u-a5',
    term: '4u',
    unitLabel: '四上·烙饼统筹问题',
    category: 'apply',
    question: '平底锅每次最多烙 2 张饼，两面都要烙，每面需要 4 分钟。烙熟 5 张饼最短需要多少分钟？',
    answer: '20 分钟',
    keyStep: '先烙 2 张用 8 分钟，剩下 3 张交替烙用 3 × 4 = 12 分钟，共 20 分钟（公式：张数 × 每面时间）。'
  },
  {
    id: 'wm-4u-a6',
    term: '4u',
    unitLabel: '四上·折纸求角',
    category: 'apply',
    question: '把长方形纸的一个角沿斜线向上折起，折后重合角为 40°，求平角上剩下的那个钝角是多少度？',
    answer: '100°',
    keyStep: '重合两角相等共 40° × 2 = 80°，剩下钝角 = 180° - 80° = 100°。'
  },
  // ---------- 四下：计算/巧算/单位换算（6 题） ----------
  {
    id: 'wm-4d-c1',
    term: '4d',
    unitLabel: '四下·乘法分配律巧算',
    category: 'calc',
    question: '用简便方法计算：99 × 47 + 47 =（ ______ ）；125 × (80 + 8) =（ ______ ）。',
    answer: '4700；11000',
    keyStep: '添 1 法：47 × (99 + 1) = 4700；分配展开：125 × 80 + 125 × 8 = 10000 + 1000 = 11000。'
  },
  {
    id: 'wm-4d-c2',
    term: '4d',
    unitLabel: '四下·乘法结合律与连除',
    category: 'calc',
    question: '巧算：25 × 44 =（ ______ ）；3600 ÷ 25 ÷ 4 =（ ______ ）。',
    answer: '1100；36',
    keyStep: '25 × 4 × 11 = 1100；连除性质 3600 ÷ (25 × 4) = 3600 ÷ 100 = 36。'
  },
  {
    id: 'wm-4d-c3',
    term: '4d',
    unitLabel: '四下·小数竖式加减',
    category: 'calc',
    question: '小数加减（注意补零借位）：12 - 4.75 =（ ______ ）；6.84 + 3.56 =（ ______ ）。',
    answer: '7.25；10.4',
    keyStep: '12.00 - 4.75 = 7.25；6.84 + 3.56 = 10.40 = 10.4（小数点务必对齐）。'
  },
  {
    id: 'wm-4d-c4',
    term: '4d',
    unitLabel: '四下·小数单位换算',
    category: 'calc',
    question: '单位换算：3.08 千米 =（ ______ ）米；4 千克 60 克 =（ ______ ）千克。',
    answer: '3080；4.06',
    keyStep: '高级到低级乘 1000（右移三位）；60 克 = 0.06 千克，切勿误写 4.6。'
  },
  {
    id: 'wm-4d-c5',
    term: '4d',
    unitLabel: '四下·带中括号混合运算',
    category: 'calc',
    question: '脱式计算：360 ÷ [(15 - 9) × 4] =（ ______ ）。',
    answer: '15',
    keyStep: '先小括号 15 - 9 = 6，再中括号 6 × 4 = 24，最后 360 ÷ 24 = 15。'
  },
  {
    id: 'wm-4d-c6',
    term: '4d',
    unitLabel: '四下·小数凑整连加减',
    category: 'calc',
    question: '巧算：5.68 + 4.2 + 4.32 + 5.8 =（ ______ ）；15.7 - 3.45 - 6.55 =（ ______ ）。',
    answer: '20；5.7',
    keyStep: '(5.68 + 4.32) + (4.2 + 5.8) = 10 + 10 = 20；15.7 - (3.45 + 6.55) = 15.7 - 10 = 5.7。'
  },
  // ---------- 四下：应用与图形填空/解答（6 题） ----------
  {
    id: 'wm-4d-a1',
    term: '4d',
    unitLabel: '四下·等腰三角形分类求角',
    category: 'apply',
    question: '一个等腰三角形有一个角是 70°，请分两种情况写出另外两个角的度数分别是多少？',
    answer: '情况一（70°为顶角）：55°、55°；情况二（70°为底角）：70°、40°',
    keyStep: '顶角 70° 时底角 = (180° - 70°) ÷ 2 = 55°；底角 70° 时顶角 = 180° - 70° × 2 = 40°。'
  },
  {
    id: 'wm-4d-a2',
    term: '4d',
    unitLabel: '四下·鸡兔同笼假设法',
    category: 'apply',
    question: '农场里养着鸡和兔共 15 只，一共数出 46 条腿，鸡和兔各有多少只？',
    answer: '兔 8 只，鸡 7 只',
    keyStep: '假设全是鸡有 30 条腿，差 46 - 30 = 16 条腿；兔 = 16 ÷ (4 - 2) = 8 只，鸡 = 15 - 8 = 7 只。'
  },
  {
    id: 'wm-4d-a3',
    term: '4d',
    unitLabel: '四下·平均数反推成绩',
    category: 'apply',
    question: '小红语数英三科平均分是 94 分，其中语文 91 分、英语 95 分，她的数学考了多少分？',
    answer: '96 分',
    keyStep: '先求三科总分 94 × 3 = 282 分，数学 = 282 - 91 - 95 = 96 分。'
  },
  {
    id: 'wm-4d-a4',
    term: '4d',
    unitLabel: '四下·租船省钱方案',
    category: 'apply',
    question: '四(1)班 34 名同学去划船，大船限乘 6 人租金 30 元，小船限乘 4 人租金 24 元。怎样租船最省钱？最少花多少元？',
    answer: '租 5 条大船和 1 条小船，最少花 174 元',
    keyStep: '大船每人 5 元更便宜；34 ÷ 6 = 5 条余 4 人，正好租 1 条小船不空座：5 × 30 + 24 = 174 元。'
  },
  {
    id: 'wm-4d-a5',
    term: '4d',
    unitLabel: '四下·平移合拼求面积',
    category: 'apply',
    question: '一块长 16 米、宽 9 米的长方形花圃中间有一条宽 2 米的弯曲竖向小路（宽度处处为 2 米），花圃实际种花面积是多少平方米？',
    answer: '126 平方米',
    keyStep: '将两侧花圃向中间平移合拼，新长方形长 16 - 2 = 14 米、宽 9 米，14 × 9 = 126 平方米。'
  },
  {
    id: 'wm-4d-a6',
    term: '4d',
    unitLabel: '四下·小数近似数范围',
    category: 'apply',
    question: '一个两位小数用“四舍五入”法保留一位小数后是 4.8，这个两位小数最大是多少？最小是多少？',
    answer: '最大 4.84；最小 4.75',
    keyStep: '“四舍”得 4.8 最大取 4.84；“五入”得 4.8 最小取 4.75。'
  }
];

interface RawWeekendDictationItem {
  id: string;
  term: GardenTerm;
  unitLabel: string;
  pinyin: string;
  hint: string;
  word: string;
  trapNote: string;
}

const WEEKEND_DICTATION_BANK: readonly RawWeekendDictationItem[] = [
  // 四上易错听写词（6 词）
  {
    id: 'wd-4u-1',
    term: '4u',
    unitLabel: '四上·U1《观潮》',
    pinyin: 'rén shēng dǐng fèi',
    hint: '形容人群声音嘈杂喧闹，像煮开的水一样。',
    word: '人声鼎沸',
    trapNote: '「鼎」字中间是「目」，下部左右对称别少笔画；「沸」是三点水加「弗」。'
  },
  {
    id: 'wd-4u-2',
    term: '4u',
    unitLabel: '四上·U1《观潮》',
    pinyin: 'lǒng zhào',
    hint: '像笼子似的罩在上面（如白雾覆江）。',
    word: '笼罩',
    trapNote: '「笼」是竹字头加「龙」；「罩」上面是四字头（罒）下面是「卓」。'
  },
  {
    id: 'wd-4u-3',
    term: '4u',
    unitLabel: '四上·U3《爬山虎的脚》',
    pinyin: 'kòng xì',
    hint: '中间空着的地方，细小的缝隙。',
    word: '空隙',
    trapNote: '「隙」左耳刀，右边是「小 + 日 + 小」，千万别把上下写成「白」。'
  },
  {
    id: 'wd-4u-4',
    term: '4u',
    unitLabel: '四上·U4《盘古开天地》',
    pinyin: 'mào shèng',
    hint: '形容草木生长得繁密茁壮。',
    word: '茂盛',
    trapNote: '「茂」下面是「戊」不是「戌」；「盛」上面是「成」下面是皿字底。'
  },
  {
    id: 'wd-4u-5',
    term: '4u',
    unitLabel: '四上·U5《麻雀》',
    pinyin: 'páng dà',
    hint: '形容体型、规模极大。',
    word: '庞大',
    trapNote: '「庞」外面是广字旁（广），不是宝盖头，切忌误写成「宠」。'
  },
  {
    id: 'wd-4u-6',
    term: '4u',
    unitLabel: '四上·U8《西门豹治邺》',
    pinyin: 'guàn gài',
    hint: '把水输送到农田里浇灌庄稼。',
    word: '灌溉',
    trapNote: '两字都带三点水；「溉」右边是「既」，不要写成「概」。'
  },
  // 四下易错听写词（6 词）
  {
    id: 'wd-4d-1',
    term: '4d',
    unitLabel: '四下·U1《乡下人家》',
    pinyin: 'wū yán',
    hint: '房屋顶向前伸出的边缘部分。',
    word: '屋檐',
    trapNote: '「檐」是木字旁，右边「詹」不要漏写上面的撇刀头和下面的言字。'
  },
  {
    id: 'wd-4d-2',
    term: '4d',
    unitLabel: '四下·U2《琥珀》',
    pinyin: 'sōng zhī',
    hint: '松树干上渗出的黏稠树脂。',
    word: '松脂',
    trapNote: '「脂」是月字旁加「旨」，与油脂相关，别写成木字旁的「枝」。'
  },
  {
    id: 'wd-4d-3',
    term: '4d',
    unitLabel: '四下·U3《白桦》',
    pinyin: 'méng lóng',
    hint: '月光或景物淡雅模糊、不太清楚的样子。',
    word: '朦胧',
    trapNote: '两字都是月字旁（与月光有关），不要写成目字旁或草字头。'
  },
  {
    id: 'wd-4d-4',
    term: '4d',
    unitLabel: '四下·U4《猫》',
    pinyin: 'bǐng xī níng shì',
    hint: '抑止呼吸，聚精会神地看。',
    word: '屏息凝视',
    trapNote: '「凝」是两点水（冫）加「疑」，不要写成三点水。'
  },
  {
    id: 'wd-4d-5',
    term: '4d',
    unitLabel: '四下·U5《记金华的双龙洞》',
    pinyin: 'wān yán',
    hint: '像蛇龙一样弯弯曲曲延伸。',
    word: '蜿蜒',
    trapNote: '两个字都是虫字旁，「蜿」右为「宛」，「蜒」右为「延」。'
  },
  {
    id: 'wd-4d-6',
    term: '4d',
    unitLabel: '四下·U7《黄继光》',
    pinyin: 'fú xiǎo',
    hint: '天刚刚亮的时候。',
    word: '拂晓',
    trapNote: '「拂」是提手旁加「弗」；「晓」左边日字旁，右边「尧」右上角不要多加一点。'
  }
];

interface RawWeekendEnVocab {
  id: string;
  term: GardenTerm;
  unitLabel: string;
  chineseMeaning: string;
  partTip: string;
  answer: string;
  phoneticOrTip: string;
}

const WEEKEND_EN_VOCAB_BANK: readonly RawWeekendEnVocab[] = [
  // 4A（5 词）
  {
    id: 'wev-4u-1',
    term: '4u',
    unitLabel: 'PEP 4A U1',
    chineseMeaning: '教室',
    partTip: '名词（合成词）',
    answer: 'classroom',
    phoneticOrTip: 'class + room 合成，注意双 s 和双 o。'
  },
  {
    id: 'wev-4u-2',
    term: '4u',
    unitLabel: 'PEP 4A U2',
    chineseMeaning: '笔记本',
    partTip: '名词（合成词）',
    answer: 'notebook',
    phoneticOrTip: 'note + book，别漏掉中间不发音的 e。'
  },
  {
    id: 'wev-4u-3',
    term: '4u',
    unitLabel: 'PEP 4A U3',
    chineseMeaning: '安静的',
    partTip: '形容词',
    answer: 'quiet',
    phoneticOrTip: '拼写 q-u-i-e-t，别和 quite（相当）弄混。'
  },
  {
    id: 'wev-4u-4',
    term: '4u',
    unitLabel: 'PEP 4A U4',
    chineseMeaning: '厨房',
    partTip: '名词（房间）',
    answer: 'kitchen',
    phoneticOrTip: '拼写 k-i-t-c-h-e-n，别漏掉字母 t。'
  },
  {
    id: 'wev-4u-5',
    term: '4u',
    unitLabel: 'PEP 4A U5',
    chineseMeaning: '蔬菜（复数）',
    partTip: '名词复数',
    answer: 'vegetables',
    phoneticOrTip: 've-ge-ta-bles，常以复数形式出现。'
  },
  // 4B（5 词）
  {
    id: 'wev-4d-1',
    term: '4d',
    unitLabel: 'PEP 4B U1',
    chineseMeaning: '图书馆',
    partTip: '名词（场所）',
    answer: 'library',
    phoneticOrTip: 'li-bra-ry，注意有两个 r。'
  },
  {
    id: 'wev-4d-2',
    term: '4d',
    unitLabel: 'PEP 4B U2',
    chineseMeaning: '早餐',
    partTip: '名词',
    answer: 'breakfast',
    phoneticOrTip: 'break + fast 合成，常与 for 连用。'
  },
  {
    id: 'wev-4d-3',
    term: '4d',
    unitLabel: 'PEP 4B U3',
    chineseMeaning: '天气',
    partTip: '不可数名词',
    answer: 'weather',
    phoneticOrTip: 'w-e-a-t-h-e-r，ea 发短音 /e/。'
  },
  {
    id: 'wev-4d-4',
    term: '4d',
    unitLabel: 'PEP 4B U4',
    chineseMeaning: '西红柿（复数）',
    partTip: '名词复数',
    answer: 'tomatoes',
    phoneticOrTip: '有生命的 o 结尾加 es：tomato → tomatoes。'
  },
  {
    id: 'wev-4d-5',
    term: '4d',
    unitLabel: 'PEP 4B U6',
    chineseMeaning: '昂贵的',
    partTip: '形容词',
    answer: 'expensive',
    phoneticOrTip: 'ex-pen-sive，反义词为 cheap。'
  }
];

interface RawWeekendEnChoice {
  id: string;
  term: GardenTerm;
  unitLabel: string;
  prompt: string;
  options: [string, string, string];
  answerLetter: 'A' | 'B' | 'C';
  answerText: string;
  translation: string;
  tip: string;
}

const WEEKEND_EN_CHOICE_BANK: readonly RawWeekendEnChoice[] = [
  // 4A（4 题）
  {
    id: 'wec-4u-1',
    term: '4u',
    unitLabel: 'PEP 4A U2',
    prompt: '— What’s in your schoolbag? — ______ English book and two storybooks.',
    options: ['A', 'An', 'Two'],
    answerLetter: 'B',
    answerText: 'An',
    translation: '你的书包里有什么？一本英语书和两本故事书。',
    tip: 'English 以元音音素 /ɪ/ 开头，表示“一本”用 an。'
  },
  {
    id: 'wec-4u-2',
    term: '4u',
    unitLabel: 'PEP 4A U3',
    prompt: 'My friend is tall and strong. ______ name is Zhang Peng.',
    options: ['His', 'Her', 'He'],
    answerLetter: 'A',
    answerText: 'His',
    translation: '我的朋友又高又壮，他的名字叫张鹏。',
    tip: '修饰名词 name 要用形容词性物主代词 His（他的）。'
  },
  {
    id: 'wec-4u-3',
    term: '4u',
    unitLabel: 'PEP 4A U4',
    prompt: '— Where are the keys? — ______ on the table.',
    options: ["It's", "They're", 'She is'],
    answerLetter: 'B',
    answerText: "They're",
    translation: '钥匙在哪里？它们在桌子上。',
    tip: 'keys 是复数，回答要用复数代词 They’re（They are）。'
  },
  {
    id: 'wec-4u-4',
    term: '4u',
    unitLabel: 'PEP 4A U5',
    prompt: '— Would you like a knife and fork? — ______. I can use chopsticks.',
    options: ['Yes, please.', 'No, thanks.', 'Here you are.'],
    answerLetter: 'B',
    answerText: 'No, thanks.',
    translation: '你想要一副刀叉吗？不了，谢谢，我会用筷子。',
    tip: '后句说明用筷子，故应礼貌拒绝：No, thanks.。'
  },
  // 4B（4 题）
  {
    id: 'wec-4d-1',
    term: '4d',
    unitLabel: 'PEP 4B U1',
    prompt: 'The music room is on the ______ floor.',
    options: ['one', 'first', 'two'],
    answerLetter: 'B',
    answerText: 'first',
    translation: '音乐教室在一楼。',
    tip: '表示“第几楼”必须用序数词：on the first / second floor。'
  },
  {
    id: 'wec-4d-2',
    term: '4d',
    unitLabel: 'PEP 4B U2',
    prompt: 'It’s 9:00 p.m. It’s time ______ go to bed.',
    options: ['for', 'to', 'at'],
    answerLetter: 'B',
    answerText: 'to',
    translation: '晚上九点了，该上床睡觉了。',
    tip: 'It’s time to + 动词原形（go to bed）；后接名词才用 for。'
  },
  {
    id: 'wec-4d-3',
    term: '4d',
    unitLabel: 'PEP 4B U4',
    prompt: '— Are those hens? — ______. They are ducks.',
    options: ['Yes, they are.', "No, they aren't.", "No, it isn't."],
    answerLetter: 'B',
    answerText: "No, they aren't.",
    translation: '那些是母鸡吗？不，不是的，它们是鸭子。',
    tip: 'Are those...? 复数问句的否定回答固定用 No, they aren’t.。'
  },
  {
    id: 'wec-4d-4',
    term: '4d',
    unitLabel: 'PEP 4B U6',
    prompt: '— How much ______ this nice scarf? — It’s 35 yuan.',
    options: ['is', 'are', 'am'],
    answerLetter: 'A',
    answerText: 'is',
    translation: '这条漂亮的围巾多少钱？35 元。',
    tip: 'this nice scarf 为单数名词，be 动词用 is。'
  }
];

interface RawWeekendEnReorder {
  id: string;
  term: GardenTerm;
  unitLabel: string;
  scrambledWords: string;
  chineseMeaning: string;
  answer: string;
  tip: string;
}

const WEEKEND_EN_REORDER_BANK: readonly RawWeekendEnReorder[] = [
  // 4A（4 题）
  {
    id: 'wer-4u-1',
    term: '4u',
    unitLabel: 'PEP 4A U1',
    scrambledWords: 'have / a / we / classroom / new / .',
    chineseMeaning: '我们有一间新教室。',
    answer: 'We have a new classroom.',
    tip: '主语 We 首字母大写，形容词 new 放在名词 classroom 前。'
  },
  {
    id: 'wer-4u-2',
    term: '4u',
    unitLabel: 'PEP 4A U3',
    scrambledWords: 'glasses / has / blue / he / .',
    chineseMeaning: '他戴着蓝色的眼镜。',
    answer: 'He has blue glasses.',
    tip: '第三人称单数 He 配动词 has，颜色形容词在名词前。'
  },
  {
    id: 'wer-4u-3',
    term: '4u',
    unitLabel: 'PEP 4A U4',
    scrambledWords: 'she / the / is / study / in / ?',
    chineseMeaning: '她在书房里吗？',
    answer: 'Is she in the study?',
    tip: '一般疑问句把 Is 放句首并大写，介词短语 in the study 放句尾。'
  },
  {
    id: 'wer-4u-4',
    term: '4u',
    unitLabel: 'PEP 4A U6',
    scrambledWords: 'is / job / father’s / what / your / ?',
    chineseMeaning: '你爸爸的工作是什么？',
    answer: 'What is your father’s job?',
    tip: '疑问词 What 放句首，后接 is + your father’s job?。'
  },
  // 4B（4 题）
  {
    id: 'wer-4d-1',
    term: '4d',
    unitLabel: 'PEP 4B U1',
    scrambledWords: 'teachers’ / where / office / the / is / ?',
    chineseMeaning: '教师办公室在哪里？',
    answer: 'Where is the teachers’ office?',
    tip: 'Where is 放句首，注意 teachers’ 的复数所有格撇号。'
  },
  {
    id: 'wer-4d-2',
    term: '4d',
    unitLabel: 'PEP 4B U2',
    scrambledWords: 'for / class / time / English / it’s / .',
    chineseMeaning: '到上英语课的时间了。',
    answer: 'It’s time for English class.',
    tip: '固定句型 It’s time for + 名词短语，English 首字母永远大写。'
  },
  {
    id: 'wer-4d-3',
    term: '4d',
    unitLabel: 'PEP 4B U3',
    scrambledWords: 'cold / outside / is / it / ?',
    chineseMeaning: '外面冷吗？',
    answer: 'Is it cold outside?',
    tip: '一般疑问句 Is 放句首，句尾加问号。'
  },
  {
    id: 'wer-4d-4',
    term: '4d',
    unitLabel: 'PEP 4B U5',
    scrambledWords: 'shoes / are / whose / those / ?',
    chineseMeaning: '那些是谁的鞋子？',
    answer: 'Whose shoes are those?',
    tip: 'Whose 紧跟被修饰名词 shoes，复数配 are those?。'
  }
];

function pickWithSeed<T extends { term: GardenTerm }>(
  bank: readonly T[],
  term: WeekendPackTerm,
  count: number,
  seed: number
): T[] {
  const safeCount = Math.max(0, Math.floor(count));
  if (safeCount === 0) return [];

  if (term === 'both') {
    const upper = bank.filter((i) => i.term === '4u');
    const lower = bank.filter((i) => i.term === '4d');
    const takeUpper = Math.ceil(safeCount / 2);
    const takeLower = safeCount - takeUpper;
    const pickedUpper = rotateSlice(upper, takeUpper, seed);
    const pickedLower = rotateSlice(lower, takeLower, seed + 1);
    const combined = [...pickedUpper, ...pickedLower];
    if (combined.length < safeCount) {
      for (const item of rotateSlice(bank, safeCount, seed)) {
        if (combined.length >= safeCount) break;
        if (!combined.includes(item)) combined.push(item);
      }
    }
    return combined.slice(0, safeCount);
  }

  const filtered = bank.filter((i) => i.term === term);
  return rotateSlice(filtered, safeCount, seed);
}

function rotateSlice<T>(list: readonly T[], count: number, seed: number): T[] {
  if (list.length === 0 || count <= 0) return [];
  const start = ((Math.floor(seed) % list.length) + list.length) % list.length;
  const result: T[] = [];
  for (let i = 0; i < Math.min(count, list.length); i += 1) {
    result.push(list[(start + i) % list.length]!);
  }
  return result;
}

/* ==================== 二、主入口：buildWeekendReviewPack ==================== */

export function buildWeekendReviewPack(options: WeekendPackOptions): WeekendReviewPack {
  const term: WeekendPackTerm = options.term;
  const size: WeekendPackSize = options.size;
  const childName = (options.childName ?? options.state?.childName ?? '小探索家').trim() || '小探索家';
  const generatedDate = getBeijingDateKey();
  const seed = typeof options.seed === 'number' && Number.isFinite(options.seed) ? Math.abs(Math.floor(options.seed)) : 0;

  const isLight = size === 'light';
  const termLabel =
    term === '4u' ? '四年级上册' : term === '4d' ? '四年级下册' : '四年级全学年综合';
  const sizeLabel = isLight ? '轻享版（约 20 分钟）' : '标准版（约 35 分钟）';
  const estimatedMinutes = isLight ? 20 : 35;

  // 若传入 state，自动从四年级热力图提取本周红/黄重点关注单元
  const weakFocusUnits: string[] = [];
  if (options.state) {
    const heatmap = buildGrade4Heatmap(options.state, options.crossSubject);
    const mathPriority = extractPriorityNodes(heatmap, 'math').slice(0, 3);
    const zhPriority = extractPriorityNodes(heatmap, 'chinese').slice(0, 2);
    const enPriority = extractPriorityNodes(heatmap, 'english').slice(0, 1);
    for (const node of [...mathPriority, ...zhPriority, ...enPriority]) {
      weakFocusUnits.push(`${node.shortCode} ${node.label}`);
    }
  }

  // 1. 数学篇：light = 3 计算 + 3 应用 = 6 题；standard = 5 计算 + 5 应用 = 10 题
  const calcCount = isLight ? 3 : 5;
  const applyCount = isLight ? 3 : 5;
  const rawCalc = pickWithSeed(
    WEEKEND_MATH_BANK.filter((m) => m.category === 'calc'),
    term,
    calcCount,
    seed
  );
  const rawApply = pickWithSeed(
    WEEKEND_MATH_BANK.filter((m) => m.category === 'apply'),
    term,
    applyCount,
    seed
  );

  const calcItems: WeekendMathItem[] = rawCalc.map((item, idx) => ({
    ...item,
    index: idx + 1,
    categoryLabel: '计算/巧算/换算'
  }));
  const applyItems: WeekendMathItem[] = rawApply.map((item, idx) => ({
    ...item,
    index: calcItems.length + idx + 1,
    categoryLabel: '应用与图形解答'
  }));
  const mathItems = [...calcItems, ...applyItems];

  // 2. 语文篇：light = 4 园地/课文挖空 + 2 易错词听写 = 6 题；standard = 6 挖空 + 4 听写 = 10 题
  const clozeCount = isLight ? 4 : 6;
  const dictationCount = isLight ? 2 : 4;

  const masteredGardenSet = new Set(options.state?.chinese.gardenClozeStats?.masteredIds ?? []);
  const orderedGarden = [...GARDEN_CLOZE_BANK].sort((a, b) => {
    const aFresh = masteredGardenSet.has(a.id) ? 1 : 0;
    const bFresh = masteredGardenSet.has(b.id) ? 1 : 0;
    return aFresh - bFresh;
  });

  const pickedGarden = pickWithSeed(orderedGarden, term, clozeCount, seed);
  const clozeItems: WeekendChineseClozeItem[] = pickedGarden.map((item, idx) => {
    const parts = splitGardenHighlight(item);
    return {
      id: item.id,
      index: idx + 1,
      term: item.term,
      unitLabel: item.unitLabel,
      sourceTitle: item.sourceTitle,
      kindLabel: item.kind === 'garden-quote' ? '日积月累' : '课文易错挖空',
      prompt: item.prompt,
      sentenceWithBlank: item.sentenceWithBlank,
      answerText: item.options[item.correctIndex],
      answerBefore: parts.before,
      answerHighlight: parts.highlight,
      answerAfter: parts.after,
      errorTraps: item.errorTraps
    };
  });

  const pickedDictation = pickWithSeed(WEEKEND_DICTATION_BANK, term, dictationCount, seed);
  const dictationItems: WeekendChineseDictationItem[] = pickedDictation.map((item, idx) => ({
    ...item,
    index: clozeItems.length + idx + 1,
    boxCount: Math.max(2, Math.min(6, Array.from(item.word).length))
  }));

  // 3. 英语篇：light = 2 汉译英 + 2 情景选择 + 2 连词成句 = 6 题；standard = 4 + 3 + 3 = 10 题
  const vocabCount = isLight ? 2 : 4;
  const choiceCount = isLight ? 2 : 3;
  const reorderCount = isLight ? 2 : 3;

  const pickedVocab = pickWithSeed(WEEKEND_EN_VOCAB_BANK, term, vocabCount, seed);
  const vocabItems: WeekendEnglishVocabItem[] = pickedVocab.map((item, idx) => ({
    ...item,
    index: idx + 1
  }));

  const pickedChoice = pickWithSeed(WEEKEND_EN_CHOICE_BANK, term, choiceCount, seed);
  const choiceItems: WeekendEnglishChoiceItem[] = pickedChoice.map((item, idx) => ({
    ...item,
    index: vocabItems.length + idx + 1
  }));

  const pickedReorder = pickWithSeed(WEEKEND_EN_REORDER_BANK, term, reorderCount, seed);
  const reorderItems: WeekendEnglishReorderItem[] = pickedReorder.map((item, idx) => ({
    ...item,
    index: vocabItems.length + choiceItems.length + idx + 1
  }));

  const mathTotal = mathItems.length;
  const chineseTotal = clozeItems.length + dictationItems.length;
  const englishTotal = vocabItems.length + choiceItems.length + reorderItems.length;
  const totalCount = mathTotal + chineseTotal + englishTotal;

  const parentCheckTips: string[] = [
    '建议先让孩子按纸面顺序独立完成（不翻书），再拿出独立「家长批改答案页」用红笔共同核对。',
    '数学题重点看“一步关键思路”：先听孩子口述怎么凑整或画图，比只对得数更有效。',
    '语文挖空与听写请紧盯红字易错偏旁；英语连词成句务必检查句首大写与句末标点。'
  ];
  if (weakFocusUnits.length > 0) {
    parentCheckTips.unshift(
      `本周热力图优先关注：${weakFocusUnits.slice(0, 3).join('、')}，批改完可回到学习机专项巩固 5 分钟。`
    );
  }

  return {
    packTitle: `四年级语数英三科合一 · 周末查漏复习卷（${termLabel}）`,
    subtitle: `${sizeLabel} · 共 ${totalCount} 题（数学 ${mathTotal} + 语文 ${chineseTotal} + 英语 ${englishTotal}）· 附家长红字批改答案页`,
    term,
    termLabel,
    size,
    sizeLabel,
    childName,
    generatedDate,
    estimatedMinutes,
    seed,
    totalCount,
    weakFocusUnits,
    parentCheckTips,
    mathSection: {
      title: '一、数学篇 · 计算巧算与图形应用',
      subtitle: `计算/巧算/换算 ${calcItems.length} 题 + 应用与图形解答 ${applyItems.length} 题`,
      calcItems,
      applyItems,
      items: mathItems,
      totalCount: mathTotal
    },
    chineseSection: {
      title: '二、语文篇 · 日积月累与易错听写',
      subtitle: `园地名言与课文挖空 ${clozeItems.length} 题 + 易错字看拼音听写 ${dictationItems.length} 词`,
      clozeItems,
      dictationItems,
      totalCount: chineseTotal
    },
    englishSection: {
      title: '三、英语篇 · PEP 4A/4B 词汇句型巩固',
      subtitle: `汉译英默写 ${vocabItems.length} 词 + 情景选择 ${choiceItems.length} 题 + 连词成句 ${reorderItems.length} 题`,
      vocabItems,
      choiceItems,
      reorderItems,
      totalCount: englishTotal
    }
  };
}
