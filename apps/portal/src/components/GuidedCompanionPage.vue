<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import type { StarIslandState } from '../types/game';
import {
  buildGuidedCompanionPlan,
  type GuidedCompanionPlan,
  type GuidedCompanionQuestion,
  type GuidedCompanionStation
} from '../utils/guidedCompanion';
import type { CrossSubjectOverview } from '../utils/grade4Heatmap';
import {
  playCelebrationSound,
  playMagicSound,
  playSoftNudgeSound,
  playTapSound
} from '../utils/soundEngine';
import '../styles/companion-v15.css';

type CompanionPhase = 'ready' | 'playing' | 'station-break' | 'summary';

interface AnswerRecord {
  question: GuidedCompanionQuestion;
  selectedIndex: number;
  isCorrect: boolean;
}

const props = withDefaults(
  defineProps<{
    state: StarIslandState;
    crossSubject?: CrossSubjectOverview | null;
    childName?: string;
    soundEnabled?: boolean;
  }>(),
  {
    crossSubject: null,
    childName: '小探索家',
    soundEnabled: true
  }
);

const emit = defineEmits<{
  exit: [];
  completeGuided: [
    payload: {
      totalCorrect: number;
      totalQuestions: number;
      resolvedMistakeKeys: string[];
      masteredGardenIds: string[];
      durationSec: number;
    }
  ];
  openRoute: [routeName: 'weekend-pack' | 'mistake-sprint' | 'report'];
}>();

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

const displayChildName = computed(
  () => (props.childName || props.state.childName || '小探索家').trim() || '小探索家'
);

const plan = ref<GuidedCompanionPlan>(buildGuidedCompanionPlan(props.state, props.crossSubject));
const phase = ref<CompanionPhase>('ready');
const stationIndex = ref<number>(0);
const questionIndexInStation = ref<number>(0);
const selectedOption = ref<number | null>(null);
const showHint = ref<boolean>(false);
const records = ref<AnswerRecord[]>([]);
const elapsedSec = ref<number>(0);
const breakCountdown = ref<number>(3);
const completionEmitted = ref<boolean>(false);
const alreadyDoneOnStart = ref<boolean>(plan.value.todayAlreadyDone);

let studyTimerId: number | null = null;
let breakTimerId: number | null = null;

function sfxTap(): void {
  if (props.soundEnabled) playTapSound();
}

function sfxMagic(): void {
  if (props.soundEnabled) playMagicSound();
}

function sfxNudge(): void {
  if (props.soundEnabled) playSoftNudgeSound();
}

function sfxCelebrate(): void {
  if (props.soundEnabled) playCelebrationSound();
}

function clearStudyTimer(): void {
  if (studyTimerId !== null) {
    window.clearInterval(studyTimerId);
    studyTimerId = null;
  }
}

function clearBreakTimer(): void {
  if (breakTimerId !== null) {
    window.clearInterval(breakTimerId);
    breakTimerId = null;
  }
}

function clearAllTimers(): void {
  clearStudyTimer();
  clearBreakTimer();
}

function startStudyTimer(): void {
  clearStudyTimer();
  if (typeof window === 'undefined') return;
  studyTimerId = window.setInterval(() => {
    elapsedSec.value += 1;
  }, 1000);
}

function resetSession(rebuildPlan = true): void {
  clearAllTimers();
  if (rebuildPlan) {
    plan.value = buildGuidedCompanionPlan(props.state, props.crossSubject);
  }
  phase.value = 'ready';
  stationIndex.value = 0;
  questionIndexInStation.value = 0;
  selectedOption.value = null;
  showHint.value = false;
  records.value = [];
  elapsedSec.value = 0;
  breakCountdown.value = 3;
  completionEmitted.value = false;
  alreadyDoneOnStart.value = plan.value.todayAlreadyDone;
}

watch(
  () => props.childName,
  (nextName, prevName) => {
    if (prevName !== undefined && nextName !== prevName) {
      resetSession(true);
    }
  }
);

const currentStation = computed<GuidedCompanionStation | null>(
  () => plan.value.stations[stationIndex.value] ?? null
);

const nextStation = computed<GuidedCompanionStation | null>(
  () => plan.value.stations[stationIndex.value + 1] ?? null
);

const currentQuestion = computed<GuidedCompanionQuestion | null>(() => {
  const station = currentStation.value;
  if (!station) return null;
  return station.questions[questionIndexInStation.value] ?? null;
});

const answeredCount = computed<number>(() => records.value.length);

const totalQuestions = computed<number>(() =>
  plan.value.stations.reduce((acc, st) => acc + st.questions.length, 0)
);

const progressPercent = computed<number>(() => {
  if (totalQuestions.value <= 0) return 0;
  return Math.min(100, Math.round((answeredCount.value / totalQuestions.value) * 100));
});

const isCurrentCorrect = computed<boolean>(() => {
  const q = currentQuestion.value;
  return Boolean(q && selectedOption.value !== null && selectedOption.value === q.correctIndex);
});

const totalCorrect = computed<number>(
  () => records.value.filter((item) => item.isCorrect).length
);

const accuracyPercent = computed<number>(() => {
  if (totalQuestions.value <= 0) return 0;
  return Math.round((totalCorrect.value / totalQuestions.value) * 100);
});

const wrongRecords = computed<AnswerRecord[]>(() =>
  records.value.filter((item) => !item.isCorrect)
);

const stationReceipts = computed(() =>
  plan.value.stations.map((station) => {
    const stationRecords = records.value.filter((r) => r.question.stationIndex === station.index);
    const correct = stationRecords.filter((r) => r.isCorrect).length;
    const total = station.questions.length;
    const acc = total > 0 ? Math.round((correct / total) * 100) : 0;
    return {
      id: station.id,
      title: station.shortTitle,
      fullTitle: station.title,
      correct,
      total,
      acc
    };
  })
);

const formattedElapsed = computed<string>(() => {
  const mins = Math.floor(elapsedSec.value / 60);
  const secs = elapsedSec.value % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
});

const formattedDurationLabel = computed<string>(() => {
  const mins = Math.floor(elapsedSec.value / 60);
  const secs = elapsedSec.value % 60;
  if (mins <= 0) return `${secs} 秒`;
  return `${mins} 分 ${secs} 秒`;
});

function subjectEmoji(subject: GuidedCompanionQuestion['subject'] | 'mixed'): string {
  if (subject === 'math') return '🧮';
  if (subject === 'chinese') return '📖';
  if (subject === 'english') return '🎧';
  return '🎯';
}

function subjectChipClass(subject: GuidedCompanionQuestion['subject']): string {
  if (subject === 'math') return 'v15-cchip--sky';
  if (subject === 'chinese') return 'v15-cchip--mint';
  return 'v15-cchip--lavender';
}

function handleStartSession(): void {
  sfxTap();
  stationIndex.value = 0;
  questionIndexInStation.value = 0;
  selectedOption.value = null;
  showHint.value = false;
  records.value = [];
  elapsedSec.value = 0;
  completionEmitted.value = false;
  phase.value = 'playing';
  startStudyTimer();
}

function handleToggleHint(): void {
  sfxTap();
  showHint.value = !showHint.value;
}

function handleSelectOption(idx: number): void {
  const q = currentQuestion.value;
  if (!q || selectedOption.value !== null) return;
  selectedOption.value = idx;
  const isCorrect = idx === q.correctIndex;

  records.value = [
    ...records.value,
    {
      question: q,
      selectedIndex: idx,
      isCorrect
    }
  ];

  if (isCorrect) {
    sfxMagic();
  } else {
    sfxNudge();
  }
}

function enterNextStation(): void {
  clearBreakTimer();
  const nextIdx = stationIndex.value + 1;
  if (nextIdx >= plan.value.stations.length) {
    finalizeSession();
    return;
  }
  stationIndex.value = nextIdx;
  questionIndexInStation.value = 0;
  selectedOption.value = null;
  showHint.value = false;
  phase.value = 'playing';
}

function startStationBreak(): void {
  phase.value = 'station-break';
  breakCountdown.value = 3;
  clearBreakTimer();
  if (typeof window === 'undefined') return;
  breakTimerId = window.setInterval(() => {
    if (breakCountdown.value <= 1) {
      clearBreakTimer();
      enterNextStation();
    } else {
      breakCountdown.value -= 1;
    }
  }, 1000);
}

function finalizeSession(): void {
  clearAllTimers();
  phase.value = 'summary';
  sfxCelebrate();

  if (completionEmitted.value) return;
  completionEmitted.value = true;

  const resolvedMistakeKeys = Array.from(
    new Set(
      records.value
        .filter((r) => r.isCorrect && r.question.fromRealMistake && Boolean(r.question.mistakeKey))
        .map((r) => r.question.mistakeKey as string)
    )
  );

  const masteredGardenIds = Array.from(
    new Set(
      records.value
        .filter((r) => r.isCorrect && Boolean(r.question.gardenId))
        .map((r) => r.question.gardenId as string)
    )
  );

  emit('completeGuided', {
    totalCorrect: totalCorrect.value,
    totalQuestions: totalQuestions.value,
    resolvedMistakeKeys,
    masteredGardenIds,
    durationSec: Math.max(1, elapsedSec.value)
  });
}

function handleNextQuestion(): void {
  sfxTap();
  const station = currentStation.value;
  if (!station) {
    finalizeSession();
    return;
  }

  const nextQIdx = questionIndexInStation.value + 1;
  if (nextQIdx < station.questions.length) {
    questionIndexInStation.value = nextQIdx;
    selectedOption.value = null;
    showHint.value = false;
    return;
  }

  // 本站全部完成：若是前 3 站则进入 3 秒护眼眨眼过场；第 4 站则生成家长回执
  if (stationIndex.value + 1 < plan.value.stations.length) {
    startStationBreak();
  } else {
    finalizeSession();
  }
}

function handleSkipBreak(): void {
  sfxTap();
  enterNextStation();
}

function handleRestart(): void {
  sfxTap();
  resetSession(true);
}

function handleOpenRoute(routeName: 'weekend-pack' | 'mistake-sprint' | 'report'): void {
  sfxTap();
  clearAllTimers();
  emit('openRoute', routeName);
}

function handleExit(): void {
  sfxTap();
  clearAllTimers();
  emit('exit');
}

onBeforeUnmount(() => {
  clearAllTimers();
});
</script>

<template>
  <section class="v15-cmp-page" aria-label="今日 15 分钟自动串场陪学流">
    <!-- 顶部全屏导航栏 -->
    <header class="v15-cmp-header">
      <div class="v15-cmp-header-left">
        <button type="button" class="v15-cbtn v15-cbtn--ghost" @click="handleExit">
          ← 返回羊驼桌面
        </button>
        <div class="v15-cmp-header-copy">
          <h1>🌟 今日 15 分钟自动串场陪学流</h1>
          <p>
            {{ displayChildName }} 的四年级语数英省心托管课 · 4 站 {{ totalQuestions }} 题自动串联，家长零操心
          </p>
        </div>
      </div>

      <div class="v15-cmp-actions-row">
        <span class="v15-cchip v15-cchip--mint">⏱ 预计 {{ plan.estimatedMinutes }} 分钟</span>
        <span v-if="phase === 'playing' || phase === 'station-break'" class="v15-cchip v15-cchip--sky">
          🕒 专注计时 {{ formattedElapsed }}
        </span>
      </div>
    </header>

    <!-- ==================== 阶段 1：准备页（家长一键托付） ==================== -->
    <article v-if="phase === 'ready'" class="v15-cmp-card" aria-label="今日排课准备">
      <div class="v15-cmp-focus-banner">
        <strong>📌 今日为何这样排课（自动扫描四年级全科热力图）</strong>
        <p>{{ plan.focusSummary }}</p>
        <div v-if="plan.highlightedGaps.length > 0" class="v15-cmp-gap-tags">
          <span
            v-for="gap in plan.highlightedGaps"
            :key="gap"
            class="v15-cchip v15-cchip--amber"
          >
            🎯 {{ gap }}
          </span>
        </div>
      </div>

      <div class="v15-cmp-station-grid">
        <section
          v-for="st in plan.stations"
          :key="st.id"
          class="v15-cmp-station-item"
        >
          <div class="v15-cmp-station-top">
            <h2>{{ subjectEmoji(st.subject) }} {{ st.title }}</h2>
            <span class="v15-cchip v15-cchip--sky">
              {{ st.questions.length }} 题 · 约 {{ st.estimatedMinutes }} 分钟
            </span>
          </div>
          <p class="v15-cmp-station-reason">{{ st.focusReason }}</p>
          <div>
            <span class="v15-cchip v15-cchip--mint">{{ st.badge }}</span>
          </div>
        </section>
      </div>

      <div class="v15-cmp-ready-cta">
        <span class="v15-cmp-star-tip">
          <template v-if="alreadyDoneOnStart">
            ✨ 今日已领取 +3 星星陪学奖励，现在开启属于巩固复刷（同样生成家长回执）
          </template>
          <template v-else>
            ⭐ 完成今日 4 站自动陪学可获得 +3 星星，并同步更新语文园地与错题掌握记录
          </template>
        </span>

        <button
          type="button"
          class="v15-cbtn v15-cbtn--primary v15-cbtn--hero"
          @click="handleStartSession"
        >
          🚀 开启今日 15 分钟自动陪学
        </button>
      </div>
    </article>

    <!-- ==================== 阶段 2：自动串场闯关页 / 站间过场 ==================== -->
    <template v-else-if="phase === 'playing' || phase === 'station-break'">
      <!-- 顶部 4 站步骤条 + 整体进度条 -->
      <section class="v15-cmp-card" aria-label="4 站串场进度">
        <ol class="v15-cmp-stepper">
          <li
            v-for="st in plan.stations"
            :key="st.id"
            class="v15-cmp-step"
            :class="{
              'is-done': st.index < stationIndex || (phase === 'station-break' && st.index === stationIndex),
              'is-current': phase === 'playing' && st.index === stationIndex
            }"
          >
            <span class="v15-cmp-step-title">
              {{
                st.index < stationIndex || (phase === 'station-break' && st.index === stationIndex)
                  ? '✅'
                  : st.index === stationIndex
                    ? '▶️'
                    : '⏳'
              }}
              第 {{ st.index + 1 }} 站 · {{ st.shortTitle }}
            </span>
            <span class="v15-cmp-step-meta">
              {{ st.questions.length }} 题 · 约 {{ st.estimatedMinutes }} 分钟
            </span>
          </li>
        </ol>

        <div class="v15-cmp-progress-head">
          <span>
            当前：{{ currentStation?.title }}
          </span>
          <span>
            总进度 {{ answeredCount }} / {{ totalQuestions }} 题（{{ progressPercent }}%）
          </span>
        </div>
        <div
          class="v15-cmp-progress-track"
          role="progressbar"
          :aria-valuenow="progressPercent"
          aria-valuemin="0"
          aria-valuemax="100"
        >
          <div class="v15-cmp-progress-fill" :style="{ width: `${progressPercent}%` }"></div>
        </div>
      </section>

      <!-- 站间护眼眨眼过场卡 -->
      <article
        v-if="phase === 'station-break' && currentStation"
        class="v15-cmp-card v15-cmp-break-card"
        role="status"
        aria-live="polite"
      >
        <div class="v15-cmp-break-emoji" aria-hidden="true">👀✨</div>
        <h2>第 {{ currentStation.index + 1 }} 站完成！休息 3 秒眨眨眼，马上进入下一站</h2>
        <p>{{ currentStation.encouragement }}</p>
        <p v-if="nextStation">
          下一站预告：{{ subjectEmoji(nextStation.subject) }} {{ nextStation.title }}（{{ breakCountdown }} 秒后自动继续）
        </p>
        <button
          type="button"
          class="v15-cbtn v15-cbtn--primary"
          @click="handleSkipBreak"
        >
          立刻进入下一站 →
        </button>
      </article>

      <!-- 答题主舞台 -->
      <article v-else-if="currentQuestion && currentStation" class="v15-cmp-card" aria-label="陪学答题区">
        <div class="v15-cmp-station-top">
          <div class="v15-cmp-gap-tags">
            <span class="v15-cchip" :class="subjectChipClass(currentQuestion.subject)">
              {{ subjectEmoji(currentQuestion.subject) }} {{ currentQuestion.subjectLabel }}
            </span>
            <span class="v15-cchip v15-cchip--amber">{{ currentQuestion.sourceLabel }}</span>
          </div>
          <span class="v15-cchip v15-cchip--mint">
            本站第 {{ questionIndexInStation + 1 }} / {{ currentStation.questions.length }} 题
          </span>
        </div>

        <h2 class="v15-cmp-question-text">{{ currentQuestion.question }}</h2>

        <p v-if="currentQuestion.sentenceWithBlank" class="v15-cmp-cloze-box">
          {{ currentQuestion.sentenceWithBlank }}
        </p>

        <div>
          <button
            type="button"
            class="v15-cbtn v15-cbtn--amber"
            :aria-expanded="showHint"
            @click="handleToggleHint"
          >
            {{ showHint ? '收起思路小提示' : '💡 看一下思路提示' }}
          </button>
        </div>

        <p v-if="showHint" class="v15-cmp-hint-box">
          <strong>思路提示：</strong>{{ currentQuestion.hint }}
        </p>

        <div class="v15-cmp-options" role="group" aria-label="选择题选项">
          <button
            v-for="(opt, idx) in currentQuestion.options"
            :key="`${currentQuestion.id}-${idx}`"
            type="button"
            class="v15-cmp-opt-btn"
            :class="{
              'is-correct': selectedOption !== null && idx === currentQuestion.correctIndex,
              'is-wrong': selectedOption === idx && !isCurrentCorrect
            }"
            :disabled="selectedOption !== null"
            @click="handleSelectOption(idx)"
          >
            <span class="v15-cmp-opt-letter">{{ OPTION_LETTERS[idx] ?? idx + 1 }}</span>
            <span>{{ opt }}</span>
          </button>
        </div>

        <div
          v-if="selectedOption !== null"
          class="v15-cmp-feedback"
          :class="isCurrentCorrect ? 'is-ok' : 'is-nudge'"
          role="status"
          aria-live="polite"
        >
          <p v-if="isCurrentCorrect">
            🎉 答对啦，{{ displayChildName }}！思路很稳！
          </p>
          <p v-else>
            💡 没关系，已自动帮你收入本轮错题回看卡！正确答案是 {{ OPTION_LETTERS[currentQuestion.correctIndex] }}：{{ currentQuestion.options[currentQuestion.correctIndex] }}
          </p>
          <p>{{ currentQuestion.explanation }}</p>
          <div class="v15-cmp-actions-row">
            <button
              type="button"
              class="v15-cbtn v15-cbtn--primary"
              @click="handleNextQuestion"
            >
              {{
                questionIndexInStation + 1 < currentStation.questions.length
                  ? '继续下一题 →'
                  : stationIndex + 1 < plan.stations.length
                    ? '完成本站，护眼休息一下 →'
                    : '生成家长陪学回执 ✨'
              }}
            </button>
          </div>
        </div>
      </article>
    </template>

    <!-- ==================== 阶段 3：家长完成回执页 ==================== -->
    <article v-else class="v15-cmp-card" aria-label="家长完成回执">
      <div class="v15-cmp-focus-banner">
        <strong>🏆 家长完成回执 · {{ displayChildName }} 已完成今日 15 分钟全科串场！</strong>
        <p v-if="alreadyDoneOnStart">
          今日 +3 星星奖励已领取，本次巩固复刷同样完整记录了学习表现，继续保持！
        </p>
        <p v-else>
          🎉 今日首刷陪学打卡成功！已发放 +3 颗星星，并同步更新错题与语文园地掌握进度！
        </p>
      </div>

      <div class="v15-cmp-receipt-metrics">
        <div class="v15-cmp-metric-box">
          <small>总正确率</small>
          <strong>{{ totalCorrect }} / {{ totalQuestions }}（{{ accuracyPercent }}%）</strong>
        </div>
        <div class="v15-cmp-metric-box">
          <small>本次陪学用时</small>
          <strong>{{ formattedDurationLabel }}</strong>
        </div>
        <div class="v15-cmp-metric-box">
          <small>星星奖励状态</small>
          <strong>{{ alreadyDoneOnStart ? '今日巩固复刷 ✓' : '+3 星星已到账 ⭐' }}</strong>
        </div>
        <div class="v15-cmp-metric-box">
          <small>本轮待复盘题</small>
          <strong>{{ wrongRecords.length }} 题</strong>
        </div>
      </div>

      <!-- 4 站各科正确率明细 -->
      <div class="v15-cmp-station-grid">
        <div
          v-for="item in stationReceipts"
          :key="item.id"
          class="v15-cmp-station-item"
        >
          <div class="v15-cmp-station-top">
            <strong>{{ item.fullTitle }}</strong>
            <span
              class="v15-cchip"
              :class="item.acc >= 75 ? 'v15-cchip--mint' : 'v15-cchip--amber'"
            >
              {{ item.correct }}/{{ item.total }} · {{ item.acc }}%
            </span>
          </div>
        </div>
      </div>

      <!-- 本轮错题复盘卡 -->
      <section aria-label="本轮错题复盘">
        <h2 style="margin: 0 0 8px; font-size: 1rem; font-weight: 900;">
          📝 本轮错题复盘卡（家长可 1 分钟口头抽查）
        </h2>
        <div v-if="wrongRecords.length === 0" class="v15-cmp-focus-banner">
          <strong>🌟 14 题全对满分通关！</strong>
          <p>语数英 4 站全部一次答对，没有失分题，给 {{ displayChildName }} 一个大大的拥抱吧！</p>
        </div>
        <ul v-else class="v15-cmp-wrong-list">
          <li
            v-for="(rec, idx) in wrongRecords"
            :key="`${rec.question.id}-${idx}`"
            class="v15-cmp-wrong-item"
          >
            <div class="v15-cmp-station-top">
              <strong>
                {{ idx + 1 }}. [{{ rec.question.subjectLabel }}] {{ rec.question.sourceLabel }}
              </strong>
              <span class="v15-cchip v15-cchip--amber">
                孩子选了 {{ OPTION_LETTERS[rec.selectedIndex] }} · 标答 {{ OPTION_LETTERS[rec.question.correctIndex] }}
              </span>
            </div>
            <div>{{ rec.question.question }}</div>
            <div>
              <strong>正确答案：</strong>{{ rec.question.options[rec.question.correctIndex] }}
            </div>
            <div>
              <strong>温和解析：</strong>{{ rec.question.explanation }}
            </div>
          </li>
        </ul>
      </section>

      <div class="v15-cmp-actions-row">
        <button
          type="button"
          class="v15-cbtn v15-cbtn--sky"
          @click="handleOpenRoute('weekend-pack')"
        >
          🖨️ 打印周末三科 A4 查漏卷
        </button>
        <button
          type="button"
          class="v15-cbtn v15-cbtn--ghost"
          @click="handleRestart"
        >
          🔄 再来一轮巩固
        </button>
        <button
          type="button"
          class="v15-cbtn v15-cbtn--primary"
          @click="handleExit"
        >
          返回羊驼桌面
        </button>
      </div>
    </article>
  </section>
</template>
