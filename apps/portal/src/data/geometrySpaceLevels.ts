export type GeometrySpaceCategory =
  | 'angle'
  | 'trapezoid'
  | 'views'
  | 'triangle-move'
  | 'cube-net';

export interface GeometrySpaceCategoryMeta {
  id: GeometrySpaceCategory;
  label: string;
  shortLabel: string;
  description: string;
  isBridgeGrade5?: boolean;
}

export interface CubeCoord {
  /** 从左到右列坐标 0..2 */
  col: number;
  /** 从后到前深度坐标 0..2（0 在后，数值越大越靠前） */
  depth: number;
  /** 从下到上层坐标 0..2（0 为底层） */
  layer: number;
}

export type ViewDirection = 'front' | 'top' | 'left';

export interface GeometryStep1Option {
  id: 'a' | 'b' | 'c';
  label: string;
  isCorrect: boolean;
  feedback: string;
  /** 观察三视图关卡附带的迷你 2D 网格图（1=有方格，0=空白） */
  gridPreview?: number[][];
}

export interface NetCell {
  faceId: number;
  col: number;
  row: number;
  tone: 'mint' | 'sky' | 'amber' | 'violet' | 'coral' | 'teal';
}

export type GeometryVisualSpec =
  | {
      kind: 'protractor';
      /** 开口方向：right 表示 0° 在右侧（看内圈）；left 表示 0° 在左侧（看外圈） */
      openDirection: 'right' | 'left';
      angleDeg: number;
      /** 是否叠加一副三角板拼角展示 */
      setSquares?: [number, number];
    }
  | {
      kind: 'cubes';
      cubes: CubeCoord[];
      focusDirection: ViewDirection | 'compare';
      /** 需要高亮说明的默认初始视线 */
      initialDirection: ViewDirection;
    }
  | {
      kind: 'triangle-angle';
      variant: 'right' | 'isosceles';
      /** 已知角（顶点标注） */
      knownAngles: number[];
      targetAngle: number;
      unknownLabel: string;
    }
  | {
      kind: 'grid-translation';
      cols: number;
      rows: number;
      /** 多边形原图顶点（方格交叉点坐标） */
      sourcePoints: Array<[number, number]>;
      shiftX: number;
      /** 用于高亮演示的对应顶点索引 */
      anchorPointIndex: number;
    }
  | {
      kind: 'cube-net';
      patternLabel: '1-4-1' | '2-3-1' | '2-2-2' | '3-3';
      cells: NetCell[];
      targetFaceId: number;
      oppositeFaceId: number;
      /** 折叠口诀高亮路径上的面编号（不直接高亮答案文字，仅示路线类型） */
      ruleKind: 'skip-one' | 'z-ends';
      hintGuideFaces: number[];
    }
  | {
      kind: 'trapezoid-parts';
      variant: 'isosceles-perimeter' | 'wire-find-leg';
      topBase: number;
      bottomBase: number;
      leg: number;
      perimeter?: number;
    }
  | {
      kind: 'trapezoid-height';
      gridCols: number;
      gridRows: number;
      unitPerCell: number;
      heightCells: number;
      slantLength: number;
      topCells: number;
      bottomCells: number;
    }
  | {
      kind: 'trapezoid-cut';
      topBase: number;
      bottomBase: number;
      leftLeg: number;
      rightLeg: number;
    }
  | {
      kind: 'trapezoid-merge';
      topBase: number;
      bottomBase: number;
      leg: number;
    };

export interface GeometrySpaceLevel {
  id: string;
  category: GeometrySpaceCategory;
  categoryLabel: string;
  unitLabel: string;
  isBridgeGrade5: boolean;
  title: string;
  cardPreview: string;
  story: string;
  visual: GeometryVisualSpec;
  assistBtnLabel: string;
  assistActiveLabel: string;
  step1Prompt: string;
  step1Options: [GeometryStep1Option, GeometryStep1Option, GeometryStep1Option];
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

export interface GeometryAnswerCheck {
  ok: boolean;
  empty?: boolean;
  invalid?: boolean;
  userValue: number | null;
  feedback: string;
}

export const GEOMETRY_SPACE_CATEGORIES: readonly GeometrySpaceCategoryMeta[] = [
  {
    id: 'angle',
    label: '四上·量角器与角',
    shortLabel: '量角器与角',
    description: '高清半圆量角器读内外圈刻度，掌握锐角/直角/钝角与三角板拼角'
  },
  {
    id: 'trapezoid',
    label: '四上·梯形专项',
    shortLabel: '梯形专项',
    description: '认识梯形上下底与腰、找垂线高排雷斜腰、一刀剪拼与等腰梯形周长'
  },
  {
    id: 'views',
    label: '四下·观察三视图',
    shortLabel: '观察三视图',
    description: '切换前面/上面/左面视线观察 3D 小正方体，建立空间投影直觉'
  },
  {
    id: 'triangle-move',
    label: '四下·三角形与平移',
    shortLabel: '三角形与平移',
    description: '巧算直角/等腰三角形内角，专治平移数格「数成空隙格」经典坑'
  },
  {
    id: 'cube-net',
    label: '升五·正方体展开图',
    shortLabel: '正方体展开图',
    description: '1-4-1 / 2-3-1 / 2-2-2 / 3-3 经典展开图，「隔一相对 / Z 字两端」找对面',
    isBridgeGrade5: true
  }
] as const;

/**
 * 精确数学函数：根据三维小正方体坐标计算前面/上面/左面的 2D 投影网格（行优先，上→下，左→右）
 */
export function computeCubeProjection(
  cubes: readonly CubeCoord[],
  direction: ViewDirection
): number[][] {
  if (cubes.length === 0) return [];
  const maxCol = Math.max(...cubes.map((c) => c.col));
  const maxDepth = Math.max(...cubes.map((c) => c.depth));
  const maxLayer = Math.max(...cubes.map((c) => c.layer));

  if (direction === 'front') {
    const rows = maxLayer + 1;
    const cols = maxCol + 1;
    const grid = Array.from({ length: rows }, () => Array<number>(cols).fill(0));
    for (const c of cubes) {
      grid[maxLayer - c.layer]![c.col] = 1;
    }
    return grid;
  }

  if (direction === 'top') {
    const rows = maxDepth + 1;
    const cols = maxCol + 1;
    const grid = Array.from({ length: rows }, () => Array<number>(cols).fill(0));
    for (const c of cubes) {
      grid[c.depth]![c.col] = 1;
    }
    return grid;
  }

  // left：从左向右看，横向自左向右对应后→前（depth = 0..maxDepth），纵向高→低
  const rows = maxLayer + 1;
  const cols = maxDepth + 1;
  const grid = Array.from({ length: rows }, () => Array<number>(cols).fill(0));
  for (const c of cubes) {
    grid[maxLayer - c.layer]![c.depth] = 1;
  }
  return grid;
}

type Vec3 = readonly [number, number, number];

function cross3(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0]
  ];
}

function neg3(v: Vec3): Vec3 {
  return [-v[0], -v[1], -v[2]];
}

/**
 * 3D 折叠引擎：把 2D 平面 6 格展开图真正沿折痕旋转 90° 折成三维正方体，
 * 返回是否合法封闭正方体及每个面的精确相对面映射表（供单测与数据验证使用）。
 */
export function foldCubeNetAndFindOpposites(
  cells: readonly NetCell[]
): { valid: boolean; opposites: Record<number, number> } {
  if (cells.length !== 6) return { valid: false, opposites: {} };

  const coordMap = new Map<string, NetCell>();
  for (const cell of cells) {
    const key = `${cell.col},${cell.row}`;
    if (coordMap.has(key)) return { valid: false, opposites: {} };
    coordMap.set(key, cell);
  }

  // 每个面的局部坐标系：n=外法向, u=格子向右方向, v=格子向下方向
  interface FaceFrame {
    n: Vec3;
    u: Vec3;
    v: Vec3;
  }

  const visited = new Map<number, FaceFrame>();
  const start = cells[0]!;
  visited.set(start.faceId, {
    n: [0, 0, -1],
    u: [1, 0, 0],
    v: [0, 1, 0]
  });

  const queue: NetCell[] = [start];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    const frame = visited.get(cur.faceId)!;
    const neighbors: Array<{ dc: number; dr: number; nextFrame: FaceFrame }> = [
      // 向右跨过折痕（朝 +u 走，新面向上翻折 90°）：n' = u, u' = -n, v' = v
      { dc: 1, dr: 0, nextFrame: { n: frame.u, u: neg3(frame.n), v: frame.v } },
      // 向左跨过折痕：n' = -u, u' = n, v' = v
      { dc: -1, dr: 0, nextFrame: { n: neg3(frame.u), u: frame.n, v: frame.v } },
      // 向下跨过折痕（朝 +v 走）：n' = v, u' = u, v' = -n
      { dc: 0, dr: 1, nextFrame: { n: frame.v, u: frame.u, v: neg3(frame.n) } },
      // 向上跨过折痕：n' = -v, u' = u, v' = n
      { dc: 0, dr: -1, nextFrame: { n: neg3(frame.v), u: frame.u, v: frame.n } }
    ];

    for (const nb of neighbors) {
      const target = coordMap.get(`${cur.col + nb.dc},${cur.row + nb.dr}`);
      if (!target) continue;
      if (!visited.has(target.faceId)) {
        // 保持右手系一致性校验
        const checkCross = cross3(nb.nextFrame.u, nb.nextFrame.v);
        const aligned =
          checkCross[0] === -nb.nextFrame.n[0] &&
          checkCross[1] === -nb.nextFrame.n[1] &&
          checkCross[2] === -nb.nextFrame.n[2];
        if (!aligned) return { valid: false, opposites: {} };
        visited.set(target.faceId, nb.nextFrame);
        queue.push(target);
      }
    }
  }

  if (visited.size !== 6) return { valid: false, opposites: {} };

  const normalToFace = new Map<string, number>();
  for (const [faceId, frame] of visited.entries()) {
    const nKey = frame.n.join(',');
    if (normalToFace.has(nKey)) {
      return { valid: false, opposites: {} };
    }
    normalToFace.set(nKey, faceId);
  }

  const opposites: Record<number, number> = {};
  for (const [faceId, frame] of visited.entries()) {
    const oppKey = neg3(frame.n).join(',');
    const oppFace = normalToFace.get(oppKey);
    if (oppFace === undefined) return { valid: false, opposites: {} };
    opposites[faceId] = oppFace;
  }

  return { valid: true, opposites };
}

export const GEOMETRY_SPACE_LEVELS: readonly GeometrySpaceLevel[] = [
  // ==================== 1. 四上 · 量角器交互量角与角的分类（4 关） ====================
  {
    id: 'gsp-ang-1',
    category: 'angle',
    categoryLabel: '四上·量角器与角',
    unitLabel: '四上·角的度量·内圈读锐角',
    isBridgeGrade5: false,
    title: '开口向右量锐角',
    cardPreview: '半圆量角器 · 找对 0° 起始圈',
    story:
      '小羊驼把量角器的中心对准角的顶点，让角的一条边和右边 0° 刻度线重合。观察角的开口方向，先判断看哪一圈、是什么角，再读出准确度数！',
    visual: { kind: 'protractor', openDirection: 'right', angleDeg: 50 },
    assistBtnLabel: '🔦 高亮 0° 起始边方向',
    assistActiveLabel: '✓ 0° 起始边在右边，顺着内圈刻度往上看',
    step1Prompt: '第 1 步：角的 0° 起始边在右边，应该看哪一圈刻度？这是什么角？',
    step1Options: [
      {
        id: 'a',
        label: '看内圈刻度 · 锐角',
        isCorrect: true,
        feedback: '判断精准！右边 0° 在内圈，而且张开不到 90° 是锐角。顺着内圈读出另一条边指着的刻度吧！'
      },
      {
        id: 'b',
        label: '看外圈刻度 · 钝角',
        isCorrect: false,
        feedback: '看看角的张口大小哦：它明显比 90° 直角小，不是钝角，右边 0° 在内圈！'
      },
      {
        id: 'c',
        label: '看外圈刻度 · 直角',
        isCorrect: false,
        feedback: '直角应该刚好竖直指向 90° 刻度线，这个角还要小一些。'
      }
    ],
    step2Label: '第 2 步：这个角的度数是',
    step2Unit: '°',
    step2Placeholder: '输入准确度数',
    answerValue: 50,
    answerText: '50',
    verifiedFormula: '内圈 0° → 50°（锐角）',
    stars: 2,
    step1ErrorTag: '量角器内外圈选择混淆',
    step2ErrorTag: '量角器内圈读数错误',
    hint: '从右侧内圈的零刻度开始向上一格一格数，每大格十度，看看停在哪一条整十度线上。',
    breakdownSteps: [
      '量角口诀「点对点，线对边，0 在哪边看哪圈」：右边 0° 在内圈。',
      '沿内圈刻度向上读到 50°，它小于 90°，是一个锐角。'
    ]
  },
  {
    id: 'gsp-ang-2',
    category: 'angle',
    categoryLabel: '四上·量角器与角',
    unitLabel: '四上·角的度量·外圈读钝角',
    isBridgeGrade5: false,
    title: '开口向左量钝角',
    cardPreview: '半圆量角器 · 外圈读数防反读',
    story:
      '这次角的开口转向左边，一条边和左侧 0° 刻度线重合，另一条边越过了中间的 90° 线！千万别读成内圈的锐角哦。',
    visual: { kind: 'protractor', openDirection: 'left', angleDeg: 120 },
    assistBtnLabel: '🔦 高亮 0° 起始边方向',
    assistActiveLabel: '✓ 0° 起始边在左边，顺着外圈刻度往右看',
    step1Prompt: '第 1 步：角的 0° 起始边在左边，应该看哪一圈刻度？这是什么角？',
    step1Options: [
      {
        id: 'a',
        label: '看内圈刻度 · 锐角',
        isCorrect: false,
        feedback: '这个角已经张开得比 90° 直角更大了，不可能是锐角，左边 0° 在外圈哦！'
      },
      {
        id: 'b',
        label: '看外圈刻度 · 钝角',
        isCorrect: true,
        feedback: '眼光真毒！左边 0° 在外圈，张开角度大于 90° 且小于 180° 是钝角，顺着外圈读数吧！'
      },
      {
        id: 'c',
        label: '看内圈刻度 · 平角',
        isCorrect: false,
        feedback: '平角的两条边会拉成一条笔直的直线（180°），这个角还没拉平。'
      }
    ],
    step2Label: '第 2 步：这个钝角的度数是',
    step2Unit: '°',
    step2Placeholder: '输入准确度数',
    answerValue: 120,
    answerText: '120',
    verifiedFormula: '外圈 0° → 120°（钝角）',
    stars: 3,
    step1ErrorTag: '开口向左量角误看内圈',
    step2ErrorTag: '钝角外圈刻度反读成补角',
    hint: '从左侧外圈零刻度出发，越过九十度线继续向右数三大格，注意读外圈偏大的那个数。',
    breakdownSteps: [
      '角的一边压在左边 0° 刻度线上，所以必须读外圈刻度。',
      '从左向右数过 90° 再多 30°，读出外圈刻度 120°（大于 90° 小于 180°，是钝角）。'
    ]
  },
  {
    id: 'gsp-ang-3',
    category: 'angle',
    categoryLabel: '四上·量角器与角',
    unitLabel: '四上·角的度量·一副三角板拼角',
    isBridgeGrade5: false,
    title: '一副三角板巧拼锐角',
    cardPreview: '45° 与 30° 贴边拼合',
    story:
      '小羊驼拿出一副三角板，把等腰直角三角板的 45° 角和另一块三角板的 30° 角顶点对齐、紧挨着拼在量角器上。先判断拼出的角类型，再算出总度数！',
    visual: {
      kind: 'protractor',
      openDirection: 'right',
      angleDeg: 75,
      setSquares: [45, 30]
    },
    assistBtnLabel: '🔦 显示两块三角板分界线',
    assistActiveLabel: '✓ 蓝角 45° 紧接绿角 30°，拼在一起合算总度数',
    step1Prompt: '第 1 步：把 45° 角和 30° 角紧挨着拼在一起，拼成的组合角是？',
    step1Options: [
      {
        id: 'a',
        label: '钝角（45° + 60°）',
        isCorrect: false,
        feedback: '看清楚绿三角板用的是尖一点的 30° 角，不是 60° 角哦。'
      },
      {
        id: 'b',
        label: '平角（90° + 90°）',
        isCorrect: false,
        feedback: '两块拼起来还没超过 90° 竖直线，远不到 180° 平角哦。'
      },
      {
        id: 'c',
        label: '锐角（45° + 30°）',
        isCorrect: true,
        feedback: '太对了！两个角合起来还小于 90°，依然是一个锐角。算一算它的准确度数吧！'
      }
    ],
    step2Label: '第 2 步：45° + 30° 拼出的角是',
    step2Unit: '°',
    step2Placeholder: '输入拼角总度数',
    answerValue: 75,
    answerText: '75',
    verifiedFormula: '45° + 30° = 75°（锐角）',
    stars: 3,
    step1ErrorTag: '三角板常用角度识别混淆',
    step2ErrorTag: '三角板拼角加法失误',
    hint: '把蓝色三角板的四十五度加上绿色三角板的三十度，对照内圈刻度线验证一下。',
    breakdownSteps: [
      '一副三角板包含 90°、45°、45° 和 90°、60°、30° 两块。',
      '紧挨拼合用加法：45° + 30° = 75°，在量角器内圈正好指向 70° 和 80° 正中间。'
    ]
  },
  {
    id: 'gsp-ang-4',
    category: 'angle',
    categoryLabel: '四上·量角器与角',
    unitLabel: '四上·角的度量·一副三角板拼钝角',
    isBridgeGrade5: false,
    title: '一副三角板巧拼钝角',
    cardPreview: '90° 直角 + 45° 锐角拼合',
    story:
      '把一块三角板的 90° 直角和等腰直角三角板的 45° 角顶点重合拼在一起，放在量角器上张开成了一个大大的角！它是什么角，一共有多少度？',
    visual: {
      kind: 'protractor',
      openDirection: 'right',
      angleDeg: 135,
      setSquares: [90, 45]
    },
    assistBtnLabel: '🔦 显示两块三角板分界线',
    assistActiveLabel: '✓ 先从 0° 到 90°（直角），再继续张开 45°',
    step1Prompt: '第 1 步：把 90° 角和 45° 角拼在一起，这个大角属于哪一类？',
    step1Options: [
      {
        id: 'a',
        label: '钝角（90° + 45°）',
        isCorrect: true,
        feedback: '判断真快！比 90° 大又比 180° 小就是钝角。快算出 90° + 45° 的准确度数吧！'
      },
      {
        id: 'b',
        label: '锐角（90° - 45°）',
        isCorrect: false,
        feedback: '两块三角板是拼在一起变大了，不是重叠剪掉，要用加法哦。'
      },
      {
        id: 'c',
        label: '平角（90° + 90°）',
        isCorrect: false,
        feedback: '第二块拼上去的是 45° 角而不是 90° 角，合起来还不到一条直线哦。'
      }
    ],
    step2Label: '第 2 步：90° + 45° 拼出的钝角是',
    step2Unit: '°',
    step2Placeholder: '输入拼角总度数',
    answerValue: 135,
    answerText: '135',
    verifiedFormula: '90° + 45° = 135°（钝角）',
    stars: 3,
    step1ErrorTag: '三角板拼钝角误判类型',
    step2ErrorTag: '90°加45°计算失误',
    hint: '九十度加上四十五度，观察量角器内圈指针正好落在哪两个整十度正中间。',
    breakdownSteps: [
      '直角 90° 再向外张开 45°，超过了 90° 但小于 180°，是钝角。',
      '90° + 45° = 135°，内圈刻度线刚好指在 130° 与 140° 正中。'
    ]
  },

  // ==================== 2. 四上 · 梯形专项（5 关，人教版四上 U5） ====================
  {
    id: 'gsp-trap-1',
    category: 'trapezoid',
    categoryLabel: '四上·梯形专项',
    unitLabel: '四上·平行四边形和梯形·认识等腰梯形',
    isBridgeGrade5: false,
    title: '认清梯形大家庭：等腰梯形算周长',
    cardPreview: '上底 6 cm · 下底 10 cm · 左腰 5 cm',
    story:
      '小羊驼在手工课上拼出了一个「等腰梯形」风筝框架：上底长 6 厘米，下底长 10 厘米，左边一条腰长 5 厘米。先辨清梯形的核心特征，再算出这个风筝框架的周长吧！',
    visual: {
      kind: 'trapezoid-parts',
      variant: 'isosceles-perimeter',
      topBase: 6,
      bottomBase: 10,
      leg: 5
    },
    assistBtnLabel: '📐 标出平行底边与等腰记号',
    assistActiveLabel: '✓ 已点亮：上下底唯一平行 · 左右两腰等长（各 5 cm）',
    step1Prompt: '第 1 步：观察画板中的等腰梯形，下面哪句话是完全正确的？',
    step1Options: [
      {
        id: 'a',
        label: '梯形只有一组对边平行；等腰梯形的两条腰长度相等',
        isCorrect: true,
        feedback: '概念超扎实！平行的那组对边叫上底和下底，不平行的两条边叫腰，等腰梯形两腰一样长。现在把四条边合起来算周长吧！'
      },
      {
        id: 'b',
        label: '梯形的两组对边都互相平行，四条边一定一样长',
        isCorrect: false,
        feedback: '两组对边都平行的是平行四边形哦！梯形最特别的地方就是「只有一组」对边互相平行。'
      },
      {
        id: 'c',
        label: '梯形的上底和下底一样长，算周长只加一条腰就够了',
        isCorrect: false,
        feedback: '梯形的上底和下底通常一短一长，而且四边形周长要把围成一圈的四条边全部加起来哦！'
      }
    ],
    step2Label: '第 2 步：这个等腰梯形风筝框架的周长是',
    step2Unit: '厘米',
    step2Placeholder: '输入周长',
    answerValue: 26,
    answerText: '26',
    verifiedFormula: '周长 = 上底 6 + 下底 10 + 左腰 5 + 右腰 5 = 26 厘米',
    stars: 2,
    step1ErrorTag: '混淆梯形与平行四边形对边平行特征',
    step2ErrorTag: '等腰梯形求周长漏加另一条腰',
    hint: '周长是围成图形最外面一圈的四条边总长：把上底、下底和左右两条相等的腰全部相加。',
    breakdownSteps: [
      '只有一组对边平行的四边形叫梯形；两腰相等的梯形叫等腰梯形，所以右腰也是 5 厘米。',
      '四条边相加求周长：6 + 10 + 5 + 5 = 26（厘米）。'
    ]
  },
  {
    id: 'gsp-trap-2',
    category: 'trapezoid',
    categoryLabel: '四上·梯形专项',
    unitLabel: '四上·平行四边形和梯形·认识与找梯形的高',
    isBridgeGrade5: false,
    title: '火眼金睛找「梯形的高」',
    cardPreview: '①②③ 三条线段谁才是高？每格 2 cm',
    story:
      '方格纸上画着一个梯形（每 1 小格代表 2 厘米），左边的斜腰标着 8 厘米。画板里出现了 ①、②、③ 三条线段，请先找出哪条才是梯形真正的「高」，再数出高的长度！',
    visual: {
      kind: 'trapezoid-height',
      gridCols: 10,
      gridRows: 5,
      unitPerCell: 2,
      heightCells: 3,
      slantLength: 8,
      topCells: 4,
      bottomCells: 8
    },
    assistBtnLabel: '📏 点亮垂足 ∟ 与多条等长的高',
    assistActiveLabel: '✓ 垂足已点亮：从上底到下底的垂线段才是高，且梯形有无数条高',
    step1Prompt: '第 1 步：观察画板中的 ①、②、③ 三条线段，哪一条才是梯形的高？',
    step1Options: [
      {
        id: 'a',
        label: '线段 ①（沿着左边斜腰量出的 8 厘米就是高）',
        isCorrect: false,
        feedback: '斜腰和下底并不是垂直的（没有 90° 直角）！只有垂直于上下底的线段才能叫梯形的高哦。'
      },
      {
        id: 'b',
        label: '线段 ②（从上底垂直画到下底，且梯形有无数条等长的高）',
        isCorrect: true,
        feedback: '火眼金睛！两条平行底边之间处处垂直距离相等，所以梯形有无数条高。现在数一数线段 ② 跨了几个方格，算出高的长度吧！'
      },
      {
        id: 'c',
        label: '线段 ③（只要从上底连到腰上，歪着画也算高）',
        isCorrect: false,
        feedback: '梯形的高必须画在互相平行的「上底和下底」之间，而且一定要互相垂直才行哦！'
      }
    ],
    step2Label: '第 2 步：每 1 小格代表 2 厘米，这个梯形的高是',
    step2Unit: '厘米',
    step2Placeholder: '输入高的长度',
    answerValue: 6,
    answerText: '6',
    verifiedFormula: '垂直高跨 3 格 × 每格 2 厘米 = 6 厘米',
    stars: 3,
    step1ErrorTag: '误将梯形斜腰或非垂线段当成高',
    step2ErrorTag: '方格数高漏乘每格长度或误填斜腰长',
    hint: '沿着垂直虚线 ② 从上底数到下底一共跨了几个方格，再用格数乘每格代表的长度。',
    breakdownSteps: [
      '梯形的高是从上底任意一点向下底画的垂线段，垂直于底边（带 ∟），与斜腰 8 厘米无关。',
      '线段 ② 竖直跨越 3 个方格，每格代表 2 厘米，所以高 = 3 × 2 = 6（厘米）。'
    ]
  },
  {
    id: 'gsp-trap-3',
    category: 'trapezoid',
    categoryLabel: '四上·梯形专项',
    unitLabel: '四上·平行四边形和梯形·梯形剪拼分割',
    isBridgeGrade5: false,
    title: '一刀剪梯形！变出平行四边形和三角形',
    cardPreview: '沿左腰平行线剪一刀 · 求三角形底边',
    story:
      '小羊驼有一张梯形彩纸：上底 5 厘米，下底 12 厘米，左腰 6 厘米，右腰 8 厘米。现在从右上顶点出发，沿着「平行于左腰」的虚线剪一刀，把它一分为二！',
    visual: {
      kind: 'trapezoid-cut',
      topBase: 5,
      bottomBase: 12,
      leftLeg: 6,
      rightLeg: 8
    },
    assistBtnLabel: '✂️ 沿平行虚线剪一刀看看',
    assistActiveLabel: '✓ 已剪开！左侧平行四边形对边相等，右侧三角形底边立现',
    step1Prompt: '第 1 步：沿着平行于左腰的虚线剪一刀，分成了哪两个图形？左侧底边多长？',
    step1Options: [
      {
        id: 'a',
        label: '分成两个小梯形，左侧底边等于下底的一半',
        isCorrect: false,
        feedback: '点一下「沿平行虚线剪一刀看看」：剪开线平行于左腰，左半边变成了两组对边分别平行的图形哦！'
      },
      {
        id: 'b',
        label: '分成一个长方形和一个直角三角形，左侧底边是 6 厘米',
        isCorrect: false,
        feedback: '左腰并不是垂直于底边的，所以左半边是平行四边形；而且它的底边应该和上底一样长，不是和左腰一样长哦。'
      },
      {
        id: 'c',
        label: '分成一个平行四边形和一个三角形，左侧底边和上底一样是 5 厘米',
        isCorrect: true,
        feedback: '太巧妙啦！左侧平行四边形的对边相等，所以从下底里正好截走了 5 厘米。现在算出右侧三角形剩下的底边长吧！'
      }
    ],
    step2Label: '第 2 步：右侧剪出的三角形，它的底边长是',
    step2Unit: '厘米',
    step2Placeholder: '输入底边长',
    answerValue: 7,
    answerText: '7',
    verifiedFormula: '三角形底边 = 梯形下底 12 - 平行四边形底 5 = 7 厘米',
    stars: 3,
    step1ErrorTag: '梯形沿腰平行线分割图形识别错误',
    step2ErrorTag: '分割后三角形底边未用下底减上底',
    hint: '平行四边形对边相等，原梯形下底被左边拿走了和上底一样长的一段，剩下的就是三角形的底。',
    breakdownSteps: [
      '从右上顶点作左腰的平行线，左侧图形两组对边分别平行，是平行四边形，其下边等于上底 5 厘米。',
      '右侧三角形的底边 = 梯形原下底 12 厘米 − 左侧 5 厘米 = 7（厘米）。'
    ]
  },
  {
    id: 'gsp-trap-4',
    category: 'trapezoid',
    categoryLabel: '四上·梯形专项',
    unitLabel: '四上·平行四边形和梯形·等腰梯形周长逆推',
    isBridgeGrade5: false,
    title: '铁丝围等腰梯形 · 反求一条腰的长',
    cardPreview: '铁丝总长 38 cm · 上底 6 · 下底 14',
    story:
      '手工课上，小羊驼用一根总长 38 厘米的铁丝，首尾相接刚好围成了一个等腰梯形，量出它的上底是 6 厘米，下底是 14 厘米。请你先选对思路，再反推出「一条腰」的长度！',
    visual: {
      kind: 'trapezoid-parts',
      variant: 'wire-find-leg',
      perimeter: 38,
      topBase: 6,
      bottomBase: 14,
      leg: 9
    },
    assistBtnLabel: '✨ 点亮等腰对称轴与两腰相等标记',
    assistActiveLabel: '✓ 已标出：等腰梯形有 1 条对称轴，左右两腰平分剩余铁丝',
    step1Prompt: '第 1 步：已知周长 38 厘米、上底 6 厘米、下底 14 厘米，怎么求「一条腰」的长？',
    step1Options: [
      {
        id: 'a',
        label: '先用周长减去上底和下底，算出两条腰的总长，再除以 2',
        isCorrect: true,
        feedback: '思路滴水不漏！减去上底和下底剩下的是两条相等的腰，除以 2 就得到一条腰。快来算出结果吧！'
      },
      {
        id: 'b',
        label: '直接用周长 38 减去上底 6 和下底 14，就是一条腰的长',
        isCorrect: false,
        feedback: '等等！从一圈周长里去掉上底和下底后，还剩下「左右两条」腰哦，可不止一条呢！'
      },
      {
        id: 'c',
        label: '先把上底 6 和下底 14 加起来，再除以 2 就是一条腰的长',
        isCorrect: false,
        feedback: '上底和下底相加只是上下两条底边的长度，还没有用到铁丝总长 38 厘米呢！'
      }
    ],
    step2Label: '第 2 步：这个等腰梯形一条腰的长度是',
    step2Unit: '厘米',
    step2Placeholder: '输入一条腰长',
    answerValue: 9,
    answerText: '9',
    verifiedFormula: '一条腰 = (38 - 6 - 14) ÷ 2 = 18 ÷ 2 = 9 厘米',
    stars: 3,
    step1ErrorTag: '等腰梯形反求腰长思路忘记除以2',
    step2ErrorTag: '等腰梯形周长逆推计算失误',
    hint: '先用铁丝总长依次减去上底和下底，算出两条腰合起来有多长，再平均分成两份。',
    breakdownSteps: [
      '两条腰合起来的长度 = 38 − 6 − 14 = 18（厘米）。',
      '因为等腰梯形两条腰长度相等，所以一条腰长 = 18 ÷ 2 = 9（厘米）。验算：6 + 14 + 9 + 9 = 38（厘米）。'
    ]
  },
  {
    id: 'gsp-trap-5',
    category: 'trapezoid',
    categoryLabel: '四上·梯形专项',
    unitLabel: '四上·平行四边形和梯形·双梯形拼合周长',
    isBridgeGrade5: false,
    title: '两梯形拼平行四边形 · 防漏算周长挑战',
    cardPreview: '双等腰梯形沿腰拼合 · 外圈周长是多少？',
    story:
      '这里有两个完全一样的等腰梯形，每个上底 4 厘米、下底 8 厘米、每条腰长 5 厘米。把右边那个翻转 180° 沿腰拼成一个大平行四边形，你能识破「藏在里面的边」陷阱吗？',
    visual: {
      kind: 'trapezoid-merge',
      topBase: 4,
      bottomBase: 8,
      leg: 5
    },
    assistBtnLabel: '🔄 翻转 180° 沿腰拼成大平行四边形',
    assistActiveLabel: '✓ 已拼合！中间两条重合的 5 cm 腰藏进内部，只算外圈红绿边',
    step1Prompt: '第 1 步：拼成大平行四边形后，它的周长和原来两个梯形周长总和相比有什么变化？',
    step1Options: [
      {
        id: 'a',
        label: '变得更大了，因为拼成了一个更大的图形',
        isCorrect: false,
        feedback: '周长只算图形最外面一圈的边哦！两个图形贴在一起后，中间重叠的边不再露在外面了。'
      },
      {
        id: 'b',
        label: '变小了，因为有两条重合的腰藏在图形内部，不再算进外圈周长',
        isCorrect: true,
        feedback: '满分洞察！拼合处贴在一起的是「两条」5 厘米的腰，它们都躲进内部啦。现在算出大平行四边形外圈的周长吧！'
      },
      {
        id: 'c',
        label: '完全不变，拼前拼后所有边的长度总和一模一样',
        isCorrect: false,
        feedback: '面积确实不变，但「周长」只算最外圈！点开拼合按钮看看中间那条红色虚线吧。'
      }
    ],
    step2Label: '第 2 步：拼成的大平行四边形外圈周长是',
    step2Unit: '厘米',
    step2Placeholder: '输入大平行四边形周长',
    answerValue: 34,
    answerText: '34',
    verifiedFormula: '外圈周长 = (4 + 8 + 5) × 2 = 34 厘米（或 22 × 2 - 5 × 2 = 34）',
    stars: 4,
    step1ErrorTag: '误认为图形拼合后周长不变或变大',
    step2ErrorTag: '双梯形拼平行四边形周长忘减两条重合腰',
    hint: '沿着大平行四边形最外面一圈走：上边是上底接下底，下边也是下底接上底，左右两边各露出一侧的腰。',
    breakdownSteps: [
      '方法一（描外圈）：大平行四边形的长边 = 4 + 8 = 12 厘米，短边（腰）= 5 厘米，周长 = (12 + 5) × 2 = 34（厘米）。',
      '方法二（去重合）：单个梯形周长 = 4 + 8 + 5 + 5 = 22 厘米，两个共 44 厘米，减去藏在内部的 2 条腰（5 × 2 = 10 厘米），44 − 10 = 34（厘米）。'
    ]
  },

  // ==================== 3. 四下 · 观察物体三视图（4 关） ====================
  {
    id: 'gsp-view-1',
    category: 'views',
    categoryLabel: '四下·观察三视图',
    unitLabel: '四下·观察物体·从前面看',
    isBridgeGrade5: false,
    title: '小城堡的正面画像',
    cardPreview: '切换三重视线 · 辨认前面视图',
    story:
      '小羊驼用彩色小正方体搭了一座小城堡。点击画板上的视线箭头，先选出「从前面看」到的平面图形，再数一数一共用了几个小正方体！',
    visual: {
      kind: 'cubes',
      cubes: [
        { col: 0, depth: 0, layer: 0 },
        { col: 1, depth: 0, layer: 0 },
        { col: 2, depth: 0, layer: 0 },
        { col: 0, depth: 0, layer: 1 }
      ],
      focusDirection: 'front',
      initialDirection: 'front'
    },
    assistBtnLabel: '👀 高亮「从前面看」视线箭头',
    assistActiveLabel: '✓ 正面视线已高亮：看每一列最高叠了几层',
    step1Prompt: '第 1 步：沿着「从前面看」的视线，看到的平面图形是哪一个？',
    step1Options: [
      {
        id: 'a',
        label: '底层 3 格，右侧叠高 1 格',
        isCorrect: false,
        feedback: '仔细看左右方向哦：高出来的那一格在最左边，不是最右边。',
        gridPreview: [
          [0, 0, 1],
          [1, 1, 1]
        ]
      },
      {
        id: 'b',
        label: '底层 3 格，左侧叠高 1 格',
        isCorrect: true,
        feedback: '空间感真棒！从前面看底层排开 3 格，最左边高出 1 格。现在数一数一共用了几个小正方体吧！',
        gridPreview: [
          [1, 0, 0],
          [1, 1, 1]
        ]
      },
      {
        id: 'c',
        label: '底层 3 格，中间叠高 1 格',
        isCorrect: false,
        feedback: '高出的方块靠在最左侧，并没有站在中间哦。',
        gridPreview: [
          [0, 1, 0],
          [1, 1, 1]
        ]
      }
    ],
    step2Label: '第 2 步：这座小城堡一共用了几个小正方体？',
    step2Unit: '个',
    step2Placeholder: '输入正方体个数',
    answerValue: 4,
    answerText: '4',
    verifiedFormula: '底层 3 个 + 上层 1 个 = 4 个',
    stars: 2,
    step1ErrorTag: '前面视图左右位置判断颠倒',
    step2ErrorTag: '组合正方体个数漏数',
    hint: '按层来数最稳妥：先数第一层铺了几个，再加上第二层叠着的那个。',
    breakdownSteps: [
      '从前面平视：一共 3 列，从左到右高度分别是 2 层、1 层、1 层。',
      '分层计数：底层 3 个 + 顶层 1 个 = 4 个小正方体。'
    ]
  },
  {
    id: 'gsp-view-2',
    category: 'views',
    categoryLabel: '四下·观察三视图',
    unitLabel: '四下·观察物体·从上面看',
    isBridgeGrade5: false,
    title: '无人机俯拍：从上面看',
    cardPreview: '俯视拐角积木 · 辨认上面视图',
    story:
      '想象一架小无人机飞到积木正上方垂直往下拍！先选出「从上面看」的平面图，再数清楚总共有几个小正方体（别漏掉垫在底下的那个哦）。',
    visual: {
      kind: 'cubes',
      cubes: [
        { col: 0, depth: 0, layer: 0 },
        { col: 1, depth: 0, layer: 0 },
        { col: 2, depth: 0, layer: 0 },
        { col: 0, depth: 1, layer: 0 },
        { col: 1, depth: 0, layer: 1 }
      ],
      focusDirection: 'top',
      initialDirection: 'top'
    },
    assistBtnLabel: '👀 高亮「从上面看」俯视视线',
    assistActiveLabel: '✓ 俯视只看“占地脚印”，上下叠放的两个只占 1 个格',
    step1Prompt: '第 1 步：从正上方往下俯视，看到的「占地脚印」是哪一张图？',
    step1Options: [
      {
        id: 'a',
        label: '后排 3 格，前排右侧凸出 1 格',
        isCorrect: false,
        feedback: '仔细看前排凸出来的方块在左边还是右边哦！',
        gridPreview: [
          [1, 1, 1],
          [0, 0, 1]
        ]
      },
      {
        id: 'b',
        label: '仅有一横排 3 格',
        isCorrect: false,
        feedback: '别忘了左下角前面还多放了一块积木，它也会在上面视图里留下脚印。',
        gridPreview: [[1, 1, 1]]
      },
      {
        id: 'c',
        label: '后排 3 格，前排左侧凸出 1 格',
        isCorrect: true,
        feedback: '俯视视角满分！上面视图只看底面占地（4 格），叠高的方块压在后排中间格上。数数总共有几个正方体吧！',
        gridPreview: [
          [1, 1, 1],
          [1, 0, 0]
        ]
      }
    ],
    step2Label: '第 2 步：一共有几个小正方体？',
    step2Unit: '个',
    step2Placeholder: '输入总个数',
    answerValue: 5,
    answerText: '5',
    verifiedFormula: '底层 4 个 + 上层 1 个 = 5 个',
    stars: 3,
    step1ErrorTag: '俯视图前后左右方位混淆',
    step2ErrorTag: '漏数被上层压住的底层正方体',
    hint: '上面看到的脚印格数就是底层个数，再加上高出来的那一层就得到总数。',
    breakdownSteps: [
      '从上面看只看水平占地：后排 3 格 + 前排最左 1 格，共占 4 格。',
      '底层有 4 个，后排中间又叠了 1 个，所以总数是 4 + 1 = 5 个。'
    ]
  },
  {
    id: 'gsp-view-3',
    category: 'views',
    categoryLabel: '四下·观察三视图',
    unitLabel: '四下·观察物体·三视图对比',
    isBridgeGrade5: false,
    title: '哪两面看到的图形一样？',
    cardPreview: '对比前 / 上 / 左三个方向',
    story:
      '底层摆成 2×2 的方阵，后排左角叠高 1 块。点击切换「前面 / 上面 / 左面」视线仔细对比，找出哪两个方向看到的图形完全一模一样！',
    visual: {
      kind: 'cubes',
      cubes: [
        { col: 0, depth: 0, layer: 0 },
        { col: 1, depth: 0, layer: 0 },
        { col: 0, depth: 1, layer: 0 },
        { col: 1, depth: 1, layer: 0 },
        { col: 0, depth: 0, layer: 1 }
      ],
      focusDirection: 'compare',
      initialDirection: 'left'
    },
    assistBtnLabel: '👀 提示观察要点：比对每面行列高度',
    assistActiveLabel: '✓ 试试依次点开前面、上面、左面，比较左高右低',
    step1Prompt: '第 1 步：观察这个组合体，哪两个方向看到的平面图形完全相同？',
    step1Options: [
      {
        id: 'a',
        label: '从前面看 和 从左面看（都是左 2 格、右 1 格）',
        isCorrect: true,
        feedback: '太会观察了！前面看是左高 2 右高 1，左面看（从后到前）也是左高 2 右高 1，完全相同！',
        gridPreview: [
          [1, 0],
          [1, 1]
        ]
      },
      {
        id: 'b',
        label: '从前面看 和 从上面看（都是 2×2 满格）',
        isCorrect: false,
        feedback: '从上面看确实是 2×2 满格，但从前面看右上角是空的哦。',
        gridPreview: [
          [1, 1],
          [1, 1]
        ]
      },
      {
        id: 'c',
        label: '从上面看 和 从左面看（都是右 2 格、左 1 格）',
        isCorrect: false,
        feedback: '从上面看是完整的 2×2 正方形，而从左面看只有 3 格（缺右上角）哦。',
        gridPreview: [
          [0, 1],
          [1, 1]
        ]
      }
    ],
    step2Label: '第 2 步：这个组合体一共用了几个小正方体？',
    step2Unit: '个',
    step2Placeholder: '输入总个数',
    answerValue: 5,
    answerText: '5',
    verifiedFormula: '底层 2×2 = 4 个 + 上层 1 个 = 5 个',
    stars: 3,
    step1ErrorTag: '左视图前后顺序判断错误',
    step2ErrorTag: '2×2底层积木计数漏算',
    hint: '底层是一个整齐的二乘二方阵，再加上上面叠着的一块。',
    breakdownSteps: [
      '从前面看：左列 2 格、右列 1 格；从左面看：后排（左）2 格、前排（右）1 格，两面完全相同。',
      '从上面看是 2×2 = 4 格，说明底层有 4 个，加顶层 1 个共 5 个。'
    ]
  },
  {
    id: 'gsp-view-4',
    category: 'views',
    categoryLabel: '四下·观察三视图',
    unitLabel: '四下·观察物体·立体计数进阶',
    isBridgeGrade5: false,
    title: '藏在底下的“隐身积木”',
    cardPreview: '6 块组合体 · 正视与防漏数',
    story:
      '小羊驼搭了一座双层小剧场，有几块底层积木被上层和前排挡住了一半！先选出从「前面」看到的图形，再仔细数出所有小正方体（含看不全的底层）！',
    visual: {
      kind: 'cubes',
      cubes: [
        { col: 0, depth: 0, layer: 0 },
        { col: 1, depth: 0, layer: 0 },
        { col: 2, depth: 0, layer: 0 },
        { col: 0, depth: 1, layer: 0 },
        { col: 0, depth: 0, layer: 1 },
        { col: 1, depth: 0, layer: 1 }
      ],
      focusDirection: 'front',
      initialDirection: 'front'
    },
    assistBtnLabel: '👀 提示防漏技巧：分层数（先底后顶）',
    assistActiveLabel: '✓ 第 2 层的每块积木下面，一定有 1 块底层支撑！',
    step1Prompt: '第 1 步：从前面看这座双层小剧场，看到的平面图形是？',
    step1Options: [
      {
        id: 'a',
        label: '底层 3 格，上层中间和右侧各 1 格',
        isCorrect: false,
        feedback: '看一看高出的两块站在哪两列哦：它们站在左边和中间，最右列只有 1 层。',
        gridPreview: [
          [0, 1, 1],
          [1, 1, 1]
        ]
      },
      {
        id: 'b',
        label: '底层 2 格，上层 2 格',
        isCorrect: false,
        feedback: '别漏掉最右边伸出来的那一格哦，底层一共横跨 3 列。',
        gridPreview: [
          [1, 1],
          [1, 1]
        ]
      },
      {
        id: 'c',
        label: '底层 3 格，上层左侧和中间各 1 格',
        isCorrect: true,
        feedback: '正面投影全对！现在用「底层 + 上层」法数一数总共有几个小正方体，别漏掉藏在底下的那两块！',
        gridPreview: [
          [1, 1, 0],
          [1, 1, 1]
        ]
      }
    ],
    step2Label: '第 2 步：算上被挡住的底层，一共用了几个小正方体？',
    step2Unit: '个',
    step2Placeholder: '输入总个数',
    answerValue: 6,
    answerText: '6',
    verifiedFormula: '底层 4 个 + 上层 2 个 = 6 个',
    stars: 4,
    step1ErrorTag: '多层组合体正视图判断错误',
    step2ErrorTag: '漏数被遮挡的支撑底层正方体',
    hint: '先切到上面视角数清底层占地有几块，再加上第二层清晰可见的那两块。',
    breakdownSteps: [
      '从前面看三列高度依次是 2 层、2 层、1 层。',
      '底层：后排 3 块 + 前排最左 1 块 = 4 块；上层：2 块。合计 4 + 2 = 6 个小正方体。'
    ]
  },

  // ==================== 3. 四下 · 三角形内角和与轴对称平移（3 关） ====================
  {
    id: 'gsp-tri-1',
    category: 'triangle-move',
    categoryLabel: '四下·三角形与平移',
    unitLabel: '四下·三角形内角和·直角三角形',
    isBridgeGrade5: false,
    title: '直角三角形巧求锐角',
    cardPreview: '内角和 180° · 已知 90° 与 38°',
    story:
      '一块直角三角形的航海帆布，左下角是 90° 直角，右下角量得 38°。根据三角形内角和 180°，先选出正确算式，再求出顶角是多少度！',
    visual: {
      kind: 'triangle-angle',
      variant: 'right',
      knownAngles: [90, 38],
      targetAngle: 52,
      unknownLabel: '∠A = ?'
    },
    assistBtnLabel: '✂️ 演示：三个内角拼成 180° 平角',
    assistActiveLabel: '✓ 任意三角形三个内角拼在一起都是 180°（直角三角形两锐角和为 90°）',
    step1Prompt: '第 1 步：求这个直角三角形的顶角 ∠A，哪道算式是正确的？',
    step1Options: [
      {
        id: 'a',
        label: '180° - 90° - 38°（也可以算 90° - 38°）',
        isCorrect: true,
        feedback: '思路非常清晰！从 180° 里减掉直角 90° 剩 90°，再减 38° 就能求出 ∠A！'
      },
      {
        id: 'b',
        label: '180° - 38°',
        isCorrect: false,
        feedback: '别忘了左下角还藏着一个 90° 的直角符号（∟）哦！'
      },
      {
        id: 'c',
        label: '90° + 38°',
        isCorrect: false,
        feedback: '直角三角形里的两个锐角加起来才等于 90°，求未知锐角要用减法。'
      }
    ],
    step2Label: '第 2 步：顶角 ∠A =',
    step2Unit: '°',
    step2Placeholder: '输入顶角度数',
    answerValue: 52,
    answerText: '52',
    verifiedFormula: '180° - 90° - 38° = 52°',
    stars: 3,
    step1ErrorTag: '忽略直角符号隐含的90度条件',
    step2ErrorTag: '退位减法计算锐角失误',
    hint: '直角三角形里两个锐角加起来刚好九十度，用九十减去三十八试试看。',
    breakdownSteps: [
      '三角形内角和恒等于 180°，图中的直角符号代表 90°。',
      '∠A = 180° - 90° - 38° = 90° - 38° = 52°。'
    ]
  },
  {
    id: 'gsp-tri-2',
    category: 'triangle-move',
    categoryLabel: '四下·三角形与平移',
    unitLabel: '四下·三角形内角和·等腰三角形',
    isBridgeGrade5: false,
    title: '等腰风筝求顶角',
    cardPreview: '两条腰相等 · 底角 55° 求顶角',
    story:
      '小羊驼做了一只等腰三角形风筝，两条腰一样长，其中一个底角是 55°。利用“等腰三角形两底角相等”的性质，算出顶角是多少度！',
    visual: {
      kind: 'triangle-angle',
      variant: 'isosceles',
      knownAngles: [55, 55],
      targetAngle: 70,
      unknownLabel: '顶角 = ?'
    },
    assistBtnLabel: '✂️ 演示：等腰两底角对称重合',
    assistActiveLabel: '✓ 左右两条腰相等 → 左右两个底角都是 55°',
    step1Prompt: '第 1 步：已知等腰三角形的一个底角是 55°，求顶角的正确列式是？',
    step1Options: [
      {
        id: 'a',
        label: '180° - 55°',
        isCorrect: false,
        feedback: '等腰三角形有“两个”相等的底角，只减一个 55° 就少减了另一个底角哦！'
      },
      {
        id: 'b',
        label: '180° - 55° × 2',
        isCorrect: true,
        feedback: '避坑成功！两个底角都是 55°，合起来 110°，用 180° 减去它们就是顶角啦！'
      },
      {
        id: 'c',
        label: '(180° - 55°) ÷ 2',
        isCorrect: false,
        feedback: '如果题目告诉我们的是「顶角」求底角才除以 2，这里已知的是「底角」哦。'
      }
    ],
    step2Label: '第 2 步：风筝的顶角 =',
    step2Unit: '°',
    step2Placeholder: '输入顶角度数',
    answerValue: 70,
    answerText: '70',
    verifiedFormula: '180° - 55° × 2 = 70°',
    stars: 3,
    step1ErrorTag: '等腰三角形底角与顶角公式混淆',
    step2ErrorTag: '等腰三角形求顶角减法失误',
    hint: '先把两个五十五度加起来算出底角之和，再用一百八十度减去这个和。',
    breakdownSteps: [
      '等腰三角形两条腰相等，对应的两个底角也相等，都是 55°。',
      '顶角 = 180° - 55° × 2 = 180° - 110° = 70°。'
    ]
  },
  {
    id: 'gsp-tri-3',
    category: 'triangle-move',
    categoryLabel: '四下·三角形与平移',
    unitLabel: '四下·图形的运动·平移数格专治坑',
    isBridgeGrade5: false,
    title: '平移数格防坑站',
    cardPreview: '别数两图空隙！找对应顶点 A → A′',
    story:
      '方格纸上的蓝色虚线小船向右平移到了绿色实线位置。很多同学容易数成“两艘船中间的空隙格”！先选对数格秘诀，再数出小船实际向右平移了多少格！',
    visual: {
      kind: 'grid-translation',
      cols: 11,
      rows: 5,
      sourcePoints: [
        [1, 3],
        [4, 3],
        [3, 4],
        [2, 4]
      ],
      shiftX: 5,
      anchorPointIndex: 0
    },
    assistBtnLabel: '🎯 标出对应顶点 A → A′ 跳步线',
    assistActiveLabel: '✓ 已标出船头左端 A 与平移后对应点 A′，沿着箭头数格吧',
    step1Prompt: '第 1 步：数一个图形向右平移了几格时，最科学防错的方法是？',
    step1Options: [
      {
        id: 'a',
        label: '数两个图形中间空着几格',
        isCorrect: false,
        feedback: '这就是最经典的陷阱！两个图形之间的空隙只是一部分，漏掉了图形自身宽度哦。'
      },
      {
        id: 'b',
        label: '数原图形一共占了几个方格',
        isCorrect: false,
        feedback: '图形自身的大小和平移走过的距离是两回事哦。'
      },
      {
        id: 'c',
        label: '找准同一个对应顶点（如 A 到 A′），数它走了几格',
        isCorrect: true,
        feedback: '秘诀牢记心间！现在盯着左端船头点 A，一格一格数到新船头点 A′，看看走了几格！'
      }
    ],
    step2Label: '第 2 步：小船一共向右平移了',
    step2Unit: '格',
    step2Placeholder: '输入平移格数',
    answerValue: 5,
    answerText: '5',
    verifiedFormula: '对应点横坐标：1 → 6，向右平移 6 - 1 = 5 格',
    stars: 4,
    step1ErrorTag: '平移距离误数成两图中间空隙格',
    step2ErrorTag: '对应顶点平移格数计数失误',
    hint: '点开对应顶点高亮按钮，把手指放在左图圆点上，每往右走一条竖格线数一下，直到右图圆点停下。',
    breakdownSteps: [
      '避坑法则：永远不要数两图之间的空隙（空隙只有 2 格），必须数「对应点之间的格数」。',
      '原船左端顶点 A 在第 1 列，平移后对应顶点 A′ 在第 6 列，6 - 1 = 5 格。'
    ]
  },

  // ==================== 4. 升五拓展 · 正方体展开图相对面识别（4 关） ====================
  {
    id: 'gsp-net-1',
    category: 'cube-net',
    categoryLabel: '升五·正方体展开图',
    unitLabel: '升五衔接·正方体展开图·1-4-1型',
    isBridgeGrade5: true,
    title: '十字「1-4-1」隔一找对面',
    cardPreview: '升五空间拓展 · 2 号面的对面是？',
    story:
      '这是一个经典的「1-4-1」型正方体平面展开图，6 个面分别标了 1 到 6 号。想象沿着折痕折起变成正方体，找出与「2 号面」相对的面！',
    visual: {
      kind: 'cube-net',
      patternLabel: '1-4-1',
      cells: [
        { faceId: 1, col: 1, row: 0, tone: 'sky' },
        { faceId: 2, col: 0, row: 1, tone: 'mint' },
        { faceId: 3, col: 1, row: 1, tone: 'amber' },
        { faceId: 4, col: 2, row: 1, tone: 'violet' },
        { faceId: 5, col: 3, row: 1, tone: 'coral' },
        { faceId: 6, col: 1, row: 2, tone: 'teal' }
      ],
      targetFaceId: 2,
      oppositeFaceId: 4,
      ruleKind: 'skip-one',
      hintGuideFaces: [2, 3]
    },
    assistBtnLabel: '🧩 折叠口诀提示：同行「隔一相对」',
    assistActiveLabel: '✓ 同排相邻两面折起成直角，跳过中间 1 格正对着对面',
    step1Prompt: '第 1 步：在「1-4-1」型展开图里，快速找到 2 号面对面的口诀是？',
    step1Options: [
      {
        id: 'a',
        label: '同行“隔一相对”（跳过中间 1 格找对面）',
        isCorrect: true,
        feedback: '口诀掌握得太快了！中间那格折起来当底面，左右隔开的那两面就会面对面！快输入对面编号吧！'
      },
      {
        id: 'b',
        label: '直接找紧挨在旁边的相邻面',
        isCorrect: false,
        feedback: '共边的相邻面折起后会形成 90° 夹角，它们是邻居，永远不会是对面哦。'
      },
      {
        id: 'c',
        label: '随便挑最上面或最下面的一格',
        isCorrect: false,
        feedback: '最上（1）和最下（6）本身是对面，2 号面的对面在同一横排里哦。'
      }
    ],
    step2Label: '第 2 步：折成正方体后，与 2 号面相对的是',
    step2Unit: '号面',
    step2Placeholder: '输入面编号',
    answerValue: 4,
    answerText: '4',
    verifiedFormula: '1-4-1 型：2 ↔ 4，3 ↔ 5，1 ↔ 6',
    stars: 3,
    step1ErrorTag: '正方体展开图相邻与相对面混淆',
    step2ErrorTag: '1-4-1型隔一相对定位失误',
    hint: '盯着第二行从左往右看：从二号出发，跳过紧挨着它的三号，下一格就是它的对面。',
    breakdownSteps: [
      '口诀「同行同列隔一相对」：中间排 2-3-4-5 中，2 隔着 3 对着 4，3 隔着 4 对着 5。',
      '上下两耳 1 和 6 互相相对。所以 2 号面的对面是 4 号面。'
    ]
  },
  {
    id: 'gsp-net-2',
    category: 'cube-net',
    categoryLabel: '升五·正方体展开图',
    unitLabel: '升五衔接·正方体展开图·2-3-1型',
    isBridgeGrade5: true,
    title: '「2-3-1」里的 Z 字两端',
    cardPreview: '升五空间拓展 · 2 号面的对面是？',
    story:
      '这是「2-3-1」型正方体展开图。2 号面和它的对面不在同一行也不在同一列，该怎么快速锁定它的对面？点击口诀提示看 Z 字路线！',
    visual: {
      kind: 'cube-net',
      patternLabel: '2-3-1',
      cells: [
        { faceId: 1, col: 0, row: 0, tone: 'sky' },
        { faceId: 2, col: 1, row: 0, tone: 'mint' },
        { faceId: 3, col: 1, row: 1, tone: 'amber' },
        { faceId: 4, col: 2, row: 1, tone: 'violet' },
        { faceId: 5, col: 3, row: 1, tone: 'coral' },
        { faceId: 6, col: 2, row: 2, tone: 'teal' }
      ],
      targetFaceId: 2,
      oppositeFaceId: 6,
      ruleKind: 'z-ends',
      hintGuideFaces: [2, 3, 4]
    },
    assistBtnLabel: '🧩 折叠口诀提示：画出「Z 字两端」',
    assistActiveLabel: '✓ 从 2 号向下折一格、向右走一格，再向下拐一格就是 Z 字尾端',
    step1Prompt: '第 1 步：当目标面无法同行隔一找到对面时，应使用哪条空间秘诀？',
    step1Options: [
      {
        id: 'a',
        label: '找与它有公共顶点的斜对角格',
        isCorrect: false,
        feedback: '斜着只差一格（比如 2 和 4）折起后也是相邻面，不是相对面哦。'
      },
      {
        id: 'b',
        label: '用「Z 字两端」规律（拐弯走 Z 字找头尾两面）',
        isCorrect: true,
        feedback: '空间高手就是你！沿着 2 → 3 → 4 再往下拐一格组成竖直的 Z 字，尾端那个面就是 2 号的对面！'
      },
      {
        id: 'c',
        label: '先数最长的那一排中间的格子',
        isCorrect: false,
        feedback: '中间排 3 和 5 是一对隔一相对，剩下的 2 和 1 要靠 Z 字规律来配对哦。'
      }
    ],
    step2Label: '第 2 步：折成正方体后，与 2 号面相对的是',
    step2Unit: '号面',
    step2Placeholder: '输入面编号',
    answerValue: 6,
    answerText: '6',
    verifiedFormula: '2-3-1 型：3 ↔ 5，1 ↔ 4，2 ↔ 6',
    stars: 4,
    step1ErrorTag: '2-3-1型不会运用Z字两端口诀',
    step2ErrorTag: 'Z字两端端点定位失误',
    hint: '先把中间排隔一相对的三号和五号配对；再从二号往下走经过三号和四号再往下拐，看看落在最底下哪一号。',
    breakdownSteps: [
      '中排先配对：3 和 5 隔一相对；剩下 1-2-3-4 成 Z 字（1 ↔ 4）。',
      '竖向 Z 字路径 2 → 3 → 4 → 6 的头尾两端相对，因此 2 号面的对面是 6 号面。'
    ]
  },
  {
    id: 'gsp-net-3',
    category: 'cube-net',
    categoryLabel: '升五·正方体展开图',
    unitLabel: '升五衔接·正方体展开图·2-2-2型',
    isBridgeGrade5: true,
    title: '楼梯「2-2-2」全员 Z 字配',
    cardPreview: '阶梯型展开图 · 2 号面的对面是？',
    story:
      '像楼梯一样一级一级错开的「2-2-2」型展开图，居然也能严丝合缝折成正方体！先判断它能否折成，再用 Z 字规律找出「2 号面」的对面吧！',
    visual: {
      kind: 'cube-net',
      patternLabel: '2-2-2',
      cells: [
        { faceId: 1, col: 0, row: 0, tone: 'sky' },
        { faceId: 2, col: 1, row: 0, tone: 'mint' },
        { faceId: 3, col: 1, row: 1, tone: 'amber' },
        { faceId: 4, col: 2, row: 1, tone: 'violet' },
        { faceId: 5, col: 2, row: 2, tone: 'coral' },
        { faceId: 6, col: 3, row: 2, tone: 'teal' }
      ],
      targetFaceId: 2,
      oppositeFaceId: 5,
      ruleKind: 'z-ends',
      hintGuideFaces: [2, 3, 4]
    },
    assistBtnLabel: '🧩 折叠口诀提示：追踪楼梯 Z 字链',
    assistActiveLabel: '✓ 楼梯 2-2-2 里每一对相对面都是 Z 字头尾（下→右→下）',
    step1Prompt: '第 1 步：这张阶梯状的「2-2-2」型展开图能折成正方体吗？怎么找 2 号的对面？',
    step1Options: [
      {
        id: 'a',
        label: '不能折成正方体，折起来会有面重叠',
        isCorrect: false,
        feedback: '它没有「田」字格也没有「凹」字，其实恰好是 11 种合法展开图中的「楼梯型」哦！'
      },
      {
        id: 'b',
        label: '能折成正方体，紧挨在 2 下方的 3 号就是对面',
        isCorrect: false,
        feedback: '2 和 3 共用一条边，折起后是互相垂直的相邻面，不是对面哦。'
      },
      {
        id: 'c',
        label: '能折成正方体，沿 Z 字路径（下→右→下）找 2 号的对面',
        isCorrect: true,
        feedback: '太赞了！楼梯型 2-2-2 全靠 Z 字两端配对：从 2 向下到 3、向右到 4、再向下拐一格，落在几号面呢？'
      }
    ],
    step2Label: '第 2 步：折成正方体后，与 2 号面相对的是',
    step2Unit: '号面',
    step2Placeholder: '输入面编号',
    answerValue: 5,
    answerText: '5',
    verifiedFormula: '2-2-2 型：1 ↔ 4，2 ↔ 5，3 ↔ 6',
    stars: 4,
    step1ErrorTag: '误判2-2-2楼梯型无法折成正方体',
    step2ErrorTag: '2-2-2型Z字路径端点定位失误',
    hint: '想象把三号平放在桌面当底面，二号折成后面，四号折成右面，接着在四号下方的那个面折起来正好朝前对着二号。',
    breakdownSteps: [
      '「2-2-2」楼梯型是唯一一种每行 2 格的合法正方体展开图。',
      '用 Z 字两端法：1 ↔ 4，2 ↔ 5，3 ↔ 6，所以 2 号面的对面是 5 号面。'
    ]
  },
  {
    id: 'gsp-net-4',
    category: 'cube-net',
    categoryLabel: '升五·正方体展开图',
    unitLabel: '升五衔接·正方体展开图·3-3型',
    isBridgeGrade5: true,
    title: '双排「3-3」展开图大通关',
    cardPreview: '3-3 错位双排 · 1 号面的对面是？',
    story:
      '最后一座空间挑战：两排各 3 个面错位相连的「3-3」型展开图！它没有讨厌的「田字格」，先判断它能否折成正方体，再找出「1 号面」的对面吧！',
    visual: {
      kind: 'cube-net',
      patternLabel: '3-3',
      cells: [
        { faceId: 1, col: 0, row: 0, tone: 'mint' },
        { faceId: 2, col: 1, row: 0, tone: 'sky' },
        { faceId: 3, col: 2, row: 0, tone: 'amber' },
        { faceId: 4, col: 2, row: 1, tone: 'violet' },
        { faceId: 5, col: 3, row: 1, tone: 'coral' },
        { faceId: 6, col: 4, row: 1, tone: 'teal' }
      ],
      targetFaceId: 1,
      oppositeFaceId: 3,
      ruleKind: 'skip-one',
      hintGuideFaces: [1, 2]
    },
    assistBtnLabel: '🧩 折叠口诀提示：上排 3 连格「隔一相对」',
    assistActiveLabel: '✓ 上排 1-2-3 连成一排，直接用「隔一相对」秒杀！',
    step1Prompt: '第 1 步：观察这张错位相连的「3-3」型展开图，它能折成封闭正方体吗？',
    step1Options: [
      {
        id: 'a',
        label: '不能，正方体展开图只能是 1-4-1 型',
        isCorrect: false,
        feedback: '正方体一共有 11 种展开图，包含 1-4-1（6种）、2-3-1（3种）、2-2-2（1种）和 3-3（1种）哦！'
      },
      {
        id: 'b',
        label: '能折成正方体（无田字格，它是标准 3-3 型）',
        isCorrect: true,
        feedback: '全部 4 大类展开图都集齐啦！现在看第一排 1-2-3，用「隔一相对」马上锁定 1 号面的对面吧！'
      },
      {
        id: 'c',
        label: '不能，因为两排各有 3 格一定会重在一起',
        isCorrect: false,
        feedback: '只有对齐形成「田字格」才会重叠，错位成楼梯接口的 3-3 型刚好能严丝合缝合拢！'
      }
    ],
    step2Label: '第 2 步：折成正方体后，与 1 号面相对的是',
    step2Unit: '号面',
    step2Placeholder: '输入面编号',
    answerValue: 3,
    answerText: '3',
    verifiedFormula: '3-3 型：1 ↔ 3，4 ↔ 6，2 ↔ 5',
    stars: 4,
    step1ErrorTag: '误判3-3型展开图无法折成正方体',
    step2ErrorTag: '3-3型同行隔一相对定位失误',
    hint: '第一排连着三个方格，从最左端的一号面出发，跳过紧挨着的二号面，落在哪一号？',
    breakdownSteps: [
      '「3-3」型仅在接口处错位相连，没有「田字格」，是 11 种标准正方体展开图之一。',
      '上排隔一相对：1 ↔ 3；下排隔一相对：4 ↔ 6；剩下中间 Z 字两端 2 ↔ 5。'
    ]
  }
] as const;

function normalizeIntString(raw: string): string {
  return raw
    .trim()
    .replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0));
}

export function evaluateGeometrySpaceAnswer(
  level: GeometrySpaceLevel,
  rawInput: string
): GeometryAnswerCheck {
  const cleaned = normalizeIntString(rawInput);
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

  // 针对典型坑点给出精准不剧透引导
  if (level.visual.kind === 'protractor' && num === 180 - level.answerValue) {
    return {
      ok: false,
      userValue: num,
      feedback: `哎呀，你读成了另一圈的补角（${num}°）！再确认一下 0° 起始边在左边还是右边。`
    };
  }

  if (level.id === 'gsp-tri-3' && num === 2) {
    return {
      ok: false,
      userValue: num,
      feedback: '2 格只是两艘小船中间的空隙哦！请点开对应顶点提示，从船头 A 数到新船头 A′。'
    };
  }

  if (level.visual.kind === 'cube-net' && num === level.visual.targetFaceId) {
    return {
      ok: false,
      userValue: num,
      feedback: '这是目标面自己哦，要找折起来以后正对着它的另一个面编号。'
    };
  }

  // 四上梯形专项典型坑点精准纠偏
  if (level.id === 'gsp-trap-1') {
    if (num === 21) {
      return {
        ok: false,
        userValue: num,
        feedback: '21 厘米只加了上底、下底和一条腰哦！等腰梯形有左右两条相等的腰，别漏掉另一条！'
      };
    }
    if (num === 16) {
      return {
        ok: false,
        userValue: num,
        feedback: '16 厘米只是上底和下底相加的长度，还要加上左右两条腰才是完整周长哦！'
      };
    }
  }

  if (level.id === 'gsp-trap-2') {
    if (num === 8) {
      return {
        ok: false,
        userValue: num,
        feedback: '8 厘米是左边的斜腰，不是垂直的高哦！数一数垂直虚线 ② 跨了几个方格，每格代表 2 厘米。'
      };
    }
    if (num === 3) {
      return {
        ok: false,
        userValue: num,
        feedback: '3 是垂直虚线 ② 跨越的方格数，题目里每 1 小格代表 2 厘米，别忘了乘以 2 哦！'
      };
    }
  }

  if (level.id === 'gsp-trap-3') {
    if (num === 5) {
      return {
        ok: false,
        userValue: num,
        feedback: '5 厘米是左侧平行四边形截走的那一段底边，题目问的是右侧三角形剩下的底边长哦！'
      };
    }
    if (num === 6) {
      return {
        ok: false,
        userValue: num,
        feedback: '6 厘米是左腰（也是剪开线）的长度，求三角形底边要用梯形原下底减去左侧平行四边形的底哦！'
      };
    }
  }

  if (level.id === 'gsp-trap-4') {
    if (num === 18) {
      return {
        ok: false,
        userValue: num,
        feedback: '18 厘米是「两条」腰合起来的总长度哦！等腰梯形两腰相等，别忘了最后再除以 2！'
      };
    }
    if (num === 20) {
      return {
        ok: false,
        userValue: num,
        feedback: '20 厘米只是上底与下底的和，还要用铁丝总长 38 减去它，再平分给两条腰哦！'
      };
    }
  }

  if (level.id === 'gsp-trap-5') {
    if (num === 44) {
      return {
        ok: false,
        userValue: num,
        feedback: '44 厘米是两个梯形原来的周长总和，拼合时有两条 5 厘米的腰藏进内部，不再算进外圈周长哦！'
      };
    }
    if (num === 39) {
      return {
        ok: false,
        userValue: num,
        feedback: '拼合处紧贴在一起的是「两条」5 厘米的腰，藏进去的是 2 条腰，不是 1 条哦！'
      };
    }
    if (num === 17) {
      return {
        ok: false,
        userValue: num,
        feedback: '17 厘米只是大平行四边形的一组邻边（上底+下底+一条腰），周长还要乘 2 才是完整一圈哦！'
      };
    }
  }

  return {
    ok: false,
    userValue: num,
    feedback: `你填的是 ${num}${level.step2Unit}，再观察一下画板或点开辅助提示检查看看吧！`
  };
}
