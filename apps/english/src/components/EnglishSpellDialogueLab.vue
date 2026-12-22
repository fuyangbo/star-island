<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  MessageSquareText,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX
} from 'lucide-vue-next';
import { triggerStarMoment } from '../../../../packages/shared/src/starMoment.ts';
import { markCrossAppTaskDone } from '../../../../packages/shared/src/crossAppCheckin.ts';
import { localDate } from '../domain';
import {
  buildDialogueFullLines,
  dialoguePassages,
  evaluateDialogueSubmission,
  markSpellRoundCompleted,
  pickSpellRound,
  readSpellDialogueProgress,
  recordDialogueCompletion,
  recordSpellQuestionResult,
  spellGroupMetas,
  spellQuestions,
  splitWordUnderline,
  type DialogueEvaluation,
  type DialoguePassage,
  type SpellDialogueProgress,
  type SpellGradeFilter,
  type SpellQuestion
} from '../englishSpellDialogue';

export type SpellDialogueSection = 'spell' | 'dialogue';

const props = defineProps<{
  childId?: string;
  initialSection?: SpellDialogueSection;
}>();

const activeSection = ref<SpellDialogueSection>(props.initialSection ?? 'spell');

watch(
  () => props.initialSection,
  (next) => {
    if (next) {
      stopSpeech();
      activeSection.value = next;
    }
  }
);

// ==================== 进度状态（按 childId 隔离） ====================
const progress = ref<SpellDialogueProgress>(readSpellDialogueProgress(props.childId));

// ==================== Web Speech en-US 朗读控制 ====================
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

function speakSequence(key: string, lines: string[], rate = 0.86) {
  speechNotice.value = '';
  const cleaned = lines.map((line) => line.trim()).filter(Boolean);
  if (!cleaned.length) return;
  if (speakingKey.value === key) {
    stopSpeech();
    return;
  }
  stopSpeech();
  if (!speechSupported.value) {
    speechNotice.value = '当前浏览器暂不支持英语语音朗读，可直接对照音标与解析练习。';
    return;
  }
  const seq = speechSeq;
  speakingKey.value = key;

  const speakAt = (idx: number) => {
    if (seq !== speechSeq) return;
    if (idx >= cleaned.length) {
      speakingKey.value = '';
      return;
    }
    try {
      const utterance = new SpeechSynthesisUtterance(cleaned[idx]!);
      utterance.lang = 'en-US';
      utterance.rate = rate;
      utterance.onend = () => {
        if (seq !== speechSeq) return;
        speakAt(idx + 1);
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
  };

  speakAt(0);
}

function speakWord(word: string) {
  speakSequence(`word:${word}`, [word], 0.8);
}

function speakSpellWords(q: SpellQuestion) {
  speakSequence(`spell:${q.id}`, q.speakWords, 0.8);
}

function speakDialogue(dialogue: DialoguePassage) {
  const lines = buildDialogueFullLines(dialogue);
  speakSequence(`dialogue:${dialogue.id}`, lines, 0.88);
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

// ==================== 板块 A：Let's spell 语音辨音状态 ====================
type SpellDeckMode = 'quick10' | 'all' | 'wrong';

const spellGradeFilter = ref<SpellGradeFilter>('all');
const spellDeckMode = ref<SpellDeckMode>('quick10');
const spellDeck = ref<SpellQuestion[]>(pickSpellRound('all', 10));
const spellAnswers = ref<Record<string, number>>({});
const spellCurrentIndex = ref(0);
const spellShowSummary = ref(false);
const spellRoundRecorded = ref(false);
const spellRulesOpen = ref(false);

const spellFilteredPool = computed<SpellQuestion[]>(() =>
  spellGradeFilter.value === 'all'
    ? spellQuestions
    : spellQuestions.filter((q) => q.grade === spellGradeFilter.value)
);

const spellWrongPool = computed<SpellQuestion[]>(() => {
  const wrongSet = new Set(progress.value.spellWrongIds);
  return spellFilteredPool.value.filter((q) => wrongSet.has(q.id));
});

const spellFilteredGroups = computed(() =>
  spellGradeFilter.value === 'all'
    ? spellGroupMetas
    : spellGroupMetas.filter((g) => g.grade === spellGradeFilter.value)
);

const spellCurrentQuestion = computed<SpellQuestion | undefined>(
  () => spellDeck.value[spellCurrentIndex.value] ?? spellDeck.value[0]
);

const spellCurrentPicked = computed<number | undefined>(() =>
  spellCurrentQuestion.value ? spellAnswers.value[spellCurrentQuestion.value.id] : undefined
);

const spellRoundStats = computed(() => {
  let answered = 0;
  let correct = 0;
  const wrongIds: string[] = [];
  for (const q of spellDeck.value) {
    const picked = spellAnswers.value[q.id];
    if (picked !== undefined) {
      answered += 1;
      if (picked === q.answerIndex) correct += 1;
      else wrongIds.push(q.id);
    }
  }
  const total = spellDeck.value.length;
  return {
    answered,
    correct,
    wrongIds,
    total,
    accuracy: answered > 0 ? Math.round((correct / answered) * 100) : 0
  };
});

const spellMasteredCount = computed(() => progress.value.spellCorrectIds.length);
const spellTotalCount = spellQuestions.length;

function rebuildSpellDeck(
  nextGrade: SpellGradeFilter = spellGradeFilter.value,
  nextMode: SpellDeckMode = spellDeckMode.value
) {
  stopSpeech();
  speechNotice.value = '';
  spellGradeFilter.value = nextGrade;
  spellDeckMode.value = nextMode;

  const pool =
    nextGrade === 'all'
      ? spellQuestions
      : spellQuestions.filter((q) => q.grade === nextGrade);

  if (nextMode === 'wrong') {
    const wrongSet = new Set(progress.value.spellWrongIds);
    const wrongList = pool.filter((q) => wrongSet.has(q.id));
    if (wrongList.length > 0) {
      spellDeck.value = wrongList;
    } else {
      spellDeckMode.value = 'quick10';
      spellDeck.value = pickSpellRound(nextGrade, Math.min(10, pool.length));
    }
  } else if (nextMode === 'all') {
    spellDeck.value = [...pool];
  } else {
    spellDeck.value = pickSpellRound(nextGrade, Math.min(10, pool.length));
  }

  spellAnswers.value = {};
  spellCurrentIndex.value = 0;
  spellShowSummary.value = false;
  spellRoundRecorded.value = false;
}

function answerSpellQuestion(q: SpellQuestion, optionIndex: number) {
  if (spellAnswers.value[q.id] !== undefined) return;
  spellAnswers.value = {
    ...spellAnswers.value,
    [q.id]: optionIndex
  };
  const isRight = optionIndex === q.answerIndex;
  progress.value = recordSpellQuestionResult(props.childId, q.id, isRight, localDate());
  if (isRight) {
    triggerStarMoment({ tier: 'tap', message: '语音辨音答对啦！' });
  }

  const allDone =
    spellDeck.value.length > 0 &&
    spellDeck.value.every((item) => spellAnswers.value[item.id] !== undefined);
  if (allDone && !spellRoundRecorded.value) {
    spellRoundRecorded.value = true;
    progress.value = markSpellRoundCompleted(props.childId, localDate());
    markCrossAppTaskDone(props.childId, 'english-lab', localDate());
  }
}

function goNextSpellQuestion() {
  stopSpeech();
  if (spellCurrentIndex.value < spellDeck.value.length - 1) {
    spellCurrentIndex.value += 1;
  } else {
    spellShowSummary.value = true;
    const stats = spellRoundStats.value;
    markCrossAppTaskDone(props.childId, 'english-lab', localDate());
    triggerStarMoment({
      tier: 'task',
      message:
        stats.wrongIds.length === 0
          ? `Let's spell 满分通关（${stats.correct}/${stats.total}）！`
          : `完成一轮语音辨音（${stats.correct}/${stats.total}）！`
    });
  }
}

function retryCurrentSpellWrong() {
  const wrongIds = spellRoundStats.value.wrongIds;
  if (!wrongIds.length) return;
  stopSpeech();
  const wrongSet = new Set(wrongIds);
  spellDeck.value = spellDeck.value.filter((q) => wrongSet.has(q.id));
  spellAnswers.value = {};
  spellCurrentIndex.value = 0;
  spellShowSummary.value = false;
  spellRoundRecorded.value = false;
}

// ==================== 板块 B：5 选 5 情景补全对话状态 ====================
const dialogueGradeFilter = ref<SpellGradeFilter>('all');
const activeDialogueId = ref<string>(dialoguePassages[0]!.id);
const blankSelections = ref<(number | null)[]>([null, null, null, null, null]);
const activeBlankIndex = ref<number>(0);
const dialogueEval = ref<DialogueEvaluation | null>(null);

const filteredDialogues = computed<DialoguePassage[]>(() =>
  dialogueGradeFilter.value === 'all'
    ? dialoguePassages
    : dialoguePassages.filter((d) => d.grade === dialogueGradeFilter.value)
);

const activeDialogue = computed<DialoguePassage>(
  () =>
    dialoguePassages.find((d) => d.id === activeDialogueId.value) ??
    filteredDialogues.value[0] ??
    dialoguePassages[0]!
);

const filledBlanksCount = computed(
  () => blankSelections.value.filter((v) => v !== null).length
);

const allBlanksFilled = computed(
  () => filledBlanksCount.value === activeDialogue.value.answerIndices.length
);

const dialogueCompletedCount = computed(() => progress.value.dialogueCompletedIds.length);

function findOptionPlacedBlank(optionIndex: number): number {
  return blankSelections.value.findIndex((val) => val === optionIndex);
}

function selectDialogueGrade(nextGrade: SpellGradeFilter) {
  stopSpeech();
  dialogueGradeFilter.value = nextGrade;
  const list =
    nextGrade === 'all'
      ? dialoguePassages
      : dialoguePassages.filter((d) => d.grade === nextGrade);
  if (list.length > 0 && !list.some((d) => d.id === activeDialogueId.value)) {
    selectDialogue(list[0]!.id);
  }
}

function selectDialogue(dialogueId: string) {
  stopSpeech();
  speechNotice.value = '';
  activeDialogueId.value = dialogueId;
  blankSelections.value = [null, null, null, null, null];
  activeBlankIndex.value = 0;
  dialogueEval.value = null;
}

function handleBlankSlotClick(blankIdx: number) {
  if (dialogueEval.value) return;
  if (blankSelections.value[blankIdx] !== null) {
    // 点击已填句子撤回重选，并聚焦到该空位
    const next = [...blankSelections.value];
    next[blankIdx] = null;
    blankSelections.value = next;
    activeBlankIndex.value = blankIdx;
    return;
  }
  activeBlankIndex.value = blankIdx;
}

function handleCandidateClick(optionIdx: number) {
  if (dialogueEval.value) return;
  const placedAt = findOptionPlacedBlank(optionIdx);
  if (placedAt !== -1) {
    // 再次点击已选候选句可撤回并定位到那个空位
    const next = [...blankSelections.value];
    next[placedAt] = null;
    blankSelections.value = next;
    activeBlankIndex.value = placedAt;
    return;
  }

  let targetBlank = activeBlankIndex.value;
  if (targetBlank < 0 || targetBlank >= 5 || blankSelections.value[targetBlank] !== null) {
    const firstEmpty = blankSelections.value.findIndex((v) => v === null);
    if (firstEmpty === -1) return;
    targetBlank = firstEmpty;
  }

  const next = [...blankSelections.value];
  next[targetBlank] = optionIdx;
  blankSelections.value = next;

  // 自动跳到下一个尚未填写的空位
  const nextEmpty = next.findIndex((v, idx) => idx > targetBlank && v === null);
  if (nextEmpty !== -1) {
    activeBlankIndex.value = nextEmpty;
  } else {
    const wrapEmpty = next.findIndex((v) => v === null);
    activeBlankIndex.value = wrapEmpty !== -1 ? wrapEmpty : targetBlank;
  }
}

function clearDialogueSelections() {
  stopSpeech();
  blankSelections.value = [null, null, null, null, null];
  activeBlankIndex.value = 0;
  dialogueEval.value = null;
}

function submitDialogue() {
  if (!allBlanksFilled.value || dialogueEval.value) return;
  const result = evaluateDialogueSubmission(activeDialogue.value, blankSelections.value);
  dialogueEval.value = result;
  progress.value = recordDialogueCompletion(
    props.childId,
    activeDialogue.value.id,
    result.correctCount,
    result.total,
    localDate()
  );
  markCrossAppTaskDone(props.childId, 'english-lab', localDate());
  triggerStarMoment({
    tier: result.allCorrect ? 'task' : 'tap',
    message: result.allCorrect
      ? `情景补全对话满分（${result.correctCount}/${result.total}）！`
      : `完成情景对话（答对 ${result.correctCount}/${result.total} 空）！`
  });
}

function goNextDialogue() {
  const list = filteredDialogues.value;
  if (!list.length) return;
  const idx = list.findIndex((d) => d.id === activeDialogue.value.id);
  const nextItem = list[(idx + 1) % list.length];
  if (nextItem) {
    selectDialogue(nextItem.id);
  }
}

function getBlankResult(blankIdx: number) {
  return dialogueEval.value?.results[blankIdx] ?? null;
}

function switchSection(next: SpellDialogueSection) {
  if (activeSection.value === next) return;
  stopSpeech();
  speechNotice.value = '';
  activeSection.value = next;
}

// ==================== 切换孩子时自动重置做题态并重载进度 ====================
watch(
  () => props.childId,
  (nextId) => {
    stopSpeech();
    speechNotice.value = '';
    progress.value = readSpellDialogueProgress(nextId);
    spellAnswers.value = {};
    spellCurrentIndex.value = 0;
    spellShowSummary.value = false;
    spellRoundRecorded.value = false;
    spellDeck.value = pickSpellRound(spellGradeFilter.value, 10);
    spellDeckMode.value = 'quick10';
    blankSelections.value = [null, null, null, null, null];
    activeBlankIndex.value = 0;
    dialogueEval.value = null;
  }
);
</script>

<template>
  <section class="v14-lab" aria-label="四年级 4A+4B 语音辨音与情景补全对话专练">
    <div class="v14-section-bar" role="tablist" aria-label="四年级考场提分专练切换">
      <button
        type="button"
        role="tab"
        class="v14-section-tab"
        :class="{ active: activeSection === 'spell' }"
        :aria-selected="activeSection === 'spell'"
        @click="switchSection('spell')"
      >
        <span>🔤 Let's spell 语音辨音（36 题）</span>
        <small>已会 {{ spellMasteredCount }}/{{ spellTotalCount }}</small>
      </button>
      <button
        type="button"
        role="tab"
        class="v14-section-tab"
        :class="{ active: activeSection === 'dialogue' }"
        :aria-selected="activeSection === 'dialogue'"
        @click="switchSection('dialogue')"
      >
        <span>💬 5 选 5 情景补全对话（12 篇）</span>
        <small>已练 {{ dialogueCompletedCount }}/{{ dialoguePassages.length }}</small>
      </button>
    </div>

    <p v-if="speechNotice" class="v14-notice" role="status">{{ speechNotice }}</p>

    <!-- ==================== 板块 A：PEP 4A+4B Let's spell 语音辨音 ==================== -->
    <template v-if="activeSection === 'spell'">
      <section class="panel v14-rule-card" aria-label="PEP 4A+4B 12 组必考语音规律速查">
        <button
          type="button"
          class="v14-rule-toggle"
          :aria-expanded="spellRulesOpen"
          @click="spellRulesOpen = !spellRulesOpen"
        >
          <div>
            <span class="v14-pill">PEP 4A + 4B 全册覆盖 · 12 组字母组合</span>
            <strong>考前 1 分钟背熟 Let's spell 黄金辨音口诀</strong>
          </div>
          <span class="v14-rule-chevron">
            <span>{{ spellRulesOpen ? '收起口诀' : '展开 12 组口诀' }}</span>
            <ChevronUp v-if="spellRulesOpen" :size="18" aria-hidden="true" />
            <ChevronDown v-else :size="18" aria-hidden="true" />
          </span>
        </button>

        <div v-if="spellRulesOpen" class="v14-rule-grid">
          <article v-for="group in spellFilteredGroups" :key="group.id" class="v14-rule-item">
            <div class="v14-rule-item-head">
              <strong>{{ group.pattern }}</strong>
              <span class="v14-grade-chip">{{ group.unitTag }}</span>
            </div>
            <p class="v14-rule-phonetic">{{ group.phonetic }}</p>
            <p class="v14-rule-tip">{{ group.tip }}</p>
          </article>
        </div>
      </section>

      <section class="v14-toolbar" aria-label="语音辨音筛选与练习模式">
        <div class="v14-filter-group" role="group" aria-label="按学期筛选">
          <button
            type="button"
            class="v14-chip-btn"
            :class="{ active: spellGradeFilter === 'all' }"
            :aria-pressed="spellGradeFilter === 'all'"
            @click="rebuildSpellDeck('all', spellDeckMode)"
          >
            全部 4A+4B（36 题）
          </button>
          <button
            type="button"
            class="v14-chip-btn"
            :class="{ active: spellGradeFilter === '4A' }"
            :aria-pressed="spellGradeFilter === '4A'"
            @click="rebuildSpellDeck('4A', spellDeckMode)"
          >
            4A 上册（18 题）
          </button>
          <button
            type="button"
            class="v14-chip-btn"
            :class="{ active: spellGradeFilter === '4B' }"
            :aria-pressed="spellGradeFilter === '4B'"
            @click="rebuildSpellDeck('4B', spellDeckMode)"
          >
            4B 下册（18 题）
          </button>
        </div>

        <div class="v14-filter-group" role="group" aria-label="练习模式">
          <button
            type="button"
            class="v14-chip-btn is-accent"
            :class="{ active: spellDeckMode === 'quick10' }"
            :aria-pressed="spellDeckMode === 'quick10'"
            @click="rebuildSpellDeck(spellGradeFilter, 'quick10')"
          >
            🔥 随机抽 10 题快刷
          </button>
          <button
            type="button"
            class="v14-chip-btn"
            :class="{ active: spellDeckMode === 'all' }"
            :aria-pressed="spellDeckMode === 'all'"
            @click="rebuildSpellDeck(spellGradeFilter, 'all')"
          >
            📘 全套顺序刷（{{ spellFilteredPool.length }} 题）
          </button>
          <button
            v-if="spellWrongPool.length > 0"
            type="button"
            class="v14-chip-btn is-warn"
            :class="{ active: spellDeckMode === 'wrong' }"
            :aria-pressed="spellDeckMode === 'wrong'"
            @click="rebuildSpellDeck(spellGradeFilter, 'wrong')"
          >
            🔁 错题本专练（{{ spellWrongPool.length }} 题）
          </button>
        </div>
      </section>

      <section class="panel v14-workspace" aria-live="polite">
        <div class="v14-workspace-head">
          <div>
            <span class="v14-pill">
              {{ spellCurrentQuestion ? spellCurrentQuestion.unitTag : '4A+4B Let\'s spell' }}
              <template v-if="spellCurrentQuestion && spellCurrentPicked !== undefined"> · {{ spellCurrentQuestion.groupLabel }}</template>
            </span>
            <h2>
              {{
                spellDeckMode === 'wrong'
                  ? '语音辨音错题攻坚'
                  : spellDeckMode === 'all'
                    ? `PEP ${spellGradeFilter === 'all' ? '4A+4B' : spellGradeFilter} 全套顺序辨音`
                    : `PEP ${spellGradeFilter === 'all' ? '4A+4B' : spellGradeFilter} 均衡 10 题快刷`
              }}
            </h2>
          </div>
          <div class="v14-stats-pills">
            <span class="v14-stat-pill">本轮 {{ spellRoundStats.correct }}/{{ spellRoundStats.total }}</span>
            <span class="v14-stat-pill is-sky">累计已会 {{ spellMasteredCount }}/{{ spellTotalCount }}</span>
          </div>
        </div>

        <div v-if="spellShowSummary" class="v14-summary-card">
          <h3>
            {{
              spellRoundStats.wrongIds.length === 0
                ? '🌟 太棒了！本轮语音辨音全对通关！'
                : `本轮完成：答对 ${spellRoundStats.correct} / ${spellRoundStats.total} 题（${spellRoundStats.accuracy}%）`
            }}
          </h3>
          <p>
            {{
              spellRoundStats.wrongIds.length === 0
                ? `累计已攻克 ${spellMasteredCount}/${spellTotalCount} 道四年级 Let's spell 语音真题，今日打卡已自动点亮！`
                : `还有 ${spellRoundStats.wrongIds.length} 道易混发音题已自动收进错题本，趁热再刷一遍记得更牢！`
            }}
          </p>
          <div class="v14-actions">
            <button
              type="button"
              class="button"
              @click="rebuildSpellDeck(spellGradeFilter, 'quick10')"
            >
              <Sparkles :size="16" aria-hidden="true" />
              <span>再抽一组 10 题快刷</span>
            </button>
            <button
              v-if="spellRoundStats.wrongIds.length > 0"
              type="button"
              class="button secondary"
              @click="retryCurrentSpellWrong"
            >
              错题重练（{{ spellRoundStats.wrongIds.length }} 题）
            </button>
            <button
              type="button"
              class="button secondary"
              @click="rebuildSpellDeck(spellGradeFilter, spellDeckMode)"
            >
              <RotateCcw :size="16" aria-hidden="true" />
              <span>重刷本轮</span>
            </button>
          </div>
        </div>

        <article v-else-if="spellCurrentQuestion" class="v14-quiz-box">
          <div class="v14-quiz-meta">
            <div class="v14-quiz-meta-left">
              <strong>第 {{ spellCurrentIndex + 1 }} / {{ spellDeck.length }} 题</strong>
              <span class="v14-type-tag">
                {{ spellCurrentQuestion.type === 'same-diff' ? '判断相同 / 不同' : '四选一找不同' }}
              </span>
            </div>
            <div class="v14-q-dots" role="group" aria-label="语音辨音题号跳转">
              <button
                v-for="(item, idx) in spellDeck"
                :key="item.id"
                type="button"
                class="v14-q-dot"
                :class="{
                  current: idx === spellCurrentIndex,
                  correct: spellAnswers[item.id] === item.answerIndex,
                  wrong:
                    spellAnswers[item.id] !== undefined &&
                    spellAnswers[item.id] !== item.answerIndex
                }"
                :aria-label="'跳到第 ' + (idx + 1) + ' 题'"
                @click="spellCurrentIndex = idx"
              >
                {{ idx + 1 }}
              </button>
            </div>
          </div>

          <p class="v14-prompt">{{ spellCurrentQuestion.prompt }}</p>

          <!-- 题型 1：判断两个单词画线部分发音是否相同 -->
          <template v-if="spellCurrentQuestion.type === 'same-diff'">
            <div class="v14-pair-grid">
              <div
                v-for="wordItem in spellCurrentQuestion.words"
                :key="wordItem.word"
                class="v14-word-card"
              >
                <div class="v14-word-display">
                  <span class="v14-word-text">
                    <span>{{ splitWordUnderline(wordItem.word, wordItem.underline).before }}</span>
                    <span class="v14-underline">{{
                      splitWordUnderline(wordItem.word, wordItem.underline).match
                    }}</span>
                    <span>{{ splitWordUnderline(wordItem.word, wordItem.underline).after }}</span>
                  </span>
                  <span class="v14-word-zh">{{ wordItem.zh }}</span>
                </div>
                <button
                  type="button"
                  class="button secondary v14-speak-btn"
                  :class="{ 'is-speaking': speakingKey === `word:${wordItem.word}` }"
                  :aria-label="'朗读单词 ' + wordItem.word"
                  @click="speakWord(wordItem.word)"
                >
                  <VolumeX v-if="speakingKey === `word:${wordItem.word}`" :size="16" aria-hidden="true" />
                  <Volume2 v-else :size="16" aria-hidden="true" />
                  <span>{{ speakingKey === `word:${wordItem.word}` ? '停止' : '听读音' }}</span>
                </button>
              </div>
            </div>

            <div class="v14-options-grid" role="group" aria-label="发音相同或不同选择">
              <button
                v-for="(option, optIdx) in spellCurrentQuestion.options"
                :key="option"
                type="button"
                class="v14-option-btn"
                :class="{
                  'is-correct':
                    spellCurrentPicked !== undefined &&
                    optIdx === spellCurrentQuestion.answerIndex,
                  'is-wrong':
                    spellCurrentPicked === optIdx && optIdx !== spellCurrentQuestion.answerIndex
                }"
                :disabled="spellCurrentPicked !== undefined"
                @click="answerSpellQuestion(spellCurrentQuestion, optIdx)"
              >
                <span class="v14-letter">{{ String.fromCharCode(65 + optIdx) }}</span>
                <span>{{ option }}</span>
              </button>
            </div>
          </template>

          <!-- 题型 2：四选一选出画线部分发音不同的一项 -->
          <template v-else>
            <div class="v14-odd-grid" role="group" aria-label="四选一辨音选项">
              <div
                v-for="(wordItem, optIdx) in spellCurrentQuestion.words"
                :key="wordItem.word"
                class="v14-odd-row"
              >
                <button
                  type="button"
                  class="v14-option-btn v14-odd-option"
                  :class="{
                    'is-correct':
                      spellCurrentPicked !== undefined &&
                      optIdx === spellCurrentQuestion.answerIndex,
                    'is-wrong':
                      spellCurrentPicked === optIdx &&
                      optIdx !== spellCurrentQuestion.answerIndex
                  }"
                  :disabled="spellCurrentPicked !== undefined"
                  @click="answerSpellQuestion(spellCurrentQuestion, optIdx)"
                >
                  <span class="v14-letter">{{ String.fromCharCode(65 + optIdx) }}</span>
                  <span class="v14-odd-word-wrap">
                    <strong class="v14-odd-word">
                      <span>{{ splitWordUnderline(wordItem.word, wordItem.underline).before }}</span>
                      <span class="v14-underline">{{
                        splitWordUnderline(wordItem.word, wordItem.underline).match
                      }}</span>
                      <span>{{ splitWordUnderline(wordItem.word, wordItem.underline).after }}</span>
                    </strong>
                    <small>{{ wordItem.zh }}</small>
                  </span>
                </button>
                <button
                  type="button"
                  class="v14-speak-mini"
                  :class="{ 'is-speaking': speakingKey === `word:${wordItem.word}` }"
                  :aria-label="'朗读单词 ' + wordItem.word"
                  @click="speakWord(wordItem.word)"
                >
                  <VolumeX v-if="speakingKey === `word:${wordItem.word}`" :size="17" aria-hidden="true" />
                  <Volume2 v-else :size="17" aria-hidden="true" />
                </button>
              </div>
            </div>
          </template>

          <div
            v-if="spellCurrentPicked !== undefined"
            class="v14-feedback"
            :class="spellCurrentPicked === spellCurrentQuestion.answerIndex ? 'is-good' : 'is-warn'"
            role="status"
          >
            <strong>
              {{
                spellCurrentPicked === spellCurrentQuestion.answerIndex
                  ? '✅ 答对啦！这组发音规律拿捏得超准'
                  : `💡 正确答案是 ${String.fromCharCode(65 + spellCurrentQuestion.answerIndex)}. ${spellCurrentQuestion.options[spellCurrentQuestion.answerIndex]}`
              }}
            </strong>
            <p class="v14-phonetic-line">音标对比：{{ spellCurrentQuestion.phoneticNote }}</p>
            <p>{{ spellCurrentQuestion.explanation }}</p>
            <div class="v14-feedback-tools">
              <button
                type="button"
                class="button secondary v14-tool-btn"
                @click="speakSpellWords(spellCurrentQuestion)"
              >
                <VolumeX
                  v-if="speakingKey === `spell:${spellCurrentQuestion.id}`"
                  :size="16"
                  aria-hidden="true"
                />
                <Volume2 v-else :size="16" aria-hidden="true" />
                <span>{{
                  speakingKey === `spell:${spellCurrentQuestion.id}` ? '停止连读' : '连读本题所有单词'
                }}</span>
              </button>
            </div>
          </div>

          <div class="v14-actions">
            <button
              v-if="spellCurrentPicked !== undefined"
              type="button"
              class="button"
              @click="goNextSpellQuestion"
            >
              {{ spellCurrentIndex < spellDeck.length - 1 ? '下一题 →' : '查看本轮成绩小结' }}
            </button>
            <button
              type="button"
              class="text-button"
              @click="rebuildSpellDeck(spellGradeFilter, spellDeckMode)"
            >
              <RotateCcw :size="15" aria-hidden="true" />
              <span>换一组 / 重新开始</span>
            </button>
          </div>
        </article>
      </section>
    </template>

    <!-- ==================== 板块 B：四年级 4A+4B 5 选 5 情景补全对话 ==================== -->
    <template v-else>
      <section class="v14-toolbar" aria-label="情景补全对话学期筛选">
        <div class="v14-filter-group" role="group" aria-label="按学期筛选对话">
          <button
            type="button"
            class="v14-chip-btn"
            :class="{ active: dialogueGradeFilter === 'all' }"
            :aria-pressed="dialogueGradeFilter === 'all'"
            @click="selectDialogueGrade('all')"
          >
            全部 12 篇（4A+4B）
          </button>
          <button
            type="button"
            class="v14-chip-btn"
            :class="{ active: dialogueGradeFilter === '4A' }"
            :aria-pressed="dialogueGradeFilter === '4A'"
            @click="selectDialogueGrade('4A')"
          >
            4A 上册（6 篇）
          </button>
          <button
            type="button"
            class="v14-chip-btn"
            :class="{ active: dialogueGradeFilter === '4B' }"
            :aria-pressed="dialogueGradeFilter === '4B'"
            @click="selectDialogueGrade('4B')"
          >
            4B 下册（6 篇）
          </button>
        </div>
      </section>

      <section class="v14-dialogue-grid" aria-label="选择 4A+4B 单元补全对话">
        <button
          v-for="dlg in filteredDialogues"
          :key="dlg.id"
          type="button"
          class="v14-dialogue-card"
          :class="{
            active: activeDialogue.id === dlg.id,
            completed: progress.dialogueScores[dlg.id]?.bestCorrect === 5
          }"
          :aria-pressed="activeDialogue.id === dlg.id"
          @click="selectDialogue(dlg.id)"
        >
          <span class="v14-dialogue-card-top">
            <span class="v14-grade-chip">{{ dlg.unitTag }}</span>
            <span
              v-if="progress.dialogueScores[dlg.id]"
              class="v14-score-tag"
              :class="{ perfect: progress.dialogueScores[dlg.id]!.bestCorrect === 5 }"
            >
              {{
                progress.dialogueScores[dlg.id]!.bestCorrect === 5
                  ? '✓ 5/5'
                  : `${progress.dialogueScores[dlg.id]!.bestCorrect}/5`
              }}
            </span>
          </span>
          <strong>{{ dlg.title }}</strong>
        </button>
      </section>

      <section class="panel v14-workspace" aria-live="polite">
        <div class="v14-workspace-head">
          <div>
            <span class="v14-pill">{{ activeDialogue.unitTag }} · 5 选 5 情景补全对话</span>
            <h2>{{ activeDialogue.title }}</h2>
            <p class="v14-scene">{{ activeDialogue.scene }}</p>
          </div>
          <button
            v-if="dialogueEval"
            type="button"
            class="button secondary v14-speak-dialogue-btn"
            :class="{ 'is-speaking': speakingKey === `dialogue:${activeDialogue.id}` }"
            @click="speakDialogue(activeDialogue)"
          >
            <VolumeX
              v-if="speakingKey === `dialogue:${activeDialogue.id}`"
              :size="17"
              aria-hidden="true"
            />
            <Volume2 v-else :size="17" aria-hidden="true" />
            <span>{{
              speakingKey === `dialogue:${activeDialogue.id}` ? '停止朗读' : '朗读整段对话'
            }}</span>
          </button>
        </div>

        <p class="v14-guide-hint">
          <MessageSquareText :size="16" aria-hidden="true" />
          <span>
            {{
              dialogueEval
                ? '已批改完成！可逐句查看中文翻译与考场解题线索，再听一遍整段对话培养语感。'
                : '操作方式：先点选对话中的空白槽位，再点击下方 A~E 候选句填入；点击已填句子可撤回重选。'
            }}
          </span>
        </p>

        <!-- 对话主体 -->
        <div class="v14-chat-list">
          <div
            v-for="(turn, tIdx) in activeDialogue.turns"
            :key="`${activeDialogue.id}-t-${tIdx}`"
            class="v14-chat-row"
            :class="{ 'is-blank-row': turn.blankIndex !== undefined }"
          >
            <span class="v14-speaker">{{ turn.speaker }}</span>

            <!-- 固定已知台词 -->
            <div v-if="turn.blankIndex === undefined" class="v14-chat-bubble">
              <p class="v14-bubble-en">{{ turn.en }}</p>
              <p v-if="dialogueEval" class="v14-bubble-zh">{{ turn.zh }}</p>
            </div>

            <!-- 5 选 5 可填空白槽位 -->
            <div v-else class="v14-slot-wrap">
              <button
                type="button"
                class="v14-slot-btn"
                :class="{
                  'is-active': !dialogueEval && activeBlankIndex === turn.blankIndex,
                  'is-filled': !dialogueEval && blankSelections[turn.blankIndex] !== null,
                  'is-correct': dialogueEval && getBlankResult(turn.blankIndex)?.isCorrect,
                  'is-wrong': dialogueEval && !getBlankResult(turn.blankIndex)?.isCorrect
                }"
                :disabled="Boolean(dialogueEval)"
                @click="handleBlankSlotClick(turn.blankIndex)"
              >
                <span class="v14-slot-num">第 {{ turn.blankIndex + 1 }} 空</span>
                <span class="v14-slot-content">
                  <template v-if="blankSelections[turn.blankIndex] !== null">
                    <strong>
                      {{ activeDialogue.options[blankSelections[turn.blankIndex]!]!.letter }}.
                      {{ activeDialogue.options[blankSelections[turn.blankIndex]!]!.en }}
                    </strong>
                    <small v-if="!dialogueEval">轻点可撤回重选</small>
                  </template>
                  <template v-else>
                    <span>{{
                      activeBlankIndex === turn.blankIndex
                        ? '已选中本空 · 请点击下方 A~E 句子填入'
                        : '点击选中第 ' + (turn.blankIndex + 1) + ' 空'
                    }}</span>
                  </template>
                </span>
              </button>

              <!-- 提交后展示逐句中文翻译 + 解题线索 -->
              <div
                v-if="dialogueEval"
                class="v14-slot-explain"
                :class="getBlankResult(turn.blankIndex)?.isCorrect ? 'is-good' : 'is-warn'"
              >
                <strong v-if="getBlankResult(turn.blankIndex)?.isCorrect">
                  ✅ 填对啦！{{ turn.zh }}
                </strong>
                <strong v-else>
                  💡 应选
                  {{ activeDialogue.options[activeDialogue.answerIndices[turn.blankIndex]!]!.letter }}.
                  {{ activeDialogue.options[activeDialogue.answerIndices[turn.blankIndex]!]!.en }}
                  （{{ turn.zh }}）
                </strong>
                <p>解题线索：{{ turn.clue }}</p>
              </div>
            </div>
          </div>
        </div>

        <!-- 候选句 A~E -->
        <section class="v14-bank" aria-label="A 到 E 候选句子">
          <h3 class="v14-bank-title">候选句子（A ~ E，5 句一一对应）</h3>
          <div class="v14-bank-grid">
            <button
              v-for="(opt, optIdx) in activeDialogue.options"
              :key="`${activeDialogue.id}-${opt.letter}`"
              type="button"
              class="v14-bank-btn"
              :class="{ 'is-used': findOptionPlacedBlank(optIdx) !== -1 }"
              :disabled="Boolean(dialogueEval)"
              @click="handleCandidateClick(optIdx)"
            >
              <span class="v14-letter">{{ opt.letter }}</span>
              <span class="v14-bank-copy">
                <strong>{{ opt.en }}</strong>
                <small v-if="dialogueEval">{{ opt.zh }}</small>
                <small v-else-if="findOptionPlacedBlank(optIdx) !== -1">
                  已填入第 {{ findOptionPlacedBlank(optIdx) + 1 }} 空（点击撤回）
                </small>
              </span>
            </button>
          </div>
        </section>

        <!-- 提交结果汇总 -->
        <div
          v-if="dialogueEval"
          class="v14-summary-card"
          :class="{ 'is-partial': !dialogueEval.allCorrect }"
          role="status"
        >
          <h3>
            <CheckCircle2 v-if="dialogueEval.allCorrect" :size="20" aria-hidden="true" />
            <span>
              {{
                dialogueEval.allCorrect
                  ? `🌟 满分通关！5 空全对（${dialogueEval.score} 分）`
                  : `批改完成：答对 ${dialogueEval.correctCount} / ${dialogueEval.total} 空（${dialogueEval.score} 分）`
              }}
            </span>
          </h3>
          <p>
            {{
              dialogueEval.allCorrect
                ? '上下文衔接和问句-答句呼应抓得非常准！点击上方「朗读整段对话」再跟读一遍效果更佳。'
                : '看看上面标出的红色线索提示，记住“看答句找问句、看单复数定代词”的考场技巧，再试一次拿满分！'
            }}
          </p>
        </div>

        <div class="v14-actions">
          <button
            v-if="!dialogueEval"
            type="button"
            class="button"
            :disabled="!allBlanksFilled"
            @click="submitDialogue"
          >
            提交批改（已填 {{ filledBlanksCount }} / 5）
          </button>
          <button
            v-if="dialogueEval"
            type="button"
            class="button"
            @click="goNextDialogue"
          >
            下一篇对话 →
          </button>
          <button
            type="button"
            class="button secondary"
            @click="clearDialogueSelections"
          >
            <RotateCcw :size="16" aria-hidden="true" />
            <span>{{ dialogueEval ? '再练一遍' : '清空重填' }}</span>
          </button>
        </div>
      </section>
    </template>
  </section>
</template>

<style scoped>
.v14-lab {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}

.v14-section-bar {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 6px;
  align-self: flex-start;
  border-radius: 18px;
  background: var(--en-card-glass, rgba(255, 255, 255, 0.94));
  border: 1.5px solid rgba(116, 174, 222, 0.26);
}

.v14-section-tab {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 8px 14px;
  border-radius: 13px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--star-ink-muted, #4b5f82);
  font-size: 14px;
  font-weight: 800;
  cursor: pointer;
}

.v14-section-tab small {
  padding: 2px 8px;
  border-radius: 999px;
  background: #e4f4ff;
  color: #075985;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.v14-section-tab.active {
  background: linear-gradient(135deg, #e4fbf2 0%, #e7f6ff 100%);
  border-color: rgba(13, 148, 136, 0.34);
  color: var(--star-ink, #1e2d48);
}

.v14-notice {
  margin: 0;
  padding: 10px 14px;
  border-radius: 14px;
  background: #fff6e8;
  border: 1px solid rgba(180, 83, 9, 0.22);
  color: #7c4a12;
  font-size: 14px;
}

.v14-pill {
  display: inline-flex;
  align-items: center;
  padding: 3px 10px;
  border-radius: 999px;
  background: #e4fbf2;
  color: #065f46;
  font-size: 12px;
  font-weight: 800;
}

.v14-grade-chip {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 999px;
  background: #e7f6ff;
  color: #075985;
  font-size: 12px;
  font-weight: 800;
  white-space: nowrap;
}

/* ==================== 12 组语音规律速查卡 ==================== */
.v14-rule-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px 16px;
  background: var(--en-card-apricot, linear-gradient(135deg, #fff4e6 0%, #fffbf5 100%));
  border: 1.5px solid rgba(180, 83, 9, 0.22);
}

.v14-rule-toggle {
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

.v14-rule-toggle > div {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}

.v14-rule-toggle strong {
  font-size: 15px;
}

.v14-rule-chevron {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  font-weight: 800;
  color: #92400e;
}

.v14-rule-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.v14-rule-item {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 10px 12px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.92);
  border: 1px solid rgba(180, 83, 9, 0.18);
  min-width: 0;
}

.v14-rule-item-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: wrap;
}

.v14-rule-phonetic {
  margin: 0;
  font-size: 13px;
  font-weight: 800;
  color: #0f766e;
}

.v14-rule-tip {
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
  color: var(--star-ink, #1e2d48);
}

/* ==================== 筛选条 ==================== */
.v14-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.v14-filter-group {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.v14-chip-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  padding: 8px 14px;
  border-radius: 14px;
  border: 1.5px solid rgba(116, 174, 222, 0.28);
  background: var(--en-card-glass, rgba(255, 255, 255, 0.94));
  color: var(--star-ink, #1e2d48);
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
}

.v14-chip-btn.active {
  background: linear-gradient(135deg, #e4fbf2 0%, #e7f6ff 100%);
  border-color: #0d9488;
  color: #065f46;
}

.v14-chip-btn.is-warn {
  border-color: rgba(217, 119, 6, 0.35);
  background: #fff7ed;
  color: #9a3412;
}

.v14-chip-btn.is-warn.active {
  border-color: #d97706;
  background: #ffedd5;
}

/* ==================== 做题主工作区 ==================== */
.v14-workspace {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 18px;
  min-width: 0;
}

.v14-workspace-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}

.v14-workspace-head h2 {
  margin: 6px 0 0;
  font-size: 20px;
  color: var(--star-ink, #1e2d48);
}

.v14-scene {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--star-ink-muted, #4b5f82);
}

.v14-stats-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.v14-stat-pill {
  display: inline-flex;
  align-items: center;
  padding: 6px 12px;
  border-radius: 999px;
  background: #e4fbf2;
  color: #065f46;
  font-size: 13px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}

.v14-stat-pill.is-sky {
  background: #e7f6ff;
  color: #075985;
}

.v14-quiz-box {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 16px;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.92);
  border: 1.5px solid rgba(116, 174, 222, 0.25);
  min-width: 0;
}

.v14-quiz-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
}

.v14-quiz-meta-left {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.v14-type-tag {
  padding: 3px 10px;
  border-radius: 999px;
  background: #f0ecff;
  color: #5b21b6;
  font-size: 12px;
  font-weight: 800;
}

.v14-q-dots {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.v14-q-dot {
  min-width: 44px;
  min-height: 44px;
  border-radius: 12px;
  border: 1.5px solid rgba(116, 174, 222, 0.3);
  background: #ffffff;
  color: var(--star-ink, #1e2d48);
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
}

.v14-q-dot.current {
  border-color: #0d9488;
  background: #e4fbf2;
  color: #065f46;
}

.v14-q-dot.correct {
  border-color: #059669;
  background: #dcfce7;
  color: #065f46;
}

.v14-q-dot.wrong {
  border-color: #d97706;
  background: #ffedd5;
  color: #92400e;
}

.v14-prompt {
  margin: 0;
  font-size: 16px;
  font-weight: 800;
  color: var(--star-ink, #1e2d48);
}

/* 安全下划线样式 */
.v14-underline {
  color: #0f766e;
  text-decoration: underline;
  text-decoration-thickness: 3px;
  text-underline-offset: 4px;
  text-decoration-color: #0d9488;
  font-weight: 900;
  background: rgba(204, 251, 241, 0.72);
  border-radius: 4px;
  padding: 0 2px;
}

.v14-pair-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.v14-word-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 14px 16px;
  border-radius: 16px;
  background: linear-gradient(135deg, #f3fcff 0%, #f1fdf8 100%);
  border: 1.5px solid rgba(13, 148, 136, 0.22);
  min-width: 0;
}

.v14-word-display {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.v14-word-text {
  font-size: 26px;
  font-weight: 800;
  letter-spacing: 0.02em;
  color: var(--star-ink, #1e2d48);
  overflow-wrap: anywhere;
}

.v14-word-zh {
  font-size: 13px;
  color: var(--star-ink-muted, #4b5f82);
}

.v14-speak-btn {
  min-height: 44px;
  gap: 6px;
  white-space: nowrap;
  flex-shrink: 0;
}

.v14-options-grid,
.v14-odd-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.v14-odd-row {
  display: flex;
  align-items: stretch;
  gap: 8px;
  min-width: 0;
}

.v14-option-btn {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 52px;
  padding: 10px 14px;
  border-radius: 14px;
  border: 1.5px solid rgba(116, 174, 222, 0.28);
  background: #ffffff;
  color: var(--star-ink, #1e2d48);
  font-size: 16px;
  font-weight: 800;
  text-align: left;
  cursor: pointer;
  min-width: 0;
}

.v14-odd-option {
  flex: 1 1 auto;
}

.v14-odd-word-wrap {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.v14-odd-word {
  font-size: 19px;
  overflow-wrap: anywhere;
}

.v14-odd-word-wrap small {
  font-size: 12px;
  font-weight: 600;
  color: var(--star-ink-muted, #4b5f82);
}

.v14-speak-mini {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 44px;
  min-height: 44px;
  padding: 0 10px;
  border-radius: 14px;
  border: 1.5px solid rgba(116, 174, 222, 0.28);
  background: #f0f9ff;
  color: #0369a1;
  cursor: pointer;
  flex-shrink: 0;
}

.v14-speak-mini.is-speaking,
.v14-speak-btn.is-speaking,
.v14-speak-dialogue-btn.is-speaking {
  border-color: #0d9488;
  background: #ccfbf1;
  color: #065f46;
}

.v14-letter {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 9px;
  background: #e7f6ff;
  color: #075985;
  font-size: 14px;
  font-weight: 900;
  flex-shrink: 0;
}

.v14-option-btn.is-correct {
  border-color: #059669;
  background: #dcfce7;
  color: #065f46;
}

.v14-option-btn.is-wrong {
  border-color: #d97706;
  background: #ffedd5;
  color: #92400e;
}

.v14-feedback {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 14px 16px;
  border-radius: 16px;
  border: 1.5px solid transparent;
}

.v14-feedback.is-good {
  background: #ecfdf5;
  border-color: rgba(5, 150, 105, 0.34);
  color: #065f46;
}

.v14-feedback.is-warn {
  background: #fff7ed;
  border-color: rgba(217, 119, 6, 0.36);
  color: #92400e;
}

.v14-feedback p {
  margin: 0;
  font-size: 14px;
  line-height: 1.55;
}

.v14-phonetic-line {
  font-weight: 800;
}

.v14-feedback-tools {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 4px;
}

.v14-tool-btn {
  min-height: 44px;
  gap: 6px;
}

.v14-summary-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 18px;
  border-radius: 18px;
  background: var(--en-card-mint, linear-gradient(135deg, #e4fbf2 0%, #f6fefb 100%));
  border: 1.5px solid rgba(4, 120, 87, 0.24);
  color: #065f46;
}

.v14-summary-card.is-partial {
  background: #fff7ed;
  border-color: rgba(217, 119, 6, 0.3);
  color: #92400e;
}

.v14-summary-card h3 {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 17px;
}

.v14-summary-card p {
  margin: 0;
  font-size: 14px;
  line-height: 1.55;
}

.v14-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.v14-actions .button,
.v14-actions .text-button {
  min-height: 44px;
  gap: 6px;
}

/* ==================== 5 选 5 情景补全对话样式 ==================== */
.v14-dialogue-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}

.v14-dialogue-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  min-height: 68px;
  padding: 10px 12px;
  border-radius: 16px;
  border: 1.5px solid rgba(116, 174, 222, 0.24);
  background: var(--en-card-glass, rgba(255, 255, 255, 0.94));
  color: var(--star-ink, #1e2d48);
  text-align: left;
  cursor: pointer;
}

.v14-dialogue-card.active {
  background: linear-gradient(135deg, #e4fbf2 0%, #e7f6ff 100%);
  border-color: #0d9488;
  box-shadow: 0 6px 14px rgba(13, 148, 136, 0.14);
}

.v14-dialogue-card.completed {
  border-color: rgba(5, 150, 105, 0.38);
}

.v14-dialogue-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  gap: 6px;
}

.v14-dialogue-card strong {
  font-size: 14px;
  line-height: 1.35;
}

.v14-score-tag {
  padding: 2px 7px;
  border-radius: 999px;
  background: #fef3c7;
  color: #92400e;
  font-size: 11px;
  font-weight: 800;
}

.v14-score-tag.perfect {
  background: #dcfce7;
  color: #065f46;
}

.v14-speak-dialogue-btn {
  min-height: 44px;
  gap: 6px;
  white-space: nowrap;
}

.v14-guide-hint {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  border-radius: 14px;
  background: #f0f9ff;
  border: 1px solid rgba(14, 165, 233, 0.22);
  color: #075985;
  font-size: 13px;
  line-height: 1.5;
}

.v14-chat-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.v14-chat-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  align-items: start;
  gap: 10px;
}

.v14-speaker {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 36px;
  padding: 4px 10px;
  border-radius: 12px;
  background: #eef6ff;
  color: #1e3a8a;
  font-size: 13px;
  font-weight: 800;
  text-align: center;
  overflow-wrap: anywhere;
}

.v14-chat-bubble {
  padding: 10px 14px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.94);
  border: 1.5px solid rgba(116, 174, 222, 0.22);
  min-width: 0;
}

.v14-bubble-en {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  color: var(--star-ink, #1e2d48);
  overflow-wrap: anywhere;
}

.v14-bubble-zh {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--star-ink-muted, #4b5f82);
}

.v14-slot-wrap {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.v14-slot-btn {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 48px;
  padding: 10px 14px;
  border-radius: 14px;
  border: 2px dashed rgba(13, 148, 136, 0.42);
  background: #f3fdf9;
  color: var(--star-ink, #1e2d48);
  text-align: left;
  cursor: pointer;
}

.v14-slot-btn.is-active {
  border-style: solid;
  border-color: #0d9488;
  background: #dcfce7;
  box-shadow: 0 0 0 3px rgba(13, 148, 136, 0.14);
}

.v14-slot-btn.is-filled {
  border-style: solid;
  border-color: #0284c7;
  background: #f0f9ff;
}

.v14-slot-btn.is-correct {
  border-style: solid;
  border-color: #059669;
  background: #dcfce7;
  color: #065f46;
}

.v14-slot-btn.is-wrong {
  border-style: solid;
  border-color: #d97706;
  background: #ffedd5;
  color: #92400e;
}

.v14-slot-num {
  padding: 3px 8px;
  border-radius: 8px;
  background: rgba(13, 148, 136, 0.14);
  color: #0f766e;
  font-size: 12px;
  font-weight: 800;
  white-space: nowrap;
  flex-shrink: 0;
}

.v14-slot-content {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 14px;
  min-width: 0;
  overflow-wrap: anywhere;
}

.v14-slot-content small {
  font-size: 12px;
  color: var(--star-ink-muted, #4b5f82);
}

.v14-slot-explain {
  padding: 10px 12px;
  border-radius: 12px;
  font-size: 13px;
  line-height: 1.5;
}

.v14-slot-explain.is-good {
  background: #ecfdf5;
  border: 1px solid rgba(5, 150, 105, 0.28);
  color: #065f46;
}

.v14-slot-explain.is-warn {
  background: #fff7ed;
  border: 1px solid rgba(217, 119, 6, 0.3);
  color: #92400e;
}

.v14-slot-explain p {
  margin: 4px 0 0;
}

.v14-bank {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px;
  border-radius: 16px;
  background: linear-gradient(135deg, #f8fcff 0%, #f3fdf9 100%);
  border: 1.5px solid rgba(116, 174, 222, 0.24);
}

.v14-bank-title {
  margin: 0;
  font-size: 14px;
  font-weight: 800;
  color: var(--star-ink, #1e2d48);
}

.v14-bank-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.v14-bank-btn {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 48px;
  padding: 10px 12px;
  border-radius: 14px;
  border: 1.5px solid rgba(116, 174, 222, 0.3);
  background: #ffffff;
  color: var(--star-ink, #1e2d48);
  text-align: left;
  cursor: pointer;
  min-width: 0;
}

.v14-bank-btn.is-used {
  border-style: dashed;
  border-color: rgba(13, 148, 136, 0.4);
  background: #eefbf7;
  opacity: 0.78;
}

.v14-bank-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  overflow-wrap: anywhere;
}

.v14-bank-copy strong {
  font-size: 14px;
}

.v14-bank-copy small {
  font-size: 12px;
  color: var(--star-ink-muted, #4b5f82);
}

/* ==================== 暖纸护眼模式适配 ==================== */
:global(body.eye-care) .v14-section-bar,
:global(body.eye-care) .v14-chip-btn,
:global(body.eye-care) .v14-quiz-box,
:global(body.eye-care) .v14-option-btn,
:global(body.eye-care) .v14-q-dot,
:global(body.eye-care) .v14-dialogue-card,
:global(body.eye-care) .v14-chat-bubble,
:global(body.eye-care) .v14-bank-btn,
:global(body.eye-care) .v14-rule-item {
  background: #fcf7eb;
  border-color: rgba(122, 92, 50, 0.24);
  color: #34291d;
}

:global(body.eye-care) .v14-section-tab.active,
:global(body.eye-care) .v14-chip-btn.active,
:global(body.eye-care) .v14-dialogue-card.active,
:global(body.eye-care) .v14-q-dot.current,
:global(body.eye-care) .v14-slot-btn.is-active {
  background: linear-gradient(135deg, #e7efde 0%, #f5f1e2 100%);
  border-color: #3b5e3f;
  color: #254129;
}

:global(body.eye-care) .v14-rule-card {
  background: #f5e9ce;
  border-color: rgba(158, 115, 40, 0.35);
}

:global(body.eye-care) .v14-word-card,
:global(body.eye-care) .v14-bank,
:global(body.eye-care) .v14-slot-btn {
  background: #f6efdd;
  border-color: rgba(122, 92, 50, 0.28);
  color: #34291d;
}

:global(body.eye-care) .v14-underline {
  color: #254129;
  text-decoration-color: #3b5e3f;
  background: #dfead4;
}

:global(body.eye-care) .v14-pill,
:global(body.eye-care) .v14-grade-chip,
:global(body.eye-care) .v14-stat-pill,
:global(body.eye-care) .v14-letter,
:global(body.eye-care) .v14-speaker,
:global(body.eye-care) .v14-type-tag,
:global(body.eye-care) .v14-section-tab small,
:global(body.eye-care) .v14-slot-num {
  background: #efe5cc;
  color: #4d3c23;
}

:global(body.eye-care) .v14-guide-hint,
:global(body.eye-care) .v14-speak-mini {
  background: #f3ead3;
  border-color: rgba(122, 92, 50, 0.28);
  color: #4d3c23;
}

:global(body.eye-care) .v14-option-btn.is-correct,
:global(body.eye-care) .v14-feedback.is-good,
:global(body.eye-care) .v14-summary-card,
:global(body.eye-care) .v14-slot-btn.is-correct,
:global(body.eye-care) .v14-slot-explain.is-good {
  background: #e7efde;
  border-color: #3b5e3f;
  color: #263d28;
}

:global(body.eye-care) .v14-option-btn.is-wrong,
:global(body.eye-care) .v14-feedback.is-warn,
:global(body.eye-care) .v14-summary-card.is-partial,
:global(body.eye-care) .v14-slot-btn.is-wrong,
:global(body.eye-care) .v14-slot-explain.is-warn {
  background: #f7e9d2;
  border-color: #a16207;
  color: #5c3a10;
}

/* ==================== 响应式断点：1023px / 599px（390px 零横向溢出） ==================== */
@media (max-width: 1023px) {
  .v14-rule-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .v14-dialogue-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 599px) {
  .v14-section-bar {
    display: flex;
    width: 100%;
  }
  .v14-section-tab {
    flex: 1 1 100%;
    justify-content: space-between;
  }
  .v14-workspace {
    padding: 14px 12px;
  }
  .v14-rule-grid,
  .v14-pair-grid,
  .v14-options-grid,
  .v14-odd-grid,
  .v14-bank-grid {
    grid-template-columns: 1fr;
  }
  .v14-dialogue-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .v14-chat-row {
    grid-template-columns: 1fr;
    gap: 6px;
  }
  .v14-speaker {
    justify-self: start;
    min-height: 28px;
  }
  .v14-speak-dialogue-btn,
  .v14-actions .button {
    width: 100%;
    justify-content: center;
  }
}
</style>
