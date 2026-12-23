<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import {
  CLASSIC_BOOK_CARDS,
  CLASSIC_BOOK_QUESTIONS,
  computeClassicBookStars,
  pickClassicBookRound,
  type ClassicBookCard,
  type ClassicBookFilter,
  type ClassicBookQuestion
} from '../data/chineseClassicBooks';
import type { PortalClassicBookStats } from '../types/game';
import { createChineseSpeaker } from '../utils/chineseSpeech';
import {
  playCelebrationSound,
  playMagicSound,
  playSoftNudgeSound,
  playTapSound
} from '../utils/soundEngine';
import '../styles/chinese-v17.css';

const props = defineProps<{
  stats?: PortalClassicBookStats;
  soundEnabled: boolean;
  childName?: string;
}>();

const emit = defineEmits<{
  back: [];
  complete: [
    payload: {
      masteredIds: string[];
      correctCount: number;
      totalCount: number;
      starsEarned: number;
    }
  ];
}>();

type PageMode = 'cards' | 'quiz';
type QuizPhase = 'playing' | 'summary';

interface QuizAnswerRecord {
  question: ClassicBookQuestion;
  selectedIndex: number;
  correct: boolean;
}

const ROUND_SIZE = 8;
const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

const activeMode = ref<PageMode>('cards');

// ==================== 模式 1：24 张名著速读导览卡 ====================
const cardFilter = ref<ClassicBookFilter>('all');
const readCardIds = ref<Set<string>>(new Set());

const filteredCards = computed<ClassicBookCard[]>(() => {
  if (cardFilter.value === 'all') return [...CLASSIC_BOOK_CARDS];
  return CLASSIC_BOOK_CARDS.filter((card) => card.term === cardFilter.value);
});

const readCardCount = computed(() => readCardIds.value.size);

// ==================== 模式 2：考场必考闯关（每轮 8 题，支持错题回炉） ====================
const quizFilter = ref<ClassicBookFilter>('all');
const quizPhase = ref<QuizPhase>('playing');
const roundSeed = ref(0);
const localMasteredIds = ref<string[]>([]);
const sessionWrongIds = ref<string[]>([]);

watch(
  [() => props.stats, () => props.childName],
  ([, nextChild], [, prevChild]) => {
    localMasteredIds.value = [];
    if (prevChild !== undefined && nextChild !== prevChild) {
      stopSpeech();
      readCardIds.value = new Set();
      sessionWrongIds.value = [];
    }
  }
);

const mergedMasteredIds = computed(() => {
  const merged = new Set<string>([
    ...(props.stats?.masteredIds ?? []),
    ...localMasteredIds.value
  ]);
  return Array.from(merged);
});

const quizQueue = ref<ClassicBookQuestion[]>(
  pickClassicBookRound(
    {
      filter: 'all',
      wrongIds: [],
      masteredIds: props.stats?.masteredIds ?? [],
      seedOffset: 0
    },
    ROUND_SIZE
  )
);
const quizIndex = ref(0);
const selectedIdx = ref<number | null>(null);
const quizRecords = ref<QuizAnswerRecord[]>([]);
const currentStreak = ref(0);
const bestStreak = ref(0);

// ==================== 语音朗读与音效 ====================
const speaker = createChineseSpeaker();
const speechSupported = computed(() => speaker.isSupported());
const speakingKey = ref<string | null>(null);

function playSound(kind: 'tap' | 'ok' | 'miss' | 'win'): void {
  if (!props.soundEnabled) return;
  if (kind === 'tap') playTapSound();
  else if (kind === 'ok') playMagicSound();
  else if (kind === 'miss') playSoftNudgeSound();
  else playCelebrationSound();
}

function stopSpeech(): void {
  speaker.stop();
  speakingKey.value = null;
}

function toggleSpeakText(key: string, text: string): void {
  if (!speechSupported.value) return;
  if (speakingKey.value === key) {
    stopSpeech();
    return;
  }
  playSound('tap');
  stopSpeech();
  const ok = speaker.speakParagraphs([text], {
    rate: 0.94,
    onEnd: () => {
      if (speakingKey.value === key) speakingKey.value = null;
    },
    onError: () => {
      if (speakingKey.value === key) speakingKey.value = null;
    }
  });
  speakingKey.value = ok ? key : null;
}

// ==================== 统计计算 ====================
const masteredQuestionCount = computed(() => {
  const validIds = new Set(CLASSIC_BOOK_QUESTIONS.map((q) => q.id));
  return mergedMasteredIds.value.filter((id) => validIds.has(id)).length;
});

const historyAccuracy = computed(() => {
  const total = props.stats?.totalAnswered ?? 0;
  if (total <= 0) return '—';
  const correct = props.stats?.totalCorrect ?? 0;
  return `${Math.round((correct / total) * 100)}%`;
});

const currentQuestion = computed<ClassicBookQuestion | null>(
  () => quizQueue.value[quizIndex.value] ?? null
);

const progressPercent = computed(() => {
  const total = quizQueue.value.length;
  if (total === 0) return 0;
  const done = quizIndex.value + (selectedIdx.value !== null ? 1 : 0);
  return Math.min(100, Math.round((done / total) * 100));
});

const roundCorrectCount = computed(
  () => quizRecords.value.filter((rec) => rec.correct).length
);

const roundTotalCount = computed(() => quizRecords.value.length);

const roundAccuracy = computed(() => {
  if (roundTotalCount.value === 0) return 0;
  return Math.round((roundCorrectCount.value / roundTotalCount.value) * 100);
});

const roundStarsEarned = computed(() =>
  computeClassicBookStars(roundCorrectCount.value, roundTotalCount.value)
);

const roundWrongRecords = computed(() =>
  quizRecords.value.filter((rec) => !rec.correct)
);

const currentRoundRetryCount = computed(() => {
  const wrongSet = new Set(sessionWrongIds.value);
  return quizQueue.value.filter((q) => wrongSet.has(q.id)).length;
});

// ==================== 导览卡交互 ====================
function selectCardFilter(next: ClassicBookFilter): void {
  playSound('tap');
  stopSpeech();
  cardFilter.value = next;
}

function toggleCardRead(cardId: string): void {
  playSound('tap');
  const next = new Set(readCardIds.value);
  if (next.has(cardId)) next.delete(cardId);
  else next.add(cardId);
  readCardIds.value = next;
}

function isCardRelatedMastered(cardId: string): boolean {
  const masteredSet = new Set(mergedMasteredIds.value);
  return CLASSIC_BOOK_QUESTIONS.some(
    (q) => q.cardId === cardId && masteredSet.has(q.id)
  );
}

// ==================== 闯关交互 ====================
function startQuizRound(nextFilter: ClassicBookFilter = quizFilter.value): void {
  stopSpeech();
  quizFilter.value = nextFilter;
  roundSeed.value += 1;
  quizQueue.value = pickClassicBookRound(
    {
      filter: nextFilter,
      wrongIds: sessionWrongIds.value,
      masteredIds: mergedMasteredIds.value,
      seedOffset: roundSeed.value * 3
    },
    ROUND_SIZE
  );
  quizIndex.value = 0;
  selectedIdx.value = null;
  quizRecords.value = [];
  currentStreak.value = 0;
  bestStreak.value = 0;
  quizPhase.value = 'playing';
}

function selectQuizFilter(next: ClassicBookFilter): void {
  playSound('tap');
  startQuizRound(next);
}

function chooseOption(optIdx: number): void {
  const q = currentQuestion.value;
  if (!q || selectedIdx.value !== null) return;
  stopSpeech();
  selectedIdx.value = optIdx;
  const correct = optIdx === q.correctIndex;
  quizRecords.value = [...quizRecords.value, { question: q, selectedIndex: optIdx, correct }];

  if (correct) {
    currentStreak.value += 1;
    if (currentStreak.value > bestStreak.value) {
      bestStreak.value = currentStreak.value;
    }
    if (!localMasteredIds.value.includes(q.id)) {
      localMasteredIds.value = [...localMasteredIds.value, q.id];
    }
    if (sessionWrongIds.value.includes(q.id)) {
      sessionWrongIds.value = sessionWrongIds.value.filter((id) => id !== q.id);
    }
    playSound('ok');
  } else {
    currentStreak.value = 0;
    if (!sessionWrongIds.value.includes(q.id)) {
      sessionWrongIds.value = [...sessionWrongIds.value, q.id];
    }
    playSound('miss');
  }
}

function finishQuizRound(): void {
  stopSpeech();
  quizPhase.value = 'summary';
  playSound('win');
  const masteredIds = quizRecords.value
    .filter((rec) => rec.correct)
    .map((rec) => rec.question.id);
  const correctCount = roundCorrectCount.value;
  const totalCount = roundTotalCount.value;
  const starsEarned = computeClassicBookStars(correctCount, totalCount);
  emit('complete', {
    masteredIds,
    correctCount,
    totalCount,
    starsEarned
  });
}

function goNextQuestion(): void {
  stopSpeech();
  if (quizIndex.value + 1 >= quizQueue.value.length) {
    finishQuizRound();
    return;
  }
  playSound('tap');
  quizIndex.value += 1;
  selectedIdx.value = null;
}

// ==================== 顶部导航 ====================
function switchMode(next: PageMode): void {
  if (activeMode.value === next) return;
  playSound('tap');
  stopSpeech();
  activeMode.value = next;
}

function handleBack(): void {
  playSound('tap');
  stopSpeech();
  emit('back');
}

onBeforeUnmount(() => {
  stopSpeech();
  speaker.dispose();
});
</script>

<template>
  <section class="v17-page" aria-label="四年级快乐读书吧必考名著导读闯关">
    <!-- 顶部全屏导航栏 -->
    <header class="v17-header">
      <div class="v17-header-left">
        <button
          type="button"
          class="v17-btn v17-btn--ghost"
          @click="handleBack"
        >
          ← 返回语文
        </button>
        <div class="v17-header-copy">
          <h1>📚 四年级快乐读书吧 · 必考名著导读闯关</h1>
          <p>
            <template v-if="childName">{{ childName }} 的名著拿分营 · </template>
            部编版四上神话世界 + 四下科普探索 · {{ CLASSIC_BOOK_CARDS.length }} 张导览卡 + {{ CLASSIC_BOOK_QUESTIONS.length }} 道真题
          </p>
        </div>
      </div>
      <div class="v17-header-actions">
        <button
          v-if="activeMode === 'cards'"
          type="button"
          class="v17-btn v17-btn--primary"
          @click="switchMode('quiz')"
        >
          🎯 去考场闯关
        </button>
        <button
          v-else
          type="button"
          class="v17-btn v17-btn--soft"
          @click="playSound('tap'); startQuizRound()"
        >
          🔄 换一组 8 题
        </button>
      </div>
    </header>

    <div class="v17-body">
      <!-- 战绩统计条 -->
      <div class="v17-stats-strip">
        <div class="v17-stat-tile">
          <small>已读导览卡</small>
          <strong>{{ readCardCount }} / {{ CLASSIC_BOOK_CARDS.length }} 张</strong>
        </div>
        <div class="v17-stat-tile">
          <small>已攻克考题</small>
          <strong>{{ masteredQuestionCount }} / {{ CLASSIC_BOOK_QUESTIONS.length }} 题</strong>
        </div>
        <div class="v17-stat-tile">
          <small>历史正确率</small>
          <strong>{{ historyAccuracy }}</strong>
        </div>
        <div class="v17-stat-tile">
          <small>累计闯关轮次</small>
          <strong>{{ stats?.roundsCompleted ?? 0 }} 轮</strong>
        </div>
      </div>

      <!-- 双模式切换 Tab -->
      <div class="v17-tab-bar" role="tablist" aria-label="切换名著导读模式">
        <button
          type="button"
          role="tab"
          class="v17-tab"
          :class="{ 'is-active': activeMode === 'cards' }"
          :aria-selected="activeMode === 'cards'"
          @click="switchMode('cards')"
        >
          📖 24 张名著速读导览卡
        </button>
        <button
          type="button"
          role="tab"
          class="v17-tab"
          :class="{ 'is-active': activeMode === 'quiz' }"
          :aria-selected="activeMode === 'quiz'"
          @click="switchMode('quiz')"
        >
          🎯 考场必考闯关（每轮 {{ ROUND_SIZE }} 题）
        </button>
      </div>

      <!-- ==================== 模式 1：24 张名著速读导览卡 ==================== -->
      <template v-if="activeMode === 'cards'">
        <div class="v17-filter-bar">
          <div class="v17-badge-row" role="group" aria-label="按册次筛选名著导览卡">
            <button
              type="button"
              class="v17-pill"
              :class="{ 'is-active': cardFilter === 'all' }"
              @click="selectCardFilter('all')"
            >
              全部（24）
            </button>
            <button
              type="button"
              class="v17-pill"
              :class="{ 'is-active': cardFilter === '4u' }"
              @click="selectCardFilter('4u')"
            >
              四上·神话世界（12）
            </button>
            <button
              type="button"
              class="v17-pill"
              :class="{ 'is-active': cardFilter === '4d' }"
              @click="selectCardFilter('4d')"
            >
              四下·科普探索（12）
            </button>
          </div>

          <span class="v17-badge v17-badge--mint">
            📖 读完卡片可点「标记已读」，再去闯关稳拿 4–6 分
          </span>
        </div>

        <div class="v17-book-grid">
          <article
            v-for="card in filteredCards"
            :key="card.id"
            class="v17-book-card"
            :class="{ 'is-read': readCardIds.has(card.id) }"
          >
            <div class="v17-book-head">
              <div>
                <div class="v17-badge-row" style="margin-bottom: 6px;">
                  <span
                    class="v17-badge"
                    :class="card.category === 'myth' ? 'v17-badge--violet' : 'v17-badge--sky'"
                  >
                    {{ card.categoryLabel }}
                  </span>
                  <span class="v17-badge v17-badge--amber">{{ card.bookTitle }}</span>
                  <span
                    v-if="isCardRelatedMastered(card.id)"
                    class="v17-badge v17-badge--mint"
                  >
                    ⭐ 考点已通关
                  </span>
                </div>
                <h2 class="v17-book-title">{{ card.emoji }} {{ card.topicTitle }}</h2>
                <p class="v17-book-author">{{ card.authorOrigin }}</p>
              </div>
            </div>

            <p class="v17-book-core">{{ card.coreIdea }}</p>

            <div class="v17-book-mnemonic">
              💡 记忆口诀：{{ card.mnemonic }}
            </div>

            <div class="v17-book-tip">
              🎯 {{ card.examTip }}
            </div>

            <div class="v17-book-foot">
              <button
                v-if="speechSupported"
                type="button"
                class="v17-btn v17-btn--soft"
                @click="toggleSpeakText(`card-${card.id}`, card.readAloudText)"
              >
                {{ speakingKey === `card-${card.id}` ? '⏹ 停止朗读' : '🔊 语音朗读' }}
              </button>
              <button
                type="button"
                class="v17-btn"
                :class="readCardIds.has(card.id) ? 'v17-btn--mint' : 'v17-btn--ghost'"
                :aria-pressed="readCardIds.has(card.id)"
                @click="toggleCardRead(card.id)"
              >
                {{ readCardIds.has(card.id) ? '✅ 已读完' : '🔖 标记已读' }}
              </button>
            </div>
          </article>
        </div>
      </template>

      <!-- ==================== 模式 2：考场必考闯关（每轮 8 题） ==================== -->
      <template v-else>
        <div class="v17-filter-bar">
          <div class="v17-badge-row" role="group" aria-label="按册次筛选闯关题目">
            <button
              type="button"
              class="v17-pill"
              :class="{ 'is-active': quizFilter === 'all' }"
              @click="selectQuizFilter('all')"
            >
              全部真题（36）
            </button>
            <button
              type="button"
              class="v17-pill"
              :class="{ 'is-active': quizFilter === '4u' }"
              @click="selectQuizFilter('4u')"
            >
              四上·神话世界（18）
            </button>
            <button
              type="button"
              class="v17-pill"
              :class="{ 'is-active': quizFilter === '4d' }"
              @click="selectQuizFilter('4d')"
            >
              四下·科普探索（18）
            </button>
          </div>

          <div class="v17-badge-row">
            <span
              v-if="sessionWrongIds.length > 0"
              class="v17-badge v17-badge--rose"
            >
              🔁 错题回炉待巩固：{{ sessionWrongIds.length }} 题（下一轮优先抽考）
            </span>
            <span v-else class="v17-badge v17-badge--mint">
              ✨ 错题回炉已开启：答错自动优先复测
            </span>
          </div>
        </div>

        <!-- 答题阶段 -->
        <template v-if="quizPhase === 'playing' && currentQuestion">
          <div class="v17-toolbar-row">
            <div class="v17-badge-row">
              <span class="v17-badge v17-badge--amber">
                第 {{ quizIndex + 1 }} / {{ quizQueue.length }} 题
              </span>
              <span
                class="v17-badge"
                :class="currentQuestion.category === 'myth' ? 'v17-badge--violet' : 'v17-badge--sky'"
              >
                {{ currentQuestion.bookTitle }}
              </span>
              <span
                v-if="currentRoundRetryCount > 0 && sessionWrongIds.includes(currentQuestion.id)"
                class="v17-badge v17-badge--rose"
              >
                🔁 错题回炉
              </span>
            </div>
            <div class="v17-badge-row">
              <span v-if="currentStreak > 0" class="v17-badge v17-badge--mint">
                🔥 连对 ×{{ currentStreak }}
              </span>
              <span class="v17-badge v17-badge--sky">
                本轮已对 {{ roundCorrectCount }} 题
              </span>
            </div>
          </div>

          <div class="v17-progress-track" aria-hidden="true">
            <div class="v17-progress-fill" :style="{ width: `${progressPercent}%` }" />
          </div>

          <article class="v17-panel">
            <div class="v17-toolbar-row">
              <span class="v17-badge v17-badge--sky">
                {{ currentQuestion.term === '4u' ? '四年级上册必考' : '四年级下册必考' }}
              </span>
              <button
                v-if="speechSupported"
                type="button"
                class="v17-btn v17-btn--soft"
                @click="toggleSpeakText(`q-${currentQuestion.id}`, currentQuestion.prompt)"
              >
                {{ speakingKey === `q-${currentQuestion.id}` ? '⏹ 停止读题' : '🔊 语音读题' }}
              </button>
            </div>

            <p class="v17-prompt-text">{{ currentQuestion.prompt }}</p>

            <div class="v17-opt-grid v17-opt-grid--single" role="group" aria-label="选择正确答案">
              <button
                v-for="(optText, idx) in currentQuestion.options"
                :key="`${currentQuestion.id}-opt-${idx}`"
                type="button"
                class="v17-opt-btn"
                :disabled="selectedIdx !== null"
                :class="{
                  'is-correct': selectedIdx !== null && idx === currentQuestion.correctIndex,
                  'is-wrong': selectedIdx === idx && idx !== currentQuestion.correctIndex
                }"
                @click="chooseOption(idx)"
              >
                <span class="v17-opt-letter">{{ OPTION_LETTERS[idx] }}</span>
                <span>{{ optText }}</span>
              </button>
            </div>

            <!-- 答后即时解析（绝不提前剧透） -->
            <div
              v-if="selectedIdx !== null"
              class="v17-feedback-box"
              :class="selectedIdx === currentQuestion.correctIndex ? 'is-ok' : 'is-miss'"
              aria-live="polite"
            >
              <strong>
                {{
                  selectedIdx === currentQuestion.correctIndex
                    ? '🌟 回答正确！这道名著必考点稳稳拿分啦！'
                    : `💡 正确答案是 ${OPTION_LETTERS[currentQuestion.correctIndex]}：${currentQuestion.options[currentQuestion.correctIndex]}`
                }}
              </strong>
              <p>📘 书目归属：{{ currentQuestion.bookTitle }}</p>
              <p>📝 考场解析：{{ currentQuestion.explanation }}</p>
            </div>

            <div
              v-if="selectedIdx !== null"
              class="v17-toolbar-row"
              style="justify-content: flex-end;"
            >
              <button
                type="button"
                class="v17-btn v17-btn--primary"
                @click="goNextQuestion"
              >
                {{ quizIndex + 1 >= quizQueue.length ? '查看本轮结算与星星 🏅' : '下一题 →' }}
              </button>
            </div>
          </article>
        </template>

        <!-- 本轮结算与错题复盘 -->
        <template v-else-if="quizPhase === 'summary'">
          <div class="v17-summary-card">
            <div class="v17-toolbar-row">
              <div>
                <h2 style="margin: 0; font-size: 1.18rem; font-weight: 900;">
                  {{
                    roundCorrectCount === roundTotalCount
                      ? '🏆 满分通关！快乐读书吧名著必考分稳稳到手！'
                      : roundAccuracy >= 75
                        ? '🌟 发挥出色！书目人物与科学原理掌握得很牢！'
                        : '🌱 再接再厉！答错的题已自动加入下轮错题回炉！'
                  }}
                </h2>
                <p style="margin: 4px 0 0; font-size: 0.86rem; font-weight: 600;">
                  本轮共 {{ roundTotalCount }} 题 · 收获 {{ roundStarsEarned }} 颗星星 · 战绩已同步存档
                </p>
              </div>
              <div class="v17-badge-row">
                <button
                  type="button"
                  class="v17-btn v17-btn--primary"
                  @click="playSound('tap'); startQuizRound()"
                >
                  {{ sessionWrongIds.length > 0 ? '🔁 错题回炉再练一轮' : '🚀 再练一轮 8 题' }}
                </button>
                <button
                  type="button"
                  class="v17-btn v17-btn--soft"
                  @click="switchMode('cards')"
                >
                  📖 回看导览卡
                </button>
              </div>
            </div>

            <div class="v17-summary-metrics">
              <div class="v17-stat-tile">
                <small>本轮得分</small>
                <strong>{{ roundCorrectCount }} / {{ roundTotalCount }} 题</strong>
              </div>
              <div class="v17-stat-tile">
                <small>本轮正确率</small>
                <strong>{{ roundAccuracy }}%（最高 {{ bestStreak }} 连对）</strong>
              </div>
              <div class="v17-stat-tile">
                <small>本轮获得星星</small>
                <strong>⭐ +{{ roundStarsEarned }} 颗</strong>
              </div>
            </div>
          </div>

          <div v-if="roundWrongRecords.length > 0" class="v17-panel">
            <h3 style="margin: 0; font-size: 1rem; font-weight: 900;">
              📌 本轮错题复盘（{{ roundWrongRecords.length }} 题 · 已自动进入下轮回炉队列）
            </h3>
            <div class="v17-review-list">
              <article
                v-for="rec in roundWrongRecords"
                :key="rec.question.id"
                class="v17-review-item"
              >
                <div class="v17-toolbar-row">
                  <strong>{{ rec.question.bookTitle }} · {{ rec.question.prompt }}</strong>
                </div>
                <span>
                  ✅ 正确答案：{{ OPTION_LETTERS[rec.question.correctIndex] }}.
                  {{ rec.question.options[rec.question.correctIndex] }}
                </span>
                <span>📝 考场解析：{{ rec.question.explanation }}</span>
              </article>
            </div>
          </div>

          <div v-else class="v17-feedback-box is-ok">
            <strong>🎉 本轮零失误！继续换一组把 36 道期末必考名著题全部点亮吧！</strong>
          </div>
        </template>
      </template>
    </div>
  </section>
</template>
