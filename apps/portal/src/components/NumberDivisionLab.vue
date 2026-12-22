<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import '../styles/math-v13.css';
import '../styles/math-v14.css';
import MathNumericKeypad from './MathNumericKeypad.vue';
import {
  NUMBER_DIVISION_CATEGORIES,
  NUMBER_DIVISION_LEVELS,
  PLACE_VALUE_COLUMNS,
  classifyZeroRolesInTenPlaces,
  evaluateNumberDivisionAnswer,
  splitNumberToTenPlaces,
  type NumberDivisionAnswerCheck,
  type NumberDivisionCategory,
  type NumberDivisionLevel,
  type NumberDivisionStep1Option,
  type ZeroRole
} from '../data/numberDivisionLevels';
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

type CategoryFilter = 'all' | NumberDivisionCategory;

const selectedCategory = ref<CategoryFilter>('all');
const activeLevelId = ref<string | null>(null);
const localCompletedSet = ref<Set<string>>(new Set());

// 单关交互态
const showAssist = ref<boolean>(false);
const selectedOptionId = ref<string | null>(null);
const step1Verified = ref<boolean>(false);
const step1Feedback = ref<string>('');
const answerInput = ref<string>('');
const answerCheck = ref<NumberDivisionAnswerCheck | null>(null);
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
  NUMBER_DIVISION_LEVELS.filter((lvl) => completedIdSet.value.has(lvl.id)).length
);

const filteredLevels = computed<NumberDivisionLevel[]>(() => {
  if (selectedCategory.value === 'all') {
    return [...NUMBER_DIVISION_LEVELS];
  }
  return NUMBER_DIVISION_LEVELS.filter((lvl) => lvl.category === selectedCategory.value);
});

const activeLevel = computed<NumberDivisionLevel | null>(() => {
  if (!activeLevelId.value) return null;
  return NUMBER_DIVISION_LEVELS.find((lvl) => lvl.id === activeLevelId.value) ?? null;
});

const nextLevel = computed<NumberDivisionLevel | null>(() => {
  if (!activeLevel.value) return null;
  const list =
    filteredLevels.value.length > 0 ? filteredLevels.value : [...NUMBER_DIVISION_LEVELS];
  const idx = list.findIndex((lvl) => lvl.id === activeLevel.value?.id);
  if (idx >= 0 && idx + 1 < list.length) {
    return list[idx + 1] ?? null;
  }
  const allIdx = NUMBER_DIVISION_LEVELS.findIndex((lvl) => lvl.id === activeLevel.value?.id);
  if (allIdx >= 0 && allIdx + 1 < NUMBER_DIVISION_LEVELS.length) {
    return NUMBER_DIVISION_LEVELS[allIdx + 1] ?? null;
  }
  return null;
});

function categoryCount(cat: CategoryFilter): number {
  if (cat === 'all') return NUMBER_DIVISION_LEVELS.length;
  return NUMBER_DIVISION_LEVELS.filter((lvl) => lvl.category === cat).length;
}

function categoryBadgeClass(cat: NumberDivisionCategory): string {
  switch (cat) {
    case 'big-number':
      return 'is-violet';
    case 'trial-division':
      return 'is-sky';
    case 'hectare-area':
      return 'is-mint';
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
}

function openLevel(lvl: NumberDivisionLevel) {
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

function recordMistakeOnce(
  lvl: NumberDivisionLevel,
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

function chooseStep1Option(opt: NumberDivisionStep1Option) {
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

  const check = evaluateNumberDivisionAnswer(lvl, answerInput.value);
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

// ==================== 教具 1：亿级四位分级数位表计算 ====================
interface PlaceCellRender {
  index: number;
  label: string;
  grade: 'yi' | 'wan' | 'ge';
  x: number;
  displayText: string;
  zeroRole: ZeroRole;
  isNamedTarget: boolean;
  isPlaceholderZero: boolean;
  isFocusCol: boolean;
  isMutedTail: boolean;
}

const placeTableCells = computed<PlaceCellRender[]>(() => {
  const lvl = activeLevel.value;
  if (!lvl || lvl.visual.kind !== 'place-value') return [];
  const v = lvl.visual;

  let digits: Array<number | null> = Array<number | null>(10).fill(null);
  let zeroRoles: ZeroRole[] = Array<ZeroRole>(10).fill('none');

  if (v.mode === 'count-read-zeros') {
    digits = splitNumberToTenPlaces(v.value);
    zeroRoles = classifyZeroRolesInTenPlaces(v.value);
  } else if (v.mode === 'rewrite-wan' || v.mode === 'round-wan') {
    digits = splitNumberToTenPlaces(v.rawValue);
  } else if (v.mode === 'write-number') {
    if (solved.value) {
      digits = splitNumberToTenPlaces(lvl.answerValue);
    }
  } else if (v.mode === 'reverse-round-wan') {
    if (solved.value) {
      digits = splitNumberToTenPlaces(lvl.answerValue);
    }
  }

  return PLACE_VALUE_COLUMNS.map((col) => {
    const x = 30 + col.index * 50;
    let displayText = digits[col.index] !== null ? String(digits[col.index]) : '';
    let isNamedTarget = false;
    let isPlaceholderZero = false;
    let isFocusCol = false;
    let isMutedTail = false;

    if (v.mode === 'write-number' && !solved.value) {
      const startCol = 10 - v.totalDigits;
      if (col.index >= startCol) {
        displayText = '?';
        isNamedTarget = v.namedPlaceIndices.includes(col.index);
        isPlaceholderZero = !isNamedTarget;
      }
    } else if (v.mode === 'reverse-round-wan' && !solved.value) {
      if (col.index >= 5) {
        displayText = '?';
        isFocusCol = col.index === 6;
      }
    } else if (v.mode === 'rewrite-wan') {
      isMutedTail = col.index >= 6;
    } else if (v.mode === 'round-wan') {
      isFocusCol = col.index === 6;
      isMutedTail = col.index >= 6;
    }

    return {
      index: col.index,
      label: col.label,
      grade: col.grade,
      x,
      displayText,
      zeroRole: zeroRoles[col.index] ?? 'none',
      isNamedTarget,
      isPlaceholderZero,
      isFocusCol,
      isMutedTail
    };
  });
});

function gradeHeaderFill(grade: 'yi' | 'wan' | 'ge'): string {
  if (grade === 'yi') return 'var(--m14-yi-bg)';
  if (grade === 'wan') return 'var(--m14-wan-bg)';
  return 'var(--m14-ge-bg)';
}

function gradeHeaderInk(grade: 'yi' | 'wan' | 'ge'): string {
  if (grade === 'yi') return 'var(--m14-yi-ink)';
  if (grade === 'wan') return 'var(--m14-wan-ink)';
  return 'var(--m14-ge-ink)';
}

function placeCellFill(cell: PlaceCellRender): string {
  const v = activeLevel.value?.visual;
  if (!v || v.kind !== 'place-value') return 'var(--m13-cell-empty)';
  if (!showAssist.value) return 'var(--m13-cell-empty)';

  if (v.mode === 'count-read-zeros') {
    if (cell.zeroRole === 'grade-mid-spoken') return 'var(--m14-zero-read-bg)';
    if (cell.zeroRole === 'grade-end-silent') return 'var(--m14-zero-mute-bg)';
  } else if (v.mode === 'write-number' && !solved.value) {
    if (cell.isNamedTarget) return 'var(--m14-wan-bg)';
    if (cell.isPlaceholderZero) return 'var(--m14-zero-read-bg)';
  } else if (v.mode === 'rewrite-wan') {
    if (cell.isMutedTail) return 'var(--m14-zero-mute-bg)';
    if (cell.displayText !== '') return 'var(--m14-wan-bg)';
  } else if (v.mode === 'round-wan') {
    if (cell.isFocusCol) return 'var(--m14-zero-read-bg)';
    if (cell.isMutedTail) return 'var(--m14-zero-mute-bg)';
  } else if (v.mode === 'reverse-round-wan' && !solved.value) {
    if (cell.index === 5) return 'var(--m14-wan-bg)';
    if (cell.index === 6) return 'var(--m14-zero-read-bg)';
    if (cell.index >= 7) return 'var(--m14-ge-bg)';
  }
  return 'var(--m13-cell-empty)';
}

function placeCellStroke(cell: PlaceCellRender): string {
  const v = activeLevel.value?.visual;
  if (!v || v.kind !== 'place-value' || !showAssist.value) return 'var(--m13-cell-stroke)';

  if (v.mode === 'count-read-zeros') {
    if (cell.zeroRole === 'grade-mid-spoken') return 'var(--m14-zero-read-bd)';
    if (cell.zeroRole === 'grade-end-silent') return 'var(--m14-zero-mute-bd)';
  } else if (v.mode === 'round-wan' && cell.isFocusCol) {
    return 'var(--m14-zero-read-bd)';
  } else if (v.mode === 'reverse-round-wan' && cell.index === 6) {
    return 'var(--m14-zero-read-bd)';
  }
  return 'var(--m13-cell-stroke)';
}

// ==================== 教具 2：试商竖式台辅助数据 ====================
const trialStageMeta = computed(() => {
  const v = activeLevel.value?.visual;
  if (!v || v.kind !== 'trial-division') return null;

  if (v.mode === 'round-down-adjust') {
    const prod = v.divisor * v.initialQuotient;
    return {
      mode: v.mode,
      trialProduct: prod,
      overflow: prod - v.dividend
    };
  }
  if (v.mode === 'round-up-adjust') {
    const prod = v.divisor * v.initialQuotient;
    return {
      mode: v.mode,
      trialProduct: prod,
      trialRemainder: v.dividend - prod
    };
  }
  if (v.mode === 'true-remainder') {
    const scale = Math.pow(10, v.strippedZeros);
    const shortDividend = v.dividend / scale;
    const shortDivisor = v.divisor / scale;
    return {
      mode: v.mode,
      shortDividend,
      shortDivisor,
      quotient: Math.floor(v.dividend / v.divisor),
      shortRemainder: shortDividend % shortDivisor
    };
  }
  if (v.mode === 'strip-and-chain') {
    const scale = Math.pow(10, v.strippedZeros);
    return {
      mode: v.mode,
      shortDividend: v.dividend / scale,
      shortDivisor: v.divisor / scale
    };
  }
  return { mode: v.mode };
});
</script>

<template>
  <section class="m13-shell m14-shell" aria-label="四上大数与除数试商实验室">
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
                人教版四年级上册高频重难点 · {{ NUMBER_DIVISION_LEVELS.length }} 关互动教具
              </p>
              <h2 class="m13-title">四上大数与除数试商实验室</h2>
            </div>
          </div>

          <div class="m13-topbar-stats">
            <span class="m13-pill is-mint">
              已攻克 {{ completedCount }} / {{ NUMBER_DIVISION_LEVELS.length }} 关
            </span>
          </div>
        </div>

        <p class="m13-subtitle">
          {{ activeChildName }}，用四位分级数位表读透亿级大数、在试商竖式台练成调商高手，再走上公顷与平方千米进率阶梯，把四上硬骨头逐个击破！
        </p>

        <div class="m13-filter-stack">
          <div class="m13-filter-row" role="tablist" aria-label="按四上专项主题筛选">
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
              v-for="cat in NUMBER_DIVISION_CATEGORIES"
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

    <!-- ==================== 视图 B：单关两步硬骨头实验 ==================== -->
    <template v-else>
      <article class="m13-card m13-shell m14-shell">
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

        <!-- 三步进度条 -->
        <div class="m13-step-indicator" aria-label="四上数学探究步骤">
          <span
            class="m13-phase-chip"
            :class="{ 'is-current': !step1Verified, 'is-done': step1Verified }"
          >
            {{ step1Verified ? '✓' : '1' }} 第 1 步：策略辨识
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
        <section class="m13-stage-panel" aria-label="四上数学互动教具画板">
          <div class="m13-visual-box">
            <div class="m13-ribbon" :class="{ 'is-solved': solved }">
              <template v-if="solved">★ 验证通过：{{ activeLevel.verifiedFormula }}</template>
              <template v-else>{{ activeLevel.cardPreview }}</template>
            </div>

            <!-- ==================== 教具 1：亿级四位分级数位表 ==================== -->
            <svg
              v-if="activeLevel.visual.kind === 'place-value'"
              class="m14-svg-wide"
              viewBox="0 0 560 228"
              role="img"
              :aria-label="`${activeLevel.title}亿级四位分级数位表`"
            >
              <!-- 级名顶栏：亿级 / 万级 / 个级 -->
              <rect
                x="30"
                y="14"
                width="100"
                height="28"
                rx="8"
                :fill="showAssist ? 'var(--m14-yi-bg)' : 'var(--m13-cell-empty)'"
                :stroke="showAssist ? 'var(--m14-yi-bd)' : 'var(--m13-cell-stroke)'"
                stroke-width="1.6"
              />
              <text
                x="80"
                y="33"
                text-anchor="middle"
                font-size="13"
                font-weight="900"
                :fill="showAssist ? 'var(--m14-yi-ink)' : 'var(--m13-svg-muted)'"
              >
                亿级
              </text>

              <rect
                x="130"
                y="14"
                width="200"
                height="28"
                rx="8"
                :fill="showAssist ? 'var(--m14-wan-bg)' : 'var(--m13-cell-empty)'"
                :stroke="showAssist ? 'var(--m14-wan-bd)' : 'var(--m13-cell-stroke)'"
                stroke-width="1.6"
              />
              <text
                x="230"
                y="33"
                text-anchor="middle"
                font-size="13"
                font-weight="900"
                :fill="showAssist ? 'var(--m14-wan-ink)' : 'var(--m13-svg-muted)'"
              >
                万级（4 位）
              </text>

              <rect
                x="330"
                y="14"
                width="200"
                height="28"
                rx="8"
                :fill="showAssist ? 'var(--m14-ge-bg)' : 'var(--m13-cell-empty)'"
                :stroke="showAssist ? 'var(--m14-ge-bd)' : 'var(--m13-cell-stroke)'"
                stroke-width="1.6"
              />
              <text
                x="430"
                y="33"
                text-anchor="middle"
                font-size="13"
                font-weight="900"
                :fill="showAssist ? 'var(--m14-ge-ink)' : 'var(--m13-svg-muted)'"
              >
                个级（4 位）
              </text>

              <!-- 10 个数位格 -->
              <g v-for="cell in placeTableCells" :key="`pv-${cell.index}`">
                <!-- 数位名称格 -->
                <rect
                  :x="cell.x"
                  y="46"
                  width="50"
                  height="30"
                  :fill="gradeHeaderFill(cell.grade)"
                  fill-opacity="0.55"
                  stroke="var(--m13-cell-stroke)"
                  stroke-width="1.2"
                />
                <text
                  :x="cell.x + 25"
                  y="66"
                  text-anchor="middle"
                  font-size="12"
                  font-weight="800"
                  :fill="gradeHeaderInk(cell.grade)"
                >
                  {{ cell.label }}
                </text>

                <!-- 数字格 -->
                <rect
                  :x="cell.x"
                  y="76"
                  width="50"
                  height="56"
                  :fill="placeCellFill(cell)"
                  :stroke="placeCellStroke(cell)"
                  :stroke-width="showAssist && (cell.isFocusCol || cell.zeroRole === 'grade-mid-spoken') ? 2.4 : 1.3"
                />
                <text
                  :x="cell.x + 25"
                  y="112"
                  text-anchor="middle"
                  font-size="23"
                  font-weight="900"
                  :fill="
                    showAssist && cell.zeroRole === 'grade-end-silent'
                      ? 'var(--m14-zero-mute-ink)'
                      : 'var(--m13-svg-ink)'
                  "
                >
                  {{ cell.displayText }}
                </text>

                <!-- 级尾不读的 0 斜线提示 -->
                <line
                  v-if="
                    showAssist &&
                    activeLevel.visual.mode === 'count-read-zeros' &&
                    cell.zeroRole === 'grade-end-silent'
                  "
                  :x1="cell.x + 11"
                  y1="120"
                  :x2="cell.x + 39"
                  y2="88"
                  stroke="var(--m14-zero-mute-bd)"
                  stroke-width="2"
                  stroke-linecap="round"
                />

                <!-- 辅助模式下单列微标签（绝不泄露答案数字） -->
                <text
                  v-if="
                    showAssist &&
                    activeLevel.visual.mode === 'count-read-zeros' &&
                    cell.zeroRole === 'grade-mid-spoken'
                  "
                  :x="cell.x + 25"
                  y="148"
                  text-anchor="middle"
                  font-size="10.5"
                  font-weight="800"
                  fill="var(--m14-zero-read-ink)"
                >
                  级中0
                </text>
                <text
                  v-else-if="
                    showAssist &&
                    activeLevel.visual.mode === 'count-read-zeros' &&
                    cell.zeroRole === 'grade-end-silent'
                  "
                  :x="cell.x + 25"
                  y="148"
                  text-anchor="middle"
                  font-size="10.5"
                  font-weight="800"
                  fill="var(--m14-zero-mute-ink)"
                >
                  不读
                </text>

                <text
                  v-else-if="
                    showAssist &&
                    activeLevel.visual.mode === 'write-number' &&
                    !solved &&
                    cell.isNamedTarget
                  "
                  :x="cell.x + 25"
                  y="148"
                  text-anchor="middle"
                  font-size="10.5"
                  font-weight="800"
                  fill="var(--m14-wan-ink)"
                >
                  有数位
                </text>
                <text
                  v-else-if="
                    showAssist &&
                    activeLevel.visual.mode === 'write-number' &&
                    !solved &&
                    cell.isPlaceholderZero
                  "
                  :x="cell.x + 25"
                  y="148"
                  text-anchor="middle"
                  font-size="10.5"
                  font-weight="800"
                  fill="var(--m14-zero-read-ink)"
                >
                  补 0
                </text>

                <text
                  v-else-if="showAssist && activeLevel.visual.mode === 'round-wan' && cell.isFocusCol"
                  :x="cell.x + 25"
                  y="148"
                  text-anchor="middle"
                  font-size="10.5"
                  font-weight="900"
                  fill="var(--m14-zero-read-ink)"
                >
                  只看千位
                </text>
                <text
                  v-else-if="showAssist && activeLevel.visual.mode === 'round-wan' && cell.index === 7"
                  :x="cell.x + 25"
                  y="148"
                  text-anchor="middle"
                  font-size="10"
                  font-weight="800"
                  fill="var(--m14-zero-mute-ink)"
                >
                  不连进
                </text>

                <text
                  v-else-if="
                    showAssist &&
                    activeLevel.visual.mode === 'reverse-round-wan' &&
                    !solved &&
                    cell.index === 5
                  "
                  :x="cell.x + 25"
                  y="148"
                  text-anchor="middle"
                  font-size="10.5"
                  font-weight="800"
                  fill="var(--m14-wan-ink)"
                >
                  四舍留5
                </text>
                <text
                  v-else-if="
                    showAssist &&
                    activeLevel.visual.mode === 'reverse-round-wan' &&
                    !solved &&
                    cell.index === 6
                  "
                  :x="cell.x + 25"
                  y="148"
                  text-anchor="middle"
                  font-size="10.5"
                  font-weight="800"
                  fill="var(--m14-zero-read-ink)"
                >
                  不进位
                </text>
                <text
                  v-else-if="
                    showAssist &&
                    activeLevel.visual.mode === 'reverse-round-wan' &&
                    !solved &&
                    cell.index >= 7
                  "
                  :x="cell.x + 25"
                  y="148"
                  text-anchor="middle"
                  font-size="10.5"
                  font-weight="800"
                  fill="var(--m14-ge-ink)"
                >
                  填最大
                </text>
              </g>

              <!-- 竖直四位分级虚线（亿｜万｜个） -->
              <g v-if="showAssist">
                <line
                  x1="130"
                  y1="8"
                  x2="130"
                  y2="156"
                  stroke="var(--m14-divider)"
                  stroke-width="3"
                  stroke-dasharray="6 4"
                />
                <line
                  x1="330"
                  y1="8"
                  x2="330"
                  y2="156"
                  stroke="var(--m14-divider)"
                  stroke-width="3"
                  stroke-dasharray="6 4"
                />
              </g>

              <!-- 底部规则说明胶囊 -->
              <rect
                x="30"
                y="168"
                width="500"
                height="44"
                rx="14"
                fill="var(--m13-svg-badge-bg)"
                :stroke="showAssist ? 'var(--m14-divider)' : 'var(--m13-cell-stroke)'"
                stroke-width="1.5"
              />
              <text
                x="280"
                y="187"
                text-anchor="middle"
                font-size="12.5"
                font-weight="900"
                fill="var(--m13-svg-ink)"
              >
                <template v-if="activeLevel.visual.mode === 'count-read-zeros'">
                  {{
                    showAssist
                      ? '规则：每级末尾的 0 都不读；级中有一个或连续几个 0，合并只读一个零'
                      : '点击下方按钮，画出四位分级虚线，看看哪些 0 在级尾、哪些 0 在级中！'
                  }}
                </template>
                <template v-else-if="activeLevel.visual.mode === 'write-number'">
                  读作：「{{ activeLevel.visual.spokenText }}」
                </template>
                <template v-else-if="activeLevel.visual.mode === 'rewrite-wan'">
                  {{
                    showAssist
                      ? '改写「万」作单位：只把分级线右侧个级的 4 个 0 换成「万」字，万位 0 保留！'
                      : '提示：数清楚 24800000 末尾有几个 0，改写成“万”要去掉几个 0？'
                  }}
                </template>
                <template v-else-if="activeLevel.visual.mode === 'round-wan'">
                  {{
                    showAssist
                      ? '省略万位后面尾数：只看千位数字 4（< 5 直接舍去），绝不看百位连续进位！'
                      : '7364900 省略万位后面的尾数 ≈ ？万'
                  }}
                </template>
                <template v-else>
                  {{
                    showAssist
                      ? '口诀：最大原数靠「四舍」（千位最大填 4，后三位填最大），最小原数靠「五入」'
                      : '一个整数省略万位后面的尾数约是 5 万，反推这个数「最大」是多少？'
                  }}
                </template>
              </text>
              <text
                x="280"
                y="204"
                text-anchor="middle"
                font-size="11.5"
                font-weight="700"
                fill="var(--m13-svg-muted)"
              >
                <template v-if="activeLevel.visual.mode === 'write-number'">
                  {{
                    showAssist
                      ? '先写万级 4 位，再写个级 4 位，凡是没有读到数字的空位全部补 0 占位！'
                      : '点击下方按钮，查看万级和个级各有哪些空位需要补 0！'
                  }}
                </template>
                <template v-else>
                  每 4 个数位分一级：个级（千百十个）｜ 万级（千万、百万、十万、万）｜ 亿级（十亿、亿）
                </template>
              </text>
            </svg>

            <!-- ==================== 教具 2：可视化试商调商竖式台 ==================== -->
            <svg
              v-else-if="activeLevel.visual.kind === 'trial-division'"
              class="m14-svg-wide"
              viewBox="0 0 540 238"
              role="img"
              :aria-label="`${activeLevel.title}可视化试商调商竖式台`"
            >
              <!-- 场景 A：判断商是几位数 □36 ÷ 45 -->
              <template v-if="activeLevel.visual.mode === 'min-box-digit'">
                <!-- 左侧竖式框架 -->
                <rect
                  x="22"
                  y="20"
                  width="244"
                  height="196"
                  rx="16"
                  fill="var(--m13-svg-badge-bg)"
                  stroke="var(--m13-cell-stroke)"
                  stroke-width="1.4"
                />
                <text x="144" y="44" text-anchor="middle" class="m13-svg-sub">
                  竖式商位检查台
                </text>

                <!-- 商的十位/个位虚线占位 -->
                <rect
                  x="156"
                  y="58"
                  width="32"
                  height="30"
                  rx="6"
                  :fill="showAssist ? 'var(--m14-wan-bg)' : 'var(--m13-cell-empty)'"
                  stroke="var(--m14-wan-bd)"
                  stroke-width="1.6"
                  stroke-dasharray="4 3"
                />
                <text x="172" y="78" text-anchor="middle" font-size="13" font-weight="900" fill="var(--m14-wan-ink)">
                  十位
                </text>
                <rect
                  x="194"
                  y="58"
                  width="32"
                  height="30"
                  rx="6"
                  fill="var(--m13-cell-empty)"
                  stroke="var(--m13-cell-stroke)"
                  stroke-width="1.4"
                  stroke-dasharray="4 3"
                />
                <text x="210" y="78" text-anchor="middle" font-size="13" font-weight="800" fill="var(--m13-svg-muted)">
                  个位
                </text>

                <!-- 竖式长除号 -->
                <path
                  d="M 108 144 Q 124 120 120 96 L 236 96"
                  fill="none"
                  stroke="var(--m14-div-bracket)"
                  stroke-width="3.2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
                <text x="86" y="136" text-anchor="middle" font-size="30" font-weight="900" fill="var(--m13-svg-ink)">
                  {{ activeLevel.visual.divisor }}
                </text>

                <!-- 被除数前两位高亮框 -->
                <rect
                  v-if="showAssist"
                  x="128"
                  y="102"
                  width="64"
                  height="46"
                  rx="10"
                  fill="var(--m14-zero-read-bg)"
                  stroke="var(--m14-zero-read-bd)"
                  stroke-width="2.2"
                />
                <text x="148" y="136" text-anchor="middle" font-size="30" font-weight="900" fill="var(--m14-divider)">
                  {{ solved ? activeLevel.answerText : '□' }}
                </text>
                <text x="177" y="136" text-anchor="middle" font-size="30" font-weight="900" fill="var(--m13-svg-ink)">
                  3
                </text>
                <text x="208" y="136" text-anchor="middle" font-size="30" font-weight="900" fill="var(--m13-svg-ink)">
                  6
                </text>

                <text x="144" y="178" text-anchor="middle" font-size="12.5" font-weight="800" fill="var(--m13-svg-muted)">
                  目标：商是两位数（十位必须够商 1）
                </text>

                <!-- 右侧比较校验台 -->
                <rect
                  x="284"
                  y="20"
                  width="234"
                  height="196"
                  rx="16"
                  fill="var(--m13-svg-badge-bg)"
                  :stroke="showAssist ? 'var(--m14-wan-bd)' : 'var(--m13-cell-stroke)'"
                  stroke-width="1.6"
                />
                <text x="401" y="46" text-anchor="middle" font-size="14" font-weight="900" fill="var(--m13-svg-ink)">
                  前两位与除数比大小
                </text>
                <rect
                  x="306"
                  y="62"
                  width="190"
                  height="44"
                  rx="12"
                  fill="var(--m14-wan-bg)"
                  stroke="var(--m14-wan-bd)"
                  stroke-width="1.5"
                />
                <text x="401" y="89" text-anchor="middle" font-size="16" font-weight="900" fill="var(--m14-wan-ink)">
                  前两位「□3」 ≥ {{ activeLevel.visual.divisor }}
                </text>

                <g v-if="showAssist">
                  <rect
                    x="306"
                    y="118"
                    width="190"
                    height="36"
                    rx="10"
                    fill="var(--m14-div-warn-bg)"
                    stroke="var(--m14-div-warn-bd)"
                    stroke-width="1.4"
                  />
                  <text x="401" y="141" text-anchor="middle" font-size="13" font-weight="800" fill="var(--m14-div-warn-ink)">
                    试填 4：43 ＜ 45（不够除 ✗）
                  </text>
                  <rect
                    x="306"
                    y="164"
                    width="190"
                    height="36"
                    rx="10"
                    fill="var(--m14-div-ok-bg)"
                    stroke="var(--m14-div-ok-bd)"
                    stroke-width="1.4"
                  />
                  <text x="401" y="187" text-anchor="middle" font-size="13" font-weight="800" fill="var(--m14-div-ok-ink)">
                    {{ solved ? '填 5：53 ≥ 45（够商两位数 ✓）' : '再大 1 试试：够大于 45 吗？' }}
                  </text>
                </g>
                <text v-else x="401" y="152" text-anchor="middle" class="m13-svg-sub">
                  点击下方按钮检验「填 4」行不行！
                </text>
              </template>

              <!-- 场景 B / C：四舍偏大调小 & 五入偏小调大 -->
              <template
                v-else-if="
                  activeLevel.visual.mode === 'round-down-adjust' ||
                  activeLevel.visual.mode === 'round-up-adjust'
                "
              >
                <!-- 左侧标准竖式 -->
                <rect
                  x="20"
                  y="16"
                  width="250"
                  height="206"
                  rx="16"
                  fill="var(--m13-svg-badge-bg)"
                  stroke="var(--m13-cell-stroke)"
                  stroke-width="1.4"
                />

                <!-- 圆整气泡 -->
                <g v-if="showAssist">
                  <rect
                    x="36"
                    y="28"
                    width="96"
                    height="34"
                    rx="17"
                    fill="var(--m14-div-bubble-bg)"
                    stroke="var(--m14-div-bubble-bd)"
                    stroke-width="1.8"
                  />
                  <text
                    x="84"
                    y="50"
                    text-anchor="middle"
                    font-size="13"
                    font-weight="900"
                    fill="var(--m14-div-bubble-ink)"
                  >
                    {{ activeLevel.visual.mode === 'round-down-adjust' ? '四舍→' : '五入→' }}
                    {{ activeLevel.visual.roundedDivisor }}
                  </text>
                  <line
                    x1="84"
                    y1="62"
                    x2="84"
                    y2="82"
                    stroke="var(--m14-div-bubble-bd)"
                    stroke-width="2"
                    stroke-dasharray="3 2"
                  />
                </g>

                <!-- 商位（初商与调商对比） -->
                <text
                  x="206"
                  y="74"
                  text-anchor="middle"
                  font-size="24"
                  font-weight="900"
                  :fill="solved ? 'var(--m14-div-ok-ink)' : 'var(--m14-div-warn-ink)'"
                >
                  {{ solved ? activeLevel.answerText : activeLevel.visual.initialQuotient }}
                </text>
                <text
                  x="240"
                  y="70"
                  text-anchor="middle"
                  font-size="11"
                  font-weight="800"
                  :fill="solved ? 'var(--m14-div-ok-ink)' : 'var(--m14-div-warn-ink)'"
                >
                  {{ solved ? '准确商' : '初商' }}
                </text>

                <!-- 长除号 -->
                <path
                  d="M 110 132 Q 124 110 120 86 L 246 86"
                  fill="none"
                  stroke="var(--m14-div-bracket)"
                  stroke-width="3.2"
                  stroke-linecap="round"
                />
                <text x="84" y="122" text-anchor="middle" font-size="28" font-weight="900" fill="var(--m13-svg-ink)">
                  {{ activeLevel.visual.divisor }}
                </text>
                <text x="184" y="122" text-anchor="middle" font-size="28" font-weight="900" fill="var(--m13-svg-ink)">
                  {{ activeLevel.visual.dividend }}
                </text>

                <!-- 试乘积与差值 -->
                <g v-if="showAssist && trialStageMeta && 'trialProduct' in trialStageMeta">
                  <text
                    x="184"
                    y="158"
                    text-anchor="middle"
                    font-size="25"
                    font-weight="900"
                    :fill="solved ? 'var(--m14-div-ok-ink)' : 'var(--m14-div-warn-ink)'"
                  >
                    {{ solved ? activeLevel.visual.dividend : trialStageMeta.trialProduct }}
                  </text>
                  <line
                    x1="132"
                    y1="168"
                    x2="236"
                    y2="168"
                    stroke="var(--m13-svg-ink)"
                    stroke-width="2"
                  />
                  <text
                    x="184"
                    y="198"
                    text-anchor="middle"
                    font-size="20"
                    font-weight="900"
                    :fill="solved ? 'var(--m14-div-ok-ink)' : 'var(--m14-div-warn-ink)'"
                  >
                    <template v-if="solved">余 0 ✓</template>
                    <template v-else-if="activeLevel.visual.mode === 'round-down-adjust'">
                      不够减！（超 {{ trialStageMeta.overflow }}）
                    </template>
                    <template v-else>
                      余 {{ 'trialRemainder' in trialStageMeta ? trialStageMeta.trialRemainder : '' }}
                    </template>
                  </text>
                </g>

                <!-- 右侧试商校验仪表板 -->
                <rect
                  x="286"
                  y="16"
                  width="234"
                  height="206"
                  rx="16"
                  fill="var(--m13-svg-badge-bg)"
                  :stroke="showAssist ? 'var(--m14-div-bubble-bd)' : 'var(--m13-cell-stroke)'"
                  stroke-width="1.6"
                />
                <text x="403" y="44" text-anchor="middle" font-size="14" font-weight="900" fill="var(--m13-svg-ink)">
                  整十数试商与余数检查
                </text>

                <rect
                  x="304"
                  y="58"
                  width="198"
                  height="42"
                  rx="12"
                  fill="var(--m14-wan-bg)"
                  stroke="var(--m14-wan-bd)"
                  stroke-width="1.4"
                />
                <text x="403" y="84" text-anchor="middle" font-size="13.5" font-weight="900" fill="var(--m14-wan-ink)">
                  {{ activeLevel.visual.divisor }} 看作 {{ activeLevel.visual.roundedDivisor }} → 初商 {{ activeLevel.visual.initialQuotient }}
                </text>

                <g v-if="showAssist && trialStageMeta && 'trialProduct' in trialStageMeta">
                  <rect
                    x="304"
                    y="110"
                    width="198"
                    height="44"
                    rx="12"
                    fill="var(--m14-div-warn-bg)"
                    stroke="var(--m14-div-warn-bd)"
                    stroke-width="1.5"
                  />
                  <text x="403" y="137" text-anchor="middle" font-size="13" font-weight="900" fill="var(--m14-div-warn-ink)">
                    <template v-if="activeLevel.visual.mode === 'round-down-adjust'">
                      {{ activeLevel.visual.divisor }} × {{ activeLevel.visual.initialQuotient }} = {{ trialStageMeta.trialProduct }} ＞ {{ activeLevel.visual.dividend }}
                    </template>
                    <template v-else>
                      余数 {{ 'trialRemainder' in trialStageMeta ? trialStageMeta.trialRemainder : '' }} ＝ 除数 {{ activeLevel.visual.divisor }}
                    </template>
                  </text>

                  <rect
                    x="304"
                    y="164"
                    width="198"
                    height="44"
                    rx="12"
                    fill="var(--m14-div-ok-bg)"
                    stroke="var(--m14-div-ok-bd)"
                    stroke-width="1.5"
                  />
                  <text x="403" y="191" text-anchor="middle" font-size="13.5" font-weight="900" fill="var(--m14-div-ok-ink)">
                    {{
                      activeLevel.visual.mode === 'round-down-adjust'
                        ? '初商偏大 → 把商调小 1！'
                        : '初商偏小 → 把商调大 1！'
                    }}
                  </text>
                </g>
                <text v-else x="403" y="150" text-anchor="middle" class="m13-svg-sub">
                  点击下方按钮，看试乘结果与调商方向！
                </text>
              </template>

              <!-- 场景 D：已知余数求最大被除数 □ ÷ 24 = 15 …… △ -->
              <template v-else-if="activeLevel.visual.mode === 'max-dividend'">
                <rect
                  x="22"
                  y="20"
                  width="238"
                  height="198"
                  rx="16"
                  fill="var(--m13-svg-badge-bg)"
                  stroke="var(--m13-cell-stroke)"
                  stroke-width="1.4"
                />
                <text x="178" y="68" text-anchor="middle" font-size="26" font-weight="900" fill="var(--m14-wan-ink)">
                  {{ activeLevel.visual.quotient }}
                </text>
                <text x="220" y="65" text-anchor="middle" font-size="11.5" font-weight="800" fill="var(--m13-svg-muted)">
                  商
                </text>
                <path
                  d="M 104 128 Q 118 106 114 82 L 232 82"
                  fill="none"
                  stroke="var(--m14-div-bracket)"
                  stroke-width="3.2"
                  stroke-linecap="round"
                />
                <text x="76" y="120" text-anchor="middle" font-size="28" font-weight="900" fill="var(--m13-svg-ink)">
                  {{ activeLevel.visual.divisor }}
                </text>
                <text x="176" y="120" text-anchor="middle" font-size="28" font-weight="900" fill="var(--m14-divider)">
                  {{ solved ? activeLevel.answerText : '□' }}
                </text>
                <line x1="126" y1="152" x2="224" y2="152" stroke="var(--m13-svg-ink)" stroke-width="2" />
                <text x="176" y="186" text-anchor="middle" font-size="22" font-weight="900" fill="var(--m14-zero-read-ink)">
                  余 △{{ showAssist ? `（最大 ${activeLevel.visual.divisor - 1}）` : '' }}
                </text>

                <rect
                  x="278"
                  y="20"
                  width="240"
                  height="198"
                  rx="16"
                  fill="var(--m13-svg-badge-bg)"
                  :stroke="showAssist ? 'var(--m14-div-ok-bd)' : 'var(--m13-cell-stroke)'"
                  stroke-width="1.6"
                />
                <text x="398" y="48" text-anchor="middle" font-size="14" font-weight="900" fill="var(--m13-svg-ink)">
                  余数规律与反推公式
                </text>
                <rect
                  x="298"
                  y="66"
                  width="200"
                  height="48"
                  rx="12"
                  fill="var(--m14-zero-read-bg)"
                  stroke="var(--m14-zero-read-bd)"
                  stroke-width="1.5"
                />
                <text x="398" y="95" text-anchor="middle" font-size="14" font-weight="900" fill="var(--m14-zero-read-ink)">
                  余数 △ ＜ 除数 {{ activeLevel.visual.divisor }}
                </text>
                <rect
                  x="298"
                  y="128"
                  width="200"
                  height="68"
                  rx="12"
                  :fill="showAssist ? 'var(--m14-div-ok-bg)' : 'var(--m13-cell-empty)'"
                  :stroke="showAssist ? 'var(--m14-div-ok-bd)' : 'var(--m13-cell-stroke)'"
                  stroke-width="1.5"
                />
                <text x="398" y="156" text-anchor="middle" font-size="13.5" font-weight="900" fill="var(--m14-div-ok-ink)">
                  被除数 = 除数 × 商 + 余数
                </text>
                <text x="398" y="180" text-anchor="middle" font-size="12.5" font-weight="800" fill="var(--m13-svg-muted)">
                  {{
                    showAssist
                      ? `${activeLevel.visual.divisor} × ${activeLevel.visual.quotient} + ${activeLevel.visual.divisor - 1}`
                      : '先确定最大余数，再代公式计算'
                  }}
                </text>
              </template>

              <!-- 场景 E：商不变规律真实余数陷阱 730 ÷ 40 -->
              <template v-else-if="activeLevel.visual.mode === 'true-remainder' && trialStageMeta && 'quotient' in trialStageMeta">
                <rect
                  x="20"
                  y="16"
                  width="256"
                  height="206"
                  rx="16"
                  fill="var(--m13-svg-badge-bg)"
                  stroke="var(--m13-cell-stroke)"
                  stroke-width="1.4"
                />
                <!-- 数位竖直对齐背景条（百 | 十 | 个） -->
                <g v-if="showAssist">
                  <rect x="134" y="24" width="32" height="188" rx="6" fill="var(--m14-wan-bg)" fill-opacity="0.35" />
                  <rect x="168" y="24" width="32" height="188" rx="6" fill="var(--m14-zero-read-bg)" fill-opacity="0.72" />
                  <rect x="202" y="24" width="32" height="188" rx="6" fill="var(--m14-zero-mute-bg)" fill-opacity="0.65" />
                  <text x="150" y="40" text-anchor="middle" font-size="11" font-weight="900" fill="var(--m14-wan-ink)">百</text>
                  <text x="184" y="40" text-anchor="middle" font-size="11" font-weight="900" fill="var(--m14-zero-read-ink)">十</text>
                  <text x="218" y="40" text-anchor="middle" font-size="11" font-weight="900" fill="var(--m14-zero-mute-ink)">个</text>
                </g>

                <!-- 商 18 -->
                <text x="150" y="72" text-anchor="middle" font-size="24" font-weight="900" fill="var(--m14-div-ok-ink)">1</text>
                <text x="184" y="72" text-anchor="middle" font-size="24" font-weight="900" fill="var(--m14-div-ok-ink)">8</text>

                <!-- 除号 -->
                <path
                  d="M 110 124 Q 124 104 120 82 L 244 82"
                  fill="none"
                  stroke="var(--m14-div-bracket)"
                  stroke-width="3.2"
                  stroke-linecap="round"
                />
                <!-- 除数 40 -->
                <text x="64" y="118" text-anchor="middle" font-size="28" font-weight="900" fill="var(--m13-svg-ink)">4</text>
                <text x="90" y="118" text-anchor="middle" font-size="28" font-weight="900" fill="var(--m13-svg-ink)">0</text>
                <!-- 被除数 730 -->
                <text x="150" y="118" text-anchor="middle" font-size="28" font-weight="900" fill="var(--m13-svg-ink)">7</text>
                <text x="184" y="118" text-anchor="middle" font-size="28" font-weight="900" fill="var(--m13-svg-ink)">3</text>
                <text x="218" y="118" text-anchor="middle" font-size="28" font-weight="900" fill="var(--m13-svg-ink)">0</text>

                <!-- 划掉末尾 0 的红斜线 -->
                <line x1="80" y1="122" x2="100" y2="94" stroke="var(--m14-div-strike)" stroke-width="2.8" stroke-linecap="round" />
                <line x1="208" y1="122" x2="228" y2="94" stroke="var(--m14-div-strike)" stroke-width="2.8" stroke-linecap="round" />

                <!-- 简算竖式余数 1（落在十位列！） -->
                <text x="150" y="150" text-anchor="middle" font-size="22" font-weight="800" fill="var(--m13-svg-muted)">7</text>
                <text x="184" y="150" text-anchor="middle" font-size="22" font-weight="800" fill="var(--m13-svg-muted)">2</text>
                <line x1="134" y1="160" x2="232" y2="160" stroke="var(--m13-svg-ink)" stroke-width="2" />
                <text x="184" y="192" text-anchor="middle" font-size="26" font-weight="900" fill="var(--m14-div-warn-ink)">
                  {{ trialStageMeta.shortRemainder }}
                </text>
                <text
                  v-if="showAssist"
                  x="218"
                  y="192"
                  text-anchor="middle"
                  font-size="22"
                  font-weight="900"
                  fill="var(--m14-zero-read-ink)"
                >
                  {{ solved ? '0' : '?' }}
                </text>

                <!-- 右侧真相面板 -->
                <rect
                  x="292"
                  y="16"
                  width="228"
                  height="206"
                  rx="16"
                  fill="var(--m13-svg-badge-bg)"
                  :stroke="showAssist ? 'var(--m14-div-warn-bd)' : 'var(--m13-cell-stroke)'"
                  stroke-width="1.6"
                />
                <text x="406" y="44" text-anchor="middle" font-size="14" font-weight="900" fill="var(--m13-svg-ink)">
                  商不变 · 余数位置大揭秘
                </text>
                <rect
                  x="308"
                  y="60"
                  width="196"
                  height="42"
                  rx="12"
                  fill="var(--m14-div-ok-bg)"
                  stroke="var(--m14-div-ok-bd)"
                  stroke-width="1.4"
                />
                <text x="406" y="86" text-anchor="middle" font-size="13.5" font-weight="900" fill="var(--m14-div-ok-ink)">
                  商不变：仍是 {{ trialStageMeta.quotient }} ✓
                </text>
                <rect
                  x="308"
                  y="112"
                  width="196"
                  height="90"
                  rx="12"
                  fill="var(--m14-zero-read-bg)"
                  stroke="var(--m14-zero-read-bd)"
                  stroke-width="1.5"
                />
                <text x="406" y="138" text-anchor="middle" font-size="13" font-weight="900" fill="var(--m14-zero-read-ink)">
                  {{ showAssist ? '竖式余下的「1」在十位！' : '同划 1 个 0 后余数变了吗？' }}
                </text>
                <text x="406" y="162" text-anchor="middle" font-size="12.5" font-weight="800" fill="var(--m13-svg-ink)">
                  {{ showAssist ? '73 个十 ÷ 4 个十 = 18…1 个十' : '点击下方按钮对齐百/十/个位！' }}
                </text>
                <text x="406" y="186" text-anchor="middle" font-size="12" font-weight="800" fill="var(--m14-div-warn-ink)">
                  {{ showAssist ? '同缩同扩：把划掉的 0 添回余数' : '验算：40 × 18 + 余数 = 730' }}
                </text>
              </template>

              <!-- 场景 F：去 0 + 连除巧算 5400 ÷ 180 -->
              <template v-else-if="activeLevel.visual.mode === 'strip-and-chain' && trialStageMeta && 'shortDividend' in trialStageMeta">
                <rect
                  x="22"
                  y="18"
                  width="496"
                  height="202"
                  rx="16"
                  fill="var(--m13-svg-badge-bg)"
                  stroke="var(--m13-cell-stroke)"
                  stroke-width="1.4"
                />

                <!-- 原式卡片 -->
                <rect
                  x="48"
                  y="36"
                  width="196"
                  height="56"
                  rx="14"
                  fill="var(--m14-wan-bg)"
                  stroke="var(--m14-wan-bd)"
                  stroke-width="1.6"
                />
                <text x="146" y="72" text-anchor="middle" font-size="24" font-weight="900" fill="var(--m14-wan-ink)">
                  5400 ÷ 180
                </text>
                <!-- 等量划 0 标记 -->
                <g v-if="showAssist">
                  <line x1="111" y1="76" x2="127" y2="50" stroke="var(--m14-div-strike)" stroke-width="2.8" stroke-linecap="round" />
                  <line x1="204" y1="76" x2="220" y2="50" stroke="var(--m14-div-strike)" stroke-width="2.8" stroke-linecap="round" />
                </g>

                <!-- 箭头 1：同时划去 1 个 0 -->
                <line x1="252" y1="64" x2="294" y2="64" stroke="var(--m14-divider)" stroke-width="2.6" />
                <polygon points="294,58 306,64 294,70" fill="var(--m14-divider)" />
                <text x="276" y="52" text-anchor="middle" font-size="11.5" font-weight="900" fill="var(--m14-divider)">
                  各去 1 个 0
                </text>

                <!-- 化简后算式 -->
                <rect
                  x="312"
                  y="36"
                  width="180"
                  height="56"
                  rx="14"
                  :fill="showAssist ? 'var(--m14-zero-read-bg)' : 'var(--m13-cell-empty)'"
                  :stroke="showAssist ? 'var(--m14-zero-read-bd)' : 'var(--m13-cell-stroke)'"
                  stroke-width="1.6"
                />
                <text x="402" y="72" text-anchor="middle" font-size="24" font-weight="900" fill="var(--m13-svg-ink)">
                  {{ showAssist ? `${trialStageMeta.shortDividend} ÷ ${trialStageMeta.shortDivisor}` : '？ ÷ ？' }}
                </text>

                <!-- 连除拆解卡片 -->
                <rect
                  x="48"
                  y="116"
                  width="444"
                  height="84"
                  rx="14"
                  :fill="showAssist ? 'var(--m14-div-ok-bg)' : 'var(--m13-cell-empty)'"
                  :stroke="showAssist ? 'var(--m14-div-ok-bd)' : 'var(--m13-cell-stroke)'"
                  stroke-width="1.6"
                />
                <text x="270" y="146" text-anchor="middle" font-size="15" font-weight="900" fill="var(--m14-div-ok-ink)">
                  {{
                    showAssist
                      ? `连除巧算：因为 18 = ${activeLevel.visual.chainFactors[0]} × ${activeLevel.visual.chainFactors[1]}，所以 ÷18 = ÷${activeLevel.visual.chainFactors[0]} ÷${activeLevel.visual.chainFactors[1]}`
                      : '点击下方按钮，点亮「同划 1 个 0 + 连除拆解」双步巧算！'
                  }}
                </text>
                <text x="270" y="178" text-anchor="middle" font-size="18" font-weight="900" fill="var(--m13-svg-ink)">
                  <template v-if="solved">
                    540 ÷ 9 ÷ 2 = 60 ÷ 2 = {{ activeLevel.answerText }} ✓
                  </template>
                  <template v-else-if="showAssist">
                    540 ÷ 9 ÷ 2 = 60 ÷ 2 = ？
                  </template>
                  <template v-else>
                    提示：180 末尾只有 1 个 0，被除数也只能划掉 1 个 0 哦
                  </template>
                </text>
              </template>
            </svg>

            <!-- ==================== 教具 3：土地面积进率阶梯图 ==================== -->
            <svg
              v-else-if="activeLevel.visual.kind === 'hectare-ladder'"
              class="m14-svg-wide"
              viewBox="0 0 540 248"
              role="img"
              :aria-label="`${activeLevel.title}土地面积进率阶梯图`"
            >
              <!-- 场景 A / B：纯单位换算（大阶梯图） -->
              <template
                v-if="
                  activeLevel.visual.mode === 'sqm-to-ha' ||
                  activeLevel.visual.mode === 'km2-to-ha'
                "
              >
                <!-- 阶梯 1：平方米 -->
                <rect
                  x="24"
                  y="148"
                  width="144"
                  height="76"
                  rx="14"
                  fill="var(--m14-step-sqm-bg)"
                  stroke="var(--m14-step-sqm-bd)"
                  :stroke-width="activeLevel.visual.mode === 'sqm-to-ha' ? 2.8 : 1.5"
                />
                <text x="96" y="178" text-anchor="middle" font-size="17" font-weight="900" fill="var(--m14-ge-ink)">
                  平方米 (㎡)
                </text>
                <text x="96" y="202" text-anchor="middle" font-size="11.5" font-weight="800" fill="var(--m13-svg-muted)">
                  1m × 1m 方砖
                </text>

                <!-- 阶梯 2：公顷 -->
                <rect
                  x="198"
                  y="94"
                  width="144"
                  height="76"
                  rx="14"
                  fill="var(--m14-step-ha-bg)"
                  stroke="var(--m14-step-ha-bd)"
                  stroke-width="2.8"
                />
                <text x="270" y="124" text-anchor="middle" font-size="17" font-weight="900" fill="var(--m14-wan-ink)">
                  公顷 (hm²)
                </text>
                <text x="270" y="148" text-anchor="middle" font-size="11.5" font-weight="800" fill="var(--m13-svg-muted)">
                  100m × 100m 操场
                </text>

                <!-- 阶梯 3：平方千米 -->
                <rect
                  x="372"
                  y="36"
                  width="144"
                  height="76"
                  rx="14"
                  fill="var(--m14-step-km-bg)"
                  stroke="var(--m14-step-km-bd)"
                  :stroke-width="activeLevel.visual.mode === 'km2-to-ha' ? 2.8 : 1.5"
                />
                <text x="444" y="66" text-anchor="middle" font-size="17" font-weight="900" fill="var(--m14-yi-ink)">
                  平方千米 (km²)
                </text>
                <text x="444" y="90" text-anchor="middle" font-size="11.5" font-weight="800" fill="var(--m13-svg-muted)">
                  1000m × 1000m 城区
                </text>

                <!-- 跳阶弧线 1：㎡ ↔ 公顷（进率 10000） -->
                <path
                  d="M 102 144 Q 146 96 194 118"
                  fill="none"
                  :stroke="
                    showAssist && activeLevel.visual.mode === 'sqm-to-ha'
                      ? 'var(--m14-divider)'
                      : 'var(--m13-cell-stroke)'
                  "
                  :stroke-width="showAssist && activeLevel.visual.mode === 'sqm-to-ha' ? 3.2 : 1.8"
                  stroke-dasharray="5 3"
                />
                <rect
                  x="58"
                  y="74"
                  width="126"
                  height="38"
                  rx="10"
                  :fill="
                    showAssist && activeLevel.visual.mode === 'sqm-to-ha'
                      ? 'var(--m14-zero-read-bg)'
                      : 'var(--m13-svg-badge-bg)'
                  "
                  :stroke="
                    showAssist && activeLevel.visual.mode === 'sqm-to-ha'
                      ? 'var(--m14-zero-read-bd)'
                      : 'var(--m13-cell-stroke)'
                  "
                  stroke-width="1.5"
                />
                <text x="121" y="91" text-anchor="middle" font-size="11.5" font-weight="900" fill="var(--m13-svg-ink)">
                  进率 10000
                </text>
                <text x="121" y="106" text-anchor="middle" font-size="11" font-weight="800" fill="var(--m14-zero-read-ink)">
                  {{ activeLevel.visual.mode === 'sqm-to-ha' && showAssist ? '小→大：去 4 个 0' : '4 个 0' }}
                </text>

                <!-- 跳阶弧线 2：公顷 ↔ 平方千米（进率 100） -->
                <path
                  d="M 368 62 Q 332 42 284 90"
                  fill="none"
                  :stroke="
                    showAssist && activeLevel.visual.mode === 'km2-to-ha'
                      ? 'var(--m14-divider)'
                      : 'var(--m13-cell-stroke)'
                  "
                  :stroke-width="showAssist && activeLevel.visual.mode === 'km2-to-ha' ? 3.2 : 1.8"
                  stroke-dasharray="5 3"
                />
                <rect
                  x="212"
                  y="22"
                  width="130"
                  height="38"
                  rx="10"
                  :fill="
                    showAssist && activeLevel.visual.mode === 'km2-to-ha'
                      ? 'var(--m14-zero-read-bg)'
                      : 'var(--m13-svg-badge-bg)'
                  "
                  :stroke="
                    showAssist && activeLevel.visual.mode === 'km2-to-ha'
                      ? 'var(--m14-zero-read-bd)'
                      : 'var(--m13-cell-stroke)'
                  "
                  stroke-width="1.5"
                />
                <text x="277" y="39" text-anchor="middle" font-size="11.5" font-weight="900" fill="var(--m13-svg-ink)">
                  进率 100
                </text>
                <text x="277" y="54" text-anchor="middle" font-size="11" font-weight="800" fill="var(--m14-zero-read-ink)">
                  {{ activeLevel.visual.mode === 'km2-to-ha' && showAssist ? '大→小：添 2 个 0' : '2 个 0' }}
                </text>

                <!-- 右下换算提示卡 -->
                <rect
                  x="198"
                  y="184"
                  width="318"
                  height="44"
                  rx="12"
                  fill="var(--m13-svg-badge-bg)"
                  :stroke="showAssist ? 'var(--m14-divider)' : 'var(--m13-cell-stroke)'"
                  stroke-width="1.5"
                />
                <text x="357" y="211" text-anchor="middle" font-size="14" font-weight="900" fill="var(--m13-svg-ink)">
                  <template v-if="activeLevel.visual.mode === 'sqm-to-ha'">
                    {{ activeLevel.visual.sqm }} ㎡ → {{ solved ? `${activeLevel.answerText} 公顷 ✓` : '？公顷（小变大，除以 10000）' }}
                  </template>
                  <template v-else>
                    {{ activeLevel.visual.km2 }} km² → {{ solved ? `${activeLevel.answerText} 公顷 ✓` : '？公顷（大变小，乘 100）' }}
                  </template>
                </text>
              </template>

              <!-- 场景 C：长方形农场求公顷面积（400m × 250m） -->
              <template v-else-if="activeLevel.visual.mode === 'rect-farm-ha'">
                <!-- 顶部迷你进率条 -->
                <rect x="24" y="12" width="140" height="32" rx="10" fill="var(--m14-step-sqm-bg)" stroke="var(--m14-step-sqm-bd)" stroke-width="1.4" />
                <text x="94" y="33" text-anchor="middle" font-size="12.5" font-weight="900" fill="var(--m14-ge-ink)">平方米 (㎡)</text>
                <text x="196" y="32" text-anchor="middle" font-size="11" font-weight="900" fill="var(--m14-divider)">
                  {{ showAssist ? '÷10000→' : '—10000→' }}
                </text>
                <rect x="228" y="12" width="136" height="32" rx="10" fill="var(--m14-step-ha-bg)" stroke="var(--m14-step-ha-bd)" stroke-width="1.8" />
                <text x="296" y="33" text-anchor="middle" font-size="12.5" font-weight="900" fill="var(--m14-wan-ink)">公顷 (hm²)</text>
                <text x="390" y="32" text-anchor="middle" font-size="11" font-weight="800" fill="var(--m13-svg-muted)">—100→</text>
                <rect x="416" y="12" width="100" height="32" rx="10" fill="var(--m14-step-km-bg)" stroke="var(--m14-step-km-bd)" stroke-width="1.4" />
                <text x="466" y="33" text-anchor="middle" font-size="12" font-weight="900" fill="var(--m14-yi-ink)">平方千米</text>

                <!-- 长方形牧草农场示意图 -->
                <rect
                  x="76"
                  y="74"
                  width="240"
                  height="126"
                  rx="8"
                  fill="var(--m14-farm-orig-fill)"
                  stroke="var(--m14-farm-orig-bd)"
                  stroke-width="2.6"
                />
                <!-- 网格虚线表示分块 -->
                <g v-if="showAssist" stroke="var(--m14-farm-orig-bd)" stroke-width="1.1" stroke-dasharray="4 3" opacity="0.7">
                  <line x1="136" y1="74" x2="136" y2="200" />
                  <line x1="196" y1="74" x2="196" y2="200" />
                  <line x1="256" y1="74" x2="256" y2="200" />
                  <line x1="76" y1="137" x2="316" y2="137" />
                </g>
                <text x="196" y="65" text-anchor="middle" class="m13-svg-caption">
                  长 {{ activeLevel.visual.lengthM }} 米
                </text>
                <text x="64" y="142" text-anchor="end" class="m13-svg-caption">
                  宽 {{ activeLevel.visual.widthM }} 米
                </text>
                <text x="196" y="132" text-anchor="middle" font-size="15" font-weight="900" fill="var(--m14-ge-ink)">
                  长方形牧草农场
                </text>
                <text x="196" y="156" text-anchor="middle" font-size="13" font-weight="800" fill="var(--m13-svg-ink)">
                  {{
                    solved
                      ? `${activeLevel.visual.lengthM * activeLevel.visual.widthM} ㎡ = ${activeLevel.answerText} 公顷 ✓`
                      : showAssist
                        ? '面积 = 400 × 250（平方米）'
                        : '面积 = ？公顷'
                  }}
                </text>

                <!-- 右侧两步换算指示卡 -->
                <rect
                  x="336"
                  y="74"
                  width="180"
                  height="126"
                  rx="14"
                  fill="var(--m13-svg-badge-bg)"
                  :stroke="showAssist ? 'var(--m14-divider)' : 'var(--m13-cell-stroke)'"
                  stroke-width="1.6"
                />
                <text x="426" y="102" text-anchor="middle" font-size="13.5" font-weight="900" fill="var(--m13-svg-ink)">
                  两步闯关提示
                </text>
                <text x="426" y="132" text-anchor="middle" font-size="12.5" font-weight="800" fill="var(--m14-ge-ink)">
                  ① 先算 长 × 宽（㎡）
                </text>
                <text x="426" y="160" text-anchor="middle" font-size="12.5" font-weight="900" fill="var(--m14-zero-read-ink)">
                  {{ showAssist ? '② 除以 10000（去 4 个 0）' : '② 再换算成公顷' }}
                </text>
                <text x="426" y="186" text-anchor="middle" font-size="11.5" font-weight="800" fill="var(--m13-svg-muted)">
                  {{ showAssist ? '4 × 25 = 100，数准总 0 数！' : '别把平方米直接当公顷哦' }}
                </text>
              </template>

              <!-- 场景 D：正方形扩建边长求增加公顷数（100m → 200m） -->
              <template v-else>
                <!-- 顶部迷你进率条 -->
                <rect x="24" y="10" width="140" height="30" rx="9" fill="var(--m14-step-sqm-bg)" stroke="var(--m14-step-sqm-bd)" stroke-width="1.4" />
                <text x="94" y="30" text-anchor="middle" font-size="12" font-weight="900" fill="var(--m14-ge-ink)">100m×100m = 10000㎡</text>
                <text x="196" y="30" text-anchor="middle" font-size="12" font-weight="900" fill="var(--m14-divider)">＝</text>
                <rect x="224" y="10" width="128" height="30" rx="9" fill="var(--m14-step-ha-bg)" stroke="var(--m14-step-ha-bd)" stroke-width="1.8" />
                <text x="288" y="30" text-anchor="middle" font-size="12.5" font-weight="900" fill="var(--m14-wan-ink)">1 公顷</text>
                <rect x="368" y="10" width="148" height="30" rx="9" fill="var(--m14-step-km-bg)" stroke="var(--m14-step-km-bd)" stroke-width="1.4" />
                <text x="442" y="30" text-anchor="middle" font-size="12" font-weight="900" fill="var(--m14-yi-ink)">100 公顷 = 1 平方千米</text>

                <!-- 2×2 扩建地块图 -->
                <!-- 原牧场（左上 100m×100m） -->
                <rect
                  x="90"
                  y="68"
                  width="76"
                  height="76"
                  rx="4"
                  fill="var(--m14-farm-orig-fill)"
                  stroke="var(--m14-farm-orig-bd)"
                  stroke-width="2.4"
                />
                <text x="128" y="102" text-anchor="middle" font-size="12.5" font-weight="900" fill="var(--m14-ge-ink)">
                  原牧场
                </text>
                <text x="128" y="122" text-anchor="middle" font-size="12" font-weight="800" fill="var(--m14-ge-ink)">
                  1 公顷
                </text>

                <!-- 新增的 3 块 L 型地块（点亮辅助按钮时凸显分格） -->
                <g v-if="showAssist">
                  <rect x="166" y="68" width="76" height="76" rx="4" fill="var(--m14-farm-add-fill)" stroke="var(--m14-farm-add-bd)" stroke-width="2.2" />
                  <rect x="90" y="144" width="76" height="76" rx="4" fill="var(--m14-farm-add-fill)" stroke="var(--m14-farm-add-bd)" stroke-width="2.2" />
                  <rect x="166" y="144" width="76" height="76" rx="4" fill="var(--m14-farm-add-fill)" stroke="var(--m14-farm-add-bd)" stroke-width="2.2" />
                  <text x="204" y="110" text-anchor="middle" font-size="12" font-weight="900" fill="var(--m14-zero-read-ink)">新增 1 公顷</text>
                  <text x="128" y="186" text-anchor="middle" font-size="12" font-weight="900" fill="var(--m14-zero-read-ink)">新增 1 公顷</text>
                  <text x="204" y="186" text-anchor="middle" font-size="12" font-weight="900" fill="var(--m14-zero-read-ink)">角落 +1 公顷</text>
                </g>
                <rect
                  v-else
                  x="90"
                  y="68"
                  width="152"
                  height="152"
                  rx="4"
                  fill="none"
                  stroke="var(--m14-farm-add-bd)"
                  stroke-width="2.4"
                  stroke-dasharray="6 4"
                />

                <!-- 边长标注 -->
                <text x="128" y="60" text-anchor="middle" font-size="11.5" font-weight="900" fill="var(--m14-ge-ink)">
                  原 100m
                </text>
                <text x="204" y="60" text-anchor="middle" font-size="11.5" font-weight="900" fill="var(--m14-zero-read-ink)">
                  +100m
                </text>
                <text x="80" y="110" text-anchor="end" font-size="11.5" font-weight="900" fill="var(--m14-ge-ink)">
                  100m
                </text>
                <text x="80" y="186" text-anchor="end" font-size="11.5" font-weight="900" fill="var(--m14-zero-read-ink)">
                  +100m
                </text>

                <!-- 右侧对比分析卡 -->
                <rect
                  x="274"
                  y="66"
                  width="242"
                  height="154"
                  rx="14"
                  fill="var(--m13-svg-badge-bg)"
                  :stroke="showAssist ? 'var(--m14-farm-add-bd)' : 'var(--m13-cell-stroke)'"
                  stroke-width="1.6"
                />
                <text x="395" y="96" text-anchor="middle" font-size="14" font-weight="900" fill="var(--m13-svg-ink)">
                  扩建面积对比卡
                </text>
                <text x="395" y="126" text-anchor="middle" font-size="13" font-weight="800" fill="var(--m14-ge-ink)">
                  原边长 100m → 原面积 1 公顷
                </text>
                <text x="395" y="156" text-anchor="middle" font-size="13" font-weight="800" fill="var(--m14-wan-ink)">
                  新边长 200m → 新面积 4 公顷
                </text>
                <text x="395" y="192" text-anchor="middle" font-size="14" font-weight="900" fill="var(--m14-zero-read-ink)">
                  {{ solved ? `增加 = 4 − 1 = ${activeLevel.answerText} 公顷 ✓` : '增加面积 = 新面积 − 原面积' }}
                </text>
              </template>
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

          <!-- ==================== Step 1：3 选 1 策略辨识 ==================== -->
          <div>
            <p class="m13-stage-heading">{{ activeLevel.step1Prompt }}</p>
          </div>

          <div class="m13-option-grid" role="radiogroup" aria-label="选择解题策略判断">
            <button
              v-for="(opt, oIdx) in activeLevel.step1Options"
              :key="opt.id"
              type="button"
              role="radio"
              class="m13-option-btn"
              :class="{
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

        <!-- ==================== Step 2：复用 MathNumericKeypad 精确作答 ==================== -->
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
            :input-id="`numdiv-keypad-${activeLevel.id}`"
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
              🎉 攻克硬骨头！{{ activeLevel.verifiedFormula }}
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
