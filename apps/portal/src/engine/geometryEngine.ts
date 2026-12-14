export interface AngleCombineResult {
  resultAngle: number;
  isMatched: boolean;
  feedback: string;
}

export function evaluateAngleCombine(
  firstAngle: number,
  secondAngle: number,
  op: 'add' | 'subtract',
  targetAngle: number
): AngleCombineResult {
  const resultAngle =
    op === 'add' ? firstAngle + secondAngle : Math.abs(firstAngle - secondAngle);

  if (resultAngle === targetAngle) {
    const expr =
      op === 'add'
        ? `${firstAngle}° + ${secondAngle}° = ${resultAngle}°`
        : `${Math.max(firstAngle, secondAngle)}° - ${Math.min(firstAngle, secondAngle)}° = ${resultAngle}°`;
    return {
      resultAngle,
      isMatched: true,
      feedback: `太棒啦！${expr}，正好拼出目标魔法角 ${targetAngle}°！`
    };
  }

  const hint =
    resultAngle < targetAngle
      ? `现在是 ${resultAngle}°，比目标 ${targetAngle}° 小了一点点，试试换一块大一点的三角板或用「合起来 +」吧！`
      : `现在是 ${resultAngle}°，比目标 ${targetAngle}° 大了一点点，试试换小一点的角或用「重叠相减 -」吧！`;

  return {
    resultAngle,
    isMatched: false,
    feedback: hint
  };
}

export interface GridTarget {
  targetArea?: number;
  targetPerimeter?: number;
  requireConnected?: boolean;
}

export interface GridShapeResult {
  area: number;
  perimeter: number;
  isConnected: boolean;
  isMatched: boolean;
  feedback: string;
}

function parseCellKey(key: string): [number, number] | null {
  const parts = key.split(',');
  if (parts.length !== 2) return null;
  const x = Number(parts[0]);
  const y = Number(parts[1]);
  if (!Number.isInteger(x) || !Number.isInteger(y)) return null;
  return [x, y];
}

export function evaluateGridShape(
  selectedKeys: string[],
  target: GridTarget
): GridShapeResult {
  const unique = Array.from(new Set(selectedKeys));
  const cellSet = new Set(unique);
  const coords = unique
    .map((k) => parseCellKey(k))
    .filter((pair): pair is [number, number] => pair !== null);

  const area = coords.length;
  if (area === 0) {
    return {
      area: 0,
      perimeter: 0,
      isConnected: true,
      isMatched: false,
      feedback: '轻轻点选方格铺上小草坪，看看面积和周长怎么跟着变！'
    };
  }

  const dirs: ReadonlyArray<[number, number]> = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1]
  ];

  let perimeter = 0;
  for (const [x, y] of coords) {
    for (const [dx, dy] of dirs) {
      if (!cellSet.has(`${x + dx},${y + dy}`)) {
        perimeter += 1;
      }
    }
  }

  // BFS connectivity check
  const visited = new Set<string>([`${coords[0]![0]},${coords[0]![1]}`]);
  const queue: Array<[number, number]> = [coords[0]!];
  while (queue.length > 0) {
    const [cx, cy] = queue.shift()!;
    for (const [dx, dy] of dirs) {
      const nk = `${cx + dx},${cy + dy}`;
      if (cellSet.has(nk) && !visited.has(nk)) {
        visited.add(nk);
        queue.push([cx + dx, cy + dy]);
      }
    }
  }

  const isConnected = visited.size === coords.length;

  const areaOk = target.targetArea === undefined || area === target.targetArea;
  const periOk = target.targetPerimeter === undefined || perimeter === target.targetPerimeter;
  const connOk = !target.requireConnected || isConnected;

  if (areaOk && periOk && connOk) {
    return {
      area,
      perimeter,
      isConnected,
      isMatched: true,
      feedback: `完美拼成！面积是 ${area} 格、围栏周长是 ${perimeter} 格，几何直觉超棒！`
    };
  }

  if (!connOk) {
    return {
      area,
      perimeter,
      isConnected,
      isMatched: false,
      feedback: '现在草坪分成好几块啦，试着把小方块边挨着边连成一整片吧！'
    };
  }

  if (!areaOk && target.targetArea !== undefined) {
    const diff = target.targetArea - area;
    return {
      area,
      perimeter,
      isConnected,
      isMatched: false,
      feedback:
        diff > 0
          ? `现在铺了 ${area} 格，再多点 ${diff} 格就能达到目标面积 ${target.targetArea} 格啦！`
          : `现在铺了 ${area} 格，多出了 ${Math.abs(diff)} 格，再点一下已铺的格子可以收起哦！`
    };
  }

  if (!periOk && target.targetPerimeter !== undefined) {
    return {
      area,
      perimeter,
      isConnected,
      isMatched: false,
      feedback:
        perimeter > target.targetPerimeter
          ? `面积已经对了（${area} 格）！不过围栏周长现在是 ${perimeter} 格，把方块拼得更紧凑抱团，周长就能缩小到 ${target.targetPerimeter} 格！`
          : `面积已经对了（${area} 格）！把方块拉长或错开一点，周长就能变长到 ${target.targetPerimeter} 格！`
    };
  }

  return {
    area,
    perimeter,
    isConnected,
    isMatched: false,
    feedback: '继续调整方格试试看！'
  };
}

export interface DissectAnswerResult {
  isCorrect: boolean;
  feedback: string;
}

export function evaluateDissectAnswer(
  chosen: number | string,
  correct: number | string
): DissectAnswerResult {
  if (chosen === correct) {
    return {
      isCorrect: true,
      feedback: '太聪明啦！通过割补变身，一眼就看穿了图形的秘密！'
    };
  }
  return {
    isCorrect: false,
    feedback: '离答案很近啦！先点上面的魔法割补按钮，观察变身后的长方形或规则图形再算一次吧～'
  };
}

export function evaluateDissectNumericInput(
  rawInput: string,
  correctAnswer: number
): { isCorrect: boolean; parsedValue: number | null; feedback: string } {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      isCorrect: false,
      parsedValue: null,
      feedback: '先用数字键盘输入你算出的结果，再点「提交答案」吧！'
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
  if (Math.abs(parsed - correctAnswer) < 1e-6) {
    return {
      isCorrect: true,
      parsedValue: parsed,
      feedback: '太聪明啦！通过割补变身，你自己独立算出了准确答案！'
    };
  }
  return {
    isCorrect: false,
    parsedValue: parsed,
    feedback:
      parsed > correctAnswer
        ? `输入的 ${trimmed} 稍微偏大了一些，看看是不是忘了除以 2，或者多算了一块面积？`
        : `输入的 ${trimmed} 稍微偏小了一些，再对照图形的边长和高重新算一遍试试看！`
  };
}
