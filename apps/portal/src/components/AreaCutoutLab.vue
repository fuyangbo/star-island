<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import '../styles/math-v11.css';
import {
  AREA_CUTOUT_LEVELS,
  AREA_SHAPE_CATEGORIES,
  evaluateAreaAnswer,
  evaluateAreaStep1,
  type AreaAnswerEvaluation,
  type AreaCutoutLevel,
  type AreaShapeKind,
  type AreaStep1Evaluation
} from '../data/areaCutoutLevels';
import {
  normalizeCurriculumKeyInput,
  sanitizeCurriculumPaste
} from '../engine/curriculumEngine';
import type { GradeLevel } from '../types/game';
import {
  playCelebrationSound,
  playMagicSound,
  playSoftNudgeSound,
  playTapSound
} from '../utils/soundEngine';

const props = withDefaults(
  defineProps<{
    initialGrade?: GradeLevel;
    completedIds?: string[];
    childName?: string;
  }>(),
  {
    completedIds: () => [],
    childName: '小羊驼'
  }
);

const emit = defineEmits<{
  back: [];
  'complete-level': [
    payload: { levelId: string; title: string; stars: number; grade: GradeLevel }
  ];
}>();

type ShapeFilter = 'all' | AreaShapeKind;

const selectedShape = ref<ShapeFilter>('all');
const activeLevelId = ref<string | null>(null);

// 单关运行态
const isTransformed = ref<boolean>(false);
const hasTransformedOnce = ref<boolean>(false);
const selectedFormulaIndex = ref<number | null>(null);
const step1Verified = ref<boolean>(false);
const step1Eval = ref<AreaStep1Evaluation | null>(null);

const answerInput = ref<string>('');
const answerEval = ref<AreaAnswerEvaluation | null>(null);
const showHint = ref<boolean>(false);
const solved = ref<boolean>(false);
const localCompletedSet = ref<Set<string>>(new Set());

const answerSlotRef = ref<HTMLButtonElement | null>(null);
const keypadDigits = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '0', '.'] as const;

watch(
  () => [props.completedIds, props.childName] as const,
  ([, newChildName], [, oldChildName]) => {
    localCompletedSet.value = new Set();
    if (oldChildName !== undefined && newChildName !== oldChildName) {
      // 切换孩子时重置当前关卡与作答状态
      activeLevelId.value = null;
      selectedShape.value = 'all';
      resetLocalLevelFields();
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
  AREA_CUTOUT_LEVELS.filter((lvl) => completedIdSet.value.has(lvl.id)).length
);

const filteredLevels = computed<AreaCutoutLevel[]>(() => {
  if (selectedShape.value === 'all') {
    return [...AREA_CUTOUT_LEVELS];
  }
  return AREA_CUTOUT_LEVELS.filter((lvl) => lvl.shape === selectedShape.value);
});

const activeLevel = computed<AreaCutoutLevel | null>(() => {
  if (!activeLevelId.value) return null;
  return AREA_CUTOUT_LEVELS.find((lvl) => lvl.id === activeLevelId.value) ?? null;
});

const nextLevel = computed<AreaCutoutLevel | null>(() => {
  if (!activeLevel.value) return null;
  const list = filteredLevels.value.length > 0 ? filteredLevels.value : [...AREA_CUTOUT_LEVELS];
  const idx = list.findIndex((lvl) => lvl.id === activeLevel.value?.id);
  if (idx >= 0 && idx + 1 < list.length) {
    return list[idx + 1] ?? null;
  }
  const allIdx = AREA_CUTOUT_LEVELS.findIndex((lvl) => lvl.id === activeLevel.value?.id);
  if (allIdx >= 0 && allIdx + 1 < AREA_CUTOUT_LEVELS.length) {
    return AREA_CUTOUT_LEVELS[allIdx + 1] ?? null;
  }
  return null;
});

/** 三角形精确 SVG 坐标配置（确保旋转 180° 后严丝合缝拼成平行四边形/长方形） */
const triangleGeometry = computed(() => {
  const variant = activeLevel.value?.variant ?? 'acute';
  if (variant === 'right') {
    return {
      p1: { x: 118, y: 178 },
      p2: { x: 278, y: 178 },
      p3: { x: 118, y: 58 },
      mx: 198,
      my: 118,
      footX: 118,
      isObtuse: false,
      isRight: true
    };
  }
  if (variant === 'obtuse') {
    return {
      p1: { x: 158, y: 178 },
      p2: { x: 298, y: 178 },
      p3: { x: 86, y: 58 },
      mx: 192,
      my: 118,
      footX: 86,
      isObtuse: true,
      isRight: false
    };
  }
  return {
    p1: { x: 92, y: 178 },
    p2: { x: 252, y: 178 },
    p3: { x: 156, y: 58 },
    mx: 204,
    my: 118,
    footX: 156,
    isObtuse: false,
    isRight: false
  };
});

/** 梯形精确 SVG 坐标配置（确保旋转 180° 后严丝合缝拼成平行四边形/长方形） */
const trapezoidGeometry = computed(() => {
  const variant = activeLevel.value?.variant ?? 'normal';
  if (variant === 'right-trapezoid' || variant === 'fence-wall') {
    return {
      p1: { x: 62, y: 178 },
      p2: { x: 212, y: 178 },
      p3: { x: 162, y: 58 },
      p4: { x: 62, y: 58 },
      mx: 187,
      my: 118,
      heightX: 62,
      isRight: true,
      isFenceWall: variant === 'fence-wall'
    };
  }
  return {
    p1: { x: 54, y: 178 },
    p2: { x: 214, y: 178 },
    p3: { x: 184, y: 58 },
    p4: { x: 94, y: 58 },
    mx: 199,
    my: 118,
    heightX: 94,
    isRight: false,
    isFenceWall: false
  };
});

function shapeCount(shape: ShapeFilter): number {
  if (shape === 'all') return AREA_CUTOUT_LEVELS.length;
  return AREA_CUTOUT_LEVELS.filter((lvl) => lvl.shape === shape).length;
}

function shapeBriefLabel(lvl: AreaCutoutLevel): string {
  if (lvl.shape === 'parallelogram') {
    return `底 ${lvl.base}${lvl.lengthUnit} · 高 ${lvl.height}${lvl.lengthUnit}`;
  }
  if (lvl.shape === 'triangle') {
    return `底 ${lvl.base}${lvl.lengthUnit} · 高 ${lvl.height}${lvl.lengthUnit}`;
  }
  if (typeof lvl.fenceTotal === 'number') {
    return `篱笆 ${lvl.fenceTotal}${lvl.lengthUnit} · 高 ${lvl.height}${lvl.lengthUnit}`;
  }
  return `上底 ${lvl.topBase} / 下底 ${lvl.bottomBase} / 高 ${lvl.height}${lvl.lengthUnit}`;
}

function resetLocalLevelFields() {
  isTransformed.value = false;
  hasTransformedOnce.value = false;
  selectedFormulaIndex.value = null;
  step1Verified.value = false;
  step1Eval.value = null;
  answerInput.value = '';
  answerEval.value = null;
  showHint.value = false;
  solved.value = false;
}

function openLevel(level: AreaCutoutLevel) {
  playTapSound();
  activeLevelId.value = level.id;
  resetLocalLevelFields();
}

function backToMap() {
  playTapSound();
  activeLevelId.value = null;
}

function resetCurrentLevel() {
  if (!activeLevel.value) return;
  playTapSound();
  resetLocalLevelFields();
}

function toggleTransform() {
  if (!activeLevel.value) return;
  isTransformed.value = !isTransformed.value;
  if (isTransformed.value) {
    hasTransformedOnce.value = true;
    playMagicSound();
  } else {
    playTapSound();
  }
  if (step1Eval.value && !step1Eval.value.ok) {
    step1Eval.value = null;
  }
}

function pickFormula(idx: number) {
  if (step1Verified.value) return;
  playTapSound();
  selectedFormulaIndex.value = idx;
  if (step1Eval.value && !step1Eval.value.ok) {
    step1Eval.value = null;
  }
}

function verifyStep1() {
  const lvl = activeLevel.value;
  if (!lvl || step1Verified.value) return;
  const result = evaluateAreaStep1(
    lvl,
    hasTransformedOnce.value,
    selectedFormulaIndex.value
  );
  step1Eval.value = result;
  if (result.ok) {
    step1Verified.value = true;
    isTransformed.value = true;
    playMagicSound();
  } else {
    playSoftNudgeSound();
  }
}

function appendChar(ch: string) {
  if (!activeLevel.value || !step1Verified.value || solved.value) return;
  const current = answerInput.value;
  if (ch === '.' && current.includes('.')) return;
  if (current.length >= 12) return;
  playTapSound();
  answerInput.value = ch === '.' && current === '' ? '0.' : current + ch;
  if (answerEval.value && !answerEval.value.ok) {
    answerEval.value = null;
  }
}

function backspaceChar() {
  if (!activeLevel.value || !step1Verified.value || solved.value) return;
  if (!answerInput.value) return;
  playTapSound();
  answerInput.value = answerInput.value.slice(0, -1);
  if (answerEval.value && !answerEval.value.ok) {
    answerEval.value = null;
  }
}

function clearAnswer() {
  if (!activeLevel.value || !step1Verified.value || solved.value) return;
  if (!answerInput.value) return;
  playTapSound();
  answerInput.value = '';
  if (answerEval.value && !answerEval.value.ok) {
    answerEval.value = null;
  }
}

function handleSlotPaste(event: ClipboardEvent) {
  if (!step1Verified.value || solved.value) return;
  event.preventDefault();
  const raw = event.clipboardData?.getData('text') ?? '';
  const cleaned = sanitizeCurriculumPaste(raw, 12);
  if (!cleaned) return;
  answerInput.value = cleaned;
  if (answerEval.value && !answerEval.value.ok) {
    answerEval.value = null;
  }
}

function submitAnswer() {
  const lvl = activeLevel.value;
  if (!lvl || !step1Verified.value || solved.value) return;
  const result = evaluateAreaAnswer(lvl, answerInput.value);
  answerEval.value = result;

  if (!result.ok) {
    playSoftNudgeSound();
    answerSlotRef.value?.focus({ preventScroll: true });
    return;
  }

  solved.value = true;
  playCelebrationSound();
  const nextSet = new Set(localCompletedSet.value);
  nextSet.add(lvl.id);
  localCompletedSet.value = nextSet;

  emit('complete-level', {
    levelId: lvl.id,
    title: lvl.title,
    stars: lvl.stars,
    grade: lvl.grade
  });
}

function handleSlotKeydown(event: KeyboardEvent) {
  if (!step1Verified.value || solved.value) return;
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.isComposing || event.keyCode === 229) return;

  const digit = normalizeCurriculumKeyInput(event.key);
  if (digit !== null) {
    event.preventDefault();
    appendChar(digit);
    return;
  }
  if (event.key === 'Backspace') {
    event.preventDefault();
    backspaceChar();
    return;
  }
  if (event.key === 'Delete') {
    event.preventDefault();
    clearAnswer();
    return;
  }
  if (event.key === 'Enter') {
    event.preventDefault();
    submitAnswer();
  }
}

function handleWindowKeydown(event: KeyboardEvent) {
  if (!activeLevel.value || !step1Verified.value || solved.value) return;
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.isComposing || event.keyCode === 229) return;

  if (
    typeof document !== 'undefined' &&
    document.querySelector(
      'dialog[open], [aria-modal="true"], .star-eye-break-backdrop, .star-focus-popover'
    )
  ) {
    return;
  }

  const target = event.target as HTMLElement | null;
  if (target) {
    if (
      target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.tagName === 'SELECT' ||
      target.isContentEditable ||
      target.classList.contains('cur-number-slot')
    ) {
      return;
    }
    if (
      (target.tagName === 'BUTTON' || target.tagName === 'A') &&
      (event.key === 'Enter' || event.key === ' ')
    ) {
      return;
    }
  }

  const digit = normalizeCurriculumKeyInput(event.key);
  if (digit !== null) {
    event.preventDefault();
    appendChar(digit);
    return;
  }
  if (event.key === 'Backspace') {
    event.preventDefault();
    backspaceChar();
    return;
  }
  if (event.key === 'Delete') {
    event.preventDefault();
    clearAnswer();
    return;
  }
  if (event.key === 'Enter') {
    event.preventDefault();
    submitAnswer();
  }
}

onMounted(() => {
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', handleWindowKeydown);
  }
});

onBeforeUnmount(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('keydown', handleWindowKeydown);
  }
});
</script>

<template>
  <section class="m11-shell" aria-label="多边形割补面积实验室">
    <!-- ==================== 视图 A：12 关地图目录 ==================== -->
    <template v-if="!activeLevel">
      <header class="m11-card">
        <div class="m11-topbar">
          <div class="m11-topbar-left">
            <button type="button" class="btn btn-soft" @click="emit('back')">
              ← 返回数学工坊
            </button>
            <div class="m11-title-block">
              <p class="m11-kicker">空间转化与割补推导 · 四下进阶到五上核心</p>
              <h2 class="m11-title">多边形割补面积实验室</h2>
            </div>
          </div>

          <div class="m11-topbar-stats">
            <span class="m11-pill is-mint">
              已攻克 {{ completedCount }} / {{ AREA_CUTOUT_LEVELS.length }} 关
            </span>
            <span v-if="initialGrade" class="m11-pill is-sky">
              当前年级：{{ initialGrade }} 年级
            </span>
          </div>
        </div>

        <p class="m11-subtitle">
          {{ childName }}，面积公式从来不用死记硬背！亲手剪一刀平移、或者复制旋转 180° 拼一拼，一眼看懂为什么要「÷ 2」以及怎么避开干扰斜边。
        </p>

        <div class="m11-filter-stack">
          <div class="m11-filter-row" role="tablist" aria-label="按多边形图形筛选">
            <button
              type="button"
              role="tab"
              class="m11-filter-btn"
              :class="{ 'is-active': selectedShape === 'all' }"
              :aria-selected="selectedShape === 'all'"
              @click="
                playTapSound();
                selectedShape = 'all';
              "
            >
              全部图形
              <span class="m11-filter-count">{{ shapeCount('all') }}</span>
            </button>
            <button
              v-for="cat in AREA_SHAPE_CATEGORIES"
              :key="cat.id"
              type="button"
              role="tab"
              class="m11-filter-btn"
              :class="{ 'is-active': selectedShape === cat.id }"
              :aria-selected="selectedShape === cat.id"
              @click="
                playTapSound();
                selectedShape = cat.id;
              "
            >
              {{ cat.shortLabel }}
              <span class="m11-filter-count">{{ shapeCount(cat.id) }}</span>
            </button>
          </div>
        </div>
      </header>

      <div class="m11-level-grid">
        <button
          v-for="(lvl, idx) in filteredLevels"
          :key="lvl.id"
          type="button"
          class="m11-level-card"
          :class="{ 'is-done': completedIdSet.has(lvl.id) }"
          @click="openLevel(lvl)"
        >
          <div class="m11-level-card-top">
            <span
              class="m11-pill"
              :class="
                lvl.shape === 'parallelogram'
                  ? 'is-sky'
                  : lvl.shape === 'triangle'
                    ? 'is-amber'
                    : 'is-violet'
              "
            >
              {{ lvl.shapeLabel }}
            </span>
            <span class="m11-pill">{{ lvl.grade }} 年级</span>
          </div>

          <div>
            <p class="m11-level-card-expr">{{ shapeBriefLabel(lvl) }}</p>
            <h3 class="m11-level-card-title">{{ idx + 1 }}. {{ lvl.title }}</h3>
            <p class="m11-level-card-story">{{ lvl.story }}</p>
          </div>

          <div class="m11-level-card-foot">
            <span>★ +{{ lvl.stars }} 颗星</span>
            <span v-if="completedIdSet.has(lvl.id)" class="m11-pill is-mint">已掌握 ✓</span>
            <span v-else>动手割补 →</span>
          </div>
        </button>
      </div>
    </template>

    <!-- ==================== 视图 B：单关互动割补 + 面积计算 ==================== -->
    <template v-else>
      <article class="m11-card m11-shell">
        <div class="m11-topbar">
          <div class="m11-topbar-left">
            <button type="button" class="btn btn-soft" @click="backToMap">
              ← 返回关卡地图
            </button>
            <div class="m11-title-block">
              <div class="m11-topbar-stats">
                <span
                  class="m11-pill"
                  :class="
                    activeLevel.shape === 'parallelogram'
                      ? 'is-sky'
                      : activeLevel.shape === 'triangle'
                        ? 'is-amber'
                        : 'is-violet'
                  "
                >
                  {{ activeLevel.shapeLabel }}
                </span>
                <span class="m11-pill">{{ activeLevel.grade }} 年级</span>
                <span class="m11-pill is-mint">★ +{{ activeLevel.stars }}</span>
              </div>
              <h2 class="m11-title" style="margin-top: 6px">{{ activeLevel.title }}</h2>
            </div>
          </div>

          <button type="button" class="btn btn-soft" @click="resetCurrentLevel">
            ↺ 重置画板
          </button>
        </div>

        <!-- 三步进度条 -->
        <div class="m11-step-indicator" aria-label="面积实验步骤进度">
          <span
            class="m11-phase-chip"
            :class="{ 'is-current': !step1Verified, 'is-done': step1Verified }"
          >
            {{ step1Verified ? '✓' : '1' }} 第 1 步：动手割补 / 拼合推导
          </span>
          <span
            class="m11-phase-chip"
            :class="{ 'is-current': step1Verified && !solved, 'is-done': solved }"
          >
            {{ solved ? '✓' : '2' }} 第 2 步：代入数据算面积
          </span>
          <span class="m11-phase-chip" :class="{ 'is-done': solved }">
            {{ solved ? '✓' : '3' }} 公式推导复盘
          </span>
        </div>

        <!-- 题干 -->
        <div class="m11-story-box">
          {{ activeLevel.story }}
        </div>

        <!-- 精致 SVG 几何割补舞台 -->
        <section class="m11-stage-panel" aria-label="SVG 多边形割补实验画板">
          <div class="m11-geo-stage">
            <svg
              class="m11-geo-svg"
              viewBox="0 0 440 232"
              role="img"
              :aria-label="`${activeLevel.title}几何割补画板`"
            >
              <defs>
                <pattern
                  id="m11-area-grid-pattern"
                  width="20"
                  height="20"
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d="M 20 0 L 0 0 0 20"
                    fill="none"
                    stroke="var(--m11-geo-grid)"
                    stroke-width="1"
                  />
                </pattern>
              </defs>

              <!-- 柔和方格底纸 -->
              <rect
                x="4"
                y="4"
                width="432"
                height="224"
                rx="14"
                fill="url(#m11-area-grid-pattern)"
              />

              <!-- ========== 图形 1：平行四边形沿高剪开平移成长方形 ========== -->
              <g v-if="activeLevel.shape === 'parallelogram'">
                <!-- 原左侧三角形的虚线留痕 -->
                <polygon
                  v-if="isTransformed"
                  points="64,172 118,56 118,172"
                  fill="var(--m11-ghost-fill)"
                  stroke="var(--m11-ghost-stroke)"
                  stroke-width="1.8"
                  stroke-dasharray="5 4"
                />

                <!-- 静态主体梯形部分 -->
                <polygon
                  points="118,56 308,56 254,172 118,172"
                  fill="var(--m11-shape-a-fill)"
                  stroke="var(--m11-shape-a-stroke)"
                  stroke-width="2.4"
                  stroke-linejoin="round"
                />

                <!-- 沿高剪下并向右平移 +190px 的直角三角形 -->
                <g
                  class="m11-para-piece"
                  :style="{
                    transform: isTransformed ? 'translateX(190px)' : 'translateX(0px)'
                  }"
                >
                  <polygon
                    points="64,172 118,56 118,172"
                    fill="var(--m11-shape-b-fill)"
                    stroke="var(--m11-shape-b-stroke)"
                    stroke-width="2.4"
                    stroke-linejoin="round"
                  />
                </g>

                <!-- 垂直高虚线与直角符号 ∟ -->
                <line
                  x1="118"
                  y1="56"
                  x2="118"
                  y2="172"
                  stroke="var(--m11-height-stroke)"
                  stroke-width="2.6"
                  stroke-dasharray="6 4"
                />
                <polyline
                  points="118,158 132,158 132,172"
                  fill="none"
                  stroke="var(--m11-height-stroke)"
                  stroke-width="2.2"
                />

                <!-- 平移方向箭头 -->
                <g v-if="isTransformed">
                  <path
                    d="M 100 34 Q 198 16 286 34"
                    fill="none"
                    stroke="var(--m11-shape-b-stroke)"
                    stroke-width="2.2"
                    stroke-dasharray="5 4"
                  />
                  <polygon
                    points="292,35 280,29 283,40"
                    fill="var(--m11-shape-b-stroke)"
                  />
                  <text
                    x="196"
                    y="22"
                    text-anchor="middle"
                    class="m11-svg-label"
                  >
                    平移拼成长方形
                  </text>
                  <!-- 新长方形右侧直角标记 -->
                  <polyline
                    points="308,158 294,158 294,172"
                    fill="none"
                    stroke="var(--m11-shape-b-stroke)"
                    stroke-width="2"
                  />
                </g>

                <!-- 尺寸标注 -->
                <text
                  x="130"
                  y="118"
                  class="m11-svg-label is-height"
                >
                  高 = {{ activeLevel.height }} {{ activeLevel.lengthUnit }}
                </text>

                <text
                  :x="isTransformed ? 213 : 159"
                  y="198"
                  text-anchor="middle"
                  class="m11-svg-label"
                >
                  {{
                    isTransformed
                      ? `长方形的长 = 底 = ${activeLevel.base} ${activeLevel.lengthUnit}`
                      : `底 = ${activeLevel.base} ${activeLevel.lengthUnit}`
                  }}
                </text>

                <!-- 干扰斜边标注（放右侧斜边，平移后刚好留在矩形内部，极具说服力） -->
                <text
                  v-if="activeLevel.distractorSide"
                  :x="isTransformed ? 316 : 292"
                  y="118"
                  class="m11-svg-label is-distractor"
                >
                  {{ activeLevel.distractorLabel ?? `斜边 ${activeLevel.distractorSide} ${activeLevel.lengthUnit}` }}
                </text>
              </g>

              <!-- ========== 图形 2：三角形复制并旋转 180° 拼成平行四边形 ========== -->
              <g v-else-if="activeLevel.shape === 'triangle'">
                <!-- 钝角三角形底边延长线 -->
                <line
                  v-if="triangleGeometry.isObtuse"
                  :x1="triangleGeometry.footX"
                  :y1="triangleGeometry.p1.y"
                  :x2="triangleGeometry.p1.x"
                  :y2="triangleGeometry.p1.y"
                  stroke="var(--m11-ghost-stroke)"
                  stroke-width="2"
                  stroke-dasharray="5 4"
                />

                <!-- 原始三角形 -->
                <polygon
                  :points="`${triangleGeometry.p1.x},${triangleGeometry.p1.y} ${triangleGeometry.p2.x},${triangleGeometry.p2.y} ${triangleGeometry.p3.x},${triangleGeometry.p3.y}`"
                  fill="var(--m11-shape-a-fill)"
                  stroke="var(--m11-shape-a-stroke)"
                  stroke-width="2.4"
                  stroke-linejoin="round"
                />

                <!-- 复制并围绕中点 M 旋转 180° 的全等三角形 -->
                <g :transform="`translate(${triangleGeometry.mx} ${triangleGeometry.my})`">
                  <g
                    class="m11-svg-rotator"
                    :class="{
                      'is-hidden-copy': !isTransformed,
                      'is-rotated': isTransformed
                    }"
                  >
                    <g :transform="`translate(${-triangleGeometry.mx} ${-triangleGeometry.my})`">
                      <polygon
                        :points="`${triangleGeometry.p1.x},${triangleGeometry.p1.y} ${triangleGeometry.p2.x},${triangleGeometry.p2.y} ${triangleGeometry.p3.x},${triangleGeometry.p3.y}`"
                        fill="var(--m11-shape-b-fill)"
                        stroke="var(--m11-shape-b-stroke)"
                        stroke-width="2.4"
                        stroke-dasharray="6 3"
                        stroke-linejoin="round"
                      />
                    </g>
                  </g>
                </g>

                <!-- 旋转中心点 -->
                <circle
                  v-if="isTransformed"
                  :cx="triangleGeometry.mx"
                  :cy="triangleGeometry.my"
                  r="4.5"
                  fill="var(--m11-height-stroke)"
                />

                <!-- 垂直高虚线与直角符号 ∟ -->
                <line
                  :x1="triangleGeometry.footX"
                  :y1="triangleGeometry.p3.y"
                  :x2="triangleGeometry.footX"
                  :y2="triangleGeometry.p1.y"
                  stroke="var(--m11-height-stroke)"
                  stroke-width="2.6"
                  stroke-dasharray="6 4"
                />
                <polyline
                  :points="`${triangleGeometry.footX},${triangleGeometry.p1.y - 14} ${triangleGeometry.footX + 14},${triangleGeometry.p1.y - 14} ${triangleGeometry.footX + 14},${triangleGeometry.p1.y}`"
                  fill="none"
                  stroke="var(--m11-height-stroke)"
                  stroke-width="2.2"
                />

                <!-- 拼合状态顶部说明 -->
                <text
                  v-if="isTransformed"
                  x="220"
                  y="32"
                  text-anchor="middle"
                  class="m11-svg-label"
                >
                  {{
                    triangleGeometry.isRight
                      ? '2 个完全一样的直角三角形 → 拼成大长方形'
                      : '2 个完全一样的三角形 → 拼成大平行四边形'
                  }}
                </text>

                <!-- 底与高标注 -->
                <text
                  :x="(triangleGeometry.p1.x + triangleGeometry.p2.x) / 2"
                  y="204"
                  text-anchor="middle"
                  class="m11-svg-label"
                >
                  底 = {{ activeLevel.base }} {{ activeLevel.lengthUnit }}
                </text>

                <text
                  :x="triangleGeometry.isObtuse ? triangleGeometry.footX - 6 : triangleGeometry.footX + 10"
                  y="120"
                  :text-anchor="triangleGeometry.isObtuse ? 'end' : 'start'"
                  class="m11-svg-label is-height"
                >
                  高 = {{ activeLevel.height }} {{ activeLevel.lengthUnit }}
                </text>

                <!-- 干扰斜边/腰长标注 -->
                <text
                  v-if="activeLevel.distractorSide"
                  :x="triangleGeometry.isRight ? 210 : triangleGeometry.isObtuse ? 128 : 114"
                  :y="triangleGeometry.isRight ? 104 : triangleGeometry.isObtuse ? 132 : 112"
                  :text-anchor="triangleGeometry.isRight || triangleGeometry.isObtuse ? 'start' : 'end'"
                  class="m11-svg-label is-distractor"
                >
                  {{ activeLevel.distractorLabel ?? `斜边 ${activeLevel.distractorSide} ${activeLevel.lengthUnit}` }}
                </text>
              </g>

              <!-- ========== 图形 3：梯形复制并旋转 180° 拼成平行四边形 ========== -->
              <g v-else>
                <!-- 靠墙围菜地专用墙面装饰 -->
                <g v-if="trapezoidGeometry.isFenceWall && !isTransformed">
                  <line
                    :x1="trapezoidGeometry.p3.x + 8"
                    :y1="trapezoidGeometry.p3.y - 10"
                    :x2="trapezoidGeometry.p2.x + 8"
                    :y2="trapezoidGeometry.p2.y + 10"
                    stroke="var(--m11-wall-stroke)"
                    stroke-width="6"
                    stroke-linecap="round"
                  />
                  <text
                    :x="trapezoidGeometry.p2.x + 22"
                    y="122"
                    class="m11-svg-label is-wall"
                  >
                    靠墙（不围篱笆）
                  </text>
                </g>

                <!-- 原始梯形 -->
                <polygon
                  :points="`${trapezoidGeometry.p1.x},${trapezoidGeometry.p1.y} ${trapezoidGeometry.p2.x},${trapezoidGeometry.p2.y} ${trapezoidGeometry.p3.x},${trapezoidGeometry.p3.y} ${trapezoidGeometry.p4.x},${trapezoidGeometry.p4.y}`"
                  fill="var(--m11-shape-a-fill)"
                  stroke="var(--m11-shape-a-stroke)"
                  stroke-width="2.4"
                  stroke-linejoin="round"
                />

                <!-- 复制并围绕右侧腰中点 M 旋转 180° 的全等梯形 -->
                <g :transform="`translate(${trapezoidGeometry.mx} ${trapezoidGeometry.my})`">
                  <g
                    class="m11-svg-rotator"
                    :class="{
                      'is-hidden-copy': !isTransformed,
                      'is-rotated': isTransformed
                    }"
                  >
                    <g :transform="`translate(${-trapezoidGeometry.mx} ${-trapezoidGeometry.my})`">
                      <polygon
                        :points="`${trapezoidGeometry.p1.x},${trapezoidGeometry.p1.y} ${trapezoidGeometry.p2.x},${trapezoidGeometry.p2.y} ${trapezoidGeometry.p3.x},${trapezoidGeometry.p3.y} ${trapezoidGeometry.p4.x},${trapezoidGeometry.p4.y}`"
                        fill="var(--m11-shape-b-fill)"
                        stroke="var(--m11-shape-b-stroke)"
                        stroke-width="2.4"
                        stroke-dasharray="6 3"
                        stroke-linejoin="round"
                      />
                    </g>
                  </g>
                </g>

                <!-- 旋转中心点 -->
                <circle
                  v-if="isTransformed"
                  :cx="trapezoidGeometry.mx"
                  :cy="trapezoidGeometry.my"
                  r="4.5"
                  fill="var(--m11-height-stroke)"
                />

                <!-- 垂直高虚线与直角符号 ∟ -->
                <line
                  :x1="trapezoidGeometry.heightX"
                  :y1="trapezoidGeometry.p4.y"
                  :x2="trapezoidGeometry.heightX"
                  :y2="trapezoidGeometry.p1.y"
                  stroke="var(--m11-height-stroke)"
                  stroke-width="2.6"
                  stroke-dasharray="6 4"
                />
                <polyline
                  :points="`${trapezoidGeometry.heightX},${trapezoidGeometry.p1.y - 14} ${trapezoidGeometry.heightX + 14},${trapezoidGeometry.p1.y - 14} ${trapezoidGeometry.heightX + 14},${trapezoidGeometry.p1.y}`"
                  fill="none"
                  stroke="var(--m11-height-stroke)"
                  stroke-width="2.2"
                />

                <!-- 顶部/底部尺寸标注 -->
                <template v-if="trapezoidGeometry.isFenceWall">
                  <text
                    x="112"
                    y="44"
                    text-anchor="middle"
                    class="m11-svg-label"
                  >
                    上底（篱笆）
                  </text>
                  <text
                    :x="isTransformed ? 186 : 136"
                    y="204"
                    text-anchor="middle"
                    class="m11-svg-label"
                  >
                    {{
                      isTransformed
                        ? `拼合大底 = 上底 + 下底 = 篱笆 ${activeLevel.fenceTotal} - 高 ${activeLevel.height}`
                        : `篱笆总长（上底 + 下底 + 高）= ${activeLevel.fenceTotal} ${activeLevel.lengthUnit}`
                    }}
                  </text>
                </template>
                <template v-else>
                  <text
                    :x="(trapezoidGeometry.p4.x + trapezoidGeometry.p3.x) / 2"
                    y="44"
                    text-anchor="middle"
                    class="m11-svg-label"
                  >
                    上底 = {{ activeLevel.topBase }} {{ activeLevel.lengthUnit }}
                  </text>
                  <text
                    v-if="isTransformed"
                    :x="trapezoidGeometry.p3.x + 76"
                    y="44"
                    text-anchor="middle"
                    class="m11-svg-label"
                  >
                    + 下底 {{ activeLevel.bottomBase }}
                  </text>
                  <text
                    :x="isTransformed ? 196 : (trapezoidGeometry.p1.x + trapezoidGeometry.p2.x) / 2"
                    y="204"
                    text-anchor="middle"
                    class="m11-svg-label"
                  >
                    {{
                      isTransformed
                        ? `大平行四边形底 = 上底 ${activeLevel.topBase} + 下底 ${activeLevel.bottomBase}`
                        : `下底 = ${activeLevel.bottomBase} ${activeLevel.lengthUnit}`
                    }}
                  </text>
                </template>

                <text
                  :x="trapezoidGeometry.heightX + 10"
                  y="122"
                  class="m11-svg-label is-height"
                >
                  高 = {{ activeLevel.height }} {{ activeLevel.lengthUnit }}
                </text>

                <text
                  v-if="activeLevel.distractorSide"
                  x="202"
                  y="112"
                  class="m11-svg-label is-distractor"
                >
                  {{ activeLevel.distractorLabel ?? `斜腰 ${activeLevel.distractorSide} ${activeLevel.lengthUnit}` }}
                </text>
              </g>
            </svg>

            <!-- 互动割补/拼合大按钮 -->
            <div class="m11-geo-controls">
              <button
                type="button"
                class="m11-transform-btn"
                :class="{ 'is-active': isTransformed }"
                @click="toggleTransform"
              >
                {{
                  isTransformed
                    ? '↩ 还原原图形（可随时再演示）'
                    : activeLevel.transformActionLabel
                }}
              </button>
            </div>
          </div>

          <!-- 割补后的几何观察说明（不剧透数值答案） -->
          <div
            v-if="hasTransformedOnce"
            class="m11-banner is-info"
            role="status"
            aria-live="polite"
          >
            <strong>🔍 几何发现：</strong>{{ activeLevel.transformedNote }}
          </div>

          <!-- 第 1 步：3 张推导公式胶囊选择 -->
          <div class="m11-shell" style="gap: 10px">
            <p class="m11-stage-heading">
              <strong>📐 第 1 步推导选择：</strong>{{ activeLevel.formulaPrompt }}
            </p>
            <div
              class="m11-formula-grid"
              role="radiogroup"
              aria-label="选择正确的面积推导公式"
            >
              <button
                v-for="(choice, idx) in activeLevel.formulaChoices"
                :key="idx"
                type="button"
                role="radio"
                class="m11-formula-btn"
                :class="{
                  'is-selected': selectedFormulaIndex === idx && !step1Verified,
                  'is-correct': step1Verified && idx === activeLevel.correctFormulaIndex,
                  'is-wrong': Boolean(
                    step1Eval &&
                      !step1Eval.ok &&
                      step1Eval.formulaWrong &&
                      selectedFormulaIndex === idx
                  )
                }"
                :aria-checked="selectedFormulaIndex === idx"
                :disabled="step1Verified"
                @click="pickFormula(idx)"
              >
                {{ choice }}
              </button>
            </div>
          </div>

          <div
            v-if="step1Eval"
            class="m11-banner"
            :class="step1Eval.ok ? 'is-good' : 'is-warn'"
            role="status"
            aria-live="polite"
          >
            {{ step1Eval.feedback }}
          </div>

          <div v-if="!step1Verified" class="m11-action-row">
            <button type="button" class="btn btn-primary" @click="verifyStep1">
              ✓ 确认推导结论，开始代入算面积
            </button>
          </div>
        </section>

        <!-- ==================== 第 2 步：代入数据算面积（0 原生 <input>） ==================== -->
        <section
          v-if="step1Verified"
          class="m11-shell"
          aria-label="第 2 步代入数据计算面积"
        >
          <div
            class="m11-slot-row"
            :class="{
              'is-active': !solved,
              'is-wrong': Boolean(answerEval && !answerEval.ok)
            }"
            @click="answerSlotRef?.focus({ preventScroll: true })"
          >
            <div class="m11-slot-prompt">
              <strong id="area-answer-label">
                第 2 步：这个{{ activeLevel.shape === 'parallelogram' ? '平行四边形' : activeLevel.shape === 'triangle' ? '三角形' : '梯形' }}的面积是多少？
              </strong>
              <small>把画板里的对应数据代入刚刚选对的公式，用数字小键盘输入结果</small>
            </div>

            <div class="cur-input-wrap">
              <button
                ref="answerSlotRef"
                type="button"
                class="cur-number-slot"
                role="textbox"
                aria-readonly="true"
                aria-labelledby="area-answer-label"
                :aria-invalid="answerEval && !answerEval.ok ? 'true' : undefined"
                :disabled="solved"
                :class="{
                  'is-active': !solved,
                  'is-empty': !answerInput,
                  'is-wrong': Boolean(answerEval && !answerEval.ok),
                  'is-solved': solved
                }"
                @keydown="handleSlotKeydown"
                @paste="handleSlotPaste"
              >
                <span v-if="answerInput" class="cur-slot-value">{{ answerInput }}</span>
                <span v-else class="cur-slot-placeholder">点下方数字输入</span>
                <span v-if="!solved" class="cur-slot-caret" aria-hidden="true"></span>
              </button>
              <span class="cur-field-unit">{{ activeLevel.areaUnit }}</span>
            </div>
          </div>

          <!-- 平板友好纯按钮数字小键盘 -->
          <div v-if="!solved" class="cur-keypad" role="group" aria-label="面积数字输入小键盘">
            <button
              v-for="digit in keypadDigits"
              :key="digit"
              type="button"
              class="cur-key"
              @mousedown.prevent
              @click="appendChar(digit)"
            >
              {{ digit }}
            </button>
            <button
              type="button"
              class="cur-key is-fn"
              aria-label="退格删除"
              @mousedown.prevent
              @click="backspaceChar"
            >
              ⌫
            </button>
            <button
              type="button"
              class="cur-key is-fn is-half"
              @mousedown.prevent
              @click="clearAnswer"
            >
              清空重输
            </button>
            <button
              type="button"
              class="cur-key is-nav is-half"
              @mousedown.prevent
              @click="submitAnswer"
            >
              检查面积 ↵
            </button>
          </div>

          <div v-if="!solved" class="m11-action-row">
            <button type="button" class="btn btn-primary" @click="submitAnswer">
              提交并检查面积结果
            </button>
            <button
              type="button"
              class="btn btn-soft"
              @click="
                playTapSound();
                showHint = !showHint;
              "
            >
              {{ showHint ? '收起思路提示' : '💡 思路提示（不剧透）' }}
            </button>
          </div>

          <div v-if="showHint && !solved" class="m11-banner is-hint" role="note">
            <strong>💡 思路锦囊：</strong>{{ activeLevel.hint }}
          </div>

          <div
            v-if="answerEval && !answerEval.ok"
            class="m11-banner is-warn"
            role="status"
            aria-live="polite"
          >
            {{ answerEval.feedback }}
          </div>
        </section>

        <!-- ==================== 第 3 步：过关完整公式推导复盘 ==================== -->
        <section
          v-if="solved"
          class="m11-summary-card"
          role="status"
          aria-live="polite"
        >
          <div class="m11-topbar">
            <strong style="font-size: 1.12rem">
              🎉 过关成功！面积 = {{ activeLevel.answer }} {{ activeLevel.areaUnit }}！
            </strong>
            <span class="m11-pill is-amber">★ +{{ activeLevel.stars }} 颗星</span>
          </div>

          <p class="m11-summary-formula">
            <strong>完整公式推导复盘：</strong>{{ activeLevel.formulaReveal }}
          </p>

          <div class="m11-action-row">
            <button
              v-if="nextLevel"
              type="button"
              class="btn btn-primary"
              @click="openLevel(nextLevel)"
            >
              挑战下一关：{{ nextLevel.title }} →
            </button>
            <button type="button" class="btn btn-soft" @click="backToMap">
              返回关卡地图
            </button>
          </div>
        </section>
      </article>
    </template>
  </section>
</template>
