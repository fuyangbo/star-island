<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  BookmarkPlus,
  Check,
  RotateCcw,
  Sparkles,
  Volume2
} from 'lucide-vue-next';
import { triggerStarMoment } from '../../../../packages/shared/src/starMoment.ts';
import { markCrossAppTaskDone } from '../../../../packages/shared/src/crossAppCheckin.ts';
import { localDate } from '../domain';
import { hasVocabItem, type EnglishVocabItem } from '../vocabBox';
import {
  ENGLISH_VOCAB_CHALLENGE_BANK,
  buildSafePreAnswerSpeechText,
  filterVocabChallengeQuestions,
  markVocabChallengeRoundCompleted,
  pickVocabChallengeDeck,
  readVocabChallengeProgress,
  recordVocabChallengeAnswer,
  type VocabChallengeKindFilter,
  type VocabChallengeProgress,
  type VocabChallengeQuestion,
  type VocabChallengeTermFilter
} from '../englishVocabChallenge';

const props = defineProps<{
  childId?: string;
  vocabItems?: EnglishVocabItem[];
}>();

const emit = defineEmits<{
  'toggle-vocab': [payload: { en: string; zh: string; source?: string }];
}>();

const ROUND_SIZE = 8;

const termFilter = ref<VocabChallengeTermFilter>('all');
const kindFilter = ref<VocabChallengeKindFilter>('all');
const progress = ref<VocabChallengeProgress>(readVocabChallengeProgress(props.childId));
const roundSeed = ref(202617);
const deck = ref<VocabChallengeQuestion[]>(
  pickVocabChallengeDeck(termFilter.value, kindFilter.value, ROUND_SIZE, roundSeed.value)
);
const answers = ref<Record<string, number>>({});
const currentIndex = ref(0);
const retryWrongIds = ref<string[] | null>(null);
const showSummary = ref(false);
const roundCompletedFlag = ref(false);

// ==================== 安全英语语音播报（Web Speech en-US，卸载自动清理） ====================
const speechSupported = computed(
  () =>
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
);
const speakingKey = ref('');
const speechNotice = ref('');
let speechSeq = 0;

function stopSpeech() {
  speechSeq += 1;
  speakingKey.value = '';
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // 忽略部分浏览器清理异常
    }
  }
}

function speakEnglish(key: string, text: string, rate = 0.85) {
  speechNotice.value = '';
  const clean = text.trim();
  if (!clean) return;
  if (speakingKey.value === key) {
    stopSpeech();
    return;
  }
  stopSpeech();
  if (!speechSupported.value) {
    speechNotice.value = '当前浏览器暂不支持英语语音朗读，可直接默读题干与选项作答。';
    return;
  }
  const seq = speechSeq;
  try {
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = 'en-US';
    utterance.rate = rate;
    speakingKey.value = key;
    utterance.onend = () => {
      if (seq === speechSeq) speakingKey.value = '';
    };
    utterance.onerror = () => {
      if (seq === speechSeq) {
        speakingKey.value = '';
        speechNotice.value = '语音朗读暂未就绪，请稍后再试一次。';
      }
    };
    window.speechSynthesis.speak(utterance);
  } catch {
    if (seq === speechSeq) {
      speakingKey.value = '';
      speechNotice.value = '语音朗读暂未就绪，请稍后再试一次。';
    }
  }
}

function handleVisibilityChange() {
  if (typeof document !== 'undefined' && document.hidden) {
    stopSpeech();
  }
}

// ==================== 题目状态与统计 ====================
const activeList = computed<VocabChallengeQuestion[]>(() => {
  if (!retryWrongIds.value) return deck.value;
  const set = new Set(retryWrongIds.value);
  const subset = deck.value.filter((q) => set.has(q.id));
  return subset.length ? subset : deck.value;
});

const currentQuestion = computed<VocabChallengeQuestion | undefined>(
  () => activeList.value[currentIndex.value] ?? activeList.value[0]
);

const currentPicked = computed<number | undefined>(() =>
  currentQuestion.value ? answers.value[currentQuestion.value.id] : undefined
);

const filteredPoolCount = computed(
  () => filterVocabChallengeQuestions(termFilter.value, kindFilter.value).length
);

const deckStats = computed(() => {
  let answered = 0;
  let correct = 0;
  const wrongIds: string[] = [];
  for (const q of deck.value) {
    const picked = answers.value[q.id];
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
    total: deck.value.length
  };
});

const allActiveAnswered = computed(
  () =>
    activeList.value.length > 0 &&
    activeList.value.every((q) => answers.value[q.id] !== undefined)
);

const totalBankCount = ENGLISH_VOCAB_CHALLENGE_BANK.length;
const masteredCount = computed(() => progress.value.masteredIds.length);

function isInVocab(word: string): boolean {
  return hasVocabItem(props.vocabItems ?? [], word);
}

function drawNewRound(
  nextTerm: VocabChallengeTermFilter = termFilter.value,
  nextKind: VocabChallengeKindFilter = kindFilter.value,
  advanceSeed = true
) {
  stopSpeech();
  speechNotice.value = '';
  termFilter.value = nextTerm;
  kindFilter.value = nextKind;
  if (advanceSeed) {
    roundSeed.value += 137;
  }
  deck.value = pickVocabChallengeDeck(nextTerm, nextKind, ROUND_SIZE, roundSeed.value);
  answers.value = {};
  retryWrongIds.value = null;
  currentIndex.value = 0;
  showSummary.value = false;
  roundCompletedFlag.value = false;
}

function selectTerm(term: VocabChallengeTermFilter) {
  if (termFilter.value === term) return;
  drawNewRound(term, kindFilter.value, true);
}

function selectKind(kind: VocabChallengeKindFilter) {
  if (kindFilter.value === kind) return;
  drawNewRound(termFilter.value, kind, true);
}

function pickOption(question: VocabChallengeQuestion, optionIndex: number) {
  if (answers.value[question.id] !== undefined) return;
  stopSpeech();
  answers.value = {
    ...answers.value,
    [question.id]: optionIndex
  };
  const isRight = optionIndex === question.answerIndex;
  progress.value = recordVocabChallengeAnswer(props.childId, question.id, isRight, localDate());
  if (isRight) {
    triggerStarMoment({
      tier: 'tap',
      message: question.kind === 'odd-one-out' ? '火眼金睛！选对不同类啦！' : '语境选词答对啦！'
    });
  }
  const justCompleted =
    !roundCompletedFlag.value &&
    activeList.value.every((q) => answers.value[q.id] !== undefined);
  if (justCompleted) {
    roundCompletedFlag.value = true;
    progress.value = markVocabChallengeRoundCompleted(props.childId, localDate());
    markCrossAppTaskDone(props.childId, 'english-lab');
  }
}

function goNextQuestion() {
  stopSpeech();
  if (currentIndex.value < activeList.value.length - 1) {
    currentIndex.value += 1;
  } else {
    showSummary.value = true;
    markCrossAppTaskDone(props.childId, 'english-lab');
  }
}

function startRetryWrong() {
  const wrong = deckStats.value.wrongIds;
  if (!wrong.length) return;
  stopSpeech();
  const next = { ...answers.value };
  for (const id of wrong) delete next[id];
  answers.value = next;
  retryWrongIds.value = [...wrong];
  currentIndex.value = 0;
  showSummary.value = false;
}

function speakCurrentPrompt(q: VocabChallengeQuestion) {
  const text = buildSafePreAnswerSpeechText(q);
  speakEnglish(`prompt-${q.id}`, text, 0.84);
}

function speakResolvedSentence(q: VocabChallengeQuestion) {
  const text = q.resolvedSentence || q.options[q.answerIndex];
  speakEnglish(`resolved-${q.id}`, text, 0.86);
}

watch(
  () => props.childId,
  (nextId, prevId) => {
    if (nextId !== prevId) {
      stopSpeech();
      speechNotice.value = '';
      progress.value = readVocabChallengeProgress(nextId);
      answers.value = {};
      retryWrongIds.value = null;
      currentIndex.value = 0;
      showSummary.value = false;
      roundCompletedFlag.value = false;
    }
  }
);

onMounted(() => {
  progress.value = readVocabChallengeProgress(props.childId);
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
</script>

<template>
  <section class="vc-lab" aria-label="四年级 PEP 4A+4B 词汇选不同类与语境选词闯关">
    <div class="vc-overview-bar">
      <div class="vc-overview-copy">
        <span class="vc-pill">PEP 4A+4B 考场高频词汇 48 题 · 每轮 8 题闯关</span>
        <strong>已掌握 {{ masteredCount }}/{{ totalBankCount }} 题 · 已通关 {{ progress.roundsCompleted }} 轮</strong>
      </div>
      <button type="button" class="button secondary vc-redraw-btn" @click="drawNewRound()">
        <RotateCcw :size="15" aria-hidden="true" />
        <span>换一组 8 题</span>
      </button>
    </div>

    <div class="vc-filter-panel">
      <div class="vc-filter-row" role="group" aria-label="按册别筛选词汇题">
        <span class="vc-filter-label">册别：</span>
        <button
          type="button"
          class="vc-chip-btn"
          :class="{ active: termFilter === 'all' }"
          :aria-pressed="termFilter === 'all'"
          @click="selectTerm('all')"
        >
          全部（48）
        </button>
        <button
          type="button"
          class="vc-chip-btn"
          :class="{ active: termFilter === '4A' }"
          :aria-pressed="termFilter === '4A'"
          @click="selectTerm('4A')"
        >
          4A 上册（24）
        </button>
        <button
          type="button"
          class="vc-chip-btn"
          :class="{ active: termFilter === '4B' }"
          :aria-pressed="termFilter === '4B'"
          @click="selectTerm('4B')"
        >
          4B 下册（24）
        </button>
      </div>

      <div class="vc-filter-row" role="group" aria-label="按题型筛选词汇题">
        <span class="vc-filter-label">题型：</span>
        <button
          type="button"
          class="vc-chip-btn"
          :class="{ active: kindFilter === 'all' }"
          :aria-pressed="kindFilter === 'all'"
          @click="selectKind('all')"
        >
          混合闯关（{{ filteredPoolCount }}）
        </button>
        <button
          type="button"
          class="vc-chip-btn"
          :class="{ active: kindFilter === 'odd-one-out' }"
          :aria-pressed="kindFilter === 'odd-one-out'"
          @click="selectKind('odd-one-out')"
        >
          🔍 选不同类
        </button>
        <button
          type="button"
          class="vc-chip-btn"
          :class="{ active: kindFilter === 'context-pick' }"
          :aria-pressed="kindFilter === 'context-pick'"
          @click="selectKind('context-pick')"
        >
          ✏️ 语境选词
        </button>
      </div>
    </div>

    <p v-if="speechNotice" class="vc-notice" role="status">{{ speechNotice }}</p>

    <section class="panel vc-workspace" aria-live="polite">
      <div v-if="showSummary" class="vc-summary-card">
        <div class="vc-summary-head">
          <Sparkles :size="20" aria-hidden="true" />
          <h3>
            {{
              deckStats.wrongIds.length === 0
                ? '🌟 满分通关！四年级词汇分类与语境稳稳拿捏'
                : `本轮完成：答对 ${deckStats.correct} / ${deckStats.total} 题`
            }}
          </h3>
        </div>
        <p>
          {{
            deckStats.wrongIds.length === 0
              ? `累计已掌握 ${masteredCount}/${totalBankCount} 题，今日英语学习打卡已自动同步！`
              : `还有 ${deckStats.wrongIds.length} 道错题可以趁热再刷一遍，把词义和分类记牢。`
          }}
        </p>
        <div class="vc-summary-actions">
          <button type="button" class="button" @click="drawNewRound()">
            <Sparkles :size="16" aria-hidden="true" />
            <span>再来一轮 8 题闯关</span>
          </button>
          <button
            v-if="deckStats.wrongIds.length > 0"
            type="button"
            class="button secondary"
            @click="startRetryWrong"
          >
            错题重练（{{ deckStats.wrongIds.length }} 题）
          </button>
        </div>
      </div>

      <article v-else-if="currentQuestion" class="vc-question-box">
        <div class="vc-q-meta">
          <div class="vc-q-badges">
            <span class="vc-kind-badge" :class="currentQuestion.kind === 'odd-one-out' ? 'is-odd' : 'is-ctx'">
              {{ currentQuestion.kind === 'odd-one-out' ? '🔍 选出不同类' : '✏️ 语境选词' }}
            </span>
            <span class="vc-unit-badge">{{ currentQuestion.unitLabel }}</span>
            <strong class="vc-q-progress">
              {{ retryWrongIds ? '错题重练 · ' : '' }}第 {{ currentIndex + 1 }} / {{ activeList.length }} 题
            </strong>
          </div>

          <div class="vc-q-dots" role="group" aria-label="题号导航">
            <button
              v-for="(q, idx) in activeList"
              :key="q.id"
              type="button"
              class="vc-q-dot"
              :class="{
                current: idx === currentIndex,
                correct: answers[q.id] === q.answerIndex,
                wrong: answers[q.id] !== undefined && answers[q.id] !== q.answerIndex
              }"
              :aria-label="'跳到第 ' + (idx + 1) + ' 题'"
              @click="currentIndex = idx"
            >
              {{ idx + 1 }}
            </button>
          </div>
        </div>

        <div class="vc-prompt-row">
          <p class="vc-prompt-text">{{ currentQuestion.prompt }}</p>
          <button
            type="button"
            class="button secondary vc-speak-btn"
            :class="{ 'is-speaking': speakingKey === `prompt-${currentQuestion.id}` }"
            :aria-label="currentQuestion.kind === 'odd-one-out' ? '朗读四个候选单词' : '朗读题目句子'"
            @click="speakCurrentPrompt(currentQuestion)"
          >
            <Volume2 :size="16" aria-hidden="true" />
            <span>
              {{
                speakingKey === `prompt-${currentQuestion.id}`
                  ? '停止'
                  : currentQuestion.kind === 'odd-one-out'
                    ? '听单词读音'
                    : '听句子朗读'
              }}
            </span>
          </button>
        </div>

        <div class="vc-options-grid" role="group" aria-label="本题四个候选词">
          <button
            v-for="(opt, optIdx) in currentQuestion.options"
            :key="`${currentQuestion.id}-${opt}`"
            type="button"
            class="vc-option-btn"
            :class="{
              'is-correct': currentPicked !== undefined && optIdx === currentQuestion.answerIndex,
              'is-wrong': currentPicked === optIdx && optIdx !== currentQuestion.answerIndex
            }"
            :disabled="currentPicked !== undefined"
            @click="pickOption(currentQuestion, optIdx)"
          >
            <span class="vc-opt-letter">{{ String.fromCharCode(65 + optIdx) }}</span>
            <span class="vc-opt-body">
              <strong>{{ opt }}</strong>
              <small v-if="currentPicked !== undefined" class="vc-opt-meaning">
                {{ currentQuestion.optionMeanings[optIdx] }}
              </small>
            </span>
          </button>
        </div>

        <div
          v-if="currentPicked !== undefined"
          class="vc-feedback"
          :class="currentPicked === currentQuestion.answerIndex ? 'is-good' : 'is-warn'"
          role="status"
        >
          <strong>
            {{
              currentPicked === currentQuestion.answerIndex
                ? '✅ 答对啦！判断非常准确'
                : `💡 正确答案是 ${String.fromCharCode(65 + currentQuestion.answerIndex)}. ${currentQuestion.options[currentQuestion.answerIndex]}`
            }}
          </strong>

          <p v-if="currentQuestion.kind === 'odd-one-out'" class="vc-category-compare">
            分类对比：其余三项为「{{ currentQuestion.majorityCategory }}」，不同类项为「{{ currentQuestion.oddCategory }}」
          </p>
          <div v-else class="vc-resolved-box">
            <p class="vc-resolved-en">完整句：{{ currentQuestion.resolvedSentence }}</p>
            <p class="vc-resolved-zh">句意：{{ currentQuestion.zhSentence }}</p>
          </div>

          <p class="vc-explanation">{{ currentQuestion.explanation }}</p>

          <div class="vc-feedback-tools">
            <button
              v-if="currentQuestion.kind === 'context-pick'"
              type="button"
              class="button secondary vc-tool-btn"
              :class="{ 'is-speaking': speakingKey === `resolved-${currentQuestion.id}` }"
              @click="speakResolvedSentence(currentQuestion)"
            >
              <Volume2 :size="16" aria-hidden="true" />
              <span>{{ speakingKey === `resolved-${currentQuestion.id}` ? '停止朗读' : '朗读完整句' }}</span>
            </button>
            <button
              type="button"
              class="book-quick-btn vc-tool-btn"
              :class="{ done: isInVocab(currentQuestion.vocabTarget.en) }"
              :aria-pressed="isInVocab(currentQuestion.vocabTarget.en)"
              @click="
                emit('toggle-vocab', {
                  en: currentQuestion.vocabTarget.en,
                  zh: currentQuestion.vocabTarget.zh,
                  source: `词汇闯关 · ${currentQuestion.unitLabel}`
                })
              "
            >
              <Check v-if="isInVocab(currentQuestion.vocabTarget.en)" :size="15" aria-hidden="true" />
              <BookmarkPlus v-else :size="15" aria-hidden="true" />
              <span>
                {{
                  isInVocab(currentQuestion.vocabTarget.en)
                    ? `已收「${currentQuestion.vocabTarget.en}」`
                    : `收进生词宝盒（${currentQuestion.vocabTarget.en}）`
                }}
              </span>
            </button>
          </div>
        </div>

        <div class="vc-actions">
          <button
            v-if="currentPicked !== undefined"
            type="button"
            class="button"
            @click="goNextQuestion"
          >
            {{ currentIndex < activeList.length - 1 ? '下一题 →' : '查看本轮战绩' }}
          </button>
          <button
            v-if="allActiveAnswered && deckStats.wrongIds.length > 0"
            type="button"
            class="button secondary"
            @click="startRetryWrong"
          >
            错题重练（{{ deckStats.wrongIds.length }} 题）
          </button>
        </div>
      </article>
    </section>
  </section>
</template>

<style scoped>
.vc-lab {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}

.vc-overview-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  padding: 14px 18px;
  border-radius: 20px;
  background: var(--en-card-mint, linear-gradient(135deg, #e4fbf2 0%, #f3fbff 100%));
  border: 1.5px solid rgba(13, 148, 136, 0.24);
}

.vc-overview-copy {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.vc-pill {
  font-size: 13px;
  font-weight: 800;
  color: #065f46;
}

.vc-overview-copy strong {
  font-size: 16px;
  font-weight: 900;
  color: var(--star-ink, #1e2d48);
  font-variant-numeric: tabular-nums;
}

.vc-redraw-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  font-size: 14px;
}

.vc-filter-panel {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 14px;
  border-radius: 18px;
  background: var(--en-card-glass, rgba(255, 255, 255, 0.94));
  border: 1.5px solid rgba(116, 174, 222, 0.24);
}

.vc-filter-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.vc-filter-label {
  font-size: 13px;
  font-weight: 800;
  color: var(--star-ink-muted, #4b5f82);
}

.vc-chip-btn {
  min-height: 38px;
  padding: 6px 14px;
  border-radius: 999px;
  border: 1.5px solid rgba(116, 174, 222, 0.28);
  background: #f8fcff;
  color: var(--star-ink, #1e2d48);
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
}

.vc-chip-btn.active {
  background: linear-gradient(135deg, #dff9ef 0%, #e1f4ff 100%);
  border-color: #0d9488;
  color: #065f46;
}

.vc-notice {
  margin: 0;
  padding: 10px 14px;
  border-radius: 14px;
  background: #fff6e8;
  border: 1px solid rgba(180, 83, 9, 0.22);
  color: #7c4a12;
  font-size: 14px;
}

.vc-workspace {
  padding: 20px;
}

.vc-question-box {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.vc-q-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
}

.vc-q-badges {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.vc-kind-badge,
.vc-unit-badge {
  display: inline-flex;
  align-items: center;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 800;
}

.vc-kind-badge.is-odd {
  background: #f0ecff;
  color: #5b21b6;
}

.vc-kind-badge.is-ctx {
  background: #e2f7ee;
  color: #065f46;
}

.vc-unit-badge {
  background: #e7f6ff;
  color: #075985;
}

.vc-q-progress {
  font-size: 14px;
  color: var(--star-ink, #1e2d48);
  font-variant-numeric: tabular-nums;
}

.vc-q-dots {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.vc-q-dot {
  min-width: 36px;
  min-height: 36px;
  border-radius: 10px;
  border: 1.5px solid rgba(116, 174, 222, 0.3);
  background: #ffffff;
  color: var(--star-ink, #1e2d48);
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
}

.vc-q-dot.current {
  border-color: #0284c7;
  background: #e0f2fe;
  color: #075985;
}

.vc-q-dot.correct {
  border-color: #059669;
  background: #dcfce7;
  color: #065f46;
}

.vc-q-dot.wrong {
  border-color: #d97706;
  background: #ffedd5;
  color: #92400e;
}

.vc-prompt-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding: 16px;
  border-radius: 16px;
  background: linear-gradient(135deg, #f3fbff 0%, #f5fef9 100%);
  border: 1px solid rgba(116, 174, 222, 0.25);
}

.vc-prompt-text {
  margin: 0;
  font-size: 19px;
  font-weight: 800;
  line-height: 1.55;
  color: var(--star-ink, #1e2d48);
  flex: 1 1 240px;
}

.vc-speak-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  font-size: 14px;
  flex-shrink: 0;
}

.vc-speak-btn.is-speaking,
.vc-tool-btn.is-speaking {
  background: #dff7ec;
  border-color: #0d9488;
  color: #065f46;
}

.vc-options-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.vc-option-btn {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 56px;
  padding: 12px 14px;
  border-radius: 16px;
  border: 1.5px solid rgba(116, 174, 222, 0.3);
  background: #ffffff;
  color: var(--star-ink, #1e2d48);
  text-align: left;
  cursor: pointer;
  transition: background 0.14s ease, border-color 0.14s ease, transform 0.14s ease;
}

.vc-option-btn:hover:not(:disabled) {
  background: #f0f9ff;
  border-color: #0284c7;
  transform: translateY(-1px);
}

.vc-opt-letter {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 999px;
  background: #e7f6ff;
  color: #075985;
  font-size: 14px;
  font-weight: 900;
  flex-shrink: 0;
}

.vc-opt-body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.vc-opt-body strong {
  font-size: 17px;
  font-weight: 800;
}

.vc-opt-meaning {
  font-size: 13px;
  color: var(--star-ink-muted, #4b5f82);
}

.vc-option-btn.is-correct {
  background: #ecfdf5;
  border-color: #059669;
  color: #065f46;
}

.vc-option-btn.is-correct .vc-opt-letter {
  background: #059669;
  color: #ffffff;
}

.vc-option-btn.is-wrong {
  background: #fff4ed;
  border-color: #d97706;
  color: #92400e;
}

.vc-option-btn.is-wrong .vc-opt-letter {
  background: #d97706;
  color: #ffffff;
}

.vc-feedback {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px 16px;
  border-radius: 16px;
  font-size: 14px;
  line-height: 1.6;
}

.vc-feedback.is-good {
  background: #ecfdf5;
  border: 1px solid rgba(5, 150, 105, 0.3);
  color: #065f46;
}

.vc-feedback.is-warn {
  background: #fff7ed;
  border: 1px solid rgba(217, 119, 6, 0.32);
  color: #7c2d12;
}

.vc-category-compare,
.vc-resolved-en,
.vc-resolved-zh,
.vc-explanation {
  margin: 0;
}

.vc-category-compare,
.vc-resolved-en {
  font-weight: 800;
}

.vc-resolved-box {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.vc-feedback-tools,
.vc-actions,
.vc-summary-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 4px;
}

.vc-tool-btn {
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
}

.vc-summary-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 20px;
  border-radius: 18px;
  background: linear-gradient(135deg, #e4fbf2 0%, #f5fbff 100%);
  border: 1.5px solid rgba(4, 120, 87, 0.24);
}

.vc-summary-head {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #065f46;
}

.vc-summary-head h3,
.vc-summary-card p {
  margin: 0;
}

/* ==================== 暖纸护眼模式兼容 ==================== */
:global(body.eye-care) .vc-overview-bar,
:global(body.eye-care) .vc-summary-card {
  background: linear-gradient(135deg, #e7efde 0%, #f5eedb 100%);
  border-color: rgba(59, 94, 63, 0.3);
}

:global(body.eye-care) .vc-pill,
:global(body.eye-care) .vc-summary-head {
  color: #254129;
}

:global(body.eye-care) .vc-filter-panel,
:global(body.eye-care) .vc-option-btn,
:global(body.eye-care) .vc-q-dot {
  background: #fcf7eb;
  border-color: rgba(122, 92, 50, 0.24);
  color: #34291d;
}

:global(body.eye-care) .vc-chip-btn {
  background: #f5eedb;
  border-color: rgba(122, 92, 50, 0.24);
  color: #34291d;
}

:global(body.eye-care) .vc-chip-btn.active {
  background: #e1ebd4;
  border-color: #3b5e3f;
  color: #254129;
}

:global(body.eye-care) .vc-prompt-row {
  background: #f5eedc;
  border-color: rgba(122, 92, 50, 0.24);
}

:global(body.eye-care) .vc-kind-badge,
:global(body.eye-care) .vc-unit-badge,
:global(body.eye-care) .vc-opt-letter {
  background: #ede3ca;
  color: #4d3c23;
}

:global(body.eye-care) .vc-option-btn.is-correct,
:global(body.eye-care) .vc-feedback.is-good {
  background: #e7efde;
  border-color: #3b5e3f;
  color: #263d28;
}

:global(body.eye-care) .vc-option-btn.is-wrong,
:global(body.eye-care) .vc-feedback.is-warn {
  background: #f7e9d2;
  border-color: #a16207;
  color: #5c3a10;
}

@media (max-width: 599px) {
  .vc-workspace {
    padding: 14px;
  }
  .vc-options-grid {
    grid-template-columns: 1fr;
  }
  .vc-speak-btn,
  .vc-tool-btn,
  .vc-redraw-btn,
  .vc-actions .button,
  .vc-summary-actions .button {
    width: 100%;
    justify-content: center;
  }
}
</style>
