<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue';
import {
  assembleRewriteTemplate,
  pickSentenceCraftRound,
  SENTENCE_CRAFT_BANK,
  SENTENCE_CRAFT_CATEGORIES,
  tokenizeHighlightSentence,
  type SentenceCraftMode,
  type SentenceCraftQuestion
} from '../data/chineseSentenceCraft';
import { createChineseSpeaker } from '../utils/chineseSpeech';
import {
  playCelebrationSound,
  playMagicSound,
  playSoftNudgeSound,
  playTapSound
} from '../utils/soundEngine';
import '../styles/chinese-v13.css';

export interface SentenceCraftStats {
  totalCorrect: number;
  totalAnswered: number;
  sessions: number;
  lastDate: string;
}

const props = defineProps<{
  stats?: SentenceCraftStats;
  activeChildName?: string;
}>();

const emit = defineEmits<{
  close: [];
  'complete-session': [payload: { correct: number; total: number }];
}>();

const ROUND_SIZE = 8;

type CraftPhase = 'lobby' | 'quiz' | 'summary';
type ReportedInputMode = 'blocks' | 'choices';

interface CraftAnswerRecord {
  question: SentenceCraftQuestion;
  correct: boolean;
  userAnswerText: string;
}

const phase = ref<CraftPhase>('lobby');
const activeMode = ref<SentenceCraftMode>('mixed');
const questions = ref<SentenceCraftQuestion[]>([]);
const currentIndex = ref(0);
const selectedOption = ref<number | null>(null);
const slotSelections = ref<Record<string, string>>({});
const blockSubmitted = ref(false);
const reportedInputMode = ref<ReportedInputMode>('blocks');
const showFormula = ref(false);
const currentStreak = ref(0);
const bestStreak = ref(0);
const answers = ref<CraftAnswerRecord[]>([]);

const speaker = createChineseSpeaker();
const speechSupported = computed(() => speaker.isSupported());
const isSpeaking = ref(false);

const currentQuestion = computed<SentenceCraftQuestion | null>(
  () => questions.value[currentIndex.value] ?? null
);

const hasRewriteBlocks = computed(
  () =>
    Boolean(
      currentQuestion.value?.rewriteSlots?.length &&
        currentQuestion.value?.rewriteTemplate?.length
    )
);

const isUsingBlocks = computed(
  () => hasRewriteBlocks.value && reportedInputMode.value === 'blocks'
);

const isCurrentAnswered = computed(
  () => selectedOption.value !== null || blockSubmitted.value
);

const currentAnswerRecord = computed<CraftAnswerRecord | null>(() => {
  const q = currentQuestion.value;
  if (!q) return null;
  return answers.value.find((a) => a.question.id === q.id) ?? null;
});

const allSlotsSelected = computed(() => {
  const slots = currentQuestion.value?.rewriteSlots;
  if (!slots || slots.length === 0) return false;
  return slots.every((s) => typeof slotSelections.value[s.id] === 'string' && slotSelections.value[s.id]!.length > 0);
});

const assembledBlockSentence = computed(() => {
  const tpl = currentQuestion.value?.rewriteTemplate;
  if (!tpl) return '';
  return assembleRewriteTemplate(tpl, slotSelections.value);
});

const originalSegments = computed(() => {
  const q = currentQuestion.value;
  if (!q) return [];
  return tokenizeHighlightSentence(
    q.originalSentence,
    q.highlights.map((h) => h.from)
  );
});

const transformedSegments = computed(() => {
  const q = currentQuestion.value;
  if (!q) return [];
  return tokenizeHighlightSentence(
    q.transformedSentence,
    q.highlights.map((h) => h.to)
  );
});

const correctCount = computed(() => answers.value.filter((a) => a.correct).length);
const wrongRecords = computed(() => answers.value.filter((a) => !a.correct));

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
  if (activeMode.value === 'mixed') return '综合 8 题快练（5 类均衡）';
  const meta = SENTENCE_CRAFT_CATEGORIES.find((c) => c.category === activeMode.value);
  return meta ? `${meta.shortLabel}（${ROUND_SIZE} 题）` : '句式工坊专项';
});

const progressPercent = computed(() => {
  if (questions.value.length === 0) return 0;
  const done = currentIndex.value + (isCurrentAnswered.value ? 1 : 0);
  return Math.min(100, Math.round((done / questions.value.length) * 100));
});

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
  const ok = speaker.speakParagraphs([q.prompt, q.originalSentence], {
    rate: 0.94,
    onEnd: () => {
      isSpeaking.value = false;
    },
    onError: () => {
      isSpeaking.value = false;
    }
  });
  isSpeaking.value = ok;
}

function resetCurrentQuestionState(): void {
  selectedOption.value = null;
  slotSelections.value = {};
  blockSubmitted.value = false;
  showFormula.value = false;
  reportedInputMode.value = 'blocks';
}

function startRound(mode: SentenceCraftMode): void {
  playTapSound();
  stopSpeech();
  activeMode.value = mode;
  questions.value = pickSentenceCraftRound(mode, ROUND_SIZE);
  currentIndex.value = 0;
  currentStreak.value = 0;
  bestStreak.value = 0;
  answers.value = [];
  resetCurrentQuestionState();
  phase.value = 'quiz';
}

function recordAnswer(q: SentenceCraftQuestion, isOk: boolean, userAnswerText: string): void {
  answers.value = [...answers.value, { question: q, correct: isOk, userAnswerText }];
  if (isOk) {
    currentStreak.value += 1;
    if (currentStreak.value > bestStreak.value) {
      bestStreak.value = currentStreak.value;
    }
    playMagicSound();
  } else {
    currentStreak.value = 0;
    playSoftNudgeSound();
  }
}

function chooseOption(idx: number): void {
  const q = currentQuestion.value;
  if (!q || isCurrentAnswered.value) return;
  stopSpeech();
  selectedOption.value = idx;
  const isOk = idx === q.answerIndex;
  recordAnswer(q, isOk, q.options[idx] ?? '');
}

function selectSlotChoice(slotId: string, value: string): void {
  if (isCurrentAnswered.value) return;
  playTapSound();
  slotSelections.value = {
    ...slotSelections.value,
    [slotId]: value
  };
}

function clearBlockSelections(): void {
  if (isCurrentAnswered.value) return;
  playTapSound();
  slotSelections.value = {};
}

function submitBlockRewrite(): void {
  const q = currentQuestion.value;
  if (!q || !q.rewriteSlots || isCurrentAnswered.value || !allSlotsSelected.value) return;
  stopSpeech();
  blockSubmitted.value = true;
  const isOk = q.rewriteSlots.every(
    (slot) => slotSelections.value[slot.id] === slot.answer
  );
  recordAnswer(q, isOk, assembledBlockSentence.value);
}

function switchReportedInputMode(mode: ReportedInputMode): void {
  if (isCurrentAnswered.value) return;
  playTapSound();
  reportedInputMode.value = mode;
}

function toggleFormula(): void {
  playTapSound();
  showFormula.value = !showFormula.value;
}

function finishRound(): void {
  stopSpeech();
  phase.value = 'summary';
  playCelebrationSound();
  emit('complete-session', {
    correct: correctCount.value,
    total: answers.value.length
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
  resetCurrentQuestionState();
}

function returnToLobby(): void {
  playTapSound();
  stopSpeech();
  phase.value = 'lobby';
}

function isSlotWrong(slotId: string): boolean {
  if (!blockSubmitted.value || !currentQuestion.value?.rewriteSlots) return false;
  const slot = currentQuestion.value.rewriteSlots.find((s) => s.id === slotId);
  if (!slot) return false;
  return slotSelections.value[slotId] !== slot.answer;
}

function handleBackClick(): void {
  playTapSound();
  stopSpeech();
  emit('close');
}

onBeforeUnmount(() => {
  stopSpeech();
  speaker.dispose();
});
</script>

<template>
  <section class="v13-page" aria-label="四年级修辞与句式转换工坊">
    <header class="v13-header">
      <div class="v13-header-left">
        <button
          type="button"
          class="v13-btn v13-btn--ghost v13-back-btn"
          @click="handleBackClick"
        >
          ← 返回语文
        </button>
        <div class="v13-header-copy">
          <h1 id="v13-sc-heading">🧩 四年级修辞与句式转换工坊</h1>
          <p>
            <template v-if="activeChildName">{{ activeChildName }} 的句子魔术室 · </template>
            部编版四上 + 四下期末必考 {{ SENTENCE_CRAFT_BANK.length }} 题 · 5 大专项逐个击破
          </p>
        </div>
      </div>
      <div v-if="phase !== 'lobby'" class="v13-header-actions">
        <button
          type="button"
          class="v13-btn v13-btn--ghost"
          @click="returnToLobby"
        >
          换专项
        </button>
      </div>
    </header>

    <div class="v13-sc-body">
        <!-- 1. 专项大厅 -->
        <template v-if="phase === 'lobby'">
          <div class="v13-sc-stats-strip">
            <div class="v13-stat-tile">
              <small>累计练兵轮次</small>
              <strong>{{ stats?.sessions ?? 0 }} 轮</strong>
            </div>
            <div class="v13-stat-tile">
              <small>历史正确率</small>
              <strong>{{ historyAccuracy }}</strong>
            </div>
            <div class="v13-stat-tile">
              <small>累计答对题数</small>
              <strong>{{ stats?.totalCorrect ?? 0 }} / {{ stats?.totalAnswered ?? 0 }} 题</strong>
            </div>
            <div class="v13-stat-tile">
              <small>最近练习</small>
              <strong>{{ stats?.lastDate || '待开启' }}</strong>
            </div>
          </div>

          <div class="v13-sc-hero">
            <div class="v13-sc-hero-copy">
              <span class="v13-badge v13-badge--mint" style="align-self: flex-start;">
                推荐 · 综合 8 题快练
              </span>
              <h3>5 大句式均衡抽题 · 期末句子满分冲刺</h3>
              <p>
                一轮覆盖修辞辨析、反问陈述互改、把被字句与双重否定、直述改转述积木工坊、缩句与病句急救，每题附三步口诀与变动高亮对比！
              </p>
            </div>
            <button
              type="button"
              class="v13-btn v13-btn--primary"
              @click="startRound('mixed')"
            >
              🚀 开始综合 8 题快练
            </button>
          </div>

          <div class="v13-sc-cat-grid">
            <button
              v-for="cat in SENTENCE_CRAFT_CATEGORIES"
              :key="cat.category"
              type="button"
              class="v13-sc-cat-card"
              @click="startRound(cat.category)"
            >
              <div class="v13-sc-cat-top">
                <span class="v13-sc-cat-emoji" aria-hidden="true">{{ cat.emoji }}</span>
                <span class="v13-badge v13-badge--sky">{{ cat.count }} 题专项</span>
              </div>
              <strong>{{ cat.label }}</strong>
              <p>{{ cat.description }}</p>
            </button>
          </div>
        </template>

        <!-- 2. 互动答题 -->
        <template v-else-if="phase === 'quiz' && currentQuestion">
          <div class="v13-sc-hud">
            <div class="v13-badge-row">
              <span class="v13-badge v13-badge--sky">{{ activeModeLabel }}</span>
              <span class="v13-badge v13-badge--violet">
                {{ currentQuestion.gradeLabel }} · {{ currentQuestion.sourceTag }}
              </span>
              <span class="v13-badge v13-badge--amber">
                第 {{ currentIndex + 1 }} / {{ questions.length }} 题
              </span>
            </div>

            <div class="v13-badge-row">
              <span v-if="currentStreak > 0" class="v13-badge v13-badge--mint">
                🔥 连对 ×{{ currentStreak }}
              </span>
              <span class="v13-badge v13-badge--mint">
                已对 {{ correctCount }} 题
              </span>
            </div>
          </div>

          <div class="v13-progress-track" aria-hidden="true">
            <div class="v13-progress-fill" :style="{ width: `${progressPercent}%` }" />
          </div>

          <article class="v13-sc-q-card">
            <div class="v13-sc-q-head">
              <div class="v13-badge-row">
                <span class="v13-badge v13-badge--sky">{{ currentQuestion.categoryLabel }}</span>
                <span v-if="isCurrentAnswered" class="v13-badge v13-badge--amber">
                  🔎 {{ currentQuestion.focusTag }}
                </span>
              </div>
              <button
                type="button"
                class="v13-btn v13-btn--amber"
                :aria-expanded="showFormula"
                @click="toggleFormula"
              >
                {{ showFormula ? '🙈 收起口诀' : '🧭 解题三步口诀' }}
              </button>
            </div>

            <!-- 解题三步口诀（不剧透答案） -->
            <div v-if="showFormula" class="v13-formula-box" aria-live="polite">
              <strong>🧭 解题三步口诀（只授方法，不剧透答案哦）：</strong>
              <ol>
                <li
                  v-for="(step, idx) in currentQuestion.threeStepFormula"
                  :key="`${currentQuestion.id}-step-${idx}`"
                >
                  {{ step }}
                </li>
              </ol>
            </div>

            <div class="v13-sc-prompt-row">
              <p class="v13-sc-prompt">{{ currentQuestion.prompt }}</p>
              <button
                v-if="speechSupported"
                type="button"
                class="v13-btn v13-btn--soft"
                @click="toggleSpeakQuestion"
              >
                {{ isSpeaking ? '⏹ 停止' : '🔊 读题' }}
              </button>
            </div>

            <div class="v13-sc-origin-box">
              <span class="v13-sc-origin-label">📌 原句</span>
              <p class="v13-sc-origin-text">{{ currentQuestion.originalSentence }}</p>
            </div>

            <!-- 直述句改转述句：支持点选改写积木 / 精选辨析选项自由切换 -->
            <div
              v-if="hasRewriteBlocks && !isCurrentAnswered"
              class="v13-badge-row"
              role="group"
              aria-label="切换直述改转述作答方式"
            >
              <button
                type="button"
                class="v13-pill"
                :class="{ 'is-active': reportedInputMode === 'blocks' }"
                @click="switchReportedInputMode('blocks')"
              >
                🧱 点选改写积木（推荐）
              </button>
              <button
                type="button"
                class="v13-pill"
                :class="{ 'is-active': reportedInputMode === 'choices' }"
                @click="switchReportedInputMode('choices')"
              >
                📝 精选四选一
              </button>
            </div>

            <!-- 模式 A：点选改写积木 -->
            <div v-if="isUsingBlocks && currentQuestion.rewriteTemplate && currentQuestion.rewriteSlots" class="v13-builder-box">
              <div class="v13-builder-preview" aria-live="polite">
                <template
                  v-for="(part, pIdx) in currentQuestion.rewriteTemplate"
                  :key="`${currentQuestion.id}-tpl-${pIdx}`"
                >
                  <span v-if="part.type === 'text'">{{ part.value }}</span>
                  <span
                    v-else
                    class="v13-builder-slot-pill"
                    :class="{
                      'is-filled': Boolean(slotSelections[part.slotId]) && !isSlotWrong(part.slotId),
                      'is-wrong': isSlotWrong(part.slotId)
                    }"
                  >
                    {{ slotSelections[part.slotId] ?? '点选积木' }}
                  </span>
                </template>
              </div>

              <div class="v13-builder-rows">
                <div
                  v-for="slot in currentQuestion.rewriteSlots"
                  :key="`${currentQuestion.id}-${slot.id}`"
                  class="v13-builder-row"
                >
                  <span class="v13-builder-row-label">
                    {{ slot.label }}（原句：{{ slot.originalToken }}）
                  </span>
                  <div class="v13-builder-choices">
                    <button
                      v-for="choice in slot.choices"
                      :key="`${slot.id}-${choice}`"
                      type="button"
                      class="v13-slot-btn"
                      :class="{ 'is-selected': slotSelections[slot.id] === choice }"
                      :disabled="isCurrentAnswered"
                      @click="selectSlotChoice(slot.id, choice)"
                    >
                      {{ choice }}
                    </button>
                  </div>
                </div>
              </div>

              <div v-if="!isCurrentAnswered" style="display: flex; gap: 10px; flex-wrap: wrap;">
                <button
                  type="button"
                  class="v13-btn v13-btn--primary"
                  :disabled="!allSlotsSelected"
                  @click="submitBlockRewrite"
                >
                  ✅ 提交改写积木
                </button>
                <button
                  type="button"
                  class="v13-btn v13-btn--ghost"
                  @click="clearBlockSelections"
                >
                  重置积木
                </button>
              </div>
            </div>

            <!-- 模式 B：四选一精选辨析 -->
            <div v-else class="v13-opt-list">
              <button
                v-for="(opt, optIdx) in currentQuestion.options"
                :key="`${currentQuestion.id}-opt-${optIdx}`"
                type="button"
                class="v13-opt-btn"
                :disabled="isCurrentAnswered"
                :class="{
                  'is-correct': isCurrentAnswered && optIdx === currentQuestion.answerIndex,
                  'is-wrong': selectedOption === optIdx && optIdx !== currentQuestion.answerIndex
                }"
                @click="chooseOption(optIdx)"
              >
                <span class="v13-opt-letter">{{ ['A', 'B', 'C', 'D'][optIdx] }}</span>
                <span>{{ opt }}</span>
              </button>
            </div>

            <!-- 答后即时解析：原句 vs 改写句关键变动高亮对比 -->
            <div
              v-if="isCurrentAnswered && currentAnswerRecord"
              class="v13-feedback-box"
              :class="currentAnswerRecord.correct ? 'is-ok' : 'is-miss'"
              aria-live="polite"
            >
              <strong>
                {{
                  currentAnswerRecord.correct
                    ? '🌟 漂亮！你已经精准掌握这道句式魔法啦！'
                    : '💡 差一点点！看看下面的高亮变化对比，再记牢口诀就不丢分啦：'
                }}
              </strong>

              <div class="v13-diff-card">
                <div class="v13-diff-line">
                  <span class="v13-diff-tag v13-diff-tag--before">原句重点</span>
                  <span>
                    <template v-for="(seg, idx) in originalSegments" :key="`orig-${idx}`">
                      <span v-if="seg.highlighted" class="v13-hl-from">{{ seg.text }}</span>
                      <span v-else>{{ seg.text }}</span>
                    </template>
                  </span>
                </div>

                <div class="v13-diff-line">
                  <span class="v13-diff-tag v13-diff-tag--after">标准改写</span>
                  <span>
                    <template v-for="(seg, idx) in transformedSegments" :key="`trans-${idx}`">
                      <span v-if="seg.highlighted" class="v13-hl-to">{{ seg.text }}</span>
                      <span v-else>{{ seg.text }}</span>
                    </template>
                  </span>
                </div>

                <div class="v13-diff-chips">
                  <span
                    v-for="(hl, hIdx) in currentQuestion.highlights"
                    :key="`hl-${hIdx}`"
                    class="v13-diff-chip"
                  >
                    {{ hl.from }} → {{ hl.to }}（{{ hl.note }}）
                  </span>
                </div>
              </div>

              <div v-if="currentQuestion.correctionSymbolTip" class="v13-symbol-tip">
                ✏️ {{ currentQuestion.correctionSymbolTip }}
              </div>

              <p>📝 解析：{{ currentQuestion.explanation }}</p>
            </div>

            <div
              v-if="isCurrentAnswered"
              style="display: flex; justify-content: flex-end;"
            >
              <button
                type="button"
                class="v13-btn v13-btn--primary"
                @click="goNextQuestion"
              >
                {{ currentIndex + 1 >= questions.length ? '查看本轮战报 🏅' : '下一题 →' }}
              </button>
            </div>
          </article>
        </template>

        <!-- 3. 总结战报 -->
        <template v-else-if="phase === 'summary'">
          <div class="v13-summary-card">
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;">
              <div>
                <h3 style="margin: 0; font-size: 1.18rem; font-weight: 900;">
                  {{
                    correctCount === answers.length
                      ? '🏆 满分通关！四年级句子改造大师！'
                      : roundAccuracy >= 75
                        ? '🌟 发挥出色！期末句子题稳稳拿高分！'
                        : '🌱 收获满满！把下面几道易错句再看一遍就更稳啦！'
                  }}
                </h3>
                <p style="margin: 4px 0 0; font-size: 0.86rem; opacity: 0.9;">
                  {{ activeModeLabel }} · 本轮战绩已记录
                </p>
              </div>
              <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                <button
                  type="button"
                  class="v13-btn v13-btn--primary"
                  @click="startRound(activeMode)"
                >
                  再来一轮 8 题
                </button>
                <button
                  type="button"
                  class="v13-btn v13-btn--ghost"
                  @click="returnToLobby"
                >
                  返回换专项
                </button>
              </div>
            </div>

            <div class="v13-summary-metrics">
              <div class="v13-stat-tile">
                <small>本轮得分</small>
                <strong>{{ correctCount }} / {{ answers.length }} 题</strong>
              </div>
              <div class="v13-stat-tile">
                <small>本轮正确率</small>
                <strong>{{ roundAccuracy }}%</strong>
              </div>
              <div class="v13-stat-tile">
                <small>最高连对</small>
                <strong>🔥 {{ bestStreak }} 连对</strong>
              </div>
            </div>
          </div>

          <div v-if="wrongRecords.length > 0" class="v13-wrong-box">
            <h4 style="margin: 0; font-size: 0.98rem; font-weight: 900;">
              📌 本轮错题速览（{{ wrongRecords.length }} 题）
            </h4>
            <article
              v-for="rec in wrongRecords"
              :key="rec.question.id"
              class="v13-wrong-item"
            >
              <strong>【{{ rec.question.categoryLabel }} · {{ rec.question.focusTag }}】</strong>
              <span>原句：{{ rec.question.originalSentence }}</span>
              <span>✅ 标准：{{ rec.question.transformedSentence }}</span>
              <span>💡 {{ rec.question.explanation }}</span>
            </article>
          </div>

          <div v-else class="v13-feedback-box is-ok">
            <strong>🎉 本轮零失误！修辞辨析、句式互改与缩句病句全部拿捏得稳稳的！</strong>
          </div>
        </template>
    </div>
  </section>
</template>
