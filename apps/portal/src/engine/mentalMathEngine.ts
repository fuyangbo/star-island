import type { CurriculumSemester, GradeLevel } from '../types/game';
import { getLocalDateKey } from '../store/progressStore';

export type MentalMathSemester = CurriculumSemester;

export const MENTAL_MATH_ROUND_SIZE = 10;
export const MENTAL_MATH_STORAGE_PREFIX = 'star-os:mental-math:';

export interface MentalMathQuestion {
  id: string;
  index: number;
  grade: GradeLevel;
  semester: MentalMathSemester;
  topic: string;
  prompt: string;
  answer: number;
  answerText: string;
  tip: string;
  allowDecimal: boolean;
  unit?: string;
}

export interface MentalMathAnswerCheck {
  ok: boolean;
  normalizedInput: string;
  expectedText: string;
}

export interface MentalMathQuestionResult {
  questionId: string;
  prompt: string;
  topic: string;
  tip: string;
  expectedText: string;
  userInput: string;
  ok: boolean;
}

export interface MentalMathRoundSummary {
  total: number;
  correct: number;
  wrong: number;
  accuracy: number;
  elapsedMs: number;
  maxStreak: number;
  stars: number;
  passed: boolean;
  wrongQuestions: MentalMathQuestionResult[];
}

export interface MentalMathChildRecord {
  todayDate: string;
  todayRounds: number;
  totalRounds: number;
  bestTimeMs: number | null;
  bestAccuracy: number;
  bestStreak: number;
  lastPlayedAt: number;
}

export interface MinimalKeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

interface RawMentalQuestion {
  topic: string;
  prompt: string;
  answer: number;
  tip: string;
  allowDecimal?: boolean;
  unit?: string;
}

type Rng = () => number;

function createSeededRng(seed: number): Rng {
  let state = (Math.trunc(seed) >>> 0) || 0x6d2b79f5;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rng: Rng, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

function pick<T>(rng: Rng, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)]!;
}

export function formatExactNumber(value: number): string {
  const rounded = Math.round(value * 10000) / 10000;
  if (Object.is(rounded, -0)) return '0';
  if (Number.isInteger(rounded)) return String(rounded);
  return rounded.toFixed(4).replace(/\.?0+$/, '');
}

/* ==================== 四年级上册（人教版） ==================== */
function makeG4UpperQuestion(rng: Rng, slot: number): RawMentalQuestion {
  const kind = slot % 4;
  if (kind === 0) {
    // 整十整百乘法
    const mode = randInt(rng, 0, 2);
    if (mode === 0) {
      const a = randInt(rng, 2, 9) * 10;
      const b = randInt(rng, 2, 9) * 10;
      const ans = a * b;
      return {
        topic: '整十数乘法',
        prompt: `${a} × ${b} =`,
        answer: ans,
        tip: `先算 ${a / 10} × ${b / 10} = ${(a / 10) * (b / 10)}，再在末尾添上 2 个 0，得 ${ans}。`
      };
    }
    if (mode === 1) {
      const a = randInt(rng, 2, 9) * 100;
      const b = randInt(rng, 3, 9);
      const ans = a * b;
      return {
        topic: '整百数乘法',
        prompt: `${a} × ${b} =`,
        answer: ans,
        tip: `先算 ${a / 100} × ${b} = ${(a / 100) * b}，末尾添 2 个 0，得 ${ans}。`
      };
    }
    const a = pick(rng, [120, 140, 150, 160, 180, 240, 250, 320]);
    const b = pick(rng, [20, 30, 40, 50]);
    const ans = a * b;
    return {
      topic: '三位数乘整十数',
      prompt: `${a} × ${b} =`,
      answer: ans,
      tip: `先算 ${a / 10} × ${b / 10} = ${(a / 10) * (b / 10)}，再在末尾补 2 个 0，得 ${ans}。`
    };
  }

  if (kind === 1) {
    // 两位数乘一位数 / 常见三位数乘两位数口算
    const mode = randInt(rng, 0, 1);
    if (mode === 0) {
      const tens = randInt(rng, 1, 6);
      const ones = randInt(rng, 2, 9);
      const a = tens * 10 + ones;
      const b = randInt(rng, 3, 8);
      const ans = a * b;
      return {
        topic: '两位数乘一位数',
        prompt: `${a} × ${b} =`,
        answer: ans,
        tip: `拆数口算：${tens * 10} × ${b} = ${tens * 10 * b}，${ones} × ${b} = ${ones * b}，相加得 ${ans}。`
      };
    }
    const base = pick(rng, [102, 104, 105, 110, 120, 125, 150, 204, 205]);
    const mul = pick(rng, [4, 6, 8, 12, 15, 20]);
    const ans = base * mul;
    return {
      topic: '三位数口算乘法',
      prompt: `${base} × ${mul} =`,
      answer: ans,
      tip:
        base % 10 === 0
          ? `把 ${base} 看成 ${base / 10} 个十，先算 ${base / 10} × ${mul} = ${(base / 10) * mul}，再添 1 个 0 得 ${ans}。`
          : `把 ${base} 拆成 ${Math.floor(base / 100) * 100} + ${base % 100}，分别乘 ${mul} 再相加，得 ${ans}。`
    };
  }

  if (kind === 2) {
    // 除数是整十数口算
    const divisorTen = randInt(rng, 2, 9);
    const divisor = divisorTen * 10;
    const quotient = randInt(rng, 3, 12);
    const dividend = divisor * quotient;
    return {
      topic: '除数是整十数',
      prompt: `${dividend} ÷ ${divisor} =`,
      answer: quotient,
      tip: `被除数和除数同时去掉末尾 1 个 0，转化为 ${dividend / 10} ÷ ${divisorTen} = ${quotient}。`
    };
  }

  // 商的变化规律 / 商不变巧算
  const baseDivisor = randInt(rng, 3, 9);
  const quotient = randInt(rng, 4, 15);
  const scale = pick(rng, [100, 1000]);
  const dividend = baseDivisor * quotient * scale;
  const divisor = baseDivisor * scale;
  return {
    topic: '商不变规律口算',
    prompt: `${dividend} ÷ ${divisor} =`,
    answer: quotient,
    tip: `利用商不变规律，同时除以 ${scale}，变成 ${baseDivisor * quotient} ÷ ${baseDivisor} = ${quotient}。`
  };
}

/* ==================== 四年级下册（人教版） ==================== */
function makeG4LowerQuestion(rng: Rng, slot: number): RawMentalQuestion {
  const kind = slot % 4;
  if (kind === 0) {
    // 四则混合运算（含括号与先乘除后加减）
    const mode = randInt(rng, 0, 1);
    if (mode === 0) {
      const a = randInt(rng, 12, 38);
      const b = randInt(rng, 2, 24);
      const c = pick(rng, [4, 5, 6, 8]);
      const sum = a + b;
      const ans = sum * c;
      return {
        topic: '四则混合运算',
        prompt: `(${a} + ${b}) × ${c} =`,
        answer: ans,
        tip: `先算小括号里 ${a} + ${b} = ${sum}，再算 ${sum} × ${c} = ${ans}。`
      };
    }
    const b = randInt(rng, 4, 15);
    const c = randInt(rng, 3, 8);
    const prod = b * c;
    const a = prod + randInt(rng, 15, 65);
    const ans = a - prod;
    return {
      topic: '四则混合运算',
      prompt: `${a} - ${b} × ${c} =`,
      answer: ans,
      tip: `先乘后减：先算 ${b} × ${c} = ${prod}，再算 ${a} - ${prod} = ${ans}。`
    };
  }

  if (kind === 1) {
    // 乘法分配律 / 结合律简便计算
    const mode = randInt(rng, 0, 2);
    if (mode === 0) {
      const k = pick(rng, [4, 5, 6, 7, 8, 9, 12, 15]);
      const a = randInt(rng, 18, 64);
      const b = 100 - a;
      const ans = k * 100;
      return {
        topic: '乘法分配律巧算',
        prompt: `${a} × ${k} + ${b} × ${k} =`,
        answer: ans,
        tip: `提取公因数 ${k}：(${a} + ${b}) × ${k} = 100 × ${k} = ${ans}。`
      };
    }
    if (mode === 1) {
      const n = pick(rng, [12, 16, 24, 28, 32, 36]);
      const ans = 25 * n;
      return {
        topic: '乘法结合律凑百',
        prompt: `25 × ${n} =`,
        answer: ans,
        tip: `把 ${n} 拆成 4 × ${n / 4}，先算 25 × 4 = 100，再乘 ${n / 4} 得 ${ans}。`
      };
    }
    const a = randInt(rng, 13, 49);
    const ans = a * 100;
    return {
      topic: '乘法分配律添 1 法',
      prompt: `${a} × 99 + ${a} =`,
      answer: ans,
      tip: `把末尾的 ${a} 看成 ${a} × 1，合并为 ${a} × (99 + 1) = ${a} × 100 = ${ans}。`
    };
  }

  if (kind === 2) {
    // 一位小数加减法
    const isAdd = randInt(rng, 0, 1) === 0;
    if (isAdd) {
      const a10 = randInt(rng, 12, 78);
      const b10 = randInt(rng, 11, 59);
      const ans = (a10 + b10) / 10;
      return {
        topic: '一位小数加法',
        prompt: `${formatExactNumber(a10 / 10)} + ${formatExactNumber(b10 / 10)} =`,
        answer: ans,
        allowDecimal: true,
        tip: `小数点对齐，先算整数部分再算十分位，满十进一，结果为 ${formatExactNumber(ans)}。`
      };
    }
    const b10 = randInt(rng, 11, 48);
    const diff10 = randInt(rng, 12, 55);
    const a10 = b10 + diff10;
    const ans = diff10 / 10;
    return {
      topic: '一位小数减法',
      prompt: `${formatExactNumber(a10 / 10)} - ${formatExactNumber(b10 / 10)} =`,
      answer: ans,
      allowDecimal: true,
      tip: `小数点对齐，十分位不够减向个位借 1 当 10，得 ${formatExactNumber(ans)}。`
    };
  }

  // 两位小数凑整加减法
  const isAdd = randInt(rng, 0, 1) === 0;
  if (isAdd) {
    const aInt = randInt(rng, 1, 8);
    const bInt = randInt(rng, 1, 7);
    const aFrac = randInt(rng, 12, 88);
    const bFrac = 100 - aFrac;
    const a100 = aInt * 100 + aFrac;
    const b100 = bInt * 100 + bFrac;
    const ans = (a100 + b100) / 100;
    return {
      topic: '两位小数巧算',
      prompt: `${(a100 / 100).toFixed(2)} + ${(b100 / 100).toFixed(2)} =`,
      answer: ans,
      allowDecimal: true,
      tip: `小数部分 0.${String(aFrac).padStart(2, '0')} + 0.${String(bFrac).padStart(2, '0')} = 1，再加上整数部分 ${aInt} + ${bInt}，得 ${formatExactNumber(ans)}。`
    };
  }
  const b100 = randInt(rng, 115, 485);
  const diff100 = randInt(rng, 105, 420);
  const a100 = b100 + diff100;
  const ans = diff100 / 100;
  return {
    topic: '两位小数减法',
    prompt: `${(a100 / 100).toFixed(2)} - ${(b100 / 100).toFixed(2)} =`,
    answer: ans,
    allowDecimal: true,
    tip: `把两个数都看成多少个 0.01：${a100} - ${b100} = ${diff100}，点回两位小数得 ${formatExactNumber(ans)}。`
  };
}

/* ==================== 五年级（人教版上/下册） ==================== */
function makeG5Question(
  rng: Rng,
  semester: MentalMathSemester,
  slot: number
): RawMentalQuestion {
  const kind = slot % 3;
  if (kind === 0) {
    // 小数乘除口算
    const mode = randInt(rng, 0, 2);
    if (mode === 0) {
      const a10 = pick(rng, [2, 4, 5, 6, 8, 12, 15, 25]);
      const b = pick(rng, [2, 4, 5, 6, 8]);
      const ans = (a10 * b) / 10;
      return {
        topic: '小数乘法口算',
        prompt: `${formatExactNumber(a10 / 10)} × ${b} =`,
        answer: ans,
        allowDecimal: true,
        tip: `先按整数算 ${a10} × ${b} = ${a10 * b}，因数共有 1 位小数，点回小数点得 ${formatExactNumber(ans)}。`
      };
    }
    if (mode === 1) {
      const pair = pick(rng, [
        { a: '0.25', b: '4', ans: 1, hint: '记住黄金搭档 25 × 4 = 100，两位小数得 1。' },
        { a: '0.25', b: '8', ans: 2, hint: '0.25 × 4 = 1，再乘 2 得 2。' },
        { a: '0.125', b: '8', ans: 1, hint: '记住黄金搭档 125 × 8 = 1000，三位小数得 1。' },
        { a: '1.25', b: '8', ans: 10, hint: '125 × 8 = 1000，点回两位小数得 10。' },
        { a: '0.5', b: '1.6', ans: 0.8, hint: '乘 0.5 相当于除以 2，1.6 的一半是 0.8。' },
        { a: '0.4', b: '2.5', ans: 1, hint: '4 × 25 = 100，共两位小数，结果为 1。' },
        { a: '1.5', b: '0.4', ans: 0.6, hint: '15 × 4 = 60，共两位小数，得 0.6。' }
      ]);
      return {
        topic: '小数乘法巧算',
        prompt: `${pair.a} × ${pair.b} =`,
        answer: pair.ans,
        allowDecimal: true,
        tip: pair.hint
      };
    }
    const divisor10 = pick(rng, [2, 3, 4, 5, 6, 8, 9]);
    const quotient = randInt(rng, 2, 12);
    const dividend10 = divisor10 * quotient;
    return {
      topic: '小数除法口算',
      prompt: `${formatExactNumber(dividend10 / 10)} ÷ ${formatExactNumber(divisor10 / 10)} =`,
      answer: quotient,
      allowDecimal: true,
      tip: `被除数和除数同时扩大 10 倍，变成 ${dividend10} ÷ ${divisor10} = ${quotient}。`
    };
  }

  if (kind === 1) {
    // 简易方程心算
    const mode = randInt(rng, 0, 2);
    const a = randInt(rng, 2, 6);
    const x = randInt(rng, 3, 12);
    if (mode === 0) {
      const b = randInt(rng, 2, 15);
      const rhs = a * x + b;
      return {
        topic: '简易方程心算',
        prompt: `${a}x + ${b} = ${rhs}，求 x =`,
        answer: x,
        tip: `先把 ${a}x 看成整体：${a}x = ${rhs} - ${b} = ${a * x}，再除以 ${a} 得 x = ${x}。`
      };
    }
    if (mode === 1) {
      const b = randInt(rng, 2, Math.min(14, a * x - 2));
      const rhs = a * x - b;
      return {
        topic: '简易方程心算',
        prompt: `${a}x - ${b} = ${rhs}，求 x =`,
        answer: x,
        tip: `两边同时加 ${b} 得 ${a}x = ${rhs + b}，再除以 ${a} 得 x = ${x}。`
      };
    }
    const b = randInt(rng, 2, 9);
    const k = randInt(rng, 2, 5);
    const rhs = k * (x + b);
    return {
      topic: '含括号方程心算',
      prompt: `${k}(x + ${b}) = ${rhs}，求 x =`,
      answer: x,
      tip: `先把括号看成整体：x + ${b} = ${rhs} ÷ ${k} = ${x + b}，所以 x = ${x}。`
    };
  }

  // 面积与几何公式心算（上册聚焦多边形面积，下册加入正方体/长方体体积与表面积心算）
  if (semester === 'lower' && randInt(rng, 0, 1) === 1) {
    const mode = randInt(rng, 0, 1);
    if (mode === 0) {
      const edge = randInt(rng, 2, 5);
      const ans = edge * edge * edge;
      return {
        topic: '正方体体积心算',
        prompt: `棱长 ${edge} cm 的正方体，体积是多少 cm³？`,
        answer: ans,
        unit: 'cm³',
        tip: `正方体体积 V = a³ = ${edge} × ${edge} × ${edge} = ${ans} cm³。`
      };
    }
    const l = randInt(rng, 4, 9);
    const w = randInt(rng, 2, 5);
    const h = randInt(rng, 2, 5);
    const ans = l * w * h;
    return {
      topic: '长方体体积心算',
      prompt: `长 ${l}、宽 ${w}、高 ${h}（cm）的长方体体积是多少 cm³？`,
      answer: ans,
      unit: 'cm³',
      tip: `长方体体积 V = 长 × 宽 × 高 = ${l} × ${w} × ${h} = ${ans} cm³。`
    };
  }

  const shape = randInt(rng, 0, 2);
  if (shape === 0) {
    const base = randInt(rng, 4, 14);
    const height = randInt(rng, 3, 9);
    const ans = base * height;
    return {
      topic: '平行四边形面积',
      prompt: `底 ${base} cm、高 ${height} cm 的平行四边形面积是多少 cm²？`,
      answer: ans,
      unit: 'cm²',
      tip: `平行四边形面积 S = 底 × 高 = ${base} × ${height} = ${ans} cm²。`
    };
  }
  if (shape === 1) {
    const base = randInt(rng, 3, 10) * 2;
    const height = randInt(rng, 3, 11);
    const ans = (base * height) / 2;
    return {
      topic: '三角形面积心算',
      prompt: `底 ${base} cm、高 ${height} cm 的三角形面积是多少 cm²？`,
      answer: ans,
      unit: 'cm²',
      tip: `三角形面积 S = 底 × 高 ÷ 2，先算 ${base} ÷ 2 = ${base / 2}，再乘 ${height} 得 ${ans} cm²。`
    };
  }
  const top = randInt(rng, 3, 8);
  const bottom = top + randInt(rng, 2, 8);
  const sum = top + bottom;
  const height = sum % 2 === 0 ? randInt(rng, 3, 9) : randInt(rng, 2, 5) * 2;
  const ans = (sum * height) / 2;
  return {
    topic: '梯形面积心算',
    prompt: `上底 ${top}、下底 ${bottom}、高 ${height}（cm）的梯形面积是多少 cm²？`,
    answer: ans,
    unit: 'cm²',
    tip: `梯形面积 S = (上底 + 下底) × 高 ÷ 2 = (${top} + ${bottom}) × ${height} ÷ 2 = ${ans} cm²。`
  };
}

/* ==================== 六年级（人教版上/下册） ==================== */
function makeG6Question(
  rng: Rng,
  semester: MentalMathSemester,
  slot: number
): RawMentalQuestion {
  const kind = slot % 3;
  if (kind === 0) {
    // 百分数与小数/分数互化及应用口算
    const mode = semester === 'lower' ? randInt(rng, 0, 2) : randInt(rng, 0, 1);
    if (mode === 0) {
      const pct = pick(rng, [5, 12, 15, 20, 25, 35, 45, 60, 75, 80, 120, 125]);
      const ans = pct / 100;
      return {
        topic: '百分数化小数',
        prompt: `把 ${pct}% 化成小数 =`,
        answer: ans,
        allowDecimal: true,
        tip: `去掉百分号，小数点向左移动两位：${pct}% = ${formatExactNumber(ans)}。`
      };
    }
    if (mode === 1) {
      const pair = pick(rng, [
        { frac: '1/2', dec: 0.5 },
        { frac: '1/4', dec: 0.25 },
        { frac: '3/4', dec: 0.75 },
        { frac: '1/5', dec: 0.2 },
        { frac: '2/5', dec: 0.4 },
        { frac: '3/5', dec: 0.6 },
        { frac: '4/5', dec: 0.8 },
        { frac: '1/8', dec: 0.125 },
        { frac: '3/8', dec: 0.375 },
        { frac: '5/8', dec: 0.625 }
      ]);
      return {
        topic: '分数化小数口算',
        prompt: `把分数 ${pair.frac} 化成小数 =`,
        answer: pair.dec,
        allowDecimal: true,
        tip: `牢记常用分小互化：${pair.frac} = ${formatExactNumber(pair.dec)}。`
      };
    }
    const base = pick(rng, [40, 60, 80, 120, 160, 200, 300]);
    const pct = pick(rng, [10, 20, 25, 50, 75, 80]);
    const ans = (base * pct) / 100;
    return {
      topic: '百分数折扣口算',
      prompt: `${base} 的 ${pct}% 是多少？`,
      answer: ans,
      allowDecimal: true,
      tip: `把 ${pct}% 化为 ${formatExactNumber(pct / 100)}，${base} × ${formatExactNumber(pct / 100)} = ${formatExactNumber(ans)}。`
    };
  }

  if (kind === 1) {
    // 比与比例心算
    const mode = randInt(rng, 0, 1);
    if (mode === 0) {
      const a = randInt(rng, 2, 6);
      const b = randInt(rng, 3, 9);
      const scale = randInt(rng, 2, 6);
      const c = a * scale;
      const ans = b * scale;
      return {
        topic: '解比例心算',
        prompt: `${a} : ${b} = ${c} : x，求 x =`,
        answer: ans,
        tip: `前项从 ${a} 扩大到 ${c}（×${scale}），后项同步乘 ${scale}：${b} × ${scale} = ${ans}。`
      };
    }
    const [rawA, rawB] = pick(rng, [
      [2, 1],
      [3, 2],
      [4, 3],
      [5, 2],
      [5, 3],
      [4, 1]
    ] as const);
    const swap = randInt(rng, 0, 1) === 1;
    const p1 = swap ? rawB : rawA;
    const p2 = swap ? rawA : rawB;
    const unit = randInt(rng, 4, 12);
    const total = (p1 + p2) * unit;
    const larger = Math.max(p1, p2);
    const ans = larger * unit;
    return {
      topic: '按比分配心算',
      prompt: `把 ${total} 按 ${p1} : ${p2} 分配，较大的一份是多少？`,
      answer: ans,
      tip: `总份数 ${p1} + ${p2} = ${p1 + p2}，每份 ${total} ÷ ${p1 + p2} = ${unit}，较大份占 ${larger} 份，得 ${ans}。`
    };
  }

  // 分数乘除化简（答案为整数或有限小数）
  const mode = randInt(rng, 0, 2);
  if (mode === 0) {
    const den = pick(rng, [3, 4, 5, 6, 7, 8, 9]);
    const num = randInt(rng, 1, den - 1);
    const mult = randInt(rng, 2, 7);
    const whole = den * mult;
    const ans = num * mult;
    return {
      topic: '分数乘法约分',
      prompt: `${num}/${den} × ${whole} =`,
      answer: ans,
      tip: `先约分再乘：${whole} ÷ ${den} = ${mult}，再算 ${num} × ${mult} = ${ans}。`
    };
  }
  if (mode === 1) {
    const den = pick(rng, [3, 4, 5, 6, 8]);
    const num = pick(
      rng,
      Array.from({ length: den - 1 }, (_, i) => i + 1).filter((n) => n === 1 || n === 2 || n === 3 || n === 5)
    );
    const mult = randInt(rng, 2, 6);
    const dividend = num * mult;
    const ans = mult * den;
    return {
      topic: '分数除法心算',
      prompt: `${dividend} ÷ ${num}/${den} =`,
      answer: ans,
      tip: `除以一个分数等于乘它的倒数：${dividend} × ${den}/${num}，先约分 ${dividend} ÷ ${num} = ${mult}，再乘 ${den} 得 ${ans}。`
    };
  }
  const pair = pick(rng, [
    { expr: '5/8 × 4 =', ans: 2.5, tip: '4 与分母 8 约分得 5/2 = 2.5。' },
    { expr: '3/4 × 6 =', ans: 4.5, tip: '6 与分母 4 约分得 9/2 = 4.5。' },
    { expr: '7/10 × 5 =', ans: 3.5, tip: '5 与分母 10 约分得 7/2 = 3.5。' },
    { expr: '3/5 × 2 =', ans: 1.2, tip: '3 × 2 ÷ 5 = 6/5 = 1.2。' },
    { expr: '3/4 ÷ 0.5 =', ans: 1.5, tip: '除以 0.5 等于乘 2：3/4 × 2 = 3/2 = 1.5。' },
    { expr: '9/4 ÷ 3 =', ans: 0.75, tip: '分子 9 ÷ 3 = 3，得 3/4 = 0.75。' }
  ]);
  return {
    topic: '分数化简小数',
    prompt: pair.expr,
    answer: pair.ans,
    allowDecimal: true,
    tip: pair.tip
  };
}

function generateQuestionForGrade(
  grade: GradeLevel,
  semester: MentalMathSemester,
  rng: Rng,
  slot: number
): RawMentalQuestion {
  if (grade === 4) {
    return semester === 'upper'
      ? makeG4UpperQuestion(rng, slot)
      : makeG4LowerQuestion(rng, slot);
  }
  if (grade === 5) {
    return makeG5Question(rng, semester, slot);
  }
  return makeG6Question(rng, semester, slot);
}

/**
 * 按年级与上/下册生成 10 题/局的口算热身题，尽量确保同局内题干不重复。
 */
export function generateMentalMathRound(
  grade: GradeLevel,
  semester: MentalMathSemester,
  seed?: number
): MentalMathQuestion[] {
  const effectiveSeed =
    typeof seed === 'number' && Number.isFinite(seed)
      ? seed
      : Date.now() ^ Math.floor(Math.random() * 0x7fffffff);
  const rng = createSeededRng(effectiveSeed);
  const seenPrompts = new Set<string>();
  const questions: MentalMathQuestion[] = [];

  for (let i = 0; i < MENTAL_MATH_ROUND_SIZE; i += 1) {
    let raw = generateQuestionForGrade(grade, semester, rng, i);
    for (let attempt = 0; attempt < 16 && seenPrompts.has(raw.prompt); attempt += 1) {
      raw = generateQuestionForGrade(grade, semester, rng, i + attempt + 1);
    }
    seenPrompts.add(raw.prompt);
    const answerText = formatExactNumber(raw.answer);
    questions.push({
      id: `mm-g${grade}-${semester}-${i + 1}-${Math.abs(effectiveSeed) % 100000}`,
      index: i + 1,
      grade,
      semester,
      topic: raw.topic,
      prompt: raw.prompt,
      answer: Math.round(raw.answer * 10000) / 10000,
      answerText,
      tip: raw.tip,
      allowDecimal: Boolean(raw.allowDecimal) || !Number.isInteger(raw.answer),
      ...(raw.unit ? { unit: raw.unit } : {})
    });
  }

  return questions;
}

/**
 * 规范化口算数字输入：去首尾空格，支持全角数字/小数点。
 */
export function normalizeMentalMathInput(rawInput: string): string {
  return rawInput
    .trim()
    .replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/[。．]/g, '.')
    .replace(/[－—]/g, '-');
}

/**
 * 判题：支持首尾空格与等价小数（如 "2.50" === "2.5"、"4.0" === "4"），拒收非纯数字格式。
 */
export function checkMentalMathAnswer(
  question: Pick<MentalMathQuestion, 'answer' | 'answerText'>,
  rawInput: string
): MentalMathAnswerCheck {
  const normalizedInput = normalizeMentalMathInput(rawInput);
  if (!/^-?(?:\d+\.?\d*|\.\d+)$/.test(normalizedInput)) {
    return {
      ok: false,
      normalizedInput,
      expectedText: question.answerText
    };
  }
  const parsed = Number(normalizedInput);
  if (!Number.isFinite(parsed)) {
    return {
      ok: false,
      normalizedInput,
      expectedText: question.answerText
    };
  }
  const ok = Math.abs(parsed - question.answer) < 1e-6;
  return {
    ok,
    normalizedInput,
    expectedText: question.answerText
  };
}

/**
 * 汇总本局口算成绩：
 * - 正确率 >= 60% 记为通过并给 2 颗星，100% 满分给 3 颗星，否则 0 颗星。
 */
export function summarizeMentalMathRound(
  results: readonly MentalMathQuestionResult[],
  elapsedMs: number
): MentalMathRoundSummary {
  const total = results.length;
  let correct = 0;
  let streak = 0;
  let maxStreak = 0;
  const wrongQuestions: MentalMathQuestionResult[] = [];

  for (const item of results) {
    if (item.ok) {
      correct += 1;
      streak += 1;
      if (streak > maxStreak) maxStreak = streak;
    } else {
      streak = 0;
      wrongQuestions.push(item);
    }
  }

  const wrong = total - correct;
  const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;
  const passed = total > 0 && accuracy >= 60;
  const stars = !passed ? 0 : accuracy === 100 ? 3 : 2;
  const safeElapsed = Number.isFinite(elapsedMs) && elapsedMs >= 0 ? Math.round(elapsedMs) : 0;

  return {
    total,
    correct,
    wrong,
    accuracy,
    elapsedMs: safeElapsed,
    maxStreak,
    stars,
    passed,
    wrongQuestions
  };
}

function normalizeChildScope(childScope?: string): string {
  const cleaned = typeof childScope === 'string' ? childScope.trim().slice(0, 64) : '';
  return cleaned || 'local';
}

export function getMentalMathStorageKey(childScope?: string): string {
  return `${MENTAL_MATH_STORAGE_PREFIX}${normalizeChildScope(childScope)}`;
}

function resolveBrowserStorage(storage?: MinimalKeyValueStorage): MinimalKeyValueStorage | null {
  if (storage) return storage;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

export function createEmptyMentalMathRecord(now: Date = new Date()): MentalMathChildRecord {
  return {
    todayDate: getLocalDateKey(now),
    todayRounds: 0,
    totalRounds: 0,
    bestTimeMs: null,
    bestAccuracy: 0,
    bestStreak: 0,
    lastPlayedAt: 0
  };
}

/**
 * 读取指定孩子的口算本机记录（按 childScope 严格隔离，跨日自动归零今日次数）。
 */
export function loadMentalMathRecord(
  childScope?: string,
  now: Date = new Date(),
  storage?: MinimalKeyValueStorage
): MentalMathChildRecord {
  const todayKey = getLocalDateKey(now);
  const store = resolveBrowserStorage(storage);
  if (!store) return createEmptyMentalMathRecord(now);

  try {
    const raw = store.getItem(getMentalMathStorageKey(childScope));
    if (!raw) return createEmptyMentalMathRecord(now);
    const parsed = JSON.parse(raw) as Partial<MentalMathChildRecord> | null;
    if (!parsed || typeof parsed !== 'object') {
      return createEmptyMentalMathRecord(now);
    }
    const storedDate = typeof parsed.todayDate === 'string' ? parsed.todayDate : '';
    const todayRounds =
      storedDate === todayKey && Number.isFinite(Number(parsed.todayRounds))
        ? Math.max(0, Math.floor(Number(parsed.todayRounds)))
        : 0;
    const totalRounds = Number.isFinite(Number(parsed.totalRounds))
      ? Math.max(todayRounds, Math.floor(Number(parsed.totalRounds)))
      : todayRounds;
    const rawBestTime = Number(parsed.bestTimeMs);
    const bestTimeMs =
      parsed.bestTimeMs !== null && Number.isFinite(rawBestTime) && rawBestTime > 0
        ? Math.round(rawBestTime)
        : null;
    const bestAccuracy = Number.isFinite(Number(parsed.bestAccuracy))
      ? Math.min(100, Math.max(0, Math.round(Number(parsed.bestAccuracy))))
      : 0;
    const bestStreak = Number.isFinite(Number(parsed.bestStreak))
      ? Math.max(0, Math.floor(Number(parsed.bestStreak)))
      : 0;
    const lastPlayedAt = Number.isFinite(Number(parsed.lastPlayedAt))
      ? Math.max(0, Math.trunc(Number(parsed.lastPlayedAt)))
      : 0;

    return {
      todayDate: todayKey,
      todayRounds,
      totalRounds,
      bestTimeMs,
      bestAccuracy,
      bestStreak,
      lastPlayedAt
    };
  } catch {
    return createEmptyMentalMathRecord(now);
  }
}

/**
 * 写入指定孩子一局口算热身成绩并返回最新汇总记录。
 */
export function saveMentalMathRoundRecord(
  childScope: string | undefined,
  summary: MentalMathRoundSummary,
  now: Date = new Date(),
  storage?: MinimalKeyValueStorage
): MentalMathChildRecord {
  const prev = loadMentalMathRecord(childScope, now, storage);
  const nextBestTime =
    summary.passed && summary.elapsedMs > 0
      ? prev.bestTimeMs === null
        ? summary.elapsedMs
        : Math.min(prev.bestTimeMs, summary.elapsedMs)
      : prev.bestTimeMs;

  const next: MentalMathChildRecord = {
    todayDate: getLocalDateKey(now),
    todayRounds: prev.todayRounds + 1,
    totalRounds: prev.totalRounds + 1,
    bestTimeMs: nextBestTime,
    bestAccuracy: Math.max(prev.bestAccuracy, summary.accuracy),
    bestStreak: Math.max(prev.bestStreak, summary.maxStreak),
    lastPlayedAt: now.getTime()
  };

  const store = resolveBrowserStorage(storage);
  if (store) {
    try {
      store.setItem(getMentalMathStorageKey(childScope), JSON.stringify(next));
    } catch {
      // 忽略隐私模式或配额限制
    }
  }
  return next;
}

export function formatMentalMathDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
