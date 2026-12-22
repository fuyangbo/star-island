<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import '../styles/math-v13.css';
import MathNumericKeypad from './MathNumericKeypad.vue';
import {
  THINKING_MODEL_CATEGORIES,
  THINKING_MODEL_LEVELS,
  evaluateThinkingModelAnswer,
  solveChickenRabbitTruth,
  type ThinkingAnswerCheck,
  type ThinkingModelCategory,
  type ThinkingModelLevel,
  type ThinkingStep1Option
} from '../data/thinkingModelLevels';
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

type CategoryFilter = 'all' | ThinkingModelCategory;

const selectedCategory = ref<CategoryFilter>('all');
const activeLevelId = ref<string | null>(null);
const localCompletedSet = ref<Set<string>>(new Set());

// 单关交互态
const showAssist = ref<boolean>(false);
const selectedOptionId = ref<string | null>(null);
const step1Verified = ref<boolean>(false);
const step1Feedback = ref<string>('');
const answerInput = ref<string>('');
const answerCheck = ref<ThinkingAnswerCheck | null>(null);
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
  THINKING_MODEL_LEVELS.filter((lvl) => completedIdSet.value.has(lvl.id)).length
);

const filteredLevels = computed<ThinkingModelLevel[]>(() => {
  if (selectedCategory.value === 'all') {
    return [...THINKING_MODEL_LEVELS];
  }
  return THINKING_MODEL_LEVELS.filter((lvl) => lvl.category === selectedCategory.value);
});

const activeLevel = computed<ThinkingModelLevel | null>(() => {
  if (!activeLevelId.value) return null;
  return THINKING_MODEL_LEVELS.find((lvl) => lvl.id === activeLevelId.value) ?? null;
});

const nextLevel = computed<ThinkingModelLevel | null>(() => {
  if (!activeLevel.value) return null;
  const list =
    filteredLevels.value.length > 0 ? filteredLevels.value : [...THINKING_MODEL_LEVELS];
  const idx = list.findIndex((lvl) => lvl.id === activeLevel.value?.id);
  if (idx >= 0 && idx + 1 < list.length) {
    return list[idx + 1] ?? null;
  }
  const allIdx = THINKING_MODEL_LEVELS.findIndex((lvl) => lvl.id === activeLevel.value?.id);
  if (allIdx >= 0 && allIdx + 1 < THINKING_MODEL_LEVELS.length) {
    return THINKING_MODEL_LEVELS[allIdx + 1] ?? null;
  }
  return null;
});

function categoryCount(cat: CategoryFilter): number {
  if (cat === 'all') return THINKING_MODEL_LEVELS.length;
  return THINKING_MODEL_LEVELS.filter((lvl) => lvl.category === cat).length;
}

function categoryBadgeClass(cat: ThinkingModelCategory): string {
  switch (cat) {
    case 'chicken-rabbit':
      return 'is-amber';
    case 'average-bar':
      return 'is-sky';
    case 'optimize-plan':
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

function openLevel(lvl: ThinkingModelLevel) {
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
  lvl: ThinkingModelLevel,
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

function chooseStep1Option(opt: ThinkingStep1Option) {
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

  const check = evaluateThinkingModelAnswer(lvl, answerInput.value);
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

// ==================== 教具 1：鸡兔假设变身舞台几何计算 ====================
const chickenRabbitStage = computed(() => {
  const v = activeLevel.value?.visual;
  if (!v || v.kind !== 'chicken-rabbit') return null;

  const truth = solveChickenRabbitTruth(v);
  const cols = v.totalCount <= 6 ? v.totalCount : Math.ceil(v.totalCount / 2);
  const rows = v.totalCount <= 6 ? 1 : 2;
  const cardW = cols >= 6 ? 62 : 70;
  const cardH = 44;
  const gapX = 8;
  const gapY = 8;
  const totalW = cols * cardW + (cols - 1) * gapX;
  const startX = Math.round((460 - totalW) / 2);
  const startY = rows === 1 ? 56 : 44;

  const cards = Array.from({ length: v.totalCount }, (_, idx) => {
    const r = Math.floor(idx / cols);
    const c = idx % cols;
    const x = startX + c * (cardW + gapX);
    const y = startY + r * (cardH + gapY);

    // 通关后揭示真实组成：前 highCount 为高值项，后 lowCount 为低值项
    const isRealHigh = idx < truth.highCount;
    const isAssumedHigh = v.assumeMode === 'high';
    const role: 'unknown' | 'high' | 'low' = solved.value
      ? isRealHigh
        ? 'high'
        : 'low'
      : showAssist.value
        ? isAssumedHigh
          ? 'high'
          : 'low'
        : 'unknown';

    const emoji =
      role === 'unknown' ? '❓' : role === 'high' ? v.highEmoji : v.lowEmoji;
    const badgeVal =
      role === 'unknown'
        ? `#${idx + 1}`
        : role === 'high'
          ? v.lowValue < 0
            ? `+${v.highValue}`
            : `${v.highValue}`
          : v.lowValue < 0
            ? `${v.lowValue}`
            : `${v.lowValue}`;

    return { idx, x, y, w: cardW, h: cardH, role, emoji, badgeVal };
  });

  // 底部总量对比条（按最大值归一化到 280px 宽）
  const maxBarVal = Math.max(v.totalValue, truth.assumedTotal, 1);
  const barMaxW = 248;
  const assumedBarW = Math.max(24, Math.round((truth.assumedTotal / maxBarVal) * barMaxW));
  const actualBarW = Math.max(24, Math.round((v.totalValue / maxBarVal) * barMaxW));
  const diffStartX = 118 + Math.min(assumedBarW, actualBarW);
  const diffW = Math.max(14, Math.abs(actualBarW - assumedBarW));

  const assumedShortLabel =
    v.assumeMode === 'low' ? `全当${v.lowLabel}` : `全当${v.highLabel}`;
  const diffHintText =
    v.lowValue < 0
      ? `每换 1 ${v.unitCountLabel}${v.lowLabel}，共差 ${v.highValue} + ${Math.abs(v.lowValue)} = ${truth.diffPerSwap} ${v.unitValueLabel}`
      : `每换 1 ${v.unitCountLabel}${v.highLabel}，多 ${v.highValue} − ${v.lowValue} = ${truth.diffPerSwap} ${v.unitValueLabel}`;

  return {
    v,
    truth,
    cards,
    assumedBarW,
    actualBarW,
    diffStartX,
    diffW,
    assumedShortLabel,
    diffHintText,
    barBaseY: rows === 1 ? 132 : 154
  };
});

// ==================== 教具 2A：平均数单组移多补少柱状图 ====================
const averageSingleStage = computed(() => {
  const v = activeLevel.value?.visual;
  if (!v || v.kind !== 'average-single') return null;

  const answerVal = activeLevel.value?.answerValue ?? 0;
  const knownVals = v.items
    .map((it) => it.value)
    .filter((val): val is number => val !== null);

  // 真实平齐线（注意：find-avg 仅用于视觉线定位，绝不在 !solved 时显示数字）
  const trueAvg =
    v.mode === 'find-avg'
      ? knownVals.reduce((s, x) => s + x, 0) / v.items.length
      : (v.knownAvg ?? 0);

  const allPositiveVals = [...knownVals, trueAvg, solved.value ? answerVal : trueAvg * 1.08];
  const minVal = Math.min(...allPositiveVals);
  const maxVal = Math.max(...allPositiveVals);

  // 为高分值（如 85..95）使用舒适视觉基线，让柱高差异清晰易辨
  const baseline = minVal > 40 ? Math.floor((minVal - 8) / 5) * 5 : 0;
  const ceiling = Math.ceil((maxVal + (maxVal - baseline) * 0.22) / 2) * 2;
  const span = Math.max(ceiling - baseline, 4);

  const chartTop = 44;
  const chartBottom = 194;
  const chartH = chartBottom - chartTop;
  const toY = (val: number) =>
    Number((chartBottom - ((val - baseline) / span) * chartH).toFixed(1));

  const avgY = toY(trueAvg);
  const count = v.items.length;
  const barW = count >= 5 ? 52 : 62;
  const gap = count >= 5 ? 24 : 34;
  const totalW = count * barW + (count - 1) * gap;
  const startX = Math.round((460 - totalW) / 2);

  const fillToken =
    v.barTone === 'mint'
      ? 'var(--m13-bar-a-fill)'
      : v.barTone === 'sky'
        ? 'var(--m13-bar-b-fill)'
        : 'var(--m13-net-amber-bg)';
  const strokeToken =
    v.barTone === 'mint'
      ? 'var(--m13-bar-a-stroke)'
      : v.barTone === 'sky'
        ? 'var(--m13-bar-b-stroke)'
        : 'var(--m13-net-amber-bd)';

  const bars = v.items.map((item, idx) => {
    const x = startX + idx * (barW + gap);
    const isUnknown = item.value === null;
    const displayVal = isUnknown ? (solved.value ? answerVal : null) : item.value;
    const topY = displayVal !== null ? toY(displayVal) : toY(trueAvg * 1.02);
    const barH = Math.max(12, chartBottom - topY);

    // 溢出块（高于平均线的部分）与缺口块（低于平均线的部分）
    const hasOverflow = displayVal !== null && displayVal > trueAvg;
    const overflowY = topY;
    const overflowH = hasOverflow ? Math.max(4, avgY - topY) : 0;

    const hasDeficit = displayVal !== null && displayVal < trueAvg;
    const deficitY = avgY;
    const deficitH = hasDeficit ? Math.max(4, topY - avgY) : 0;

    const delta = displayVal !== null ? Number((displayVal - trueAvg).toFixed(1)) : null;

    return {
      idx,
      label: item.label,
      x,
      cx: x + barW / 2,
      w: barW,
      isUnknown,
      displayVal,
      topY,
      barH,
      hasOverflow,
      overflowY,
      overflowH,
      hasDeficit,
      deficitY,
      deficitH,
      delta
    };
  });

  const avgLineLabel =
    v.mode === 'find-avg'
      ? solved.value
        ? `平齐线 = ${activeLevel.value?.answerText} ${v.unitLabel}`
        : '平齐线 = ?'
      : `${v.mode === 'target-fill' ? '目标平均线' : '已知平均线'} ${v.knownAvg} ${v.unitLabel}`;

  return {
    v,
    baseline,
    chartTop,
    chartBottom,
    avgY,
    avgLineLabel,
    fillToken,
    strokeToken,
    bars
  };
});

// ==================== 教具 2B：两组人数不等对比柱状图 ====================
const averageCompareStage = computed(() => {
  const v = activeLevel.value?.visual;
  if (!v || v.kind !== 'average-compare') return null;

  const sumA = v.groupAValues.reduce((a, b) => a + b, 0);
  const sumB = v.groupBValues.reduce((a, b) => a + b, 0);
  const avgA = sumA / v.groupAValues.length;
  const avgB = sumB / v.groupBValues.length;

  const maxVal = Math.max(...v.groupAValues, ...v.groupBValues) + 4;
  const chartTop = 52;
  const chartBottom = 194;
  const chartH = chartBottom - chartTop;
  const toY = (val: number) => Number((chartBottom - (val / maxVal) * chartH).toFixed(1));

  const barsA = v.groupAValues.map((val, idx) => {
    const x = 32 + idx * 46;
    const topY = toY(val);
    return {
      idx,
      val,
      x,
      cx: x + 17,
      w: 34,
      topY,
      h: chartBottom - topY,
      overflowH: val > avgA ? Math.max(3, toY(avgA) - topY) : 0
    };
  });

  const barsB = v.groupBValues.map((val, idx) => {
    const x = 266 + idx * 54;
    const topY = toY(val);
    return {
      idx,
      val,
      x,
      cx: x + 19,
      w: 38,
      topY,
      h: chartBottom - topY,
      overflowH: val > avgB ? Math.max(3, toY(avgB) - topY) : 0
    };
  });

  return {
    v,
    sumA,
    sumB,
    avgA,
    avgB,
    avgAY: toY(avgA),
    avgBY: toY(avgB),
    chartBottom,
    barsA,
    barsB
  };
});

// ==================== 教具 2C：复式条形统计图 ====================
const groupedBarStage = computed(() => {
  const v = activeLevel.value?.visual;
  if (!v || v.kind !== 'grouped-bar') return null;

  const maxVal =
    Math.max(...v.groups.flatMap((g) => [g.valueA, g.valueB])) + 5;
  const chartTop = 50;
  const chartBottom = 196;
  const chartH = chartBottom - chartTop;
  const toY = (val: number) => Number((chartBottom - (val / maxVal) * chartH).toFixed(1));

  const groups = v.groups.map((g, idx) => {
    const baseX = 52 + idx * 134;
    const w = 40;
    const xA = baseX;
    const xB = baseX + w + 8;
    const yA = toY(g.valueA);
    const yB = toY(g.valueB);
    const diff = g.valueB - g.valueA;
    const isBHigher = diff >= 0;
    const diffRectX = isBHigher ? xB : xA;
    const diffRectY = isBHigher ? yB : yA;
    const diffRectH = Math.abs(yA - yB);
    const diffTag = isBHigher
      ? `${v.seriesBLabel}多 ${Math.abs(diff)}`
      : `${v.seriesALabel}多 ${Math.abs(diff)}`;

    return {
      idx,
      label: g.label,
      valueA: g.valueA,
      valueB: g.valueB,
      xA,
      xB,
      w,
      yA,
      hA: chartBottom - yA,
      yB,
      hB: chartBottom - yB,
      centerX: baseX + w + 4,
      isBHigher,
      diffRectX,
      diffRectY,
      diffRectH,
      diffTag
    };
  });

  return { v, chartBottom, groups };
});

// ==================== 教具 3A：沏茶并行甘特时间轴 ====================
const teaGanttStage = computed(() => {
  const v = activeLevel.value?.visual;
  if (!v || v.kind !== 'tea-gantt') return null;

  const allSerial = [...v.serialBefore, v.mainStep, ...v.parallelSteps, ...v.serialAfter];
  const totalSerialMins = allSerial.reduce((s, item) => s + item.mins, 0);
  const scaleX = 396 / totalSerialMins;
  const startX = 32;

  // 串行布局坐标
  let cursor = 0;
  const serialBlocks = allSerial.map((item, idx) => {
    const x = startX + cursor * scaleX;
    const w = Math.max(24, item.mins * scaleX - 3);
    cursor += item.mins;
    const isParallelable = v.parallelSteps.some((p) => p.name === item.name);
    const isMain = item.name === v.mainStep.name;
    return { idx, ...item, x, w, isParallelable, isMain };
  });

  // 并行统筹布局坐标（按主线时间展开，更舒展）
  const mainLine = [...v.serialBefore, v.mainStep, ...v.serialAfter];
  const mainTotalMins = mainLine.reduce((s, item) => s + item.mins, 0);
  const optScaleX = 396 / mainTotalMins;

  let optCursor = 0;
  let mainStepStartX = startX;
  const mainBlocks = mainLine.map((item, idx) => {
    const x = startX + optCursor * optScaleX;
    const w = Math.max(30, item.mins * optScaleX - 4);
    if (item.name === v.mainStep.name) {
      mainStepStartX = x;
    }
    optCursor += item.mins;
    return { idx, ...item, x, w, isMain: item.name === v.mainStep.name };
  });

  let parCursor = 0;
  const parallelBlocks = v.parallelSteps.map((item, idx) => {
    const x = mainStepStartX + parCursor * optScaleX;
    const w = Math.max(38, item.mins * optScaleX - 4);
    parCursor += item.mins;
    return { idx, ...item, x, w };
  });

  return {
    v,
    totalSerialMins,
    serialBlocks,
    mainBlocks,
    parallelBlocks,
    mainStepStartX,
    mainStepWidth: v.mainStep.mins * optScaleX - 4
  };
});

// ==================== 教具 3B：烙饼交替甘特时间轴 ====================
const pancakeGanttStage = computed(() => {
  const v = activeLevel.value?.visual;
  if (!v || v.kind !== 'pancake-gantt') return null;

  const isOptimal = showAssist.value || solved.value;
  const rounds = isOptimal
    ? v.optimalRounds.map(([s1, s2], idx) => ({
        idx,
        slot1: s1,
        slot2: s2 as string | null
      }))
    : v.naiveRounds.map(([s1, s2], idx) => ({
        idx,
        slot1: s1,
        slot2: s2
      }));

  const count = rounds.length;
  const leftLabelW = 66;
  const availW = 374;
  const gap = 8;
  const colW = Math.min(82, Math.floor((availW - (count - 1) * gap) / count));
  const totalW = count * colW + (count - 1) * gap;
  const startX = leftLabelW + Math.round((availW - totalW) / 2);

  return {
    v,
    isOptimal,
    rounds: rounds.map((r, i) => ({
      ...r,
      x: startX + i * (colW + gap),
      w: colW
    }))
  };
});

// ==================== 教具 3C：排队接水甘特时间轴 ====================
const queueGanttStage = computed(() => {
  const v = activeLevel.value?.visual;
  if (!v || v.kind !== 'queue-gantt') return null;

  const isOptimal = showAssist.value || solved.value;
  const ordered = isOptimal
    ? [...v.people].sort((a, b) => a.mins - b.mins)
    : [...v.people];

  const totalMins = ordered.reduce((s, p) => s + p.mins, 0);
  const startX = 68;
  const trackW = 292;
  const scale = trackW / totalMins;

  let elapsed = 0;
  const rows = ordered.map((p, idx) => {
    const waitStart = startX;
    const waitW = Math.round(elapsed * scale);
    const activeX = startX + waitW;
    const activeW = Math.max(24, Math.round(p.mins * scale));
    const finishTime = elapsed + p.mins;
    const waitTime = elapsed;
    elapsed = finishTime;

    return {
      idx,
      name: p.name,
      mins: p.mins,
      y: 66 + idx * 42,
      waitStart,
      waitW,
      activeX,
      activeW,
      waitTime,
      finishTime,
      peopleExperiencing: ordered.length - idx
    };
  });

  // 顶部每段同时经历人数标注
  let segStart = startX;
  const segments = ordered.map((p, idx) => {
    const w = Math.round(p.mins * scale);
    const seg = {
      idx,
      x: segStart,
      w,
      cx: segStart + w / 2,
      mins: p.mins,
      count: ordered.length - idx
    };
    segStart += w;
    return seg;
  });

  return { v, isOptimal, rows, segments, startX };
});
</script>

<template>
  <section class="m13-shell" aria-label="四年级思维模型与统计实验室">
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
                人教版四下 U8/U9 + 四上 U8 经典思维模型 · {{ THINKING_MODEL_LEVELS.length }} 关交互教具
              </p>
              <h2 class="m13-title">四年级思维模型与统计实验室</h2>
            </div>
          </div>

          <div class="m13-topbar-stats">
            <span class="m13-pill is-mint">
              已攻克 {{ completedCount }} / {{ THINKING_MODEL_LEVELS.length }} 关
            </span>
          </div>
        </div>

        <p class="m13-subtitle">
          {{ activeChildName }}，用「假设变身舞台」秒破鸡兔同笼，用「移多补少柱状图」玩转平均数与复式条形图，再用「并行甘特轴」掌控沏茶烙饼与排队统筹！
        </p>

        <div class="m13-filter-stack">
          <div class="m13-filter-row" role="tablist" aria-label="按思维模型主题筛选">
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
              v-for="cat in THINKING_MODEL_CATEGORIES"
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

    <!-- ==================== 视图 B：单关三步思维实验 ==================== -->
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
                <span class="m13-pill is-mint">★ +{{ activeLevel.stars }}</span>
              </div>
              <h2 class="m13-title tml-level-heading">{{ activeLevel.title }}</h2>
            </div>
          </div>

          <button type="button" class="btn btn-soft m13-btn" @click="resetCurrentLevel">
            ↺ 重置教具
          </button>
        </div>

        <!-- 三步进度条 -->
        <div class="m13-step-indicator" aria-label="思维模型探究步骤">
          <span
            class="m13-phase-chip"
            :class="{ 'is-current': !step1Verified, 'is-done': step1Verified }"
          >
            {{ step1Verified ? '✓' : '1' }} 第 1 步：思维策略辨识
          </span>
          <span
            class="m13-phase-chip"
            :class="{ 'is-current': step1Verified && !solved, 'is-done': solved }"
          >
            {{ solved ? '✓' : '2' }} 第 2 步：数字键盘精确作答
          </span>
          <span class="m13-phase-chip" :class="{ 'is-done': solved }">
            {{ solved ? '✓' : '3' }} 模型通解复盘
          </span>
        </div>

        <div class="m13-story-box">
          {{ activeLevel.story }}
        </div>

        <!-- 可视化思维模型交互舞台 -->
        <section class="m13-stage-panel" aria-label="思维模型交互教具舞台">
          <div class="m13-visual-box">
            <div class="m13-ribbon" :class="{ 'is-solved': solved }">
              <template v-if="solved">★ 验证通过：{{ activeLevel.verifiedFormula }}</template>
              <template v-else>{{ activeLevel.cardPreview }}</template>
            </div>

            <!-- ==================== 教具 1：鸡兔同笼假设变身舞台 ==================== -->
            <svg
              v-if="activeLevel.visual.kind === 'chicken-rabbit' && chickenRabbitStage"
              class="m13-svg"
              viewBox="0 0 460 250"
              role="img"
              :aria-label="`${activeLevel.title}鸡兔假设变身舞台`"
            >
              <!-- 顶部条件速览条 -->
              <rect
                x="18"
                y="8"
                width="424"
                height="26"
                rx="13"
                fill="var(--m13-svg-badge-bg)"
                stroke="var(--m13-cell-stroke)"
                stroke-width="1.2"
              />
              <text x="230" y="25" text-anchor="middle" class="m13-svg-sub">
                {{ chickenRabbitStage.v.lowEmoji }} {{ chickenRabbitStage.v.lowLabel }}
                ({{ chickenRabbitStage.v.lowValue > 0 ? chickenRabbitStage.v.lowValue : chickenRabbitStage.v.lowValue }}{{ chickenRabbitStage.v.unitValueLabel }})
                vs
                {{ chickenRabbitStage.v.highEmoji }} {{ chickenRabbitStage.v.highLabel }}
                ({{ chickenRabbitStage.v.lowValue < 0 ? '+' : '' }}{{ chickenRabbitStage.v.highValue }}{{ chickenRabbitStage.v.unitValueLabel }})
                · 共 {{ chickenRabbitStage.v.totalCount }}{{ chickenRabbitStage.v.unitCountLabel }}
              </text>

              <!-- 动物/道具变身网格 -->
              <g v-for="card in chickenRabbitStage.cards" :key="`cr-card-${card.idx}`">
                <rect
                  :x="card.x"
                  :y="card.y"
                  :width="card.w"
                  :height="card.h"
                  rx="11"
                  class="tml-cr-card"
                  :class="`is-${card.role}`"
                />
                <text
                  :x="card.x + card.w * 0.34"
                  :y="card.y + 28"
                  text-anchor="middle"
                  font-size="18"
                >
                  {{ card.emoji }}
                </text>
                <text
                  :x="card.x + card.w * 0.72"
                  :y="card.y + 26"
                  text-anchor="middle"
                  font-size="11.5"
                  font-weight="900"
                  fill="var(--m13-svg-ink)"
                >
                  {{ card.badgeVal }}
                </text>
              </g>

              <!-- 底部假设总量 vs 实际总量 差值对比条 -->
              <g v-if="showAssist || solved">
                <!-- 假设总量条 -->
                <text
                  x="110"
                  :y="chickenRabbitStage.barBaseY + 15"
                  text-anchor="end"
                  class="m13-svg-sub"
                >
                  {{ chickenRabbitStage.assumedShortLabel }}
                </text>
                <rect
                  x="118"
                  :y="chickenRabbitStage.barBaseY"
                  :width="chickenRabbitStage.assumedBarW"
                  height="22"
                  rx="6"
                  fill="var(--m13-bar-b-fill)"
                  stroke="var(--m13-bar-b-stroke)"
                  stroke-width="1.8"
                  class="m13-svg-bar-animate"
                />
                <text
                  :x="118 + chickenRabbitStage.assumedBarW + 6"
                  :y="chickenRabbitStage.barBaseY + 15"
                  text-anchor="start"
                  class="m13-svg-caption"
                >
                  {{ chickenRabbitStage.truth.assumedTotal }}
                </text>

                <!-- 实际总量条 -->
                <text
                  x="110"
                  :y="chickenRabbitStage.barBaseY + 45"
                  text-anchor="end"
                  class="m13-svg-sub"
                >
                  实际总量
                </text>
                <rect
                  x="118"
                  :y="chickenRabbitStage.barBaseY + 30"
                  :width="chickenRabbitStage.actualBarW"
                  height="22"
                  rx="6"
                  fill="var(--m13-bar-a-fill)"
                  stroke="var(--m13-bar-a-stroke)"
                  stroke-width="1.8"
                  class="m13-svg-bar-animate"
                />
                <text
                  :x="118 + chickenRabbitStage.actualBarW + 6"
                  :y="chickenRabbitStage.barBaseY + 45"
                  text-anchor="start"
                  class="m13-svg-caption"
                >
                  {{ chickenRabbitStage.v.totalValue }}
                </text>

                <!-- 高亮差值脚数/分数条（不剧透商/答案） -->
                <rect
                  :x="chickenRabbitStage.diffStartX"
                  :y="chickenRabbitStage.v.assumeMode === 'low' ? chickenRabbitStage.barBaseY : chickenRabbitStage.barBaseY + 30"
                  :width="chickenRabbitStage.diffW"
                  height="22"
                  rx="6"
                  fill="var(--m13-net-amber-bg)"
                  stroke="var(--m13-guide-accent)"
                  stroke-width="2"
                  stroke-dasharray="4 3"
                />
                <text
                  :x="chickenRabbitStage.diffStartX + chickenRabbitStage.diffW / 2"
                  :y="(chickenRabbitStage.v.assumeMode === 'low' ? chickenRabbitStage.barBaseY : chickenRabbitStage.barBaseY + 30) + 15"
                  text-anchor="middle"
                  font-size="11"
                  font-weight="900"
                  fill="var(--m13-guide-ink)"
                >
                  差{{ chickenRabbitStage.truth.totalDiff }}
                </text>

                <!-- 底部单次替换差说明（绝不剧透最终答案） -->
                <rect
                  x="30"
                  y="218"
                  width="400"
                  height="24"
                  rx="12"
                  fill="var(--m13-svg-badge-bg)"
                  stroke="var(--m13-guide-accent)"
                  stroke-width="1.4"
                />
                <text x="230" y="234" text-anchor="middle" class="m13-svg-sub">
                  总差值 {{ chickenRabbitStage.truth.totalDiff }} {{ chickenRabbitStage.v.unitValueLabel }} · {{ chickenRabbitStage.diffHintText }}
                </text>
              </g>

              <g v-else>
                <rect
                  x="42"
                  y="184"
                  width="376"
                  height="34"
                  rx="14"
                  fill="var(--m13-svg-badge-bg)"
                  stroke="var(--m13-cell-stroke)"
                  stroke-width="1.4"
                  stroke-dasharray="5 4"
                />
                <text x="230" y="205" text-anchor="middle" class="m13-svg-sub">
                  点击下方变身按钮，把 {{ chickenRabbitStage.v.totalCount }} {{ chickenRabbitStage.v.unitCountLabel }}全部统一假设，对比相差的总差值！
                </text>
              </g>
            </svg>

            <!-- ==================== 教具 2A：平均数单组移多补少柱状图 ==================== -->
            <svg
              v-else-if="activeLevel.visual.kind === 'average-single' && averageSingleStage"
              class="m13-svg"
              viewBox="0 0 460 245"
              role="img"
              :aria-label="`${activeLevel.title}移多补少柱状图`"
            >
              <!-- 背景参考横线 -->
              <line x1="36" y1="64" x2="424" y2="64" stroke="var(--m13-stage-grid)" stroke-width="1.2" />
              <line x1="36" y1="108" x2="424" y2="108" stroke="var(--m13-stage-grid)" stroke-width="1.2" />
              <line x1="36" y1="152" x2="424" y2="152" stroke="var(--m13-stage-grid)" stroke-width="1.2" />
              <!-- 基线 X 轴 -->
              <line x1="36" y1="194" x2="424" y2="194" stroke="var(--m13-svg-ink)" stroke-width="2" />

              <!-- 积木柱条 -->
              <g v-for="bar in averageSingleStage.bars" :key="`avg-b-${bar.idx}`">
                <!-- 未知缺项柱（未通关前虚线空柱） -->
                <template v-if="bar.isUnknown && !solved">
                  <rect
                    :x="bar.x"
                    :y="bar.topY"
                    :width="bar.w"
                    :height="bar.barH"
                    rx="10"
                    fill="var(--m13-cell-empty)"
                    stroke="var(--m13-guide-accent)"
                    stroke-width="2.4"
                    stroke-dasharray="6 4"
                  />
                  <text
                    :x="bar.cx"
                    :y="bar.topY + bar.barH / 2 + 6"
                    text-anchor="middle"
                    font-size="22"
                    font-weight="900"
                    fill="var(--m13-guide-ink)"
                  >
                    ?
                  </text>
                </template>

                <!-- 已知实心柱（或通关后揭晓柱） -->
                <template v-else>
                  <rect
                    :x="bar.x"
                    :y="bar.topY"
                    :width="bar.w"
                    :height="bar.barH"
                    rx="10"
                    :fill="averageSingleStage.fillToken"
                    :stroke="averageSingleStage.strokeToken"
                    stroke-width="2.2"
                    class="m13-svg-bar-animate"
                  />

                  <!-- 点击辅助后：高亮超出平齐线的“溢出块” -->
                  <rect
                    v-if="(showAssist || solved) && bar.hasOverflow"
                    :x="bar.x + 2"
                    :y="bar.overflowY + 2"
                    :width="bar.w - 4"
                    :height="Math.max(4, bar.overflowH - 2)"
                    rx="7"
                    fill="var(--m13-net-amber-bg)"
                    stroke="var(--m13-guide-accent)"
                    stroke-width="2"
                  />

                  <!-- 点击辅助后：高亮低于平齐线的“空缺补齐框” -->
                  <rect
                    v-if="(showAssist || solved) && bar.hasDeficit"
                    :x="bar.x + 2"
                    :y="bar.deficitY"
                    :width="bar.w - 4"
                    :height="bar.deficitH"
                    rx="6"
                    fill="var(--m13-bar-a-fill)"
                    fill-opacity="0.24"
                    stroke="var(--m13-bar-a-stroke)"
                    stroke-width="1.8"
                    stroke-dasharray="4 3"
                  />

                  <!-- 柱顶数值 -->
                  <text
                    :x="bar.cx"
                    :y="bar.topY - 8"
                    text-anchor="middle"
                    class="m13-svg-caption"
                  >
                    {{ bar.displayVal }}
                  </text>

                  <!-- 已知平均线类题目在辅助开启时显示相对平均线的盈亏标签 -->
                  <text
                    v-if="(showAssist || solved) && averageSingleStage.v.knownAvg !== null && bar.delta !== null && !bar.isUnknown"
                    :x="bar.cx"
                    :y="bar.topY + 18"
                    text-anchor="middle"
                    font-size="11"
                    font-weight="900"
                    :fill="bar.delta >= 0 ? 'var(--m13-guide-ink)' : 'var(--m13-bar-cut-stroke)'"
                  >
                    {{ bar.delta >= 0 ? `+${bar.delta}` : `${bar.delta}` }}
                  </text>
                </template>

                <!-- 底部名称 -->
                <text :x="bar.cx" y="214" text-anchor="middle" class="m13-svg-sub">
                  {{ bar.label }}
                </text>
              </g>

              <!-- 水平平齐虚线（辅助展开或已知平均线时展示，find-avg 绝不提前标答案数字） -->
              <g v-if="showAssist || solved || averageSingleStage.v.knownAvg !== null">
                <line
                  x1="30"
                  :y1="averageSingleStage.avgY"
                  x2="430"
                  :y2="averageSingleStage.avgY"
                  stroke="var(--m13-guide-accent)"
                  stroke-width="2.4"
                  stroke-dasharray="7 5"
                />
                <rect
                  x="136"
                  y="10"
                  width="188"
                  height="24"
                  rx="12"
                  fill="var(--m13-svg-badge-bg)"
                  stroke="var(--m13-guide-accent)"
                  stroke-width="1.5"
                />
                <text x="230" y="26" text-anchor="middle" class="m13-svg-caption">
                  {{ averageSingleStage.avgLineLabel }}
                </text>
              </g>

              <text x="230" y="236" text-anchor="middle" class="m13-svg-sub">
                <template v-if="showAssist || solved">
                  琥珀色「溢出块」正好移到虚线空缺处，拉平后的高度就是平均数！
                </template>
                <template v-else>
                  点击下方按钮，演示把高柱多出的积木移给矮柱拉平！
                </template>
              </text>
            </svg>

            <!-- ==================== 教具 2B：两组人数不等比平均数 ==================== -->
            <svg
              v-else-if="activeLevel.visual.kind === 'average-compare' && averageCompareStage"
              class="m13-svg"
              viewBox="0 0 460 245"
              role="img"
              :aria-label="`${activeLevel.title}两组人数不等平均数对比图`"
            >
              <!-- 左右分组底框 -->
              <rect
                x="18"
                y="12"
                width="202"
                height="208"
                rx="14"
                fill="var(--m13-svg-badge-bg)"
                stroke="var(--m13-bar-a-stroke)"
                stroke-width="1.4"
                stroke-opacity="0.45"
              />
              <rect
                x="240"
                y="12"
                width="202"
                height="208"
                rx="14"
                fill="var(--m13-svg-badge-bg)"
                stroke="var(--m13-bar-b-stroke)"
                stroke-width="1.4"
                stroke-opacity="0.45"
              />

              <text x="119" y="34" text-anchor="middle" class="m13-svg-caption">
                {{ averageCompareStage.v.groupAName }} · 共 {{ averageCompareStage.sumA }}{{ averageCompareStage.v.unitLabel }}
              </text>
              <text x="341" y="34" text-anchor="middle" class="m13-svg-caption">
                {{ averageCompareStage.v.groupBName }} · 共 {{ averageCompareStage.sumB }}{{ averageCompareStage.v.unitLabel }}
              </text>

              <!-- 基线 -->
              <line x1="28" y1="194" x2="210" y2="194" stroke="var(--m13-svg-ink)" stroke-width="1.8" />
              <line x1="252" y1="194" x2="432" y2="194" stroke="var(--m13-svg-ink)" stroke-width="1.8" />

              <!-- 甲队 4 柱 -->
              <g v-for="b in averageCompareStage.barsA" :key="`cmp-a-${b.idx}`">
                <rect
                  :x="b.x"
                  :y="b.topY"
                  :width="b.w"
                  :height="b.h"
                  rx="7"
                  fill="var(--m13-bar-a-fill)"
                  stroke="var(--m13-bar-a-stroke)"
                  stroke-width="2"
                />
                <rect
                  v-if="(showAssist || solved) && b.overflowH > 0"
                  :x="b.x + 2"
                  :y="b.topY + 2"
                  :width="b.w - 4"
                  :height="Math.max(3, b.overflowH - 2)"
                  rx="5"
                  fill="var(--m13-net-amber-bg)"
                  stroke="var(--m13-guide-accent)"
                  stroke-width="1.6"
                />
                <text :x="b.cx" :y="b.topY - 6" text-anchor="middle" class="m13-svg-caption">
                  {{ b.val }}
                </text>
                <text :x="b.cx" y="210" text-anchor="middle" class="m13-svg-sub">
                  {{ b.idx + 1 }}号
                </text>
              </g>

              <!-- 乙队 3 柱 -->
              <g v-for="b in averageCompareStage.barsB" :key="`cmp-b-${b.idx}`">
                <rect
                  :x="b.x"
                  :y="b.topY"
                  :width="b.w"
                  :height="b.h"
                  rx="7"
                  fill="var(--m13-bar-b-fill)"
                  stroke="var(--m13-bar-b-stroke)"
                  stroke-width="2"
                />
                <rect
                  v-if="(showAssist || solved) && b.overflowH > 0"
                  :x="b.x + 2"
                  :y="b.topY + 2"
                  :width="b.w - 4"
                  :height="Math.max(3, b.overflowH - 2)"
                  rx="5"
                  fill="var(--m13-net-amber-bg)"
                  stroke="var(--m13-guide-accent)"
                  stroke-width="1.6"
                />
                <text :x="b.cx" :y="b.topY - 6" text-anchor="middle" class="m13-svg-caption">
                  {{ b.val }}
                </text>
                <text :x="b.cx" y="210" text-anchor="middle" class="m13-svg-sub">
                  {{ b.idx + 1 }}号
                </text>
              </g>

              <!-- 拉平平均虚线（未通关绝不显示具体平均数字） -->
              <g v-if="showAssist || solved">
                <line
                  x1="24"
                  :y1="averageCompareStage.avgAY"
                  x2="214"
                  :y2="averageCompareStage.avgAY"
                  stroke="var(--m13-guide-accent)"
                  stroke-width="2.4"
                  stroke-dasharray="6 4"
                />
                <line
                  x1="246"
                  :y1="averageCompareStage.avgBY"
                  x2="436"
                  :y2="averageCompareStage.avgBY"
                  stroke="var(--m13-angle-zero)"
                  stroke-width="2.6"
                  stroke-dasharray="6 4"
                />
                <text x="119" y="236" text-anchor="middle" class="m13-svg-caption">
                  {{ solved ? `甲队平均 ${averageCompareStage.avgA} 个` : '甲队平均线 = ?' }}
                </text>
                <text x="341" y="236" text-anchor="middle" class="m13-svg-caption">
                  {{ solved ? `乙队平均 ${averageCompareStage.avgB} 个 ★` : '乙队平均线 = ?' }}
                </text>
              </g>
              <text v-else x="230" y="236" text-anchor="middle" class="m13-svg-sub">
                两队人数不一样！点下方按钮各自拉平，比比哪队的平均水平线更高
              </text>
            </svg>

            <!-- ==================== 教具 2C：复式条形统计图 ==================== -->
            <svg
              v-else-if="activeLevel.visual.kind === 'grouped-bar' && groupedBarStage"
              class="m13-svg"
              viewBox="0 0 460 248"
              role="img"
              :aria-label="`${activeLevel.title}复式条形统计图`"
            >
              <!-- 图例 -->
              <g>
                <rect x="128" y="10" width="16" height="14" rx="4" fill="var(--m13-bar-b-fill)" stroke="var(--m13-bar-b-stroke)" stroke-width="1.8" />
                <text x="150" y="22" text-anchor="start" class="m13-svg-caption">
                  {{ groupedBarStage.v.seriesALabel }}
                </text>
                <rect x="242" y="10" width="16" height="14" rx="4" fill="var(--m13-net-coral-bg)" stroke="var(--m13-net-coral-bd)" stroke-width="1.8" />
                <text x="264" y="22" text-anchor="start" class="m13-svg-caption">
                  {{ groupedBarStage.v.seriesBLabel }}
                </text>
              </g>

              <!-- 水平参考线与 X 轴 -->
              <line x1="32" y1="74" x2="428" y2="74" stroke="var(--m13-stage-grid)" stroke-width="1.2" />
              <line x1="32" y1="115" x2="428" y2="115" stroke="var(--m13-stage-grid)" stroke-width="1.2" />
              <line x1="32" y1="156" x2="428" y2="156" stroke="var(--m13-stage-grid)" stroke-width="1.2" />
              <line x1="32" y1="196" x2="428" y2="196" stroke="var(--m13-svg-ink)" stroke-width="2" />

              <g v-for="g in groupedBarStage.groups" :key="`gb-${g.idx}`">
                <!-- 系列 A 柱（男生） -->
                <rect
                  :x="g.xA"
                  :y="g.yA"
                  :width="g.w"
                  :height="g.hA"
                  rx="7"
                  fill="var(--m13-bar-b-fill)"
                  stroke="var(--m13-bar-b-stroke)"
                  stroke-width="2"
                />
                <text :x="g.xA + g.w / 2" :y="g.yA - 6" text-anchor="middle" class="m13-svg-caption">
                  {{ g.valueA }}
                </text>

                <!-- 系列 B 柱（女生） -->
                <rect
                  :x="g.xB"
                  :y="g.yB"
                  :width="g.w"
                  :height="g.hB"
                  rx="7"
                  fill="var(--m13-net-coral-bg)"
                  stroke="var(--m13-net-coral-bd)"
                  stroke-width="2"
                />
                <text :x="g.xB + g.w / 2" :y="g.yB - 6" text-anchor="middle" class="m13-svg-caption">
                  {{ g.valueB }}
                </text>

                <!-- 点击辅助后：高亮每组多出的截块与方向标签（绝不提前标净差总和） -->
                <g v-if="showAssist || solved">
                  <rect
                    :x="g.diffRectX + 2"
                    :y="g.diffRectY + 2"
                    :width="g.w - 4"
                    :height="Math.max(6, g.diffRectH - 3)"
                    rx="5"
                    fill="var(--m13-net-amber-bg)"
                    fill-opacity="0.72"
                    stroke="var(--m13-guide-accent)"
                    stroke-width="2"
                    stroke-dasharray="4 3"
                  />
                  <rect
                    :x="g.centerX - 36"
                    y="32"
                    width="72"
                    height="20"
                    rx="10"
                    fill="var(--m13-svg-badge-bg)"
                    :stroke="g.isBHigher ? 'var(--m13-net-coral-bd)' : 'var(--m13-bar-b-stroke)'"
                    stroke-width="1.4"
                  />
                  <text
                    :x="g.centerX"
                    y="46"
                    text-anchor="middle"
                    font-size="11"
                    font-weight="900"
                    :fill="g.isBHigher ? 'var(--m13-net-coral-bd)' : 'var(--m13-bar-b-stroke)'"
                  >
                    {{ g.diffTag }}
                  </text>
                </g>

                <text :x="g.centerX" y="216" text-anchor="middle" class="m13-svg-caption">
                  {{ g.label }}
                </text>
              </g>

              <text x="230" y="238" text-anchor="middle" class="m13-svg-sub">
                <template v-if="showAssist || solved">
                  先分别汇总两类人数再相减，或注意编程社方向相反避免误加！
                </template>
                <template v-else>
                  点击下方按钮，高亮每个社团男女生柱条的高度差与方向！
                </template>
              </text>
            </svg>

            <!-- ==================== 教具 3A：沏茶并行工序甘特时间轴 ==================== -->
            <svg
              v-else-if="activeLevel.visual.kind === 'tea-gantt' && teaGanttStage"
              class="m13-svg"
              viewBox="0 0 460 242"
              role="img"
              :aria-label="`${activeLevel.title}并行工序甘特时间轴`"
            >
              <!-- 串行模式（初始态） -->
              <g v-if="!showAssist && !solved">
                <text x="230" y="28" text-anchor="middle" class="m13-svg-caption">
                  未统筹：全部步骤排成一条长队串行做（共 {{ teaGanttStage.totalSerialMins }} 分钟）
                </text>
                <line x1="32" y1="116" x2="428" y2="116" stroke="var(--m13-cell-stroke)" stroke-width="1.5" stroke-dasharray="4 4" />
                <g v-for="b in teaGanttStage.serialBlocks" :key="`ts-${b.idx}`">
                  <rect
                    :x="b.x"
                    y="70"
                    :width="b.w"
                    height="56"
                    rx="10"
                    :fill="b.isParallelable ? 'var(--m13-net-amber-bg)' : b.isMain ? 'var(--m13-bar-a-fill)' : 'var(--m13-bar-b-fill)'"
                    :stroke="b.isParallelable ? 'var(--m13-guide-accent)' : b.isMain ? 'var(--m13-bar-a-stroke)' : 'var(--m13-bar-b-stroke)'"
                    stroke-width="2"
                  />
                  <text :x="b.x + b.w / 2" y="94" text-anchor="middle" font-size="10.5" font-weight="900" fill="var(--m13-svg-ink)">
                    {{ b.name }}
                  </text>
                  <text :x="b.x + b.w / 2" y="113" text-anchor="middle" font-size="11" font-weight="800" fill="var(--m13-svg-muted)">
                    {{ b.mins }}分
                  </text>
                </g>
                <rect x="44" y="156" width="372" height="36" rx="14" fill="var(--m13-svg-badge-bg)" stroke="var(--m13-guide-accent)" stroke-width="1.5" stroke-dasharray="5 4" />
                <text x="230" y="179" text-anchor="middle" class="m13-svg-sub">
                  琥珀色工序其实可以趁着「烧水」同步做！点下方按钮折叠到同一时间轴 →
                </text>
              </g>

              <!-- 并行统筹甘特轴（折叠对齐态，绝不提前剧透 11） -->
              <g v-else>
                <text x="230" y="26" text-anchor="middle" class="m13-svg-caption">
                  并行统筹甘特轴：可重叠工序折叠到烧水下方同步进行！
                </text>

                <!-- 轨道标签 -->
                <text x="24" y="66" text-anchor="start" class="m13-svg-sub">主线轨道（必须依次做）</text>
                <g v-for="b in teaGanttStage.mainBlocks" :key="`tm-${b.idx}`">
                  <rect
                    :x="b.x"
                    y="74"
                    :width="b.w"
                    height="46"
                    rx="10"
                    :fill="b.isMain ? 'var(--m13-bar-a-fill)' : 'var(--m13-bar-b-fill)'"
                    :stroke="b.isMain ? 'var(--m13-bar-a-stroke)' : 'var(--m13-bar-b-stroke)'"
                    stroke-width="2.2"
                  />
                  <text :x="b.x + b.w / 2" y="94" text-anchor="middle" font-size="11" font-weight="900" fill="var(--m13-svg-ink)">
                    {{ b.name }}
                  </text>
                  <text :x="b.x + b.w / 2" y="111" text-anchor="middle" font-size="11" font-weight="800" fill="var(--m13-svg-ink)">
                    {{ b.mins }}分
                  </text>
                </g>

                <!-- 对齐虚线框出烧水时段 -->
                <line
                  :x1="teaGanttStage.mainStepStartX"
                  y1="120"
                  :x2="teaGanttStage.mainStepStartX"
                  y2="190"
                  stroke="var(--m13-guide-accent)"
                  stroke-width="1.8"
                  stroke-dasharray="4 3"
                />
                <line
                  :x1="teaGanttStage.mainStepStartX + teaGanttStage.mainStepWidth"
                  y1="120"
                  :x2="teaGanttStage.mainStepStartX + teaGanttStage.mainStepWidth"
                  y2="190"
                  stroke="var(--m13-guide-accent)"
                  stroke-width="1.8"
                  stroke-dasharray="4 3"
                />

                <!-- 并行轨道 -->
                <text :x="teaGanttStage.mainStepStartX + 4" y="138" text-anchor="start" class="m13-svg-sub">
                  ⚡ 同步并行轨道（不占额外时间）
                </text>
                <g v-for="p in teaGanttStage.parallelBlocks" :key="`tp-${p.idx}`">
                  <rect
                    :x="p.x"
                    y="146"
                    :width="p.w"
                    height="40"
                    rx="10"
                    fill="var(--m13-net-amber-bg)"
                    stroke="var(--m13-guide-accent)"
                    stroke-width="2"
                  />
                  <text :x="p.x + p.w / 2" y="164" text-anchor="middle" font-size="10.5" font-weight="900" fill="var(--m13-guide-ink)">
                    {{ p.name }}
                  </text>
                  <text :x="p.x + p.w / 2" y="179" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--m13-guide-ink)">
                    {{ p.mins }}分
                  </text>
                </g>

                <rect x="44" y="204" width="372" height="26" rx="13" fill="var(--m13-svg-badge-bg)" stroke="var(--m13-bar-a-stroke)" stroke-width="1.5" />
                <text x="230" y="221" text-anchor="middle" class="m13-svg-caption">
                  <template v-if="solved">
                    主线最短总时间 = 1 + 1 + 8 + 1 = {{ activeLevel.answerText }} 分钟 ✓
                  </template>
                  <template v-else>
                    只累加主线 4 步：1 + 1 + 8 + 1 = ? 分钟（并行 3 分已完全重叠）
                  </template>
                </text>
              </g>
            </svg>

            <!-- ==================== 教具 3B：烙饼交替甘特时间轴 ==================== -->
            <svg
              v-else-if="activeLevel.visual.kind === 'pancake-gantt' && pancakeGanttStage"
              class="m13-svg"
              viewBox="0 0 460 245"
              role="img"
              :aria-label="`${activeLevel.title}烙饼平底锅时间轴`"
            >
              <text x="230" y="26" text-anchor="middle" class="m13-svg-caption">
                <template v-if="pancakeGanttStage.isOptimal">
                  满锅交替统筹轴：共 {{ pancakeGanttStage.rounds.length }} 次，锅里次次放满 2 张不空位！
                </template>
                <template v-else>
                  普通未统筹排法：最后出现「空锅浪费」，共烙了 {{ pancakeGanttStage.rounds.length }} 次
                </template>
              </text>

              <!-- 左侧双锅位标签 -->
              <text x="58" y="98" text-anchor="end" class="m13-svg-caption">锅位 1</text>
              <text x="58" y="156" text-anchor="end" class="m13-svg-caption">锅位 2</text>

              <g v-for="r in pancakeGanttStage.rounds" :key="`pk-${r.idx}`">
                <!-- 列头：第几轮 & 单面时长 -->
                <text :x="r.x + r.w / 2" y="52" text-anchor="middle" class="m13-svg-sub">
                  第{{ r.idx + 1 }}次
                </text>
                <text :x="r.x + r.w / 2" y="66" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--m13-guide-ink)">
                  ({{ pancakeGanttStage.v.timePerSide }}分)
                </text>

                <!-- 锅位 1 -->
                <rect
                  :x="r.x"
                  y="74"
                  :width="r.w"
                  height="44"
                  rx="10"
                  fill="var(--m13-bar-a-fill)"
                  stroke="var(--m13-bar-a-stroke)"
                  stroke-width="2"
                />
                <text :x="r.x + r.w / 2" y="100" text-anchor="middle" class="m13-svg-caption">
                  {{ r.slot1 }}
                </text>

                <!-- 锅位 2（有饼或空锅浪费） -->
                <rect
                  :x="r.x"
                  y="130"
                  :width="r.w"
                  height="44"
                  rx="10"
                  :fill="r.slot2 ? 'var(--m13-bar-b-fill)' : 'var(--m13-bar-cut-fill)'"
                  :stroke="r.slot2 ? 'var(--m13-bar-b-stroke)' : 'var(--m13-bar-cut-stroke)'"
                  stroke-width="2"
                  :stroke-dasharray="r.slot2 ? undefined : '5 3'"
                />
                <text
                  :x="r.x + r.w / 2"
                  y="156"
                  text-anchor="middle"
                  :class="r.slot2 ? 'm13-svg-caption' : 'm13-svg-sub'"
                >
                  {{ r.slot2 ?? '空锅!' }}
                </text>
              </g>

              <!-- 底部总结（绝不提前剧透最终时间） -->
              <rect
                x="36"
                y="196"
                width="388"
                height="30"
                rx="14"
                fill="var(--m13-svg-badge-bg)"
                :stroke="pancakeGanttStage.isOptimal ? 'var(--m13-bar-a-stroke)' : 'var(--m13-bar-cut-stroke)'"
                stroke-width="1.5"
              />
              <text x="230" y="216" text-anchor="middle" class="m13-svg-caption">
                <template v-if="solved">
                  满锅共 {{ pancakeGanttStage.rounds.length }} 次 × 每面 {{ pancakeGanttStage.v.timePerSide }} 分钟 = {{ activeLevel.answerText }} 分钟 ✓
                </template>
                <template v-else-if="pancakeGanttStage.isOptimal">
                  全程满锅共 {{ pancakeGanttStage.rounds.length }} 次 × 每面 {{ pancakeGanttStage.v.timePerSide }} 分钟 = ? 分钟
                </template>
                <template v-else>
                  点下方按钮切换「轮流交替法」，消灭红色空锅浪费！
                </template>
              </text>
            </svg>

            <!-- ==================== 教具 3C：排队接水统筹甘特时间轴 ==================== -->
            <svg
              v-else-if="activeLevel.visual.kind === 'queue-gantt' && queueGanttStage"
              class="m13-svg"
              viewBox="0 0 460 245"
              role="img"
              :aria-label="`${activeLevel.title}排队接水甘特时间轴`"
            >
              <text x="230" y="24" text-anchor="middle" class="m13-svg-caption">
                <template v-if="queueGanttStage.isOptimal">
                  短时间优先重排：让最快的先接完，后面每人少等一大截！
                </template>
                <template v-else>
                  原顺序排队（2分 → 5分 → 3分）：中间慢的人拖累了后面等待时间
                </template>
              </text>

              <!-- 顶部每段“同时经历人数”标注 -->
              <g v-for="seg in queueGanttStage.segments" :key="`qseg-${seg.idx}`">
                <line
                  :x1="seg.x"
                  y1="44"
                  :x2="seg.x"
                  y2="188"
                  stroke="var(--m13-stage-grid)"
                  stroke-width="1.4"
                  stroke-dasharray="4 3"
                />
                <text :x="seg.cx" y="52" text-anchor="middle" font-size="11" font-weight="900" fill="var(--m13-guide-ink)">
                  {{ seg.mins }}分 × {{ seg.count }}人
                </text>
              </g>

              <!-- 三位同学的等待条 + 接水条 -->
              <g v-for="row in queueGanttStage.rows" :key="`qr-${row.name}`">
                <text x="58" :y="row.y + 20" text-anchor="end" class="m13-svg-caption">
                  {{ row.name }}
                </text>

                <!-- 排队等待条 -->
                <rect
                  v-if="row.waitW > 0"
                  :x="row.waitStart"
                  :y="row.y"
                  :width="row.waitW"
                  height="28"
                  rx="7"
                  fill="var(--m13-net-amber-bg)"
                  fill-opacity="0.52"
                  stroke="var(--m13-guide-accent)"
                  stroke-width="1.6"
                  stroke-dasharray="4 3"
                />
                <text
                  v-if="row.waitW >= 34"
                  :x="row.waitStart + row.waitW / 2"
                  :y="row.y + 18"
                  text-anchor="middle"
                  font-size="10.5"
                  font-weight="800"
                  fill="var(--m13-guide-ink)"
                >
                  等{{ row.waitTime }}分
                </text>

                <!-- 自己接水条 -->
                <rect
                  :x="row.activeX"
                  :y="row.y"
                  :width="row.activeW"
                  height="28"
                  rx="7"
                  fill="var(--m13-bar-a-fill)"
                  stroke="var(--m13-bar-a-stroke)"
                  stroke-width="2"
                />
                <text
                  :x="row.activeX + row.activeW / 2"
                  :y="row.y + 18"
                  text-anchor="middle"
                  font-size="11"
                  font-weight="900"
                  fill="var(--m13-svg-ink)"
                >
                  接{{ row.mins }}分
                </text>

                <!-- 行尾单人耗时（仅标个人耗时，绝不提前求和剧透 17） -->
                <text
                  x="370"
                  :y="row.y + 19"
                  text-anchor="start"
                  class="m13-svg-sub"
                >
                  共 {{ row.finishTime }} 分
                </text>
              </g>

              <rect
                x="32"
                y="202"
                width="396"
                height="28"
                rx="14"
                fill="var(--m13-svg-badge-bg)"
                :stroke="queueGanttStage.isOptimal ? 'var(--m13-bar-a-stroke)' : 'var(--m13-guide-accent)'"
                stroke-width="1.5"
              />
              <text x="230" y="220" text-anchor="middle" class="m13-svg-caption">
                <template v-if="solved">
                  三人等候总和 = 2 + 5 + 10 = {{ activeLevel.answerText }} 分钟 ✓
                </template>
                <template v-else-if="queueGanttStage.isOptimal">
                  把三位同学各自的「等 + 接」时间（或 2×3 + 3×2 + 5×1）全部相加 = ? 分钟
                </template>
                <template v-else>
                  点下方按钮按「短时间优先」重新排队，看看等待阴影变短多少！
                </template>
              </text>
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

          <!-- ==================== Step 1：3 选 1 思维策略辨识 ==================== -->
          <div>
            <p class="m13-stage-heading">{{ activeLevel.step1Prompt }}</p>
          </div>

          <div class="m13-option-grid" role="radiogroup" aria-label="选择思维模型策略">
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
            :input-id="`think-keypad-${activeLevel.id}`"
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

        <!-- ==================== Step 3：模型通解复盘 ==================== -->
        <section
          v-if="solved"
          class="m13-summary-card"
          role="status"
          aria-live="polite"
        >
          <div class="m13-topbar">
            <strong class="tml-solved-heading">
              🎉 思维通关！{{ activeLevel.verifiedFormula }}
            </strong>
            <div class="m13-topbar-stats">
              <span v-if="!hasMistakeInLevel" class="m13-pill is-sky">一次通关 ✨</span>
              <span class="m13-pill is-amber">★ +{{ activeLevel.stars }} 颗星</span>
            </div>
          </div>

          <ul class="m13-breakdown-list">
            <li v-for="(stepText, sIdx) in activeLevel.breakdownSteps" :key="sIdx">
              <strong>模型要点 {{ sIdx + 1 }}：</strong>{{ stepText }}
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

<style scoped>
.tml-level-heading {
  margin-top: 6px;
}

.tml-solved-heading {
  font-size: 1.08rem;
  line-height: 1.45;
  word-break: break-word;
}

.tml-cr-card {
  transition: fill 0.35s ease, stroke 0.35s ease;
  stroke-width: 1.8;
}

.tml-cr-card.is-unknown {
  fill: var(--m13-cell-empty);
  stroke: var(--m13-cell-stroke);
  stroke-dasharray: 4 3;
}

.tml-cr-card.is-low {
  fill: var(--m13-bar-b-fill);
  stroke: var(--m13-bar-b-stroke);
}

.tml-cr-card.is-high {
  fill: var(--m13-bar-a-fill);
  stroke: var(--m13-bar-a-stroke);
}

:global(body.eye-care) .tml-cr-card.is-unknown {
  fill: var(--m13-cell-empty, #fcf7eb);
  stroke: var(--m13-cell-stroke, #8c7046);
}

:global(body.eye-care) .tml-cr-card.is-low {
  fill: var(--m13-bar-b-fill, #c8dce8);
  stroke: var(--m13-bar-b-stroke, #2b5b7a);
}

:global(body.eye-care) .tml-cr-card.is-high {
  fill: var(--m13-bar-a-fill, #c6dfc0);
  stroke: var(--m13-bar-a-stroke, #2f6b41);
}

/* 确保 390px 手机端长按钮与选项文本自动换行、零横向溢出 */
@media (max-width: 640px) {
  .m13-action-row .m13-btn,
  .m13-topbar .m13-btn {
    max-width: 100%;
    white-space: normal;
    text-align: center;
    height: auto;
  }
}

@media (prefers-reduced-motion: reduce) {
  .tml-cr-card {
    transition: none;
  }
}
</style>
