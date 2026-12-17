import type { GradeLevel } from '../types/game';

export type DecimalCategory = 'add' | 'sub' | 'mul';
export type DecimalAlignRule = 'decimal-dot' | 'right-align';

export interface DecimalCategoryMeta {
  id: DecimalCategory;
  label: string;
  shortLabel: string;
  summary: string;
}

export interface DecimalWrongHint {
  match: string;
  message: string;
}

export interface DecimalMarkCell {
  /** 与对齐后的列索引对应（0 为最左侧数字列，不含小数点列） */
  placeLabel: string;
  /** 草稿小标记文本，如 "进1" / "借1" / "•" */
  mark: string;
  kind: 'carry' | 'borrow';
}

export interface DecimalVerticalLevel {
  id: string;
  grade: GradeLevel;
  category: DecimalCategory;
  categoryLabel: string;
  title: string;
  story: string;
  operandA: string;
  operandB: string;
  operator: '+' | '-' | '×';
  /** 正确对齐规则：加减法为小数点对齐，乘法为末位对齐 */
  correctAlignRule: DecimalAlignRule;
  /** 加减法中是否需要先「末尾补 0」再计算 */
  needsPadZero: boolean;
  /** 需要补零的行（仅 needsPadZero=true 时有值） */
  padTargetRow?: 'a' | 'b';
  /** 补零后的两个展示数（加减法对齐后；乘法保持原数） */
  alignedA: string;
  alignedB: string;
  /** 乘法专用：整数算式结果字符串与总小数位数 */
  mulIntegerProduct?: string;
  mulDecimalPlaces?: number;
  /** 竖式直接算出的原始带尾零结果（如 "15.60" / "10.00" / "0.540"） */
  rawAnswer: string;
  /** 化简后的标准结果（如 "15.6" / "10" / "0.54"） */
  answer: string;
  /** 单位（可选，如 元 / 米 / 千克） */
  unit?: string;
  /** 可选进位/退位草稿小标记（按列位说明） */
  draftMarks: DecimalMarkCell[];
  /** 乘法数小数位草稿说明 */
  mulCountTip?: string;
  /** 常见错答诊断 */
  wrongHints: DecimalWrongHint[];
  /** 按需锦囊（不提前剧透答案） */
  hint: string;
  /** 过关后的逐列拆解复盘 */
  breakdownSteps: string[];
  stars: number;
}

export interface ParsedExactDecimal {
  /** 去除小数点后的精确大整数值 */
  scaled: bigint;
  /** 小数位数 */
  scale: number;
  /** 化简后的规范字符串（无多余前导/末尾零） */
  canonical: string;
  /** 原始输入是否包含小数点后的末尾多余 0（如 10.00 / 1.50 / 0.540） */
  hasRedundantTrailingZeros: boolean;
}

export interface DecimalStep1Evaluation {
  ok: boolean;
  alignWrong: boolean;
  padZeroMissing: boolean;
  mulPlacesWrong: boolean;
  feedback: string;
}

export interface DecimalAnswerEvaluation {
  ok: boolean;
  hasTrailingZerosTip: boolean;
  simplifiedTip?: string;
  feedback: string;
}

export interface VerticalGridColumn {
  kind: 'digit' | 'dot';
  placeLabel: string;
  cellA: string;
  cellB: string;
  /** 若该格由「一键补 0」填补，标记为 padded */
  isPaddedA?: boolean;
  isPaddedB?: boolean;
  /** 若尚未点击补 0，显示待补占位提示 */
  isPendingPadA?: boolean;
  isPendingPadB?: boolean;
  /** 是否属于小数部分（用于乘法高亮数小数位） */
  isFraction?: boolean;
  /** 进位/退位小标记 */
  draftMark?: DecimalMarkCell;
}

export const DECIMAL_CATEGORIES: readonly DecimalCategoryMeta[] = [
  {
    id: 'add',
    label: '小数加法对位',
    shortLabel: '小数加法',
    summary: '小数点对齐再相加，位数不够末尾可补 0，满十向前一位进 1'
  },
  {
    id: 'sub',
    label: '小数减法补零借位',
    shortLabel: '小数减法',
    summary: '被减数位数少时末尾先补 0，不够减向前一位借 1 当 10'
  },
  {
    id: 'mul',
    label: '五上衔接 · 小数乘法',
    shortLabel: '小数乘法',
    summary: '先末位对齐按整数乘，再数两个因数一共有几位小数点小数点'
  }
];

function pow10BigInt(exp: number): bigint {
  let result = 1n;
  for (let i = 0; i < exp; i++) {
    result *= 10n;
  }
  return result;
}

/**
 * 将整数化定点数格式化为指定小数位数的原始字符串（不做尾零化简）。
 */
export function formatScaledFixed(scaled: bigint, scale: number): string {
  const negative = scaled < 0n;
  const absVal = negative ? -scaled : scaled;
  const digits = absVal.toString();
  if (scale <= 0) {
    return `${negative ? '-' : ''}${digits}`;
  }
  const padded = digits.padStart(scale + 1, '0');
  const intPart = padded.slice(0, padded.length - scale);
  const fracPart = padded.slice(padded.length - scale);
  return `${negative ? '-' : ''}${intPart}.${fracPart}`;
}

/**
 * 将整数化定点数化简为最简小数/整数字符串（去掉小数末尾多余的 0 与尾随小数点）。
 */
export function formatScaledCanonical(scaled: bigint, scale: number): string {
  const fixed = formatScaledFixed(scaled, scale);
  if (!fixed.includes('.')) return fixed;
  const trimmed = fixed.replace(/0+$/, '').replace(/\.$/, '');
  return trimmed === '-0' ? '0' : trimmed;
}

/**
 * 精确解析十进制数字符串（完全使用 BigInt，彻底杜绝 IEEE 754 浮点误差）。
 * 支持全角数字、中文小数点、首尾空格与千位逗号。
 */
export function parseExactDecimal(raw: string): ParsedExactDecimal | null {
  if (typeof raw !== 'string') return null;
  const normalized = raw
    .trim()
    .replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/[．。]/g, '.')
    .replace(/[,，\s]/g, '');

  if (!normalized || !/^\d+(?:\.\d+)?$/.test(normalized)) {
    return null;
  }

  const dotIdx = normalized.indexOf('.');
  if (dotIdx === -1) {
    const scaled = BigInt(normalized);
    return {
      scaled,
      scale: 0,
      canonical: scaled.toString(),
      hasRedundantTrailingZeros: false
    };
  }

  const intStr = normalized.slice(0, dotIdx);
  const fracStr = normalized.slice(dotIdx + 1);
  const scale = fracStr.length;
  const scaled = BigInt(`${intStr}${fracStr}`);
  const canonical = formatScaledCanonical(scaled, scale);
  const hasRedundantTrailingZeros = fracStr.endsWith('0');

  return {
    scaled,
    scale,
    canonical,
    hasRedundantTrailingZeros
  };
}

/**
 * 纯整数化精确计算小数加/减/乘结果，绝不使用 JS 浮点加减乘。
 */
export function computeExactDecimalOperation(
  operandA: string,
  operandB: string,
  operator: '+' | '-' | '×'
): { raw: string; canonical: string; scaled: bigint; scale: number } {
  const a = parseExactDecimal(operandA);
  const b = parseExactDecimal(operandB);
  if (!a || !b) {
    throw new Error(`Invalid decimal operands: ${operandA} ${operator} ${operandB}`);
  }

  if (operator === '+' || operator === '-') {
    const scale = Math.max(a.scale, b.scale);
    const alignedA = a.scaled * pow10BigInt(scale - a.scale);
    const alignedB = b.scaled * pow10BigInt(scale - b.scale);
    const scaled = operator === '+' ? alignedA + alignedB : alignedA - alignedB;
    return {
      raw: formatScaledFixed(scaled, scale),
      canonical: formatScaledCanonical(scaled, scale),
      scaled,
      scale
    };
  }

  const scale = a.scale + b.scale;
  const scaled = a.scaled * b.scaled;
  return {
    raw: formatScaledFixed(scaled, scale),
    canonical: formatScaledCanonical(scaled, scale),
    scaled,
    scale
  };
}

/**
 * 精确判断两个十进制字符串是否数值等价（如 "10.00" === "10"、"1.50" === "1.5"）。
 */
export function areDecimalsEquivalent(rawA: string, rawB: string): boolean {
  const a = parseExactDecimal(rawA);
  const b = parseExactDecimal(rawB);
  if (!a || !b) return false;
  if (a.scale === b.scale) {
    return a.scaled === b.scaled;
  }
  if (a.scale < b.scale) {
    return a.scaled * pow10BigInt(b.scale - a.scale) === b.scaled;
  }
  return a.scaled === b.scaled * pow10BigInt(a.scale - b.scale);
}

/**
 * 生成方格竖式纸的列数据结构（供加减法与乘法可视化渲染）。
 */
export function buildVerticalGridColumns(
  level: DecimalVerticalLevel,
  options: {
    alignRule: DecimalAlignRule | null;
    zeroPadded: boolean;
  }
): VerticalGridColumn[] {
  const markMap = new Map<string, DecimalMarkCell>();
  for (const m of level.draftMarks) {
    markMap.set(m.placeLabel, m);
  }

  // 乘法模式：末位对齐按整数列排列，展示因数小数位高亮
  if (level.category === 'mul') {
    const aParts = level.operandA.split('.');
    const bParts = level.operandB.split('.');
    const aChars = level.operandA.replace('.', '').split('');
    const bChars = level.operandB.replace('.', '').split('');
    const aFracLen = aParts[1]?.length ?? 0;
    const bFracLen = bParts[1]?.length ?? 0;

    // 当孩子误选「小数点对齐」时，展示故意错开的对照视图
    if (options.alignRule === 'decimal-dot') {
      const maxInt = Math.max((aParts[0] ?? '').length, (bParts[0] ?? '').length);
      const maxFrac = Math.max(aFracLen, bFracLen);
      const cols: VerticalGridColumn[] = [];
      const aInt = (aParts[0] ?? '').padStart(maxInt, ' ');
      const bInt = (bParts[0] ?? '').padStart(maxInt, ' ');
      for (let i = 0; i < maxInt; i++) {
        cols.push({
          kind: 'digit',
          placeLabel: i === maxInt - 1 ? '个位' : '十位',
          cellA: aInt[i] === ' ' ? '' : (aInt[i] ?? ''),
          cellB: bInt[i] === ' ' ? '' : (bInt[i] ?? '')
        });
      }
      if (maxFrac > 0) {
        cols.push({
          kind: 'dot',
          placeLabel: '点',
          cellA: aFracLen > 0 ? '.' : '',
          cellB: bFracLen > 0 ? '.' : ''
        });
        const aFrac = (aParts[1] ?? '').padEnd(maxFrac, ' ');
        const bFrac = (bParts[1] ?? '').padEnd(maxFrac, ' ');
        for (let i = 0; i < maxFrac; i++) {
          cols.push({
            kind: 'digit',
            placeLabel: i === 0 ? '十分' : '百分',
            cellA: aFrac[i] === ' ' ? '' : (aFrac[i] ?? ''),
            cellB: bFrac[i] === ' ' ? '' : (bFrac[i] ?? ''),
            isFraction: true
          });
        }
      }
      return cols;
    }

    // 末位对齐视图（含小数点附着在对应格后）
    const totalCols = Math.max(aChars.length, bChars.length);
    const padA = totalCols - aChars.length;
    const padB = totalCols - bChars.length;
    const cols: VerticalGridColumn[] = [];

    for (let i = 0; i < totalCols; i++) {
      const idxA = i - padA;
      const idxB = i - padB;
      const chA = idxA >= 0 ? (aChars[idxA] ?? '') : '';
      const chB = idxB >= 0 ? (bChars[idxB] ?? '') : '';
      const aHasDotAfter = aFracLen > 0 && idxA === aChars.length - aFracLen - 1;
      const bHasDotAfter = bFracLen > 0 && idxB === bChars.length - bFracLen - 1;
      const isFracA = aFracLen > 0 && idxA >= aChars.length - aFracLen;
      const isFracB = bFracLen > 0 && idxB >= bChars.length - bFracLen;
      const placeLabel = `第${totalCols - i}列`;

      cols.push({
        kind: 'digit',
        placeLabel,
        cellA: aHasDotAfter ? `${chA}.` : chA,
        cellB: bHasDotAfter ? `${chB}.` : chB,
        isFraction: isFracA || isFracB,
        draftMark: markMap.get(placeLabel)
      });
    }
    return cols;
  }

  // 加减法模式
  const [aIntRaw = '0', aFracRaw = ''] = level.operandA.split('.');
  const [bIntRaw = '0', bFracRaw = ''] = level.operandB.split('.');

  // 误选「末位对齐」时，把两个数的字符从最右端排齐，直观暴露小数点错位
  if (options.alignRule === 'right-align') {
    const aTokens = level.operandA.split('');
    const bTokens = level.operandB.split('');
    const len = Math.max(aTokens.length, bTokens.length);
    const cols: VerticalGridColumn[] = [];
    for (let i = 0; i < len; i++) {
      const idxA = i - (len - aTokens.length);
      const idxB = i - (len - bTokens.length);
      const chA = idxA >= 0 ? (aTokens[idxA] ?? '') : '';
      const chB = idxB >= 0 ? (bTokens[idxB] ?? '') : '';
      cols.push({
        kind: chA === '.' && chB === '.' ? 'dot' : 'digit',
        placeLabel: `错位${i + 1}`,
        cellA: chA,
        cellB: chB
      });
    }
    return cols;
  }

  // 正确「小数点对齐」方格竖式
  const intPlaceNames = ['个位', '十位', '百位'];
  const fracPlaceNames = ['十分位', '百分位', '千分位'];
  let maxInt = Math.max(aIntRaw.length, bIntRaw.length);
  for (const m of level.draftMarks) {
    const idx = intPlaceNames.indexOf(m.placeLabel);
    if (idx >= 0 && idx + 1 > maxInt) {
      maxInt = idx + 1;
    }
  }
  const maxFrac = Math.max(aFracRaw.length, bFracRaw.length);

  const aIntPadded = aIntRaw.padStart(maxInt, ' ');
  const bIntPadded = bIntRaw.padStart(maxInt, ' ');
  const cols: VerticalGridColumn[] = [];

  for (let i = 0; i < maxInt; i++) {
    const placeFromRight = maxInt - 1 - i;
    const placeLabel = intPlaceNames[placeFromRight] ?? `左${placeFromRight + 1}`;
    cols.push({
      kind: 'digit',
      placeLabel,
      cellA: aIntPadded[i] === ' ' ? '' : (aIntPadded[i] ?? ''),
      cellB: bIntPadded[i] === ' ' ? '' : (bIntPadded[i] ?? ''),
      draftMark: markMap.get(placeLabel)
    });
  }

  if (maxFrac > 0) {
    const aNeedsDot = aFracRaw.length === 0;
    const bNeedsDot = bFracRaw.length === 0;
    cols.push({
      kind: 'dot',
      placeLabel: '小数点',
      cellA: aNeedsDot ? (options.zeroPadded ? '.' : '') : '.',
      cellB: bNeedsDot ? (options.zeroPadded ? '.' : '') : '.',
      isPaddedA: aNeedsDot && options.zeroPadded,
      isPaddedB: bNeedsDot && options.zeroPadded,
      isPendingPadA: aNeedsDot && !options.zeroPadded && level.needsPadZero,
      isPendingPadB: bNeedsDot && !options.zeroPadded && level.needsPadZero
    });

    for (let i = 0; i < maxFrac; i++) {
      const placeLabel = fracPlaceNames[i] ?? `小数${i + 1}`;
      const rawA = aFracRaw[i] ?? '';
      const rawB = bFracRaw[i] ?? '';
      const missingA = rawA === '';
      const missingB = rawB === '';
      cols.push({
        kind: 'digit',
        placeLabel,
        cellA: missingA ? (options.zeroPadded ? '0' : '') : rawA,
        cellB: missingB ? (options.zeroPadded ? '0' : '') : rawB,
        isPaddedA: missingA && options.zeroPadded,
        isPaddedB: missingB && options.zeroPadded,
        isPendingPadA: missingA && !options.zeroPadded && level.needsPadZero,
        isPendingPadB: missingB && !options.zeroPadded && level.needsPadZero,
        isFraction: true,
        draftMark: markMap.get(placeLabel)
      });
    }
  }

  return cols;
}

/**
 * 校验第 1 步（竖式对位 + 补零 / 乘法数小数位）。
 */
export function evaluateDecimalStep1(
  level: DecimalVerticalLevel,
  selectedAlign: DecimalAlignRule | null,
  zeroPadded: boolean,
  selectedMulPlaces: number | null
): DecimalStep1Evaluation {
  if (!selectedAlign) {
    return {
      ok: false,
      alignWrong: true,
      padZeroMissing: false,
      mulPlacesWrong: false,
      feedback: '先点选上方的「怎么对齐」按钮，看看方格纸上的数字怎么站队吧！'
    };
  }

  if (selectedAlign !== level.correctAlignRule) {
    if (level.category === 'mul') {
      return {
        ok: false,
        alignWrong: true,
        padZeroMissing: false,
        mulPlacesWrong: false,
        feedback: '小数乘法不需要小数点对齐哦！应该选「末位对齐」，先按整数乘法算出积，最后再数小数位。'
      };
    }
    return {
      ok: false,
      alignWrong: true,
      padZeroMissing: false,
      mulPlacesWrong: false,
      feedback: '看方格纸！如果末位对齐，小数点就错开了，个位和十分位会串门哦。小数加减法必须「小数点对齐」！'
    };
  }

  if (level.needsPadZero && !zeroPadded) {
    const rowTip =
      level.category === 'sub'
        ? `被减数 ${level.operandA} 小数位数不够，先点「一键末尾补 0」变成 ${level.alignedA}，退位才不会出错哦！`
        : `位数不同时，点一下「一键末尾补 0」把 ${level.padTargetRow === 'a' ? level.operandA : level.operandB} 补齐，每一列都整整齐齐！`;
    return {
      ok: false,
      alignWrong: false,
      padZeroMissing: true,
      mulPlacesWrong: false,
      feedback: rowTip
    };
  }

  if (level.category === 'mul') {
    if (selectedMulPlaces === null) {
      return {
        ok: false,
        alignWrong: false,
        padZeroMissing: false,
        mulPlacesWrong: true,
        feedback: '对齐对啦！再数一数两个因数一共有几位小数，点选下面的位数按钮吧。'
      };
    }
    if (selectedMulPlaces !== level.mulDecimalPlaces) {
      return {
        ok: false,
        alignWrong: false,
        padZeroMissing: false,
        mulPlacesWrong: true,
        feedback: `再仔细数数小数点后面的数字个数：${level.operandA} 和 ${level.operandB} 一共有几位小数呢？`
      };
    }
  }

  return {
    ok: true,
    alignWrong: false,
    padZeroMissing: false,
    mulPlacesWrong: false,
    feedback:
      level.category === 'mul'
        ? `对位和小数位数全对！按整数算出积，再从右往左数 ${level.mulDecimalPlaces} 位点上小数点吧！`
        : '小数点笔直对齐，数位一目了然！现在逐列算出最终结果吧！'
  };
}

/**
 * 校验第 2 步数值答案（精确 BigInt 等价判定，支持如 10.00 === 10 并温柔提示化简）。
 */
export function evaluateDecimalAnswer(
  level: DecimalVerticalLevel,
  rawInput: string
): DecimalAnswerEvaluation {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      ok: false,
      hasTrailingZerosTip: false,
      feedback: '先用下方数字键盘输入你算出的竖式结果再检查哦！'
    };
  }

  const parsed = parseExactDecimal(trimmed);
  if (!parsed) {
    return {
      ok: false,
      hasTrailingZerosTip: false,
      feedback: '这里只需要输入整数或小数（最多一个小数点），检查一下格式哦！'
    };
  }

  if (areDecimalsEquivalent(trimmed, level.answer)) {
    if (parsed.hasRedundantTrailingZeros) {
      return {
        ok: true,
        hasTrailingZerosTip: true,
        simplifiedTip: `小贴士：${trimmed} 和 ${level.answer} 大小完全一样，根据小数的基本性质，末尾多余的 0 可以划掉化简写成 ${level.answer} 哦！`,
        feedback: `计算完全正确！结果就是 ${level.answer}！`
      };
    }
    return {
      ok: true,
      hasTrailingZerosTip: false,
      feedback: `太棒了！算得又准又简洁，答案就是 ${level.answer}！`
    };
  }

  // 匹配高频错因诊断
  for (const hint of level.wrongHints) {
    if (areDecimalsEquivalent(trimmed, hint.match)) {
      return {
        ok: false,
        hasTrailingZerosTip: false,
        feedback: hint.message
      };
    }
  }

  return {
    ok: false,
    hasTrailingZerosTip: false,
    feedback:
      level.category === 'mul'
        ? '再检查一下整数乘积和小数点位置，也可以打开「草稿辅助标记」看一看！'
        : '差一点点！从最右边一列往左逐列核对，也可以打开「进位/退位小标记」检查一下哦。'
  };
}

export const DECIMAL_VERTICAL_LEVELS: readonly DecimalVerticalLevel[] = [
  /* ==================== 小数加法对位（5 关） ==================== */
  {
    id: 'dec-add-1',
    grade: 4,
    category: 'add',
    categoryLabel: '小数加法对位',
    title: '文具小账单：位数不同先补 0',
    story: '小羊驼买了一本 12.6 元的科普书和一支 3.45 元的荧光笔，一共需要付多少元？',
    operandA: '12.6',
    operandB: '3.45',
    operator: '+',
    correctAlignRule: 'decimal-dot',
    needsPadZero: true,
    padTargetRow: 'a',
    alignedA: '12.60',
    alignedB: '3.45',
    rawAnswer: '16.05',
    answer: '16.05',
    unit: '元',
    draftMarks: [{ placeLabel: '个位', mark: '进1', kind: 'carry' }],
    wrongHints: [
      { match: '15.05', message: '十分位 6 + 4 = 10，满十要向个位进 1，个位 2 + 3 + 1 = 6 哦！' },
      { match: '4.71', message: '好像把 12.6 和 3.45 末位对齐了！小数加法一定要小数点对齐哦。' },
      { match: '15.105', message: '十分位 6 + 4 = 10 不能直接写 10，要写 0 并向个位进 1 哦！' }
    ],
    hint: '把 12.6 末尾补 0 写成 12.60，再按百分位 → 十分位 → 个位 → 十位依次相加。',
    breakdownSteps: [
      '补零对齐：12.6 = 12.60，与 3.45 小数点对齐。',
      '百分位：0 + 5 = 5；十分位：6 + 4 = 10，写 0 向个位进 1。',
      '个位：2 + 3 + 1 = 6；十位：1 落下来 → 结果 16.05 元。'
    ],
    stars: 2
  },
  {
    id: 'dec-add-2',
    grade: 4,
    category: 'add',
    categoryLabel: '小数加法对位',
    title: '整数加小数：隐藏的小数点在哪？',
    story: '手工课准备了 8 米蓝丝带和 4.75 米粉丝带，两条丝带接起来一共长多少米？',
    operandA: '8',
    operandB: '4.75',
    operator: '+',
    correctAlignRule: 'decimal-dot',
    needsPadZero: true,
    padTargetRow: 'a',
    alignedA: '8.00',
    alignedB: '4.75',
    rawAnswer: '12.75',
    answer: '12.75',
    unit: '米',
    draftMarks: [{ placeLabel: '十位', mark: '进1', kind: 'carry' }],
    wrongHints: [
      { match: '4.83', message: '整数 8 的小数点藏在个位右下角（8.00），不能把 8 对齐到百分位 5 下面哦！' },
      { match: '5.55', message: '整数 8 是 8 个一，要和 4.75 的个位 4 对齐，而不是和十分位 7 对齐哦！' }
    ],
    hint: '整数 8 的小数点在个位右下角，补零写成 8.00，再和 4.75 小数点对齐相加。',
    breakdownSteps: [
      '把整数 8 改写成 8.00，让个位 8 与 4.75 的个位 4 精准对齐。',
      '小数部分：0.00 + 0.75 = 0.75。',
      '整数部分：8 + 4 = 12 → 合起来是 12.75 米。'
    ],
    stars: 2
  },
  {
    id: 'dec-add-3',
    grade: 4,
    category: 'add',
    categoryLabel: '小数加法对位',
    title: '连续进位与末尾化简',
    story: '水果篮里有 9.86 千克苹果和 5.74 千克雪梨，两种水果一共重多少千克？',
    operandA: '9.86',
    operandB: '5.74',
    operator: '+',
    correctAlignRule: 'decimal-dot',
    needsPadZero: false,
    alignedA: '9.86',
    alignedB: '5.74',
    rawAnswer: '15.60',
    answer: '15.6',
    unit: '千克',
    draftMarks: [
      { placeLabel: '十分位', mark: '进1', kind: 'carry' },
      { placeLabel: '个位', mark: '进1', kind: 'carry' }
    ],
    wrongHints: [
      { match: '15.5', message: '百分位 6 + 4 = 10 进 1 后，十分位是 8 + 7 + 1 = 16，写 6 不是 5 哦！' },
      { match: '14.6', message: '十分位 8 + 7 + 1 = 16 向个位进 1，个位 9 + 5 + 1 = 15 哦！' },
      { match: '14.5', message: '百分位和十分位都满十啦，别忘了连续向前一位进 1！' }
    ],
    hint: '百分位 6 + 4 = 10 进 1，十分位 8 + 7 + 1 = 16 再进 1；算完后小数末尾的 0 可以化简。',
    breakdownSteps: [
      '百分位：6 + 4 = 10，写 0 向十分位进 1。',
      '十分位：8 + 7 + 1 = 16，写 6 向个位进 1。',
      '个位：9 + 5 + 1 = 15 → 竖式得 15.60，化简末尾 0 为 15.6 千克。'
    ],
    stars: 2
  },
  {
    id: 'dec-add-4',
    grade: 4,
    category: 'add',
    categoryLabel: '小数加法对位',
    title: '第二个数补零再进位',
    story: '植物园上午游览路线长 6.58 千米，下午路线长 14.7 千米，全天共走了多少千米？',
    operandA: '6.58',
    operandB: '14.7',
    operator: '+',
    correctAlignRule: 'decimal-dot',
    needsPadZero: true,
    padTargetRow: 'b',
    alignedA: '6.58',
    alignedB: '14.70',
    rawAnswer: '21.28',
    answer: '21.28',
    unit: '千米',
    draftMarks: [
      { placeLabel: '个位', mark: '进1', kind: 'carry' },
      { placeLabel: '十位', mark: '进1', kind: 'carry' }
    ],
    wrongHints: [
      { match: '8.05', message: '小心！把 14.7 末位对齐当成了 1.47，必须把小数点对齐写成 14.70 哦！' },
      { match: '20.28', message: '十分位 5 + 7 = 12，向个位进 1 后，个位 6 + 4 + 1 = 11 哦！' },
      { match: '11.28', message: '个位 6 + 4 + 1 = 11 满十，还要向十位进 1，十位 1 + 1 = 2！' }
    ],
    hint: '把 14.7 末尾补 0 成 14.70，注意 6 在个位要和 4 对齐，十分位和个位都会进位。',
    breakdownSteps: [
      '补零对齐：14.7 = 14.70，6.58 的个位 6 与 14.70 的个位 4 对齐。',
      '百分位：8 + 0 = 8；十分位：5 + 7 = 12，写 2 向个位进 1。',
      '个位：6 + 4 + 1 = 11，写 1 向十位进 1；十位：1 + 1 = 2 → 21.28 千米。'
    ],
    stars: 3
  },
  {
    id: 'dec-add-5',
    grade: 4,
    category: 'add',
    categoryLabel: '小数加法对位',
    title: '满十双进位凑整数',
    story: '班级图书角新买了两套画册，价格分别是 18.95 元和 7.05 元，一共花了多少元？',
    operandA: '18.95',
    operandB: '7.05',
    operator: '+',
    correctAlignRule: 'decimal-dot',
    needsPadZero: false,
    alignedA: '18.95',
    alignedB: '7.05',
    rawAnswer: '26.00',
    answer: '26',
    unit: '元',
    draftMarks: [
      { placeLabel: '十分位', mark: '进1', kind: 'carry' },
      { placeLabel: '个位', mark: '进1', kind: 'carry' },
      { placeLabel: '十位', mark: '进1', kind: 'carry' }
    ],
    wrongHints: [
      { match: '25', message: '百分位 5+5=10 进 1 后，十分位 9+0+1=10 还要继续向个位进 1 哦！' },
      { match: '25.9', message: '百分位 5+5=10 向十分位进 1，十分位变成 9+0+1=10 啦！' },
      { match: '16', message: '个位 8+7+1=16 满十向十位进 1，十位 1+1=2 哦！' }
    ],
    hint: '从百分位开始一路向高一位进 1，最后得到 .00 可以直接化简成整数！',
    breakdownSteps: [
      '百分位：5 + 5 = 10，写 0 向十分位进 1。',
      '十分位：9 + 0 + 1 = 10，写 0 向个位进 1。',
      '个位：8 + 7 + 1 = 16，写 6 向十位进 1；十位 1 + 1 = 2 → 26.00 = 26 元。'
    ],
    stars: 3
  },

  /* ==================== 小数减法借位与补零（5 关） ==================== */
  {
    id: 'dec-sub-1',
    grade: 4,
    category: 'sub',
    categoryLabel: '小数减法补零借位',
    title: '被减数末尾补 0 再退位',
    story: '一根长 7.2 米的木条，做书架用去了 2.85 米，还剩下多少米？',
    operandA: '7.2',
    operandB: '2.85',
    operator: '-',
    correctAlignRule: 'decimal-dot',
    needsPadZero: true,
    padTargetRow: 'a',
    alignedA: '7.20',
    alignedB: '2.85',
    rawAnswer: '4.35',
    answer: '4.35',
    unit: '米',
    draftMarks: [
      { placeLabel: '个位', mark: '借1', kind: 'borrow' },
      { placeLabel: '十分位', mark: '借1', kind: 'borrow' }
    ],
    wrongHints: [
      { match: '4.45', message: '百分位 0 减 5 借了 1，十分位的 2 变成 1，再借 1 是 11 - 8 = 3，不是 4 哦！' },
      { match: '5.35', message: '十分位向个位借 1 后，个位 7 变成 6，6 - 2 = 4，不是 5 哦！' },
      { match: '5.65', message: '千万不能把减数的 5 直接抄下来或用大数减小数，要先补 0 成 7.20 再退位！' }
    ],
    hint: '先把 7.2 末尾补 0 写成 7.20，从百分位开始算起，不够减就向前一位借 1 当 10，记得把被借位减 1 哦！',
    breakdownSteps: [
      '被减数补零：7.2 = 7.20，绝不能把减数的百分位 5 直接照抄。',
      '百分位：0 减 5 不够，借 1 得 10 - 5 = 5。',
      '十分位：2 变 1 再借 1 得 11 - 8 = 3；个位：7 变 6，6 - 2 = 4 → 4.35 米。'
    ],
    stars: 2
  },
  {
    id: 'dec-sub-2',
    grade: 4,
    category: 'sub',
    categoryLabel: '小数减法补零借位',
    title: '整十数减两位小数：隔零连借',
    story: '带了 10 元钱买一个 3.68 元的卡通橡皮，售货员阿姨应找回多少元？',
    operandA: '10',
    operandB: '3.68',
    operator: '-',
    correctAlignRule: 'decimal-dot',
    needsPadZero: true,
    padTargetRow: 'a',
    alignedA: '10.00',
    alignedB: '3.68',
    rawAnswer: '6.32',
    answer: '6.32',
    unit: '元',
    draftMarks: [
      { placeLabel: '十位', mark: '借1', kind: 'borrow' },
      { placeLabel: '个位', mark: '剩9', kind: 'borrow' },
      { placeLabel: '十分位', mark: '剩9', kind: 'borrow' }
    ],
    wrongHints: [
      { match: '7.32', message: '10.00 连续退位后，个位 0 变成了 9，9 - 3 = 6，不是 7 哦！' },
      { match: '6.42', message: '十分位借给百分位 1 后剩下 9，9 - 6 = 3，不是 4 哦！' },
      { match: '7.68', message: '不能只算 10 - 3 再抄下 .68！把 10 补成 10.00，每一位都要认真相减。' }
    ],
    hint: '10 补成 10.00，连续借位后记住口诀：百分位 10 - 8，十分位 9 - 6，个位 9 - 3。',
    breakdownSteps: [
      '整数 10 补零写成 10.00，小数点与 3.68 笔直对齐。',
      '连续退位：十位借 1 后，个位和十分位各剩 9，百分位变成 10。',
      '逐位相减：10 - 8 = 2，9 - 6 = 3，9 - 3 = 6 → 找回 6.32 元。'
    ],
    stars: 2
  },
  {
    id: 'dec-sub-3',
    grade: 4,
    category: 'sub',
    categoryLabel: '小数减法补零借位',
    title: '中间带 0 的连续退位',
    story: '一箱矿泉水重 15.04 千克，运动会喝掉了 6.78 千克，现在还剩多少千克？',
    operandA: '15.04',
    operandB: '6.78',
    operator: '-',
    correctAlignRule: 'decimal-dot',
    needsPadZero: false,
    alignedA: '15.04',
    alignedB: '6.78',
    rawAnswer: '8.26',
    answer: '8.26',
    unit: '千克',
    draftMarks: [
      { placeLabel: '十位', mark: '借1', kind: 'borrow' },
      { placeLabel: '个位', mark: '借1', kind: 'borrow' },
      { placeLabel: '十分位', mark: '剩9', kind: 'borrow' }
    ],
    wrongHints: [
      { match: '8.36', message: '十分位原本是 0，借来 10 又借给百分位 1，只剩 9 啦！9 - 7 = 2。' },
      { match: '9.26', message: '个位 5 被借走 1 变成 4，再向十位借 1 是 14 - 6 = 8 哦！' },
      { match: '8.74', message: '不能倒着用 8-4 和 7-0 哦！不够减要向前一位借 1 当 10。' }
    ],
    hint: '百分位 4 减 8 不够，十分位是 0，要向个位 5 借 1，十分位留 9，百分位变 14。',
    breakdownSteps: [
      '百分位：14 - 8 = 6。',
      '十分位：0 借来 10 后又借出 1 剩 9，9 - 7 = 2。',
      '个位与十位：15 被借 1 剩 14，14 - 6 = 8 → 8.26 千克。'
    ],
    stars: 3
  },
  {
    id: 'dec-sub-4',
    grade: 4,
    category: 'sub',
    categoryLabel: '小数减法补零借位',
    title: '跨小数点连续借位',
    story: '气象站测得昨天气温 12.3℃，今天降温下降了 4.76℃，今天气温是多少℃？',
    operandA: '12.3',
    operandB: '4.76',
    operator: '-',
    correctAlignRule: 'decimal-dot',
    needsPadZero: true,
    padTargetRow: 'a',
    alignedA: '12.30',
    alignedB: '4.76',
    rawAnswer: '7.54',
    answer: '7.54',
    unit: '℃',
    draftMarks: [
      { placeLabel: '十位', mark: '借1', kind: 'borrow' },
      { placeLabel: '个位', mark: '借1', kind: 'borrow' },
      { placeLabel: '十分位', mark: '借1', kind: 'borrow' }
    ],
    wrongHints: [
      { match: '7.64', message: '十分位 3 借给百分位 1 后变 2，2 减 7 不够借 1 成 12，12 - 7 = 5 哦！' },
      { match: '8.54', message: '个位 2 被十分位借走 1 后变 1，再借 1 成 11，11 - 4 = 7！' }
    ],
    hint: '先补零把 12.3 写成 12.30，然后从右到左检查每一次借位后的剩余数字。',
    breakdownSteps: [
      '补零对齐：12.3 = 12.30。',
      '百分位：10 - 6 = 4；十分位：3 变 2 再借 1，12 - 7 = 5。',
      '整数部分：12 借 1 剩 11，11 - 4 = 7 → 7.54 ℃。'
    ],
    stars: 3
  },
  {
    id: 'dec-sub-5',
    grade: 4,
    category: 'sub',
    categoryLabel: '小数减法补零借位',
    title: '高频易错大关：20.5 - 8.55',
    story: '实验室大桶里装了 20.5 升清水，实验用去 8.55 升，桶里还剩多少升？',
    operandA: '20.5',
    operandB: '8.55',
    operator: '-',
    correctAlignRule: 'decimal-dot',
    needsPadZero: true,
    padTargetRow: 'a',
    alignedA: '20.50',
    alignedB: '8.55',
    rawAnswer: '11.95',
    answer: '11.95',
    unit: '升',
    draftMarks: [
      { placeLabel: '十位', mark: '借1', kind: 'borrow' },
      { placeLabel: '个位', mark: '剩9', kind: 'borrow' },
      { placeLabel: '十分位', mark: '借1', kind: 'borrow' }
    ],
    wrongHints: [
      { match: '12.05', message: '中陷阱啦！百分位借走 1 后，十分位 5 变成了 4，4 减 5 不够还要继续向个位借 1 哦！' },
      { match: '12.95', message: '十位 2 借 1 后只剩 1，个位 0 借来 10 又借给十分位 1 剩 9，9 - 8 = 1，整数部分是 11！' },
      { match: '11.05', message: '十分位 4 借 1 变成 14，14 - 5 = 9，不是 0 哦！' }
    ],
    hint: '补成 20.50 后千万注意：十分位 5 被借 1 变 4，4 < 5 必须再向 20 借 1！',
    breakdownSteps: [
      '补零对齐：20.5 = 20.50。',
      '百分位：10 - 5 = 5；十分位：5 变 4 再借 1 得 14 - 5 = 9。',
      '整数部分：20 被借 1 剩 19，19 - 8 = 11 → 11.95 升。'
    ],
    stars: 3
  },

  /* ==================== 五上衔接 · 小数乘法数小数位（5 关） ==================== */
  {
    id: 'dec-mul-1',
    grade: 5,
    category: 'mul',
    categoryLabel: '五上衔接 · 小数乘法',
    title: '小数乘整数：数出 1 位小数',
    story: '每支彩绘铅笔 2.4 元，小羊驼买了 3 支，一共需要多少元？',
    operandA: '2.4',
    operandB: '3',
    operator: '×',
    correctAlignRule: 'right-align',
    needsPadZero: false,
    alignedA: '2.4',
    alignedB: '3',
    mulIntegerProduct: '72',
    mulDecimalPlaces: 1,
    rawAnswer: '7.2',
    answer: '7.2',
    unit: '元',
    draftMarks: [{ placeLabel: '第2列', mark: '进1', kind: 'carry' }],
    mulCountTip: '2.4 有 1 位小数，3 有 0 位小数 → 积从右往左数 1 位点小数点。',
    wrongHints: [
      { match: '72', message: '整数 24 × 3 = 72 算对啦！别忘了 2.4 有 1 位小数，从右往左数 1 位点小数点！' },
      { match: '0.72', message: '多点了一位小数哦！因数 2.4 和 3 一共只有 1 位小数。' },
      { match: '6.2', message: '4 × 3 = 12 进 1，2 × 3 + 1 = 7，别漏加进位 1 哦！' }
    ],
    hint: '先按整数算 24 × 3 = 72，再从积的右边起数出 1 位点上小数点。',
    breakdownSteps: [
      '末位对齐，先把 2.4 × 3 看成整数 24 × 3 = 72。',
      '数小数位：2.4 有 1 位小数，3 是整数（0 位），共 1 位小数。',
      '从 72 右边起数 1 位点小数点 → 7.2 元。'
    ],
    stars: 2
  },
  {
    id: 'dec-mul-2',
    grade: 5,
    category: 'mul',
    categoryLabel: '五上衔接 · 小数乘法',
    title: '黄金好朋友 125 × 8：先点点再去 0',
    story: '每袋饼干净重 1.25 千克，买 8 袋一共重多少千克？',
    operandA: '1.25',
    operandB: '8',
    operator: '×',
    correctAlignRule: 'right-align',
    needsPadZero: false,
    alignedA: '1.25',
    alignedB: '8',
    mulIntegerProduct: '1000',
    mulDecimalPlaces: 2,
    rawAnswer: '10.00',
    answer: '10',
    unit: '千克',
    draftMarks: [
      { placeLabel: '第2列', mark: '进4', kind: 'carry' },
      { placeLabel: '第3列', mark: '进2', kind: 'carry' }
    ],
    mulCountTip: '1.25 有 2 位小数，8 有 0 位小数 → 先在 1000 上点 2 位成 10.00，再化简成 10！',
    wrongHints: [
      { match: '100', message: '1.25 有 2 位小数哦！1000 从右往左数 2 位是 10.00 = 10，不是 100。' },
      { match: '1', message: '数多了一位啦！1.25 只有 2 位小数，从 1000 右边数 2 位是 10.00。' },
      { match: '1000', message: '125 × 8 = 1000 算对了，别忘点上 2 位小数点哦！' }
    ],
    hint: '记住铁律：一定要「先点小数点，再划掉末尾的 0」，千万不能先去 0 再点！',
    breakdownSteps: [
      '按整数计算：125 × 8 = 1000。',
      '数小数位：1.25 有 2 位小数，从 1000 右边起数 2 位点上小数点得 10.00。',
      '划掉小数末尾的 0 化简 → 10 千克。'
    ],
    stars: 2
  },
  {
    id: 'dec-mul-3',
    grade: 5,
    category: 'mul',
    categoryLabel: '五上衔接 · 小数乘法',
    title: '小数乘小数：两位相加数小数',
    story: '一块长方形画布长 3.6 米，宽 0.5 米，这块画布的面积是多少平方米？',
    operandA: '3.6',
    operandB: '0.5',
    operator: '×',
    correctAlignRule: 'right-align',
    needsPadZero: false,
    alignedA: '3.6',
    alignedB: '0.5',
    mulIntegerProduct: '180',
    mulDecimalPlaces: 2,
    rawAnswer: '1.80',
    answer: '1.8',
    unit: '平方米',
    draftMarks: [{ placeLabel: '第2列', mark: '进3', kind: 'carry' }],
    mulCountTip: '3.6 有 1 位小数，0.5 有 1 位小数 → 1 + 1 = 2 位小数！',
    wrongHints: [
      { match: '18', message: '两个因数各有 1 位小数，一共有 1 + 1 = 2 位小数！180 点 2 位是 1.80 = 1.8。' },
      { match: '0.18', message: '多移了一位小数哦！180 从右数 2 位得到 1.80，不是 0.18。' },
      { match: '180', message: '36 × 5 = 180 算对了，记得数 2 位点上小数点！' }
    ],
    hint: '先按整数算出 36 × 5 的积，再数清两个因数合起来共有几位小数，从积的右边起数出对应位数点小数点，最后化简末尾 0。',
    breakdownSteps: [
      '按整数计算：36 × 5 = 180。',
      '数小数位：3.6（1 位）+ 0.5（1 位）= 2 位小数。',
      '从 180 右边起数 2 位点小数点得 1.80，化简为 1.8 平方米。'
    ],
    stars: 3
  },
  {
    id: 'dec-mul-4',
    grade: 5,
    category: 'mul',
    categoryLabel: '五上衔接 · 小数乘法',
    title: '巧算 25 × 4：小数积刚好凑成 1',
    story: '自动滴灌管每小时滴水 2.5 升，工作 0.4 小时一共滴水多少升？',
    operandA: '2.5',
    operandB: '0.4',
    operator: '×',
    correctAlignRule: 'right-align',
    needsPadZero: false,
    alignedA: '2.5',
    alignedB: '0.4',
    mulIntegerProduct: '100',
    mulDecimalPlaces: 2,
    rawAnswer: '1.00',
    answer: '1',
    unit: '升',
    draftMarks: [{ placeLabel: '第2列', mark: '进2', kind: 'carry' }],
    mulCountTip: '2.5（1 位）+ 0.4（1 位）= 2 位小数 → 100 点 2 位变成 1.00 = 1。',
    wrongHints: [
      { match: '10', message: '2.5 有 1 位小数，0.4 也有 1 位小数，合起来共 2 位小数！100 点 2 位是 1.00 = 1。' },
      { match: '0.1', message: '移多了 1 位哦！100 从右边数 2 位刚好是 1.00 = 1。' },
      { match: '100', message: '25 × 4 = 100 算对了，别忘记从右数 2 位点上小数点！' }
    ],
    hint: '先按整数巧算 25 × 4，再数出两个因数一共有几位小数，从右边起数出相应位数点上小数点，再把末尾的 0 化简！',
    breakdownSteps: [
      '按整数计算：25 × 4 = 100。',
      '数小数位：2.5（1 位）+ 0.4（1 位）= 2 位小数。',
      '从 100 右边起数 2 位得 1.00，划掉末尾两个 0 → 1 升。'
    ],
    stars: 3
  },
  {
    id: 'dec-mul-5',
    grade: 5,
    category: 'mul',
    categoryLabel: '五上衔接 · 小数乘法',
    title: '三位小数定位：前面补 0 占位',
    story: '1 千克有机胡萝卜 1.2 元（模拟单价），称了 0.45 千克，需要付多少元？',
    operandA: '0.45',
    operandB: '1.2',
    operator: '×',
    correctAlignRule: 'right-align',
    needsPadZero: false,
    alignedA: '0.45',
    alignedB: '1.2',
    mulIntegerProduct: '540',
    mulDecimalPlaces: 3,
    rawAnswer: '0.540',
    answer: '0.54',
    unit: '元',
    draftMarks: [{ placeLabel: '第2列', mark: '进1', kind: 'carry' }],
    mulCountTip: '0.45（2 位）+ 1.2（1 位）= 3 位小数 → 540 点 3 位成 0.540，再去末尾 0！',
    wrongHints: [
      { match: '5.4', message: '数漏了一位！0.45 有 2 位小数，1.2 有 1 位小数，一共 2 + 1 = 3 位小数哦！' },
      { match: '0.054', message: '注意顺序：540 先数 3 位点小数点变成 0.540，再去末尾 0，答案是 0.54 不是 0.054！' },
      { match: '54', message: '45 × 12 = 540，需要从右往左数 3 位点上小数点！' }
    ],
    hint: '先按整数算出 45 × 12 的积，再数清两个因数共有几位小数；如果点完小数点前面位数不够，记得补 0 占位，最后再去末尾 0。',
    breakdownSteps: [
      '按整数计算：45 × 2 = 90，45 × 10 = 450，90 + 450 = 540。',
      '数小数位：0.45（2 位）+ 1.2（1 位）= 3 位小数。',
      '540 从右起数 3 位点小数点并补个位 0 得 0.540，化简为 0.54 元。'
    ],
    stars: 3
  }
];
