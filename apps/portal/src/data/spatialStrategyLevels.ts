/**
 * 羊驼学习机 v15 · 四年级下册「空间与策略双实验室」核心关卡与数学真值引擎
 *
 * 覆盖人教版四年级下册高频重难点 15 关（ID 严格为 spatial-*）：
 *  - 专项一 views（5 关，四下第 2 单元）：观察物体·三视图投影、不同搭法同视图、三视图反推最少/最多块数
 *  - 专项二 symmetry（5 关，四下第 7 单元）：轴对称补全与距离、对称轴条数辨析、平移割补与十字小路面积
 *  - 专项三 strategy（5 关，四下第 1 单元）：租船/租车调配最省钱、景区团体与儿童混搭购票最优方案
 *
 * 所有几何投影、对称镜像、平移面积与最省钱租船/买票答案均由导出纯函数实时计算，拒绝手算死数据！
 */

export type SpatialStrategyCategory = 'views' | 'symmetry' | 'strategy';

export interface SpatialCategoryMeta {
  id: SpatialStrategyCategory;
  label: string;
  shortLabel: string;
  unitBadge: string;
  description: string;
}

/** 3D 整数坐标元组：[x 列(左→右), y 行纵深(后→前), z 层高(下→上)] */
export type VoxelCoord = readonly [number, number, number];

export type ProjectionView = 'front' | 'top' | 'left';

export interface SpatialStep1Option {
  id: 'a' | 'b' | 'c';
  label: string;
  isCorrect: boolean;
  feedback: string;
  /** 三视图辨识关附带的 2D 网格图（行优先：1=有方格，0=空白） */
  gridPreview?: number[][];
}

// ==================== 视觉模型数据结构 ====================

export interface ViewSingleVisual {
  kind: 'views-single';
  voxels: readonly VoxelCoord[];
  targetView: ProjectionView;
  initialView: ProjectionView;
}

export interface ViewCompareModel {
  id: string;
  label: string;
  voxels: readonly VoxelCoord[];
}

export interface ViewCompareVisual {
  kind: 'views-compare';
  models: readonly [ViewCompareModel, ViewCompareModel, ViewCompareModel];
  targetView: ProjectionView;
  matchingPair: readonly [string, string];
}

export interface ViewDeduceVisual {
  kind: 'views-deduce';
  objective: 'min' | 'max';
  topGrid: number[][];
  frontGrid: number[][];
  leftGrid?: number[][];
  /** 通关后揭示的一组满足约束的真实最优 3D 积木搭法 */
  sampleOptimalVoxels: readonly VoxelCoord[];
}

export interface SymmetryPointTarget {
  label: string;
  point: readonly [number, number];
}

export interface SymmetryGridVisual {
  kind: 'symmetry-grid';
  cols: number;
  rows: number;
  axisX: number;
  /** 左侧图形闭合或折线顶点（方格交叉点坐标） */
  leftShapePoints: readonly (readonly [number, number])[];
  /** 需要孩子定位对称点并考察的关键顶点 */
  targetPoints: readonly SymmetryPointTarget[];
  /** 本关数值问题类型：两对称点间距 或 对称点横坐标列号 */
  questionMode: 'pair-distance' | 'mirror-x';
  /** 聚焦提问的关键点索引 */
  focusTargetIndex: number;
}

export interface SymmetryShapeItem {
  id: string;
  name: string;
  axisCount: number;
  includedInSum: boolean;
  shapeType: 'square' | 'rectangle' | 'equilateral-triangle' | 'parallelogram';
}

export interface SymmetryAxesVisual {
  kind: 'symmetry-axes';
  shapes: readonly SymmetryShapeItem[];
}

export type ShiftedRectAreaSpec =
  | {
      mode: 'cut-paste';
      rectWidth: number;
      rectHeight: number;
      unitLabel: string;
      shapeVariant: 'crescent-garden';
    }
  | {
      mode: 'cross-path';
      totalWidth: number;
      totalHeight: number;
      verticalPathWidth: number;
      horizontalPathWidth: number;
      unitLabel: string;
    };

export interface TranslationAreaVisual {
  kind: 'translation-area';
  spec: ShiftedRectAreaSpec;
}

export type BookingConfig =
  | {
      kind: 'vehicle';
      totalPeople: number;
      bigLabel: string;
      smallLabel: string;
      bigSeats: number;
      bigPrice: number;
      smallSeats: number;
      smallPrice: number;
      unitName: string;
      initialBigCount: number;
      initialSmallCount: number;
    }
  | {
      kind: 'ticket';
      adultCount: number;
      childCount: number;
      adultPrice: number;
      childPrice: number;
      groupPrice: number;
      groupMinPeople: number;
      initialGroupAdults: number;
      initialGroupChildren: number;
    };

export interface StrategyBookingVisual {
  kind: 'strategy-booking';
  config: BookingConfig;
}

export type SpatialVisualSpec =
  | ViewSingleVisual
  | ViewCompareVisual
  | ViewDeduceVisual
  | SymmetryGridVisual
  | SymmetryAxesVisual
  | TranslationAreaVisual
  | StrategyBookingVisual;

export interface SpatialMistakeTip {
  value: number;
  feedback: string;
}

export interface SpatialStrategyLevel {
  id: string;
  category: SpatialStrategyCategory;
  categoryLabel: string;
  unitLabel: string;
  title: string;
  cardPreview: string;
  story: string;
  visual: SpatialVisualSpec;
  assistBtnLabel: string;
  assistActiveLabel: string;
  step1Prompt: string;
  step1Options: [SpatialStep1Option, SpatialStep1Option, SpatialStep1Option];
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
  commonMistakes: readonly SpatialMistakeTip[];
  breakdownSteps: readonly string[];
}

export interface SpatialAnswerCheck {
  ok: boolean;
  empty?: boolean;
  invalid?: boolean;
  userValue: number | null;
  feedback: string;
}

export const SPATIAL_STRATEGY_CATEGORIES: readonly SpatialCategoryMeta[] = [
  {
    id: 'views',
    label: '四下·观察物体三视图',
    shortLabel: '观察三视图',
    unitBadge: '四下第 2 单元',
    description: '2.5D 立体积木联动前/上/左三视图投影，破解不同搭法同视图与三视图反推最少/最多块数'
  },
  {
    id: 'symmetry',
    label: '四下·轴对称与平移面积',
    shortLabel: '轴对称与平移',
    unitBadge: '四下第 7 单元',
    description: '方格纸点亮对称点 + 折叠校验动画，一键平移割补弧形花坛与草坪十字小路'
  },
  {
    id: 'strategy',
    label: '四下·租船与买票最优策略',
    shortLabel: '租船买票策略',
    unitBadge: '四下第 1 单元',
    description: '动态调船台与购票分配器实时看座位数与总价，先比单价再微调空座，掌握混搭买票神技'
  }
] as const;

// ==================== 核心纯数学真值函数 ====================

/**
 * 专项一纯函数：根据三维整数体素坐标 voxels([x, y, z]) 实时计算二维投影网格（行优先，上→下，左→右）
 * - x: 列（从左到右 0..maxX）
 * - y: 行纵深（从后到前 0..maxY）
 * - z: 层高（从下到上 0..maxZ）
 */
export function projectVoxelsToView(
  voxels: readonly VoxelCoord[],
  view: ProjectionView
): number[][] {
  if (voxels.length === 0) return [];
  const maxX = Math.max(...voxels.map((v) => v[0]));
  const maxY = Math.max(...voxels.map((v) => v[1]));
  const maxZ = Math.max(...voxels.map((v) => v[2]));

  if (view === 'front') {
    const rows = maxZ + 1;
    const cols = maxX + 1;
    const grid = Array.from({ length: rows }, () => Array<number>(cols).fill(0));
    for (const [x, , z] of voxels) {
      grid[maxZ - z]![x] = 1;
    }
    return grid;
  }

  if (view === 'top') {
    const rows = maxY + 1;
    const cols = maxX + 1;
    const grid = Array.from({ length: rows }, () => Array<number>(cols).fill(0));
    for (const [x, y] of voxels) {
      grid[y]![x] = 1;
    }
    return grid;
  }

  // left：从左向右看，横向左→右对应后→前 (y = 0..maxY)，纵向上→下对应高→低 (z = maxZ..0)
  const rows = maxZ + 1;
  const cols = maxY + 1;
  const grid = Array.from({ length: rows }, () => Array<number>(cols).fill(0));
  for (const [, y, z] of voxels) {
    grid[maxZ - z]![y] = 1;
  }
  return grid;
}

/** 比较两个二维 0/1 投影网格是否完全一致 */
export function projectionGridsEqual(a: readonly number[][], b: readonly number[][]): boolean {
  if (a.length !== b.length) return false;
  for (let r = 0; r < a.length; r += 1) {
    const rowA = a[r] ?? [];
    const rowB = b[r] ?? [];
    if (rowA.length !== rowB.length) return false;
    for (let c = 0; c < rowA.length; c += 1) {
      if (rowA[c] !== rowB[c]) return false;
    }
  }
  return true;
}

/** 统计二维 0/1 投影网格中实心方格个数 */
export function countProjectionCells(grid: readonly number[][]): number {
  let total = 0;
  for (const row of grid) {
    for (const cell of row) {
      if (cell === 1) total += 1;
    }
  }
  return total;
}

/**
 * 辅助纯函数：由给定的上面视图 + 前面视图（及可选左面视图）精确反推所需小正方体的最少与最多块数。
 * 遵循小学四年级搭积木规则（无悬空：每个底位 (x, y) 至少 1 块，每列/每行最大层高严格匹配投影）。
 */
export function solveVoxelCountBounds(
  topGrid: readonly number[][],
  frontGrid: readonly number[][],
  leftGrid?: readonly number[][]
): { min: number; max: number } {
  const depthCount = topGrid.length;
  const colCount = topGrid[0]?.length ?? 0;

  // 从 frontGrid 计算每列目标高度
  const frontHeights: number[] = Array.from({ length: colCount }, (_, x) => {
    let h = 0;
    for (let r = 0; r < frontGrid.length; r += 1) {
      if (frontGrid[r]?.[x] === 1) {
        h = Math.max(h, frontGrid.length - r);
      }
    }
    return h;
  });

  // 从可选 leftGrid 计算每行纵深目标高度
  const leftHeights: number[] | null = leftGrid
    ? Array.from({ length: depthCount }, (_, y) => {
        let h = 0;
        for (let r = 0; r < leftGrid.length; r += 1) {
          if (leftGrid[r]?.[y] === 1) {
            h = Math.max(h, leftGrid.length - r);
          }
        }
        return h;
      })
    : null;

  const activePositions: Array<{ x: number; y: number; cap: number }> = [];
  for (let y = 0; y < depthCount; y += 1) {
    for (let x = 0; x < colCount; x += 1) {
      if (topGrid[y]?.[x] === 1) {
        const fCap = frontHeights[x] ?? 0;
        const lCap = leftHeights ? (leftHeights[y] ?? 0) : fCap;
        activePositions.push({ x, y, cap: Math.min(fCap, lCap) });
      }
    }
  }

  let minSum = Number.POSITIVE_INFINITY;
  let maxSum = 0;

  const colMax = Array<number>(colCount).fill(0);
  const rowMax = Array<number>(depthCount).fill(0);

  function dfs(idx: number, currentSum: number) {
    if (idx === activePositions.length) {
      for (let x = 0; x < colCount; x += 1) {
        if (colMax[x] !== frontHeights[x]) return;
      }
      if (leftHeights) {
        for (let y = 0; y < depthCount; y += 1) {
          if (rowMax[y] !== leftHeights[y]) return;
        }
      }
      if (currentSum < minSum) minSum = currentSum;
      if (currentSum > maxSum) maxSum = currentSum;
      return;
    }

    const pos = activePositions[idx]!;
    const prevColMax = colMax[pos.x]!;
    const prevRowMax = rowMax[pos.y]!;

    for (let h = 1; h <= pos.cap; h += 1) {
      colMax[pos.x] = Math.max(prevColMax, h);
      rowMax[pos.y] = Math.max(prevRowMax, h);
      dfs(idx + 1, currentSum + h);
    }

    colMax[pos.x] = prevColMax;
    rowMax[pos.y] = prevRowMax;
  }

  dfs(0, 0);
  return {
    min: Number.isFinite(minSum) ? minSum : 0,
    max: maxSum
  };
}

/**
 * 专项二纯函数 1：计算二维坐标点关于竖直对称轴 x = axisX 的精确镜像点
 */
export function mirrorPointAcrossAxis(
  point: readonly [number, number],
  axisX: number
): [number, number] {
  return [2 * axisX - point[0], point[1]];
}

/**
 * 专项二纯函数 2：计算平移拼合后的规则长方形面积
 * - cut-paste：割补平移拼成 rectWidth × rectHeight
 * - cross-path：草坪平移消去纵横小路后的 (totalWidth - verticalPathWidth) × (totalHeight - horizontalPathWidth)
 */
export function computeShiftedRectArea(spec: ShiftedRectAreaSpec): number {
  if (spec.mode === 'cut-paste') {
    return spec.rectWidth * spec.rectHeight;
  }
  const effectiveW = Math.max(0, spec.totalWidth - spec.verticalPathWidth);
  const effectiveH = Math.max(0, spec.totalHeight - spec.horizontalPathWidth);
  return effectiveW * effectiveH;
}

export interface BookingCandidate {
  bigCount: number;
  smallCount: number;
  totalSeats: number;
  emptySeats: number;
  totalCost: number;
  label: string;
}

export interface OptimalBookingResult {
  minCost: number;
  bestBigCount: number;
  bestSmallCount: number;
  totalSeats: number;
  emptySeats: number;
  /** 仅购票模式返回：入团成人数 / 入团儿童数 / 单买成人数 / 单买儿童数 */
  ticketSplit?: {
    groupAdults: number;
    groupChildren: number;
    singleAdults: number;
    singleChildren: number;
  };
  allCandidates: BookingCandidate[];
}

/**
 * 专项三纯函数：穷举验算租船/租车与景区买票的全局最省钱方案
 */
export function solveOptimalBooking(config: BookingConfig): OptimalBookingResult {
  if (config.kind === 'vehicle') {
    const maxBig = Math.ceil(config.totalPeople / config.bigSeats);
    const candidates: BookingCandidate[] = [];

    for (let big = 0; big <= maxBig; big += 1) {
      const remaining = Math.max(0, config.totalPeople - big * config.bigSeats);
      const small = Math.ceil(remaining / config.smallSeats);
      const totalSeats = big * config.bigSeats + small * config.smallSeats;
      const emptySeats = totalSeats - config.totalPeople;
      const totalCost = big * config.bigPrice + small * config.smallPrice;
      candidates.push({
        bigCount: big,
        smallCount: small,
        totalSeats,
        emptySeats,
        totalCost,
        label: `${big}${config.unitName}${config.bigLabel} + ${small}${config.unitName}${config.smallLabel}`
      });
    }

    let best = candidates[0]!;
    for (const c of candidates) {
      if (
        c.totalCost < best.totalCost ||
        (c.totalCost === best.totalCost && c.emptySeats < best.emptySeats)
      ) {
        best = c;
      }
    }

    return {
      minCost: best.totalCost,
      bestBigCount: best.bigCount,
      bestSmallCount: best.smallCount,
      totalSeats: best.totalSeats,
      emptySeats: best.emptySeats,
      allCandidates: candidates
    };
  }

  // 景区买票模式：穷举所有合法团体人数（0 或 >= groupMinPeople）的成人/儿童入团分配
  const totalPeople = config.adultCount + config.childCount;
  const candidates: BookingCandidate[] = [];
  let bestCost = Number.POSITIVE_INFINITY;
  let bestSplit = {
    groupAdults: 0,
    groupChildren: 0,
    singleAdults: config.adultCount,
    singleChildren: config.childCount
  };

  for (let gAdult = 0; gAdult <= config.adultCount; gAdult += 1) {
    for (let gChild = 0; gChild <= config.childCount; gChild += 1) {
      const groupSize = gAdult + gChild;
      if (groupSize > 0 && groupSize < config.groupMinPeople) continue;

      const sAdult = config.adultCount - gAdult;
      const sChild = config.childCount - gChild;
      const cost =
        groupSize * config.groupPrice +
        sAdult * config.adultPrice +
        sChild * config.childPrice;

      candidates.push({
        bigCount: groupSize,
        smallCount: sAdult + sChild,
        totalSeats: totalPeople,
        emptySeats: 0,
        totalCost: cost,
        label:
          groupSize === 0
            ? `全散客（${sAdult}成人+${sChild}儿童）`
            : groupSize === totalPeople
              ? `全团体（${groupSize}人）`
              : `混搭（${groupSize}人团体+${sAdult}成人+${sChild}儿童）`
      });

      if (cost < bestCost) {
        bestCost = cost;
        bestSplit = {
          groupAdults: gAdult,
          groupChildren: gChild,
          singleAdults: sAdult,
          singleChildren: sChild
        };
      }
    }
  }

  const bestGroupSize = bestSplit.groupAdults + bestSplit.groupChildren;
  return {
    minCost: bestCost,
    bestBigCount: bestGroupSize,
    bestSmallCount: totalPeople - bestGroupSize,
    totalSeats: totalPeople,
    emptySeats: 0,
    ticketSplit: bestSplit,
    allCandidates: candidates
  };
}

/** 统一数学真值计算器：由关卡 visual 结构推导精确答案（供单测 100% 校验） */
export function computeSpatialTruthValue(visual: SpatialVisualSpec): number {
  switch (visual.kind) {
    case 'views-single': {
      const grid = projectVoxelsToView(visual.voxels, visual.targetView);
      return countProjectionCells(grid);
    }
    case 'views-compare': {
      const firstId = visual.matchingPair[0];
      const matchModel = visual.models.find((m) => m.id === firstId)!;
      const grid = projectVoxelsToView(matchModel.voxels, visual.targetView);
      return countProjectionCells(grid);
    }
    case 'views-deduce': {
      const bounds = solveVoxelCountBounds(
        visual.topGrid,
        visual.frontGrid,
        visual.leftGrid
      );
      return visual.objective === 'min' ? bounds.min : bounds.max;
    }
    case 'symmetry-grid': {
      const target = visual.targetPoints[visual.focusTargetIndex]!;
      const mirrored = mirrorPointAcrossAxis(target.point, visual.axisX);
      if (visual.questionMode === 'pair-distance') {
        return Math.abs(mirrored[0] - target.point[0]);
      }
      return mirrored[0];
    }
    case 'symmetry-axes': {
      return visual.shapes
        .filter((s) => s.includedInSum)
        .reduce((sum, s) => sum + s.axisCount, 0);
    }
    case 'translation-area': {
      return computeShiftedRectArea(visual.spec);
    }
    case 'strategy-booking': {
      return solveOptimalBooking(visual.config).minCost;
    }
  }
}

// ==================== 15 关精选题库构建 ====================

// 专项一积木定义（实时计算投影，不手写死二维网格）
const VIEW1_VOXELS: readonly VoxelCoord[] = [
  [0, 0, 0],
  [1, 0, 0],
  [2, 0, 0],
  [1, 1, 0],
  [0, 0, 1],
  [2, 0, 1]
];
const VIEW1_FRONT = projectVoxelsToView(VIEW1_VOXELS, 'front');
const VIEW1_WRONG_FLAT: number[][] = [
  [1, 1, 1],
  [1, 1, 1]
];
const VIEW1_WRONG_SINGLE_PEAK: number[][] = [
  [0, 1, 0],
  [1, 1, 1]
];

const VIEW2_VOXELS: readonly VoxelCoord[] = [
  [0, 0, 0],
  [1, 0, 0],
  [2, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
  [0, 0, 2]
];
const VIEW2_LEFT = projectVoxelsToView(VIEW2_VOXELS, 'left');
const VIEW2_WRONG_MIRROR: number[][] = [
  [0, 1],
  [0, 1],
  [1, 1]
];
const VIEW2_WRONG_TWO_HIGH: number[][] = [
  [1, 0],
  [1, 1],
  [1, 1]
];

const VIEW3_MODEL_1: ViewCompareModel = {
  id: 'm1',
  label: '①号搭法',
  voxels: [
    [0, 0, 0],
    [1, 0, 0],
    [2, 0, 0],
    [0, 1, 0]
  ]
};
const VIEW3_MODEL_2: ViewCompareModel = {
  id: 'm2',
  label: '②号搭法',
  voxels: [
    [0, 0, 0],
    [1, 0, 0],
    [2, 0, 0],
    [2, 1, 0]
  ]
};
const VIEW3_MODEL_3: ViewCompareModel = {
  id: 'm3',
  label: '③号搭法',
  voxels: [
    [0, 0, 0],
    [1, 0, 0],
    [2, 0, 0],
    [0, 0, 1]
  ]
};

const VIEW4_TOP: number[][] = [
  [1, 1, 1],
  [1, 0, 1]
];
const VIEW4_FRONT: number[][] = [
  [1, 0, 1],
  [1, 1, 1]
];
const VIEW4_SAMPLE_MIN: readonly VoxelCoord[] = [
  [0, 0, 0],
  [1, 0, 0],
  [2, 0, 0],
  [0, 1, 0],
  [2, 1, 0],
  [0, 0, 1],
  [2, 0, 1]
];

const VIEW5_TOP: number[][] = [
  [1, 1, 1],
  [1, 1, 0]
];
const VIEW5_FRONT: number[][] = [
  [1, 1, 0],
  [1, 1, 1]
];
const VIEW5_LEFT: number[][] = [
  [1, 1],
  [1, 1]
];
const VIEW5_SAMPLE_MAX: readonly VoxelCoord[] = [
  [0, 0, 0],
  [1, 0, 0],
  [2, 0, 0],
  [0, 1, 0],
  [1, 1, 0],
  [0, 0, 1],
  [1, 0, 1],
  [0, 1, 1],
  [1, 1, 1]
];

export const SPATIAL_STRATEGY_LEVELS: readonly SpatialStrategyLevel[] = [
  // ==================== 专项一：观察物体·三视图投影（5 关） ====================
  {
    id: 'spatial-view-1',
    category: 'views',
    categoryLabel: '四下·观察三视图',
    unitLabel: '四下·观察物体(二)',
    title: '双峰积木城堡·前面投影',
    cardPreview: '6 块积木 · 辨识前面视图',
    story:
      '小羊驼用 6 块小正方体搭了一座「双峰积木城堡」，中间前排凸出一块小台阶。切换视角观察立体城堡，判断从前面看到的平面图形！',
    visual: {
      kind: 'views-single',
      voxels: VIEW1_VOXELS,
      targetView: 'front',
      initialView: 'top'
    },
    assistBtnLabel: '✨ 高亮「前面」观察列高',
    assistActiveLabel: '已点亮前面视线与每列层高',
    step1Prompt: '第 1 步：如果站在正前方平视这座城堡，看到的平面图形是哪一个？',
    // 正确索引：0 (A)
    step1Options: [
      {
        id: 'a',
        label: '两头各高 2 层、中间高 1 层的凹字形',
        isCorrect: true,
        feedback: '判断精准！前面看只取决于每列最高几层，中间前后两块重合只算 1 格。',
        gridPreview: VIEW1_FRONT
      },
      {
        id: 'b',
        label: '3 列全都是 2 层高的满格长方形',
        isCorrect: false,
        feedback: '再仔细看看中间那一列：前面多出的那块在第 1 层，并没有叠到第 2 层哦。',
        gridPreview: VIEW1_WRONG_FLAT
      },
      {
        id: 'c',
        label: '只有中间高 2 层的山峰形',
        isCorrect: false,
        feedback: '高起来的两座小塔在最左列和最右列，中间反而只有 1 层高。',
        gridPreview: VIEW1_WRONG_SINGLE_PEAK
      }
    ],
    step2Label: '从前面看到的平面图中，共有几个小正方形？',
    step2Unit: '个',
    step2Placeholder: '输入前面看到的小正方形个数',
    answerValue: countProjectionCells(VIEW1_FRONT),
    answerText: String(countProjectionCells(VIEW1_FRONT)),
    verifiedFormula: '前面 3 列层高分别为 2、1、2 → 共看到 5 个小正方形',
    stars: 2,
    step1ErrorTag: '四下-三视图前面投影辨识偏差',
    step2ErrorTag: '四下-三视图未扣除前后遮挡格',
    hint: '前面观察时，前后排在同一列的积木会重叠成一个格子，把左、中、右三列各自最高的层数相加即可。',
    commonMistakes: [
      {
        value: 6,
        feedback: '6 是积木总块数！中间前排凸出的那一块被后面的积木挡住重合了，从前面只能看到 1 格哦。'
      },
      {
        value: 4,
        feedback: '少算了一格！底层 3 列全能看到，加上左、右两列各自多出的第 2 层，再数一次。'
      }
    ],
    breakdownSteps: [
      '从前面观察立体图形时，视线沿前后方向穿过，每列只看「最高有几层」。',
      '左列最高 2 层、中列最高 1 层（前后两块重叠）、右列最高 2 层，合起来是 2 + 1 + 2 = 5 个小正方形。'
    ]
  },

  {
    id: 'spatial-view-2',
    category: 'views',
    categoryLabel: '四下·观察三视图',
    unitLabel: '四下·观察物体(二)',
    title: '阶梯观景塔·左面投影',
    cardPreview: '3 层高塔 · 辨识左面视图',
    story:
      '星岛港口建了一座 6 块积木搭成的「阶梯观景塔」，后排有一座 3 层灯塔，前排左边放着 1 块底座。从左面望过去，会看到什么图形？',
    visual: {
      kind: 'views-single',
      voxels: VIEW2_VOXELS,
      targetView: 'left',
      initialView: 'front'
    },
    assistBtnLabel: '✨ 高亮「左面」后排与前排',
    assistActiveLabel: '已标出左面视角：左为后排、右为前排',
    step1Prompt: '第 1 步：站在左侧向右平视，记住「左对应后排、右对应前排」，看到的平面图是哪一个？',
    // 正确索引：1 (B)
    step1Options: [
      {
        id: 'a',
        label: '左列 1 层、右列 3 层的反 L 形',
        isCorrect: false,
        feedback: '方向镜像反啦！从左面看时，后排在你的左手边，3 层高塔应该靠左。',
        gridPreview: VIEW2_WRONG_MIRROR
      },
      {
        id: 'b',
        label: '左列 3 层、右列 1 层的正 L 形',
        isCorrect: true,
        feedback: '空间感满分！后排（左侧）最高 3 层，前排（右侧）最高 1 层，正是正 L 形。',
        gridPreview: VIEW2_LEFT
      },
      {
        id: 'c',
        label: '左列 3 层、右列 2 层的阶梯形',
        isCorrect: false,
        feedback: '前排只有底层的 1 块积木，没有叠到第 2 层，再核对右边那一列。',
        gridPreview: VIEW2_WRONG_TWO_HIGH
      }
    ],
    step2Label: '从左面看到的平面图中，共有几个小正方形？',
    step2Unit: '个',
    step2Placeholder: '输入左面看到的小正方形个数',
    answerValue: countProjectionCells(VIEW2_LEFT),
    answerText: String(countProjectionCells(VIEW2_LEFT)),
    verifiedFormula: '左面看后排最高 3 层 + 前排最高 1 层 = 4 个小正方形',
    stars: 2,
    step1ErrorTag: '四下-左视图前后左右方向混淆',
    step2ErrorTag: '四下-左视图层数统计错误',
    hint: '从左向右看时，左右排成一行的积木会前后重合，只需把「后排最高层数」与「前排最高层数」相加。',
    commonMistakes: [
      {
        value: 6,
        feedback: '6 是积木总数！后排横着摆的 3 块底层积木从左面看完全排成一条线，只露出最左端 1 格。'
      },
      {
        value: 5,
        feedback: '前排只有 1 层高哦，把后排最高层数和前排最高层数再加一次。'
      }
    ],
    breakdownSteps: [
      '从左面看，左手边对应立体图形的「后排」，右手边对应「前排」。',
      '后排最高 3 层（底层横向 3 块重合为 1 格），前排最高 1 层，共看到 3 + 1 = 4 个小正方形。'
    ]
  },

  {
    id: 'spatial-view-3',
    category: 'views',
    categoryLabel: '四下·观察三视图',
    unitLabel: '四下·观察物体(二)',
    title: '双胞胎积木阵·同方向对比',
    cardPreview: '3 种搭法 · 找出前面相同的双胞胎',
    story:
      '三位建筑师各用 4 块小正方体搭出了①号、②号、③号三种不同的造型。切换视角观察并找出哪两种搭法从「前面」看完全相同！',
    visual: {
      kind: 'views-compare',
      models: [VIEW3_MODEL_1, VIEW3_MODEL_2, VIEW3_MODEL_3],
      targetView: 'front',
      matchingPair: ['m1', 'm2']
    },
    assistBtnLabel: '✨ 点亮三种搭法前面轮廓线',
    assistActiveLabel: '已标出三种搭法每列最高层数',
    step1Prompt: '第 1 步：哪两个不同的积木搭法，从「前面」看到的平面形状完全相同？',
    // 正确索引：2 (C)
    step1Options: [
      {
        id: 'a',
        label: '①号搭法和③号搭法',
        isCorrect: false,
        feedback: '看看③号最左列：它往上叠了第 2 层，而①号三列都只有 1 层高，前面看不一样哦。'
      },
      {
        id: 'b',
        label: '②号搭法和③号搭法',
        isCorrect: false,
        feedback: '②号只有 1 层高，③号左边凸出 2 层高，从前面一眼就能看出不同。'
      },
      {
        id: 'c',
        label: '①号搭法和②号搭法',
        isCorrect: true,
        feedback: '火眼金睛！①号和②号多出的第 4 块都藏在底层前排，前面看都是平齐的一横排！'
      }
    ],
    step2Label: '①号和②号从前面看，看到的都是一横排几个小正方形？',
    step2Unit: '个',
    step2Placeholder: '输入前面看到的小正方形个数',
    answerValue: countProjectionCells(projectVoxelsToView(VIEW3_MODEL_1.voxels, 'front')),
    answerText: String(countProjectionCells(projectVoxelsToView(VIEW3_MODEL_1.voxels, 'front'))),
    verifiedFormula: '①号与②号前面均只露出一横排 3 个小正方形（上面看不同）',
    stars: 2,
    step1ErrorTag: '四下-不同物体同方向视图辨识失误',
    step2ErrorTag: '四下-同视图方格数误算成总块数',
    hint: '①号和②号虽然都用了 4 块积木，但有一块放在另一块的正前方被遮住了，数一数横着有几列即可。',
    commonMistakes: [
      {
        value: 4,
        feedback: '4 是总块数！前排多出的那 1 块被它正后方的积木挡住了，从前面看不到 4 格哦。'
      },
      {
        value: 2,
        feedback: '底部后排横着一字排开不止 2 列，仔细数数最下面一行有几列。'
      }
    ],
    breakdownSteps: [
      '从同一方向观察不同形状的物体，看到的平面图形可能完全相同（如①号和②号从前面看都是 1×3 横条）。',
      '要区分①号和②号，需要换到「上面」观察：它们的俯视图明显不同。'
    ]
  },

  {
    id: 'spatial-view-4',
    category: 'views',
    categoryLabel: '四下·观察三视图',
    unitLabel: '四下·观察物体(二)',
    title: '神秘塔楼·反推最少几块',
    cardPreview: '已知上面 + 前面 · 求最少块数',
    story:
      '小羊驼藏起了一座神秘积木塔，只给你看它从「上面」和「前面」拍下的两张投影照片。想一想：搭出这座塔最少需要几块小正方体？',
    visual: {
      kind: 'views-deduce',
      objective: 'min',
      topGrid: VIEW4_TOP,
      frontGrid: VIEW4_FRONT,
      sampleOptimalVoxels: VIEW4_SAMPLE_MIN
    },
    assistBtnLabel: '✨ 在底盘标出每列目标层高',
    assistActiveLabel: '已标出 5 个底位与每列需达层高',
    step1Prompt: '第 1 步：要让小正方体总块数「最少」，正确的反推搭法策略是什么？',
    // 正确索引：0 (A)
    step1Options: [
      {
        id: 'a',
        label: '先按上面图铺满底层 5 个底位，再在左列、右列各挑 1 个底位叠高 1 层',
        isCorrect: true,
        feedback: '太聪明了！每列只要有 1 个底位达到前面图要求的高度，同列其余底位保持 1 层就最省块！'
      },
      {
        id: 'b',
        label: '把左列和右列的全部底位都叠到 2 层高',
        isCorrect: false,
        feedback: '全叠到 2 层得到的是「最多」需要几块，题目求的是「最少」哦！'
      },
      {
        id: 'c',
        label: '直接把上面图方格数和前面图方格数全部加起来',
        isCorrect: false,
        feedback: '上面图和前面图会把底层的同一批积木重复数两遍，不能直接相加。'
      }
    ],
    step2Label: '搭成这座神秘塔楼，最少需要几块小正方体？',
    step2Unit: '块',
    step2Placeholder: '输入最少需要的小正方体块数',
    answerValue: solveVoxelCountBounds(VIEW4_TOP, VIEW4_FRONT).min,
    answerText: String(solveVoxelCountBounds(VIEW4_TOP, VIEW4_FRONT).min),
    verifiedFormula: '底层 5 块 + 左列补高 1 块 + 右列补高 1 块 = 最少 7 块',
    stars: 3,
    step1ErrorTag: '四下-三视图反推最少策略混淆',
    step2ErrorTag: '四下-三视图反推最少块数计算偏差',
    hint: '「上面图」决定底层必须铺几块（5 块），再看「前面图」有几列需要达到第 2 层，每列只需加 1 块即可撑起高度。',
    commonMistakes: [
      {
        value: 9,
        feedback: '9 块是「最多」需要几块！左列和右列各有 2 个底位，求最少时每列只需在其中 1 个底位上加高。'
      },
      {
        value: 5,
        feedback: '5 块只能铺满第 1 层，那样从前面看全都是 1 层高，撑不起左右两边的第 2 层哦。'
      },
      {
        value: 10,
        feedback: '不能把上面 5 格和前面 5 格直接相加，因为底层积木同时出现在两张照片里！'
      }
    ],
    breakdownSteps: [
      '口诀「上面定底盘，前面定列高」：上面图有 5 格，说明第 1 层必有 5 块。',
      '前面图显示左列和右列最高都是 2 层，要使总数最少，每列只挑 1 个底位再放 1 块，共 5 + 1 + 1 = 7 块。'
    ]
  },

  {
    id: 'spatial-view-5',
    category: 'views',
    categoryLabel: '四下·观察三视图',
    unitLabel: '四下·观察物体(二)',
    title: '全满城堡·三视图反推最多',
    cardPreview: '已知三视图 · 求最多块数',
    story:
      '这次三张照片（上面、前面、左面）全部齐备！如果允许尽可能多放积木、且不改变任何一张照片的形状，最多能用几块小正方体？',
    visual: {
      kind: 'views-deduce',
      objective: 'max',
      topGrid: VIEW5_TOP,
      frontGrid: VIEW5_FRONT,
      leftGrid: VIEW5_LEFT,
      sampleOptimalVoxels: VIEW5_SAMPLE_MAX
    },
    assistBtnLabel: '✨ 标出每个底位的最高上限',
    assistActiveLabel: '已标出每格允许叠放的最高层数',
    step1Prompt: '第 1 步：要算出「最多」能放几块，每个有底座的格子该怎么填数？',
    // 正确索引：1 (B)
    step1Options: [
      {
        id: 'a',
        label: '6 个底盘格子全部叠满 2 层高',
        isCorrect: false,
        feedback: '看清「上面图」哦：前排最右角是空的没有底座，而且最右列从前面看只有 1 层高！'
      },
      {
        id: 'b',
        label: '只在上面图有方格的 5 个底位上，按前面和左面允许的较小高度叠满',
        isCorrect: true,
        feedback: '完全掌握精髓！每个有底的格子取「该列前面高度」与「该行左面高度」的上限叠满，就是最多块数！'
      },
      {
        id: 'c',
        label: '左列和中列各只留 1 个底位叠 2 层，其余全放 1 层',
        isCorrect: false,
        feedback: '那样算出来的是「最少」块数，这一关问的是「最多」能放几块！'
      }
    ],
    step2Label: '满足三视图的全部条件，最多能用几块小正方体？',
    step2Unit: '块',
    step2Placeholder: '输入最多能用的小正方体块数',
    answerValue: solveVoxelCountBounds(VIEW5_TOP, VIEW5_FRONT, VIEW5_LEFT).max,
    answerText: String(solveVoxelCountBounds(VIEW5_TOP, VIEW5_FRONT, VIEW5_LEFT).max),
    verifiedFormula: '后排 2 + 2 + 1 = 5 块，前排 2 + 2 + 0 = 4 块 → 最多 9 块',
    stars: 3,
    step1ErrorTag: '四下-三视图反推最多策略失误',
    step2ErrorTag: '四下-三视图反推最多块数漏看空位或列高',
    hint: '先在上面图的 5 个底位里逐格填上限：左列与中列最高能叠 2 层，最右列只能放 1 层，把 5 个格子的数加起来。',
    commonMistakes: [
      {
        value: 7,
        feedback: '7 块是「最少」需要几块！求最多时，左列和中列前排两个底位也能叠满 2 层哦。'
      },
      {
        value: 10,
        feedback: '最右列从前面看只有 1 层高，不能叠成 2 层，多算了 1 块！'
      },
      {
        value: 12,
        feedback: '前排最右角在「上面图」里是空的，一块都不能放，而且最右列最高只能 1 层。'
      }
    ],
    breakdownSteps: [
      '「上面图」有 5 个底位（前排右角空着）：后排 3 格、前排左中 2 格。',
      '结合前面图（列高 2, 2, 1）和左面图（行高 2, 2），5 个底位上限依次是后排 2、2、1，前排 2、2，相加得最多 9 块。'
    ]
  },

  // ==================== 专项二：轴对称与平移面积（5 关） ====================
  {
    id: 'spatial-sym-1',
    category: 'symmetry',
    categoryLabel: '四下·轴对称与平移',
    unitLabel: '四下·图形的运动(二)',
    title: '蝴蝶翅膀·对称点间距',
    cardPreview: '点击对称格 + 折叠校验',
    story:
      '方格纸上画了半只蝴蝶翅膀，红色虚线是对称轴。在右侧方格点亮对应对称点，并开启「折叠校验」观察：点 A 到对称轴有 3 格，那么 A 与它的对称点 A′ 一共相距几格？',
    visual: {
      kind: 'symmetry-grid',
      cols: 10,
      rows: 6,
      axisX: 5,
      leftShapePoints: [
        [5, 1],
        [2, 2],
        [3, 3],
        [1, 4],
        [5, 5]
      ],
      targetPoints: [
        { label: 'A', point: [2, 2] },
        { label: 'B', point: [1, 4] }
      ],
      questionMode: 'pair-distance',
      focusTargetIndex: 0
    },
    assistBtnLabel: '🪞 开启折叠校验动画',
    assistActiveLabel: '已展开镜像折叠校验',
    step1Prompt: '第 1 步：关于对称点 A 和 A′ 与红色对称轴的关系，哪一种说法完全正确？',
    // 正确索引：2 (C)
    step1Options: [
      {
        id: 'a',
        label: 'A′ 应该画在对称轴右侧第 2 格，比 A 更靠近对称轴',
        isCorrect: false,
        feedback: '对折后左右两边要完全重合，两个对称点到对称轴的距离必须一模一样！'
      },
      {
        id: 'b',
        label: 'A 和 A′ 不在同一行，A′ 要往下移动 1 格',
        isCorrect: false,
        feedback: '沿竖直对称轴对折时，对称点一定在同一条水平线上（连线垂直于对称轴）。'
      },
      {
        id: 'c',
        label: 'A 和 A′ 到对称轴都是 3 格，且两点连线与对称轴互相垂直',
        isCorrect: true,
        feedback: '轴对称黄金性质牢记于心！左右各 3 格且在同一行，对折后严丝合缝！'
      }
    ],
    step2Label: '点 A 和它的对称点 A′ 之间一共相距几格？',
    step2Unit: '格',
    step2Placeholder: '输入 A 到 A′ 的总格数',
    answerValue: Math.abs(mirrorPointAcrossAxis([2, 2], 5)[0] - 2),
    answerText: String(Math.abs(mirrorPointAcrossAxis([2, 2], 5)[0] - 2)),
    verifiedFormula: 'A 到轴 3 格 + 轴到 A′ 3 格 = 3 × 2 = 6 格',
    stars: 2,
    step1ErrorTag: '四下-轴对称等距垂直性质概念模糊',
    step2ErrorTag: '四下-对称点间距漏乘2',
    hint: '点 A 在对称轴左边 3 格，对称点 A′ 在对称轴右边同样多格，把轴左右两段距离合起来！',
    commonMistakes: [
      {
        value: 3,
        feedback: '3 格只是点 A 到对称轴的距离哦！题目问的是点 A 到对称点 A′ 两点之间的总距离。'
      },
      {
        value: 8,
        feedback: '8 是对称点 A′ 所在的列号，而点 A 在第 2 列，两点相距不是 8 格，重新相减看看。'
      }
    ],
    breakdownSteps: [
      '轴对称图形的核心性质：每组对应点到对称轴的距离相等，且对应点的连线垂直于对称轴。',
      '点 A(2, 2) 到对称轴 x = 5 相距 3 格，所以对称点 A′ 在 (8, 2)，两点相距 3 + 3 = 6 格。'
    ]
  },

  {
    id: 'spatial-sym-2',
    category: 'symmetry',
    categoryLabel: '四下·轴对称与平移',
    unitLabel: '四下·图形的运动(二)',
    title: '对称轴条数大比拼',
    cardPreview: '正方形 + 长方形 + 平行四边形',
    story:
      '方格纸实验室摆出了正方形、长方形、等边三角形和一般平行四边形。逐个点击图形做对折检验，再算一算：正方形、长方形和一般平行四边形的对称轴条数一共是多少条？',
    visual: {
      kind: 'symmetry-axes',
      shapes: [
        { id: 'sq', name: '正方形', axisCount: 4, includedInSum: true, shapeType: 'square' },
        { id: 'rect', name: '长方形', axisCount: 2, includedInSum: true, shapeType: 'rectangle' },
        {
          id: 'para',
          name: '一般平行四边形',
          axisCount: 0,
          includedInSum: true,
          shapeType: 'parallelogram'
        },
        {
          id: 'tri',
          name: '等边三角形(参考)',
          axisCount: 3,
          includedInSum: false,
          shapeType: 'equilateral-triangle'
        }
      ]
    },
    assistBtnLabel: '🪞 展开全部对称轴虚线',
    assistActiveLabel: '已显示所有合法对称轴',
    step1Prompt: '第 1 步：以下关于常见图形对称轴条数的判断，哪一项没有踩坑？',
    // 正确索引：0 (A)
    step1Options: [
      {
        id: 'a',
        label: '正方形 4 条、长方形 2 条，一般平行四边形无论怎么对折都不重合，是 0 条',
        isCorrect: true,
        feedback: '成功避开期末头号大坑！一般平行四边形不是轴对称图形，对称轴为 0 条！'
      },
      {
        id: 'b',
        label: '长方形沿对角线对折也能重合，所以长方形和正方形一样都是 4 条',
        isCorrect: false,
        feedback: '拿一张长方形纸沿对角线折折看：两个尖角会错开露出来，长方形只有 2 条对称轴哦。'
      },
      {
        id: 'c',
        label: '一般平行四边形沿对角线对折可以重合，所以有 2 条对称轴',
        isCorrect: false,
        feedback: '这是四下最高频易错坑！平行四边形剪开旋转能重合，但「对折」不能重合，它是 0 条对称轴。'
      }
    ],
    step2Label: '正方形、长方形与一般平行四边形的对称轴总条数是？',
    step2Unit: '条',
    step2Placeholder: '输入三种图形的对称轴总数',
    answerValue: 4 + 2 + 0,
    answerText: '6',
    verifiedFormula: '正方形 4 条 + 长方形 2 条 + 一般平行四边形 0 条 = 6 条',
    stars: 2,
    step1ErrorTag: '四下-平行四边形或长方形对称轴误判',
    step2ErrorTag: '四下-对称轴条数汇总出错',
    hint: '分别记住三者的合法对折线数量：正方形横竖加两条斜线，长方形只有横竖两条，一般平行四边形一条也没有，相加即可。',
    commonMistakes: [
      {
        value: 8,
        feedback: '多算了 2 条！是不是把一般平行四边形误算成 2 条，或把长方形误算成 4 条啦？'
      },
      {
        value: 9,
        feedback: '题干问的是正方形、长方形和一般平行四边形这三种，不包含旁边的等边三角形哦！'
      }
    ],
    breakdownSteps: [
      '正方形沿横、竖及两条对角线对折都能完全重合，共 4 条对称轴；长方形只有横、竖 2 条。',
      '一般平行四边形对折后无法完全重合，对称轴为 0 条，三者合计 4 + 2 + 0 = 6 条。'
    ]
  },

  {
    id: 'spatial-sym-3',
    category: 'symmetry',
    categoryLabel: '四下·轴对称与平移',
    unitLabel: '四下·图形的运动(二)',
    title: '城堡屋顶·找对称坐标',
    cardPreview: '轴在第 6 列 · 定位对称点 P′',
    story:
      '画师在方格纸左半边画好了星岛城堡的左侧屋顶，红色对称轴正好落在第 6 列。点击右侧方格点亮塔尖 P′ 与窗角 Q′，算出塔尖对称点 P′ 在第几列！',
    visual: {
      kind: 'symmetry-grid',
      cols: 12,
      rows: 6,
      axisX: 6,
      leftShapePoints: [
        [6, 1],
        [2, 1],
        [4, 3],
        [3, 5],
        [6, 5]
      ],
      targetPoints: [
        { label: 'P', point: [2, 1] },
        { label: 'Q', point: [4, 3] }
      ],
      questionMode: 'mirror-x',
      focusTargetIndex: 0
    },
    assistBtnLabel: '🪞 开启城堡折叠校验',
    assistActiveLabel: '已展开城堡屋顶镜像校验',
    step1Prompt: '第 1 步：塔尖点 P 位于第 2 列，对称轴位于第 6 列，怎么准确算出对称点 P′ 的列号？',
    // 正确索引：1 (B)
    step1Options: [
      {
        id: 'a',
        label: '直接用对称轴列号 6 加上点 P 的列号 2',
        isCorrect: false,
        feedback: '2 是点 P 到最左边的距离，不是到对称轴的距离！要数点 P 到对称轴隔了几格。'
      },
      {
        id: 'b',
        label: '先算 P 到对称轴的距离（6 − 2 = 4 格），再从对称轴第 6 列向右数 4 格',
        isCorrect: true,
        feedback: '精准定位！左边距轴 4 格，右边同样距轴 4 格，一眼锁定对称列号！'
      },
      {
        id: 'c',
        label: '把点 P 的列号 2 乘 2 就得到 P′ 的列号',
        isCorrect: false,
        feedback: '那样点还在对称轴第 6 列的左边呢，对称点应该跨过对称轴落到右侧！'
      }
    ],
    step2Label: '对称点 P′ 位于方格纸的第几列？',
    step2Unit: '列',
    step2Placeholder: '输入 P′ 所在的列号',
    answerValue: mirrorPointAcrossAxis([2, 1], 6)[0],
    answerText: String(mirrorPointAcrossAxis([2, 1], 6)[0]),
    verifiedFormula: '距轴 6 − 2 = 4 格 → P′ 列号 = 6 + 4 = 10 列',
    stars: 2,
    step1ErrorTag: '四下-对称点坐标定位方法错误',
    step2ErrorTag: '四下-对称点列号计算失误',
    hint: '先算出点 P 到对称轴隔了几格（6 减 2），再从对称轴第 6 列往右继续走相同格数。',
    commonMistakes: [
      {
        value: 8,
        feedback: '8 是对称点 Q′ 的列号（6 + 2），或者误把 6 + 2 当成距离啦！塔尖 P 在第 2 列，离轴更远哦。'
      },
      {
        value: 4,
        feedback: '4 是点 P 到对称轴的格数，别忘了从对称轴第 6 列向右加上这 4 格！'
      }
    ],
    breakdownSteps: [
      '先求关键点到对称轴的水平距离：对称轴在第 6 列，点 P 在第 2 列，距离 = 6 − 2 = 4 格。',
      '沿同一行从对称轴向右数 4 格：6 + 4 = 10，所以对称点 P′ 在第 10 列。'
    ]
  },

  {
    id: 'spatial-sym-4',
    category: 'symmetry',
    categoryLabel: '四下·轴对称与平移',
    unitLabel: '四下·图形的运动(二)',
    title: '月牙花坛·一键平移拼面积',
    cardPreview: '不规则弧形花坛 → 6×4 长方形',
    story:
      '花园里有一块左凸右凹的「月牙形」不规则花坛（每小格代表 1 米 × 1 米）。直接数曲线格太难了！点击「一键平移拼合」，把凸出部分平移补进凹口，巧求它的面积！',
    visual: {
      kind: 'translation-area',
      spec: {
        mode: 'cut-paste',
        rectWidth: 6,
        rectHeight: 4,
        unitLabel: '平方米',
        shapeVariant: 'crescent-garden'
      }
    },
    assistBtnLabel: '✨ 一键平移拼合花坛',
    assistActiveLabel: '已平移拼合成规则长方形',
    step1Prompt: '第 1 步：把左端凸出的弧形涂色块整体向右平移 6 格补进右端凹口后，图形变成了什么？',
    // 正确索引：2 (C)
    step1Options: [
      {
        id: 'a',
        label: '平移后图形变小了，无法算出原来花坛的面积',
        isCorrect: false,
        feedback: '平移只改变图形的位置，绝不改变图形的大小和面积哦！'
      },
      {
        id: 'b',
        label: '拼成了一个边长 6 米的正方形',
        isCorrect: false,
        feedback: '数一数花坛纵向的高度：它只有 4 格高，不是 6 格高哦。'
      },
      {
        id: 'c',
        label: '拼成了一个长 6 米、宽 4 米的规则长方形，面积和原花坛完全相等',
        isCorrect: true,
        feedback: '化曲为直神操作！平移不改变面积，把不规则弧形直接转化为标准长方形！'
      }
    ],
    step2Label: '这块不规则月牙花坛的面积是多少平方米？',
    step2Unit: '平方米',
    step2Placeholder: '输入拼合后的长方形面积',
    answerValue: computeShiftedRectArea({
      mode: 'cut-paste',
      rectWidth: 6,
      rectHeight: 4,
      unitLabel: '平方米',
      shapeVariant: 'crescent-garden'
    }),
    answerText: '24',
    verifiedFormula: '平移补齐后面积 = 长 6 × 宽 4 = 24 平方米',
    stars: 2,
    step1ErrorTag: '四下-平移割补转化长方形识别失误',
    step2ErrorTag: '四下-平移转化后长方形面积误算成周长',
    hint: '平移拼合后变成一个标准长方形，用拼合后的长（6 米）乘宽（4 米）就是面积。',
    commonMistakes: [
      {
        value: 20,
        feedback: '20 是长方形的周长 (6 + 4) × 2 哦！题目求的是面积，应该用长 × 宽。'
      },
      {
        value: 10,
        feedback: '长方形面积是长 × 宽，不是长 + 宽，再算一次 6 乘 4！'
      }
    ],
    breakdownSteps: [
      '观察发现左端凸出的半圆弧与右端凹进的缺口形状、大小完全相同。',
      '把左端凸出部分向右平移 6 格补入右端，面积不变，拼成长 6 米、宽 4 米的长方形，面积 = 6 × 4 = 24 平方米。'
    ]
  },

  {
    id: 'spatial-sym-5',
    category: 'symmetry',
    categoryLabel: '四下·轴对称与平移',
    unitLabel: '四下·图形的运动(二)',
    title: '阳光草坪·十字小路平移消去',
    cardPreview: '12m×8m 草坪 · 宽 2m 十字小路',
    story:
      '一块长 12 米、宽 8 米的长方形草坪中间修了一条宽 2 米的竖小路和一条宽 2 米的横小路，把草坪分成 4 块。点击「一键平移消去小路」，把 4 块草坪挤到一起求绿化面积！',
    visual: {
      kind: 'translation-area',
      spec: {
        mode: 'cross-path',
        totalWidth: 12,
        totalHeight: 8,
        verticalPathWidth: 2,
        horizontalPathWidth: 2,
        unitLabel: '平方米'
      }
    },
    assistBtnLabel: '✨ 一键平移消去十字小路',
    assistActiveLabel: '已将 4 块草坪拼成完整新长方形',
    step1Prompt: '第 1 步：把 4 块草坪向左上平移合并、把两条小路挤到边上后，新草坪的长和宽怎样求？',
    // 正确索引：0 (A)
    step1Options: [
      {
        id: 'a',
        label: '新长 = 原长 12 − 竖路宽 2，新宽 = 原宽 8 − 横路宽 2，直接相乘即可',
        isCorrect: true,
        feedback: '教科书级秒杀法！平移拼合后彻底消除了十字路口重复减去的烦恼！'
      },
      {
        id: 'b',
        label: '直接用大草坪面积减去两条整路面积（12×8 − 12×2 − 8×2），不用补回交叉处',
        isCorrect: false,
        feedback: '小心陷阱！横竖两条路在十字路口重叠了一块 2×2 的小正方形，直接相减会多减一次！'
      },
      {
        id: 'c',
        label: '长和宽各减 2 米后，再额外减去中间交叉的 4 平方米',
        isCorrect: false,
        feedback: '平移拼成新长方形后，交叉小正方形已经被自然挤出去了，千万不能再重复减哦！'
      }
    ],
    step2Label: '去掉十字小路后，实际绿化草坪的总面积是多少平方米？',
    step2Unit: '平方米',
    step2Placeholder: '输入实际草坪面积',
    answerValue: computeShiftedRectArea({
      mode: 'cross-path',
      totalWidth: 12,
      totalHeight: 8,
      verticalPathWidth: 2,
      horizontalPathWidth: 2,
      unitLabel: '平方米'
    }),
    answerText: '60',
    verifiedFormula: '平移合拼新草坪：(12 − 2) × (8 − 2) = 10 × 6 = 60 平方米',
    stars: 3,
    step1ErrorTag: '四下-十字小路平移消路策略误判',
    step2ErrorTag: '四下-十字小路面积重复扣除交叉块',
    hint: '平移把两条小路移到最右边和最底边后，剩下一块完整长方形：长变成 12 减 2，宽变成 8 减 2，把新长和新宽相乘。',
    commonMistakes: [
      {
        value: 56,
        feedback: '56 是把十字路口重叠的 2×2=4 平方米减了两次（96 − 24 − 16 = 56）！用平移拼合法 (12−2)×(8−2) 就不易错。'
      },
      {
        value: 96,
        feedback: '96 是包含两条小路在内的整块大草坪面积，记得去掉小路宽度再算哦！'
      },
      {
        value: 32,
        feedback: '32 是拼合后新草坪的周长，不是面积，用新长 × 新宽再算一次！'
      }
    ],
    breakdownSteps: [
      '把右侧草坪左移 2 米、把下侧草坪上移 2 米，4 块草坪无缝拼合成一块新长方形。',
      '新长方形的长 = 12 − 2 = 10 米，宽 = 8 − 2 = 6 米，面积 = 10 × 6 = 60 平方米。'
    ]
  },

  // ==================== 专项三：租船与买票最省钱方案（5 关） ====================
  {
    id: 'spatial-opt-1',
    category: 'strategy',
    categoryLabel: '四下·租船买票策略',
    unitLabel: '四下·四则运算(租船问题)',
    title: '翠湖划船·消空位最省钱',
    cardPreview: '32 人 · 大船 6 座 30 元 / 小船 4 座 24 元',
    story:
      '四年级 32 名同学去翠湖划船：大船限乘 6 人、租金 30 元；小船限乘 4 人、租金 24 元。先在下方「调船台」用 − / + 试试不同组合的空座与总租金，找出最省钱的方案！',
    visual: {
      kind: 'strategy-booking',
      config: {
        kind: 'vehicle',
        totalPeople: 32,
        bigLabel: '大船',
        smallLabel: '小船',
        bigSeats: 6,
        bigPrice: 30,
        smallSeats: 4,
        smallPrice: 24,
        unitName: '条',
        initialBigCount: 6,
        initialSmallCount: 0
      }
    },
    assistBtnLabel: '💡 显示两种船的单人租金',
    assistActiveLabel: '大船 5 元/人 · 小船 6 元/人',
    step1Prompt: '第 1 步：做租船最省钱决策时，正确的两步思考顺序是？',
    // 正确索引：1 (B)
    step1Options: [
      {
        id: 'a',
        label: '小船总价 24 元比 30 元便宜，所以全租小船最省钱',
        isCorrect: false,
        feedback: '不能只比整条船租金，要比「平均每人几元」！小船每人 6 元，比大船每人 5 元更贵哦。'
      },
      {
        id: 'b',
        label: '先算单人租金发现大船更便宜，先尽量多租大船，再把余下空位调换成小船凑满',
        isCorrect: true,
        feedback: '租船策略标准答案！「先比单价选大船，再调空座少浪费」，4 大 2 小正好 32 座零空座！'
      },
      {
        id: 'c',
        label: '租 6 条大船最省心，反正多出 4 个空座也不花钱',
        isCorrect: false,
        feedback: '空座也是花钱租下来的！退掉大船调整成大小船搭配，能省下不少钱呢。'
      }
    ],
    step2Label: '32 人划船最省钱一共需要租金多少元？',
    step2Unit: '元',
    step2Placeholder: '输入最省钱总租金',
    answerValue: solveOptimalBooking({
      kind: 'vehicle',
      totalPeople: 32,
      bigLabel: '大船',
      smallLabel: '小船',
      bigSeats: 6,
      bigPrice: 30,
      smallSeats: 4,
      smallPrice: 24,
      unitName: '条',
      initialBigCount: 6,
      initialSmallCount: 0
    }).minCost,
    answerText: '168',
    verifiedFormula: '最优：4 条大船 + 2 条小船（32 座 0 空位）= 120 + 48 = 168 元',
    stars: 2,
    step1ErrorTag: '四下-租船未先比较单人成本',
    step2ErrorTag: '四下-租船未调整空座得出次优总价',
    hint: '5 条大船加 1 条小船还空 2 座，试着在调船台把大船减 1 条、小船加 1 条，看看正好坐满 32 人要花多少钱！',
    commonMistakes: [
      {
        value: 174,
        feedback: '174 元是 5 大 1 小（空 2 座）的租金！试着再少租 1 条大船、多租 1 条小船消除空座，还能更便宜！'
      },
      {
        value: 180,
        feedback: '180 元是全租 6 条大船（空 4 座）的费用，调船台里把大船减到 4 条配 2 条小船试试！'
      },
      {
        value: 192,
        feedback: '192 元是全租 8 条小船的费用，小船每人 6 元太贵了，要尽量多租大船！'
      }
    ],
    breakdownSteps: [
      '比较单人租金：大船 30 ÷ 6 = 5 元/人，小船 24 ÷ 4 = 6 元/人，优先多租大船。',
      '32 ÷ 6 = 5 条余 2 人：若租 5 大 1 小要 174 元（空 2 座）；调整为 4 大 2 小，4×6 + 2×4 = 32 人无空座，仅需 4×30 + 2×24 = 168 元。'
    ]
  },

  {
    id: 'spatial-opt-2',
    category: 'strategy',
    categoryLabel: '四下·租船买票策略',
    unitLabel: '四下·四则运算(租船问题)',
    title: '研学大巴·正好坐满方案',
    cardPreview: '38 人 · 大巴 8 座 160 元 / 中巴 6 座 132 元',
    story:
      '科技社团 38 人外出研学：大巴车限乘 8 人、车费 160 元；中巴车限乘 6 人、车费 132 元。动手调配大巴和中巴的数量，找出花钱最少且不浪费座位的方案！',
    visual: {
      kind: 'strategy-booking',
      config: {
        kind: 'vehicle',
        totalPeople: 38,
        bigLabel: '大巴',
        smallLabel: '中巴',
        bigSeats: 8,
        bigPrice: 160,
        smallSeats: 6,
        smallPrice: 132,
        unitName: '辆',
        initialBigCount: 5,
        initialSmallCount: 0
      }
    },
    assistBtnLabel: '💡 显示两种车的单人车费',
    assistActiveLabel: '大巴 20 元/人 · 中巴 22 元/人',
    step1Prompt: '第 1 步：比较两种车的单人车费后，面对 38 人应该怎样调整最划算？',
    // 正确索引：2 (C)
    step1Options: [
      {
        id: 'a',
        label: '中巴每辆 132 元更便宜，全租中巴最省钱',
        isCorrect: false,
        feedback: '算一下单人车费：大巴 160 ÷ 8 = 20 元/人，中巴 132 ÷ 6 = 22 元/人，大巴更划算！'
      },
      {
        id: 'b',
        label: '全租 5 辆大巴虽然空 2 个座位，但一定比混搭便宜',
        isCorrect: false,
        feedback: '38 = 4 × 8 + 6，把最后 1 辆大巴换成 1 辆中巴正好坐满 38 人，车费立刻少花一截！'
      },
      {
        id: 'c',
        label: '大巴每人 20 元更省钱；38 ÷ 8 = 4 辆余 6 人，这 6 人正好坐满 1 辆中巴零空座',
        isCorrect: true,
        feedback: '调度大师！4 辆大巴坐 32 人，剩下 6 人正好坐满 1 辆中巴，既省单价又零空位！'
      }
    ],
    step2Label: '38 人租车外出最省钱一共需要多少元？',
    step2Unit: '元',
    step2Placeholder: '输入最省钱总车费',
    answerValue: solveOptimalBooking({
      kind: 'vehicle',
      totalPeople: 38,
      bigLabel: '大巴',
      smallLabel: '中巴',
      bigSeats: 8,
      bigPrice: 160,
      smallSeats: 6,
      smallPrice: 132,
      unitName: '辆',
      initialBigCount: 5,
      initialSmallCount: 0
    }).minCost,
    answerText: '772',
    verifiedFormula: '最优：4 辆大巴 + 1 辆中巴（38 座 0 空位）= 640 + 132 = 772 元',
    stars: 2,
    step1ErrorTag: '四下-租车余数匹配车型策略失误',
    step2ErrorTag: '四下-租车总费用加乘计算偏差',
    hint: '先算 4 辆大巴一共几元（4 × 160），再加上 1 辆中巴的 132 元，在调车台验证总人数是否恰好 38 人。',
    commonMistakes: [
      {
        value: 800,
        feedback: '800 元是 5 辆大巴（空 2 座）的费用，余下的 6 人换成 1 辆 132 元的中巴还能省 28 元！'
      },
      {
        value: 924,
        feedback: '924 元是全租 7 辆中巴的费用，大巴单人更便宜，先尽量租大巴哦！'
      }
    ],
    breakdownSteps: [
      '大巴单人 160 ÷ 8 = 20 元，中巴单人 132 ÷ 6 = 22 元，优先租大巴。',
      '38 = 4 × 8 + 6，租 4 辆大巴和 1 辆中巴正好坐满 38 人，总费用 4 × 160 + 132 = 772 元。'
    ]
  },

  {
    id: 'spatial-opt-3',
    category: 'strategy',
    categoryLabel: '四下·租船买票策略',
    unitLabel: '四下·四则运算(租船进阶)',
    title: '反直觉陷阱·空 1 座反更省？',
    cardPreview: '31 人 · 大船 7 座 42 元 / 小船 4 座 32 元',
    story:
      '进阶挑战！31 人去探险：大船限乘 7 人、租金 42 元；小船限乘 4 人、租金 32 元。有人说「1 大 6 小正好 31 座没有空位肯定最省钱」，真是这样吗？在调船台对比看看！',
    visual: {
      kind: 'strategy-booking',
      config: {
        kind: 'vehicle',
        totalPeople: 31,
        bigLabel: '大船',
        smallLabel: '小船',
        bigSeats: 7,
        bigPrice: 42,
        smallSeats: 4,
        smallPrice: 32,
        unitName: '条',
        initialBigCount: 1,
        initialSmallCount: 6
      }
    },
    assistBtnLabel: '💡 对比单人价与空座代价',
    assistActiveLabel: '大船 6 元/人 · 小船 8 元/人（差价大！）',
    step1Prompt: '第 1 步：比较「1 大 6 小（0 空座）」和「4 大 1 小（空 1 座）」，为什么不能盲目追求 0 空座？',
    // 正确索引：0 (A)
    step1Options: [
      {
        id: 'a',
        label: '大船每人仅 6 元而小船高达 8 元，为了凑 0 空座换太多昂贵小船，总价反而贵了一大截',
        isCorrect: true,
        feedback: '大师级洞察！省钱的第一法则是「尽量多用单价低的大船，同时只留最少空座」，绝不能盲目死磕 0 空座！'
      },
      {
        id: 'b',
        label: '只要没有空座位，无论怎么搭配都一定是总价最低的',
        isCorrect: false,
        feedback: '快在调船台试一下 4 大 1 小和 1 大 6 小的总价对比，结果会让你大吃一惊！'
      },
      {
        id: 'c',
        label: '全租 5 条大船最省钱，不需要搭配小船',
        isCorrect: false,
        feedback: '5 条大船要 210 元（空 4 座）；把最后 1 条大船（余 3 人）换成 1 条小船，少空 3 座还更便宜！'
      }
    ],
    step2Label: '31 人探险租船，全局最省钱一共需要多少元？',
    step2Unit: '元',
    step2Placeholder: '输入全局最低租金',
    answerValue: solveOptimalBooking({
      kind: 'vehicle',
      totalPeople: 31,
      bigLabel: '大船',
      smallLabel: '小船',
      bigSeats: 7,
      bigPrice: 42,
      smallSeats: 4,
      smallPrice: 32,
      unitName: '条',
      initialBigCount: 1,
      initialSmallCount: 6
    }).minCost,
    answerText: '200',
    verifiedFormula: '最优：4 条大船 + 1 条小船（32 座空 1 位）= 168 + 32 = 200 元',
    stars: 3,
    step1ErrorTag: '四下-租船盲目追求0空座忽略单价差',
    step2ErrorTag: '四下-租船进阶最优方案计算失误',
    hint: '在调船台把大船调到 4 条、小船调到 1 条，一共 32 座只空 1 座，算出 4×42 + 32 与 1 大 6 小对比！',
    commonMistakes: [
      {
        value: 234,
        feedback: '234 元是 1 大 6 小（0 空座）的总价！大船便宜得多，换成 4 大 1 小（只空 1 座）能省 34 元！'
      },
      {
        value: 210,
        feedback: '210 元是 5 大 0 小（空 4 座），余下的 3 人改坐 1 条小船还能再省 10 元！'
      }
    ],
    breakdownSteps: [
      '大船单价 42 ÷ 7 = 6 元/人，小船 32 ÷ 4 = 8 元/人，大船便宜 2 元/人，必须尽量多租大船。',
      '31 ÷ 7 = 4 条余 3 人：余下 3 人坐 1 条小船（32 元）比坐大船（42 元）便宜，4×42 + 32 = 200 元，远低于 0 空座方案的 234 元。'
    ]
  },

  {
    id: 'spatial-opt-4',
    category: 'strategy',
    categoryLabel: '四下·租船买票策略',
    unitLabel: '四下·四则运算(购票方案)',
    title: '动物园买票·团体还是散客？',
    cardPreview: '6 成人 + 4 儿童 · 成人 150 / 儿童 60 / 团体 100',
    story:
      '6 名成人带 4 名儿童去动物园（共 10 人）。散客票：成人 150 元/人、儿童 60 元/人；团体票（10 人及以上）：每人 100 元。用下方购票台比一比，怎样买票最省钱？',
    visual: {
      kind: 'strategy-booking',
      config: {
        kind: 'ticket',
        adultCount: 6,
        childCount: 4,
        adultPrice: 150,
        childPrice: 60,
        groupPrice: 100,
        groupMinPeople: 10,
        initialGroupAdults: 0,
        initialGroupChildren: 0
      }
    },
    assistBtnLabel: '💡 查看成人与儿童入团盈亏',
    assistActiveLabel: '成人买团票省 50 元 · 儿童买团票多花 40 元',
    step1Prompt: '第 1 步：6 位成人和 4 位儿童正好凑满 10 人，为什么可以直接判断团体票更省钱？',
    // 正确索引：1 (B)
    step1Options: [
      {
        id: 'a',
        label: '儿童票只要 60 元，所以只要队伍里有儿童就一定不能买团体票',
        isCorrect: false,
        feedback: '要看成人多还是儿童多！6 位成人每人省 50 元共省 300 元，4 位儿童每人多花 40 元只多 160 元。'
      },
      {
        id: 'b',
        label: '成人人数较多，每人买团体票省下的 50 元合起来，远超过儿童多花的差价',
        isCorrect: true,
        feedback: '算账小能手！6×50 = 300 元的节省额远超 4×40 = 160 元，买团体票净省 140 元！'
      },
      {
        id: 'c',
        label: '可以只让 6 位成人单独买团体票，4 位儿童买儿童票',
        isCorrect: false,
        feedback: '仔细看规则：团体票必须「10 人及以上」才能买，6 位成人人数不够开团哦！'
      }
    ],
    step2Label: '这 10 人去动物园买票最省钱需要多少元？',
    step2Unit: '元',
    step2Placeholder: '输入最省钱购票总价',
    answerValue: solveOptimalBooking({
      kind: 'ticket',
      adultCount: 6,
      childCount: 4,
      adultPrice: 150,
      childPrice: 60,
      groupPrice: 100,
      groupMinPeople: 10,
      initialGroupAdults: 0,
      initialGroupChildren: 0
    }).minCost,
    answerText: '1000',
    verifiedFormula: '全买团体票 10 × 100 = 1000 元（比全散客 1140 元省 140 元）',
    stars: 2,
    step1ErrorTag: '四下-团体票与散客票比价逻辑偏差',
    step2ErrorTag: '四下-购票总价计算失误',
    hint: '共 10 人全部购买团体票，用总人数乘每张团体票价格即可，再去对比全散客总价验证。',
    commonMistakes: [
      {
        value: 1140,
        feedback: '1140 元是全买散客票（6×150 + 4×60）的总价！试试全部买 10 人团体票，能省 140 元！'
      },
      {
        value: 840,
        feedback: '840 元是误让 6 位成人买团票 + 4 儿童买儿童票，但 6 人不足 10 人无法享受团体价哦！'
      }
    ],
    breakdownSteps: [
      '方案一（全散客）：6 × 150 + 4 × 60 = 900 + 240 = 1140 元。',
      '方案二（全团体）：(6 + 4) × 100 = 1000 元。1000 < 1140，所以全买团体票最省钱。'
    ]
  },

  {
    id: 'spatial-opt-5',
    category: 'strategy',
    categoryLabel: '四下·租船买票策略',
    unitLabel: '四下·四则运算(混搭购票压轴)',
    title: '植物园压轴·混搭购票神技',
    cardPreview: '6 成人 + 6 儿童 · 凑 10 人团 + 2 儿童',
    story:
      '压轴挑战！6 名成人带 6 名儿童去植物园（共 12 人）。散客票：成人 150 元、儿童 60 元；团体票（10 人及以上）：每人 100 元。试试把「部分人凑团 + 剩余儿童单买」混搭组合，看看能省多少！',
    visual: {
      kind: 'strategy-booking',
      config: {
        kind: 'ticket',
        adultCount: 6,
        childCount: 6,
        adultPrice: 150,
        childPrice: 60,
        groupPrice: 100,
        groupMinPeople: 10,
        initialGroupAdults: 6,
        initialGroupChildren: 6
      }
    },
    assistBtnLabel: '💡 拆解三套购票方案思路',
    assistActiveLabel: '全散客 vs 全团体 vs 10 人混搭团',
    step1Prompt: '第 1 步：6 名成人和 6 名儿童共 12 人，怎样「混搭」买票才能突破极限最省钱？',
    // 正确索引：2 (C)
    step1Options: [
      {
        id: 'a',
        label: '12 人全部买团体票，省事又最省钱',
        isCorrect: false,
        feedback: '多出来的 2 位儿童如果也买 100 元团体票，每人多花了 40 元！其实只要凑满 10 人就够开团了！'
      },
      {
        id: 'b',
        label: '全部按散客买，成人买成人票、儿童买儿童票',
        isCorrect: false,
        feedback: '6 位成人全买 150 元散客票太贵啦，把成人拉进 10 人团体票里能省一大笔！'
      },
      {
        id: 'c',
        label: '全部 6 名成人带 4 名儿童刚好凑 10 人买团体票，剩下 2 名儿童单买便宜的儿童票',
        isCorrect: true,
        feedback: '巅峰策略达成！所有高价成人全进团，只借最少儿童凑够 10 人门槛，余下儿童享 60 元低价！'
      }
    ],
    step2Label: '采用最省钱的混搭购票方案，12 人一共只需多少元？',
    step2Unit: '元',
    step2Placeholder: '输入最省钱混搭总价',
    answerValue: solveOptimalBooking({
      kind: 'ticket',
      adultCount: 6,
      childCount: 6,
      adultPrice: 150,
      childPrice: 60,
      groupPrice: 100,
      groupMinPeople: 10,
      initialGroupAdults: 6,
      initialGroupChildren: 6
    }).minCost,
    answerText: '1120',
    verifiedFormula: '混搭最优：10 人团体票(1000 元) + 2 张儿童票(120 元) = 1120 元',
    stars: 3,
    step1ErrorTag: '四下-未掌握团体票与儿童票混搭策略',
    step2ErrorTag: '四下-混搭购票总价计算错误',
    hint: '把 10 张团体票的总价（10 × 100）加上剩下 2 位儿童买儿童票的费用（2 × 60），合起来就是最低花费！',
    commonMistakes: [
      {
        value: 1200,
        feedback: '1200 元是 12 人全买团体票！把最后 2 名儿童移出团体、改买 60 元儿童票还能再省 80 元！'
      },
      {
        value: 1260,
        feedback: '1260 元是全买散客票（6×150 + 6×60），在购票台试试 6 成人 + 4 儿童凑 10 人团吧！'
      }
    ],
    breakdownSteps: [
      '全散客需 6×150 + 6×60 = 1260 元；全团体需 12×100 = 1200 元。',
      '混搭策略：全部 6 名成人 + 4 名儿童凑足 10 人买团体票（1000 元），剩下 2 名儿童买儿童票（120 元），共 1120 元，比全团体还省 80 元！'
    ]
  }
] as const;

// ==================== 统一判题与专项纠偏引擎 ====================

export function evaluateSpatialAnswer(
  level: SpatialStrategyLevel,
  rawInput: string
): SpatialAnswerCheck {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      ok: false,
      empty: true,
      userValue: null,
      feedback: '先用下方数字键盘输入你的答案，再点击验证哦！'
    };
  }

  if (!/^\d+$/.test(trimmed)) {
    return {
      ok: false,
      invalid: true,
      userValue: null,
      feedback: '这一关的答案是整数，不需要小数点或符号，请重新输入！'
    };
  }

  const num = Number(trimmed);
  if (!Number.isSafeInteger(num)) {
    return {
      ok: false,
      invalid: true,
      userValue: null,
      feedback: '输入的数字超出合理范围啦，请清空重填！'
    };
  }

  if (num === level.answerValue) {
    return {
      ok: true,
      userValue: num,
      feedback: `回答正确！${level.verifiedFormula}`
    };
  }

  const matchedMistake = level.commonMistakes.find((m) => m.value === num);
  if (matchedMistake) {
    return {
      ok: false,
      userValue: num,
      feedback: matchedMistake.feedback
    };
  }

  return {
    ok: false,
    userValue: num,
    feedback: '结果差一点点哦！结合上方的交互教具再仔细数一数或算一算，也可以点开「思路锦囊」。'
  };
}
