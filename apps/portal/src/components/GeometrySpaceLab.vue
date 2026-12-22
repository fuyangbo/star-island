<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import '../styles/math-v13.css';
import MathNumericKeypad from './MathNumericKeypad.vue';
import {
  GEOMETRY_SPACE_CATEGORIES,
  GEOMETRY_SPACE_LEVELS,
  computeCubeProjection,
  evaluateGeometrySpaceAnswer,
  type CubeCoord,
  type GeometryAnswerCheck,
  type GeometrySpaceCategory,
  type GeometrySpaceLevel,
  type GeometryStep1Option,
  type NetCell,
  type ViewDirection
} from '../data/geometrySpaceLevels';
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

type CategoryFilter = 'all' | GeometrySpaceCategory;

const selectedCategory = ref<CategoryFilter>('all');
const activeLevelId = ref<string | null>(null);
const localCompletedSet = ref<Set<string>>(new Set());

// 单关交互态
const showAssist = ref<boolean>(false);
const activeCubeView = ref<ViewDirection>('front');
const selectedOptionId = ref<string | null>(null);
const step1Verified = ref<boolean>(false);
const step1Feedback = ref<string>('');
const answerInput = ref<string>('');
const answerCheck = ref<GeometryAnswerCheck | null>(null);
const showHint = ref<boolean>(false);
const solved = ref<boolean>(false);
const hasMistakeInLevel = ref<boolean>(false);
const emittedMistakeKeys = ref<Set<string>>(new Set());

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
  GEOMETRY_SPACE_LEVELS.filter((lvl) => completedIdSet.value.has(lvl.id)).length
);

const filteredLevels = computed<GeometrySpaceLevel[]>(() => {
  if (selectedCategory.value === 'all') {
    return [...GEOMETRY_SPACE_LEVELS];
  }
  return GEOMETRY_SPACE_LEVELS.filter((lvl) => lvl.category === selectedCategory.value);
});

const activeLevel = computed<GeometrySpaceLevel | null>(() => {
  if (!activeLevelId.value) return null;
  return GEOMETRY_SPACE_LEVELS.find((lvl) => lvl.id === activeLevelId.value) ?? null;
});

const nextLevel = computed<GeometrySpaceLevel | null>(() => {
  if (!activeLevel.value) return null;
  const list =
    filteredLevels.value.length > 0 ? filteredLevels.value : [...GEOMETRY_SPACE_LEVELS];
  const idx = list.findIndex((lvl) => lvl.id === activeLevel.value?.id);
  if (idx >= 0 && idx + 1 < list.length) {
    return list[idx + 1] ?? null;
  }
  const allIdx = GEOMETRY_SPACE_LEVELS.findIndex((lvl) => lvl.id === activeLevel.value?.id);
  if (allIdx >= 0 && allIdx + 1 < GEOMETRY_SPACE_LEVELS.length) {
    return GEOMETRY_SPACE_LEVELS[allIdx + 1] ?? null;
  }
  return null;
});

function categoryCount(cat: CategoryFilter): number {
  if (cat === 'all') return GEOMETRY_SPACE_LEVELS.length;
  return GEOMETRY_SPACE_LEVELS.filter((lvl) => lvl.category === cat).length;
}

function categoryBadgeClass(cat: GeometrySpaceCategory): string {
  switch (cat) {
    case 'angle':
      return 'is-sky';
    case 'trapezoid':
      return 'is-coral';
    case 'views':
      return 'is-mint';
    case 'triangle-move':
      return 'is-amber';
    case 'cube-net':
      return 'is-violet';
  }
}

function resetLocalLevelState() {
  showAssist.value = false;
  const v = activeLevel.value?.visual;
  activeCubeView.value = v && v.kind === 'cubes' ? v.initialDirection : 'front';
  selectedOptionId.value = null;
  step1Verified.value = false;
  step1Feedback.value = '';
  answerInput.value = '';
  answerCheck.value = null;
  showHint.value = false;
  solved.value = false;
  hasMistakeInLevel.value = false;
  emittedMistakeKeys.value = new Set();
}

function openLevel(lvl: GeometrySpaceLevel) {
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
  if (showAssist.value) {
    sfxMagic();
  } else {
    sfxTap();
  }
}

function selectCubeView(dir: ViewDirection) {
  sfxTap();
  activeCubeView.value = dir;
}

function recordMistakeOnce(
  lvl: GeometrySpaceLevel,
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

function chooseStep1Option(opt: GeometryStep1Option) {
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

  const check = evaluateGeometrySpaceAnswer(lvl, answerInput.value);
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

// ==================== 教具 1：高清半圆 SVG 量角器计算 ====================
const PRO_CX = 230;
const PRO_CY = 210;
const PRO_R_OUTER = 164;
const PRO_R_INNER = 114;

function polarPoint(degFromRight: number, radius: number): { x: number; y: number } {
  const rad = (degFromRight * Math.PI) / 180;
  return {
    x: Number((PRO_CX + radius * Math.cos(rad)).toFixed(2)),
    y: Number((PRO_CY - radius * Math.sin(rad)).toFixed(2))
  };
}

interface ProtractorTick {
  deg: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  major: boolean;
  outerLabel?: number;
  innerLabel?: number;
  outerX?: number;
  outerY?: number;
  innerX?: number;
  innerY?: number;
}

const protractorTicks = computed<ProtractorTick[]>(() => {
  const list: ProtractorTick[] = [];
  for (let deg = 0; deg <= 180; deg += 5) {
    const major = deg % 10 === 0;
    const p1 = polarPoint(deg, PRO_R_OUTER);
    const p2 = polarPoint(deg, major ? PRO_R_OUTER - 13 : PRO_R_OUTER - 7);
    const tick: ProtractorTick = {
      deg,
      x1: p1.x,
      y1: p1.y,
      x2: p2.x,
      y2: p2.y,
      major
    };
    if (major) {
      const outerPos = polarPoint(deg, PRO_R_OUTER - 24);
      const innerPos = polarPoint(deg, PRO_R_INNER - 11);
      // 外圈：左侧为 0°，右侧为 180° → 180 - deg
      tick.outerLabel = 180 - deg;
      // 内圈：右侧为 0°，左侧为 180° → deg
      tick.innerLabel = deg;
      tick.outerX = outerPos.x;
      tick.outerY = outerPos.y;
      tick.innerX = innerPos.x;
      tick.innerY = innerPos.y;
    }
    list.push(tick);
  }
  return list;
});

function buildSectorPath(startDegFromRight: number, endDegFromRight: number, radius: number): string {
  const pStart = polarPoint(startDegFromRight, radius);
  const pEnd = polarPoint(endDegFromRight, radius);
  const sweepFlag = endDegFromRight >= startDegFromRight ? 0 : 1;
  return `M ${PRO_CX} ${PRO_CY} L ${pStart.x} ${pStart.y} A ${radius} ${radius} 0 0 ${sweepFlag} ${pEnd.x} ${pEnd.y} Z`;
}

const protractorAngleGeometry = computed(() => {
  const v = activeLevel.value?.visual;
  if (!v || v.kind !== 'protractor') return null;

  const startDeg = v.openDirection === 'right' ? 0 : 180;
  const endDeg = v.openDirection === 'right' ? v.angleDeg : 180 - v.angleDeg;
  const zeroRayEnd = polarPoint(startDeg, PRO_R_OUTER + 14);
  const targetRayEnd = polarPoint(endDeg, PRO_R_OUTER + 14);
  const sectorPath = buildSectorPath(startDeg, endDeg, 96);

  let setSquarePathA = '';
  let setSquarePathB = '';
  let splitRayEnd: { x: number; y: number } | null = null;
  if (v.setSquares) {
    const [aDeg, bDeg] = v.setSquares;
    const midDeg = v.openDirection === 'right' ? aDeg : 180 - aDeg;
    const totalEndDeg = v.openDirection === 'right' ? aDeg + bDeg : 180 - (aDeg + bDeg);
    setSquarePathA = buildSectorPath(startDeg, midDeg, 130);
    setSquarePathB = buildSectorPath(midDeg, totalEndDeg, 130);
    splitRayEnd = polarPoint(midDeg, 142);
  }

  return {
    startDeg,
    endDeg,
    zeroRayEnd,
    targetRayEnd,
    sectorPath,
    setSquarePathA,
    setSquarePathB,
    splitRayEnd
  };
});

// ==================== 教具 2：等轴测 3D 小正方体渲染 ====================
interface RenderedIsoCube {
  key: string;
  topPoints: string;
  leftPoints: string;
  rightPoints: string;
  isUpper: boolean;
}

function isoProject(col: number, depth: number, layer: number): { x: number; y: number } {
  // 基准原点经过精确居中，适配 viewBox 0 0 460 250
  const originX = 198;
  const originY = 148;
  const x = originX + col * 38 - depth * 32;
  const y = originY + col * 18 + depth * 20 - layer * 38;
  return { x, y };
}

const renderedIsoCubes = computed<RenderedIsoCube[]>(() => {
  const v = activeLevel.value?.visual;
  if (!v || v.kind !== 'cubes') return [];

  // 严格画家算法：先画后方/左方 (col + depth 较小)，再画下层 (layer 较小)
  const sorted: CubeCoord[] = [...v.cubes].sort((a, b) => {
    const depthDiff = a.col + a.depth - (b.col + b.depth);
    if (depthDiff !== 0) return depthDiff;
    return a.layer - b.layer;
  });

  return sorted.map((c) => {
    const p100 = isoProject(c.col + 1, c.depth, c.layer);
    const p110 = isoProject(c.col + 1, c.depth + 1, c.layer);
    const p010 = isoProject(c.col, c.depth + 1, c.layer);

    const p001 = isoProject(c.col, c.depth, c.layer + 1);
    const p101 = isoProject(c.col + 1, c.depth, c.layer + 1);
    const p111 = isoProject(c.col + 1, c.depth + 1, c.layer + 1);
    const p011 = isoProject(c.col, c.depth + 1, c.layer + 1);

    const fmtPt = (p: { x: number; y: number }) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    // 顶面：z = layer + 1 四顶点
    const topPoints = [p001, p101, p111, p011].map(fmtPt).join(' ');
    // 左前面（朝 depth+1）：(col, depth+1) -> (col+1, depth+1)
    const leftPoints = [p011, p111, p110, p010].map(fmtPt).join(' ');
    // 右侧面（朝 col+1）：(col+1, depth) -> (col+1, depth+1)
    const rightPoints = [p101, p111, p110, p100].map(fmtPt).join(' ');

    return {
      key: `${c.col}-${c.depth}-${c.layer}`,
      topPoints,
      leftPoints,
      rightPoints,
      isUpper: c.layer > 0
    };
  });
});

const solvedCubeProjections = computed(() => {
  const v = activeLevel.value?.visual;
  if (!v || v.kind !== 'cubes') return null;
  return {
    front: computeCubeProjection(v.cubes, 'front'),
    top: computeCubeProjection(v.cubes, 'top'),
    left: computeCubeProjection(v.cubes, 'left')
  };
});

// ==================== 教具 4：网格平移坐标 ====================
const GRID_PAD_X = 32;
const GRID_PAD_Y = 26;
const GRID_CELL = 36;

const translationPolygons = computed(() => {
  const v = activeLevel.value?.visual;
  if (!v || v.kind !== 'grid-translation') return null;

  const toScreen = ([gx, gy]: [number, number]) => ({
    x: GRID_PAD_X + gx * GRID_CELL,
    y: GRID_PAD_Y + gy * GRID_CELL
  });

  const sourcePts = v.sourcePoints.map(toScreen);
  const targetPts = v.sourcePoints.map(([gx, gy]) => toScreen([gx + v.shiftX, gy]));

  const anchorA = sourcePts[v.anchorPointIndex]!;
  const anchorB = targetPts[v.anchorPointIndex]!;

  const hopArcs: string[] = [];
  for (let s = 0; s < v.shiftX; s += 1) {
    const x1 = anchorA.x + s * GRID_CELL;
    const x2 = anchorA.x + (s + 1) * GRID_CELL;
    const midX = (x1 + x2) / 2;
    hopArcs.push(`M ${x1} ${anchorA.y - 6} Q ${midX} ${anchorA.y - 26} ${x2} ${anchorA.y - 6}`);
  }

  return {
    sourceStr: sourcePts.map((p) => `${p.x},${p.y}`).join(' '),
    targetStr: targetPts.map((p) => `${p.x},${p.y}`).join(' '),
    anchorA,
    anchorB,
    hopArcs
  };
});

// ==================== 教具 5：正方体展开图配色 ====================
function netCellColors(tone: NetCell['tone']): { fill: string; stroke: string } {
  switch (tone) {
    case 'mint':
      return { fill: 'var(--m13-net-mint-bg)', stroke: 'var(--m13-net-mint-bd)' };
    case 'sky':
      return { fill: 'var(--m13-net-sky-bg)', stroke: 'var(--m13-net-sky-bd)' };
    case 'amber':
      return { fill: 'var(--m13-net-amber-bg)', stroke: 'var(--m13-net-amber-bd)' };
    case 'violet':
      return { fill: 'var(--m13-net-violet-bg)', stroke: 'var(--m13-net-violet-bd)' };
    case 'coral':
      return { fill: 'var(--m13-net-coral-bg)', stroke: 'var(--m13-net-coral-bd)' };
    case 'teal':
      return { fill: 'var(--m13-net-teal-bg)', stroke: 'var(--m13-net-teal-bd)' };
  }
}

const netLayout = computed(() => {
  const v = activeLevel.value?.visual;
  if (!v || v.kind !== 'cube-net') return null;

  const maxCol = Math.max(...v.cells.map((c) => c.col));
  const maxRow = Math.max(...v.cells.map((c) => c.row));
  const cellSize = 62;
  const totalW = (maxCol + 1) * cellSize;
  const totalH = (maxRow + 1) * cellSize;
  const offsetX = Math.round((460 - totalW) / 2);
  const offsetY = Math.round((224 - totalH) / 2) + 8;

  const positioned = v.cells.map((c) => ({
    ...c,
    x: offsetX + c.col * cellSize,
    y: offsetY + c.row * cellSize,
    cx: offsetX + c.col * cellSize + cellSize / 2,
    cy: offsetY + c.row * cellSize + cellSize / 2,
    size: cellSize
  }));

  const guidePoints = v.hintGuideFaces
    .map((fid) => positioned.find((p) => p.faceId === fid))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .map((p) => `${p.cx},${p.cy}`)
    .join(' ');

  return { positioned, guidePoints };
});
</script>

<template>
  <section class="m13-shell" aria-label="四年级图形与空间观察实验室">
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
                四年级几何全覆盖 + 升五展开图拓展 · {{ GEOMETRY_SPACE_LEVELS.length }} 关空间教具
              </p>
              <h2 class="m13-title">四年级图形与空间观察实验室</h2>
            </div>
          </div>

          <div class="m13-topbar-stats">
            <span class="m13-pill is-mint">
              已攻克 {{ completedCount }} / {{ GEOMETRY_SPACE_LEVELS.length }} 关
            </span>
          </div>
        </div>

        <p class="m13-subtitle">
          {{ activeChildName }}，用量角器精准量角、动手探究梯形的高与剪拼、多角度透视 3D 小正方体，再挑战升五正方体展开图！
        </p>

        <div class="m13-filter-stack">
          <div class="m13-filter-row" role="tablist" aria-label="按图形空间主题筛选">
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
              v-for="cat in GEOMETRY_SPACE_CATEGORIES"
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
            <span v-if="lvl.isBridgeGrade5" class="m13-pill is-bridge">升五衔接</span>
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

    <!-- ==================== 视图 B：单关两步空间实验 ==================== -->
    <template v-else>
      <article class="m13-card m13-shell">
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
                <span v-if="activeLevel.isBridgeGrade5" class="m13-pill is-bridge">
                  升五衔接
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

        <!-- 三步进度条 -->
        <div class="m13-step-indicator" aria-label="几何探究步骤">
          <span
            class="m13-phase-chip"
            :class="{ 'is-current': !step1Verified, 'is-done': step1Verified }"
          >
            {{ step1Verified ? '✓' : '1' }} 第 1 步：观察辨识与策略判断
          </span>
          <span
            class="m13-phase-chip"
            :class="{ 'is-current': step1Verified && !solved, 'is-done': solved }"
          >
            {{ solved ? '✓' : '2' }} 第 2 步：数字键盘精确作答
          </span>
          <span class="m13-phase-chip" :class="{ 'is-done': solved }">
            {{ solved ? '✓' : '3' }} 空间规律复盘
          </span>
        </div>

        <div class="m13-story-box">
          {{ activeLevel.story }}
        </div>

        <!-- 可视化几何舞台 -->
        <section class="m13-stage-panel" aria-label="几何与空间交互画板">
          <div class="m13-visual-box">
            <div class="m13-ribbon" :class="{ 'is-solved': solved }">
              <template v-if="solved">★ 验证通过：{{ activeLevel.verifiedFormula }}</template>
              <template v-else>{{ activeLevel.cardPreview }}</template>
            </div>

            <!-- 教具 1：高清半圆 SVG 量角器 -->
            <svg
              v-if="activeLevel.visual.kind === 'protractor' && protractorAngleGeometry"
              class="m13-svg"
              viewBox="0 0 460 242"
              role="img"
              :aria-label="`${activeLevel.title}高清半圆量角器`"
            >
              <!-- 量角器半圆底盘 -->
              <path
                :d="`M ${PRO_CX - PRO_R_OUTER} ${PRO_CY} A ${PRO_R_OUTER} ${PRO_R_OUTER} 0 0 1 ${PRO_CX + PRO_R_OUTER} ${PRO_CY} Z`"
                fill="var(--m13-pro-body)"
                stroke="var(--m13-pro-ring)"
                stroke-width="2"
              />
              <!-- 内圈半圆镂空环 -->
              <path
                :d="`M ${PRO_CX - PRO_R_INNER} ${PRO_CY} A ${PRO_R_INNER} ${PRO_R_INNER} 0 0 1 ${PRO_CX + PRO_R_INNER} ${PRO_CY}`"
                fill="none"
                stroke="var(--m13-pro-ring)"
                stroke-width="1.4"
                stroke-dasharray="4 3"
              />
              <!-- 中心 90° 参考竖线 -->
              <line
                :x1="PRO_CX"
                :y1="PRO_CY"
                :x2="PRO_CX"
                :y2="PRO_CY - PRO_R_INNER"
                stroke="var(--m13-pro-ring)"
                stroke-width="1.2"
                stroke-dasharray="4 4"
              />

              <!-- 一副三角板拼角半透明叠层 -->
              <g v-if="activeLevel.visual.setSquares">
                <path
                  :d="protractorAngleGeometry.setSquarePathA"
                  fill="var(--m13-setsq-a)"
                  stroke="var(--m13-bar-b-stroke)"
                  stroke-width="1.6"
                />
                <path
                  :d="protractorAngleGeometry.setSquarePathB"
                  fill="var(--m13-setsq-b)"
                  stroke="var(--m13-bar-a-stroke)"
                  stroke-width="1.6"
                />
                <line
                  v-if="showAssist && protractorAngleGeometry.splitRayEnd"
                  :x1="PRO_CX"
                  :y1="PRO_CY"
                  :x2="protractorAngleGeometry.splitRayEnd.x"
                  :y2="protractorAngleGeometry.splitRayEnd.y"
                  stroke="var(--m13-guide-accent)"
                  stroke-width="2.4"
                  stroke-dasharray="5 3"
                />
              </g>

              <!-- 夹角高亮扇形 -->
              <path
                :d="protractorAngleGeometry.sectorPath"
                fill="var(--m13-angle-sector)"
              />

              <!-- 刻度线与内外圈数字（0°–180°） -->
              <g v-for="t in protractorTicks" :key="`tk-${t.deg}`">
                <line
                  :x1="t.x1"
                  :y1="t.y1"
                  :x2="t.x2"
                  :y2="t.y2"
                  stroke="var(--m13-pro-tick)"
                  :stroke-width="t.major ? 1.8 : 1"
                />
                <text
                  v-if="t.major && t.outerX !== undefined && t.outerY !== undefined"
                  :x="t.outerX"
                  :y="t.outerY + 3.5"
                  text-anchor="middle"
                  font-size="9.5"
                  font-weight="800"
                  fill="var(--m13-pro-outer-ink)"
                >
                  {{ t.outerLabel }}
                </text>
                <text
                  v-if="t.major && t.innerX !== undefined && t.innerY !== undefined"
                  :x="t.innerX"
                  :y="t.innerY + 3.5"
                  text-anchor="middle"
                  font-size="9"
                  font-weight="800"
                  fill="var(--m13-pro-inner-ink)"
                >
                  {{ t.innerLabel }}
                </text>
              </g>

              <!-- 角的 0° 起始边 -->
              <line
                :x1="PRO_CX"
                :y1="PRO_CY"
                :x2="protractorAngleGeometry.zeroRayEnd.x"
                :y2="protractorAngleGeometry.zeroRayEnd.y"
                :stroke="showAssist ? 'var(--m13-angle-zero)' : 'var(--m13-angle-ray)'"
                :stroke-width="showAssist ? 4 : 3.2"
                stroke-linecap="round"
              />

              <!-- 角的另一条边 -->
              <line
                :x1="PRO_CX"
                :y1="PRO_CY"
                :x2="protractorAngleGeometry.targetRayEnd.x"
                :y2="protractorAngleGeometry.targetRayEnd.y"
                stroke="var(--m13-angle-ray)"
                stroke-width="3.2"
                stroke-linecap="round"
              />

              <!-- 中心顶点 -->
              <circle
                :cx="PRO_CX"
                :cy="PRO_CY"
                r="6"
                fill="var(--m13-angle-zero)"
                stroke="#ffffff"
                stroke-width="2"
              />

              <text x="230" y="234" text-anchor="middle" class="m13-svg-sub">
                外圈（蓝字）：左 0° → 右 180° ｜ 内圈（绿字）：右 0° → 左 180°
              </text>
            </svg>

            <!-- 教具 2：等轴测 3D 小正方体组合堆叠图 + 三方向视线切换 -->
            <template v-else-if="activeLevel.visual.kind === 'cubes'">
              <div class="m13-view-tabs" role="group" aria-label="切换观察视线方向">
                <button
                  type="button"
                  class="m13-view-btn"
                  :class="{ 'is-active': activeCubeView === 'front' }"
                  @click="selectCubeView('front')"
                >
                  👀 从前面看
                </button>
                <button
                  type="button"
                  class="m13-view-btn"
                  :class="{ 'is-active': activeCubeView === 'top' }"
                  @click="selectCubeView('top')"
                >
                  🛸 从上面看
                </button>
                <button
                  type="button"
                  class="m13-view-btn"
                  :class="{ 'is-active': activeCubeView === 'left' }"
                  @click="selectCubeView('left')"
                >
                  🔍 从左面看
                </button>
              </div>

              <svg
                class="m13-svg-compact"
                viewBox="0 0 460 250"
                role="img"
                :aria-label="`${activeLevel.title}三维小正方体堆叠图`"
              >
                <!-- 视线方向动态箭头 -->
                <g v-if="activeCubeView === 'front'">
                  <line
                    x1="158"
                    y1="234"
                    x2="210"
                    y2="196"
                    stroke="var(--m13-angle-zero)"
                    stroke-width="3.5"
                    stroke-linecap="round"
                  />
                  <polygon points="215,192 201,195 208,204" fill="var(--m13-angle-zero)" />
                  <text x="112" y="236" class="m13-svg-caption">从前面看 ↗</text>
                </g>

                <g v-else-if="activeCubeView === 'top'">
                  <line
                    x1="230"
                    y1="14"
                    x2="230"
                    y2="56"
                    stroke="var(--m13-angle-zero)"
                    stroke-width="3.5"
                    stroke-linecap="round"
                  />
                  <polygon points="230,62 223,50 237,50" fill="var(--m13-angle-zero)" />
                  <text x="244" y="34" class="m13-svg-caption">从上面俯视 ↓</text>
                </g>

                <g v-else>
                  <line
                    x1="62"
                    y1="112"
                    x2="124"
                    y2="138"
                    stroke="var(--m13-angle-zero)"
                    stroke-width="3.5"
                    stroke-linecap="round"
                  />
                  <polygon points="130,141 116,141 121,130" fill="var(--m13-angle-zero)" />
                  <text x="16" y="102" class="m13-svg-caption">从左面看 ↘</text>
                </g>

                <!-- 3D 小正方体堆叠渲染 -->
                <g v-for="cube in renderedIsoCubes" :key="cube.key">
                  <polygon
                    :points="cube.topPoints"
                    :fill="cube.isUpper ? 'var(--m13-cube-top-alt)' : 'var(--m13-cube-top)'"
                    :stroke="cube.isUpper ? 'var(--m13-cube-stroke-alt)' : 'var(--m13-cube-stroke)'"
                    stroke-width="1.8"
                    stroke-linejoin="round"
                  />
                  <polygon
                    :points="cube.leftPoints"
                    :fill="cube.isUpper ? 'var(--m13-cube-left-alt)' : 'var(--m13-cube-left)'"
                    :stroke="cube.isUpper ? 'var(--m13-cube-stroke-alt)' : 'var(--m13-cube-stroke)'"
                    stroke-width="1.8"
                    stroke-linejoin="round"
                  />
                  <polygon
                    :points="cube.rightPoints"
                    :fill="cube.isUpper ? 'var(--m13-cube-right-alt)' : 'var(--m13-cube-right)'"
                    :stroke="cube.isUpper ? 'var(--m13-cube-stroke-alt)' : 'var(--m13-cube-stroke)'"
                    stroke-width="1.8"
                    stroke-linejoin="round"
                  />
                </g>

                <!-- 辅助方向标尺 -->
                <text x="356" y="226" class="m13-svg-sub">上层：浅蓝 ｜ 底层：薄荷绿</text>
              </svg>

              <!-- 过关后展示三视图完整答案对照 -->
              <div v-if="solved && solvedCubeProjections" class="m13-toolbar-row">
                <div
                  v-for="entry in [
                    { label: '前面视图', grid: solvedCubeProjections.front },
                    { label: '上面视图', grid: solvedCubeProjections.top },
                    { label: '左面视图', grid: solvedCubeProjections.left }
                  ]"
                  :key="entry.label"
                  class="m13-mini-grid-wrap"
                  style="flex-direction: column; gap: 4px"
                >
                  <small style="font-weight: 800; color: var(--ink-muted)">{{ entry.label }}</small>
                  <svg
                    :width="entry.grid[0]!.length * 22 + 4"
                    :height="entry.grid.length * 22 + 4"
                    :viewBox="`0 0 ${entry.grid[0]!.length * 22 + 4} ${entry.grid.length * 22 + 4}`"
                  >
                    <template v-for="(row, rIdx) in entry.grid" :key="`sr-${rIdx}`">
                      <rect
                        v-for="(val, cIdx) in row"
                        :key="`sc-${rIdx}-${cIdx}`"
                        :x="2 + cIdx * 22"
                        :y="2 + rIdx * 22"
                        width="20"
                        height="20"
                        rx="3"
                        :fill="val ? 'var(--m13-bar-a-fill)' : 'transparent'"
                        :stroke="val ? 'var(--m13-bar-a-stroke)' : 'none'"
                        stroke-width="1.6"
                      />
                    </template>
                  </svg>
                </div>
              </div>
            </template>

            <!-- 教具 3：三角形内角和画板 -->
            <svg
              v-else-if="activeLevel.visual.kind === 'triangle-angle'"
              class="m13-svg-compact"
              viewBox="0 0 440 232"
              role="img"
              :aria-label="`${activeLevel.title}三角形内角和图`"
            >
              <!-- 直角三角形 -->
              <g v-if="activeLevel.visual.variant === 'right'">
                <polygon
                  points="110,188 330,188 110,48"
                  fill="var(--m13-bar-a-fill)"
                  fill-opacity="0.35"
                  stroke="var(--m13-bar-a-stroke)"
                  stroke-width="2.8"
                  stroke-linejoin="round"
                />
                <!-- 直角标记 ∟ -->
                <polyline
                  points="110,164 134,164 134,188"
                  fill="none"
                  stroke="var(--m13-angle-zero)"
                  stroke-width="2.6"
                />
                <text x="142" y="178" class="m13-svg-caption">90°</text>
                <!-- 右下角弧线与 38° -->
                <path
                  d="M 294 188 A 36 36 0 0 1 301 169"
                  fill="none"
                  stroke="var(--m13-bar-b-stroke)"
                  stroke-width="2.4"
                />
                <text x="272" y="178" class="m13-svg-caption">38°</text>
                <!-- 顶角问号 -->
                <path
                  d="M 110 82 A 34 34 0 0 0 139 67"
                  fill="none"
                  stroke="var(--m13-bar-cut-stroke)"
                  stroke-width="2.6"
                />
                <text x="132" y="96" class="m13-svg-caption">
                  {{ solved ? `∠A = ${activeLevel.answerText}°` : activeLevel.visual.unknownLabel }}
                </text>
              </g>

              <!-- 等腰三角形 -->
              <g v-else>
                <polygon
                  points="96,188 344,188 220,42"
                  fill="var(--m13-bar-b-fill)"
                  fill-opacity="0.35"
                  stroke="var(--m13-bar-b-stroke)"
                  stroke-width="2.8"
                  stroke-linejoin="round"
                />
                <!-- 两腰等长双短线标记 -->
                <line x1="146" y1="108" x2="164" y2="118" stroke="var(--m13-angle-zero)" stroke-width="2.6" />
                <line x1="151" y1="116" x2="169" y2="126" stroke="var(--m13-angle-zero)" stroke-width="2.6" />
                <line x1="294" y1="108" x2="276" y2="118" stroke="var(--m13-angle-zero)" stroke-width="2.6" />
                <line x1="289" y1="116" x2="271" y2="126" stroke="var(--m13-angle-zero)" stroke-width="2.6" />

                <!-- 两个相等底角 -->
                <text x="128" y="176" class="m13-svg-caption">55°</text>
                <text x="286" y="176" class="m13-svg-caption">
                  {{ showAssist ? '55°（等腰底角相等）' : '底角相等' }}
                </text>
                <!-- 顶角问号 -->
                <text x="220" y="92" text-anchor="middle" class="m13-svg-caption">
                  {{ solved ? `顶角 = ${activeLevel.answerText}°` : activeLevel.visual.unknownLabel }}
                </text>
              </g>

              <!-- 三个内角拼平角 180° 提示条 -->
              <g v-if="showAssist">
                <rect
                  x="48"
                  y="198"
                  width="344"
                  height="28"
                  rx="14"
                  fill="var(--m13-svg-badge-bg)"
                  stroke="var(--m13-guide-accent)"
                  stroke-width="1.6"
                />
                <text x="220" y="216" text-anchor="middle" class="m13-svg-caption">
                  三个内角撕下拼在一起 = 180° 平角
                </text>
              </g>
            </svg>

            <!-- 教具 4：方格纸平移数格防坑画板 -->
            <svg
              v-else-if="activeLevel.visual.kind === 'grid-translation' && translationPolygons"
              class="m13-svg"
              viewBox="0 0 460 232"
              role="img"
              :aria-label="`${activeLevel.title}方格纸平移图`"
            >
              <!-- 网格竖线与列编号 -->
              <g v-for="c in activeLevel.visual.cols + 1" :key="`gv-${c}`">
                <line
                  :x1="GRID_PAD_X + (c - 1) * GRID_CELL"
                  :y1="GRID_PAD_Y"
                  :x2="GRID_PAD_X + (c - 1) * GRID_CELL"
                  :y2="GRID_PAD_Y + activeLevel.visual.rows * GRID_CELL"
                  stroke="var(--m13-cell-stroke)"
                  stroke-width="1"
                  stroke-opacity="0.55"
                />
                <text
                  :x="GRID_PAD_X + (c - 1) * GRID_CELL"
                  :y="GRID_PAD_Y + activeLevel.visual.rows * GRID_CELL + 16"
                  text-anchor="middle"
                  class="m13-svg-sub"
                >
                  {{ c - 1 }}
                </text>
              </g>
              <!-- 网格横线 -->
              <g v-for="r in activeLevel.visual.rows + 1" :key="`gh-${r}`">
                <line
                  :x1="GRID_PAD_X"
                  :y1="GRID_PAD_Y + (r - 1) * GRID_CELL"
                  :x2="GRID_PAD_X + activeLevel.visual.cols * GRID_CELL"
                  :y2="GRID_PAD_Y + (r - 1) * GRID_CELL"
                  stroke="var(--m13-cell-stroke)"
                  stroke-width="1"
                  stroke-opacity="0.55"
                />
              </g>

              <!-- 原图（虚线蓝小船） -->
              <polygon
                :points="translationPolygons.sourceStr"
                fill="var(--m13-bar-b-fill)"
                fill-opacity="0.55"
                stroke="var(--m13-bar-b-stroke)"
                stroke-width="2.4"
                stroke-dasharray="6 4"
                stroke-linejoin="round"
              />
              <text
                :x="translationPolygons.anchorA.x + 54"
                :y="translationPolygons.anchorA.y + 24"
                text-anchor="middle"
                class="m13-svg-caption"
              >
                原图
              </text>

              <!-- 平移后（实线绿小船） -->
              <polygon
                :points="translationPolygons.targetStr"
                fill="var(--m13-bar-a-fill)"
                fill-opacity="0.72"
                stroke="var(--m13-bar-a-stroke)"
                stroke-width="2.6"
                stroke-linejoin="round"
              />
              <text
                :x="translationPolygons.anchorB.x + 54"
                :y="translationPolygons.anchorB.y + 24"
                text-anchor="middle"
                class="m13-svg-caption"
              >
                平移后
              </text>

              <!-- 对应顶点 A → A′ 跳步线（不提前剧透数字） -->
              <g v-if="showAssist">
                <path
                  v-for="(arc, idx) in translationPolygons.hopArcs"
                  :key="`hop-${idx}`"
                  :d="arc"
                  fill="none"
                  stroke="var(--m13-angle-zero)"
                  stroke-width="2.2"
                  stroke-dasharray="4 3"
                />
                <circle
                  :cx="translationPolygons.anchorA.x"
                  :cy="translationPolygons.anchorA.y"
                  r="6.5"
                  fill="var(--m13-angle-zero)"
                  stroke="#ffffff"
                  stroke-width="2"
                />
                <text
                  :x="translationPolygons.anchorA.x - 10"
                  :y="translationPolygons.anchorA.y - 12"
                  class="m13-svg-caption"
                >
                  A
                </text>
                <circle
                  :cx="translationPolygons.anchorB.x"
                  :cy="translationPolygons.anchorB.y"
                  r="6.5"
                  fill="var(--m13-angle-zero)"
                  stroke="#ffffff"
                  stroke-width="2"
                />
                <text
                  :x="translationPolygons.anchorB.x + 6"
                  :y="translationPolygons.anchorB.y - 12"
                  class="m13-svg-caption"
                >
                  A′
                </text>
              </g>
            </svg>

            <!-- 教具 5：正方体 6 面平面展开图 -->
            <svg
              v-else-if="activeLevel.visual.kind === 'cube-net' && netLayout"
              class="m13-svg-compact"
              viewBox="0 0 460 238"
              role="img"
              :aria-label="`${activeLevel.title}正方体展开图`"
            >
              <text x="230" y="18" text-anchor="middle" class="m13-svg-caption">
                「{{ activeLevel.visual.patternLabel }}」型正方体展开图 · 目标：寻找
                {{ activeLevel.visual.targetFaceId }} 号面的相对面
              </text>

              <g v-for="cell in netLayout.positioned" :key="`net-${cell.faceId}`">
                <rect
                  :x="cell.x"
                  :y="cell.y"
                  :width="cell.size"
                  :height="cell.size"
                  rx="8"
                  :fill="netCellColors(cell.tone).fill"
                  :stroke="
                    cell.faceId === activeLevel.visual.targetFaceId ||
                    (solved && cell.faceId === activeLevel.visual.oppositeFaceId)
                      ? 'var(--m13-angle-zero)'
                      : netCellColors(cell.tone).stroke
                  "
                  :stroke-width="
                    cell.faceId === activeLevel.visual.targetFaceId ||
                    (solved && cell.faceId === activeLevel.visual.oppositeFaceId)
                      ? 3.8
                      : 2.2
                  "
                />
                <text
                  :x="cell.cx"
                  :y="cell.cy + 7"
                  text-anchor="middle"
                  font-size="22"
                  font-weight="900"
                  fill="var(--m13-svg-ink)"
                >
                  {{ cell.faceId }}
                </text>
                <text
                  v-if="cell.faceId === activeLevel.visual.targetFaceId"
                  :x="cell.cx"
                  :y="cell.y + 15"
                  text-anchor="middle"
                  font-size="10"
                  font-weight="900"
                  fill="var(--m13-angle-zero)"
                >
                  目标面
                </text>
                <text
                  v-if="solved && cell.faceId === activeLevel.visual.oppositeFaceId"
                  :x="cell.cx"
                  :y="cell.y + 15"
                  text-anchor="middle"
                  font-size="10"
                  font-weight="900"
                  fill="var(--m13-angle-zero)"
                >
                  相对面 ✓
                </text>
              </g>

              <!-- 折叠口诀观察路线引导（仅覆盖起点到过渡格，绝不直指答案面） -->
              <polyline
                v-if="showAssist && netLayout.guidePoints"
                :points="netLayout.guidePoints"
                fill="none"
                stroke="var(--m13-angle-zero)"
                stroke-width="3.2"
                stroke-dasharray="6 4"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>

            <!-- 教具 6：四上梯形特征与等腰周长/反求腰长画板 -->
            <svg
              v-else-if="activeLevel.visual.kind === 'trapezoid-parts'"
              class="m13-svg"
              viewBox="0 0 460 238"
              role="img"
              :aria-label="`${activeLevel.title}等腰梯形示意图`"
            >
              <!-- 铁丝总长提示顶条（反求腰长关） -->
              <g v-if="activeLevel.visual.variant === 'wire-find-leg' && activeLevel.visual.perimeter">
                <rect
                  x="110"
                  y="8"
                  width="240"
                  height="26"
                  rx="13"
                  fill="var(--m13-svg-badge-bg)"
                  stroke="var(--m13-guide-accent)"
                  stroke-width="1.5"
                />
                <text x="230" y="25" text-anchor="middle" class="m13-svg-caption">
                  铁丝围成一圈总长：{{ activeLevel.visual.perimeter }} cm
                </text>
              </g>

              <!-- 梯形主体 -->
              <polygon
                points="150,62 310,62 375,174 85,174"
                fill="var(--m13-bar-a-fill)"
                fill-opacity="0.48"
                stroke="var(--m13-bar-a-stroke)"
                stroke-width="3"
                stroke-linejoin="round"
              />

              <!-- 辅助：平行双箭头记号 + 等腰双短线 + 中轴对称线 -->
              <g v-if="showAssist">
                <!-- 上下底高亮平行边 -->
                <line
                  x1="150"
                  y1="62"
                  x2="310"
                  y2="62"
                  stroke="var(--m13-bar-b-stroke)"
                  stroke-width="4"
                  stroke-linecap="round"
                />
                <line
                  x1="85"
                  y1="174"
                  x2="375"
                  y2="174"
                  stroke="var(--m13-bar-b-stroke)"
                  stroke-width="4"
                  stroke-linecap="round"
                />
                <!-- 平行箭头标记（上底与下底） -->
                <polyline
                  points="222,57 229,62 222,67"
                  fill="none"
                  stroke="var(--m13-bar-b-stroke)"
                  stroke-width="2.2"
                />
                <polyline
                  points="230,57 237,62 230,67"
                  fill="none"
                  stroke="var(--m13-bar-b-stroke)"
                  stroke-width="2.2"
                />
                <polyline
                  points="222,169 229,174 222,179"
                  fill="none"
                  stroke="var(--m13-bar-b-stroke)"
                  stroke-width="2.2"
                />
                <polyline
                  points="230,169 237,174 230,179"
                  fill="none"
                  stroke="var(--m13-bar-b-stroke)"
                  stroke-width="2.2"
                />
                <!-- 两腰等长双短线 -->
                <line x1="109" y1="112" x2="127" y2="122" stroke="var(--m13-angle-zero)" stroke-width="2.6" />
                <line x1="104" y1="120" x2="122" y2="130" stroke="var(--m13-angle-zero)" stroke-width="2.6" />
                <line x1="351" y1="112" x2="333" y2="122" stroke="var(--m13-angle-zero)" stroke-width="2.6" />
                <line x1="356" y1="120" x2="338" y2="130" stroke="var(--m13-angle-zero)" stroke-width="2.6" />
                <!-- 等腰对称轴 -->
                <line
                  x1="230"
                  y1="44"
                  x2="230"
                  y2="188"
                  stroke="var(--m13-guide-accent)"
                  stroke-width="2"
                  stroke-dasharray="5 4"
                />
                <text x="230" y="122" text-anchor="middle" class="m13-svg-sub">
                  等腰对称轴（两腰相等）
                </text>
              </g>

              <!-- 边长标注 -->
              <text x="230" y="50" text-anchor="middle" class="m13-svg-caption">
                上底 {{ activeLevel.visual.topBase }} cm
              </text>
              <text x="230" y="196" text-anchor="middle" class="m13-svg-caption">
                下底 {{ activeLevel.visual.bottomBase }} cm
              </text>
              <text x="88" y="114" text-anchor="end" class="m13-svg-caption">
                <template v-if="activeLevel.visual.variant === 'wire-find-leg'">
                  {{ solved ? `左腰 ${activeLevel.visual.leg} cm` : '左腰 ? cm' }}
                </template>
                <template v-else>
                  左腰 {{ activeLevel.visual.leg }} cm
                </template>
              </text>
              <text x="372" y="114" text-anchor="start" class="m13-svg-caption">
                <template v-if="activeLevel.visual.variant === 'wire-find-leg'">
                  {{ solved ? `右腰 ${activeLevel.visual.leg} cm` : '右腰 ? cm' }}
                </template>
                <template v-else>
                  {{ showAssist || solved ? `右腰 ${activeLevel.visual.leg} cm` : '等腰' }}
                </template>
              </text>

              <!-- 底部规律徽章 -->
              <g v-if="showAssist">
                <rect
                  x="62"
                  y="206"
                  width="336"
                  height="24"
                  rx="12"
                  fill="var(--m13-svg-badge-bg)"
                  stroke="var(--m13-guide-accent)"
                  stroke-width="1.4"
                />
                <text x="230" y="222" text-anchor="middle" class="m13-svg-sub">
                  <template v-if="activeLevel.visual.variant === 'wire-find-leg'">
                    总长 {{ activeLevel.visual.perimeter }} − 上底 {{ activeLevel.visual.topBase }} − 下底 {{ activeLevel.visual.bottomBase }} = 两条腰之和
                  </template>
                  <template v-else>
                    只有一组对边平行（上下底）· 等腰梯形左右两腰相等
                  </template>
                </text>
              </g>
            </svg>

            <!-- 教具 7：方格纸找「梯形的高」排雷斜腰画板 -->
            <svg
              v-else-if="activeLevel.visual.kind === 'trapezoid-height'"
              class="m13-svg"
              viewBox="0 0 460 238"
              role="img"
              :aria-label="`${activeLevel.title}方格纸梯形的高画板`"
            >
              <!-- 10×5 方格底图（每格 34px，左上角 60,26） -->
              <g v-for="c in activeLevel.visual.gridCols + 1" :key="`th-v-${c}`">
                <line
                  :x1="60 + (c - 1) * 34"
                  y1="26"
                  :x2="60 + (c - 1) * 34"
                  :y2="26 + activeLevel.visual.gridRows * 34"
                  stroke="var(--m13-cell-stroke)"
                  stroke-width="1"
                  stroke-opacity="0.52"
                />
              </g>
              <g v-for="r in activeLevel.visual.gridRows + 1" :key="`th-h-${r}`">
                <line
                  x1="60"
                  :y1="26 + (r - 1) * 34"
                  :x2="60 + activeLevel.visual.gridCols * 34"
                  :y2="26 + (r - 1) * 34"
                  stroke="var(--m13-cell-stroke)"
                  stroke-width="1"
                  stroke-opacity="0.52"
                />
              </g>

              <!-- 梯形主体：上底 col 3..7 (row 1), 下底 col 1..9 (row 4)，高正好 3 格 -->
              <polygon
                points="162,60 298,60 366,162 94,162"
                fill="var(--m13-bar-b-fill)"
                fill-opacity="0.32"
                stroke="var(--m13-bar-b-stroke)"
                stroke-width="2.6"
                stroke-linejoin="round"
              />

              <!-- 辅助：额外 2 条等长垂线演示「梯形有无数条高」 -->
              <g v-if="showAssist">
                <line
                  x1="230"
                  y1="60"
                  x2="230"
                  y2="162"
                  stroke="var(--m13-bar-a-stroke)"
                  stroke-width="2"
                  stroke-dasharray="4 4"
                  stroke-opacity="0.55"
                />
                <line
                  x1="264"
                  y1="60"
                  x2="264"
                  y2="162"
                  stroke="var(--m13-bar-a-stroke)"
                  stroke-width="2"
                  stroke-dasharray="4 4"
                  stroke-opacity="0.55"
                />
                <!-- 直角符号 ∟ -->
                <polyline
                  points="196,149 209,149 209,162"
                  fill="none"
                  stroke="var(--m13-bar-a-stroke)"
                  stroke-width="2.4"
                />
                <polyline
                  points="230,152 240,152 240,162"
                  fill="none"
                  stroke="var(--m13-bar-a-stroke)"
                  stroke-width="1.6"
                  stroke-opacity="0.6"
                />
                <text x="230" y="18" text-anchor="middle" class="m13-svg-caption">
                  上底 ∥ 下底 · 任意一点作垂线都是等长的高（无数条）
                </text>
              </g>

              <!-- 线段 ①：左斜腰 8 cm -->
              <line
                x1="162"
                y1="60"
                x2="94"
                y2="162"
                stroke="var(--m13-angle-zero)"
                stroke-width="3.4"
                stroke-linecap="round"
              />
              <circle cx="115" cy="108" r="11" fill="var(--m13-angle-zero)" />
              <text x="115" y="112" text-anchor="middle" font-size="11" font-weight="900" fill="#ffffff">
                ①
              </text>
              <text x="98" y="96" text-anchor="end" class="m13-svg-caption">
                {{ activeLevel.visual.slantLength }} cm
              </text>

              <!-- 线段 ②：垂直高（跨 3 格） -->
              <line
                x1="196"
                y1="60"
                x2="196"
                y2="162"
                stroke="var(--m13-bar-a-stroke)"
                stroke-width="3.4"
                stroke-dasharray="6 4"
                stroke-linecap="round"
              />
              <circle cx="196" cy="111" r="11" fill="var(--m13-bar-a-stroke)" />
              <text x="196" y="115" text-anchor="middle" font-size="11" font-weight="900" fill="#ffffff">
                ②
              </text>

              <!-- 线段 ③：斜拉到右腰的线段 -->
              <line
                x1="264"
                y1="60"
                x2="332"
                y2="111"
                stroke="var(--m13-net-violet-bd)"
                stroke-width="3"
                stroke-dasharray="5 3"
                stroke-linecap="round"
              />
              <circle cx="305" cy="91" r="11" fill="var(--m13-net-violet-bd)" />
              <text x="305" y="95" text-anchor="middle" font-size="11" font-weight="900" fill="#ffffff">
                ③
              </text>

              <!-- 底下标尺提示 -->
              <rect
                x="114"
                y="204"
                width="232"
                height="24"
                rx="12"
                fill="var(--m13-svg-badge-bg)"
                stroke="var(--m13-cell-stroke)"
                stroke-width="1.4"
              />
              <text x="230" y="220" text-anchor="middle" class="m13-svg-caption">
                比例尺：每 1 小方格 = {{ activeLevel.visual.unitPerCell }} 厘米
              </text>
            </svg>

            <!-- 教具 8：一刀剪梯形（平行四边形 + 三角形）画板 -->
            <svg
              v-else-if="activeLevel.visual.kind === 'trapezoid-cut'"
              class="m13-svg"
              viewBox="0 0 460 238"
              role="img"
              :aria-label="`${activeLevel.title}梯形一刀剪开画板`"
            >
              <!-- 左侧：平行四边形（上底 5 cm -> 下底截段 5 cm） -->
              <g>
                <polygon
                  points="116,60 216,60 168,172 68,172"
                  fill="var(--m13-bar-a-fill)"
                  fill-opacity="0.62"
                  stroke="var(--m13-bar-a-stroke)"
                  stroke-width="2.8"
                  stroke-linejoin="round"
                />
                <text x="166" y="48" text-anchor="middle" class="m13-svg-caption">
                  上底 {{ activeLevel.visual.topBase }} cm
                </text>
                <text x="80" y="120" text-anchor="end" class="m13-svg-caption">
                  左腰 {{ activeLevel.visual.leftLeg }} cm
                </text>
                <text
                  v-if="showAssist"
                  x="142"
                  y="120"
                  text-anchor="middle"
                  class="m13-svg-sub"
                >
                  平行四边形
                </text>
                <text
                  v-if="showAssist"
                  x="118"
                  y="192"
                  text-anchor="middle"
                  class="m13-svg-caption"
                >
                  底 {{ activeLevel.visual.topBase }} cm
                </text>
              </g>

              <!-- 右侧：剪开分离的三角形 -->
              <g
                class="m13-trap-slide"
                :transform="showAssist ? 'translate(38, 0)' : 'translate(0, 0)'"
              >
                <polygon
                  points="216,60 308,172 168,172"
                  fill="var(--m13-bar-b-fill)"
                  fill-opacity="0.56"
                  stroke="var(--m13-bar-b-stroke)"
                  stroke-width="2.8"
                  stroke-linejoin="round"
                />
                <text x="278" y="112" text-anchor="start" class="m13-svg-caption">
                  右腰 {{ activeLevel.visual.rightLeg }} cm
                </text>
                <text
                  v-if="showAssist"
                  x="232"
                  y="142"
                  text-anchor="middle"
                  class="m13-svg-sub"
                >
                  三角形
                </text>
                <text
                  v-if="showAssist"
                  x="238"
                  y="192"
                  text-anchor="middle"
                  class="m13-svg-caption"
                >
                  {{ solved ? `底 ${activeLevel.answerText} cm` : '底 ? cm' }}
                </text>
              </g>

              <!-- 剪裁虚线（未剪开前突出显示平行于左腰的虚线） -->
              <g v-if="!showAssist">
                <line
                  x1="216"
                  y1="60"
                  x2="168"
                  y2="172"
                  stroke="var(--m13-angle-zero)"
                  stroke-width="3.2"
                  stroke-dasharray="6 4"
                />
                <text x="218" y="46" text-anchor="start" class="m13-svg-sub">
                  ✂️ 平行于左腰的剪裁虚线
                </text>
                <!-- 原下底总长括号 -->
                <line x1="68" y1="186" x2="308" y2="186" stroke="var(--m13-svg-ink)" stroke-width="1.6" />
                <line x1="68" y1="181" x2="68" y2="191" stroke="var(--m13-svg-ink)" stroke-width="1.6" />
                <line x1="308" y1="181" x2="308" y2="191" stroke="var(--m13-svg-ink)" stroke-width="1.6" />
                <text x="188" y="206" text-anchor="middle" class="m13-svg-caption">
                  原梯形下底总长 {{ activeLevel.visual.bottomBase }} cm
                </text>
              </g>

              <g v-else>
                <rect
                  x="70"
                  y="206"
                  width="320"
                  height="24"
                  rx="12"
                  fill="var(--m13-svg-badge-bg)"
                  stroke="var(--m13-guide-accent)"
                  stroke-width="1.4"
                />
                <text x="230" y="222" text-anchor="middle" class="m13-svg-sub">
                  原下底总长 {{ activeLevel.visual.bottomBase }} cm = 左边 {{ activeLevel.visual.topBase }} cm + 右边三角形底
                </text>
              </g>
            </svg>

            <!-- 教具 9：两个完全一样的等腰梯形拼大平行四边形画板 -->
            <svg
              v-else-if="activeLevel.visual.kind === 'trapezoid-merge'"
              class="m13-svg"
              viewBox="0 0 460 238"
              role="img"
              :aria-label="`${activeLevel.title}双梯形拼合大平行四边形画板`"
            >
              <!-- 梯形 1（左侧固定） -->
              <polygon
                points="112,66 176,66 208,158 80,158"
                fill="var(--m13-bar-a-fill)"
                fill-opacity="0.62"
                stroke="var(--m13-bar-a-stroke)"
                stroke-width="2.8"
                stroke-linejoin="round"
              />
              <text x="144" y="54" text-anchor="middle" class="m13-svg-caption">
                上底 {{ activeLevel.visual.topBase }}
              </text>
              <text x="144" y="178" text-anchor="middle" class="m13-svg-caption">
                下底 {{ activeLevel.visual.bottomBase }}
              </text>
              <text x="86" y="114" text-anchor="end" class="m13-svg-caption">
                腰 {{ activeLevel.visual.leg }}
              </text>

              <!-- 梯形 2（倒扣 180°，点击辅助按钮丝滑拼合） -->
              <g
                class="m13-trap-slide"
                :transform="showAssist ? 'translate(0, 0)' : 'translate(54, 0)'"
              >
                <polygon
                  points="176,66 304,66 272,158 208,158"
                  fill="var(--m13-bar-b-fill)"
                  fill-opacity="0.58"
                  stroke="var(--m13-bar-b-stroke)"
                  stroke-width="2.8"
                  stroke-linejoin="round"
                />
                <text x="240" y="54" text-anchor="middle" class="m13-svg-caption">
                  下底 {{ activeLevel.visual.bottomBase }}
                </text>
                <text x="240" y="178" text-anchor="middle" class="m13-svg-caption">
                  上底 {{ activeLevel.visual.topBase }}
                </text>
                <text x="298" y="114" text-anchor="start" class="m13-svg-caption">
                  腰 {{ activeLevel.visual.leg }}
                </text>
              </g>

              <!-- 拼合后高亮外圈 + 标红藏在内部的重合腰 -->
              <g v-if="showAssist">
                <polygon
                  points="112,66 304,66 272,158 80,158"
                  fill="none"
                  stroke="var(--m13-bar-a-stroke)"
                  stroke-width="3.6"
                  stroke-linejoin="round"
                />
                <line
                  x1="176"
                  y1="66"
                  x2="208"
                  y2="158"
                  stroke="var(--m13-bar-cut-stroke)"
                  stroke-width="3.4"
                  stroke-dasharray="6 4"
                />
                <rect
                  x="44"
                  y="198"
                  width="372"
                  height="26"
                  rx="13"
                  fill="var(--m13-svg-badge-bg)"
                  stroke="var(--m13-bar-cut-stroke)"
                  stroke-width="1.5"
                />
                <text x="230" y="215" text-anchor="middle" class="m13-svg-sub">
                  红色虚线：两条 {{ activeLevel.visual.leg }} cm 重合腰藏在内部，不算进外圈周长！
                </text>
              </g>
              <g v-else>
                <text x="230" y="210" text-anchor="middle" class="m13-svg-sub">
                  点击下方按钮，把右边倒扣的等腰梯形沿腰严丝合缝拼过去！
                </text>
              </g>
            </svg>

            <div class="m13-toolbar-row">
              <button
                type="button"
                class="btn btn-soft m13-btn"
                @click="toggleAssist"
              >
                {{ showAssist ? activeLevel.assistActiveLabel : activeLevel.assistBtnLabel }}
              </button>
            </div>
          </div>

          <!-- ==================== Step 1：3 选 1 空间判断（支持迷你视图网格） ==================== -->
          <div>
            <p class="m13-stage-heading">{{ activeLevel.step1Prompt }}</p>
          </div>

          <div class="m13-option-grid" role="radiogroup" aria-label="选择空间判断或平面视图">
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

              <!-- 迷你 2D 视图网格预览（三视图关卡） -->
              <div v-if="opt.gridPreview" class="m13-mini-grid-wrap">
                <svg
                  :width="opt.gridPreview[0]!.length * 24 + 4"
                  :height="opt.gridPreview.length * 24 + 4"
                  :viewBox="`0 0 ${opt.gridPreview[0]!.length * 24 + 4} ${opt.gridPreview.length * 24 + 4}`"
                  aria-hidden="true"
                >
                  <template v-for="(row, rIdx) in opt.gridPreview" :key="`mr-${rIdx}`">
                    <rect
                      v-for="(cell, cIdx) in row"
                      :key="`mc-${rIdx}-${cIdx}`"
                      :x="2 + cIdx * 24"
                      :y="2 + rIdx * 24"
                      width="21"
                      height="21"
                      rx="4"
                      :fill="cell ? 'var(--m13-bar-a-fill)' : 'transparent'"
                      :stroke="cell ? 'var(--m13-bar-a-stroke)' : 'none'"
                      stroke-width="1.8"
                    />
                  </template>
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

        <!-- ==================== Step 2：内置 MathNumericKeypad 输入结果 ==================== -->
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
            :input-id="`gsp-keypad-${activeLevel.id}`"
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

        <!-- ==================== Step 3：过关空间规律复盘 ==================== -->
        <section
          v-if="solved"
          class="m13-summary-card"
          role="status"
          aria-live="polite"
        >
          <div class="m13-topbar">
            <strong style="font-size: 1.08rem">
              🎉 空间通关！{{ activeLevel.verifiedFormula }}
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
