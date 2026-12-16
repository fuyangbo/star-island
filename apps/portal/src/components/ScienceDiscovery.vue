<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import {
  getDailyScienceCard,
  SCIENCE_CARDS,
  SCIENCE_TOPICS,
  type ScienceCard,
  type ScienceTopic
} from '../data/scienceCards';
import { createChineseSpeaker } from '../utils/chineseSpeech';
import { playCelebrationSound, playSoftNudgeSound, playTapSound } from '../utils/soundEngine';
import '../styles/v10-chinese-science.css';

const props = defineProps<{
  masteredIds: string[];
  childName?: string;
}>();

const emit = defineEmits<{
  back: [];
  'mark-mastered': [cardId: string];
}>();

const activeTopic = ref<ScienceTopic | 'all'>('all');
const activeCardId = ref<string | null>(null);
/** 当前详情图卡的两道问答所选选项 */
const quizAnswers = ref<Record<string, number>>({});
/** 防连点短锁（props.masteredIds 变更或切孩子时立即清空，绝不跨档阻断） */
const newlyUnlockedIds = ref<Set<string>>(new Set());

watch(
  () => [props.masteredIds, props.childName] as const,
  () => {
    newlyUnlockedIds.value = new Set();
  }
);

const speaker = createChineseSpeaker();
const speechSupported = computed(() => speaker.isSupported());
const isSpeaking = ref(false);
const speakingParaIndex = ref<number | null>(null);

const masteredSet = computed(() => new Set(props.masteredIds));
const dailyCard = computed(() => getDailyScienceCard());

const masteredCount = computed(
  () => SCIENCE_CARDS.filter((card) => masteredSet.value.has(card.id)).length
);

const masteredPercent = computed(() =>
  SCIENCE_CARDS.length > 0 ? Math.round((masteredCount.value / SCIENCE_CARDS.length) * 100) : 0
);

const filteredCards = computed<ScienceCard[]>(() => {
  if (activeTopic.value === 'all') return [...SCIENCE_CARDS];
  return SCIENCE_CARDS.filter((card) => card.topic === activeTopic.value);
});

const activeCard = computed<ScienceCard | null>(() => {
  if (!activeCardId.value) return null;
  return SCIENCE_CARDS.find((card) => card.id === activeCardId.value) ?? null;
});

const isActiveCardMastered = computed(() => {
  const card = activeCard.value;
  if (!card) return false;
  return props.masteredIds.includes(card.id);
});

const activeQuizAnsweredCount = computed(() => {
  const card = activeCard.value;
  if (!card) return 0;
  return card.quizzes.filter((q) => quizAnswers.value[q.id] !== undefined).length;
});

const activeQuizCorrectCount = computed(() => {
  const card = activeCard.value;
  if (!card) return 0;
  return card.quizzes.filter((q) => quizAnswers.value[q.id] === q.answerIndex).length;
});

function stopSpeech(): void {
  speaker.stop();
  isSpeaking.value = false;
  speakingParaIndex.value = null;
}

function toggleSpeakCard(): void {
  const card = activeCard.value;
  if (!card) return;
  if (isSpeaking.value) {
    stopSpeech();
    return;
  }
  playTapSound();
  const paragraphs = [
    card.questionTitle,
    `一句话秒懂：${card.oneLineAnswer}`,
    ...card.scienceExplain,
    `安全小实验：${card.miniExperiment}`,
    `冷知识彩蛋：${card.funFact}`
  ];
  const ok = speaker.speakParagraphs(paragraphs, {
    rate: 0.95,
    onParagraphChange: (idx) => {
      if (idx >= 2 && idx < 2 + card.scienceExplain.length) {
        speakingParaIndex.value = idx - 2;
      } else {
        speakingParaIndex.value = null;
      }
    },
    onEnd: () => {
      isSpeaking.value = false;
      speakingParaIndex.value = null;
    },
    onError: () => {
      isSpeaking.value = false;
      speakingParaIndex.value = null;
    }
  });
  isSpeaking.value = ok;
}

function openCard(card: ScienceCard): void {
  playTapSound();
  stopSpeech();
  activeCardId.value = card.id;
  quizAnswers.value = {};
}

function closeCardDetail(): void {
  playTapSound();
  stopSpeech();
  activeCardId.value = null;
  quizAnswers.value = {};
}

function selectTopic(topic: ScienceTopic | 'all'): void {
  playTapSound();
  activeTopic.value = topic;
}

function answerQuiz(quizId: string, optionIndex: number, answerIndex: number): void {
  const card = activeCard.value;
  if (!card || quizAnswers.value[quizId] !== undefined) return;
  quizAnswers.value = {
    ...quizAnswers.value,
    [quizId]: optionIndex
  };
  if (optionIndex === answerIndex) {
    playTapSound();
  } else {
    playSoftNudgeSound();
  }

  const doneAll = card.quizzes.every((q) => quizAnswers.value[q.id] !== undefined);
  if (doneAll) {
    if (!props.masteredIds.includes(card.id) && !newlyUnlockedIds.value.has(card.id)) {
      newlyUnlockedIds.value.add(card.id);
      playCelebrationSound();
      emit('mark-mastered', card.id);
    }
  }
}

function goAdjacentCard(offset: -1 | 1): void {
  const card = activeCard.value;
  if (!card) return;
  const list = filteredCards.value.length > 0 ? filteredCards.value : [...SCIENCE_CARDS];
  const idx = list.findIndex((c) => c.id === card.id);
  const nextIdx = (idx + offset + list.length) % list.length;
  const nextCard = list[nextIdx];
  if (nextCard) {
    openCard(nextCard);
  }
}

function countMasteredInTopic(topic: ScienceTopic): number {
  return SCIENCE_CARDS.filter(
    (c) => c.topic === topic && masteredSet.value.has(c.id)
  ).length;
}

function handleBackToHome(): void {
  playTapSound();
  stopSpeech();
  emit('back');
}

onBeforeUnmount(() => {
  speaker.dispose();
});
</script>

<template>
  <section class="v10-sci-shell" aria-label="小学科学百科馆">
    <!-- 顶部主栏 -->
    <header class="v10-sci-topbar">
      <div class="v10-sci-title-group">
        <button
          type="button"
          class="v10-cs-btn v10-cs-btn--ghost"
          @click="handleBackToHome"
        >
          ← 返回
        </button>
        <div>
          <h1>🔬 小学科学百科馆 · 十万个为什么</h1>
          <p>
            {{ childName ? `${childName}，每天 3 分钟解锁一个科学奥秘！` : '面向 9–12 岁好奇探索者 · 每天 3 分钟解锁一个科学奥秘！' }}
          </p>
        </div>
      </div>

      <div class="v10-sci-progress-box">
        <div class="v10-sci-progress-label">
          <span>🏅 已探索科学徽章</span>
          <strong>{{ masteredCount }} / {{ SCIENCE_CARDS.length }}</strong>
        </div>
        <div class="v10-ld-progress-track" aria-hidden="true">
          <div class="v10-ld-progress-fill" :style="{ width: `${masteredPercent}%` }" />
        </div>
      </div>
    </header>

    <!-- A. 图卡详情精读与问答视图 -->
    <article v-if="activeCard" class="v10-sci-detail">
      <div class="v10-sci-detail-nav">
        <button
          type="button"
          class="v10-cs-btn v10-cs-btn--ghost"
          @click="closeCardDetail"
        >
          ← 返回全部图卡
        </button>

        <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
          <button
            v-if="speechSupported"
            type="button"
            class="v10-cs-btn"
            :class="isSpeaking ? 'v10-cs-btn--mint' : 'v10-cs-btn--soft'"
            @click="toggleSpeakCard"
          >
            {{ isSpeaking ? '⏹ 停止朗读' : '🔊 语音朗读图卡' }}
          </button>
          <button
            type="button"
            class="v10-cs-btn v10-cs-btn--ghost"
            @click="goAdjacentCard(-1)"
          >
            ← 上一张
          </button>
          <button
            type="button"
            class="v10-cs-btn v10-cs-btn--ghost"
            @click="goAdjacentCard(1)"
          >
            下一张 →
          </button>
        </div>
      </div>

      <div style="display: flex; align-items: center; gap: 14px; flex-wrap: wrap;">
        <span class="v10-sci-daily-visual" aria-hidden="true">{{ activeCard.emoji }}</span>
        <div style="flex: 1 1 260px; min-width: 0; display: flex; flex-direction: column; gap: 6px;">
          <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
            <span class="v10-cs-badge v10-cs-badge--sky">{{ activeCard.topicLabel }}</span>
            <span v-if="isActiveCardMastered" class="v10-cs-badge v10-cs-badge--mint">
              🏅 已解锁科学徽章
            </span>
          </div>
          <h2 style="margin: 0; font-size: 1.38rem; font-weight: 900; line-height: 1.35;">
            {{ activeCard.questionTitle }}
          </h2>
        </div>
      </div>

      <div class="v10-sci-detail-grid">
        <!-- 左侧：一句话秒懂 + 原理解析 + 居家实验 + 冷知识 -->
        <div class="v10-sci-detail-col">
          <div class="v10-sci-one-liner">
            <small>💡 一句话秒懂</small>
            <p>{{ activeCard.oneLineAnswer }}</p>
          </div>

          <div class="v10-sci-explain-box">
            <strong style="font-size: 0.9rem; font-weight: 900;">📚 原来如此 · 科学原理解析</strong>
            <p
              v-for="(para, pIdx) in activeCard.scienceExplain"
              :key="`${activeCard.id}-exp-${pIdx}`"
              :class="{ 'is-speaking': speakingParaIndex === pIdx }"
            >
              {{ para }}
            </p>
          </div>

          <div class="v10-sci-callout v10-sci-callout--exp">
            <h4>🧪 家里就能做 · 安全小观察 / 小实验</h4>
            <p>{{ activeCard.miniExperiment }}</p>
          </div>

          <div class="v10-sci-callout v10-sci-callout--fact">
            <h4>✨ 冷知识彩蛋</h4>
            <p>{{ activeCard.funFact }}</p>
          </div>
        </div>

        <!-- 右侧：2 道趣味互动小问答 + 科学徽章解锁 -->
        <div class="v10-sci-detail-col">
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap;">
            <strong style="font-size: 1rem; font-weight: 900;">🎯 趣味小问答（答完 2 题解锁科学徽章）</strong>
            <span class="v10-cs-badge v10-cs-badge--amber">
              进度 {{ activeQuizAnsweredCount }} / {{ activeCard.quizzes.length }}
            </span>
          </div>

          <div
            v-for="(quiz, qIdx) in activeCard.quizzes"
            :key="quiz.id"
            class="v10-sci-quiz-card"
          >
            <h4>第 {{ qIdx + 1 }} 题：{{ quiz.prompt }}</h4>
            <div class="v10-rc-option-list">
              <button
                v-for="(opt, optIdx) in quiz.options"
                :key="`${quiz.id}-opt-${optIdx}`"
                type="button"
                class="v10-rc-option-btn"
                :disabled="quizAnswers[quiz.id] !== undefined"
                :class="{
                  'is-correct':
                    quizAnswers[quiz.id] !== undefined && optIdx === quiz.answerIndex,
                  'is-wrong':
                    quizAnswers[quiz.id] === optIdx && optIdx !== quiz.answerIndex
                }"
                @click="answerQuiz(quiz.id, optIdx, quiz.answerIndex)"
              >
                <span>{{ ['A', 'B', 'C'][optIdx] }}.</span>
                <span>{{ opt }}</span>
              </button>
            </div>
            <p v-if="quizAnswers[quiz.id] !== undefined" class="v10-rc-tip">
              {{
                quizAnswers[quiz.id] === quiz.answerIndex
                  ? `🌟 答对啦！${quiz.explanation}`
                  : `💡 涨知识啦！${quiz.explanation}`
              }}
            </p>
          </div>

          <div v-if="isActiveCardMastered" class="v10-sci-badge-banner">
            <div>
              <strong>🏅 已解锁科学徽章！</strong>
              <p>
                {{
                  activeQuizAnsweredCount === activeCard.quizzes.length
                    ? `本卡 2 题答对 ${activeQuizCorrectCount} 题，科学好奇心 +1！`
                    : '你已经点亮过这张科学图卡的探索徽章啦，随时可以再做一遍巩固～'
                }}
              </p>
            </div>
            <button
              type="button"
              class="v10-cs-btn v10-cs-btn--primary"
              @click="goAdjacentCard(1)"
            >
              探索下一张图卡 →
            </button>
          </div>
        </div>
      </div>
    </article>

    <!-- B. 百科图卡主页视图 -->
    <template v-else>
      <!-- 每日 3 分钟推荐图卡高亮卡片 -->
      <article class="v10-sci-daily-hero">
        <div class="v10-sci-daily-copy">
          <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
            <span class="v10-cs-badge v10-cs-badge--mint">✨ 每日 3 分钟推荐图卡</span>
            <span class="v10-cs-badge v10-cs-badge--sky">{{ dailyCard.topicLabel }}</span>
            <span v-if="masteredSet.has(dailyCard.id)" class="v10-cs-badge v10-cs-badge--amber">
              🏅 今日已点亮
            </span>
          </div>
          <h2>{{ dailyCard.questionTitle }}</h2>
          <p>{{ dailyCard.oneLineAnswer }}</p>
          <div style="margin-top: 4px;">
            <button
              type="button"
              class="v10-cs-btn v10-cs-btn--primary"
              @click="openCard(dailyCard)"
            >
              🔍 马上探索这张图卡
            </button>
          </div>
        </div>
        <div class="v10-sci-daily-visual" aria-hidden="true">{{ dailyCard.emoji }}</div>
      </article>

      <!-- 6 大主题筛选胶囊 -->
      <nav class="v10-sci-topics" aria-label="按科学主题筛选">
        <button
          type="button"
          class="v10-cs-pill"
          :class="{ 'is-active': activeTopic === 'all' }"
          @click="selectTopic('all')"
        >
          🌈 全部主题（{{ SCIENCE_CARDS.length }}）
        </button>
        <button
          v-for="t in SCIENCE_TOPICS"
          :key="t.topic"
          type="button"
          class="v10-cs-pill"
          :class="{ 'is-active': activeTopic === t.topic }"
          @click="selectTopic(t.topic)"
        >
          <span>{{ t.emoji }}</span>
          <span>{{ t.label }}</span>
          <span>({{ countMasteredInTopic(t.topic) }}/4)</span>
        </button>
      </nav>

      <!-- 图卡网格 -->
      <div class="v10-sci-grid">
        <button
          v-for="card in filteredCards"
          :key="card.id"
          type="button"
          class="v10-sci-card"
          :class="`v10-sci-card--${card.accent}`"
          @click="openCard(card)"
        >
          <div class="v10-sci-card-top">
            <span class="v10-sci-card-emoji" aria-hidden="true">{{ card.emoji }}</span>
            <span
              v-if="masteredSet.has(card.id)"
              class="v10-cs-badge v10-cs-badge--mint"
            >
              🏅 已解锁
            </span>
            <span v-else class="v10-cs-badge v10-cs-badge--sky">
              {{ card.topicLabel }}
            </span>
          </div>
          <h3>{{ card.questionTitle }}</h3>
          <p>{{ card.oneLineAnswer }}</p>
          <div class="v10-sci-card-foot">
            <span>含 1 个居家小实验 · 2 题趣味问答</span>
            <span>精读 →</span>
          </div>
        </button>
      </div>
    </template>
  </section>
</template>
