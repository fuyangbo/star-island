<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import '../styles/math-v10.css';
import {
  TAPE_CATEGORIES,
  TAPE_DIAGRAM_LEVELS,
  evaluateTapeBuild,
  evaluateTapeSteps,
  type TapeBarConfig,
  type TapeBuildEvaluation,
  type TapeCategory,
  type TapeDiagramLevel,
  type TapeStepEvaluation
} from '../data/tapeDiagramLevels';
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

type CategoryFilter = 'all' | TapeCategory;
type GradeFilter = 'all' | GradeLevel;

const selectedCategory = ref<CategoryFilter>('all');
const selectedGrade = ref<GradeFilter>('all');
const activeLevelId = ref<string | null>(null);

// 关卡运行态
const barUnits = ref<Record<string, number>>({});
const selectedTagId = ref<string>('');
const buildVerified = ref<boolean>(false);
const buildEval = ref<TapeBuildEvaluation | null>(null);

const stepInputs = ref<Record<string, string>>({});
const activeStepId = ref<string>('');
const stepEval = ref<TapeStepEvaluation | null>(null);
const showHint = ref<boolean>(false);
const solved = ref<boolean>(false);
const localCompletedSet = ref<Set<string>>(new Set());

watch(
  () => [props.completedIds, props.childName] as const,
  () => {
    localCompletedSet.value = new Set();
  }
);

const slotElMap = new Map<string, HTMLButtonElement>();
const keypadDigits = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '0', '.'] as const;

const completedIdSet = computed(() => {
  const merged = new Set<string>(props.completedIds ?? []);
  for (const id of localCompletedSet.value) {
    merged.add(id);
  }
  return merged;
});

const completedCount = computed(() =>
  TAPE_DIAGRAM_LEVELS.filter((lvl) => completedIdSet.value.has(lvl.id)).length
);

const filteredLevels = computed<TapeDiagramLevel[]>(() => {
  return TAPE_DIAGRAM_LEVELS.filter((lvl) => {
    if (selectedCategory.value !== 'all' && lvl.category !== selectedCategory.value) {
      return false;
    }
    if (selectedGrade.value !== 'all' && lvl.grade !== selectedGrade.value) {
      return false;
    }
    return true;
  });
});

const activeLevel = computed<TapeDiagramLevel | null>(() => {
  if (!activeLevelId.value) return null;
  return TAPE_DIAGRAM_LEVELS.find((lvl) => lvl.id === activeLevelId.value) ?? null;
});

const nextLevel = computed<TapeDiagramLevel | null>(() => {
  if (!activeLevel.value) return null;
  const list = filteredLevels.value.length > 0 ? filteredLevels.value : [...TAPE_DIAGRAM_LEVELS];
  const idx = list.findIndex((lvl) => lvl.id === activeLevel.value?.id);
  if (idx >= 0 && idx + 1 < list.length) {
    return list[idx + 1] ?? null;
  }
  const allIdx = TAPE_DIAGRAM_LEVELS.findIndex((lvl) => lvl.id === activeLevel.value?.id);
  if (allIdx >= 0 && allIdx + 1 < TAPE_DIAGRAM_LEVELS.length) {
    return TAPE_DIAGRAM_LEVELS[allIdx + 1] ?? null;
  }
  return null;
});

/** 当前画布所有条目的最大展示份数（用于动态按比例伸缩宽度，让线段对比直观） */
const maxDisplayedUnits = computed(() => {
  const lvl = activeLevel.value;
  if (!lvl) return 4;
  let maxVal = 3;
  for (const bar of lvl.bars) {
    const cur = barUnits.value[bar.id] ?? bar.initialUnits;
    const extraReserve = bar.extraLabel ? 1 : 0;
    maxVal = Math.max(maxVal, cur + extraReserve, bar.units + extraReserve);
  }
  return maxVal;
});

function categoryCount(cat: CategoryFilter): number {
  return TAPE_DIAGRAM_LEVELS.filter((lvl) => {
    if (selectedGrade.value !== 'all' && lvl.grade !== selectedGrade.value) return false;
    return cat === 'all' || lvl.category === cat;
  }).length;
}

function gradeBadgeLabel(grade: GradeLevel): string {
  return `${grade} 年级`;
}

function initLevelState(level: TapeDiagramLevel) {
  const units: Record<string, number> = {};
  for (const bar of level.bars) {
    units[bar.id] = bar.initialUnits;
  }
  barUnits.value = units;
  selectedTagId.value = '';
  buildVerified.value = false;
  buildEval.value = null;

  const inputs: Record<string, string> = {};
  for (const step of level.steps) {
    inputs[step.id] = '';
  }
  stepInputs.value = inputs;
  activeStepId.value = level.steps[0].id;
  stepEval.value = null;
  showHint.value = false;
  solved.value = false;
}

function openLevel(level: TapeDiagramLevel) {
  playTapSound();
  activeLevelId.value = level.id;
  initLevelState(level);
}

function backToMap() {
  playTapSound();
  activeLevelId.value = null;
}

function resetCurrentLevel() {
  if (!activeLevel.value) return;
  playTapSound();
  initLevelState(activeLevel.value);
}

function adjustBarUnits(bar: TapeBarConfig, delta: 1 | -1) {
  if (!bar.adjustable || buildVerified.value) return;
  const minVal = bar.minUnits ?? 1;
  const maxVal = bar.maxUnits ?? 8;
  const current = barUnits.value[bar.id] ?? bar.initialUnits;
  const next = Math.max(minVal, Math.min(maxVal, current + delta));
  if (next === current) return;
  playTapSound();
  barUnits.value = {
    ...barUnits.value,
    [bar.id]: next
  };
  if (buildEval.value && !buildEval.value.ok) {
    buildEval.value = null;
  }
}

function pickTag(tagId: string) {
  if (buildVerified.value) return;
  playTapSound();
  selectedTagId.value = tagId;
  if (buildEval.value && !buildEval.value.ok) {
    buildEval.value = null;
  }
}

function verifyBuild() {
  const lvl = activeLevel.value;
  if (!lvl || buildVerified.value) return;
  const result = evaluateTapeBuild(lvl, barUnits.value, selectedTagId.value);
  buildEval.value = result;
  if (result.ok) {
    buildVerified.value = true;
    playMagicSound();
    activeStepId.value = lvl.steps[0].id;
  } else {
    playSoftNudgeSound();
  }
}

function barGroupWidthStyle(bar: TapeBarConfig): { width: string } {
  const cur = barUnits.value[bar.id] ?? bar.initialUnits;
  const denom = Math.max(maxDisplayedUnits.value, 1);
  const ratio = Math.max(16, Math.min(100, Math.round((cur / denom) * 100)));
  return { width: `${ratio}%` };
}

function setSlotEl(stepId: string, el: unknown) {
  if (el instanceof HTMLButtonElement) {
    slotElMap.set(stepId, el);
  } else {
    slotElMap.delete(stepId);
  }
}

function focusStep(stepId: string, moveDomFocus = false) {
  activeStepId.value = stepId;
  if (moveDomFocus && !solved.value) {
    const el = slotElMap.get(stepId);
    el?.focus({ preventScroll: true });
  }
}

function cycleStep(delta: 1 | -1) {
  const lvl = activeLevel.value;
  if (!lvl) return;
  const idx = lvl.steps.findIndex((s) => s.id === activeStepId.value);
  const base = idx >= 0 ? idx : 0;
  const next = lvl.steps[(base + delta + lvl.steps.length) % lvl.steps.length];
  if (next) {
    playTapSound();
    focusStep(next.id, true);
  }
}

function appendChar(ch: string) {
  const lvl = activeLevel.value;
  if (!lvl || !buildVerified.value || solved.value) return;
  const stepId = activeStepId.value || lvl.steps[0].id;
  const current = stepInputs.value[stepId] ?? '';
  if (ch === '.' && current.includes('.')) return;
  if (current.length >= 12) return;
  playTapSound();
  const nextVal = ch === '.' && current === '' ? '0.' : current + ch;
  stepInputs.value = {
    ...stepInputs.value,
    [stepId]: nextVal
  };
  if (stepEval.value && !stepEval.value.ok) {
    stepEval.value = null;
  }
}

function backspaceChar() {
  const lvl = activeLevel.value;
  if (!lvl || !buildVerified.value || solved.value) return;
  const stepId = activeStepId.value || lvl.steps[0].id;
  const current = stepInputs.value[stepId] ?? '';
  if (!current) return;
  playTapSound();
  stepInputs.value = {
    ...stepInputs.value,
    [stepId]: current.slice(0, -1)
  };
  if (stepEval.value && !stepEval.value.ok) {
    stepEval.value = null;
  }
}

function clearActiveStep() {
  const lvl = activeLevel.value;
  if (!lvl || !buildVerified.value || solved.value) return;
  const stepId = activeStepId.value || lvl.steps[0].id;
  if (!stepInputs.value[stepId]) return;
  playTapSound();
  stepInputs.value = {
    ...stepInputs.value,
    [stepId]: ''
  };
  if (stepEval.value && !stepEval.value.ok) {
    stepEval.value = null;
  }
}

function handleSlotPaste(event: ClipboardEvent, stepId: string) {
  if (!buildVerified.value || solved.value) return;
  event.preventDefault();
  const raw = event.clipboardData?.getData('text') ?? '';
  const cleaned = sanitizeCurriculumPaste(raw, 12);
  if (!cleaned) return;
  activeStepId.value = stepId;
  stepInputs.value = {
    ...stepInputs.value,
    [stepId]: cleaned
  };
  if (stepEval.value && !stepEval.value.ok) {
    stepEval.value = null;
  }
}

function submitSteps() {
  const lvl = activeLevel.value;
  if (!lvl || !buildVerified.value || solved.value) return;
  const result = evaluateTapeSteps(lvl, stepInputs.value);
  stepEval.value = result;

  if (!result.ok) {
    playSoftNudgeSound();
    const firstWrong = result.wrongStepIds[0];
    if (firstWrong) {
      focusStep(firstWrong, true);
    }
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

function handleSlotKeydown(event: KeyboardEvent, stepId: string) {
  if (!buildVerified.value || solved.value) return;
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.isComposing || event.keyCode === 229) return;

  activeStepId.value = stepId;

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
    clearActiveStep();
    return;
  }

  if (event.key === 'ArrowDown') {
    event.preventDefault();
    cycleStep(1);
    return;
  }

  if (event.key === 'ArrowUp') {
    event.preventDefault();
    cycleStep(-1);
    return;
  }

  if (event.key === 'Enter') {
    event.preventDefault();
    const lvl = activeLevel.value;
    if (lvl) {
      const idx = lvl.steps.findIndex((s) => s.id === stepId);
      const nextEmpty = lvl.steps.find((s, i) => i > idx && !(stepInputs.value[s.id] ?? '').trim());
      if (nextEmpty) {
        playTapSound();
        focusStep(nextEmpty.id, true);
        return;
      }
    }
    submitSteps();
  }
}

function handleWindowKeydown(event: KeyboardEvent) {
  if (!activeLevel.value || !buildVerified.value || solved.value) return;
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.isComposing || event.keyCode === 229) return;

  if (
    typeof document !== 'undefined' &&
    document.querySelector('dialog[open], [aria-modal="true"], .star-eye-break-backdrop, .star-focus-popover')
  ) {
    return;
  }

  const target = event.target as HTMLElement | null;
  if (target) {
    if (
      target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.tagName === 'SELECT' ||
      target.isContentEditable
    ) {
      return;
    }
    // 槽位自身已有 @keydown，避免重复触发
    if (target.classList.contains('cur-number-slot')) {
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
    clearActiveStep();
    return;
  }

  if (event.key === 'Enter') {
    event.preventDefault();
    const lvl = activeLevel.value;
    if (lvl) {
      const idx = lvl.steps.findIndex((s) => s.id === activeStepId.value);
      const nextEmpty = lvl.steps.find((s, i) => i > idx && !(stepInputs.value[s.id] ?? '').trim());
      if (nextEmpty) {
        playTapSound();
        focusStep(nextEmpty.id, true);
        return;
      }
    }
    submitSteps();
  }
}

watch(
  () => props.initialGrade,
  () => {
    // 保持默认「全部年级」视角以便浏览 6 大模型全部 18 题，用户可随时点击切换年级
  }
);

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
  <section class="m10-shell" aria-label="数学应用题可视化线段图工坊">
    <!-- ==================== 视图 A：关卡地图目录 ==================== -->
    <template v-if="!activeLevel">
      <header class="m10-card">
        <div class="m10-topbar">
          <div class="m10-topbar-left">
            <button type="button" class="btn btn-soft" @click="emit('back')">
              ← 返回数学工坊
            </button>
            <div class="m10-title-block">
              <p class="m10-kicker">画图思维建模 · 四下冲刺到五上衔接</p>
              <h2 class="m10-title">可视化线段图工坊</h2>
            </div>
          </div>

          <div class="m10-topbar-stats">
            <span class="m10-pill is-mint">
              已攻克 {{ completedCount }} / {{ TAPE_DIAGRAM_LEVELS.length }} 关
            </span>
            <span v-if="initialGrade" class="m10-pill is-sky">
              当前推荐：{{ initialGrade }} 年级
            </span>
          </div>
        </div>

        <p class="m10-subtitle">
          {{ childName }}，遇到应用题别急着凑算式！先动手点「+1 份 / -1 份」把线段图搭对，数量关系一眼就能看透。
        </p>

        <div class="m10-filter-stack" style="margin-top: 14px">
          <!-- 模型分类筛选 -->
          <div class="m10-filter-row" role="tablist" aria-label="按应用题模型筛选">
            <button
              type="button"
              role="tab"
              class="m10-filter-btn"
              :class="{ 'is-active': selectedCategory === 'all' }"
              :aria-selected="selectedCategory === 'all'"
              @click="
                playTapSound();
                selectedCategory = 'all';
              "
            >
              全部模型
              <span class="m10-filter-count">{{ categoryCount('all') }}</span>
            </button>
            <button
              v-for="cat in TAPE_CATEGORIES"
              :key="cat.id"
              type="button"
              role="tab"
              class="m10-filter-btn"
              :class="{ 'is-active': selectedCategory === cat.id }"
              :aria-selected="selectedCategory === cat.id"
              @click="
                playTapSound();
                selectedCategory = cat.id;
              "
            >
              {{ cat.shortLabel }}
              <span class="m10-filter-count">{{ categoryCount(cat.id) }}</span>
            </button>
          </div>

          <!-- 年级筛选 -->
          <div class="m10-filter-row" role="group" aria-label="按年级筛选">
            <button
              type="button"
              class="m10-filter-btn"
              :class="{ 'is-active': selectedGrade === 'all' }"
              @click="
                playTapSound();
                selectedGrade = 'all';
              "
            >
              全部年级
            </button>
            <button
              v-for="g in ([4, 5, 6] as GradeLevel[])"
              :key="g"
              type="button"
              class="m10-filter-btn"
              :class="{ 'is-active': selectedGrade === g }"
              @click="
                playTapSound();
                selectedGrade = g;
              "
            >
              {{ g }} 年级
            </button>
          </div>
        </div>
      </header>

      <!-- 关卡卡片网格 -->
      <div class="m10-level-grid">
        <button
          v-for="(lvl, idx) in filteredLevels"
          :key="lvl.id"
          type="button"
          class="m10-level-card"
          :class="{ 'is-done': completedIdSet.has(lvl.id) }"
          @click="openLevel(lvl)"
        >
          <div class="m10-level-card-top">
            <span class="m10-pill is-sky">{{ lvl.categoryLabel }}</span>
            <span class="m10-pill is-amber">{{ gradeBadgeLabel(lvl.grade) }}</span>
          </div>
          <div>
            <h3 class="m10-level-card-title">{{ idx + 1 }}. {{ lvl.title }}</h3>
            <p class="m10-level-card-story">{{ lvl.story }}</p>
          </div>
          <div class="m10-level-card-foot">
            <span>★ +{{ lvl.stars }} 颗星</span>
            <span v-if="completedIdSet.has(lvl.id)" class="m10-pill is-mint">已掌握 ✓</span>
            <span v-else>开始画图 →</span>
          </div>
        </button>
      </div>
    </template>

    <!-- ==================== 视图 B：单关互动搭图 + 列式解题 ==================== -->
    <template v-else>
      <article class="m10-card m10-shell">
        <div class="m10-topbar">
          <div class="m10-topbar-left">
            <button type="button" class="btn btn-soft" @click="backToMap">
              ← 返回关卡地图
            </button>
            <div class="m10-title-block">
              <div class="m10-topbar-stats">
                <span class="m10-pill is-sky">{{ activeLevel.categoryLabel }}</span>
                <span class="m10-pill is-amber">{{ gradeBadgeLabel(activeLevel.grade) }}</span>
                <span class="m10-pill is-mint">★ +{{ activeLevel.stars }}</span>
              </div>
              <h2 class="m10-title" style="margin-top: 6px">{{ activeLevel.title }}</h2>
            </div>
          </div>

          <button type="button" class="btn btn-soft" @click="resetCurrentLevel">
            ↺ 重新画图
          </button>
        </div>

        <!-- 三步进度条 -->
        <div class="m10-step-indicator" aria-label="解题步骤进度">
          <span
            class="m10-phase-chip"
            :class="{ 'is-current': !buildVerified, 'is-done': buildVerified }"
          >
            {{ buildVerified ? '✓' : '1' }} 第 1 步：动手搭线段图
          </span>
          <span
            class="m10-phase-chip"
            :class="{ 'is-current': buildVerified && !solved, 'is-done': solved }"
          >
            {{ solved ? '✓' : '2' }} 第 2 步：看图列式作答
          </span>
          <span class="m10-phase-chip" :class="{ 'is-done': solved }">
            {{ solved ? '✓' : '3' }} 过关图解复盘
          </span>
        </div>

        <!-- 清晰题干 -->
        <div class="m10-story-box">
          {{ activeLevel.story }}
        </div>

        <!-- 动态可视化线段图舞台 -->
        <section class="m10-diagram-stage" aria-label="互动线段图画板">
          <div class="m10-diagram-head">
            <p class="m10-diagram-instruction">
              <strong>{{ buildVerified ? '✅ 线段图已搭好：' : '📐 第 1 步任务：' }}</strong>
              {{ activeLevel.buildGoal.instruction }}
            </p>
          </div>

          <div class="m10-canvas-wrap">
            <div class="m10-bars-col">
              <div
                v-for="bar in activeLevel.bars"
                :key="bar.id"
                class="m10-bar-row"
                :class="{
                  'is-wrong': Boolean(
                    buildEval && !buildEval.ok && buildEval.wrongBarIds.includes(bar.id)
                  )
                }"
              >
                <div class="m10-bar-meta">
                  <span class="m10-bar-name">
                    {{ bar.label }}
                    <span class="m10-bar-units-badge">
                      当前 {{ barUnits[bar.id] ?? bar.initialUnits }} 份
                    </span>
                  </span>

                  <div v-if="bar.adjustable && !buildVerified" class="m10-bar-controls">
                    <button
                      type="button"
                      class="m10-unit-btn is-minus"
                      :disabled="(barUnits[bar.id] ?? bar.initialUnits) <= (bar.minUnits ?? 1)"
                      :aria-label="`${bar.label}减少 1 份`"
                      @click="adjustBarUnits(bar, -1)"
                    >
                      -1 份
                    </button>
                    <button
                      type="button"
                      class="m10-unit-btn"
                      :disabled="(barUnits[bar.id] ?? bar.initialUnits) >= (bar.maxUnits ?? 8)"
                      :aria-label="`${bar.label}增加 1 份`"
                      @click="adjustBarUnits(bar, 1)"
                    >
                      +1 份
                    </button>
                  </div>
                </div>

                <!-- 动态等分线段条 -->
                <div class="m10-bar-track" :aria-label="`${bar.label}线段`">
                  <div class="m10-seg-group" :style="barGroupWidthStyle(bar)">
                    <div
                      v-for="n in barUnits[bar.id] ?? bar.initialUnits"
                      :key="n"
                      class="m10-seg-cell"
                      :class="`is-${bar.color}`"
                    >
                      {{ bar.unitChipLabel ?? '1份' }}
                    </div>
                  </div>

                  <div
                    v-if="bar.extraLabel"
                    class="m10-seg-extra"
                    :class="[
                      bar.extraKind === 'minus' ? 'is-minus' : 'is-plus',
                      {
                        'is-pending': Boolean(bar.extraNeedsTag && !buildVerified)
                      }
                    ]"
                  >
                    {{ bar.extraLabel }}
                  </div>
                </div>
              </div>
            </div>

            <!-- 右侧 SVG 大括号总量/差量标注 -->
            <div class="m10-brace-col" aria-live="polite">
              <svg
                class="m10-brace-svg"
                viewBox="0 0 24 120"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path
                  d="M 2 6 C 14 6, 12 18, 12 36 L 12 48 C 12 56, 16 60, 22 60 C 16 60, 12 64, 12 72 L 12 84 C 12 102, 14 114, 2 114"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.6"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>
              <div
                class="m10-brace-badge"
                :class="{ 'is-verified': buildVerified }"
              >
                {{ buildVerified ? activeLevel.buildGoal.braceLabel : '待标出数量关系' }}
              </div>
            </div>
          </div>

          <!-- 数量关系标注胶囊 -->
          <div class="m10-tag-picker">
            <p class="m10-tag-prompt">{{ activeLevel.buildGoal.tagPrompt }}</p>
            <div class="m10-tag-grid" role="radiogroup" aria-label="选择数量关系标注">
              <button
                v-for="choice in activeLevel.buildGoal.tagChoices"
                :key="choice.id"
                type="button"
                role="radio"
                class="m10-tag-btn"
                :class="{
                  'is-selected': selectedTagId === choice.id && !buildVerified,
                  'is-correct': buildVerified && choice.id === activeLevel.buildGoal.correctTagId,
                  'is-wrong': Boolean(
                    buildEval &&
                      !buildEval.ok &&
                      buildEval.tagWrong &&
                      selectedTagId === choice.id
                  )
                }"
                :aria-checked="selectedTagId === choice.id"
                :disabled="buildVerified"
                @click="pickTag(choice.id)"
              >
                {{ choice.label }}
              </button>
            </div>
          </div>

          <!-- 搭图反馈与检查按钮 -->
          <div
            v-if="buildEval"
            class="m10-banner"
            :class="buildEval.ok ? 'is-good' : 'is-warn'"
            role="status"
            aria-live="polite"
          >
            {{ buildEval.feedback }}
          </div>

          <div v-if="!buildVerified" class="m10-action-row">
            <button type="button" class="btn btn-primary" @click="verifyBuild">
              ✓ 检查线段图，进入列式计算
            </button>
          </div>
        </section>

        <!-- 第 2 步：看图列式作答（0 原生 <input>，全纯按钮数字槽 + 数字小键盘） -->
        <section
          v-if="buildVerified"
          class="m10-shell"
          aria-label="第 2 步看图列式作答"
        >
          <div class="m10-shell">
            <div
              v-for="(step, idx) in activeLevel.steps"
              :key="step.id"
              class="m10-slot-row"
              :class="{
                'is-active': activeStepId === step.id && !solved,
                'is-wrong': Boolean(
                  stepEval && !stepEval.ok && stepEval.wrongStepIds.includes(step.id)
                )
              }"
              @click="focusStep(step.id, true)"
            >
              <div class="m10-slot-prompt">
                <strong :id="`tape-step-label-${step.id}`">
                  第 {{ idx + 1 }} 步：{{ step.prompt }}
                </strong>
                <small v-if="step.formulaHint">参考结构：{{ step.formulaHint }}</small>
              </div>

              <div class="cur-input-wrap">
                <button
                  :id="`tape-slot-${step.id}`"
                  :ref="(el) => setSlotEl(step.id, el)"
                  type="button"
                  class="cur-number-slot"
                  role="textbox"
                  aria-readonly="true"
                  :aria-labelledby="`tape-step-label-${step.id}`"
                  :aria-invalid="
                    stepEval && !stepEval.ok && stepEval.wrongStepIds.includes(step.id)
                      ? 'true'
                      : undefined
                  "
                  :disabled="solved"
                  :class="{
                    'is-active': activeStepId === step.id && !solved,
                    'is-empty': !(stepInputs[step.id] ?? ''),
                    'is-wrong': Boolean(
                      stepEval && !stepEval.ok && stepEval.wrongStepIds.includes(step.id)
                    ),
                    'is-solved': solved
                  }"
                  @focus="focusStep(step.id)"
                  @click.stop="focusStep(step.id, true)"
                  @keydown="handleSlotKeydown($event, step.id)"
                  @paste="handleSlotPaste($event, step.id)"
                >
                  <span v-if="stepInputs[step.id]" class="cur-slot-value">
                    {{ stepInputs[step.id] }}
                  </span>
                  <span v-else class="cur-slot-placeholder">点下方数字输入</span>
                  <span
                    v-if="activeStepId === step.id && !solved"
                    class="cur-slot-caret"
                    aria-hidden="true"
                  ></span>
                </button>
                <span class="cur-field-unit">{{ step.unit }}</span>
              </div>
            </div>
          </div>

          <!-- 平板友好纯按钮数字小键盘（0 原生 <input>） -->
          <div v-if="!solved" class="cur-keypad" role="group" aria-label="数字输入小键盘">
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
              @click="clearActiveStep"
            >
              清空当前空
            </button>
            <button
              type="button"
              class="cur-key is-nav is-half"
              @mousedown.prevent
              @click="cycleStep(1)"
            >
              切换一步 ⇥
            </button>
          </div>

          <div v-if="!solved" class="m10-action-row">
            <button type="button" class="btn btn-primary" @click="submitSteps">
              提交并检查两步答案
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

          <div v-if="showHint && !solved" class="m10-banner is-hint" role="note">
            <strong>💡 思路锦囊：</strong>{{ activeLevel.hint }}
          </div>

          <div
            v-if="stepEval && !stepEval.ok"
            class="m10-banner is-warn"
            role="status"
            aria-live="polite"
          >
            {{ stepEval.feedback }}
          </div>
        </section>

        <!-- 第 3 步：过关图解复盘 -->
        <section
          v-if="solved"
          class="m10-summary-card"
          role="status"
          aria-live="polite"
        >
          <div class="m10-topbar">
            <strong style="font-size: 1.12rem">🎉 过关成功！线段图建模与计算全部命中！</strong>
            <span class="m10-pill is-amber">★ +{{ activeLevel.stars }} 颗星</span>
          </div>
          <p class="m10-summary-formula">
            <strong>图解复盘公式：</strong>{{ activeLevel.solutionSummary }}
          </p>
          <div class="m10-action-row">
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
