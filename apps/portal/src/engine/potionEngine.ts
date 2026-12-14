import type { PotionToken, SplitOption } from '../types/game';

const EPSILON = 1e-6;

function roundNice(n: number): number {
  return Math.round(n * 10000) / 10000;
}

export function checkFriendlyPair(
  a: PotionToken,
  b: PotionToken,
  targetValue: number,
  operation: 'add' | 'multiply'
): { matched: boolean; result: number; message: string } {
  const result =
    operation === 'add' ? roundNice(a.value + b.value) : roundNice(a.value * b.value);
  const matched = Math.abs(result - targetValue) < EPSILON;

  const opSymbol = operation === 'add' ? '+' : '×';

  if (matched) {
    return {
      matched: true,
      result,
      message: `好朋友配对成功！${a.label} ${opSymbol} ${b.label} = ${targetValue}，融合成金色魔药啦！`
    };
  }

  return {
    matched: false,
    result,
    message: `${a.label} ${opSymbol} ${b.label} = ${result}，离目标 ${targetValue} 还差一点点，换一瓶搭档试试看！`
  };
}

export function evaluateSplitChoice(
  options: SplitOption[],
  optionId: string
): { found: boolean; isBest: boolean; feedback: string; option?: SplitOption } {
  const option = options.find((item) => item.id === optionId);
  if (!option) {
    return {
      found: false,
      isBest: false,
      feedback: '请选择一种拆拼思路试试看。'
    };
  }

  return {
    found: true,
    isBest: option.isBest,
    feedback: option.feedback,
    option
  };
}

export function evaluatePotionNumericAnswer(
  rawInput: string,
  correctAnswer: number
): { isCorrect: boolean; parsedValue: number | null; feedback: string } {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      isCorrect: false,
      parsedValue: null,
      feedback: '先用下方数字键盘输入你算出的得数，再点「提交答案」吧！'
    };
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) {
    return {
      isCorrect: false,
      parsedValue: null,
      feedback: '请输入有效的数字（整数或小数）哦！'
    };
  }
  if (Math.abs(parsed - correctAnswer) < EPSILON) {
    return {
      isCorrect: true,
      parsedValue: parsed,
      feedback: `算得太稳啦！最终结果正好是 ${correctAnswer}！`
    };
  }
  return {
    isCorrect: false,
    parsedValue: parsed,
    feedback:
      parsed > correctAnswer
        ? `你算的 ${trimmed} 稍微偏大了一点点，顺着上面的拆拼积木再心算一遍试试！`
        : `你算的 ${trimmed} 稍微偏小了一点点，顺着上面的拆拼积木再检查一下进位或小数点吧！`
  };
}

export function evaluateFractionSum(
  selectedSlices: PotionToken[],
  targetTotal: number
): {
  sum: number;
  percent: number;
  isMatched: boolean;
  status: 'matched' | 'under' | 'over';
  message: string;
} {
  const sum = roundNice(selectedSlices.reduce((acc, slice) => acc + slice.value, 0));
  const percent = Math.round((sum / targetTotal) * 100);
  const diff = roundNice(sum - targetTotal);

  if (Math.abs(diff) < EPSILON) {
    return {
      sum,
      percent: 100,
      isMatched: true,
      status: 'matched',
      message: '严丝合缝！刚好拼成一整块完美的魔法蛋糕！'
    };
  }

  if (diff < 0) {
    return {
      sum,
      percent,
      isMatched: false,
      status: 'under',
      message: `现在拼好了 ${percent}% ，还差一小块就能拼满啦！`
    };
  }

  return {
    sum,
    percent,
    isMatched: false,
    status: 'over',
    message: `哇，蛋糕堆到 ${percent}% 溢出来啦！点一下盘子里的切片拿走一块试试？`
  };
}
