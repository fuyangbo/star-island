<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  getBeijingDateString,
  LANGUAGE_DRILL_BANK,
  LANGUAGE_DRILL_CATEGORIES,
  pickLanguageDrillRound,
  type LanguageDrillCategory,
  type LanguageDrillQuestion
} from '../data/chineseLanguageDrill';
import { createChineseSpeaker } from '../utils/chineseSpeech';
import { attachDialogLightDismissFallback } from '../utils/dialogFallback';
import { playCelebrationSound, playSoftNudgeSound, playTapSound } from '../utils/soundEngine';
import '../styles/v10-chinese-science.css';

export interface LanguageDrillStats {
  sessions: number;
  totalQuestions: number;
  correctQuestions: number;
  bestStreak: number;
  lastDate: string;
}

const props = defineProps<{
  open: boolean;
  stats?: LanguageDrillStats;
}>();

const emit = defineEmits<{
  close: [];
  'record-session': [
    payload: { total: number; correct: number; bestStreak: number; date: string }
  ];
}>();

const ROUND_SIZE = 6;
const CHALLENGE_SECONDS = 180;

const dialogRef = ref<HTMLDialogElement | null>(null);
let cleanupDialogFallback: (() => void) | null = null;

type DrillPhase = 'lobby' | 'quiz' | 'summary';
const phase = ref<DrillPhase>('lobby');
const activeMode = ref<'mixed' | LanguageDrillCategory>('mixed');
const questions = ref<LanguageDrillQuestion[]>([]);
const currentIndex = ref(0);
const selectedOption = ref<number | null>(null);
const currentStreak = ref(0);
const roundBestStreak = ref(0);
const secondsLeft = ref(CHALLENGE_SECONDS);
const answers = ref<
  Array<{ question: LanguageDrillQuestion; selected: number; correct: boolean }>
>([]);

let timerId: number | null = null;

const speaker = createChineseSpeaker();
const speechSupported = computed(() => speaker.isSupported());
const isSpeaking = ref(false);

const currentQuestion = computed<LanguageDrillQuestion | null>(
  () => questions.value[currentIndex.value] ?? null
);

const correctCount = computed(() => answers.value.filter((a) => a.correct).length);
const wrongItems = computed(() => answers.value.filter((a) => !a.correct));

const historyAccuracy = computed(() => {
  const total = props.stats?.totalQuestions ?? 0;
  if (total <= 0) return '—';
  const correct = props.stats?.correctQuestions ?? 0;
  return `${Math.round((correct / total) * 100)}%`;
});

const activeModeLabel = computed(() => {
  if (activeMode.value === 'mixed') return '全能混合 · 3 分钟快练';
  const found = LANGUAGE_DRILL_CATEGORIES.find((c) => c.category === activeMode.value);
  return found ? `${found.label}专项` : '语文基础快练';
});

const formattedTime = computed(() => {
  const s = Math.max(0, secondsLeft.value);
  const mins = Math.floor(s / 60);
  const secs = String(s % 60).padStart(2, '0');
  return `${mins}:${secs}`;
});

const progressPercent = computed(() => {
  if (questions.value.length === 0) return 0;
  const done = currentIndex.value + (selectedOption.value !== null ? 1 : 0);
  return Math.min(100, Math.round((done / questions.value.length) * 100));
});

function stopTimer(): void {
  if (timerId !== null) {
    window.clearInterval(timerId);
    timerId = null;
  }
}

function startTimer(): void {
  stopTimer();
  secondsLeft.value = CHALLENGE_SECONDS;
  if (typeof window === 'undefined') return;
  timerId = window.setInterval(() => {
    if (secondsLeft.value > 0) {
      secondsLeft.value -= 1;
    } else {
      stopTimer();
    }
  }, 1000);
}

function stopSpeech(): void {
  speaker.stop();
  isSpeaking.value = false;
}

function toggleSpeakQuestion(): void {
  const q = currentQuestion.value;
  if (!q) return;
  if (isSpeaking.value) {
    stopSpeech();
    return;
  }
  playTapSound();
  const ok = speaker.speakParagraphs([q.prompt], {
    rate: 0.96,
    onEnd: () => {
      isSpeaking.value = false;
    },
    onError: () => {
      isSpeaking.value = false;
    }
  });
  isSpeaking.value = ok;
}

function startRound(mode: 'mixed' | LanguageDrillCategory): void {
  playTapSound();
  stopSpeech();
  activeMode.value = mode;
  questions.value = pickLanguageDrillRound(mode, ROUND_SIZE);
  currentIndex.value = 0;
  selectedOption.value = null;
  currentStreak.value = 0;
  roundBestStreak.value = 0;
  answers.value = [];
  phase.value = 'quiz';
  startTimer();
}

function chooseOption(idx: number): void {
  const q = currentQuestion.value;
  if (!q || selectedOption.value !== null) return;
  stopSpeech();
  selectedOption.value = idx;
  const isOk = idx === q.answerIndex;
  answers.value = [...answers.value, { question: q, selected: idx, correct: isOk }];
  if (isOk) {
    currentStreak.value += 1;
    if (currentStreak.value > roundBestStreak.value) {
      roundBestStreak.value = currentStreak.value;
    }
    playTapSound();
  } else {
    currentStreak.value = 0;
    playSoftNudgeSound();
  }
}

function finishRound(): void {
  stopTimer();
  stopSpeech();
  phase.value = 'summary';
  playCelebrationSound();
  emit('record-session', {
    total: answers.value.length,
    correct: correctCount.value,
    bestStreak: roundBestStreak.value,
    date: getBeijingDateString()
  });
}

function goNextQuestion(): void {
  stopSpeech();
  if (currentIndex.value + 1 >= questions.value.length) {
    finishRound();
    return;
  }
  playTapSound();
  currentIndex.value += 1;
  selectedOption.value = null;
}

function returnToLobby(): void {
  playTapSound();
  stopTimer();
  stopSpeech();
  phase.value = 'lobby';
}

function syncDialogState(isOpen: boolean): void {
  const dialog = dialogRef.value;
  if (!dialog) return;
  if (isOpen) {
    phase.value = 'lobby';
    stopTimer();
    stopSpeech();
    if (!dialog.open) {
      dialog.showModal();
    }
  } else {
    stopTimer();
    stopSpeech();
    if (dialog.open) {
      dialog.close();
    }
  }
}

function handleDialogClose(): void {
  stopTimer();
  stopSpeech();
  if (props.open) {
    emit('close');
  }
}

function handleCloseClick(): void {
  playTapSound();
  stopTimer();
  stopSpeech();
  if (dialogRef.value?.open) {
    dialogRef.value.close();
  } else {
    emit('close');
  }
}

watch(
  () => props.open,
  (isOpen) => {
    syncDialogState(isOpen);
  }
);

onMounted(() => {
  if (dialogRef.value) {
    cleanupDialogFallback = attachDialogLightDismissFallback(dialogRef.value);
    if (props.open) {
      syncDialogState(true);
    }
  }
});

onBeforeUnmount(() => {
  stopTimer();
  cleanupDialogFallback?.();
  speaker.dispose();
});
</script>

<template>
  <dialog
    ref="dialogRef"
    class="v10-cs-dialog v10-cs-dialog--medium"
    closedby="any"
    aria-labelledby="v10-ld-heading"
    @close="handleDialogClose"
  >
    <div class="v10-cs-sheet">
      <header class="v10-cs-header">
        <div class="v10-cs-header-copy">
          <h2 id="v10-ld-heading">⚡ 语文基础「成语 · 病句 · 关联词 · 标点」3 分钟快练</h2>
          <p>精选 {{ LANGUAGE_DRILL_BANK.length }} 道四至六年级校内真题 · 每题附一句话口诀秒懂规则</p>
        </div>
        <div class="v10-cs-header-actions">
          <button
            v-if="phase !== 'lobby'"
            type="button"
            class="v10-cs-btn v10-cs-btn--ghost"
            @click="returnToLobby"
          >
            换专项
          </button>
          <button
            type="button"
            class="v10-cs-close-btn"
            aria-label="关闭语文基础快练弹窗"
            @click="handleCloseClick"
          >
            ✕ 关闭
          </button>
        </div>
      </header>

      <div class="v10-ld-body">
        <!-- 1. 模式选择大厅 -->
        <template v-if="phase === 'lobby'">
          <div class="v10-ld-stats-strip">
            <div class="v10-ld-stat-tile">
              <small>累计快练轮次</small>
              <strong>{{ stats?.sessions ?? 0 }} 轮</strong>
            </div>
            <div class="v10-ld-stat-tile">
              <small>历史正确率</small>
              <strong>{{ historyAccuracy }}</strong>
            </div>
            <div class="v10-ld-stat-tile">
              <small>最高连对星火</small>
              <strong>🔥 {{ stats?.bestStreak ?? 0 }} 连对</strong>
            </div>
            <div class="v10-ld-stat-tile">
              <small>最近打卡</small>
              <strong>{{ stats?.lastDate || '待开启' }}</strong>
            </div>
          </div>

          <div class="v10-ld-mixed-hero">
            <div class="v10-ld-mixed-copy">
              <span class="v10-cs-badge v10-cs-badge--mint" style="align-self: flex-start;">
                推荐 · 每日 3 分钟
              </span>
              <h3>全能混合 6 题挑战</h3>
              <p>一次覆盖成语、病句、关联词与标点 4 大高频考点，即时看口诀解析、点亮连对星火！</p>
            </div>
            <button
              type="button"
              class="v10-cs-btn v10-cs-btn--primary"
              @click="startRound('mixed')"
            >
              🚀 马上开始 6 题挑战
            </button>
          </div>

          <div class="v10-ld-cat-grid">
            <button
              v-for="cat in LANGUAGE_DRILL_CATEGORIES"
              :key="cat.category"
              type="button"
              class="v10-ld-cat-card"
              @click="startRound(cat.category)"
            >
              <span class="v10-ld-cat-icon" aria-hidden="true">{{ cat.emoji }}</span>
              <div class="v10-ld-cat-copy">
                <strong>{{ cat.label }}（6 题快练）</strong>
                <span>{{ cat.description }}</span>
              </div>
            </button>
          </div>
        </template>

        <!-- 2. 答题中 -->
        <template v-else-if="phase === 'quiz' && currentQuestion">
          <div class="v10-ld-quiz-hud">
            <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
              <span class="v10-cs-badge v10-cs-badge--sky">{{ activeModeLabel }}</span>
              <span class="v10-cs-badge v10-cs-badge--violet">
                {{ currentQuestion.grade }} 年级 · {{ currentQuestion.categoryLabel }}
              </span>
              <span class="v10-cs-badge v10-cs-badge--amber">
                第 {{ currentIndex + 1 }} / {{ questions.length }} 题
              </span>
            </div>

            <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
              <span v-if="currentStreak > 0" class="v10-cs-badge v10-cs-badge--mint">
                🔥 连对 ×{{ currentStreak }}
              </span>
              <span class="v10-cs-badge v10-cs-badge--sky">
                ⏱ {{ secondsLeft > 0 ? formattedTime : '不限时继续' }}
              </span>
            </div>
          </div>

          <div class="v10-ld-progress-track" aria-hidden="true">
            <div class="v10-ld-progress-fill" :style="{ width: `${progressPercent}%` }" />
          </div>

          <div class="v10-ld-question-box">
            <div class="v10-ld-prompt-row">
              <p class="v10-ld-prompt">{{ currentQuestion.prompt }}</p>
              <button
                v-if="speechSupported"
                type="button"
                class="v10-cs-btn v10-cs-btn--soft"
                @click="toggleSpeakQuestion"
              >
                {{ isSpeaking ? '⏹ 停止' : '🔊 读题' }}
              </button>
            </div>

            <div class="v10-ld-options">
              <button
                v-for="(opt, optIdx) in currentQuestion.options"
                :key="`${currentQuestion.id}-o-${optIdx}`"
                type="button"
                class="v10-ld-option"
                :disabled="selectedOption !== null"
                :class="{
                  'is-correct':
                    selectedOption !== null && optIdx === currentQuestion.answerIndex,
                  'is-wrong':
                    selectedOption === optIdx && optIdx !== currentQuestion.answerIndex
                }"
                @click="chooseOption(optIdx)"
              >
                <span class="v10-ld-opt-letter">{{ ['A', 'B', 'C', 'D'][optIdx] }}</span>
                <span>{{ opt }}</span>
              </button>
            </div>

            <div
              v-if="selectedOption !== null"
              class="v10-ld-feedback"
              :class="selectedOption === currentQuestion.answerIndex ? 'is-ok' : 'is-miss'"
            >
              <strong>
                {{
                  selectedOption === currentQuestion.answerIndex
                    ? '🌟 回答正确！规则口诀记牢啦'
                    : `💡 正确答案是 ${['A', 'B', 'C', 'D'][currentQuestion.answerIndex]} 项 · 看看口诀秒懂`
                }}
              </strong>
              <p>📌 一句话口诀：{{ currentQuestion.ruleTip }}</p>
              <p>{{ currentQuestion.explanation }}</p>
            </div>

            <div
              v-if="selectedOption !== null"
              style="display: flex; justify-content: flex-end;"
            >
              <button
                type="button"
                class="v10-cs-btn v10-cs-btn--primary"
                @click="goNextQuestion"
              >
                {{ currentIndex + 1 >= questions.length ? '查看本轮战绩 🏅' : '下一题 →' }}
              </button>
            </div>
          </div>
        </template>

        <!-- 3. 战绩汇总 -->
        <template v-else-if="phase === 'summary'">
          <div class="v10-ld-summary">
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;">
              <div>
                <h3 style="margin: 0; font-size: 1.24rem; font-weight: 900;">
                  {{
                    correctCount === answers.length
                      ? '🏆 满分通关！语文基础小达人！'
                      : correctCount >= Math.ceil(answers.length * 0.66)
                        ? '🌟 表现超棒！再刷一轮更稳健！'
                        : '🌱 收获满满！把错题口诀记进小本本！'
                  }}
                </h3>
                <p style="margin: 4px 0 0; font-size: 0.88rem; opacity: 0.88;">
                  {{ activeModeLabel }} · 本轮成绩已记录（{{ getBeijingDateString() }}）
                </p>
              </div>
              <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                <button
                  type="button"
                  class="v10-cs-btn v10-cs-btn--primary"
                  @click="startRound(activeMode)"
                >
                  再来一轮 6 题
                </button>
                <button
                  type="button"
                  class="v10-cs-btn v10-cs-btn--ghost"
                  @click="returnToLobby"
                >
                  返回挑专项
                </button>
              </div>
            </div>

            <div class="v10-ld-summary-metrics">
              <div class="v10-ld-stat-tile">
                <small>本轮答对</small>
                <strong>{{ correctCount }} / {{ answers.length }} 题</strong>
              </div>
              <div class="v10-ld-stat-tile">
                <small>本轮正确率</small>
                <strong>
                  {{ answers.length > 0 ? Math.round((correctCount / answers.length) * 100) : 0 }}%
                </strong>
              </div>
              <div class="v10-ld-stat-tile">
                <small>最高连对星火</small>
                <strong>🔥 {{ roundBestStreak }} 连对</strong>
              </div>
            </div>
          </div>

          <div v-if="wrongItems.length > 0" class="v10-ld-review-list">
            <h4 style="margin: 0; font-size: 0.96rem; font-weight: 900;">
              🔎 本轮错题口诀复盘（{{ wrongItems.length }} 题）
            </h4>
            <article
              v-for="item in wrongItems"
              :key="item.question.id"
              class="v10-ld-review-item"
            >
              <strong>{{ item.question.prompt }}</strong>
              <span>
                ✅ 正确项：{{ ['A', 'B', 'C', 'D'][item.question.answerIndex] }}.
                {{ item.question.options[item.question.answerIndex] }}
              </span>
              <span>📌 口诀：{{ item.question.ruleTip }}</span>
            </article>
          </div>
        </template>
      </div>
    </div>
  </dialog>
</template>
