<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  CLASSICAL_TEXTS,
  evaluatePauseBreaks,
  formatClassicalBreaks,
  tokenizeClassicalText,
  type ClassicalGlossaryItem,
  type ClassicalPauseQuizItem,
  type ClassicalTextEntry
} from '../data/chineseClassicalTexts';
import { createChineseSpeaker } from '../utils/chineseSpeech';
import { attachDialogLightDismissFallback } from '../utils/dialogFallback';
import {
  playCelebrationSound,
  playMagicSound,
  playSoftNudgeSound,
  playTapSound
} from '../utils/soundEngine';
import '../styles/chinese-v12.css';

const props = defineProps<{
  open: boolean;
  completedIds: string[];
  activeChildName?: string;
}>();

const emit = defineEmits<{
  close: [];
  'complete-classical': [payload: { id: string; title: string; firstPass: boolean }];
}>();

type ClassicalTab = 'read' | 'pause' | 'quiz';

const dialogRef = ref<HTMLDialogElement | null>(null);
let cleanupDialogFallback: (() => void) | null = null;

const activeTextId = ref<string>(CLASSICAL_TEXTS[0]!.id);
const activeTab = ref<ClassicalTab>('read');
const mobileDrawerOpen = ref(false);
const showTranslation = ref(false);
const selectedGlossaryWord = ref<string>(CLASSICAL_TEXTS[0]!.glossaries[0]!.word);

/** 断句状态：key 为 pauseQuizItem.id，value 为用户选中的断句索引数组 */
const pauseSelections = ref<Record<string, number[]>>({});
/** 已点“检验断句”的句子 ID 集合 */
const pauseCheckedMap = ref<Record<string, boolean>>({});
/** 已完全答对的断句句子 ID 集合 */
const pausePassedMap = ref<Record<string, boolean>>({});

/** 文意闯关：key 为 question.id，value 为选中的选项索引 */
const quizSelections = ref<Record<string, number>>({});
/** 本次尝试防重发锁（切换孩子或重置练习时清空） */
const emittedThisAttempt = ref<Set<string>>(new Set());

watch(
  () => props.completedIds,
  () => {
    emittedThisAttempt.value = new Set();
  }
);

const speaker = createChineseSpeaker();
const speechSupported = computed(() => speaker.isSupported());
const isSpeaking = ref(false);

const completedSet = computed(() => new Set(props.completedIds));

const activeText = computed<ClassicalTextEntry>(
  () => CLASSICAL_TEXTS.find((item) => item.id === activeTextId.value) ?? CLASSICAL_TEXTS[0]!
);

const isActiveCompleted = computed(() => completedSet.value.has(activeText.value.id));

const completedCount = computed(
  () => CLASSICAL_TEXTS.filter((item) => completedSet.value.has(item.id)).length
);

const textTokens = computed(() =>
  tokenizeClassicalText(activeText.value.rawText, activeText.value.glossaries)
);

const activeGlossary = computed<ClassicalGlossaryItem>(() => {
  const found = activeText.value.glossaries.find(
    (item) => item.word === selectedGlossaryWord.value
  );
  return found ?? activeText.value.glossaries[0]!;
});

const pausePassedCount = computed(
  () => activeText.value.pauseQuiz.filter((p) => Boolean(pausePassedMap.value[p.id])).length
);

const allPausesPassed = computed(
  () =>
    activeText.value.pauseQuiz.length > 0 &&
    pausePassedCount.value === activeText.value.pauseQuiz.length
);

const quizAnsweredCount = computed(
  () =>
    activeText.value.comprehensionQuiz.filter(
      (q) => quizSelections.value[q.id] !== undefined
    ).length
);

const quizCorrectCount = computed(
  () =>
    activeText.value.comprehensionQuiz.filter(
      (q) => quizSelections.value[q.id] === q.answerIndex
    ).length
);

const allQuizAnswered = computed(
  () => quizAnsweredCount.value === activeText.value.comprehensionQuiz.length
);

const currentAttemptPassed = computed(
  () =>
    allQuizAnswered.value &&
    (quizCorrectCount.value === activeText.value.comprehensionQuiz.length ||
      (quizCorrectCount.value >= 2 && allPausesPassed.value))
);

const needsPauseToPass = computed(
  () =>
    allQuizAnswered.value &&
    quizCorrectCount.value === 2 &&
    !allPausesPassed.value
);

function stopSpeech(): void {
  speaker.stop();
  isSpeaking.value = false;
}

function toggleSpeakText(): void {
  if (isSpeaking.value) {
    stopSpeech();
    return;
  }
  playTapSound();
  const paragraphs = [
    activeText.value.title,
    ...activeText.value.sentences.map((s) => s.original)
  ];
  const ok = speaker.speakParagraphs(paragraphs, {
    rate: 0.88,
    onEnd: () => {
      isSpeaking.value = false;
    },
    onError: () => {
      isSpeaking.value = false;
    }
  });
  isSpeaking.value = ok;
}

function resetPracticeForText(entry: ClassicalTextEntry): void {
  selectedGlossaryWord.value = entry.glossaries[0]?.word ?? '';
  showTranslation.value = false;
  pauseSelections.value = {};
  pauseCheckedMap.value = {};
  pausePassedMap.value = {};
  quizSelections.value = {};
  emittedThisAttempt.value.delete(entry.id);
}

function selectText(entry: ClassicalTextEntry): void {
  playTapSound();
  stopSpeech();
  activeTextId.value = entry.id;
  activeTab.value = 'read';
  mobileDrawerOpen.value = false;
  resetPracticeForText(entry);
}

function switchTab(tab: ClassicalTab): void {
  playTapSound();
  if (tab !== 'read') {
    stopSpeech();
  }
  activeTab.value = tab;
}

function selectGlossary(item: ClassicalGlossaryItem): void {
  playTapSound();
  selectedGlossaryWord.value = item.word;
}

function toggleBreakSlot(item: ClassicalPauseQuizItem, breakIndex: number): void {
  playTapSound();
  const current = pauseSelections.value[item.id] ?? [];
  const next = current.includes(breakIndex)
    ? current.filter((idx) => idx !== breakIndex)
    : [...current, breakIndex].sort((a, b) => a - b);

  pauseSelections.value = {
    ...pauseSelections.value,
    [item.id]: next
  };
  // 修改断句后解除已核验态，方便孩子重新点击检验
  if (pauseCheckedMap.value[item.id]) {
    pauseCheckedMap.value = {
      ...pauseCheckedMap.value,
      [item.id]: false
    };
  }
}

function clearPauseSlots(item: ClassicalPauseQuizItem): void {
  playTapSound();
  pauseSelections.value = {
    ...pauseSelections.value,
    [item.id]: []
  };
  pauseCheckedMap.value = {
    ...pauseCheckedMap.value,
    [item.id]: false
  };
}

function getPauseEvaluation(item: ClassicalPauseQuizItem) {
  return evaluatePauseBreaks(pauseSelections.value[item.id] ?? [], item.correctBreaks);
}

function getSlotStatus(
  item: ClassicalPauseQuizItem,
  breakIndex: number
): 'idle' | 'marked' | 'correct' | 'wrong' | 'missed' {
  const selected = (pauseSelections.value[item.id] ?? []).includes(breakIndex);
  const checked = Boolean(pauseCheckedMap.value[item.id]);
  if (!checked) {
    return selected ? 'marked' : 'idle';
  }
  const isRequired = item.correctBreaks.includes(breakIndex);
  if (selected && isRequired) return 'correct';
  if (selected && !isRequired) return 'wrong';
  if (!selected && isRequired) return 'missed';
  return 'idle';
}

function maybeEmitClassicalComplete(): void {
  const text = activeText.value;
  if (!currentAttemptPassed.value) return;
  if (emittedThisAttempt.value.has(text.id)) return;
  emittedThisAttempt.value.add(text.id);
  playCelebrationSound();
  emit('complete-classical', {
    id: text.id,
    title: text.title,
    firstPass: !props.completedIds.includes(text.id)
  });
}

function checkPauseItem(item: ClassicalPauseQuizItem): void {
  pauseCheckedMap.value = {
    ...pauseCheckedMap.value,
    [item.id]: true
  };
  const result = getPauseEvaluation(item);
  if (result.exactMatch) {
    pausePassedMap.value = {
      ...pausePassedMap.value,
      [item.id]: true
    };
    playMagicSound();
    maybeEmitClassicalComplete();
  } else {
    playSoftNudgeSound();
  }
}

function chooseQuizOption(questionId: string, optIdx: number, answerIndex: number): void {
  if (quizSelections.value[questionId] !== undefined) return;
  quizSelections.value = {
    ...quizSelections.value,
    [questionId]: optIdx
  };
  if (optIdx === answerIndex) {
    playTapSound();
  } else {
    playSoftNudgeSound();
  }
  maybeEmitClassicalComplete();
}

function retryQuiz(): void {
  playTapSound();
  quizSelections.value = {};
  emittedThisAttempt.value.delete(activeText.value.id);
}

function goNextText(): void {
  const idx = CLASSICAL_TEXTS.findIndex((item) => item.id === activeText.value.id);
  const next = CLASSICAL_TEXTS[(idx + 1) % CLASSICAL_TEXTS.length];
  if (next) {
    selectText(next);
  }
}

function pickInitialText(): void {
  const firstUnread = CLASSICAL_TEXTS.find((item) => !completedSet.value.has(item.id));
  const target = firstUnread ?? CLASSICAL_TEXTS[0]!;
  activeTextId.value = target.id;
  activeTab.value = 'read';
  resetPracticeForText(target);
}

function syncDialogState(isOpen: boolean): void {
  const dialog = dialogRef.value;
  if (!dialog) return;
  if (isOpen) {
    mobileDrawerOpen.value = false;
    pickInitialText();
    if (!dialog.open) {
      dialog.showModal();
    }
  } else {
    stopSpeech();
    if (dialog.open) {
      dialog.close();
    }
  }
}

function handleDialogClose(): void {
  stopSpeech();
  if (props.open) {
    emit('close');
  }
}

function handleCloseClick(): void {
  playTapSound();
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
  cleanupDialogFallback?.();
  speaker.dispose();
});
</script>

<template>
  <dialog
    ref="dialogRef"
    class="v12-dialog"
    role="dialog"
    aria-modal="true"
    closedby="any"
    aria-labelledby="v12-cls-heading"
    @close="handleDialogClose"
  >
    <div class="v12-sheet">
      <header class="v12-header">
        <div class="v12-header-copy">
          <h2 id="v12-cls-heading">📜 小学必考小古文精读与断句闯关</h2>
          <p>
            <template v-if="activeChildName">{{ activeChildName }} 的古文书房 · </template>
            三至五年级课内必背 {{ CLASSICAL_TEXTS.length }} 篇 · 已通关 {{ completedCount }} / {{ CLASSICAL_TEXTS.length }} 篇
          </p>
        </div>
        <div class="v12-header-actions">
          <button
            type="button"
            class="v12-close-btn"
            aria-label="关闭小古文精读与断句弹窗"
            @click="handleCloseClick"
          >
            ✕ 关闭
          </button>
        </div>
      </header>

      <!-- 顶部三步学习导航 + 移动端篇目抽屉开关 -->
      <div class="v12-cls-top-bar">
        <div class="v12-cls-tab-row" role="tablist" aria-label="小古文精读三步骤">
          <button
            type="button"
            role="tab"
            class="v12-pill"
            :class="{ 'is-active': activeTab === 'read' }"
            :aria-selected="activeTab === 'read'"
            @click="switchTab('read')"
          >
            ① 点字精读
          </button>
          <button
            type="button"
            role="tab"
            class="v12-pill"
            :class="{ 'is-active': activeTab === 'pause' }"
            :aria-selected="activeTab === 'pause'"
            @click="switchTab('pause')"
          >
            ② 交互断句
            <span class="v12-badge v12-badge--mint">
              {{ pausePassedCount }}/{{ activeText.pauseQuiz.length }}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            class="v12-pill"
            :class="{ 'is-active': activeTab === 'quiz' }"
            :aria-selected="activeTab === 'quiz'"
            @click="switchTab('quiz')"
          >
            ③ 文意闯关
            <span class="v12-badge v12-badge--sky">
              {{ quizCorrectCount }}/{{ activeText.comprehensionQuiz.length }}
            </span>
          </button>
        </div>

        <button
          type="button"
          class="v12-btn v12-btn--ghost v12-cls-drawer-toggle"
          :aria-expanded="mobileDrawerOpen"
          @click="mobileDrawerOpen = !mobileDrawerOpen"
        >
          {{ mobileDrawerOpen ? '收起篇目 ▲' : `切换篇目（${CLASSICAL_TEXTS.length} 篇）▼` }}
        </button>
      </div>

      <div class="v12-cls-body">
        <!-- 左侧篇目导航 -->
        <aside
          class="v12-cls-sidebar"
          :class="{ 'is-open': mobileDrawerOpen }"
          aria-label="小学必考小古文篇目列表"
        >
          <button
            v-for="item in CLASSICAL_TEXTS"
            :key="item.id"
            type="button"
            class="v12-cls-item"
            :class="{ 'is-active': item.id === activeText.id }"
            @click="selectText(item)"
          >
            <div class="v12-cls-item-meta">
              <span class="v12-badge v12-badge--sky">{{ item.gradeLabel }}</span>
              <span v-if="completedSet.has(item.id)" class="v12-cls-stamp">印·已通关</span>
              <span v-else class="v12-badge v12-badge--amber">{{ item.themeTag }}</span>
            </div>
            <span class="v12-cls-item-title">《{{ item.title }}》</span>
          </button>
        </aside>

        <!-- 右侧三步主区 -->
        <section class="v12-cls-main" aria-label="小古文互动学习区">
          <!-- Tab 1：点字精读 -->
          <template v-if="activeTab === 'read'">
            <article class="v12-cls-paper">
              <div class="v12-cls-paper-head">
                <div>
                  <div class="v12-badge-row">
                    <span class="v12-badge v12-badge--sky">{{ activeText.gradeLabel }}必考</span>
                    <span class="v12-badge v12-badge--amber">{{ activeText.themeTag }}</span>
                    <span v-if="isActiveCompleted" class="v12-cls-stamp">🏅 已通关印章</span>
                  </div>
                  <h3 class="v12-cls-paper-title">《{{ activeText.title }}》</h3>
                  <p class="v12-cls-paper-source">出处：{{ activeText.source }}</p>
                </div>

                <div class="v12-cls-paper-actions">
                  <button
                    v-if="speechSupported"
                    type="button"
                    class="v12-btn"
                    :class="isSpeaking ? 'v12-btn--mint' : 'v12-btn--soft'"
                    @click="toggleSpeakText"
                  >
                    {{ isSpeaking ? '⏹ 停止朗读' : '🔊 朗读原文' }}
                  </button>
                  <button
                    type="button"
                    class="v12-btn v12-btn--amber"
                    :aria-pressed="showTranslation"
                    @click="showTranslation = !showTranslation"
                  >
                    {{ showTranslation ? '🙈 隐藏白话译文' : '📖 显示白话译文' }}
                  </button>
                </div>
              </div>

              <p class="v12-cls-prose">
                <template v-for="(seg, sIdx) in textTokens" :key="`${activeText.id}-tok-${sIdx}`">
                  <button
                    v-if="seg.glossary"
                    type="button"
                    class="v12-cls-word-btn"
                    :class="{ 'is-selected': activeGlossary.word === seg.glossary.word }"
                    @click="selectGlossary(seg.glossary)"
                  >
                    {{ seg.text }}
                  </button>
                  <span v-else>{{ seg.text }}</span>
                </template>
              </p>

              <p class="v12-cls-hint-line">
                ✨ 点击正文里带虚线下划线的重点字词，立刻查看古义与古今异义对比！
              </p>
            </article>

            <!-- 重点词条弹出释义卡 -->
            <div class="v12-cls-glossary-pop" aria-live="polite">
              <div class="v12-cls-glossary-head">
                <div>
                  <span class="v12-cls-glossary-word">{{ activeGlossary.word }}</span>
                  <span class="v12-cls-glossary-pinyin">{{ activeGlossary.pinyin }}</span>
                </div>
                <span class="v12-badge v12-badge--mint">重点实词 / 虚词精解</span>
              </div>
              <p class="v12-cls-glossary-meaning">📌 古义释义：{{ activeGlossary.meaning }}</p>
              <p class="v12-cls-glossary-modern">💡 古今异义与记忆提示：{{ activeGlossary.modernNote }}</p>

              <div class="v12-cls-glossary-chips" role="group" aria-label="本篇全部重点字词">
                <button
                  v-for="item in activeText.glossaries"
                  :key="`${activeText.id}-g-${item.word}`"
                  type="button"
                  class="v12-cls-chip"
                  :class="{ 'is-active': activeGlossary.word === item.word }"
                  @click="selectGlossary(item)"
                >
                  {{ item.word }}
                </button>
              </div>
            </div>

            <!-- 逐句读音与白话译文（可切换显隐） -->
            <div v-if="showTranslation" class="v12-cls-sentences-box">
              <h4>🏮 逐句朗读重点与白话译文</h4>
              <div
                v-for="(sen, idx) in activeText.sentences"
                :key="`${activeText.id}-sen-${idx}`"
                class="v12-cls-sentence-item"
              >
                <p class="v12-cls-sentence-orig">{{ sen.original }}</p>
                <p class="v12-cls-sentence-pinyin">🎵 朗读拼音重点：{{ sen.pinyinFocus }}</p>
                <p class="v12-cls-sentence-trans">💬 白话译文：{{ sen.translation }}</p>
              </div>
            </div>

            <div style="display: flex; justify-content: flex-end; gap: 10px; flex-wrap: wrap;">
              <button
                type="button"
                class="v12-btn v12-btn--primary"
                @click="switchTab('pause')"
              >
                下一步：进入交互断句 →
              </button>
            </div>
          </template>

          <!-- Tab 2：交互断句 -->
          <template v-else-if="activeTab === 'pause'">
            <div class="v12-badge-row">
              <span class="v12-badge v12-badge--sky">《{{ activeText.title }}》高频断句考点</span>
              <span class="v12-badge v12-badge--mint">
                已通过 {{ pausePassedCount }} / {{ activeText.pauseQuiz.length }} 句
              </span>
            </div>

            <article
              v-for="(pItem, pIdx) in activeText.pauseQuiz"
              :key="pItem.id"
              class="v12-cls-pause-card"
            >
              <div class="v12-cls-pause-head">
                <strong>
                  第 {{ pIdx + 1 }} 句：点击字与字之间的虚线槽，标出正确的朗读停顿（共
                  {{ pItem.correctBreaks.length }} 处）
                </strong>
                <span
                  v-if="pausePassedMap[pItem.id]"
                  class="v12-badge v12-badge--mint"
                >
                  ✓ 断句精准通关
                </span>
              </div>

              <div class="v12-cls-pause-stream" role="group" :aria-label="`第 ${pIdx + 1} 句断句互动区`">
                <span
                  v-for="(ch, cIdx) in pItem.plainChars.split('')"
                  :key="`${pItem.id}-ch-${cIdx}`"
                  class="v12-cls-pause-unit"
                >
                  <span class="v12-cls-char-tile">{{ ch }}</span>
                  <button
                    v-if="cIdx < pItem.plainChars.length - 1"
                    type="button"
                    class="v12-cls-slot-btn"
                    :class="{
                      'is-marked': getSlotStatus(pItem, cIdx + 1) === 'marked',
                      'is-correct': getSlotStatus(pItem, cIdx + 1) === 'correct',
                      'is-wrong': getSlotStatus(pItem, cIdx + 1) === 'wrong',
                      'is-missed': getSlotStatus(pItem, cIdx + 1) === 'missed'
                    }"
                    :aria-label="`在“${ch}”和“${pItem.plainChars[cIdx + 1]}”之间添加或取消断句停顿`"
                    :aria-pressed="(pauseSelections[pItem.id] ?? []).includes(cIdx + 1)"
                    @click="toggleBreakSlot(pItem, cIdx + 1)"
                  >
                    {{
                      getSlotStatus(pItem, cIdx + 1) === 'idle'
                        ? '·'
                        : '/'
                    }}
                  </button>
                </span>
              </div>

              <div class="v12-cls-pause-actions">
                <button
                  type="button"
                  class="v12-btn v12-btn--primary"
                  @click="checkPauseItem(pItem)"
                >
                  ✅ 检验断句
                </button>
                <button
                  type="button"
                  class="v12-btn v12-btn--ghost"
                  @click="clearPauseSlots(pItem)"
                >
                  清空重画
                </button>
              </div>

              <div
                v-if="pauseCheckedMap[pItem.id]"
                class="v12-cls-pause-feedback"
                :class="getPauseEvaluation(pItem).exactMatch ? 'is-ok' : 'is-retry'"
              >
                <strong v-if="getPauseEvaluation(pItem).exactMatch">
                  🎉 太棒了！断句一处不差，朗读节奏拿捏得稳稳的！
                </strong>
                <strong v-else>
                  💡 还差一点点！绿色为断对位置，红色为多断，黄色虚线为漏断，再调整试试看：
                </strong>
                <p>📌 标准断句：{{ formatClassicalBreaks(pItem.plainChars, pItem.correctBreaks) }}</p>
                <p>🧭 断句口诀：{{ pItem.explain }}</p>
              </div>
            </article>

            <div style="display: flex; justify-content: space-between; gap: 10px; flex-wrap: wrap;">
              <button
                type="button"
                class="v12-btn v12-btn--ghost"
                @click="switchTab('read')"
              >
                ← 回看原文与释义
              </button>
              <button
                type="button"
                class="v12-btn v12-btn--primary"
                @click="switchTab('quiz')"
              >
                下一步：文意闯关（3 题）→
              </button>
            </div>
          </template>

          <!-- Tab 3：文意闯关 -->
          <template v-else>
            <div class="v12-badge-row">
              <span class="v12-badge v12-badge--sky">《{{ activeText.title }}》文意闯关</span>
              <span class="v12-badge v12-badge--violet">
                全对，或答对 ≥ 2 题且完成断句即可点亮通关印章
              </span>
            </div>

            <div class="v12-cls-quiz-list">
              <article
                v-for="(q, qIdx) in activeText.comprehensionQuiz"
                :key="q.id"
                class="v12-cls-quiz-card"
              >
                <div class="v12-badge-row">
                  <span class="v12-badge v12-badge--amber">第 {{ qIdx + 1 }} 题 · {{ q.kindLabel }}</span>
                  <span
                    v-if="quizSelections[q.id] === q.answerIndex"
                    class="v12-badge v12-badge--mint"
                  >
                    ✓ 答对啦
                  </span>
                </div>

                <p class="v12-cls-quiz-prompt">{{ q.prompt }}</p>

                <div class="v12-cls-opt-list">
                  <button
                    v-for="(opt, optIdx) in q.options"
                    :key="`${q.id}-opt-${optIdx}`"
                    type="button"
                    class="v12-cls-opt-btn"
                    :disabled="quizSelections[q.id] !== undefined"
                    :class="{
                      'is-correct':
                        quizSelections[q.id] !== undefined && optIdx === q.answerIndex,
                      'is-wrong':
                        quizSelections[q.id] === optIdx && optIdx !== q.answerIndex
                    }"
                    @click="chooseQuizOption(q.id, optIdx, q.answerIndex)"
                  >
                    <span class="v12-cls-opt-letter">{{ ['A', 'B', 'C'][optIdx] }}</span>
                    <span>{{ opt }}</span>
                  </button>
                </div>

                <div
                  v-if="quizSelections[q.id] !== undefined"
                  class="v12-cls-pause-feedback"
                  :class="quizSelections[q.id] === q.answerIndex ? 'is-ok' : 'is-retry'"
                >
                  <p>
                    <strong>
                      {{
                        quizSelections[q.id] === q.answerIndex
                          ? '🌟 回答正确！'
                          : `💡 正确选项是 ${['A', 'B', 'C'][q.answerIndex]} 项。`
                      }}
                    </strong>
                    {{ q.explain }}
                  </p>
                </div>
              </article>
            </div>

            <!-- 闯关结果条 -->
            <div v-if="currentAttemptPassed" class="v12-cls-pass-banner">
              <div>
                <strong>🏆 恭喜通关《{{ activeText.title }}》！已为你盖上小古文通关印章！</strong>
                <p style="margin: 4px 0 0; font-size: 0.86rem;">
                  文意答对 {{ quizCorrectCount }} / {{ activeText.comprehensionQuiz.length }} 题 · 断句完成
                  {{ pausePassedCount }} / {{ activeText.pauseQuiz.length }} 句
                </p>
              </div>
              <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                <button
                  type="button"
                  class="v12-btn v12-btn--primary"
                  @click="goNextText"
                >
                  精读下一篇 →
                </button>
                <button
                  type="button"
                  class="v12-btn v12-btn--ghost"
                  @click="retryQuiz"
                >
                  再闯一遍
                </button>
              </div>
            </div>

            <div v-else-if="needsPauseToPass" class="v12-cls-pass-banner is-nudge">
              <div>
                <strong>✨ 文意已答对 2 题！再完成「交互断句」就能马上通关领星星啦！</strong>
                <p style="margin: 4px 0 0; font-size: 0.86rem;">
                  也可以点击「再闯一遍」冲刺文意 3 题满分直接通关。
                </p>
              </div>
              <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                <button
                  type="button"
                  class="v12-btn v12-btn--primary"
                  @click="switchTab('pause')"
                >
                  去完成交互断句 →
                </button>
                <button
                  type="button"
                  class="v12-btn v12-btn--ghost"
                  @click="retryQuiz"
                >
                  再闯一遍
                </button>
              </div>
            </div>

            <div v-else-if="allQuizAnswered" class="v12-cls-pass-banner is-nudge">
              <div>
                <strong>🌱 本轮答对 {{ quizCorrectCount }} / {{ activeText.comprehensionQuiz.length }} 题，回去看看重点字词再试一次吧！</strong>
              </div>
              <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                <button
                  type="button"
                  class="v12-btn v12-btn--soft"
                  @click="switchTab('read')"
                >
                  回看点字精读
                </button>
                <button
                  type="button"
                  class="v12-btn v12-btn--primary"
                  @click="retryQuiz"
                >
                  重新文意闯关
                </button>
              </div>
            </div>
          </template>
        </section>
      </div>
    </div>
  </dialog>
</template>
