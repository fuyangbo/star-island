/**
 * 四年级人教版数学 17 单元「同源变式题 · 举一反三」离线引擎。
 *
 * 复用 `grade4Units.ts` 中全部 17 个四年级单元 ID（`g4u-u1..g4u-u8`、`g4d-u1..g4d-u9`），
 * 每个单元内置 2 道高质量四年级期末高频同源变式选择题（共 34 道），用于复习页检验孩子是否真懂而非背答案。
 */

import {
  extractGrade4UnitIdsFromKnowledgePoints,
  getGrade4UnitById,
  GRADE4_UNIT_MAP,
  suggestGrade4UnitsFromText,
} from './grade4Units';

export type VariantAnswerIndex = 0 | 1 | 2 | 3;

export interface Grade4VariantQuestion {
  id: string;
  unitId: string;
  unitLabel: string;
  title: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: VariantAnswerIndex;
  hint: string;
  explanation: string;
}

export interface PickVariantInput {
  knowledgePoints?: readonly string[] | null;
  unitIds?: readonly string[] | null;
  stemText?: string | null;
  excludeIds?: readonly string[];
}

function unitLabelOf(unitId: string): string {
  return getGrade4UnitById(unitId)?.label ?? unitId;
}

export const GRADE4_VARIANT_BANK: readonly Grade4VariantQuestion[] = [
  // ==================== 四年级上册（8 单元 × 2 题 = 16 题） ====================
  {
    id: 'g4u-u1-v1',
    unitId: 'g4u-u1',
    unitLabel: unitLabelOf('g4u-u1'),
    title: '大数读法与「0」的规则',
    question: '下面各数中，只读出一个「零」的是哪一个？',
    options: ['5008000', '5080000', '5000808', '5800000'],
    correctIndex: 1,
    hint: '先从右往左每四位画一条分级线，记住「每级末尾的 0 都不读，其他数位连续几个 0 只读一个零」。',
    explanation:
      '5080000 分级为 508|0000，读作「五百零八万」，只读一个零；5008000 读作五百万八千，5800000 读作五百八十万，5000808 读作五百万零八百零八（两个零）。',
  },
  {
    id: 'g4u-u1-v2',
    unitId: 'g4u-u1',
    unitLabel: unitLabelOf('g4u-u1'),
    title: '省略万位尾数反推原数',
    question: '一个整数省略万位后面的尾数约是 30 万，这个数最大可能是多少？',
    options: ['304999', '305000', '299999', '309999'],
    correctIndex: 0,
    hint: '原数要尽量大，一定是「四舍」后得到 30 万；想一想千位最大能填几，后面各位最大填几？',
    explanation:
      '用「四舍」得到 30 万时原数最大：万级是 30，千位最大填 4，百位、十位、个位都填 9，即 304999。305000 五入后会变成 31 万。',
  },
  {
    id: 'g4u-u2-v1',
    unitId: 'g4u-u2',
    unitLabel: unitLabelOf('g4u-u2'),
    title: '长方形面积与公顷换算',
    question: '一块长方形麦田长 400 米、宽 250 米，这块麦田的面积是多少公顷？',
    options: ['1 公顷', '100 公顷', '10 公顷', '1000 公顷'],
    correctIndex: 2,
    hint: '先算出面积是多少平方米，再利用 1 公顷 = 10000 平方米，去掉 4 个 0。',
    explanation:
      '400 × 250 = 100000（平方米）。因为 1 公顷 = 10000 平方米，所以 100000 平方米 = 10 公顷。',
  },
  {
    id: 'g4u-u2-v2',
    unitId: 'g4u-u2',
    unitLabel: unitLabelOf('g4u-u2'),
    title: '平方千米与公顷进率',
    question: '某森林公园占地面积约 6 平方千米，合多少公顷？合多少平方米？',
    options: [
      '60 公顷，600000 平方米',
      '600 公顷，600000 平方米',
      '6000 公顷，6000000 平方米',
      '600 公顷，6000000 平方米',
    ],
    correctIndex: 3,
    hint: '牢记进率：1 平方千米 = 100 公顷，1 公顷 = 10000 平方米，所以 1 平方千米 = 1000000 平方米。',
    explanation:
      '6 平方千米 = 6 × 100 = 600 公顷；600 公顷 = 600 × 10000 = 6000000 平方米。',
  },
  {
    id: 'g4u-u3-v1',
    unitId: 'g4u-u3',
    unitLabel: unitLabelOf('g4u-u3'),
    title: '钟面整点夹角计算',
    question: '钟面上 4 时整，时针和分针形成的较小夹角是多少度？属于什么角？',
    options: ['120°，钝角', '120°，锐角', '90°，直角', '150°，钝角'],
    correctIndex: 0,
    hint: '钟面一圈 360° 平均分成 12 个大格，每 1 大格是 30°；数一数 12 到 4 有几大格。',
    explanation:
      '每大格 360° ÷ 12 = 30°，4 时整时针与分针间隔 4 大格，夹角为 4 × 30° = 120°；大于 90° 且小于 180° 的角是钝角。',
  },
  {
    id: 'g4u-u3-v2',
    unitId: 'g4u-u3',
    unitLabel: unitLabelOf('g4u-u3'),
    title: '平角与折纸求未知角',
    question:
      '把一个角对折后展开，形成的两个相等的角再加上一个 40° 的角，正好拼成一个平角。每个相等的角是多少度？',
    options: ['140°', '70°', '50°', '110°'],
    correctIndex: 1,
    hint: '平角等于 180°，先从 180° 里减去 40°，剩下的度数再平均分成 2 份。',
    explanation:
      '平角是 180°，两个相等的角合起来是 180° - 40° = 140°，所以每个相等的角是 140° ÷ 2 = 70°。',
  },
  {
    id: 'g4u-u4-v1',
    unitId: 'g4u-u4',
    unitLabel: unitLabelOf('g4u-u4'),
    title: '积的变化规律应用',
    question: '已知 25 × 16 = 400，那么 250 × 32 的积是多少？',
    options: ['4000', '800', '8000', '80000'],
    correctIndex: 2,
    hint: '分别看两个因数的变化：25 变成 250 乘了 10，16 变成 32 乘了 2，积要乘几？',
    explanation:
      '一个因数乘 10，另一个因数乘 2，积就乘 10 × 2 = 20，所以 400 × 20 = 8000。',
  },
  {
    id: 'g4u-u4-v2',
    unitId: 'g4u-u4',
    unitLabel: unitLabelOf('g4u-u4'),
    title: '速度时间与路程模型',
    question: '一列高铁的速度是 240 千米/时，连续行驶 15 小时，一共行驶了多少千米？',
    options: ['2640 千米', '3400 千米', '360 千米', '3600 千米'],
    correctIndex: 3,
    hint: '路程 = 速度 × 时间；可以把 15 拆成 10 + 5，也可以列竖式时先算 24 × 15 再补 0。',
    explanation:
      '240 × 15 = 240 × 10 + 240 × 5 = 2400 + 1200 = 3600（千米），注意末尾的 0 不能漏写。',
  },
  {
    id: 'g4u-u5-v1',
    unitId: 'g4u-u5',
    unitLabel: unitLabelOf('g4u-u5'),
    title: '点到直线的距离',
    question:
      '从直线外一点向这条直线画了 4 条线段，长度分别是 6 厘米、8 厘米、5 厘米、9 厘米，其中有一条是垂线段。这个点到这条直线的距离是多少？',
    options: ['5 厘米', '6 厘米', '8 厘米', '9 厘米'],
    correctIndex: 0,
    hint: '回忆定理：从直线外一点到这条直线所画的所有线段中，哪一条最短？',
    explanation:
      '点到直线所画的线段中垂线段最短，它的长度就是点到直线的距离。四条线段中最短的是 5 厘米。',
  },
  {
    id: 'g4u-u5-v2',
    unitId: 'g4u-u5',
    unitLabel: unitLabelOf('g4u-u5'),
    title: '等腰梯形周长反求腰长',
    question:
      '一个等腰梯形的周长是 36 厘米，上底长 6 厘米，下底长 12 厘米，它的一条腰长多少厘米？',
    options: ['18 厘米', '9 厘米', '12 厘米', '6 厘米'],
    correctIndex: 1,
    hint: '等腰梯形的两条腰一样长，先从周长里减去上底和下底，别忘了最后要除以 2。',
    explanation:
      '两腰长度之和 = 36 - 6 - 12 = 18（厘米），因为两条腰相等，所以一条腰长 18 ÷ 2 = 9（厘米）。',
  },
  {
    id: 'g4u-u6-v1',
    unitId: 'g4u-u6',
    unitLabel: unitLabelOf('g4u-u6'),
    title: '除数是两位数：商的位数',
    question: '要使算式 □48 ÷ 35 的商是两位数，□ 里最小可以填几？',
    options: ['2', '3', '4', '5'],
    correctIndex: 2,
    hint: '三位数除以两位数，要使商是两位数，被除数的前两位必须大于或等于除数 35。',
    explanation:
      '被除数前两位是 □4，需满足 □4 ≥ 35。填 3 时 34 < 35（商是一位数）；填 4 时 44 ≥ 35，所以最小填 4。',
  },
  {
    id: 'g4u-u6-v2',
    unitId: 'g4u-u6',
    unitLabel: unitLabelOf('g4u-u6'),
    title: '商不变规律与余数变化',
    question: '因为 47 ÷ 5 = 9……2，所以 470 ÷ 50 的结果是哪一项？',
    options: ['商 9 余 2', '商 90 余 20', '商 90 余 2', '商 9 余 20'],
    correctIndex: 3,
    hint: '被除数和除数同时乘 10，商不变，但是余数会怎样变化？可以用「商 × 除数 + 余数」验算！',
    explanation:
      '被除数和除数同时乘 10，商不变仍是 9，但余数也要乘 10 变成 20。验算：9 × 50 + 20 = 470。',
  },
  {
    id: 'g4u-u7-v1',
    unitId: 'g4u-u7',
    unitLabel: unitLabelOf('g4u-u7'),
    title: '条形统计图：以一当多',
    question:
      '在一幅条形统计图中，纵轴上 3 格表示 15 本图书。如果四（1）班借阅了 40 本图书，在图上应该画几格？',
    options: ['8 格', '5 格', '10 格', '12 格'],
    correctIndex: 0,
    hint: '先算出 1 格代表多少本书，再看 40 本里面包含几个这样的 1 格。',
    explanation: '每格代表 15 ÷ 3 = 5（本），40 本需要画 40 ÷ 5 = 8（格）。',
  },
  {
    id: 'g4u-u7-v2',
    unitId: 'g4u-u7',
    unitLabel: unitLabelOf('g4u-u7'),
    title: '条形统计图半格读数',
    question:
      '一幅条形统计图每 1 格代表 4 人。统计最喜欢的运动时，跳绳画了 7 格，跑步画了 4 格半，跳绳比跑步多多少人？',
    options: ['12 人', '10 人', '8 人', '2.5 人'],
    correctIndex: 1,
    hint: '1 格代表 4 人，半格就代表 2 人；可以分别算出人数再相减。',
    explanation:
      '跳绳有 7 × 4 = 28（人），跑步有 4 × 4 + 2 = 18（人），28 - 18 = 10（人）。',
  },
  {
    id: 'g4u-u8-v1',
    unitId: 'g4u-u8',
    unitLabel: unitLabelOf('g4u-u8'),
    title: '烙饼优化问题',
    question:
      '一只平底锅每次最多只能烙 2 张饼，两面都要烙，每面需要 3 分钟。妈妈要烙 5 张饼，最少需要多少分钟？',
    options: ['18 分钟', '12 分钟', '15 分钟', '30 分钟'],
    correctIndex: 2,
    hint: '前 2 张一起烙，剩下 3 张可以用「交替烙法」让锅里每次都放满 2 张饼不空位。',
    explanation:
      '5 张饼共有 10 个面，每次最多烙 2 面，最少烙 5 次（前 2 张 2 次，后 3 张交替烙 3 次），共 5 × 3 = 15（分钟）。',
  },
  {
    id: 'g4u-u8-v2',
    unitId: 'g4u-u8',
    unitLabel: unitLabelOf('g4u-u8'),
    title: '合理安排沏茶顺序',
    question:
      '小亮帮客人沏茶：烧水 8 分钟，洗水壶 1 分钟，洗茶杯 2 分钟，接水 1 分钟，找茶叶 1 分钟，沏茶 1 分钟。合理安排后最快需要几分钟？',
    options: ['14 分钟', '12 分钟', '10 分钟', '11 分钟'],
    correctIndex: 3,
    hint: '先找出必须先后依次做的步骤，看看在「烧水 8 分钟」期间可以同时做哪些事？',
    explanation:
      '必做主线：洗水壶(1) → 接水(1) → 烧水(8，同时洗茶杯 2 + 找茶叶 1) → 沏茶(1)，共 1 + 1 + 8 + 1 = 11（分钟）。',
  },

  // ==================== 四年级下册（9 单元 × 2 题 = 18 题） ====================
  {
    id: 'g4d-u1-v1',
    unitId: 'g4d-u1',
    unitLabel: unitLabelOf('g4d-u1'),
    title: '含小括号与中括号的四则运算',
    question: '计算 360 ÷ [ (12 + 6) × 2 ] 的正确结果是多少？',
    options: ['10', '40', '15', '20'],
    correctIndex: 0,
    hint: '既有小括号又有中括号时，先算小括号里面的，再算中括号里面的，最后算括号外面的。',
    explanation:
      '先算 12 + 6 = 18，再算中括号内 18 × 2 = 36，最后算 360 ÷ 36 = 10。如果漏掉中括号就会误算成 40。',
  },
  {
    id: 'g4d-u1-v2',
    unitId: 'g4d-u1',
    unitLabel: unitLabelOf('g4d-u1'),
    title: '租船最省钱方案优化',
    question:
      '32 名同学划船，大船限坐 6 人租金 30 元，小船限坐 4 人租金 24 元。怎样租船最省钱？最少需多少元？',
    options: [
      '5 条大船和 1 条小船，174 元',
      '4 条大船和 2 条小船，168 元',
      '6 条大船，180 元',
      '8 条小船，192 元',
    ],
    correctIndex: 1,
    hint: '大船每人 5 元更便宜，先尽量多租大船；如果有空位，试着少租 1 条大船换小船看看能否刚好坐满。',
    explanation:
      '5 条大船坐 30 人余 2 人需加 1 条小船共 174 元（空 2 座）；调整为 4 条大船 + 2 条小船刚好坐满 4×6 + 2×4 = 32 人，花费 4×30 + 2×24 = 168 元最省钱。',
  },
  {
    id: 'g4d-u2-v1',
    unitId: 'g4d-u2',
    unitLabel: unitLabelOf('g4d-u2'),
    title: '根据三视图确定正方体个数',
    question:
      '用同样的小正方体搭一个立体图形，从前面看是横排 3 个正方形，从上面看也是同一行横排 3 个正方形，从左面看是 1 个正方形，一共用了几个小正方体？',
    options: ['4 个', '6 个', '3 个', '2 个'],
    correctIndex: 2,
    hint: '结合三个方向看层数和排数：左面看只有 1 个，说明只有 1 排且只有 1 层。',
    explanation:
      '从上面看确定底层是 1 排 3 个，从前面和左面看都只有 1 层，所以一共恰好是 3 个小正方体。',
  },
  {
    id: 'g4d-u2-v2',
    unitId: 'g4d-u2',
    unitLabel: unitLabelOf('g4d-u2'),
    title: '增减方块与视图变化判断',
    question:
      '把 4 个小正方体横着排成一行，如果在最左边那块的正上方再叠放 1 个小正方体，从哪个方向看到的形状保持不变？',
    options: ['从前面看', '从左面看', '从右面看', '从上面看'],
    correctIndex: 3,
    hint: '想一想新叠上去的那块正方体，从哪个方向看会被它正下面的位置完全重合遮挡？',
    explanation:
      '从前面看左边会变高，从左面或右面看都会变成上下两层；只有从上面看仍是横排 4 个正方形，形状保持不变。',
  },
  {
    id: 'g4d-u3-v1',
    unitId: 'g4d-u3',
    unitLabel: unitLabelOf('g4d-u3'),
    title: '乘法分配律拆数简算',
    question: '运用乘法分配律简便计算 101 × 45，下面哪种变形正确？',
    options: [
      '100 × 45 + 1 × 45 = 4545',
      '100 × 45 + 1 = 4501',
      '100 × 45 + 100 = 4600',
      '100 × 45 - 45 = 4455',
    ],
    correctIndex: 0,
    hint: '把 101 拆成 (100 + 1)，括号里的 100 和 1 都要分别乘 45，可不能漏乘 1 × 45！',
    explanation:
      '101 × 45 = (100 + 1) × 45 = 100 × 45 + 1 × 45 = 4500 + 45 = 4545。',
  },
  {
    id: 'g4d-u3-v2',
    unitId: 'g4d-u3',
    unitLabel: unitLabelOf('g4d-u3'),
    title: '乘法结合律黄金凑整',
    question: '用简便方法计算 125 × 32 × 25，结果是多少？',
    options: ['10000', '100000', '1100', '20000'],
    correctIndex: 1,
    hint: '看见 125 找 8，看见 25 找 4，把 32 拆成 8 × 4，再把两组结果相乘（不是相加哦）。',
    explanation:
      '125 × 32 × 25 = (125 × 8) × (4 × 25) = 1000 × 100 = 100000。',
  },
  {
    id: 'g4d-u4-v1',
    unitId: 'g4d-u4',
    unitLabel: unitLabelOf('g4d-u4'),
    title: '小数点移动引起大小变化',
    question: '把 0.365 的小数点先向右移动两位，再向左移动一位，得到的新数是多少？',
    options: ['36.5', '0.0365', '3.65', '365'],
    correctIndex: 2,
    hint: '先右移两位再左移一位，合起来相当于小数点往哪个方向移动了几位？',
    explanation:
      '0.365 小数点向右移动两位是 36.5，再向左移动一位是 3.65（相当于向右移动一位，扩大到原来的 10 倍）。',
  },
  {
    id: 'g4d-u4-v2',
    unitId: 'g4d-u4',
    unitLabel: unitLabelOf('g4d-u4'),
    title: '小数近似数与末尾 0 保留',
    question: '把 9.964 精确到十分位，约是多少？',
    options: ['9.9', '10', '9.96', '10.0'],
    correctIndex: 3,
    hint: '精确到十分位要看百分位上的数字 6，连续进位后，表示精确度的十分位「0」能省略吗？',
    explanation:
      '精确到十分位看百分位 6 ≥ 5 向前进 1，9.9 + 0.1 = 10.0。在表示近似数时，小数末尾的 0 表示精确到十分位，不能去掉。',
  },
  {
    id: 'g4d-u5-v1',
    unitId: 'g4d-u5',
    unitLabel: unitLabelOf('g4d-u5'),
    title: '等腰三角形内角和计算',
    question: '一个等腰三角形的一个底角是 55°，它的顶角是多少度？',
    options: ['70°', '125°', '62.5°', '55°'],
    correctIndex: 0,
    hint: '等腰三角形的两个底角相等，三个内角的和是 180°。',
    explanation:
      '两个底角都是 55°，所以顶角 = 180° - 55° × 2 = 180° - 110° = 70°。',
  },
  {
    id: 'g4d-u5-v2',
    unitId: 'g4d-u5',
    unitLabel: unitLabelOf('g4d-u5'),
    title: '三角形三边关系最短边',
    question:
      '用三根小棒围成一个三角形，已知两根长分别是 4 厘米和 9 厘米，第三根小棒（整厘米数）最短是多少厘米？',
    options: ['5 厘米', '6 厘米', '7 厘米', '12 厘米'],
    correctIndex: 1,
    hint: '三角形任意两边之和必须「严格大于」第三边，想一想 4 + 5 与 9 的大小关系！',
    explanation:
      '第三边要大于 9 - 4 = 5（厘米）且小于 9 + 4 = 13（厘米）。5 厘米时 4 + 5 = 9 围不成三角形，所以最短的整厘米数是 6 厘米。',
  },
  {
    id: 'g4d-u6-v1',
    unitId: 'g4d-u6',
    unitLabel: unitLabelOf('g4d-u6'),
    title: '整数减两位小数连续退位',
    question: '计算 10 - 3.65 的正确结果是多少？',
    options: ['7.35', '7.65', '6.35', '6.45'],
    correctIndex: 2,
    hint: '把 10 改写成 10.00 对齐小数点再相减，算完后用加法 3.65 + 结果 = 10 验算！',
    explanation:
      '10.00 - 3.65 = 6.35。验算：6.35 + 3.65 = 10.00，注意十分位和个位连续退位不要漏减 1。',
  },
  {
    id: 'g4d-u6-v2',
    unitId: 'g4d-u6',
    unitLabel: unitLabelOf('g4d-u6'),
    title: '小数连减凑整找零',
    question:
      '小红拿 20 元买了一本 8.45 元的故事书和一支 3.55 元的彩笔，应找回多少元？',
    options: ['11.55 元', '9 元', '12 元', '8 元'],
    correctIndex: 3,
    hint: '先看看 8.45 和 3.55 合起来是不是正好凑成整数，最后一定要看清题目问的是「找回多少元」。',
    explanation:
      '一共花了 8.45 + 3.55 = 12（元），应找回 20 - 12 = 8（元）。',
  },
  {
    id: 'g4d-u7-v1',
    unitId: 'g4d-u7',
    unitLabel: unitLabelOf('g4d-u7'),
    title: '常见图形对称轴条数比较',
    question: '下面四种平面图形中，对称轴条数最多的是哪一个？',
    options: ['正方形', '长方形（邻边不等）', '等边三角形', '等腰梯形'],
    correctIndex: 0,
    hint: '动手在脑海里对折试一试：长方形 2 条、等腰梯形 1 条、等边三角形 3 条、正方形有几条？',
    explanation:
      '正方形有 4 条对称轴（横、竖及两条对角线），等边三角形有 3 条，一般长方形有 2 条，等腰梯形有 1 条，所以正方形最多。',
  },
  {
    id: 'g4d-u7-v2',
    unitId: 'g4d-u7',
    unitLabel: unitLabelOf('g4d-u7'),
    title: '平移割补法求不规则面积',
    question:
      '把一个长 6 厘米、宽 4 厘米的长方形左侧挖去一个半圆，又在右侧恰好补上同样大小的半圆，这个新图形的面积是多少平方厘米？',
    options: ['20 平方厘米', '24 平方厘米', '12 平方厘米', '48 平方厘米'],
    correctIndex: 1,
    hint: '把右侧凸出的半圆向左平移，看看能不能严丝合缝地填回左侧缺口？',
    explanation:
      '通过平移割补，右侧半圆正好补全左侧半圆，拼成原来的长方形，面积 = 6 × 4 = 24（平方厘米）。',
  },
  {
    id: 'g4d-u8-v1',
    unitId: 'g4d-u8',
    unitLabel: unitLabelOf('g4d-u8'),
    title: '已知平均数反求单项成绩',
    question:
      '小宇三次数学测验的平均分是 92 分，其中前两次分别考了 89 分和 93 分，第三次他考了多少分？',
    options: ['91 分', '92 分', '94 分', '96 分'],
    correctIndex: 2,
    hint: '先用「平均分 × 次数」算出三次的总分，再减去前两次的分数。',
    explanation:
      '三次总分 = 92 × 3 = 276（分），第三次成绩 = 276 - 89 - 93 = 94（分）。',
  },
  {
    id: 'g4d-u8-v2',
    unitId: 'g4d-u8',
    unitLabel: unitLabelOf('g4d-u8'),
    title: '理解平均数的统计意义',
    question:
      '四（2）班游泳队队员的平均身高是 142 厘米，下面说法一定正确的是哪一项？',
    options: [
      '每位队员的身高都是 142 厘米',
      '队里不可能有身高 135 厘米的队员',
      '最高队员的身高一定是 142 厘米',
      '队里可能有高于 142 厘米的队员，也可能有低于 142 厘米的队员',
    ],
    correctIndex: 3,
    hint: '平均数反映的是一组数据的整体平均水平，就像「移多补少」后的结果，不是每个人都相等。',
    explanation:
      '平均数位于最大值和最小值之间，队里完全可能既有高于 142 厘米的队员，也有低于 142 厘米的队员。',
  },
  {
    id: 'g4d-u9-v1',
    unitId: 'g4d-u9',
    unitLabel: unitLabelOf('g4d-u9'),
    title: '鸡兔同笼假设法求兔数',
    question:
      '笼子里有鸡和兔共 12 只，数一数一共有 34 条腿，笼子里有多少只兔？',
    options: ['5 只', '7 只', '6 只', '10 只'],
    correctIndex: 0,
    hint: '假设 12 只全是鸡，会比 34 条腿少几条？每把 1 只鸡换成 1 只兔，腿数会增加 2 条。',
    explanation:
      '假设全是鸡共有 12 × 2 = 24 条腿，少了 34 - 24 = 10 条腿，兔有 10 ÷ (4 - 2) = 5（只）。验算：5×4 + 7×2 = 34 条腿。',
  },
  {
    id: 'g4d-u9-v2',
    unitId: 'g4d-u9',
    unitLabel: unitLabelOf('g4d-u9'),
    title: '鸡兔同笼变形：答对得分答错扣分',
    question:
      '数学竞赛共 10 道题，每答对 1 题得 5 分，每答错 1 题倒扣 2 分。乐乐得了 36 分，她答对了多少道题？',
    options: ['7 题', '8 题', '6 题', '2 题'],
    correctIndex: 1,
    hint: '注意陷阱：答错 1 题不仅拿不到 5 分还要倒扣 2 分，与答对相比一共少得 5 + 2 = 7 分！',
    explanation:
      '假设全对得 50 分，少得 50 - 36 = 14 分；每错 1 题少得 5 + 2 = 7 分，答错 14 ÷ 7 = 2 题，答对 10 - 2 = 8 题。验算：8×5 - 2×2 = 36 分。',
  },
] as const;

const VARIANTS_BY_UNIT: ReadonlyMap<string, readonly Grade4VariantQuestion[]> =
  (() => {
    const grouped = new Map<string, Grade4VariantQuestion[]>();
    for (const q of GRADE4_VARIANT_BANK) {
      const bucket = grouped.get(q.unitId);
      if (bucket) {
        bucket.push(q);
      } else {
        grouped.set(q.unitId, [q]);
      }
    }
    return grouped;
  })();

/** 兜底高频计算与易错单元池（无单元标签且无法从题干推断时使用） */
const FALLBACK_HIGH_FREQ_UNIT_IDS = [
  'g4d-u3',
  'g4u-u4',
  'g4u-u6',
  'g4d-u6',
  'g4d-u1',
] as const;

/**
 * 获取指定四年级单元（如 `g4u-u1`、`g4d-u9`）下的全部同源变式题。
 */
export function getVariantQuestionsForUnit(
  unitId: string,
): Grade4VariantQuestion[] {
  if (typeof unitId !== 'string') return [];
  const normalized = unitId.trim().toLowerCase();
  return [...(VARIANTS_BY_UNIT.get(normalized) ?? [])];
}

function resolveCandidateUnitIds(input: PickVariantInput): string[] {
  const candidates: string[] = [];
  const pushUnique = (uid: string) => {
    const normalized = uid.trim().toLowerCase();
    if (GRADE4_UNIT_MAP.has(normalized) && !candidates.includes(normalized)) {
      candidates.push(normalized);
    }
  };

  // 1. 显式 unitIds 优先
  if (Array.isArray(input.unitIds)) {
    for (const uid of input.unitIds) {
      if (typeof uid === 'string') pushUnique(uid);
    }
  }

  // 2. 错题已打标的 knowledgePoints 匹配
  for (const uid of extractGrade4UnitIdsFromKnowledgePoints(
    input.knowledgePoints,
  )) {
    pushUnique(uid);
  }

  // 3. 若未打标，按题干文本智能推断四年级单元
  if (candidates.length === 0 && typeof input.stemText === 'string') {
    for (const meta of suggestGrade4UnitsFromText(input.stemText, 2)) {
      pushUnique(meta.id);
    }
  }

  // 4. 仍无命中时兜底挑选四年级高频计算与易错变式
  if (candidates.length === 0) {
    for (const uid of FALLBACK_HIGH_FREQ_UNIT_IDS) {
      pushUnique(uid);
    }
  }

  return candidates;
}

/**
 * 为一道错题智能挑选同源变式题，支持通过 `excludeIds` 实现「换一道同源变式」循环轮换。
 */
export function pickVariantForMistake(
  input: PickVariantInput,
): Grade4VariantQuestion {
  const excludeList = Array.isArray(input.excludeIds)
    ? input.excludeIds.filter((id): id is string => typeof id === 'string')
    : [];
  const excludeSet = new Set(excludeList);

  const unitIds = resolveCandidateUnitIds(input);
  const pool: Grade4VariantQuestion[] = [];
  for (const uid of unitIds) {
    for (const q of getVariantQuestionsForUnit(uid)) {
      pool.push(q);
    }
  }

  const effectivePool = pool.length > 0 ? pool : [...GRADE4_VARIANT_BANK];

  // 优先返回尚未做过的变式题
  const fresh = effectivePool.find((q) => !excludeSet.has(q.id));
  if (fresh) return fresh;

  // 若池中全部已轮换过，尽量避免与最近一道（excludeList 末尾）重复
  const lastId = excludeList[excludeList.length - 1];
  if (lastId && effectivePool.length > 1) {
    const alternative = effectivePool.find((q) => q.id !== lastId);
    if (alternative) return alternative;
  }

  return effectivePool[0]!;
}
