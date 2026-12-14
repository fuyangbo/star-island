<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  evaluateAngleCombine,
  evaluateDissectAnswer,
  evaluateDissectNumericInput,
  evaluateGridShape
} from '../engine/geometryEngine';
import type { GeometryLevel } from '../types/game';
import {
  playCelebrationSound,
  playMagicSound,
  playSoftNudgeSound,
  playTapSound
} from '../utils/soundEngine';
import { triggerStarMoment } from '../../../../packages/shared/src/starMoment';
import MathNumericKeypad from './MathNumericKeypad.vue';
import ParentHintCard from './ParentHintCard.vue';
import WorkshopHintDrawer from './WorkshopHintDrawer.vue';

const props = defineProps<{
  level: GeometryLevel;
  levelIndex: number;
  totalInGrade: number;
  isCompleted: boolean;
  totalStars?: number;
}>();

const emit = defineEmits<{
  back: [];
  complete: [levelId: string, stars: number];
  nextLevel: [];
  openTeacherMode: [];
}>();

// Mode 1: angle-combine
const angleA = ref<number | null>(null);
const angleB = ref<number | null>(null);
const angleOp = ref<'add' | 'subtract'>('add');

// Mode 2: grid-build
const selectedCells = ref<string[]>([]);

// Mode 3: dissect-transform
const transformed = ref(false);
const chosenAnswer = ref<number | string | null>(null);
const numericInput = ref('');
const numericInvalid = ref(false);
const feedbackText = ref('');
const hasReportedComplete = ref(false);

const isNumericDissect = computed(
  () => props.level.mode === 'dissect-transform' && typeof props.level.correctAnswer === 'number'
);

const dissectAnswerUnit = computed(() => {
  if (props.level.answerUnit) return props.level.answerUnit;
  const firstLabel = (props.level.answerChoices?.[0]?.label ?? '').trim();
  const match = firstLabel.match(/^\d+(?:\.\d+)?\s*([^\d.\s].*)$/);
  return match?.[1]?.trim() ?? '';
});

const levelHints = computed<string[]>(() => {
  if (props.level.hints && props.level.hints.length > 0) {
    return props.level.hints;
  }
  return props.level.parentGuide.prompts.slice(0, 2);
});

function resetLevel() {
  angleA.value = null;
  angleB.value = null;
  angleOp.value = props.level.allowedOps?.includes('subtract') ? 'subtract' : 'add';
  selectedCells.value = [];
  transformed.value = false;
  chosenAnswer.value = null;
  numericInput.value = '';
  numericInvalid.value = false;
  hasReportedComplete.value = false;

  if (props.level.mode === 'angle-combine') {
    feedbackText.value = `挑两块三角板角放进魔法量角器，拼出 ${props.level.targetAngle}° 吧！`;
  } else if (props.level.mode === 'grid-build') {
    feedbackText.value = `轻轻点击方格铺出小菜地：目标面积 ${props.level.targetArea} 格、围栏周长 ${props.level.targetPerimeter} 格！`;
  } else {
    feedbackText.value = '先点一下蓝色的「魔法割补变身」按钮，亲眼看看图形怎么转化，再自己算出答案！';
  }
}

watch(
  () => props.level.id,
  () => resetLevel(),
  { immediate: true }
);

const angleResult = computed(() => {
  if (props.level.mode !== 'angle-combine' || angleA.value === null || angleB.value === null) {
    return null;
  }
  return evaluateAngleCombine(
    angleA.value,
    angleB.value,
    angleOp.value,
    props.level.targetAngle ?? 90
  );
});

const gridResult = computed(() =>
  evaluateGridShape(selectedCells.value, {
    targetArea: props.level.targetArea,
    targetPerimeter: props.level.targetPerimeter,
    requireConnected: props.level.requireConnected ?? true
  })
);

const isSolved = computed(() => {
  if (props.level.mode === 'angle-combine') {
    return Boolean(angleResult.value?.isMatched);
  }
  if (props.level.mode === 'grid-build') {
    return gridResult.value.isMatched;
  }
  if (typeof props.level.correctAnswer === 'number') {
    return (
      typeof chosenAnswer.value === 'number' &&
      Math.abs(chosenAnswer.value - props.level.correctAnswer) < 1e-6
    );
  }
  return chosenAnswer.value !== null && chosenAnswer.value === props.level.correctAnswer;
});

watch(isSolved, (solved) => {
  if (solved && !hasReportedComplete.value) {
    hasReportedComplete.value = true;
    const earned = props.isCompleted ? 0 : props.level.stars;
    playCelebrationSound();
    emit('complete', props.level.id, props.level.stars);
    triggerStarMoment({
      tier: 'task',
      stars: earned,
      totalStars: props.totalStars !== undefined ? props.totalStars + earned : undefined,
      message: '图形转化一目了然'
    });
  }
});

// Angle SVG arc helper (center 210, 190, radius r, 0 deg = right, counter-clockwise)
function describeSector(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const clampedStart = Math.max(0, Math.min(180, startDeg));
  const clampedEnd = Math.max(0, Math.min(180, endDeg));
  if (Math.abs(clampedEnd - clampedStart) < 0.5) return '';
  const rad1 = (clampedStart * Math.PI) / 180;
  const rad2 = (clampedEnd * Math.PI) / 180;
  const x1 = cx + r * Math.cos(rad1);
  const y1 = cy - r * Math.sin(rad1);
  const x2 = cx + r * Math.cos(rad2);
  const y2 = cy - r * Math.sin(rad2);
  const largeArc = Math.abs(clampedEnd - clampedStart) > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 ${largeArc} 0 ${x2.toFixed(1)} ${y2.toFixed(1)} Z`;
}

function handlePickAngle(deg: number) {
  if (isSolved.value) return;
  playTapSound();
  if (angleA.value === null) {
    angleA.value = deg;
    feedbackText.value = `已选第 1 块角 ${deg}°，再挑第 2 块角试试！`;
    return;
  }
  if (angleB.value === null) {
    angleB.value = deg;
    const res = evaluateAngleCombine(angleA.value, deg, angleOp.value, props.level.targetAngle ?? 90);
    feedbackText.value = res.feedback;
    if (!res.isMatched) playSoftNudgeSound();
    return;
  }
  angleA.value = deg;
  angleB.value = null;
  feedbackText.value = `重新从 ${deg}° 开始，再挑第 2 块角吧！`;
}

function handleSwitchOp(op: 'add' | 'subtract') {
  if (isSolved.value) return;
  playTapSound();
  angleOp.value = op;
  if (angleA.value !== null && angleB.value !== null) {
    const res = evaluateAngleCombine(angleA.value, angleB.value, op, props.level.targetAngle ?? 90);
    feedbackText.value = res.feedback;
  }
}

const gridColsArr = computed(() =>
  Array.from({ length: props.level.gridCols ?? 6 }, (_, i) => i)
);
const gridRowsArr = computed(() =>
  Array.from({ length: props.level.gridRows ?? 4 }, (_, i) => i)
);

function toggleGridCell(x: number, y: number) {
  if (isSolved.value) return;
  const key = `${x},${y}`;
  playTapSound();
  if (selectedCells.value.includes(key)) {
    selectedCells.value = selectedCells.value.filter((k) => k !== key);
  } else {
    selectedCells.value = [...selectedCells.value, key];
  }
  feedbackText.value = gridResult.value.feedback;
}

function hasCell(x: number, y: number): boolean {
  return selectedCells.value.includes(`${x},${y}`);
}

function handleToggleTransform() {
  playMagicSound();
  transformed.value = !transformed.value;
  feedbackText.value = transformed.value
    ? isNumericDissect.value
      ? '变身成功！观察变身后的边长关系，用下方数字键盘算出答案吧！'
      : '已标出折叠参考底面，想一想折起来后谁会立在正对面！'
    : '已恢复原图形，再点一次可以重新观察转化过程！';
}

function handleNumericUpdate(val: string) {
  numericInput.value = val;
  if (numericInvalid.value) {
    numericInvalid.value = false;
  }
}

function handleNumericSubmit() {
  if (isSolved.value || typeof props.level.correctAnswer !== 'number') return;
  const res = evaluateDissectNumericInput(numericInput.value, props.level.correctAnswer);
  feedbackText.value = res.feedback;
  if (res.isCorrect && res.parsedValue !== null) {
    numericInvalid.value = false;
    chosenAnswer.value = res.parsedValue;
  } else {
    numericInvalid.value = true;
    playSoftNudgeSound();
  }
}

function handleSelectAnswer(val: number | string) {
  if (isSolved.value) return;
  chosenAnswer.value = val;
  const res = evaluateDissectAnswer(val, props.level.correctAnswer ?? 0);
  feedbackText.value = res.feedback;
  if (!res.isCorrect) {
    playSoftNudgeSound();
  }
}

const bannerText = computed(() => {
  if (isSolved.value) {
    return props.level.formulaReveal || props.level.parentGuide.encouragement;
  }
  if (props.level.mode === 'grid-build') {
    return gridResult.value.feedback;
  }
  return feedbackText.value;
});

function roundGeo(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function getDim(key: string, fallback: number): number {
  const val = props.level.dimensions?.[key];
  return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
}

const geoDims = computed(() => {
  const stairWidth = getDim('width', 8);
  const stairHeight = getDim('height', 5);

  const lTopW = getDim('topW', 6);
  const lTopH = getDim('topH', 3);
  const lBotW = getDim('botW', 4);
  const lBotH = getDim('botH', 2);
  const lIsDefault = lTopW === 6 && lTopH === 3 && lBotW === 4 && lBotH === 2;
  const lScaleW = lIsDefault ? 40 : 240 / Math.max(lTopW, lBotW, 1);
  const lScaleH = lIsDefault ? 30 : 152 / Math.max(lTopH + lBotH, 1);
  const lTopRectW = lIsDefault ? 240 : Math.round(lTopW * lScaleW);
  const lTopRectH = lIsDefault ? 90 : Math.round(lTopH * lScaleH);
  const lBotRectW = lIsDefault ? 160 : Math.round(lBotW * lScaleW);
  const lBotRectH = lIsDefault ? 62 : Math.round(lBotH * lScaleH);
  const lJoinY = 34 + lTopRectH;

  const paraBase = getDim('base', 8);
  const paraHeight = getDim('height', 5);

  const triBase = getDim('base', 10);
  const triHeight = getDim('height', 6);

  const trapTop = getDim('top', 4);
  const trapBottom = getDim('bottom', 8);
  const trapHeight = getDim('height', 5);
  const trapSumBase = roundGeo(trapTop + trapBottom);
  const trapIsDefault = trapTop === 4 && trapBottom === 8;
  const trapTopPx = trapIsDefault
    ? 90
    : Math.max(40, Math.round((290 * trapTop) / Math.max(trapSumBase, 1)));
  const trapBotPx = trapIsDefault ? 200 : 290 - trapTopPx;
  const trapP1 = `115,48 ${115 + trapTopPx},48 ${75 + trapBotPx},172 75,172`;
  const trapP2 = `${115 + trapTopPx},48 405,48 365,172 ${75 + trapBotPx},172`;
  const trapTopLabelX = 115 + trapTopPx / 2;

  const moonSide = getDim('side', 6);

  const ringSide = getDim('side', 8);
  const ringCircleArea = getDim('circleArea', roundGeo(3.14 * Math.pow(ringSide / 2, 2)));

  const kiteD1 = getDim('d1', 10);
  const kiteD2 = getDim('d2', 6);

  const cylCircumference = getDim('circumference', 12);
  const cylHeight = getDim('height', 5);

  return {
    stairWidth,
    stairHeight,
    lTopW,
    lTopH,
    lBotW,
    lBotH,
    lTopRectW,
    lTopRectH,
    lBotRectW,
    lBotRectH,
    lJoinY,
    paraBase,
    paraHeight,
    triBase,
    triHeight,
    trapTop,
    trapBottom,
    trapHeight,
    trapP1,
    trapP2,
    trapTopLabelX,
    moonSide,
    ringSide,
    ringCircleArea,
    kiteD1,
    kiteD2,
    cylCircumference,
    cylHeight
  };
});
</script>

<template>
  <section class="card stage-card" aria-label="空间割补屋互动舞台">
    <div class="stage-header">
      <div>
        <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
          <span class="pill-badge" style="background: var(--sage-soft); color: var(--sage-deep); border-color: rgba(16,185,129,0.34);">
            📐 空间割补屋 · 第 {{ levelIndex + 1 }} / {{ totalInGrade }} 关
          </span>
          <span v-if="isCompleted || isSolved" class="pill-badge star">✅ 已点亮</span>
        </div>
        <h2 style="margin: 8px 0 0; font-size: 1.5rem; font-weight: 900;">{{ level.title }}</h2>
        <p class="stage-story">{{ level.story }}</p>
      </div>

      <div style="display: flex; gap: 8px; flex-wrap: wrap;">
        <button type="button" class="btn btn-subtle" @click="resetLevel">↺ 重来一局</button>
      </div>
    </div>

    <!-- ==================== MODE 1: 魔法三角板拼角 ==================== -->
    <template v-if="level.mode === 'angle-combine'">
      <div class="geo-stage-box">
        <svg class="geo-svg" viewBox="0 0 420 220" role="img" aria-label="魔法量角器拼角舞台">
          <path d="M 40 190 A 170 170 0 0 1 380 190 Z" fill="#f0f9ff" stroke="#7dd3fc" stroke-width="2.5" />
          <line x1="30" y1="190" x2="390" y2="190" stroke="#0284c7" stroke-width="3" stroke-linecap="round" />
          <g v-for="deg in [0, 15, 30, 45, 60, 75, 90, 105, 120, 135, 150, 165, 180]" :key="deg">
            <line
              :x1="210 + 156 * Math.cos((deg * Math.PI) / 180)"
              :y1="190 - 156 * Math.sin((deg * Math.PI) / 180)"
              :x2="210 + 170 * Math.cos((deg * Math.PI) / 180)"
              :y2="190 - 170 * Math.sin((deg * Math.PI) / 180)"
              stroke="#38bdf8"
              :stroke-width="deg % 45 === 0 ? 2.5 : 1.3"
            />
          </g>
          <path
            :d="describeSector(210, 190, 146, 0, level.targetAngle ?? 75)"
            fill="rgba(245, 158, 11, 0.14)"
            stroke="#f59e0b"
            stroke-width="2.6"
            stroke-dasharray="6 4"
          />
          <path
            v-if="angleA !== null && angleOp === 'add'"
            :d="describeSector(210, 190, 128, 0, angleA)"
            fill="rgba(56, 189, 248, 0.56)"
            stroke="#0284c7"
            stroke-width="2"
          />
          <path
            v-if="angleA !== null && angleB !== null && angleOp === 'add'"
            :d="describeSector(210, 190, 128, angleA, angleA + angleB)"
            fill="rgba(167, 139, 250, 0.56)"
            stroke="#6d28d9"
            stroke-width="2"
          />
          <path
            v-if="angleA !== null && angleOp === 'subtract'"
            :d="describeSector(210, 190, 128, 0, angleB !== null ? Math.max(angleA, angleB) : angleA)"
            fill="rgba(56, 189, 248, 0.45)"
            stroke="#0284c7"
            stroke-width="2"
          />
          <path
            v-if="angleA !== null && angleB !== null && angleOp === 'subtract'"
            :d="describeSector(210, 190, 128, 0, Math.abs(angleA - angleB))"
            fill="rgba(16, 185, 129, 0.62)"
            stroke="#059669"
            stroke-width="2.5"
          />
          <circle cx="210" cy="190" r="7" fill="#0284c7" stroke="#ffffff" stroke-width="2.5" />
          <text x="210" y="34" text-anchor="middle" fill="#b45309" font-size="14" font-weight="900">
            目标角：{{ level.targetAngle }}°
            <template v-if="angleResult"> ｜ 当前：{{ angleResult.resultAngle }}°</template>
          </text>
        </svg>

        <div class="geo-angle-controls">
          <div v-if="(level.allowedOps?.length ?? 1) > 1" class="choice-row" style="justify-content: center;">
            <button
              type="button"
              class="choice-btn"
              :class="{ active: angleOp === 'add' }"
              @click="handleSwitchOp('add')"
            >
              ➕ 合起来拼（相加）
            </button>
            <button
              type="button"
              class="choice-btn"
              :class="{ active: angleOp === 'subtract' }"
              @click="handleSwitchOp('subtract')"
            >
              ➖ 重叠消掉（相减）
            </button>
          </div>

          <div class="palette-bar" style="justify-content: center;">
            <span style="font-weight: 800; color: var(--ink-muted);">
              已选：{{ angleA !== null ? `${angleA}°` : '？' }} {{ angleOp === 'add' ? '+' : '-' }} {{ angleB !== null ? `${angleB}°` : '？' }}
            </span>
            <button
              v-for="deg in level.availableAngles"
              :key="deg"
              type="button"
              class="weight-btn"
              @click="handlePickAngle(deg)"
            >
              📐 {{ deg }}°
            </button>
          </div>
        </div>
      </div>
    </template>

    <!-- ==================== MODE 2: 方格纸面积与周长探险 ==================== -->
    <template v-else-if="level.mode === 'grid-build'">
      <div class="geo-grid-layout">
        <div
          class="geo-unit-grid"
          :style="{ gridTemplateColumns: `repeat(${level.gridCols ?? 6}, minmax(0, 1fr))` }"
          role="group"
          aria-label="方格草坪铺设区"
        >
          <template v-for="y in gridRowsArr" :key="y">
            <button
              v-for="x in gridColsArr"
              :key="`${x},${y}`"
              type="button"
              class="geo-cell"
              :class="{
                filled: hasCell(x, y),
                'edge-top': hasCell(x, y) && !hasCell(x, y - 1),
                'edge-right': hasCell(x, y) && !hasCell(x + 1, y),
                'edge-bottom': hasCell(x, y) && !hasCell(x, y + 1),
                'edge-left': hasCell(x, y) && !hasCell(x - 1, y)
              }"
              :aria-pressed="hasCell(x, y)"
              :aria-label="`第 ${y + 1} 行 第 ${x + 1} 列`"
              @click="toggleGridCell(x, y)"
            >
              <span v-if="hasCell(x, y)" aria-hidden="true">🥕</span>
            </button>
          </template>
        </div>

        <aside class="geo-grid-stats">
          <div class="geo-stat-pill" :class="{ ok: gridResult.area === level.targetArea }">
            <small>🌿 草坪面积（格子数）</small>
            <strong>{{ gridResult.area }} / {{ level.targetArea }} 格</strong>
          </div>
          <div class="geo-stat-pill" :class="{ ok: gridResult.perimeter === level.targetPerimeter }">
            <small>🪵 橙色围栏周长（外边数）</small>
            <strong>{{ gridResult.perimeter }} / {{ level.targetPerimeter }} 格</strong>
          </div>
          <div class="geo-stat-pill" :class="{ ok: gridResult.isConnected && gridResult.area > 0 }">
            <small>🧩 是否连成一整片</small>
            <strong>{{ gridResult.area === 0 ? '待铺设' : gridResult.isConnected ? '连在一起 ✓' : '分开了' }}</strong>
          </div>
        </aside>
      </div>
    </template>

    <!-- ==================== MODE 3: 魔法割补变身动画（零剧透视觉转化 + 数字作答） ==================== -->
    <template v-else>
      <div class="geo-stage-box">
        <div class="geo-dissect-canvas">
          <!-- 1. 四年级：楼梯周长平移 -->
          <svg
            v-if="level.scene === 'stair-perimeter'"
            class="geo-svg"
            viewBox="0 0 460 220"
            role="img"
            aria-label="楼梯花园周长平移演示"
          >
            <rect x="80" y="34" width="280" height="150" fill="#ecfeff" stroke="#94a3b8" stroke-width="2" stroke-dasharray="6 4" rx="4" />
            <polygon points="80,34 210,34 210,94 290,94 290,140 360,140 360,184 80,184" fill="#a7f3d0" stroke="#059669" stroke-width="3.5" />
            <g class="geo-anim" :style="{ transform: transformed ? 'translateY(-60px)' : 'translateY(0)' }">
              <line x1="210" y1="94" x2="290" y2="94" stroke="#f97316" stroke-width="5.5" stroke-linecap="round" />
            </g>
            <g class="geo-anim" :style="{ transform: transformed ? 'translateY(-106px)' : 'translateY(0)' }">
              <line x1="290" y1="140" x2="360" y2="140" stroke="#f97316" stroke-width="5.5" stroke-linecap="round" />
            </g>
            <g class="geo-anim" :style="{ transform: transformed ? 'translateX(150px)' : 'translateX(0)' }">
              <line x1="210" y1="34" x2="210" y2="94" stroke="#3b82f6" stroke-width="5.5" stroke-linecap="round" />
            </g>
            <g class="geo-anim" :style="{ transform: transformed ? 'translateX(70px)' : 'translateX(0)' }">
              <line x1="290" y1="94" x2="290" y2="140" stroke="#3b82f6" stroke-width="5.5" stroke-linecap="round" />
            </g>
            <text x="220" y="208" text-anchor="middle" fill="#1e293b" font-size="16" font-weight="900">宽 {{ geoDims.stairWidth }} 米</text>
            <text x="48" y="114" text-anchor="middle" fill="#1e293b" font-size="16" font-weight="900">高 {{ geoDims.stairHeight }} 米</text>
          </svg>

          <!-- 2. 四年级：L型积木分割 -->
          <svg
            v-else-if="level.scene === 'l-area-split'"
            class="geo-svg"
            viewBox="0 0 460 220"
            role="img"
            aria-label="L型城堡切割成两个长方形"
          >
            <g class="geo-anim" :style="{ transform: transformed ? 'translateY(-8px)' : 'translateY(0)' }">
              <rect
                x="95"
                y="34"
                :width="geoDims.lTopRectW"
                :height="geoDims.lTopRectH"
                rx="6"
                fill="#bae6fd"
                stroke="#0284c7"
                stroke-width="3.5"
              />
              <text
                :x="95 + geoDims.lTopRectW / 2"
                :y="34 + geoDims.lTopRectH / 2 + 5"
                text-anchor="middle"
                fill="#0c4a6e"
                font-size="15.5"
                font-weight="900"
              >
                {{
                  transformed
                    ? `上块：宽 ${geoDims.lTopW} 米 · 高 ${geoDims.lTopH} 米`
                    : `宽 ${geoDims.lTopW} 米 · 高 ${geoDims.lTopH} 米`
                }}
              </text>
            </g>
            <g class="geo-anim" :style="{ transform: transformed ? 'translateY(8px)' : 'translateY(0)' }">
              <rect
                x="95"
                :y="geoDims.lJoinY"
                :width="geoDims.lBotRectW"
                :height="geoDims.lBotRectH"
                rx="6"
                fill="#fde68a"
                stroke="#d97706"
                stroke-width="3.5"
              />
              <text
                :x="95 + geoDims.lBotRectW / 2"
                :y="geoDims.lJoinY + geoDims.lBotRectH / 2 + 5"
                text-anchor="middle"
                fill="#78350f"
                font-size="13.5"
                font-weight="900"
              >
                {{
                  transformed
                    ? `下块：宽 ${geoDims.lBotW} · 高 ${geoDims.lBotH} 米`
                    : `宽 ${geoDims.lBotW} 米 · 高 ${geoDims.lBotH} 米`
                }}
              </text>
            </g>
            <line
              v-if="transformed"
              x1="82"
              :y1="geoDims.lJoinY"
              x2="352"
              :y2="geoDims.lJoinY"
              stroke="#ef4444"
              stroke-width="3"
              stroke-dasharray="7 5"
            />
          </svg>

          <!-- 3. 五年级：平行四边形剪拼长方形 -->
          <svg
            v-else-if="level.scene === 'parallelogram-rect'"
            class="geo-svg"
            viewBox="0 0 460 220"
            role="img"
            aria-label="平行四边形割补变身长方形"
          >
            <polygon points="145,42 365,42 305,176 145,176" fill="#bae6fd" stroke="#0284c7" stroke-width="3" />
            <g class="geo-anim" :style="{ transform: transformed ? 'translateX(220px)' : 'translateX(0)' }">
              <polygon points="145,42 145,176 85,176" fill="#fde68a" stroke="#d97706" stroke-width="3" />
            </g>
            <line x1="145" y1="42" x2="145" y2="176" stroke="#ef4444" stroke-width="2.5" stroke-dasharray="6 4" />
            <text x="166" y="114" fill="#dc2626" font-size="15" font-weight="900">高 {{ geoDims.paraHeight }} cm</text>
            <text x="235" y="204" text-anchor="middle" fill="#1e293b" font-size="16" font-weight="900">
              {{
                transformed
                  ? `变身长方形：长 ${geoDims.paraBase} cm · 宽 ${geoDims.paraHeight} cm`
                  : `底 ${geoDims.paraBase} cm`
              }}
            </text>
          </svg>

          <!-- 4. 五年级：两个三角形倒扣拼平行四边形 -->
          <svg
            v-else-if="level.scene === 'triangle-double'"
            class="geo-svg"
            viewBox="0 0 460 220"
            role="img"
            aria-label="两个三角形拼成平行四边形"
          >
            <polygon points="110,174 310,174 170,46" fill="#c4b5fd" stroke="#6d28d9" stroke-width="3.5" />
            <g
              class="geo-anim"
              :style="{
                opacity: transformed ? 1 : 0.16,
                transform: transformed ? 'translate(0, 0)' : 'translate(34px, -24px)'
              }"
            >
              <polygon points="310,174 170,46 370,46" fill="#fde68a" stroke="#d97706" stroke-width="3" stroke-dasharray="6 3" />
            </g>
            <line x1="170" y1="46" x2="170" y2="174" stroke="#ef4444" stroke-width="2.2" stroke-dasharray="5 4" />
            <text x="195" y="128" fill="#dc2626" font-size="15" font-weight="900">高 {{ geoDims.triHeight }} cm</text>
            <text x="230" y="202" text-anchor="middle" fill="#1e293b" font-size="15" font-weight="900">
              {{
                transformed
                  ? `两个一样的三角形拼成平行四边形（底 ${geoDims.triBase} cm，高 ${geoDims.triHeight} cm）`
                  : `底 ${geoDims.triBase} cm`
              }}
            </text>
          </svg>

          <!-- 5. 五年级：梯形倒扣拼平行四边形 -->
          <svg
            v-else-if="level.scene === 'trapezoid-double'"
            class="geo-svg"
            viewBox="0 0 460 220"
            role="img"
            aria-label="两个梯形拼成大平行四边形"
          >
            <polygon :points="geoDims.trapP1" fill="#a7f3d0" stroke="#059669" stroke-width="3.5" />
            <g
              class="geo-anim"
              :style="{
                opacity: transformed ? 1 : 0.15,
                transform: transformed ? 'translate(0, 0)' : 'translate(34px, -18px)'
              }"
            >
              <polygon :points="geoDims.trapP2" fill="#fed7aa" stroke="#ea580c" stroke-width="3" stroke-dasharray="6 3" />
            </g>
            <text :x="geoDims.trapTopLabelX" y="38" text-anchor="middle" fill="#065f46" font-size="15" font-weight="900">
              上底 {{ geoDims.trapTop }}
            </text>
            <text x="230" y="198" text-anchor="middle" fill="#065f46" font-size="15" font-weight="900">
              {{
                transformed
                  ? `两个梯形拼成大平行四边形（上底 ${geoDims.trapTop} 与下底 ${geoDims.trapBottom} 拼接，高 ${geoDims.trapHeight}）`
                  : `下底 ${geoDims.trapBottom} · 高 ${geoDims.trapHeight}`
              }}
            </text>
          </svg>

          <!-- 6. 六年级：半圆月亮割补秒杀阴影 -->
          <svg
            v-else-if="level.scene === 'circle-moon-shift'"
            class="geo-svg"
            viewBox="0 0 460 220"
            role="img"
            aria-label="半圆阴影割补变身完整正方形"
          >
            <path d="M 155 42 H 295 V 182 H 155 A 70 70 0 0 0 155 42 Z" fill="#6366f1" opacity="0.82" stroke="#312e81" stroke-width="3" />
            <rect x="155" y="42" width="140" height="140" fill="none" stroke="#94a3b8" stroke-width="2" stroke-dasharray="5 4" />
            <g class="geo-anim" :style="{ transform: transformed ? 'translateX(-140px)' : 'translateX(0)' }">
              <path d="M 295 42 A 70 70 0 0 1 295 182 Z" fill="#f59e0b" opacity="0.9" stroke="#b45309" stroke-width="3" />
            </g>
            <text x="225" y="206" text-anchor="middle" fill="#1e293b" font-size="16" font-weight="900">
              {{
                transformed
                  ? `正好填成边长 ${geoDims.moonSide} cm 的实心正方形！`
                  : `正方形边长 ${geoDims.moonSide} cm`
              }}
            </text>
          </svg>

          <!-- 7. 六年级：正方体 1-4-1 展开图找对面（折叠参考不直接泄露三组对面答案） -->
          <svg
            v-else-if="level.scene === 'cube-net-opposite'"
            class="geo-svg"
            viewBox="0 0 460 220"
            role="img"
            aria-label="正方体展开图 1-4-1 找对面"
          >
            <!-- 顶面 -->
            <rect x="150" y="18" width="58" height="58" rx="8" fill="#f1f5f9" stroke="#475569" stroke-width="2.5" />
            <text x="179" y="54" text-anchor="middle" font-size="22">☁️</text>
            <!-- 中间一排 4 格 -->
            <rect x="92" y="76" width="58" height="58" rx="8" fill="#fffbeb" stroke="#d97706" stroke-width="3.2" />
            <text x="121" y="112" text-anchor="middle" font-size="22">⭐</text>

            <rect
              x="150"
              y="76"
              width="58"
              height="58"
              rx="8"
              :fill="transformed ? '#dbeafe' : '#f1f5f9'"
              :stroke="transformed ? '#0284c7' : '#475569'"
              :stroke-width="transformed ? 3.5 : 2.5"
            />
            <text x="179" y="112" text-anchor="middle" font-size="22">🌙</text>

            <rect x="208" y="76" width="58" height="58" rx="8" fill="#f1f5f9" stroke="#475569" stroke-width="2.5" />
            <text x="237" y="112" text-anchor="middle" font-size="22">☀️</text>

            <rect x="266" y="76" width="58" height="58" rx="8" fill="#f1f5f9" stroke="#475569" stroke-width="2.5" />
            <text x="295" y="112" text-anchor="middle" font-size="22">🌈</text>

            <!-- 底面 -->
            <rect x="150" y="134" width="58" height="58" rx="8" fill="#f1f5f9" stroke="#475569" stroke-width="2.5" />
            <text x="179" y="170" text-anchor="middle" font-size="22">🌸</text>

            <!-- 折叠参考：仅标出以 🌙 为底面时的四条折痕，不泄露 ⭐ 的对面 -->
            <g v-if="transformed">
              <rect x="150" y="76" width="58" height="58" rx="8" fill="none" stroke="#0284c7" stroke-width="3" stroke-dasharray="5 3" />
              <text x="179" y="129" text-anchor="middle" fill="#0369a1" font-size="11" font-weight="900">底面</text>
            </g>

            <text v-if="transformed" x="230" y="212" text-anchor="middle" fill="#0369a1" font-size="14" font-weight="900">
              想象把 🌙 压作盒子底面，四周折起来——谁会立在 ⭐ 的正对面？
            </text>
          </svg>

          <!-- 8. 五年级：菱形/风筝对角线沿中线剪拼长方形 -->
          <svg
            v-else-if="level.scene === 'rhombus-kite'"
            class="geo-svg"
            viewBox="0 0 460 220"
            role="img"
            aria-label="菱形与风筝沿对角线剪拼成长方形"
          >
            <rect
              x="120"
              y="44"
              width="220"
              height="62"
              fill="none"
              stroke="#94a3b8"
              stroke-width="2"
              stroke-dasharray="6 4"
              rx="4"
            />
            <polygon points="120,106 230,44 230,106" fill="#c4b5fd" stroke="#6d28d9" stroke-width="3" />
            <polygon points="230,44 340,106 230,106" fill="#a7f3d0" stroke="#059669" stroke-width="3" />
            <g class="geo-anim" :style="{ transform: transformed ? 'translate(110px, -62px)' : 'translate(0, 0)' }">
              <polygon points="120,106 230,106 230,168" fill="#fde68a" stroke="#d97706" stroke-width="3" />
            </g>
            <g class="geo-anim" :style="{ transform: transformed ? 'translate(-110px, -62px)' : 'translate(0, 0)' }">
              <polygon points="230,106 340,106 230,168" fill="#bae6fd" stroke="#0284c7" stroke-width="3" />
            </g>
            <line x1="120" y1="106" x2="340" y2="106" stroke="#0284c7" stroke-width="2.2" stroke-dasharray="5 4" />
            <line x1="230" y1="44" x2="230" y2="168" stroke="#ef4444" stroke-width="2.2" stroke-dasharray="5 4" />
            <text x="230" y="30" text-anchor="middle" fill="#0369a1" font-size="15" font-weight="900">
              {{ transformed ? `长方形长 = ${geoDims.kiteD1} cm` : `横对角线 ${geoDims.kiteD1} cm` }}
            </text>
            <text
              x="352"
              :y="transformed ? 80 : 112"
              fill="#dc2626"
              font-size="14"
              font-weight="900"
            >
              {{ transformed ? `宽 = 竖的一半` : `竖 ${geoDims.kiteD2} cm` }}
            </text>
            <text x="230" y="202" text-anchor="middle" fill="#1e293b" font-size="15" font-weight="900">
              {{
                transformed
                  ? `拼成长方形啦！原来竖对角线 ${geoDims.kiteD2} cm 被对折成了新长方形的宽`
                  : `对角线 ${geoDims.kiteD1} cm 与 ${geoDims.kiteD2} cm`
              }}
            </text>
          </svg>

          <!-- 9. 六年级：圆柱侧面展开成长方形 -->
          <svg
            v-else-if="level.scene === 'cylinder-unfold'"
            class="geo-svg"
            viewBox="0 0 460 220"
            role="img"
            aria-label="圆柱侧面沿高剪开展开成长方形"
          >
            <g
              class="geo-anim"
              :style="{
                opacity: transformed ? 1 : 0,
                transform: transformed ? 'scaleX(1)' : 'scaleX(0.48)',
                transformOrigin: '230px 106px'
              }"
            >
              <rect
                x="105"
                y="50"
                width="250"
                height="112"
                rx="6"
                fill="#bae6fd"
                stroke="#0284c7"
                stroke-width="3.2"
              />
              <text x="230" y="112" text-anchor="middle" fill="#0c4a6e" font-size="16" font-weight="900">
                展开的侧面长方形
              </text>
            </g>

            <g
              class="geo-anim"
              :style="{
                opacity: transformed ? 0 : 1,
                transform: transformed ? 'scaleX(1.15)' : 'scaleX(1)',
                transformOrigin: '230px 106px'
              }"
            >
              <path
                d="M 170 50 L 170 162 A 60 16 0 0 0 290 162 L 290 50 Z"
                fill="#a5f3fc"
                stroke="#0284c7"
                stroke-width="3"
              />
              <path
                d="M 170 162 A 60 16 0 0 1 290 162"
                fill="none"
                stroke="#0284c7"
                stroke-width="2"
                stroke-dasharray="5 4"
              />
              <ellipse cx="230" cy="50" rx="60" ry="16" fill="#e0f2fe" stroke="#0284c7" stroke-width="3" />
              <line x1="230" y1="66" x2="230" y2="178" stroke="#ef4444" stroke-width="2.8" stroke-dasharray="6 4" />
            </g>

            <text v-if="transformed" x="230" y="34" text-anchor="middle" fill="#0369a1" font-size="15" font-weight="900">
              长 = 底面周长 {{ geoDims.cylCircumference }} cm
            </text>
            <text
              :x="transformed ? 368 : 306"
              y="112"
              fill="#dc2626"
              font-size="15"
              font-weight="900"
            >
              高 {{ geoDims.cylHeight }} cm
            </text>
            <text x="230" y="202" text-anchor="middle" fill="#1e293b" font-size="15" font-weight="900">
              {{
                transformed
                  ? `展开变长方形：长 ${geoDims.cylCircumference} cm · 宽 ${geoDims.cylHeight} cm`
                  : `圆柱底面周长 ${geoDims.cylCircumference} cm · 沿着红线剪开`
              }}
            </text>
          </svg>

          <!-- 10. 六年级：外方内圆 -->
          <svg
            v-else
            class="geo-svg"
            viewBox="0 0 460 220"
            role="img"
            aria-label="外方内圆求四角面积"
          >
            <rect
              x="155"
              y="28"
              width="150"
              height="150"
              rx="6"
              :fill="transformed ? '#fbbf24' : '#e2e8f0'"
              stroke="#b45309"
              stroke-width="3"
            />
            <circle cx="230" cy="103" r="75" fill="#86efac" stroke="#059669" stroke-width="3" />
            <text x="230" y="108" text-anchor="middle" fill="#065f46" font-size="16" font-weight="900">
              圆 {{ geoDims.ringCircleArea }}
            </text>
            <text x="230" y="204" text-anchor="middle" fill="#1e293b" font-size="15" font-weight="900">
              {{
                transformed
                  ? `黄色四角 = 边长 ${geoDims.ringSide} 米的大正方形挖去中间大圆`
                  : `大正方形边长 ${geoDims.ringSide} 米`
              }}
            </text>
          </svg>
        </div>

        <div style="display: flex; justify-content: center;">
          <button type="button" class="btn btn-sky" @click="handleToggleTransform">
            {{ transformed ? '↺ 再看一遍原图' : (level.transformButtonLabel ?? '🪄 魔法割补变身') }}
          </button>
        </div>

        <MathNumericKeypad
          v-if="isNumericDissect"
          :model-value="numericInput"
          :label="level.question ?? '请输入你算出的答案'"
          :unit="dissectAnswerUnit"
          :disabled="isSolved"
          :invalid="numericInvalid"
          :input-id="`geo-input-${level.id}`"
          submit-label="提交答案"
          @update:model-value="handleNumericUpdate"
          @submit="handleNumericSubmit"
        />

        <div v-else class="palette-bar" style="justify-content: center;">
          <strong style="width: 100%; text-align: center; font-size: 1rem;">{{ level.question }}</strong>
          <button
            v-for="choice in level.answerChoices"
            :key="String(choice.value)"
            type="button"
            class="weight-btn"
            :style="
              chosenAnswer === choice.value && choice.value === level.correctAnswer
                ? 'background:#ecfdf5; border-color:#10b981; color:#065f46;'
                : ''
            "
            @click="handleSelectAnswer(choice.value)"
          >
            {{ choice.label }}
          </button>
        </div>
      </div>
    </template>

    <WorkshopHintDrawer :level-id="level.id" :hints="levelHints" :solved="isSolved" />

    <!-- 温和反馈与通关横幅 -->
    <div class="feedback-banner" :class="{ success: isSolved }">
      <div class="feedback-live" role="status" aria-live="polite" aria-atomic="true">
        <span v-if="isSolved" :key="level.id" class="star-stamp" aria-hidden="true">★</span>
        <span>{{ isSolved ? '🎉 ' : '💡 ' }}{{ bannerText }}</span>
      </div>
      <div v-if="isSolved" style="display: flex; gap: 10px; flex-wrap: wrap;">
        <button type="button" class="btn btn-berry" @click="emit('openTeacherMode')">
          👩‍🏫 我来出题考家长
        </button>
        <button type="button" class="btn btn-primary" @click="emit('nextLevel')">
          {{ levelIndex + 1 < totalInGrade ? '下一关 →' : '回到数学工坊' }}
        </button>
      </div>
    </div>

    <ParentHintCard :guide="level.parentGuide" :solved="isSolved" />
  </section>
</template>
