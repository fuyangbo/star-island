import { parseCurriculumNumber } from '../engine/curriculumEngine';
import type { GradeLevel } from '../types/game';

export type AreaShapeKind = 'parallelogram' | 'triangle' | 'trapezoid';

export type AreaShapeVariant =
  | 'normal'
  | 'acute'
  | 'right'
  | 'obtuse'
  | 'right-trapezoid'
  | 'fence-wall';

export interface AreaShapeCategoryMeta {
  id: AreaShapeKind;
  label: string;
  shortLabel: string;
  formulaSummary: string;
}

export interface AreaWrongHint {
  match: number;
  message: string;
}

export interface AreaCutoutLevel {
  id: string;
  grade: GradeLevel;
  shape: AreaShapeKind;
  shapeLabel: string;
  variant: AreaShapeVariant;
  title: string;
  story: string;
  /** 平行四边形 / 三角形的底 */
  base?: number;
  /** 梯形上底 */
  topBase?: number;
  /** 梯形下底 */
  bottomBase?: number;
  /** 垂直高 */
  height: number;
  /** 干扰斜边/腰长（用于训练辨认对应的底和高） */
  distractorSide?: number;
  distractorLabel?: string;
  /** 靠墙围菜地专用：篱笆总长（上底 + 下底 + 高） */
  fenceTotal?: number;
  lengthUnit: 'cm' | 'm';
  areaUnit: 'cm²' | 'm²';
  /** 互动割补 / 旋转按钮文案 */
  transformActionLabel: string;
  /** 割补/拼合完成后的几何观察说明（不含最终数值答案） */
  transformedNote: string;
  /** 第 1 步推导公式提问 */
  formulaPrompt: string;
  /** 3 张推导公式胶囊（严禁提前剧透） */
  formulaChoices: [string, string, string];
  /** 正确公式索引（0 / 1 / 2，全库均衡分布） */
  correctFormulaIndex: 0 | 1 | 2;
  /** 选错公式时的针对性引导 */
  formulaFeedbackByIndex: [string, string, string];
  /** 精确标准面积答案 */
  answer: number;
  /** 常见错答诊断 */
  wrongHints: AreaWrongHint[];
  /** 按需思路提示 */
  hint: string;
  /** 过关完整推导与代入复盘 */
  formulaReveal: string;
  stars: number;
}

export interface AreaStep1Evaluation {
  ok: boolean;
  needsTransform: boolean;
  formulaWrong: boolean;
  feedback: string;
}

export interface AreaAnswerEvaluation {
  ok: boolean;
  feedback: string;
}

export const AREA_SHAPE_CATEGORIES: readonly AreaShapeCategoryMeta[] = [
  {
    id: 'parallelogram',
    label: '平行四边形割补',
    shortLabel: '平行四边形',
    formulaSummary: '沿高剪开向右平移拼成长方形：S = 底 × 高'
  },
  {
    id: 'triangle',
    label: '三角形拼合推导',
    shortLabel: '三角形',
    formulaSummary: '两个完全一样的三角形旋转 180° 拼成平行四边形：S = 底 × 高 ÷ 2'
  },
  {
    id: 'trapezoid',
    label: '梯形拼合推导',
    shortLabel: '梯形',
    formulaSummary: '两个完全一样的梯形旋转 180° 拼成平行四边形：S = (上底 + 下底) × 高 ÷ 2'
  }
];

/**
 * 按几何定义独立计算关卡标准面积（消除小数浮点误差，保留精确十进制值）。
 */
export function computeExactPolygonArea(level: AreaCutoutLevel): number {
  const toScaled = (v: number) => Math.round(v * 100);
  const h = toScaled(level.height);

  if (level.shape === 'parallelogram') {
    const b = toScaled(level.base ?? 0);
    return (b * h) / 10000;
  }

  if (level.shape === 'triangle') {
    const b = toScaled(level.base ?? 0);
    return (b * h) / 20000;
  }

  // trapezoid
  const sumBase =
    typeof level.fenceTotal === 'number'
      ? toScaled(level.fenceTotal) - h
      : toScaled(level.topBase ?? 0) + toScaled(level.bottomBase ?? 0);
  return (sumBase * h) / 20000;
}

/**
 * 校验第 1 步（必须先动手完成割补/拼合演示，再选对公式胶囊）。
 */
export function evaluateAreaStep1(
  level: AreaCutoutLevel,
  hasTransformed: boolean,
  selectedFormulaIndex: number | null
): AreaStep1Evaluation {
  if (!hasTransformed) {
    return {
      ok: false,
      needsTransform: true,
      formulaWrong: false,
      feedback: `先点击画板下方的「${level.transformActionLabel}」，亲眼看清图形变成什么再选公式吧！`
    };
  }

  if (selectedFormulaIndex === null) {
    return {
      ok: false,
      needsTransform: false,
      formulaWrong: true,
      feedback: '割补动画完成啦！请从下面 3 张推导公式胶囊中选出正确结论。'
    };
  }

  if (selectedFormulaIndex !== level.correctFormulaIndex) {
    return {
      ok: false,
      needsTransform: false,
      formulaWrong: true,
      feedback:
        level.formulaFeedbackByIndex[selectedFormulaIndex] ??
        '再对照画板里拼出来的新图形，想一想底、高和面积的关系哦！'
    };
  }

  return {
    ok: true,
    needsTransform: false,
    formulaWrong: false,
    feedback: level.formulaFeedbackByIndex[level.correctFormulaIndex]
  };
}

/**
 * 校验第 2 步代入计算结果（支持等价尾零，如 40.0 === 40）。
 */
export function evaluateAreaAnswer(
  level: AreaCutoutLevel,
  rawInput: string
): AreaAnswerEvaluation {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      ok: false,
      feedback: '先用数字键盘输入你算出的面积数值再检查哦！'
    };
  }

  const parsed = parseCurriculumNumber(trimmed);
  if (parsed === null) {
    return {
      ok: false,
      feedback: '只需要输入面积数字（可以是小数），单位已经帮你写好啦！'
    };
  }

  if (Math.abs(parsed - level.answer) <= 1e-6) {
    return {
      ok: true,
      feedback: `太棒了！面积就是 ${level.answer} ${level.areaUnit}，推导和计算全都稳稳拿下！`
    };
  }

  for (const hint of level.wrongHints) {
    if (Math.abs(parsed - hint.match) <= 1e-6) {
      return {
        ok: false,
        feedback: hint.message
      };
    }
  }

  return {
    ok: false,
    feedback: '结果差一点点！把画板里的对应数据代进刚刚选对的公式里再算一遍吧。'
  };
}

export const AREA_CUTOUT_LEVELS: readonly AreaCutoutLevel[] = [
  /* ==================== 平行四边形割补（4 关） ==================== */
  {
    id: 'area-para-1',
    grade: 4,
    shape: 'parallelogram',
    shapeLabel: '平行四边形割补',
    variant: 'normal',
    title: '校园平行四边形花坛',
    story: '校园门口有一块平行四边形花坛，底是 8 cm（微缩模型），垂直高是 5 cm。沿高剪开平移拼成长方形，它的面积是多少 cm²？',
    base: 8,
    height: 5,
    lengthUnit: 'cm',
    areaUnit: 'cm²',
    transformActionLabel: '✂️ 沿高剪开并向右平移',
    transformedNote: '左边剪下的直角三角形向右平移后，严丝合缝拼成了一个长 8 cm、宽 5 cm 的长方形！',
    formulaPrompt: '观察平移后的长方形，平行四边形的面积应该怎么算？',
    formulaChoices: [
      '面积 = 底 × 高',
      '面积 = (底 + 高) × 2',
      '面积 = 底 × 高 ÷ 2'
    ],
    correctFormulaIndex: 0,
    formulaFeedbackByIndex: [
      '推导精准！割补前后面积不变，长方形的长 = 底、宽 = 高，所以平行四边形面积 = 底 × 高！',
      '(底 + 高) × 2 是周长公式的思路，不是面积哦！面积是长方形的长 × 宽。',
      '我们只把一块图形剪开平移，面积没有翻倍，所以不需要除以 2 哦！'
    ],
    answer: 40,
    wrongHints: [
      { match: 26, message: '(8 + 5) × 2 = 26 算的是周长思路，面积应该用 底 × 高 哦！' },
      { match: 20, message: '平行四边形沿高平移成长方形后面积没有变大两倍，不用除以 2 哦！' },
      { match: 13, message: '底和高要相乘，不是相加 8 + 5 哦！' }
    ],
    hint: '平移后拼成长 8 cm、宽 5 cm 的长方形，直接计算 底 × 高。',
    formulaReveal: '割补成长方形：长 = 8 cm，宽 = 5 cm → S = 底 × 高 = 8 × 5 = 40 cm²。',
    stars: 2
  },
  {
    id: 'area-para-2',
    grade: 5,
    shape: 'parallelogram',
    shapeLabel: '平行四边形割补',
    variant: 'normal',
    title: '倾斜停车位面积测算',
    story: '小区新划了一个平行四边形停车位，底边长 6 m，垂直高度是 2.5 m。这个停车位的占地面积是多少 m²？',
    base: 6,
    height: 2.5,
    lengthUnit: 'm',
    areaUnit: 'm²',
    transformActionLabel: '✂️ 沿高剪开并向右平移',
    transformedNote: '平移割补后变成一个长 6 m、宽 2.5 m 的标准长方形，面积完全相等！',
    formulaPrompt: '这个平行四边形停车位的面积算式结构是哪一个？',
    formulaChoices: [
      '面积 = 底 + 高',
      '面积 = 底 × 高',
      '面积 = 底 × 高 ÷ 2'
    ],
    correctFormulaIndex: 1,
    formulaFeedbackByIndex: [
      '长度相加不能得到面积哦！看平移成的长方形，要用长乘宽。',
      '完全正确！面积 = 底 × 高，接下来算出 6 × 2.5 吧！',
      '平行四边形平移后就是一个完整的长方形，不需要除以 2 哦！'
    ],
    answer: 15,
    wrongHints: [
      { match: 7.5, message: '平行四边形的面积不用除以 2！6 × 2.5 = 15 m² 哦。' },
      { match: 150, message: '注意 2.5 有 1 位小数，6 × 25 = 150 后要点上 1 位小数得到 15！' },
      { match: 8.5, message: '底和高要相乘，不是 6 + 2.5 哦！' }
    ],
    hint: '6 × 2.5 可以先算 6 × 25 = 150，再点 1 位小数（或拆成 6 × 2 + 6 × 0.5）。',
    formulaReveal: '割补成长方形：S = 底 × 高 = 6 × 2.5 = 15 m²。',
    stars: 2
  },
  {
    id: 'area-para-3',
    grade: 5,
    shape: 'parallelogram',
    shapeLabel: '平行四边形割补',
    variant: 'normal',
    title: '火眼金睛：识破干扰斜边！',
    story: '一块平行四边形展示牌，底边长 12 cm，斜边长 9 cm，底边对应的垂直高是 7 cm。这块展示牌的面积是多少 cm²？',
    base: 12,
    height: 7,
    distractorSide: 9,
    distractorLabel: '斜边 9 cm',
    lengthUnit: 'cm',
    areaUnit: 'cm²',
    transformActionLabel: '✂️ 沿高剪开并向右平移',
    transformedNote: '仔细看！拼成长方形后，长方形的宽是垂直的高 7 cm，斜边 9 cm 跑到了图形里面！',
    formulaPrompt: '面对「底 12、斜边 9、高 7」，哪一条结论才是真规律？',
    formulaChoices: [
      '面积 = 底 × 斜边',
      '面积 = (底 + 斜边) × 高 ÷ 2',
      '面积 = 底 × 对应的垂直高（斜边不能当高）'
    ],
    correctFormulaIndex: 2,
    formulaFeedbackByIndex: [
      '中陷阱啦！看画板：平移后长方形的宽是带直角符号 ∟ 的垂直高 7 cm，不是斜边 9 cm！',
      '这是梯形的影子，平行四边形平移后就是底 × 垂直高，不需要加斜边！',
      '火眼金睛！长方形的宽必须是垂直于底的高（带 ∟ 符号），9 cm 斜边是纯干扰项！'
    ],
    answer: 84,
    wrongHints: [
      { match: 108, message: '12 × 9 = 108 用到了干扰斜边 9 cm！必须乘垂直高 7 cm 哦！' },
      { match: 63, message: '9 × 7 把斜边当成了底，高 7 cm 垂直于底边 12 cm，所以是 12 × 7！' },
      { match: 42, message: '平行四边形不用除以 2 哦，12 × 7 = 84 cm²。' }
    ],
    hint: '认准直角符号 ∟：高 7 cm 垂直落在底边 12 cm 上，把干扰斜边 9 cm 挡在门外！',
    formulaReveal: '认准对应底和高（垂直 ∟）：S = 12 × 7 = 84 cm²（斜边 9 cm 不参与计算）。',
    stars: 3
  },
  {
    id: 'area-para-4',
    grade: 5,
    shape: 'parallelogram',
    shapeLabel: '平行四边形割补',
    variant: 'normal',
    title: '草坪步道：认准垂直对应关系',
    story: '公园平行四边形草坪的底长 10 m，邻边（斜边）长 8 m，底边上垂足标注的高是 6 m。这块草坪面积是多少 m²？',
    base: 10,
    height: 6,
    distractorSide: 8,
    distractorLabel: '邻边 8 m（非垂直）',
    lengthUnit: 'm',
    areaUnit: 'm²',
    transformActionLabel: '✂️ 沿高剪开并向右平移',
    transformedNote: '割补后长方形的长为底边 10 m，宽为垂直高 6 m，邻边 8 m 变成了内部斜线！',
    formulaPrompt: '根据割补结果，应该选用哪组数据相乘？',
    formulaChoices: [
      '用底 10 m × 对应的垂直高 6 m',
      '用底 10 m × 邻边 8 m',
      '用邻边 8 m × 高 6 m'
    ],
    correctFormulaIndex: 0,
    formulaFeedbackByIndex: [
      '精准锁定对应关系！垂直符号 ∟ 落在 10 m 这条底上，所以面积 = 10 × 6！',
      '把平行四边形拉斜时，边长 10 和 8 没变，但高度变矮了、面积变小了，绝不能用 10 × 8！',
      '高 6 m 不是垂直于 8 m 那条边的，必须找「互相垂直」的一对底和高！'
    ],
    answer: 60,
    wrongHints: [
      { match: 80, message: '10 × 8 用成了邻边相乘！一定要乘垂直的高 6 m 哦！' },
      { match: 48, message: '高 6 m 垂直落在 10 m 的底边上，不是 8 m 这条边，所以是 10 × 6！' },
      { match: 36, message: '(10 + 8) × 2 = 36 是周长，不是面积哦！' }
    ],
    hint: '看直角符号 ∟ 落在哪条边上，就把那条底和这条高相乘。',
    formulaReveal: '高 6 m 垂直于底 10 m → S = 10 × 6 = 60 m²（邻边 8 m 为干扰条件）。',
    stars: 3
  },

  /* ==================== 三角形旋转拼合（4 关） ==================== */
  {
    id: 'area-tri-1',
    grade: 4,
    shape: 'triangle',
    shapeLabel: '三角形拼合推导',
    variant: 'acute',
    title: '锐角三角形：为什么要除以 2？',
    story: '一面锐角三角形小彩旗，底长 10 cm，高是 6 cm。复制一个完全一样的三角形旋转 180° 拼合，求出单面彩旗的面积是多少 cm²？',
    base: 10,
    height: 6,
    lengthUnit: 'cm',
    areaUnit: 'cm²',
    transformActionLabel: '🔄 复制并旋转 180° 拼合',
    transformedNote: '两个完全一样的三角形拼成了一个底 10 cm、高 6 cm 的平行四边形！每个三角形正好占它的一半！',
    formulaPrompt: '看着拼好的平行四边形，单个三角形的面积公式是什么？',
    formulaChoices: [
      '面积 = 底 × 高',
      '面积 = 底 × 高 ÷ 2',
      '面积 = 底 × 高 × 2'
    ],
    correctFormulaIndex: 1,
    formulaFeedbackByIndex: [
      '底 × 高 是「两个三角形拼成的大平行四边形」的面积，只求一个三角形还要做什么呢？',
      '眼见为实！两个一样的三角形拼成平行四边形，所以单个三角形面积 = 底 × 高 ÷ 2！',
      '乘 2 反而变大了！一个三角形只是大平行四边形的一半哦。'
    ],
    answer: 30,
    wrongHints: [
      { match: 60, message: '10 × 6 = 60 是「两个三角形拼成的平行四边形」面积，别忘了 ÷ 2 哦！' },
      { match: 16, message: '要用 底 × 高 ÷ 2，不是把底和高相加哦！' }
    ],
    hint: '先算拼成的平行四边形面积 10 × 6，再除以 2 就是单个三角形的面积！',
    formulaReveal: '双倍拼合得平行四边形（10 × 6 = 60）→ 单个三角形 S = 10 × 6 ÷ 2 = 30 cm²。',
    stars: 2
  },
  {
    id: 'area-tri-2',
    grade: 5,
    shape: 'triangle',
    shapeLabel: '三角形拼合推导',
    variant: 'right',
    title: '直角三角形：拼成长方形 + 避开斜边',
    story: '一块直角三角板，两条直角边分别是底 8 cm 和高 6 cm，最长的斜边是 10 cm。这块三角板的面积是多少 cm²？',
    base: 8,
    height: 6,
    distractorSide: 10,
    distractorLabel: '斜边 10 cm',
    lengthUnit: 'cm',
    areaUnit: 'cm²',
    transformActionLabel: '🔄 复制并旋转 180° 拼合',
    transformedNote: '两个完全一样的直角三角形拼成了一个长 8 cm、宽 6 cm 的长方形，10 cm 斜边恰好藏在对角线上！',
    formulaPrompt: '观察拼出来的长方形，直角三角形面积应该怎么算？',
    formulaChoices: [
      '面积 = 底 × 斜边 ÷ 2',
      '面积 = 两条直角边相乘（不用 ÷ 2）',
      '面积 = 两条直角边相乘 ÷ 2'
    ],
    correctFormulaIndex: 2,
    formulaFeedbackByIndex: [
      '看画板！长方形的长和宽是互相垂直的两条直角边（8 cm 和 6 cm），斜边 10 cm 只是对角线！',
      '两条直角边相乘是整个长方形的面积，直角三角形只有它的一半，一定要 ÷ 2！',
      '太通透了！直角三角形的两条直角边互为底和高，面积 = 8 × 6 ÷ 2！'
    ],
    answer: 24,
    wrongHints: [
      { match: 48, message: '8 × 6 = 48 是拼出来的整个长方形面积，别忘了除以 2 哦！' },
      { match: 40, message: '8 × 10 ÷ 2 = 40 用到了干扰斜边 10 cm！直角三角形要用两条直角边相乘再 ÷ 2！' },
      { match: 30, message: '6 × 10 ÷ 2 = 30 用到了干扰斜边 10 cm，认准带 ∟ 的两条直角边 8 和 6！' }
    ],
    hint: '直角三角形中，互相垂直的两条直角边（8 cm 和 6 cm）就是对应的底和高，记得 ÷ 2！',
    formulaReveal: '拼成长 8 cm、宽 6 cm 的长方形 → S = 8 × 6 ÷ 2 = 24 cm²（斜边 10 cm 不参与）。',
    stars: 2
  },
  {
    id: 'area-tri-3',
    grade: 5,
    shape: 'triangle',
    shapeLabel: '三角形拼合推导',
    variant: 'obtuse',
    title: '钝角三角形：图形外面的高！',
    story: '一块钝角三角形指示牌，底边长 12 cm，从顶点向底边延长线画出的垂直高是 6 cm，左侧斜边长 10 cm。它的面积是多少 cm²？',
    base: 12,
    height: 6,
    distractorSide: 10,
    distractorLabel: '斜边 10 cm',
    lengthUnit: 'cm',
    areaUnit: 'cm²',
    transformActionLabel: '🔄 复制并旋转 180° 拼合',
    transformedNote: '即使高画在三角形外面，两个一样的钝角三角形旋转 180° 依然能拼成底 12 cm、高 6 cm 的平行四边形！',
    formulaPrompt: '高画在图形外面的钝角三角形，面积公式有什么变化？',
    formulaChoices: [
      '公式不变：依然是 底 × 对应的垂直外高 ÷ 2',
      '因为高在外面，所以不能用外高，要改乘斜边 10',
      '面积 = 底 × 外高（不用除以 2）'
    ],
    correctFormulaIndex: 0,
    formulaFeedbackByIndex: [
      '一针见血！不管高在内部、边上还是延长线外部，只要与底边垂直，面积永远是 底 × 高 ÷ 2！',
      '斜边 10 cm 与底边不垂直！画在底边延长线上的 6 cm 才是真正的垂直高。',
      '看拼合后的大平行四边形由 2 个完全一样的钝角三角形组成，求 1 个必须 ÷ 2！'
    ],
    answer: 36,
    wrongHints: [
      { match: 72, message: '12 × 6 = 72 是两个钝角三角形拼成的大平行四边形面积，记得 ÷ 2 哦！' },
      { match: 60, message: '12 × 10 ÷ 2 = 60 用了干扰斜边 10 cm，要用垂直外高 6 cm！' },
      { match: 30, message: '10 × 6 ÷ 2 = 30 用错底边了！外高 6 cm 垂直于底边 12 cm 的延长线。' }
    ],
    hint: '底是 12 cm，对应的高是画在延长线上的 6 cm，代入 底 × 高 ÷ 2。',
    formulaReveal: '外高依然适用拼合规律：S = 12 × 6 ÷ 2 = 36 cm²（斜边 10 cm 为干扰边）。',
    stars: 3
  },
  {
    id: 'area-tri-4',
    grade: 5,
    shape: 'triangle',
    shapeLabel: '三角形拼合推导',
    variant: 'acute',
    title: '等腰三角帐篷面：小数高 + 干扰腰',
    story: '户外帐篷的等腰三角形门帘，底宽 12 m，两条腰各长 7.5 m，垂直高是 4.5 m。这片三角形门帘面积是多少 m²？',
    base: 12,
    height: 4.5,
    distractorSide: 7.5,
    distractorLabel: '腰长 7.5 m',
    lengthUnit: 'm',
    areaUnit: 'm²',
    transformActionLabel: '🔄 复制并旋转 180° 拼合',
    transformedNote: '旋转 180° 拼成底 12 m、高 4.5 m 的平行四边形，腰长 7.5 m 成了中间的拼接斜线！',
    formulaPrompt: '这道题既有腰长 7.5 m 又有小数高 4.5 m，正确的面积算式是？',
    formulaChoices: [
      '面积 = 12 × 7.5 ÷ 2',
      '面积 = 12 × 4.5 ÷ 2',
      '面积 = 12 × 4.5'
    ],
    correctFormulaIndex: 1,
    formulaFeedbackByIndex: [
      '腰长 7.5 m 是斜边不是高！一定要选带直角符号 ∟ 的垂直高 4.5 m。',
      '稳稳拿捏！可以先算 12 ÷ 2 = 6，再算 6 × 4.5，口算都超轻松！',
      '12 × 4.5 是两个门帘拼成的大平行四边形面积，单个三角形别忘了 ÷ 2！'
    ],
    answer: 27,
    wrongHints: [
      { match: 54, message: '12 × 4.5 = 54 是两个三角形拼成的大平行四边形面积，别忘了除以 2 哦！' },
      { match: 45, message: '12 × 7.5 ÷ 2 = 45 用到了干扰腰长 7.5 m，要乘垂直高 4.5 m！' }
    ],
    hint: '小技巧：先算 12 ÷ 2 = 6，再用 6 × 4.5 计算，又快又不容易出错！',
    formulaReveal: '认准底 12 m 与高 4.5 m：S = 12 × 4.5 ÷ 2 = 6 × 4.5 = 27 m²。',
    stars: 3
  },

  /* ==================== 梯形旋转拼合（4 关） ==================== */
  {
    id: 'area-trap-1',
    grade: 4,
    shape: 'trapezoid',
    shapeLabel: '梯形拼合推导',
    variant: 'normal',
    title: '水渠梯形截面：初识 (上底 + 下底)',
    story: '一个梯形小水渠横截面，上底 6 cm，下底 10 cm，高 5 cm。复制一个完全一样的梯形旋转 180° 拼合，求单个梯形的面积是多少 cm²？',
    topBase: 6,
    bottomBase: 10,
    height: 5,
    lengthUnit: 'cm',
    areaUnit: 'cm²',
    transformActionLabel: '🔄 复制并旋转 180° 拼合',
    transformedNote: '看！两个一样的梯形拼成了一个大平行四边形：它的底正好是「上底 6 + 下底 10」，高还是 5 cm！',
    formulaPrompt: '根据拼出来的大平行四边形，单个梯形的面积公式是？',
    formulaChoices: [
      '面积 = (上底 + 下底) × 高',
      '面积 = 上底 × 下底 × 高 ÷ 2',
      '面积 = (上底 + 下底) × 高 ÷ 2'
    ],
    correctFormulaIndex: 2,
    formulaFeedbackByIndex: [
      '(上底 + 下底) × 高 是「两个梯形拼成的大平行四边形」面积，求一个梯形别忘 ÷ 2！',
      '大平行四边形的底是「上底 + 下底」接在一起，是加法不是乘法哦！',
      '太清楚啦！大平行四边形底 = 上底 + 下底，单个梯形占一半，所以 S = (上底 + 下底) × 高 ÷ 2！'
    ],
    answer: 40,
    wrongHints: [
      { match: 80, message: '(6 + 10) × 5 = 80 是两个梯形拼成的大平行四边形面积，别忘了 ÷ 2 哦！' },
      { match: 150, message: '上底和下底要相加 (6 + 10 = 16)，不是相乘 6 × 10 哦！' }
    ],
    hint: '先算上底 + 下底 = 6 + 10 = 16，再算 16 × 5 ÷ 2。',
    formulaReveal: '拼合底 = 6 + 10 = 16 cm → S = (6 + 10) × 5 ÷ 2 = 16 × 5 ÷ 2 = 40 cm²。',
    stars: 2
  },
  {
    id: 'area-trap-2',
    grade: 5,
    shape: 'trapezoid',
    shapeLabel: '梯形拼合推导',
    variant: 'right-trapezoid',
    title: '直角梯形小花园：直角腰就是高',
    story: '一块直角梯形花圃，上底 6 m，下底 9 m，垂直的直角腰长 4 m，另一条斜腰长 5 m。这块花圃的面积是多少 m²？',
    topBase: 6,
    bottomBase: 9,
    height: 4,
    distractorSide: 5,
    distractorLabel: '斜腰 5 m',
    lengthUnit: 'm',
    areaUnit: 'm²',
    transformActionLabel: '🔄 复制并旋转 180° 拼合',
    transformedNote: '两个直角梯形旋转 180° 直接拼成了一个标准长方形！长 = 6 + 9 = 15 m，宽 = 直角腰 4 m！',
    formulaPrompt: '看拼出来的长方形，哪个算式能算出直角梯形花圃面积？',
    formulaChoices: [
      '面积 = (上底 + 下底) × 直角腰(高) ÷ 2',
      '面积 = (上底 + 下底) × 斜腰 ÷ 2',
      '面积 = (上底 + 下底) × 直角腰(高)'
    ],
    correctFormulaIndex: 0,
    formulaFeedbackByIndex: [
      '棒极了！直角梯形垂直的那条腰（带 ∟）就是高 4 m，斜腰 5 m 只是拼接线！',
      '斜腰 5 m 与上下底不垂直，不能当高！长方形的宽是垂直的直角腰 4 m。',
      '不要忘记拼出的是「两个」直角梯形组成的长方形，单个面积必须 ÷ 2！'
    ],
    answer: 30,
    wrongHints: [
      { match: 60, message: '(6 + 9) × 4 = 60 是两个梯形拼成的大长方形面积，别忘了除以 2 哦！' },
      { match: 37.5, message: '(6 + 9) × 5 ÷ 2 用成了干扰斜腰 5 m！直角腰 4 m 才是高哦！' }
    ],
    hint: '直角梯形带 ∟ 的直角腰 4 m 就是高，先算 6 + 9 = 15，再算 15 × 4 ÷ 2。',
    formulaReveal: '直角腰 4 m 即为高 → S = (6 + 9) × 4 ÷ 2 = 15 × 4 ÷ 2 = 30 m²。',
    stars: 2
  },
  {
    id: 'area-trap-3',
    grade: 5,
    shape: 'trapezoid',
    shapeLabel: '梯形拼合推导',
    variant: 'fence-wall',
    title: '高频经典：靠墙围梯形菜地！',
    story: '王爷爷靠墙用 36 m 长的篱笆围了一块直角梯形菜地（右边靠墙不用篱笆，篱笆围了上底、下底和垂直的高），已知垂直高是 10 m。这块菜地面积是多少 m²？',
    topBase: 10,
    bottomBase: 16,
    height: 10,
    fenceTotal: 36,
    lengthUnit: 'm',
    areaUnit: 'm²',
    transformActionLabel: '🔄 复制并旋转 180° 拼合',
    transformedNote: '妙啊！不需要分别知道上底和下底各是几米，只需要整体算出「上底 + 下底 = 篱笆总长 36 - 高 10」！',
    formulaPrompt: '没有单独给出上底和下底，怎么利用「整体思维」求面积？',
    formulaChoices: [
      '直接用 36 × 10 ÷ 2（把篱笆全长当上下底之和）',
      '先算「上底 + 下底 = 36 - 10」，再 × 10 ÷ 2',
      '先算 36 ÷ 2 = 18，再 × 10'
    ],
    correctFormulaIndex: 1,
    formulaFeedbackByIndex: [
      '等等！36 m 篱笆里包含「上底 + 下底 + 高」，必须先减掉高 10 m 才是上底 + 下底！',
      '大师级整体思维！上底 + 下底 = 36 - 10 = 26 m，直接整体代入梯形公式！',
      '篱笆 36 m 里包含垂直高 10 m，不能直接除以 2 当上下底之和哦。'
    ],
    answer: 130,
    wrongHints: [
      { match: 180, message: '36 × 10 ÷ 2 = 180 忘记从 36 m 篱笆里减掉垂直高 10 m 啦！' },
      { match: 260, message: '(36 - 10) × 10 = 260 是两个梯形拼成的大长方形面积，别忘了 ÷ 2 哦！' },
      { match: 26, message: '36 - 10 = 26 m 是「上底 + 下底」的和，还要继续乘高 10 再除以 2 哦！' }
    ],
    hint: '第 1 步先从 36 m 篱笆中减去高 10 m，得到整体「上底 + 下底 = 26 m」；第 2 步代入 26 × 10 ÷ 2。',
    formulaReveal: '整体求上下底之和：36 - 10 = 26 m → S = 26 × 10 ÷ 2 = 130 m²。',
    stars: 3
  },
  {
    id: 'area-trap-4',
    grade: 5,
    shape: 'trapezoid',
    shapeLabel: '梯形拼合推导',
    variant: 'normal',
    title: '小数凑整：梯形滑梯侧板',
    story: '游乐场滑梯的梯形木侧板，上底 7.5 cm，下底 12.5 cm，高 6.4 cm（按比例模型）。这块侧板的面积是多少 cm²？',
    topBase: 7.5,
    bottomBase: 12.5,
    height: 6.4,
    lengthUnit: 'cm',
    areaUnit: 'cm²',
    transformActionLabel: '🔄 复制并旋转 180° 拼合',
    transformedNote: '拼合后大平行四边形的底 = 7.5 + 12.5 = 20 cm（刚好凑成整十！），高 = 6.4 cm！',
    formulaPrompt: '用拼合公式计算这块小数尺寸的梯形侧板，哪步思路最准确？',
    formulaChoices: [
      '先算 7.5 × 12.5，再乘 6.4 ÷ 2',
      '先算 7.5 + 12.5 = 20，再乘 6.4（不用除以 2）',
      '先算 7.5 + 12.5 = 20，再算 20 × 6.4 ÷ 2'
    ],
    correctFormulaIndex: 2,
    formulaFeedbackByIndex: [
      '拼成的大平行四边形底是「上底 + 下底」，是加法凑整 7.5 + 12.5 = 20 哦！',
      '20 × 6.4 是两块侧板拼成的大平行四边形面积，求一块侧板必须 ÷ 2！',
      '太丝滑了！7.5 + 12.5 凑整得 20，20 ÷ 2 = 10，10 × 6.4 一秒口算出答案！'
    ],
    answer: 64,
    wrongHints: [
      { match: 128, message: '20 × 6.4 = 128 是两个梯形拼成的面积，别忘了除以 2 哦！' },
      { match: 640, message: '注意 6.4 有一位小数！10 × 6.4 = 64，不是 640 哦！' }
    ],
    hint: '巧算：7.5 + 12.5 = 20，再用 20 ÷ 2 = 10，最后 10 × 6.4 就出来啦！',
    formulaReveal: '上底 + 下底凑整：7.5 + 12.5 = 20 cm → S = 20 × 6.4 ÷ 2 = 10 × 6.4 = 64 cm²。',
    stars: 3
  }
];
