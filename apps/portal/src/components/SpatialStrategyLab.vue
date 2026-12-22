<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import '../styles/math-v13.css';
import '../styles/math-v15.css';
import MathNumericKeypad from './MathNumericKeypad.vue';
import {
  SPATIAL_STRATEGY_CATEGORIES,
  SPATIAL_STRATEGY_LEVELS,
  countProjectionCells,
  evaluateSpatialAnswer,
  mirrorPointAcrossAxis,
  projectVoxelsToView,
  type BookingConfig,
  type ProjectionView,
  type SpatialAnswerCheck,
  type SpatialStep1Option,
  type SpatialStrategyCategory,
  type SpatialStrategyLevel,
  type VoxelCoord
} from '../data/spatialStrategyLevels';
import {
  playCelebrationSound,
  playMagicSound,
  playSoftNudgeSound,
  playTapSound
} from '../utils/soundEngine';

const props = withDefaults(
  defineProps<{
    completedIds: string[];
    soundEnabled?: boolean;
    activeChildName?: string;
  }>(),
  {
    completedIds: () => [],
    soundEnabled: true,
    activeChildName: '小羊驼'
  }
);

const emit = defineEmits<{
  complete: [payload: { levelId: string; stars: number; firstTry: boolean }];
  mistake: [payload: { levelId: string; title: string; unitLabel: string; errorTag: string }];
  exit: [];
}>();

type CategoryFilter = 'all' | SpatialStrategyCategory;

const selectedCategory = ref<CategoryFilter>('all');
const activeLevelId = ref<string | null>(null);
const localCompletedSet = ref<Set<string>>(new Set());

// 通用单关状态
const showAssist = ref<boolean>(false);
const selectedOptionId = ref<string | null>(null);
const step1Verified = ref<boolean>(false);
const step1Feedback = ref<string>('');
const answerInput = ref<string>('');
const answerCheck = ref<SpatialAnswerCheck | null>(null);
const showHint = ref<boolean>(false);
const solved = ref<boolean>(false);
const hasMistakeInLevel = ref<boolean>(false);
const emittedMistakeKeys = ref<Set<string>>(new Set());

// 专项一（三视图）交互状态
const activeView = ref<ProjectionView>('front');

// 专项二（轴对称与平移）交互状态
const userSymPoints = ref<string[]>([]);
const symClickFeedback = ref<string>('');
const selectedAxisShapeId = ref<string>('sq');
const shiftStage = ref<0 | 50 | 100>(0);

// 专项三（租船与买票调配台）交互状态
const bigCount = ref<number>(0);
const smallCount = ref<number>(0);
const groupAdults = ref<number>(0);
const groupChildren = ref<number>(0);

function sfxTap() {
  if (props.soundEnabled) playTapSound();
}

function sfxMagic() {
  if (props.soundEnabled) playMagicSound();
}

function sfxNudge() {
  if (props.soundEnabled) playSoftNudgeSound();
}

function sfxCelebrate() {
  if (props.soundEnabled) playCelebrationSound();
}

watch(
  () => [props.completedIds, props.activeChildName] as const,
  ([, nextChild], [, prevChild]) => {
    localCompletedSet.value = new Set();
    if (prevChild !== undefined && nextChild !== prevChild) {
      activeLevelId.value = null;
      selectedCategory.value = 'all';
      resetLocalLevelState();
    }
  }
);

const completedIdSet = computed(() => {
  const merged = new Set<string>(props.completedIds ?? []);
  for (const id of localCompletedSet.value) {
    merged.add(id);
  }
  return merged;
});

const completedCount = computed(() =>
  SPATIAL_STRATEGY_LEVELS.filter((lvl) => completedIdSet.value.has(lvl.id)).length
);

const filteredLevels = computed<SpatialStrategyLevel[]>(() => {
  if (selectedCategory.value === 'all') {
    return [...SPATIAL_STRATEGY_LEVELS];
  }
  return SPATIAL_STRATEGY_LEVELS.filter((lvl) => lvl.category === selectedCategory.value);
});

const activeLevel = computed<SpatialStrategyLevel | null>(() => {
  if (!activeLevelId.value) return null;
  return SPATIAL_STRATEGY_LEVELS.find((lvl) => lvl.id === activeLevelId.value) ?? null;
});

const nextLevel = computed<SpatialStrategyLevel | null>(() => {
  if (!activeLevel.value) return null;
  const list =
    filteredLevels.value.length > 0 ? filteredLevels.value : [...SPATIAL_STRATEGY_LEVELS];
  const idx = list.findIndex((lvl) => lvl.id === activeLevel.value?.id);
  if (idx >= 0 && idx + 1 < list.length) {
    return list[idx + 1] ?? null;
  }
  const allIdx = SPATIAL_STRATEGY_LEVELS.findIndex((lvl) => lvl.id === activeLevel.value?.id);
  if (allIdx >= 0 && allIdx + 1 < SPATIAL_STRATEGY_LEVELS.length) {
    return SPATIAL_STRATEGY_LEVELS[allIdx + 1] ?? null;
  }
  return null;
});

function categoryCount(cat: CategoryFilter): number {
  if (cat === 'all') return SPATIAL_STRATEGY_LEVELS.length;
  return SPATIAL_STRATEGY_LEVELS.filter((lvl) => lvl.category === cat).length;
}

function categoryBadgeClass(cat: SpatialStrategyCategory): string {
  switch (cat) {
    case 'views':
      return 'is-mint';
    case 'symmetry':
      return 'is-sky';
    case 'strategy':
      return 'is-amber';
  }
}

function resetLocalLevelState() {
  showAssist.value = false;
  selectedOptionId.value = null;
  step1Verified.value = false;
  step1Feedback.value = '';
  answerInput.value = '';
  answerCheck.value = null;
  showHint.value = false;
  solved.value = false;
  hasMistakeInLevel.value = false;
  emittedMistakeKeys.value = new Set();

  userSymPoints.value = [];
  symClickFeedback.value = '';
  shiftStage.value = 0;

  const v = activeLevel.value?.visual;
  if (!v) return;

  if (v.kind === 'views-single') {
    activeView.value = v.initialView;
  } else if (v.kind === 'views-compare') {
    activeView.value = 'top';
  } else if (v.kind === 'symmetry-axes') {
    selectedAxisShapeId.value = v.shapes[0]?.id ?? 'sq';
  } else if (v.kind === 'strategy-booking') {
    if (v.config.kind === 'vehicle') {
      bigCount.value = v.config.initialBigCount;
      smallCount.value = v.config.initialSmallCount;
    } else {
      groupAdults.value = v.config.initialGroupAdults;
      groupChildren.value = v.config.initialGroupChildren;
    }
  }
}

function openLevel(lvl: SpatialStrategyLevel) {
  sfxTap();
  activeLevelId.value = lvl.id;
  resetLocalLevelState();
}

function backToMap() {
  sfxTap();
  activeLevelId.value = null;
}

function resetCurrentLevel() {
  if (!activeLevel.value) return;
  sfxTap();
  resetLocalLevelState();
}

function toggleAssist() {
  showAssist.value = !showAssist.value;
  const v = activeLevel.value?.visual;
  if (v && v.kind === 'translation-area') {
    shiftStage.value = showAssist.value ? 100 : 0;
  }
  if (showAssist.value) {
    sfxMagic();
  } else {
    sfxTap();
  }
}

function setShiftProgress(val: 0 | 50 | 100) {
  sfxTap();
  shiftStage.value = val;
  showAssist.value = val === 100;
}

function recordMistakeOnce(
  lvl: SpatialStrategyLevel,
  stepKey: 'step1' | 'step2',
  errorTag: string
) {
  hasMistakeInLevel.value = true;
  const dedupKey = `${lvl.id}:${stepKey}`;
  if (emittedMistakeKeys.value.has(dedupKey)) return;
  const nextSet = new Set(emittedMistakeKeys.value);
  nextSet.add(dedupKey);
  emittedMistakeKeys.value = nextSet;
  emit('mistake', {
    levelId: lvl.id,
    title: lvl.title,
    unitLabel: lvl.unitLabel,
    errorTag
  });
}

function chooseStep1Option(opt: SpatialStep1Option) {
  const lvl = activeLevel.value;
  if (!lvl || step1Verified.value) return;
  selectedOptionId.value = opt.id;
  step1Feedback.value = opt.feedback;

  if (opt.isCorrect) {
    step1Verified.value = true;
    sfxMagic();
  } else {
    sfxNudge();
    recordMistakeOnce(lvl, 'step1', lvl.step1ErrorTag);
  }
}

function handleAnswerUpdate(val: string) {
  answerInput.value = val;
  if (answerCheck.value && !answerCheck.value.ok) {
    answerCheck.value = null;
  }
}

function submitAnswer() {
  const lvl = activeLevel.value;
  if (!lvl || !step1Verified.value || solved.value) return;

  const check = evaluateSpatialAnswer(lvl, answerInput.value);
  answerCheck.value = check;

  if (!check.ok) {
    sfxNudge();
    if (!check.empty && !check.invalid) {
      recordMistakeOnce(lvl, 'step2', lvl.step2ErrorTag);
    }
    return;
  }

  solved.value = true;
  showAssist.value = true;
  if (lvl.visual.kind === 'translation-area') {
    shiftStage.value = 100;
  }
  sfxCelebrate();

  const nextDone = new Set(localCompletedSet.value);
  nextDone.add(lvl.id);
  localCompletedSet.value = nextDone;

  emit('complete', {
    levelId: lvl.id,
    stars: lvl.stars,
    firstTry: !hasMistakeInLevel.value
  });
}

function optionLetter(idx: number): string {
  return ['A', 'B', 'C'][idx] ?? String(idx + 1);
}

function viewLabel(v: ProjectionView): string {
  if (v === 'front') return '前面看';
  if (v === 'top') return '上面看';
  return '左面看';
}

// ==================== 教具 1：2.5D 等距立体积木 + 三视图投影 ====================
interface IsoCubePoly {
  key: string;
  topPoints: string;
  frontPoints: string;
  rightPoints: string;
  isUpper: boolean;
}

interface FloorTilePoly {
  key: string;
  points: string;
  cx: number;
  cy: number;
  x: number;
  y: number;
}

function isoPoint(
  x: number,
  y: number,
  z: number,
  originX: number,
  originY: number,
  scale: number
): { px: number; py: number } {
  const px = originX + x * 34 * scale - y * 28 * scale;
  const py = originY + x * 16 * scale + y * 18 * scale - z * 34 * scale;
  return { px, py };
}

function buildIsoScene(
  voxels: readonly VoxelCoord[],
  originX: number,
  originY: number,
  scale = 1
): { cubes: IsoCubePoly[]; floor: FloorTilePoly[] } {
  const maxX = Math.max(2, ...voxels.map((v) => v[0]));
  const maxY = Math.max(1, ...voxels.map((v) => v[1]));
  const fmt = (p: { px: number; py: number }) => `${p.px.toFixed(1)},${p.py.toFixed(1)}`;

  const floor: FloorTilePoly[] = [];
  for (let x = 0; x <= maxX; x += 1) {
    for (let y = 0; y <= maxY; y += 1) {
      const p00 = isoPoint(x, y, 0, originX, originY, scale);
      const p10 = isoPoint(x + 1, y, 0, originX, originY, scale);
      const p11 = isoPoint(x + 1, y + 1, 0, originX, originY, scale);
      const p01 = isoPoint(x, y + 1, 0, originX, originY, scale);
      floor.push({
        key: `fl-${x}-${y}`,
        points: [p00, p10, p11, p01].map(fmt).join(' '),
        cx: (p00.px + p11.px) / 2,
        cy: (p00.py + p11.py) / 2,
        x,
        y
      });
    }
  }

  // 严格画家算法：先画 (x + y) 较小的后方积木，再画 z 较小的底层积木
  const sorted = [...voxels].sort((a, b) => {
    const depthDiff = a[0] + a[1] - (b[0] + b[1]);
    if (depthDiff !== 0) return depthDiff;
    return a[2] - b[2];
  });

  const cubes: IsoCubePoly[] = sorted.map(([x, y, z]) => {
    const p100 = isoPoint(x + 1, y, z, originX, originY, scale);
    const p110 = isoPoint(x + 1, y + 1, z, originX, originY, scale);
    const p010 = isoPoint(x, y + 1, z, originX, originY, scale);

    const p001 = isoPoint(x, y, z + 1, originX, originY, scale);
    const p101 = isoPoint(x + 1, y, z + 1, originX, originY, scale);
    const p111 = isoPoint(x + 1, y + 1, z + 1, originX, originY, scale);
    const p011 = isoPoint(x, y + 1, z + 1, originX, originY, scale);

    return {
      key: `${x}-${y}-${z}`,
      topPoints: [p001, p101, p111, p011].map(fmt).join(' '),
      frontPoints: [p011, p111, p110, p010].map(fmt).join(' '),
      rightPoints: [p101, p111, p110, p100].map(fmt).join(' '),
      isUpper: z > 0
    };
  });

  return { cubes, floor };
}

const singleViewScene = computed(() => {
  const v = activeLevel.value?.visual;
  if (!v || v.kind !== 'views-single') return null;
  const scene = buildIsoScene(v.voxels, 136, 136, 0.96);
  const currentProjection = projectVoxelsToView(v.voxels, activeView.value);
  const canShowProjection =
    solved.value || step1Verified.value || activeView.value !== v.targetView;

  return {
    ...scene,
    currentProjection,
    canShowProjection,
    targetView: v.targetView
  };
});

const compareViewScenes = computed(() => {
  const v = activeLevel.value?.visual;
  if (!v || v.kind !== 'views-compare') return [];
  return v.models.map((model) => {
    const scene = buildIsoScene(model.voxels, 86, 102, 0.66);
    const proj = projectVoxelsToView(model.voxels, activeView.value);
    const canShowProj = solved.value || step1Verified.value || activeView.value !== v.targetView;
    const isMatched =
      (solved.value || step1Verified.value) && v.matchingPair.includes(model.id);
    return {
      ...model,
      ...scene,
      proj,
      canShowProj,
      isMatched
    };
  });
});

const deduceViewScene = computed(() => {
  const v = activeLevel.value?.visual;
  if (!v || v.kind !== 'views-deduce') return null;
  const optimalScene = buildIsoScene(v.sampleOptimalVoxels, 138, 128, 0.92);

  // 未通关时展示底盘网格和每格上限提示（不泄露总块数）
  const frontHeights: number[] = [];
  const cols = v.topGrid[0]?.length ?? 0;
  for (let x = 0; x < cols; x += 1) {
    let h = 0;
    for (let r = 0; r < v.frontGrid.length; r += 1) {
      if (v.frontGrid[r]?.[x] === 1) {
        h = Math.max(h, v.frontGrid.length - r);
      }
    }
    frontHeights.push(h);
  }
  const leftHeights: number[] | null = v.leftGrid
    ? Array.from({ length: v.topGrid.length }, (_, y) => {
        let h = 0;
        for (let r = 0; r < v.leftGrid!.length; r += 1) {
          if (v.leftGrid![r]?.[y] === 1) {
            h = Math.max(h, v.leftGrid!.length - r);
          }
        }
        return h;
      })
    : null;

  const baseCells: Array<{ x: number; y: number; active: boolean; cap: number }> = [];
  for (let y = 0; y < v.topGrid.length; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const active = v.topGrid[y]?.[x] === 1;
      const fCap = frontHeights[x] ?? 1;
      const lCap = leftHeights ? (leftHeights[y] ?? 1) : fCap;
      baseCells.push({ x, y, active, cap: active ? Math.min(fCap, lCap) : 0 });
    }
  }

  return {
    v,
    optimalScene,
    baseCells,
    frontHeights,
    leftHeights
  };
});

// ==================== 教具 2：轴对称点击方格 & 平移面积 ====================
const SYM_CELL = 36;
const SYM_PAD_X = 36;
const SYM_PAD_Y = 24;

const symmetryGridStage = computed(() => {
  const v = activeLevel.value?.visual;
  if (!v || v.kind !== 'symmetry-grid') return null;

  const toXY = (pt: readonly [number, number]) => ({
    cx: SYM_PAD_X + pt[0] * SYM_CELL,
    cy: SYM_PAD_Y + pt[1] * SYM_CELL
  });

  const leftPolyline = v.leftShapePoints
    .map((pt) => {
      const p = toXY(pt);
      return `${p.cx},${p.cy}`;
    })
    .join(' ');

  const rightMirroredPoints = v.leftShapePoints.map((pt) =>
    mirrorPointAcrossAxis(pt, v.axisX)
  );
  const rightPolyline = rightMirroredPoints
    .map((pt) => {
      const p = toXY(pt);
      return `${p.cx},${p.cy}`;
    })
    .join(' ');

  const targets = v.targetPoints.map((t, idx) => {
    const mirrored = mirrorPointAcrossAxis(t.point, v.axisX);
    const key = `${mirrored[0]},${mirrored[1]}`;
    return {
      idx,
      label: t.label,
      src: t.point,
      dst: mirrored,
      srcPos: toXY(t.point),
      dstPos: toXY(mirrored),
      key,
      found: userSymPoints.value.includes(key)
    };
  });

  // 右半区可点亮格点集合（覆盖对称点所在行与邻近列，方便孩子探索）
  const clickableDots: Array<{ gx: number; gy: number; cx: number; cy: number; key: string }> =
    [];
  for (let gy = 1; gy < v.rows; gy += 1) {
    for (let gx = v.axisX + 1; gx < v.cols; gx += 1) {
      const pos = toXY([gx, gy]);
      clickableDots.push({ gx, gy, cx: pos.cx, cy: pos.cy, key: `${gx},${gy}` });
    }
  }

  return {
    v,
    width: SYM_PAD_X * 2 + v.cols * SYM_CELL,
    height: SYM_PAD_Y * 2 + v.rows * SYM_CELL + 14,
    axisScreenX: SYM_PAD_X + v.axisX * SYM_CELL,
    leftPolyline,
    rightPolyline,
    targets,
    clickableDots
  };
});

function clickSymmetryGridDot(gx: number, gy: number) {
  const stage = symmetryGridStage.value;
  if (!stage) return;
  const key = `${gx},${gy}`;
  const matched = stage.targets.find((t) => t.key === key);

  if (matched) {
    if (!userSymPoints.value.includes(key)) {
      userSymPoints.value = [...userSymPoints.value, key];
    }
    sfxMagic();
    symClickFeedback.value = `太准了！你成功点亮了对称点 ${matched.label}′，它和 ${matched.label} 到红线的格数一模一样！`;
  } else {
    sfxNudge();
    symClickFeedback.value = `再数一数哦：先看左边标字母的点到红色对称轴隔了几格，再到红线右边同一行数同样多格！`;
  }
}

const activeAxisShape = computed(() => {
  const v = activeLevel.value?.visual;
  if (!v || v.kind !== 'symmetry-axes') return null;
  return v.shapes.find((s) => s.id === selectedAxisShapeId.value) ?? v.shapes[0] ?? null;
});

// ==================== 教具 3：租船与买票动态调配台 ====================
const vehicleBoard = computed(() => {
  const v = activeLevel.value?.visual;
  if (!v || v.kind !== 'strategy-booking' || v.config.kind !== 'vehicle') return null;
  const cfg = v.config;

  const totalSeats = bigCount.value * cfg.bigSeats + smallCount.value * cfg.smallSeats;
  const shortage = Math.max(0, cfg.totalPeople - totalSeats);
  const emptySeats = Math.max(0, totalSeats - cfg.totalPeople);
  const totalCost = bigCount.value * cfg.bigPrice + smallCount.value * cfg.smallPrice;
  const allSmallCost = Math.ceil(cfg.totalPeople / cfg.smallSeats) * cfg.smallPrice;
  const maxRefCost = Math.max(allSmallCost, totalCost, 1);

  // 生成每条船/每辆车的座位占用详情供 SVG 渲染
  let remainingPeople = cfg.totalPeople;
  const units: Array<{
    key: string;
    kind: 'big' | 'small';
    label: string;
    seats: number;
    filled: number;
    price: number;
  }> = [];

  for (let i = 0; i < bigCount.value; i += 1) {
    const filled = Math.min(cfg.bigSeats, remainingPeople);
    remainingPeople -= filled;
    units.push({
      key: `big-${i}`,
      kind: 'big',
      label: `${cfg.bigLabel}${i + 1}`,
      seats: cfg.bigSeats,
      filled,
      price: cfg.bigPrice
    });
  }
  for (let i = 0; i < smallCount.value; i += 1) {
    const filled = Math.min(cfg.smallSeats, remainingPeople);
    remainingPeople -= filled;
    units.push({
      key: `small-${i}`,
      kind: 'small',
      label: `${cfg.smallLabel}${i + 1}`,
      seats: cfg.smallSeats,
      filled,
      price: cfg.smallPrice
    });
  }

  return {
    cfg,
    totalSeats,
    shortage,
    emptySeats,
    totalCost,
    allSmallCost,
    costBarPercent: Math.min(100, Math.round((totalCost / maxRefCost) * 100)),
    units
  };
});

function adjustVehicle(kind: 'big' | 'small', delta: number) {
  const v = activeLevel.value?.visual;
  if (!v || v.kind !== 'strategy-booking' || v.config.kind !== 'vehicle') return;
  sfxTap();
  if (kind === 'big') {
    const maxBig = Math.ceil(v.config.totalPeople / v.config.bigSeats) + 1;
    bigCount.value = Math.max(0, Math.min(maxBig, bigCount.value + delta));
  } else {
    const maxSmall = Math.ceil(v.config.totalPeople / v.config.smallSeats) + 1;
    smallCount.value = Math.max(0, Math.min(maxSmall, smallCount.value + delta));
  }
}

function applyVehiclePreset(mode: 'all-big' | 'all-small' | 'reset') {
  const v = activeLevel.value?.visual;
  if (!v || v.kind !== 'strategy-booking' || v.config.kind !== 'vehicle') return;
  sfxTap();
  if (mode === 'all-big') {
    bigCount.value = Math.ceil(v.config.totalPeople / v.config.bigSeats);
    smallCount.value = 0;
  } else if (mode === 'all-small') {
    bigCount.value = 0;
    smallCount.value = Math.ceil(v.config.totalPeople / v.config.smallSeats);
  } else {
    bigCount.value = v.config.initialBigCount;
    smallCount.value = v.config.initialSmallCount;
  }
}

const ticketBoard = computed(() => {
  const v = activeLevel.value?.visual;
  if (!v || v.kind !== 'strategy-booking' || v.config.kind !== 'ticket') return null;
  const cfg = v.config;

  const groupSize = groupAdults.value + groupChildren.value;
  const groupEligible = groupSize >= cfg.groupMinPeople;
  const singleAdults = cfg.adultCount - groupAdults.value;
  const singleChildren = cfg.childCount - groupChildren.value;

  const singleAllCost = cfg.adultCount * cfg.adultPrice + cfg.childCount * cfg.childPrice;
  const groupAllCost = (cfg.adultCount + cfg.childCount) * cfg.groupPrice;

  const currentCost = groupEligible
    ? groupSize * cfg.groupPrice +
      singleAdults * cfg.adultPrice +
      singleChildren * cfg.childPrice
    : singleAllCost;

  const maxRef = Math.max(singleAllCost, groupAllCost, currentCost, 1);

  return {
    cfg,
    groupSize,
    groupEligible,
    singleAdults,
    singleChildren,
    currentCost,
    singleAllCost,
    groupAllCost,
    costBarPercent: Math.min(100, Math.round((currentCost / maxRef) * 100))
  };
});

function adjustTicket(role: 'adult' | 'child', delta: number) {
  const v = activeLevel.value?.visual;
  if (!v || v.kind !== 'strategy-booking' || v.config.kind !== 'ticket') return;
  sfxTap();
  if (role === 'adult') {
    groupAdults.value = Math.max(0, Math.min(v.config.adultCount, groupAdults.value + delta));
  } else {
    groupChildren.value = Math.max(0, Math.min(v.config.childCount, groupChildren.value + delta));
  }
}

function applyTicketPreset(mode: 'all-single' | 'all-group' | 'reset') {
  const v = activeLevel.value?.visual;
  if (!v || v.kind !== 'strategy-booking' || v.config.kind !== 'ticket') return;
  const cfg: Extract<BookingConfig, { kind: 'ticket' }> = v.config;
  sfxTap();
  if (mode === 'all-single') {
    groupAdults.value = 0;
    groupChildren.value = 0;
  } else if (mode === 'all-group') {
    groupAdults.value = cfg.adultCount;
    groupChildren.value = cfg.childCount;
  } else {
    groupAdults.value = cfg.initialGroupAdults;
    groupChildren.value = cfg.initialGroupChildren;
  }
}
</script>

<template>
  <section class="m13-shell m15-shell" aria-label="四下空间与策略双实验室">
    <!-- ==================== 视图 A：关卡地图 ==================== -->
    <template v-if="!activeLevel">
      <header class="m13-card">
        <div class="m13-topbar">
          <div class="m13-topbar-left">
            <button type="button" class="btn btn-soft m13-btn" @click="sfxTap(); emit('exit')">
              ← 返回
            </button>
            <div class="m13-title-block">
              <p class="m13-kicker">
                人教版四年级下册空间几何与最优策略 · {{ SPATIAL_STRATEGY_LEVELS.length }} 关互动教具
              </p>
              <h2 class="m13-title">四下空间与策略双实验室</h2>
            </div>
          </div>

          <div class="m13-topbar-stats">
            <span class="m13-pill is-mint">
              已攻克 {{ completedCount }} / {{ SPATIAL_STRATEGY_LEVELS.length }} 关
            </span>
          </div>
        </div>

        <p class="m13-subtitle">
          {{ activeChildName }}，用 2.5D 立体积木玩转三视图投影，在方格纸上点亮轴对称与一键平移拼面积，再到动态调船台和购票台算出最省钱方案！
        </p>

        <div class="m13-filter-stack">
          <div class="m13-filter-row" role="tablist" aria-label="按四下空间与策略专题筛选">
            <button
              type="button"
              role="tab"
              class="m13-filter-btn"
              :class="{ 'is-active': selectedCategory === 'all' }"
              :aria-selected="selectedCategory === 'all'"
              @click="sfxTap(); selectedCategory = 'all'"
            >
              全部
              <span class="m13-filter-count">{{ categoryCount('all') }}</span>
            </button>
            <button
              v-for="cat in SPATIAL_STRATEGY_CATEGORIES"
              :key="cat.id"
              type="button"
              role="tab"
              class="m13-filter-btn"
              :class="{ 'is-active': selectedCategory === cat.id }"
              :aria-selected="selectedCategory === cat.id"
              @click="sfxTap(); selectedCategory = cat.id"
            >
              {{ cat.shortLabel }}
              <span class="m13-filter-count">{{ categoryCount(cat.id) }}</span>
            </button>
          </div>
        </div>
      </header>

      <div class="m13-level-grid">
        <button
          v-for="(lvl, idx) in filteredLevels"
          :key="lvl.id"
          type="button"
          class="m13-level-card"
          :class="{ 'is-done': completedIdSet.has(lvl.id) }"
          @click="openLevel(lvl)"
        >
          <div class="m13-level-card-top">
            <span class="m13-pill" :class="categoryBadgeClass(lvl.category)">
              {{ lvl.categoryLabel }}
            </span>
          </div>

          <div>
            <p class="m13-level-card-expr">{{ lvl.cardPreview }}</p>
            <h3 class="m13-level-card-title">{{ idx + 1 }}. {{ lvl.title }}</h3>
            <p class="m13-level-card-desc">{{ lvl.story }}</p>
          </div>

          <div class="m13-level-card-foot">
            <span>★ +{{ lvl.stars }} 颗星</span>
            <span v-if="completedIdSet.has(lvl.id)" class="m13-pill is-mint">已掌握 ✓</span>
            <span v-else>开始探索 →</span>
          </div>
        </button>
      </div>
    </template>

    <!-- ==================== 视图 B：单关互动实验 ==================== -->
    <template v-else>
      <article class="m13-card m13-shell m15-shell">
        <div class="m13-topbar">
          <div class="m13-topbar-left">
            <button type="button" class="btn btn-soft m13-btn" @click="backToMap">
              ← 返回关卡地图
            </button>
            <div class="m13-title-block">
              <div class="m13-topbar-stats">
                <span class="m13-pill" :class="categoryBadgeClass(activeLevel.category)">
                  {{ activeLevel.categoryLabel }}
                </span>
                <span class="m13-pill is-mint">★ +{{ activeLevel.stars }}</span>
              </div>
              <h2 class="m13-title" style="margin-top: 6px">{{ activeLevel.title }}</h2>
            </div>
          </div>

          <button type="button" class="btn btn-soft m13-btn" @click="resetCurrentLevel">
            ↺ 重置画板
          </button>
        </div>

        <!-- 三步探究进度条 -->
        <div class="m13-step-indicator" aria-label="四下空间与策略探究步骤">
          <span
            class="m13-phase-chip"
            :class="{ 'is-current': !step1Verified, 'is-done': step1Verified }"
          >
            {{ step1Verified ? '✓' : '1' }} 第 1 步：观察与策略判断
          </span>
          <span
            class="m13-phase-chip"
            :class="{ 'is-current': step1Verified && !solved, 'is-done': solved }"
          >
            {{ solved ? '✓' : '2' }} 第 2 步：数字键盘精确作答
          </span>
          <span class="m13-phase-chip" :class="{ 'is-done': solved }">
            {{ solved ? '✓' : '3' }} 规律复盘
          </span>
        </div>

        <div class="m13-story-box">
          {{ activeLevel.story }}
        </div>

        <!-- ==================== 可视化交互教具舞台 ==================== -->
        <section class="m13-stage-panel" aria-label="四下数学互动教具画板">
          <div class="m13-visual-box">
            <div class="m13-ribbon" :class="{ 'is-solved': solved }">
              <template v-if="solved">★ 验证通过：{{ activeLevel.verifiedFormula }}</template>
              <template v-else>{{ activeLevel.cardPreview }}</template>
            </div>

            <!-- ==================== 教具 1A：单立体积木 2.5D + 实时联动三视图投影 ==================== -->
            <template v-if="activeLevel.visual.kind === 'views-single' && singleViewScene">
              <div class="m15-view-chip-row" role="group" aria-label="切换三视图观察方向">
                <button
                  v-for="dir in (['front', 'top', 'left'] as const)"
                  :key="dir"
                  type="button"
                  class="m15-view-chip"
                  :class="[`is-${dir}`, { 'is-active': activeView === dir }]"
                  @click="sfxTap(); activeView = dir"
                >
                  {{ dir === 'front' ? '👀 从前面看' : dir === 'top' ? '🦅 从上面看' : '🧭 从左面看' }}
                </button>
              </div>

              <div class="m15-views-layout">
                <!-- 2.5D 等距立体图 -->
                <div class="m15-views-canvas-card">
                  <svg
                    class="m13-svg-compact"
                    viewBox="0 0 320 220"
                    role="img"
                    :aria-label="`${activeLevel.title} 2.5D 立体积木`"
                  >
                    <!-- 坐标底盘 -->
                    <polygon
                      v-for="tile in singleViewScene.floor"
                      :key="tile.key"
                      :points="tile.points"
                      fill="var(--m15-floor-fill)"
                      stroke="var(--m15-floor-stroke)"
                      stroke-width="1.1"
                    />

                    <!-- 观察方向动画箭头高亮 -->
                    <g v-if="activeView === 'top'">
                      <line x1="160" y1="12" x2="160" y2="42" stroke="var(--m15-view-top)" stroke-width="3.2" stroke-linecap="round" />
                      <polygon points="152,36 168,36 160,48" fill="var(--m15-view-top)" />
                      <text x="160" y="10" text-anchor="middle" font-size="11.5" font-weight="900" fill="var(--m15-view-top)">从上面向下看</text>
                    </g>
                    <g v-else-if="activeView === 'front'">
                      <line x1="88" y1="206" x2="122" y2="188" stroke="var(--m15-view-front)" stroke-width="3.2" stroke-linecap="round" />
                      <polygon points="116,183 128,185 122,195" fill="var(--m15-view-front)" />
                      <text x="72" y="213" text-anchor="middle" font-size="11.5" font-weight="900" fill="var(--m15-view-front)">从前面平视 ↗</text>
                    </g>
                    <g v-else>
                      <line x1="28" y1="122" x2="66" y2="136" stroke="var(--m15-view-left)" stroke-width="3.2" stroke-linecap="round" />
                      <polygon points="62,128 73,138 59,141" fill="var(--m15-view-left)" />
                      <text x="48" y="114" text-anchor="middle" font-size="11.5" font-weight="900" fill="var(--m15-view-left)">从左面看 →</text>
                    </g>

                    <!-- 2.5D 积木三面着色 -->
                    <g v-for="cube in singleViewScene.cubes" :key="cube.key">
                      <polygon
                        :points="cube.topPoints"
                        :fill="cube.isUpper ? 'var(--m13-cube-top-alt)' : 'var(--m13-cube-top)'"
                        :stroke="activeView === 'top' ? 'var(--m15-view-top)' : 'var(--m13-cube-stroke)'"
                        :stroke-width="activeView === 'top' ? 2.1 : 1.3"
                      />
                      <polygon
                        :points="cube.frontPoints"
                        :fill="cube.isUpper ? 'var(--m13-cube-left-alt)' : 'var(--m13-cube-left)'"
                        :stroke="activeView === 'front' ? 'var(--m15-view-front)' : 'var(--m13-cube-stroke)'"
                        :stroke-width="activeView === 'front' ? 2.1 : 1.3"
                      />
                      <polygon
                        :points="cube.rightPoints"
                        :fill="cube.isUpper ? 'var(--m13-cube-right-alt)' : 'var(--m13-cube-right)'"
                        :stroke="activeView === 'left' ? 'var(--m15-view-left)' : 'var(--m13-cube-stroke)'"
                        :stroke-width="activeView === 'left' ? 2.1 : 1.3"
                      />
                    </g>

                    <!-- 辅助方位提示 -->
                    <text v-if="showAssist" x="266" y="182" text-anchor="middle" font-size="11" font-weight="900" fill="var(--m13-svg-muted)">右列</text>
                    <text v-if="showAssist" x="72" y="92" text-anchor="middle" font-size="11" font-weight="900" fill="var(--m13-svg-muted)">后排</text>
                  </svg>
                </div>

                <!-- 旁侧实时联动三视图投影面板 -->
                <div class="m15-proj-panel">
                  <p class="m15-proj-title">
                    实时投影面板 · {{ viewLabel(activeView) }}
                  </p>
                  <template v-if="singleViewScene.canShowProjection">
                    <svg
                      width="136"
                      height="112"
                      viewBox="0 0 136 112"
                      role="img"
                      :aria-label="`${viewLabel(activeView)}二维投影方格`"
                    >
                      <g
                        v-for="(row, rIdx) in singleViewScene.currentProjection"
                        :key="`pr-${rIdx}`"
                      >
                        <rect
                          v-for="(cell, cIdx) in row"
                          :key="`pc-${rIdx}-${cIdx}`"
                          :x="16 + cIdx * 34"
                          :y="10 + rIdx * 32"
                          width="30"
                          height="28"
                          rx="6"
                          :fill="cell === 1 ? 'var(--m15-proj-cell-on)' : 'var(--m15-proj-cell-off)'"
                          :stroke="cell === 1 ? 'var(--m15-proj-cell-stroke)' : 'var(--m15-proj-cell-empty-bd)'"
                          :stroke-dasharray="cell === 1 ? undefined : '4 3'"
                          stroke-width="1.8"
                        />
                      </g>
                    </svg>
                    <span class="m13-pill is-mint">
                      {{
                        activeView === singleViewScene.targetView && !solved
                          ? '请数一数图中有几个实心小正方形'
                          : `${viewLabel(activeView)}共 ${countProjectionCells(singleViewScene.currentProjection)} 格`
                      }}
                    </span>
                  </template>
                  <div v-else class="m15-proj-mystery">
                    🔍 这是本关考题方向！<br />
                    请结合左侧 2.5D 立体图先在下方选出正确形状，也可切换到其他方向对比观察。
                  </div>
                </div>
              </div>
            </template>

            <!-- ==================== 教具 1B：三种不同搭法实时三视图对比 ==================== -->
            <template v-else-if="activeLevel.visual.kind === 'views-compare'">
              <div class="m15-view-chip-row" role="group" aria-label="切换三种搭法的观察方向">
                <button
                  v-for="dir in (['front', 'top', 'left'] as const)"
                  :key="dir"
                  type="button"
                  class="m15-view-chip"
                  :class="[`is-${dir}`, { 'is-active': activeView === dir }]"
                  @click="sfxTap(); activeView = dir"
                >
                  {{ dir === 'front' ? '👀 切换前面视角' : dir === 'top' ? '🦅 切换上面视角' : '🧭 切换左面视角' }}
                </button>
              </div>

              <div class="m15-compare-grid">
                <div
                  v-for="item in compareViewScenes"
                  :key="item.id"
                  class="m15-compare-card"
                  :class="{ 'is-matched': item.isMatched }"
                >
                  <strong style="font-size: 0.92rem">{{ item.label }}</strong>
                  <svg viewBox="0 0 180 148" style="width: 100%; max-width: 170px; height: auto" role="img" :aria-label="item.label">
                    <polygon
                      v-for="tile in item.floor"
                      :key="tile.key"
                      :points="tile.points"
                      fill="var(--m15-floor-fill)"
                      stroke="var(--m15-floor-stroke)"
                      stroke-width="1"
                    />
                    <g v-for="cube in item.cubes" :key="cube.key">
                      <polygon
                        :points="cube.topPoints"
                        :fill="cube.isUpper ? 'var(--m13-cube-top-alt)' : 'var(--m13-cube-top)'"
                        :stroke="activeView === 'top' ? 'var(--m15-view-top)' : 'var(--m13-cube-stroke)'"
                        stroke-width="1.3"
                      />
                      <polygon
                        :points="cube.frontPoints"
                        :fill="cube.isUpper ? 'var(--m13-cube-left-alt)' : 'var(--m13-cube-left)'"
                        :stroke="activeView === 'front' ? 'var(--m15-view-front)' : 'var(--m13-cube-stroke)'"
                        stroke-width="1.3"
                      />
                      <polygon
                        :points="cube.rightPoints"
                        :fill="cube.isUpper ? 'var(--m13-cube-right-alt)' : 'var(--m13-cube-right)'"
                        :stroke="activeView === 'left' ? 'var(--m15-view-left)' : 'var(--m13-cube-stroke)'"
                        stroke-width="1.3"
                      />
                    </g>
                    <text
                      v-if="showAssist"
                      x="90"
                      y="142"
                      text-anchor="middle"
                      font-size="10.5"
                      font-weight="900"
                      fill="var(--m15-view-front)"
                    >
                      {{ item.id === 'm3' ? '左列 2 层高' : '三列均为 1 层高' }}
                    </text>
                  </svg>

                  <!-- 实时小投影 -->
                  <svg
                    v-if="item.canShowProj"
                    width="96"
                    height="56"
                    viewBox="0 0 96 56"
                    role="img"
                    :aria-label="`${item.label}${viewLabel(activeView)}`"
                  >
                    <g v-for="(row, rIdx) in item.proj" :key="`cp-${item.id}-${rIdx}`">
                      <rect
                        v-for="(cell, cIdx) in row"
                        :key="`cpc-${rIdx}-${cIdx}`"
                        :x="12 + cIdx * 24"
                        :y="6 + rIdx * 22"
                        width="20"
                        height="18"
                        rx="4"
                        :fill="cell === 1 ? 'var(--m15-proj-cell-on)' : 'var(--m15-proj-cell-off)'"
                        :stroke="cell === 1 ? 'var(--m15-proj-cell-stroke)' : 'var(--m15-proj-cell-empty-bd)'"
                        stroke-width="1.5"
                      />
                    </g>
                  </svg>
                  <span v-else class="m13-pill is-sky">前面视图待你对比</span>
                </div>
              </div>
            </template>

            <!-- ==================== 教具 1C：三视图反推最少/最多块数 ==================== -->
            <template v-else-if="activeLevel.visual.kind === 'views-deduce' && deduceViewScene">
              <div class="m15-deduce-views-row">
                <!-- 上面图 -->
                <div class="m15-deduce-card">
                  <span class="m13-pill is-sky">从上面看（定底盘）</span>
                  <svg width="110" height="76" viewBox="0 0 110 76" role="img" aria-label="已知上面视图">
                    <g v-for="(row, rIdx) in deduceViewScene.v.topGrid" :key="`dt-${rIdx}`">
                      <rect
                        v-for="(cell, cIdx) in row"
                        :key="`dtc-${rIdx}-${cIdx}`"
                        :x="10 + cIdx * 30"
                        :y="10 + rIdx * 28"
                        width="26"
                        height="24"
                        rx="5"
                        :fill="cell === 1 ? 'var(--m15-view-top-bg)' : 'var(--m15-proj-cell-off)'"
                        :stroke="cell === 1 ? 'var(--m15-view-top)' : 'var(--m15-proj-cell-empty-bd)'"
                        :stroke-dasharray="cell === 1 ? undefined : '3 3'"
                        stroke-width="1.8"
                      />
                      <template v-if="showAssist">
                        <text
                          v-for="(cell, cIdx) in row"
                          :key="`dtt-${rIdx}-${cIdx}`"
                          :x="23 + cIdx * 30"
                          :y="26 + rIdx * 28"
                          text-anchor="middle"
                          font-size="11"
                          font-weight="900"
                          fill="var(--m15-view-top)"
                        >
                          {{
                            cell === 1
                              ? deduceViewScene.v.objective === 'max'
                                ? `≤${deduceViewScene.baseCells.find((b) => b.x === cIdx && b.y === rIdx)?.cap ?? 1}`
                                : '底'
                              : '×'
                          }}
                        </text>
                      </template>
                    </g>
                  </svg>
                </div>

                <!-- 前面图 -->
                <div class="m15-deduce-card">
                  <span class="m13-pill is-mint">从前面看（定列高）</span>
                  <svg width="110" height="76" viewBox="0 0 110 76" role="img" aria-label="已知前面视图">
                    <g v-for="(row, rIdx) in deduceViewScene.v.frontGrid" :key="`df-${rIdx}`">
                      <rect
                        v-for="(cell, cIdx) in row"
                        :key="`dfc-${rIdx}-${cIdx}`"
                        :x="10 + cIdx * 30"
                        :y="10 + rIdx * 28"
                        width="26"
                        height="24"
                        rx="5"
                        :fill="cell === 1 ? 'var(--m15-view-front-bg)' : 'var(--m15-proj-cell-off)'"
                        :stroke="cell === 1 ? 'var(--m15-view-front)' : 'var(--m15-proj-cell-empty-bd)'"
                        :stroke-dasharray="cell === 1 ? undefined : '3 3'"
                        stroke-width="1.8"
                      />
                    </g>
                  </svg>
                </div>

                <!-- 可选左面图 -->
                <div v-if="deduceViewScene.v.leftGrid" class="m15-deduce-card">
                  <span class="m13-pill is-amber">从左面看（定行高）</span>
                  <svg width="86" height="76" viewBox="0 0 86 76" role="img" aria-label="已知左面视图">
                    <g v-for="(row, rIdx) in deduceViewScene.v.leftGrid" :key="`dl-${rIdx}`">
                      <rect
                        v-for="(cell, cIdx) in row"
                        :key="`dlc-${rIdx}-${cIdx}`"
                        :x="14 + cIdx * 30"
                        :y="10 + rIdx * 28"
                        width="26"
                        height="24"
                        rx="5"
                        :fill="cell === 1 ? 'var(--m15-view-left-bg)' : 'var(--m15-proj-cell-off)'"
                        :stroke="cell === 1 ? 'var(--m15-view-left)' : 'var(--m15-proj-cell-empty-bd)'"
                        :stroke-dasharray="cell === 1 ? undefined : '3 3'"
                        stroke-width="1.8"
                      />
                    </g>
                  </svg>
                </div>
              </div>

              <!-- 通关后完整揭示 2.5D 最优积木搭法 -->
              <svg
                v-if="solved"
                class="m13-svg-compact"
                viewBox="0 0 320 206"
                role="img"
                aria-label="通关揭示的 2.5D 最优立体搭法"
              >
                <polygon
                  v-for="tile in deduceViewScene.optimalScene.floor"
                  :key="tile.key"
                  :points="tile.points"
                  fill="var(--m15-floor-fill)"
                  stroke="var(--m15-floor-stroke)"
                  stroke-width="1.1"
                />
                <g v-for="cube in deduceViewScene.optimalScene.cubes" :key="cube.key">
                  <polygon :points="cube.topPoints" :fill="cube.isUpper ? 'var(--m13-cube-top-alt)' : 'var(--m13-cube-top)'" stroke="var(--m13-cube-stroke)" stroke-width="1.4" />
                  <polygon :points="cube.frontPoints" :fill="cube.isUpper ? 'var(--m13-cube-left-alt)' : 'var(--m13-cube-left)'" stroke="var(--m13-cube-stroke)" stroke-width="1.4" />
                  <polygon :points="cube.rightPoints" :fill="cube.isUpper ? 'var(--m13-cube-right-alt)' : 'var(--m13-cube-right)'" stroke="var(--m13-cube-stroke)" stroke-width="1.4" />
                </g>
              </svg>
            </template>

            <!-- ==================== 教具 2A：方格纸轴对称点击点亮 + 折叠校验 ==================== -->
            <template v-else-if="activeLevel.visual.kind === 'symmetry-grid' && symmetryGridStage">
              <svg
                class="m15-svg-wide"
                :viewBox="`0 0 ${symmetryGridStage.width} ${symmetryGridStage.height}`"
                role="img"
                :aria-label="`${activeLevel.title}方格纸轴对称画板`"
              >
                <!-- 网格竖线与列号 -->
                <g v-for="c in symmetryGridStage.v.cols + 1" :key="`sc-${c}`">
                  <line
                    :x1="SYM_PAD_X + (c - 1) * SYM_CELL"
                    :y1="SYM_PAD_Y"
                    :x2="SYM_PAD_X + (c - 1) * SYM_CELL"
                    :y2="SYM_PAD_Y + symmetryGridStage.v.rows * SYM_CELL"
                    stroke="var(--m13-stage-grid)"
                    stroke-width="1.2"
                  />
                  <text
                    :x="SYM_PAD_X + (c - 1) * SYM_CELL"
                    :y="SYM_PAD_Y + symmetryGridStage.v.rows * SYM_CELL + 18"
                    text-anchor="middle"
                    font-size="11"
                    font-weight="800"
                    fill="var(--m13-svg-muted)"
                  >
                    {{ c - 1 }}
                  </text>
                </g>

                <!-- 网格横线 -->
                <line
                  v-for="r in symmetryGridStage.v.rows + 1"
                  :key="`sr-${r}`"
                  :x1="SYM_PAD_X"
                  :y1="SYM_PAD_Y + (r - 1) * SYM_CELL"
                  :x2="SYM_PAD_X + symmetryGridStage.v.cols * SYM_CELL"
                  :y2="SYM_PAD_Y + (r - 1) * SYM_CELL"
                  stroke="var(--m13-stage-grid)"
                  stroke-width="1.2"
                />

                <!-- 左侧原图形 -->
                <polygon
                  :points="symmetryGridStage.leftPolyline"
                  fill="var(--m15-sym-left-fill)"
                  stroke="var(--m15-sym-left-stroke)"
                  stroke-width="2.6"
                  stroke-linejoin="round"
                />

                <!-- 右侧镜像折叠校验层 -->
                <polygon
                  v-if="showAssist || solved"
                  class="m15-fold-preview"
                  :points="symmetryGridStage.rightPolyline"
                  fill="var(--m15-sym-right-fill)"
                  stroke="var(--m15-sym-right-stroke)"
                  stroke-width="2.4"
                  stroke-dasharray="5 3"
                  stroke-linejoin="round"
                />

                <!-- 红色虚线对称轴 -->
                <line
                  :x1="symmetryGridStage.axisScreenX"
                  :y1="SYM_PAD_Y - 12"
                  :x2="symmetryGridStage.axisScreenX"
                  :y2="SYM_PAD_Y + symmetryGridStage.v.rows * SYM_CELL + 6"
                  stroke="var(--m15-axis-red)"
                  stroke-width="3"
                  stroke-dasharray="7 5"
                />
                <text
                  :x="symmetryGridStage.axisScreenX"
                  :y="SYM_PAD_Y - 15"
                  text-anchor="middle"
                  font-size="11.5"
                  font-weight="900"
                  fill="var(--m15-axis-red)"
                >
                  对称轴（第 {{ symmetryGridStage.v.axisX }} 列）
                </text>

                <!-- 右侧可点击对称格点 -->
                <g
                  v-for="dot in symmetryGridStage.clickableDots"
                  :key="dot.key"
                  class="m15-sym-hotspot"
                  role="button"
                  :aria-label="`点亮第 ${dot.gx} 列第 ${dot.gy} 行格点`"
                  @click="clickSymmetryGridDot(dot.gx, dot.gy)"
                >
                  <circle :cx="dot.cx" :cy="dot.cy" r="14" fill="transparent" />
                  <circle
                    class="m15-sym-hit-ring"
                    :cx="dot.cx"
                    :cy="dot.cy"
                    r="5.5"
                    fill="var(--m15-sym-right-fill)"
                    stroke="var(--m15-sym-right-stroke)"
                    stroke-width="1.2"
                    opacity="0.35"
                  />
                </g>

                <!-- 关键点与已点亮的对称点 -->
                <g v-for="t in symmetryGridStage.targets" :key="`tg-${t.label}`">
                  <line
                    v-if="t.found || showAssist || solved"
                    :x1="t.srcPos.cx"
                    :y1="t.srcPos.cy"
                    :x2="t.dstPos.cx"
                    :y2="t.dstPos.cy"
                    stroke="var(--m15-sym-dot-focus)"
                    stroke-width="1.8"
                    stroke-dasharray="4 3"
                  />
                  <circle
                    :cx="t.srcPos.cx"
                    :cy="t.srcPos.cy"
                    r="6.5"
                    fill="var(--m15-sym-dot-focus)"
                    stroke="#ffffff"
                    stroke-width="2"
                  />
                  <text
                    :x="t.srcPos.cx - 12"
                    :y="t.srcPos.cy - 9"
                    text-anchor="middle"
                    class="m13-svg-caption"
                  >
                    {{ t.label }}
                  </text>

                  <template v-if="t.found || showAssist || solved">
                    <circle
                      :cx="t.dstPos.cx"
                      :cy="t.dstPos.cy"
                      r="7"
                      fill="var(--m15-sym-dot-user)"
                      stroke="#ffffff"
                      stroke-width="2"
                    />
                    <text
                      :x="t.dstPos.cx + 13"
                      :y="t.dstPos.cy - 9"
                      text-anchor="middle"
                      class="m13-svg-caption"
                    >
                      {{ t.label }}′
                    </text>
                  </template>
                </g>
              </svg>

              <p
                v-if="symClickFeedback"
                class="m13-banner is-good"
                style="width: 100%; margin: 0"
                role="status"
              >
                {{ symClickFeedback }}
              </p>
              <p v-else class="m13-subtitle" style="margin: 0; text-align: center">
                💡 互动提示：直接点击红色虚线右侧方格上的圆点，找到并点亮对称点！
              </p>
            </template>

            <!-- ==================== 教具 2B：常见平面图形对称轴条数演示 ==================== -->
            <template v-else-if="activeLevel.visual.kind === 'symmetry-axes' && activeAxisShape">
              <div class="m15-shape-tabs" role="group" aria-label="切换查看图形的对称轴">
                <button
                  v-for="shape in activeLevel.visual.shapes"
                  :key="shape.id"
                  type="button"
                  class="m15-progress-pill"
                  :class="{ 'is-active': selectedAxisShapeId === shape.id }"
                  @click="sfxTap(); selectedAxisShapeId = shape.id"
                >
                  {{ shape.name }}
                </button>
              </div>

              <svg class="m13-svg-compact" viewBox="0 0 360 200" role="img" :aria-label="`${activeAxisShape.name}对称轴演示`">
                <!-- 正方形 -->
                <template v-if="activeAxisShape.shapeType === 'square'">
                  <rect x="115" y="35" width="130" height="130" fill="var(--m15-sym-left-fill)" stroke="var(--m15-sym-left-stroke)" stroke-width="2.8" />
                  <g v-if="showAssist || solved" stroke="var(--m15-axis-red)" stroke-width="2.2" stroke-dasharray="6 4">
                    <line x1="180" y1="18" x2="180" y2="182" />
                    <line x1="98" y1="100" x2="262" y2="100" />
                    <line x1="102" y1="22" x2="258" y2="178" />
                    <line x1="258" y1="22" x2="102" y2="178" />
                  </g>
                </template>

                <!-- 长方形 -->
                <template v-else-if="activeAxisShape.shapeType === 'rectangle'">
                  <rect x="85" y="50" width="190" height="100" fill="var(--m15-sym-left-fill)" stroke="var(--m15-sym-left-stroke)" stroke-width="2.8" />
                  <g v-if="showAssist || solved" stroke="var(--m15-axis-red)" stroke-width="2.2" stroke-dasharray="6 4">
                    <line x1="180" y1="26" x2="180" y2="174" />
                    <line x1="65" y1="100" x2="295" y2="100" />
                  </g>
                </template>

                <!-- 一般平行四边形 -->
                <template v-else-if="activeAxisShape.shapeType === 'parallelogram'">
                  <polygon points="118,52 276,52 242,148 84,148" fill="var(--m15-sym-left-fill)" stroke="var(--m15-sym-left-stroke)" stroke-width="2.8" />
                  <text v-if="showAssist || solved" x="180" y="180" text-anchor="middle" font-size="13" font-weight="900" fill="var(--m15-axis-red)">
                    沿任意线对折都无法完全重合 → 0 条对称轴
                  </text>
                </template>

                <!-- 等边三角形 -->
                <template v-else>
                  <polygon points="180,30 105,160 255,160" fill="var(--m15-sym-left-fill)" stroke="var(--m15-sym-left-stroke)" stroke-width="2.8" />
                  <g v-if="showAssist || solved" stroke="var(--m15-axis-red)" stroke-width="2.2" stroke-dasharray="6 4">
                    <line x1="180" y1="16" x2="180" y2="174" />
                    <line x1="94" y1="166" x2="230" y2="88" />
                    <line x1="266" y1="166" x2="130" y2="88" />
                  </g>
                </template>
              </svg>
            </template>

            <!-- ==================== 教具 2C：平移面积割补 & 草坪十字小路演示 ==================== -->
            <template v-else-if="activeLevel.visual.kind === 'translation-area'">
              <div class="m15-progress-pills" role="group" aria-label="控制平移拼合进度">
                <button
                  type="button"
                  class="m15-progress-pill"
                  :class="{ 'is-active': shiftStage === 0 }"
                  @click="setShiftProgress(0)"
                >
                  ① 原始图形 (0%)
                </button>
                <button
                  type="button"
                  class="m15-progress-pill"
                  :class="{ 'is-active': shiftStage === 50 }"
                  @click="setShiftProgress(50)"
                >
                  ② 平移进行中 (50%)
                </button>
                <button
                  type="button"
                  class="m15-progress-pill"
                  :class="{ 'is-active': shiftStage === 100 }"
                  @click="setShiftProgress(100)"
                >
                  ③ 一键平移拼合 (100%)
                </button>
              </div>

              <!-- 场景 A：月牙花坛弧形割补（6×4） -->
              <svg
                v-if="activeLevel.visual.spec.mode === 'cut-paste'"
                class="m15-svg-wide"
                viewBox="0 0 460 220"
                role="img"
                aria-label="月牙花坛一键平移拼合演示"
              >
                <!-- 背景网格（每格 36px，10 列 × 4 行） -->
                <g stroke="var(--m13-stage-grid)" stroke-width="1.2">
                  <line v-for="c in 11" :key="`mc-${c}`" :x1="50 + (c - 1) * 36" y1="36" :x2="50 + (c - 1) * 36" y2="180" />
                  <line v-for="r in 5" :key="`mr-${r}`" x1="50" :y1="36 + (r - 1) * 36" x2="410" :y2="36 + (r - 1) * 36" />
                </g>

                <!-- 静态主体（x=122 到 338，右端带半圆凹口） -->
                <path
                  d="M 122 36 L 338 36 A 72 72 0 0 0 338 180 L 122 180 Z"
                  fill="var(--m15-flower-fill)"
                  stroke="var(--m15-grass-stroke)"
                  stroke-width="2.4"
                />

                <!-- 可平移的左端半圆凸出块（右移 6 格 = 216px） -->
                <g
                  class="m15-shift-smooth"
                  :style="{ transform: `translateX(${(shiftStage / 100) * 216}px)` }"
                >
                  <path
                    d="M 122 36 A 72 72 0 0 0 122 180 Z"
                    fill="var(--m15-flower-move-fill)"
                    stroke="var(--m15-flower-move-stroke)"
                    stroke-width="2.6"
                  />
                  <text x="92" y="113" text-anchor="middle" font-size="11.5" font-weight="900" fill="var(--m15-flower-move-stroke)">
                    平移块
                  </text>
                </g>

                <!-- 目标长方形虚线框与尺寸标注 -->
                <rect
                  x="122"
                  y="36"
                  width="216"
                  height="144"
                  fill="none"
                  stroke="var(--m15-axis-red)"
                  stroke-width="2"
                  stroke-dasharray="6 4"
                />
                <text x="230" y="26" text-anchor="middle" class="m13-svg-caption">
                  长 = {{ activeLevel.visual.spec.rectWidth }} 米（6 格）
                </text>
                <text x="366" y="112" text-anchor="start" class="m13-svg-caption">
                  宽 = {{ activeLevel.visual.spec.rectHeight }} 米
                </text>
                <text x="230" y="204" text-anchor="middle" font-size="12.5" font-weight="900" fill="var(--m15-grass-stroke)">
                  {{
                    shiftStage === 100
                      ? '左端弧形向右平移 6 格，严丝合缝拼成标准长方形！'
                      : '点击上方「一键平移拼合」，把左端黄色弧形块平推补入右端凹口'
                  }}
                </text>
              </svg>

              <!-- 场景 B：阳光草坪十字小路平移消去（12×8，路宽 2） -->
              <svg
                v-else
                class="m15-svg-wide"
                viewBox="0 0 460 236"
                role="img"
                aria-label="阳光草坪十字小路平移消去演示"
              >
                <!-- 大草坪底框（代表 12m × 8m：比例 24px/m => 288×192，起点 x=86, y=24） -->
                <rect
                  x="86"
                  y="24"
                  width="288"
                  height="192"
                  rx="6"
                  fill="var(--m15-path-fill)"
                  stroke="var(--m15-path-stroke)"
                  stroke-width="2.2"
                />

                <!-- 左上草坪（固定 5m×3m => 120×72） -->
                <rect x="86" y="24" width="120" height="72" fill="var(--m15-grass-fill)" stroke="var(--m15-grass-stroke)" stroke-width="2" />

                <!-- 右上草坪（5m×3m => 120×72，向左平移路宽 2m = 48px） -->
                <g
                  class="m15-shift-smooth"
                  :style="{ transform: `translateX(${-(shiftStage / 100) * 48}px)` }"
                >
                  <rect x="254" y="24" width="120" height="72" fill="var(--m15-grass-fill)" stroke="var(--m15-grass-stroke)" stroke-width="2" />
                </g>

                <!-- 左下草坪（5m×3m => 120×72，向上平移路宽 2m = 48px） -->
                <g
                  class="m15-shift-smooth"
                  :style="{ transform: `translateY(${-(shiftStage / 100) * 48}px)` }"
                >
                  <rect x="86" y="144" width="120" height="72" fill="var(--m15-grass-fill)" stroke="var(--m15-grass-stroke)" stroke-width="2" />
                </g>

                <!-- 右下草坪（5m×3m => 120×72，向左上平移 (-48px, -48px)） -->
                <g
                  class="m15-shift-smooth"
                  :style="{ transform: `translate(${-(shiftStage / 100) * 48}px, ${-(shiftStage / 100) * 48}px)` }"
                >
                  <rect x="254" y="144" width="120" height="72" fill="var(--m15-grass-fill)" stroke="var(--m15-grass-stroke)" stroke-width="2" />
                </g>

                <!-- 尺寸标注 -->
                <text x="230" y="16" text-anchor="middle" class="m13-svg-caption">
                  原总长 {{ activeLevel.visual.spec.totalWidth }} 米（竖路宽 {{ activeLevel.visual.spec.verticalPathWidth }} 米）
                </text>
                <text x="74" y="122" text-anchor="end" class="m13-svg-caption">
                  原宽 {{ activeLevel.visual.spec.totalHeight }} 米
                </text>
                <text
                  v-if="shiftStage === 100"
                  x="206"
                  y="102"
                  text-anchor="middle"
                  font-size="14"
                  font-weight="900"
                  fill="var(--m15-grass-stroke)"
                >
                  新长 ({{ activeLevel.visual.spec.totalWidth }}−{{ activeLevel.visual.spec.verticalPathWidth }}) × 新宽 ({{ activeLevel.visual.spec.totalHeight }}−{{ activeLevel.visual.spec.horizontalPathWidth }})
                </text>
                <text
                  v-else
                  x="230"
                  y="124"
                  text-anchor="middle"
                  font-size="12"
                  font-weight="900"
                  fill="var(--m15-path-stroke)"
                >
                  {{
                    activeLevel.visual.spec.verticalPathWidth ===
                    activeLevel.visual.spec.horizontalPathWidth
                      ? `宽 ${activeLevel.visual.spec.verticalPathWidth} 米十字小路`
                      : `竖路宽 ${activeLevel.visual.spec.verticalPathWidth} 米 · 横路宽 ${activeLevel.visual.spec.horizontalPathWidth} 米十字小路`
                  }}
                </text>
              </svg>
            </template>

            <!-- ==================== 教具 3A：租船/租车动态调配台 ==================== -->
            <template v-else-if="vehicleBoard">
              <div class="m15-booking-board">
                <div class="m15-preset-row">
                  <button type="button" class="m15-progress-pill" @click="applyVehiclePreset('all-big')">
                    试试全租{{ vehicleBoard.cfg.bigLabel }}
                  </button>
                  <button type="button" class="m15-progress-pill" @click="applyVehiclePreset('all-small')">
                    试试全租{{ vehicleBoard.cfg.smallLabel }}
                  </button>
                  <button type="button" class="m15-progress-pill" @click="applyVehiclePreset('reset')">
                    恢复初始方案
                  </button>
                </div>

                <!-- 大船 / 小船步进调整卡片 -->
                <div class="m15-stepper-grid">
                  <div class="m15-stepper-card is-big">
                    <div class="m15-stepper-head">
                      <span>🚢 {{ vehicleBoard.cfg.bigLabel }}（限乘 {{ vehicleBoard.cfg.bigSeats }} 人）</span>
                      <span class="m15-stepper-sub">
                        {{ vehicleBoard.cfg.bigPrice }} 元/{{ vehicleBoard.cfg.unitName }}
                        <template v-if="showAssist">
                          · {{ Math.round(vehicleBoard.cfg.bigPrice / vehicleBoard.cfg.bigSeats) }} 元/人
                        </template>
                      </span>
                    </div>
                    <div class="m15-stepper-controls">
                      <button
                        type="button"
                        class="m15-step-btn"
                        :disabled="bigCount <= 0"
                        :aria-label="`减少1${vehicleBoard.cfg.unitName}${vehicleBoard.cfg.bigLabel}`"
                        @click="adjustVehicle('big', -1)"
                      >
                        −
                      </button>
                      <span class="m15-step-value">{{ bigCount }} {{ vehicleBoard.cfg.unitName }}</span>
                      <button
                        type="button"
                        class="m15-step-btn"
                        :aria-label="`增加1${vehicleBoard.cfg.unitName}${vehicleBoard.cfg.bigLabel}`"
                        @click="adjustVehicle('big', 1)"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div class="m15-stepper-card is-small">
                    <div class="m15-stepper-head">
                      <span>⛵ {{ vehicleBoard.cfg.smallLabel }}（限乘 {{ vehicleBoard.cfg.smallSeats }} 人）</span>
                      <span class="m15-stepper-sub">
                        {{ vehicleBoard.cfg.smallPrice }} 元/{{ vehicleBoard.cfg.unitName }}
                        <template v-if="showAssist">
                          · {{ Math.round(vehicleBoard.cfg.smallPrice / vehicleBoard.cfg.smallSeats) }} 元/人
                        </template>
                      </span>
                    </div>
                    <div class="m15-stepper-controls">
                      <button
                        type="button"
                        class="m15-step-btn"
                        :disabled="smallCount <= 0"
                        :aria-label="`减少1${vehicleBoard.cfg.unitName}${vehicleBoard.cfg.smallLabel}`"
                        @click="adjustVehicle('small', -1)"
                      >
                        −
                      </button>
                      <span class="m15-step-value">{{ smallCount }} {{ vehicleBoard.cfg.unitName }}</span>
                      <button
                        type="button"
                        class="m15-step-btn"
                        :aria-label="`增加1${vehicleBoard.cfg.unitName}${vehicleBoard.cfg.smallLabel}`"
                        @click="adjustVehicle('small', 1)"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>

                <!-- SVG 船队座位与费用对比条 -->
                <svg
                  class="m15-svg-wide"
                  :viewBox="`0 0 540 ${Math.max(120, Math.ceil(Math.max(vehicleBoard.units.length, 1) / 4) * 58 + 64)}`"
                  role="img"
                  aria-label="租船座位占用与租金实时对比图"
                >
                  <g
                    v-for="(u, uIdx) in vehicleBoard.units"
                    :key="u.key"
                    :transform="`translate(${16 + (uIdx % 4) * 130}, ${10 + Math.floor(uIdx / 4) * 58})`"
                  >
                    <rect
                      x="0"
                      y="0"
                      width="120"
                      height="48"
                      rx="11"
                      :fill="u.kind === 'big' ? 'var(--m15-boat-big-bg)' : 'var(--m15-boat-small-bg)'"
                      :stroke="u.kind === 'big' ? 'var(--m15-boat-big-bd)' : 'var(--m15-boat-small-bd)'"
                      stroke-width="1.6"
                    />
                    <text
                      x="8"
                      y="17"
                      font-size="11"
                      font-weight="900"
                      :fill="u.kind === 'big' ? 'var(--m15-boat-big-ink)' : 'var(--m15-boat-small-ink)'"
                    >
                      {{ u.label }} ({{ u.price }}元)
                    </text>
                    <circle
                      v-for="sIdx in u.seats"
                      :key="`${u.key}-s-${sIdx}`"
                      :cx="14 + (sIdx - 1) * 13.5"
                      cy="34"
                      r="5"
                      :fill="sIdx <= u.filled ? 'var(--m15-seat-filled)' : 'var(--m15-seat-empty-bg)'"
                      :stroke="sIdx <= u.filled ? 'var(--m15-boat-small-bd)' : 'var(--m15-seat-empty-bd)'"
                      stroke-width="1.2"
                    />
                  </g>

                  <!-- 底部费用进度对比条 -->
                  <g :transform="`translate(16, ${Math.ceil(Math.max(vehicleBoard.units.length, 1) / 4) * 58 + 16})`">
                    <text x="0" y="13" font-size="12" font-weight="900" fill="var(--m13-svg-ink)">
                      当前方案总租金对比条（对比全租{{ vehicleBoard.cfg.smallLabel }} {{ vehicleBoard.allSmallCost }} 元）
                    </text>
                    <rect x="0" y="21" width="508" height="16" rx="8" fill="var(--m15-seat-empty-bg)" stroke="var(--m15-seat-empty-bd)" stroke-width="1.2" />
                    <rect
                      x="0"
                      y="21"
                      :width="Math.max(24, (vehicleBoard.costBarPercent / 100) * 508)"
                      height="16"
                      rx="8"
                      :fill="vehicleBoard.shortage > 0 ? 'var(--m15-seat-short-bd)' : 'var(--m15-seat-filled)'"
                    />
                  </g>
                </svg>

                <!-- 实时三大指标卡 -->
                <div class="m15-metrics-strip">
                  <div class="m15-metric-box" :class="vehicleBoard.shortage > 0 ? 'is-warn' : 'is-good'">
                    <span class="m15-metric-label">总座位数 / 需乘人数</span>
                    <span class="m15-metric-val">{{ vehicleBoard.totalSeats }} / {{ vehicleBoard.cfg.totalPeople }} 人</span>
                  </div>
                  <div class="m15-metric-box" :class="vehicleBoard.shortage > 0 ? 'is-warn' : ''">
                    <span class="m15-metric-label">
                      {{ vehicleBoard.shortage > 0 ? '⚠️ 座位不够' : '当前空座数' }}
                    </span>
                    <span class="m15-metric-val">
                      {{ vehicleBoard.shortage > 0 ? `还差 ${vehicleBoard.shortage} 座` : `空 ${vehicleBoard.emptySeats} 座` }}
                    </span>
                  </div>
                  <div class="m15-metric-box">
                    <span class="m15-metric-label">当前组合总租金</span>
                    <span class="m15-metric-val">{{ vehicleBoard.totalCost }} 元</span>
                  </div>
                </div>
              </div>
            </template>

            <!-- ==================== 教具 3B：景区买票动态分配台 ==================== -->
            <template v-else-if="ticketBoard">
              <div class="m15-booking-board">
                <div class="m15-preset-row">
                  <button type="button" class="m15-progress-pill" @click="applyTicketPreset('all-single')">
                    方案一：全买散客
                  </button>
                  <button type="button" class="m15-progress-pill" @click="applyTicketPreset('all-group')">
                    方案二：全买团体
                  </button>
                  <button type="button" class="m15-progress-pill" @click="applyTicketPreset('reset')">
                    恢复初始方案
                  </button>
                </div>

                <div class="m15-stepper-grid">
                  <div class="m15-stepper-card is-group">
                    <div class="m15-stepper-head">
                      <span>🧑‍💼 加入团体票的成人</span>
                      <span class="m15-stepper-sub">共 {{ ticketBoard.cfg.adultCount }} 位成人（散客 {{ ticketBoard.cfg.adultPrice }} 元）</span>
                    </div>
                    <div class="m15-stepper-controls">
                      <button
                        type="button"
                        class="m15-step-btn"
                        :disabled="groupAdults <= 0"
                        aria-label="减少1位成人入团"
                        @click="adjustTicket('adult', -1)"
                      >
                        −
                      </button>
                      <span class="m15-step-value">{{ groupAdults }} 人入团</span>
                      <button
                        type="button"
                        class="m15-step-btn"
                        :disabled="groupAdults >= ticketBoard.cfg.adultCount"
                        aria-label="增加1位成人入团"
                        @click="adjustTicket('adult', 1)"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div class="m15-stepper-card is-adult">
                    <div class="m15-stepper-head">
                      <span>🧒 加入团体票的儿童</span>
                      <span class="m15-stepper-sub">共 {{ ticketBoard.cfg.childCount }} 位儿童（散客 {{ ticketBoard.cfg.childPrice }} 元）</span>
                    </div>
                    <div class="m15-stepper-controls">
                      <button
                        type="button"
                        class="m15-step-btn"
                        :disabled="groupChildren <= 0"
                        aria-label="减少1位儿童入团"
                        @click="adjustTicket('child', -1)"
                      >
                        −
                      </button>
                      <span class="m15-step-value">{{ groupChildren }} 人入团</span>
                      <button
                        type="button"
                        class="m15-step-btn"
                        :disabled="groupChildren >= ticketBoard.cfg.childCount"
                        aria-label="增加1位儿童入团"
                        @click="adjustTicket('child', 1)"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>

                <!-- SVG 分组购票可视化与费用对比条 -->
                <svg class="m15-svg-wide" viewBox="0 0 540 132" role="img" aria-label="景区购票方案实时分配与费用对比图">
                  <!-- 团体票区 -->
                  <rect
                    x="14"
                    y="10"
                    width="250"
                    height="66"
                    rx="14"
                    fill="var(--m15-ticket-group-bg)"
                    :stroke="ticketBoard.groupEligible ? 'var(--m15-ticket-group-bd)' : 'var(--m15-seat-short-bd)'"
                    stroke-width="1.8"
                  />
                  <text x="26" y="30" font-size="12" font-weight="900" fill="var(--m15-ticket-group-ink)">
                    团体票区（{{ ticketBoard.groupSize }} 人 · 门槛 {{ ticketBoard.cfg.groupMinPeople }} 人）
                  </text>
                  <text x="26" y="56" font-size="12" font-weight="800" fill="var(--m13-svg-ink)">
                    {{
                      ticketBoard.groupEligible
                        ? `✓ 已达标：${groupAdults}成人 + ${groupChildren}儿童 × ${ticketBoard.cfg.groupPrice}元`
                        : ticketBoard.groupSize === 0
                          ? '当前未开团体票'
                          : `未满 ${ticketBoard.cfg.groupMinPeople} 人，暂按散客计价`
                    }}
                  </text>

                  <!-- 散客票区 -->
                  <rect
                    x="278"
                    y="10"
                    width="248"
                    height="66"
                    rx="14"
                    fill="var(--m15-boat-small-bg)"
                    stroke="var(--m15-boat-small-bd)"
                    stroke-width="1.8"
                  />
                  <text x="290" y="30" font-size="12" font-weight="900" fill="var(--m15-boat-small-ink)">
                    单买散客区（{{ ticketBoard.singleAdults + ticketBoard.singleChildren }} 人）
                  </text>
                  <text x="290" y="56" font-size="12" font-weight="800" fill="var(--m13-svg-ink)">
                    成人 {{ ticketBoard.singleAdults }} 人({{ ticketBoard.cfg.adultPrice }}元) · 儿童 {{ ticketBoard.singleChildren }} 人({{ ticketBoard.cfg.childPrice }}元)
                  </text>

                  <!-- 总票价对比条 -->
                  <text x="16" y="98" font-size="12" font-weight="900" fill="var(--m13-svg-ink)">
                    {{
                      solved
                        ? `当前总票价对比（全散客 ${ticketBoard.singleAllCost} 元 · 全团体 ${ticketBoard.groupAllCost} 元）`
                        : `当前手调方案总票价：${ticketBoard.currentCost} 元（动手调整入团人数，比较更省钱的组合）`
                    }}
                  </text>
                  <rect x="16" y="106" width="508" height="16" rx="8" fill="var(--m15-seat-empty-bg)" stroke="var(--m15-seat-empty-bd)" stroke-width="1.2" />
                  <rect
                    x="16"
                    y="106"
                    :width="Math.max(24, (ticketBoard.costBarPercent / 100) * 508)"
                    height="16"
                    rx="8"
                    fill="var(--m15-seat-filled)"
                  />
                </svg>

                <div class="m15-metrics-strip">
                  <div class="m15-metric-box" :class="ticketBoard.groupEligible ? 'is-good' : ''">
                    <span class="m15-metric-label">团体票状态</span>
                    <span class="m15-metric-val">
                      {{ ticketBoard.groupEligible ? `已成团 (${ticketBoard.groupSize}人)` : '散客计价' }}
                    </span>
                  </div>
                  <div class="m15-metric-box">
                    <span class="m15-metric-label">单买剩余票</span>
                    <span class="m15-metric-val">{{ ticketBoard.singleAdults }} 成人 + {{ ticketBoard.singleChildren }} 儿童</span>
                  </div>
                  <div class="m15-metric-box">
                    <span class="m15-metric-label">当前方案总票价</span>
                    <span class="m15-metric-val">{{ ticketBoard.currentCost }} 元</span>
                  </div>
                </div>
              </div>
            </template>

            <div class="m13-toolbar-row">
              <button type="button" class="btn btn-soft m13-btn" @click="toggleAssist">
                {{ showAssist ? activeLevel.assistActiveLabel : activeLevel.assistBtnLabel }}
              </button>
            </div>
          </div>

          <!-- ==================== Step 1：3 选 1 策略与视图辨识 ==================== -->
          <div>
            <p class="m13-stage-heading">{{ activeLevel.step1Prompt }}</p>
          </div>

          <div class="m13-option-grid" role="radiogroup" aria-label="选择第 1 步策略判断">
            <button
              v-for="(opt, oIdx) in activeLevel.step1Options"
              :key="opt.id"
              type="button"
              role="radio"
              class="m13-option-btn"
              :class="{
                'has-preview': Boolean(opt.gridPreview),
                'is-correct': step1Verified && opt.isCorrect,
                'is-wrong': !step1Verified && selectedOptionId === opt.id && !opt.isCorrect,
                'is-selected': !step1Verified && selectedOptionId === opt.id && opt.isCorrect
              }"
              :aria-checked="selectedOptionId === opt.id"
              :disabled="step1Verified"
              @click="chooseStep1Option(opt)"
            >
              <div class="m13-option-head">
                <span class="m13-option-tag">{{ optionLetter(oIdx) }}</span>
                <span>{{ opt.label }}</span>
              </div>

              <!-- 三视图辨识关附带迷你 2D 网格图 -->
              <div v-if="opt.gridPreview" class="m13-mini-grid-wrap">
                <svg
                  :width="(opt.gridPreview[0]?.length ?? 3) * 24 + 8"
                  :height="opt.gridPreview.length * 22 + 8"
                  :viewBox="`0 0 ${(opt.gridPreview[0]?.length ?? 3) * 24 + 8} ${opt.gridPreview.length * 22 + 8}`"
                  aria-hidden="true"
                >
                  <g v-for="(row, rIdx) in opt.gridPreview" :key="`mg-${opt.id}-${rIdx}`">
                    <rect
                      v-for="(cell, cIdx) in row"
                      :key="`mgc-${rIdx}-${cIdx}`"
                      :x="4 + cIdx * 24"
                      :y="4 + rIdx * 22"
                      width="20"
                      height="18"
                      rx="4"
                      :fill="cell === 1 ? 'var(--m15-proj-cell-on)' : 'var(--m15-proj-cell-off)'"
                      :stroke="cell === 1 ? 'var(--m15-proj-cell-stroke)' : 'var(--m15-proj-cell-empty-bd)'"
                      stroke-width="1.4"
                    />
                  </g>
                </svg>
              </div>
            </button>
          </div>

          <div
            v-if="step1Feedback"
            class="m13-banner"
            :class="step1Verified ? 'is-good' : 'is-warn'"
            role="status"
            aria-live="polite"
          >
            {{ step1Feedback }}
          </div>
        </section>

        <!-- ==================== Step 2：0 系统键盘 · 复用 MathNumericKeypad ==================== -->
        <section v-if="step1Verified" class="m13-shell" aria-label="第 2 步数字键盘作答">
          <MathNumericKeypad
            :model-value="answerInput"
            :label="activeLevel.step2Label"
            :unit="activeLevel.step2Unit"
            :placeholder="activeLevel.step2Placeholder"
            :disabled="solved"
            :invalid="Boolean(answerCheck && !answerCheck.ok)"
            :allow-decimal="false"
            submit-label="提交验证"
            :input-id="`spatial-keypad-${activeLevel.id}`"
            @update:model-value="handleAnswerUpdate"
            @submit="submitAnswer"
          />

          <div v-if="!solved" class="m13-action-row">
            <button
              type="button"
              class="btn btn-soft m13-btn"
              @click="sfxTap(); showHint = !showHint"
            >
              {{ showHint ? '收起思路提示' : '💡 思路锦囊（不剧透）' }}
            </button>
          </div>

          <div v-if="showHint && !solved" class="m13-banner is-hint" role="note">
            <strong>💡 思路锦囊：</strong>{{ activeLevel.hint }}
          </div>

          <div
            v-if="answerCheck && !answerCheck.ok"
            class="m13-banner is-warn"
            role="status"
            aria-live="polite"
          >
            {{ answerCheck.feedback }}
          </div>
        </section>

        <!-- ==================== Step 3：过关规律复盘 ==================== -->
        <section
          v-if="solved"
          class="m13-summary-card"
          role="status"
          aria-live="polite"
        >
          <div class="m13-topbar">
            <strong style="font-size: 1.08rem">
              🎉 挑战成功！{{ activeLevel.verifiedFormula }}
            </strong>
            <div class="m13-topbar-stats">
              <span v-if="!hasMistakeInLevel" class="m13-pill is-sky">一次通关 ✨</span>
              <span class="m13-pill is-amber">★ +{{ activeLevel.stars }} 颗星</span>
            </div>
          </div>

          <ul class="m13-breakdown-list">
            <li v-for="(stepText, sIdx) in activeLevel.breakdownSteps" :key="sIdx">
              <strong>要点 {{ sIdx + 1 }}：</strong>{{ stepText }}
            </li>
          </ul>

          <div class="m13-action-row">
            <button
              v-if="nextLevel"
              type="button"
              class="btn btn-primary m13-btn"
              @click="openLevel(nextLevel)"
            >
              挑战下一关：{{ nextLevel.title }} →
            </button>
            <button type="button" class="btn btn-soft m13-btn" @click="backToMap">
              返回关卡地图
            </button>
          </div>
        </section>
      </article>
    </template>
  </section>
</template>
