<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue';
import type { PortalSpeedSprintStats } from '../types/game';
import {
  buildDailyWorksheet,
  checkSpeedSprintAnswer,
  computeSpeedSprintSummary,
  getSpeedSprintCategoryMeta,
  pickSpeedSprintRound,
  SPEED_SPRINT_BANK,
  SPEED_SPRINT_CATEGORIES,
  SPEED_SPRINT_DURATION_SECONDS,
  SPEED_SPRINT_STEADY_COUNT,
  SPEED_SPRINT_WORKSHEET_COUNT,
  type SpeedSprintAnswerRecord,
  type SpeedSprintCategoryFilter,
  type SpeedSprintCategoryId,
  type SpeedSprintCompletePayload,
  type SpeedSprintInputMode,
  type SpeedSprintMode,
  type SpeedSprintQuestion
} from '../data/mathSpeedSprint';
import {
  playCelebrationSound,
  playMagicSound,
  playSoftNudgeSound,
  playTapSound
} from '../utils/soundEngine';
import MathNumericKeypad from './MathNumericKeypad.vue';
import MathScratchpadOverlay from './MathScratchpadOverlay.vue';
import '../styles/math-v18.css';

const props = defineProps<{
  stats?: PortalSpeedSprintStats;
  soundEnabled: boolean;
  childName?: string;
}>();

const emit = defineEmits<{
  back: [];
  complete: [payload: SpeedSprintCompletePayload];
}>();

type ActiveTab = 'steady' | 'sprint' | 'print';
type PlayPhase = 'ready' | 'playing' | 'summary';
type PrintPreviewView = 'student' | 'answer';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

const activeTab = ref<ActiveTab>('steady');
const selectedCategory = ref<SpeedSprintCategoryFilter>('all');
const inputMode = ref<SpeedSprintInputMode>('keypad');

// 练习状态
const playPhase = ref<PlayPhase>('playing');
const roundSeed = ref(1);
const questionQueue = ref<SpeedSprintQuestion[]>(
  pickSpeedSprintRound({
    category: 'all',
    count: SPEED_SPRINT_STEADY_COUNT,
    seed: 1
  })
);
const currentIndex = ref(0);
const keypadInput = ref('');
const selectedChoiceIndex = ref<number | null>(null);
const lastFeedback = ref<{
  correct: boolean;
  message: string;
  precisionHint?: string;
  expectedAnswer: string;
  trick: string;
  trapNote: string;
} | null>(null);
const records = ref<SpeedSprintAnswerRecord[]>([]);
const currentStreak = ref(0);
const maxStreak = ref(0);
const sessionWrongIds = ref<string[]>([]);
const roundCompletedEmitted = ref(false);

// 2 分钟倒计时
const secondsLeft = ref(SPEED_SPRINT_DURATION_SECONDS);
let sprintTimerId: number | null = null;
let autoAdvanceTimerId: number | null = null;

// A4 每日速算单工坊状态
const printSeed = ref(1);
const printCategory = ref<SpeedSprintCategoryFilter>('all');
const printIncludeWrongFirst = ref(true);
const printPreviewView = ref<PrintPreviewView>('student');
const isPrinting = ref(false);
let afterPrintCleanup: (() => void) | null = null;
let isUnmounted = false;

function playSound(kind: 'tap' | 'ok' | 'miss' | 'win'): void {
  if (!props.soundEnabled) return;
  if (kind === 'tap') playTapSound();
  else if (kind === 'ok') playMagicSound();
  else if (kind === 'miss') playSoftNudgeSound();
  else playCelebrationSound();
}

function clearTimers(): void {
  if (sprintTimerId !== null && typeof window !== 'undefined') {
    window.clearInterval(sprintTimerId);
    sprintTimerId = null;
  }
  if (autoAdvanceTimerId !== null && typeof window !== 'undefined') {
    window.clearTimeout(autoAdvanceTimerId);
    autoAdvanceTimerId = null;
  }
}

const currentPracticeMode = computed<SpeedSprintMode>(() =>
  activeTab.value === 'sprint' ? 'sprint' : 'steady'
);

const currentQuestion = computed<SpeedSprintQuestion | null>(
  () => questionQueue.value[currentIndex.value] ?? null
);

const currentCategoryMeta = computed(() =>
  currentQuestion.value
    ? getSpeedSprintCategoryMeta(currentQuestion.value.categoryId)
    : SPEED_SPRINT_CATEGORIES[0]!
);

const isAnswered = computed(() => lastFeedback.value !== null);

const steadyProgressPercent = computed(() => {
  const total = Math.max(1, questionQueue.value.length);
  const done = currentIndex.value + (isAnswered.value ? 1 : 0);
  return Math.min(100, Math.round((done / total) * 100));
});

const formattedCountdown = computed(() => {
  const safe = Math.max(0, secondsLeft.value);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
});

const liveCorrectCount = computed(() => records.value.filter((r) => r.correct).length);

const roundSummary = computed(() =>
  computeSpeedSprintSummary(records.value, currentPracticeMode.value, maxStreak.value)
);

const worksheetQuestions = computed<SpeedSprintQuestion[]>(() =>
  buildDailyWorksheet({
    category: printCategory.value,
    count: SPEED_SPRINT_WORKSHEET_COUNT,
    seed: printSeed.value,
    priorityWrongIds: printIncludeWrongFirst.value ? sessionWrongIds.value : []
  })
);

const todayLabel = computed(() => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
});

function buildBatchForSprint(seedOffset: number): SpeedSprintQuestion[] {
  const poolSize =
    selectedCategory.value === 'all'
      ? SPEED_SPRINT_BANK.length
      : SPEED_SPRINT_BANK.filter((q) => q.categoryId === selectedCategory.value).length;
  return pickSpeedSprintRound({
    category: selectedCategory.value,
    count: poolSize,
    seed: roundSeed.value + seedOffset,
    priorityWrongIds: sessionWrongIds.value
  });
}

function resetQuestionInputs(): void {
  keypadInput.value = '';
  selectedChoiceIndex.value = null;
  lastFeedback.value = null;
}

function startSteadyRound(incrementSeed = true): void {
  clearTimers();
  if (incrementSeed) {
    roundSeed.value += 1;
  }
  questionQueue.value = pickSpeedSprintRound({
    category: selectedCategory.value,
    count: SPEED_SPRINT_STEADY_COUNT,
    seed: roundSeed.value,
    priorityWrongIds: sessionWrongIds.value
  });
  currentIndex.value = 0;
  records.value = [];
  currentStreak.value = 0;
  maxStreak.value = 0;
  roundCompletedEmitted.value = false;
  resetQuestionInputs();
  playPhase.value = 'playing';
}

function prepareSprintReady(): void {
  clearTimers();
  secondsLeft.value = SPEED_SPRINT_DURATION_SECONDS;
  records.value = [];
  currentStreak.value = 0;
  maxStreak.value = 0;
  roundCompletedEmitted.value = false;
  resetQuestionInputs();
  playPhase.value = 'ready';
}

function startSprintNow(): void {
  playSound('tap');
  clearTimers();
  roundSeed.value += 1;
  questionQueue.value = buildBatchForSprint(0);
  currentIndex.value = 0;
  records.value = [];
  currentStreak.value = 0;
  maxStreak.value = 0;
  roundCompletedEmitted.value = false;
  secondsLeft.value = SPEED_SPRINT_DURATION_SECONDS;
  resetQuestionInputs();
  playPhase.value = 'playing';

  if (typeof window !== 'undefined') {
    sprintTimerId = window.setInterval(() => {
      if (secondsLeft.value <= 1) {
        secondsLeft.value = 0;
        finishCurrentRound();
        return;
      }
      secondsLeft.value -= 1;
    }, 1000);
  }
}

function finishCurrentRound(): void {
  clearTimers();
  playPhase.value = 'summary';
  playSound('win');

  if (!roundCompletedEmitted.value && records.value.length > 0) {
    roundCompletedEmitted.value = true;
    const summary = roundSummary.value;
    emit('complete', {
      score: summary.score,
      streak: summary.streak,
      correctCount: summary.correctCount,
      totalCount: summary.totalCount,
      weakCategoryIds: summary.weakCategoryIds,
      starsEarned: summary.starsEarned
    });
  }
}

function recordAnswer(rawAnswer: string, choiceIdx: number | null): void {
  const q = currentQuestion.value;
  if (!q || isAnswered.value) return;

  const check = checkSpeedSprintAnswer(q, rawAnswer);
  if (!check.normalized) return;

  selectedChoiceIndex.value = choiceIdx;
  records.value = [
    ...records.value,
    {
      question: q,
      userAnswer: check.normalized,
      correct: check.correct,
      precisionHint: check.precisionHint
    }
  ];

  if (check.correct) {
    currentStreak.value += 1;
    if (currentStreak.value > maxStreak.value) {
      maxStreak.value = currentStreak.value;
    }
    playSound('ok');
    lastFeedback.value = {
      correct: true,
      message:
        currentStreak.value >= 3
          ? `太棒啦！已经连续答对 ${currentStreak.value} 题！`
          : '答对啦！思路又快又稳。',
      expectedAnswer: q.answer,
      trick: q.trick,
      trapNote: q.trapNote
    };
    // 2 分钟冲关答对时极速自动切下一题，不浪费宝贵时间
    if (activeTab.value === 'sprint' && typeof window !== 'undefined') {
      autoAdvanceTimerId = window.setTimeout(() => {
        autoAdvanceTimerId = null;
        if (playPhase.value === 'playing' && isAnswered.value) {
          goNextQuestion();
        }
      }, 420);
    }
  } else {
    currentStreak.value = 0;
    if (!sessionWrongIds.value.includes(q.id)) {
      sessionWrongIds.value = [...sessionWrongIds.value, q.id];
    }
    playSound('miss');
    lastFeedback.value = {
      correct: false,
      message: check.precisionHint
        ? check.precisionHint
        : `这题正确答案是 ${q.answer}${q.unit ? ` ${q.unit}` : ''}，记住下面的避坑口诀！`,
      precisionHint: check.precisionHint,
      expectedAnswer: q.answer,
      trick: q.trick,
      trapNote: q.trapNote
    };
  }
}

function handleKeypadSubmit(): void {
  if (!keypadInput.value.trim()) return;
  recordAnswer(keypadInput.value, null);
}

function handleChoicePick(optIdx: number): void {
  const q = currentQuestion.value;
  if (!q || isAnswered.value) return;
  const val = q.options[optIdx];
  if (val === undefined) return;
  recordAnswer(val, optIdx);
}

function goNextQuestion(): void {
  if (autoAdvanceTimerId !== null && typeof window !== 'undefined') {
    window.clearTimeout(autoAdvanceTimerId);
    autoAdvanceTimerId = null;
  }
  playSound('tap');

  if (activeTab.value === 'steady') {
    if (currentIndex.value + 1 >= questionQueue.value.length) {
      finishCurrentRound();
      return;
    }
    currentIndex.value += 1;
    resetQuestionInputs();
    return;
  }

  // 2 分钟冲关模式：题池用尽自动追加新一轮洗牌
  if (currentIndex.value + 1 >= questionQueue.value.length) {
    const more = buildBatchForSprint(questionQueue.value.length + 13);
    questionQueue.value = [...questionQueue.value, ...more];
  }
  currentIndex.value += 1;
  resetQuestionInputs();
}

function switchTab(next: ActiveTab): void {
  if (activeTab.value === next) return;
  playSound('tap');
  clearTimers();
  activeTab.value = next;
  if (next === 'steady') {
    startSteadyRound(true);
  } else if (next === 'sprint') {
    prepareSprintReady();
  }
}

function selectCategory(cat: SpeedSprintCategoryFilter): void {
  if (selectedCategory.value === cat) return;
  playSound('tap');
  selectedCategory.value = cat;
  if (activeTab.value === 'steady') {
    startSteadyRound(true);
  } else if (activeTab.value === 'sprint') {
    prepareSprintReady();
  }
}

function drillWeakCategory(catId: SpeedSprintCategoryId): void {
  playSound('tap');
  selectedCategory.value = catId;
  activeTab.value = 'steady';
  startSteadyRound(true);
}

function openPrintWithSessionWrong(): void {
  playSound('tap');
  clearTimers();
  printCategory.value = selectedCategory.value;
  printIncludeWrongFirst.value = true;
  printPreviewView.value = 'student';
  activeTab.value = 'print';
}

// ==================== A4 独立安全打印（专用类名 is-v18-speed-sprint-printing） ====================
function cleanupPrintMode(): void {
  if (afterPrintCleanup) {
    afterPrintCleanup();
    afterPrintCleanup = null;
  }
  if (typeof document !== 'undefined') {
    document.body.classList.remove('is-v18-speed-sprint-printing');
  }
  isPrinting.value = false;
}

async function triggerPrintWorksheet(): Promise<void> {
  if (typeof window === 'undefined' || typeof window.print !== 'function') return;
  if (worksheetQuestions.value.length === 0) return;
  playSound('tap');
  cleanupPrintMode();
  isPrinting.value = true;
  await nextTick();
  if (isUnmounted) {
    cleanupPrintMode();
    return;
  }
  if (typeof document !== 'undefined') {
    document.body.classList.add('is-v18-speed-sprint-printing');
  }

  const onDone = () => cleanupPrintMode();
  const printMql =
    typeof window.matchMedia === 'function' ? window.matchMedia('print') : null;
  const onMediaChange = (event: MediaQueryListEvent) => {
    if (!event.matches) cleanupPrintMode();
  };
  const fallbackTimer = window.setTimeout(onDone, 60_000);

  window.addEventListener('afterprint', onDone, { once: true });
  window.addEventListener('focus', onDone, { once: true });
  printMql?.addEventListener?.('change', onMediaChange);

  afterPrintCleanup = () => {
    window.clearTimeout(fallbackTimer);
    window.removeEventListener('afterprint', onDone);
    window.removeEventListener('focus', onDone);
    printMql?.removeEventListener?.('change', onMediaChange);
  };

  try {
    window.print();
  } catch {
    cleanupPrintMode();
  }
}

function handleBack(): void {
  playSound('tap');
  clearTimers();
  cleanupPrintMode();
  emit('back');
}

onBeforeUnmount(() => {
  isUnmounted = true;
  clearTimers();
  cleanupPrintMode();
});
</script>

<template>
  <section class="v18-ss-page" aria-label="四年级计算与单位换算 2 分钟满分冲关">
    <div class="v18-ss-container">
      <!-- 顶栏 -->
      <header class="v18-ss-header">
        <div class="v18-ss-header-left">
          <button type="button" class="v18-ss-btn" @click="handleBack">
            ← 返回数学
          </button>
          <div class="v18-ss-header-copy">
            <h1>⚡ 四年级计算 &amp; 单位换算满分冲关</h1>
            <p>
              <template v-if="childName">{{ childName }} 的期末速算防丢分道场 · </template>
              5 大高频失分专题共 {{ SPEED_SPRINT_BANK.length }} 题 · 随时呼出右下角草稿纸列竖式
            </p>
          </div>
        </div>

        <div class="v18-ss-stats-badges">
          <span class="v18-ss-pill is-mint">
            🏆 最高分 {{ stats?.bestScore ?? 0 }}
          </span>
          <span class="v18-ss-pill is-amber">
            🔥 最高连对 {{ stats?.bestStreak ?? 0 }}
          </span>
          <span class="v18-ss-pill">
            🎯 已练 {{ stats?.totalRounds ?? 0 }} 轮
          </span>
        </div>
      </header>

      <!-- 三模式导航 -->
      <div class="v18-ss-mode-tabs" role="tablist" aria-label="速算练习与打印模式">
        <button
          type="button"
          role="tab"
          class="v18-ss-mode-tab"
          :class="{ 'is-active': activeTab === 'steady' }"
          :aria-selected="activeTab === 'steady'"
          @click="switchTab('steady')"
        >
          <strong>🛡️ 稳准练 10 题</strong>
          <span>无倒计时压力，逐题拆解避坑口诀</span>
        </button>

        <button
          type="button"
          role="tab"
          class="v18-ss-mode-tab"
          :class="{ 'is-active': activeTab === 'sprint' }"
          :aria-selected="activeTab === 'sprint'"
          @click="switchTab('sprint')"
        >
          <strong>⚡ 2 分钟极限满分冲关</strong>
          <span>限时冲刺手速与准确度，挑战连对纪录</span>
        </button>

        <button
          type="button"
          role="tab"
          class="v18-ss-mode-tab"
          :class="{ 'is-active': activeTab === 'print' }"
          :aria-selected="activeTab === 'print'"
          @click="switchTab('print')"
        >
          <strong>🖨️ A4 每日速算单工坊</strong>
          <span>20 题两栏打印 + 独立分页家长答案页</span>
        </button>
      </div>

      <!-- ==================== 模式 1 & 2：稳准 10 题 / 2 分钟冲关 ==================== -->
      <template v-if="activeTab !== 'print'">
        <!-- 专题筛选 + 作答方式切换 -->
        <section class="v18-ss-filter-card" aria-label="专题与作答方式筛选">
          <div class="v18-ss-filter-row">
            <div class="v18-ss-cat-pills" role="group" aria-label="按专题筛选">
              <button
                type="button"
                class="v18-ss-cat-pill"
                :class="{ 'is-active': selectedCategory === 'all' }"
                :aria-pressed="selectedCategory === 'all'"
                @click="selectCategory('all')"
              >
                🌟 全部综合（60题）
              </button>
              <button
                v-for="cat in SPEED_SPRINT_CATEGORIES"
                :key="cat.id"
                type="button"
                class="v18-ss-cat-pill"
                :class="{ 'is-active': selectedCategory === cat.id }"
                :aria-pressed="selectedCategory === cat.id"
                @click="selectCategory(cat.id)"
              >
                {{ cat.emoji }} {{ cat.shortLabel }}
              </button>
            </div>

            <div class="v18-ss-input-switch" role="group" aria-label="作答方式切换">
              <button
                type="button"
                class="v18-ss-cat-pill"
                :class="{ 'is-active': inputMode === 'keypad' }"
                :aria-pressed="inputMode === 'keypad'"
                @click="playSound('tap'); inputMode = 'keypad'"
              >
                ⌨️ 数字小键盘
              </button>
              <button
                type="button"
                class="v18-ss-cat-pill"
                :class="{ 'is-active': inputMode === 'choice' }"
                :aria-pressed="inputMode === 'choice'"
                @click="playSound('tap'); inputMode = 'choice'"
              >
                🔘 四选一快答
              </button>
            </div>
          </div>
        </section>

        <!-- 2 分钟冲关开赛前准备界面 -->
        <section v-if="activeTab === 'sprint' && playPhase === 'ready'" class="v18-ss-stage-card">
          <div class="v18-ss-ready-box">
            <h2>⚡ 2 分钟极限满分冲关 · 准备好了吗？</h2>
            <p>
              2 分钟内尽可能又准又快地作答，答对自动连跳下一题！
              遇到大数或小数退位减，随时点右下角「✍️ 草稿纸」列竖式，不用硬憋。
            </p>
            <div class="v18-ss-stats-badges">
              <span class="v18-ss-pill">
                范围：{{
                  selectedCategory === 'all'
                    ? '5 大专题综合'
                    : getSpeedSprintCategoryMeta(selectedCategory).label
                }}
              </span>
              <span class="v18-ss-pill is-mint">
                作答：{{ inputMode === 'keypad' ? '内置数字小键盘（0 系统键盘）' : '四选一快速点选' }}
              </span>
            </div>
            <button
              type="button"
              class="v18-ss-btn v18-ss-btn--primary"
              @click="startSprintNow"
            >
              🚀 开始 2 分钟倒计时冲关
            </button>
          </div>
        </section>

        <!-- 答题进行中 -->
        <section
          v-else-if="playPhase === 'playing' && currentQuestion"
          class="v18-ss-stage-card"
        >
          <div class="v18-ss-hud">
            <div class="v18-ss-stats-badges">
              <span
                v-if="activeTab === 'sprint'"
                class="v18-ss-timer"
                :class="{ 'is-urgent': secondsLeft <= 20 }"
                aria-live="off"
              >
                ⏱️ {{ formattedCountdown }}
              </span>
              <span v-else class="v18-ss-pill">
                第 {{ currentIndex + 1 }} / {{ questionQueue.length }} 题
              </span>
              <span class="v18-ss-pill is-mint">
                ✅ 答对 {{ liveCorrectCount }} / {{ records.length }}
              </span>
              <span class="v18-ss-pill is-amber">
                🔥 连对 {{ currentStreak }}
              </span>
            </div>

            <button
              v-if="activeTab === 'sprint' && records.length > 0"
              type="button"
              class="v18-ss-btn"
              @click="finishCurrentRound"
            >
              提前交卷结算
            </button>
            <button
              v-else-if="activeTab === 'steady'"
              type="button"
              class="v18-ss-btn"
              @click="playSound('tap'); startSteadyRound(true)"
            >
              🔄 换一组 10 题
            </button>
          </div>

          <div
            v-if="activeTab === 'steady'"
            class="v18-ss-progress-track"
            role="progressbar"
            :aria-valuenow="steadyProgressPercent"
            aria-valuemin="0"
            aria-valuemax="100"
          >
            <div
              class="v18-ss-progress-fill"
              :style="{ width: `${steadyProgressPercent}%` }"
            />
          </div>

          <!-- 题干展示卡 -->
          <div class="v18-ss-q-box">
            <div class="v18-ss-q-meta">
              <span class="v18-ss-pill is-mint">
                {{ currentCategoryMeta.emoji }} {{ currentCategoryMeta.label }}
              </span>
              <span class="v18-ss-pill">
                {{ currentQuestion.term === '4u' ? '四年级上册' : '四年级下册' }}
              </span>
              <span
                v-if="currentQuestion.exactTrailingZero"
                class="v18-ss-precision-badge"
              >
                ⚠️ 注意保留小数位数（末尾 0 勿省）
              </span>
            </div>

            <p class="v18-ss-q-prompt">{{ currentQuestion.prompt }}</p>
          </div>

          <!-- 作答区：内置 MathNumericKeypad（0 系统键盘）或 四选一点选 -->
          <MathNumericKeypad
            v-if="inputMode === 'keypad'"
            v-model="keypadInput"
            :label="currentQuestion.unit ? `填写数值（单位：${currentQuestion.unit}）` : '输入计算结果'"
            :unit="currentQuestion.unit"
            :allow-decimal="currentQuestion.allowDecimal"
            :disabled="isAnswered"
            :invalid="Boolean(lastFeedback && !lastFeedback.correct)"
            submit-label="确认提交"
            placeholder="点下方数字键输入"
            input-id="v18-speed-sprint-num-input"
            @submit="handleKeypadSubmit"
          />

          <div
            v-else
            class="v18-ss-choice-grid"
            role="group"
            aria-label="四选一答案选项"
          >
            <button
              v-for="(opt, idx) in currentQuestion.options"
              :key="`${currentQuestion.id}-opt-${idx}`"
              type="button"
              class="v18-ss-choice-btn"
              :class="{
                'is-correct': isAnswered && idx === currentQuestion.correctIndex,
                'is-wrong':
                  isAnswered &&
                  selectedChoiceIndex === idx &&
                  idx !== currentQuestion.correctIndex
              }"
              :disabled="isAnswered"
              @click="handleChoicePick(idx)"
            >
              <span class="v18-ss-choice-letter">{{ OPTION_LETTERS[idx] }}</span>
              <span>{{ opt }}<template v-if="currentQuestion.unit"> {{ currentQuestion.unit }}</template></span>
            </button>
          </div>

          <!-- 实时判题与避坑口诀反馈 -->
          <div
            v-if="lastFeedback"
            class="v18-ss-feedback"
            :class="lastFeedback.correct ? 'is-ok' : 'is-err'"
            role="status"
            aria-live="polite"
          >
            <div class="v18-ss-feedback-head">
              <strong>
                {{ lastFeedback.correct ? '🎉 ' : '🌱 ' }}{{ lastFeedback.message }}
              </strong>
              <button
                type="button"
                class="v18-ss-btn v18-ss-btn--primary"
                @click="goNextQuestion"
              >
                {{
                  activeTab === 'steady' && currentIndex + 1 >= questionQueue.length
                    ? '查看本轮结算 →'
                    : '下一题 →'
                }}
              </button>
            </div>
            <p>💡 巧算口诀：{{ lastFeedback.trick }}</p>
            <p>⚠️ 易错提醒：{{ lastFeedback.trapNote }}</p>
          </div>
        </section>

        <!-- 本轮结算报告 -->
        <section v-else-if="playPhase === 'summary'" class="v18-ss-stage-card">
          <div class="v18-ss-hud">
            <div>
              <h2 style="margin: 0; font-size: 1.3rem;">
                {{
                  roundSummary.score >= 90
                    ? '🏆 满分冲关小达人！'
                    : roundSummary.score >= 70
                      ? '🌟 表现很稳，再把易错点收干净！'
                      : '💪 发现薄弱专题就是进步的开始！'
                }}
              </h2>
              <p style="margin: 4px 0 0; color: var(--v18-ss-muted); font-size: 0.88rem;">
                {{
                  activeTab === 'sprint'
                    ? '2 分钟极限冲关已完成'
                    : '稳准 10 题专项训练已完成'
                }}
                <template v-if="roundSummary.starsEarned > 0">
                  · 本轮收获 +{{ roundSummary.starsEarned }} 颗星 ★
                </template>
              </p>
            </div>
          </div>

          <div class="v18-ss-summary-grid">
            <div class="v18-ss-metric">
              <span class="v18-ss-metric-val">{{ roundSummary.score }}</span>
              <span class="v18-ss-metric-label">本轮综合得分</span>
            </div>
            <div class="v18-ss-metric">
              <span class="v18-ss-metric-val">{{ roundSummary.accuracy }}%</span>
              <span class="v18-ss-metric-label">
                正确率（{{ roundSummary.correctCount }}/{{ roundSummary.totalCount }}）
              </span>
            </div>
            <div class="v18-ss-metric">
              <span class="v18-ss-metric-val">{{ roundSummary.streak }}</span>
              <span class="v18-ss-metric-label">本轮最高连对</span>
            </div>
            <div class="v18-ss-metric">
              <span class="v18-ss-metric-val">+{{ roundSummary.starsEarned }}★</span>
              <span class="v18-ss-metric-label">本轮星星奖励</span>
            </div>
          </div>

          <!-- 薄弱专题归类 -->
          <div v-if="roundSummary.weakCategoryCounts.length > 0" class="v18-ss-weak-box">
            <h3>🎯 本轮失分专题定位（点专题一键加练）</h3>
            <div class="v18-ss-cat-pills">
              <button
                v-for="weak in roundSummary.weakCategoryCounts"
                :key="weak.categoryId"
                type="button"
                class="v18-ss-btn"
                @click="drillWeakCategory(weak.categoryId)"
              >
                🎯 专攻「{{ weak.label }}」（错 {{ weak.wrongCount }} 题）
              </button>
            </div>
          </div>

          <!-- 错题复盘清单 -->
          <div v-if="roundSummary.wrongRecords.length > 0">
            <h3 style="margin: 0 0 10px; font-size: 1rem;">
              📝 本轮错题复盘（共 {{ roundSummary.wrongRecords.length }} 题）
            </h3>
            <ul class="v18-ss-wrong-list">
              <li
                v-for="(rec, idx) in roundSummary.wrongRecords"
                :key="`${rec.question.id}-${idx}`"
                class="v18-ss-wrong-item"
              >
                <div class="v18-ss-wrong-top">
                  <strong>{{ rec.question.prompt }}</strong>
                  <span class="v18-ss-wrong-ans">
                    你的答案：{{ rec.userAnswer }} · 正确：{{ rec.question.answer
                    }}{{ rec.question.unit ? ` ${rec.question.unit}` : '' }}
                  </span>
                </div>
                <p class="v18-ss-wrong-trick">💡 {{ rec.question.trick }}</p>
              </li>
            </ul>
          </div>

          <div class="v18-ss-summary-actions">
            <button
              type="button"
              class="v18-ss-btn v18-ss-btn--primary"
              @click="
                activeTab === 'sprint' ? startSprintNow() : startSteadyRound(true)
              "
            >
              🔄 再冲一轮
            </button>
            <button
              type="button"
              class="v18-ss-btn v18-ss-btn--soft"
              @click="openPrintWithSessionWrong"
            >
              🖨️ 生成 A4 每日速算单（优先带入错题）
            </button>
          </div>
        </section>
      </template>

      <!-- ==================== 模式 3：A4 每日速算单打印工坊 ==================== -->
      <template v-else>
        <section class="v18-ss-filter-card" aria-label="A4 每日速算单组卷设置">
          <div class="v18-ss-filter-row">
            <div class="v18-ss-cat-pills" role="group" aria-label="选择速算单专题">
              <button
                type="button"
                class="v18-ss-cat-pill"
                :class="{ 'is-active': printCategory === 'all' }"
                :aria-pressed="printCategory === 'all'"
                @click="playSound('tap'); printCategory = 'all'"
              >
                🌟 5 大专题综合 20 题
              </button>
              <button
                v-for="cat in SPEED_SPRINT_CATEGORIES"
                :key="`print-${cat.id}`"
                type="button"
                class="v18-ss-cat-pill"
                :class="{ 'is-active': printCategory === cat.id }"
                :aria-pressed="printCategory === cat.id"
                @click="playSound('tap'); printCategory = cat.id"
              >
                {{ cat.emoji }} 侧重{{ cat.shortLabel }}
              </button>
            </div>
          </div>

          <div class="v18-ss-filter-row">
            <div class="v18-ss-cat-pills">
              <button
                type="button"
                class="v18-ss-btn"
                @click="playSound('tap'); printSeed += 1"
              >
                🎲 换一套新 20 题
              </button>
              <button
                type="button"
                class="v18-ss-btn"
                :class="{ 'v18-ss-btn--soft': printIncludeWrongFirst }"
                :aria-pressed="printIncludeWrongFirst"
                @click="playSound('tap'); printIncludeWrongFirst = !printIncludeWrongFirst"
              >
                {{
                  printIncludeWrongFirst
                    ? `✅ 优先编入本次错题（${sessionWrongIds.length} 题）`
                    : '未优先编入本次错题'
                }}
              </button>
              <button
                type="button"
                class="v18-ss-btn"
                @click="
                  playSound('tap');
                  printPreviewView = printPreviewView === 'student' ? 'answer' : 'student';
                "
              >
                {{
                  printPreviewView === 'student'
                    ? '👀 预览家长答案页'
                    : '📄 切回学生练习单预览'
                }}
              </button>
            </div>

            <button
              type="button"
              class="v18-ss-btn v18-ss-btn--primary"
              :disabled="isPrinting || worksheetQuestions.length === 0"
              @click="triggerPrintWorksheet"
            >
              🖨️ 一键打印 A4 每日速算单（含家长答案页）
            </button>
          </div>
        </section>

        <!-- 屏幕预览 -->
        <section class="v18-ss-print-preview" aria-label="A4 每日速算单预览">
          <div class="v18-ss-preview-head">
            <div>
              <h2>
                {{
                  printPreviewView === 'student'
                    ? '📄 学生 A4 练习单预览（第 1 页）'
                    : '🔑 家长核对答案页预览（第 2 页独立分页）'
                }}
              </h2>
              <p style="margin: 4px 0 0; font-size: 0.84rem; color: var(--v18-ss-muted);">
                打印时将自动隐藏网页导航，按标准 A4 两栏排版输出练习单 + 独立分页家长答案页。
              </p>
            </div>
            <span class="v18-ss-pill is-mint">
              共 {{ worksheetQuestions.length }} 题 · 满分 100 分（每题 5 分）
            </span>
          </div>

          <div class="v18-ss-preview-grid">
            <div
              v-for="(q, idx) in worksheetQuestions"
              :key="`preview-${q.id}`"
              class="v18-ss-preview-item"
            >
              <div class="v18-ss-preview-q">
                {{ idx + 1 }}. {{ q.prompt }}
              </div>
              <template v-if="printPreviewView === 'answer'">
                <div class="v18-ss-preview-ans">
                  答案：{{ q.answer }}{{ q.unit ? ` ${q.unit}` : '' }}
                </div>
                <div class="v18-ss-preview-trick">💡 {{ q.trick }}</div>
              </template>
              <div v-else class="v18-ss-preview-trick">
                [{{ getSpeedSprintCategoryMeta(q.categoryId).shortLabel }}] 作答：__________
              </div>
            </div>
          </div>
        </section>
      </template>
    </div>

    <!-- 内置全站悬浮手写草稿纸：答题时随时一键弹出列竖式 -->
    <MathScratchpadOverlay
      :context-key="currentQuestion?.id ?? activeTab"
      :bottom-offset="24"
    />

    <!-- A4 每日速算单独立打印容器（Teleport 到 body，避免被外层布局截断） -->
    <Teleport to="body">
      <div class="v18-speed-print-sheet" aria-hidden="true">
        <!-- 第 1 页：孩子 A4 两栏速算练习单（绝对不含答案） -->
        <section class="v18-print-page">
          <header class="v18-print-head">
            <div>
              <p class="v18-print-kicker">羊驼学习机 · 四年级期末计算满分每日一练</p>
              <h1 class="v18-print-title">四年级每日速算与单位换算练习单（20 题）</h1>
            </div>
            <div class="v18-print-meta">
              <span>姓名：{{ childName || '________' }}</span>
              <span>日期：{{ todayLabel }}</span>
              <span>用时：___分___秒</span>
              <span>得分：_____ / 100</span>
            </div>
          </header>

          <p class="v18-print-tip">
            要求：每题 5 分，先看清单位进率与运算顺序再动笔；近似数按要求保留小数位数（末尾 0 勿省略）。
          </p>

          <div class="v18-print-grid">
            <div
              v-for="(q, idx) in worksheetQuestions"
              :key="`sheet-q-${q.id}`"
              class="v18-print-item"
            >
              <div class="v18-print-item-top">
                <span class="v18-print-no">{{ idx + 1 }}.</span>
                <span class="v18-print-cat">
                  {{ getSpeedSprintCategoryMeta(q.categoryId).shortLabel }}
                </span>
              </div>
              <div class="v18-print-expr">{{ q.prompt }}</div>
              <div class="v18-print-blank">
                {{ q.unit ? `单位：${q.unit}` : '答：' }}
              </div>
            </div>
          </div>

          <footer class="v18-print-footer">
            <span>✅ 做完请用逆运算或估算法自查一遍，再交由家长对照第 2 页核对。</span>
            <span>羊驼学习机 · 第 1 页（练习单）</span>
          </footer>
        </section>

        <!-- 第 2 页：独立分页家长答案与避坑速查页 -->
        <section class="v18-print-page v18-print-page--answer">
          <header class="v18-print-head">
            <div>
              <p class="v18-print-kicker">羊驼学习机 · 家长 30 秒批改速查页</p>
              <h1 class="v18-print-title">四年级每日速算单 · 家长参考答案与巧算口诀</h1>
            </div>
            <div class="v18-print-meta">
              <span>日期：{{ todayLabel }}</span>
              <span>共 {{ worksheetQuestions.length }} 题</span>
            </div>
          </header>

          <div class="v18-print-grid">
            <div
              v-for="(q, idx) in worksheetQuestions"
              :key="`sheet-a-${q.id}`"
              class="v18-print-item"
            >
              <div class="v18-print-item-top">
                <span class="v18-print-no">{{ idx + 1 }}. {{ q.prompt }}</span>
              </div>
              <div class="v18-print-ans-line">
                答案：{{ q.answer }}{{ q.unit ? ` ${q.unit}` : '' }}
              </div>
              <div class="v18-print-trick-line">
                口诀：{{ q.trick }}
              </div>
            </div>
          </div>

          <footer class="v18-print-footer">
            <span>💡 建议把孩子出错的题用红笔圈出，明天先重做这几道同类题。</span>
            <span>羊驼学习机 · 第 2 页（家长答案页）</span>
          </footer>
        </section>
      </div>
    </Teleport>
  </section>
</template>
