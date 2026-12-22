<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  getPoetryQuestionsForGrade,
  pickPoetryQuizRound,
  POETRY_QUIZ_TYPE_LABELS,
  type PoetryQuizQuestion
} from '../data/chinesePoetryQuiz';
import { GRADE_META } from '../data/levelsCatalog';
import type { GradeLevel } from '../types/game';
import { createChineseSpeaker } from '../utils/chineseSpeech';
import {
  playCelebrationSound,
  playMagicSound,
  playSoftNudgeSound,
  playTapSound
} from '../utils/soundEngine';
import '../styles/chinese-v14.css';

interface PoetryAnswerRecord {
  question: PoetryQuizQuestion;
  selectedIndex: number;
  ok: boolean;
}

const QUESTIONS_PER_ROUND = 6;
const GRADE_CHOICES: readonly GradeLevel[] = [4, 5, 6];
const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

const props = defineProps<{
  grade?: GradeLevel;
  childName?: string;
  soundEnabled?: boolean;
  masteredIds?: string[];
}>();

const emit = defineEmits<{
  exit: [];
  completeQuiz: [
    payload: { correct: number; total: number; starsEarned: number; masteredIds: string[] }
  ];
}>();

const speaker = createChineseSpeaker();
const speechSupported = computed(() => speaker.isSupported());

const activeGrade = ref<GradeLevel>(props.grade ?? 4);
const questions = ref<PoetryQuizQuestion[]>([]);
const currentIndex = ref(0);
const selectedIndex = ref<number | null>(null);
const answers = ref<PoetryAnswerRecord[]>([]);
const finished = ref(false);
const starsEarned = ref(0);
const isRetryMistakesRound = ref(false);
const reviewFilter = ref<'wrong' | 'all'>('wrong');
const isSpeaking = ref(false);
const sessionMasteredIds = ref<string[]>([]);

const combinedMasteredIds = computed(() =>
  Array.from(new Set([...(props.masteredIds ?? []), ...sessionMasteredIds.value]))
);

const displayChildName = computed(() => props.childName?.trim() || '小同学');
const gradeBankCount = computed(() => getPoetryQuestionsForGrade(activeGrade.value).length);

const currentQuestion = computed<PoetryQuizQuestion | null>(
  () => questions.value[currentIndex.value] ?? null
);

const correctCount = computed(() => answers.value.filter((item) => item.ok).length);
const wrongRecords = computed(() => answers.value.filter((item) => !item.ok));

const progressPercent = computed(() => {
  if (questions.value.length === 0) return 0;
  const doneCount = finished.value
    ? questions.value.length
    : currentIndex.value + (selectedIndex.value !== null ? 1 : 0);
  return Math.round((doneCount / questions.value.length) * 100);
});

const accuracyPercent = computed(() => {
  if (questions.value.length === 0) return 0;
  return Math.round((correctCount.value / questions.value.length) * 100);
});

const visibleReviewRecords = computed(() => {
  if (reviewFilter.value === 'wrong' && wrongRecords.value.length > 0) {
    return wrongRecords.value;
  }
  return answers.value;
});

function sfxTap(): void {
  if (props.soundEnabled !== false) playTapSound();
}

function sfxMagic(): void {
  if (props.soundEnabled !== false) playMagicSound();
}

function sfxNudge(): void {
  if (props.soundEnabled !== false) playSoftNudgeSound();
}

function sfxCelebrate(): void {
  if (props.soundEnabled !== false) playCelebrationSound();
}

function stopSpeech(): void {
  speaker.stop();
  isSpeaking.value = false;
}

function speakSegments(segments: readonly string[]): void {
  if (!speechSupported.value) return;
  sfxTap();
  const ok = speaker.speakParagraphs(segments, {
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

function speakCurrentPrompt(): void {
  const q = currentQuestion.value;
  if (!q) return;
  const spokenPrompt = q.prompt.replace(/_{2,}/g, '，下一句是什么？');
  speakSegments([`${q.sourceTitle}，${q.author}`, spokenPrompt]);
}

function speakQuestionAnswerAndExplain(q: PoetryQuizQuestion): void {
  const answerText = q.options[q.correctIndex] ?? '';
  speakSegments([`${q.sourceTitle}，正确答案：${answerText}`, q.explanation]);
}

function startNewRound(gradeToUse: GradeLevel = activeGrade.value): void {
  stopSpeech();
  activeGrade.value = gradeToUse;
  isRetryMistakesRound.value = false;
  questions.value = pickPoetryQuizRound(
    gradeToUse,
    combinedMasteredIds.value,
    QUESTIONS_PER_ROUND
  );
  currentIndex.value = 0;
  selectedIndex.value = null;
  answers.value = [];
  finished.value = false;
  starsEarned.value = 0;
  reviewFilter.value = 'wrong';
}

function startRetryWrongRound(): void {
  if (wrongRecords.value.length === 0) return;
  sfxTap();
  stopSpeech();
  isRetryMistakesRound.value = true;
  questions.value = wrongRecords.value.map((rec) => rec.question);
  currentIndex.value = 0;
  selectedIndex.value = null;
  answers.value = [];
  finished.value = false;
  starsEarned.value = 0;
  reviewFilter.value = 'wrong';
}

function switchGrade(nextGrade: GradeLevel): void {
  if (activeGrade.value === nextGrade && !finished.value) return;
  sfxTap();
  startNewRound(nextGrade);
}

function selectOption(optIdx: number): void {
  const q = currentQuestion.value;
  if (!q || selectedIndex.value !== null) return;
  stopSpeech();
  selectedIndex.value = optIdx;
  const ok = optIdx === q.correctIndex;
  answers.value = [
    ...answers.value,
    { question: q, selectedIndex: optIdx, ok }
  ];
  if (ok) {
    if (!sessionMasteredIds.value.includes(q.id)) {
      sessionMasteredIds.value = [...sessionMasteredIds.value, q.id];
    }
    sfxMagic();
  } else {
    sfxNudge();
  }
}

function computeStarsForRound(correct: number, total: number): number {
  if (total <= 0 || correct <= 0) return 0;
  if (correct === total) return 3;
  if (correct >= Math.ceil(total * 0.65)) return 2;
  return 1;
}

function advanceQuestion(): void {
  if (selectedIndex.value === null) return;
  sfxTap();
  stopSpeech();
  if (currentIndex.value + 1 < questions.value.length) {
    currentIndex.value += 1;
    selectedIndex.value = null;
    return;
  }

  finished.value = true;
  const total = questions.value.length;
  const correct = correctCount.value;
  const earned = isRetryMistakesRound.value ? 0 : computeStarsForRound(correct, total);
  starsEarned.value = earned;
  reviewFilter.value = wrongRecords.value.length > 0 ? 'wrong' : 'all';

  const roundMasteredIds = Array.from(
    new Set(answers.value.filter((item) => item.ok).map((item) => item.question.id))
  );

  emit('completeQuiz', {
    correct,
    total,
    starsEarned: earned,
    masteredIds: roundMasteredIds
  });
  sfxCelebrate();
}

function handleExit(): void {
  sfxTap();
  stopSpeech();
  emit('exit');
}

watch(
  () => props.grade,
  (nextGrade) => {
    if (nextGrade && nextGrade !== activeGrade.value) {
      startNewRound(nextGrade);
    }
  }
);

onMounted(() => {
  startNewRound(props.grade ?? 4);
});

onBeforeUnmount(() => {
  stopSpeech();
  speaker.dispose();
});
</script>

<template>
  <section class="v14-chi-page v15-poetry-page" aria-label="古诗与小古文名句接龙闯关">
    <!-- 顶部全屏返回栏 -->
    <header class="v14-chi-header">
      <div class="v14-chi-header-left">
        <button type="button" class="v14-btn v14-btn--ghost" @click="handleExit">
          ← 返回语文
        </button>
        <div class="v14-chi-header-copy">
          <h1>🏮 古诗 / 小古文名句接龙闯关</h1>
          <p>
            {{ displayChildName }} · {{ GRADE_META[activeGrade].label }}核心必背（本年级题库 {{ gradeBankCount }} 题）· 名句上下句接龙 + 重点字词释义
          </p>
        </div>
      </div>
      <div class="v14-chi-header-actions" role="group" aria-label="切换闯关年级">
        <button
          v-for="g in GRADE_CHOICES"
          :key="g"
          type="button"
          class="v14-pill"
          :class="{ 'is-active': activeGrade === g }"
          :aria-pressed="activeGrade === g"
          @click="switchGrade(g)"
        >
          {{ GRADE_META[g].label }}
        </button>
      </div>
    </header>

    <div class="v14-chi-body">
      <!-- 顶部进度条与本轮战绩 -->
      <div class="v14-panel v15-poetry-progress-card">
        <div class="v14-toolbar-row">
          <div class="v14-badge-row">
            <span class="v14-badge v14-badge--mint">
              {{ isRetryMistakesRound ? '🔁 错题巩固专场' : `🏮 每轮 ${QUESTIONS_PER_ROUND} 题闯关` }}
            </span>
            <span class="v14-badge v14-badge--sky">
              {{ GRADE_META[activeGrade].label }}
            </span>
            <span v-if="!finished && questions.length > 0" class="v14-badge v14-badge--amber">
              第 {{ currentIndex + 1 }} / {{ questions.length }} 题
            </span>
            <span v-else-if="finished" class="v14-badge v14-badge--amber">
              已完成 {{ questions.length }} / {{ questions.length }} 题
            </span>
          </div>
          <div class="v14-badge-row">
            <span class="v14-badge v14-badge--violet">
              当前答对 {{ correctCount }} 题
            </span>
          </div>
        </div>
        <div class="v14-progress-track" role="progressbar" :aria-valuenow="progressPercent" aria-valuemin="0" aria-valuemax="100">
          <div class="v14-progress-fill" :style="{ width: `${progressPercent}%` }"></div>
        </div>
      </div>

      <!-- ==================== 答题进行中（点选零输入） ==================== -->
      <section
        v-if="!finished && currentQuestion"
        class="v14-panel v15-poetry-stage"
        aria-live="polite"
      >
        <div class="v14-toolbar-row">
          <div class="v14-badge-row">
            <span class="v14-badge v14-badge--mint">
              {{
                currentQuestion.type === 'line-relay'
                  ? `🎋 ${POETRY_QUIZ_TYPE_LABELS['line-relay']}`
                  : `🔍 ${POETRY_QUIZ_TYPE_LABELS['word-meaning']}`
              }}
            </span>
            <strong class="v15-poetry-source">
              《{{ currentQuestion.sourceTitle }}》 · {{ currentQuestion.author }}
            </strong>
          </div>
          <button
            v-if="speechSupported"
            type="button"
            class="v14-btn v14-btn--soft"
            @click="speakCurrentPrompt"
          >
            🔊 {{ isSpeaking ? '朗读中…' : '朗读题目' }}
          </button>
        </div>

        <div class="v15-poetry-prompt-box">
          <p class="v15-poetry-prompt-text">{{ currentQuestion.prompt }}</p>
        </div>

        <div class="v15-poetry-options" role="group" aria-label="点选正确答案">
          <button
            v-for="(option, optIdx) in currentQuestion.options"
            :key="optIdx"
            type="button"
            class="v15-poetry-opt-btn"
            :class="{
              'is-correct':
                selectedIndex !== null && optIdx === currentQuestion.correctIndex,
              'is-wrong':
                selectedIndex === optIdx && optIdx !== currentQuestion.correctIndex
            }"
            :disabled="selectedIndex !== null"
            @click="selectOption(optIdx)"
          >
            <span class="v15-poetry-opt-key">{{ OPTION_LETTERS[optIdx] }}</span>
            <span class="v15-poetry-opt-text">{{ option }}</span>
          </button>
        </div>

        <!-- 即时解析与普通话朗读 -->
        <div
          v-if="selectedIndex !== null"
          class="v15-poetry-explain"
          :class="selectedIndex === currentQuestion.correctIndex ? 'is-ok' : 'is-try'"
          role="status"
        >
          <div class="v14-toolbar-row">
            <strong class="v15-poetry-explain-title">
              {{
                selectedIndex === currentQuestion.correctIndex
                  ? '🌟 答对啦！古诗小达人再加一分！'
                  : `💡 正确答案是「${currentQuestion.options[currentQuestion.correctIndex]}」`
              }}
            </strong>
            <button
              v-if="speechSupported"
              type="button"
              class="v14-btn v14-btn--ghost"
              @click="speakQuestionAnswerAndExplain(currentQuestion)"
            >
              🔊 朗读名句与解析
            </button>
          </div>
          <p class="v15-poetry-explain-text">{{ currentQuestion.explanation }}</p>
          <div class="v15-poetry-explain-foot">
            <button
              type="button"
              class="v14-btn v14-btn--primary"
              @click="advanceQuestion"
            >
              {{
                currentIndex + 1 < questions.length
                  ? '下一题 →'
                  : '查看本轮成绩与错题复盘 →'
              }}
            </button>
          </div>
        </div>
      </section>

      <!-- ==================== 闯关结算与错题复盘 ==================== -->
      <section v-else-if="finished" class="v14-panel v15-poetry-summary" aria-live="polite">
        <div class="v15-poetry-summary-hero">
          <span class="v15-poetry-summary-emoji" aria-hidden="true">
            {{
              correctCount === questions.length
                ? '🏆'
                : correctCount >= Math.ceil(questions.length * 0.65)
                  ? '🌟'
                  : '🌱'
            }}
          </span>
          <div class="v15-poetry-summary-copy">
            <h2>
              本轮答对 {{ correctCount }} / {{ questions.length }} 题（正确率 {{ accuracyPercent }}%）
            </h2>
            <p>
              <template v-if="starsEarned > 0">
                本轮奖励 ⭐ +{{ starsEarned }} 颗荣誉星 ·
              </template>
              <template v-else-if="isRetryMistakesRound">
                错题专项巩固完成 ·
              </template>
              {{
                wrongRecords.length === 0
                  ? '全部答对，诗句与字词释义掌握得非常扎实！'
                  : `发现 ${wrongRecords.length} 道易错题，下方已为你整理好逐题解析与朗读复盘。`
              }}
            </p>
          </div>
        </div>

        <div class="v14-stats-strip">
          <div class="v14-stat-tile">
            <small>本轮答对</small>
            <strong>{{ correctCount }} / {{ questions.length }} 题</strong>
          </div>
          <div class="v14-stat-tile">
            <small>正确率</small>
            <strong>{{ accuracyPercent }}%</strong>
          </div>
          <div class="v14-stat-tile">
            <small>待巩固错题</small>
            <strong>{{ wrongRecords.length }} 题</strong>
          </div>
          <div class="v14-stat-tile">
            <small>本轮获得星星</small>
            <strong>⭐ +{{ starsEarned }} 星</strong>
          </div>
        </div>

        <!-- 复盘筛选栏 -->
        <div class="v14-toolbar-row">
          <div class="v14-tab-bar" role="tablist" aria-label="答题复盘筛选">
            <button
              v-if="wrongRecords.length > 0"
              type="button"
              role="tab"
              class="v14-tab"
              :class="{ 'is-active': reviewFilter === 'wrong' }"
              :aria-selected="reviewFilter === 'wrong'"
              @click="sfxTap(); reviewFilter = 'wrong'"
            >
              📌 错题复盘
              <span class="v14-tab-count">{{ wrongRecords.length }}</span>
            </button>
            <button
              type="button"
              role="tab"
              class="v14-tab"
              :class="{ 'is-active': reviewFilter === 'all' || wrongRecords.length === 0 }"
              :aria-selected="reviewFilter === 'all' || wrongRecords.length === 0"
              @click="sfxTap(); reviewFilter = 'all'"
            >
              📋 全部题目
              <span class="v14-tab-count">{{ answers.length }}</span>
            </button>
          </div>
        </div>

        <!-- 逐题复盘列表 -->
        <ol class="v15-poetry-review-list">
          <li
            v-for="(item, idx) in visibleReviewRecords"
            :key="`${item.question.id}-${idx}`"
            class="v15-poetry-review-item"
            :class="item.ok ? 'is-ok' : 'is-miss'"
          >
            <div class="v14-toolbar-row">
              <div class="v14-badge-row">
                <span class="v14-badge" :class="item.ok ? 'v14-badge--mint' : 'v14-badge--rose'">
                  {{ item.ok ? '✅ 答对' : '📌 待巩固' }}
                </span>
                <span class="v14-badge v14-badge--sky">
                  {{ POETRY_QUIZ_TYPE_LABELS[item.question.type] }}
                </span>
                <strong>《{{ item.question.sourceTitle }}》 · {{ item.question.author }}</strong>
              </div>
              <button
                v-if="speechSupported"
                type="button"
                class="v14-btn v14-btn--ghost"
                @click="speakQuestionAnswerAndExplain(item.question)"
              >
                🔊 朗读解析
              </button>
            </div>
            <p class="v15-poetry-review-prompt">{{ item.question.prompt }}</p>
            <div class="v15-poetry-review-ans">
              <span v-if="!item.ok" class="v15-poetry-ans-wrong">
                你的选择：{{ item.question.options[item.selectedIndex] }}
              </span>
              <span class="v15-poetry-ans-right">
                正确答案：{{ item.question.options[item.question.correctIndex] }}
              </span>
            </div>
            <p class="v15-poetry-review-exp">{{ item.question.explanation }}</p>
          </li>
        </ol>

        <div class="v14-badge-row">
          <button
            v-if="wrongRecords.length > 0"
            type="button"
            class="v14-btn v14-btn--amber"
            @click="startRetryWrongRound"
          >
            🔁 只重练本轮 {{ wrongRecords.length }} 道错题
          </button>
          <button
            type="button"
            class="v14-btn v14-btn--primary"
            @click="sfxTap(); startNewRound(activeGrade)"
          >
            🏮 再闯一轮（{{ QUESTIONS_PER_ROUND }} 题）
          </button>
          <button
            type="button"
            class="v14-btn v14-btn--ghost"
            @click="handleExit"
          >
            ← 返回语文
          </button>
        </div>
      </section>
    </div>
  </section>
</template>

<style>
.v15-poetry-progress-card {
  gap: 10px;
}

.v15-poetry-source {
  font-size: 0.94rem;
  font-weight: 900;
  color: var(--ink, #1d2f52);
}

body.eye-care .v15-poetry-source {
  color: #3b2e1f;
}

.v15-poetry-prompt-box {
  padding: 22px 20px;
  border-radius: 18px;
  background: linear-gradient(135deg, #f0f9ff 0%, #ecfdf5 55%, #fff7ed 100%);
  border: 1.5px solid rgba(15, 118, 110, 0.24);
  text-align: center;
}

body.eye-care .v15-poetry-prompt-box {
  background: linear-gradient(135deg, #f4ead2 0%, #ede8d2 100%);
  border-color: rgba(122, 92, 50, 0.3);
}

.v15-poetry-prompt-text {
  margin: 0;
  font-size: 1.24rem;
  font-weight: 900;
  line-height: 1.7;
  color: var(--ink, #1d2f52);
  word-break: break-word;
}

body.eye-care .v15-poetry-prompt-text {
  color: #3b2e1f;
}

.v15-poetry-options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.v15-poetry-opt-btn {
  min-height: 54px;
  padding: 12px 14px;
  border-radius: 16px;
  border: 2px solid var(--pt-subcard-border, rgba(116, 174, 222, 0.3));
  background: rgba(255, 255, 255, 0.96);
  color: var(--ink, #1d2f52);
  font-size: 0.98rem;
  font-weight: 800;
  display: flex;
  align-items: center;
  gap: 10px;
  text-align: left;
  line-height: 1.45;
  cursor: pointer;
  transition: transform 140ms ease, border-color 140ms ease, background-color 140ms ease;
}

.v15-poetry-opt-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  border-color: #0f766e;
  background: #f0fdfa;
}

.v15-poetry-opt-btn:disabled {
  cursor: default;
}

.v15-poetry-opt-btn.is-correct {
  border-color: #059669;
  background: #d1fae5;
  color: #065f46;
}

.v15-poetry-opt-btn.is-wrong {
  border-color: #e11d48;
  background: #ffe4e6;
  color: #9f1239;
}

body.eye-care .v15-poetry-opt-btn {
  background: #fcf7eb;
  border-color: rgba(122, 92, 50, 0.3);
  color: #3b2e1f;
}

body.eye-care .v15-poetry-opt-btn.is-correct {
  border-color: #2f5b37;
  background: #dce8d4;
  color: #1f4425;
}

body.eye-care .v15-poetry-opt-btn.is-wrong {
  border-color: #a43b3b;
  background: #f6e2de;
  color: #8a2c2c;
}

.v15-poetry-opt-key {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: #e4f4ff;
  color: #075985;
  font-size: 0.86rem;
  font-weight: 900;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.v15-poetry-opt-btn.is-correct .v15-poetry-opt-key {
  background: #059669;
  color: #ffffff;
}

.v15-poetry-opt-btn.is-wrong .v15-poetry-opt-key {
  background: #e11d48;
  color: #ffffff;
}

body.eye-care .v15-poetry-opt-key {
  background: #ece3cc;
  color: #4a3518;
}

.v15-poetry-opt-text {
  min-width: 0;
  word-break: break-word;
}

.v15-poetry-explain {
  padding: 16px;
  border-radius: 16px;
  border: 1.5px solid rgba(5, 150, 105, 0.3);
  background: #ecfdf5;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.v15-poetry-explain.is-try {
  background: #fffbeb;
  border-color: rgba(217, 119, 6, 0.34);
}

body.eye-care .v15-poetry-explain {
  background: #e4edd8;
  border-color: rgba(47, 91, 55, 0.34);
}

body.eye-care .v15-poetry-explain.is-try {
  background: #f4e4c4;
  border-color: rgba(145, 93, 28, 0.34);
}

.v15-poetry-explain-title {
  font-size: 1rem;
  font-weight: 900;
  color: var(--ink, #1d2f52);
}

.v15-poetry-explain-text {
  margin: 0;
  font-size: 0.94rem;
  font-weight: 600;
  line-height: 1.65;
  color: var(--ink, #1d2f52);
}

body.eye-care .v15-poetry-explain-title,
body.eye-care .v15-poetry-explain-text {
  color: #3b2e1f;
}

.v15-poetry-explain-foot {
  display: flex;
  justify-content: flex-end;
}

.v15-poetry-summary-hero {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px 18px;
  border-radius: 18px;
  background: linear-gradient(135deg, #e5f6ff 0%, #e7fbf2 55%, #fff4e6 100%);
  border: 1.5px solid rgba(15, 118, 110, 0.24);
}

body.eye-care .v15-poetry-summary-hero {
  background: linear-gradient(135deg, #f3e7ce 0%, #ece9d4 100%);
  border-color: rgba(122, 92, 50, 0.28);
}

.v15-poetry-summary-emoji {
  font-size: 2.3rem;
  line-height: 1;
}

.v15-poetry-summary-copy h2 {
  margin: 0;
  font-size: 1.16rem;
  font-weight: 900;
  color: var(--ink, #1d2f52);
}

.v15-poetry-summary-copy p {
  margin: 4px 0 0;
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--ink-muted, #4b5f82);
}

body.eye-care .v15-poetry-summary-copy h2 {
  color: #3b2e1f;
}

body.eye-care .v15-poetry-summary-copy p {
  color: #664f33;
}

.v15-poetry-review-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.v15-poetry-review-item {
  padding: 14px 16px;
  border-radius: 16px;
  border: 1.5px solid rgba(116, 174, 222, 0.26);
  background: #f8fcff;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.v15-poetry-review-item.is-ok {
  border-color: rgba(5, 150, 105, 0.28);
  background: #f2fbf7;
}

.v15-poetry-review-item.is-miss {
  border-color: rgba(217, 119, 6, 0.34);
  background: #fffbeb;
}

body.eye-care .v15-poetry-review-item {
  background: #fcf7eb;
  border-color: rgba(122, 92, 50, 0.28);
}

body.eye-care .v15-poetry-review-item.is-ok {
  background: #e9f0df;
  border-color: rgba(47, 91, 55, 0.3);
}

body.eye-care .v15-poetry-review-item.is-miss {
  background: #f6ebd4;
  border-color: rgba(145, 93, 28, 0.32);
}

.v15-poetry-review-prompt {
  margin: 0;
  font-size: 0.96rem;
  font-weight: 800;
  color: var(--ink, #1d2f52);
}

.v15-poetry-review-ans {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  font-size: 0.88rem;
  font-weight: 800;
}

.v15-poetry-ans-wrong {
  color: #be123c;
}

.v15-poetry-ans-right {
  color: #065f46;
}

body.eye-care .v15-poetry-ans-wrong {
  color: #8a2c2c;
}

body.eye-care .v15-poetry-ans-right {
  color: #1f4425;
}

.v15-poetry-review-exp {
  margin: 0;
  font-size: 0.88rem;
  font-weight: 600;
  line-height: 1.6;
  color: var(--ink-muted, #4b5f82);
}

body.eye-care .v15-poetry-review-prompt {
  color: #3b2e1f;
}

body.eye-care .v15-poetry-review-exp {
  color: #664f33;
}

@media (max-width: 767px) {
  .v15-poetry-options {
    grid-template-columns: minmax(0, 1fr);
  }

  .v15-poetry-prompt-text {
    font-size: 1.08rem;
  }

  .v15-poetry-explain-foot .v14-btn {
    width: 100%;
  }
}
</style>
