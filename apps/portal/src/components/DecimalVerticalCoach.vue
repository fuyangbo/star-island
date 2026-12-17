<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import '../styles/math-v11.css';
import {
  DECIMAL_CATEGORIES,
  DECIMAL_VERTICAL_LEVELS,
  buildVerticalGridColumns,
  evaluateDecimalAnswer,
  evaluateDecimalStep1,
  type DecimalAlignRule,
  type DecimalAnswerEvaluation,
  type DecimalCategory,
  type DecimalStep1Evaluation,
  type DecimalVerticalLevel
} from '../data/decimalVerticalLevels';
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

type CategoryFilter = 'all' | DecimalCategory;

const selectedCategory = ref<CategoryFilter>('all');
const activeLevelId = ref<string | null>(null);

// 单关运行态
const selectedAlign = ref<DecimalAlignRule | null>(null);
const zeroPadded = ref<boolean>(false);
const selectedMulPlaces = ref<number | null>(null);
const step1Verified = ref<boolean>(false);
const step1Eval = ref<DecimalStep1Evaluation | null>(null);

const showDraftMarks = ref<boolean>(false);
const answerInput = ref<string>('');
const answerEval = ref<DecimalAnswerEvaluation | null>(null);
const showHint = ref<boolean>(false);
const solved = ref<boolean>(false);
const localCompletedSet = ref<Set<string>>(new Set());

const answerSlotRef = ref<HTMLButtonElement | null>(null);
const keypadDigits = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '0', '.'] as const;
const mulPlaceOptions = [1, 2, 3] as const;

watch(
  () => [props.completedIds, props.childName] as const,
  ([, newChildName], [, oldChildName]) => {
    localCompletedSet.value = new Set();
    if (oldChildName !== undefined && newChildName !== oldChildName) {
      // 切换孩子时重置当前关卡与作答状态
      activeLevelId.value = null;
      selectedCategory.value = 'all';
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
  DECIMAL_VERTICAL_LEVELS.filter((lvl) => completedIdSet.value.has(lvl.id)).length
);

const filteredLevels = computed<DecimalVerticalLevel[]>(() => {
  if (selectedCategory.value === 'all') {
    return [...DECIMAL_VERTICAL_LEVELS];
  }
  return DECIMAL_VERTICAL_LEVELS.filter((lvl) => lvl.category === selectedCategory.value);
});

const activeLevel = computed<DecimalVerticalLevel | null>(() => {
  if (!activeLevelId.value) return null;
  return DECIMAL_VERTICAL_LEVELS.find((lvl) => lvl.id === activeLevelId.value) ?? null;
});

const nextLevel = computed<DecimalVerticalLevel | null>(() => {
  if (!activeLevel.value) return null;
  const list = filteredLevels.value.length > 0 ? filteredLevels.value : [...DECIMAL_VERTICAL_LEVELS];
  const idx = list.findIndex((lvl) => lvl.id === activeLevel.value?.id);
  if (idx >= 0 && idx + 1 < list.length) {
    return list[idx + 1] ?? null;
  }
  const allIdx = DECIMAL_VERTICAL_LEVELS.findIndex((lvl) => lvl.id === activeLevel.value?.id);
  if (allIdx >= 0 && allIdx + 1 < DECIMAL_VERTICAL_LEVELS.length) {
    return DECIMAL_VERTICAL_LEVELS[allIdx + 1] ?? null;
  }
  return null;
});

/** 方格纸当前渲染列（根据学生所选对位规则实时重排，未选时对加减法展示待对位初态） */
const effectiveAlignForDisplay = computed<DecimalAlignRule>(() => {
  const lvl = activeLevel.value;
  if (!lvl) return 'decimal-dot';
  if (selectedAlign.value) return selectedAlign.value;
  // 初始未选择时：加减法若位数不同，默认展示错位状态，让孩子一键体会「小数点对齐」滑到正确列的爽感
  if (lvl.category !== 'mul' && lvl.needsPadZero) {
    return 'right-align';
  }
  return lvl.correctAlignRule;
});

const gridColumns = computed(() => {
  const lvl = activeLevel.value;
  if (!lvl) return [];
  return buildVerticalGridColumns(lvl, {
    alignRule: effectiveAlignForDisplay.value,
    zeroPadded: zeroPadded.value
  });
});

const gridTemplateStyle = computed(() => {
  const colWidths = gridColumns.value.map((c) => (c.kind === 'dot' ? 'auto' : '1fr'));
  return {
    gridTemplateColumns: `auto ${colWidths.join(' ')}`
  };
});

const isPaperMisaligned = computed(() => {
  const lvl = activeLevel.value;
  if (!lvl || !selectedAlign.value) return false;
  return selectedAlign.value !== lvl.correctAlignRule;
});

const answerPreviewChars = computed(() => {
  const raw = solved.value && activeLevel.value ? activeLevel.value.answer : answerInput.value;
  return raw.split('');
});

function categoryCount(cat: CategoryFilter): number {
  if (cat === 'all') return DECIMAL_VERTICAL_LEVELS.length;
  return DECIMAL_VERTICAL_LEVELS.filter((lvl) => lvl.category === cat).length;
}

function resetLocalLevelFields() {
  selectedAlign.value = null;
  zeroPadded.value = false;
  selectedMulPlaces.value = null;
  step1Verified.value = false;
  step1Eval.value = null;
  showDraftMarks.value = false;
  answerInput.value = '';
  answerEval.value = null;
  showHint.value = false;
  solved.value = false;
}

function openLevel(level: DecimalVerticalLevel) {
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

function pickAlignRule(rule: DecimalAlignRule) {
  if (step1Verified.value) return;
  playTapSound();
  selectedAlign.value = rule;
  if (rule !== 'decimal-dot') {
    zeroPadded.value = false;
  }
  if (step1Eval.value && !step1Eval.value.ok) {
    step1Eval.value = null;
  }
}

function triggerPadZero() {
  const lvl = activeLevel.value;
  if (!lvl || step1Verified.value || !lvl.needsPadZero) return;
  if (selectedAlign.value !== 'decimal-dot') {
    selectedAlign.value = 'decimal-dot';
  }
  playMagicSound();
  zeroPadded.value = true;
  if (step1Eval.value && !step1Eval.value.ok) {
    step1Eval.value = null;
  }
}

function pickMulPlaces(places: number) {
  if (step1Verified.value) return;
  playTapSound();
  selectedMulPlaces.value = places;
  if (step1Eval.value && !step1Eval.value.ok) {
    step1Eval.value = null;
  }
}

function verifyStep1() {
  const lvl = activeLevel.value;
  if (!lvl || step1Verified.value) return;
  const result = evaluateDecimalStep1(
    lvl,
    selectedAlign.value,
    zeroPadded.value,
    selectedMulPlaces.value
  );
  step1Eval.value = result;
  if (result.ok) {
    step1Verified.value = true;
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
  const result = evaluateDecimalAnswer(lvl, answerInput.value);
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
  <section class="m11-shell" aria-label="小数竖式对位小教练">
    <!-- ==================== 视图 A：15 关地图目录 ==================== -->
    <template v-if="!activeLevel">
      <header class="m11-card">
        <div class="m11-topbar">
          <div class="m11-topbar-left">
            <button type="button" class="btn btn-soft" @click="emit('back')">
              ← 返回数学工坊
            </button>
            <div class="m11-title-block">
              <p class="m11-kicker">竖式规范与数位直觉 · 四下必考到五上衔接</p>
              <h2 class="m11-title">小数竖式对位小教练</h2>
            </div>
          </div>

          <div class="m11-topbar-stats">
            <span class="m11-pill is-mint">
              已攻克 {{ completedCount }} / {{ DECIMAL_VERTICAL_LEVELS.length }} 关
            </span>
            <span v-if="initialGrade" class="m11-pill is-sky">
              当前年级：{{ initialGrade }} 年级
            </span>
          </div>
        </div>

        <p class="m11-subtitle">
          {{ childName }}，小数竖式最怕小数点串门、减法漏补 0 和乘法数错位！先在方格纸上把数位对齐，再逐列计算并点亮小数点。
        </p>

        <div class="m11-filter-stack">
          <div class="m11-filter-row" role="tablist" aria-label="按小数竖式题型筛选">
            <button
              type="button"
              role="tab"
              class="m11-filter-btn"
              :class="{ 'is-active': selectedCategory === 'all' }"
              :aria-selected="selectedCategory === 'all'"
              @click="
                playTapSound();
                selectedCategory = 'all';
              "
            >
              全部关卡
              <span class="m11-filter-count">{{ categoryCount('all') }}</span>
            </button>
            <button
              v-for="cat in DECIMAL_CATEGORIES"
              :key="cat.id"
              type="button"
              role="tab"
              class="m11-filter-btn"
              :class="{ 'is-active': selectedCategory === cat.id }"
              :aria-selected="selectedCategory === cat.id"
              @click="
                playTapSound();
                selectedCategory = cat.id;
              "
            >
              {{ cat.shortLabel }}
              <span class="m11-filter-count">{{ categoryCount(cat.id) }}</span>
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
              :class="lvl.category === 'mul' ? 'is-violet' : lvl.category === 'sub' ? 'is-amber' : 'is-sky'"
            >
              {{ lvl.categoryLabel }}
            </span>
            <span class="m11-pill">{{ lvl.grade }} 年级</span>
          </div>

          <div>
            <p class="m11-level-card-expr">
              {{ lvl.operandA }} {{ lvl.operator }} {{ lvl.operandB }} = ?
            </p>
            <h3 class="m11-level-card-title">{{ idx + 1 }}. {{ lvl.title }}</h3>
            <p class="m11-level-card-story">{{ lvl.story }}</p>
          </div>

          <div class="m11-level-card-foot">
            <span>★ +{{ lvl.stars }} 颗星</span>
            <span v-if="completedIdSet.has(lvl.id)" class="m11-pill is-mint">已掌握 ✓</span>
            <span v-else>开始排竖式 →</span>
          </div>
        </button>
      </div>
    </template>

    <!-- ==================== 视图 B：单关两步竖式教练 ==================== -->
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
                    activeLevel.category === 'mul'
                      ? 'is-violet'
                      : activeLevel.category === 'sub'
                        ? 'is-amber'
                        : 'is-sky'
                  "
                >
                  {{ activeLevel.categoryLabel }}
                </span>
                <span class="m11-pill">{{ activeLevel.grade }} 年级</span>
                <span class="m11-pill is-mint">★ +{{ activeLevel.stars }}</span>
              </div>
              <h2 class="m11-title" style="margin-top: 6px">
                {{ activeLevel.operandA }} {{ activeLevel.operator }} {{ activeLevel.operandB }} ·
                {{ activeLevel.title }}
              </h2>
            </div>
          </div>

          <button type="button" class="btn btn-soft" @click="resetCurrentLevel">
            ↺ 重新对位
          </button>
        </div>

        <!-- 三步进度条 -->
        <div class="m11-step-indicator" aria-label="竖式解题步骤">
          <span
            class="m11-phase-chip"
            :class="{ 'is-current': !step1Verified, 'is-done': step1Verified }"
          >
            {{ step1Verified ? '✓' : '1' }} 第 1 步：竖式对位 / 补零小诊所
          </span>
          <span
            class="m11-phase-chip"
            :class="{ 'is-current': step1Verified && !solved, 'is-done': solved }"
          >
            {{ solved ? '✓' : '2' }} 第 2 步：逐列算结果 + 点亮小数点
          </span>
          <span class="m11-phase-chip" :class="{ 'is-done': solved }">
            {{ solved ? '✓' : '3' }} 过关拆解复盘
          </span>
        </div>

        <!-- 情境题干 -->
        <div class="m11-story-box">
          {{ activeLevel.story }}
        </div>

        <!-- 方格竖式纸舞台（第 1 步与第 2 步共用，实时联动） -->
        <section class="m11-stage-panel" aria-label="方格竖式草稿纸">
          <div class="m11-stage-head">
            <p class="m11-stage-heading">
              <strong>
                {{ step1Verified ? '✅ 竖式已精准排齐：' : '📋 第 1 步诊所：先选怎么对齐，再观察方格纸' }}
              </strong>
              <span v-if="!step1Verified">
                先看清这道题是加法、减法还是乘法，再选出合适的对齐方式并观察方格纸上的数字站队。
              </span>
            </p>

            <!-- 第 2 步可开关草稿小标记 -->
            <button
              v-if="step1Verified"
              type="button"
              class="btn btn-soft"
              @click="
                playTapSound();
                showDraftMarks = !showDraftMarks;
              "
            >
              {{
                showDraftMarks
                  ? '隐藏草稿辅助标记'
                  : activeLevel.category === 'mul'
                    ? '📝 显示数小数位草稿'
                    : '📝 显示进位/退位小标记'
              }}
            </button>
          </div>

          <!-- 对位规则选择按钮（第 1 步未锁定时可点） -->
          <div
            class="m11-align-choices"
            role="radiogroup"
            aria-label="选择竖式对齐方式"
          >
            <button
              type="button"
              role="radio"
              class="m11-choice-card"
              :class="{
                'is-selected': selectedAlign === 'decimal-dot' && !step1Verified,
                'is-correct':
                  step1Verified && activeLevel.correctAlignRule === 'decimal-dot',
                'is-wrong': Boolean(
                  step1Eval &&
                    !step1Eval.ok &&
                    step1Eval.alignWrong &&
                    selectedAlign === 'decimal-dot'
                )
              }"
              :aria-checked="selectedAlign === 'decimal-dot'"
              :disabled="step1Verified"
              @click="pickAlignRule('decimal-dot')"
            >
              <strong>📍 小数点对齐（相同数位对齐）</strong>
              <small>个位对个位、十分位对十分位，小数点站成一竖排</small>
            </button>

            <button
              type="button"
              role="radio"
              class="m11-choice-card"
              :class="{
                'is-selected': selectedAlign === 'right-align' && !step1Verified,
                'is-correct':
                  step1Verified && activeLevel.correctAlignRule === 'right-align',
                'is-wrong': Boolean(
                  step1Eval &&
                    !step1Eval.ok &&
                    step1Eval.alignWrong &&
                    selectedAlign === 'right-align'
                )
              }"
              :aria-checked="selectedAlign === 'right-align'"
              :disabled="step1Verified"
              @click="pickAlignRule('right-align')"
            >
              <strong>➡️ 末位对齐（先按整数算，再数小数位）</strong>
              <small>最右端数字对齐排齐，算完积再一起数小数位数</small>
            </button>
          </div>

          <!-- 方格竖式纸本体 -->
          <div class="m11-vpaper-wrap">
            <div class="m11-vpaper" :class="{ 'is-misaligned': isPaperMisaligned }">
              <!-- 数位列头 -->
              <div class="m11-vgrid-row" :style="gridTemplateStyle" aria-hidden="true">
                <span class="m11-vop-cell"></span>
                <span
                  v-for="(col, cIdx) in gridColumns"
                  :key="`hdr-${cIdx}`"
                  class="m11-vheader-cell"
                  :class="{
                    'is-dot-col': col.kind === 'dot',
                    'is-frac-col': activeLevel.category === 'mul' && col.isFraction
                  }"
                >
                  {{ col.placeLabel }}
                </span>
              </div>

              <!-- 进位/退位小标记草稿行 -->
              <div
                v-if="step1Verified && showDraftMarks && activeLevel.category !== 'mul'"
                class="m11-vgrid-row m11-vmark-row"
                :style="gridTemplateStyle"
                aria-label="进位退位辅助标记"
              >
                <span class="m11-vop-cell"></span>
                <span
                  v-for="(col, cIdx) in gridColumns"
                  :key="`mk-${cIdx}`"
                  class="m11-vmark-cell"
                  :class="{ 'is-dot-col': col.kind === 'dot' }"
                >
                  <span
                    v-if="col.draftMark"
                    class="m11-vmark-badge"
                    :class="col.draftMark.kind === 'carry' ? 'is-carry' : 'is-borrow'"
                  >
                    {{ col.draftMark.mark }}
                  </span>
                </span>
              </div>

              <!-- 第 1 行数字 -->
              <div class="m11-vgrid-row" :style="gridTemplateStyle">
                <span class="m11-vop-cell" aria-hidden="true"></span>
                <span
                  v-for="(col, cIdx) in gridColumns"
                  :key="`a-${cIdx}`"
                  class="m11-vcell"
                  :class="{
                    'is-dot-col': col.kind === 'dot',
                    'is-lit': col.kind === 'dot' && step1Verified,
                    'is-empty': !col.cellA && !col.isPendingPadA,
                    'is-padded': col.isPaddedA,
                    'is-pending-pad': col.isPendingPadA,
                    'is-frac-highlight':
                      activeLevel.category === 'mul' && col.isFraction && col.cellA
                  }"
                >
                  {{ col.isPendingPadA ? '补?' : col.cellA }}
                </span>
              </div>

              <!-- 第 2 行数字（带平滑位移动画） -->
              <div
                class="m11-vgrid-row"
                :class="{ 'is-row-b-shifted': isPaperMisaligned }"
                :style="gridTemplateStyle"
              >
                <span class="m11-vop-cell" :aria-label="`运算符 ${activeLevel.operator}`">
                  {{ activeLevel.operator }}
                </span>
                <span
                  v-for="(col, cIdx) in gridColumns"
                  :key="`b-${cIdx}`"
                  class="m11-vcell"
                  :class="{
                    'is-dot-col': col.kind === 'dot',
                    'is-lit': col.kind === 'dot' && step1Verified,
                    'is-empty': !col.cellB && !col.isPendingPadB,
                    'is-padded': col.isPaddedB,
                    'is-pending-pad': col.isPendingPadB,
                    'is-frac-highlight':
                      activeLevel.category === 'mul' && col.isFraction && col.cellB
                  }"
                >
                  {{ col.isPendingPadB ? '补?' : col.cellB }}
                </span>
              </div>

              <!-- 竖式横线 -->
              <div class="m11-vbar" aria-hidden="true"></div>

              <!-- 实时结果预览与点亮小数点 -->
              <div
                class="m11-vresult-preview"
                :class="{ 'is-placeholder': answerPreviewChars.length === 0 }"
                aria-live="polite"
              >
                <template v-if="answerPreviewChars.length > 0">
                  <span
                    v-for="(ch, i) in answerPreviewChars"
                    :key="`ans-${i}`"
                    :class="{ 'm11-dot-glow': ch === '.' }"
                  >
                    {{ ch }}
                  </span>
                </template>
                <span v-else>
                  {{ step1Verified ? '在下方点数字，点亮你的竖式答案' : '完成上方对位后解锁作答' }}
                </span>
              </div>
            </div>
          </div>

          <!-- 加减法：一键末尾补 0 按钮 -->
          <div
            v-if="
              !step1Verified &&
              activeLevel.needsPadZero &&
              selectedAlign === 'decimal-dot'
            "
            class="m11-action-row"
          >
            <button
              type="button"
              class="m11-transform-btn"
              :class="{ 'is-active': zeroPadded }"
              :disabled="zeroPadded"
              @click="triggerPadZero"
            >
              {{
                zeroPadded
                  ? `✓ 已补 0 对齐（${activeLevel.alignedA} ${activeLevel.operator} ${activeLevel.alignedB}）`
                  : '✨ 一键末尾补 0 占位'
              }}
            </button>
          </div>

          <!-- 乘法：数一数两个因数一共有几位小数 -->
          <div
            v-if="
              activeLevel.category === 'mul' &&
              selectedAlign === 'right-align'
            "
            class="m11-mul-places-box"
          >
            <p class="m11-stage-heading">
              🔎 小数乘法定位器：<strong>{{ activeLevel.operandA }}</strong> 和
              <strong>{{ activeLevel.operandB }}</strong> 一共有几位小数？
            </p>
            <div class="m11-mul-places-row" role="radiogroup" aria-label="选择因数总小数位数">
              <button
                v-for="n in mulPlaceOptions"
                :key="n"
                type="button"
                role="radio"
                class="m11-place-chip"
                :class="{
                  'is-selected': selectedMulPlaces === n && !step1Verified,
                  'is-correct': step1Verified && activeLevel.mulDecimalPlaces === n
                }"
                :aria-checked="selectedMulPlaces === n"
                :disabled="step1Verified"
                @click="pickMulPlaces(n)"
              >
                共 {{ n }} 位小数
              </button>
            </div>
          </div>

          <!-- 乘法草稿提示横幅（第 2 步开关） -->
          <div
            v-if="step1Verified && showDraftMarks && activeLevel.category === 'mul'"
            class="m11-banner is-info"
            role="note"
          >
            <strong>📝 乘法草稿提示：</strong>
            先按整数算得 <strong>{{ activeLevel.mulIntegerProduct }}</strong>；{{ activeLevel.mulCountTip }}
          </div>

          <!-- 第 1 步反馈与确认按钮 -->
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
              ✓ 确认竖式对位，开始计算
            </button>
          </div>
        </section>

        <!-- ==================== 第 2 步：纯按钮数字槽 + 嵌入式小键盘 ==================== -->
        <section
          v-if="step1Verified"
          class="m11-shell"
          aria-label="第 2 步输入竖式最终结果"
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
              <strong id="dec-answer-label">
                第 2 步：{{ activeLevel.operandA }} {{ activeLevel.operator }}
                {{ activeLevel.operandB }} = ？
              </strong>
              <small>用下方数字小键盘点按输入，小数点别点错位哦（支持等价尾零）</small>
            </div>

            <div class="cur-input-wrap">
              <button
                ref="answerSlotRef"
                type="button"
                class="cur-number-slot"
                role="textbox"
                aria-readonly="true"
                aria-labelledby="dec-answer-label"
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
              <span v-if="activeLevel.unit" class="cur-field-unit">
                {{ activeLevel.unit }}
              </span>
            </div>
          </div>

          <!-- 嵌入式平板友好数字键盘（0 原生 <input>） -->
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
              检查答案 ↵
            </button>
          </div>

          <div v-if="!solved" class="m11-action-row">
            <button type="button" class="btn btn-primary" @click="submitAnswer">
              提交并检查竖式结果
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

        <!-- ==================== 第 3 步：过关竖式拆解复盘 ==================== -->
        <section
          v-if="solved"
          class="m11-summary-card"
          role="status"
          aria-live="polite"
        >
          <div class="m11-topbar">
            <strong style="font-size: 1.12rem">
              🎉 过关成功！{{ activeLevel.operandA }} {{ activeLevel.operator }}
              {{ activeLevel.operandB }} = {{ activeLevel.answer }}
              {{ activeLevel.unit ?? '' }}
            </strong>
            <span class="m11-pill is-amber">★ +{{ activeLevel.stars }} 颗星</span>
          </div>

          <div v-if="answerEval?.simplifiedTip" class="m11-banner is-info">
            ✨ {{ answerEval.simplifiedTip }}
          </div>

          <ul class="m11-breakdown-list">
            <li v-for="(stepText, sIdx) in activeLevel.breakdownSteps" :key="sIdx">
              <strong>步骤 {{ sIdx + 1 }}：</strong>{{ stepText }}
            </li>
          </ul>

          <div class="m11-action-row">
            <button
              v-if="nextLevel"
              type="button"
              class="btn btn-primary"
              @click="openLevel(nextLevel)"
            >
              挑战下一关：{{ nextLevel.operandA }} {{ nextLevel.operator }}
              {{ nextLevel.operandB }} →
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
