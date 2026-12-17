<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  collectCleanedWrongWords,
  pickWordClinicRound,
  WORD_CLINIC_BANK,
  WORD_CLINIC_CATEGORIES,
  type WordClinicMode,
  type WordClinicQuestion
} from '../data/chineseWordClinic';
import { createChineseSpeaker } from '../utils/chineseSpeech';
import { attachDialogLightDismissFallback } from '../utils/dialogFallback';
import {
  playCelebrationSound,
  playMagicSound,
  playSoftNudgeSound,
  playTapSound
} from '../utils/soundEngine';
import '../styles/chinese-v12.css';

export interface WordClinicStats {
  totalCorrect: number;
  totalAnswered: number;
  sessions: number;
  lastDate: string;
}

const props = defineProps<{
  open: boolean;
  stats?: WordClinicStats;
  activeChildName?: string;
}>();

const emit = defineEmits<{
  close: [];
  'complete-session': [payload: { correct: number; total: number; wrongWords: string[] }];
  'add-wrong-words': [words: string[]];
}>();

const ROUND_SIZE = 8;
const CHALLENGE_SECONDS = 180;

const dialogRef = ref<HTMLDialogElement | null>(null);
let cleanupDialogFallback: (() => void) | null = null;

type ClinicPhase = 'lobby' | 'quiz' | 'summary';
const phase = ref<ClinicPhase>('lobby');
const activeMode = ref<WordClinicMode>('mixed');
const questions = ref<WordClinicQuestion[]>([]);
const currentIndex = ref(0);
const selectedOption = ref<number | null>(null);
const currentStreak = ref(0);
const bestStreak = ref(0);
const secondsLeft = ref(CHALLENGE_SECONDS);
const wrongWordsAdded = ref(false);
const answers = ref<
  Array<{ question: WordClinicQuestion; selected: number; correct: boolean }>
>([]);

let timerId: number | null = null;

const speaker = createChineseSpeaker();
const speechSupported = computed(() => speaker.isSupported());
const isSpeaking = ref(false);

const currentQuestion = computed<WordClinicQuestion | null>(
  () => questions.value[currentIndex.value] ?? null
);

const correctCount = computed(() => answers.value.filter((a) => a.correct).length);
const wrongRecords = computed(() => answers.value.filter((a) => !a.correct));
const cleanedWrongWords = computed(() =>
  collectCleanedWrongWords(wrongRecords.value.map((r) => r.question))
);

const roundAccuracy = computed(() => {
  if (answers.value.length === 0) return 0;
  return Math.round((correctCount.value / answers.value.length) * 100);
});

const historyAccuracy = computed(() => {
  const total = props.stats?.totalAnswered ?? 0;
  if (total <= 0) return '—';
  const correct = props.stats?.totalCorrect ?? 0;
  return `${Math.round((correct / total) * 100)}%`;
});

const activeModeLabel = computed(() => {
  if (activeMode.value === 'mixed') return '全部混合 · 8 题 3 分钟快刷';
  const meta = WORD_CLINIC_CATEGORIES.find((c) => c.category === activeMode.value);
  return meta ? `${meta.shortLabel}（${ROUND_SIZE} 题）` : '字词诊所快刷';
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

function startRound(mode: WordClinicMode): void {
  playTapSound();
  stopSpeech();
  activeMode.value = mode;
  questions.value = pickWordClinicRound(mode, ROUND_SIZE);
  currentIndex.value = 0;
  selectedOption.value = null;
  currentStreak.value = 0;
  bestStreak.value = 0;
  wrongWordsAdded.value = false;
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
    if (currentStreak.value > bestStreak.value) {
      bestStreak.value = currentStreak.value;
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
  emit('complete-session', {
    correct: correctCount.value,
    total: answers.value.length,
    wrongWords: cleanedWrongWords.value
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

function handleAddWrongWords(): void {
  if (wrongWordsAdded.value || cleanedWrongWords.value.length === 0) return;
  wrongWordsAdded.value = true;
  playMagicSound();
  emit('add-wrong-words', [...cleanedWrongWords.value]);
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
    wrongWordsAdded.value = false;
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
    class="v12-dialog v12-dialog--medium"
    role="dialog"
    aria-modal="true"
    closedby="any"
    aria-labelledby="v12-wc-heading"
    @close="handleDialogClose"
  >
    <div class="v12-sheet">
      <header class="v12-header">
        <div class="v12-header-copy">
          <h2 id="v12-wc-heading">🩺 多音字 · 形近字 · 易错笔顺诊所</h2>
          <p>
            <template v-if="activeChildName">{{ activeChildName }} 的错字急救室 · </template>
            精选 {{ WORD_CLINIC_BANK.length }} 道四五年级高频易错题 · 错词可一键收入听写复习池
          </p>
        </div>
        <div class="v12-header-actions">
          <button
            v-if="phase !== 'lobby'"
            type="button"
            class="v12-btn v12-btn--ghost"
            @click="returnToLobby"
          >
            换专科
          </button>
          <button
            type="button"
            class="v12-close-btn"
            aria-label="关闭易错字词诊所弹窗"
            @click="handleCloseClick"
          >
            ✕ 关闭
          </button>
        </div>
      </header>

      <div class="v12-wc-body">
        <!-- 1. 诊所大厅 -->
        <template v-if="phase === 'lobby'">
          <div class="v12-wc-stats-strip">
            <div class="v12-wc-stat-tile">
              <small>累计诊治轮次</small>
              <strong>{{ stats?.sessions ?? 0 }} 轮</strong>
            </div>
            <div class="v12-wc-stat-tile">
              <small>历史正确率</small>
              <strong>{{ historyAccuracy }}</strong>
            </div>
            <div class="v12-wc-stat-tile">
              <small>累计答对题数</small>
              <strong>{{ stats?.totalCorrect ?? 0 }} / {{ stats?.totalAnswered ?? 0 }} 题</strong>
            </div>
            <div class="v12-wc-stat-tile">
              <small>最近打卡</small>
              <strong>{{ stats?.lastDate || '待开启' }}</strong>
            </div>
          </div>

          <div class="v12-wc-hero">
            <div class="v12-wc-hero-copy">
              <span class="v12-badge v12-badge--mint" style="align-self: flex-start;">
                推荐 · 8 题 3 分钟快刷
              </span>
              <h3>全部混合 · 易错字词综合体检</h3>
              <p>一次涵盖多音字语境定音、形近字辨析与规范笔顺 3 大专科，答完即看易记口诀，错词一键入听写池！</p>
            </div>
            <button
              type="button"
              class="v12-btn v12-btn--primary"
              @click="startRound('mixed')"
            >
              🚀 开始 8 题快刷
            </button>
          </div>

          <div class="v12-wc-cat-grid">
            <button
              v-for="cat in WORD_CLINIC_CATEGORIES"
              :key="cat.category"
              type="button"
              class="v12-wc-cat-card"
              @click="startRound(cat.category)"
            >
              <div class="v12-wc-cat-top">
                <span class="v12-wc-cat-emoji" aria-hidden="true">{{ cat.emoji }}</span>
                <span class="v12-badge v12-badge--sky">{{ cat.count }} 题库</span>
              </div>
              <strong>{{ cat.shortLabel }}</strong>
              <p>{{ cat.description }}</p>
            </button>
          </div>
        </template>

        <!-- 2. 答题中 -->
        <template v-else-if="phase === 'quiz' && currentQuestion">
          <div class="v12-wc-hud">
            <div class="v12-badge-row">
              <span class="v12-badge v12-badge--sky">{{ activeModeLabel }}</span>
              <span class="v12-badge v12-badge--violet">
                {{ currentQuestion.gradeLabel }} · {{ currentQuestion.categoryLabel }}
              </span>
              <span class="v12-badge v12-badge--amber">
                第 {{ currentIndex + 1 }} / {{ questions.length }} 题
              </span>
            </div>

            <div class="v12-badge-row">
              <span v-if="currentStreak > 0" class="v12-badge v12-badge--mint">
                🔥 连对 ×{{ currentStreak }}
              </span>
              <span class="v12-badge v12-badge--sky">
                ⏱ {{ secondsLeft > 0 ? formattedTime : '继续作答' }}
              </span>
            </div>
          </div>

          <div class="v12-wc-progress-track" aria-hidden="true">
            <div class="v12-wc-progress-fill" :style="{ width: `${progressPercent}%` }" />
          </div>

          <div class="v12-wc-q-card">
            <div class="v12-badge-row">
              <span class="v12-badge v12-badge--amber">🔎 考点聚焦：{{ currentQuestion.focusTag }}</span>
            </div>

            <div class="v12-wc-prompt-row">
              <p class="v12-wc-prompt">{{ currentQuestion.prompt }}</p>
              <button
                v-if="speechSupported"
                type="button"
                class="v12-btn v12-btn--soft"
                @click="toggleSpeakQuestion"
              >
                {{ isSpeaking ? '⏹ 停止' : '🔊 读题' }}
              </button>
            </div>

            <div class="v12-wc-options">
              <button
                v-for="(opt, optIdx) in currentQuestion.options"
                :key="`${currentQuestion.id}-opt-${optIdx}`"
                type="button"
                class="v12-cls-opt-btn"
                :disabled="selectedOption !== null"
                :class="{
                  'is-correct':
                    selectedOption !== null && optIdx === currentQuestion.answerIndex,
                  'is-wrong':
                    selectedOption === optIdx && optIdx !== currentQuestion.answerIndex
                }"
                @click="chooseOption(optIdx)"
              >
                <span class="v12-cls-opt-letter">{{ ['A', 'B', 'C', 'D'][optIdx] }}</span>
                <span>{{ opt }}</span>
              </button>
            </div>

            <div
              v-if="selectedOption !== null"
              class="v12-wc-feedback"
              :class="selectedOption === currentQuestion.answerIndex ? 'is-ok' : 'is-miss'"
            >
              <strong>
                {{
                  selectedOption === currentQuestion.answerIndex
                    ? '🌟 诊断准确！这组易错字已经稳稳拿下！'
                    : `💡 正确答案是 ${['A', 'B', 'C', 'D'][currentQuestion.answerIndex]} 项 · 记好口诀再不踩坑`
                }}
              </strong>
              <p>📌 易记口诀：{{ currentQuestion.mnemonic }}</p>
              <p>{{ currentQuestion.explanation }}</p>
            </div>

            <div
              v-if="selectedOption !== null"
              style="display: flex; justify-content: flex-end;"
            >
              <button
                type="button"
                class="v12-btn v12-btn--primary"
                @click="goNextQuestion"
              >
                {{ currentIndex + 1 >= questions.length ? '查看诊所体检报告 🏅' : '下一题 →' }}
              </button>
            </div>
          </div>
        </template>

        <!-- 3. 体检报告与错词收入听写池 -->
        <template v-else-if="phase === 'summary'">
          <div class="v12-wc-summary">
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;">
              <div>
                <h3 style="margin: 0; font-size: 1.2rem; font-weight: 900;">
                  {{
                    correctCount === answers.length
                      ? '🏆 满分通关！火眼金睛字词小专家！'
                      : roundAccuracy >= 75
                        ? '🌟 表现优秀！错字漏洞越来越少啦！'
                        : '🌱 体检收获满满！把错词收进听写池巩固一下吧！'
                  }}
                </h3>
                <p style="margin: 4px 0 0; font-size: 0.86rem; opacity: 0.9;">
                  {{ activeModeLabel }} · 本轮诊治记录已保存
                </p>
              </div>
              <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                <button
                  type="button"
                  class="v12-btn v12-btn--primary"
                  @click="startRound(activeMode)"
                >
                  再来一轮 8 题
                </button>
                <button
                  type="button"
                  class="v12-btn v12-btn--ghost"
                  @click="returnToLobby"
                >
                  返回挑专科
                </button>
              </div>
            </div>

            <div class="v12-wc-summary-metrics">
              <div class="v12-wc-stat-tile">
                <small>本轮得分</small>
                <strong>{{ correctCount }} / {{ answers.length }} 题</strong>
              </div>
              <div class="v12-wc-stat-tile">
                <small>本轮正确率</small>
                <strong>{{ roundAccuracy }}%</strong>
              </div>
              <div class="v12-wc-stat-tile">
                <small>最高连对</small>
                <strong>🔥 {{ bestStreak }} 连对</strong>
              </div>
            </div>
          </div>

          <div v-if="cleanedWrongWords.length > 0" class="v12-wc-wrong-box">
            <div class="v12-wc-wrong-head">
              <div>
                <h4 style="margin: 0; font-size: 0.98rem; font-weight: 900;">
                  📝 本轮易错词清单（{{ cleanedWrongWords.length }} 个）
                </h4>
                <p style="margin: 3px 0 0; font-size: 0.82rem; opacity: 0.88;">
                  一键加入「语文听写」复习池，下次报听写精准消灭这些易错词！
                </p>
              </div>

              <button
                type="button"
                class="v12-btn"
                :class="wrongWordsAdded ? 'v12-btn--mint' : 'v12-btn--primary'"
                :disabled="wrongWordsAdded"
                @click="handleAddWrongWords"
              >
                {{
                  wrongWordsAdded
                    ? `✓ 已将 ${cleanedWrongWords.length} 个错词收入听写池`
                    : '📥 把错词收入听写复习池'
                }}
              </button>
            </div>

            <div class="v12-wc-wrong-chips">
              <span
                v-for="word in cleanedWrongWords"
                :key="word"
                class="v12-wc-wrong-chip"
              >
                {{ word }}
              </span>
            </div>

            <div class="v12-wc-wrong-list">
              <article
                v-for="rec in wrongRecords"
                :key="rec.question.id"
                class="v12-wc-wrong-item"
              >
                <strong>
                  【{{ rec.question.focusTag }}】{{ rec.question.prompt }}
                </strong>
                <span>
                  ✅ 正确答案：{{ ['A', 'B', 'C', 'D'][rec.question.answerIndex] }}.
                  {{ rec.question.options[rec.question.answerIndex] }}
                </span>
                <span>📌 口诀：{{ rec.question.mnemonic }}</span>
              </article>
            </div>
          </div>

          <div v-else class="v12-wc-feedback is-ok">
            <strong>🎉 本轮零错词！多音字、形近字和笔顺全部稳稳过关！</strong>
          </div>
        </template>
      </div>
    </div>
  </dialog>
</template>
