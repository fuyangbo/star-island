<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  ArrowLeft,
  BookmarkPlus,
  Check,
  CheckCircle2,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX
} from 'lucide-vue-next';
import { triggerStarMoment } from '../../../../packages/shared/src/starMoment.ts';
import { markCrossAppTaskDone } from '../../../../packages/shared/src/crossAppCheckin.ts';
import { localDate } from '../domain';
import { hasVocabItem, type EnglishVocabItem } from '../vocabBox';
import {
  ENGLISH_SENTENCE_ORDER_BANK,
  evaluateSentenceOrder,
  filterSentenceOrderBank,
  markSentenceOrderRoundCompleted,
  pickSentenceOrderDeck,
  readExamSuiteProgress,
  recordSentenceOrderProgress,
  type ExamSuiteProgress,
  type ExamTermFilter,
  type SentenceOrderEvaluation,
  type SentenceOrderItem,
  type SentenceOrderKindFilter,
  type SentencePunctuation
} from '../englishExamSuite';

const props = defineProps<{
  childId?: string;
  vocabItems?: EnglishVocabItem[];
}>();

const emit = defineEmits<{
  'toggle-vocab': [payload: { en: string; zh: string; source?: string }];
}>();

// ==================== 筛选与轮次状态 ====================
const termFilter = ref<ExamTermFilter>('all');
const kindFilter = ref<SentenceOrderKindFilter>('all');
const deckMode = ref<'quick6' | 'all'>('quick6');
const deck = ref<SentenceOrderItem[]>(pickSentenceOrderDeck('all', 'all', 6));
const currentIndex = ref(0);
const showRoundSummary = ref(false);
const roundRecorded = ref(false);
const roundPassedMap = ref<Record<string, boolean>>({});

// 单题词卡排句交互状态（严格使用 scrambledWords 索引，兼容重复单词）
const pickedIndices = ref<number[]>([]);
const capitalizeFirst = ref(false);
const pickedPunct = ref<SentencePunctuation | ''>('');
const currentEval = ref<SentenceOrderEvaluation | null>(null);

// 持久化进度（按 childId 隔离）
const progress = ref<ExamSuiteProgress>(readExamSuiteProgress(props.childId));

// ==================== Web Speech en-US 安全封装 ====================
const speechSupported = computed(
  () =>
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
);
const speakingId = ref('');
const speechNotice = ref('');
let speechSeq = 0;

function stopSpeech() {
  speechSeq += 1;
  speakingId.value = '';
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // 忽略部分浏览器清理异常
    }
  }
}

function speakStandardSentence(item: SentenceOrderItem) {
  speechNotice.value = '';
  if (speakingId.value === item.id) {
    stopSpeech();
    return;
  }
  stopSpeech();
  if (!speechSupported.value) {
    speechNotice.value = '当前浏览器暂不支持英语语音朗读，可直接大声跟读标准答案句。';
    return;
  }
  const seq = speechSeq;
  try {
    const utterance = new SpeechSynthesisUtterance(item.audioText);
    utterance.lang = 'en-US';
    utterance.rate = 0.85;
    speakingId.value = item.id;
    utterance.onend = () => {
      if (seq === speechSeq) speakingId.value = '';
    };
    utterance.onerror = () => {
      if (seq === speechSeq) {
        speakingId.value = '';
        speechNotice.value = '语音朗读暂未就绪，请稍后再试一次。';
      }
    };
    window.speechSynthesis.speak(utterance);
  } catch {
    if (seq === speechSeq) {
      speakingId.value = '';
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

// ==================== 派生状态 ====================
const filteredPool = computed(() =>
  filterSentenceOrderBank(termFilter.value, kindFilter.value)
);

const currentItem = computed<SentenceOrderItem | undefined>(
  () => deck.value[currentIndex.value] ?? deck.value[0]
);

const pickedWordsRaw = computed<string[]>(() => {
  const item = currentItem.value;
  if (!item) return [];
  return pickedIndices.value
    .map((idx) => item.scrambledWords[idx])
    .filter((w): w is string => typeof w === 'string');
});

const pickedWordsFormatted = computed<string[]>(() =>
  pickedWordsRaw.value.map((word, idx) => {
    if (idx === 0 && capitalizeFirst.value && word.length > 0) {
      return word.charAt(0).toUpperCase() + word.slice(1);
    }
    return word;
  })
);

const firstWordAlreadyUpper = computed(() => {
  const w = pickedWordsRaw.value[0] ?? '';
  return w.length > 0 && w.charAt(0) >= 'A' && w.charAt(0) <= 'Z';
});

const isFirstWordCapitalized = computed(
  () => firstWordAlreadyUpper.value || (pickedWordsRaw.value.length > 0 && capitalizeFirst.value)
);

const allCardsPlaced = computed(
  () =>
    Boolean(currentItem.value) &&
    pickedIndices.value.length === (currentItem.value?.scrambledWords.length ?? 0)
);

const canCheckSentence = computed(
  () => allCardsPlaced.value && pickedPunct.value !== ''
);

const masteredCount = computed(() => progress.value.masteredSentenceIds.length);
const totalBankCount = ENGLISH_SENTENCE_ORDER_BANK.length;

const roundStats = computed(() => {
  const total = deck.value.length;
  let checked = 0;
  let passed = 0;
  for (const item of deck.value) {
    if (roundPassedMap.value[item.id] !== undefined) {
      checked += 1;
      if (roundPassedMap.value[item.id]) passed += 1;
    }
  }
  return { total, checked, passed };
});

const punctuationOptions: readonly { value: SentencePunctuation; label: string; hint: string }[] = [
  { value: '.', label: '.', hint: '句号（陈述句）' },
  { value: '?', label: '?', hint: '问号（疑问句）' },
  { value: '!', label: '!', hint: '感叹号（感叹句）' }
];

// ==================== 交互方法 ====================
function resetQuestionWorkspace() {
  stopSpeech();
  speechNotice.value = '';
  pickedIndices.value = [];
  capitalizeFirst.value = false;
  pickedPunct.value = '';
  currentEval.value = null;
}

function rebuildDeck(
  nextTerm: ExamTermFilter = termFilter.value,
  nextKind: SentenceOrderKindFilter = kindFilter.value,
  nextMode: 'quick6' | 'all' = deckMode.value
) {
  termFilter.value = nextTerm;
  kindFilter.value = nextKind;
  deckMode.value = nextMode;

  const pool = filterSentenceOrderBank(nextTerm, nextKind);
  deck.value =
    nextMode === 'all' ? [...pool] : pickSentenceOrderDeck(nextTerm, nextKind, Math.min(6, pool.length));
  currentIndex.value = 0;
  showRoundSummary.value = false;
  roundRecorded.value = false;
  roundPassedMap.value = {};
  resetQuestionWorkspace();
}

function isCardPicked(cardIndex: number): boolean {
  return pickedIndices.value.includes(cardIndex);
}

function pickCard(cardIndex: number) {
  if (currentEval.value || isCardPicked(cardIndex)) return;
  pickedIndices.value = [...pickedIndices.value, cardIndex];
}

function removePickedAt(slotIndex: number) {
  if (currentEval.value) return;
  const next = [...pickedIndices.value];
  next.splice(slotIndex, 1);
  pickedIndices.value = next;
  if (next.length === 0) {
    capitalizeFirst.value = false;
  }
}

function undoLastWord() {
  if (currentEval.value || pickedIndices.value.length === 0) return;
  const next = pickedIndices.value.slice(0, -1);
  pickedIndices.value = next;
  if (next.length === 0) {
    capitalizeFirst.value = false;
  }
}

function clearAndReorder() {
  if (currentEval.value) return;
  pickedIndices.value = [];
  capitalizeFirst.value = false;
  pickedPunct.value = '';
}

function toggleCapitalizeFirst() {
  if (currentEval.value || pickedIndices.value.length === 0 || firstWordAlreadyUpper.value) return;
  capitalizeFirst.value = !capitalizeFirst.value;
}

function selectPunctuation(punct: SentencePunctuation) {
  if (currentEval.value) return;
  pickedPunct.value = punct;
}

function checkSentence() {
  const item = currentItem.value;
  if (!item || !canCheckSentence.value) return;
  const evaluation = evaluateSentenceOrder(item, pickedWordsFormatted.value, pickedPunct.value);
  currentEval.value = evaluation;

  const prevPassed = roundPassedMap.value[item.id];
  roundPassedMap.value = {
    ...roundPassedMap.value,
    [item.id]: Boolean(prevPassed || evaluation.allCorrect)
  };
  progress.value = recordSentenceOrderProgress(
    props.childId,
    item.id,
    evaluation.allCorrect,
    localDate()
  );

  if (evaluation.allCorrect) {
    triggerStarMoment({
      tier: 'tap',
      message: '词序、大写、标点三项全绿通关！'
    });
  }

  const allChecked =
    deck.value.length > 0 &&
    deck.value.every((q) => roundPassedMap.value[q.id] !== undefined);
  if (allChecked && !roundRecorded.value) {
    roundRecorded.value = true;
    progress.value = markSentenceOrderRoundCompleted(props.childId, localDate());
    if (roundStats.value.passed >= Math.ceil(deck.value.length * 0.6)) {
      markCrossAppTaskDone(props.childId, 'english-lab', localDate());
    }
  }
}

function adjustCurrentSentence() {
  stopSpeech();
  currentEval.value = null;
}

function jumpToQuestion(idx: number) {
  if (idx < 0 || idx >= deck.value.length || idx === currentIndex.value) return;
  currentIndex.value = idx;
  resetQuestionWorkspace();
}

function goNextQuestion() {
  if (currentIndex.value < deck.value.length - 1) {
    currentIndex.value += 1;
    resetQuestionWorkspace();
  } else {
    stopSpeech();
    showRoundSummary.value = true;
    if (roundStats.value.passed >= Math.ceil(deck.value.length * 0.6)) {
      markCrossAppTaskDone(props.childId, 'english-lab', localDate());
    }
    triggerStarMoment({
      tier: 'task',
      message:
        roundStats.value.passed === roundStats.value.total
          ? `连词成句 & 句型转换满分通关（${roundStats.value.passed}/${roundStats.value.total}）！`
          : `完成本轮排句训练（通关 ${roundStats.value.passed}/${roundStats.value.total} 题）！`
    });
  }
}

function isInVocab(word: string): boolean {
  return hasVocabItem(props.vocabItems ?? [], word);
}

watch(
  () => props.childId,
  (nextId) => {
    stopSpeech();
    progress.value = readExamSuiteProgress(nextId);
    rebuildDeck(termFilter.value, kindFilter.value, deckMode.value);
  }
);
</script>

<template>
  <section class="v15-so-lab" aria-label="PEP 4A+4B 连词成句与句型转换词卡工坊">
    <!-- 顶部筛选条 -->
    <section class="panel v15-so-toolbar" aria-label="学期与题型筛选">
      <div class="v15-so-toolbar-top">
        <div>
          <span class="v15-so-pill">零键盘点选排句 · 词序 + 大写 + 标点三项体检</span>
          <h2 class="v15-so-title">连词成句 &amp; 句型转换词卡工坊（4A+4B · 30 题）</h2>
        </div>
        <div class="v15-so-stats">
          <span class="v15-so-stat">本轮通关 {{ roundStats.passed }}/{{ roundStats.total }}</span>
          <span class="v15-so-stat is-mint">累计掌握 {{ masteredCount }}/{{ totalBankCount }}</span>
        </div>
      </div>

      <div class="v15-so-filter-row">
        <div class="v15-so-chips" role="group" aria-label="按学期筛选">
          <button
            type="button"
            class="v15-so-chip"
            :class="{ active: termFilter === 'all' }"
            :aria-pressed="termFilter === 'all'"
            @click="rebuildDeck('all', kindFilter, deckMode)"
          >
            全部 4A+4B（30 题）
          </button>
          <button
            type="button"
            class="v15-so-chip"
            :class="{ active: termFilter === '4A' }"
            :aria-pressed="termFilter === '4A'"
            @click="rebuildDeck('4A', kindFilter, deckMode)"
          >
            4A 上册（15 题）
          </button>
          <button
            type="button"
            class="v15-so-chip"
            :class="{ active: termFilter === '4B' }"
            :aria-pressed="termFilter === '4B'"
            @click="rebuildDeck('4B', kindFilter, deckMode)"
          >
            4B 下册（15 题）
          </button>
        </div>

        <div class="v15-so-chips" role="group" aria-label="按题型筛选">
          <button
            type="button"
            class="v15-so-chip"
            :class="{ active: kindFilter === 'all' }"
            :aria-pressed="kindFilter === 'all'"
            @click="rebuildDeck(termFilter, 'all', deckMode)"
          >
            全部题型
          </button>
          <button
            type="button"
            class="v15-so-chip"
            :class="{ active: kindFilter === 'order' }"
            :aria-pressed="kindFilter === 'order'"
            @click="rebuildDeck(termFilter, 'order', deckMode)"
          >
            🧩 连词成句（18 题）
          </button>
          <button
            type="button"
            class="v15-so-chip"
            :class="{ active: kindFilter === 'transform' }"
            :aria-pressed="kindFilter === 'transform'"
            @click="rebuildDeck(termFilter, 'transform', deckMode)"
          >
            🔄 句型转换（12 题）
          </button>
        </div>

        <div class="v15-so-chips" role="group" aria-label="练题模式">
          <button
            type="button"
            class="v15-so-chip is-accent"
            :class="{ active: deckMode === 'quick6' }"
            :aria-pressed="deckMode === 'quick6'"
            @click="rebuildDeck(termFilter, kindFilter, 'quick6')"
          >
            🔥 6 题快练
          </button>
          <button
            type="button"
            class="v15-so-chip"
            :class="{ active: deckMode === 'all' }"
            :aria-pressed="deckMode === 'all'"
            @click="rebuildDeck(termFilter, kindFilter, 'all')"
          >
            📘 顺序全刷（{{ filteredPool.length }} 题）
          </button>
        </div>
      </div>
    </section>

    <p v-if="speechNotice" class="v15-so-notice" role="status">{{ speechNotice }}</p>

    <!-- 轮次总结卡 -->
    <section v-if="showRoundSummary" class="panel v15-so-summary" aria-live="polite">
      <h3>
        {{
          roundStats.passed === roundStats.total
            ? '🌟 太棒了！本轮连词成句 & 句型转换全部通关！'
            : `本轮完成：通关 ${roundStats.passed} / ${roundStats.total} 题`
        }}
      </h3>
      <p>
        累计已攻克 {{ masteredCount }} / {{ totalBankCount }} 道四年级高频句型题；养成“看词序 → 查首字母大写 → 选句尾标点”三步好习惯，考场书写稳拿满分！
      </p>
      <div class="v15-so-summary-actions">
        <button
          type="button"
          class="button"
          @click="rebuildDeck(termFilter, kindFilter, 'quick6')"
        >
          <Sparkles :size="16" aria-hidden="true" />
          <span>再抽 6 题新卡组</span>
        </button>
        <button
          type="button"
          class="button secondary"
          @click="rebuildDeck(termFilter, kindFilter, deckMode)"
        >
          <RotateCcw :size="16" aria-hidden="true" />
          <span>重练本轮</span>
        </button>
      </div>
    </section>

    <!-- 做题主工坊 -->
    <section v-else-if="currentItem" class="panel v15-so-workspace" aria-live="polite">
      <div class="v15-so-head">
        <div class="v15-so-meta-tags">
          <span class="v15-so-unit-badge">{{ currentItem.unitLabel }}</span>
          <span class="v15-so-kind-badge" :class="{ 'is-transform': currentItem.kind === 'transform' }">
            {{ currentItem.kind === 'transform' ? `句型转换 · ${currentItem.transformLabel}` : '连词成句' }}
          </span>
          <strong class="v15-so-index">第 {{ currentIndex + 1 }} / {{ deck.length }} 题</strong>
        </div>

        <div class="v15-so-dots" role="group" aria-label="题目进度切换">
          <button
            v-for="(item, idx) in deck"
            :key="item.id"
            type="button"
            class="v15-so-dot"
            :class="{
              current: idx === currentIndex,
              passed: roundPassedMap[item.id] === true,
              tried: roundPassedMap[item.id] === false
            }"
            :aria-label="'第 ' + (idx + 1) + ' 题'"
            @click="jumpToQuestion(idx)"
          >
            {{ idx + 1 }}
          </button>
        </div>
      </div>

      <!-- 题目要求与句型转换原句 -->
      <div class="v15-so-prompt-box">
        <p class="v15-so-prompt-zh">{{ currentItem.promptZh }}</p>
        <div v-if="currentItem.sourceSentence" class="v15-so-source-box">
          <span class="v15-so-source-label">原句：</span>
          <strong>{{ currentItem.sourceSentence }}</strong>
        </div>
      </div>

      <!-- 上方句子槽（点已选词卡可退回） -->
      <div class="v15-so-tray-card">
        <div class="v15-so-tray-head">
          <span class="v15-so-tray-label">你的句子槽（点击已选词卡可退回）</span>
          <div class="v15-so-tray-tools">
            <button
              type="button"
              class="v15-so-tool-btn is-cap"
              :class="{ active: isFirstWordCapitalized }"
              :disabled="Boolean(currentEval) || pickedIndices.length === 0 || firstWordAlreadyUpper"
              :aria-pressed="isFirstWordCapitalized"
              @click="toggleCapitalizeFirst"
            >
              <span>Aa 首词大写</span>
              <small>{{ isFirstWordCapitalized ? '已开启' : '点我大写' }}</small>
            </button>
            <button
              type="button"
              class="v15-so-tool-btn"
              :disabled="Boolean(currentEval) || pickedIndices.length === 0"
              @click="undoLastWord"
            >
              <ArrowLeft :size="15" aria-hidden="true" />
              <span>退一词</span>
            </button>
            <button
              type="button"
              class="v15-so-tool-btn"
              :disabled="Boolean(currentEval) || (pickedIndices.length === 0 && !pickedPunct)"
              @click="clearAndReorder"
            >
              <RotateCcw :size="15" aria-hidden="true" />
              <span>重排</span>
            </button>
          </div>
        </div>

        <div class="v15-so-tray" role="region" aria-label="已选句子词槽">
          <span v-if="pickedIndices.length === 0" class="v15-so-placeholder">
            依次点击下方词卡排入这里，再选句尾标点…
          </span>
          <button
            v-for="(word, slotIdx) in pickedWordsFormatted"
            :key="`slot-${slotIdx}-${pickedIndices[slotIdx]}`"
            type="button"
            class="v15-so-placed-chip"
            :class="{
              'is-first': slotIdx === 0,
              'is-locked': Boolean(currentEval)
            }"
            :disabled="Boolean(currentEval)"
            :aria-label="'退回单词 ' + word"
            @click="removePickedAt(slotIdx)"
          >
            <span>{{ word }}</span>
          </button>
          <span
            v-if="pickedPunct"
            class="v15-so-punct-slot is-filled"
            aria-label="已选句尾标点"
          >
            {{ pickedPunct }}
          </span>
          <span v-else class="v15-so-punct-slot" aria-hidden="true">□</span>
        </div>
      </div>

      <!-- 下方待选词卡池 -->
      <div class="v15-so-pool-block">
        <span class="v15-so-sub-label">点击词卡移入句子槽（共 {{ currentItem.scrambledWords.length }} 张词卡）</span>
        <div class="v15-so-pool" role="group" aria-label="待选单词词卡">
          <button
            v-for="(word, cardIdx) in currentItem.scrambledWords"
            :key="`${currentItem.id}-card-${cardIdx}`"
            type="button"
            class="v15-so-word-card"
            :class="{ used: isCardPicked(cardIdx) }"
            :disabled="Boolean(currentEval) || isCardPicked(cardIdx)"
            @click="pickCard(cardIdx)"
          >
            {{ word }}
          </button>
        </div>
      </div>

      <!-- 句末显式标点选择 -->
      <div class="v15-so-punct-block">
        <span class="v15-so-sub-label">选择句尾标点（必选）</span>
        <div class="v15-so-punct-group" role="group" aria-label="选择句尾标点">
          <button
            v-for="opt in punctuationOptions"
            :key="opt.value"
            type="button"
            class="v15-so-punct-btn"
            :class="{ active: pickedPunct === opt.value }"
            :aria-pressed="pickedPunct === opt.value"
            :disabled="Boolean(currentEval)"
            @click="selectPunctuation(opt.value)"
          >
            <strong class="v15-so-punct-symbol">{{ opt.label }}</strong>
            <span>{{ opt.hint }}</span>
          </button>
        </div>
      </div>

      <!-- 提交检查按钮（提交前不展示朗读与解析，严格防剧透） -->
      <div v-if="!currentEval" class="v15-so-submit-row">
        <button
          type="button"
          class="button v15-so-check-btn"
          :disabled="!canCheckSentence"
          @click="checkSentence"
        >
          <CheckCircle2 :size="18" aria-hidden="true" />
          <span>
            {{
              !allCardsPlaced
                ? `还差 ${currentItem.scrambledWords.length - pickedIndices.length} 张词卡未排入`
                : !pickedPunct
                  ? '请先选择句尾标点（. / ? / !）'
                  : '检查句子'
            }}
          </span>
        </button>
      </div>

      <!-- 交卷后：三项体检 + 正确读音（严格防剧透，仅提交后展示）+ 语法小口诀 -->
      <div
        v-else
        class="v15-so-feedback"
        :class="currentEval.allCorrect ? 'is-good' : 'is-warn'"
        role="status"
      >
        <div class="v15-so-feedback-head">
          <strong>{{ currentEval.summaryFeedback }}</strong>
          <div class="v15-so-feedback-btns">
            <button
              type="button"
              class="button secondary v15-so-mini-btn"
              :class="{ 'is-speaking': speakingId === currentItem.id }"
              @click="speakStandardSentence(currentItem)"
            >
              <VolumeX v-if="speakingId === currentItem.id" :size="16" aria-hidden="true" />
              <Volume2 v-else :size="16" aria-hidden="true" />
              <span>{{ speakingId === currentItem.id ? '停止朗读' : '🔊 听正确读音' }}</span>
            </button>
            <button
              type="button"
              class="book-quick-btn v15-so-mini-btn"
              :class="{ done: isInVocab(currentItem.vocabTarget.en) }"
              :aria-pressed="isInVocab(currentItem.vocabTarget.en)"
              @click="
                emit('toggle-vocab', {
                  en: currentItem.vocabTarget.en,
                  zh: currentItem.vocabTarget.zh,
                  source: `连词成句 · ${currentItem.unitLabel}`
                })
              "
            >
              <Check v-if="isInVocab(currentItem.vocabTarget.en)" :size="15" aria-hidden="true" />
              <BookmarkPlus v-else :size="15" aria-hidden="true" />
              <span>{{ isInVocab(currentItem.vocabTarget.en) ? '已收宝盒' : '+ 宝盒' }}</span>
            </button>
          </div>
        </div>

        <div class="v15-so-checks-grid">
          <div class="v15-so-check-item" :class="currentEval.orderOk ? 'is-pass' : 'is-fail'">
            <strong>{{ currentEval.orderOk ? '✅ ① 词序正确' : '💡 ① 词序待调整' }}</strong>
            <p>{{ currentEval.orderFeedback }}</p>
          </div>
          <div class="v15-so-check-item" :class="currentEval.capitalOk ? 'is-pass' : 'is-fail'">
            <strong>{{ currentEval.capitalOk ? '✅ ② 句首大写达标' : '💡 ② 句首需大写' }}</strong>
            <p>{{ currentEval.capitalFeedback }}</p>
          </div>
          <div class="v15-so-check-item" :class="currentEval.punctuationOk ? 'is-pass' : 'is-fail'">
            <strong>{{ currentEval.punctuationOk ? '✅ ③ 句尾标点准确' : '💡 ③ 标点待核对' }}</strong>
            <p>{{ currentEval.punctuationFeedback }}</p>
          </div>
        </div>

        <div class="v15-so-answer-card">
          <p class="v15-so-answer-en">
            <span>标准示范句：</span>
            <strong>{{ currentEval.expectedSentence }}</strong>
          </p>
          <p class="v15-so-rule"><strong>📘 语法小口诀：</strong>{{ currentItem.grammarRule }}</p>
          <p class="v15-so-cap-tip"><strong>✍️ 书写提醒：</strong>{{ currentItem.capitalTip }}</p>
        </div>

        <div class="v15-so-next-row">
          <button
            v-if="!currentEval.allCorrect"
            type="button"
            class="button secondary"
            @click="adjustCurrentSentence"
          >
            <RotateCcw :size="16" aria-hidden="true" />
            <span>重新调整本题</span>
          </button>
          <button type="button" class="button" @click="goNextQuestion">
            <span>{{ currentIndex < deck.length - 1 ? '下一题 →' : '查看本轮小结' }}</span>
          </button>
        </div>
      </div>
    </section>
  </section>
</template>

<style scoped>
.v15-so-lab {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.v15-so-toolbar,
.v15-so-workspace,
.v15-so-summary {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 20px;
}

.v15-so-toolbar-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
}

.v15-so-pill,
.v15-so-unit-badge {
  display: inline-flex;
  align-items: center;
  padding: 4px 12px;
  border-radius: 999px;
  background: #e4f5ff;
  color: #075985;
  font-size: 12px;
  font-weight: 800;
}

.v15-so-title {
  margin: 6px 0 0;
  font-size: 20px;
  color: var(--star-ink, #1e2d48);
}

.v15-so-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.v15-so-stat {
  padding: 6px 12px;
  border-radius: 999px;
  background: #eef6ff;
  color: #1e40af;
  font-size: 13px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}

.v15-so-stat.is-mint {
  background: #dcfce7;
  color: #065f46;
}

.v15-so-filter-row {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px dashed rgba(116, 174, 222, 0.28);
}

.v15-so-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.v15-so-chip {
  min-height: 44px;
  padding: 6px 14px;
  border-radius: 999px;
  border: 1.5px solid rgba(116, 174, 222, 0.3);
  background: #ffffff;
  color: var(--star-ink, #1e2d48);
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
  transition: background 0.14s ease, border-color 0.14s ease;
}

.v15-so-chip.active {
  background: linear-gradient(135deg, #dff9ef 0%, #e4f5ff 100%);
  border-color: #0d9488;
  color: #065f46;
}

.v15-so-chip.is-accent.active {
  background: linear-gradient(135deg, #e0f2fe 0%, #ede9fe 100%);
  border-color: #4a5fe0;
  color: #2f45a8;
}

.v15-so-notice {
  margin: 0;
  padding: 10px 14px;
  border-radius: 12px;
  background: #fff6e8;
  border: 1px solid rgba(180, 83, 9, 0.25);
  color: #7c4a12;
  font-size: 14px;
  font-weight: 700;
}

.v15-so-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
}

.v15-so-meta-tags {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.v15-so-kind-badge {
  padding: 4px 10px;
  border-radius: 999px;
  background: #dcfce7;
  color: #065f46;
  font-size: 12px;
  font-weight: 800;
}

.v15-so-kind-badge.is-transform {
  background: #f3e8ff;
  color: #6b21a8;
}

.v15-so-index {
  font-size: 14px;
  color: var(--star-ink, #1e2d48);
}

.v15-so-dots {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.v15-so-dot {
  min-width: 38px;
  min-height: 38px;
  border-radius: 10px;
  border: 1.5px solid rgba(116, 174, 222, 0.3);
  background: #ffffff;
  color: var(--star-ink, #1e2d48);
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
}

.v15-so-dot.passed {
  background: #dcfce7;
  border-color: #059669;
  color: #065f46;
}

.v15-so-dot.tried {
  background: #fef3c7;
  border-color: #d97706;
  color: #92400e;
}

.v15-so-dot.current {
  background: #eef2ff;
  border-color: #4a5fe0;
  color: #2f45a8;
  box-shadow: 0 0 0 2px rgba(74, 95, 224, 0.16);
}

.v15-so-prompt-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px 16px;
  border-radius: 16px;
  background: linear-gradient(135deg, #f0fdf8 0%, #eff8ff 100%);
  border: 1.5px solid rgba(13, 148, 136, 0.22);
}

.v15-so-prompt-zh {
  margin: 0;
  font-size: 18px;
  font-weight: 900;
  color: var(--star-ink, #1e2d48);
}

.v15-so-source-box {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 6px;
  padding: 8px 12px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.9);
  border: 1px dashed rgba(107, 33, 168, 0.3);
  font-size: 15px;
  color: #4c1d95;
}

.v15-so-source-label {
  font-size: 13px;
  font-weight: 800;
  color: #6b21a8;
}

.v15-so-tray-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 16px;
  border-radius: 18px;
  background: #f8fcff;
  border: 1.5px solid rgba(116, 174, 222, 0.32);
}

.v15-so-tray-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}

.v15-so-tray-label,
.v15-so-sub-label {
  font-size: 13px;
  font-weight: 800;
  color: var(--star-ink-muted, #4b5f82);
}

.v15-so-tray-tools {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.v15-so-tool-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 40px;
  padding: 0 12px;
  border-radius: 12px;
  border: 1.5px solid rgba(116, 174, 222, 0.32);
  background: #ffffff;
  color: var(--star-ink, #1e2d48);
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
}

.v15-so-tool-btn small {
  font-size: 11px;
  font-weight: 700;
  opacity: 0.85;
}

.v15-so-tool-btn.is-cap.active {
  background: linear-gradient(135deg, #dcfce7 0%, #e0f2fe 100%);
  border-color: #0d9488;
  color: #065f46;
}

.v15-so-tool-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.v15-so-tray {
  min-height: 64px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 12px 14px;
  border-radius: 14px;
  background: #ffffff;
  border: 2px dashed rgba(13, 148, 136, 0.34);
}

.v15-so-placeholder {
  font-size: 14px;
  color: var(--star-ink-muted, #64748b);
}

.v15-so-placed-chip {
  min-height: 44px;
  padding: 6px 14px;
  border-radius: 12px;
  border: 1.5px solid #0d9488;
  background: linear-gradient(135deg, #e2fbf1 0%, #e7f6ff 100%);
  color: #065f46;
  font-size: 17px;
  font-weight: 800;
  cursor: pointer;
  transition: transform 0.12s ease;
}

.v15-so-placed-chip.is-first {
  border-color: #4a5fe0;
  box-shadow: 0 3px 10px rgba(74, 95, 224, 0.14);
}

.v15-so-placed-chip.is-locked {
  cursor: default;
}

.v15-so-punct-slot {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 36px;
  min-height: 44px;
  padding: 0 8px;
  border-radius: 10px;
  border: 1.5px dashed rgba(116, 174, 222, 0.48);
  color: #94a3b8;
  font-size: 18px;
  font-weight: 900;
}

.v15-so-punct-slot.is-filled {
  border-style: solid;
  border-color: #0284c7;
  background: #e0f2fe;
  color: #075985;
}

.v15-so-pool-block,
.v15-so-punct-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.v15-so-pool {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.v15-so-word-card {
  min-height: 48px;
  padding: 8px 18px;
  border-radius: 14px;
  border: 1.5px solid rgba(116, 174, 222, 0.36);
  background: #ffffff;
  color: var(--star-ink, #1e2d48);
  font-size: 17px;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 3px 8px rgba(30, 45, 72, 0.06);
  transition: transform 0.12s ease, border-color 0.12s ease, background 0.12s ease;
}

.v15-so-word-card:hover:not(:disabled) {
  background: #f0f9ff;
  border-color: #0d9488;
  transform: translateY(-1px);
}

.v15-so-word-card.used {
  opacity: 0.32;
  border-style: dashed;
  box-shadow: none;
  cursor: not-allowed;
}

.v15-so-punct-group {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.v15-so-punct-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 48px;
  padding: 8px 12px;
  border-radius: 14px;
  border: 1.5px solid rgba(116, 174, 222, 0.32);
  background: #ffffff;
  color: var(--star-ink, #1e2d48);
  font-size: 14px;
  font-weight: 800;
  cursor: pointer;
}

.v15-so-punct-symbol {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 999px;
  background: #e4f5ff;
  color: #075985;
  font-size: 18px;
}

.v15-so-punct-btn.active {
  background: linear-gradient(135deg, #e0f2fe 0%, #dcfce7 100%);
  border-color: #0d9488;
  color: #065f46;
}

.v15-so-punct-btn.active .v15-so-punct-symbol {
  background: #0d9488;
  color: #ffffff;
}

.v15-so-submit-row {
  display: flex;
  justify-content: flex-start;
  padding-top: 4px;
}

.v15-so-check-btn {
  min-height: 48px;
  gap: 8px;
}

.v15-so-feedback {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  border-radius: 16px;
  border: 1.5px solid rgba(5, 150, 105, 0.3);
  background: linear-gradient(135deg, #ecfdf5 0%, #f0f9ff 100%);
}

.v15-so-feedback.is-warn {
  border-color: rgba(217, 119, 6, 0.35);
  background: linear-gradient(135deg, #fff7ed 0%, #fffbeb 100%);
}

.v15-so-feedback-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
}

.v15-so-feedback-head > strong {
  font-size: 16px;
  color: var(--star-ink, #1e2d48);
}

.v15-so-feedback-btns {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.v15-so-mini-btn {
  min-height: 42px;
  padding: 0 12px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
}

.v15-so-checks-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.v15-so-check-item {
  padding: 10px 12px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.92);
  border: 1px solid rgba(116, 174, 222, 0.24);
}

.v15-so-check-item.is-pass {
  border-color: rgba(5, 150, 105, 0.32);
}

.v15-so-check-item.is-fail {
  border-color: rgba(217, 119, 6, 0.4);
}

.v15-so-check-item strong {
  display: block;
  font-size: 13px;
  margin-bottom: 4px;
}

.v15-so-check-item p {
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
  color: var(--star-ink-muted, #4b5f82);
}

.v15-so-answer-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px 14px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.94);
}

.v15-so-answer-en,
.v15-so-rule,
.v15-so-cap-tip {
  margin: 0;
  font-size: 14px;
  line-height: 1.6;
  color: var(--star-ink, #1e2d48);
}

.v15-so-answer-en strong {
  font-size: 17px;
  color: #065f46;
}

.v15-so-next-row,
.v15-so-summary-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.v15-so-next-row .button,
.v15-so-summary-actions .button {
  min-height: 44px;
  gap: 6px;
}

/* ==================== 暖纸护眼模式适配 ==================== */
:global(body.eye-care) .v15-so-chip,
:global(body.eye-care) .v15-so-dot,
:global(body.eye-care) .v15-so-tool-btn,
:global(body.eye-care) .v15-so-word-card,
:global(body.eye-care) .v15-so-punct-btn,
:global(body.eye-care) .v15-so-tray,
:global(body.eye-care) .v15-so-check-item,
:global(body.eye-care) .v15-so-answer-card {
  background: #fcf7eb;
  border-color: rgba(122, 92, 50, 0.26);
  color: #34291d;
}

:global(body.eye-care) .v15-so-prompt-box,
:global(body.eye-care) .v15-so-tray-card {
  background: #f5eedb;
  border-color: rgba(122, 92, 50, 0.24);
}

:global(body.eye-care) .v15-so-chip.active,
:global(body.eye-care) .v15-so-placed-chip,
:global(body.eye-care) .v15-so-punct-btn.active,
:global(body.eye-care) .v15-so-tool-btn.is-cap.active,
:global(body.eye-care) .v15-so-feedback {
  background: #e7efde;
  border-color: #3b5e3f;
  color: #254129;
}

:global(body.eye-care) .v15-so-feedback.is-warn {
  background: #f7e9d2;
  border-color: #a16207;
  color: #5c3a10;
}

:global(body.eye-care) .v15-so-pill,
:global(body.eye-care) .v15-so-unit-badge,
:global(body.eye-care) .v15-so-stat,
:global(body.eye-care) .v15-so-punct-symbol {
  background: #efe5cc;
  color: #4d3c23;
}

/* ==================== 响应式断点：768px / 390px ==================== */
@media (max-width: 767px) {
  .v15-so-checks-grid {
    grid-template-columns: 1fr;
  }
  .v15-so-punct-group {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 599px) {
  .v15-so-toolbar,
  .v15-so-workspace,
  .v15-so-summary {
    padding: 16px 14px;
  }
  .v15-so-check-btn,
  .v15-so-next-row .button,
  .v15-so-summary-actions .button {
    width: 100%;
    justify-content: center;
  }
}
</style>
