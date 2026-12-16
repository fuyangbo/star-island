<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { GRADE_META } from '../data/levelsCatalog';
import { normalizeCurriculumKeyInput } from '../engine/curriculumEngine';
import {
  checkMentalMathAnswer,
  formatMentalMathDuration,
  generateMentalMathRound,
  loadMentalMathRecord,
  saveMentalMathRoundRecord,
  summarizeMentalMathRound,
  type MentalMathChildRecord,
  type MentalMathQuestion,
  type MentalMathQuestionResult,
  type MentalMathRoundSummary,
  type MentalMathSemester
} from '../engine/mentalMathEngine';
import { getBeijingDateKey } from '../../../../packages/shared/src/focusTimer';
import type { GradeLevel, MentalMathStats } from '../types/game';
import {
  playCelebrationSound,
  playMagicSound,
  playSoftNudgeSound,
  playTapSound
} from '../utils/soundEngine';
import MathNumericKeypad from './MathNumericKeypad.vue';

const props = defineProps<{
  grade: GradeLevel;
  childScope?: string;
  childName?: string;
  cloudStats?: MentalMathStats;
}>();

const emit = defineEmits<{
  back: [];
  completeRound: [
    payload: {
      levelId: string;
      stars: number;
      grade: GradeLevel;
      semester: MentalMathSemester;
      accuracy: number;
      elapsedMs: number;
      streak: number;
      correct: number;
      total: number;
      date: string;
    }
  ];
}>();

const semester = ref<MentalMathSemester>('upper');
const isRetryMode = ref(false);
const questions = ref<MentalMathQuestion[]>([]);
const currentIndex = ref(0);
const answerInput = ref('');
const results = ref<MentalMathQuestionResult[]>([]);
const wrongQuestionPool = ref<MentalMathQuestion[]>([]);
const currentStreak = ref(0);
const elapsedMs = ref(0);
const roundStartedAt = ref(0);
const roundFinished = ref(false);
const roundSummary = ref<MentalMathRoundSummary | null>(null);
const retryRemainingWrong = ref<MentalMathQuestion[]>([]);
const record = ref<MentalMathChildRecord>(loadMentalMathRecord(props.childScope));

/** 合并本机与云端口算记录（取优展示），确保换设备登录也能立刻看到历史战绩 */
const displayRecord = computed<MentalMathChildRecord>(() => {
  const local = record.value;
  const cloud = props.cloudStats;
  if (!cloud) return local;

  const todayKey = getBeijingDateKey();
  const cloudToday =
    (Object.hasOwn(cloud.daily, todayKey) ? cloud.daily[todayKey] : undefined) ??
    (Object.hasOwn(cloud.daily, local.todayDate) ? cloud.daily[local.todayDate] : undefined);
  const cloudBestTimeMs =
    typeof cloud.bestSeconds === 'number' && cloud.bestSeconds >= 1
      ? cloud.bestSeconds * 1000
      : null;

  let bestTimeMs: number | null = local.bestTimeMs;
  if (cloudBestTimeMs !== null) {
    bestTimeMs = bestTimeMs === null ? cloudBestTimeMs : Math.min(bestTimeMs, cloudBestTimeMs);
  }

  return {
    ...local,
    todayRounds: Math.max(local.todayRounds, cloudToday?.rounds ?? 0),
    totalRounds: Math.max(local.totalRounds, cloud.totalRounds),
    bestAccuracy: Math.max(local.bestAccuracy, cloud.bestAccuracy),
    bestStreak: Math.max(local.bestStreak, cloud.bestStreak),
    bestTimeMs
  };
});

// 单题作答反馈（答对短闪、答错停留看巧算提示）
const stepFeedback = ref<{
  kind: 'correct' | 'wrong';
  expectedText: string;
  userInput: string;
  tip: string;
} | null>(null);
const inputInvalid = ref(false);

let elapsedTimer: ReturnType<typeof setInterval> | null = null;
let autoNextTimer: ReturnType<typeof setTimeout> | null = null;

const currentQuestion = computed<MentalMathQuestion | null>(
  () => questions.value[currentIndex.value] ?? null
);

const progressPercent = computed(() => {
  const total = questions.value.length;
  if (total <= 0) return 0;
  if (roundFinished.value) return 100;
  return Math.round((results.value.length / total) * 100);
});

const gradeLabel = computed(() => GRADE_META[props.grade].label);
const semesterLabel = computed(() => (semester.value === 'upper' ? '上册' : '下册'));
const formattedElapsed = computed(() => formatMentalMathDuration(elapsedMs.value));

const syllabusHint = computed(() => {
  if (props.grade === 4) {
    return semester.value === 'upper'
      ? '整十整百乘除 · 两/三位数口算 · 商不变规律'
      : '四则混合 · 乘法分配律/结合律 · 小数加减';
  }
  if (props.grade === 5) {
    return semester.value === 'upper'
      ? '小数乘除口算 · 简易方程心算 · 多边形面积'
      : '小数乘除巧算 · 简易方程心算 · 面积与体积公式';
  }
  return semester.value === 'upper'
    ? '百分数与分数互化 · 比与按比分配 · 分数乘除化简'
    : '百分数折扣 · 解比例心算 · 分数乘除化简';
});

function clearTimers() {
  if (elapsedTimer !== null) {
    clearInterval(elapsedTimer);
    elapsedTimer = null;
  }
  if (autoNextTimer !== null) {
    clearTimeout(autoNextTimer);
    autoNextTimer = null;
  }
}

function startElapsedTicker() {
  if (elapsedTimer !== null) {
    clearInterval(elapsedTimer);
  }
  elapsedTimer = setInterval(() => {
    if (!roundFinished.value && roundStartedAt.value > 0) {
      elapsedMs.value = Date.now() - roundStartedAt.value;
    }
  }, 250);
}

function startNewRound(nextSemester: MentalMathSemester = semester.value) {
  clearTimers();
  semester.value = nextSemester;
  isRetryMode.value = false;
  questions.value = generateMentalMathRound(props.grade, nextSemester);
  currentIndex.value = 0;
  answerInput.value = '';
  results.value = [];
  wrongQuestionPool.value = [];
  retryRemainingWrong.value = [];
  currentStreak.value = 0;
  stepFeedback.value = null;
  inputInvalid.value = false;
  roundFinished.value = false;
  roundSummary.value = null;
  roundStartedAt.value = Date.now();
  elapsedMs.value = 0;
  startElapsedTicker();
}

function startRetryWrongRound() {
  const pool = isRetryMode.value ? retryRemainingWrong.value : wrongQuestionPool.value;
  if (pool.length === 0) return;
  playTapSound();
  clearTimers();
  isRetryMode.value = true;
  questions.value = pool.map((q, idx) => ({ ...q, index: idx + 1 }));
  currentIndex.value = 0;
  answerInput.value = '';
  results.value = [];
  retryRemainingWrong.value = [];
  currentStreak.value = 0;
  stepFeedback.value = null;
  inputInvalid.value = false;
  roundFinished.value = false;
  roundSummary.value = null;
  roundStartedAt.value = Date.now();
  elapsedMs.value = 0;
  startElapsedTicker();
}

function switchSemester(next: MentalMathSemester) {
  if (semester.value === next && !roundFinished.value) return;
  playTapSound();
  startNewRound(next);
}

function finishRound() {
  clearTimers();
  const finalElapsed =
    roundStartedAt.value > 0 ? Math.max(1000, Date.now() - roundStartedAt.value) : elapsedMs.value;
  elapsedMs.value = finalElapsed;
  const summary = summarizeMentalMathRound(results.value, finalElapsed);
  roundSummary.value = summary;
  roundFinished.value = true;
  stepFeedback.value = null;

  if (!isRetryMode.value) {
    record.value = saveMentalMathRoundRecord(props.childScope, summary);
    const todayKey = getBeijingDateKey();
    if (summary.stars > 0) {
      playCelebrationSound();
    } else {
      playSoftNudgeSound();
    }
    emit('completeRound', {
      levelId: `mental-math-${props.grade}-${semester.value}-${todayKey}`,
      stars: summary.stars,
      grade: props.grade,
      semester: semester.value,
      accuracy: summary.accuracy,
      elapsedMs: finalElapsed,
      streak: summary.maxStreak,
      correct: summary.correct,
      total: summary.total,
      date: todayKey
    });
  } else {
    playCelebrationSound();
  }
}

function advanceToNextQuestion() {
  if (autoNextTimer !== null) {
    clearTimeout(autoNextTimer);
    autoNextTimer = null;
  }
  stepFeedback.value = null;
  inputInvalid.value = false;
  answerInput.value = '';

  if (currentIndex.value + 1 >= questions.value.length) {
    finishRound();
    return;
  }
  currentIndex.value += 1;
}

function submitCurrentAnswer() {
  if (roundFinished.value) return;
  if (stepFeedback.value) {
    if (stepFeedback.value.kind === 'wrong') {
      playTapSound();
      advanceToNextQuestion();
    }
    return;
  }

  const question = currentQuestion.value;
  if (!question) return;
  const trimmed = answerInput.value.trim();
  if (!trimmed) {
    inputInvalid.value = true;
    playSoftNudgeSound();
    return;
  }

  const verdict = checkMentalMathAnswer(question, trimmed);
  results.value = [
    ...results.value,
    {
      questionId: question.id,
      prompt: question.prompt,
      topic: question.topic,
      tip: question.tip,
      expectedText: verdict.expectedText,
      userInput: verdict.normalizedInput || trimmed,
      ok: verdict.ok
    }
  ];

  if (verdict.ok) {
    currentStreak.value += 1;
    inputInvalid.value = false;
    stepFeedback.value = {
      kind: 'correct',
      expectedText: verdict.expectedText,
      userInput: verdict.normalizedInput,
      tip: question.tip
    };
    playMagicSound();
    autoNextTimer = setTimeout(() => {
      advanceToNextQuestion();
    }, 480);
  } else {
    currentStreak.value = 0;
    inputInvalid.value = true;
    if (isRetryMode.value) {
      retryRemainingWrong.value = [...retryRemainingWrong.value, question];
    } else {
      wrongQuestionPool.value = [...wrongQuestionPool.value, question];
    }
    stepFeedback.value = {
      kind: 'wrong',
      expectedText: verdict.expectedText,
      userInput: verdict.normalizedInput || trimmed,
      tip: question.tip
    };
    playSoftNudgeSound();
  }
}

// 电脑端无需先点输入框即可直接用实体键盘 0-9 / . / Backspace / Delete / Enter 作答
function handleGlobalKeydown(event: KeyboardEvent) {
  if (roundFinished.value) return;
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.isComposing || event.keyCode === 229) return;
  if (
    typeof document !== 'undefined' &&
    document.querySelector(
      'dialog[open], [role="dialog"], .star-eye-break-backdrop, .star-focus-popover'
    )
  ) {
    return;
  }

  const target = event.target as HTMLElement | null;
  if (
    target &&
    (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
  ) {
    // 输入框焦点内已由 MathNumericKeypad 自行处理数字/退格/回车
    if (stepFeedback.value?.kind === 'wrong' && event.key === 'Enter') {
      event.preventDefault();
      playTapSound();
      advanceToNextQuestion();
    }
    return;
  }

  if (
    target &&
    (target.tagName === 'BUTTON' || target.tagName === 'A') &&
    (event.key === 'Enter' || event.key === ' ')
  ) {
    return;
  }

  if (stepFeedback.value) {
    if (stepFeedback.value.kind === 'wrong' && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      playTapSound();
      advanceToNextQuestion();
    }
    return;
  }

  const digit = normalizeCurriculumKeyInput(event.key);
  if (digit !== null) {
    event.preventDefault();
    const cur = answerInput.value;
    if (digit === '.' && cur.includes('.')) return;
    if (cur.length >= 12) return;
    playTapSound();
    inputInvalid.value = false;
    answerInput.value = digit === '.' && cur === '' ? '0.' : cur + digit;
    return;
  }

  if (event.key === 'Backspace') {
    if (answerInput.value.length > 0) {
      event.preventDefault();
      playTapSound();
      inputInvalid.value = false;
      answerInput.value = answerInput.value.slice(0, -1);
    }
    return;
  }

  if (event.key === 'Delete') {
    if (answerInput.value.length > 0) {
      event.preventDefault();
      playTapSound();
      inputInvalid.value = false;
      answerInput.value = '';
    }
    return;
  }

  if (event.key === 'Enter') {
    event.preventDefault();
    submitCurrentAnswer();
  }
}

watch(
  () => props.grade,
  () => {
    startNewRound(semester.value);
  }
);

watch(
  () => props.childScope,
  (scope) => {
    record.value = loadMentalMathRecord(scope);
    startNewRound(semester.value);
  }
);

watch(answerInput, () => {
  if (inputInvalid.value && !stepFeedback.value) {
    inputInvalid.value = false;
  }
});

onMounted(() => {
  record.value = loadMentalMathRecord(props.childScope);
  startNewRound('upper');
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', handleGlobalKeydown);
  }
});

onBeforeUnmount(() => {
  clearTimers();
  if (typeof window !== 'undefined') {
    window.removeEventListener('keydown', handleGlobalKeydown);
  }
});

const retryCountAvailable = computed(() =>
  isRetryMode.value ? retryRemainingWrong.value.length : wrongQuestionPool.value.length
);
</script>

<template>
  <main class="cur-stage mm-stage" aria-label="每日 3 分钟数学口算热身营">
    <!-- 顶部粉彩标题卡片 + 上/下册切换 + 今日战绩 -->
    <section class="mm-hero-card">
      <div class="mm-hero-top">
        <div class="mm-hero-copy">
          <span class="mm-kicker">
            ⚡ 每日 3 分钟口算热身营 · {{ gradeLabel }}{{ semesterLabel }}
          </span>
          <h1 class="mm-title">
            {{ isRetryMode ? '🔁 本局错题立即回炉' : '轻松 10 题速算热身' }}
          </h1>
          <p class="mm-subtitle">{{ syllabusHint }}</p>
        </div>

        <div class="mm-hero-controls">
          <div class="mm-sem-switch" role="tablist" aria-label="切换教材上下册">
            <button
              type="button"
              role="tab"
              class="mm-sem-btn"
              :class="{ active: semester === 'upper' }"
              :aria-selected="semester === 'upper'"
              @click="switchSemester('upper')"
            >
              {{ gradeLabel }}上册
            </button>
            <button
              type="button"
              role="tab"
              class="mm-sem-btn"
              :class="{ active: semester === 'lower' }"
              :aria-selected="semester === 'lower'"
              @click="switchSemester('lower')"
            >
              {{ gradeLabel }}下册
            </button>
          </div>

          <button type="button" class="btn btn-subtle mm-restart-btn" @click="playTapSound(); startNewRound(semester)">
            🔄 换一组新题
          </button>
        </div>
      </div>

      <div class="mm-stats-strip" aria-label="口算热身跨端记录">
        <span class="mm-stat-pill">📅 今日热身 {{ displayRecord.todayRounds }} 局</span>
        <span class="mm-stat-pill">🎯 最佳正确率 {{ displayRecord.bestAccuracy }}%</span>
        <span class="mm-stat-pill">🔥 最高连对 {{ displayRecord.bestStreak }} 题</span>
        <span class="mm-stat-pill">
          ⏱️ 最佳用时 {{ displayRecord.bestTimeMs ? formatMentalMathDuration(displayRecord.bestTimeMs) : '待刷新' }}
        </span>
      </div>
    </section>

    <!-- 进行中：10 题进度条 + 连对徽章 + 题目 + 自研数字键盘 -->
    <section v-if="!roundFinished && currentQuestion" class="mm-arena-card">
      <div class="mm-progress-head">
        <div class="mm-progress-meta">
          <span class="mm-topic-pill">{{ currentQuestion.topic }}</span>
          <strong class="mm-counter">
            第 {{ currentIndex + 1 }} / {{ questions.length }} 题
          </strong>
          <span v-if="currentStreak >= 2" class="mm-streak-badge" role="status" aria-live="polite">
            🔥 连对 {{ currentStreak }} 题
          </span>
        </div>
        <div class="mm-timer-pill" aria-label="本局用时">
          <span aria-hidden="true">⏱️</span>
          <span>{{ formattedElapsed }}</span>
        </div>
      </div>

      <div class="mm-progress-track" aria-hidden="true">
        <div class="mm-progress-fill" :style="{ width: `${progressPercent}%` }"></div>
      </div>

      <div class="mm-question-box">
        <p class="mm-question-prompt">{{ currentQuestion.prompt }}</p>
        <p v-if="currentQuestion.unit" class="mm-question-unit-hint">
          直接输入数字即可（单位：{{ currentQuestion.unit }}）
        </p>
      </div>

      <!-- 实时作答反馈 -->
      <div
        v-if="stepFeedback?.kind === 'correct'"
        class="mm-feedback is-good"
        role="status"
        aria-live="polite"
      >
        <strong>✨ 答对啦！答案就是 {{ stepFeedback.expectedText }}</strong>
        <span>{{ stepFeedback.tip }}</span>
      </div>

      <div
        v-else-if="stepFeedback?.kind === 'wrong'"
        class="mm-feedback is-nudge"
        role="status"
        aria-live="polite"
      >
        <div class="mm-feedback-copy">
          <strong>
            💡 差一点点！你填了 {{ stepFeedback.userInput }}，正确答案是 {{ stepFeedback.expectedText }}
          </strong>
          <p class="mm-tip-line">巧算步骤：{{ stepFeedback.tip }}</p>
          <p class="mm-retry-note">已自动加入本局「错题立即回炉」，做完本局马上巩固！</p>
        </div>
        <button
          type="button"
          class="btn btn-primary mm-next-btn"
          @click="playTapSound(); advanceToNextQuestion()"
        >
          看明白了，下一题 →
        </button>
      </div>

      <!-- 自研数字键盘（带小数点、防平板系统键盘冲突、支持电脑直打） -->
      <MathNumericKeypad
        v-model="answerInput"
        label="填写答案"
        :unit="currentQuestion.unit"
        placeholder="点下方数字或直接按键输入"
        :disabled="Boolean(stepFeedback)"
        :invalid="inputInvalid"
        :allow-decimal="true"
        submit-label="提交"
        input-id="mental-math-answer-input"
        @submit="submitCurrentAnswer"
      />
    </section>

    <!-- 本局结算 + 错题回炉入口 -->
    <section v-else-if="roundSummary" class="mm-summary-card" aria-live="polite">
      <div class="mm-summary-badge">
        <span aria-hidden="true">{{ roundSummary.accuracy === 100 ? '🏆' : roundSummary.passed ? '🌟' : '🌱' }}</span>
        <span>
          <template v-if="isRetryMode">
            {{ retryRemainingWrong.length === 0 ? '错题全部攻克啦！' : '错题回炉完成一轮' }}
          </template>
          <template v-else-if="roundSummary.accuracy === 100">
            满分通关！获得 +3 颗星
          </template>
          <template v-else-if="roundSummary.passed">
            热身达标！获得 +2 颗星
          </template>
          <template v-else>
            热身完成，回炉错题就能拿星星！
          </template>
        </span>
      </div>

      <div class="mm-summary-grid">
        <div class="mm-summary-metric">
          <span>正确率</span>
          <strong>{{ roundSummary.accuracy }}%</strong>
          <small>{{ roundSummary.correct }} / {{ roundSummary.total }} 题</small>
        </div>
        <div class="mm-summary-metric">
          <span>本局用时</span>
          <strong>{{ formatMentalMathDuration(roundSummary.elapsedMs) }}</strong>
          <small>约 3 分钟目标</small>
        </div>
        <div class="mm-summary-metric">
          <span>最高连对</span>
          <strong>{{ roundSummary.maxStreak }} 题</strong>
          <small>历史最高 {{ displayRecord.bestStreak }} 题</small>
        </div>
        <div class="mm-summary-metric">
          <span>本局星星</span>
          <strong>⭐ +{{ isRetryMode ? 0 : roundSummary.stars }}</strong>
          <small>{{ isRetryMode ? '回炉巩固不重复计星' : '正确率 ≥ 60% 即得星' }}</small>
        </div>
      </div>

      <!-- 本局错题巧算回顾 -->
      <div v-if="roundSummary.wrongQuestions.length > 0" class="mm-wrong-review">
        <h2>🔁 本局错题巧算速览（共 {{ roundSummary.wrongQuestions.length }} 题）</h2>
        <ul class="mm-wrong-list">
          <li v-for="item in roundSummary.wrongQuestions" :key="item.questionId">
            <div class="mm-wrong-head">
              <span class="mm-topic-pill">{{ item.topic }}</span>
              <strong>{{ item.prompt }} {{ item.expectedText }}</strong>
              <small>你答：{{ item.userInput }}</small>
            </div>
            <p>{{ item.tip }}</p>
          </li>
        </ul>
      </div>

      <div class="mm-summary-actions">
        <button
          v-if="retryCountAvailable > 0"
          type="button"
          class="btn btn-primary mm-retry-btn"
          @click="startRetryWrongRound"
        >
          🔁 回炉重练这 {{ retryCountAvailable }} 题
        </button>
        <button
          type="button"
          class="btn"
          :class="retryCountAvailable > 0 ? 'btn-sky' : 'btn-primary'"
          @click="playTapSound(); startNewRound(semester)"
        >
          ⚡ 再来一局 10 题
        </button>
        <button type="button" class="btn btn-subtle" @click="emit('back')">
          返回数学工坊
        </button>
      </div>
    </section>
  </main>
</template>
