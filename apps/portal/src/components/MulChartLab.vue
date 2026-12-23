<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import '../styles/math-v13.css';
import '../styles/math-v17.css';
import MathNumericKeypad from './MathNumericKeypad.vue';
import {
  MUL_CHART_LEVELS,
  MUL_CHART_MODES,
  computeMulVerticalTruth,
  evaluateNumericStepAnswer,
  type MulChartAnswerCheck,
  type MulChartChoiceOption,
  type MulChartLevel,
  type MulChartMode
} from '../data/mulChartLevels';
import {
  playCelebrationSound,
  playMagicSound,
  playSoftNudgeSound,
  playTapSound
} from '../utils/soundEngine';

const props = withDefaults(
  defineProps<{
    completedIds?: string[];
    soundEnabled?: boolean;
    childName?: string;
    activeChildName?: string;
  }>(),
  {
    completedIds: () => [],
    soundEnabled: true,
    childName: undefined,
    activeChildName: undefined
  }
);

const emit = defineEmits<{
  complete: [payload: { levelId: string; stars: number; title: string; firstTry: boolean }];
  mistake: [payload: { levelId: string; title: string; unitLabel: string; errorTag: string }];
  back: [];
  exit: [];
}>();

type ModeFilter = 'all' | MulChartMode;

const selectedMode = ref<ModeFilter>('all');
const activeLevelId = ref<string | null>(null);
const localCompletedSet = ref<Set<string>>(new Set());

// 通用单关状态
const solved = ref<boolean>(false);
const hasMistakeInLevel = ref<boolean>(false);
const emittedMistakeKeys = ref<Set<string>>(new Set());
/** 两级按需锦囊：0=未展开，1=一级方向线索，2=二级分步拆解 */
const hintTier = ref<0 | 1 | 2>(0);

// 专题一：竖式分步状态
const vStepIdx = ref<number>(0);
const vCompletedValues = ref<Record<string, number>>({});
const vKeypadInput = ref<string>('');
const vAnswerCheck = ref<MulChartAnswerCheck | null>(null);

// 专题二：积的规律与促销互动状态
const ruleScaleApplied = ref<boolean>(false);
const areaMultiplier = ref<number>(1);
const tripViewMode = ref<'go' | 'return' | 'both'>('go');
const promoPackCount = ref<number>(1);
const selectedChoiceId = ref<string | null>(null);
const choiceFeedback = ref<string>('');
const choiceIsWrong = ref<boolean>(false);

// 专题三：条形统计图互动调柱与作答状态
const chartEditedValue = ref<number>(0);
const chartKeypadInput = ref<string>('');
const chartAnswerCheck = ref<MulChartAnswerCheck | null>(null);

const displayChildName = computed(() => props.activeChildName || props.childName || '小羊驼');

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
  () => [props.completedIds, displayChildName.value] as const,
  ([, nextChild], [, prevChild]) => {
    localCompletedSet.value = new Set();
    if (prevChild !== undefined && nextChild !== prevChild) {
      activeLevelId.value = null;
      selectedMode.value = 'all';
      resetLevelState();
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
  MUL_CHART_LEVELS.filter((lvl) => completedIdSet.value.has(lvl.id)).length
);

const filteredLevels = computed<MulChartLevel[]>(() => {
  if (selectedMode.value === 'all') {
    return [...MUL_CHART_LEVELS];
  }
  return MUL_CHART_LEVELS.filter((lvl) => lvl.mode === selectedMode.value);
});

const activeLevel = computed<MulChartLevel | null>(() => {
  if (!activeLevelId.value) return null;
  return MUL_CHART_LEVELS.find((lvl) => lvl.id === activeLevelId.value) ?? null;
});

const nextLevel = computed<MulChartLevel | null>(() => {
  if (!activeLevel.value) return null;
  const list = filteredLevels.value.length > 0 ? filteredLevels.value : [...MUL_CHART_LEVELS];
  const idx = list.findIndex((lvl) => lvl.id === activeLevel.value?.id);
  if (idx >= 0 && idx + 1 < list.length) {
    return list[idx + 1] ?? null;
  }
  const allIdx = MUL_CHART_LEVELS.findIndex((lvl) => lvl.id === activeLevel.value?.id);
  if (allIdx >= 0 && allIdx + 1 < MUL_CHART_LEVELS.length) {
    return MUL_CHART_LEVELS[allIdx + 1] ?? null;
  }
  return null;
});

function modeCount(mode: ModeFilter): number {
  if (mode === 'all') return MUL_CHART_LEVELS.length;
  return MUL_CHART_LEVELS.filter((lvl) => lvl.mode === mode).length;
}

function modeBadgeClass(mode: MulChartMode): string {
  switch (mode) {
    case 'mul-vertical':
      return 'is-sky';
    case 'mul-rule':
      return 'is-amber';
    case 'bar-chart':
      return 'is-mint';
  }
}

function resetLevelState() {
  solved.value = false;
  hasMistakeInLevel.value = false;
  emittedMistakeKeys.value = new Set();
  hintTier.value = 0;

  vStepIdx.value = 0;
  vCompletedValues.value = {};
  vKeypadInput.value = '';
  vAnswerCheck.value = null;

  ruleScaleApplied.value = false;
  areaMultiplier.value = 1;
  tripViewMode.value = 'go';
  promoPackCount.value = 1;
  selectedChoiceId.value = null;
  choiceFeedback.value = '';
  choiceIsWrong.value = false;

  chartEditedValue.value = 0;
  chartKeypadInput.value = '';
  chartAnswerCheck.value = null;

  const v = activeLevel.value?.visual;
  if (v && v.kind === 'bar-chart') {
    chartEditedValue.value = v.targetEdit.initialValue;
  }
}

function handleBackPortal() {
  sfxTap();
  emit('back');
  emit('exit');
}

function openLevel(lvl: MulChartLevel) {
  sfxTap();
  activeLevelId.value = lvl.id;
  resetLevelState();
}

function backToMap() {
  sfxTap();
  activeLevelId.value = null;
}

function resetCurrentLevel() {
  if (!activeLevel.value) return;
  sfxTap();
  resetLevelState();
}

function openNextHint() {
  if (hintTier.value < 2) {
    hintTier.value = (hintTier.value + 1) as 1 | 2;
    sfxMagic();
  } else {
    hintTier.value = 0;
    sfxTap();
  }
}

function recordMistakeOnce(lvl: MulChartLevel, stepKey: string) {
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
    errorTag: lvl.errorTag
  });
}

function markLevelSolved(lvl: MulChartLevel) {
  if (solved.value) return;
  solved.value = true;
  sfxCelebrate();

  const nextDone = new Set(localCompletedSet.value);
  nextDone.add(lvl.id);
  localCompletedSet.value = nextDone;

  emit('complete', {
    levelId: lvl.id,
    stars: lvl.stars,
    title: lvl.title,
    firstTry: !hasMistakeInLevel.value
  });
}

function choiceLetter(idx: number): string {
  return ['A', 'B', 'C', 'D'][idx] ?? String(idx + 1);
}

// ==================== 专题一：三位数乘两位数竖式对位板计算 ====================

const PLACE_COLS_STANDARD = [
  { key: 'wan', label: '万位', cls: 'is-wan', cellCls: 'is-col-wan' },
  { key: 'qian', label: '千位', cls: 'is-qian', cellCls: 'is-col-qian' },
  { key: 'bai', label: '百位', cls: 'is-bai', cellCls: 'is-col-bai' },
  { key: 'shi', label: '十位', cls: 'is-shi', cellCls: 'is-col-shi' },
  { key: 'ge', label: '个位', cls: 'is-ge', cellCls: 'is-col-ge' }
] as const;

function mapDigitsToCols(num: number, rightIndex: number): string[] {
  const cols = ['', '', '', '', ''];
  const chars = String(num).split('');
  for (let i = 0; i < chars.length; i += 1) {
    const targetIdx = rightIndex - (chars.length - 1 - i);
    if (targetIdx >= 0 && targetIdx < 5) {
      cols[targetIdx] = chars[i] ?? '';
    }
  }
  return cols;
}

const verticalStage = computed(() => {
  const lvl = activeLevel.value;
  if (!lvl || lvl.visual.kind !== 'mul-vertical' || !lvl.verticalSteps) return null;

  const v = lvl.visual;
  const truth = computeMulVerticalTruth(v.factorA, v.factorB, v.style);
  const steps = lvl.verticalSteps;
  const currentStep = steps[Math.min(vStepIdx.value, steps.length - 1)] ?? steps[0]!;
  const isTrailing = v.style === 'trailing-zero';
  const zeroCols = isTrailing ? truth.totalTrailingZeros : 0;
  // 非 0 区域的右边界索引（0..4）
  const coreRightIdx = 4 - zeroCols;

  // 顶部表头：标准竖式显示 万/千/百/十/个，末尾 0 竖式标注“末尾0区”
  const headers = PLACE_COLS_STANDARD.map((col, idx) => {
    if (isTrailing && idx > coreRightIdx) {
      return {
        ...col,
        label: '末尾0区',
        isZeroZone: true
      };
    }
    return {
      ...col,
      isZeroZone: false
    };
  });

  // 因数 A 与因数 B 行
  const rowA = isTrailing
    ? (() => {
        const arr = mapDigitsToCols(truth.coreA, coreRightIdx);
        for (let z = 0; z < truth.trailingZerosA; z += 1) {
          const idx = coreRightIdx + 1 + z;
          if (idx < 5) arr[idx] = '0';
        }
        return arr;
      })()
    : mapDigitsToCols(v.factorA, 4);

  const rowB = isTrailing
    ? (() => {
        const arr = mapDigitsToCols(truth.coreB, coreRightIdx);
        for (let z = 0; z < truth.trailingZerosB; z += 1) {
          const idx = coreRightIdx + 1 + z;
          if (idx < 5) arr[idx] = '0';
        }
        return arr;
      })()
    : mapDigitsToCols(v.factorB, 4);

  const p1Val = vCompletedValues.value.partial1;
  const p2Val = vCompletedValues.value.partial2;
  const finalVal = vCompletedValues.value.final;

  const rowP1 = p1Val !== undefined ? mapDigitsToCols(p1Val, coreRightIdx) : ['', '', '', '', ''];
  const rowP2 =
    p2Val !== undefined ? mapDigitsToCols(p2Val, coreRightIdx - 1) : ['', '', '', '', ''];
  const rowFinal = finalVal !== undefined ? mapDigitsToCols(finalVal, 4) : ['', '', '', '', ''];

  return {
    v,
    truth,
    steps,
    currentStep,
    isTrailing,
    zeroCols,
    coreRightIdx,
    headers,
    rowA,
    rowB,
    p1Val,
    p2Val,
    finalVal,
    rowP1,
    rowP2,
    rowFinal
  };
});

function handleVerticalInputUpdate(val: string) {
  vKeypadInput.value = val;
  if (vAnswerCheck.value && !vAnswerCheck.value.ok) {
    vAnswerCheck.value = null;
  }
}

function submitVerticalStep() {
  const lvl = activeLevel.value;
  const stage = verticalStage.value;
  if (!lvl || !stage || solved.value) return;

  const step = stage.currentStep;
  const check = evaluateNumericStepAnswer(
    step.expected,
    vKeypadInput.value,
    step.commonMistakes,
    '',
    step.id === 'final' ? lvl.verifiedFormula : `${step.title} 算对啦！自动落入竖式对位列！`
  );
  vAnswerCheck.value = check;

  if (!check.ok) {
    sfxNudge();
    if (!check.empty && !check.invalid) {
      recordMistakeOnce(lvl, step.id);
    }
    return;
  }

  vCompletedValues.value = {
    ...vCompletedValues.value,
    [step.id]: step.expected
  };
  vKeypadInput.value = '';

  if (vStepIdx.value + 1 < stage.steps.length) {
    sfxMagic();
    vStepIdx.value += 1;
    vAnswerCheck.value = null;
  } else {
    markLevelSolved(lvl);
  }
}

// ==================== 专题二：积的变化规律与促销排雷交互 ====================

const mulRuleStage = computed(() => {
  const lvl = activeLevel.value;
  if (!lvl || lvl.visual.kind !== 'mul-rule') return null;
  return lvl.visual;
});

function toggleRuleScale(apply: boolean) {
  sfxMagic();
  ruleScaleApplied.value = apply;
}

function setAreaMultiplier(mult: number) {
  sfxTap();
  areaMultiplier.value = mult;
}

function setTripViewMode(mode: 'go' | 'return' | 'both') {
  sfxTap();
  tripViewMode.value = mode;
}

function adjustPromoPacks(delta: number) {
  const v = mulRuleStage.value;
  if (!v || v.scene !== 'promo-bundle') return;
  const groupSize = v.buyCount + v.freeCount;
  const maxGroups = Math.max(1, Math.ceil(v.needTotal / groupSize));
  const next = Math.max(1, Math.min(maxGroups, promoPackCount.value + delta));
  if (next !== promoPackCount.value) {
    sfxMagic();
    promoPackCount.value = next;
  } else {
    sfxTap();
  }
}

function chooseOption(opt: MulChartChoiceOption) {
  const lvl = activeLevel.value;
  if (!lvl || solved.value) return;

  // 若是统计图专题，必须先补画准确柱子后再作答
  if (lvl.visual.kind === 'bar-chart' && !barTargetMatched.value) {
    sfxNudge();
    choiceFeedback.value = `先用上方「+${lvl.visual.stepPerGrid} / −${lvl.visual.stepPerGrid}」按钮把缺失的柱子补画到目标高度，再选择答案哦！`;
    choiceIsWrong.value = true;
    return;
  }

  selectedChoiceId.value = opt.id;
  choiceFeedback.value = opt.feedback;

  if (opt.isCorrect) {
    choiceIsWrong.value = false;
    markLevelSolved(lvl);
  } else {
    choiceIsWrong.value = true;
    sfxNudge();
    recordMistakeOnce(lvl, `choice-${opt.id}`);
  }
}

// ==================== 专题三：单/复式条形统计图互动画图读数 ====================

const CHART_LEFT = 62;
const CHART_RIGHT = 584;
const CHART_TOP = 32;
const CHART_BOTTOM = 248;
const CHART_PLOT_W = CHART_RIGHT - CHART_LEFT;
const CHART_PLOT_H = CHART_BOTTOM - CHART_TOP;

const barChartStage = computed(() => {
  const lvl = activeLevel.value;
  if (!lvl || lvl.visual.kind !== 'bar-chart') return null;

  const v = lvl.visual;
  const gridTicks: number[] = [];
  for (let val = 0; val <= v.maxGridValue; val += v.stepPerGrid) {
    gridTicks.push(val);
  }

  const valueToY = (val: number) =>
    CHART_BOTTOM - (Math.max(0, Math.min(v.maxGridValue, val)) / v.maxGridValue) * CHART_PLOT_H;

  const catCount = v.categories.length;
  const groupW = CHART_PLOT_W / catCount;
  const seriesCount = v.series.length;

  const bars: Array<{
    key: string;
    seriesIndex: number;
    categoryIndex: number;
    seriesName: string;
    categoryName: string;
    value: number;
    tone: 'mint' | 'sky' | 'coral' | 'amber';
    x: number;
    y: number;
    width: number;
    height: number;
    isEditable: boolean;
  }> = [];

  for (let cIdx = 0; cIdx < catCount; cIdx += 1) {
    const groupCenterX = CHART_LEFT + groupW * (cIdx + 0.5);
    const barW = seriesCount === 1 ? Math.min(56, groupW * 0.48) : Math.min(34, groupW * 0.34);
    const gap = seriesCount === 1 ? 0 : 8;
    const totalW = seriesCount * barW + (seriesCount - 1) * gap;
    const startX = groupCenterX - totalW / 2;

    for (let sIdx = 0; sIdx < seriesCount; sIdx += 1) {
      const series = v.series[sIdx]!;
      const isEditable =
        sIdx === v.targetEdit.seriesIndex && cIdx === v.targetEdit.categoryIndex;
      const val = isEditable ? chartEditedValue.value : (series.values[cIdx] ?? 0);
      const y = valueToY(val);
      const height = Math.max(0, CHART_BOTTOM - y);
      bars.push({
        key: `${series.id}-${cIdx}`,
        seriesIndex: sIdx,
        categoryIndex: cIdx,
        seriesName: series.name,
        categoryName: v.categories[cIdx] ?? '',
        value: val,
        tone: series.tone,
        x: startX + sIdx * (barW + gap),
        y,
        width: barW,
        height,
        isEditable
      });
    }
  }

  const targetSeries = v.series[v.targetEdit.seriesIndex];
  const targetCategory = v.categories[v.targetEdit.categoryIndex] ?? '';
  const targetLabel =
    v.chartType === 'grouped' && targetSeries
      ? `${targetCategory} · ${targetSeries.name}`
      : targetCategory;

  return {
    v,
    gridTicks,
    valueToY,
    groupW,
    bars,
    targetLabel
  };
});

const barTargetMatched = computed(() => {
  const v = activeLevel.value?.visual;
  if (!v || v.kind !== 'bar-chart') return true;
  return chartEditedValue.value === v.targetEdit.targetValue;
});

function adjustChartBar(deltaSteps: number) {
  const v = activeLevel.value?.visual;
  if (!v || v.kind !== 'bar-chart' || solved.value) return;
  const next = chartEditedValue.value + deltaSteps * v.stepPerGrid;
  if (next < 0 || next > v.maxGridValue) {
    sfxNudge();
    return;
  }
  chartEditedValue.value = next;
  if (next === v.targetEdit.targetValue) {
    sfxMagic();
  } else {
    sfxTap();
  }
  if (choiceIsWrong.value) {
    choiceFeedback.value = '';
    choiceIsWrong.value = false;
  }
}

function resetChartBar() {
  const v = activeLevel.value?.visual;
  if (!v || v.kind !== 'bar-chart' || solved.value) return;
  sfxTap();
  chartEditedValue.value = v.targetEdit.initialValue;
}

function handleChartKeypadUpdate(val: string) {
  chartKeypadInput.value = val;
  if (chartAnswerCheck.value && !chartAnswerCheck.value.ok) {
    chartAnswerCheck.value = null;
  }
}

function submitChartKeypad() {
  const lvl = activeLevel.value;
  if (!lvl || lvl.visual.kind !== 'bar-chart' || solved.value) return;

  if (!barTargetMatched.value) {
    sfxNudge();
    chartAnswerCheck.value = {
      ok: false,
      userText: chartKeypadInput.value,
      feedback: `请先点击上方按钮，把缺失的柱子补画到 ${lvl.visual.targetEdit.targetValue} ${lvl.visual.unit}，再提交答案哦！`
    };
    return;
  }

  const check = evaluateNumericStepAnswer(
    lvl.answerValue,
    chartKeypadInput.value,
    lvl.commonMistakes ?? [],
    lvl.keypadUnit ?? '',
    lvl.verifiedFormula
  );
  chartAnswerCheck.value = check;

  if (!check.ok) {
    sfxNudge();
    if (!check.empty && !check.invalid) {
      recordMistakeOnce(lvl, 'chart-keypad');
    }
    return;
  }

  markLevelSolved(lvl);
}

function barFillVar(tone: 'mint' | 'sky' | 'coral' | 'amber'): string {
  return `var(--m17-bar-${tone}-fill)`;
}

function barStrokeVar(tone: 'mint' | 'sky' | 'coral' | 'amber'): string {
  return `var(--m17-bar-${tone}-bd)`;
}
</script>

<template>
  <section class="m13-shell m17-shell" aria-label="四年级收官双实验室：竖式乘法、积的规律与条形统计图">
    <!-- ==================== 视图 A：关卡地图 ==================== -->
    <template v-if="!activeLevel">
      <header class="m13-card">
        <div class="m13-topbar">
          <div class="m13-topbar-left">
            <button type="button" class="btn btn-soft m13-btn" @click="handleBackPortal">
              ← 返回
            </button>
            <div class="m13-title-block">
              <p class="m13-kicker">
                人教版四年级收官双实验室 · {{ MUL_CHART_LEVELS.length }} 关互动教具
              </p>
              <h2 class="m13-title">三位数乘两位数 · 积的规律与单/复式条形图</h2>
            </div>
          </div>

          <div class="m13-topbar-stats">
            <span class="m13-pill is-mint">
              已攻克 {{ completedCount }} / {{ MUL_CHART_LEVELS.length }} 关
            </span>
          </div>
        </div>

        <p class="m13-subtitle">
          {{ displayChildName }}，在彩色数位对位板上彻底攻克三位数乘两位数，再玩转因数倍增天平、买三送一打包台与单/复式条形统计图，集齐四年级全单元满分徽章！
        </p>

        <div class="m13-filter-stack">
          <div class="m13-filter-row" role="tablist" aria-label="按专题筛选关卡">
            <button
              type="button"
              role="tab"
              class="m13-filter-btn"
              :class="{ 'is-active': selectedMode === 'all' }"
              :aria-selected="selectedMode === 'all'"
              @click="sfxTap(); selectedMode = 'all'"
            >
              全部
              <span class="m13-filter-count">{{ modeCount('all') }}</span>
            </button>
            <button
              v-for="mode in MUL_CHART_MODES"
              :key="mode.id"
              type="button"
              role="tab"
              class="m13-filter-btn"
              :class="{ 'is-active': selectedMode === mode.id }"
              :aria-selected="selectedMode === mode.id"
              @click="sfxTap(); selectedMode = mode.id"
            >
              {{ mode.shortLabel }}
              <span class="m13-filter-count">{{ modeCount(mode.id) }}</span>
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
            <span class="m13-pill" :class="modeBadgeClass(lvl.mode)">
              {{ lvl.modeLabel }}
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
            <span v-else>开始实操 →</span>
          </div>
        </button>
      </div>
    </template>

    <!-- ==================== 视图 B：单关互动实验 ==================== -->
    <template v-else>
      <article class="m13-card m13-shell m17-shell">
        <div class="m13-topbar">
          <div class="m13-topbar-left">
            <button type="button" class="btn btn-soft m13-btn" @click="backToMap">
              ← 返回关卡地图
            </button>
            <div class="m13-title-block">
              <div class="m13-topbar-stats">
                <span class="m13-pill" :class="modeBadgeClass(activeLevel.mode)">
                  {{ activeLevel.modeLabel }}
                </span>
                <span class="m13-pill is-mint">★ +{{ activeLevel.stars }}</span>
              </div>
              <h2 class="m13-title" style="margin-top: 6px">{{ activeLevel.title }}</h2>
            </div>
          </div>

          <button type="button" class="btn btn-soft m13-btn" @click="resetCurrentLevel">
            ↺ 重置本关
          </button>
        </div>

        <div class="m13-story-box">
          {{ activeLevel.story }}
        </div>

        <!-- ==================== 互动可视化教具舞台 ==================== -->
        <section class="m13-stage-panel" aria-label="四年级互动数学教具舞台">
          <div class="m13-visual-box">
            <div class="m13-ribbon" :class="{ 'is-solved': solved }">
              <template v-if="solved">★ 挑战通过：{{ activeLevel.verifiedFormula }}</template>
              <template v-else>{{ activeLevel.cardPreview }}</template>
            </div>

            <!-- ==================== 专题一：三位数乘两位数竖式对位板 ==================== -->
            <template v-if="activeLevel.visual.kind === 'mul-vertical' && verticalStage">
              <div class="m17-vertical-wrap">
                <div class="m17-status-strip">
                  <span class="m13-pill is-sky">易错焦点：{{ verticalStage.v.focusTag }}</span>
                  <span v-if="verticalStage.isTrailing" class="m13-pill is-coral">
                    末尾共有 {{ verticalStage.zeroCols }} 个 0，先用虚线隔开！
                  </span>
                </div>

                <div
                  class="m17-vertical-board"
                  role="region"
                  :aria-label="`${verticalStage.v.factorA} 乘 ${verticalStage.v.factorB} 竖式对位板`"
                >
                  <!-- 数位列标题：万 / 千 / 百 / 十 / 个 -->
                  <div class="m17-vgrid-row m17-vgrid-header">
                    <span class="m17-vop-cell" aria-hidden="true">位</span>
                    <span
                      v-for="hd in verticalStage.headers"
                      :key="hd.key"
                      class="m17-place-tag"
                      :class="hd.isZeroZone ? 'is-ge' : hd.cls"
                    >
                      {{ hd.label }}
                    </span>
                  </div>

                  <!-- 因数 A -->
                  <div class="m17-vgrid-row">
                    <span class="m17-vop-cell" aria-hidden="true"></span>
                    <span
                      v-for="(ch, idx) in verticalStage.rowA"
                      :key="`fa-${idx}`"
                      class="m17-vcell"
                      :class="[
                        verticalStage.isTrailing && idx > verticalStage.coreRightIdx
                          ? 'is-zero-zone'
                          : ch
                            ? PLACE_COLS_STANDARD[idx]!.cellCls
                            : 'is-empty',
                        verticalStage.isTrailing && idx === verticalStage.coreRightIdx + 1
                          ? 'is-zero-divider'
                          : ''
                      ]"
                    >
                      {{ ch }}
                    </span>
                  </div>

                  <!-- × 因数 B -->
                  <div class="m17-vgrid-row">
                    <span class="m17-vop-cell">×</span>
                    <span
                      v-for="(ch, idx) in verticalStage.rowB"
                      :key="`fb-${idx}`"
                      class="m17-vcell"
                      :class="[
                        verticalStage.isTrailing && idx > verticalStage.coreRightIdx
                          ? 'is-zero-zone'
                          : ch
                            ? PLACE_COLS_STANDARD[idx]!.cellCls
                            : 'is-empty',
                        verticalStage.isTrailing && idx === verticalStage.coreRightIdx + 1
                          ? 'is-zero-divider'
                          : ''
                      ]"
                    >
                      {{ ch }}
                    </span>
                  </div>

                  <div class="m17-vrule" aria-hidden="true"></div>

                  <!-- 第一部分积行 -->
                  <div
                    class="m17-vrow-band"
                    :class="{
                      'is-active': !solved && verticalStage.currentStep.id === 'partial1',
                      'is-done': verticalStage.p1Val !== undefined
                    }"
                  >
                    <div class="m17-vgrid-row">
                      <span class="m17-vop-cell" aria-hidden="true">①</span>
                      <span
                        v-for="(ch, idx) in verticalStage.rowP1"
                        :key="`p1-${idx}`"
                        class="m17-vcell"
                        :class="[
                          verticalStage.isTrailing && idx > verticalStage.coreRightIdx
                            ? 'is-zero-zone'
                            : ch
                              ? PLACE_COLS_STANDARD[idx]!.cellCls
                              : 'is-empty',
                          verticalStage.isTrailing && idx === verticalStage.coreRightIdx + 1
                            ? 'is-zero-divider'
                            : ''
                        ]"
                      >
                        <template v-if="verticalStage.p1Val !== undefined">{{ ch }}</template>
                        <template v-else-if="idx === verticalStage.coreRightIdx">?</template>
                      </span>
                    </div>
                    <div class="m17-vrow-caption">
                      <span>第一部分积（{{ verticalStage.truth.coreA }} × {{ verticalStage.truth.onesDigit }}）</span>
                      <span>{{ verticalStage.steps[0]?.alignBadge }}</span>
                    </div>
                  </div>

                  <!-- 第二部分积行（仅当 coreB >= 10 时展示，严格错开对齐十位） -->
                  <div
                    v-if="verticalStage.truth.hasTwoPartials"
                    class="m17-vrow-band"
                    :class="{
                      'is-active': !solved && verticalStage.currentStep.id === 'partial2',
                      'is-done': verticalStage.p2Val !== undefined
                    }"
                  >
                    <div class="m17-vgrid-row">
                      <span class="m17-vop-cell" aria-hidden="true">②</span>
                      <span
                        v-for="(ch, idx) in verticalStage.rowP2"
                        :key="`p2-${idx}`"
                        class="m17-vcell"
                        :class="[
                          verticalStage.isTrailing && idx > verticalStage.coreRightIdx
                            ? 'is-zero-zone'
                            : idx === verticalStage.coreRightIdx
                              ? 'is-placeholder-zero'
                              : ch
                                ? PLACE_COLS_STANDARD[idx]!.cellCls
                                : 'is-empty',
                          verticalStage.isTrailing && idx === verticalStage.coreRightIdx + 1
                            ? 'is-zero-divider'
                            : ''
                        ]"
                      >
                        <template v-if="idx === verticalStage.coreRightIdx">0</template>
                        <template v-else-if="verticalStage.p2Val !== undefined">{{ ch }}</template>
                        <template v-else-if="idx === verticalStage.coreRightIdx - 1">?</template>
                      </span>
                    </div>
                    <div class="m17-vrow-caption">
                      <span>第二部分积（{{ verticalStage.truth.coreA }} × {{ verticalStage.truth.tensDigit }}个十）</span>
                      <span>★ 末位必须对齐十位！</span>
                    </div>
                  </div>

                  <div class="m17-vrule" aria-hidden="true"></div>

                  <!-- 最终积行 -->
                  <div
                    class="m17-vrow-band"
                    :class="{
                      'is-active': !solved && verticalStage.currentStep.id === 'final',
                      'is-done': verticalStage.finalVal !== undefined
                    }"
                  >
                    <div class="m17-vgrid-row">
                      <span class="m17-vop-cell" aria-hidden="true">=</span>
                      <span
                        v-for="(ch, idx) in verticalStage.rowFinal"
                        :key="`fn-${idx}`"
                        class="m17-vcell"
                        :class="[
                          verticalStage.isTrailing && idx > verticalStage.coreRightIdx
                            ? 'is-zero-zone'
                            : ch
                              ? PLACE_COLS_STANDARD[idx]!.cellCls
                              : 'is-empty',
                          verticalStage.isTrailing && idx === verticalStage.coreRightIdx + 1
                            ? 'is-zero-divider'
                            : ''
                        ]"
                      >
                        <template v-if="verticalStage.finalVal !== undefined">{{ ch }}</template>
                        <template v-else-if="idx === 4">?</template>
                      </span>
                    </div>
                    <div class="m17-vrow-caption">
                      <span>
                        {{ verticalStage.isTrailing ? '最终积（别忘落末尾 0！）' : '最终积（两层对齐相加）' }}
                      </span>
                      <span>
                        {{
                          verticalStage.finalVal !== undefined
                            ? '全部对位完成 ✓'
                            : verticalStage.steps[verticalStage.steps.length - 1]?.alignBadge
                        }}
                      </span>
                    </div>
                  </div>
                </div>

                <!-- 竖式步骤指示条 -->
                <div class="m17-vstep-pills" aria-label="竖式分步进度">
                  <span
                    v-for="(st, idx) in verticalStage.steps"
                    :key="st.id"
                    class="m13-phase-chip"
                    :class="{
                      'is-done': vCompletedValues[st.id] !== undefined,
                      'is-current': !solved && idx === vStepIdx
                    }"
                  >
                    {{ vCompletedValues[st.id] !== undefined ? '✓' : idx + 1 }} {{ st.title }}
                  </span>
                </div>
              </div>
            </template>

            <!-- ==================== 专题二：积的变化规律与常见数量关系促销排雷 ==================== -->
            <template v-else-if="mulRuleStage">
              <!-- 场景 2A：因数倍增天平 SVG -->
              <template v-if="mulRuleStage.scene === 'factor-scale'">
                <svg
                  class="m17-rule-svg"
                  viewBox="0 0 560 220"
                  role="img"
                  :aria-label="`${activeLevel.title} 因数倍增天平示意图`"
                >
                  <!-- 底座与支柱 -->
                  <polygon points="280,152 246,204 314,204" fill="var(--m17-beam-fill)" opacity="0.22" />
                  <rect x="274" y="88" width="12" height="106" rx="6" fill="var(--m17-beam-fill)" />
                  <rect x="218" y="194" width="124" height="12" rx="6" fill="var(--m17-beam-fill)" />

                  <!-- 天平横梁 -->
                  <line
                    x1="88"
                    y1="96"
                    x2="472"
                    y2="96"
                    stroke="var(--m17-beam-fill)"
                    stroke-width="6"
                    stroke-linecap="round"
                  />
                  <circle cx="280" cy="96" r="10" fill="var(--m17-board-bg)" stroke="var(--m17-beam-fill)" stroke-width="4" />

                  <!-- 左盘：两个因数 -->
                  <rect
                    x="32"
                    y="24"
                    width="206"
                    height="64"
                    rx="16"
                    fill="var(--m17-pan-left-bg)"
                    stroke="var(--m17-pan-left-bd)"
                    stroke-width="2"
                  />
                  <text x="135" y="46" text-anchor="middle" font-size="12" font-weight="800" fill="var(--m13-svg-muted)">
                    {{ ruleScaleApplied ? '变化后的算式' : '已知原算式' }}
                  </text>
                  <text x="135" y="72" text-anchor="middle" font-size="22" font-weight="900" fill="var(--m13-svg-ink)">
                    {{
                      ruleScaleApplied
                        ? `${mulRuleStage.targetA} × ${mulRuleStage.targetB}`
                        : `${mulRuleStage.baseA} × ${mulRuleStage.baseB}`
                    }}
                  </text>

                  <!-- 右盘：积的变化（答题前严格显示 ? 不剧透） -->
                  <rect
                    x="322"
                    y="24"
                    width="206"
                    height="64"
                    rx="16"
                    fill="var(--m17-pan-right-bg)"
                    stroke="var(--m17-pan-right-bd)"
                    stroke-width="2"
                  />
                  <text x="425" y="46" text-anchor="middle" font-size="12" font-weight="800" fill="var(--m13-svg-muted)">
                    {{ ruleScaleApplied ? '对应的积' : '已知原积' }}
                  </text>
                  <text x="425" y="72" text-anchor="middle" font-size="22" font-weight="900" fill="var(--m13-svg-ink)">
                    {{
                      !ruleScaleApplied
                        ? mulRuleStage.baseA * mulRuleStage.baseB
                        : solved
                          ? activeLevel.answerValue
                          : '积 = ?'
                    }}
                  </text>

                  <!-- 因数变化倍率双徽章 -->
                  <g v-if="ruleScaleApplied">
                    <rect x="44" y="114" width="182" height="58" rx="14" fill="var(--m17-board-bg)" stroke="var(--m17-pan-left-bd)" stroke-dasharray="5 3" stroke-width="1.6" />
                    <text x="135" y="136" text-anchor="middle" font-size="12.5" font-weight="900" fill="var(--m13-svg-ink)">
                      因数① {{ mulRuleStage.baseA }} → {{ mulRuleStage.targetA }}（{{ mulRuleStage.changeALabel }}）
                    </text>
                    <text x="135" y="158" text-anchor="middle" font-size="12.5" font-weight="900" fill="var(--m13-svg-ink)">
                      因数② {{ mulRuleStage.baseB }} → {{ mulRuleStage.targetB }}（{{ mulRuleStage.changeBLabel }}）
                    </text>

                    <rect x="334" y="114" width="182" height="58" rx="14" fill="var(--m17-board-bg)" stroke="var(--m17-pan-right-bd)" stroke-dasharray="5 3" stroke-width="1.6" />
                    <text x="425" y="138" text-anchor="middle" font-size="12.5" font-weight="900" fill="var(--m13-svg-ink)">
                      天平提示：积随因数同步变
                    </text>
                    <text x="425" y="158" text-anchor="middle" font-size="12" font-weight="800" fill="var(--m13-svg-muted)">
                      原积 {{ mulRuleStage.baseA * mulRuleStage.baseB }} 跟着 {{ mulRuleStage.changeALabel }} / {{ mulRuleStage.changeBLabel }}
                    </text>
                  </g>
                </svg>

                <div class="m17-control-bar" role="group" aria-label="切换天平对比原算式与目标算式">
                  <button
                    type="button"
                    class="m17-tool-btn"
                    :class="{ 'is-active': !ruleScaleApplied }"
                    @click="toggleRuleScale(false)"
                  >
                    ⚖️ 查看原算式 {{ mulRuleStage.baseA }} × {{ mulRuleStage.baseB }}
                  </button>
                  <button
                    type="button"
                    class="m17-tool-btn"
                    :class="{ 'is-accent': ruleScaleApplied }"
                    @click="toggleRuleScale(true)"
                  >
                    ✨ 启动因数倍增对比 {{ mulRuleStage.targetA }} × {{ mulRuleStage.targetB }}
                  </button>
                </div>
              </template>

              <!-- 场景 2B：长方形面积随宽倍增伸缩板 SVG -->
              <template v-else-if="mulRuleStage.scene === 'area-scale'">
                <svg
                  class="m17-rule-svg"
                  viewBox="0 0 560 225"
                  role="img"
                  :aria-label="`${activeLevel.title} 长方形面积随宽倍增演示图`"
                >
                  <text x="280" y="22" text-anchor="middle" font-size="13" font-weight="900" fill="var(--m13-svg-ink)">
                    ← 长保持不变（长 × 宽 = 面积）→
                  </text>
                  <g v-for="bandIdx in areaMultiplier" :key="`band-${bandIdx}`">
                    <rect
                      x="70"
                      :y="34 + (bandIdx - 1) * 56"
                      width="360"
                      height="50"
                      rx="10"
                      :fill="bandIdx === 1 ? 'var(--m17-area-base-fill)' : 'var(--m17-area-ext-fill)'"
                      :stroke="bandIdx === 1 ? 'var(--m17-area-base-bd)' : 'var(--m17-area-ext-bd)'"
                      :stroke-dasharray="bandIdx === 1 ? undefined : '6 4'"
                      stroke-width="2"
                    />
                    <text
                      x="250"
                      :y="64 + (bandIdx - 1) * 56"
                      text-anchor="middle"
                      font-size="14"
                      font-weight="900"
                      fill="var(--m13-svg-ink)"
                    >
                      {{
                        bandIdx === 1
                          ? `原绿地：${mulRuleStage.baseArea} ${mulRuleStage.unitName}`
                          : `扩建第 ${bandIdx} 块：同样 ${mulRuleStage.baseArea} ${mulRuleStage.unitName}`
                      }}
                    </text>
                    <text
                      x="448"
                      :y="64 + (bandIdx - 1) * 56"
                      text-anchor="start"
                      font-size="12.5"
                      font-weight="800"
                      fill="var(--m13-svg-muted)"
                    >
                      宽 {{ mulRuleStage.baseWidth }} m
                    </text>
                  </g>
                  <text x="280" y="216" text-anchor="middle" font-size="13" font-weight="900" fill="var(--m13-svg-ink)">
                    当前总宽 = {{ mulRuleStage.baseWidth * areaMultiplier }} 米（原宽的 {{ areaMultiplier }} 倍）
                  </text>
                </svg>

                <div class="m17-control-bar" role="group" aria-label="拉宽长方形观察面积倍增">
                  <button
                    v-for="mult in [1, 2, 3]"
                    :key="mult"
                    type="button"
                    class="m17-tool-btn"
                    :class="{ 'is-active': areaMultiplier === mult }"
                    @click="setAreaMultiplier(mult)"
                  >
                    宽 {{ mulRuleStage.baseWidth * mult }} 米（{{ mult }} 倍）
                  </button>
                </div>
              </template>

              <!-- 场景 2C：往返行程轨道 SVG -->
              <template v-else-if="mulRuleStage.scene === 'speed-roundtrip'">
                <svg
                  class="m17-rule-svg"
                  viewBox="0 0 560 200"
                  role="img"
                  :aria-label="`${activeLevel.title} 往返行程示意图`"
                >
                  <!-- 起点与终点 -->
                  <circle cx="56" cy="98" r="24" fill="var(--m17-pan-left-bg)" stroke="var(--m17-road-go)" stroke-width="2.4" />
                  <text x="56" y="103" text-anchor="middle" font-size="12" font-weight="900" fill="var(--m13-svg-ink)">起点</text>
                  <circle cx="504" cy="98" r="24" fill="var(--m17-pan-right-bg)" stroke="var(--m17-road-back)" stroke-width="2.4" />
                  <text x="504" y="103" text-anchor="middle" font-size="12" font-weight="900" fill="var(--m13-svg-ink)">山区</text>

                  <!-- 去程轨道 -->
                  <g :opacity="tripViewMode === 'return' ? 0.35 : 1">
                    <line x1="88" y1="68" x2="468" y2="68" stroke="var(--m17-road-go)" stroke-width="6" stroke-linecap="round" />
                    <polygon points="462,59 476,68 462,77" fill="var(--m17-road-go)" />
                    <text x="280" y="48" text-anchor="middle" font-size="13.5" font-weight="900" fill="var(--m17-road-go)">
                      去程：{{ mulRuleStage.goSpeed }} {{ mulRuleStage.speedUnit }} × {{ mulRuleStage.goHours }} {{ mulRuleStage.timeUnit }} → 全长一样！
                    </text>
                  </g>

                  <!-- 返程轨道 -->
                  <g :opacity="tripViewMode === 'go' ? 0.35 : 1">
                    <line x1="472" y1="128" x2="92" y2="128" stroke="var(--m17-road-back)" stroke-width="6" stroke-linecap="round" stroke-dasharray="10 6" />
                    <polygon points="98,119 84,128 98,137" fill="var(--m17-road-back)" />
                    <text x="280" y="160" text-anchor="middle" font-size="13.5" font-weight="900" fill="var(--m17-road-back)">
                      返程：{{ mulRuleStage.returnSpeed }} {{ mulRuleStage.speedUnit }} × {{ solved ? activeLevel.answerValue : '?' }} {{ mulRuleStage.timeUnit }}
                    </text>
                  </g>

                  <text x="280" y="188" text-anchor="middle" font-size="12" font-weight="800" fill="var(--m13-svg-muted)">
                    关键关系：原路返回 → 去程路程 = 返程路程；时间 = 路程 ÷ 速度
                  </text>
                </svg>

                <div class="m17-control-bar" role="group" aria-label="切换查看去程与返程轨道">
                  <button
                    type="button"
                    class="m17-tool-btn"
                    :class="{ 'is-active': tripViewMode === 'go' }"
                    @click="setTripViewMode('go')"
                  >
                    🚚 看去程（先求总路程）
                  </button>
                  <button
                    type="button"
                    class="m17-tool-btn"
                    :class="{ 'is-active': tripViewMode === 'return' }"
                    @click="setTripViewMode('return')"
                  >
                    🏁 看返程（速度提至 {{ mulRuleStage.returnSpeed }}）
                  </button>
                  <button
                    type="button"
                    class="m17-tool-btn"
                    :class="{ 'is-accent': tripViewMode === 'both' }"
                    @click="setTripViewMode('both')"
                  >
                    🔁 往返路程等长对比
                  </button>
                </div>
              </template>

              <!-- 场景 2D：买三送一促销打包台 -->
              <template v-else-if="mulRuleStage.scene === 'promo-bundle'">
                <div class="m17-status-strip">
                  <span class="m13-pill is-sky">
                    已装 {{ promoPackCount }} 组 = 共拿走 {{ promoPackCount * (mulRuleStage.buyCount + mulRuleStage.freeCount) }} 本（目标 {{ mulRuleStage.needTotal }} 本）
                  </span>
                  <span class="m13-pill is-mint">
                    其中需付费 {{ promoPackCount * mulRuleStage.buyCount }} 本
                  </span>
                  <span class="m13-pill is-amber">
                    免费赠送 {{ promoPackCount * mulRuleStage.freeCount }} 本
                  </span>
                </div>

                <div class="m17-promo-grid" aria-label="买三送一打包图示">
                  <div v-for="gIdx in promoPackCount" :key="`pack-${gIdx}`" class="m17-promo-pack">
                    <strong style="font-size: 0.86rem">第 {{ gIdx }} 组礼包（共 {{ mulRuleStage.buyCount + mulRuleStage.freeCount }} 本）</strong>
                    <div class="m17-promo-items">
                      <span v-for="p in mulRuleStage.buyCount" :key="`paid-${gIdx}-${p}`" class="m17-promo-chip">
                        付费 {{ mulRuleStage.unitPrice }}元
                      </span>
                      <span v-for="f in mulRuleStage.freeCount" :key="`free-${gIdx}-${f}`" class="m17-promo-chip is-free">
                        赠 0元 🎁
                      </span>
                    </div>
                  </div>
                </div>

                <div class="m17-control-bar" role="group" aria-label="增减买三送一礼袋组数">
                  <button
                    type="button"
                    class="m17-tool-btn"
                    :disabled="promoPackCount <= 1"
                    @click="adjustPromoPacks(-1)"
                  >
                    − 减少 1 组
                  </button>
                  <button
                    type="button"
                    class="m17-tool-btn is-active"
                    :disabled="promoPackCount * (mulRuleStage.buyCount + mulRuleStage.freeCount) >= mulRuleStage.needTotal"
                    @click="adjustPromoPacks(1)"
                  >
                    + 装 1 组（付 {{ mulRuleStage.buyCount }} 得 {{ mulRuleStage.buyCount + mulRuleStage.freeCount }}）
                  </button>
                </div>
              </template>
            </template>

            <!-- ==================== 专题三：单/复式条形统计图互动画图读数 ==================== -->
            <template v-else-if="activeLevel.visual.kind === 'bar-chart' && barChartStage">
              <div class="m17-chart-wrap">
                <div class="m17-chart-header">
                  <h3 class="m17-chart-title">{{ barChartStage.v.chartTitle }}</h3>
                  <div class="m17-legend-row" aria-label="统计图图例">
                    <span class="m13-pill is-amber">
                      1 格 = {{ barChartStage.v.stepPerGrid }} {{ barChartStage.v.unit }}
                    </span>
                    <span
                      v-for="s in barChartStage.v.series"
                      :key="s.id"
                      class="m17-legend-item"
                    >
                      <span class="m17-legend-swatch" :class="`is-${s.tone}`" aria-hidden="true"></span>
                      {{ s.name }}
                    </span>
                  </div>
                </div>

                <svg
                  class="m17-chart-svg"
                  viewBox="0 0 620 292"
                  role="img"
                  :aria-label="`${barChartStage.v.chartTitle}，每 1 格代表 ${barChartStage.v.stepPerGrid} ${barChartStage.v.unit}`"
                >
                  <!-- 纵轴单位标题 -->
                  <text x="16" y="20" font-size="12" font-weight="900" fill="var(--m13-svg-muted)">
                    单位：{{ barChartStage.v.unit }}
                  </text>

                  <!-- 水平网格线与纵轴刻度 -->
                  <g v-for="tick in barChartStage.gridTicks" :key="`tk-${tick}`">
                    <line
                      :x1="CHART_LEFT"
                      :y1="barChartStage.valueToY(tick)"
                      :x2="CHART_RIGHT"
                      :y2="barChartStage.valueToY(tick)"
                      :stroke="tick === 0 ? 'var(--m17-chart-axis)' : 'var(--m17-chart-grid)'"
                      :stroke-width="tick === 0 ? 2.2 : 1.2"
                      :stroke-dasharray="tick === 0 ? undefined : '5 4'"
                    />
                    <text
                      :x="CHART_LEFT - 10"
                      :y="barChartStage.valueToY(tick) + 4"
                      text-anchor="end"
                      font-size="12"
                      font-weight="800"
                      fill="var(--m13-svg-ink)"
                    >
                      {{ tick }}
                    </text>
                  </g>

                  <!-- 纵轴主线 -->
                  <line
                    :x1="CHART_LEFT"
                    :y1="CHART_TOP - 8"
                    :x2="CHART_LEFT"
                    :y2="CHART_BOTTOM"
                    stroke="var(--m17-chart-axis)"
                    stroke-width="2.2"
                  />

                  <!-- 柱子与顶部数值 -->
                  <g v-for="bar in barChartStage.bars" :key="bar.key">
                    <rect
                      class="m17-bar-rect"
                      :x="bar.x"
                      :y="bar.y"
                      :width="bar.width"
                      :height="bar.height"
                      rx="6"
                      :fill="barFillVar(bar.tone)"
                      :stroke="bar.isEditable ? 'var(--m17-target-glow)' : barStrokeVar(bar.tone)"
                      :stroke-width="bar.isEditable ? 3 : 2"
                      :stroke-dasharray="bar.isEditable && !barTargetMatched ? '6 3' : undefined"
                    />
                    <text
                      :x="bar.x + bar.width / 2"
                      :y="Math.max(CHART_TOP + 12, bar.y - 8)"
                      text-anchor="middle"
                      font-size="12.5"
                      font-weight="900"
                      :fill="bar.isEditable ? 'var(--m17-target-glow)' : 'var(--m13-svg-ink)'"
                    >
                      {{ bar.value }}
                    </text>
                  </g>

                  <!-- 横轴分类名称 -->
                  <text
                    v-for="(catName, cIdx) in barChartStage.v.categories"
                    :key="`cat-${cIdx}`"
                    :x="CHART_LEFT + barChartStage.groupW * (cIdx + 0.5)"
                    :y="CHART_BOTTOM + 24"
                    text-anchor="middle"
                    font-size="13"
                    font-weight="900"
                    fill="var(--m13-svg-ink)"
                  >
                    {{ catName }}
                  </text>
                </svg>

                <!-- 互动补画目标柱控制台（role="group" + 大触控按钮，390px 友好） -->
                <div class="m17-bar-adjust-card">
                  <p class="m17-bar-adjust-prompt">
                    🎨 第 1 步（互动补画）：{{ barChartStage.v.targetEdit.prompt }}
                  </p>
                  <div
                    class="m17-bar-stepper"
                    role="group"
                    :aria-label="`调整 ${barChartStage.targetLabel} 柱子高度`"
                  >
                    <button
                      type="button"
                      class="m17-step-big-btn"
                      :disabled="solved || chartEditedValue <= 0"
                      @click="adjustChartBar(-1)"
                    >
                      − 降低 {{ barChartStage.v.stepPerGrid }} {{ barChartStage.v.unit }}
                    </button>

                    <div class="m17-bar-readout" aria-live="polite">
                      {{ barChartStage.targetLabel }}：{{ chartEditedValue }} {{ barChartStage.v.unit }}
                    </div>

                    <button
                      type="button"
                      class="m17-step-big-btn is-plus"
                      :disabled="solved || chartEditedValue >= barChartStage.v.maxGridValue"
                      @click="adjustChartBar(1)"
                    >
                      + 升高 {{ barChartStage.v.stepPerGrid }} {{ barChartStage.v.unit }}
                    </button>
                  </div>

                  <div class="m17-status-strip">
                    <span class="m13-pill" :class="barTargetMatched ? 'is-mint' : 'is-violet'">
                      {{
                        barTargetMatched
                          ? `✓ 补画准确（${chartEditedValue} ${barChartStage.v.unit} = ${chartEditedValue / barChartStage.v.stepPerGrid} 格），可以回答下方问题啦！`
                          : `当前占 ${chartEditedValue / barChartStage.v.stepPerGrid} 格，请调到 ${barChartStage.v.targetEdit.targetValue} ${barChartStage.v.unit}`
                      }}
                    </span>
                    <button
                      v-if="!solved && chartEditedValue !== barChartStage.v.targetEdit.initialValue"
                      type="button"
                      class="m17-tool-btn"
                      @click="resetChartBar"
                    >
                      ↺ 复原柱子
                    </button>
                  </div>
                </div>
              </div>
            </template>
          </div>

          <!-- ==================== 作答互动区 ==================== -->
          <div>
            <p class="m13-stage-heading">{{ activeLevel.questionPrompt }}</p>
          </div>

          <!-- 模式 A：专题一竖式分步小键盘 -->
          <template v-if="activeLevel.answerMode === 'vertical-steps' && verticalStage">
            <div v-if="!solved" class="m13-banner is-hint" role="status" aria-live="polite">
              <strong>当前步骤 · {{ verticalStage.currentStep.title }}：</strong>
              {{ verticalStage.currentStep.prompt }}
            </div>

            <MathNumericKeypad
              :model-value="vKeypadInput"
              :label="verticalStage.currentStep.title"
              :placeholder="verticalStage.currentStep.placeholder"
              :disabled="solved"
              :invalid="Boolean(vAnswerCheck && !vAnswerCheck.ok)"
              :allow-decimal="false"
              submit-label="填入对位板"
              :input-id="`mulchart-vpad-${activeLevel.id}`"
              @update:model-value="handleVerticalInputUpdate"
              @submit="submitVerticalStep"
            />

            <div
              v-if="vAnswerCheck && !vAnswerCheck.ok"
              class="m13-banner is-warn"
              role="status"
              aria-live="polite"
            >
              {{ vAnswerCheck.feedback }}
            </div>
          </template>

          <!-- 模式 B：4 选 1 点选作答（专题二全 5 关 & 专题三 2 关） -->
          <template v-else-if="activeLevel.answerMode === 'choice' && activeLevel.choiceOptions">
            <div class="m17-choice-grid" role="radiogroup" aria-label="四选一答题区">
              <button
                v-for="(opt, oIdx) in activeLevel.choiceOptions"
                :key="opt.id"
                type="button"
                role="radio"
                class="m13-option-btn"
                :class="{
                  'is-correct': solved && opt.isCorrect,
                  'is-wrong': !solved && selectedChoiceId === opt.id && choiceIsWrong
                }"
                :aria-checked="selectedChoiceId === opt.id"
                :disabled="solved"
                @click="chooseOption(opt)"
              >
                <div class="m13-option-head">
                  <span class="m13-option-tag">{{ choiceLetter(oIdx) }}</span>
                  <span>{{ opt.label }}</span>
                </div>
              </button>
            </div>

            <div
              v-if="choiceFeedback"
              class="m13-banner"
              :class="solved ? 'is-good' : 'is-warn'"
              role="status"
              aria-live="polite"
            >
              {{ choiceFeedback }}
            </div>
          </template>

          <!-- 模式 C：统计图单步数字小键盘作答（专题三 3 关） -->
          <template v-else-if="activeLevel.answerMode === 'keypad'">
            <MathNumericKeypad
              :model-value="chartKeypadInput"
              :label="activeLevel.keypadLabel || '请输入结果'"
              :unit="activeLevel.keypadUnit || ''"
              :placeholder="activeLevel.keypadPlaceholder || '点击下方数字输入'"
              :disabled="solved"
              :invalid="Boolean(chartAnswerCheck && !chartAnswerCheck.ok)"
              :allow-decimal="false"
              submit-label="提交验证"
              :input-id="`mulchart-kpad-${activeLevel.id}`"
              @update:model-value="handleChartKeypadUpdate"
              @submit="submitChartKeypad"
            />

            <div
              v-if="chartAnswerCheck && !chartAnswerCheck.ok"
              class="m13-banner is-warn"
              role="status"
              aria-live="polite"
            >
              {{ chartAnswerCheck.feedback }}
            </div>
          </template>

          <!-- ==================== 两级按需锦囊（绝不剧透答案） ==================== -->
          <div v-if="!solved" class="m13-action-row">
            <button type="button" class="btn btn-soft m13-btn" @click="openNextHint">
              <template v-if="hintTier === 0">💡 一级锦囊：方向线索</template>
              <template v-else-if="hintTier === 1">🧭 二级锦囊：分步拆解</template>
              <template v-else>收起锦囊</template>
            </button>
          </div>

          <div v-if="!solved && hintTier >= 1" class="m17-hint-stack" role="note">
            <div class="m17-hint-card">
              <strong>💡 一级锦囊（方向线索）：</strong>{{ activeLevel.hints[0] }}
            </div>
            <div v-if="hintTier >= 2" class="m17-hint-card is-level2">
              <strong>🧭 二级锦囊（分步拆解）：</strong>{{ activeLevel.hints[1] }}
            </div>
          </div>
        </section>

        <!-- ==================== 过关规律复盘 ==================== -->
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
