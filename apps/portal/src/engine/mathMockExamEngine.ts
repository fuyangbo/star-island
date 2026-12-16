import { parseCurriculumNumber } from './curriculumEngine';
import type { GradeLevel } from '../types/game';

export type MathExamTerm = 'midterm' | 'final';
export type MathExamSection = 'mental' | 'concept' | 'application';

export interface MathMockExamRecord {
  id: string;
  grade: GradeLevel;
  term: MathExamTerm;
  score: number;
  total: number;
  durationSec: number;
  completedAt: string;
  weakTags: string[];
}

export interface MathMockExamQuestion {
  id: string;
  index: number;
  section: MathExamSection;
  sectionLabel: '口算与巧算' | '核心概念填空' | '生活应用题';
  prompt: string;
  answer: number;
  answerText: string;
  unit?: string;
  points: number;
  weakTag: string;
  /** 映射到 curriculumCatalog.ts 中的真实同步关卡 ID */
  relatedSyncLevelId: string;
  explanation: string;
}

export interface MathMockExamPaper {
  paperId: string;
  grade: GradeLevel;
  gradeLabel: string;
  term: MathExamTerm;
  termLabel: '期中模拟' | '期末模拟';
  title: string;
  durationLimitSec: number;
  totalPoints: number;
  seed: number;
  questions: MathMockExamQuestion[];
}

export interface MathMockExamQuestionGrade {
  questionId: string;
  index: number;
  section: MathExamSection;
  sectionLabel: string;
  prompt: string;
  userAnswer: string;
  correctAnswerText: string;
  unit?: string;
  isCorrect: boolean;
  earnedPoints: number;
  maxPoints: number;
  weakTag: string;
  relatedSyncLevelId: string;
  explanation: string;
}

export interface MathMockExamGradeResult {
  score: number;
  total: number;
  correctCount: number;
  questionCount: number;
  accuracy: number;
  weakTags: string[];
  wrongLevelIds: string[];
  items: MathMockExamQuestionGrade[];
}

interface RawQuestionVariant {
  prompt: string;
  answer: number;
  answerText: string;
  unit?: string;
  weakTag: string;
  relatedSyncLevelId: string;
  explanation: string;
}

interface ExamSlotTemplate {
  slotKey: string;
  section: MathExamSection;
  variants: [RawQuestionVariant, RawQuestionVariant];
}

export const EXAM_DURATION_LIMIT_SEC = 20 * 60; // 1200s = 20 分钟
export const EXAM_POINTS_PER_QUESTION = 10;

const SECTION_LABELS: Record<MathExamSection, '口算与巧算' | '核心概念填空' | '生活应用题'> = {
  mental: '口算与巧算',
  concept: '核心概念填空',
  application: '生活应用题'
};

const GRADE_LABELS: Record<GradeLevel, string> = {
  4: '四年级',
  5: '五年级',
  6: '六年级'
};

const TERM_LABELS: Record<MathExamTerm, '期中模拟' | '期末模拟'> = {
  midterm: '期中模拟',
  final: '期末模拟'
};

/** 确定性 PRNG（Mulberry32），确保同一 seed 始终生成完全一致的试卷 */
function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function defaultSeedFor(grade: GradeLevel, term: MathExamTerm): number {
  const base = grade * 1000 + (term === 'midterm' ? 101 : 202);
  return base;
}

const EXAM_BANK: Record<`${GradeLevel}-${MathExamTerm}`, readonly ExamSlotTemplate[]> = {
  // ==================== 四年级 · 期中模拟 ====================
  '4-midterm': [
    {
      slotKey: 'm1',
      section: 'mental',
      variants: [
        {
          prompt: '计算：120 + 80 × 5 = ？',
          answer: 520,
          answerText: '520',
          weakTag: '四则混合运算顺序',
          relatedSyncLevelId: 'pep-g4d-u1-1',
          explanation: '先算乘法 80 × 5 = 400，再算加法 120 + 400 = 520。'
        },
        {
          prompt: '计算：(360 - 120) ÷ 6 × 4 = ？',
          answer: 160,
          answerText: '160',
          weakTag: '四则混合运算顺序',
          relatedSyncLevelId: 'pep-g4d-u1-1',
          explanation: '先算括号内 360 - 120 = 240，再依次 240 ÷ 6 = 40，40 × 4 = 160。'
        }
      ]
    },
    {
      slotKey: 'm2',
      section: 'mental',
      variants: [
        {
          prompt: '巧算：548 - 137 - 63 = ？',
          answer: 348,
          answerText: '348',
          weakTag: '连减连除性质',
          relatedSyncLevelId: 'pep-g4d-u3-1',
          explanation: '利用连减性质：548 - (137 + 63) = 548 - 200 = 348。'
        },
        {
          prompt: '巧算：720 ÷ 8 ÷ 9 = ？',
          answer: 10,
          answerText: '10',
          weakTag: '连减连除性质',
          relatedSyncLevelId: 'pep-g4d-u3-1',
          explanation: '利用连除性质：720 ÷ (8 × 9) = 720 ÷ 72 = 10。'
        }
      ]
    },
    {
      slotKey: 'm3',
      section: 'mental',
      variants: [
        {
          prompt: '巧算：125 × 24 = ？',
          answer: 3000,
          answerText: '3000',
          weakTag: '乘法结合律拆数巧算',
          relatedSyncLevelId: 'pep-g4d-u3-2',
          explanation: '把 24 拆成 8 × 3：125 × 8 × 3 = 1000 × 3 = 3000。'
        },
        {
          prompt: '巧算：25 × 36 = ？',
          answer: 900,
          answerText: '900',
          weakTag: '乘法结合律拆数巧算',
          relatedSyncLevelId: 'pep-g4d-u3-2',
          explanation: '把 36 拆成 4 × 9：25 × 4 × 9 = 100 × 9 = 900。'
        }
      ]
    },
    {
      slotKey: 'm4',
      section: 'mental',
      variants: [
        {
          prompt: '巧算：99 × 45 + 45 = ？',
          answer: 4500,
          answerText: '4500',
          weakTag: '乘法分配律',
          relatedSyncLevelId: 'pep-g4d-u3-3',
          explanation: '乘法分配律添 1 法：45 × (99 + 1) = 45 × 100 = 4500。'
        },
        {
          prompt: '巧算：68 × 73 + 68 × 27 = ？',
          answer: 6800,
          answerText: '6800',
          weakTag: '乘法分配律',
          relatedSyncLevelId: 'pep-g4d-u3-3',
          explanation: '逆用乘法分配律：68 × (73 + 27) = 68 × 100 = 6800。'
        }
      ]
    },
    {
      slotKey: 'c1',
      section: 'concept',
      variants: [
        {
          prompt: '把 486500 用“四舍五入”法省略万位后面的尾数，约是多少万？',
          answer: 49,
          answerText: '49',
          unit: '万',
          weakTag: '大数改写与近似数',
          relatedSyncLevelId: 'pep-g4u-u1-2',
          explanation: '千位上是 6（≥ 5），向万位进 1，48 + 1 = 49，所以约是 49 万。'
        },
        {
          prompt: '把 734900 用“四舍五入”法省略万位后面的尾数，约是多少万？',
          answer: 73,
          answerText: '73',
          unit: '万',
          weakTag: '大数改写与近似数',
          relatedSyncLevelId: 'pep-g4u-u1-2',
          explanation: '千位上是 4（< 5），直接舍去，所以约是 73 万。'
        }
      ]
    },
    {
      slotKey: 'c2',
      section: 'concept',
      variants: [
        {
          prompt: '单位换算：6 公顷 = （  ）平方米。',
          answer: 60000,
          answerText: '60000',
          unit: '平方米',
          weakTag: '公顷与平方千米换算',
          relatedSyncLevelId: 'pep-g4u-u2-1',
          explanation: '1 公顷 = 10000 平方米，所以 6 公顷 = 60000 平方米。'
        },
        {
          prompt: '单位换算：3 平方千米 = （  ）公顷。',
          answer: 300,
          answerText: '300',
          unit: '公顷',
          weakTag: '公顷与平方千米换算',
          relatedSyncLevelId: 'pep-g4u-u2-1',
          explanation: '1 平方千米 = 100 公顷，所以 3 平方千米 = 300 公顷。'
        }
      ]
    },
    {
      slotKey: 'c3',
      section: 'concept',
      variants: [
        {
          prompt: '一个平角分成 ∠1 和 ∠2，已知 ∠1 = 65°，那么 ∠2 是多少度？',
          answer: 115,
          answerText: '115',
          unit: '°',
          weakTag: '角的度量与平角关系',
          relatedSyncLevelId: 'pep-g4u-u3-1',
          explanation: '平角等于 180°，所以 ∠2 = 180° - 65° = 115°。'
        },
        {
          prompt: '钟面上 4 时整，时针与分针形成的较小夹角是多少度？',
          answer: 120,
          answerText: '120',
          unit: '°',
          weakTag: '角的度量与平角关系',
          relatedSyncLevelId: 'pep-g4u-u3-2',
          explanation: '钟面每大格是 30°，4 时整相差 4 大格，30° × 4 = 120°。'
        }
      ]
    },
    {
      slotKey: 'c4',
      section: 'concept',
      variants: [
        {
          prompt: '把 0.38 的小数点向右移动两位，得到的新数是多少？',
          answer: 38,
          answerText: '38',
          weakTag: '小数点移动规律',
          relatedSyncLevelId: 'pep-g4d-u4-1',
          explanation: '小数点向右移动两位相当于扩大到原来的 100 倍，0.38 × 100 = 38。'
        },
        {
          prompt: '把 42.5 缩小到原来的 1/10（小数点向左移动一位），结果是多少？',
          answer: 4.25,
          answerText: '4.25',
          weakTag: '小数点移动规律',
          relatedSyncLevelId: 'pep-g4d-u4-1',
          explanation: '小数点向左移动一位即除以 10，42.5 ÷ 10 = 4.25。'
        }
      ]
    },
    {
      slotKey: 'a1',
      section: 'application',
      variants: [
        {
          prompt: '书店绘本每本 24 元，推出“买三送一”活动。一次付 3 本的钱拿到 4 本，平均每本实付多少元？',
          answer: 18,
          answerText: '18',
          unit: '元',
          weakTag: '促销单价模型',
          relatedSyncLevelId: 'pep-g4u-u4-2',
          explanation: '实付总价 = 24 × 3 = 72 元，拿到 4 本，平均每本 72 ÷ 4 = 18 元。'
        },
        {
          prompt: '商店牛奶每箱 48 元，推出“买三送一”活动。妈妈拿回 4 箱，平均每箱比原价便宜了多少元？',
          answer: 12,
          answerText: '12',
          unit: '元',
          weakTag: '促销单价模型',
          relatedSyncLevelId: 'pep-g4u-u4-2',
          explanation: '4 箱实付 48 × 3 = 144 元，每箱实付 144 ÷ 4 = 36 元，便宜 48 - 36 = 12 元。'
        }
      ]
    },
    {
      slotKey: 'a2',
      section: 'application',
      variants: [
        {
          prompt: '34 名同学去划船，大船限乘 6 人租金 30 元，小船限乘 4 人租金 24 元。最省钱方案一共需要租金多少元？',
          answer: 174,
          answerText: '174',
          unit: '元',
          weakTag: '租船最省钱优化',
          relatedSyncLevelId: 'pep-g4d-u1-3',
          explanation: '大船人均 5 元更便宜；34 = 6 × 5 + 4，租 5 条大船和 1 条小船正好坐满，租金 5 × 30 + 24 = 174 元。'
        },
        {
          prompt: '28 名同学去划船，大船限乘 6 人租金 30 元，小船限乘 4 人租金 24 元。最省钱方案一共需要租金多少元？',
          answer: 144,
          answerText: '144',
          unit: '元',
          weakTag: '租船最省钱优化',
          relatedSyncLevelId: 'pep-g4d-u1-3',
          explanation: '大船人均 5 元更划算；28 = 6 × 4 + 4，租 4 条大船和 1 条小船无空座，租金 4 × 30 + 24 = 144 元。'
        }
      ]
    }
  ],

  // ==================== 四年级 · 期末模拟 ====================
  '4-final': [
    {
      slotKey: 'm1',
      section: 'mental',
      variants: [
        {
          prompt: '计算：12.6 + 3.45 = ？',
          answer: 16.05,
          answerText: '16.05',
          weakTag: '小数加减数位对齐',
          relatedSyncLevelId: 'pep-g4d-u6-1',
          explanation: '小数点对齐，12.60 + 3.45 = 16.05。'
        },
        {
          prompt: '计算：15 - 6.25 = ？',
          answer: 8.75,
          answerText: '8.75',
          weakTag: '小数加减数位对齐',
          relatedSyncLevelId: 'pep-g4d-u6-1',
          explanation: '把 15 写成 15.00，15.00 - 6.25 = 8.75。'
        }
      ]
    },
    {
      slotKey: 'm2',
      section: 'mental',
      variants: [
        {
          prompt: '巧算：4.78 + 3.6 + 5.22 = ？',
          answer: 13.6,
          answerText: '13.6',
          weakTag: '小数凑整巧算',
          relatedSyncLevelId: 'pep-g4d-u6-2',
          explanation: '先凑整：(4.78 + 5.22) + 3.6 = 10 + 3.6 = 13.6。'
        },
        {
          prompt: '巧算：18.5 - 3.74 - 6.26 = ？',
          answer: 8.5,
          answerText: '8.5',
          weakTag: '小数凑整巧算',
          relatedSyncLevelId: 'pep-g4d-u6-2',
          explanation: '利用连减性质：18.5 - (3.74 + 6.26) = 18.5 - 10 = 8.5。'
        }
      ]
    },
    {
      slotKey: 'm3',
      section: 'mental',
      variants: [
        {
          prompt: '巧算：125 × 32 × 25 = ？',
          answer: 100000,
          answerText: '100000',
          weakTag: '乘法结合律拆数巧算',
          relatedSyncLevelId: 'pep-g4d-u3-2',
          explanation: '把 32 拆成 8 × 4：(125 × 8) × (4 × 25) = 1000 × 100 = 100000。'
        },
        {
          prompt: '巧算：25 × 44 = ？',
          answer: 1100,
          answerText: '1100',
          weakTag: '乘法结合律拆数巧算',
          relatedSyncLevelId: 'pep-g4d-u3-2',
          explanation: '把 44 拆成 4 × 11：25 × 4 × 11 = 100 × 11 = 1100。'
        }
      ]
    },
    {
      slotKey: 'm4',
      section: 'mental',
      variants: [
        {
          prompt: '巧算：102 × 35 = ？',
          answer: 3570,
          answerText: '3570',
          weakTag: '乘法分配律',
          relatedSyncLevelId: 'pep-g4d-u3-3',
          explanation: '(100 + 2) × 35 = 3500 + 70 = 3570。'
        },
        {
          prompt: '巧算：87 × 101 - 87 = ？',
          answer: 8700,
          answerText: '8700',
          weakTag: '乘法分配律',
          relatedSyncLevelId: 'pep-g4d-u3-3',
          explanation: '87 × (101 - 1) = 87 × 100 = 8700。'
        }
      ]
    },
    {
      slotKey: 'c1',
      section: 'concept',
      variants: [
        {
          prompt: '单位换算：3 千克 50 克 = （  ）千克。',
          answer: 3.05,
          answerText: '3.05',
          unit: '千克',
          weakTag: '小数复名数换算',
          relatedSyncLevelId: 'pep-g4d-u4-2',
          explanation: '50 克 = 50 ÷ 1000 = 0.05 千克，合起来是 3.05 千克（注意十分位补 0）。'
        },
        {
          prompt: '单位换算：2 米 8 厘米 = （  ）米。',
          answer: 2.08,
          answerText: '2.08',
          unit: '米',
          weakTag: '小数复名数换算',
          relatedSyncLevelId: 'pep-g4d-u4-2',
          explanation: '8 厘米 = 8 ÷ 100 = 0.08 米，所以 2 米 8 厘米 = 2.08 米。'
        }
      ]
    },
    {
      slotKey: 'c2',
      section: 'concept',
      variants: [
        {
          prompt: '一个两位小数四舍五入保留一位小数后约是 4.6，这个两位小数最大是多少？',
          answer: 4.64,
          answerText: '4.64',
          weakTag: '小数近似数反推',
          relatedSyncLevelId: 'pep-g4d-u4-3',
          explanation: '要使原数最大，用“四舍”法，百分位最大填 4，所以最大是 4.64。'
        },
        {
          prompt: '一个两位小数四舍五入保留一位小数后约是 3.5，这个两位小数最小是多少？',
          answer: 3.45,
          answerText: '3.45',
          weakTag: '小数近似数反推',
          relatedSyncLevelId: 'pep-g4d-u4-3',
          explanation: '要使原数最小，用“五入”法，十分位为 4、百分位最小填 5，所以最小是 3.45。'
        }
      ]
    },
    {
      slotKey: 'c3',
      section: 'concept',
      variants: [
        {
          prompt: '一个等腰三角形的顶角是 80°，它的一个底角是多少度？',
          answer: 50,
          answerText: '50',
          unit: '°',
          weakTag: '三角形内角和',
          relatedSyncLevelId: 'pep-g4d-u5-2',
          explanation: '三角形内角和 180°，两个底角相等：(180° - 80°) ÷ 2 = 50°。'
        },
        {
          prompt: '一个直角三角形的一个锐角是 37°，另一个锐角是多少度？',
          answer: 53,
          answerText: '53',
          unit: '°',
          weakTag: '三角形内角和',
          relatedSyncLevelId: 'pep-g4d-u5-2',
          explanation: '直角三角形两个锐角之和为 90°，90° - 37° = 53°。'
        }
      ]
    },
    {
      slotKey: 'c4',
      section: 'concept',
      variants: [
        {
          prompt: '一个五边形的内角和是多少度？',
          answer: 540,
          answerText: '540',
          unit: '°',
          weakTag: '多边形内角和',
          relatedSyncLevelId: 'pep-g4d-u5-3',
          explanation: 'n 边形内角和 = (n - 2) × 180°，五边形 = (5 - 2) × 180° = 540°。'
        },
        {
          prompt: '一个六边形的内角和是多少度？',
          answer: 720,
          answerText: '720',
          unit: '°',
          weakTag: '多边形内角和',
          relatedSyncLevelId: 'pep-g4d-u5-3',
          explanation: '六边形可分成 4 个三角形，4 × 180° = 720°。'
        }
      ]
    },
    {
      slotKey: 'a1',
      section: 'application',
      variants: [
        {
          prompt: '小羊驼语文、数学、英语三科的平均分是 94 分，其中语文 91 分、英语 93 分，数学得了多少分？',
          answer: 98,
          answerText: '98',
          unit: '分',
          weakTag: '平均数反推',
          relatedSyncLevelId: 'pep-g4d-u8-2',
          explanation: '三科总分 = 94 × 3 = 282 分，数学 = 282 - 91 - 93 = 98 分。'
        },
        {
          prompt: '4 名同学踢毽子平均每人踢 35 个，前 3 人分别踢了 32、36、34 个，第 4 名同学踢了多少个？',
          answer: 38,
          answerText: '38',
          unit: '个',
          weakTag: '平均数反推',
          relatedSyncLevelId: 'pep-g4d-u8-2',
          explanation: '总数 = 35 × 4 = 140 个，第 4 人 = 140 - (32 + 36 + 34) = 38 个。'
        }
      ]
    },
    {
      slotKey: 'a2',
      section: 'application',
      variants: [
        {
          prompt: '停车场停了小轿车（4 个轮子）和两轮电动车共 15 辆，数出车轮共 46 个。小轿车有多少辆？',
          answer: 8,
          answerText: '8',
          unit: '辆',
          weakTag: '鸡兔同笼假设法',
          relatedSyncLevelId: 'pep-g4d-u9-1',
          explanation: '假设全是两轮车共 30 个轮子，少 46 - 30 = 16 个；小轿车 = 16 ÷ (4 - 2) = 8 辆。'
        },
        {
          prompt: '笼子里有鸡和兔共 12 只，数一数一共有 34 只脚。兔子有多少只？',
          answer: 5,
          answerText: '5',
          unit: '只',
          weakTag: '鸡兔同笼假设法',
          relatedSyncLevelId: 'pep-g4d-u9-1',
          explanation: '假设全是鸡有 24 只脚，少 34 - 24 = 10 只；兔子 = 10 ÷ (4 - 2) = 5 只。'
        }
      ]
    }
  ],

  // ==================== 五年级 · 期中模拟 ====================
  '5-midterm': [
    {
      slotKey: 'm1',
      section: 'mental',
      variants: [
        {
          prompt: '巧算：0.25 × 4.8 = ？',
          answer: 1.2,
          answerText: '1.2',
          weakTag: '小数乘法巧算',
          relatedSyncLevelId: 'pep-g5u-u1-1',
          explanation: '把 4.8 拆成 4 × 1.2：0.25 × 4 × 1.2 = 1 × 1.2 = 1.2。'
        },
        {
          prompt: '巧算：1.25 × 3.2 = ？',
          answer: 4,
          answerText: '4',
          weakTag: '小数乘法巧算',
          relatedSyncLevelId: 'pep-g5u-u1-1',
          explanation: '把 3.2 拆成 8 × 0.4：1.25 × 8 × 0.4 = 10 × 0.4 = 4。'
        }
      ]
    },
    {
      slotKey: 'm2',
      section: 'mental',
      variants: [
        {
          prompt: '巧算：3.6 × 7.5 + 3.6 × 2.5 = ？',
          answer: 36,
          answerText: '36',
          weakTag: '小数乘法分配律',
          relatedSyncLevelId: 'pep-g5u-u1-1',
          explanation: '逆用分配律：3.6 × (7.5 + 2.5) = 3.6 × 10 = 36。'
        },
        {
          prompt: '巧算：4.8 × 9.9 + 0.48 = ？',
          answer: 48,
          answerText: '48',
          weakTag: '小数乘法分配律',
          relatedSyncLevelId: 'pep-g5u-u1-1',
          explanation: '0.48 = 4.8 × 0.1，原式 = 4.8 × (9.9 + 0.1) = 4.8 × 10 = 48。'
        }
      ]
    },
    {
      slotKey: 'm3',
      section: 'mental',
      variants: [
        {
          prompt: '计算：7.2 ÷ 0.18 = ？',
          answer: 40,
          answerText: '40',
          weakTag: '小数除法商不变转化',
          relatedSyncLevelId: 'pep-g5u-u1-2',
          explanation: '被除数和除数同时乘 100，变成 720 ÷ 18 = 40。'
        },
        {
          prompt: '计算：10.5 ÷ 0.35 = ？',
          answer: 30,
          answerText: '30',
          weakTag: '小数除法商不变转化',
          relatedSyncLevelId: 'pep-g5u-u1-2',
          explanation: '被除数和除数同时乘 100，变成 1050 ÷ 35 = 30。'
        }
      ]
    },
    {
      slotKey: 'm4',
      section: 'mental',
      variants: [
        {
          prompt: '解方程：4x - 6 = 22，求 x = ？',
          answer: 7,
          answerText: '7',
          weakTag: '解简易方程',
          relatedSyncLevelId: 'pep-g5u-u2-1',
          explanation: '两边同时加 6 得 4x = 28，再除以 4 得 x = 7。'
        },
        {
          prompt: '解方程：3(x + 5) = 39，求 x = ？',
          answer: 8,
          answerText: '8',
          weakTag: '解简易方程',
          relatedSyncLevelId: 'pep-g5u-u2-1',
          explanation: '两边同时除以 3 得 x + 5 = 13，解得 x = 8。'
        }
      ]
    },
    {
      slotKey: 'c1',
      section: 'concept',
      variants: [
        {
          prompt: '有 26 千克菜籽油，每个油桶最多装 4.5 千克，至少需要准备多少个油桶？',
          answer: 6,
          answerText: '6',
          unit: '个',
          weakTag: '进一法与去尾法',
          relatedSyncLevelId: 'pep-g5u-u1-2',
          explanation: '26 ÷ 4.5 ≈ 5.78，装油要用“进一法”，至少需要 6 个油桶。'
        },
        {
          prompt: '做一套演出服需要布料 2.4 米，现有 18 米布料，最多可以做多少套完整的演出服？',
          answer: 7,
          answerText: '7',
          unit: '套',
          weakTag: '进一法与去尾法',
          relatedSyncLevelId: 'pep-g5u-u1-2',
          explanation: '18 ÷ 2.4 = 7.5，做衣服要用“去尾法”，最多做 7 套。'
        }
      ]
    },
    {
      slotKey: 'c2',
      section: 'concept',
      variants: [
        {
          prompt: '解方程：2.5x + 1.5x = 24，x = ？',
          answer: 6,
          answerText: '6',
          weakTag: '合并同类项解方程',
          relatedSyncLevelId: 'pep-g5u-u2-1',
          explanation: '合并得 4x = 24，所以 x = 6。'
        },
        {
          prompt: '解方程：5x - 2x = 19.5，x = ？',
          answer: 6.5,
          answerText: '6.5',
          weakTag: '合并同类项解方程',
          relatedSyncLevelId: 'pep-g5u-u2-1',
          explanation: '合并得 3x = 19.5，所以 x = 19.5 ÷ 3 = 6.5。'
        }
      ]
    },
    {
      slotKey: 'c3',
      section: 'concept',
      variants: [
        {
          prompt: '哥哥和弟弟共有邮票 85 张，哥哥的张数是弟弟的 4 倍，弟弟有多少张邮票？',
          answer: 17,
          answerText: '17',
          unit: '张',
          weakTag: '和倍差倍方程建模',
          relatedSyncLevelId: 'pep-g5u-u2-2',
          explanation: '设弟弟有 x 张，x + 4x = 85，5x = 85，解得 x = 17 张。'
        },
        {
          prompt: '故事书比科技书多 42 本，故事书本数是科技书的 3 倍，科技书有多少本？',
          answer: 21,
          answerText: '21',
          unit: '本',
          weakTag: '和倍差倍方程建模',
          relatedSyncLevelId: 'pep-g5u-u2-2',
          explanation: '设科技书 x 本，3x - x = 42，2x = 42，解得 x = 21 本。'
        }
      ]
    },
    {
      slotKey: 'c4',
      section: 'concept',
      variants: [
        {
          prompt: '一个三角形的面积是 36 平方厘米，高是 9 厘米，它的底是多少厘米？',
          answer: 8,
          answerText: '8',
          unit: '厘米',
          weakTag: '多边形面积反求边高',
          relatedSyncLevelId: 'pep-g5u-u3-1',
          explanation: '三角形底 = 面积 × 2 ÷ 高 = 36 × 2 ÷ 9 = 8 厘米。'
        },
        {
          prompt: '一个平行四边形的底是 12.5 分米，高是 4 分米，它的面积是多少平方分米？',
          answer: 50,
          answerText: '50',
          unit: '平方分米',
          weakTag: '多边形面积反求边高',
          relatedSyncLevelId: 'pep-g5u-u3-1',
          explanation: '平行四边形面积 = 底 × 高 = 12.5 × 4 = 50 平方分米。'
        }
      ]
    },
    {
      slotKey: 'a1',
      section: 'application',
      variants: [
        {
          prompt: '出租车 3 千米以内起步价 10 元，超过 3 千米每千米收 2.5 元。小羊驼坐了 7 千米，应付车费多少元？',
          answer: 20,
          answerText: '20',
          unit: '元',
          weakTag: '分段计费应用',
          relatedSyncLevelId: 'pep-g5u-u1-3',
          explanation: '超出 7 - 3 = 4 千米，超程费 4 × 2.5 = 10 元，合计 10 + 10 = 20 元。'
        },
        {
          prompt: '停车场 2 小时以内收费 6 元，超过 2 小时后每小时加收 3.5 元。爸爸停车 6 小时，共需缴多少元？',
          answer: 20,
          answerText: '20',
          unit: '元',
          weakTag: '分段计费应用',
          relatedSyncLevelId: 'pep-g5u-u1-3',
          explanation: '超出 6 - 2 = 4 小时，加收 4 × 3.5 = 14 元，合计 6 + 14 = 20 元。'
        }
      ]
    },
    {
      slotKey: 'a2',
      section: 'application',
      variants: [
        {
          prompt: '甲、乙两车同时从相距 540 千米的两地相向开出，甲每小时行 65 千米，乙每小时行 55 千米，几小时后相遇？',
          answer: 4.5,
          answerText: '4.5',
          unit: '小时',
          weakTag: '相遇问题建模',
          relatedSyncLevelId: 'pep-g5u-u2-3',
          explanation: '速度和 = 65 + 55 = 120 千米/时，相遇时间 = 540 ÷ 120 = 4.5 小时。'
        },
        {
          prompt: '甲、乙两车从相距 420 千米的两地同时相向开出，3.5 小时相遇。甲每小时行 64 千米，乙每小时行多少千米？',
          answer: 56,
          answerText: '56',
          unit: '千米/时',
          weakTag: '相遇问题建模',
          relatedSyncLevelId: 'pep-g5u-u2-3',
          explanation: '速度和 = 420 ÷ 3.5 = 120 千米/时，乙速 = 120 - 64 = 56 千米/时。'
        }
      ]
    }
  ],

  // ==================== 五年级 · 期末模拟 ====================
  '5-final': [
    {
      slotKey: 'm1',
      section: 'mental',
      variants: [
        {
          prompt: '巧算：0.125 × 7.4 × 8 = ？',
          answer: 7.4,
          answerText: '7.4',
          weakTag: '小数乘除巧算',
          relatedSyncLevelId: 'pep-g5u-u1-1',
          explanation: '先算 0.125 × 8 = 1，再乘 7.4 得 7.4。'
        },
        {
          prompt: '巧算：6.4 ÷ 0.25 ÷ 4 = ？',
          answer: 6.4,
          answerText: '6.4',
          weakTag: '小数乘除巧算',
          relatedSyncLevelId: 'pep-g5u-u1-1',
          explanation: '利用连除性质：6.4 ÷ (0.25 × 4) = 6.4 ÷ 1 = 6.4。'
        }
      ]
    },
    {
      slotKey: 'm2',
      section: 'mental',
      variants: [
        {
          prompt: '解方程：6x - 14 = 34，x = ？',
          answer: 8,
          answerText: '8',
          weakTag: '解简易方程',
          relatedSyncLevelId: 'pep-g5u-u2-1',
          explanation: '6x = 34 + 14 = 48，x = 8。'
        },
        {
          prompt: '解方程：2(x - 3.5) = 11，x = ？',
          answer: 9,
          answerText: '9',
          weakTag: '解简易方程',
          relatedSyncLevelId: 'pep-g5u-u2-1',
          explanation: '两边除以 2 得 x - 3.5 = 5.5，解得 x = 9。'
        }
      ]
    },
    {
      slotKey: 'm3',
      section: 'mental',
      variants: [
        {
          prompt: '同时是 2、3、5 的倍数的最小两位数是多少？',
          answer: 30,
          answerText: '30',
          weakTag: '2/3/5倍数特征',
          relatedSyncLevelId: 'pep-g5d-u1-1',
          explanation: '2、3、5 的最小公倍数是 2 × 3 × 5 = 30。'
        },
        {
          prompt: '同时是 2、3、5 的倍数的最小三位数是多少？',
          answer: 120,
          answerText: '120',
          weakTag: '2/3/5倍数特征',
          relatedSyncLevelId: 'pep-g5d-u1-1',
          explanation: '30 的倍数中最小的三位数是 30 × 4 = 120。'
        }
      ]
    },
    {
      slotKey: 'm4',
      section: 'mental',
      variants: [
        {
          prompt: '一个正方体棱长是 5 厘米，它的棱长总和是多少厘米？',
          answer: 60,
          answerText: '60',
          unit: '厘米',
          weakTag: '长方体正方体棱长与表面积',
          relatedSyncLevelId: 'pep-g5d-u2-1',
          explanation: '正方体有 12 条等长棱，5 × 12 = 60 厘米。'
        },
        {
          prompt: '一个正方体棱长是 4 分米，它的表面积是多少平方分米？',
          answer: 96,
          answerText: '96',
          unit: '平方分米',
          weakTag: '长方体正方体棱长与表面积',
          relatedSyncLevelId: 'pep-g5d-u2-1',
          explanation: '正方体表面积 = 棱长 × 棱长 × 6 = 4 × 4 × 6 = 96 平方分米。'
        }
      ]
    },
    {
      slotKey: 'c1',
      section: 'concept',
      variants: [
        {
          prompt: '一个梯形上底 6 厘米、下底 10 厘米、高 7 厘米，面积是多少平方厘米？',
          answer: 56,
          answerText: '56',
          unit: '平方厘米',
          weakTag: '梯形与组合面积',
          relatedSyncLevelId: 'pep-g5u-u3-2',
          explanation: '梯形面积 = (6 + 10) × 7 ÷ 2 = 16 × 7 ÷ 2 = 56 平方厘米。'
        },
        {
          prompt: '用 36 米篱笆靠墙围成一个直角梯形菜地（靠墙边为斜腰），靠墙边不围，梯形高 10 米，菜地面积是多少平方米？',
          answer: 130,
          answerText: '130',
          unit: '平方米',
          weakTag: '梯形与组合面积',
          relatedSyncLevelId: 'pep-g5u-u3-2',
          explanation: '上底 + 下底 = 36 - 10 = 26 米，面积 = 26 × 10 ÷ 2 = 130 平方米。'
        }
      ]
    },
    {
      slotKey: 'c2',
      section: 'concept',
      variants: [
        {
          prompt: '24 和 36 的最大公因数是多少？',
          answer: 12,
          answerText: '12',
          weakTag: '最大公因数',
          relatedSyncLevelId: 'pep-g5d-u1-2',
          explanation: '24 = 12 × 2，36 = 12 × 3，所以最大公因数是 12。'
        },
        {
          prompt: '把长 30 厘米、宽 18 厘米的卡纸裁成同样大的正方形且无剩余，正方形边长最大是多少厘米？',
          answer: 6,
          answerText: '6',
          unit: '厘米',
          weakTag: '最大公因数',
          relatedSyncLevelId: 'pep-g5d-u1-2',
          explanation: '求 30 和 18 的最大公因数：gcd(30, 18) = 6 厘米。'
        }
      ]
    },
    {
      slotKey: 'c3',
      section: 'concept',
      variants: [
        {
          prompt: '12 和 18 的最小公倍数是多少？',
          answer: 36,
          answerText: '36',
          weakTag: '最小公倍数',
          relatedSyncLevelId: 'pep-g5d-u1-3',
          explanation: '12 = 6 × 2，18 = 6 × 3，最小公倍数 = 6 × 2 × 3 = 36。'
        },
        {
          prompt: '1 路车每 8 分钟发一班，2 路车每 12 分钟发一班。同时发车后，至少再过多少分钟再次同时发车？',
          answer: 24,
          answerText: '24',
          unit: '分钟',
          weakTag: '最小公倍数',
          relatedSyncLevelId: 'pep-g5d-u1-3',
          explanation: '求 8 和 12 的最小公倍数：lcm(8, 12) = 24 分钟。'
        }
      ]
    },
    {
      slotKey: 'c4',
      section: 'concept',
      variants: [
        {
          prompt: '做一个无盖长方体鱼缸，长 6 分米、宽 4 分米、高 5 分米，至少需要玻璃多少平方分米？',
          answer: 124,
          answerText: '124',
          unit: '平方分米',
          weakTag: '无盖长方体表面积',
          relatedSyncLevelId: 'pep-g5d-u2-1',
          explanation: '底面 6×4 = 24，前后 2×6×5 = 60，左右 2×4×5 = 40，共 24 + 60 + 40 = 124 平方分米。'
        },
        {
          prompt: '一个长方体木箱长 8 分米、宽 5 分米、高 4 分米，它的体积是多少立方分米？',
          answer: 160,
          answerText: '160',
          unit: '立方分米',
          weakTag: '长方体表面积与体积',
          relatedSyncLevelId: 'pep-g5d-u2-1',
          explanation: '长方体体积 = 长 × 宽 × 高 = 8 × 5 × 4 = 160 立方分米。'
        }
      ]
    },
    {
      slotKey: 'a1',
      section: 'application',
      variants: [
        {
          prompt: '一条长 120 米的校道两侧都要栽银杏树（两端都栽），每隔 10 米栽一棵，一共要栽多少棵树？',
          answer: 26,
          answerText: '26',
          unit: '棵',
          weakTag: '植树问题模型',
          relatedSyncLevelId: 'pep-g5u-u4-1',
          explanation: '一侧间隔数 120 ÷ 10 = 12，两端都栽为 13 棵，两侧共 13 × 2 = 26 棵。'
        },
        {
          prompt: '圆形湖畔一周长 300 米，每隔 15 米安装一盏路灯，一共需要安装多少盏路灯？',
          answer: 20,
          answerText: '20',
          unit: '盏',
          weakTag: '植树问题模型',
          relatedSyncLevelId: 'pep-g5u-u4-3',
          explanation: '封闭环形植树棵数等于间隔数：300 ÷ 15 = 20 盏。'
        }
      ]
    },
    {
      slotKey: 'a2',
      section: 'application',
      variants: [
        {
          prompt: '一个长 20 厘米、宽 15 厘米的长方体水箱中放入一块鹅卵石完全浸没，水面上升 2.5 厘米，鹅卵石体积是多少立方厘米？',
          answer: 750,
          answerText: '750',
          unit: '立方厘米',
          weakTag: '排水法求体积',
          relatedSyncLevelId: 'pep-g5d-u2-3',
          explanation: '上升水柱体积 = 20 × 15 × 2.5 = 750 立方厘米。'
        },
        {
          prompt: '一个棱长 10 厘米的正方体水箱放入铁块完全浸没后，水面上升 3.2 厘米，铁块体积是多少立方厘米？',
          answer: 320,
          answerText: '320',
          unit: '立方厘米',
          weakTag: '排水法求体积',
          relatedSyncLevelId: 'pep-g5d-u2-3',
          explanation: '上升水柱体积 = 10 × 10 × 3.2 = 320 立方厘米。'
        }
      ]
    }
  ],

  // ==================== 六年级 · 期中模拟 ====================
  '6-midterm': [
    {
      slotKey: 'm1',
      section: 'mental',
      variants: [
        {
          prompt: '计算：36 × 5/9 = ？',
          answer: 20,
          answerText: '20',
          weakTag: '分数乘法运算',
          relatedSyncLevelId: 'pep-g6u-u1-1',
          explanation: '先约分 36 ÷ 9 = 4，再算 4 × 5 = 20。'
        },
        {
          prompt: '计算：48 × (1 + 1/4) = ？',
          answer: 60,
          answerText: '60',
          weakTag: '分数乘法运算',
          relatedSyncLevelId: 'pep-g6u-u1-1',
          explanation: '48 + 48 × 1/4 = 48 + 12 = 60。'
        }
      ]
    },
    {
      slotKey: 'm2',
      section: 'mental',
      variants: [
        {
          prompt: '计算：24 ÷ 3/4 = ？',
          answer: 32,
          answerText: '32',
          weakTag: '分数除法运算',
          relatedSyncLevelId: 'pep-g6u-u1-2',
          explanation: '除以分数等于乘它的倒数：24 × 4/3 = 32。'
        },
        {
          prompt: '计算：35 ÷ 5/7 = ？',
          answer: 49,
          answerText: '49',
          weakTag: '分数除法运算',
          relatedSyncLevelId: 'pep-g6u-u1-2',
          explanation: '35 × 7/5 = 7 × 7 = 49。'
        }
      ]
    },
    {
      slotKey: 'm3',
      section: 'mental',
      variants: [
        {
          prompt: '求比值：0.75 : 0.25 = ？',
          answer: 3,
          answerText: '3',
          weakTag: '比与比值化简',
          relatedSyncLevelId: 'pep-g6u-u2-1',
          explanation: '0.75 ÷ 0.25 = 75 ÷ 25 = 3。'
        },
        {
          prompt: '甲数是乙数的 3/5，已知乙数是 45，甲数是多少？',
          answer: 27,
          answerText: '27',
          weakTag: '比与比值化简',
          relatedSyncLevelId: 'pep-g6u-u2-1',
          explanation: '45 × 3/5 = 27。'
        }
      ]
    },
    {
      slotKey: 'm4',
      section: 'mental',
      variants: [
        {
          prompt: '一个圆的直径是 10 厘米（π 取 3.14），它的周长是多少厘米？',
          answer: 31.4,
          answerText: '31.4',
          unit: '厘米',
          weakTag: '圆的周长与面积',
          relatedSyncLevelId: 'pep-g6u-u3-1',
          explanation: '圆周长 C = πd = 3.14 × 10 = 31.4 厘米。'
        },
        {
          prompt: '一个圆的半径是 5 分米（π 取 3.14），它的面积是多少平方分米？',
          answer: 78.5,
          answerText: '78.5',
          unit: '平方分米',
          weakTag: '圆的周长与面积',
          relatedSyncLevelId: 'pep-g6u-u3-1',
          explanation: '圆面积 S = πr² = 3.14 × 25 = 78.5 平方分米。'
        }
      ]
    },
    {
      slotKey: 'c1',
      section: 'concept',
      variants: [
        {
          prompt: '一根电线用去它的 3/5 后，还剩下 24 米，这根电线原来长多少米？',
          answer: 60,
          answerText: '60',
          unit: '米',
          weakTag: '量率对应求单位1',
          relatedSyncLevelId: 'pep-g6u-u1-2',
          explanation: '剩下分率为 1 - 3/5 = 2/5，原长 = 24 ÷ (2/5) = 60 米。'
        },
        {
          prompt: '图书馆科技书有 42 本，比故事书少 1/4，故事书有多少本？',
          answer: 56,
          answerText: '56',
          unit: '本',
          weakTag: '量率对应求单位1',
          relatedSyncLevelId: 'pep-g6u-u1-2',
          explanation: '科技书是故事书的 3/4，故事书 = 42 ÷ (3/4) = 56 本。'
        }
      ]
    },
    {
      slotKey: 'c2',
      section: 'concept',
      variants: [
        {
          prompt: '一个长方形周长是 48 厘米，长与宽的比是 5 : 3，这个长方形的长是多少厘米？',
          answer: 15,
          answerText: '15',
          unit: '厘米',
          weakTag: '按比分配',
          relatedSyncLevelId: 'pep-g6u-u2-1',
          explanation: '长 + 宽 = 48 ÷ 2 = 24 厘米，长 = 24 × 5/(5+3) = 15 厘米。'
        },
        {
          prompt: '一个三角形三个内角的度数比是 1 : 2 : 3，其中最大的角是多少度？',
          answer: 90,
          answerText: '90',
          unit: '°',
          weakTag: '按比分配',
          relatedSyncLevelId: 'pep-g6u-u2-1',
          explanation: '最大角占 3/(1+2+3) = 1/2，180° × 1/2 = 90°。'
        }
      ]
    },
    {
      slotKey: 'c3',
      section: 'concept',
      variants: [
        {
          prompt: '一个半圆形花坛的直径是 10 米（π 取 3.14），它的周长是多少米？',
          answer: 25.7,
          answerText: '25.7',
          unit: '米',
          weakTag: '半圆周长陷阱',
          relatedSyncLevelId: 'pep-g6u-u3-1',
          explanation: '半圆周长 = 圆周长一半 + 直径 = 3.14 × 10 ÷ 2 + 10 = 15.7 + 10 = 25.7 米。'
        },
        {
          prompt: '一个半圆形纸片的半径是 4 厘米（π 取 3.14），它的周长是多少厘米？',
          answer: 20.56,
          answerText: '20.56',
          unit: '厘米',
          weakTag: '半圆周长陷阱',
          relatedSyncLevelId: 'pep-g6u-u3-1',
          explanation: '半圆弧长 = 3.14 × 4 = 12.56 厘米，加直径 8 厘米得 20.56 厘米。'
        }
      ]
    },
    {
      slotKey: 'c4',
      section: 'concept',
      variants: [
        {
          prompt: '一个圆环的外圆半径是 5 厘米，内圆半径是 3 厘米（π 取 3.14），圆环的面积是多少平方厘米？',
          answer: 50.24,
          answerText: '50.24',
          unit: '平方厘米',
          weakTag: '环形面积计算',
          relatedSyncLevelId: 'pep-g6u-u3-2',
          explanation: 'S = 3.14 × (5² - 3²) = 3.14 × 16 = 50.24 平方厘米。'
        },
        {
          prompt: '圆形喷泉半径 4 米，外面铺一圈宽 1 米的小路（π 取 3.14），小路面积是多少平方米？',
          answer: 28.26,
          answerText: '28.26',
          unit: '平方米',
          weakTag: '环形面积计算',
          relatedSyncLevelId: 'pep-g6u-u3-2',
          explanation: '外圆半径 5 米，S = 3.14 × (5² - 4²) = 3.14 × 9 = 28.26 平方米。'
        }
      ]
    },
    {
      slotKey: 'a1',
      section: 'application',
      variants: [
        {
          prompt: '修一条绿道，甲队独修 10 天完成，乙队独修 15 天完成。两队合修几天可以完成？',
          answer: 6,
          answerText: '6',
          unit: '天',
          weakTag: '合作工程问题',
          relatedSyncLevelId: 'pep-g6u-u1-3',
          explanation: '效率之和 = 1/10 + 1/15 = 1/6，合作需要 1 ÷ (1/6) = 6 天。'
        },
        {
          prompt: '一批零件，师傅独做 12 小时完成，徒弟独做 24 小时完成。师徒合作几小时可以完成？',
          answer: 8,
          answerText: '8',
          unit: '小时',
          weakTag: '合作工程问题',
          relatedSyncLevelId: 'pep-g6u-u1-3',
          explanation: '效率之和 = 1/12 + 1/24 = 1/8，合作需要 1 ÷ (1/8) = 8 小时。'
        }
      ]
    },
    {
      slotKey: 'a2',
      section: 'application',
      variants: [
        {
          prompt: '用长 96 厘米的铁丝焊成一个长方体框架，长、宽、高的比是 3 : 2 : 1，它的体积是多少立方厘米？',
          answer: 384,
          answerText: '384',
          unit: '立方厘米',
          weakTag: '棱长和按比求体积',
          relatedSyncLevelId: 'pep-g6u-u2-2',
          explanation: '长+宽+高 = 96 ÷ 4 = 24 厘米，按比得长 12、宽 8、高 4，体积 = 12 × 8 × 4 = 384 立方厘米。'
        },
        {
          prompt: '用长 72 厘米的铁丝围成一个长方体框架，长、宽、高的比是 4 : 3 : 2，它的体积是多少立方厘米？',
          answer: 192,
          answerText: '192',
          unit: '立方厘米',
          weakTag: '棱长和按比求体积',
          relatedSyncLevelId: 'pep-g6u-u2-2',
          explanation: '长+宽+高 = 72 ÷ 4 = 18 厘米，按比得长 8、宽 6、高 4，体积 = 8 × 6 × 4 = 192 立方厘米。'
        }
      ]
    }
  ],

  // ==================== 六年级 · 期末模拟 ====================
  '6-final': [
    {
      slotKey: 'm1',
      section: 'mental',
      variants: [
        {
          prompt: '计算：240 × 35% = ？',
          answer: 84,
          answerText: '84',
          weakTag: '百分数运算',
          relatedSyncLevelId: 'pep-g6d-u1-1',
          explanation: '240 × 0.35 = 24 × 3.5 = 84。'
        },
        {
          prompt: '计算：150 ÷ 75% = ？',
          answer: 200,
          answerText: '200',
          weakTag: '百分数运算',
          relatedSyncLevelId: 'pep-g6d-u1-1',
          explanation: '75% = 3/4，150 ÷ (3/4) = 150 × 4/3 = 200。'
        }
      ]
    },
    {
      slotKey: 'm2',
      section: 'mental',
      variants: [
        {
          prompt: '解比例：x : 12 = 5 : 4，x = ？',
          answer: 15,
          answerText: '15',
          weakTag: '比例基本性质',
          relatedSyncLevelId: 'pep-g6d-u3-1',
          explanation: '外项积等于内项积：4x = 12 × 5 = 60，解得 x = 15。'
        },
        {
          prompt: '解比例：3 : 8 = 9 : x，x = ？',
          answer: 24,
          answerText: '24',
          weakTag: '比例基本性质',
          relatedSyncLevelId: 'pep-g6d-u3-1',
          explanation: '3x = 8 × 9 = 72，解得 x = 24。'
        }
      ]
    },
    {
      slotKey: 'm3',
      section: 'mental',
      variants: [
        {
          prompt: '原价 320 元的运动鞋打八五折出售，现价是多少元？',
          answer: 272,
          answerText: '272',
          unit: '元',
          weakTag: '折扣与优惠计算',
          relatedSyncLevelId: 'pep-g6d-u1-2',
          explanation: '八五折即 85%，320 × 0.85 = 272 元。'
        },
        {
          prompt: '原价 250 元的书包打七六折出售，现价是多少元？',
          answer: 190,
          answerText: '190',
          unit: '元',
          weakTag: '折扣与优惠计算',
          relatedSyncLevelId: 'pep-g6d-u1-2',
          explanation: '七六折即 76%，250 × 0.76 = 190 元。'
        }
      ]
    },
    {
      slotKey: 'm4',
      section: 'mental',
      variants: [
        {
          prompt: '一个圆锥底面积是 18 平方厘米，高是 7 厘米，它的体积是多少立方厘米？',
          answer: 42,
          answerText: '42',
          unit: '立方厘米',
          weakTag: '圆柱与圆锥体积关系',
          relatedSyncLevelId: 'pep-g6d-u2-2',
          explanation: '圆锥体积 V = 1/3 × S × h = 18 × 7 ÷ 3 = 42 立方厘米。'
        },
        {
          prompt: '一个圆柱体积是 84 立方分米，与它等底等高的圆锥体积是多少立方分米？',
          answer: 28,
          answerText: '28',
          unit: '立方分米',
          weakTag: '圆柱与圆锥体积关系',
          relatedSyncLevelId: 'pep-g6d-u2-2',
          explanation: '等底等高圆锥体积是圆柱的 1/3：84 ÷ 3 = 28 立方分米。'
        }
      ]
    },
    {
      slotKey: 'c1',
      section: 'concept',
      variants: [
        {
          prompt: '一件原价 200 元的外套，先提价 10%，再降价 10%，现在售价是多少元？',
          answer: 198,
          answerText: '198',
          unit: '元',
          weakTag: '涨跌百分比单位1转换',
          relatedSyncLevelId: 'pep-g6d-u1-1',
          explanation: '提价后 200 × 1.1 = 220 元，再降价 10% 得 220 × 0.9 = 198 元。'
        },
        {
          prompt: '一种商品原价 100 元，先涨价 20%，再降价 20%，现在售价是多少元？',
          answer: 96,
          answerText: '96',
          unit: '元',
          weakTag: '涨跌百分比单位1转换',
          relatedSyncLevelId: 'pep-g6d-u1-1',
          explanation: '涨价后 120 元，再降价 20% 得 120 × 0.8 = 96 元。'
        }
      ]
    },
    {
      slotKey: 'c2',
      section: 'concept',
      variants: [
        {
          prompt: '无盖圆柱形铁皮水桶底面半径 2 分米、高 5 分米（π 取 3.14），至少需要铁皮多少平方分米？',
          answer: 75.36,
          answerText: '75.36',
          unit: '平方分米',
          weakTag: '圆柱表面积计算',
          relatedSyncLevelId: 'pep-g6d-u2-1',
          explanation: '底面积 3.14 × 4 = 12.56，侧面积 2 × 3.14 × 2 × 5 = 62.8，合计 75.36 平方分米。'
        },
        {
          prompt: '一个圆柱底面半径 3 厘米、高 10 厘米（π 取 3.14），它的侧面积是多少平方厘米？',
          answer: 188.4,
          answerText: '188.4',
          unit: '平方厘米',
          weakTag: '圆柱表面积计算',
          relatedSyncLevelId: 'pep-g6d-u2-1',
          explanation: '侧面积 = 2πrh = 2 × 3.14 × 3 × 10 = 188.4 平方厘米。'
        }
      ]
    },
    {
      slotKey: 'c3',
      section: 'concept',
      variants: [
        {
          prompt: '把一段体积 54 立方厘米的圆柱木料削成最大的圆锥，削去部分的体积是多少立方厘米？',
          answer: 36,
          answerText: '36',
          unit: '立方厘米',
          weakTag: '圆柱圆锥 3:1 关系',
          relatedSyncLevelId: 'pep-g6d-u2-2',
          explanation: '最大圆锥占 1/3，削去部分占 2/3：54 × 2/3 = 36 立方厘米。'
        },
        {
          prompt: '等底等高的圆柱和圆锥体积相差 32 立方分米，圆锥的体积是多少立方分米？',
          answer: 16,
          answerText: '16',
          unit: '立方分米',
          weakTag: '圆柱圆锥 3:1 关系',
          relatedSyncLevelId: 'pep-g6d-u2-2',
          explanation: '圆柱 3 份、圆锥 1 份，差 2 份对应 32，1 份 = 32 ÷ 2 = 16 立方分米。'
        }
      ]
    },
    {
      slotKey: 'c4',
      section: 'concept',
      variants: [
        {
          prompt: '在比例尺 1 : 5000000 的地图上，量得两城图上距离是 6 厘米，两城实际相距多少千米？',
          answer: 300,
          answerText: '300',
          unit: '千米',
          weakTag: '比例尺实际距离',
          relatedSyncLevelId: 'pep-g6d-u3-2',
          explanation: '图上 1 厘米代表实际 50 千米，6 × 50 = 300 千米。'
        },
        {
          prompt: '在比例尺 1 : 4000000 的地图上，量得两地距离是 4.5 厘米，实际距离是多少千米？',
          answer: 180,
          answerText: '180',
          unit: '千米',
          weakTag: '比例尺实际距离',
          relatedSyncLevelId: 'pep-g6d-u3-2',
          explanation: '图上 1 厘米代表实际 40 千米，4.5 × 40 = 180 千米。'
        }
      ]
    },
    {
      slotKey: 'a1',
      section: 'application',
      variants: [
        {
          prompt: '果园今年苹果产量 260 吨，比去年增产三成，去年苹果产量是多少吨？',
          answer: 200,
          answerText: '200',
          unit: '吨',
          weakTag: '成数反推原量',
          relatedSyncLevelId: 'pep-g6d-u1-3',
          explanation: '增产三成即去年产量的 130%，去年产量 = 260 ÷ 1.3 = 200 吨。'
        },
        {
          prompt: '农场今年小麦收成 480 吨，比去年增产二成，去年收成是多少吨？',
          answer: 400,
          answerText: '400',
          unit: '吨',
          weakTag: '成数反推原量',
          relatedSyncLevelId: 'pep-g6d-u1-3',
          explanation: '增产二成即去年产量的 120%，去年收成 = 480 ÷ 1.2 = 400 吨。'
        }
      ]
    },
    {
      slotKey: 'a2',
      section: 'application',
      variants: [
        {
          prompt: '给教室铺地，用面积 16 平方分米的方砖需要 300 块；改用面积 24 平方分米的方砖需要多少块？',
          answer: 200,
          answerText: '200',
          unit: '块',
          weakTag: '反比例铺地应用',
          relatedSyncLevelId: 'pep-g6d-u3-3',
          explanation: '总面积不变：16 × 300 ÷ 24 = 4800 ÷ 24 = 200 块。'
        },
        {
          prompt: '给书房铺地，用边长 4 分米的方砖需要 150 块；改用边长 5 分米的方砖需要多少块？',
          answer: 96,
          answerText: '96',
          unit: '块',
          weakTag: '反比例铺地应用',
          relatedSyncLevelId: 'pep-g6d-u3-3',
          explanation: '注意用方砖面积反比例：16 × 150 ÷ 25 = 2400 ÷ 25 = 96 块。'
        }
      ]
    }
  ]
};

/**
 * 确定性生成一套 10 题（满分 100 分，20 分钟）的学期数学模拟小测试卷。
 */
export function generateMockExamPaper(
  grade: GradeLevel,
  term: MathExamTerm,
  seed?: number
): MathMockExamPaper {
  const effectiveSeed =
    typeof seed === 'number' && Number.isFinite(seed)
      ? Math.trunc(seed)
      : defaultSeedFor(grade, term);
  const rng = createSeededRng(effectiveSeed);
  const key = `${grade}-${term}` as const;
  const templates = EXAM_BANK[key];

  const questions: MathMockExamQuestion[] = templates.map((slot, idx) => {
    const variantIdx = rng() < 0.5 ? 0 : 1;
    const picked = slot.variants[variantIdx];
    return {
      id: `exam-g${grade}-${term}-${slot.slotKey}-v${variantIdx}`,
      index: idx + 1,
      section: slot.section,
      sectionLabel: SECTION_LABELS[slot.section],
      prompt: picked.prompt,
      answer: picked.answer,
      answerText: picked.answerText,
      unit: picked.unit,
      points: EXAM_POINTS_PER_QUESTION,
      weakTag: picked.weakTag,
      relatedSyncLevelId: picked.relatedSyncLevelId,
      explanation: picked.explanation
    };
  });

  const gradeLabel = GRADE_LABELS[grade];
  const termLabel = TERM_LABELS[term];

  return {
    paperId: `mock-g${grade}-${term}-${Math.abs(effectiveSeed)}`,
    grade,
    gradeLabel,
    term,
    termLabel,
    title: `${gradeLabel}数学 · ${termLabel}小测`,
    durationLimitSec: EXAM_DURATION_LIMIT_SEC,
    totalPoints: questions.reduce((sum, q) => sum + q.points, 0),
    seed: effectiveSeed,
    questions
  };
}

/**
 * 答案等价数值比对（支持全角数字、中文小数点、千位逗号以及小数尾部零，如 "12.50" === 12.5）。
 */
export function isMockExamAnswerEqual(rawInput: string, expected: number): boolean {
  const parsed = parseCurriculumNumber(rawInput);
  if (parsed === null) return false;
  return Math.abs(parsed - expected) <= 1e-6;
}

/**
 * 对整张模拟卷进行自动判卷，产出得分、逐题解析、薄弱知识点标签与待回炉的同步关卡 ID 列表。
 */
export function gradeMockExam(
  paper: MathMockExamPaper,
  answers: Record<string, string>
): MathMockExamGradeResult {
  const weakTagSet = new Set<string>();
  const wrongLevelSet = new Set<string>();
  let score = 0;
  let correctCount = 0;

  const items: MathMockExamQuestionGrade[] = paper.questions.map((q) => {
    const userAnswer = (answers[q.id] ?? '').trim();
    const isCorrect = userAnswer !== '' && isMockExamAnswerEqual(userAnswer, q.answer);
    const earnedPoints = isCorrect ? q.points : 0;

    if (isCorrect) {
      score += earnedPoints;
      correctCount += 1;
    } else {
      weakTagSet.add(q.weakTag);
      wrongLevelSet.add(q.relatedSyncLevelId);
    }

    return {
      questionId: q.id,
      index: q.index,
      section: q.section,
      sectionLabel: q.sectionLabel,
      prompt: q.prompt,
      userAnswer,
      correctAnswerText: q.answerText,
      unit: q.unit,
      isCorrect,
      earnedPoints,
      maxPoints: q.points,
      weakTag: q.weakTag,
      relatedSyncLevelId: q.relatedSyncLevelId,
      explanation: q.explanation
    };
  });

  const questionCount = paper.questions.length;
  const accuracy = questionCount > 0 ? Math.round((correctCount / questionCount) * 100) : 0;

  return {
    score,
    total: paper.totalPoints,
    correctCount,
    questionCount,
    accuracy,
    weakTags: Array.from(weakTagSet),
    wrongLevelIds: Array.from(wrongLevelSet),
    items
  };
}

export function buildMockExamRecord(
  paper: MathMockExamPaper,
  gradeResult: MathMockExamGradeResult,
  durationSec: number,
  completedAt: string = new Date().toISOString()
): MathMockExamRecord {
  const clampedDuration = Math.max(1, Math.min(paper.durationLimitSec, Math.round(durationSec)));
  return {
    id: `${paper.paperId}-${Date.now()}`,
    grade: paper.grade,
    term: paper.term,
    score: gradeResult.score,
    total: gradeResult.total,
    durationSec: clampedDuration,
    completedAt,
    weakTags: gradeResult.weakTags
  };
}

export function formatExamCountdown(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mm = Math.floor(safe / 60);
  const ss = safe % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}
