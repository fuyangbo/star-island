<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import '../styles/math-v12.css';
import MathNumericKeypad from './MathNumericKeypad.vue';
import {
  SMART_CALC_CATEGORIES,
  SMART_CALC_LEVELS,
  buildSmartCalcChallengeDeck,
  buildSmartCalcPrintSheet,
  evaluateSmartCalcAnswer,
  type SmartCalcAnswerCheck,
  type SmartCalcCategory,
  type SmartCalcLevel,
  type SmartCalcPrintSheet,
  type SmartCalcStrategyOption
} from '../data/smartCalcLevels';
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

type ViewMode = 'coach' | 'challenge';
type CategoryFilter = 'all' | SmartCalcCategory;

const viewMode = ref<ViewMode>('coach');
const selectedCategory = ref<CategoryFilter>('all');
const activeLevelId = ref<string | null>(null);
const localCompletedSet = ref<Set<string>>(new Set());

// ==================== 闯关教练模式状态 ====================
const selectedStrategyId = ref<string | null>(null);
const step1Verified = ref<boolean>(false);
const step1Feedback = ref<string>('');
const answerInput = ref<string>('');
const answerCheck = ref<SmartCalcAnswerCheck | null>(null);
const showHint = ref<boolean>(false);
const solved = ref<boolean>(false);
const hasMistakeInLevel = ref<boolean>(false);
const emittedMistakeKeys = ref<Set<string>>(new Set());

// ==================== 3 分钟巧算挑战模式状态 ====================
const CHALLENGE_TOTAL_SECONDS = 180;
const CHALLENGE_QUESTION_COUNT = 8;

interface ChallengeRecord {
  level: SmartCalcLevel;
  userAnswer: string;
  isCorrect: boolean;
  timedOut?: boolean;
}

const challengeStage = ref<'ready' | 'running' | 'summary'>('ready');
const challengeDeck = ref<SmartCalcLevel[]>([]);
const challengeIndex = ref<number>(0);
const challengeSecondsLeft = ref<number>(CHALLENGE_TOTAL_SECONDS);
const challengeInput = ref<string>('');
const challengeFeedback = ref<{ ok: boolean; text: string } | null>(null);
const challengeShowHint = ref<boolean>(false);
const challengeCombo = ref<number>(0);
const challengeMaxCombo = ref<number>(0);
const challengeRecords = ref<ChallengeRecord[]>([]);
const challengeMistakesEmitted = ref<boolean>(false);

let challengeTimerId: number | null = null;
let challengeAutoNextId: number | null = null;

// ==================== A4 打印状态 ====================
const printSheet = ref<SmartCalcPrintSheet | null>(null);
let afterPrintCleanup: (() => void) | null = null;
let isUnmounted = false;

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
      stopChallengeTimers();
      viewMode.value = 'coach';
      activeLevelId.value = null;
      selectedCategory.value = 'all';
      challengeStage.value = 'ready';
      resetCoachLevelState();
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
  SMART_CALC_LEVELS.filter((lvl) => completedIdSet.value.has(lvl.id)).length
);

const filteredLevels = computed<SmartCalcLevel[]>(() => {
  if (selectedCategory.value === 'all') {
    return [...SMART_CALC_LEVELS];
  }
  return SMART_CALC_LEVELS.filter((lvl) => lvl.category === selectedCategory.value);
});

const activeLevel = computed<SmartCalcLevel | null>(() => {
  if (!activeLevelId.value) return null;
  return SMART_CALC_LEVELS.find((lvl) => lvl.id === activeLevelId.value) ?? null;
});

const nextLevel = computed<SmartCalcLevel | null>(() => {
  if (!activeLevel.value) return null;
  const list = filteredLevels.value.length > 0 ? filteredLevels.value : [...SMART_CALC_LEVELS];
  const idx = list.findIndex((lvl) => lvl.id === activeLevel.value?.id);
  if (idx >= 0 && idx + 1 < list.length) {
    return list[idx + 1] ?? null;
  }
  const allIdx = SMART_CALC_LEVELS.findIndex((lvl) => lvl.id === activeLevel.value?.id);
  if (allIdx >= 0 && allIdx + 1 < SMART_CALC_LEVELS.length) {
    return SMART_CALC_LEVELS[allIdx + 1] ?? null;
  }
  return null;
});

const correctStrategyLabel = computed<string>(() => {
  const lvl = activeLevel.value;
  if (!lvl) return '';
  return lvl.strategyOptions.find((opt) => opt.isCorrect)?.label ?? '';
});

function categoryCount(cat: CategoryFilter): number {
  if (cat === 'all') return SMART_CALC_LEVELS.length;
  return SMART_CALC_LEVELS.filter((lvl) => lvl.category === cat).length;
}

function categoryBadgeClass(cat: SmartCalcCategory): string {
  switch (cat) {
    case 'friends':
      return 'is-mint';
    case 'distributive':
      return 'is-sky';
    case 'chain':
      return 'is-amber';
    case 'decimal-mix':
      return 'is-violet';
  }
}

function optionLetter(idx: number): string {
  return ['A', 'B', 'C'][idx] ?? String(idx + 1);
}

// ==================== 闯关教练模式方法 ====================
function resetCoachLevelState() {
  selectedStrategyId.value = null;
  step1Verified.value = false;
  step1Feedback.value = '';
  answerInput.value = '';
  answerCheck.value = null;
  showHint.value = false;
  solved.value = false;
  hasMistakeInLevel.value = false;
  emittedMistakeKeys.value = new Set();
}

function openLevel(lvl: SmartCalcLevel) {
  sfxTap();
  viewMode.value = 'coach';
  activeLevelId.value = lvl.id;
  resetCoachLevelState();
}

function backToMap() {
  sfxTap();
  activeLevelId.value = null;
}

function resetCurrentLevel() {
  if (!activeLevel.value) return;
  sfxTap();
  resetCoachLevelState();
}

function recordCoachMistakeOnce(
  lvl: SmartCalcLevel,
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

function chooseStrategy(opt: SmartCalcStrategyOption) {
  const lvl = activeLevel.value;
  if (!lvl || step1Verified.value) return;
  selectedStrategyId.value = opt.id;
  step1Feedback.value = opt.feedback;

  if (opt.isCorrect) {
    step1Verified.value = true;
    sfxMagic();
  } else {
    sfxNudge();
    recordCoachMistakeOnce(lvl, 'step1', lvl.step1ErrorTag);
  }
}

function handleCoachAnswerUpdate(val: string) {
  answerInput.value = val;
  if (answerCheck.value && !answerCheck.value.ok) {
    answerCheck.value = null;
  }
}

function submitCoachAnswer() {
  const lvl = activeLevel.value;
  if (!lvl || !step1Verified.value || solved.value) return;

  const result = evaluateSmartCalcAnswer(lvl, answerInput.value);
  answerCheck.value = result;

  if (!result.ok) {
    sfxNudge();
    if (!result.empty && !result.invalid) {
      recordCoachMistakeOnce(lvl, 'step2', lvl.step2ErrorTag);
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

// ==================== 3 分钟巧算挑战模式方法 ====================
function stopChallengeTimers() {
  if (challengeTimerId !== null && typeof window !== 'undefined') {
    window.clearInterval(challengeTimerId);
    challengeTimerId = null;
  }
  if (challengeAutoNextId !== null && typeof window !== 'undefined') {
    window.clearTimeout(challengeAutoNextId);
    challengeAutoNextId = null;
  }
}

function switchMode(nextMode: ViewMode) {
  sfxTap();
  if (nextMode === 'coach') {
    stopChallengeTimers();
    viewMode.value = 'coach';
  } else {
    activeLevelId.value = null;
    viewMode.value = 'challenge';
    if (challengeStage.value !== 'running') {
      challengeStage.value = 'ready';
    }
  }
}

function startChallenge() {
  sfxMagic();
  stopChallengeTimers();
  challengeDeck.value = buildSmartCalcChallengeDeck(CHALLENGE_QUESTION_COUNT);
  challengeIndex.value = 0;
  challengeSecondsLeft.value = CHALLENGE_TOTAL_SECONDS;
  challengeInput.value = '';
  challengeFeedback.value = null;
  challengeShowHint.value = false;
  challengeCombo.value = 0;
  challengeMaxCombo.value = 0;
  challengeRecords.value = [];
  challengeMistakesEmitted.value = false;
  challengeStage.value = 'running';

  if (typeof window !== 'undefined') {
    challengeTimerId = window.setInterval(() => {
      if (challengeSecondsLeft.value <= 1) {
        challengeSecondsLeft.value = 0;
        finishChallenge(true);
      } else {
        challengeSecondsLeft.value -= 1;
      }
    }, 1000);
  }
}

const currentChallengeLevel = computed<SmartCalcLevel | null>(() => {
  if (challengeStage.value !== 'running') return null;
  return challengeDeck.value[challengeIndex.value] ?? null;
});

const formattedCountdown = computed<string>(() => {
  const sec = Math.max(0, challengeSecondsLeft.value);
  const mm = String(Math.floor(sec / 60)).padStart(2, '0');
  const ss = String(sec % 60).padStart(2, '0');
  return `${mm}:${ss}`;
});

const challengeProgressPercent = computed<number>(() => {
  if (challengeDeck.value.length === 0) return 0;
  return Math.round((challengeRecords.value.length / challengeDeck.value.length) * 100);
});

const challengeSummary = computed(() => {
  const total = challengeDeck.value.length || CHALLENGE_QUESTION_COUNT;
  const correct = challengeRecords.value.filter((r) => r.isCorrect).length;
  const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;
  const score = correct * 10 + challengeMaxCombo.value * 2;
  const usedSeconds = Math.max(1, CHALLENGE_TOTAL_SECONDS - challengeSecondsLeft.value);
  const usedMin = Math.floor(usedSeconds / 60);
  const usedSec = usedSeconds % 60;
  const usedLabel = usedMin > 0 ? `${usedMin} 分 ${usedSec} 秒` : `${usedSec} 秒`;
  return {
    total,
    correct,
    wrong: total - correct,
    accuracy,
    score,
    maxCombo: challengeMaxCombo.value,
    usedLabel
  };
});

function handleChallengeInputUpdate(val: string) {
  challengeInput.value = val;
}

function submitChallengeAnswer() {
  const lvl = currentChallengeLevel.value;
  if (!lvl || challengeFeedback.value) return;

  const check = evaluateSmartCalcAnswer(lvl, challengeInput.value);
  if (check.empty || check.invalid) {
    sfxNudge();
    return;
  }

  const isCorrect = check.ok;
  challengeRecords.value = [
    ...challengeRecords.value,
    {
      level: lvl,
      userAnswer: challengeInput.value.trim(),
      isCorrect
    }
  ];

  if (isCorrect) {
    challengeCombo.value += 1;
    if (challengeCombo.value > challengeMaxCombo.value) {
      challengeMaxCombo.value = challengeCombo.value;
    }
    sfxMagic();
    challengeFeedback.value = {
      ok: true,
      text:
        challengeCombo.value >= 2
          ? `🔥 太快啦！连击 ×${challengeCombo.value}，马上进入下一题！`
          : '✓ 巧算准确！继续冲刺！'
    };
    if (typeof window !== 'undefined') {
      challengeAutoNextId = window.setTimeout(() => {
        challengeAutoNextId = null;
        advanceChallengeQuestion();
      }, 650);
    }
  } else {
    challengeCombo.value = 0;
    sfxNudge();
    challengeFeedback.value = {
      ok: false,
      text: `差一点点！标准答案是 ${lvl.answerText}（巧算：${lvl.solutionSteps.slice(1).join(' ')}）`
    };
  }
}

function advanceChallengeQuestion() {
  if (challengeAutoNextId !== null && typeof window !== 'undefined') {
    window.clearTimeout(challengeAutoNextId);
    challengeAutoNextId = null;
  }
  if (challengeStage.value !== 'running') return;

  if (challengeIndex.value + 1 >= challengeDeck.value.length) {
    finishChallenge(false);
    return;
  }
  challengeIndex.value += 1;
  challengeInput.value = '';
  challengeFeedback.value = null;
  challengeShowHint.value = false;
}

function finishChallenge(isTimeout: boolean) {
  stopChallengeTimers();
  if (challengeStage.value === 'summary') return;

  // 若倒计时结束，补全尚未作答的题目为超时未答
  if (isTimeout) {
    const answeredIds = new Set(challengeRecords.value.map((r) => r.level.id));
    const remaining: ChallengeRecord[] = challengeDeck.value
      .filter((lvl) => !answeredIds.has(lvl.id))
      .map((lvl) => ({
        level: lvl,
        userAnswer: '',
        isCorrect: false,
        timedOut: true
      }));
    if (remaining.length > 0) {
      challengeRecords.value = [...challengeRecords.value, ...remaining];
    }
  }

  challengeStage.value = 'summary';
  sfxCelebrate();

  // 将挑战赛中的错题逐条触发 mistake 事件
  if (!challengeMistakesEmitted.value) {
    challengeMistakesEmitted.value = true;
    for (const rec of challengeRecords.value) {
      if (!rec.isCorrect) {
        emit('mistake', {
          levelId: rec.level.id,
          title: rec.level.title,
          unitLabel: rec.level.unitLabel,
          errorTag: rec.timedOut ? '3分钟巧算超时未答' : rec.level.step2ErrorTag
        });
      }
    }
  }
}

// ==================== A4 巧算专练卷打印（独立 body class，零样式污染） ====================
function cleanupPrintMode() {
  if (afterPrintCleanup) {
    afterPrintCleanup();
    afterPrintCleanup = null;
  }
  if (typeof document !== 'undefined') {
    document.body.classList.remove('is-v12-smart-calc-printing');
  }
  printSheet.value = null;
}

async function triggerPrintWorksheet() {
  if (typeof window === 'undefined' || typeof window.print !== 'function') return;
  sfxTap();
  cleanupPrintMode();
  printSheet.value = buildSmartCalcPrintSheet(12);
  await nextTick();
  if (isUnmounted) {
    cleanupPrintMode();
    return;
  }
  if (typeof document !== 'undefined') {
    document.body.classList.add('is-v12-smart-calc-printing');
  }

  const onAfterPrint = () => cleanupPrintMode();
  const onFocusFallback = () => cleanupPrintMode();
  const printMql =
    typeof window.matchMedia === 'function' ? window.matchMedia('print') : null;
  const onMediaChange = (event: MediaQueryListEvent) => {
    if (!event.matches) cleanupPrintMode();
  };

  window.addEventListener('afterprint', onAfterPrint, { once: true });
  window.addEventListener('focus', onFocusFallback, { once: true });
  printMql?.addEventListener?.('change', onMediaChange);
  const fallbackTimer = window.setTimeout(() => {
    cleanupPrintMode();
  }, 60_000);

  afterPrintCleanup = () => {
    window.clearTimeout(fallbackTimer);
    window.removeEventListener('afterprint', onAfterPrint);
    window.removeEventListener('focus', onFocusFallback);
    printMql?.removeEventListener?.('change', onMediaChange);
  };

  try {
    window.print();
  } catch {
    cleanupPrintMode();
  }
}

onBeforeUnmount(() => {
  isUnmounted = true;
  stopChallengeTimers();
  cleanupPrintMode();
});
</script>

<template>
  <section class="m12-shell" aria-label="运算律简便计算巧算教练">
    <!-- ==================== 顶栏（关卡地图 & 挑战赛入口共用） ==================== -->
    <header v-if="!activeLevel" class="m12-card">
      <div class="m12-topbar">
        <div class="m12-topbar-left">
          <button
            type="button"
            class="btn btn-soft m12-btn"
            @click="sfxTap(); stopChallengeTimers(); emit('exit')"
          >
            ← 返回
          </button>
          <div class="m12-title-block">
            <p class="m12-kicker">四下至五上必考提分 · 凑整 / 分配律 / 连减连除</p>
            <h2 class="m12-title">运算律简便计算巧算教练</h2>
          </div>
        </div>

        <div class="m12-topbar-stats">
          <span class="m12-pill is-mint">
            已掌握 {{ completedCount }} / {{ SMART_CALC_LEVELS.length }} 关
          </span>
          <button
            type="button"
            class="btn btn-soft m12-btn"
            @click="triggerPrintWorksheet"
          >
            🖨️ 打印 A4 巧算卷（12题）
          </button>
        </div>
      </div>

      <p class="m12-subtitle">
        {{ activeChildName }}，别急着列又长又容易错的竖式！先找“25×4、125×8”好朋友和乘法分配律，让 6 步难题变成 2 步口算。
      </p>

      <!-- 模式切换栏：闯关教练 vs 3 分钟巧算挑战 -->
      <div class="m12-mode-bar">
        <div class="m12-mode-tabs" role="tablist" aria-label="选择巧算练习模式">
          <button
            type="button"
            role="tab"
            class="m12-filter-btn"
            :class="{ 'is-active': viewMode === 'coach' }"
            :aria-selected="viewMode === 'coach'"
            @click="switchMode('coach')"
          >
            🎯 闯关教练模式（18 关）
          </button>
          <button
            type="button"
            role="tab"
            class="m12-filter-btn"
            :class="{ 'is-active': viewMode === 'challenge' }"
            :aria-selected="viewMode === 'challenge'"
            @click="switchMode('challenge')"
          >
            ⏱️ 3 分钟巧算挑战（8 题）
          </button>
        </div>
      </div>

      <!-- 闯关模式分类筛选 -->
      <div v-if="viewMode === 'coach'" class="m12-filter-stack">
        <div class="m12-filter-row" role="tablist" aria-label="按运算律题型筛选">
          <button
            type="button"
            role="tab"
            class="m12-filter-btn"
            :class="{ 'is-active': selectedCategory === 'all' }"
            :aria-selected="selectedCategory === 'all'"
            @click="sfxTap(); selectedCategory = 'all'"
          >
            全部题型
            <span class="m12-filter-count">{{ categoryCount('all') }}</span>
          </button>
          <button
            v-for="cat in SMART_CALC_CATEGORIES"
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

    <!-- ==================== 视图 A：18 关闯关教练地图 ==================== -->
    <div v-if="viewMode === 'coach' && !activeLevel" class="m12-level-grid">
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
          <span class="m12-pill">{{ lvl.lawName }}</span>
        </div>

        <div>
          <p class="m12-level-card-expr">{{ lvl.expression }}</p>
          <h3 class="m12-level-card-title">{{ idx + 1 }}. {{ lvl.title }}</h3>
          <p class="m12-level-card-desc">
            普通竖式约 {{ lvl.conventionalSteps }} 步 → 巧算仅需 {{ lvl.smartSteps }} 步
          </p>
        </div>

        <div class="m12-level-card-foot">
          <span>★ +{{ lvl.stars }} 颗星</span>
          <span v-if="completedIdSet.has(lvl.id)" class="m12-pill is-mint">已掌握 ✓</span>
          <span v-else>开始巧算 →</span>
        </div>
      </button>
    </div>

    <!-- ==================== 视图 B：单关两步巧算教练 ==================== -->
    <article v-else-if="viewMode === 'coach' && activeLevel" class="m12-card m12-shell">
      <div class="m12-topbar">
        <div class="m12-topbar-left">
          <button type="button" class="btn btn-soft m12-btn" @click="backToMap">
            ← 返回巧算地图
          </button>
          <div class="m12-title-block">
            <div class="m12-topbar-stats">
              <span class="m12-pill" :class="categoryBadgeClass(activeLevel.category)">
                {{ activeLevel.categoryLabel }}
              </span>
              <span class="m12-pill is-sky">{{ activeLevel.lawName }}</span>
              <span class="m12-pill is-mint">★ +{{ activeLevel.stars }}</span>
            </div>
            <h2 class="m12-title" style="margin-top: 6px">{{ activeLevel.title }}</h2>
          </div>
        </div>

        <button type="button" class="btn btn-soft m12-btn" @click="resetCurrentLevel">
          ↺ 重新挑战
        </button>
      </div>

      <!-- 三步进度条 -->
      <div class="m12-step-indicator" aria-label="巧算闯关步骤">
        <span
          class="m12-phase-chip"
          :class="{ 'is-current': !step1Verified, 'is-done': step1Verified }"
        >
          {{ step1Verified ? '✓' : '1' }} 第 1 步：选最省力的变形拆式
        </span>
        <span
          class="m12-phase-chip"
          :class="{ 'is-current': step1Verified && !solved, 'is-done': solved }"
        >
          {{ solved ? '✓' : '2' }} 第 2 步：算出巧算最终得数
        </span>
        <span class="m12-phase-chip" :class="{ 'is-done': solved }">
          {{ solved ? '✓' : '3' }} 竖式 vs 巧算对比复盘
        </span>
      </div>

      <!-- 算式主舞台 -->
      <section class="m12-stage-panel" aria-label="巧算变形选择舞台">
        <div class="m12-expr-hero">
          <span class="m12-pill is-sky">观察算式特点，先变身再口算</span>
          <p class="m12-expr-formula">{{ activeLevel.expression }}</p>
          <div v-if="step1Verified" class="m12-expr-transformed">
            ✨ 巧算变身：= {{ correctStrategyLabel }}
          </div>
        </div>

        <p class="m12-stage-heading">
          第 1 步：下面哪一种变形拆式最省力、而且和原式完全相等？
        </p>

        <div class="m12-option-grid" role="radiogroup" aria-label="选择最省力的巧算拆式">
          <button
            v-for="(opt, oIdx) in activeLevel.strategyOptions"
            :key="opt.id"
            type="button"
            role="radio"
            class="m12-option-btn"
            :class="{
              'is-correct': step1Verified && opt.isCorrect,
              'is-wrong': !step1Verified && selectedStrategyId === opt.id && !opt.isCorrect,
              'is-selected': !step1Verified && selectedStrategyId === opt.id && opt.isCorrect
            }"
            :aria-checked="selectedStrategyId === opt.id"
            :disabled="step1Verified"
            @click="chooseStrategy(opt)"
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

      <!-- Step 2：内置 MathNumericKeypad 输入最终得数 -->
      <section v-if="step1Verified" class="m12-shell" aria-label="第 2 步输入巧算结果">
        <MathNumericKeypad
          :model-value="answerInput"
          :label="`第 2 步：算出 ${correctStrategyLabel} =`"
          placeholder="点下方数字输入得数"
          :disabled="solved"
          :invalid="Boolean(answerCheck && !answerCheck.ok)"
          :allow-decimal="activeLevel.allowDecimal"
          submit-label="检查得数"
          :input-id="`calc-keypad-${activeLevel.id}`"
          @update:model-value="handleCoachAnswerUpdate"
          @submit="submitCoachAnswer"
        />

        <div v-if="!solved" class="m12-action-row">
          <button
            type="button"
            class="btn btn-soft m12-btn"
            @click="sfxTap(); showHint = !showHint"
          >
            {{ showHint ? '收起思路提示' : '💡 巧算提示（不剧透）' }}
          </button>
        </div>

        <div v-if="showHint && !solved" class="m12-banner is-hint" role="note">
          <strong>💡 巧算锦囊：</strong>{{ activeLevel.hint }}
        </div>

        <div
          v-if="answerCheck && !answerCheck.ok"
          class="m12-banner is-warn"
          role="status"
          aria-live="polite"
        >
          {{ answerCheck.feedback }}
        </div>
      </section>

      <!-- Step 3：过关步数对比鼓励与脱式复盘 -->
      <section v-if="solved" class="m12-summary-card" role="status" aria-live="polite">
        <div class="m12-topbar">
          <strong style="font-size: 1.12rem">
            🎉 巧算通关！{{ activeLevel.expression }} = {{ activeLevel.answerText }}
          </strong>
          <div class="m12-topbar-stats">
            <span v-if="!hasMistakeInLevel" class="m12-pill is-sky">一次通关 ✨</span>
            <span class="m12-pill is-amber">★ +{{ activeLevel.stars }} 颗星</span>
          </div>
        </div>

        <div v-if="answerCheck?.hasTrailingZeros" class="m12-banner is-info">
          ✨ {{ answerCheck.feedback }}
        </div>

        <!-- 普通竖式 vs 巧算 步数对比 -->
        <div class="m12-compare-box">
          <strong style="font-size: 0.94rem">⚡ 普通竖式 vs 运算律巧算 步数对比</strong>
          <div class="m12-compare-row">
            <span>普通硬算竖式</span>
            <div class="m12-compare-track">
              <div class="m12-compare-bar is-old" style="width: 100%"></div>
            </div>
            <span>{{ activeLevel.conventionalSteps }} 步</span>
          </div>
          <div class="m12-compare-row">
            <span>运算律巧算</span>
            <div class="m12-compare-track">
              <div
                class="m12-compare-bar is-new"
                :style="{
                  width: `${Math.max(
                    22,
                    Math.round((activeLevel.smartSteps / activeLevel.conventionalSteps) * 100)
                  )}%`
                }"
              ></div>
            </div>
            <span style="color: var(--pt-pill-mint-ink)">仅 {{ activeLevel.smartSteps }} 步！</span>
          </div>
          <p class="m12-subtitle" style="margin-top: 2px">{{ activeLevel.compareSummary }}</p>
        </div>

        <ul class="m12-breakdown-list">
          <li v-for="(line, lIdx) in activeLevel.solutionSteps" :key="lIdx">
            {{ line }}
          </li>
        </ul>

        <div class="m12-action-row">
          <button
            v-if="nextLevel"
            type="button"
            class="btn btn-primary m12-btn"
            @click="openLevel(nextLevel)"
          >
            挑战下一关：{{ nextLevel.expression }} →
          </button>
          <button type="button" class="btn btn-soft m12-btn" @click="backToMap">
            返回巧算地图
          </button>
        </div>
      </section>
    </article>

    <!-- ==================== 视图 C：3 分钟巧算挑战模式 ==================== -->
    <section v-else-if="viewMode === 'challenge'" class="m12-card m12-shell" aria-label="3 分钟巧算挑战">
      <!-- C1：挑战准备页 -->
      <template v-if="challengeStage === 'ready'">
        <div class="m12-story-box">
          <strong style="display: block; margin-bottom: 6px; font-size: 1.08rem">
            ⏱️ 3 分钟巧算极速挑战规则
          </strong>
          随机从 4 大运算律中抽取 <strong>8 道不重复巧算题</strong>，倒计时
          <strong>180 秒</strong>。连续答对触发连击加分，挑战结束后自动生成错题复盘并同步记录薄弱点！
        </div>

        <div class="m12-action-row">
          <button type="button" class="btn btn-primary m12-btn" @click="startChallenge">
            🚀 开始 3 分钟巧算挑战
          </button>
          <button type="button" class="btn btn-soft m12-btn" @click="triggerPrintWorksheet">
            🖨️ 打印 A4 纸质专练卷（12题）
          </button>
        </div>
      </template>

      <!-- C2：挑战进行中 -->
      <template v-else-if="challengeStage === 'running' && currentChallengeLevel">
        <div class="m12-challenge-hud">
          <div class="m12-topbar-stats">
            <span class="m12-pill is-sky">
              第 {{ challengeIndex + 1 }} / {{ challengeDeck.length }} 题
            </span>
            <span class="m12-pill" :class="categoryBadgeClass(currentChallengeLevel.category)">
              {{ currentChallengeLevel.categoryLabel }}
            </span>
          </div>

          <div class="m12-topbar-stats">
            <span
              v-if="challengeCombo >= 2"
              :key="`combo-${challengeCombo}`"
              class="m12-pill is-amber m12-combo-pill"
            >
              🔥 连击 ×{{ challengeCombo }}
            </span>
            <span
              class="m12-pill"
              :class="challengeSecondsLeft <= 30 ? 'is-danger' : 'is-mint'"
              aria-live="off"
            >
              ⏱️ 剩余 {{ formattedCountdown }}
            </span>
          </div>
        </div>

        <div class="m12-progress-track" aria-hidden="true">
          <div class="m12-progress-fill" :style="{ width: `${challengeProgressPercent}%` }"></div>
        </div>

        <div class="m12-expr-hero">
          <span class="m12-pill">{{ currentChallengeLevel.lawName }}</span>
          <p class="m12-expr-formula">{{ currentChallengeLevel.expression }} = ？</p>
        </div>

        <div
          v-if="challengeFeedback"
          class="m12-banner"
          :class="challengeFeedback.ok ? 'is-good' : 'is-warn'"
          role="status"
          aria-live="polite"
        >
          {{ challengeFeedback.text }}
        </div>

        <div v-if="challengeFeedback && !challengeFeedback.ok" class="m12-action-row">
          <button
            type="button"
            class="btn btn-primary m12-btn"
            @click="sfxTap(); advanceChallengeQuestion()"
          >
            {{ challengeIndex + 1 >= challengeDeck.length ? '查看挑战成绩单 →' : '看明白了，下一题 →' }}
          </button>
        </div>

        <MathNumericKeypad
          :model-value="challengeInput"
          label="速算结果 ="
          placeholder="点数字键盘输入答案"
          :disabled="Boolean(challengeFeedback)"
          :invalid="Boolean(challengeFeedback && !challengeFeedback.ok)"
          :allow-decimal="currentChallengeLevel.allowDecimal"
          submit-label="提交"
          input-id="smart-calc-challenge-keypad"
          @update:model-value="handleChallengeInputUpdate"
          @submit="submitChallengeAnswer"
        />

        <div v-if="!challengeFeedback" class="m12-action-row">
          <button
            type="button"
            class="btn btn-soft m12-btn"
            @click="sfxTap(); challengeShowHint = !challengeShowHint"
          >
            {{ challengeShowHint ? '收起巧算提示' : '💡 巧算提示（不剧透）' }}
          </button>
          <button
            type="button"
            class="btn btn-soft m12-btn"
            @click="sfxTap(); finishChallenge(true)"
          >
            提前交卷结算
          </button>
        </div>

        <div v-if="challengeShowHint && !challengeFeedback" class="m12-banner is-hint" role="note">
          <strong>💡 提示：</strong>{{ currentChallengeLevel.hint }}
        </div>
      </template>

      <!-- C3：挑战结算与错题复盘 -->
      <template v-else-if="challengeStage === 'summary'">
        <div class="m12-topbar">
          <strong style="font-size: 1.16rem">
            {{
              challengeSummary.accuracy === 100
                ? '🏆 满分速算大师！8 题全对！'
                : challengeSummary.accuracy >= 75
                  ? '🌟 表现超棒！运算律已经很熟练啦！'
                  : '🌱 挑战完成！看看下面的巧算拆解，下一次更快！'
            }}
          </strong>
          <div class="m12-action-row">
            <button type="button" class="btn btn-primary m12-btn" @click="startChallenge">
              🔁 再来一局 3 分钟挑战
            </button>
            <button type="button" class="btn btn-soft m12-btn" @click="triggerPrintWorksheet">
              🖨️ 打印 A4 巩固卷
            </button>
          </div>
        </div>

        <div class="m12-challenge-summary-grid">
          <div class="m12-metric-card">
            <span>综合得分</span>
            <strong>{{ challengeSummary.score }} 分</strong>
          </div>
          <div class="m12-metric-card">
            <span>正确率</span>
            <strong>{{ challengeSummary.accuracy }}%</strong>
          </div>
          <div class="m12-metric-card">
            <span>最高连击</span>
            <strong>×{{ challengeSummary.maxCombo }}</strong>
          </div>
          <div class="m12-metric-card">
            <span>本局用时</span>
            <strong>{{ challengeSummary.usedLabel }}</strong>
          </div>
        </div>

        <div v-if="challengeSummary.wrong > 0" class="m12-banner is-info">
          📌 本局有 {{ challengeSummary.wrong }} 道题需要巩固，已自动同步到错题记录，快对照下方巧算步骤复盘吧！
        </div>

        <div class="m12-review-list">
          <div
            v-for="(rec, rIdx) in challengeRecords"
            :key="rec.level.id"
            class="m12-review-item"
            :class="rec.isCorrect ? 'is-correct' : 'is-wrong'"
          >
            <div class="m12-topbar">
              <strong style="font-size: 1rem">
                {{ rIdx + 1 }}. {{ rec.level.expression }} = {{ rec.level.answerText }}
              </strong>
              <span class="m12-pill" :class="rec.isCorrect ? 'is-mint' : 'is-amber'">
                {{ rec.isCorrect ? '✓ 答对' : rec.timedOut ? '⏱️ 超时未答' : `✗ 你填了 ${rec.userAnswer}` }}
              </span>
            </div>
            <p class="m12-subtitle" style="margin-top: 2px">
              <strong>{{ rec.level.lawName }}：</strong>{{ rec.level.solutionSteps.join(' ') }}
            </p>
          </div>
        </div>
      </template>
    </section>

    <!-- ==================== A4 巧算专练卷清洁打印页（仅 body.is-v12-smart-calc-printing 显示） ==================== -->
    <Teleport to="body">
      <div v-if="printSheet" class="m12-print-sheet" aria-hidden="true">
        <!-- 第 1 页：12 题学生巧算专练卷 -->
        <section class="m12-print-page">
          <header class="m12-print-head">
            <p class="m12-print-kicker">羊驼学习机 · 小学数学运算律与简便计算专题</p>
            <h1 class="m12-print-title">{{ printSheet.title }}（共 {{ printSheet.items.length }} 题）</h1>
            <div class="m12-print-meta">
              <span>姓名：{{ activeChildName }}</span>
              <span>日期：{{ printSheet.createdAt }}</span>
              <span>要求：用简便方法写出脱式过程</span>
              <span>用时：______ 分</span>
              <span>做对：____ / {{ printSheet.items.length }} 题</span>
            </div>
          </header>

          <ol class="m12-print-grid">
            <li v-for="(item, idx) in printSheet.items" :key="item.id" class="m12-print-q">
              <div class="m12-print-q-head">
                <p class="m12-print-q-expr">{{ idx + 1 }}. {{ item.expression }}</p>
                <span class="m12-print-q-cat">{{ item.categoryLabel }}</span>
              </div>
              <div class="m12-print-workline">=</div>
              <div class="m12-print-workline">=</div>
              <div class="m12-print-workline">=</div>
            </li>
          </ol>

          <footer class="m12-print-foot">
            <span>卷号：{{ printSheet.sheetId }}</span>
            <span>小贴士：先找凑整好朋友（25×4、125×8）或公因数，再动笔！</span>
          </footer>
        </section>

        <!-- 第 2 页：独立分页家长答案与巧算解析页 -->
        <section class="m12-print-page m12-print-answer-page">
          <header class="m12-print-head">
            <p class="m12-print-kicker">家长核对专用（独立分页，可单独裁切留存）</p>
            <h1 class="m12-print-title">{{ printSheet.title }} · 参考答案与巧算解析</h1>
            <div class="m12-print-meta">
              <span>卷号：{{ printSheet.sheetId }}</span>
              <span>日期：{{ printSheet.createdAt }}</span>
              <span>共 {{ printSheet.items.length }} 题</span>
            </div>
          </header>

          <ol class="m12-print-ans-list">
            <li v-for="(item, idx) in printSheet.items" :key="`ans-${item.id}`" class="m12-print-ans-row">
              <p class="m12-print-ans-main">
                {{ idx + 1 }}. {{ item.expression }} = {{ item.answerText }}（{{ item.lawName }}）
              </p>
              <p class="m12-print-ans-steps">
                巧算过程：{{ item.solutionSteps.join(' ') }}
              </p>
            </li>
          </ol>

          <footer class="m12-print-foot">
            <span>羊驼学习机 · 运算律简便计算巧算教练</span>
            <span>若某题错因是漏乘或变号，可在「闯关教练模式」重新演练对应关卡</span>
          </footer>
        </section>
      </div>
    </Teleport>
  </section>
</template>
