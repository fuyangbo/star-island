<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  CULTURE_CARDS,
  CULTURE_CATEGORIES,
  getDailyCultureCard,
  type CultureCard,
  type CultureCategory
} from '../data/cultureCards';
import { createChineseSpeaker } from '../utils/chineseSpeech';
import {
  playCelebrationSound,
  playSoftNudgeSound,
  playTapSound
} from '../utils/soundEngine';
import '../styles/culture-v13.css';

const props = defineProps<{
  completedIds: string[];
  activeChildName?: string;
}>();

const emit = defineEmits<{
  close: [];
  'complete-card': [payload: { cardId: string; title: string; firstPass: boolean }];
}>();

const activeCategory = ref<CultureCategory | 'all'>('all');
const activeCardId = ref<string | null>(null);
const quizAnswers = ref<Record<string, number>>({});
const completedThisRound = ref(false);
const localUnlockedIds = ref<Set<string>>(new Set());
const copyFeedback = ref<string>('');
let copyTimer: number | null = null;

const speaker = createChineseSpeaker();
const speechSupported = computed(() => speaker.isSupported());
const isSpeaking = ref(false);
const speakingFactIndex = ref<number | null>(null);

watch(
  () => props.activeChildName,
  () => {
    localUnlockedIds.value = new Set();
    activeCardId.value = null;
    quizAnswers.value = {};
    completedThisRound.value = false;
  }
);

watch(
  () => props.completedIds,
  () => {
    localUnlockedIds.value = new Set();
  }
);

const completedSet = computed(() => {
  const merged = new Set<string>(props.completedIds);
  for (const id of localUnlockedIds.value) {
    merged.add(id);
  }
  return merged;
});

const dailyCard = computed<CultureCard>(() => getDailyCultureCard());

const completedCount = computed(
  () => CULTURE_CARDS.filter((card) => completedSet.value.has(card.id)).length
);

const completedPercent = computed(() =>
  CULTURE_CARDS.length > 0
    ? Math.round((completedCount.value / CULTURE_CARDS.length) * 100)
    : 0
);

const filteredCards = computed<CultureCard[]>(() => {
  if (activeCategory.value === 'all') {
    return [...CULTURE_CARDS];
  }
  return CULTURE_CARDS.filter((card) => card.category === activeCategory.value);
});

const activeCard = computed<CultureCard | null>(() => {
  if (!activeCardId.value) return null;
  return CULTURE_CARDS.find((card) => card.id === activeCardId.value) ?? null;
});

const isActiveCardCompleted = computed(() => {
  const card = activeCard.value;
  if (!card) return false;
  return completedSet.value.has(card.id);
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

function countCompletedInCategory(category: CultureCategory): number {
  return CULTURE_CARDS.filter(
    (card) => card.category === category && completedSet.value.has(card.id)
  ).length;
}

function stopSpeech(): void {
  speaker.stop();
  isSpeaking.value = false;
  speakingFactIndex.value = null;
}

function clearCopyFeedback(): void {
  if (copyTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(copyTimer);
    copyTimer = null;
  }
  copyFeedback.value = '';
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
    `${card.title}。${card.subtitle}`,
    ...card.facts,
    `名句积累：${card.poemOrQuote}`
  ];
  const started = speaker.speakParagraphs(paragraphs, {
    rate: 0.94,
    onParagraphChange: (idx) => {
      if (idx >= 1 && idx <= card.facts.length) {
        speakingFactIndex.value = idx - 1;
      } else {
        speakingFactIndex.value = null;
      }
    },
    onEnd: () => {
      isSpeaking.value = false;
      speakingFactIndex.value = null;
    },
    onError: () => {
      isSpeaking.value = false;
      speakingFactIndex.value = null;
    }
  });
  isSpeaking.value = started;
}

function selectCategory(category: CultureCategory | 'all'): void {
  playTapSound();
  activeCategory.value = category;
}

function openCard(card: CultureCard): void {
  playTapSound();
  stopSpeech();
  clearCopyFeedback();
  activeCardId.value = card.id;
  quizAnswers.value = {};
  completedThisRound.value = false;
}

function backToGallery(): void {
  playTapSound();
  stopSpeech();
  clearCopyFeedback();
  activeCardId.value = null;
  quizAnswers.value = {};
  completedThisRound.value = false;
}

function retryActiveQuiz(): void {
  playTapSound();
  quizAnswers.value = {};
  completedThisRound.value = false;
}

function goAdjacentCard(offset: -1 | 1): void {
  const card = activeCard.value;
  if (!card) return;
  const list = filteredCards.value.length > 0 ? filteredCards.value : [...CULTURE_CARDS];
  const idx = list.findIndex((c) => c.id === card.id);
  const nextIdx = (idx + offset + list.length) % list.length;
  const target = list[nextIdx];
  if (target) {
    openCard(target);
  }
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

  const allDone = card.quizzes.every((q) => quizAnswers.value[q.id] !== undefined);
  if (allDone && !completedThisRound.value) {
    completedThisRound.value = true;
    const firstPass =
      !props.completedIds.includes(card.id) && !localUnlockedIds.value.has(card.id);
    if (firstPass) {
      const nextSet = new Set(localUnlockedIds.value);
      nextSet.add(card.id);
      localUnlockedIds.value = nextSet;
    }
    playCelebrationSound();
    emit('complete-card', {
      cardId: card.id,
      title: card.title,
      firstPass
    });
  }
}

async function copyPoemQuote(): Promise<void> {
  const card = activeCard.value;
  if (!card) return;
  playTapSound();
  clearCopyFeedback();
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(card.poemOrQuote);
      copyFeedback.value = '已复制，可贴进作文笔记啦！';
    } else {
      copyFeedback.value = '请长按上方名句手动复制哦～';
    }
  } catch {
    copyFeedback.value = '当前浏览器限制自动复制，可手动选中摘抄～';
  }
  if (typeof window !== 'undefined') {
    copyTimer = window.setTimeout(() => {
      copyFeedback.value = '';
      copyTimer = null;
    }, 2600);
  }
}

function handleBackClick(): void {
  playTapSound();
  stopSpeech();
  clearCopyFeedback();
  emit('close');
}

onMounted(() => {
  stopSpeech();
  clearCopyFeedback();
});

onBeforeUnmount(() => {
  stopSpeech();
  clearCopyFeedback();
  speaker.dispose();
});
</script>

<template>
  <section class="v13-cul-page" aria-label="中华文化与古诗地理图卡馆">
    <!-- 顶部主栏 -->
    <header class="v13-cul-header">
      <div class="v13-cul-header-left">
        <button
          type="button"
          class="v13-cul-btn v13-cul-btn--ghost v13-cul-back-btn"
          @click="handleBackClick"
        >
          ← 返回首页
        </button>
        <div class="v13-cul-header-copy">
          <h1 id="v13-cul-heading">🏮 中华文化与古诗地理 · 3 分钟图卡</h1>
          <p>
            <template v-if="activeChildName">{{ activeChildName }} 的人文书签馆 · </template>
            紧扣四年级古诗与人文通识 · 24 张图卡集印章赢星星
          </p>
        </div>
      </div>

      <div class="v13-cul-header-right">
        <div class="v13-cul-progress-box" aria-label="文化图卡探索进度">
          <div class="v13-cul-progress-label">
            <span>🏮 文化收集印章</span>
            <strong>{{ completedCount }} / {{ CULTURE_CARDS.length }}</strong>
          </div>
          <div class="v13-cul-progress-track" aria-hidden="true">
            <div
              class="v13-cul-progress-fill"
              :style="{ width: `${completedPercent}%` }"
            />
          </div>
        </div>
      </div>
    </header>

    <div class="v13-cul-body">
        <!-- A. 书签详情精读与问答视图 -->
        <article v-if="activeCard" class="v13-cul-detail">
          <div class="v13-cul-detail-nav">
            <button
              type="button"
              class="v13-cul-btn v13-cul-btn--ghost"
              @click="backToGallery"
            >
              ← 返回全部图卡
            </button>

            <div class="v13-cul-detail-nav-group">
              <button
                v-if="speechSupported"
                type="button"
                class="v13-cul-btn"
                :class="isSpeaking ? 'v13-cul-btn--mint' : 'v13-cul-btn--soft'"
                @click="toggleSpeakCard"
              >
                {{ isSpeaking ? '⏹ 停止朗读' : '🔊 朗读图卡' }}
              </button>
              <button
                type="button"
                class="v13-cul-btn v13-cul-btn--ghost"
                @click="goAdjacentCard(-1)"
              >
                ← 上一张
              </button>
              <button
                type="button"
                class="v13-cul-btn v13-cul-btn--ghost"
                @click="goAdjacentCard(1)"
              >
                下一张 →
              </button>
            </div>
          </div>

          <!-- 书签主题抬头 -->
          <section class="v13-cul-bookmark-banner">
            <div class="v13-cul-daily-visual" aria-hidden="true">
              {{ activeCard.badgeEmoji }}
            </div>

            <div class="v13-cul-bookmark-copy">
              <div class="v13-cul-daily-tags">
                <span
                  class="v13-cul-badge"
                  :class="`v13-cul-badge--${activeCard.accentTone}`"
                >
                  {{ activeCard.categoryLabel }}
                </span>
                <span class="v13-cul-badge v13-cul-badge--sky">
                  📖 {{ activeCard.gradeLink }}
                </span>
              </div>
              <h3>{{ activeCard.title }}</h3>
              <p>{{ activeCard.subtitle }}</p>
            </div>

            <div
              class="v13-cul-stamp-seal"
              :class="{ 'is-unlit': !isActiveCardCompleted }"
              :aria-label="isActiveCardCompleted ? '本卡收集印章已点亮' : '完成2题问答点亮印章'"
            >
              <span>{{ isActiveCardCompleted ? '🏮' : '📜' }}</span>
              <span>{{ isActiveCardCompleted ? '已盖章' : '待集章' }}</span>
            </div>
          </section>

          <div class="v13-cul-detail-grid">
            <!-- 左栏：3 条趣味知识点 + 名句作文素材 -->
            <div class="v13-cul-col">
              <section class="v13-cul-facts-panel" aria-label="3 分钟知识点">
                <h4 class="v13-cul-panel-title">📚 3 分钟人文探索 · 3 个有趣真相</h4>
                <ol class="v13-cul-fact-list">
                  <li
                    v-for="(fact, idx) in activeCard.facts"
                    :key="`${activeCard.id}-fact-${idx}`"
                    class="v13-cul-fact-item"
                    :class="{ 'is-speaking': speakingFactIndex === idx }"
                  >
                    <span class="v13-cul-fact-num" aria-hidden="true">{{ idx + 1 }}</span>
                    <span>{{ fact }}</span>
                  </li>
                </ol>
              </section>

              <section class="v13-cul-quote-card" aria-label="名句与作文素材">
                <div class="v13-cul-quote-head">
                  <strong>✍️ 名句积累 · 作文直接能用</strong>
                  <button
                    type="button"
                    class="v13-cul-btn v13-cul-btn--ghost"
                    @click="copyPoemQuote"
                  >
                    📋 复制名句
                  </button>
                </div>
                <p class="v13-cul-quote-text">{{ activeCard.poemOrQuote }}</p>
                <span
                  v-if="copyFeedback"
                  class="v13-cul-badge v13-cul-badge--mint"
                  role="status"
                  aria-live="polite"
                >
                  {{ copyFeedback }}
                </span>
              </section>
            </div>

            <!-- 右栏：2 道互动问答与集章点亮 -->
            <div class="v13-cul-col">
              <div class="v13-cul-quiz-header">
                <h4 class="v13-cul-panel-title">🎯 趣味互动问答（答完 2 题点亮印章）</h4>
                <span class="v13-cul-badge v13-cul-badge--apricot">
                  进度 {{ activeQuizAnsweredCount }} / {{ activeCard.quizzes.length }}
                </span>
              </div>

              <section
                v-for="(quiz, qIdx) in activeCard.quizzes"
                :key="quiz.id"
                class="v13-cul-quiz-card"
              >
                <h4>第 {{ qIdx + 1 }} 题：{{ quiz.prompt }}</h4>
                <div class="v13-cul-option-list">
                  <button
                    v-for="(opt, optIdx) in quiz.options"
                    :key="`${quiz.id}-opt-${optIdx}`"
                    type="button"
                    class="v13-cul-option-btn"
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
                <p v-if="quizAnswers[quiz.id] !== undefined" class="v13-cul-quiz-tip">
                  {{
                    quizAnswers[quiz.id] === quiz.answerIndex
                      ? `🌟 答对啦！${quiz.explanation}`
                      : `💡 涨知识啦！${quiz.explanation}`
                  }}
                </p>
              </section>

              <section v-if="isActiveCardCompleted" class="v13-cul-complete-banner">
                <div>
                  <strong>🏮 文化收集印章已点亮！</strong>
                  <p>
                    {{
                      activeQuizAnsweredCount === activeCard.quizzes.length
                        ? `本卡 2 题答对 ${activeQuizCorrectCount} 题，人文底蕴与作文素材双丰收！`
                        : '你已经点亮过这张文化图卡的印章啦，随时可以重温名句或再测一次～'
                    }}
                  </p>
                </div>
                <div class="v13-cul-complete-actions">
                  <button
                    v-if="activeQuizAnsweredCount === activeCard.quizzes.length"
                    type="button"
                    class="v13-cul-btn v13-cul-btn--ghost"
                    @click="retryActiveQuiz"
                  >
                    🔄 再测一次
                  </button>
                  <button
                    type="button"
                    class="v13-cul-btn v13-cul-btn--primary"
                    @click="goAdjacentCard(1)"
                  >
                    探索下一张图卡 →
                  </button>
                </div>
              </section>
            </div>
          </div>
        </article>

        <!-- B. 图卡馆总览视图 -->
        <template v-else>
          <!-- 今日 3 分钟推荐图卡 -->
          <section class="v13-cul-daily-hero" aria-label="今日推荐文化图卡">
            <div class="v13-cul-daily-copy">
              <div class="v13-cul-daily-tags">
                <span class="v13-cul-badge v13-cul-badge--mint">✨ 今日 3 分钟文化书签</span>
                <span class="v13-cul-badge v13-cul-badge--sky">{{ dailyCard.gradeLink }}</span>
                <span
                  v-if="completedSet.has(dailyCard.id)"
                  class="v13-cul-badge v13-cul-badge--seal"
                >
                  🏮 已盖章
                </span>
              </div>
              <h3>{{ dailyCard.title }}</h3>
              <p>{{ dailyCard.subtitle }} · {{ dailyCard.poemOrQuote }}</p>
              <div>
                <button
                  type="button"
                  class="v13-cul-btn v13-cul-btn--primary"
                  @click="openCard(dailyCard)"
                >
                  📖 翻开这张书签精读
                </button>
              </div>
            </div>
            <div class="v13-cul-daily-visual" aria-hidden="true">
              {{ dailyCard.badgeEmoji }}
            </div>
          </section>

          <!-- 4 大主题筛选 -->
          <nav class="v13-cul-tabs" aria-label="按中华文化主题筛选">
            <button
              type="button"
              class="v13-cul-tab-pill"
              :class="{ 'is-active': activeCategory === 'all' }"
              @click="selectCategory('all')"
            >
              🌈 全部图卡（{{ completedCount }}/{{ CULTURE_CARDS.length }}）
            </button>
            <button
              v-for="cat in CULTURE_CATEGORIES"
              :key="cat.category"
              type="button"
              class="v13-cul-tab-pill"
              :class="{ 'is-active': activeCategory === cat.category }"
              @click="selectCategory(cat.category)"
            >
              <span>{{ cat.emoji }}</span>
              <span>{{ cat.shortLabel }}</span>
              <span>({{ countCompletedInCategory(cat.category) }}/6)</span>
            </button>
          </nav>

          <!-- 图卡卡片网格 -->
          <div class="v13-cul-grid">
            <button
              v-for="card in filteredCards"
              :key="card.id"
              type="button"
              class="v13-cul-card"
              :class="`v13-cul-card--${card.accentTone}`"
              @click="openCard(card)"
            >
              <div class="v13-cul-card-top">
                <span class="v13-cul-card-emoji" aria-hidden="true">
                  {{ card.badgeEmoji }}
                </span>
                <span
                  v-if="completedSet.has(card.id)"
                  class="v13-cul-badge v13-cul-badge--seal"
                >
                  🏮 已盖章
                </span>
                <span
                  v-else
                  class="v13-cul-badge"
                  :class="`v13-cul-badge--${card.accentTone}`"
                >
                  {{ card.categoryLabel }}
                </span>
              </div>

              <h4>{{ card.title }}</h4>
              <p class="v13-cul-card-sub">{{ card.subtitle }}</p>

              <div class="v13-cul-card-foot">
                <span class="v13-cul-card-link-tag">{{ card.gradeLink }}</span>
                <span>精读 →</span>
              </div>
            </button>
          </div>
        </template>
    </div>
  </section>
</template>
