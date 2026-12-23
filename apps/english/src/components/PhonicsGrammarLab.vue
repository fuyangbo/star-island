<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  BookmarkPlus,
  Check,
  ChevronDown,
  ChevronUp,
  Headphones,
  RotateCcw,
  Sparkles,
  Volume2
} from 'lucide-vue-next';
import { triggerStarMoment } from '../../../../packages/shared/src/starMoment.ts';
import { markCrossAppTaskDone } from '../../../../packages/shared/src/crossAppCheckin.ts';
import {
  grammarTopics,
  phonicsGroups,
  type GrammarQuestion,
  type PhonicsExampleWord
} from '../phonicsGrammarData';
import {
  getWordFormQuestionsByCategory,
  markWordFormRoundCompleted,
  pickGrade4QuickDeck,
  readWordFormsProgress,
  recordWordFormAnswer,
  wordFormCategories,
  wordFormQuestions,
  type WordFormCategory,
  type WordFormQuestion,
  type WordFormsProgress
} from '../englishWordForms';
import { localDate } from '../domain';
import { hasVocabItem, type EnglishVocabItem } from '../vocabBox';
import EnglishSpellDialogueLab from './EnglishSpellDialogueLab.vue';
import EnglishSentenceOrderLab from './EnglishSentenceOrderLab.vue';
import EnglishSpeakingSprintLab from './EnglishSpeakingSprintLab.vue';
import EnglishVocabChallengeLab from './EnglishVocabChallengeLab.vue';
import EnglishRoleplayTheaterLab from './EnglishRoleplayTheaterLab.vue';

export type LabMode = 'phonics' | 'grammar' | 'reading' | 'writing';
export type PhonicsSubMode =
  | 'groups'
  | 'spell'
  | 'speaking-sprint'
  | 'vocab-challenge'
  | 'roleplay-theater';
export type GrammarSubMode = 'context' | 'word-forms' | 'dialogue' | 'sentence-order';

const EnglishReadingQuizLab = defineAsyncComponent(
  () => import('./EnglishReadingQuizLab.vue')
);
const EnglishWritingStudio = defineAsyncComponent(
  () => import('./EnglishWritingStudio.vue')
);

const props = defineProps<{
  vocabItems?: EnglishVocabItem[];
  initialMode?: LabMode;
  initialPhonicsSubMode?: PhonicsSubMode;
  initialGrammarSubMode?: GrammarSubMode;
  childId?: string;
  childName?: string;
}>();

const emit = defineEmits<{
  back: [];
  'open-listening-mock': [];
  'toggle-vocab': [payload: { en: string; zh: string; source?: string }];
}>();

const mode = ref<LabMode>(props.initialMode ?? 'phonics');
const phonicsSubMode = ref<PhonicsSubMode>(props.initialPhonicsSubMode ?? 'groups');
const grammarSubMode = ref<GrammarSubMode>(props.initialGrammarSubMode ?? 'context');

watch(
  () => props.initialMode,
  (next) => {
    if (next) mode.value = next;
  }
);

watch(
  () => props.initialPhonicsSubMode,
  (next) => {
    if (next) phonicsSubMode.value = next;
  }
);

watch(
  () => props.initialGrammarSubMode,
  (next) => {
    if (next) grammarSubMode.value = next;
  }
);

// ==================== 语音朗读（Web Speech en-US） ====================
const speechSupported = computed(
  () =>
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
);
const speakingText = ref('');
const speechNotice = ref('');
let speechSeq = 0;

function stopSpeech() {
  speechSeq += 1;
  speakingText.value = '';
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // 忽略部分浏览器清理异常
    }
  }
}

function speakEnglish(text: string, rate = 0.84) {
  speechNotice.value = '';
  const clean = text.trim();
  if (!clean) return;
  if (speakingText.value === clean) {
    stopSpeech();
    return;
  }
  stopSpeech();
  if (!speechSupported.value) {
    speechNotice.value = '当前浏览器暂不支持英语语音朗读，可直接对照音标与拆音练习。';
    return;
  }
  const seq = speechSeq;
  try {
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = 'en-US';
    utterance.rate = rate;
    speakingText.value = clean;
    utterance.onend = () => {
      if (seq === speechSeq) speakingText.value = '';
    };
    utterance.onerror = () => {
      if (seq === speechSeq) {
        speakingText.value = '';
        speechNotice.value = '语音朗读暂未就绪，请稍后再试一次。';
      }
    };
    window.speechSynthesis.speak(utterance);
  } catch {
    if (seq === speechSeq) {
      speakingText.value = '';
      speechNotice.value = '语音朗读暂未就绪，请稍后再试一次。';
    }
  }
}

function handleVisibilityChange() {
  if (typeof document !== 'undefined' && document.hidden) {
    stopSpeech();
  }
}

onMounted(() => {
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', stopSpeech);
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }
});

onBeforeUnmount(() => {
  stopSpeech();
  if (typeof window !== 'undefined') {
    window.removeEventListener('pagehide', stopSpeech);
  }
  if (typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', handleVisibilityChange);
  }
});

// ==================== 自然拼读 Phonics 状态 ====================
const activePhonicsId = ref(phonicsGroups[0]!.id);
const phonicsAnswers = ref<Record<string, number>>({});

const activePhonicsGroup = computed(
  () => phonicsGroups.find((g) => g.id === activePhonicsId.value) ?? phonicsGroups[0]!
);

function selectPhonicsGroup(id: string) {
  if (activePhonicsId.value === id) return;
  stopSpeech();
  speechNotice.value = '';
  activePhonicsId.value = id;
}

function isHighlightedPart(
  item: PhonicsExampleWord,
  part: string,
  partIndex: number
): boolean {
  const lowerPart = part.toLowerCase();
  const lowerHighlight = item.highlight.toLowerCase();
  if (lowerHighlight.includes('-')) {
    const [vowel, magic] = lowerHighlight.split('-');
    if (lowerPart === vowel) return true;
    if (magic && lowerPart === magic && partIndex === item.split.length - 1) return true;
    return false;
  }
  return lowerPart === lowerHighlight;
}

function isInVocab(word: string): boolean {
  return hasVocabItem(props.vocabItems ?? [], word);
}

function answerPhonicsQuiz(quizId: string, optionIndex: number, answerIndex: number) {
  if (phonicsAnswers.value[quizId] !== undefined) return;
  phonicsAnswers.value = {
    ...phonicsAnswers.value,
    [quizId]: optionIndex
  };
  if (optionIndex === answerIndex) {
    triggerStarMoment({ tier: 'tap', message: '自然拼读答对啦！' });
    markCrossAppTaskDone(props.childId, 'english-lab');
  }
}

function resetPhonicsGroupQuiz(groupId: string) {
  const group = phonicsGroups.find((g) => g.id === groupId);
  if (!group) return;
  const next = { ...phonicsAnswers.value };
  for (const q of group.miniQuiz) {
    delete next[q.id];
  }
  phonicsAnswers.value = next;
}

function phonicsGroupScore(groupId: string): { answered: number; correct: number; total: number } {
  const group = phonicsGroups.find((g) => g.id === groupId);
  if (!group) return { answered: 0, correct: 0, total: 0 };
  let answered = 0;
  let correct = 0;
  for (const q of group.miniQuiz) {
    const picked = phonicsAnswers.value[q.id];
    if (picked !== undefined) {
      answered += 1;
      if (picked === q.answerIndex) correct += 1;
    }
  }
  return { answered, correct, total: group.miniQuiz.length };
}

const totalPhonicsSolved = computed(() =>
  phonicsGroups.reduce((sum, g) => sum + phonicsGroupScore(g.id).correct, 0)
);
const totalPhonicsQuestions = computed(() =>
  phonicsGroups.reduce((sum, g) => sum + g.miniQuiz.length, 0)
);

// ==================== 语法情景微练状态 ====================
const activeTopicId = ref(grammarTopics[0]!.id);
const grammarAnswers = ref<Record<string, number>>({});
const activeQuestionIndex = ref(0);
const retryWrongIds = ref<string[] | null>(null);
const showTopicSummary = ref(false);
const streak = ref(0);
const bestStreak = ref(0);

const activeTopic = computed(
  () => grammarTopics.find((t) => t.id === activeTopicId.value) ?? grammarTopics[0]!
);

const activeQuestionList = computed<GrammarQuestion[]>(() => {
  const all = activeTopic.value.questions;
  if (!retryWrongIds.value) return all;
  const retrySet = new Set(retryWrongIds.value);
  const subset = all.filter((q) => retrySet.has(q.id));
  return subset.length ? subset : all;
});

const currentQuestion = computed<GrammarQuestion | undefined>(
  () => activeQuestionList.value[activeQuestionIndex.value] ?? activeQuestionList.value[0]
);

const currentPicked = computed<number | undefined>(() =>
  currentQuestion.value ? grammarAnswers.value[currentQuestion.value.id] : undefined
);

function topicStats(topicId: string): {
  answered: number;
  correct: number;
  wrongIds: string[];
  total: number;
  accuracy: number | null;
} {
  const topic = grammarTopics.find((t) => t.id === topicId);
  if (!topic) {
    return { answered: 0, correct: 0, wrongIds: [], total: 0, accuracy: null };
  }
  let answered = 0;
  let correct = 0;
  const wrongIds: string[] = [];
  for (const q of topic.questions) {
    const picked = grammarAnswers.value[q.id];
    if (picked !== undefined) {
      answered += 1;
      if (picked === q.answerIndex) correct += 1;
      else wrongIds.push(q.id);
    }
  }
  return {
    answered,
    correct,
    wrongIds,
    total: topic.questions.length,
    accuracy: answered > 0 ? Math.round((correct / answered) * 100) : null
  };
}

const activeTopicStats = computed(() => topicStats(activeTopic.value.id));

const allActiveListAnswered = computed(
  () =>
    activeQuestionList.value.length > 0 &&
    activeQuestionList.value.every((q) => grammarAnswers.value[q.id] !== undefined)
);

function selectGrammarTopic(topicId: string) {
  if (activeTopicId.value === topicId) return;
  stopSpeech();
  speechNotice.value = '';
  activeTopicId.value = topicId;
  retryWrongIds.value = null;
  showTopicSummary.value = false;
  const topic = grammarTopics.find((t) => t.id === topicId);
  const firstUnanswered = topic?.questions.findIndex((q) => grammarAnswers.value[q.id] === undefined) ?? 0;
  activeQuestionIndex.value = firstUnanswered >= 0 ? firstUnanswered : 0;
}

function pickGrammarOption(question: GrammarQuestion, optionIndex: number) {
  if (grammarAnswers.value[question.id] !== undefined) return;
  grammarAnswers.value = {
    ...grammarAnswers.value,
    [question.id]: optionIndex
  };
  if (optionIndex === question.answerIndex) {
    streak.value += 1;
    if (streak.value > bestStreak.value) bestStreak.value = streak.value;
    triggerStarMoment({
      tier: 'tap',
      message: streak.value >= 3 ? `连对 ${streak.value} 题啦！` : '语法答对啦！'
    });
  } else {
    streak.value = 0;
  }
}

function goNextGrammarQuestion() {
  if (activeQuestionIndex.value < activeQuestionList.value.length - 1) {
    activeQuestionIndex.value += 1;
  } else {
    showTopicSummary.value = true;
    markCrossAppTaskDone(props.childId, 'english-lab');
  }
}

function startRetryWrong() {
  const wrong = activeTopicStats.value.wrongIds;
  if (!wrong.length) return;
  const next = { ...grammarAnswers.value };
  for (const id of wrong) {
    delete next[id];
  }
  grammarAnswers.value = next;
  retryWrongIds.value = [...wrong];
  activeQuestionIndex.value = 0;
  showTopicSummary.value = false;
}

function resetActiveTopic() {
  const next = { ...grammarAnswers.value };
  for (const q of activeTopic.value.questions) {
    delete next[q.id];
  }
  grammarAnswers.value = next;
  retryWrongIds.value = null;
  activeQuestionIndex.value = 0;
  showTopicSummary.value = false;
}

function switchLabMode(nextMode: LabMode) {
  if (mode.value === nextMode) return;
  stopSpeech();
  speechNotice.value = '';
  mode.value = nextMode;
}

const totalGrammarCorrect = computed(() =>
  grammarTopics.reduce((sum, t) => sum + topicStats(t.id).correct, 0)
);
const totalGrammarQuestions = computed(() =>
  grammarTopics.reduce((sum, t) => sum + t.questions.length, 0)
);

// ==================== 四年级核心词形变化 60 题快练状态 ====================
type WordFormDeckFilter = 'quick10' | WordFormCategory;

const wfProgress = ref<WordFormsProgress>(readWordFormsProgress(props.childId));
const wfDeckFilter = ref<WordFormDeckFilter>('quick10');
const wfQuickDeck = ref<WordFormQuestion[]>(pickGrade4QuickDeck(10));
const wfAnswers = ref<Record<string, number>>({});
const wfCurrentIndex = ref(0);
const wfRetryWrongIds = ref<string[] | null>(null);
const wfShowSummary = ref(false);
const wfFormulaOpen = ref(false);
const wfRoundCompletedFlag = ref(false);

watch(
  () => props.childId,
  (nextId) => {
    stopSpeech();
    speechNotice.value = '';
    wfProgress.value = readWordFormsProgress(nextId);
    wfAnswers.value = {};
    wfRetryWrongIds.value = null;
    wfCurrentIndex.value = 0;
    wfShowSummary.value = false;
    wfRoundCompletedFlag.value = false;
  }
);

const wfBaseList = computed<WordFormQuestion[]>(() => {
  if (wfDeckFilter.value === 'quick10') return wfQuickDeck.value;
  return getWordFormQuestionsByCategory(wfDeckFilter.value);
});

const wfActiveList = computed<WordFormQuestion[]>(() => {
  if (!wfRetryWrongIds.value) return wfBaseList.value;
  const set = new Set(wfRetryWrongIds.value);
  const subset = wfBaseList.value.filter((q) => set.has(q.id));
  return subset.length ? subset : wfBaseList.value;
});

const wfCurrentQuestion = computed<WordFormQuestion | undefined>(
  () => wfActiveList.value[wfCurrentIndex.value] ?? wfActiveList.value[0]
);

const wfCurrentPicked = computed<number | undefined>(() =>
  wfCurrentQuestion.value ? wfAnswers.value[wfCurrentQuestion.value.id] : undefined
);

const wfCurrentCategoryMeta = computed(() => {
  const cat = wfCurrentQuestion.value?.category;
  return wordFormCategories.find((c) => c.id === cat) ?? wordFormCategories[0]!;
});

const wfDeckStats = computed(() => {
  let answered = 0;
  let correct = 0;
  const wrongIds: string[] = [];
  for (const q of wfBaseList.value) {
    const picked = wfAnswers.value[q.id];
    if (picked !== undefined) {
      answered += 1;
      if (picked === q.answerIndex) correct += 1;
      else wrongIds.push(q.id);
    }
  }
  const total = wfBaseList.value.length;
  return {
    answered,
    correct,
    wrongIds,
    total,
    accuracy: answered > 0 ? Math.round((correct / answered) * 100) : null
  };
});

const wfAllActiveAnswered = computed(
  () =>
    wfActiveList.value.length > 0 &&
    wfActiveList.value.every((q) => wfAnswers.value[q.id] !== undefined)
);

const wfMasteredCount = computed(() => wfProgress.value.correctIds.length);
const wfTotalCount = wordFormQuestions.length;

function wfCategoryCorrectCount(cat: WordFormCategory): number {
  const mastered = new Set(wfProgress.value.correctIds);
  return getWordFormQuestionsByCategory(cat).filter((q) => mastered.has(q.id)).length;
}

function switchPhonicsSubMode(sub: PhonicsSubMode) {
  if (phonicsSubMode.value === sub) return;
  stopSpeech();
  speechNotice.value = '';
  phonicsSubMode.value = sub;
}

function switchGrammarSubMode(sub: GrammarSubMode) {
  if (grammarSubMode.value === sub) return;
  stopSpeech();
  speechNotice.value = '';
  grammarSubMode.value = sub;
}

function selectWordFormDeck(filter: WordFormDeckFilter, forceRedraw = false) {
  stopSpeech();
  speechNotice.value = '';
  if (filter === 'quick10' && (forceRedraw || wfDeckFilter.value !== 'quick10')) {
    wfQuickDeck.value = pickGrade4QuickDeck(10);
  }
  wfDeckFilter.value = filter;
  wfAnswers.value = {};
  wfRetryWrongIds.value = null;
  wfCurrentIndex.value = 0;
  wfShowSummary.value = false;
  wfRoundCompletedFlag.value = false;
}

function pickWordFormOption(question: WordFormQuestion, optionIndex: number) {
  if (wfAnswers.value[question.id] !== undefined) return;
  wfAnswers.value = {
    ...wfAnswers.value,
    [question.id]: optionIndex
  };
  const isRight = optionIndex === question.answerIndex;
  wfProgress.value = recordWordFormAnswer(props.childId, question.id, isRight, localDate());
  if (isRight) {
    triggerStarMoment({ tier: 'tap', message: '词形变化答对啦！' });
  }
  const justFinishedRound =
    !wfRoundCompletedFlag.value &&
    wfActiveList.value.every((q) => wfAnswers.value[q.id] !== undefined);
  if (justFinishedRound) {
    wfRoundCompletedFlag.value = true;
    wfProgress.value = markWordFormRoundCompleted(props.childId, localDate());
    markCrossAppTaskDone(props.childId, 'english-lab');
  }
}

function goNextWordFormQuestion() {
  if (wfCurrentIndex.value < wfActiveList.value.length - 1) {
    wfCurrentIndex.value += 1;
  } else {
    wfShowSummary.value = true;
    markCrossAppTaskDone(props.childId, 'english-lab');
  }
}

function startWordFormRetryWrong() {
  const wrong = wfDeckStats.value.wrongIds;
  if (!wrong.length) return;
  const next = { ...wfAnswers.value };
  for (const id of wrong) delete next[id];
  wfAnswers.value = next;
  wfRetryWrongIds.value = [...wrong];
  wfCurrentIndex.value = 0;
  wfShowSummary.value = false;
}

function resetCurrentWordFormDeck() {
  wfAnswers.value = {};
  wfRetryWrongIds.value = null;
  wfCurrentIndex.value = 0;
  wfShowSummary.value = false;
  wfRoundCompletedFlag.value = false;
}

function buildResolvedWordFormSentence(q: WordFormQuestion): string {
  const answer = q.options[q.answerIndex] ?? '';
  return q.prompt.replace(/___\s*\([^)]*\)/, answer);
}
</script>

<template>
  <section class="lab-page" aria-labelledby="lab-title">
    <button type="button" class="star-back-btn" @click="emit('back')">
      <span aria-hidden="true">‹</span>
      <span>返回首页</span>
    </button>

    <div class="page-heading lab-heading">
      <span class="game-eyebrow">四五年级专项实验室 · 见词能读 · 句型稳固 · 考场阅读 · 情景写话</span>
      <h1 id="lab-title">自然拼读 · 语法 · 阅读 &amp; 写话工坊</h1>
      <p>
        12 组高频字母组合拆音跟读 + 4A/4B 词汇选不同类与选词 48 题 + 6 大核心语法 30 题情景微练 + 12 篇考场阅读理解 + 8 大高频英语看图情景写话，边练边收进生词宝盒。
      </p>
    </div>

    <div class="lab-mode-bar" role="tablist" aria-label="实验室模式切换">
      <button
        type="button"
        role="tab"
        class="lab-mode-tab"
        :class="{ active: mode === 'phonics' }"
        :aria-selected="mode === 'phonics'"
        @click="switchLabMode('phonics')"
      >
        <span aria-hidden="true">🔤</span>
        <span>自然拼读 Phonics</span>
        <small>{{ totalPhonicsSolved }}/{{ totalPhonicsQuestions }}</small>
      </button>
      <button
        type="button"
        role="tab"
        class="lab-mode-tab"
        :class="{ active: mode === 'grammar' }"
        :aria-selected="mode === 'grammar'"
        @click="switchLabMode('grammar')"
      >
        <span aria-hidden="true">🧩</span>
        <span>语法情景微练</span>
        <small>{{ grammarSubMode === 'word-forms' ? `${wfMasteredCount}/${wfTotalCount}` : `${totalGrammarCorrect}/${totalGrammarQuestions}` }}</small>
      </button>
      <button
        type="button"
        role="tab"
        class="lab-mode-tab"
        :class="{ active: mode === 'reading' }"
        :aria-selected="mode === 'reading'"
        @click="switchLabMode('reading')"
      >
        <span aria-hidden="true">📖</span>
        <span>考场阅读</span>
        <small>12 篇</small>
      </button>
      <button
        type="button"
        role="tab"
        class="lab-mode-tab"
        :class="{ active: mode === 'writing' }"
        :aria-selected="mode === 'writing'"
        @click="switchLabMode('writing')"
      >
        <span aria-hidden="true">✍️</span>
        <span>写话工坊</span>
        <small>8 题</small>
      </button>
    </div>

    <section class="panel lab-listening-mock-banner" aria-label="跨单元综合听力模拟小测入口">
      <div class="lab-listening-mock-copy">
        <span class="lab-pill">四年级期中期末冲刺 · 复用 64 课真实原声</span>
        <strong>🎧 跨单元综合听力模拟小测（默认 4A/4B · 每套 10 题）</strong>
        <p>含听音选词、听句选意、听挑战句判正误三大考场题型，支持考场连播 2 遍与错题一键入宝盒。</p>
      </div>
      <button type="button" class="button lab-listening-mock-btn" @click="emit('open-listening-mock')">
        <Headphones :size="17" aria-hidden="true" />
        <span>开始综合听力模考 →</span>
      </button>
    </section>

    <p v-if="speechNotice" class="lab-speech-notice" role="status">{{ speechNotice }}</p>

    <!-- ==================== 自然拼读 Phonics 视图 ==================== -->
    <template v-if="mode === 'phonics'">
      <div class="grammar-submode-bar" role="group" aria-label="自然拼读子模式切换">
        <button
          type="button"
          class="grammar-submode-btn"
          :class="{ active: phonicsSubMode === 'groups' }"
          :aria-pressed="phonicsSubMode === 'groups'"
          @click="switchPhonicsSubMode('groups')"
        >
          <span>🔤 自然拼读音组</span>
          <small>{{ totalPhonicsSolved }}/{{ totalPhonicsQuestions }}</small>
        </button>
        <button
          type="button"
          class="grammar-submode-btn"
          :class="{ active: phonicsSubMode === 'spell' }"
          :aria-pressed="phonicsSubMode === 'spell'"
          @click="switchPhonicsSubMode('spell')"
        >
          <span>🎯 Let's spell 语音辨音（4A+4B）</span>
          <small>36 题</small>
        </button>
        <button
          type="button"
          class="grammar-submode-btn"
          :class="{ active: phonicsSubMode === 'speaking-sprint' }"
          :aria-pressed="phonicsSubMode === 'speaking-sprint'"
          @click="switchPhonicsSubMode('speaking-sprint')"
        >
          <span>🎙️ 48 句跟读 &amp; 易混问句（4A+4B）</span>
          <small>48句+24题</small>
        </button>
        <button
          type="button"
          class="grammar-submode-btn"
          :class="{ active: phonicsSubMode === 'vocab-challenge' }"
          :aria-pressed="phonicsSubMode === 'vocab-challenge'"
          @click="switchPhonicsSubMode('vocab-challenge')"
        >
          <span>🧠 词汇选不同类 &amp; 选词（4A+4B）</span>
          <small>48 题</small>
        </button>
        <button
          type="button"
          class="grammar-submode-btn"
          :class="{ active: phonicsSubMode === 'roleplay-theater' }"
          :aria-pressed="phonicsSubMode === 'roleplay-theater'"
          @click="switchPhonicsSubMode('roleplay-theater')"
        >
          <span>🎭 分角色配音剧场（4A+4B）</span>
          <small>12 幕</small>
        </button>
      </div>

      <template v-if="phonicsSubMode === 'groups'">
      <section class="phonics-grid" aria-label="12 组自然拼读核心字母组合">
        <button
          v-for="group in phonicsGroups"
          :key="group.id"
          type="button"
          class="phonics-card"
          :class="{
            active: activePhonicsGroup.id === group.id,
            completed: phonicsGroupScore(group.id).correct === group.miniQuiz.length
          }"
          :aria-pressed="activePhonicsGroup.id === group.id"
          @click="selectPhonicsGroup(group.id)"
        >
          <span class="phonics-card-top">
            <strong class="phonics-pattern">{{ group.pattern }}</strong>
            <span
              v-if="phonicsGroupScore(group.id).correct === group.miniQuiz.length"
              class="phonics-done-badge"
            >
              ✓ 达标
            </span>
            <span
              v-else-if="phonicsGroupScore(group.id).answered > 0"
              class="phonics-progress-badge"
            >
              {{ phonicsGroupScore(group.id).correct }}/{{ group.miniQuiz.length }}
            </span>
          </span>
          <span class="phonics-card-phonetic">{{ group.phonetic }}</span>
        </button>
      </section>

      <section class="panel phonics-detail" aria-live="polite">
        <div class="phonics-detail-head">
          <div>
            <span class="lab-pill">当前拼读组合</span>
            <h2>{{ activePhonicsGroup.pattern }}</h2>
            <p class="phonics-phonetic-line">{{ activePhonicsGroup.phonetic }}</p>
          </div>
          <div class="phonics-rule-box">
            <strong>拼读小规律</strong>
            <p>{{ activePhonicsGroup.rule }}</p>
          </div>
        </div>

        <h3 class="lab-section-title">例词拆音跟读（点击听读音，一键收入生词宝盒）</h3>
        <div class="phonics-word-grid">
          <article
            v-for="item in activePhonicsGroup.exampleWords"
            :key="item.word"
            class="phonics-word-card"
          >
            <div class="phonics-split-row" :aria-label="item.word + ' 拼读拆解'">
              <span
                v-for="(part, partIdx) in item.split"
                :key="`${item.word}-${partIdx}`"
                class="phonics-syllable"
                :class="{ 'is-highlight': isHighlightedPart(item, part, partIdx) }"
              >
                {{ part }}
              </span>
            </div>
            <div class="phonics-word-meta">
              <strong>{{ item.word }}</strong>
              <span>{{ item.zh }}</span>
            </div>
            <div class="phonics-word-actions">
              <button
                type="button"
                class="button secondary phonics-action-btn"
                :class="{ 'is-speaking': speakingText === item.word }"
                :aria-label="'朗读单词 ' + item.word"
                @click="speakEnglish(item.word, 0.8)"
              >
                <Volume2 :size="16" aria-hidden="true" />
                <span>{{ speakingText === item.word ? '朗读中…' : '听读音' }}</span>
              </button>
              <button
                type="button"
                class="book-quick-btn phonics-vocab-btn"
                :class="{ done: isInVocab(item.word) }"
                :aria-pressed="isInVocab(item.word)"
                @click="
                  emit('toggle-vocab', {
                    en: item.word,
                    zh: item.zh,
                    source: `Phonics · ${activePhonicsGroup.pattern}`
                  })
                "
              >
                <Check v-if="isInVocab(item.word)" :size="15" aria-hidden="true" />
                <BookmarkPlus v-else :size="15" aria-hidden="true" />
                <span>{{ isInVocab(item.word) ? '已收宝盒' : '+ 宝盒' }}</span>
              </button>
            </div>
          </article>
        </div>

        <div class="phonics-quiz-section">
          <div class="lab-section-head">
            <h3 class="lab-section-title">
              即时拼读小测（{{ phonicsGroupScore(activePhonicsGroup.id).correct }}/{{ activePhonicsGroup.miniQuiz.length }} 正确）
            </h3>
            <button
              v-if="phonicsGroupScore(activePhonicsGroup.id).answered > 0"
              type="button"
              class="text-button"
              @click="resetPhonicsGroupQuiz(activePhonicsGroup.id)"
            >
              <RotateCcw :size="15" aria-hidden="true" />
              <span>重做本组小测</span>
            </button>
          </div>

          <div class="phonics-quiz-list">
            <article
              v-for="(quiz, qIdx) in activePhonicsGroup.miniQuiz"
              :key="quiz.id"
              class="phonics-quiz-card"
            >
              <p class="quiz-prompt">
                <strong>Q{{ qIdx + 1 }}.</strong> {{ quiz.prompt }}
              </p>
              <div class="lab-options-grid" role="group" :aria-label="'第 ' + (qIdx + 1) + ' 题选项'">
                <button
                  v-for="(option, optIdx) in quiz.options"
                  :key="option"
                  type="button"
                  class="lab-option-btn"
                  :class="{
                    'is-correct':
                      phonicsAnswers[quiz.id] !== undefined && optIdx === quiz.answerIndex,
                    'is-wrong':
                      phonicsAnswers[quiz.id] === optIdx && optIdx !== quiz.answerIndex
                  }"
                  :disabled="phonicsAnswers[quiz.id] !== undefined"
                  @click="answerPhonicsQuiz(quiz.id, optIdx, quiz.answerIndex)"
                >
                  <span class="option-letter">{{ String.fromCharCode(65 + optIdx) }}</span>
                  <span>{{ option }}</span>
                </button>
              </div>
              <div
                v-if="phonicsAnswers[quiz.id] !== undefined"
                class="lab-feedback"
                :class="phonicsAnswers[quiz.id] === quiz.answerIndex ? 'is-good' : 'is-warn'"
                role="status"
              >
                <strong>
                  {{
                    phonicsAnswers[quiz.id] === quiz.answerIndex
                      ? '✅ 答对啦！拼读规律拿捏得很准'
                      : `💡 正确答案是 ${String.fromCharCode(65 + quiz.answerIndex)}. ${quiz.options[quiz.answerIndex]}`
                  }}
                </strong>
                <p>{{ quiz.explanation }}</p>
              </div>
            </article>
          </div>
        </div>
      </section>
      </template>

      <EnglishSpellDialogueLab
        v-else-if="phonicsSubMode === 'spell'"
        :child-id="childId"
        initial-section="spell"
      />
      <EnglishSpeakingSprintLab
        v-else-if="phonicsSubMode === 'speaking-sprint'"
        :child-id="childId"
        :vocab-items="vocabItems"
        @toggle-vocab="emit('toggle-vocab', $event)"
      />
      <EnglishVocabChallengeLab
        v-else-if="phonicsSubMode === 'vocab-challenge'"
        :child-id="childId"
        :vocab-items="vocabItems"
        @toggle-vocab="emit('toggle-vocab', $event)"
      />
      <EnglishRoleplayTheaterLab
        v-else
        :child-id="childId"
        :vocab-items="vocabItems"
        @toggle-vocab="emit('toggle-vocab', $event)"
      />
    </template>

    <!-- ==================== 语法情景微练视图（三子模式：情景语法 30 题 | 词形变化 60 题 | 5 选 5 情景补全对话） ==================== -->
    <template v-else-if="mode === 'grammar'">
      <div class="grammar-submode-bar" role="group" aria-label="语法子模式切换">
        <button
          type="button"
          class="grammar-submode-btn"
          :class="{ active: grammarSubMode === 'context' }"
          :aria-pressed="grammarSubMode === 'context'"
          @click="switchGrammarSubMode('context')"
        >
          <span>🧩 情景语法 30 题</span>
          <small>{{ totalGrammarCorrect }}/{{ totalGrammarQuestions }}</small>
        </button>
        <button
          type="button"
          class="grammar-submode-btn"
          :class="{ active: grammarSubMode === 'word-forms' }"
          :aria-pressed="grammarSubMode === 'word-forms'"
          @click="switchGrammarSubMode('word-forms')"
        >
          <span>✨ 四年级词形变化 60 题</span>
          <small>已掌握 {{ wfMasteredCount }}/{{ wfTotalCount }}</small>
        </button>
        <button
          type="button"
          class="grammar-submode-btn"
          :class="{ active: grammarSubMode === 'dialogue' }"
          :aria-pressed="grammarSubMode === 'dialogue'"
          @click="switchGrammarSubMode('dialogue')"
        >
          <span>💬 5 选 5 情景补全对话（4A+4B）</span>
          <small>12 篇</small>
        </button>
        <button
          type="button"
          class="grammar-submode-btn"
          :class="{ active: grammarSubMode === 'sentence-order' }"
          :aria-pressed="grammarSubMode === 'sentence-order'"
          @click="switchGrammarSubMode('sentence-order')"
        >
          <span>✍️ 连词成句 &amp; 句型（4A+4B）</span>
          <small>30 题</small>
        </button>
      </div>

      <template v-if="grammarSubMode === 'context'">
      <section class="grammar-topic-grid" aria-label="小学四五年级六大高频语法专题">
        <button
          v-for="topic in grammarTopics"
          :key="topic.id"
          type="button"
          class="grammar-topic-card"
          :class="{
            active: activeTopic.id === topic.id,
            completed: topicStats(topic.id).correct === topic.questions.length
          }"
          :aria-pressed="activeTopic.id === topic.id"
          @click="selectGrammarTopic(topic.id)"
        >
          <span class="grammar-topic-top">
            <span class="grammar-badge">{{ topic.badge }}</span>
            <span class="grammar-acc-badge">
              {{
                topicStats(topic.id).answered > 0
                  ? `${topicStats(topic.id).correct}/${topic.questions.length} · ${topicStats(topic.id).accuracy}%`
                  : `${topic.questions.length} 题`
              }}
            </span>
          </span>
          <strong>{{ topic.title }}</strong>
          <span class="grammar-topic-mnemonic">{{ topic.mnemonic }}</span>
        </button>
      </section>

      <section class="panel grammar-workspace" aria-live="polite">
        <div class="grammar-head">
          <div>
            <span class="lab-pill">{{ activeTopic.badge }}</span>
            <h2>{{ activeTopic.title }}</h2>
          </div>
          <div class="grammar-streak-box">
            <span v-if="streak >= 2" class="streak-pill">
              <Sparkles :size="15" aria-hidden="true" />
              <span>连对 {{ streak }} 题</span>
            </span>
            <span class="accuracy-pill">
              本专题 {{ activeTopicStats.correct }}/{{ activeTopicStats.total }}
              <template v-if="activeTopicStats.accuracy !== null">
                （{{ activeTopicStats.accuracy }}%）
              </template>
            </span>
          </div>
        </div>

        <div class="mnemonic-banner">
          <strong>💡 顺口溜记忆口诀</strong>
          <p>{{ activeTopic.mnemonic }}</p>
        </div>

        <div class="grammar-examples" aria-label="典型例句">
          <div v-for="ex in activeTopic.examples" :key="ex.en" class="grammar-example-row">
            <div class="grammar-example-copy">
              <strong>{{ ex.en }}</strong>
              <span>{{ ex.zh }}</span>
            </div>
            <button
              type="button"
              class="text-button grammar-speak-btn"
              :aria-label="'朗读例句：' + ex.en"
              @click="speakEnglish(ex.en, 0.88)"
            >
              <Volume2 :size="16" aria-hidden="true" />
              <span>{{ speakingText === ex.en ? '停止' : '听例句' }}</span>
            </button>
          </div>
        </div>

        <div v-if="showTopicSummary" class="grammar-summary-card">
          <h3>
            {{
              activeTopicStats.wrongIds.length === 0
                ? '🌟 太棒了！本专题全部答对通关'
                : `本轮完成：答对 ${activeTopicStats.correct} / ${activeTopicStats.total} 题`
            }}
          </h3>
          <p>
            {{
              activeTopicStats.wrongIds.length === 0
                ? `记忆口诀记得很牢！最高连对 ${Math.max(bestStreak, streak)} 题，可以去挑战下一个语法专题。`
                : `还有 ${activeTopicStats.wrongIds.length} 道错题可以趁热重练一遍，巩固口诀记得更牢。`
            }}
          </p>
          <div class="grammar-summary-actions">
            <button
              v-if="activeTopicStats.wrongIds.length > 0"
              type="button"
              class="button"
              @click="startRetryWrong"
            >
              错题重练（{{ activeTopicStats.wrongIds.length }} 题）
            </button>
            <button type="button" class="button secondary" @click="resetActiveTopic">
              <RotateCcw :size="16" aria-hidden="true" />
              <span>整组重新练一遍</span>
            </button>
          </div>
        </div>

        <article v-else-if="currentQuestion" class="grammar-quiz-box">
          <div class="grammar-quiz-meta">
            <strong>
              {{ retryWrongIds ? '错题重练 · ' : '' }}第 {{ activeQuestionIndex + 1 }} / {{ activeQuestionList.length }} 题
            </strong>
            <div class="grammar-q-dots" role="group" aria-label="题目跳转">
              <button
                v-for="(q, idx) in activeQuestionList"
                :key="q.id"
                type="button"
                class="grammar-q-dot"
                :class="{
                  current: idx === activeQuestionIndex,
                  correct: grammarAnswers[q.id] === q.answerIndex,
                  wrong:
                    grammarAnswers[q.id] !== undefined && grammarAnswers[q.id] !== q.answerIndex
                }"
                :aria-label="'跳到第 ' + (idx + 1) + ' 题'"
                @click="activeQuestionIndex = idx"
              >
                {{ idx + 1 }}
              </button>
            </div>
          </div>

          <p class="grammar-question-prompt">{{ currentQuestion.prompt }}</p>

          <div class="lab-options-grid" role="group" aria-label="语法题选项">
            <button
              v-for="(option, optIdx) in currentQuestion.options"
              :key="option"
              type="button"
              class="lab-option-btn"
              :class="{
                'is-correct':
                  currentPicked !== undefined && optIdx === currentQuestion.answerIndex,
                'is-wrong':
                  currentPicked === optIdx && optIdx !== currentQuestion.answerIndex
              }"
              :disabled="currentPicked !== undefined"
              @click="pickGrammarOption(currentQuestion, optIdx)"
            >
              <span class="option-letter">{{ String.fromCharCode(65 + optIdx) }}</span>
              <span>{{ option }}</span>
            </button>
          </div>

          <div
            v-if="currentPicked !== undefined"
            class="lab-feedback"
            :class="currentPicked === currentQuestion.answerIndex ? 'is-good' : 'is-warn'"
            role="status"
          >
            <strong>
              {{
                currentPicked === currentQuestion.answerIndex
                  ? streak >= 2
                    ? `✅ 答对啦！已经连续答对 ${streak} 题！`
                    : '✅ 答对啦！规则用得很准'
                  : `💡 正确答案是 ${String.fromCharCode(65 + currentQuestion.answerIndex)}. ${currentQuestion.options[currentQuestion.answerIndex]}`
              }}
            </strong>
            <p>{{ currentQuestion.explanation }}</p>
            <p class="feedback-mnemonic">口诀回看：{{ activeTopic.mnemonic }}</p>
          </div>

          <div class="grammar-quiz-actions">
            <button
              v-if="currentPicked !== undefined"
              type="button"
              class="button"
              @click="goNextGrammarQuestion"
            >
              {{
                activeQuestionIndex < activeQuestionList.length - 1
                  ? '下一题 →'
                  : '查看本专题小结'
              }}
            </button>
            <button
              v-if="allActiveListAnswered && activeTopicStats.wrongIds.length > 0"
              type="button"
              class="button secondary"
              @click="startRetryWrong"
            >
              错题重练（{{ activeTopicStats.wrongIds.length }} 题）
            </button>
            <button
              v-if="activeTopicStats.answered > 0"
              type="button"
              class="text-button"
              @click="resetActiveTopic"
            >
              <RotateCcw :size="15" aria-hidden="true" />
              <span>重置本专题</span>
            </button>
          </div>
        </article>
      </section>
      </template>

      <!-- ==================== 四年级核心词形变化 60 题快练子视图 ==================== -->
      <template v-else-if="grammarSubMode === 'word-forms'">
        <section class="panel wf-formula-card" aria-label="六大词形变化速查口诀卡">
          <button
            type="button"
            class="wf-formula-toggle"
            :aria-expanded="wfFormulaOpen"
            @click="wfFormulaOpen = !wfFormulaOpen"
          >
            <div>
              <span class="lab-pill">速查口诀卡 · 考前 1 分钟背熟</span>
              <strong>四年级词形变化 6 大黄金变形口诀</strong>
            </div>
            <span class="wf-formula-chevron">
              <span>{{ wfFormulaOpen ? '收起口诀' : '展开速查' }}</span>
              <ChevronUp v-if="wfFormulaOpen" :size="18" aria-hidden="true" />
              <ChevronDown v-else :size="18" aria-hidden="true" />
            </span>
          </button>

          <div v-if="wfFormulaOpen" class="wf-formula-grid">
            <article v-for="cat in wordFormCategories" :key="cat.id" class="wf-formula-item">
              <div class="wf-formula-item-head">
                <strong>{{ cat.title }}</strong>
                <span class="wf-cat-badge" :class="{ 'is-ext': cat.isGrade5Ext }">{{ cat.badge }}</span>
              </div>
              <p class="wf-formula-short">{{ cat.formulaTitle }}</p>
              <p class="wf-formula-detail">{{ cat.mnemonic }}</p>
              <div class="wf-formula-examples">
                <span v-for="ex in cat.examples" :key="ex" class="wf-example-chip">{{ ex }}</span>
              </div>
            </article>
          </div>
        </section>

        <section class="wf-deck-bar" aria-label="选择词形变化练习模式或专题">
          <button
            type="button"
            class="wf-deck-chip is-quick"
            :class="{ active: wfDeckFilter === 'quick10' }"
            :aria-pressed="wfDeckFilter === 'quick10'"
            @click="selectWordFormDeck('quick10', false)"
          >
            <strong>🔥 四年级高频 10 题快刷</strong>
            <small>前 50 题 5 类均衡抽取</small>
          </button>
          <button
            v-for="cat in wordFormCategories"
            :key="cat.id"
            type="button"
            class="wf-deck-chip"
            :class="{
              active: wfDeckFilter === cat.id,
              'is-ext': cat.isGrade5Ext
            }"
            :aria-pressed="wfDeckFilter === cat.id"
            @click="selectWordFormDeck(cat.id)"
          >
            <span class="wf-deck-chip-top">
              <strong>{{ cat.shortTitle }}</strong>
              <span v-if="cat.isGrade5Ext" class="wf-ext-pill">升五拓展</span>
            </span>
            <small>已会 {{ wfCategoryCorrectCount(cat.id) }}/10</small>
          </button>
        </section>

        <section class="panel grammar-workspace wf-workspace" aria-live="polite">
          <div class="grammar-head">
            <div>
              <span class="lab-pill" :class="{ 'is-ext-pill': wfCurrentCategoryMeta.isGrade5Ext }">
                {{
                  wfDeckFilter === 'quick10'
                    ? '四年级高频 10 题快刷 · ' + wfCurrentCategoryMeta.shortTitle
                    : `${wfCurrentCategoryMeta.badge} · ${wfCurrentCategoryMeta.title}`
                }}
              </span>
              <h2>
                {{
                  wfDeckFilter === 'quick10'
                    ? '用所给词适当形式填空 · 四年级 10 题快刷'
                    : `${wfCurrentCategoryMeta.title}（10 题专练）`
                }}
              </h2>
            </div>
            <div class="grammar-streak-box">
              <span class="accuracy-pill">
                本轮 {{ wfDeckStats.correct }}/{{ wfDeckStats.total }}
              </span>
              <span class="wf-total-pill">
                总掌握 {{ wfMasteredCount }}/{{ wfTotalCount }}
              </span>
            </div>
          </div>

          <div v-if="wfShowSummary" class="grammar-summary-card">
            <h3>
              {{
                wfDeckStats.wrongIds.length === 0
                  ? '🌟 太厉害了！本轮词形变化全部答对！'
                  : `本轮完成：答对 ${wfDeckStats.correct} / ${wfDeckStats.total} 题`
              }}
            </h3>
            <p>
              {{
                wfDeckStats.wrongIds.length === 0
                  ? `累计已稳稳掌握 ${wfMasteredCount}/${wfTotalCount} 道高频词形变化题，完成状态已同步今日学习打卡！`
                  : `还有 ${wfDeckStats.wrongIds.length} 道易错变形题，趁热再刷一遍口诀记得更牢！`
              }}
            </p>
            <div class="grammar-summary-actions">
              <button
                v-if="wfDeckFilter === 'quick10'"
                type="button"
                class="button"
                @click="selectWordFormDeck('quick10', true)"
              >
                <Sparkles :size="16" aria-hidden="true" />
                <span>再抽一组四年级 10 题</span>
              </button>
              <button
                v-if="wfDeckStats.wrongIds.length > 0"
                type="button"
                class="button secondary"
                @click="startWordFormRetryWrong"
              >
                错题重练（{{ wfDeckStats.wrongIds.length }} 题）
              </button>
              <button type="button" class="button secondary" @click="resetCurrentWordFormDeck">
                <RotateCcw :size="16" aria-hidden="true" />
                <span>本组重刷一遍</span>
              </button>
            </div>
          </div>

          <article v-else-if="wfCurrentQuestion" class="grammar-quiz-box">
            <div class="grammar-quiz-meta">
              <div class="wf-q-meta-left">
                <strong>
                  {{ wfRetryWrongIds ? '错题重练 · ' : '' }}第 {{ wfCurrentIndex + 1 }} / {{ wfActiveList.length }} 题
                </strong>
                <span class="wf-given-badge">所给词：{{ wfCurrentQuestion.givenWord }}</span>
                <span v-if="wfCurrentQuestion.isGrade5Ext" class="wf-ext-pill">升五拓展</span>
              </div>
              <div class="grammar-q-dots" role="group" aria-label="词形题号跳转">
                <button
                  v-for="(q, idx) in wfActiveList"
                  :key="q.id"
                  type="button"
                  class="grammar-q-dot"
                  :class="{
                    current: idx === wfCurrentIndex,
                    correct: wfAnswers[q.id] === q.answerIndex,
                    wrong: wfAnswers[q.id] !== undefined && wfAnswers[q.id] !== q.answerIndex
                  }"
                  :aria-label="'跳到第 ' + (idx + 1) + ' 题'"
                  @click="wfCurrentIndex = idx"
                >
                  {{ idx + 1 }}
                </button>
              </div>
            </div>

            <p class="grammar-question-prompt">{{ wfCurrentQuestion.prompt }}</p>
            <p class="wf-zh-hint">语境提示：{{ wfCurrentQuestion.zhHint }}</p>

            <div class="lab-options-grid" role="group" aria-label="词形变化选项">
              <button
                v-for="(option, optIdx) in wfCurrentQuestion.options"
                :key="option"
                type="button"
                class="lab-option-btn"
                :class="{
                  'is-correct':
                    wfCurrentPicked !== undefined && optIdx === wfCurrentQuestion.answerIndex,
                  'is-wrong':
                    wfCurrentPicked === optIdx && optIdx !== wfCurrentQuestion.answerIndex
                }"
                :disabled="wfCurrentPicked !== undefined"
                @click="pickWordFormOption(wfCurrentQuestion, optIdx)"
              >
                <span class="option-letter">{{ String.fromCharCode(65 + optIdx) }}</span>
                <span>{{ option }}</span>
              </button>
            </div>

            <div
              v-if="wfCurrentPicked !== undefined"
              class="lab-feedback"
              :class="wfCurrentPicked === wfCurrentQuestion.answerIndex ? 'is-good' : 'is-warn'"
              role="status"
            >
              <strong>
                {{
                  wfCurrentPicked === wfCurrentQuestion.answerIndex
                    ? '✅ 答对啦！词形变形规则非常准确'
                    : `💡 正确答案是 ${String.fromCharCode(65 + wfCurrentQuestion.answerIndex)}. ${wfCurrentQuestion.options[wfCurrentQuestion.answerIndex]}`
                }}
              </strong>
              <p>{{ wfCurrentQuestion.ruleTip }}</p>
              <div class="wf-feedback-tools">
                <button
                  type="button"
                  class="button secondary wf-tool-btn"
                  @click="speakEnglish(buildResolvedWordFormSentence(wfCurrentQuestion), 0.86)"
                >
                  <Volume2 :size="16" aria-hidden="true" />
                  <span>{{ speakingText === buildResolvedWordFormSentence(wfCurrentQuestion) ? '停止朗读' : '朗读完整句' }}</span>
                </button>
                <button
                  type="button"
                  class="book-quick-btn wf-tool-btn"
                  :class="{ done: isInVocab(wfCurrentQuestion.vocabWord.en) }"
                  :aria-pressed="isInVocab(wfCurrentQuestion.vocabWord.en)"
                  @click="
                    emit('toggle-vocab', {
                      en: wfCurrentQuestion.vocabWord.en,
                      zh: wfCurrentQuestion.vocabWord.zh,
                      source: `四年级词形变化 · ${wfCurrentCategoryMeta.shortTitle}`
                    })
                  "
                >
                  <Check v-if="isInVocab(wfCurrentQuestion.vocabWord.en)" :size="15" aria-hidden="true" />
                  <BookmarkPlus v-else :size="15" aria-hidden="true" />
                  <span>
                    {{
                      isInVocab(wfCurrentQuestion.vocabWord.en)
                        ? `已收「${wfCurrentQuestion.vocabWord.en}」`
                        : `收进生词宝盒（${wfCurrentQuestion.vocabWord.en}）`
                    }}
                  </span>
                </button>
              </div>
            </div>

            <div class="grammar-quiz-actions">
              <button
                v-if="wfCurrentPicked !== undefined"
                type="button"
                class="button"
                @click="goNextWordFormQuestion"
              >
                {{
                  wfCurrentIndex < wfActiveList.length - 1
                    ? '下一题 →'
                    : '查看本轮成绩小结'
                }}
              </button>
              <button
                v-if="wfAllActiveAnswered && wfDeckStats.wrongIds.length > 0"
                type="button"
                class="button secondary"
                @click="startWordFormRetryWrong"
              >
                错题重练（{{ wfDeckStats.wrongIds.length }} 题）
              </button>
              <button
                v-if="wfDeckFilter === 'quick10'"
                type="button"
                class="text-button"
                @click="selectWordFormDeck('quick10', true)"
              >
                <RotateCcw :size="15" aria-hidden="true" />
                <span>换一组四年级 10 题</span>
              </button>
            </div>
          </article>
        </section>
      </template>

      <!-- ==================== 四年级 4A+4B 5 选 5 情景补全对话子视图 ==================== -->
      <EnglishSpellDialogueLab
        v-else-if="grammarSubMode === 'dialogue'"
        :child-id="childId"
        initial-section="dialogue"
      />

      <!-- ==================== 四年级 4A+4B 连词成句 & 句型转换词卡工坊 ==================== -->
      <EnglishSentenceOrderLab
        v-else
        :child-id="childId"
        :vocab-items="vocabItems"
        @toggle-vocab="emit('toggle-vocab', $event)"
      />
    </template>

    <!-- ==================== 考场阅读理解视图（懒加载） ==================== -->
    <EnglishReadingQuizLab
      v-else-if="mode === 'reading'"
      :vocab-items="vocabItems"
      :child-id="childId"
      @toggle-vocab="emit('toggle-vocab', $event)"
    />

    <!-- ==================== 五年级英语写话工坊视图（懒加载） ==================== -->
    <EnglishWritingStudio
      v-else
      :vocab-items="vocabItems"
      :child-id="childId"
      :child-name="childName"
      @toggle-vocab="emit('toggle-vocab', $event)"
    />
  </section>
</template>

<style scoped>
.lab-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.lab-mode-bar {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 6px;
  align-self: flex-start;
  border-radius: 999px;
  background: var(--en-card-glass, rgba(255, 255, 255, 0.94));
  border: 1.5px solid var(--en-card-glass-border, rgba(255, 255, 255, 0.95));
  box-shadow: var(--en-shadow-pill, 0 4px 12px rgba(74, 118, 176, 0.08));
}

.lab-mode-tab {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 44px;
  padding: 8px 14px;
  border-radius: 999px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--star-ink-muted, #4b5f82);
  font-size: 14px;
  font-weight: 800;
  white-space: nowrap;
  cursor: pointer;
}

.lab-mode-tab small {
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(228, 244, 255, 0.8);
  color: #075985;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  flex-shrink: 0;
}

.lab-mode-tab.active {
  background: var(--en-nav-active-bg, linear-gradient(135deg, #e4f5ff 0%, #e6faf1 100%));
  border-color: var(--en-nav-active-border, rgba(116, 174, 222, 0.34));
  color: var(--en-nav-active-ink, #1e2d48);
  box-shadow: 0 4px 10px rgba(74, 118, 176, 0.1);
}

.lab-speech-notice {
  margin: 0;
  padding: 10px 14px;
  border-radius: 14px;
  background: #fff6e8;
  border: 1px solid rgba(180, 83, 9, 0.22);
  color: #7c4a12;
  font-size: 14px;
}

/* ==================== Phonics 12 组音素卡片网格 ==================== */
.phonics-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.phonics-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  min-height: 76px;
  padding: 12px 14px;
  border-radius: 18px;
  background: var(--en-card-glass, rgba(255, 255, 255, 0.94));
  border: 1.5px solid rgba(116, 174, 222, 0.24);
  color: var(--star-ink, #1e2d48);
  text-align: left;
  cursor: pointer;
  transition: transform 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease;
}

.phonics-card:hover {
  border-color: rgba(74, 95, 224, 0.4);
  transform: translateY(-1px);
}

.phonics-card.active {
  background: var(--en-card-mint, linear-gradient(135deg, #e4fbf2 0%, #f6fefb 100%));
  border-color: #0d9488;
  box-shadow: 0 8px 18px rgba(13, 148, 136, 0.14);
}

.phonics-card.completed:not(.active) {
  background: linear-gradient(135deg, #f1fdf8 0%, #ffffff 100%);
  border-color: rgba(4, 120, 87, 0.32);
}

.phonics-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  width: 100%;
}

.phonics-pattern {
  font-size: 16px;
  font-weight: 900;
  color: var(--star-ink, #1e2d48);
  overflow-wrap: anywhere;
}

.phonics-done-badge,
.phonics-progress-badge {
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 800;
  white-space: nowrap;
}

.phonics-done-badge {
  background: #dcfce7;
  color: #065f46;
}

.phonics-progress-badge {
  background: #e0f2fe;
  color: #075985;
}

.phonics-card-phonetic {
  font-size: 13px;
  line-height: 1.45;
  color: var(--star-ink-muted, #4b5f82);
}

.phonics-detail {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 22px;
}

.phonics-detail-head {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr);
  gap: 16px;
  align-items: center;
}

.lab-pill {
  display: inline-flex;
  align-items: center;
  padding: 4px 12px;
  border-radius: 999px;
  background: #e4f4ff;
  color: #075985;
  font-size: 13px;
  font-weight: 800;
  margin-bottom: 6px;
}

.phonics-detail-head h2,
.grammar-head h2 {
  margin: 0;
  font-size: 24px;
  color: var(--star-ink, #1e2d48);
}

.phonics-phonetic-line {
  margin: 6px 0 0;
  font-size: 15px;
  font-weight: 700;
  color: #047857;
}

.phonics-rule-box {
  padding: 14px 16px;
  border-radius: 16px;
  background: var(--en-card-apricot, linear-gradient(135deg, #fff1e2 0%, #fffaf4 100%));
  border: 1px solid rgba(180, 83, 9, 0.2);
}

.phonics-rule-box strong {
  display: block;
  font-size: 14px;
  color: #92400e;
  margin-bottom: 4px;
}

.phonics-rule-box p {
  margin: 0;
  font-size: 14px;
  line-height: 1.6;
  color: var(--star-ink, #1e2d48);
}

.lab-section-title {
  margin: 0;
  font-size: 17px;
  font-weight: 800;
  color: var(--star-ink, #1e2d48);
}

.lab-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
}

.phonics-word-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.phonics-word-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  border-radius: 18px;
  background: linear-gradient(135deg, #f6fbff 0%, #f5fdf9 100%);
  border: 1.5px solid rgba(116, 174, 222, 0.22);
}

.phonics-split-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.phonics-syllable {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 30px;
  padding: 4px 10px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.94);
  border: 1px solid rgba(116, 174, 222, 0.28);
  font-size: 20px;
  font-weight: 900;
  color: var(--star-ink, #1e2d48);
}

.phonics-syllable.is-highlight {
  background: linear-gradient(135deg, #d1fae5 0%, #bae6fd 100%);
  border-color: #0d9488;
  color: #065f46;
}

.phonics-word-meta {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.phonics-word-meta strong {
  font-size: 17px;
  color: var(--star-ink, #1e2d48);
}

.phonics-word-meta span {
  font-size: 14px;
  color: var(--star-ink-muted, #4b5f82);
}

.phonics-word-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.phonics-action-btn,
.phonics-vocab-btn {
  flex: 1 1 118px;
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-size: 14px;
}

.phonics-action-btn.is-speaking {
  border-color: #0d9488;
  background: #e4fbf2;
  color: #065f46;
}

.phonics-quiz-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-top: 8px;
  border-top: 1px dashed rgba(116, 174, 222, 0.32);
}

.phonics-quiz-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.phonics-quiz-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.88);
  border: 1.5px solid rgba(116, 174, 222, 0.22);
}

.quiz-prompt,
.grammar-question-prompt {
  margin: 0;
  font-size: 16px;
  line-height: 1.65;
  color: var(--star-ink, #1e2d48);
}

.grammar-question-prompt {
  font-size: 18px;
  font-weight: 700;
}

.lab-options-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.lab-option-btn {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 48px;
  padding: 10px 14px;
  border-radius: 14px;
  border: 1.5px solid rgba(116, 174, 222, 0.3);
  background: #ffffff;
  color: var(--star-ink, #1e2d48);
  font-size: 15px;
  font-weight: 700;
  text-align: left;
  cursor: pointer;
  transition: background 0.14s ease, border-color 0.14s ease;
}

.lab-option-btn:hover:not(:disabled) {
  background: #eff8ff;
  border-color: #4a5fe0;
}

.lab-option-btn .option-letter {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 999px;
  background: #e7f6ff;
  color: #075985;
  font-size: 14px;
  font-weight: 900;
  flex-shrink: 0;
}

.lab-option-btn.is-correct {
  background: #ecfdf5;
  border-color: #059669;
  color: #065f46;
}

.lab-option-btn.is-correct .option-letter {
  background: #059669;
  color: #ffffff;
}

.lab-option-btn.is-wrong {
  background: #fff4ed;
  border-color: #d97706;
  color: #92400e;
}

.lab-option-btn.is-wrong .option-letter {
  background: #d97706;
  color: #ffffff;
}

.lab-feedback {
  padding: 12px 14px;
  border-radius: 14px;
  font-size: 14px;
  line-height: 1.65;
}

.lab-feedback.is-good {
  background: #ecfdf5;
  border: 1px solid rgba(5, 150, 105, 0.3);
  color: #065f46;
}

.lab-feedback.is-warn {
  background: #fff7ed;
  border: 1px solid rgba(217, 119, 6, 0.32);
  color: #7c2d12;
}

.lab-feedback p {
  margin: 6px 0 0;
}

.feedback-mnemonic {
  font-weight: 700;
}

/* ==================== 语法 6 大专题 ==================== */
.grammar-topic-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.grammar-topic-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  padding: 14px 16px;
  min-height: 112px;
  border-radius: 18px;
  background: var(--en-card-glass, rgba(255, 255, 255, 0.94));
  border: 1.5px solid rgba(116, 174, 222, 0.24);
  color: var(--star-ink, #1e2d48);
  text-align: left;
  cursor: pointer;
}

.grammar-topic-card.active {
  background: var(--en-card-sky, linear-gradient(135deg, #e7f6ff 0%, #f6fbff 100%));
  border-color: #4a5fe0;
  box-shadow: 0 8px 18px rgba(74, 95, 224, 0.14);
}

.grammar-topic-card.completed:not(.active) {
  background: linear-gradient(135deg, #ecfdf5 0%, #ffffff 100%);
  border-color: rgba(4, 120, 87, 0.32);
}

.grammar-topic-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
}

.grammar-badge,
.grammar-acc-badge {
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 800;
}

.grammar-badge {
  background: #f0ecff;
  color: #5b21b6;
}

.grammar-acc-badge {
  background: #e4fbf2;
  color: #065f46;
  font-variant-numeric: tabular-nums;
}

.grammar-topic-card strong {
  font-size: 16px;
  line-height: 1.4;
}

.grammar-topic-mnemonic {
  font-size: 13px;
  line-height: 1.55;
  color: var(--star-ink-muted, #4b5f82);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.grammar-workspace {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 22px;
}

.grammar-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}

.grammar-streak-box {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.streak-pill,
.accuracy-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 12px;
  border-radius: 999px;
  font-size: 14px;
  font-weight: 800;
}

.streak-pill {
  background: #fef3c7;
  color: #92400e;
}

.accuracy-pill {
  background: #e4fbf2;
  color: #065f46;
  font-variant-numeric: tabular-nums;
}

.mnemonic-banner {
  padding: 14px 16px;
  border-radius: 16px;
  background: var(--en-card-apricot, linear-gradient(135deg, #fff1e2 0%, #fffaf4 100%));
  border-left: 4px solid #d97706;
}

.mnemonic-banner strong {
  display: block;
  font-size: 14px;
  color: #92400e;
  margin-bottom: 4px;
}

.mnemonic-banner p {
  margin: 0;
  font-size: 15px;
  line-height: 1.65;
  color: var(--star-ink, #1e2d48);
}

.grammar-examples {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.grammar-example-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  border-radius: 14px;
  background: rgba(244, 250, 255, 0.9);
  border: 1px solid rgba(116, 174, 222, 0.22);
}

.grammar-example-copy {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.grammar-example-copy strong {
  font-size: 15px;
  color: var(--star-ink, #1e2d48);
}

.grammar-example-copy span {
  font-size: 13px;
  color: var(--star-ink-muted, #4b5f82);
}

.grammar-speak-btn {
  min-height: 44px;
  flex-shrink: 0;
  gap: 6px;
}

.grammar-quiz-box {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 18px;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.9);
  border: 1.5px solid rgba(116, 174, 222, 0.25);
}

.grammar-quiz-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
}

.grammar-q-dots {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.grammar-q-dot {
  min-width: 44px;
  min-height: 44px;
  border-radius: 12px;
  border: 1.5px solid rgba(116, 174, 222, 0.3);
  background: #ffffff;
  color: var(--star-ink, #1e2d48);
  font-size: 14px;
  font-weight: 800;
  cursor: pointer;
}

.grammar-q-dot.current {
  border-color: #4a5fe0;
  background: #eef2ff;
  color: #2f45a8;
}

.grammar-q-dot.correct {
  border-color: #059669;
  background: #dcfce7;
  color: #065f46;
}

.grammar-q-dot.wrong {
  border-color: #d97706;
  background: #ffedd5;
  color: #92400e;
}

.grammar-quiz-actions,
.grammar-summary-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.grammar-summary-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 20px;
  border-radius: 18px;
  background: var(--en-card-mint, linear-gradient(135deg, #e4fbf2 0%, #f6fefb 100%));
  border: 1.5px solid rgba(4, 120, 87, 0.24);
}

.grammar-summary-card h3,
.grammar-summary-card p {
  margin: 0;
}

/* ==================== v13 综合听力入口与词形变化 60 题样式 ==================== */
.lab-listening-mock-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 14px;
  padding: 16px 20px;
  background: linear-gradient(135deg, #e4fbf2 0%, #e7f6ff 100%);
  border: 1.5px solid rgba(13, 148, 136, 0.26);
}

.lab-listening-mock-copy {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  flex: 1 1 280px;
}

.lab-listening-mock-copy strong {
  font-size: 16px;
  color: var(--star-ink, #1e2d48);
}

.lab-listening-mock-copy p {
  margin: 0;
  font-size: 13px;
  line-height: 1.55;
  color: var(--star-ink-muted, #4b5f82);
}

.lab-listening-mock-btn {
  min-height: 46px;
  gap: 6px;
  white-space: nowrap;
}

.grammar-submode-bar {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 6px;
  align-self: flex-start;
  max-width: 100%;
  box-sizing: border-box;
  border-radius: 18px;
  background: var(--en-card-glass, rgba(255, 255, 255, 0.94));
  border: 1.5px solid rgba(116, 174, 222, 0.26);
}

.grammar-submode-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  max-width: 100%;
  box-sizing: border-box;
  padding: 8px 14px;
  border-radius: 13px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--star-ink-muted, #4b5f82);
  font-size: 14px;
  font-weight: 800;
  cursor: pointer;
}

.grammar-submode-btn small {
  padding: 2px 8px;
  border-radius: 999px;
  background: #e4f4ff;
  color: #075985;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.grammar-submode-btn.active {
  background: linear-gradient(135deg, #e4fbf2 0%, #e7f6ff 100%);
  border-color: rgba(13, 148, 136, 0.34);
  color: var(--star-ink, #1e2d48);
}

.wf-formula-card {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 16px 18px;
  background: var(--en-card-apricot, linear-gradient(135deg, #fff4e6 0%, #fffbf5 100%));
  border: 1.5px solid rgba(180, 83, 9, 0.22);
}

.wf-formula-toggle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  width: 100%;
  min-height: 44px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--star-ink, #1e2d48);
  text-align: left;
  cursor: pointer;
}

.wf-formula-toggle > div {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}

.wf-formula-toggle strong {
  font-size: 16px;
}

.wf-formula-chevron {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  font-weight: 800;
  color: #92400e;
}

.wf-formula-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.wf-formula-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px 14px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.9);
  border: 1px solid rgba(180, 83, 9, 0.18);
}

.wf-formula-item-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.wf-cat-badge,
.wf-ext-pill {
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 800;
  background: #e4fbf2;
  color: #065f46;
  white-space: nowrap;
}

.wf-cat-badge.is-ext,
.wf-ext-pill,
.lab-pill.is-ext-pill {
  background: #f0ecff;
  color: #5b21b6;
}

.wf-formula-short {
  margin: 0;
  font-size: 13px;
  font-weight: 800;
  color: #92400e;
}

.wf-formula-detail {
  margin: 0;
  font-size: 13px;
  line-height: 1.55;
  color: var(--star-ink, #1e2d48);
}

.wf-formula-examples {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.wf-example-chip {
  padding: 2px 8px;
  border-radius: 8px;
  background: #f0f9ff;
  color: #075985;
  font-size: 12px;
  font-weight: 700;
}

.wf-deck-bar {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}

.wf-deck-chip {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  gap: 4px;
  min-height: 62px;
  padding: 10px 12px;
  border-radius: 16px;
  border: 1.5px solid rgba(116, 174, 222, 0.24);
  background: var(--en-card-glass, rgba(255, 255, 255, 0.94));
  color: var(--star-ink, #1e2d48);
  text-align: left;
  cursor: pointer;
}

.wf-deck-chip.is-quick {
  grid-column: span 2;
  background: linear-gradient(135deg, #fff5e8 0%, #f0fdf8 100%);
  border-color: rgba(13, 148, 136, 0.3);
}

.wf-deck-chip.active {
  background: var(--en-card-mint, linear-gradient(135deg, #e4fbf2 0%, #e7f6ff 100%));
  border-color: #0d9488;
  box-shadow: 0 6px 14px rgba(13, 148, 136, 0.14);
}

.wf-deck-chip-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  width: 100%;
}

.wf-deck-chip strong {
  font-size: 14px;
}

.wf-deck-chip small {
  font-size: 12px;
  color: var(--star-ink-muted, #4b5f82);
  font-variant-numeric: tabular-nums;
}

.wf-total-pill {
  display: inline-flex;
  align-items: center;
  padding: 6px 12px;
  border-radius: 999px;
  background: #e7f6ff;
  color: #075985;
  font-size: 14px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}

.wf-q-meta-left {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.wf-given-badge {
  padding: 3px 10px;
  border-radius: 999px;
  background: #fef3c7;
  color: #92400e;
  font-size: 13px;
  font-weight: 800;
}

.wf-zh-hint {
  margin: -6px 0 0;
  font-size: 14px;
  color: var(--star-ink-muted, #4b5f82);
}

.wf-feedback-tools {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}

.wf-tool-btn {
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
}

/* ==================== 暖纸护眼模式适配 ==================== */
:global(body.eye-care) .lab-mode-bar {
  background: rgba(252, 247, 235, 0.96);
  border-color: rgba(122, 92, 50, 0.22);
}

:global(body.eye-care) .lab-mode-tab {
  color: #5e4f3c;
}

:global(body.eye-care) .lab-mode-tab.active {
  background: linear-gradient(135deg, #f0e3c6 0%, #e5e4c8 100%);
  border-color: rgba(122, 92, 50, 0.3);
  color: #34291d;
}

:global(body.eye-care) .lab-mode-tab small {
  background: #efe5cc;
  color: #4d3e2a;
}

:global(body.eye-care) .phonics-card,
:global(body.eye-care) .grammar-topic-card,
:global(body.eye-care) .phonics-word-card,
:global(body.eye-care) .phonics-quiz-card,
:global(body.eye-care) .grammar-quiz-box,
:global(body.eye-care) .grammar-example-row,
:global(body.eye-care) .lab-option-btn,
:global(body.eye-care) .grammar-q-dot {
  background: #fcf7eb;
  border-color: rgba(122, 92, 50, 0.24);
  color: #34291d;
}

:global(body.eye-care) .phonics-card.active,
:global(body.eye-care) .grammar-topic-card.active {
  background: linear-gradient(135deg, #e7efde 0%, #f6f1e2 100%);
  border-color: #3b5e3f;
}

:global(body.eye-care) .phonics-syllable {
  background: #f5eedb;
  border-color: rgba(122, 92, 50, 0.26);
  color: #34291d;
}

:global(body.eye-care) .phonics-syllable.is-highlight {
  background: #dfead4;
  border-color: #3b5e3f;
  color: #254129;
}

:global(body.eye-care) .phonics-rule-box,
:global(body.eye-care) .mnemonic-banner {
  background: #f5e9ce;
  border-color: rgba(158, 115, 40, 0.35);
}

:global(body.eye-care) .lab-pill,
:global(body.eye-care) .grammar-badge {
  background: #ede3ca;
  color: #4d3c23;
}

:global(body.eye-care) .lab-option-btn .option-letter {
  background: #efe4ca;
  color: #4d3c23;
}

:global(body.eye-care) .lab-option-btn.is-correct,
:global(body.eye-care) .lab-feedback.is-good,
:global(body.eye-care) .grammar-summary-card {
  background: #e7efde;
  border-color: #3b5e3f;
  color: #263d28;
}

:global(body.eye-care) .lab-option-btn.is-wrong,
:global(body.eye-care) .lab-feedback.is-warn {
  background: #f7e9d2;
  border-color: #a16207;
  color: #5c3a10;
}

:global(body.eye-care) .lab-listening-mock-banner,
:global(body.eye-care) .grammar-submode-btn.active,
:global(body.eye-care) .wf-deck-chip.active {
  background: linear-gradient(135deg, #e7efde 0%, #f5f1e2 100%);
  border-color: #3b5e3f;
  color: #254129;
}

:global(body.eye-care) .grammar-submode-bar,
:global(body.eye-care) .wf-deck-chip,
:global(body.eye-care) .wf-formula-item {
  background: #fcf7eb;
  border-color: rgba(122, 92, 50, 0.24);
  color: #34291d;
}

:global(body.eye-care) .wf-formula-card {
  background: #f5e9ce;
  border-color: rgba(158, 115, 40, 0.35);
}

:global(body.eye-care) .grammar-submode-btn small,
:global(body.eye-care) .wf-total-pill,
:global(body.eye-care) .wf-example-chip,
:global(body.eye-care) .wf-given-badge,
:global(body.eye-care) .wf-ext-pill {
  background: #efe5cc;
  color: #4d3c23;
}

/* ==================== 响应式断点：1023px / 599px ==================== */
@media (max-width: 1023px) {
  .phonics-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .grammar-topic-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .wf-deck-bar {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .wf-formula-grid {
    grid-template-columns: 1fr;
  }
  .phonics-detail-head {
    grid-template-columns: 1fr;
  }
  .phonics-quiz-list {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 599px) {
  .lab-mode-bar {
    display: flex;
    width: 100%;
  }
  .lab-mode-tab {
    flex: 1;
    padding: 8px 10px;
    font-size: 14px;
    justify-content: center;
  }
  .grammar-submode-bar {
    display: grid;
    grid-template-columns: 1fr;
    width: 100%;
    gap: 6px;
  }
  .grammar-submode-btn {
    width: 100%;
    justify-content: space-between;
    padding: 10px 12px;
    font-size: 14px;
    text-align: left;
    gap: 8px;
  }
  .grammar-submode-btn > span {
    min-width: 0;
  }
  .grammar-submode-btn small {
    flex-shrink: 0;
    white-space: nowrap;
  }
  .lab-listening-mock-btn {
    width: 100%;
    justify-content: center;
  }
  .wf-deck-bar {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .wf-deck-chip.is-quick {
    grid-column: 1 / -1;
  }
  .wf-tool-btn {
    width: 100%;
    justify-content: center;
  }
  .phonics-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
  .phonics-detail,
  .grammar-workspace {
    padding: 16px 14px;
  }
  .phonics-word-grid,
  .grammar-topic-grid,
  .lab-options-grid {
    grid-template-columns: 1fr;
  }
  .grammar-example-row {
    flex-direction: column;
    align-items: stretch;
  }
  .grammar-speak-btn {
    width: 100%;
  }
  .grammar-quiz-actions .button,
  .grammar-summary-actions .button {
    width: 100%;
  }
}
</style>
