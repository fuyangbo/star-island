<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue';
import {
  ANNOTATION_PROOFREAD_BANK,
  CHAR_BREAKDOWN_BANK,
  computeCharAnnotationMasteryStats,
  pickAnnotationRound,
  pickCharPracticeRound,
  PROOFREAD_SYMBOLS,
  type AnnotationKindFilter,
  type AnnotationProofreadItem,
  type CharBreakdownItem,
  type CharTermFilter
} from '../data/chineseCharAnnotation';
import type { PortalCharAnnotationStats } from '../types/game';
import { createChineseSpeaker } from '../utils/chineseSpeech';
import {
  playCelebrationSound,
  playMagicSound,
  playSoftNudgeSound,
  playTapSound
} from '../utils/soundEngine';
import '../styles/chinese-v14.css';

const props = defineProps<{
  childName?: string;
  soundEnabled?: boolean;
  stats?: PortalCharAnnotationStats;
}>();

const emit = defineEmits<{
  exit: [];
  completeSession: [payload: { correct: number; total: number; masteredIds: string[] }];
}>();

type StudioMode = 'char' | 'annotation';
type SessionPhase = 'quiz' | 'summary';

interface CharAnswerRecord {
  item: CharBreakdownItem;
  selectedIdx: number;
  correct: boolean;
}

interface AnnoAnswerRecord {
  item: AnnotationProofreadItem;
  selectedIdx: number;
  correct: boolean;
}

const CHAR_ROUND_SIZE = 8;
const ANNO_ROUND_SIZE = 6;
const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

const activeMode = ref<StudioMode>('char');
const charTermFilter = ref<CharTermFilter>('all');
const annoKindFilter = ref<AnnotationKindFilter>('all');
const phase = ref<SessionPhase>('quiz');

const charQueue = ref<CharBreakdownItem[]>(pickCharPracticeRound('all', CHAR_ROUND_SIZE));
const charIndex = ref(0);
const charSelectedIdx = ref<number | null>(null);
const charRecords = ref<CharAnswerRecord[]>([]);

const annoQueue = ref<AnnotationProofreadItem[]>(pickAnnotationRound('all', ANNO_ROUND_SIZE));
const annoIndex = ref(0);
const annoSelectedIdx = ref<number | null>(null);
const annoRecords = ref<AnnoAnswerRecord[]>([]);

const currentStreak = ref(0);
const bestStreak = ref(0);
const localMasteredIds = ref<string[]>([]);

const speaker = createChineseSpeaker();
const speechSupported = computed(() => speaker.isSupported());
const isSpeaking = ref(false);

function playSound(kind: 'tap' | 'ok' | 'miss' | 'win'): void {
  if (props.soundEnabled === false) return;
  if (kind === 'tap') playTapSound();
  else if (kind === 'ok') playMagicSound();
  else if (kind === 'miss') playSoftNudgeSound();
  else playCelebrationSound();
}

function stopSpeech(): void {
  speaker.stop();
  isSpeaking.value = false;
}

const mergedMasteredIds = computed(() => {
  const combined = new Set<string>([
    ...(props.stats?.masteredIds ?? []),
    ...localMasteredIds.value
  ]);
  return Array.from(combined);
});

const masterySummary = computed(() =>
  computeCharAnnotationMasteryStats(mergedMasteredIds.value)
);

const historyAccuracy = computed(() => {
  const total = props.stats?.totalAnswered ?? 0;
  if (total <= 0) return '—';
  const correct = props.stats?.totalCorrect ?? 0;
  return `${Math.round((correct / total) * 100)}%`;
});

const currentCharItem = computed<CharBreakdownItem | null>(
  () => charQueue.value[charIndex.value] ?? null
);

const currentAnnoItem = computed<AnnotationProofreadItem | null>(
  () => annoQueue.value[annoIndex.value] ?? null
);

const isCurrentAnswered = computed(() =>
  activeMode.value === 'char'
    ? charSelectedIdx.value !== null
    : annoSelectedIdx.value !== null
);

const activeTotalCount = computed(() =>
  activeMode.value === 'char' ? charQueue.value.length : annoQueue.value.length
);

const activeCurrentIndex = computed(() =>
  activeMode.value === 'char' ? charIndex.value : annoIndex.value
);

const progressPercent = computed(() => {
  const total = activeTotalCount.value;
  if (total === 0) return 0;
  const done = activeCurrentIndex.value + (isCurrentAnswered.value ? 1 : 0);
  return Math.min(100, Math.round((done / total) * 100));
});

const roundCorrectCount = computed(() =>
  activeMode.value === 'char'
    ? charRecords.value.filter((r) => r.correct).length
    : annoRecords.value.filter((r) => r.correct).length
);

const roundAnsweredCount = computed(() =>
  activeMode.value === 'char' ? charRecords.value.length : annoRecords.value.length
);

const roundAccuracy = computed(() => {
  if (roundAnsweredCount.value === 0) return 0;
  return Math.round((roundCorrectCount.value / roundAnsweredCount.value) * 100);
});

const wrongCharRecords = computed(() => charRecords.value.filter((r) => !r.correct));
const wrongAnnoRecords = computed(() => annoRecords.value.filter((r) => !r.correct));

function startCharRound(filter: CharTermFilter = charTermFilter.value): void {
  stopSpeech();
  charTermFilter.value = filter;
  charQueue.value = pickCharPracticeRound(filter, CHAR_ROUND_SIZE);
  charIndex.value = 0;
  charSelectedIdx.value = null;
  charRecords.value = [];
  currentStreak.value = 0;
  bestStreak.value = 0;
  phase.value = 'quiz';
}

function startAnnoRound(filter: AnnotationKindFilter = annoKindFilter.value): void {
  stopSpeech();
  annoKindFilter.value = filter;
  annoQueue.value = pickAnnotationRound(filter, ANNO_ROUND_SIZE);
  annoIndex.value = 0;
  annoSelectedIdx.value = null;
  annoRecords.value = [];
  currentStreak.value = 0;
  bestStreak.value = 0;
  phase.value = 'quiz';
}

function switchMode(mode: StudioMode): void {
  if (activeMode.value === mode && phase.value === 'quiz') return;
  playSound('tap');
  activeMode.value = mode;
  if (mode === 'char') {
    startCharRound(charTermFilter.value);
  } else {
    startAnnoRound(annoKindFilter.value);
  }
}

function selectCharFilter(filter: CharTermFilter): void {
  playSound('tap');
  startCharRound(filter);
}

function selectAnnoFilter(filter: AnnotationKindFilter): void {
  playSound('tap');
  startAnnoRound(filter);
}

function toggleSpeakCurrent(): void {
  if (!speechSupported.value) return;
  if (isSpeaking.value) {
    stopSpeech();
    return;
  }
  playSound('tap');
  let lines: string[] = [];
  if (activeMode.value === 'char' && currentCharItem.value) {
    const item = currentCharItem.value;
    lines = [item.targetWord, item.exampleSentence];
  } else if (activeMode.value === 'annotation' && currentAnnoItem.value) {
    const item = currentAnnoItem.value;
    lines = item.noteText
      ? [item.prompt, item.passage, `旁批：${item.noteText}`]
      : [item.prompt, item.passage];
  }
  if (lines.length === 0) return;

  const ok = speaker.speakParagraphs(lines, {
    rate: 0.92,
    onEnd: () => {
      isSpeaking.value = false;
    },
    onError: () => {
      isSpeaking.value = false;
    }
  });
  isSpeaking.value = ok;
}

function recordStreak(correct: boolean): void {
  if (correct) {
    currentStreak.value += 1;
    if (currentStreak.value > bestStreak.value) {
      bestStreak.value = currentStreak.value;
    }
    playSound('ok');
  } else {
    currentStreak.value = 0;
    playSound('miss');
  }
}

function chooseCharOption(optIdx: number): void {
  const item = currentCharItem.value;
  if (!item || charSelectedIdx.value !== null) return;
  stopSpeech();
  charSelectedIdx.value = optIdx;
  const correct = optIdx === item.correctIndex;
  charRecords.value = [...charRecords.value, { item, selectedIdx: optIdx, correct }];
  if (correct && !localMasteredIds.value.includes(item.id)) {
    localMasteredIds.value = [...localMasteredIds.value, item.id];
  }
  recordStreak(correct);
}

function chooseAnnoOption(optIdx: number): void {
  const item = currentAnnoItem.value;
  if (!item || annoSelectedIdx.value !== null) return;
  stopSpeech();
  annoSelectedIdx.value = optIdx;
  const correct = optIdx === item.correctIndex;
  annoRecords.value = [...annoRecords.value, { item, selectedIdx: optIdx, correct }];
  if (correct && !localMasteredIds.value.includes(item.id)) {
    localMasteredIds.value = [...localMasteredIds.value, item.id];
  }
  recordStreak(correct);
}

function finishRound(): void {
  stopSpeech();
  phase.value = 'summary';
  playSound('win');
  const masteredIds =
    activeMode.value === 'char'
      ? charRecords.value.filter((r) => r.correct).map((r) => r.item.id)
      : annoRecords.value.filter((r) => r.correct).map((r) => r.item.id);

  emit('completeSession', {
    correct: roundCorrectCount.value,
    total: roundAnsweredCount.value,
    masteredIds
  });
}

function goNext(): void {
  stopSpeech();
  if (activeMode.value === 'char') {
    if (charIndex.value + 1 >= charQueue.value.length) {
      finishRound();
      return;
    }
    playSound('tap');
    charIndex.value += 1;
    charSelectedIdx.value = null;
  } else {
    if (annoIndex.value + 1 >= annoQueue.value.length) {
      finishRound();
      return;
    }
    playSound('tap');
    annoIndex.value += 1;
    annoSelectedIdx.value = null;
  }
}

function restartCurrentMode(): void {
  playSound('tap');
  if (activeMode.value === 'char') {
    startCharRound(charTermFilter.value);
  } else {
    startAnnoRound(annoKindFilter.value);
  }
}

function handleExit(): void {
  playSound('tap');
  stopSpeech();
  emit('exit');
}

onBeforeUnmount(() => {
  stopSpeech();
  speaker.dispose();
});
</script>

<template>
  <section class="v14-chi-page" aria-label="四年级易错字与批注修改工坊">
    <!-- 顶部全屏返回栏 -->
    <header class="v14-chi-header">
      <div class="v14-chi-header-left">
        <button
          type="button"
          class="v14-btn v14-btn--ghost"
          @click="handleExit"
        >
          ← 返回语文
        </button>
        <div class="v14-chi-header-copy">
          <h1>✍️ 四年级易错字与批注修改工坊</h1>
          <p>
            <template v-if="childName">{{ childName }} 的语文必考精练室 · </template>
            部编版四上/四下 {{ CHAR_BREAKDOWN_BANK.length }} 易错字部件拆解 + {{ ANNOTATION_PROOFREAD_BANK.length }} 批注阅读与修改符号
          </p>
        </div>
      </div>
      <div class="v14-chi-header-actions">
        <button
          type="button"
          class="v14-btn v14-btn--soft"
          @click="restartCurrentMode"
        >
          🔄 换一组题
        </button>
      </div>
    </header>

    <div class="v14-chi-body">
      <!-- 进度与统计条 -->
      <div class="v14-stats-strip">
        <div class="v14-stat-tile">
          <small>已攻克易错字</small>
          <strong>{{ masterySummary.charMastered }} / {{ masterySummary.charTotal }} 词</strong>
        </div>
        <div class="v14-stat-tile">
          <small>已攻克批注/修改</small>
          <strong>{{ masterySummary.annotationMastered }} / {{ masterySummary.annotationTotal }} 题</strong>
        </div>
        <div class="v14-stat-tile">
          <small>历史正确率</small>
          <strong>{{ historyAccuracy }}</strong>
        </div>
        <div class="v14-stat-tile">
          <small>累计完成轮次</small>
          <strong>{{ stats?.sessions ?? 0 }} 轮</strong>
        </div>
      </div>

      <!-- 双模式切换 + 筛选栏 -->
      <div class="v14-toolbar-row">
        <div class="v14-tab-bar" role="tablist" aria-label="切换学习模式">
          <button
            type="button"
            role="tab"
            class="v14-tab"
            :class="{ 'is-active': activeMode === 'char' }"
            :aria-selected="activeMode === 'char'"
            @click="switchMode('char')"
          >
            <span>✍️ 易错字部件拆解（{{ CHAR_BREAKDOWN_BANK.length }} 词）</span>
          </button>
          <button
            type="button"
            role="tab"
            class="v14-tab"
            :class="{ 'is-active': activeMode === 'annotation' }"
            :aria-selected="activeMode === 'annotation'"
            @click="switchMode('annotation')"
          >
            <span>📝 批注阅读与修改符号（{{ ANNOTATION_PROOFREAD_BANK.length }} 题）</span>
          </button>
        </div>

        <div
          v-if="activeMode === 'char'"
          class="v14-badge-row"
          role="group"
          aria-label="按学期筛选易错字"
        >
          <button
            type="button"
            class="v14-pill"
            :class="{ 'is-active': charTermFilter === 'all' }"
            @click="selectCharFilter('all')"
          >
            全部
          </button>
          <button
            type="button"
            class="v14-pill"
            :class="{ 'is-active': charTermFilter === '四上' }"
            @click="selectCharFilter('四上')"
          >
            四上
          </button>
          <button
            type="button"
            class="v14-pill"
            :class="{ 'is-active': charTermFilter === '四下' }"
            @click="selectCharFilter('四下')"
          >
            四下
          </button>
        </div>

        <div
          v-else
          class="v14-badge-row"
          role="group"
          aria-label="按题型筛选批注与修改符号"
        >
          <button
            type="button"
            class="v14-pill"
            :class="{ 'is-active': annoKindFilter === 'all' }"
            @click="selectAnnoFilter('all')"
          >
            全部
          </button>
          <button
            type="button"
            class="v14-pill"
            :class="{ 'is-active': annoKindFilter === 'annotation' }"
            @click="selectAnnoFilter('annotation')"
          >
            批注角度
          </button>
          <button
            type="button"
            class="v14-pill"
            :class="{ 'is-active': annoKindFilter === 'proofread' }"
            @click="selectAnnoFilter('proofread')"
          >
            修改符号
          </button>
        </div>
      </div>

      <!-- ==================== 答题主区 ==================== -->
      <template v-if="phase === 'quiz'">
        <div class="v14-toolbar-row">
          <div class="v14-badge-row">
            <span class="v14-badge v14-badge--amber">
              第 {{ activeCurrentIndex + 1 }} / {{ activeTotalCount }} 题
            </span>
            <span v-if="activeMode === 'char' && currentCharItem" class="v14-badge v14-badge--violet">
              {{ currentCharItem.unitTag }}
            </span>
            <span v-else-if="activeMode === 'annotation' && currentAnnoItem" class="v14-badge v14-badge--violet">
              {{ currentAnnoItem.unitTag }}
            </span>
          </div>
          <div class="v14-badge-row">
            <span v-if="currentStreak > 0" class="v14-badge v14-badge--mint">
              🔥 连对 ×{{ currentStreak }}
            </span>
            <span class="v14-badge v14-badge--sky">
              本轮已对 {{ roundCorrectCount }} 题
            </span>
          </div>
        </div>

        <div class="v14-progress-track" aria-hidden="true">
          <div class="v14-progress-fill" :style="{ width: `${progressPercent}%` }" />
        </div>

        <!-- 模式 A：易错字部件拆解 -->
        <article v-if="activeMode === 'char' && currentCharItem" class="v14-panel">
          <div class="v14-toolbar-row">
            <div class="v14-badge-row">
              <span class="v14-badge v14-badge--mint">{{ currentCharItem.term }}必考易错字</span>
              <span class="v14-badge v14-badge--sky">看拼音与语境，选出正确的字填入田字格</span>
            </div>
            <button
              v-if="speechSupported"
              type="button"
              class="v14-btn v14-btn--soft"
              @click="toggleSpeakCurrent"
            >
              {{ isSpeaking ? '⏹ 停止朗读' : '🔊 语音朗读词语与例句' }}
            </button>
          </div>

          <div class="v14-char-stage">
            <div class="v14-tianzige-wrap">
              <div class="v14-tianzige" aria-label="田字格目标字展示">
                <span
                  class="v14-tianzige-char"
                  :class="{ 'is-placeholder': charSelectedIdx === null }"
                >
                  {{ charSelectedIdx === null ? '？' : currentCharItem.focusChar }}
                </span>
              </div>
              <span class="v14-badge v14-badge--amber">
                {{ charSelectedIdx === null ? '待填入目标字' : `正确字形：${currentCharItem.focusChar}` }}
              </span>
            </div>

            <div class="v14-char-meta">
              <span class="v14-char-pinyin">{{ currentCharItem.pinyin }}</span>
              <p class="v14-char-word">
                {{ charSelectedIdx === null ? currentCharItem.maskedWord : currentCharItem.targetWord }}
              </p>
              <p class="v14-char-sentence">
                📖 例句：{{
                  charSelectedIdx === null
                    ? currentCharItem.exampleSentence.replace(
                        currentCharItem.targetWord,
                        currentCharItem.maskedWord
                      )
                    : currentCharItem.exampleSentence
                }}
              </p>
            </div>
          </div>

          <div class="v14-char-options" role="group" aria-label="选择正确的易错字">
            <button
              v-for="(optChar, idx) in currentCharItem.options"
              :key="`${currentCharItem.id}-opt-${idx}`"
              type="button"
              class="v14-char-opt-btn"
              :disabled="charSelectedIdx !== null"
              :class="{
                'is-correct': charSelectedIdx !== null && idx === currentCharItem.correctIndex,
                'is-wrong': charSelectedIdx === idx && idx !== currentCharItem.correctIndex
              }"
              @click="chooseCharOption(idx)"
            >
              <span class="v14-char-opt-glyph">{{ optChar }}</span>
              <span class="v14-char-opt-key">选项 {{ OPTION_LETTERS[idx] }}</span>
            </button>
          </div>

          <!-- 答后即时展开：汉字部件积木拆解 + 易错避坑口诀 -->
          <div
            v-if="charSelectedIdx !== null"
            class="v14-feedback-box"
            :class="charSelectedIdx === currentCharItem.correctIndex ? 'is-ok' : 'is-miss'"
            aria-live="polite"
          >
            <strong>
              {{
                charSelectedIdx === currentCharItem.correctIndex
                  ? `🌟 答对啦！「${currentCharItem.targetWord}」的「${currentCharItem.focusChar}」牢牢拿下！`
                  : `💡 差点掉坑里啦！正确字是「${currentCharItem.focusChar}」（${currentCharItem.targetWord}），快看部件拆解记牢它：`
              }}
            </strong>

            <div class="v14-parts-box">
              <strong>🧱 汉字部件积木拆解：「{{ currentCharItem.focusChar }}」</strong>
              <div class="v14-parts-bricks">
                <template
                  v-for="(part, pIdx) in currentCharItem.parts"
                  :key="`${currentCharItem.id}-part-${pIdx}`"
                >
                  <span v-if="pIdx > 0" class="v14-part-plus" aria-hidden="true">+</span>
                  <span class="v14-part-brick">{{ part }}</span>
                </template>
              </div>
              <p class="v14-trap-tip">🛡️ 避坑口诀：{{ currentCharItem.trapTip }}</p>
            </div>
          </div>

          <div v-if="charSelectedIdx !== null" class="v14-toolbar-row" style="justify-content: flex-end;">
            <button type="button" class="v14-btn v14-btn--primary" @click="goNext">
              {{ charIndex + 1 >= charQueue.length ? '查看本轮结算 🏅' : '下一词 →' }}
            </button>
          </div>
        </article>

        <!-- 模式 B：批注式阅读 & 修改符号实操 -->
        <article v-else-if="activeMode === 'annotation' && currentAnnoItem" class="v14-panel">
          <div class="v14-toolbar-row">
            <div class="v14-badge-row">
              <span
                class="v14-badge"
                :class="currentAnnoItem.kind === 'annotation' ? 'v14-badge--mint' : 'v14-badge--rose'"
              >
                {{ currentAnnoItem.kind === 'annotation' ? '📌 批注式阅读' : '✏️ 修改符号改病句' }}
              </span>
              <span class="v14-badge v14-badge--sky">{{ currentAnnoItem.term }}同步要点</span>
              <span
                v-if="annoSelectedIdx !== null && currentAnnoItem.errorType"
                class="v14-badge v14-badge--amber"
              >
                🩺 病因：{{ currentAnnoItem.errorType }}
              </span>
            </div>
            <button
              v-if="speechSupported"
              type="button"
              class="v14-btn v14-btn--soft"
              @click="toggleSpeakCurrent"
            >
              {{ isSpeaking ? '⏹ 停止朗读' : '🔊 朗读题目' }}
            </button>
          </div>

          <!-- 修改符号题专属：4 种标准小学修改符号 SVG 图示卡 -->
          <div
            v-if="currentAnnoItem.kind === 'proofread'"
            class="v14-symbol-legend"
            aria-label="小学标准四种修改符号图例"
          >
            <div
              v-for="sym in PROOFREAD_SYMBOLS"
              :key="sym.type"
              class="v14-symbol-card"
              :class="{
                'is-highlighted':
                  annoSelectedIdx !== null && currentAnnoItem.symbolType === sym.type
              }"
            >
              <span
                class="v14-symbol-svg-badge"
                :class="`v14-symbol-svg-badge--${sym.tone}`"
                aria-hidden="true"
              >
                <!-- 改正号：底部椭圆圈住错词 + 弧线引出上方小圈 -->
                <svg
                  v-if="sym.type === 'replace'"
                  viewBox="0 0 40 40"
                  width="30"
                  height="30"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.4"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <ellipse cx="15" cy="27" rx="9" ry="5.5" />
                  <path d="M22 23 C25 16, 26 12, 31 12" />
                  <circle cx="31" cy="12" r="4.5" />
                </svg>
                <!-- 增补号：底部插入尖角 ∧ + 向上引出小圈 -->
                <svg
                  v-else-if="sym.type === 'insert'"
                  viewBox="0 0 40 40"
                  width="30"
                  height="30"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.4"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <path d="M12 31 L20 21 L28 31" />
                  <path d="M20 21 L20 14" />
                  <circle cx="20" cy="10" r="4.5" />
                </svg>
                <!-- 删去号：圈出多余词并带出斜向删去勾环 -->
                <svg
                  v-else-if="sym.type === 'delete'"
                  viewBox="0 0 40 40"
                  width="30"
                  height="30"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.4"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <ellipse cx="16" cy="25" rx="9.5" ry="6" />
                  <path d="M24 21 C29 14, 34 11, 29 9 C25 7.5, 23 13, 33 17" />
                </svg>
                <!-- 调换号：上下双向回环交换箭头 -->
                <svg
                  v-else
                  viewBox="0 0 40 40"
                  width="30"
                  height="30"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.4"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <path d="M7 22 C10 11, 18 11, 20 20 C22 29, 30 29, 33 18" />
                  <path d="M30 19 L33.5 17.5 L34.5 21.5" />
                  <path d="M10 21 L6.5 22.5 L5.5 18.5" />
                </svg>
              </span>
              <div class="v14-symbol-meta">
                <strong>{{ sym.name }}</strong>
                <span>{{ sym.shortLabel.replace(`${sym.name}`, '').replace(/[（）]/g, '') }}</span>
              </div>
            </div>
          </div>

          <p style="margin: 0; font-size: 1rem; font-weight: 900; line-height: 1.55;">
            {{ currentAnnoItem.prompt }}
          </p>

          <div class="v14-passage-box">
            <span class="v14-badge v14-badge--sky" style="align-self: flex-start;">
              {{ currentAnnoItem.kind === 'annotation' ? '📖 课内阅读片段' : '🩺 原句诊室' }}
            </span>
            <p class="v14-passage-text">{{ currentAnnoItem.passage }}</p>
            <span v-if="currentAnnoItem.highlightText" class="v14-highlight-chip">
              🔍 聚焦词句：{{ currentAnnoItem.highlightText }}
            </span>
          </div>

          <!-- 旁批便签气泡（仅“判断批注角度”题型显示） -->
          <div v-if="currentAnnoItem.noteText" class="v14-note-bubble">
            <small>💬 小读者旁批便签</small>
            <p>“{{ currentAnnoItem.noteText }}”</p>
          </div>

          <div class="v14-opt-list" role="group" aria-label="选择本题答案">
            <button
              v-for="(optText, idx) in currentAnnoItem.options"
              :key="`${currentAnnoItem.id}-opt-${idx}`"
              type="button"
              class="v14-opt-btn"
              :disabled="annoSelectedIdx !== null"
              :class="{
                'is-correct': annoSelectedIdx !== null && idx === currentAnnoItem.correctIndex,
                'is-wrong': annoSelectedIdx === idx && idx !== currentAnnoItem.correctIndex
              }"
              @click="chooseAnnoOption(idx)"
            >
              <span class="v14-opt-letter">{{ OPTION_LETTERS[idx] }}</span>
              <span>{{ optText }}</span>
            </button>
          </div>

          <!-- 答后即时反馈与修改前后对比 -->
          <div
            v-if="annoSelectedIdx !== null"
            class="v14-feedback-box"
            :class="annoSelectedIdx === currentAnnoItem.correctIndex ? 'is-ok' : 'is-miss'"
            aria-live="polite"
          >
            <strong>
              {{
                annoSelectedIdx === currentAnnoItem.correctIndex
                  ? '🌟 精准判断！你的四年级语文基本功太扎实啦！'
                  : '💡 再仔细对照下面的精讲，下次一定一眼看准！'
              }}
            </strong>

            <div v-if="currentAnnoItem.revisedSentence" class="v14-compare-card">
              <div class="v14-compare-row">
                <span class="v14-badge v14-badge--rose">病句原文</span>
                <span>{{ currentAnnoItem.passage }}</span>
              </div>
              <div class="v14-compare-row">
                <span class="v14-badge v14-badge--mint">修改后正确句</span>
                <span>{{ currentAnnoItem.revisedSentence }}</span>
              </div>
            </div>

            <p>📝 精讲：{{ currentAnnoItem.explanation }}</p>
          </div>

          <div v-if="annoSelectedIdx !== null" class="v14-toolbar-row" style="justify-content: flex-end;">
            <button type="button" class="v14-btn v14-btn--primary" @click="goNext">
              {{ annoIndex + 1 >= annoQueue.length ? '查看本轮结算 🏅' : '下一题 →' }}
            </button>
          </div>
        </article>
      </template>

      <!-- ==================== 本轮结算战报 ==================== -->
      <template v-else>
        <div class="v14-summary-card">
          <div class="v14-toolbar-row">
            <div>
              <h2 style="margin: 0; font-size: 1.18rem; font-weight: 900;">
                {{
                  roundCorrectCount === roundAnsweredCount
                    ? '🏆 满分通关！四年级字词与批注小能手！'
                    : roundAccuracy >= 75
                      ? '🌟 表现亮眼！已经稳稳掌握大部分必考点！'
                      : '🌱 收获满满！把下面错题口诀再看一遍就更稳啦！'
                }}
              </h2>
              <p style="margin: 4px 0 0; font-size: 0.86rem; font-weight: 600;">
                {{
                  activeMode === 'char'
                    ? `易错字部件拆解（本轮 ${CHAR_ROUND_SIZE} 词）`
                    : `批注阅读与修改符号（本轮 ${ANNO_ROUND_SIZE} 题）`
                }}
                · 本轮战绩已同步存档
              </p>
            </div>
            <div class="v14-badge-row">
              <button
                type="button"
                class="v14-btn v14-btn--primary"
                @click="restartCurrentMode"
              >
                🚀 再练一轮
              </button>
              <button
                type="button"
                class="v14-btn v14-btn--ghost"
                @click="switchMode(activeMode === 'char' ? 'annotation' : 'char')"
              >
                {{ activeMode === 'char' ? '去练批注与修改符号 →' : '去练易错字拆解 →' }}
              </button>
            </div>
          </div>

          <div class="v14-summary-metrics">
            <div class="v14-stat-tile">
              <small>本轮得分</small>
              <strong>{{ roundCorrectCount }} / {{ roundAnsweredCount }} 题</strong>
            </div>
            <div class="v14-stat-tile">
              <small>本轮正确率</small>
              <strong>{{ roundAccuracy }}%</strong>
            </div>
            <div class="v14-stat-tile">
              <small>最高连对</small>
              <strong>🔥 {{ bestStreak }} 连对</strong>
            </div>
          </div>
        </div>

        <!-- 易错字本轮错题速览 -->
        <div v-if="activeMode === 'char' && wrongCharRecords.length > 0" class="v14-panel">
          <h3 style="margin: 0; font-size: 1rem; font-weight: 900;">
            📌 本轮易错字复盘（{{ wrongCharRecords.length }} 词）
          </h3>
          <div class="v14-review-list">
            <article
              v-for="rec in wrongCharRecords"
              :key="rec.item.id"
              class="v14-review-item"
            >
              <strong>
                {{ rec.item.targetWord }}（{{ rec.item.pinyin }}）· 易错字「{{ rec.item.focusChar }}」
              </strong>
              <span>🧱 部件拆解：{{ rec.item.parts.join(' + ') }}</span>
              <span>🛡️ 口诀：{{ rec.item.trapTip }}</span>
            </article>
          </div>
        </div>

        <!-- 批注与修改符号本轮错题速览 -->
        <div v-else-if="activeMode === 'annotation' && wrongAnnoRecords.length > 0" class="v14-panel">
          <h3 style="margin: 0; font-size: 1rem; font-weight: 900;">
            📌 本轮错题精讲复盘（{{ wrongAnnoRecords.length }} 题）
          </h3>
          <div class="v14-review-list">
            <article
              v-for="rec in wrongAnnoRecords"
              :key="rec.item.id"
              class="v14-review-item"
            >
              <strong>【{{ rec.item.unitTag }}】{{ rec.item.passage }}</strong>
              <span>✅ 正确答案：{{ rec.item.options[rec.item.correctIndex] }}</span>
              <span v-if="rec.item.revisedSentence">✨ 改后正确句：{{ rec.item.revisedSentence }}</span>
              <span>📝 {{ rec.item.explanation }}</span>
            </article>
          </div>
        </div>

        <div v-else class="v14-feedback-box is-ok">
          <strong>🎉 本轮零失误！继续保持这份细心和语感，期末语文必拿高分！</strong>
        </div>
      </template>
    </div>
  </section>
</template>
