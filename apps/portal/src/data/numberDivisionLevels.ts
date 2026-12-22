export type NumberDivisionCategory =
  | 'big-number'
  | 'trial-division'
  | 'hectare-area';

export interface NumberDivisionCategoryMeta {
  id: NumberDivisionCategory;
  label: string;
  shortLabel: string;
  description: string;
}

export interface NumberDivisionStep1Option {
  id: 'a' | 'b' | 'c';
  label: string;
  isCorrect: boolean;
  feedback: string;
}

export type NumberDivisionVisualSpec =
  | {
      kind: 'place-value';
      mode: 'count-read-zeros';
      /** 完整原数 */
      value: number;
    }
  | {
      kind: 'place-value';
      mode: 'write-number';
      /** 中文读法题面 */
      spokenText: string;
      /** 万级数值与个级数值（用于独立真值校验） */
      gradeValues: { wan: number; ge: number };
      /** 需要填写非 0 数字的数位索引（0=十亿 .. 9=个） */
      namedPlaceIndices: number[];
      /** 总位数 */
      totalDigits: number;
    }
  | {
      kind: 'place-value';
      mode: 'rewrite-wan';
      rawValue: number;
    }
  | {
      kind: 'place-value';
      mode: 'round-wan';
      rawValue: number;
    }
  | {
      kind: 'place-value';
      mode: 'reverse-round-wan';
      approxWan: number;
      bound: 'max' | 'min';
    }
  | {
      kind: 'trial-division';
      mode: 'min-box-digit';
      /** 被除数后两位（例如 □36 中的 36） */
      tailDigits: number;
      divisor: number;
      targetQuotientDigits: 2;
    }
  | {
      kind: 'trial-division';
      mode: 'round-down-adjust';
      dividend: number;
      divisor: number;
      roundedDivisor: number;
      initialQuotient: number;
    }
  | {
      kind: 'trial-division';
      mode: 'round-up-adjust';
      dividend: number;
      divisor: number;
      roundedDivisor: number;
      initialQuotient: number;
    }
  | {
      kind: 'trial-division';
      mode: 'max-dividend';
      divisor: number;
      quotient: number;
    }
  | {
      kind: 'trial-division';
      mode: 'true-remainder';
      dividend: number;
      divisor: number;
      strippedZeros: number;
    }
  | {
      kind: 'trial-division';
      mode: 'strip-and-chain';
      dividend: number;
      divisor: number;
      strippedZeros: number;
      chainFactors: [number, number];
    }
  | {
      kind: 'hectare-ladder';
      mode: 'sqm-to-ha';
      sqm: number;
    }
  | {
      kind: 'hectare-ladder';
      mode: 'km2-to-ha';
      km2: number;
    }
  | {
      kind: 'hectare-ladder';
      mode: 'rect-farm-ha';
      lengthM: number;
      widthM: number;
    }
  | {
      kind: 'hectare-ladder';
      mode: 'expand-square-ha';
      origSideM: number;
      addSideM: number;
    };

export interface NumberDivisionLevel {
  id: string;
  category: NumberDivisionCategory;
  categoryLabel: string;
  unitLabel: string;
  title: string;
  cardPreview: string;
  story: string;
  visual: NumberDivisionVisualSpec;
  assistBtnLabel: string;
  assistActiveLabel: string;
  step1Prompt: string;
  step1Options: [
    NumberDivisionStep1Option,
    NumberDivisionStep1Option,
    NumberDivisionStep1Option
  ];
  step2Label: string;
  step2Unit: string;
  step2Placeholder: string;
  answerValue: number;
  answerText: string;
  verifiedFormula: string;
  stars: number;
  step1ErrorTag: string;
  step2ErrorTag: string;
  hint: string;
  breakdownSteps: string[];
}

export interface NumberDivisionAnswerCheck {
  ok: boolean;
  empty?: boolean;
  invalid?: boolean;
  userValue: number | null;
  feedback: string;
}

export const PLACE_VALUE_COLUMNS = [
  { index: 0, label: '十亿', grade: 'yi' },
  { index: 1, label: '亿', grade: 'yi' },
  { index: 2, label: '千万', grade: 'wan' },
  { index: 3, label: '百万', grade: 'wan' },
  { index: 4, label: '十万', grade: 'wan' },
  { index: 5, label: '万', grade: 'wan' },
  { index: 6, label: '千', grade: 'ge' },
  { index: 7, label: '百', grade: 'ge' },
  { index: 8, label: '十', grade: 'ge' },
  { index: 9, label: '个', grade: 'ge' }
] as const;

export const NUMBER_DIVISION_CATEGORIES: readonly NumberDivisionCategoryMeta[] = [
  {
    id: 'big-number',
    label: '四上·大数分级读写',
    shortLabel: '大数分级读写',
    description:
      '亿级四位分级数位表：攻克中间/末尾读零、写大数补 0、改写“万”与四舍五入反推原数'
  },
  {
    id: 'trial-division',
    label: '四上·除数试商调商',
    shortLabel: '除数试商调商',
    description:
      '可视化试商竖式台：练透商的位数判断、四舍偏大调小、五入偏小调大与商不变余数陷阱'
  },
  {
    id: 'hectare-area',
    label: '四上·公顷与平方千米',
    shortLabel: '公顷与平方千米',
    description:
      '土地面积进率阶梯图：打通平方米—公顷—平方千米换算、长方形农场与扩建增面积'
  }
] as const;

/**
 * 独立数学函数：严格按人教版四上「四位分级读数法」统计大数一共需要读出几个“零”
 * 规则：每级末尾的 0 都不读；其他数位上有一个 0 或连续几个 0，都只读一个零。
 */
export function countSpokenZerosInChineseNumber(n: number): number {
  if (!Number.isInteger(n) || n <= 0) return 0;

  const yi = Math.floor(n / 1_0000_0000);
  const wan = Math.floor((n % 1_0000_0000) / 1_0000);
  const ge = n % 1_0000;

  const grades: number[] = [];
  if (yi > 0) {
    grades.push(yi, wan, ge);
  } else if (wan > 0) {
    grades.push(wan, ge);
  } else {
    grades.push(ge);
  }

  let zeroCount = 0;
  let hasHigherNonZero = false;

  for (let gIdx = 0; gIdx < grades.length; gIdx += 1) {
    const g = grades[gIdx]!;
    if (g === 0) continue;

    const rawDigits = String(g)
      .padStart(4, '0')
      .split('')
      .map((ch) => Number(ch));

    // 去掉本级末尾所有的 0（每级末尾不管有几个 0 都不读）
    let end = rawDigits.length - 1;
    while (end >= 0 && rawDigits[end] === 0) {
      end -= 1;
    }

    // 最高非零级去掉前导 0；低级保留前导 0（若更高一级存在且非零，本级高位缺位 0 需合并读 1 个零）
    let start = 0;
    if (!hasHigherNonZero) {
      while (start <= end && rawDigits[start] === 0) {
        start += 1;
      }
    }

    let inZeroRun = false;
    for (let i = start; i <= end; i += 1) {
      if (rawDigits[i] === 0) {
        if (!inZeroRun) {
          zeroCount += 1;
          inZeroRun = true;
        }
      } else {
        inZeroRun = false;
      }
    }

    hasHigherNonZero = true;
  }

  return zeroCount;
}

/**
 * 将整数分解为 10 格数位数组（索引 0=十亿 .. 9=个），高位空位为 null
 */
export function splitNumberToTenPlaces(n: number): Array<number | null> {
  const s = String(Math.max(0, Math.floor(n)));
  const result: Array<number | null> = Array<number | null>(10).fill(null);
  const offset = 10 - s.length;
  for (let i = 0; i < s.length; i += 1) {
    const idx = offset + i;
    if (idx >= 0 && idx < 10) {
      result[idx] = Number(s[i]);
    }
  }
  return result;
}

/**
 * 标记数位表中每个 0 的读法分类（仅用于可视化高亮规则，不输出最终零的个数）
 */
export type ZeroRole = 'none' | 'grade-end-silent' | 'grade-mid-spoken';

export function classifyZeroRolesInTenPlaces(n: number): ZeroRole[] {
  const digits = splitNumberToTenPlaces(n);
  const roles: ZeroRole[] = Array<ZeroRole>(10).fill('none');
  const gradeRanges: Array<[number, number]> = [
    [0, 1], // 亿级
    [2, 5], // 万级
    [6, 9] // 个级
  ];

  let hasHigherNonZero = false;
  for (const [startCol, endCol] of gradeRanges) {
    const slice = digits.slice(startCol, endCol + 1);
    const hasAnyDigit = slice.some((d) => d !== null);
    if (!hasAnyDigit) continue;

    const allZero = slice.every((d) => d === null || d === 0);
    if (allZero) {
      for (let c = startCol; c <= endCol; c += 1) {
        if (digits[c] === 0) roles[c] = 'grade-end-silent';
      }
      continue;
    }

    // 找到本级最后一个非零位
    let lastNonZero = endCol;
    while (lastNonZero >= startCol && (digits[lastNonZero] === null || digits[lastNonZero] === 0)) {
      if (digits[lastNonZero] === 0) {
        roles[lastNonZero] = 'grade-end-silent';
      }
      lastNonZero -= 1;
    }

    // 找到本级第一个需要扫描的位置
    let firstScan = startCol;
    if (!hasHigherNonZero) {
      while (firstScan <= lastNonZero && (digits[firstScan] === null || digits[firstScan] === 0)) {
        firstScan += 1;
      }
    }

    for (let c = firstScan; c <= lastNonZero; c += 1) {
      if (digits[c] === 0) {
        roles[c] = 'grade-mid-spoken';
      }
    }

    hasHigherNonZero = true;
  }

  return roles;
}

/**
 * 独立数学真值引擎：根据每关的 visual 数学规格计算唯一精确整数答案
 */
export function computeNumberDivisionTruthValue(spec: NumberDivisionVisualSpec): number {
  if (spec.kind === 'place-value') {
    switch (spec.mode) {
      case 'count-read-zeros':
        return countSpokenZerosInChineseNumber(spec.value);
      case 'write-number':
        return spec.gradeValues.wan * 10000 + spec.gradeValues.ge;
      case 'rewrite-wan':
        return spec.rawValue / 10000;
      case 'round-wan':
        return Math.round(spec.rawValue / 10000);
      case 'reverse-round-wan':
        return spec.bound === 'max'
          ? spec.approxWan * 10000 + 4999
          : spec.approxWan * 10000 - 5000;
    }
  }

  if (spec.kind === 'trial-division') {
    switch (spec.mode) {
      case 'min-box-digit': {
        for (let d = 1; d <= 9; d += 1) {
          const frontTwo = d * 10 + Math.floor(spec.tailDigits / 10);
          if (frontTwo >= spec.divisor) return d;
        }
        return 9;
      }
      case 'round-down-adjust':
      case 'round-up-adjust':
        return Math.floor(spec.dividend / spec.divisor);
      case 'max-dividend':
        return spec.divisor * spec.quotient + (spec.divisor - 1);
      case 'true-remainder':
        return spec.dividend % spec.divisor;
      case 'strip-and-chain':
        return spec.dividend / spec.divisor;
    }
  }

  switch (spec.mode) {
    case 'sqm-to-ha':
      return spec.sqm / 10000;
    case 'km2-to-ha':
      return spec.km2 * 100;
    case 'rect-farm-ha':
      return (spec.lengthM * spec.widthM) / 10000;
    case 'expand-square-ha': {
      const nextSide = spec.origSideM + spec.addSideM;
      return (nextSide * nextSide - spec.origSideM * spec.origSideM) / 10000;
    }
  }
}

export const NUMBER_DIVISION_LEVELS: readonly NumberDivisionLevel[] = [
  // ==================== 1. 四上 U1 · 大数分级读写（6 关） ====================
  {
    id: 'numdiv-big-1',
    category: 'big-number',
    categoryLabel: '四上·大数分级读写',
    unitLabel: '四上·大数的认识·中间连续有 0 的读法',
    title: '连着三个 0 怎么读？',
    cardPreview: '3050008 · 四位分级判读零个数',
    story:
      '羊驼天文台收到了编号为 3050008 的星图档案。小羊驼发现里面藏着一串 0，请先按 4 位分级判断每级里 0 的读法规则，再算出读这个数时一共要读出几个“零”！',
    visual: {
      kind: 'place-value',
      mode: 'count-read-zeros',
      value: 3050008
    },
    assistBtnLabel: '📏 按 4 位画分级线并标出每级 0 的读法',
    assistActiveLabel: '✓ 已画四位分级线：绿色标出级中要读的 0，灰标为级尾不读',
    step1Prompt: '第 1 步：把 3050008 从右往左每 4 位分一级，万级和个级里的 0 应该怎么读？',
    step1Options: [
      {
        id: 'a',
        label: '分成「305｜0008」：万级中间的 0 读一个零，个级开头连着的三个 0 合并只读一个零',
        isCorrect: true,
        feedback:
          '分级读数太准啦！每级中间有一个 0 或连续几个 0，都只读一个零。现在数一数一共读出几个“零”吧！'
      },
      {
        id: 'b',
        label: '分成「305｜0008」：看到有几个 0 就全部读出来，一个都不能漏',
        isCorrect: false,
        feedback:
          '如果连续几个 0 都逐个读出来就会变成“零零零八”，不符合大数读法规则哦！连续的 0 合并只读一个零。'
      },
      {
        id: 'c',
        label: '分成「30｜50008」：万级末尾的 0 不读，个级三个 0 也不读',
        isCorrect: false,
        feedback:
          '分级线画歪啦！必须从右往左每 4 位分一级（个、十、百、千是个级），所以个级是 0008 哦！'
      }
    ],
    step2Label: '第 2 步：读 3050008 时，一共要读出',
    step2Unit: '个零',
    step2Placeholder: '输入读零个数',
    answerValue: 2,
    answerText: '2',
    verifiedFormula: '305｜0008 读作「三百零五万零八」，一共读出 2 个零',
    stars: 2,
    step1ErrorTag: '大数四位分级位置或连零读法混淆',
    step2ErrorTag: '中间连续有0的大数读零个数统计错误',
    hint: '万级中间有一个零要读出来，个级开头连续三个零合起来也只算一个零，合起来数一数。',
    breakdownSteps: [
      '从右往左每 4 位分一级：305｜0008，万级是 305，个级是 0008。',
      '万级读作「三百零五万」（1 个零），个级开头三个连续的 0 合并只读 1 个零，读作「零八」，合计读出 2 个零。'
    ]
  },
  {
    id: 'numdiv-big-2',
    category: 'big-number',
    categoryLabel: '四上·大数分级读写',
    unitLabel: '四上·大数的认识·亿级与级尾有 0 的读法',
    title: '末尾一串 0 谁该保持沉默？',
    cardPreview: '120500000 · 亿级万级个级分级读零',
    story:
      '星际图书馆藏书 120500000 册，里面足足有 6 个 0！别被满屏的 0 吓住，先分清哪几个 0 躲在每级末尾不发声，再算出读这个数时真正要读出几个“零”！',
    visual: {
      kind: 'place-value',
      mode: 'count-read-zeros',
      value: 120500000
    },
    assistBtnLabel: '📏 按 4 位画分级线并标出每级 0 的读法',
    assistActiveLabel: '✓ 已画亿级/万级/个级分级线：每级末尾的 0 均已标为不读',
    step1Prompt: '第 1 步：按 4 位一级把 120500000 分成「1｜2050｜0000」，哪些 0 不读？',
    step1Options: [
      {
        id: 'a',
        label: '所有 6 个 0 都在数末尾，所以一个零都不读',
        isCorrect: false,
        feedback:
          '仔细看看万级「2050」：百万位上的那个 0 夹在 2 和 5 中间，它可不在级尾，必须读出来哦！'
      },
      {
        id: 'b',
        label: '万级末尾的 0 和个级的四个 0 都在每级末尾不读，只读万级中间夹着的那个 0',
        isCorrect: true,
        feedback:
          '眼光雪亮！牢记「每级末尾不管有几个 0，都不读」。现在填出这个亿级大数一共要读出几个“零”吧！'
      },
      {
        id: 'c',
        label: '只有个级的四个 0 不读，万级里的两个 0 都要读出来',
        isCorrect: false,
        feedback:
          '万级「2050」的万位上是 0，它正好在万级的最末尾！每级末尾的 0 都不读，所以万位的 0 也不读哦。'
      }
    ],
    step2Label: '第 2 步：读 120500000 时，一共要读出',
    step2Unit: '个零',
    step2Placeholder: '输入读零个数',
    answerValue: 1,
    answerText: '1',
    verifiedFormula: '1｜2050｜0000 读作「一亿二千零五十万」，只读出 1 个零',
    stars: 2,
    step1ErrorTag: '万级末尾0误判为需要读出',
    step2ErrorTag: '级尾有0的大数读零个数统计错误',
    hint: '个级全是末尾的零都不读，万级最右边的零也在级尾不读，只剩下万级中间夹着的那个零。',
    breakdownSteps: [
      '四位分级为 1｜2050｜0000：亿级是 1，万级是 2050，个级是 0000。',
      '每级末尾的 0 都不读，所以万级末尾 1 个 0 和个级 4 个 0 全部不读，仅百万位的 0 读作零，共读 1 个零（一亿二千零五十万）。'
    ]
  },
  {
    id: 'numdiv-big-3',
    category: 'big-number',
    categoryLabel: '四上·大数分级读写',
    unitLabel: '四上·大数的认识·写大数与空位补 0',
    title: '写大数补 0 绝不漏位',
    cardPreview: '写出「三千零八万零四十」',
    story:
      '广播里播报了新发现的小行星距离：「三千零八万零四十」千米。只听读音只读了两个“零”，但写数时每一级都必须占满 4 个数位，空位全要补 0！快把它准确写出来吧。',
    visual: {
      kind: 'place-value',
      mode: 'write-number',
      spokenText: '三千零八万零四十',
      gradeValues: { wan: 3008, ge: 40 },
      namedPlaceIndices: [2, 5, 8],
      totalDigits: 8
    },
    assistBtnLabel: '📏 按 4 位画分级线并标出每级 0 的读法',
    assistActiveLabel: '✓ 已标出万级与个级：有数字的数位已点亮，其余空位一律补 0',
    step1Prompt: '第 1 步：写「三千零八万零四十」时，怎样按级写才不会漏掉 0？',
    step1Options: [
      {
        id: 'a',
        label: '读了两个“零”就只写两个 0，按顺序连起来写就行',
        isCorrect: false,
        feedback:
          '大陷阱！读法里连续几个 0 会合并成一个“零”，而且末尾的 0 还不读，写数必须按数位空位补 0 才行哦！'
      },
      {
        id: 'b',
        label: '万级写三千零八（占 3 位），个级写零四十（占 3 位）',
        isCorrect: false,
        feedback:
          '三千零八的最高位是千万位，万级必须占满 4 位；个级也必须占满千、百、十、个 4 位哦！'
      },
      {
        id: 'c',
        label: '先写万级 4 位（千万位 3、万位 8，中间两位补 0），再写个级 4 位（十位 4，其余三位补 0）',
        isCorrect: true,
        feedback:
          '写数秘籍掌握满分！按级定位、哪一位上一个单位也没有就写 0 占位。快用键盘写出这个八位数吧！'
      }
    ],
    step2Label: '第 2 步：「三千零八万零四十」写作',
    step2Unit: '',
    step2Placeholder: '输入八位数',
    answerValue: 30080040,
    answerText: '30080040',
    verifiedFormula: '万级 3008 ＋ 个级 0040 ＝ 30080040（共 8 位）',
    stars: 3,
    step1ErrorTag: '写大数误按读零个数补0',
    step2ErrorTag: '写大数空位漏补0或多补0',
    hint: '万级四位中百万位和十万位空着补零，个级四位中千位、百位和个位都空着补零，一共八位数字。',
    breakdownSteps: [
      '先找「万」字分级：万级是「三千零八」→ 3008（千万位 3、万位 8，中间补两个 0）。',
      '再写个级「零四十」→ 0040（十位 4，千位、百位、个位都补 0），合起来写作 30080040。'
    ]
  },
  {
    id: 'numdiv-big-4',
    category: 'big-number',
    categoryLabel: '四上·大数分级读写',
    unitLabel: '四上·大数的认识·改写成“万”作单位',
    title: '整万数改写“万”：别多删 0！',
    cardPreview: '24800000 改写成用“万”作单位',
    story:
      '护林队在沙漠边缘一共种下了 24800000 棵胡杨树苗。为了在看板上写得更简洁，需要把它精确改写成用「万」作单位的数。小心末尾藏着 5 个 0，到底该去掉几个 0 呢？',
    visual: {
      kind: 'place-value',
      mode: 'rewrite-wan',
      rawValue: 24800000
    },
    assistBtnLabel: '📏 按 4 位画分级线并标出每级 0 的读法',
    assistActiveLabel: '✓ 分级线右侧个级有 4 个 0 换成“万”字，万级里的 0 稳稳留住',
    step1Prompt: '第 1 步：把 24800000 改写成用「万」作单位的数，正确的做法是？',
    step1Options: [
      {
        id: 'a',
        label: '只去掉个级末尾的 4 个 0，换上「万」字，万位上的 0 必须保留',
        isCorrect: true,
        feedback:
          '稳得像磐石！改写成「万」作单位就是除以 10000，只划掉个级的 4 个 0，万级里的 0 千万别误伤！'
      },
      {
        id: 'b',
        label: '把末尾所有的 5 个 0 一次性全部去掉，换上「万」字',
        isCorrect: false,
        feedback:
          '哎呀，万位上的那个 0 属于万级，表示二千四百八十万！如果把 5 个 0 全去掉，数就缩小 10 倍变成二百四十八万啦！'
      },
      {
        id: 'c',
        label: '只去掉个级末尾的 3 个 0，换上「万」字',
        isCorrect: false,
        feedback:
          '去掉 3 个 0 是换算成「千」哦！1 万 = 10000，个级有千、百、十、个 4 个数位，要去掉 4 个 0！'
      }
    ],
    step2Label: '第 2 步：24800000 改写成用“万”作单位是',
    step2Unit: '万',
    step2Placeholder: '输入万级数字',
    answerValue: 2480,
    answerText: '2480',
    verifiedFormula: '2480｜0000 = 2480 万（去掉个级 4 个 0）',
    stars: 2,
    step1ErrorTag: '改写万作单位误去全部末尾0',
    step2ErrorTag: '整万数改写去0个数错误',
    hint: '画好四位分级线后，把分级线右边个级的四个零换成万字，直接抄下分级线左边万级的数。',
    breakdownSteps: [
      '把 24800000 按四位分级写成 2480｜0000。',
      '去掉个级的 4 个 0 并添上「万」字，得到 2480 万（万位上的 0 必须保留）。'
    ]
  },
  {
    id: 'numdiv-big-5',
    category: 'big-number',
    categoryLabel: '四上·大数分级读写',
    unitLabel: '四上·大数的认识·四舍五入求近似数',
    title: '省略万位尾数：谨防“连续进位”坑',
    cardPreview: '7364900 ≈ ？万（看哪一位？）',
    story:
      '羊驼科技馆今年接待了 7364900 位小访客。馆长想用四舍五入法「省略万位后面的尾数」，求出大约有多少万人。注意千位是 4、百位是 9，千万别掉进连续进位陷阱哦！',
    visual: {
      kind: 'place-value',
      mode: 'round-wan',
      rawValue: 7364900
    },
    assistBtnLabel: '📏 按 4 位画分级线并标出每级 0 的读法',
    assistActiveLabel: '✓ 分级线右侧首位是「千位 4」：四舍五入只看千位，不看百位 9',
    step1Prompt: '第 1 步：把 7364900 省略万位后面的尾数求近似数，应该看哪一位？怎么舍入？',
    step1Options: [
      {
        id: 'a',
        label: '先看百位 9 向千位进 1 变成 5，再向万位进 1',
        isCorrect: false,
        feedback:
          '大坑警报！四舍五入绝对不能“连环进位”哦！省略万位后面的尾数，只需要一步盯紧「千位」就够了！'
      },
      {
        id: 'b',
        label: '只看尾数最高位「千位」上的 4，因为 4 < 5，直接把个级全部舍去',
        isCorrect: true,
        feedback:
          '成功避坑！省略万位后面的尾数只看千位：小于 5 直接舍去，大于或等于 5 才向万位进 1。写出大约多少万吧！'
      },
      {
        id: 'c',
        label: '看万位上的 6，因为 6 ≥ 5，向十万位进 1',
        isCorrect: false,
        feedback:
          '要保留到「万位」，省略的是万位「后面」的尾数，所以应该看紧挨着万位右边的「千位」哦！'
      }
    ],
    step2Label: '第 2 步：7364900 省略万位后面的尾数约是',
    step2Unit: '万',
    step2Placeholder: '输入近似数',
    answerValue: 736,
    answerText: '736',
    verifiedFormula: '736｜4900 千位是 4 < 5 舍去 → 约 736 万',
    stars: 3,
    step1ErrorTag: '四舍五入误用连续进位或看错数位',
    step2ErrorTag: '省略万位后面尾数结果错误',
    hint: '分级后盯紧尾数最左边的千位数字四，比五小就直接把右边的个级全部舍去，保留左边万级即可。',
    breakdownSteps: [
      '分级得 736｜4900，省略万位后面的尾数只需看尾数最高位——千位。',
      '千位上是 4（小于 5），直接舍去后面的 4900（不可因为百位是 9 而连续进位），因此约是 736 万。'
    ]
  },
  {
    id: 'numdiv-big-6',
    category: 'big-number',
    categoryLabel: '四上·大数分级读写',
    unitLabel: '四上·大数的认识·已知近似数反推最大原数',
    title: '近似数“5 万”，最大原数是几？',
    cardPreview: '□≈5 万 · 反推最大原数',
    story:
      '一份神秘气象报告记录的人数被四舍五入省略万位尾数后，写成了「约 5 万」。小羊驼想知道：在四舍五入之前，这个整数「最大」可能是多少？',
    visual: {
      kind: 'place-value',
      mode: 'reverse-round-wan',
      approxWan: 5,
      bound: 'max'
    },
    assistBtnLabel: '📏 按 4 位画分级线并标出每级 0 的读法',
    assistActiveLabel: '✓ 最大原数必来自「四舍」：万位留 5，千位填不进位最大数，后三位填满',
    step1Prompt: '第 1 步：近似数是 5 万，要让原数「最大」，它一定是通过哪种方式得到的？',
    step1Options: [
      {
        id: 'a',
        label: '通过「五入」得到：万位是 4，千位是 5，后面三位都是 0',
        isCorrect: false,
        feedback:
          '万位 4、千位 5、后三位 0 得到的是「最小」原数哦！比 5 万更大的数经过「四舍」变回 5 万，才会是最大原数！'
      },
      {
        id: 'b',
        label: '通过「四舍」得到：万位是 5，千位填 5，后三位都填 9',
        isCorrect: false,
        feedback:
          '千位一旦填了 5，就会触发「五入」向万位进 1，变成约 6 万啦！四舍时千位最大只能填 4 哦。'
      },
      {
        id: 'c',
        label: '通过「四舍」得到：万位保持 5，千位最大填 4，百、十、个位全部填 9',
        isCorrect: true,
        feedback:
          '逆向思维太厉害了！口诀「最大看四舍，最小看五入」。把这五个数字连起来输入吧！'
      }
    ],
    step2Label: '第 2 步：省略万位尾数约是 5 万的最大整数是',
    step2Unit: '',
    step2Placeholder: '输入五位数',
    answerValue: 54999,
    answerText: '54999',
    verifiedFormula: '四舍得最大原数：万位 5、千位 4、后三位全 9 → 54999（最小为 45000）',
    stars: 3,
    step1ErrorTag: '已知近似数反推最大最小原数混淆四舍与五入',
    step2ErrorTag: '反推近似数最大原数漏填9或千位超限',
    hint: '万位保持五不变，千位填不会进位的最大数字四，百位、十位、个位都填最大的一位数九。',
    breakdownSteps: [
      '要求「最大」原数，原数要比 5 万大，靠「四舍」舍去尾数：万位是 5，千位最大只能填 4。',
      '百位、十位、个位不影响千位四舍，全部填最大数字 9，得到最大原数 54999（顺便记住：最小原数是五入得到的 45000）。'
    ]
  },

  // ==================== 2. 四上 U6 · 除数是两位数试商调商（6 关） ====================
  {
    id: 'numdiv-div-1',
    category: 'trial-division',
    categoryLabel: '四上·除数试商调商',
    unitLabel: '四上·除数是两位数的除法·判断商的位数',
    title: '方框里最小填几，商才是两位数？',
    cardPreview: '□36 ÷ 45 · 商是两位数求最小 □',
    story:
      '小羊驼在整理算式卡片 □36 ÷ 45 时，百位数字被颜料盖住了。如果要求算出的商必须是「两位数」，那么方框 □ 里最小能填数字几？小心别只看十位就填 4 哦！',
    visual: {
      kind: 'trial-division',
      mode: 'min-box-digit',
      tailDigits: 36,
      divisor: 45,
      targetQuotientDigits: 2
    },
    assistBtnLabel: '🔍 启动整十数试商与余数检查',
    assistActiveLabel: '✓ 已标出被除数前两位「□3」与除数「45」的比大小关口',
    step1Prompt: '第 1 步：三位数 □36 除以两位数 45，要使商是两位数，被除数前两位 □3 必须满足什么条件？',
    step1Options: [
      {
        id: 'a',
        label: '前两位 □3 要大于或等于除数 45（因为 43 < 45，所以不能填 4）',
        isCorrect: true,
        feedback:
          '一眼识破陷阱！如果填 4，前两位是 43 还比 45 小，十位上不够商 1，商只能是一位数。现在填出 □ 最小是几吧！'
      },
      {
        id: 'b',
        label: '只要方框 □ 大于或等于除数的十位 4 就够了，所以填 4 就可以',
        isCorrect: false,
        feedback:
          '把 4 代进去试试看：前两位变成 43，43 比 45 小，根本不够分出 1 个 45 呀！必须整体比较前两位和除数！'
      },
      {
        id: 'c',
        label: '前两位 □3 必须小于除数 45，商才会是两位数',
        isCorrect: false,
        feedback:
          '反过来啦！前两位比除数小的时候，商只能写在个位上，商是一位数；要使商是两位数，前两位必须够除（大于或等于除数）！'
      }
    ],
    step2Label: '第 2 步：使 □36 ÷ 45 的商是两位数，□ 里最小填',
    step2Unit: '',
    step2Placeholder: '输入一位数字',
    answerValue: 5,
    answerText: '5',
    verifiedFormula: '前两位 □3 ≥ 45 → 43 < 45 不够，53 ≥ 45 够除，□ 最小填 5',
    stars: 2,
    step1ErrorTag: '判断商的位数时只比最高位未比前两位',
    step2ErrorTag: '填方框使商是两位数误填4',
    hint: '把四代入前两位变成四十三，比四十五小不够除；再往上加一，看看几十三大过四十五。',
    breakdownSteps: [
      '三位数除以两位数，被除数前两位大于或等于除数时，商是两位数；小于除数时，商是一位数。',
      '当 □ = 4 时，43 < 45（商是一位数）；当 □ = 5 时，53 ≥ 45（商是两位数），因此 □ 里最小填 5。'
    ]
  },
  {
    id: 'numdiv-div-2',
    category: 'trial-division',
    categoryLabel: '四上·除数试商调商',
    unitLabel: '四上·除数是两位数的除法·四舍法试商调小',
    title: '四舍试商偏大？快把初商调小！',
    cardPreview: '272 ÷ 34 · 看作 30 试商再调商',
    story:
      '农场要把 272 千克胡萝卜平均装进每箱 34 千克的木箱。小羊驼把除数 34 用「四舍法」看作 30 试商 9，结果一乘发现 34 × 9 = 306 超出了 272！快帮它调商算出准确商吧。',
    visual: {
      kind: 'trial-division',
      mode: 'round-down-adjust',
      dividend: 272,
      divisor: 34,
      roundedDivisor: 30,
      initialQuotient: 9
    },
    assistBtnLabel: '🔍 启动整十数试商与余数检查',
    assistActiveLabel: '✓ 四舍看小除数 34→30，试乘 306 > 272（超出），需把初商调小 1',
    step1Prompt: '第 1 步：用「四舍法」把 34 看作 30 试商时，为什么初商 9 偏大了？下一步怎么办？',
    step1Options: [
      {
        id: 'a',
        label: '因为把除数看大了，初商偏小，要把初商 9 调大成 10',
        isCorrect: false,
        feedback:
          '34 变成 30 是把除数看「小」了哦！而且 34 × 9 = 306 已经超过 272，不能再往大调啦！'
      },
      {
        id: 'b',
        label: '因为四舍把除数看小了，初商容易偏大，试乘 306 > 272 说明要把初商调小 1',
        isCorrect: true,
        feedback:
          '调商心法一针见血！「四舍看小，商易偏大，大了调小」。快算算调小后的准确商并验算吧！'
      },
      {
        id: 'c',
        label: '直接用 30 × 9 = 270 来减被除数 272，余下 2 就完事了',
        isCorrect: false,
        feedback:
          '千万别用整十数 30 去乘商哦！30 只是帮我们试商的“拐杖”，真正试乘必须用原来的除数 34！'
      }
    ],
    step2Label: '第 2 步：272 ÷ 34 的准确商是',
    step2Unit: '',
    step2Placeholder: '输入准确商',
    answerValue: 8,
    answerText: '8',
    verifiedFormula: '272 ÷ 34 = 8（四舍初商 9 偏大，调小 1 得 34 × 8 = 272）',
    stars: 3,
    step1ErrorTag: '四舍法试商偏大调商方向混淆',
    step2ErrorTag: '四舍调商后准确商计算错误',
    hint: '初商九乘三十四超过被除数了，把初商往小调一，再用原除数三十四乘以新商检查是否正好相等。',
    breakdownSteps: [
      '把 34 四舍看作 30，272 里最多有 9 个 30，初商 9；用原除数试乘 34 × 9 = 306 > 272，初商偏大。',
      '把初商调小 1 改商 8，验算 34 × 8 = 272，正好整除，所以 272 ÷ 34 = 8。'
    ]
  },
  {
    id: 'numdiv-div-3',
    category: 'trial-division',
    categoryLabel: '四上·除数试商调商',
    unitLabel: '四上·除数是两位数的除法·五入法试商调大',
    title: '五入试商偏小？盯紧余数调大！',
    cardPreview: '196 ÷ 28 · 看作 30 试商再调商',
    story:
      '学校买来 196 本绘本，每班分 28 本。小羊驼用「五入法」把除数 28 看作 30 试商 6，乘完一减，居然还剩 28 本！余数和除数一样大啦，该怎么调商呢？',
    visual: {
      kind: 'trial-division',
      mode: 'round-up-adjust',
      dividend: 196,
      divisor: 28,
      roundedDivisor: 30,
      initialQuotient: 6
    },
    assistBtnLabel: '🔍 启动整十数试商与余数检查',
    assistActiveLabel: '✓ 五入看大除数 28→30，余数 28 = 除数 28（还能再分 1 份），需调大 1',
    step1Prompt: '第 1 步：商 6 后算得 196 − 28 × 6 = 28，看到余数等于除数 28 说明了什么？',
    step1Options: [
      {
        id: 'a',
        label: '说明计算已经完成了，结果就是商 6 余 28',
        isCorrect: false,
        feedback:
          '除法铁律：余数必须严格「小于」除数！还剩 28 本正好又能再分给 1 个班，可不能停在这里哦！'
      },
      {
        id: 'b',
        label: '说明初商 6 偏大了，应该把商调小成 5',
        isCorrect: false,
        feedback:
          '如果把商调小成 5，剩下的绘本会更多！余数太大（≥ 除数）说明分得不够充分，商偏小啦！'
      },
      {
        id: 'c',
        label: '因为五入把除数看大了，初商 6 偏小，余数 28 还能再分 1 份，需把商调大 1',
        isCorrect: true,
        feedback:
          '太棒了！「五入看大，商易偏小，余数 ≥ 除数就调大」。快算出调大后的准确商吧！'
      }
    ],
    step2Label: '第 2 步：196 ÷ 28 的准确商是',
    step2Unit: '',
    step2Placeholder: '输入准确商',
    answerValue: 7,
    answerText: '7',
    verifiedFormula: '196 ÷ 28 = 7（五入初商 6 余 28，调大 1 得 28 × 7 = 196）',
    stars: 3,
    step1ErrorTag: '五入法试商余数等于除数未识别需调大',
    step2ErrorTag: '五入调商后准确商计算错误',
    hint: '初商六剩下二十八刚好够再分出一份，把初商往大调一，再乘二十八检查正好分完。',
    breakdownSteps: [
      '把 28 五入看作 30，196 里最多有 6 个 30，初商 6；算得 28 × 6 = 168，196 − 168 = 28。',
      '余数 28 等于除数 28，说明初商偏小，调大 1 改商 7，验算 28 × 7 = 196，正好分完。'
    ]
  },
  {
    id: 'numdiv-div-4',
    category: 'trial-division',
    categoryLabel: '四上·除数试商调商',
    unitLabel: '四上·除数是两位数的除法·已知余数规律求最大被除数',
    title: '余数最大时，被除数最大是多少？',
    cardPreview: '□ ÷ 24 = 15 …… △ · 求最大被除数 □',
    story:
      '小羊驼遇到一道神秘除法题：□ ÷ 24 = 15 …… △。要让被除数 □ 变得尽可能大，必须先把余数 △ 调到允许的最大值！记住余数要比谁小哦。',
    visual: {
      kind: 'trial-division',
      mode: 'max-dividend',
      divisor: 24,
      quotient: 15
    },
    assistBtnLabel: '🔍 启动整十数试商与余数检查',
    assistActiveLabel: '✓ 余数 △ 必须小于除数 24（最大为 23），再用 被除数 = 除数×商+余数',
    step1Prompt: '第 1 步：在 □ ÷ 24 = 15 …… △ 中，余数 △ 最大能填多少？怎么求 □？',
    step1Options: [
      {
        id: 'a',
        label: '余数必须比除数 24 小，所以 △ 最大是 23，再算 24 × 15 + 23',
        isCorrect: true,
        feedback:
          '铁律牢记于心！余数永远只跟「除数」比大小，最大是「除数 − 1」。快算出 24 × 15 + 23 吧！'
      },
      {
        id: 'b',
        label: '余数必须比商 15 小，所以 △ 最大是 14，再算 24 × 15 + 14',
        isCorrect: false,
        feedback:
          '小心混淆！余数要小于的是「除数 24」，不是商 15！商可以是 15，余数照样可以是 20、23 哦！'
      },
      {
        id: 'c',
        label: '余数可以等于除数 24，所以 △ 最大是 24，再算 24 × 15 + 24',
        isCorrect: false,
        feedback:
          '如果余数是 24，就能再分出 1 份，商就变成 16 余 0 啦！余数必须比除数小 1 才行。'
      }
    ],
    step2Label: '第 2 步：这道算式中，被除数 □ 最大是',
    step2Unit: '',
    step2Placeholder: '输入最大被除数',
    answerValue: 383,
    answerText: '383',
    verifiedFormula: '最大余数 = 24 - 1 = 23；最大被除数 = 24 × 15 + 23 = 383',
    stars: 3,
    step1ErrorTag: '误将余数与商比较或允许余数等于除数',
    step2ErrorTag: '除数乘商加最大余数计算失误',
    hint: '先算二十四乘十五得到三百六十，再加上比除数少一的最大余数二十三。',
    breakdownSteps: [
      '在有余数的除法中，余数一定小于除数，所以余数 △ 最大是 24 − 1 = 23。',
      '根据「被除数 = 除数 × 商 + 余数」，算出 24 × 15 + 23 = 360 + 23 = 383。'
    ]
  },
  {
    id: 'numdiv-div-5',
    category: 'trial-division',
    categoryLabel: '四上·除数试商调商',
    unitLabel: '四上·除数是两位数的除法·商不变规律的余数陷阱',
    title: '划掉末尾 0，真实余数是 1 还是……？',
    cardPreview: '730 ÷ 40 = 18 …… ？防错答余 1！',
    story:
      '计算 730 ÷ 40 时，小羊驼用商不变规律把被除数和除数末尾各划掉 1 个 0，算出 73 ÷ 4 = 18 …… 1。它正准备写「余 1」，却被老师拦住了！原算式 730 ÷ 40 的「真实余数」到底是多少？',
    visual: {
      kind: 'trial-division',
      mode: 'true-remainder',
      dividend: 730,
      divisor: 40,
      strippedZeros: 1
    },
    assistBtnLabel: '🔍 启动整十数试商与余数检查',
    assistActiveLabel: '✓ 已标出数位对齐：剩下的「1」落在原数的十位上，代表 1 个十！',
    step1Prompt: '第 1 步：把 730 ÷ 40 末尾各划掉 1 个 0 变成 73 ÷ 4 = 18 …… 1，商和余数怎么变？',
    step1Options: [
      {
        id: 'a',
        label: '商不变仍是 18，余数也完全不变仍是 1',
        isCorrect: false,
        feedback:
          '验算一下就露馅啦：40 × 18 + 1 = 721，比 730 少了 9 呢！划掉 1 个 0 后，剩下的 1 可是在十位上哦！'
      },
      {
        id: 'b',
        label: '商不变仍是 18，但余数 1 在十位上表示 1 个十，必须把划掉的 1 个 0 添回来',
        isCorrect: true,
        feedback:
          '避开四上第一大坑！口诀「同划几个 0，商不变，余数末尾添回几个 0」。快填出真实余数吧！'
      },
      {
        id: 'c',
        label: '商要扩大 10 倍变成 180，余数保持 1 不变',
        isCorrect: false,
        feedback:
          '被除数和除数同时除以 10，商是「不变」的哦！真正跟着缩小了 10 倍、需要还原的是余数！'
      }
    ],
    step2Label: '第 2 步：730 ÷ 40 的商是 18，真实余数是',
    step2Unit: '',
    step2Placeholder: '输入真实余数',
    answerValue: 10,
    answerText: '10',
    verifiedFormula: '730 ÷ 40 = 18 …… 10（验算：40 × 18 + 10 = 730）',
    stars: 3,
    step1ErrorTag: '商不变规律误认为余数也不变',
    step2ErrorTag: '去0简算后忘记还原真实余数',
    hint: '把七百三十看成七十三个十，除以四个十还剩下一个十，把划掉的那一个零补回余数后面。',
    breakdownSteps: [
      '730 ÷ 40 相当于「73 个十 ÷ 4 个十」，商 18 表示能分 18 份，余下的 1 表示「1 个十」。',
      '被除数和除数同时划掉 1 个 0，商不变，但真实余数要添回 1 个 0，即余 10（验算：40 × 18 + 10 = 730）。'
    ]
  },
  {
    id: 'numdiv-div-6',
    category: 'trial-division',
    categoryLabel: '四上·除数试商调商',
    unitLabel: '四上·除数是两位数的除法·去 0 与连除巧算',
    title: '先等量去 0，再拆成连除巧算！',
    cardPreview: '5400 ÷ 180 · 同划 1 个 0 再连除',
    story:
      '小羊驼要口算 5400 ÷ 180。观察末尾的 0：5400 有 2 个 0，180 只有 1 个 0；而且 18 刚好等于 9 × 2！用「去 0 + 连除」两步巧算，口算就能秒杀！',
    visual: {
      kind: 'trial-division',
      mode: 'strip-and-chain',
      dividend: 5400,
      divisor: 180,
      strippedZeros: 1,
      chainFactors: [9, 2]
    },
    assistBtnLabel: '🔍 启动整十数试商与余数检查',
    assistActiveLabel: '✓ 被除数与除数各划 1 个 0 变成 540 ÷ 18，再拆成 540 ÷ 9 ÷ 2',
    step1Prompt: '第 1 步：巧算 5400 ÷ 180 时，怎样划 0 并拆成连除才是完全等价的？',
    step1Options: [
      {
        id: 'a',
        label: '把 5400 的两个 0 和 180 的一个 0 全部划掉，变成 54 ÷ 18',
        isCorrect: false,
        feedback:
          '商不变规律要求被除数和除数「同时」划去「同样多」的 0！180 只有 1 个 0，5400 也只能划掉 1 个 0 哦！'
      },
      {
        id: 'b',
        label: '各划掉 1 个 0 变成 540 ÷ 18，再拆成 540 ÷ 9 × 2',
        isCorrect: false,
        feedback:
          '连除拆括号时符号要注意：除以 18（即除以 9×2）等于连续除以 9、再「除以」2，不是乘 2 哦！'
      },
      {
        id: 'c',
        label: '各划掉 1 个 0 变成 540 ÷ 18，再把 ÷18 拆成连除 540 ÷ 9 ÷ 2',
        isCorrect: true,
        feedback:
          '巧算高手诞生！先同时划去 1 个 0 保证商不变，再连除 9 和 2，54 ÷ 9 = 6 一眼口算！快填结果吧！'
      }
    ],
    step2Label: '第 2 步：5400 ÷ 180 =',
    step2Unit: '',
    step2Placeholder: '输入巧算结果',
    answerValue: 30,
    answerText: '30',
    verifiedFormula: '5400 ÷ 180 = 540 ÷ 18 = 540 ÷ 9 ÷ 2 = 60 ÷ 2 = 30',
    stars: 3,
    step1ErrorTag: '去0巧算划掉不等量0或连除变号错误',
    step2ErrorTag: '连除巧算口算失误',
    hint: '各划一个零后变成五百四十除以十八，先除以九得到六十，再继续除以二即可。',
    breakdownSteps: [
      '根据商不变规律，5400 和 180 末尾同时划去 1 个 0，化简为 540 ÷ 18。',
      '因为 18 = 9 × 2，用连除性质拆成 540 ÷ 9 ÷ 2 = 60 ÷ 2 = 30。'
    ]
  },

  // ==================== 3. 四上 U2 · 公顷与平方千米（4 关） ====================
  {
    id: 'numdiv-ha-1',
    category: 'hectare-area',
    categoryLabel: '四上·公顷与平方千米',
    unitLabel: '四上·公顷和平方千米·平方米换算公顷',
    title: '草坪有多少公顷？盯紧 4 个 0！',
    cardPreview: '360000 平方米 = ？公顷',
    story:
      '羊驼生态公园新建了一大片青草坪，测得面积是 360000 平方米。1 公顷相当于一个 100 米 × 100 米的大操场，请你用进率阶梯图把这块草坪换算成「公顷」吧！',
    visual: {
      kind: 'hectare-ladder',
      mode: 'sqm-to-ha',
      sqm: 360000
    },
    assistBtnLabel: '🏟️ 点亮进率跳阶与 0 的个数',
    assistActiveLabel: '✓ 平方米 → 公顷是小变大，进率 10000，末尾去掉 4 个 0',
    step1Prompt: '第 1 步：把 360000 平方米换算成公顷，进率是多少？小数点或末尾的 0 怎么变？',
    step1Options: [
      {
        id: 'a',
        label: '1 公顷 = 10000 平方米，小单位变大单位，除以 10000 去掉末尾 4 个 0',
        isCorrect: true,
        feedback:
          '进率清清楚楚！100 米 × 100 米 = 10000 平方米，从平方米跳到公顷正好去掉 4 个 0。快填出答案吧！'
      },
      {
        id: 'b',
        label: '1 公顷 = 100 平方米，小单位变大单位，去掉末尾 2 个 0',
        isCorrect: false,
        feedback:
          '100 是「平方千米和公顷」之间的进率哦！平方米和公顷之间隔着 100 米 × 100 米 = 10000！'
      },
      {
        id: 'c',
        label: '1 公顷 = 10000 平方米，要乘 10000 在末尾添上 4 个 0',
        isCorrect: false,
        feedback:
          '公顷是比平方米大得多的单位！小单位换大单位，数字会变小，应该除以进率「去掉 0」而不是添 0 哦！'
      }
    ],
    step2Label: '第 2 步：360000 平方米 =',
    step2Unit: '公顷',
    step2Placeholder: '输入公顷数',
    answerValue: 36,
    answerText: '36',
    verifiedFormula: '360000 平方米 ÷ 10000 = 36 公顷（去掉 4 个 0）',
    stars: 2,
    step1ErrorTag: '混淆公顷与平方米的进率10000和100',
    step2ErrorTag: '平方米换算公顷去0个数错误',
    hint: '一公顷等于一万平方米，把三十六万末尾的四个零划去，剩下的两位数就是答案。',
    breakdownSteps: [
      '边长 100 米的正方形面积是 100 × 100 = 10000 平方米 = 1 公顷，进率是 10000。',
      '平方米换公顷属于小单位变大单位，除以 10000（去掉 4 个 0）：360000 平方米 = 36 公顷。'
    ]
  },
  {
    id: 'numdiv-ha-2',
    category: 'hectare-area',
    categoryLabel: '四上·公顷与平方千米',
    unitLabel: '四上·公顷和平方千米·平方千米换算公顷',
    title: '平方千米变公顷：别误添 4 个 0！',
    cardPreview: '15 平方千米 = ？公顷',
    story:
      '羊驼自然保护区占地面积 15 平方千米（1 平方千米是 1000 米 × 1000 米的超大正方形）。如果改用「公顷」记录，这个数该在末尾添上几个 0 呢？',
    visual: {
      kind: 'hectare-ladder',
      mode: 'km2-to-ha',
      km2: 15
    },
    assistBtnLabel: '🏟️ 点亮进率跳阶与 0 的个数',
    assistActiveLabel: '✓ 平方千米 → 公顷是大变小，进率 100，末尾添上 2 个 0',
    step1Prompt: '第 1 步：把 15 平方千米换算成公顷，应该怎么跳阶？',
    step1Options: [
      {
        id: 'a',
        label: '1 平方千米 = 10000 公顷，在 15 末尾添上 4 个 0',
        isCorrect: false,
        feedback:
          '最容易记混的地方就在这里！公顷和平方米之间进率是 10000，而「平方千米和公顷」之间进率只有 100（2 个 0）哦！'
      },
      {
        id: 'b',
        label: '1 平方千米 = 100 公顷，大单位变小单位，乘 100 在末尾添上 2 个 0',
        isCorrect: true,
        feedback:
          '进率阶梯记得滚瓜烂熟！平方千米到公顷只乘 100（2 个 0）。快算出 15 平方千米等于多少公顷吧！'
      },
      {
        id: 'c',
        label: '1 平方千米 = 1000 公顷，在 15 末尾添上 3 个 0',
        isCorrect: false,
        feedback:
          '1 千米 = 1000 米是长度进率，面积是 1000 × 1000 = 1000000 平方米 = 100 公顷，进率是 100 不是 1000 哦！'
      }
    ],
    step2Label: '第 2 步：15 平方千米 =',
    step2Unit: '公顷',
    step2Placeholder: '输入公顷数',
    answerValue: 1500,
    answerText: '1500',
    verifiedFormula: '15 平方千米 × 100 = 1500 公顷（添 2 个 0）',
    stars: 2,
    step1ErrorTag: '平方千米与公顷进率误记为1000或10000',
    step2ErrorTag: '平方千米换算公顷添0个数错误',
    hint: '一平方千米等于一百公顷，大单位换小单位乘一百，直接在十五后面添上两个零。',
    breakdownSteps: [
      '1 平方千米 = 1000 米 × 1000 米 = 1000000 平方米 = 100 公顷，平方千米与公顷的进率是 100。',
      '大单位变小单位乘进率：15 × 100 = 1500（公顷）。'
    ]
  },
  {
    id: 'numdiv-ha-3',
    category: 'hectare-area',
    categoryLabel: '四上·公顷与平方千米',
    unitLabel: '四上·公顷和平方千米·长方形农场求公顷面积',
    title: '长方形牧草农场：先算平方米再换公顷',
    cardPreview: '长 400 m × 宽 250 m = ？公顷',
    story:
      '羊驼农场有一块长方形牧草地，长 400 米，宽 250 米。农场主想知道这块牧草地一共有多少「公顷」，记住最后千万别忘了把平方米换算成公顷哦！',
    visual: {
      kind: 'hectare-ladder',
      mode: 'rect-farm-ha',
      lengthM: 400,
      widthM: 250
    },
    assistBtnLabel: '🏟️ 点亮进率跳阶与 0 的个数',
    assistActiveLabel: '✓ 先算 400 m × 250 m 得平方米，再除以 10000（去 4 个 0）换成公顷',
    step1Prompt: '第 1 步：计算这块长 400 米、宽 250 米的农场有多少公顷，完整步骤是？',
    step1Options: [
      {
        id: 'a',
        label: '直接用 (400 + 250) × 2 算出结果，再去掉 4 个 0',
        isCorrect: false,
        feedback:
          '(长 + 宽) × 2 算的是围栏「周长」（单位是米），求占地「面积」要用长 × 宽哦！'
      },
      {
        id: 'b',
        label: '直接用 400 × 250，算出来的数就是公顷数，不用换算',
        isCorrect: false,
        feedback:
          '长和宽的单位都是「米」，米 × 米算出来的面积单位是「平方米」，必须再除以 10000 才能变成「公顷」哦！'
      },
      {
        id: 'c',
        label: '先用 400 × 250 算出平方米面积，再除以 10000（去掉 4 个 0）换算成公顷',
        isCorrect: true,
        feedback:
          '两步衔接天衣无缝！而且 4 与 25 是黄金凑整搭档，先算出平方米总数，再数准末尾有几个 0，去掉 4 个 0 换算成公顷吧！'
      }
    ],
    step2Label: '第 2 步：这块长方形农场的面积是',
    step2Unit: '公顷',
    step2Placeholder: '输入公顷数',
    answerValue: 10,
    answerText: '10',
    verifiedFormula: '400 × 250 = 100000 平方米 = 10 公顷',
    stars: 3,
    step1ErrorTag: '长方形求公顷面积遗漏单位换算或误算周长',
    step2ErrorTag: '100000平方米换算公顷多去或少去0',
    hint: '四百乘二百五等于十万平方米，末尾一共有五个零，划去四个零后还留着一个零。',
    breakdownSteps: [
      '先算长方形面积：400 × 250 = 100000（平方米）（4 × 25 = 100，再添 3 个 0，共 5 个 0）。',
      '再把平方米换算成公顷（去掉 4 个 0）：100000 平方米 = 10 公顷。'
    ]
  },
  {
    id: 'numdiv-ha-4',
    category: 'hectare-area',
    categoryLabel: '四上·公顷与平方千米',
    unitLabel: '四上·公顷和平方千米·正方形边长扩建求增加公顷数',
    title: '牧场边长各增 100 米，面积增加几公顷？',
    cardPreview: '原 100 m × 100 m · 边长各 +100 m 增几公顷',
    story:
      '原来的正方形羊驼牧场边长是 100 米（正好 1 公顷）。今年牧场扩建，把每条边长都「增加 100 米」。请你画图看看：扩建后牧场面积「增加了」多少公顷？千万别冲动填 1 哦！',
    visual: {
      kind: 'hectare-ladder',
      mode: 'expand-square-ha',
      origSideM: 100,
      addSideM: 100
    },
    assistBtnLabel: '🏟️ 点亮进率跳阶与 0 的个数',
    assistActiveLabel: '✓ 新边长 200 m 铺成 2×2 个 1 公顷方块，看清浅橙色「新增区域」有几块',
    step1Prompt: '第 1 步：边长 100 米的正方形，每条边都增加 100 米后，怎么求「增加了」多少公顷？',
    step1Options: [
      {
        id: 'a',
        label: '先算新边长 200 米，算出新面积 200×200 换算成公顷，再减去原来的 1 公顷',
        isCorrect: true,
        feedback:
          '防坑满分！边长翻倍时面积会变成原来的 4 倍，求「增加了」多少公顷一定要用「新面积 − 原面积」。快算出结果吧！'
      },
      {
        id: 'b',
        label: '直接算 100 × 100 = 10000 平方米，所以面积只增加了 1 公顷',
        isCorrect: false,
        feedback:
          '点开下方按钮看看扩展图！长和宽同时增加 100 米，不仅右边、下边各多了 1 公顷，右下角还多出一整块 1 公顷哦！'
      },
      {
        id: 'c',
        label: '算出新面积 200 × 200 = 40000 平方米换成 4 公顷，就是增加的面积',
        isCorrect: false,
        feedback:
          '200 × 200 算出来的是扩建后的「总面积」，题目问的是「增加了」多少公顷，别忘了减去原来的 1 公顷哦！'
      }
    ],
    step2Label: '第 2 步：扩建后牧场的面积增加了',
    step2Unit: '公顷',
    step2Placeholder: '输入增加的公顷数',
    answerValue: 3,
    answerText: '3',
    verifiedFormula: '新面积 200×200 = 40000 ㎡ = 4 公顷；增加 = 4 − 1 = 3 公顷',
    stars: 3,
    step1ErrorTag: '正方形边长增加求增加面积误用增加量相乘或漏减原面积',
    step2ErrorTag: '扩建增公顷数计算漏减原面积',
    hint: '新正方形的边长是二百米，总面积是四万平方米即四公顷，用新面积减去原来的一公顷。',
    breakdownSteps: [
      '原正方形边长 100 米，面积 100 × 100 = 10000 平方米 = 1 公顷。',
      '每条边长增加 100 米后，新边长 = 100 + 100 = 200 米，新面积 = 200 × 200 = 40000 平方米 = 4 公顷；增加的面积 = 4 − 1 = 3（公顷）。'
    ]
  }
] as const;

/**
 * 判题与专项防错提示函数：覆盖全部 16 关典型错答精准纠偏（绝不剧透答案）
 */
export function evaluateNumberDivisionAnswer(
  level: NumberDivisionLevel,
  rawInput: string
): NumberDivisionAnswerCheck {
  const cleaned = rawInput.trim();
  if (!cleaned) {
    return {
      ok: false,
      empty: true,
      userValue: null,
      feedback: '先用下方数字键盘点选你的答案，再点击验证哦！'
    };
  }

  if (!/^\d+$/.test(cleaned)) {
    return {
      ok: false,
      invalid: true,
      userValue: null,
      feedback: '请输入准确的整数答案哦。'
    };
  }

  const num = Number(cleaned);
  if (num === level.answerValue) {
    return {
      ok: true,
      userValue: num,
      feedback: `太棒了！${level.verifiedFormula}`
    };
  }

  // ==================== 专项错答精准纠偏（覆盖全部 16 关） ====================
  switch (level.id) {
    case 'numdiv-big-1': {
      if (num === 4) {
        return {
          ok: false,
          userValue: num,
          feedback:
            '4 是这个数里所有 0 的总个数哦！个级开头连续三个 0 合并只读一个零，不会逐个全读出来。'
        };
      }
      if (num === 1) {
        return {
          ok: false,
          userValue: num,
          feedback:
            '再检查一下万级「305」和个级「0008」：万级中间有一个 0 要读，个级开头连着的 0 也要合并读一个零哦！'
        };
      }
      if (num === 3) {
        return {
          ok: false,
          userValue: num,
          feedback: '个级开头连续的三个 0 无论连着几个，合起来都只读一个零，不是读两个零哦！'
        };
      }
      break;
    }

    case 'numdiv-big-2': {
      if (num === 0) {
        return {
          ok: false,
          userValue: num,
          feedback: '再看看万级「2050」：百万位上的 0 夹在 2 和 5 中间，它不在级尾，必须读出来哦！'
        };
      }
      if (num === 2) {
        return {
          ok: false,
          userValue: num,
          feedback:
            '万级「2050」最右边的那个 0 在万级末尾，根据「每级末尾的 0 都不读」，万位上的 0 不读哦！'
        };
      }
      if (num === 6) {
        return {
          ok: false,
          userValue: num,
          feedback: '6 是数里面所有 0 的个数，但每级末尾的 0 都不读！点开分级线看看哪些 0 保持沉默吧。'
        };
      }
      break;
    }

    case 'numdiv-big-3': {
      if (num === 3080040) {
        return {
          ok: false,
          userValue: num,
          feedback:
            '3080040 只有 7 位数哦！万级「三千零八」要占满千万、百万、十万、万 4 个数位，中间要补两个 0！'
        };
      }
      if (num === 3008040) {
        return {
          ok: false,
          userValue: num,
          feedback:
            '3008040 的个级只写了 3 位哦！个级「零四十」必须占满千、百、十、个 4 个数位，千位和百位都要补 0！'
        };
      }
      if (num === 308040) {
        return {
          ok: false,
          userValue: num,
          feedback:
            '写大数不能“读几个零就只写几个 0”哦！先按 4 位一级画好格子，万级 4 位、个级 4 位，空位全部补 0！'
        };
      }
      if (cleaned.length !== 8) {
        return {
          ok: false,
          userValue: num,
          feedback: `你写成了 ${cleaned.length} 位数哦！「三千零八万零四十」最高位是千万位，万级 4 位加个级 4 位一共是 8 位数！`
        };
      }
      break;
    }

    case 'numdiv-big-4': {
      if (num === 248) {
        return {
          ok: false,
          userValue: num,
          feedback:
            '哎呀，你把末尾 5 个 0 全删掉啦！改写成「万」作单位只能去掉个级的 4 个 0，万位上的 0 必须留住哦！'
        };
      }
      if (num === 24800) {
        return {
          ok: false,
          userValue: num,
          feedback: '你只去掉了 3 个 0 哦！个级有千、百、十、个 4 个数位，改写成「万」要去掉 4 个 0！'
        };
      }
      if (num === 24800000) {
        return {
          ok: false,
          userValue: num,
          feedback: '输入框后面已经有单位「万」啦，要把个级末尾的 4 个 0 去掉再填哦！'
        };
      }
      break;
    }

    case 'numdiv-big-5': {
      if (num === 737) {
        return {
          ok: false,
          userValue: num,
          feedback:
            '小心「连续进位」陷阱！省略万位后面的尾数只看紧挨着的千位是 4（小于 5），直接舍去，不看百位上的 9 哦！'
        };
      }
      if (num === 7360000) {
        return {
          ok: false,
          userValue: num,
          feedback: '输入框后面已经带了单位「万」，直接填万级的三位数就好，不用再补 4 个 0 哦！'
        };
      }
      if (num === 740) {
        return {
          ok: false,
          userValue: num,
          feedback: '题目要求省略「万位」后面的尾数，保留到万位即可，不需要再舍到十万位哦！'
        };
      }
      break;
    }

    case 'numdiv-big-6': {
      if (num === 45000) {
        return {
          ok: false,
          userValue: num,
          feedback: '45000 是五入得到 5 万的「最小」原数哦！题目问的是「最大」原数，要往 5 万上面想「四舍」！'
        };
      }
      if (num === 54000) {
        return {
          ok: false,
          userValue: num,
          feedback: '万位 5、千位 4 找得超准！但要让原数尽可能「最大」，百、十、个位不能填 0，要填最大的一位数哦！'
        };
      }
      if (num === 55000 || num === 59999) {
        return {
          ok: false,
          userValue: num,
          feedback: `${num} 的千位大于或等于 5，四舍五入会进位变成约 6 万，不是约 5 万啦！千位最大只能填 4。`
        };
      }
      if (num === 5499) {
        return {
          ok: false,
          userValue: num,
          feedback: '数一数位数哦：约 5 万的原数是五位数，5499 只有四位数，漏了一位呢！'
        };
      }
      break;
    }

    case 'numdiv-div-1': {
      if (num === 4) {
        return {
          ok: false,
          userValue: num,
          feedback: '踩进经典坑啦！□ 填 4 时被除数前两位是 43，还是比除数 45 小，十位不够商 1，商只能是一位数哦！'
        };
      }
      if (num > 5 && num <= 9) {
        return {
          ok: false,
          userValue: num,
          feedback: `填 ${num} 确实能让商是两位数，但题目问的是「最小」能填几，再往小试一个数字吧！`
        };
      }
      if (num < 4) {
        return {
          ok: false,
          userValue: num,
          feedback: `填 ${num} 时前两位是 ${num}3，比除数 45 小得多，商是一位数哦！`
        };
      }
      break;
    }

    case 'numdiv-div-2': {
      if (num === 9) {
        return {
          ok: false,
          userValue: num,
          feedback: '9 是把 34 四舍看成 30 试出来的「初商」哦！34 × 9 = 306 超出 272 啦，初商偏大要调小 1！'
        };
      }
      if (num === 7) {
        return {
          ok: false,
          userValue: num,
          feedback: '如果商 7，34 × 7 = 238，还余下 34 正好等于除数，说明调得太小啦！'
        };
      }
      break;
    }

    case 'numdiv-div-3': {
      if (num === 6) {
        return {
          ok: false,
          userValue: num,
          feedback: '6 是把 28 五入看成 30 试出来的「初商」哦！196 − 28 × 6 = 28，余数和除数一样大，初商偏小要调大 1！'
        };
      }
      if (num === 8) {
        return {
          ok: false,
          userValue: num,
          feedback: '28 × 8 = 224 超过被除数 196 啦，商调得太大了哦！'
        };
      }
      break;
    }

    case 'numdiv-div-4': {
      if (num === 360) {
        return {
          ok: false,
          userValue: num,
          feedback: '360 只是 24 × 15 的积，还没有加上最大的余数 △ 哦！'
        };
      }
      if (num === 384) {
        return {
          ok: false,
          userValue: num,
          feedback: '余数必须比除数 24 小，最大只能是 23，不能加 24（否则就整除商 16 啦）！'
        };
      }
      if (num === 374) {
        return {
          ok: false,
          userValue: num,
          feedback: '余数要比「除数 24」小，不是比「商 15」小哦！别把最大余数误当成 14 啦！'
        };
      }
      if (num === 23) {
        return {
          ok: false,
          userValue: num,
          feedback: '23 是最大的余数 △，题目问的是「被除数 □」最大是多少，记得算 24 × 15 + 23 哦！'
        };
      }
      break;
    }

    case 'numdiv-div-5': {
      if (num === 1) {
        return {
          ok: false,
          userValue: num,
          feedback: '余数 1 在十位上，实际代表 1 个十哦！（验算：40 × 18 + 1 = 721 ≠ 730，记得把划掉的 1 个 0 补回余数！）'
        };
      }
      if (num === 18) {
        return {
          ok: false,
          userValue: num,
          feedback: '18 是这道除法的「商」，题目问的是 730 ÷ 40 的「真实余数」哦！'
        };
      }
      if (num === 100) {
        return {
          ok: false,
          userValue: num,
          feedback: '被除数和除数各划掉了 1 个 0，所以余数只需要添回 1 个 0，不用添 2 个 0 哦！'
        };
      }
      break;
    }

    case 'numdiv-div-6': {
      if (num === 3) {
        return {
          ok: false,
          userValue: num,
          feedback: '哎呀，你把 5400 末尾的 2 个 0 全划掉了！但 180 只有 1 个 0，必须同时划去相同个数的 0，化成 540 ÷ 18 哦！'
        };
      }
      if (num === 60) {
        return {
          ok: false,
          userValue: num,
          feedback: '60 是 540 ÷ 9 的结果，别忘了 ÷18 = ÷9 ÷2，还要继续除以 2 哦！'
        };
      }
      if (num === 300) {
        return {
          ok: false,
          userValue: num,
          feedback: '同时划去 1 个 0 后是 540 ÷ 18，商是两位数，没有那么大哦！'
        };
      }
      break;
    }

    case 'numdiv-ha-1': {
      if (num === 360) {
        return {
          ok: false,
          userValue: num,
          feedback: '你只去掉了 3 个 0 哦！1 公顷 = 10000 平方米，进率是 10000，要去掉末尾 4 个 0！'
        };
      }
      if (num === 3600) {
        return {
          ok: false,
          userValue: num,
          feedback: '你只去掉了 2 个 0，把平方米和公顷的进率错当成 100 啦！它们之间的进率是 10000（4 个 0）哦！'
        };
      }
      if (num === 3600000000) {
        return {
          ok: false,
          userValue: num,
          feedback: '平方米换公顷是小单位变大单位，要除以 10000 去掉 4 个 0，不是添 0 哦！'
        };
      }
      break;
    }

    case 'numdiv-ha-2': {
      if (num === 150) {
        return {
          ok: false,
          userValue: num,
          feedback: '只添了 1 个 0 哦！1 平方千米 = 100 公顷，大单位变小单位要乘 100，末尾添 2 个 0！'
        };
      }
      if (num === 15000) {
        return {
          ok: false,
          userValue: num,
          feedback: '添了 3 个 0 太多啦！平方千米和公顷之间的进率是 100（2 个 0），不是 1000 哦！'
        };
      }
      if (num === 150000) {
        return {
          ok: false,
          userValue: num,
          feedback: '添了 4 个 0 是把平方千米和公顷的进率错记成 10000 啦！公顷与平方米之间才是 10000，平方千米与公顷之间是 100 哦！'
        };
      }
      break;
    }

    case 'numdiv-ha-3': {
      if (num === 100000) {
        return {
          ok: false,
          userValue: num,
          feedback: '100000 的单位是「平方米」哦！题目问的是多少「公顷」，别忘了除以 10000 去掉 4 个 0！'
        };
      }
      if (num === 100) {
        return {
          ok: false,
          userValue: num,
          feedback: '400 × 250 = 100000 平方米，去掉 4 个 0 后再认真数一数还剩几个 0 哦！'
        };
      }
      if (num === 1) {
        return {
          ok: false,
          userValue: num,
          feedback: '去掉的 0 太多啦！100000 末尾一共有 5 个 0，除以 10000 去掉 4 个 0 后还留着 1 个 0 哦！'
        };
      }
      if (num === 1300) {
        return {
          ok: false,
          userValue: num,
          feedback: '1300 米是长方形的周长，不是面积哦！面积要先算 长 × 宽，再换算成公顷！'
        };
      }
      break;
    }

    case 'numdiv-ha-4': {
      if (num === 1) {
        return {
          ok: false,
          userValue: num,
          feedback: '踩进经典陷阱啦！边长从 100 米变成 200 米后，长和宽同时翻倍，新面积有 4 块 1 公顷，可不止增加 1 公顷哦！'
        };
      }
      if (num === 4) {
        return {
          ok: false,
          userValue: num,
          feedback: '4 公顷是扩建后现在的「总面积」哦！题目问的是「增加了」多少公顷，记得减去原来的 1 公顷！'
        };
      }
      if (num === 2) {
        return {
          ok: false,
          userValue: num,
          feedback: '右边和下边各多出 1 公顷，右下角还会多出一块 100m × 100m 的角落地块呢！再看看图上的 2×2 方格吧！'
        };
      }
      if (num === 30000) {
        return {
          ok: false,
          userValue: num,
          feedback: '30000 是增加的「平方米」数，别忘了除以 10000 换算成「公顷」哦！'
        };
      }
      break;
    }
  }

  return {
    ok: false,
    userValue: num,
    feedback: `你填的是 ${num}${level.step2Unit}，再观察一下交互教具或点开辅助提示检查看看吧！`
  };
}
