/**
 * 羊驼学习机 v16 · 四年级数学实操双教具「动态量角器 + 四则括号手术台与小数搬家」
 *
 * 覆盖人教版四年级必考重难点 15 关（ID 严格为 angcalc-*）：
 *  - 专项一 angle（5 关，四上第 3 单元）：动态透明量角器防内外圈读反 + 钟面整点/半点夹角
 *  - 专项二 order（5 关，四下第 1 单元）：四则混合运算「括号手术台」（小括号、中括号、先乘除后加减、同级从左往右）
 *  - 专项三 decimal-shift（5 关，四下第 4 单元）：小数点左右搬家数位滑轨与名数换算
 *
 * 所有量角器读数、钟面夹角、四则运算逐步归约及小数点整数/字符串精确移位结果均由导出纯函数实时计算，拒绝手算死数据与 JS 浮点尾差！
 */

export type AngleCalcCategory = 'angle' | 'order' | 'decimal-shift';

export interface AngleCalcCategoryMeta {
  id: AngleCalcCategory;
  label: string;
  shortLabel: string;
  unitBadge: string;
  description: string;
}

export interface AngleCalcStep1Option {
  id: 'a' | 'b' | 'c';
  label: string;
  isCorrect: boolean;
  feedback: string;
}

// ==================== 视觉教具数据结构 ====================

export interface ProtractorVisual {
  kind: 'protractor';
  /** 角的终边在标准半圆（右侧0°→左侧180°）上的逆时针角度位置（0..180） */
  rayAngleDeg: number;
  /** 角的一条始边对齐哪一侧的 0° 刻度线：'right' 读内圈，'left' 读外圈 */
  zeroSide: 'right' | 'left';
  /** 初始量角器相对角的偏转角（非 0，方便孩子练习旋转对齐） */
  initialProtractorTilt: number;
  /** 初始中心点偏移（px），方便孩子点击「对齐中心点」 */
  initialCenterOffset: { dx: number; dy: number };
  /** 角的名称标注，如 ∠1 */
  angleName: string;
}

export interface ClockAngleVisual {
  kind: 'clock-angle';
  /** 目标时刻：小时（1..12） */
  targetHour: number;
  /** 目标时刻：分钟（0..59） */
  targetMinute: number;
  /** 初始表盘展示的时刻（绝不与目标时刻相同，鼓励动手拨针） */
  initialHour: number;
  initialMinute: number;
  /** 时刻中文描述，如 "4:00" 或 "2:30" */
  timeLabel: string;
}

export type OrderOp = '+' | '-' | '×' | '÷';

export interface OrderChunkItem {
  id: string;
  text: string;
  isTarget: boolean;
  nudgeText: string;
}

export interface OrderStepSpec {
  id: string;
  /** 本层完整算式展示文本 */
  expressionBefore: string;
  /** 应该先算的子算式文本 */
  highlightExpr: string;
  /** 左操作数 */
  left: number;
  /** 运算符 */
  op: OrderOp;
  /** 右操作数 */
  right: number;
  /** 运算顺序法则说明 */
  ruleTag: string;
  /** 括号手术台可供点选的算式片段（不含最终答案剧透） */
  clickableChunks: readonly OrderChunkItem[];
}

export interface OrderSurgeryVisual {
  kind: 'order-surgery';
  /** 原始完整算式 */
  rawExpression: string;
  /** 逐层运算步骤（由 evaluateOrderSteps 纯函数实时验算） */
  steps: readonly OrderStepSpec[];
}

export interface DecimalShiftVisual {
  kind: 'decimal-shift';
  /** 初始数值（精确字符串，防止浮点误差） */
  baseNum: string;
  /** 净移位 10 的幂次：正数右移（×10^k），负数左移（÷10^|k|） */
  power10: number;
  /** 操作描述标签（不含答案） */
  operationLabel: string;
  /** 是否名数换算题，若是则标注源单位与目标单位及进率说明 */
  unitConversion?: {
    fromUnit: string;
    toUnit: string;
    rateText: string;
  };
}

export type AngleCalcVisualSpec =
  | ProtractorVisual
  | ClockAngleVisual
  | OrderSurgeryVisual
  | DecimalShiftVisual;

export interface AngleCalcMistakeTip {
  /** 匹配的典型错答字符串（会按规范化数值比对） */
  valueText: string;
  feedback: string;
}

export interface AngleCalcLevel {
  id: string;
  category: AngleCalcCategory;
  categoryLabel: string;
  unitLabel: string;
  title: string;
  cardPreview: string;
  story: string;
  visual: AngleCalcVisualSpec;
  assistBtnLabel: string;
  assistActiveLabel: string;
  step1Prompt: string;
  step1Options: [AngleCalcStep1Option, AngleCalcStep1Option, AngleCalcStep1Option];
  step2Label: string;
  step2Unit: string;
  step2Placeholder: string;
  /** 是否允许数字小键盘输入小数点 */
  allowDecimal: boolean;
  answerValue: number;
  answerText: string;
  verifiedFormula: string;
  stars: number;
  step1ErrorTag: string;
  step2ErrorTag: string;
  hint: string;
  commonMistakes: readonly AngleCalcMistakeTip[];
  breakdownSteps: readonly string[];
}

export interface AngleCalcAnswerCheck {
  ok: boolean;
  empty?: boolean;
  invalid?: boolean;
  userText: string;
  feedback: string;
}

export const ANGLE_CALC_CATEGORIES: readonly AngleCalcCategoryMeta[] = [
  {
    id: 'angle',
    label: '四上·动态量角器与钟面夹角',
    shortLabel: '量角与钟面',
    unitBadge: '四上第 3 单元',
    description: '透明双圈量角器对齐旋转防内外圈读反，拨动钟面指针直观数出整点与半点夹角'
  },
  {
    id: 'order',
    label: '四下·四则运算括号手术台',
    shortLabel: '括号手术台',
    unitBadge: '四下第 1 单元',
    description: '逐层点选先算片段并画下划线，攻克小括号、中括号、先乘除后加减与同级从左往右'
  },
  {
    id: 'decimal-shift',
    label: '四下·小数点搬家与名数换算',
    shortLabel: '小数点搬家',
    unitBadge: '四下第 4 单元',
    description: '数位滑轨动画演示小数点左右跳跃与补 0 / 去 0，秒杀吨与千克、厘米与米换算'
  }
] as const;

// ==================== 核心纯数学真值函数 ====================

export interface ProtractorReadingResult {
  /** 准确读出的角度（0..180） */
  readingDeg: number;
  /** 读反另一圈时容易误读成的互补角度 */
  oppositeScaleDeg: number;
  /** 应该读取哪一圈刻度 */
  activeRing: 'inner' | 'outer';
  /** 角的分类 */
  angleType: '锐角' | '直角' | '钝角' | '平角';
}

/**
 * 专项一纯函数 A：计算半圆透明量角器的准确读数与易错反圈读数
 * - 标准小学量角器：内圈 0° 在右侧（逆时针 0°→180°），外圈 0° 在左侧（顺时针 0°→180°）。
 * - rayAngleDeg 为终边在标准数学半圆坐标（右侧=0°，左侧=180°）上的角度。
 * - zeroSide === 'right' 时始边压在右 0° 线，必须读内圈；zeroSide === 'left' 时始边压在左 0° 线，必须读外圈。
 */
export function computeProtractorReading(
  rayAngleDeg: number,
  zeroSide: 'right' | 'left'
): ProtractorReadingResult {
  const clamped = Math.max(0, Math.min(180, Math.round(rayAngleDeg)));
  const activeRing: 'inner' | 'outer' = zeroSide === 'right' ? 'inner' : 'outer';
  const readingDeg = zeroSide === 'right' ? clamped : 180 - clamped;
  const oppositeScaleDeg = 180 - readingDeg;

  let angleType: '锐角' | '直角' | '钝角' | '平角';
  if (readingDeg < 90) {
    angleType = '锐角';
  } else if (readingDeg === 90) {
    angleType = '直角';
  } else if (readingDeg < 180) {
    angleType = '钝角';
  } else {
    angleType = '平角';
  }

  return {
    readingDeg,
    oppositeScaleDeg,
    activeRing,
    angleType
  };
}

/**
 * 专项一纯函数 B：精确计算 12 小时制钟面时针与分针的小夹角（<= 180°）
 * - 时针每小时走 30°，每分钟走 0.5°
 * - 分针每分钟走 6°
 */
export function computeClockHandsAngle(hour: number, minute: number): number {
  const normalizedHour = ((hour % 12) + 12) % 12;
  const normalizedMinute = ((minute % 60) + 60) % 60;
  const hourDeg = normalizedHour * 30 + normalizedMinute * 0.5;
  const minuteDeg = normalizedMinute * 6;
  const rawDiff = Math.abs(hourDeg - minuteDeg) % 360;
  const smallAngle = rawDiff > 180 ? 360 - rawDiff : rawDiff;
  return Number(smallAngle.toFixed(4));
}

export interface OrderEvalResult {
  stepValues: number[];
  finalValue: number;
}

/**
 * 专项二纯函数：逐步验算四则混合运算手术台步骤列表
 */
export function evaluateOrderSteps(steps: readonly OrderStepSpec[]): OrderEvalResult {
  if (steps.length === 0) {
    throw new Error('运算步骤不能为空');
  }
  const stepValues: number[] = [];
  for (const step of steps) {
    let val: number;
    switch (step.op) {
      case '+':
        val = step.left + step.right;
        break;
      case '-':
        val = step.left - step.right;
        break;
      case '×':
        val = step.left * step.right;
        break;
      case '÷':
        if (step.right === 0) {
          throw new Error(`步骤 ${step.id} 出现除数为 0`);
        }
        val = step.left / step.right;
        break;
    }
    stepValues.push(val);
  }
  return {
    stepValues,
    finalValue: stepValues[stepValues.length - 1] ?? 0
  };
}

/**
 * 专项三纯函数：使用纯字符串/整数精确移位实现小数点左右搬家
 * - power10 > 0：小数点向右移动 power10 位（× 10^power10）
 * - power10 < 0：小数点向左移动 |power10| 位（÷ 10^|power10|）
 * - 彻底避免 JS 二进制浮点精度尾差（如 0.45 * 100 或 3.05 * 1000 或 0.036）
 */
export function shiftDecimalByPower(baseNum: number | string, power10: number): string {
  const raw = String(baseNum).trim();
  if (!/^-?\d+(\.\d+)?$/.test(raw)) {
    throw new Error(`非法数字输入：${raw}`);
  }
  if (!Number.isInteger(power10)) {
    throw new Error(`移位幂次必须为整数：${power10}`);
  }

  const isNegative = raw.startsWith('-');
  const unsigned = isNegative ? raw.slice(1) : raw;
  const [intPartRaw = '0', fracPartRaw = ''] = unsigned.split('.');

  const digits = intPartRaw + fracPartRaw;
  // 若全为 0，直接返回 '0'
  if (/^0+$/.test(digits)) {
    return '0';
  }

  const dotPos = intPartRaw.length + power10;
  let intStr: string;
  let fracStr: string;

  if (dotPos <= 0) {
    intStr = '0';
    fracStr = '0'.repeat(-dotPos) + digits;
  } else if (dotPos >= digits.length) {
    intStr = digits + '0'.repeat(dotPos - digits.length);
    fracStr = '';
  } else {
    intStr = digits.slice(0, dotPos);
    fracStr = digits.slice(dotPos);
  }

  // 规范化：去除整数部分多余前导 0，去除小数部分末尾多余 0
  intStr = intStr.replace(/^0+(?=\d)/, '') || '0';
  fracStr = fracStr.replace(/0+$/, '');

  const result = fracStr.length > 0 ? `${intStr}.${fracStr}` : intStr;
  return isNegative && result !== '0' ? `-${result}` : result;
}

/**
 * 统一计算任意关卡的真实标准答案字符串与数值
 */
export function computeAngleCalcTruth(visual: AngleCalcVisualSpec): {
  answerText: string;
  answerValue: number;
} {
  switch (visual.kind) {
    case 'protractor': {
      const res = computeProtractorReading(visual.rayAngleDeg, visual.zeroSide);
      return { answerText: String(res.readingDeg), answerValue: res.readingDeg };
    }
    case 'clock-angle': {
      const deg = computeClockHandsAngle(visual.targetHour, visual.targetMinute);
      return { answerText: String(deg), answerValue: deg };
    }
    case 'order-surgery': {
      const evaluated = evaluateOrderSteps(visual.steps);
      return { answerText: String(evaluated.finalValue), answerValue: evaluated.finalValue };
    }
    case 'decimal-shift': {
      const shifted = shiftDecimalByPower(visual.baseNum, visual.power10);
      return { answerText: shifted, answerValue: Number(shifted) };
    }
  }
}

/**
 * 规范化数字输入文本用于比对（支持整数与小数）
 */
function normalizeNumericText(raw: string): string {
  const cleaned = raw.trim().replace(/^0+(?=\d)/, '');
  if (!cleaned.includes('.')) return cleaned || '0';
  const [i = '0', f = ''] = cleaned.split('.');
  const normInt = i.replace(/^0+(?=\d)/, '') || '0';
  const normFrac = f.replace(/0+$/, '');
  return normFrac ? `${normInt}.${normFrac}` : normInt;
}

/**
 * 统一判题引擎：优先精准命中易错反馈，绝不剧透标准答案
 */
export function evaluateAngleCalcAnswer(
  level: AngleCalcLevel,
  rawInput: string
): AngleCalcAnswerCheck {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      ok: false,
      empty: true,
      userText: '',
      feedback: '先点击下方数字键盘输入结果，再点「提交验证」哦！'
    };
  }

  const pattern = level.allowDecimal ? /^\d+(\.\d+)?$/ : /^\d+$/;
  if (!pattern.test(trimmed)) {
    return {
      ok: false,
      invalid: true,
      userText: trimmed,
      feedback: level.allowDecimal
        ? '请输入规范的正数或小数（如 4.8 或 0.036），不要有多余小数点哦！'
        : '这一关的结果是整数，请用下方数字键盘输入整数哦！'
    };
  }

  // 严格完全匹配（最简形式）
  if (trimmed === level.answerText) {
    return {
      ok: true,
      userText: trimmed,
      feedback: `太棒了！${level.verifiedFormula}`
    };
  }

  // 检查是否数值相等但未去掉小数末尾多余的 0（例如把 4.8 写成了 4.80）
  const normalizedUser = normalizeNumericText(trimmed);
  if (normalizedUser === level.answerText) {
    return {
      ok: false,
      userText: trimmed,
      feedback:
        '数值完全算对啦！再往前迈一小步：根据小数的性质，把小数末尾多余的 0 去掉，写成最简形式再提交吧！'
    };
  }

  // 命中典型易错答，给出精准温暖且不剧透的纠偏提示
  for (const tip of level.commonMistakes) {
    if (trimmed === tip.valueText || normalizedUser === normalizeNumericText(tip.valueText)) {
      return {
        ok: false,
        userText: trimmed,
        feedback: tip.feedback
      };
    }
  }

  return {
    ok: false,
    userText: trimmed,
    feedback: `再核对一下哦！你输入的是 ${trimmed}${level.step2Unit ? ` ${level.step2Unit}` : ''}，可以回到上方教具再动手验证一遍，或点开「思路锦囊」看看线索。`
  };
}

// ==================== 15 关真实教材级关卡库（3 大专项 × 5 关） ====================
// Step 1 正确选项索引分布严格校验：
//   angle (5关):   A(0), B(1), C(2), A(0), B(1)  -> [2, 2, 1]
//   order (5关):   C(2), A(0), B(1), C(2), A(0)  -> [2, 1, 2]
//   decimal (5关): B(1), C(2), A(0), B(1), C(2)  -> [1, 2, 2]
//   全局总计 (15关): A=5, B=5, C=5 -> 严格 [5, 5, 5]！

interface LevelSeed extends Omit<AngleCalcLevel, 'answerValue' | 'answerText'> {}

function buildLevel(seed: LevelSeed): AngleCalcLevel {
  const { answerText, answerValue } = computeAngleCalcTruth(seed.visual);
  return {
    ...seed,
    answerValue,
    answerText
  };
}

export const ANGLE_CALC_LEVELS: readonly AngleCalcLevel[] = [
  // ==================== 专项一：动态透明量角器防读反 & 钟面夹角（5 关） ====================
  buildLevel({
    id: 'angcalc-angle-1',
    category: 'angle',
    categoryLabel: '四上·量角器防读反',
    unitLabel: '四上第 3 单元·角的度量',
    title: '右侧 0° 起量：抓出内圈锐角',
    cardPreview: '透明量角器 · 中心与右 0° 对齐',
    story:
      '小羊驼想量出木工三角架上 ∠1 的度数。先点「对齐中心点」并旋转量角器，让角的一条底边稳稳压在右侧 0° 刻度线上，再看看另一条边指向哪一圈！',
    visual: {
      kind: 'protractor',
      rayAngleDeg: 65,
      zeroSide: 'right',
      initialProtractorTilt: 15,
      initialCenterOffset: { dx: 18, dy: -12 },
      angleName: '∠1'
    },
    assistBtnLabel: '✨ 标出 0° 起始方向与开口弧',
    assistActiveLabel: '收起 0° 起始方向引导',
    step1Prompt: '第 1 步（防读反判断）：∠1 的底边压在量角器右侧的 0° 刻度线上，应该读哪一圈刻度？',
    step1Options: [
      {
        id: 'a',
        label: '读内圈刻度（右侧 0° 在内圈，开口小于 90° 是锐角）',
        isCorrect: true,
        feedback: '判断太准了！点对点、线对边，0° 刻度在内圈，就顺着内圈从小往大读！'
      },
      {
        id: 'b',
        label: '读外圈刻度（外圈数字排在最外面更好看）',
        isCorrect: false,
        feedback: '小心掉进“内外圈看反”陷阱！右侧底边对着的是内圈 0°，外圈在右侧可是 180° 哦。'
      },
      {
        id: 'c',
        label: '两圈数字加起来除以 2 就是准确度数',
        isCorrect: false,
        feedback: '内圈与外圈同一条刻度线相加永远等于 180°，除以 2 只会得到 90°，不是 ∠1 的真实大小哦。'
      }
    ],
    step2Label: '读出 ∠1 的准确度数',
    step2Unit: '°',
    step2Placeholder: '输入内圈读出的度数',
    allowDecimal: false,
    verifiedFormula: '∠1 始边压右侧内圈 0°，终边指内圈 60° 与 70° 正中间 = 65°（锐角）',
    stars: 2,
    step1ErrorTag: '量角器内外圈起量选错',
    step2ErrorTag: '量角器读数看反或读偏',
    hint: '先把量角器对齐顶点与右侧 0° 线，再点「高亮内圈」，看看红色射线正好落在内圈 60° 和 70° 之间的中长刻度线上！',
    commonMistakes: [
      {
        valueText: '115',
        feedback: '哎呀，你读到外圈去了！∠1 明显比直角（90°）小，是个锐角，请切换高亮「内圈」再从右侧 0° 往里数！'
      },
      {
        valueText: '60',
        feedback: '很接近了！再仔细看看射线是不是越过了 60°，正好落在了 60° 和 70° 中间那条半格刻度线上？'
      },
      {
        valueText: '70',
        feedback: '多读了半格哦！射线还在 70° 前面一点点，落在 60° 与 70° 正中间！'
      }
    ],
    breakdownSteps: [
      '量角三步口诀：中心对顶点，0° 刻度线对一边，另一边看刻度。',
      '右侧 0° 在内圈，顺着内圈数到 60° 再多 5 小格，就是 65°。',
      '复查验证：65° < 90°，与眼睛看到的锐角大小完全吻合！'
    ]
  }),

  buildLevel({
    id: 'angcalc-angle-2',
    category: 'angle',
    categoryLabel: '四上·量角器防读反',
    unitLabel: '四上第 3 单元·角的度量',
    title: '左侧 0° 起量：开口朝左看外圈',
    cardPreview: '透明量角器 · 左侧外圈 0° 易错关',
    story:
      '这个风筝支架的 ∠2 开口朝向左边！把量角器对齐后，底边正好压在左侧的 0° 刻度线上。很多同学一习惯就读了内圈，这次你能稳稳避开陷阱吗？',
    visual: {
      kind: 'protractor',
      rayAngleDeg: 125,
      zeroSide: 'left',
      initialProtractorTilt: -10,
      initialCenterOffset: { dx: -16, dy: -10 },
      angleName: '∠2'
    },
    assistBtnLabel: '✨ 标出左侧 0° 起量箭头',
    assistActiveLabel: '收起左侧 0° 起量引导',
    step1Prompt: '第 1 步（先估后量）：∠2 的底边压在左侧 0° 线上，开口比直角小，应该看哪一圈？',
    step1Options: [
      {
        id: 'a',
        label: '看内圈刻度（因为左侧内圈数字比较大）',
        isCorrect: false,
        feedback: '左侧内圈标的是 180°，不是从 0° 开始的！量角一定要从压住的那条 0° 刻度线数起。'
      },
      {
        id: 'b',
        label: '看外圈刻度（左侧 0° 在外圈，从左向右顺时针数）',
        isCorrect: true,
        feedback: '非常机智！左侧 0° 在外圈，而且眼睛一看 ∠2 小于 90° 是锐角，选外圈绝不会读反！'
      },
      {
        id: 'c',
        label: '开口朝左的角没办法用半圆量角器量',
        isCorrect: false,
        feedback: '半圆量角器之所以印了两圈数字，正是为了不管是朝右还是朝左的角都能直接从 0° 量起！'
      }
    ],
    step2Label: '读出 ∠2 的准确度数',
    step2Unit: '°',
    step2Placeholder: '输入外圈读出的度数',
    allowDecimal: false,
    verifiedFormula: '∠2 始边压左侧外圈 0°，终边指外圈 50° 与 60° 正中间 = 55°（锐角）',
    stars: 2,
    step1ErrorTag: '开口朝左误读内圈',
    step2ErrorTag: '外圈刻度读数偏差',
    hint: '对齐中心并把量角器旋正后，点「高亮外圈」，从左侧 0° 顺时针数过 50° 再多半大格（5小格）！',
    commonMistakes: [
      {
        valueText: '125',
        feedback: '被内圈骗到啦！125° 是钝角，但图里的 ∠2 明显比直角 90° 小得多，快切到「高亮外圈」从左 0° 重新读！'
      },
      {
        valueText: '50',
        feedback: '再细看 50° 到 60° 之间，射线指在正中间的中长刻度线上，比 50° 多了 5° 哦！'
      },
      {
        valueText: '60',
        feedback: '稍微数多了一点点，射线还没到外圈 60°，正好停在 50° 和 60° 正中间！'
      }
    ],
    breakdownSteps: [
      '先目测估角：∠2 开口小于直角，一定是小于 90° 的锐角。',
      '左侧底边压住外圈 0°，顺着外圈向右数到 50° 与 60° 正中，即 55°。',
      '如果误读成 125°（180° - 55°），立刻用“锐角应小于 90°”就能一秒纠错！'
    ]
  }),

  buildLevel({
    id: 'angcalc-angle-3',
    category: 'angle',
    categoryLabel: '四上·量角器防读反',
    unitLabel: '四上第 3 单元·角的度量',
    title: '大开口钝角：跨过 90° 绝不看反',
    cardPreview: '透明量角器 · 左侧 0° 起量钝角',
    story:
      '滑梯斜坡与地面张开了一个大大的 ∠3，它的底边压在左侧 0° 刻度线上，另一条边已经跨过了中间的 90° 线。请用透明量角器量出 ∠3 的真实度数！',
    visual: {
      kind: 'protractor',
      rayAngleDeg: 45,
      zeroSide: 'left',
      initialProtractorTilt: 20,
      initialCenterOffset: { dx: 14, dy: 10 },
      angleName: '∠3'
    },
    assistBtnLabel: '✨ 显示 90° 直角分界线对比',
    assistActiveLabel: '收起 90° 直角分界线',
    step1Prompt: '第 1 步（先判角型再选圈）：观察 ∠3 的张口大小，下面哪句判断完全正确？',
    step1Options: [
      {
        id: 'a',
        label: '∠3 比直角小，应该读右侧内圈的小数字',
        isCorrect: false,
        feedback: '仔细看红色弧线覆盖的张口！从左侧底边一直张开到右上方，早就跨过 90° 直角啦。'
      },
      {
        id: 'b',
        label: '∠3 是钝角，但两圈里随便挑小于 90° 的数字读就行',
        isCorrect: false,
        feedback: '钝角一定大于 90° 且小于 180°，怎么能挑小于 90° 的数字呢？'
      },
      {
        id: 'c',
        label: '∠3 跨过 90° 是钝角，始边在左 0°，应读外圈大于 90° 的刻度',
        isCorrect: true,
        feedback: '完美！先用直角作尺子判断出是钝角，再顺着左侧外圈 0° 跨过 90° 往下读，100% 不翻车！'
      }
    ],
    step2Label: '读出钝角 ∠3 的准确度数',
    step2Unit: '°',
    step2Placeholder: '输入外圈钝角度数',
    allowDecimal: false,
    verifiedFormula: '∠3 始边压左侧外圈 0°，跨过 90° 指在外圈 130° 与 140° 正中 = 135°（钝角）',
    stars: 3,
    step1ErrorTag: '钝角角型与内外圈对应混淆',
    step2ErrorTag: '钝角误读互补锐角',
    hint: '点「对齐中心点」并「一键对齐 0° 边」，再高亮外圈：沿着外圈 0° → 90° → 130° 再往前走半格！',
    commonMistakes: [
      {
        valueText: '45',
        feedback: '抓到啦！45° 是内圈数字，它比直角小；而 ∠3 是张开超过 90° 的大钝角，请顺着外圈读大数！'
      },
      {
        valueText: '130',
        feedback: '已经读对外圈啦！再细看终边位置，它超过 130° 半大格，正好在 130° 和 140° 中间！'
      },
      {
        valueText: '140',
        feedback: '多看了 5° 哦！射线还没碰到 140°，落在 130° 与 140° 的中间刻度线上。'
      }
    ],
    breakdownSteps: [
      '先估角型：打开 90° 直角分界线，一眼看出 ∠3 比直角大，属于钝角（大于 90°）。',
      '左侧底边对齐外圈 0°，顺时针跨过 90°、130° 到 130° 与 140° 正中间，读出 135°。',
      '验算技巧：内圈读数 45° + 外圈读数 135° = 180°，钝角必取大于 90° 的那一个！'
    ]
  }),

  buildLevel({
    id: 'angcalc-angle-4',
    category: 'angle',
    categoryLabel: '四上·钟面夹角',
    unitLabel: '四上第 3 单元·钟面角度',
    title: '钟面整点角：下午 4:00 夹角多少度？',
    cardPreview: '12 刻度钟面 · 1 大格 = 30°',
    story:
      '下午 4:00 放学铃声响起！请先用按钮把表盘上的时针和分针拨到 4:00，再打开「30° 扇形辅助弧」，算一算此时时针与分针之间较小的夹角是多少度？',
    visual: {
      kind: 'clock-angle',
      targetHour: 4,
      targetMinute: 0,
      initialHour: 3,
      initialMinute: 0,
      timeLabel: '4:00'
    },
    assistBtnLabel: '✨ 显示每大格 30° 扇形辅助弧',
    assistActiveLabel: '收起 30° 扇形辅助弧',
    step1Prompt: '第 1 步（钟面格子规律）：把圆周 360° 平均分成 12 个大格，4:00 时两针之间隔了几个大格？',
    step1Options: [
      {
        id: 'a',
        label: '每大格 30°，从 12 到 4 正好隔了 4 个大格（是钝角）',
        isCorrect: true,
        feedback: '完全正确！360° ÷ 12 = 30°/大格，整 4 点时分针指 12、时针指 4，中间正好 4 个大格！'
      },
      {
        id: 'b',
        label: '每大格 15°，从 12 到 4 一共隔了 4 个大格',
        isCorrect: false,
        feedback: '再算算 360° ÷ 12 哦！3 时整（3 大格）是 90° 直角，所以每 1 大格应该是 90° ÷ 3 = 30°！'
      },
      {
        id: 'c',
        label: '4:00 时两针隔了 3 个大格，夹角是直角',
        isCorrect: false,
        feedback: '3:00 才是隔 3 个大格成直角！拨动小时按钮到 4:00，看看是不是又多走了 1 个大格？'
      }
    ],
    step2Label: '算出 4:00 时针与分针的小夹角',
    step2Unit: '°',
    step2Placeholder: '输入 4:00 的夹角度数',
    allowDecimal: false,
    verifiedFormula: '4:00 隔 4 大格：4 × 30° = 120°（钝角）',
    stars: 2,
    step1ErrorTag: '钟面每大格度数记忆错误',
    step2ErrorTag: '钟面整点夹角乘法出错',
    hint: '整个钟面一圈 360° 分成 12 大格，每 1 大格是 30°；把钟面拨到 4:00，数一数 12 到 4 之间有几个 30°！',
    commonMistakes: [
      {
        valueText: '90',
        feedback: '90° 是 3:00 的夹角（3 大格）哦！现在是 4:00，时针又多走了 1 大格！'
      },
      {
        valueText: '240',
        feedback: '你算成了外面那个大夹角（8 大格）啦！题目问的是时针和分针之间较小的夹角（4 大格）哦。'
      },
      {
        valueText: '60',
        feedback: '60° 是 2 个大格的角度，4:00 时 12 和 4 之间可不止 2 大格哦！'
      }
    ],
    breakdownSteps: [
      '周角 360° 平均分成 12 个小时大格，每 1 大格 = 360° ÷ 12 = 30°。',
      '4:00 整时，分针正指 12，时针正指 4，中间夹了 4 个大格。',
      '4 × 30° = 120°，大于 90° 小于 180°，是一个漂亮的钝角！'
    ]
  }),

  buildLevel({
    id: 'angcalc-angle-5',
    category: 'angle',
    categoryLabel: '四上·钟面夹角',
    unitLabel: '四上第 3 单元·半点夹角陷阱',
    title: '钟面半点挑战：2:30 时针走半格！',
    cardPreview: '12 刻度钟面 · 2:30 半格陷阱',
    story:
      '午休结束时间是 2:30！请把钟面拨到 2:30，仔细盯住红色的短时针：分针走到 6 时，时针还死死停在 2 上面吗？算一算 2:30 两针的准确小夹角！',
    visual: {
      kind: 'clock-angle',
      targetHour: 2,
      targetMinute: 30,
      initialHour: 2,
      initialMinute: 0,
      timeLabel: '2:30'
    },
    assistBtnLabel: '✨ 标出 3 大格 + 半大格分解弧',
    assistActiveLabel: '收起大格与半格分解弧',
    step1Prompt: '第 1 步（破解半点陷阱）：2:30 时分针指着 6，这时短时针停在什么位置？',
    step1Options: [
      {
        id: 'a',
        label: '时针还停在 2 上，所以两针之间正好隔 4 个整大格',
        isCorrect: false,
        feedback: '这正是期末卷最爱考的陷阱！分针已经走了半圈，时针也会同步走到 2 和 3 的正中间哦！'
      },
      {
        id: 'b',
        label: '时针走到了 2 和 3 正中间，两针之间隔了 3 个整大格加半个大格',
        isCorrect: true,
        feedback: '火眼金睛！半小时时针走半大格（15°），从 2.5 到 6 正好是 3 个整大格再加半个大格！'
      },
      {
        id: 'c',
        label: '时针已经走到 3 上，两针之间正好隔 3 个整大格成直角',
        isCorrect: false,
        feedback: '走到 3 上那是 3:00！2:30 只过了半小时，时针刚走到 2 和 3 的正中间。'
      }
    ],
    step2Label: '算出 2:30 时针与分针的准确小夹角',
    step2Unit: '°',
    step2Placeholder: '输入 2:30 的夹角度数',
    allowDecimal: false,
    verifiedFormula: '2:30 = 3 个整大格 (90°) + 半个大格 (15°) = 105°',
    stars: 3,
    step1ErrorTag: '忽略半点时针走半格',
    step2ErrorTag: '半点夹角加减半格出错',
    hint: '把钟面拨到 2:30 并打开扇形辅助弧：从数字 3 到 6 有 3 个整大格（每个 30°），再加上 2 和 3 之间剩下的半个大格（15°）！',
    commonMistakes: [
      {
        valueText: '120',
        feedback: '中招啦！120° 是把时针当成停在 2 不动算的（4 大格）；2:30 时针已经往 3 靠近了半大格（15°），要减去 15° 哦！'
      },
      {
        valueText: '90',
        feedback: '少算了半个大格！3 到 6 是 90°，但时针在 2 和 3 正中间，离 3 还有半大格（15°）呢！'
      },
      {
        valueText: '135',
        feedback: '加反方向啦！时针从 2 往 3 走是更靠近 6，不是远离 6，应该比 4 大格少半格哦！'
      }
    ],
    breakdownSteps: [
      '2:30 时，分针正指 6，时针走到 2 和 3 的正中间（距离 3 还有半大格）。',
      '每大格 30°，半大格 = 30° ÷ 2 = 15°。',
      '总夹角 = 3 大格（3×30° = 90°）+ 半大格（15°）= 105°！'
    ]
  }),

  // ==================== 专项二：四则混合运算「括号手术台」（5 关） ====================
  buildLevel({
    id: 'angcalc-order-1',
    category: 'order',
    categoryLabel: '四下·括号手术台',
    unitLabel: '四下第 1 单元·无括号运算顺序',
    title: '同级从左往右：别先算 6 × 2！',
    cardPreview: '24 + 36 ÷ 6 × 2',
    story:
      '算式 24 + 36 ÷ 6 × 2 走进了括号手术台！没有括号时，既有加法又有乘除法，很多同学忍不住先算 24 + 36 或者 6 × 2。快点选算式片段排出正确的手术顺序！',
    visual: {
      kind: 'order-surgery',
      rawExpression: '24 + 36 ÷ 6 × 2',
      steps: [
        {
          id: 'o1-s1',
          expressionBefore: '24 + 36 ÷ 6 × 2',
          highlightExpr: '36 ÷ 6',
          left: 36,
          op: '÷',
          right: 6,
          ruleTag: '无括号先乘除后加减，乘除同级从左往右先算除法',
          clickableChunks: [
            {
              id: 'c1',
              text: '24 + 36',
              isTarget: false,
              nudgeText: '停手！加法等级比乘除法低，不能因为 24 + 36 凑整就先算加法哦！'
            },
            {
              id: 'c2',
              text: '36 ÷ 6',
              isTarget: true,
              nudgeText: '精准下刀！乘除优先于加法，且 ÷ 在 × 左边，同级从左往右先算 36 ÷ 6！'
            },
            {
              id: 'c3',
              text: '6 × 2',
              isTarget: false,
              nudgeText: '小心陷阱！除法和乘法是同级运算，必须从左往右算，不能跳过左边的除法先算 6 × 2！'
            }
          ]
        },
        {
          id: 'o1-s2',
          expressionBefore: '24 + [第①步] × 2',
          highlightExpr: '[第①步] × 2',
          left: 6,
          op: '×',
          right: 2,
          ruleTag: '先算乘法，再算加法',
          clickableChunks: [
            {
              id: 'c1',
              text: '24 + [第①步]',
              isTarget: false,
              nudgeText: '右边还有乘法没做完，要先乘后加哦！'
            },
            {
              id: 'c2',
              text: '[第①步] × 2',
              isTarget: true,
              nudgeText: '漂亮！把第①步的结果乘 2，乘除法全部清空！'
            }
          ]
        },
        {
          id: 'o1-s3',
          expressionBefore: '24 + [第②步]',
          highlightExpr: '24 + [第②步]',
          left: 24,
          op: '+',
          right: 12,
          ruleTag: '最后算加法',
          clickableChunks: [
            {
              id: 'c1',
              text: '24 + [第②步]',
              isTarget: true,
              nudgeText: '最后一步收尾：24 加上第②步结果！'
            }
          ]
        }
      ]
    },
    assistBtnLabel: '✨ 展开运算等级口诀卡',
    assistActiveLabel: '收起运算等级口诀卡',
    step1Prompt: '第 1 步（手术顺序判断）：计算 24 + 36 ÷ 6 × 2 时，第一步必须先算哪一部分？',
    step1Options: [
      {
        id: 'a',
        label: '先算 24 + 36（因为从左往右先看到加法，还能凑成整十）',
        isCorrect: false,
        feedback: '凑整诱惑陷阱！没有括号时，乘除法级别高于加减法，不能先算加法。'
      },
      {
        id: 'b',
        label: '先算 6 × 2（因为乘法比除法优先）',
        isCorrect: false,
        feedback: '乘和除是同一级别的小伙伴，没有谁比谁优先，谁在左边就先算谁！'
      },
      {
        id: 'c',
        label: '先算 36 ÷ 6（先乘除后加减，乘除同级从左往右）',
        isCorrect: true,
        feedback: '太稳了！先乘除后加减，乘除同级从左往右：先算 36 ÷ 6，再 × 2，最后加 24！'
      }
    ],
    step2Label: '算出 24 + 36 ÷ 6 × 2 的最终结果',
    step2Unit: '',
    step2Placeholder: '输入最终得数',
    allowDecimal: false,
    verifiedFormula: '24 + 36 ÷ 6 × 2 = 24 + 6 × 2 = 24 + 12 = 36',
    stars: 2,
    step1ErrorTag: '乘除同级未从左往右',
    step2ErrorTag: '无括号混合运算结果算错',
    hint: '按三步心算：先算中间的除法得到 6，再把 6 乘 2 得到 12，最后用开头的 24 加上 12！',
    commonMistakes: [
      {
        valueText: '27',
        feedback: '你是不是先算了 6 × 2 = 12，再算 36 ÷ 12 = 3？乘除同级必须从左往右先算 36 ÷ 6 哦！'
      },
      {
        valueText: '20',
        feedback: '你是不是被凑整诱惑先算了 24 + 36 = 60？没有括号时不能先加再除哦！'
      },
      {
        valueText: '60',
        feedback: '检查一下顺序：24 不能直接和 36 相加，要先算后面的乘除法再加 24！'
      }
    ],
    breakdownSteps: [
      '第 1 步（先乘除、从左往右）：36 ÷ 6 = 6。',
      '第 2 步（继续算乘法）：6 × 2 = 12。',
      '第 3 步（最后算加法）：24 + 12 = 36。'
    ]
  }),

  buildLevel({
    id: 'angcalc-order-2',
    category: 'order',
    categoryLabel: '四下·括号手术台',
    unitLabel: '四下第 1 单元·小括号优先',
    title: '小括号特权：450 - (120 + 80) ÷ 4',
    cardPreview: '450 - (120 + 80) ÷ 4',
    story:
      '小括号一出场，加法瞬间拿到最高优先权！在括号手术台上逐层点击，先拆掉小括号，再处理括号外的除法，最后做减法！',
    visual: {
      kind: 'order-surgery',
      rawExpression: '450 - (120 + 80) ÷ 4',
      steps: [
        {
          id: 'o2-s1',
          expressionBefore: '450 - (120 + 80) ÷ 4',
          highlightExpr: '(120 + 80)',
          left: 120,
          op: '+',
          right: 80,
          ruleTag: '有小括号，最先算小括号里面',
          clickableChunks: [
            {
              id: 'c1',
              text: '450 - 120',
              isTarget: false,
              nudgeText: '120 被关在小括号里面保护着，外面不能直接减掉它哦！'
            },
            {
              id: 'c2',
              text: '(120 + 80)',
              isTarget: true,
              nudgeText: '漂亮！小括号级别最高，先把它里面的加法算出来！'
            },
            {
              id: 'c3',
              text: '80 ÷ 4',
              isTarget: false,
              nudgeText: '80 还在小括号里呢，不能单独跑出来除以 4！'
            }
          ]
        },
        {
          id: 'o2-s2',
          expressionBefore: '450 - [第①步] ÷ 4',
          highlightExpr: '[第①步] ÷ 4',
          left: 200,
          op: '÷',
          right: 4,
          ruleTag: '去掉小括号后，先算除法再算减法',
          clickableChunks: [
            {
              id: 'c1',
              text: '450 - [第①步]',
              isTarget: false,
              nudgeText: '后面紧跟着 ÷ 4，除法比减法级别高，先算除法！'
            },
            {
              id: 'c2',
              text: '[第①步] ÷ 4',
              isTarget: true,
              nudgeText: '对啦！先除以 4，再让 450 去减！'
            }
          ]
        },
        {
          id: 'o2-s3',
          expressionBefore: '450 - [第②步]',
          highlightExpr: '450 - [第②步]',
          left: 450,
          op: '-',
          right: 50,
          ruleTag: '最后算减法',
          clickableChunks: [
            {
              id: 'c1',
              text: '450 - [第②步]',
              isTarget: true,
              nudgeText: '最后一步收官：450 减去第②步的商！'
            }
          ]
        }
      ]
    },
    assistBtnLabel: '✨ 展开小括号拆解口诀',
    assistActiveLabel: '收起小括号拆解口诀',
    step1Prompt: '第 1 步（手术顺序判断）：算式 450 - (120 + 80) ÷ 4 正确的三步运算顺序是？',
    step1Options: [
      {
        id: 'a',
        label: '先算小括号里的加法 → 再算 ÷ 4 → 最后用 450 减',
        isCorrect: true,
        feedback: '思路非常清晰！小括号老大优先，脱括号后先除后减，一步不错！'
      },
      {
        id: 'b',
        label: '先算小括号里的加法 → 再用 450 减 → 最后 ÷ 4',
        isCorrect: false,
        feedback: '脱掉小括号后只剩减法和除法，记住“先乘除后加减”，要先算 ÷ 4 哦！'
      },
      {
        id: 'c',
        label: '先算 80 ÷ 4 → 再加 120 → 最后用 450 减',
        isCorrect: false,
        feedback: '80 被小括号紧紧抱在里面，必须先算 (120 + 80) 才能继续！'
      }
    ],
    step2Label: '算出 450 - (120 + 80) ÷ 4 的最终结果',
    step2Unit: '',
    step2Placeholder: '输入最终得数',
    allowDecimal: false,
    verifiedFormula: '450 - (120 + 80) ÷ 4 = 450 - 200 ÷ 4 = 450 - 50 = 400',
    stars: 2,
    step1ErrorTag: '小括号后未先乘除后加减',
    step2ErrorTag: '含小括号算式计算出错',
    hint: '小括号里正好凑成一个整百数，把它平均分成 4 份得到 50，再用 450 减去它！',
    commonMistakes: [
      {
        valueText: '310',
        feedback: '你是不是跳过括号先算了 80 ÷ 4 = 20？记住小括号里必须整体先加完再除以 4！'
      },
      {
        valueText: '250',
        feedback: '250 是 450 - 200 的结果，你忘掉后面的 ÷ 4 啦！要先算 200 ÷ 4 再让 450 减！'
      },
      {
        valueText: '350',
        feedback: '再算算 200 ÷ 4 是多少哦？200 ÷ 4 = 50，不是 100 哦！'
      }
    ],
    breakdownSteps: [
      '第 1 步（先算小括号）：120 + 80 = 200。',
      '第 2 步（先除后减）：200 ÷ 4 = 50。',
      '第 3 步（最后减法）：450 - 50 = 400。'
    ]
  }),

  buildLevel({
    id: 'angcalc-order-3',
    category: 'order',
    categoryLabel: '四下·括号手术台',
    unitLabel: '四下第 1 单元·中括号登场',
    title: '双层括号手术：180 ÷ [(12 - 6) × 3]',
    cardPreview: '180 ÷ [(12 - 6) × 3]',
    story:
      '中括号 [ ] 登场啦！在 180 ÷ [(12 - 6) × 3] 中，小括号藏在中括号肚子里。请像剥洋葱一样，从最里面一层层做手术！',
    visual: {
      kind: 'order-surgery',
      rawExpression: '180 ÷ [(12 - 6) × 3]',
      steps: [
        {
          id: 'o3-s1',
          expressionBefore: '180 ÷ [(12 - 6) × 3]',
          highlightExpr: '(12 - 6)',
          left: 12,
          op: '-',
          right: 6,
          ruleTag: '既有小括号又有中括号，先算最里面的小括号',
          clickableChunks: [
            {
              id: 'c1',
              text: '180 ÷ 12',
              isTarget: false,
              nudgeText: '中括号和小括号把 12 保护在最里面，180 要等整个中括号算完才能除！'
            },
            {
              id: 'c2',
              text: '(12 - 6)',
              isTarget: true,
              nudgeText: '剥洋葱第 1 层成功！先算最里面的小括号 (12 - 6)！'
            },
            {
              id: 'c3',
              text: '6 × 3',
              isTarget: false,
              nudgeText: '6 还在小括号里面呢，先把 (12 - 6) 算出来再乘 3！'
            }
          ]
        },
        {
          id: 'o3-s2',
          expressionBefore: '180 ÷ [[第①步] × 3]',
          highlightExpr: '[[第①步] × 3]',
          left: 6,
          op: '×',
          right: 3,
          ruleTag: '小括号算完后，接着算中括号里面',
          clickableChunks: [
            {
              id: 'c1',
              text: '180 ÷ [第①步]',
              isTarget: false,
              nudgeText: '中括号 [ ] 还没拆掉呢！必须先把中括号里面的乘法算完！'
            },
            {
              id: 'c2',
              text: '[[第①步] × 3]',
              isTarget: true,
              nudgeText: '剥洋葱第 2 层成功！算出中括号里面的积！'
            }
          ]
        },
        {
          id: 'o3-s3',
          expressionBefore: '180 ÷ [第②步]',
          highlightExpr: '180 ÷ [第②步]',
          left: 180,
          op: '÷',
          right: 18,
          ruleTag: '最后算中括号外面的除法',
          clickableChunks: [
            {
              id: 'c1',
              text: '180 ÷ [第②步]',
              isTarget: true,
              nudgeText: '全部括号拆完！最后用 180 除以第②步的结果！'
            }
          ]
        }
      ]
    },
    assistBtnLabel: '✨ 标出「小括号 → 中括号 → 括号外」层级',
    assistActiveLabel: '收起括号层级引导',
    step1Prompt: '第 1 步（中括号法则）：当算式里同时出现小括号 ( ) 和中括号 [ ] 时，该怎么剥洋葱？',
    step1Options: [
      {
        id: 'a',
        label: '先算中括号外面的 180 ÷，再算里面的乘法和减法',
        isCorrect: false,
        feedback: '括号总是优先于括号外面，中括号外面的除法要排在最后哦！'
      },
      {
        id: 'b',
        label: '先算最里面的 (12 - 6) → 再算中括号里的 × 3 → 最后算 180 ÷',
        isCorrect: true,
        feedback: '口诀掌握得炉火纯青！先小括号、再中括号、最后括号外！'
      },
      {
        id: 'c',
        label: '先算 (12 - 6) → 再算 180 除以它的差 → 最后 × 3',
        isCorrect: false,
        feedback: '哎呀，中括号把 × 3 锁在除数里面啦！必须先把中括号里的 × 3 算完才能让 180 去除！'
      }
    ],
    step2Label: '算出 180 ÷ [(12 - 6) × 3] 的最终结果',
    step2Unit: '',
    step2Placeholder: '输入最终得数',
    allowDecimal: false,
    verifiedFormula: '180 ÷ [(12 - 6) × 3] = 180 ÷ [6 × 3] = 180 ÷ 18 = 10',
    stars: 3,
    step1ErrorTag: '中括号层级顺序混淆',
    step2ErrorTag: '忽略中括号直接除后再乘',
    hint: '像剥洋葱一样：最里层 12 - 6 得 6，中层把 6 乘 3 得 18，最外层用 180 除以 18！',
    commonMistakes: [
      {
        valueText: '90',
        feedback: '你把中括号丢掉啦！算成 180 ÷ 6 × 3 = 90 了；记住 × 3 在中括号里面，要先算 6 × 3 再让 180 除以它！'
      },
      {
        valueText: '30',
        feedback: '30 是 180 ÷ 6 的结果，别忘了中括号里还要先乘 3，除数会变大 3 倍哦！'
      },
      {
        valueText: '18',
        feedback: '18 是中括号里面的结果，还没做最外面的 180 ÷ 18 呢！'
      }
    ],
    breakdownSteps: [
      '第 1 步（先算小括号里面）：12 - 6 = 6。',
      '第 2 步（再算中括号里面）：6 × 3 = 18。',
      '第 3 步（最后算中括号外面）：180 ÷ 18 = 10。'
    ]
  }),

  buildLevel({
    id: 'angcalc-order-4',
    category: 'order',
    categoryLabel: '四下·括号手术台',
    unitLabel: '四下第 1 单元·中括号与同级连算',
    title: '四层大手术：96 ÷ [(12 + 4) × 2] × 5',
    cardPreview: '96 ÷ [(12 + 4) × 2] × 5',
    story:
      '终极复合算式来袭：96 ÷ [(12 + 4) × 2] × 5！拆完小括号和中括号之后，外面同时出现 ÷ 和 ×，千万别手滑先把中括号和 5 相乘哦！',
    visual: {
      kind: 'order-surgery',
      rawExpression: '96 ÷ [(12 + 4) × 2] × 5',
      steps: [
        {
          id: 'o4-s1',
          expressionBefore: '96 ÷ [(12 + 4) × 2] × 5',
          highlightExpr: '(12 + 4)',
          left: 12,
          op: '+',
          right: 4,
          ruleTag: '先算最内层的小括号',
          clickableChunks: [
            {
              id: 'c1',
              text: '(12 + 4)',
              isTarget: true,
              nudgeText: '第①刀精准！先算小括号里面的 12 + 4！'
            },
            {
              id: 'c2',
              text: '2 × 5',
              isTarget: false,
              nudgeText: '2 在中括号里，5 在中括号外，隔着一道“墙”不能直接相乘！'
            },
            {
              id: 'c3',
              text: '96 ÷ 12',
              isTarget: false,
              nudgeText: '必须先拆小括号和中括号，不能先算外面的除法！'
            }
          ]
        },
        {
          id: 'o4-s2',
          expressionBefore: '96 ÷ [[第①步] × 2] × 5',
          highlightExpr: '[[第①步] × 2]',
          left: 16,
          op: '×',
          right: 2,
          ruleTag: '再算中括号里面的乘法',
          clickableChunks: [
            {
              id: 'c1',
              text: '96 ÷ [第①步]',
              isTarget: false,
              nudgeText: '中括号还没算完，里面的 × 2 必须先完成！'
            },
            {
              id: 'c2',
              text: '[[第①步] × 2]',
              isTarget: true,
              nudgeText: '第②刀精准！中括号成功拆掉！'
            }
          ]
        },
        {
          id: 'o4-s3',
          expressionBefore: '96 ÷ [第②步] × 5',
          highlightExpr: '96 ÷ [第②步]',
          left: 96,
          op: '÷',
          right: 32,
          ruleTag: '括号全拆完，乘除同级从左往右先算除法',
          clickableChunks: [
            {
              id: 'c1',
              text: '96 ÷ [第②步]',
              isTarget: true,
              nudgeText: '第③刀太棒了！外面只剩 ÷ 和 ×，同级从左往右先算除法！'
            },
            {
              id: 'c2',
              text: '[第②步] × 5',
              isTarget: false,
              nudgeText: '小心！× 5 是在中括号外面的，此时 ÷ 在左边，必须从左往右先算 96 ÷ [第②步]！'
            }
          ]
        },
        {
          id: 'o4-s4',
          expressionBefore: '[第③步] × 5',
          highlightExpr: '[第③步] × 5',
          left: 3,
          op: '×',
          right: 5,
          ruleTag: '最后算乘法',
          clickableChunks: [
            {
              id: 'c1',
              text: '[第③步] × 5',
              isTarget: true,
              nudgeText: '完美收官！把第③步的商乘 5！'
            }
          ]
        }
      ]
    },
    assistBtnLabel: '✨ 展开四层手术流程图',
    assistActiveLabel: '收起四层手术流程图',
    step1Prompt: '第 1 步（拆完中括号之后）：当算式化简到 96 ÷ [中括号结果] × 5 时，接下来应该先算？',
    step1Options: [
      {
        id: 'a',
        label: '先算 [中括号结果] × 5，再用 96 去除它',
        isCorrect: false,
        feedback: '× 5 在中括号外面哦！拆掉中括号后 ÷ 和 × 同级，不能跳过左边的除法去先乘 5。'
      },
      {
        id: 'b',
        label: '把 96 先乘 5 再除以小括号结果',
        isCorrect: false,
        feedback: '漏掉了中括号里面的 × 2！老老实实按从左到右计算最稳妥。'
      },
      {
        id: 'c',
        label: '乘除同级从左往右：先算 96 ÷ [中括号结果]，再把商 × 5',
        isCorrect: true,
        feedback: '大将风范！先小括号 → 再中括号 → 拆完后从左往右先除再乘，滴水不漏！'
      }
    ],
    step2Label: '算出 96 ÷ [(12 + 4) × 2] × 5 的最终结果',
    step2Unit: '',
    step2Placeholder: '输入最终得数',
    allowDecimal: false,
    verifiedFormula: '96 ÷ [(12 + 4) × 2] × 5 = 96 ÷ [16 × 2] × 5 = 96 ÷ 32 × 5 = 3 × 5 = 15',
    stars: 3,
    step1ErrorTag: '拆中括号后乘除未从左往右',
    step2ErrorTag: '多步中括号运算计算失误',
    hint: '四步拆解：先算 12 + 4 得 16，再乘 2 得 32；然后看 96 里面有几个 32（是 3），最后再乘 5！',
    commonMistakes: [
      {
        valueText: '60',
        feedback: '你是不是漏掉了中括号里的 × 2，算成了 96 ÷ 16 × 5 = 30，或者先除了 16 再乘 2 × 5？记得中括号里 16 × 2 = 32 是完整除数哦！'
      },
      {
        valueText: '30',
        feedback: '差点就对了！你好像漏算了中括号里面的 × 2，再检查一下 16 × 2 = 32！'
      },
      {
        valueText: '3',
        feedback: '3 是 96 ÷ 32 的结果，别忘了算式最后还有一个 × 5 呢！'
      }
    ],
    breakdownSteps: [
      '第 1 步（小括号）：12 + 4 = 16。',
      '第 2 步（中括号）：16 × 2 = 32。',
      '第 3 步（同级从左往右）：96 ÷ 32 = 3。',
      '第 4 步（最后乘法）：3 × 5 = 15。'
    ]
  }),

  buildLevel({
    id: 'angcalc-order-5',
    category: 'order',
    categoryLabel: '四下·括号手术台',
    unitLabel: '四下第 1 单元·凑零诱惑陷阱',
    title: '拒绝对凑 0 上头：72 - 72 ÷ (4 × 3)',
    cardPreview: '72 - 72 ÷ (4 × 3)',
    story:
      '考场上最著名的“凑 0 诱惑题”来了：72 - 72 ÷ (4 × 3)！看到开头两个 72 相减是不是手痒想直接写 0？快用手术台把真正的运算顺序揪出来！',
    visual: {
      kind: 'order-surgery',
      rawExpression: '72 - 72 ÷ (4 × 3)',
      steps: [
        {
          id: 'o5-s1',
          expressionBefore: '72 - 72 ÷ (4 × 3)',
          highlightExpr: '(4 × 3)',
          left: 4,
          op: '×',
          right: 3,
          ruleTag: '先算小括号里面的乘法',
          clickableChunks: [
            {
              id: 'c1',
              text: '72 - 72',
              isTarget: false,
              nudgeText: '经典大陷阱！后面那个 72 要先和除法结合，绝对不能先算 72 - 72 = 0！'
            },
            {
              id: 'c2',
              text: '72 ÷ 4',
              isTarget: false,
              nudgeText: '4 在小括号里面，先把 (4 × 3) 算出来再除哦！'
            },
            {
              id: 'c3',
              text: '(4 × 3)',
              isTarget: true,
              nudgeText: '稳住了！不受 72 - 72 诱惑，先算小括号里的 4 × 3！'
            }
          ]
        },
        {
          id: 'o5-s2',
          expressionBefore: '72 - 72 ÷ [第①步]',
          highlightExpr: '72 ÷ [第①步]',
          left: 72,
          op: '÷',
          right: 12,
          ruleTag: '先算除法，再算减法',
          clickableChunks: [
            {
              id: 'c1',
              text: '72 - 72',
              isTarget: false,
              nudgeText: '还是不能先减！除法等级高于减法，先算 72 ÷ [第①步]！'
            },
            {
              id: 'c2',
              text: '72 ÷ [第①步]',
              isTarget: true,
              nudgeText: '漂亮！先算除法，最后才轮到减法！'
            }
          ]
        },
        {
          id: 'o5-s3',
          expressionBefore: '72 - [第②步]',
          highlightExpr: '72 - [第②步]',
          left: 72,
          op: '-',
          right: 6,
          ruleTag: '最后算减法',
          clickableChunks: [
            {
              id: 'c1',
              text: '72 - [第②步]',
              isTarget: true,
              nudgeText: '最后一步：72 减去第②步的商！'
            }
          ]
        }
      ]
    },
    assistBtnLabel: '✨ 揭秘“凑 0 陷阱”为什么错',
    assistActiveLabel: '收起陷阱提示',
    step1Prompt: '第 1 步（识破凑 0 陷阱）：为什么 72 - 72 ÷ (4 × 3) 的结果绝对不是 0？',
    step1Options: [
      {
        id: 'a',
        label: '因为小括号和除法都比减法优先，后面的 72 要先除以 (4 × 3)，不能先和前面的 72 相减',
        isCorrect: true,
        feedback: '一眼看穿命题老师的套路！先算 (4 × 3)，再算 72 除以它的积，最后才用 72 去减！'
      },
      {
        id: 'b',
        label: '因为 72 - 72 等于 0，0 除以任何非零数等于 1',
        isCorrect: false,
        feedback: '两个错误撞一起啦：第一不能先算 72 - 72，第二 0 除以非零数等于 0 而不是 1 哦！'
      },
      {
        id: 'c',
        label: '因为减法要从右往左算，先算 12 减 72',
        isCorrect: false,
        feedback: '减法不能反过来减，关键在于除法优先级高于减法，所以必须先算后面的除法！'
      }
    ],
    step2Label: '算出 72 - 72 ÷ (4 × 3) 的最终结果',
    step2Unit: '',
    step2Placeholder: '输入最终得数',
    allowDecimal: false,
    verifiedFormula: '72 - 72 ÷ (4 × 3) = 72 - 72 ÷ 12 = 72 - 6 = 66',
    stars: 3,
    step1ErrorTag: '受凑0诱惑先算减法',
    step2ErrorTag: '含小括号减除混合计算错误',
    hint: '先把小括号算成 12，再算 72 ÷ 12 得到 6，最后用 72 减去 6！',
    commonMistakes: [
      {
        valueText: '0',
        feedback: '哎呀中了“凑 0 陷阱”！只有写成 (72 - 72) ÷ (4 × 3) 才等于 0，没有括号保护时必须先算除法再减哦！'
      },
      {
        valueText: '18',
        feedback: '你是不是漏掉了小括号，先算了 72 ÷ 4 = 18？小括号里 4 × 3 = 12 要一起当除数！'
      },
      {
        valueText: '6',
        feedback: '6 是 72 ÷ 12 的商，别忘了前面还有“72 - ”没减呢！'
      }
    ],
    breakdownSteps: [
      '第 1 步（先算小括号）：4 × 3 = 12。',
      '第 2 步（先除后减，拒绝凑 0）：72 ÷ 12 = 6。',
      '第 3 步（最后算减法）：72 - 6 = 66。'
    ]
  }),

  // ==================== 专项三：小数点左右搬家与名数换算（5 关） ====================
  buildLevel({
    id: 'angcalc-dec-1',
    category: 'decimal-shift',
    categoryLabel: '四下·小数点搬家',
    unitLabel: '四下第 4 单元·小数点右移',
    title: '放大 100 倍：0.45 向右跳两格',
    cardPreview: '0.45 × 100 · 数位滑轨右移',
    story:
      '小羊驼把一根 0.45 米长的彩带放大到原来的 100 倍用来装饰游乐园！快在数位滑轨上点击移位按钮，看清小数点往哪边跳、跳几格！',
    visual: {
      kind: 'decimal-shift',
      baseNum: '0.45',
      power10: 2,
      operationLabel: '0.45 扩大到原来的 100 倍（× 100）'
    },
    assistBtnLabel: '✨ 显示“右移变大 · 左移变小”口诀',
    assistActiveLabel: '收起移位方向口诀',
    step1Prompt: '第 1 步（移位方向与格数）：把 0.45 扩大到原来的 100 倍，小数点应该怎样移动？',
    step1Options: [
      {
        id: 'a',
        label: '向左移动 2 位（数字越变越小）',
        isCorrect: false,
        feedback: '扩大到原来的 100 倍，数要变大！小数点向左移会让数变小哦，应该向右移。'
      },
      {
        id: 'b',
        label: '向右移动 2 位（×10 右移 1 位，×100 右移 2 位）',
        isCorrect: true,
        feedback: '完全正确！100 有两个 0，扩大 100 倍就是小数点向右连续跳 2 格！'
      },
      {
        id: 'c',
        label: '直接在 0.45 末尾添两个 0 变成 0.4500',
        isCorrect: false,
        feedback: '根据小数性质，在小数末尾添 0 大小根本不变！小数扩大 100 倍一定要移动小数点哦！'
      }
    ],
    step2Label: '输入 0.45 扩大到原来的 100 倍后的结果',
    step2Unit: '',
    step2Placeholder: '输入移位后的数',
    allowDecimal: true,
    verifiedFormula: '0.45 × 100：小数点向右移动 2 位 = 45',
    stars: 2,
    step1ErrorTag: '小数点扩大方向或位数判断错误',
    step2ErrorTag: '小数点右移位数算错',
    hint: '在上方数位滑轨上点击「×100 右移2位」，看看 4 和 5 分别滑进了十位和个位，前面的 0 去掉后变成了一个两位整数！',
    commonMistakes: [
      {
        valueText: '4.5',
        feedback: '只向右移了 1 位（那是 × 10）！扩大到原来的 100 倍要向右移 2 位哦！'
      },
      {
        valueText: '450',
        feedback: '多移了 1 位啦（那是 × 1000）！0.45 本来就有两位小数，右移 2 位刚好变成整数，不需要再补 0！'
      },
      {
        valueText: '0.0045',
        feedback: '移反方向啦！你点成了左移（缩小），扩大 100 倍要向右移动小数点哦！'
      }
    ],
    breakdownSteps: [
      '扩大到原来的 100 倍（×100），100 末尾有 2 个 0，小数点向右移动 2 位。',
      '0.45 的小数点右移 1 位是 4.5，再右移 1 位落在 5 的后面，最高位多余的 0 省略。',
      '精确结果：0.45 × 100 = 45！'
    ]
  }),

  buildLevel({
    id: 'angcalc-dec-2',
    category: 'decimal-shift',
    categoryLabel: '四下·小数点搬家',
    unitLabel: '四下第 4 单元·小数点左移补 0',
    title: '缩小到 1/1000：位数不够 0 来补！',
    cardPreview: '36 ÷ 1000 · 左移 3 位补 0',
    story:
      '实验室要把 36 克营养液缩小到它的 1/1000（也就是除以 1000）配成微滴。整数 36 只有两位数，小数点向左跳 3 格不够跳怎么办？在数位滑轨上试试看！',
    visual: {
      kind: 'decimal-shift',
      baseNum: '36',
      power10: -3,
      operationLabel: '36 缩小到原来的 1/1000（÷ 1000）'
    },
    assistBtnLabel: '✨ 显示整数隐形小数点与补 0 规律',
    assistActiveLabel: '收起补 0 规律引导',
    step1Prompt: '第 1 步（位数不够怎么补 0）：整数 36 的小数点藏在 6 的右下角，向左移 3 位后位数不够怎么办？',
    step1Options: [
      {
        id: 'a',
        label: '只移 2 位变成 0.36 就停下来，因为前面没有数字了',
        isCorrect: false,
        feedback: '1000 有 3 个 0，必须老老实实向左移满 3 位，少移 1 位就只缩小到 1/100 啦！'
      },
      {
        id: 'b',
        label: '在 36 后面补 0，把小数点向右移动 3 位',
        isCorrect: false,
        feedback: '缩小到 1/1000 是除以 1000，数字变小，小数点要向左移不是向右移哦！'
      },
      {
        id: 'c',
        label: '向左移满 3 位，十分位空缺用 0 占位，个位也写 0',
        isCorrect: true,
        feedback: '太精准了！左移位数不够时，在前面用 0 补足空位，并在小数点前写上个位的 0！'
      }
    ],
    step2Label: '输入 36 ÷ 1000 的精确小数结果',
    step2Unit: '',
    step2Placeholder: '点击小键盘（含小数点）输入',
    allowDecimal: true,
    verifiedFormula: '36 ÷ 1000：小数点向左移动 3 位，十分位补 0 = 0.036',
    stars: 3,
    step1ErrorTag: '小数点左移位数不够忘补0',
    step2ErrorTag: '左移补0个数错误',
    hint: '在滑轨上先点「÷100 左移2位」变成 0.36，再点一次「÷10 左移1位」凑满左移 3 位，数清小数点后面有几个 0！',
    commonMistakes: [
      {
        valueText: '0.36',
        feedback: '少左移了 1 位哦！0.36 是 36 ÷ 100 的结果，除以 1000 要左移 3 位，十分位要补一个 0！'
      },
      {
        valueText: '0.0036',
        feedback: '多补了一个 0 啦！36 本身占了两位，左移 3 位只需要在 3 前面补 1 个 0（十分位），再写个位 0 哦！'
      },
      {
        valueText: '3.6',
        feedback: '3.6 只左移了 1 位（÷ 10），除以 1000 需要一共向左移 3 位哦！'
      }
    ],
    breakdownSteps: [
      '整数 36 可以看作 36.，缩小到原来的 1/1000 就是除以 1000，小数点向左移动 3 位。',
      '左移 1 位 → 3.6；左移 2 位 → 0.36；左移 3 位，十分位空出 1 格用 0 补位。',
      '精确结果：36 ÷ 1000 = 0.036！'
    ]
  }),

  buildLevel({
    id: 'angcalc-dec-3',
    category: 'decimal-shift',
    categoryLabel: '四下·小数点搬家',
    unitLabel: '四下第 4 单元·连续左右移位',
    title: '来回跳两次：先 ×100 再 ÷10',
    cardPreview: '0.85 先 ×100 再 ÷10',
    story:
      '魔术小数 0.85 连续跳了两次舞：先扩大到原来的 100 倍，紧接着又缩小到新数的 1/10！请用滑轨按顺序点一遍，看看两次跳跃合起来相当于净移了几位？',
    visual: {
      kind: 'decimal-shift',
      baseNum: '0.85',
      power10: 1,
      operationLabel: '0.85 先 × 100（右移 2 位），再 ÷ 10（左移 1 位）'
    },
    assistBtnLabel: '✨ 展开“净移位”合并思考',
    assistActiveLabel: '收起净移位引导',
    step1Prompt: '第 1 步（合二为一巧判断）：先右移 2 位（×100），再左移 1 位（÷10），合起来相当于从原数怎样移动？',
    step1Options: [
      {
        id: 'a',
        label: '抵消掉 1 位后，净向右移动 1 位（相当于原数 ×10）',
        isCorrect: true,
        feedback: '太聪明了！右移 2 位再退回左移 1 位，2 - 1 = 1，净效果就是把原数向右移 1 位！'
      },
      {
        id: 'b',
        label: '两次移动叠加，一共向右移动 3 位（相当于原数 ×1000）',
        isCorrect: false,
        feedback: '第二次是“缩小到 1/10”，方向是向左退回，不能和右移 2 位相加哦！'
      },
      {
        id: 'c',
        label: '左右互相抵消，小数点回到原地完全不变',
        isCorrect: false,
        feedback: '右移了 2 格，但只向左退了 1 格，还没有退回起点哦！'
      }
    ],
    step2Label: '输入 0.85 先 ×100 再 ÷10 的最终结果',
    step2Unit: '',
    step2Placeholder: '输入最终小数',
    allowDecimal: true,
    verifiedFormula: '0.85 × 100 ÷ 10 = 85 ÷ 10 = 8.5（净右移 1 位）',
    stars: 2,
    step1ErrorTag: '连续左右移位净方向判断错',
    step2ErrorTag: '连续移位结果写错',
    hint: '在上方滑轨里按题目顺序依次点「×100 右移2位」和「÷10 左移1位」，观察小数点最后停在 8 和 5 之间！',
    commonMistakes: [
      {
        valueText: '85',
        feedback: '85 只是第一步 ×100 的结果，别忘了还要再缩小到它的 1/10（左移 1 位）哦！'
      },
      {
        valueText: '850',
        feedback: '第二次是 ÷10 要向左移，你点成了再 ×10 向右移啦！'
      },
      {
        valueText: '0.085',
        feedback: '方向弄反啦！右移 2 格比左移 1 格多，最终应该比原数 0.85 大 10 倍哦！'
      }
    ],
    breakdownSteps: [
      '第一步 ×100：0.85 小数点向右移 2 位，变成 85。',
      '第二步 ÷10：85 小数点向左移 1 位，落在 8 与 5 之间，变成 8.5。',
      '快捷验算：右移 2 位 + 左移 1 位 = 净右移 1 位，0.85 → 8.5！'
    ]
  }),

  buildLevel({
    id: 'angcalc-dec-4',
    category: 'decimal-shift',
    categoryLabel: '四下·名数换算',
    unitLabel: '四下第 4 单元·大化小乘进率',
    title: '名数换算：3.05 吨 = ( ) 千克',
    cardPreview: '3.05 吨 → 千克（进率 1000）',
    story:
      '一头亚洲小象的体重是 3.05 吨，体检表需要填写成“千克”！牢记“高级单位变低级单位，乘进率、小数点向右移”，用滑轨帮小象完成换算吧！',
    visual: {
      kind: 'decimal-shift',
      baseNum: '3.05',
      power10: 3,
      operationLabel: '3.05 吨 → 千克（1 吨 = 1000 千克，× 1000）',
      unitConversion: {
        fromUnit: '吨',
        toUnit: '千克',
        rateText: '1 吨 = 1000 千克（进率 1000）'
      }
    },
    assistBtnLabel: '✨ 展开“大化小乘进率”速记卡',
    assistActiveLabel: '收起换算速记卡',
    step1Prompt: '第 1 步（确定进率与移位）：把“吨”改写成“千克”，进率和小数点移动方向分别是？',
    step1Options: [
      {
        id: 'a',
        label: '进率是 100，小数点向右移动 2 位',
        isCorrect: false,
        feedback: '记住重量单位的进率：1 吨 = 1000 千克，不是 100 千克哦！'
      },
      {
        id: 'b',
        label: '大单位变小单位要乘进率 1000，小数点向右移动 3 位（末位不够补 0）',
        isCorrect: true,
        feedback: '太扎实了！1 吨 = 1000 千克，大化小乘 1000，小数点右移 3 位，不够一位用 0 补！'
      },
      {
        id: 'c',
        label: '小单位变大单位要除以 1000，小数点向左移动 3 位',
        isCorrect: false,
        feedback: '“吨”比“千克”大得多！把吨变成千克是大单位换算成小单位，数字应该变大（向右移）哦。'
      }
    ],
    step2Label: '填出 3.05 吨换算成千克的数值',
    step2Unit: '千克',
    step2Placeholder: '输入换算后的千克数',
    allowDecimal: false,
    verifiedFormula: '3.05 吨 × 1000 = 3050 千克（右移 3 位，个位补 0）',
    stars: 3,
    step1ErrorTag: '吨与千克进率或方向混淆',
    step2ErrorTag: '小数点右移漏补末尾0或丢中间0',
    hint: '在数位滑轨上先点「×100 右移2位」，再点「×10 右移1位」凑足右移 3 位；注意中间的 0 不能丢，末尾空出的个位要补 0！',
    commonMistakes: [
      {
        valueText: '305',
        feedback: '少移了 1 位啦！1 吨 = 1000 千克（3 个 0），3.05 右移 2 位得 305，还要再右移 1 位在末尾补一个 0！'
      },
      {
        valueText: '3500',
        feedback: '哎呀，你把 3.05 十分位上那个关键的 0 弄丢了！0.05 吨是 50 千克，不是 500 千克哦！'
      },
      {
        valueText: '3005',
        feedback: '看清 5 所在的位置：在 3.05 中 5 在百分位，右移 3 位后 5 应该滑到十位，个位补 0！'
      }
    ],
    breakdownSteps: [
      '明确进率：1 吨 = 1000 千克；吨（大单位）→ 千克（小单位）要乘进率 1000。',
      '小数点向右移动 3 位：3.05 只有两位小数，右移第 3 位时在个位补 1 个 0。',
      '中间的 0 牢牢占位不能丢：3.05 吨 = 3050 千克！'
    ]
  }),

  buildLevel({
    id: 'angcalc-dec-5',
    category: 'decimal-shift',
    categoryLabel: '四下·名数换算',
    unitLabel: '四下第 4 单元·小化大除进率',
    title: '名数换算：480 厘米 = ( ) 米',
    cardPreview: '480 厘米 → 米（进率 100）',
    story:
      '科学角搭起了一条 480 厘米长的太阳能轨道，需要换算成“米”填进实验报告！低级单位变高级单位要除以进率，记得用小数性质把末尾多余的 0 化简哦！',
    visual: {
      kind: 'decimal-shift',
      baseNum: '480',
      power10: -2,
      operationLabel: '480 厘米 → 米（1 米 = 100 厘米，÷ 100）',
      unitConversion: {
        fromUnit: '厘米',
        toUnit: '米',
        rateText: '1 米 = 100 厘米（进率 100）'
      }
    },
    assistBtnLabel: '✨ 展开“小化大除进率 + 去末尾 0”速记卡',
    assistActiveLabel: '收起换算速记卡',
    step1Prompt: '第 1 步（确定进率与化简）：把 480 厘米改写成用“米”作单位的最简小数，下面哪项最完整？',
    step1Options: [
      {
        id: 'a',
        label: '1 米 = 10 厘米，所以除以 10，小数点向左移 1 位',
        isCorrect: false,
        feedback: '1 米 = 10 分米，1 米 = 100 厘米哦！厘米和米之间的进率是 100！'
      },
      {
        id: 'b',
        label: '1 米 = 100 厘米，大变小要乘 100，小数点向右移 2 位',
        isCorrect: false,
        feedback: '厘米比米小！从厘米换成米是“小单位变大单位”，应该除以 100（向左移），数值变小。'
      },
      {
        id: 'c',
        label: '1 米 = 100 厘米，小化大除以 100（左移 2 位），并去掉小数末尾多余的 0',
        isCorrect: true,
        feedback: '满分回答！进率 100 左移 2 位，再根据小数性质把末尾的 0 化简去掉！'
      }
    ],
    step2Label: '填出 480 厘米换算成米的最简小数',
    step2Unit: '米',
    step2Placeholder: '输入最简小数',
    allowDecimal: true,
    verifiedFormula: '480 厘米 ÷ 100 = 4.80 米 = 4.8 米（去掉末尾 0）',
    stars: 3,
    step1ErrorTag: '厘米与米进率或方向混淆',
    step2ErrorTag: '名数换算左移位数或化简错误',
    hint: '在上方数位滑轨上点击「÷100 左移2位」，看看 480 的小数点落在了哪两个数字之间，末尾的 0 可以划掉哦！',
    commonMistakes: [
      {
        valueText: '48',
        feedback: '只左移了 1 位（那是换算成分米）！1 米 = 100 厘米，要把小数点向左移动 2 位哦！'
      },
      {
        valueText: '0.48',
        feedback: '多左移了 1 位啦（那是 ÷1000）！1 米 = 100 厘米，只需要向左移动 2 位！'
      },
      {
        valueText: '48000',
        feedback: '方向移反啦！厘米变成米是小单位换大单位，应该除以 100 向左移，不是乘 100 哦！'
      }
    ],
    breakdownSteps: [
      '明确进率：1 米 = 100 厘米；厘米（小单位）→ 米（大单位）要除以 100。',
      '整数 480 的小数点向左移动 2 位，得到 4.80。',
      '根据小数的性质去掉末尾多余的 0，最简结果为 4.8 米！'
    ]
  })
] as const;
