<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import '../styles/math-v12.css';
import MathNumericKeypad from './MathNumericKeypad.vue';
import {
  EQUATION_BALANCE_LEVELS,
  EQUATION_CATEGORIES,
  verifyEquationSubstitution,
  type BalanceTrayItem,
  type EquationBalanceLevel,
  type EquationCategory,
  type EquationStep1Option,
  type EquationSubstitutionCheck
} from '../data/equationBalanceLevels';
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

type CategoryFilter = 'all' | EquationCategory;

const selectedCategory = ref<CategoryFilter>('all');
const activeLevelId = ref<string | null>(null);
const localCompletedSet = ref<Set<string>>(new Set());

// 单关交互态
const selectedOptionId = ref<string | null>(null);
const step1Verified = ref<boolean>(false);
const step1Feedback = ref<string>('');
const step1WrongTilt = ref<'none' | 'left-heavy' | 'right-heavy'>('none');

const answerInput = ref<string>('');
const substCheck = ref<EquationSubstitutionCheck | null>(null);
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
  EQUATION_BALANCE_LEVELS.filter((lvl) => completedIdSet.value.has(lvl.id)).length
);

const filteredLevels = computed<EquationBalanceLevel[]>(() => {
  if (selectedCategory.value === 'all') {
    return [...EQUATION_BALANCE_LEVELS];
  }
  return EQUATION_BALANCE_LEVELS.filter((lvl) => lvl.category === selectedCategory.value);
});

const activeLevel = computed<EquationBalanceLevel | null>(() => {
  if (!activeLevelId.value) return null;
  return EQUATION_BALANCE_LEVELS.find((lvl) => lvl.id === activeLevelId.value) ?? null;
});

const nextLevel = computed<EquationBalanceLevel | null>(() => {
  if (!activeLevel.value) return null;
  const list = filteredLevels.value.length > 0 ? filteredLevels.value : [...EQUATION_BALANCE_LEVELS];
  const idx = list.findIndex((lvl) => lvl.id === activeLevel.value?.id);
  if (idx >= 0 && idx + 1 < list.length) {
    return list[idx + 1] ?? null;
  }
  const allIdx = EQUATION_BALANCE_LEVELS.findIndex((lvl) => lvl.id === activeLevel.value?.id);
  if (allIdx >= 0 && allIdx + 1 < EQUATION_BALANCE_LEVELS.length) {
    return EQUATION_BALANCE_LEVELS[allIdx + 1] ?? null;
  }
  return null;
});

function categoryCount(cat: CategoryFilter): number {
  if (cat === 'all') return EQUATION_BALANCE_LEVELS.length;
  return EQUATION_BALANCE_LEVELS.filter((lvl) => lvl.category === cat).length;
}

function categoryBadgeClass(cat: EquationCategory): string {
  switch (cat) {
    case 'balance':
      return 'is-mint';
    case 'one-step':
      return 'is-sky';
    case 'two-step':
      return 'is-violet';
    case 'word':
      return 'is-amber';
  }
}

function resetLocalLevelState() {
  selectedOptionId.value = null;
  step1Verified.value = false;
  step1Feedback.value = '';
  step1WrongTilt.value = 'none';
  answerInput.value = '';
  substCheck.value = null;
  showHint.value = false;
  solved.value = false;
  hasMistakeInLevel.value = false;
  emittedMistakeKeys.value = new Set();
}

function openLevel(lvl: EquationBalanceLevel) {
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

function recordMistakeOnce(lvl: EquationBalanceLevel, stepKey: 'step1' | 'step2', errorTag: string) {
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

function chooseStep1Option(opt: EquationStep1Option) {
  const lvl = activeLevel.value;
  if (!lvl || step1Verified.value) return;
  selectedOptionId.value = opt.id;
  step1Feedback.value = opt.feedback;

  if (opt.isCorrect) {
    step1Verified.value = true;
    step1WrongTilt.value = 'none';
    sfxMagic();
  } else {
    step1WrongTilt.value = opt.id === 'a' ? 'left-heavy' : 'right-heavy';
    sfxNudge();
    recordMistakeOnce(lvl, 'step1', lvl.step1ErrorTag);
  }
}

function handleAnswerUpdate(val: string) {
  answerInput.value = val;
  if (substCheck.value && !substCheck.value.ok) {
    substCheck.value = null;
  }
}

function submitSubstitutionCheck() {
  const lvl = activeLevel.value;
  if (!lvl || !step1Verified.value || solved.value) return;

  const check = verifyEquationSubstitution(lvl, answerInput.value);
  substCheck.value = check;

  if (!check.ok) {
    sfxNudge();
    if (!check.empty && !check.invalid) {
      recordMistakeOnce(lvl, 'step2', lvl.step2ErrorTag);
    }
    return;
  }

  solved.value = true;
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

// ==================== SVG 杠杆天平布局与倾斜角度计算 ====================
interface PositionedTrayBlock {
  key: string;
  kind: BalanceTrayItem['kind'];
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

function layoutTrayItems(items: BalanceTrayItem[], centerX: number, panTopY: number): PositionedTrayBlock[] {
  const expanded: Array<{ kind: BalanceTrayItem['kind']; label: string }> = [];
  for (const item of items) {
    const count = Math.max(1, item.count ?? 1);
    for (let i = 0; i < count; i += 1) {
      expanded.push({ kind: item.kind, label: item.label });
    }
  }

  if (expanded.length === 0) return [];

  // 超过 3 块自动排成上下两层，防止溢出托盘
  const maxPerRow = expanded.length <= 3 ? expanded.length : Math.ceil(expanded.length / 2);
  const rows: Array<Array<{ kind: BalanceTrayItem['kind']; label: string }>> = [];
  for (let i = 0; i < expanded.length; i += maxPerRow) {
    rows.push(expanded.slice(i, i + maxPerRow));
  }

  const placed: PositionedTrayBlock[] = [];
  const gapX = 6;
  const blockH = rows.length > 1 ? 26 : 32;
  const gapY = 4;

  // 第一行贴近托盘底部，第二行叠在上方
  rows.forEach((row, rowIdx) => {
    const widths = row.map((entry) => {
      const charCount = entry.label.length;
      if (entry.kind === 'x-block' && charCount <= 2) return 38;
      return Math.min(118, Math.max(46, charCount * 10 + 18));
    });
    const totalW = widths.reduce((sum, w) => sum + w, 0) + gapX * (row.length - 1);
    const scale = totalW > 146 ? 146 / totalW : 1;
    const scaledWidths = widths.map((w) => Math.floor(w * scale));
    const scaledGap = Math.max(3, Math.floor(gapX * scale));
    const actualTotalW =
      scaledWidths.reduce((sum, w) => sum + w, 0) + scaledGap * (row.length - 1);

    let cursorX = centerX - actualTotalW / 2;
    const rowY = panTopY - (rowIdx + 1) * blockH - rowIdx * gapY - 2;

    row.forEach((entry, colIdx) => {
      const w = scaledWidths[colIdx]!;
      placed.push({
        key: `${rowIdx}-${colIdx}-${entry.label}`,
        kind: entry.kind,
        label: entry.label,
        x: cursorX,
        y: rowY,
        w,
        h: blockH
      });
      cursorX += w + scaledGap;
    });
  });

  return placed;
}

const displayedLeftItems = computed<BalanceTrayItem[]>(() => {
  const lvl = activeLevel.value;
  if (!lvl) return [];
  if (solved.value) {
    return [{ kind: 'x-block', label: `x = ${lvl.solutionText}`, count: 1 }];
  }
  return step1Verified.value ? lvl.afterStep1Left : lvl.initialLeft;
});

const displayedRightItems = computed<BalanceTrayItem[]>(() => {
  const lvl = activeLevel.value;
  if (!lvl) return [];
  if (solved.value) {
    return [{ kind: 'weight', label: lvl.solutionText }];
  }
  return step1Verified.value ? lvl.afterStep1Right : lvl.initialRight;
});

const leftTrayBlocks = computed(() => layoutTrayItems(displayedLeftItems.value, 118, 178));
const rightTrayBlocks = computed(() => layoutTrayItems(displayedRightItems.value, 402, 178));

/** 天平横梁旋转角度（单位 deg）：负值左沉、正值右沉、0 水平平衡 */
const beamAngle = computed<number>(() => {
  if (solved.value) return 0;
  if (substCheck.value && !substCheck.value.ok) {
    if (substCheck.value.tilt === 'left-heavy') return -7;
    if (substCheck.value.tilt === 'right-heavy') return 7;
  }
  if (!step1Verified.value && step1WrongTilt.value !== 'none') {
    return step1WrongTilt.value === 'left-heavy' ? -4.5 : 4.5;
  }
  return 0;
});

const beamStatusLabel = computed<string>(() => {
  if (solved.value) return '★ 代入相等 · 天平完美平衡！';
  if (beamAngle.value < 0) return '左边更重 ↓ 天平向左倾斜';
  if (beamAngle.value > 0) return '右边更重 ↓ 天平向右倾斜';
  if (step1Verified.value && activeLevel.value) {
    return activeLevel.value.step1OperationBadge;
  }
  return '天平当前水平平衡（左盘 = 右盘）';
});

const ribbonEquationText = computed<string>(() => {
  const lvl = activeLevel.value;
  if (!lvl) return '';
  if (solved.value) {
    return `${lvl.equationText}  ⇒  x = ${lvl.solutionText}${lvl.unit ? ` ${lvl.unit}` : ''}`;
  }
  if (step1Verified.value) {
    return lvl.afterStep1Equation;
  }
  if (lvl.hideEquationBeforeStep1) {
    return '？ = ？ （先观察天平或题干建立方程）';
  }
  return lvl.equationText;
});

const substCompareSign = computed<string>(() => {
  const check = substCheck.value;
  if (!check || check.lhsValue === null) return '=';
  if (check.ok) return '=';
  return check.lhsValue > check.rhsValue ? '>' : '<';
});

function optionLetter(idx: number): string {
  return ['A', 'B', 'C'][idx] ?? String(idx + 1);
}
</script>

<template>
  <section class="m12-shell" aria-label="简易方程天平建模实验室">
    <!-- ==================== 视图 A：15 关地图 ==================== -->
    <template v-if="!activeLevel">
      <header class="m12-card">
        <div class="m12-topbar">
          <div class="m12-topbar-left">
            <button type="button" class="btn btn-soft m12-btn" @click="sfxTap(); emit('exit')">
              ← 返回
            </button>
            <div class="m12-title-block">
              <p class="m12-kicker">人教版五上第 5 单元 · 方程思想与等式性质</p>
              <h2 class="m12-title">简易方程天平建模实验室</h2>
            </div>
          </div>

          <div class="m12-topbar-stats">
            <span class="m12-pill is-mint">
              已攻克 {{ completedCount }} / {{ EQUATION_BALANCE_LEVELS.length }} 关
            </span>
          </div>
        </div>

        <p class="m12-subtitle">
          {{ activeChildName }}，方程就是一架讲究公平的天平！先选对列式或等式变形操作，再用代入检验亲自验证左右两边相等，就能点亮平衡金星。
        </p>

        <div class="m12-filter-stack">
          <div class="m12-filter-row" role="tablist" aria-label="按方程梯度筛选">
            <button
              type="button"
              role="tab"
              class="m12-filter-btn"
              :class="{ 'is-active': selectedCategory === 'all' }"
              :aria-selected="selectedCategory === 'all'"
              @click="sfxTap(); selectedCategory = 'all'"
            >
              全部关卡
              <span class="m12-filter-count">{{ categoryCount('all') }}</span>
            </button>
            <button
              v-for="cat in EQUATION_CATEGORIES"
              :key="cat.id"
              type="button"
              role="tab"
              class="m12-filter-btn"
              :class="{ 'is-active': selectedCategory === cat.id }"
              :aria-selected="selectedCategory === cat.id"
              @click="sfxTap(); selectedCategory = cat.id"
            >
              {{ cat.shortLabel }}
              <span class="m12-filter-count">{{ categoryCount(cat.id) }}</span>
            </button>
          </div>
        </div>
      </header>

      <div class="m12-level-grid">
        <button
          v-for="(lvl, idx) in filteredLevels"
          :key="lvl.id"
          type="button"
          class="m12-level-card"
          :class="{ 'is-done': completedIdSet.has(lvl.id) }"
          @click="openLevel(lvl)"
        >
          <div class="m12-level-card-top">
            <span class="m12-pill" :class="categoryBadgeClass(lvl.category)">
              {{ lvl.categoryLabel }}
            </span>
            <span v-if="lvl.allowDecimal" class="m12-pill is-sky">含小数</span>
          </div>

          <div>
            <p class="m12-level-card-expr">{{ lvl.cardPreview }}</p>
            <h3 class="m12-level-card-title">{{ idx + 1 }}. {{ lvl.title }}</h3>
            <p class="m12-level-card-desc">{{ lvl.story }}</p>
          </div>

          <div class="m12-level-card-foot">
            <span>★ +{{ lvl.stars }} 颗星</span>
            <span v-if="completedIdSet.has(lvl.id)" class="m12-pill is-mint">已掌握 ✓</span>
            <span v-else>上天平实验 →</span>
          </div>
        </button>
      </div>
    </template>

    <!-- ==================== 视图 B：单关两步天平实验 ==================== -->
    <template v-else>
      <article class="m12-card m12-shell">
        <div class="m12-topbar">
          <div class="m12-topbar-left">
            <button type="button" class="btn btn-soft m12-btn" @click="backToMap">
              ← 返回关卡地图
            </button>
            <div class="m12-title-block">
              <div class="m12-topbar-stats">
                <span class="m12-pill" :class="categoryBadgeClass(activeLevel.category)">
                  {{ activeLevel.categoryLabel }}
                </span>
                <span class="m12-pill is-mint">★ +{{ activeLevel.stars }}</span>
              </div>
              <h2 class="m12-title" style="margin-top: 6px">{{ activeLevel.title }}</h2>
            </div>
          </div>

          <button type="button" class="btn btn-soft m12-btn" @click="resetCurrentLevel">
            ↺ 重置天平
          </button>
        </div>

        <!-- 三步进度条 -->
        <div class="m12-step-indicator" aria-label="方程求解步骤">
          <span
            class="m12-phase-chip"
            :class="{ 'is-current': !step1Verified, 'is-done': step1Verified }"
          >
            {{ step1Verified ? '✓' : '1' }} 第 1 步：列方程 / 等式性质变形
          </span>
          <span
            class="m12-phase-chip"
            :class="{ 'is-current': step1Verified && !solved, 'is-done': solved }"
          >
            {{ solved ? '✓' : '2' }} 第 2 步：求 x 并代入天平检验
          </span>
          <span class="m12-phase-chip" :class="{ 'is-done': solved }">
            {{ solved ? '✓' : '3' }} 解方程复盘
          </span>
        </div>

        <!-- 情境题干 -->
        <div class="m12-story-box">
          {{ activeLevel.story }}
        </div>

        <!-- 动态 SVG 杠杆天平舞台 -->
        <section class="m12-stage-panel" aria-label="动态杠杆天平舞台">
          <div class="m12-balance-stage">
            <div class="m12-equation-ribbon" :class="{ 'is-solved': solved }">
              {{ ribbonEquationText }}
            </div>

            <svg
              class="m12-balance-svg"
              viewBox="0 0 520 264"
              role="img"
              :aria-label="`${activeLevel.title}动态方程天平`"
            >
              <defs>
                <pattern
                  id="m12-balance-grid"
                  width="20"
                  height="20"
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d="M 20 0 L 0 0 0 20"
                    fill="none"
                    stroke="var(--m12-stage-grid)"
                    stroke-width="1"
                  />
                </pattern>
              </defs>

              <!-- 柔和网格底纸 -->
              <rect
                x="4"
                y="4"
                width="512"
                height="256"
                rx="16"
                fill="url(#m12-balance-grid)"
              />

              <!-- 状态标签 -->
              <text x="260" y="28" text-anchor="middle" class="m12-svg-caption">
                {{ beamStatusLabel }}
              </text>

              <!-- 过关金星 -->
              <g v-if="solved" class="m12-balance-star">
                <polygon
                  points="260,36 266,49 280,51 270,60 272,74 260,67 248,74 250,60 240,51 254,49"
                  fill="var(--m12-star-fill)"
                  stroke="var(--m12-star-stroke)"
                  stroke-width="2"
                  stroke-linejoin="round"
                />
              </g>

              <!-- 底座与中立柱 -->
              <rect
                x="252"
                y="108"
                width="16"
                height="118"
                rx="6"
                fill="var(--m12-beam-fill)"
                stroke="var(--m12-beam-stroke)"
                stroke-width="2"
              />
              <path
                d="M 190 238 Q 260 218 330 238 L 336 248 L 184 248 Z"
                fill="var(--m12-beam-fill)"
                stroke="var(--m12-beam-stroke)"
                stroke-width="2"
                stroke-linejoin="round"
              />

              <!-- 旋转横梁与左右托盘组件 -->
              <g
                class="m12-beam-assembly"
                :style="{ transform: `rotate(${beamAngle}deg)` }"
              >
                <!-- 横梁主杆 -->
                <rect
                  x="96"
                  y="102"
                  width="328"
                  height="12"
                  rx="6"
                  fill="var(--m12-beam-fill)"
                  stroke="var(--m12-beam-stroke)"
                  stroke-width="2"
                />
                <!-- 左右挂钩点 -->
                <circle cx="118" cy="108" r="5" fill="var(--m12-pivot-fill)" />
                <circle cx="402" cy="108" r="5" fill="var(--m12-pivot-fill)" />

                <!-- 左托盘（反向旋转保持水平） -->
                <g
                  class="m12-pan-hanger-left"
                  :style="{ transform: `rotate(${-beamAngle}deg)` }"
                >
                  <line
                    x1="118"
                    y1="108"
                    x2="60"
                    y2="178"
                    stroke="var(--m12-rope-stroke)"
                    stroke-width="2"
                  />
                  <line
                    x1="118"
                    y1="108"
                    x2="176"
                    y2="178"
                    stroke="var(--m12-rope-stroke)"
                    stroke-width="2"
                  />

                  <!-- 左托盘积木与砝码 -->
                  <g v-for="blk in leftTrayBlocks" :key="`l-${blk.key}`">
                    <rect
                      :x="blk.x"
                      :y="blk.y"
                      :width="blk.w"
                      :height="blk.h"
                      rx="8"
                      :fill="
                        blk.kind === 'x-block'
                          ? 'var(--m12-xblock-fill)'
                          : blk.kind === 'x-group'
                            ? 'var(--m12-xgroup-fill)'
                            : blk.kind === 'minus-weight'
                              ? 'var(--m12-minus-fill)'
                              : 'var(--m12-weight-fill)'
                      "
                      :stroke="
                        blk.kind === 'x-block'
                          ? 'var(--m12-xblock-stroke)'
                          : blk.kind === 'x-group'
                            ? 'var(--m12-xgroup-stroke)'
                            : blk.kind === 'minus-weight'
                              ? 'var(--m12-minus-stroke)'
                              : 'var(--m12-weight-stroke)'
                      "
                      stroke-width="2"
                      :stroke-dasharray="blk.kind === 'minus-weight' ? '4 3' : undefined"
                    />
                    <text
                      :x="blk.x + blk.w / 2"
                      :y="blk.y + blk.h / 2 + 4.5"
                      text-anchor="middle"
                      class="m12-svg-item-text"
                      :fill="
                        blk.kind === 'x-block'
                          ? 'var(--m12-xblock-ink)'
                          : blk.kind === 'x-group'
                            ? 'var(--m12-xgroup-ink)'
                            : blk.kind === 'minus-weight'
                              ? 'var(--m12-minus-ink)'
                              : 'var(--m12-weight-ink)'
                      "
                    >
                      {{ blk.label }}
                    </text>
                  </g>

                  <!-- 左盘面 -->
                  <path
                    d="M 42 178 L 194 178 Q 186 196 118 196 Q 50 196 42 178 Z"
                    fill="var(--m12-pan-fill)"
                    stroke="var(--m12-pan-stroke)"
                    stroke-width="2.4"
                    stroke-linejoin="round"
                  />
                  <text x="118" y="213" text-anchor="middle" class="m12-svg-caption">左盘</text>
                </g>

                <!-- 右托盘（反向旋转保持水平） -->
                <g
                  class="m12-pan-hanger-right"
                  :style="{ transform: `rotate(${-beamAngle}deg)` }"
                >
                  <line
                    x1="402"
                    y1="108"
                    x2="344"
                    y2="178"
                    stroke="var(--m12-rope-stroke)"
                    stroke-width="2"
                  />
                  <line
                    x1="402"
                    y1="108"
                    x2="460"
                    y2="178"
                    stroke="var(--m12-rope-stroke)"
                    stroke-width="2"
                  />

                  <!-- 右托盘积木与砝码 -->
                  <g v-for="blk in rightTrayBlocks" :key="`r-${blk.key}`">
                    <rect
                      :x="blk.x"
                      :y="blk.y"
                      :width="blk.w"
                      :height="blk.h"
                      rx="8"
                      :fill="
                        blk.kind === 'x-block'
                          ? 'var(--m12-xblock-fill)'
                          : blk.kind === 'x-group'
                            ? 'var(--m12-xgroup-fill)'
                            : blk.kind === 'minus-weight'
                              ? 'var(--m12-minus-fill)'
                              : 'var(--m12-weight-fill)'
                      "
                      :stroke="
                        blk.kind === 'x-block'
                          ? 'var(--m12-xblock-stroke)'
                          : blk.kind === 'x-group'
                            ? 'var(--m12-xgroup-stroke)'
                            : blk.kind === 'minus-weight'
                              ? 'var(--m12-minus-stroke)'
                              : 'var(--m12-weight-stroke)'
                      "
                      stroke-width="2"
                      :stroke-dasharray="blk.kind === 'minus-weight' ? '4 3' : undefined"
                    />
                    <text
                      :x="blk.x + blk.w / 2"
                      :y="blk.y + blk.h / 2 + 4.5"
                      text-anchor="middle"
                      class="m12-svg-item-text"
                      :fill="
                        blk.kind === 'x-block'
                          ? 'var(--m12-xblock-ink)'
                          : blk.kind === 'x-group'
                            ? 'var(--m12-xgroup-ink)'
                            : blk.kind === 'minus-weight'
                              ? 'var(--m12-minus-ink)'
                              : 'var(--m12-weight-ink)'
                      "
                    >
                      {{ blk.label }}
                    </text>
                  </g>

                  <!-- 右盘面 -->
                  <path
                    d="M 326 178 L 478 178 Q 470 196 402 196 Q 334 196 326 178 Z"
                    fill="var(--m12-pan-fill)"
                    stroke="var(--m12-pan-stroke)"
                    stroke-width="2.4"
                    stroke-linejoin="round"
                  />
                  <text x="402" y="213" text-anchor="middle" class="m12-svg-caption">右盘</text>
                </g>
              </g>

              <!-- 中央支点轴心 -->
              <circle
                cx="260"
                cy="108"
                r="11"
                fill="var(--m12-pivot-fill)"
                stroke="var(--m12-pivot-stroke)"
                stroke-width="2.5"
              />
              <circle cx="260" cy="108" r="4" fill="#ffffff" />
            </svg>
          </div>

          <!-- ==================== Step 1：3 选 1 列方程 / 等式性质操作 ==================== -->
          <div>
            <p class="m12-stage-heading">{{ activeLevel.step1Prompt }}</p>
          </div>

          <div class="m12-option-grid" role="radiogroup" aria-label="选择方程或等式变形操作">
            <button
              v-for="(opt, oIdx) in activeLevel.step1Options"
              :key="opt.id"
              type="button"
              role="radio"
              class="m12-option-btn"
              :class="{
                'is-correct': step1Verified && opt.isCorrect,
                'is-wrong': !step1Verified && selectedOptionId === opt.id && !opt.isCorrect,
                'is-selected': !step1Verified && selectedOptionId === opt.id && opt.isCorrect
              }"
              :aria-checked="selectedOptionId === opt.id"
              :disabled="step1Verified"
              @click="chooseStep1Option(opt)"
            >
              <span class="m12-option-tag">{{ optionLetter(oIdx) }}</span>
              <span>{{ opt.label }}</span>
            </button>
          </div>

          <div
            v-if="step1Feedback"
            class="m12-banner"
            :class="step1Verified ? 'is-good' : 'is-warn'"
            role="status"
            aria-live="polite"
          >
            {{ step1Feedback }}
          </div>
        </section>

        <!-- ==================== Step 2：内置 MathNumericKeypad 求 x + 代入检验 ==================== -->
        <section v-if="step1Verified" class="m12-shell" aria-label="第 2 步解出 x 并代入检验">
          <!-- 代入检验可视化面板 -->
          <div
            v-if="substCheck && !substCheck.empty && !substCheck.invalid"
            class="m12-subst-card"
            :class="substCheck.ok ? 'is-ok' : 'is-mismatch'"
            role="status"
            aria-live="polite"
          >
            <strong style="font-size: 0.94rem">
              🔍 代入原方程 {{ activeLevel.equationText }} 检验（x = {{ substCheck.userValue }}）：
            </strong>
            <div class="m12-subst-grid">
              <div class="m12-subst-side">
                <small>方程左边</small>
                <strong>{{ substCheck.lhsExpressionText }}</strong>
              </div>
              <span class="m12-subst-sign" :class="{ 'is-diff': !substCheck.ok }">
                {{ substCompareSign }}
              </span>
              <div class="m12-subst-side">
                <small>方程右边</small>
                <strong>{{ substCheck.rhsExpressionText }}</strong>
              </div>
            </div>
          </div>

          <MathNumericKeypad
            :model-value="answerInput"
            label="第 2 步：求出未知数 x ="
            :unit="activeLevel.unit ?? ''"
            placeholder="点下方数字输入 x"
            :disabled="solved"
            :invalid="Boolean(substCheck && !substCheck.ok)"
            :allow-decimal="activeLevel.allowDecimal"
            submit-label="代入天平检验"
            :input-id="`eq-keypad-${activeLevel.id}`"
            @update:model-value="handleAnswerUpdate"
            @submit="submitSubstitutionCheck"
          />

          <div v-if="!solved" class="m12-action-row">
            <button
              type="button"
              class="btn btn-soft m12-btn"
              @click="sfxTap(); showHint = !showHint"
            >
              {{ showHint ? '收起思路提示' : '💡 思路锦囊（不剧透）' }}
            </button>
          </div>

          <div v-if="showHint && !solved" class="m12-banner is-hint" role="note">
            <strong>💡 思路锦囊：</strong>{{ activeLevel.hint }}
          </div>

          <div
            v-if="substCheck && !substCheck.ok"
            class="m12-banner is-warn"
            role="status"
            aria-live="polite"
          >
            {{ substCheck.feedback }}
          </div>
        </section>

        <!-- ==================== Step 3：过关拆解复盘 ==================== -->
        <section
          v-if="solved"
          class="m12-summary-card"
          role="status"
          aria-live="polite"
        >
          <div class="m12-topbar">
            <strong style="font-size: 1.1rem">
              🎉 天平完美平衡！x = {{ activeLevel.solutionText }}
              {{ activeLevel.unit ?? '' }}
            </strong>
            <div class="m12-topbar-stats">
              <span v-if="!hasMistakeInLevel" class="m12-pill is-sky">一次通关 ✨</span>
              <span class="m12-pill is-amber">★ +{{ activeLevel.stars }} 颗星</span>
            </div>
          </div>

          <ul class="m12-breakdown-list">
            <li v-for="(stepText, sIdx) in activeLevel.breakdownSteps" :key="sIdx">
              <strong>步骤 {{ sIdx + 1 }}：</strong>{{ stepText }}
            </li>
          </ul>

          <div class="m12-action-row">
            <button
              v-if="nextLevel"
              type="button"
              class="btn btn-primary m12-btn"
              @click="openLevel(nextLevel)"
            >
              挑战下一关：{{ nextLevel.title }} →
            </button>
            <button type="button" class="btn btn-soft m12-btn" @click="backToMap">
              返回关卡地图
            </button>
          </div>
        </section>
      </article>
    </template>
  </section>
</template>
