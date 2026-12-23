/**
 * 羊驼学习机 v18 · 四年级计算与单位换算 2 分钟满分冲关 + A4 每日速算单核心题库与引擎
 *
 * 紧扣人教版四年级上/下册期末计算与填空 5 大最高频失分专题（每专题 12 题，共 60 题）：
 * - unit-convert：公顷/平方千米 & 复名数单位换算
 * - decimal-shift：小数点移动与近似数（含保留一位小数末尾 0 校验）
 * - big-number：四上大数改写近似与除数是两位数估算
 * - smart-calc：四下运算律简算心算
 * - mixed-ops：四则括号顺序与三位数乘两位数巧口算
 */

export type SpeedSprintCategoryId =
  | 'unit-convert'
  | 'decimal-shift'
  | 'big-number'
  | 'smart-calc'
  | 'mixed-ops';

export type SpeedSprintCategoryFilter = 'all' | SpeedSprintCategoryId;

export type SpeedSprintMode = 'steady' | 'sprint';

export type SpeedSprintInputMode = 'keypad' | 'choice';

export interface SpeedSprintCategoryMeta {
  id: SpeedSprintCategoryId;
  label: string;
  shortLabel: string;
  emoji: string;
  termTag: string;
  description: string;
}

export interface SpeedSprintQuestion {
  id: string;
  categoryId: SpeedSprintCategoryId;
  term: '4u' | '4d';
  prompt: string;
  unit: string;
  answer: string;
  numericAnswer: number;
  allowDecimal: boolean;
  /** 保留指定小数位数时，末尾 0（如 4.0、10.0）具有精确度含义，不得省略 */
  exactTrailingZero?: boolean;
  options: readonly [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  trick: string;
  trapNote: string;
}

export interface SpeedSprintAnswerRecord {
  question: SpeedSprintQuestion;
  userAnswer: string;
  correct: boolean;
  precisionHint?: string;
}

export interface SpeedSprintCompletePayload {
  score: number;
  streak: number;
  correctCount: number;
  totalCount: number;
  weakCategoryIds: string[];
  starsEarned: number;
}

export interface SpeedSprintSummary extends SpeedSprintCompletePayload {
  accuracy: number;
  wrongRecords: SpeedSprintAnswerRecord[];
  weakCategoryCounts: Array<{
    categoryId: SpeedSprintCategoryId;
    label: string;
    wrongCount: number;
  }>;
}

export interface SpeedSprintCheckResult {
  correct: boolean;
  normalized: string;
  precisionHint?: string;
}

export const SPEED_SPRINT_STEADY_COUNT = 10;
export const SPEED_SPRINT_DURATION_SECONDS = 120;
export const SPEED_SPRINT_WORKSHEET_COUNT = 20;

export const SPEED_SPRINT_CATEGORIES: readonly SpeedSprintCategoryMeta[] = [
  {
    id: 'unit-convert',
    label: '单位换算与复名数',
    shortLabel: '单位换算',
    emoji: '📏',
    termTag: '四上/四下',
    description: '公顷/平方千米、千克/克、米/厘米、吨/千克进率与补0防错'
  },
  {
    id: 'decimal-shift',
    label: '小数点移动与近似数',
    shortLabel: '小数点/近似',
    emoji: '🎯',
    termTag: '四下·U4',
    description: '×10/100/1000 与 ÷10/100/1000 移位、保留一位小数末尾0'
  },
  {
    id: 'big-number',
    label: '大数改写与除法估算',
    shortLabel: '大数/估算',
    emoji: '🔭',
    termTag: '四上·U1/U6',
    description: '万/亿改写与四舍五入、除数是整十数口算与估算'
  },
  {
    id: 'smart-calc',
    label: '运算律简算心算',
    shortLabel: '运算律简算',
    emoji: '⚡',
    termTag: '四下·U3/U6',
    description: '25×4、125×8、乘法分配律拆合、连减连除与小数凑整'
  },
  {
    id: 'mixed-ops',
    label: '四则顺序与末尾0口算',
    shortLabel: '四则/巧口算',
    emoji: '🧠',
    termTag: '四上/四下',
    description: '同级从左往右陷阱、小中括号顺序、小数退位减与末尾0乘法'
  }
] as const;

export const SPEED_SPRINT_BANK: readonly SpeedSprintQuestion[] = [
  // ==================== 1. unit-convert（12 题） ====================
  {
    id: 'ss-unit-01',
    categoryId: 'unit-convert',
    term: '4u',
    prompt: '6 平方千米 = (   ) 公顷',
    unit: '公顷',
    answer: '600',
    numericAnswer: 600,
    allowDecimal: false,
    options: ['600', '60', '6000', '60000'],
    correctIndex: 0,
    trick: '1 平方千米 = 100 公顷，大化小乘 100：6 × 100 = 600。',
    trapNote: '平方千米与公顷进率是 100，不是 1000 也不是 10000。'
  },
  {
    id: 'ss-unit-02',
    categoryId: 'unit-convert',
    term: '4u',
    prompt: '450000 平方米 = (   ) 公顷',
    unit: '公顷',
    answer: '45',
    numericAnswer: 45,
    allowDecimal: true,
    options: ['4.5', '45', '450', '4500'],
    correctIndex: 1,
    trick: '1 公顷 = 10000 平方米，小化大去掉 4 个 0：450000 ÷ 10000 = 45。',
    trapNote: '数清 4 个 0，别少去一个 0 写成 450。'
  },
  {
    id: 'ss-unit-03',
    categoryId: 'unit-convert',
    term: '4u',
    prompt: '8 公顷 = (   ) 平方米',
    unit: '平方米',
    answer: '80000',
    numericAnswer: 80000,
    allowDecimal: false,
    options: ['800', '8000', '80000', '800000'],
    correctIndex: 2,
    trick: '1 公顷 = 10000 平方米，在 8 后面添 4 个 0 得 80000。',
    trapNote: '公顷到平方米进率是 10000（4 个 0）。'
  },
  {
    id: 'ss-unit-04',
    categoryId: 'unit-convert',
    term: '4u',
    prompt: '3000 公顷 = (   ) 平方千米',
    unit: '平方千米',
    answer: '30',
    numericAnswer: 30,
    allowDecimal: true,
    options: ['3', '300', '0.3', '30'],
    correctIndex: 3,
    trick: '公顷换平方千米除以 100，去掉 2 个 0：3000 ÷ 100 = 30。',
    trapNote: '别当成除以 1000 算成 3。'
  },
  {
    id: 'ss-unit-05',
    categoryId: 'unit-convert',
    term: '4u',
    prompt: '2 平方千米 = (   ) 平方米',
    unit: '平方米',
    answer: '2000000',
    numericAnswer: 2000000,
    allowDecimal: false,
    options: ['2000000', '20000', '200000', '200'],
    correctIndex: 0,
    trick: '1 平方千米 = 1000 米 × 1000 米 = 1000000 平方米，添 6 个 0。',
    trapNote: '平方千米直接到平方米是 6 个 0，不是 4 个 0。'
  },
  {
    id: 'ss-unit-06',
    categoryId: 'unit-convert',
    term: '4d',
    prompt: '3 千克 50 克 = (   ) 千克',
    unit: '千克',
    answer: '3.05',
    numericAnswer: 3.05,
    allowDecimal: true,
    options: ['3.5', '3.05', '3.005', '30.5'],
    correctIndex: 1,
    trick: '50 克 = 50 ÷ 1000 = 0.05 千克，合起来是 3 + 0.05 = 3.05 千克。',
    trapNote: '最高频陷阱！克换千克除以 1000，十分位必须补 0，别写 3.5。'
  },
  {
    id: 'ss-unit-07',
    categoryId: 'unit-convert',
    term: '4d',
    prompt: '2 米 8 厘米 = (   ) 米',
    unit: '米',
    answer: '2.08',
    numericAnswer: 2.08,
    allowDecimal: true,
    options: ['2.8', '2.008', '2.08', '20.8'],
    correctIndex: 2,
    trick: '8 厘米 = 8 ÷ 100 = 0.08 米，加上 2 米得 2.08 米。',
    trapNote: '1 米 = 100 厘米，8 厘米占百分位，十分位写 0 占位。'
  },
  {
    id: 'ss-unit-08',
    categoryId: 'unit-convert',
    term: '4d',
    prompt: '4.05 吨 = (   ) 千克',
    unit: '千克',
    answer: '4050',
    numericAnswer: 4050,
    allowDecimal: true,
    options: ['405', '4500', '4005', '4050'],
    correctIndex: 3,
    trick: '1 吨 = 1000 千克，小数点向右移 3 位：4.05 × 1000 = 4050。',
    trapNote: '右移 3 位位数不够末尾补 0，别漏掉最后的 0 写成 405。'
  },
  {
    id: 'ss-unit-09',
    categoryId: 'unit-convert',
    term: '4d',
    prompt: '5 元 6 分 = (   ) 元',
    unit: '元',
    answer: '5.06',
    numericAnswer: 5.06,
    allowDecimal: true,
    options: ['5.06', '5.6', '5.006', '56'],
    correctIndex: 0,
    trick: '1 元 = 100 分，6 分 = 0.06 元，合起来是 5.06 元。',
    trapNote: '没有“角”的位置要用 0 占位，5.6 元是 5 元 6 角。'
  },
  {
    id: 'ss-unit-10',
    categoryId: 'unit-convert',
    term: '4d',
    prompt: '0.75 千米 = (   ) 米',
    unit: '米',
    answer: '750',
    numericAnswer: 750,
    allowDecimal: true,
    options: ['75', '750', '7500', '7.5'],
    correctIndex: 1,
    trick: '1 千米 = 1000 米，0.75 × 1000 小数点右移 3 位得 750。',
    trapNote: '千米与米进率 1000，右移 3 位需补 1 个 0。'
  },
  {
    id: 'ss-unit-11',
    categoryId: 'unit-convert',
    term: '4d',
    prompt: '680 平方分米 = (   ) 平方米',
    unit: '平方米',
    answer: '6.8',
    numericAnswer: 6.8,
    allowDecimal: true,
    options: ['68', '0.68', '6.8', '6.08'],
    correctIndex: 2,
    trick: '1 平方米 = 100 平方分米，小化大除以 100：680 ÷ 100 = 6.8。',
    trapNote: '相邻面积单位进率是 100，不是长度单位的 10。'
  },
  {
    id: 'ss-unit-12',
    categoryId: 'unit-convert',
    term: '4d',
    prompt: '1 吨 40 千克 = (   ) 吨',
    unit: '吨',
    answer: '1.04',
    numericAnswer: 1.04,
    allowDecimal: true,
    options: ['1.4', '1.004', '14', '1.04'],
    correctIndex: 3,
    trick: '40 千克 = 40 ÷ 1000 = 0.04 吨，1 + 0.04 = 1.04 吨。',
    trapNote: '40 ÷ 1000 = 0.04，十分位补 0，别写成 1.4。'
  },

  // ==================== 2. decimal-shift（12 题） ====================
  {
    id: 'ss-dec-01',
    categoryId: 'decimal-shift',
    term: '4d',
    prompt: '0.45 × 100 =',
    unit: '',
    answer: '45',
    numericAnswer: 45,
    allowDecimal: true,
    options: ['45', '4.5', '450', '0.045'],
    correctIndex: 0,
    trick: '乘 100 小数点向右移动 2 位，0.45 → 45。',
    trapNote: '移位方向别看反，乘法变大向右移。'
  },
  {
    id: 'ss-dec-02',
    categoryId: 'decimal-shift',
    term: '4d',
    prompt: '32.8 ÷ 1000 =',
    unit: '',
    answer: '0.0328',
    numericAnswer: 0.0328,
    allowDecimal: true,
    options: ['0.328', '0.0328', '3.28', '0.00328'],
    correctIndex: 1,
    trick: '除以 1000 小数点向左移动 3 位，32.8 前面补 0 得 0.0328。',
    trapNote: '左移 3 位时，3 和 2 占两位，还需在 3 前面再补一个 0。'
  },
  {
    id: 'ss-dec-03',
    categoryId: 'decimal-shift',
    term: '4d',
    prompt: '3.96 保留一位小数 ≈',
    unit: '',
    answer: '4.0',
    numericAnswer: 4.0,
    allowDecimal: true,
    exactTrailingZero: true,
    options: ['4', '3.9', '4.0', '3.96'],
    correctIndex: 2,
    trick: '看百分位 6 ≥ 5 进一，3.9 + 0.1 = 4.0，末尾 0 表示精确到十分位。',
    trapNote: '近似数末尾的 0 绝对不能省略！写 4 会扣分，必须写 4.0。'
  },
  {
    id: 'ss-dec-04',
    categoryId: 'decimal-shift',
    term: '4d',
    prompt: '0.082 × 1000 =',
    unit: '',
    answer: '82',
    numericAnswer: 82,
    allowDecimal: true,
    options: ['8.2', '820', '0.82', '82'],
    correctIndex: 3,
    trick: '乘 1000 小数点向右移 3 位，0.082 变成整数 82。',
    trapNote: '逐位向右数：0.82 → 8.2 → 82，别多添 0。'
  },
  {
    id: 'ss-dec-05',
    categoryId: 'decimal-shift',
    term: '4d',
    prompt: '6.5 ÷ 100 =',
    unit: '',
    answer: '0.065',
    numericAnswer: 0.065,
    allowDecimal: true,
    options: ['0.065', '0.65', '650', '0.0065'],
    correctIndex: 0,
    trick: '除以 100 小数点向左移 2 位，6 前面补一个 0 得 0.065。',
    trapNote: '左移两位时位数不够，在整数部分和十分位补 0。'
  },
  {
    id: 'ss-dec-06',
    categoryId: 'decimal-shift',
    term: '4d',
    prompt: '9.954 精确到百分位 ≈',
    unit: '',
    answer: '9.95',
    numericAnswer: 9.95,
    allowDecimal: true,
    options: ['9.96', '9.95', '10.0', '9.9'],
    correctIndex: 1,
    trick: '精确到百分位看千分位，千分位是 4 < 5 舍去，得 9.95。',
    trapNote: '千分位是 4 直接舍去，不要误进位。'
  },
  {
    id: 'ss-dec-07',
    categoryId: 'decimal-shift',
    term: '4d',
    prompt: '9.98 保留一位小数 ≈',
    unit: '',
    answer: '10.0',
    numericAnswer: 10.0,
    allowDecimal: true,
    exactTrailingZero: true,
    options: ['10', '9.9', '10.0', '9.0'],
    correctIndex: 2,
    trick: '百分位 8 ≥ 5 进一，9.9 连续进位成 10.0，保留一位小数须带 .0。',
    trapNote: '连续进位后仍要保留一位小数，写作 10.0。'
  },
  {
    id: 'ss-dec-08',
    categoryId: 'decimal-shift',
    term: '4d',
    prompt: '把 2.36 先扩大到 100 倍，再缩小到 1/10，结果是',
    unit: '',
    answer: '23.6',
    numericAnswer: 23.6,
    allowDecimal: true,
    options: ['236', '0.236', '2.36', '23.6'],
    correctIndex: 3,
    trick: '右移 2 位再左移 1 位，合起来等于右移 1 位：2.36 → 23.6。',
    trapNote: '抵消移动步数最省力：+2 - 1 = 右移 1 位。'
  },
  {
    id: 'ss-dec-09',
    categoryId: 'decimal-shift',
    term: '4d',
    prompt: '把 50.4 的小数点向左移两位，再向右移一位，得',
    unit: '',
    answer: '5.04',
    numericAnswer: 5.04,
    allowDecimal: true,
    options: ['5.04', '0.504', '504', '5.4'],
    correctIndex: 0,
    trick: '左移 2 位再右移 1 位，净效果是左移 1 位：50.4 → 5.04。',
    trapNote: '中间的 0 不能丢，不是 5.4。'
  },
  {
    id: 'ss-dec-10',
    categoryId: 'decimal-shift',
    term: '4d',
    prompt: '一个数除以 100 后是 0.37，原数是',
    unit: '',
    answer: '37',
    numericAnswer: 37,
    allowDecimal: true,
    options: ['3.7', '37', '370', '0.0037'],
    correctIndex: 1,
    trick: '倒推还原：原数 = 0.37 × 100 = 37。',
    trapNote: '求原数要逆向操作，除以 100 的逆运算是乘 100。'
  },
  {
    id: 'ss-dec-11',
    categoryId: 'decimal-shift',
    term: '4d',
    prompt: '4.806 保留两位小数 ≈',
    unit: '',
    answer: '4.81',
    numericAnswer: 4.81,
    allowDecimal: true,
    options: ['4.80', '4.8', '4.81', '4.82'],
    correctIndex: 2,
    trick: '看千分位 6 ≥ 5 向前进一，百分位 0 变 1，得 4.81。',
    trapNote: '保留两位小数看第三位小数（千分位）。'
  },
  {
    id: 'ss-dec-12',
    categoryId: 'decimal-shift',
    term: '4d',
    prompt: '0.7 × 100 ÷ 1000 =',
    unit: '',
    answer: '0.07',
    numericAnswer: 0.07,
    allowDecimal: true,
    options: ['0.7', '7', '0.007', '0.07'],
    correctIndex: 3,
    trick: '先右移 2 位再左移 3 位，合起来左移 1 位：0.7 → 0.07。',
    trapNote: '净移动方向是向左 1 位，不是向右。'
  },

  // ==================== 3. big-number（12 题） ====================
  {
    id: 'ss-big-01',
    categoryId: 'big-number',
    term: '4u',
    prompt: '480000 = (   ) 万',
    unit: '万',
    answer: '48',
    numericAnswer: 48,
    allowDecimal: false,
    options: ['48', '480', '4.8', '4800'],
    correctIndex: 0,
    trick: '改写成用“万”作单位，直接去掉末尾 4 个 0：480000 = 48 万。',
    trapNote: '先每 4 位分一级，万级上的数是 48。'
  },
  {
    id: 'ss-big-02',
    categoryId: 'big-number',
    term: '4u',
    prompt: '396000 ≈ (   ) 万',
    unit: '万',
    answer: '40',
    numericAnswer: 40,
    allowDecimal: false,
    options: ['39', '40', '400', '396'],
    correctIndex: 1,
    trick: '省略万位后面的尾数看千位，千位是 6 ≥ 5 进一：39 + 1 = 40 万。',
    trapNote: '进位时 39 加 1 变成 40，别忘了看千位。'
  },
  {
    id: 'ss-big-03',
    categoryId: 'big-number',
    term: '4u',
    prompt: '70500000000 = (   ) 亿',
    unit: '亿',
    answer: '705',
    numericAnswer: 705,
    allowDecimal: false,
    options: ['7050', '75', '705', '70.5'],
    correctIndex: 2,
    trick: '改写成用“亿”作单位，去掉末尾 8 个 0：70500000000 = 705 亿。',
    trapNote: '1 亿后面有 8 个 0，4 位一分级不易数错。'
  },
  {
    id: 'ss-big-04',
    categoryId: 'big-number',
    term: '4u',
    prompt: '849999999 ≈ (   ) 亿',
    unit: '亿',
    answer: '8',
    numericAnswer: 8,
    allowDecimal: false,
    options: ['9', '85', '84', '8'],
    correctIndex: 3,
    trick: '省略亿位后面的尾数只看千万位，千万位是 4 < 5 全部舍去，约 8 亿。',
    trapNote: '经典防坑题！后面再多 9 也不连续进位，只看千万位 4。'
  },
  {
    id: 'ss-big-05',
    categoryId: 'big-number',
    term: '4u',
    prompt: '420 ÷ 60 =',
    unit: '',
    answer: '7',
    numericAnswer: 7,
    allowDecimal: false,
    options: ['7', '70', '6', '8'],
    correctIndex: 0,
    trick: '商不变规律：被除数和除数同时划掉 1 个 0，变成 42 ÷ 6 = 7。',
    trapNote: '同时去掉末尾相同的 0 后，商的末尾不用再补 0。'
  },
  {
    id: 'ss-big-06',
    categoryId: 'big-number',
    term: '4u',
    prompt: '240 ÷ 38 ≈',
    unit: '',
    answer: '6',
    numericAnswer: 6,
    allowDecimal: false,
    options: ['8', '6', '5', '60'],
    correctIndex: 1,
    trick: '把 38 估成整十数 40，240 ÷ 40 = 6。',
    trapNote: '除数估成最接近的整十数 40，用口诀四六二十四秒出答案。'
  },
  {
    id: 'ss-big-07',
    categoryId: 'big-number',
    term: '4u',
    prompt: '542 ÷ 90 ≈',
    unit: '',
    answer: '6',
    numericAnswer: 6,
    allowDecimal: false,
    options: ['60', '5', '6', '7'],
    correctIndex: 2,
    trick: '把 542 估成 540，540 ÷ 90 = 6。',
    trapNote: '结果是个位数 6，别多写一个 0 成 60。'
  },
  {
    id: 'ss-big-08',
    categoryId: 'big-number',
    term: '4u',
    prompt: '3600 ÷ 40 =',
    unit: '',
    answer: '90',
    numericAnswer: 90,
    allowDecimal: false,
    options: ['9', '900', '80', '90'],
    correctIndex: 3,
    trick: '两边各去 1 个 0 变成 360 ÷ 4 = 90。',
    trapNote: '3600 比 40 多一个 0，商应该是 90 不是 9。'
  },
  {
    id: 'ss-big-09',
    categoryId: 'big-number',
    term: '4u',
    prompt: '630 ÷ 72 ≈',
    unit: '',
    answer: '9',
    numericAnswer: 9,
    allowDecimal: false,
    options: ['9', '8', '90', '7'],
    correctIndex: 0,
    trick: '把 72 估成 70，630 ÷ 70 = 9。',
    trapNote: '72 接近 70，七九六十三正好整除。'
  },
  {
    id: 'ss-big-10',
    categoryId: 'big-number',
    term: '4u',
    prompt: '198400 ≈ (   ) 万',
    unit: '万',
    answer: '20',
    numericAnswer: 20,
    allowDecimal: false,
    options: ['19', '20', '200', '198'],
    correctIndex: 1,
    trick: '千位是 8 ≥ 5 向万位进一，19 + 1 = 20 万。',
    trapNote: '万位是 9 进一后要向十万位进位，得 20 万。'
  },
  {
    id: 'ss-big-11',
    categoryId: 'big-number',
    term: '4u',
    prompt: '560 ÷ 80 =',
    unit: '',
    answer: '7',
    numericAnswer: 7,
    allowDecimal: false,
    options: ['70', '8', '7', '6'],
    correctIndex: 2,
    trick: '同时去 1 个 0，56 ÷ 8 = 7。',
    trapNote: '熟记七八五十六，同时划 0 后商不变。'
  },
  {
    id: 'ss-big-12',
    categoryId: 'big-number',
    term: '4u',
    prompt: '2950000000 ≈ (   ) 亿',
    unit: '亿',
    answer: '30',
    numericAnswer: 30,
    allowDecimal: false,
    options: ['29', '3', '295', '30'],
    correctIndex: 3,
    trick: '千万位是 5 ≥ 5 进一，29 + 1 = 30 亿。',
    trapNote: '逢 5 进一，29 亿进一变成 30 亿。'
  },

  // ==================== 4. smart-calc（12 题） ====================
  {
    id: 'ss-smart-01',
    categoryId: 'smart-calc',
    term: '4d',
    prompt: '25 × 44 =',
    unit: '',
    answer: '1100',
    numericAnswer: 1100,
    allowDecimal: false,
    options: ['1100', '1000', '1010', '110'],
    correctIndex: 0,
    trick: '把 44 拆成 4 × 11：25 × 4 × 11 = 100 × 11 = 1100。',
    trapNote: '见到 25 立刻找好朋友 4，别拆错成 25×4 + 25×40 却漏加。'
  },
  {
    id: 'ss-smart-02',
    categoryId: 'smart-calc',
    term: '4d',
    prompt: '125 × 24 =',
    unit: '',
    answer: '3000',
    numericAnswer: 3000,
    allowDecimal: false,
    options: ['2400', '3000', '300', '2500'],
    correctIndex: 1,
    trick: '把 24 拆成 8 × 3：125 × 8 × 3 = 1000 × 3 = 3000。',
    trapNote: '见到 125 立刻找好朋友 8，125 × 8 = 1000。'
  },
  {
    id: 'ss-smart-03',
    categoryId: 'smart-calc',
    term: '4d',
    prompt: '99 × 37 + 37 =',
    unit: '',
    answer: '3700',
    numericAnswer: 3700,
    allowDecimal: false,
    options: ['3663', '3737', '3700', '370'],
    correctIndex: 2,
    trick: '隐藏的 ×1：37 × (99 + 1) = 37 × 100 = 3700。',
    trapNote: '单独的 + 37 就是 + 37 × 1，合并后正好凑成 100 个 37。'
  },
  {
    id: 'ss-smart-04',
    categoryId: 'smart-calc',
    term: '4d',
    prompt: '480 ÷ 16 ÷ 3 =',
    unit: '',
    answer: '10',
    numericAnswer: 10,
    allowDecimal: false,
    options: ['90', '12', '100', '10'],
    correctIndex: 3,
    trick: '连除性质：480 ÷ (16 × 3) = 480 ÷ 48 = 10。',
    trapNote: '连续除以两个数，等于除以这两个数的积，不要算成 ÷16×3。'
  },
  {
    id: 'ss-smart-05',
    categoryId: 'smart-calc',
    term: '4d',
    prompt: '3.6 + 2.8 + 6.4 =',
    unit: '',
    answer: '12.8',
    numericAnswer: 12.8,
    allowDecimal: true,
    options: ['12.8', '11.8', '13.8', '12.6'],
    correctIndex: 0,
    trick: '加法交换律凑整：(3.6 + 6.4) + 2.8 = 10 + 2.8 = 12.8。',
    trapNote: '先找小数部分能凑 1 的好朋友：0.6 + 0.4 = 1。'
  },
  {
    id: 'ss-smart-06',
    categoryId: 'smart-calc',
    term: '4d',
    prompt: '101 × 48 =',
    unit: '',
    answer: '4848',
    numericAnswer: 4848,
    allowDecimal: false,
    options: ['4808', '4848', '4840', '4948'],
    correctIndex: 1,
    trick: '拆成 (100 + 1) × 48 = 4800 + 48 = 4848。',
    trapNote: '别漏乘 1 × 48 写成 4801 或 4808。'
  },
  {
    id: 'ss-smart-07',
    categoryId: 'smart-calc',
    term: '4d',
    prompt: '25 × 32 × 125 =',
    unit: '',
    answer: '100000',
    numericAnswer: 100000,
    allowDecimal: false,
    options: ['10000', '1000', '100000', '1000000'],
    correctIndex: 2,
    trick: '把 32 拆成 4 × 8：(25 × 4) × (8 × 125) = 100 × 1000 = 100000。',
    trapNote: '100 × 1000 一共有 5 个 0，不是 4 个 0！'
  },
  {
    id: 'ss-smart-08',
    categoryId: 'smart-calc',
    term: '4d',
    prompt: '67 × 102 - 67 × 2 =',
    unit: '',
    answer: '6700',
    numericAnswer: 6700,
    allowDecimal: false,
    options: ['670', '6566', '6834', '6700'],
    correctIndex: 3,
    trick: '乘法分配律逆用：67 × (102 - 2) = 67 × 100 = 6700。',
    trapNote: '提取公因数 67 后括号里是相减 102 - 2 = 100。'
  },
  {
    id: 'ss-smart-09',
    categoryId: 'smart-calc',
    term: '4d',
    prompt: '356 - 78 - 22 =',
    unit: '',
    answer: '256',
    numericAnswer: 256,
    allowDecimal: false,
    options: ['256', '300', '266', '246'],
    correctIndex: 0,
    trick: '连减性质：356 - (78 + 22) = 356 - 100 = 256。',
    trapNote: '添括号前面是减号，括号里要变加号：78 + 22 = 100。'
  },
  {
    id: 'ss-smart-10',
    categoryId: 'smart-calc',
    term: '4d',
    prompt: '12.5 - 3.7 - 6.3 =',
    unit: '',
    answer: '2.5',
    numericAnswer: 2.5,
    allowDecimal: true,
    options: ['3.5', '2.5', '1.5', '15.1'],
    correctIndex: 1,
    trick: '小数连减凑整：12.5 - (3.7 + 6.3) = 12.5 - 10 = 2.5。',
    trapNote: '3.7 + 6.3 = 10，减完整十直接得 2.5。'
  },
  {
    id: 'ss-smart-11',
    categoryId: 'smart-calc',
    term: '4d',
    prompt: '720 ÷ 45 =',
    unit: '',
    answer: '16',
    numericAnswer: 16,
    allowDecimal: false,
    options: ['14', '18', '16', '15'],
    correctIndex: 2,
    trick: '把 45 拆成 9 × 5：720 ÷ 9 ÷ 5 = 80 ÷ 5 = 16。',
    trapNote: '见到 720 和 45 立刻想到 9 的倍数，拆除数最省事。'
  },
  {
    id: 'ss-smart-12',
    categoryId: 'smart-calc',
    term: '4d',
    prompt: '4.25 + 6.8 + 5.75 + 3.2 =',
    unit: '',
    answer: '20',
    numericAnswer: 20,
    allowDecimal: true,
    options: ['19', '21', '19.9', '20'],
    correctIndex: 3,
    trick: '两两凑整：(4.25 + 5.75) + (6.8 + 3.2) = 10 + 10 = 20。',
    trapNote: '0.25 配 0.75，0.8 配 0.2，双双凑出整数 10。'
  },

  // ==================== 5. mixed-ops（12 题） ====================
  {
    id: 'ss-mix-01',
    categoryId: 'mixed-ops',
    term: '4d',
    prompt: '180 ÷ (6 × 3) =',
    unit: '',
    answer: '10',
    numericAnswer: 10,
    allowDecimal: false,
    options: ['10', '90', '30', '12'],
    correctIndex: 0,
    trick: '先算括号里 6 × 3 = 18，再算 180 ÷ 18 = 10。',
    trapNote: '有小括号必须先算括号里，不能先算 180 ÷ 6 再乘 3。'
  },
  {
    id: 'ss-mix-02',
    categoryId: 'mixed-ops',
    term: '4u',
    prompt: '240 × 30 =',
    unit: '',
    answer: '7200',
    numericAnswer: 7200,
    allowDecimal: false,
    options: ['720', '7200', '72000', '6200'],
    correctIndex: 1,
    trick: '先算 24 × 3 = 72，两个因数末尾共有 2 个 0，添上得 7200。',
    trapNote: '数清因数末尾一共几个 0，别只添 1 个 0。'
  },
  {
    id: 'ss-mix-03',
    categoryId: 'mixed-ops',
    term: '4d',
    prompt: '10 - 3.65 =',
    unit: '',
    answer: '6.35',
    numericAnswer: 6.35,
    allowDecimal: true,
    options: ['7.35', '6.45', '6.35', '7.65'],
    correctIndex: 2,
    trick: '把 10 写成 10.00 再退位减，或算 9.99 - 3.65 + 0.01 = 6.35。',
    trapNote: '整数减小数最易忘退位！10 减 3 后还要退 1 给小数部分，是 6.35 不是 7.35。'
  },
  {
    id: 'ss-mix-04',
    categoryId: 'mixed-ops',
    term: '4d',
    prompt: '15 × 6 ÷ 15 × 6 =',
    unit: '',
    answer: '36',
    numericAnswer: 36,
    allowDecimal: false,
    options: ['1', '90', '6', '36'],
    correctIndex: 3,
    trick: '同级运算从左往右：90 ÷ 15 × 6 = 6 × 6 = 36（或带符号搬家 15÷15×6×6）。',
    trapNote: '头号期末坑！没有括号不能擅自算成 (15×6) ÷ (15×6) = 1。'
  },
  {
    id: 'ss-mix-05',
    categoryId: 'mixed-ops',
    term: '4d',
    prompt: '25 + 75 × 4 =',
    unit: '',
    answer: '325',
    numericAnswer: 325,
    allowDecimal: false,
    options: ['325', '400', '300', '375'],
    correctIndex: 0,
    trick: '先乘除后加减：先算 75 × 4 = 300，再算 25 + 300 = 325。',
    trapNote: '别被 25 + 75 = 100 诱惑，没有括号必须先算乘法！'
  },
  {
    id: 'ss-mix-06',
    categoryId: 'mixed-ops',
    term: '4u',
    prompt: '150 × 40 =',
    unit: '',
    answer: '6000',
    numericAnswer: 6000,
    allowDecimal: false,
    options: ['600', '6000', '60000', '5000'],
    correctIndex: 1,
    trick: '先算 15 × 4 = 60，再在末尾添 2 个 0，一共 3 个 0 得 6000。',
    trapNote: '15 × 4 自己又产生了 1 个 0，所以末尾共有 3 个 0！'
  },
  {
    id: 'ss-mix-07',
    categoryId: 'mixed-ops',
    term: '4d',
    prompt: '360 ÷ [ (12 + 6) × 2 ] =',
    unit: '',
    answer: '10',
    numericAnswer: 10,
    allowDecimal: false,
    options: ['40', '20', '10', '5'],
    correctIndex: 2,
    trick: '先小括号 12 + 6 = 18，再中括号 18 × 2 = 36，最后 360 ÷ 36 = 10。',
    trapNote: '小括号 → 中括号 → 括号外，一步步剥洋葱最稳。'
  },
  {
    id: 'ss-mix-08',
    categoryId: 'mixed-ops',
    term: '4d',
    prompt: '8 - 2.4 + 1.6 =',
    unit: '',
    answer: '7.2',
    numericAnswer: 7.2,
    allowDecimal: true,
    options: ['4', '6.8', '8.8', '7.2'],
    correctIndex: 3,
    trick: '同级运算从左往右：8 - 2.4 = 5.6，再算 5.6 + 1.6 = 7.2。',
    trapNote: '别看到 2.4 + 1.6 = 4 就擅自加括号算成 8 - 4 = 4！'
  },
  {
    id: 'ss-mix-09',
    categoryId: 'mixed-ops',
    term: '4u',
    prompt: '120 × 50 =',
    unit: '',
    answer: '6000',
    numericAnswer: 6000,
    allowDecimal: false,
    options: ['6000', '600', '60000', '5000'],
    correctIndex: 0,
    trick: '先算 12 × 5 = 60，再添两个因数末尾的 2 个 0，得 6000。',
    trapNote: '12 × 5 = 60 自带 1 个 0，加上原来的 2 个 0 一共 3 个 0。'
  },
  {
    id: 'ss-mix-10',
    categoryId: 'mixed-ops',
    term: '4d',
    prompt: '100 - 25 × 3 + 25 =',
    unit: '',
    answer: '50',
    numericAnswer: 50,
    allowDecimal: false,
    options: ['0', '50', '250', '100'],
    correctIndex: 1,
    trick: '先算乘法 25 × 3 = 75，再从左往右：100 - 75 + 25 = 50。',
    trapNote: '别把 75 + 25 先加起来算成 100 - 100 = 0！'
  },
  {
    id: 'ss-mix-11',
    categoryId: 'mixed-ops',
    term: '4d',
    prompt: '4.6 + 5.4 - 4.6 + 5.4 =',
    unit: '',
    answer: '10.8',
    numericAnswer: 10.8,
    allowDecimal: true,
    options: ['0', '10', '10.8', '9.2'],
    correctIndex: 2,
    trick: '带符号搬家：(4.6 - 4.6) + (5.4 + 5.4) = 0 + 10.8 = 10.8。',
    trapNote: '不能擅自加括号算成 (4.6 + 5.4) - (4.6 + 5.4) = 0。'
  },
  {
    id: 'ss-mix-12',
    categoryId: 'mixed-ops',
    term: '4u',
    prompt: '205 × 40 =',
    unit: '',
    answer: '8200',
    numericAnswer: 8200,
    allowDecimal: false,
    options: ['820', '8020', '82000', '8200'],
    correctIndex: 3,
    trick: '205 × 4 = 820（200×4 + 5×4），再添末尾 1 个 0 得 8200。',
    trapNote: '中间的 0 乘 4 要加上个位进上来的 2，得 820 再补 0。'
  }
] as const;

export function getSpeedSprintCategoryMeta(
  categoryId: SpeedSprintCategoryId
): SpeedSprintCategoryMeta {
  const found = SPEED_SPRINT_CATEGORIES.find((c) => c.id === categoryId);
  return found ?? SPEED_SPRINT_CATEGORIES[0]!;
}

export function getSpeedSprintQuestionsByCategory(
  category: SpeedSprintCategoryFilter
): SpeedSprintQuestion[] {
  if (category === 'all') {
    return [...SPEED_SPRINT_BANK];
  }
  return SPEED_SPRINT_BANK.filter((q) => q.categoryId === category);
}

/** 确定性伪随机数生成器（LCG），确保单元测试与 A4 组卷可复现 */
function createSeededRng(seed: number): () => number {
  let state = (Math.trunc(seed) ^ 0x9e3779b9) >>> 0;
  if (state === 0) state = 0x6d2b79f5;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function deterministicShuffle<T>(items: readonly T[], seed: number): T[] {
  const copy = [...items];
  const nextRand = createSeededRng(seed);
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRand() * (i + 1));
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}

/**
 * 抽取一轮练习题（支持全部均衡抽题 / 单专题抽题 / 错题优先回炉）。
 * 当筛选为 'all' 时，尽量让 5 大专题均匀分布。
 */
export function pickSpeedSprintRound(options: {
  category: SpeedSprintCategoryFilter;
  count: number;
  seed?: number;
  priorityWrongIds?: readonly string[];
}): SpeedSprintQuestion[] {
  const pool = getSpeedSprintQuestionsByCategory(options.category);
  if (pool.length === 0 || options.count <= 0) return [];

  const targetCount = Math.min(Math.trunc(options.count), pool.length);
  const seed = options.seed ?? 1;
  const wrongSet = new Set(options.priorityWrongIds ?? []);

  const priorityItems = deterministicShuffle(
    pool.filter((q) => wrongSet.has(q.id)),
    seed + 7
  );
  const picked: SpeedSprintQuestion[] = priorityItems.slice(0, targetCount);
  const pickedIds = new Set(picked.map((q) => q.id));

  if (picked.length >= targetCount) {
    return picked;
  }

  if (options.category === 'all') {
    const buckets = SPEED_SPRINT_CATEGORIES.map((cat, idx) =>
      deterministicShuffle(
        pool.filter((q) => q.categoryId === cat.id && !pickedIds.has(q.id)),
        seed * 31 + idx * 17 + 3
      )
    );
    const catOrder = deterministicShuffle(
      SPEED_SPRINT_CATEGORIES.map((_, idx) => idx),
      seed + 97
    );
    let cursor = 0;
    let progressed = true;
    while (picked.length < targetCount && progressed) {
      progressed = false;
      for (const bucketIdx of catOrder) {
        if (picked.length >= targetCount) break;
        const bucket = buckets[bucketIdx];
        if (bucket && cursor < bucket.length) {
          const item = bucket[cursor]!;
          if (!pickedIds.has(item.id)) {
            picked.push(item);
            pickedIds.add(item.id);
            progressed = true;
          }
        }
      }
      cursor += 1;
    }
    return picked;
  }

  const rest = deterministicShuffle(
    pool.filter((q) => !pickedIds.has(q.id)),
    seed + 19
  );
  return [...picked, ...rest].slice(0, targetCount);
}

/**
 * 生成标准 A4 每日速算单（默认 20 题：全部专题时每类均抽 4 题；单专题时补足 20 题或该类全部题）。
 */
export function buildDailyWorksheet(options: {
  category: SpeedSprintCategoryFilter;
  count?: number;
  seed?: number;
  priorityWrongIds?: readonly string[];
}): SpeedSprintQuestion[] {
  const desired = options.count ?? SPEED_SPRINT_WORKSHEET_COUNT;
  const seed = options.seed ?? 1;

  if (options.category === 'all') {
    return pickSpeedSprintRound({
      category: 'all',
      count: desired,
      seed,
      priorityWrongIds: options.priorityWrongIds
    });
  }

  // 单专题下自身有 12 题，若需要 20 题则优先放入本专题全部 12 题，再从其余专题补充综合巩固题
  const primary = pickSpeedSprintRound({
    category: options.category,
    count: desired,
    seed,
    priorityWrongIds: options.priorityWrongIds
  });
  if (primary.length >= desired) {
    return primary;
  }
  const primaryIds = new Set(primary.map((q) => q.id));
  const others = deterministicShuffle(
    SPEED_SPRINT_BANK.filter((q) => !primaryIds.has(q.id)),
    seed + 53
  );
  return [...primary, ...others].slice(0, Math.min(desired, SPEED_SPRINT_BANK.length));
}

/**
 * 判题引擎：
 * - 自动清理空白与中文全角符号；
 * - 对保留小数位数要求末尾 0 的题目（如 4.0 / 10.0）做精确位数检查并给出温和提示；
 * - 常规数值题按精确数值比对（容忍合理浮点表示误差 1e-9）。
 */
export function checkSpeedSprintAnswer(
  question: SpeedSprintQuestion,
  rawInput: string
): SpeedSprintCheckResult {
  const normalized = rawInput
    .trim()
    .replace(/。/g, '.')
    .replace(/\s+/g, '');

  if (!normalized) {
    return { correct: false, normalized: '' };
  }

  if (question.exactTrailingZero) {
    if (normalized === question.answer) {
      return { correct: true, normalized };
    }
    const parsed = Number(normalized);
    if (Number.isFinite(parsed) && Math.abs(parsed - question.numericAnswer) < 1e-9) {
      return {
        correct: false,
        normalized,
        precisionHint: `数值对了！但保留小数位数时末尾的 0 不能省略，应该写 ${question.answer} 哦。`
      };
    }
    return { correct: false, normalized };
  }

  if (normalized === question.answer) {
    return { correct: true, normalized };
  }

  const parsed = Number(normalized);
  if (Number.isFinite(parsed) && Math.abs(parsed - question.numericAnswer) < 1e-9) {
    return { correct: true, normalized };
  }

  return { correct: false, normalized };
}

/**
 * 结算本轮成绩，直接兼容 Stage 1 `recordSpeedSprintResult` 数据契约。
 */
export function computeSpeedSprintSummary(
  records: readonly SpeedSprintAnswerRecord[],
  mode: SpeedSprintMode,
  maxStreak: number
): SpeedSprintSummary {
  const totalCount = records.length;
  const correctCount = records.filter((r) => r.correct).length;
  const accuracy = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;

  let score = 0;
  if (totalCount > 0) {
    if (mode === 'steady') {
      score = accuracy;
    } else {
      const accuracyRate = correctCount / totalCount;
      const volumeRate = Math.min(1, correctCount / 20);
      score =
        correctCount >= 18 && correctCount === totalCount
          ? 100
          : Math.min(100, Math.round(accuracyRate * 70 + volumeRate * 30));
    }
  }

  const starsEarned =
    score >= 85
      ? 2
      : score >= 60 || (totalCount > 0 && correctCount / totalCount >= 0.5)
        ? 1
        : 0;

  const wrongRecords = records.filter((r) => !r.correct);
  const countMap = new Map<SpeedSprintCategoryId, number>();
  for (const rec of wrongRecords) {
    const cid = rec.question.categoryId;
    countMap.set(cid, (countMap.get(cid) ?? 0) + 1);
  }

  const weakCategoryCounts = Array.from(countMap.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([categoryId, wrongCount]) => ({
      categoryId,
      label: getSpeedSprintCategoryMeta(categoryId).label,
      wrongCount
    }));

  const weakCategoryIds = weakCategoryCounts.map((item) => item.categoryId);

  return {
    score,
    streak: Math.max(0, Math.trunc(maxStreak)),
    correctCount,
    totalCount,
    accuracy,
    weakCategoryIds,
    starsEarned,
    wrongRecords,
    weakCategoryCounts
  };
}
