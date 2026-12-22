<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  BookmarkPlus,
  Check,
  Clock,
  Pause,
  Play,
  Printer,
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
  ENGLISH_FINAL_MOCK_PAPERS,
  FINAL_MOCK_PART_META,
  evaluateFinalMockPaper,
  getFinalMockPaperById,
  readExamSuiteProgress,
  recordFinalMockAttempt,
  resolveDefaultFinalMockPaperId,
  splitUnderlineSegment,
  type ExamSuiteProgress,
  type FinalMockAttemptRecord,
  type FinalMockEvaluation,
  type FinalMockPaper,
  type FinalMockPaperId,
  type FinalMockQuestion
} from '../englishExamSuite';

interface FinalMockPrintJob {
  paper: FinalMockPaper;
  childName: string;
  date: string;
}

const props = defineProps<{
  childId?: string;
  childName?: string;
  schoolLesson?: string;
  vocabItems?: EnglishVocabItem[];
}>();

const emit = defineEmits<{
  'toggle-vocab': [payload: { en: string; zh: string; source?: string }];
}>();

// ==================== 试卷与作答状态 ====================
const activePaperId = ref<FinalMockPaperId>(resolveDefaultFinalMockPaperId(props.schoolLesson));
const answers = ref<Record<string, number>>({});
const submitted = ref(false);
const evaluation = ref<FinalMockEvaluation | null>(null);
const wrongOnly = ref(false);
const batchCollectNotice = ref('');
const progress = ref<ExamSuiteProgress>(readExamSuiteProgress(props.childId));

const activePaper = computed<FinalMockPaper>(() => getFinalMockPaperById(activePaperId.value));

// ==================== 20 分钟倒计时（严格 clearInterval） ====================
const remainingSeconds = ref(activePaper.value.durationSeconds);
const timerPaused = ref(false);
let countdownTimer: ReturnType<typeof setInterval> | null = null;
let isUnmounted = false;

function clearCountdownTimer() {
  if (countdownTimer !== null) {
    clearInterval(countdownTimer);
    countdownTimer = null;
  }
}

function startCountdownTimer() {
  clearCountdownTimer();
  if (typeof window === 'undefined' || submitted.value || timerPaused.value) return;
  countdownTimer = setInterval(() => {
    if (isUnmounted || submitted.value || timerPaused.value) {
      clearCountdownTimer();
      return;
    }
    if (remainingSeconds.value <= 1) {
      remainingSeconds.value = 0;
      clearCountdownTimer();
      submitPaper(true);
      return;
    }
    remainingSeconds.value -= 1;
  }, 1000);
}

function toggleTimerPause() {
  if (submitted.value) return;
  timerPaused.value = !timerPaused.value;
  if (timerPaused.value) {
    clearCountdownTimer();
  } else {
    startCountdownTimer();
  }
}

const formattedClock = computed(() => {
  const sec = Math.max(0, remainingSeconds.value);
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
});

const elapsedSeconds = computed(() =>
  Math.max(0, activePaper.value.durationSeconds - remainingSeconds.value)
);

function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.trunc(seconds));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${mins} 分 ${String(rem).padStart(2, '0')} 秒`;
}

// ==================== Web Speech 朗读（仅交卷后开放，防剧透） ====================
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

function speakReviewQuestion(q: FinalMockQuestion) {
  if (!submitted.value) return;
  speechNotice.value = '';
  if (speakingId.value === q.id) {
    stopSpeech();
    return;
  }
  stopSpeech();
  if (!speechSupported.value) {
    speechNotice.value = '当前浏览器暂不支持英语语音朗读，可直接对照解析复盘。';
    return;
  }
  const textToSpeak =
    q.part === 'phonics'
      ? q.options.join(', ')
      : q.options[q.answerIndex] ?? q.vocabTarget.en;
  const seq = speechSeq;
  try {
    const utterance = new SpeechSynthesisUtterance(textToSpeak);
    utterance.lang = 'en-US';
    utterance.rate = 0.85;
    speakingId.value = q.id;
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

// ==================== A4 打印期末模拟卷 + 家长答案页 ====================
const activePrintJob = ref<FinalMockPrintJob | null>(null);
const printNotice = ref('');
let afterPrintCleanup: (() => void) | null = null;

function cleanupPrintMode() {
  if (afterPrintCleanup) {
    const fn = afterPrintCleanup;
    afterPrintCleanup = null;
    fn();
  }
  if (typeof document !== 'undefined') {
    document.body.classList.remove('is-v15-en-final-mock-printing');
  }
  activePrintJob.value = null;
}

async function printFinalMockSheet() {
  printNotice.value = '';
  if (typeof window === 'undefined' || typeof window.print !== 'function') {
    printNotice.value = '当前环境暂不支持直接打印，请在平板或电脑浏览器中打开打印。';
    return;
  }

  stopSpeech();
  cleanupPrintMode();

  activePrintJob.value = {
    paper: activePaper.value,
    childName: props.childName?.trim() || '',
    date: localDate()
  };

  await nextTick();
  if (isUnmounted) {
    cleanupPrintMode();
    return;
  }

  if (typeof document !== 'undefined') {
    document.body.classList.add('is-v15-en-final-mock-printing');
  }

  const onAfterPrint = () => {
    cleanupPrintMode();
  };
  const onFocusFallback = () => {
    cleanupPrintMode();
  };
  const printMql =
    typeof window.matchMedia === 'function' ? window.matchMedia('print') : null;
  const onMediaChange = (event: MediaQueryListEvent) => {
    if (!event.matches) cleanupPrintMode();
  };

  window.addEventListener('afterprint', onAfterPrint, { once: true });
  window.addEventListener('focus', onFocusFallback, { once: true });
  printMql?.addEventListener?.('change', onMediaChange);
  const fallbackTimer = window.setTimeout(() => {
    cleanupPrintMode();
  }, 60_000);

  afterPrintCleanup = () => {
    window.clearTimeout(fallbackTimer);
    window.removeEventListener('afterprint', onAfterPrint);
    window.removeEventListener('focus', onFocusFallback);
    printMql?.removeEventListener?.('change', onMediaChange);
  };

  try {
    window.print();
  } catch {
    cleanupPrintMode();
    printNotice.value = '打印对话框未能打开，请稍后再试。';
  }
}

// ==================== 派生数据 ====================
const answeredCount = computed(
  () => activePaper.value.questions.filter((q) => answers.value[q.id] !== undefined).length
);

const allAnswered = computed(
  () =>
    activePaper.value.questions.length > 0 &&
    answeredCount.value === activePaper.value.questions.length
);

const groupedParts = computed(() =>
  FINAL_MOCK_PART_META.map((meta) => ({
    ...meta,
    questions: activePaper.value.questions.filter((q) => q.part === meta.id)
  }))
);

const reviewQuestions = computed<FinalMockQuestion[]>(() => {
  if (!submitted.value) return [];
  if (!wrongOnly.value) return activePaper.value.questions;
  const wrongSet = new Set(evaluation.value?.wrongIds ?? []);
  return activePaper.value.questions.filter((q) => wrongSet.has(q.id));
});

const wrongQuestions = computed<FinalMockQuestion[]>(() => {
  if (!submitted.value || !evaluation.value) return [];
  const wrongSet = new Set(evaluation.value.wrongIds);
  return activePaper.value.questions.filter((q) => wrongSet.has(q.id));
});

const uncollectedWrongVocab = computed(() => {
  const seen = new Set<string>();
  const pending: FinalMockQuestion['vocabTarget'][] = [];
  for (const q of wrongQuestions.value) {
    const key = q.vocabTarget.en.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    if (!hasVocabItem(props.vocabItems ?? [], q.vocabTarget.en)) {
      pending.push(q.vocabTarget);
    }
  }
  return pending;
});

// ==================== 答题与交卷 ====================
function selectPaper(paperId: FinalMockPaperId) {
  if (activePaperId.value === paperId && !submitted.value && answeredCount.value === 0) return;
  stopSpeech();
  clearCountdownTimer();
  activePaperId.value = paperId;
  answers.value = {};
  submitted.value = false;
  evaluation.value = null;
  wrongOnly.value = false;
  batchCollectNotice.value = '';
  remainingSeconds.value = getFinalMockPaperById(paperId).durationSeconds;
  timerPaused.value = false;
  startCountdownTimer();
}

function resetCurrentPaper() {
  stopSpeech();
  clearCountdownTimer();
  answers.value = {};
  submitted.value = false;
  evaluation.value = null;
  wrongOnly.value = false;
  batchCollectNotice.value = '';
  remainingSeconds.value = activePaper.value.durationSeconds;
  timerPaused.value = false;
  startCountdownTimer();
}

function pickOption(question: FinalMockQuestion, optIdx: number) {
  if (submitted.value || timerPaused.value) return;
  answers.value = {
    ...answers.value,
    [question.id]: optIdx
  };
}

function scrollToQuestion(questionId: string) {
  if (typeof document === 'undefined') return;
  const el = document.getElementById(`fm-q-${questionId}`);
  if (el && typeof el.scrollIntoView === 'function') {
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

function submitPaper(autoByTimeout = false) {
  if (submitted.value) return;
  stopSpeech();
  clearCountdownTimer();
  submitted.value = true;
  timerPaused.value = false;

  const evalRes = evaluateFinalMockPaper(activePaper.value, answers.value);
  evaluation.value = evalRes;

  const attempt: FinalMockAttemptRecord = {
    id: `${activePaper.value.id}-${Date.now()}`,
    paperId: activePaper.value.id,
    term: activePaper.value.term,
    title: activePaper.value.title,
    score: evalRes.score,
    correctCount: evalRes.correctCount,
    total: evalRes.total,
    wrongIds: evalRes.wrongIds,
    elapsedSeconds: elapsedSeconds.value,
    partScores: evalRes.partScores,
    date: localDate()
  };

  progress.value = recordFinalMockAttempt(props.childId, attempt);

  if (evalRes.score >= 60) {
    markCrossAppTaskDone(props.childId, 'english-lab', localDate());
    markCrossAppTaskDone(props.childId, 'english-read', localDate());
  }

  triggerStarMoment({
    tier: 'task',
    stars: 0,
    message: autoByTimeout
      ? `20 分钟时间到！自动交卷得分 ${evalRes.score} 分！`
      : evalRes.score >= 90
        ? `期末全真模拟 ${evalRes.score} 分！四年级英语稳稳冲优秀！`
        : evalRes.score >= 75
          ? `完成 ${activePaper.value.term} 期末全真模拟（${evalRes.score} 分），复盘错题再提分！`
          : `完成 20 题期末全真模拟（${evalRes.score} 分），把错题词句收进宝盒逐个击破！`
  });
}

function isInVocab(word: string): boolean {
  return hasVocabItem(props.vocabItems ?? [], word);
}

function collectAllWrongVocab() {
  const pending = uncollectedWrongVocab.value;
  if (!pending.length) {
    batchCollectNotice.value = '本次错题涉及的词句都已经在生词宝盒里啦！';
    return;
  }
  for (const item of pending) {
    emit('toggle-vocab', {
      en: item.en,
      zh: item.zh,
      source: item.source
    });
  }
  batchCollectNotice.value = `已一键将 ${pending.length} 条错题核心词句收入生词宝盒！`;
}

watch(
  () => props.childId,
  (nextId) => {
    stopSpeech();
    progress.value = readExamSuiteProgress(nextId);
  }
);

onMounted(() => {
  isUnmounted = false;
  startCountdownTimer();
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', stopSpeech);
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }
});

onBeforeUnmount(() => {
  isUnmounted = true;
  clearCountdownTimer();
  stopSpeech();
  cleanupPrintMode();
  if (typeof window !== 'undefined') {
    window.removeEventListener('pagehide', stopSpeech);
  }
  if (typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', handleVisibilityChange);
  }
});
</script>

<template>
  <section class="v15-fm-lab" aria-label="20 分钟 4A/4B 期末全真综合小测">
    <!-- 顶部试卷选择 + 20 分钟倒计时 + 打印 A4 -->
    <section class="panel v15-fm-header" aria-label="期末模拟卷切换与倒计时">
      <div class="v15-fm-paper-switch" role="group" aria-label="选择 4A 或 4B 期末模拟卷">
        <button
          v-for="paper in ENGLISH_FINAL_MOCK_PAPERS"
          :key="paper.id"
          type="button"
          class="v15-fm-paper-btn"
          :class="{ active: activePaperId === paper.id }"
          :aria-pressed="activePaperId === paper.id"
          @click="selectPaper(paper.id)"
        >
          <strong>{{ paper.term }} 期末全真模拟（20 题 · 20 分钟）</strong>
          <small>语音 + 语法 + 对话 + 阅读 + 连词成句 · 满分 100</small>
        </button>
      </div>

      <div class="v15-fm-timer-row">
        <div class="v15-fm-clock-box" :class="{ 'is-urgent': remainingSeconds <= 180 && !submitted }">
          <Clock :size="18" aria-hidden="true" />
          <span class="v15-fm-clock-label">{{ submitted ? '考试用时' : '剩余时间' }}</span>
          <strong class="v15-fm-clock-num">
            {{ submitted ? formatDuration(elapsedSeconds) : formattedClock }}
          </strong>
          <span class="v15-fm-progress-pill">已答 {{ answeredCount }}/20</span>
        </div>

        <div class="v15-fm-toolbar-actions">
          <button
            v-if="!submitted"
            type="button"
            class="button secondary v15-fm-action-btn"
            @click="toggleTimerPause"
          >
            <Play v-if="timerPaused" :size="16" aria-hidden="true" />
            <Pause v-else :size="16" aria-hidden="true" />
            <span>{{ timerPaused ? '继续计时' : '暂停计时' }}</span>
          </button>
          <button
            type="button"
            class="button secondary v15-fm-action-btn"
            @click="printFinalMockSheet"
          >
            <Printer :size="16" aria-hidden="true" />
            <span>打印 A4 模拟卷 + 家长答案</span>
          </button>
          <button
            type="button"
            class="button secondary v15-fm-action-btn"
            @click="resetCurrentPaper"
          >
            <RotateCcw :size="16" aria-hidden="true" />
            <span>重做本卷</span>
          </button>
        </div>
      </div>

      <p v-if="timerPaused && !submitted" class="v15-fm-pause-banner" role="status">
        ⏸ 计时已暂停，点击上方「继续计时」即可恢复答题。
      </p>
      <p v-if="printNotice" class="v15-fm-notice" role="status">{{ printNotice }}</p>
      <p v-if="speechNotice" class="v15-fm-notice" role="status">{{ speechNotice }}</p>
    </section>

    <!-- 1-20 题号导航条 -->
    <section v-if="!submitted" class="panel v15-fm-nav-card" aria-label="20 题题号快速导航">
      <div class="v15-fm-nav-head">
        <strong>{{ activePaper.title }}</strong>
        <span>点击题号快速定位（每题 5 分，共 100 分）</span>
      </div>
      <div class="v15-fm-nav-dots">
        <button
          v-for="q in activePaper.questions"
          :key="q.id"
          type="button"
          class="v15-fm-nav-dot"
          :class="{ answered: answers[q.id] !== undefined }"
          :aria-label="`跳到第 ${q.index} 题（${answers[q.id] !== undefined ? '已答' : '未答'}）`"
          @click="scrollToQuestion(q.id)"
        >
          {{ q.index }}
        </button>
      </div>
    </section>

    <!-- ==================== 作答模式：5 大题型分组呈现 ==================== -->
    <template v-if="!submitted">
      <section
        v-for="section in groupedParts"
        :key="section.id"
        class="panel v15-fm-part-card"
        :aria-label="section.label"
      >
        <header class="v15-fm-part-head">
          <span class="v15-fm-part-pill">{{ section.label }}</span>
          <p>{{ section.instruction }}</p>
        </header>

        <!-- Part 4 原创 60~80 词短文阅读材料（交卷前不显示中文大意，防剧透） -->
        <article v-if="section.id === 'reading'" class="v15-fm-passage-box">
          <h3>📖 {{ activePaper.readingPassage.title }}</h3>
          <p class="v15-fm-passage-text">{{ activePaper.readingPassage.text }}</p>
        </article>

        <div class="v15-fm-q-list">
          <article
            v-for="q in section.questions"
            :id="`fm-q-${q.id}`"
            :key="q.id"
            class="v15-fm-q-card"
            :class="{ answered: answers[q.id] !== undefined }"
          >
            <p class="v15-fm-q-prompt">
              <strong class="v15-fm-q-num">{{ q.index }}.</strong>
              <span>{{ q.prompt }}</span>
            </p>
            <p v-if="q.subPrompt" class="v15-fm-q-sub">{{ q.subPrompt }}</p>

            <div
              class="v15-fm-options-grid"
              role="group"
              :aria-label="`第 ${q.index} 题选项`"
            >
              <button
                v-for="(option, optIdx) in q.options"
                :key="`${q.id}-opt-${optIdx}`"
                type="button"
                class="v15-fm-opt-btn"
                :class="{ selected: answers[q.id] === optIdx }"
                :aria-pressed="answers[q.id] === optIdx"
                :disabled="timerPaused"
                @click="pickOption(q, optIdx)"
              >
                <span class="v15-fm-opt-letter">{{ String.fromCharCode(65 + optIdx) }}</span>
                <span v-if="q.wordUnderlines && q.wordUnderlines[optIdx]" class="v15-fm-opt-word">
                  <span>{{ splitUnderlineSegment(q.wordUnderlines[optIdx]!.word, q.wordUnderlines[optIdx]!.underline).before }}</span>
                  <span class="v15-fm-underline">{{ splitUnderlineSegment(q.wordUnderlines[optIdx]!.word, q.wordUnderlines[optIdx]!.underline).match }}</span>
                  <span>{{ splitUnderlineSegment(q.wordUnderlines[optIdx]!.word, q.wordUnderlines[optIdx]!.underline).after }}</span>
                </span>
                <span v-else class="v15-fm-opt-text">{{ option }}</span>
              </button>
            </div>
          </article>
        </div>
      </section>

      <section class="panel v15-fm-submit-bar">
        <div class="v15-fm-submit-info">
          <strong>当前已作答 {{ answeredCount }} / 20 题</strong>
          <span>{{ allAnswered ? '全部完成，可以交卷评分并查看五大题型诊断！' : `还有 ${20 - answeredCount} 题未选，也可先交卷查看解析。` }}</span>
        </div>
        <button
          type="button"
          class="button v15-fm-submit-btn"
          @click="submitPaper(false)"
        >
          <Sparkles :size="18" aria-hidden="true" />
          <span>{{ allAnswered ? '立即交卷出分（100 分制）' : `提前交卷出分（已答 ${answeredCount}/20）` }}</span>
        </button>
      </section>
    </template>

    <!-- ==================== 交卷成绩单 + 5 大题型进度条 + 错题复盘 ==================== -->
    <template v-else-if="evaluation">
      <section class="panel v15-fm-result-card" aria-live="polite">
        <div class="v15-fm-result-head">
          <div class="v15-fm-score-ring">
            <strong>{{ evaluation.score }}</strong>
            <span>分 / 100</span>
          </div>
          <div class="v15-fm-result-copy">
            <span class="v15-fm-part-pill">{{ activePaper.title }}</span>
            <h2>
              {{
                evaluation.score === 100
                  ? '🌟 100 分满分学霸！期末冲刺稳稳拿捏！'
                  : evaluation.score >= 85
                    ? '🎉 优秀表现！五大题型基础非常扎实！'
                    : evaluation.score >= 60
                      ? '💪 稳步过关！针对薄弱题型复盘就能冲 90+！'
                      : '🌱 认真完卷就是进步，把错题收进生词宝盒再战一次！'
              }}
            </h2>
            <p>
              答对 {{ evaluation.correctCount }} / {{ evaluation.total }} 题 · 用时 {{ formatDuration(elapsedSeconds) }} · 错题 {{ evaluation.wrongIds.length }} 道
            </p>
          </div>
        </div>

        <!-- 5 大题型得分进度条诊断 -->
        <div class="v15-fm-radar-grid" aria-label="五大题型得分诊断">
          <article
            v-for="part in evaluation.partScores"
            :key="part.part"
            class="v15-fm-radar-item"
          >
            <div class="v15-fm-radar-top">
              <strong>{{ part.label }}</strong>
              <span>{{ part.points }}/{{ part.maxPoints }} 分（{{ part.correct }}/{{ part.total }} 题）</span>
            </div>
            <div class="v15-fm-bar-track" aria-hidden="true">
              <div
                class="v15-fm-bar-fill"
                :class="{
                  'is-full': part.correct === part.total,
                  'is-low': part.correct <= 2
                }"
                :style="{ width: `${Math.round((part.points / Math.max(1, part.maxPoints)) * 100)}%` }"
              />
            </div>
          </article>
        </div>

        <!-- 交卷后操作区：一键入宝盒 / 仅看错题 / 打印 / 再做 -->
        <div class="v15-fm-result-actions">
          <button
            v-if="wrongQuestions.length > 0"
            type="button"
            class="button"
            @click="collectAllWrongVocab"
          >
            <BookmarkPlus :size="17" aria-hidden="true" />
            <span>
              {{
                uncollectedWrongVocab.length > 0
                  ? `错题词句一键入生词宝盒（${uncollectedWrongVocab.length} 条）`
                  : '本次错题词句已全部在宝盒中 ✓'
              }}
            </span>
          </button>

          <button
            v-if="wrongQuestions.length > 0"
            type="button"
            class="button secondary"
            :aria-pressed="wrongOnly"
            @click="wrongOnly = !wrongOnly"
          >
            <span>{{ wrongOnly ? `查看全部 20 题` : `仅看错题复盘（${wrongQuestions.length} 题）` }}</span>
          </button>

          <button type="button" class="button secondary" @click="printFinalMockSheet">
            <Printer :size="16" aria-hidden="true" />
            <span>打印 A4 试卷 + 家长答案</span>
          </button>

          <button type="button" class="button secondary" @click="resetCurrentPaper">
            <RotateCcw :size="16" aria-hidden="true" />
            <span>再测一次</span>
          </button>
        </div>

        <p v-if="batchCollectNotice" class="v15-fm-collect-notice" role="status">
          {{ batchCollectNotice }}
        </p>

        <!-- 交卷后展示短文中文参考大意 -->
        <div class="v15-fm-passage-zh">
          <strong>📖 Part 4 短文中文大意复盘：</strong>
          <span>{{ activePaper.readingPassage.zhSummary }}</span>
        </div>

        <!-- 逐题复盘列表 -->
        <div class="v15-fm-review-list">
          <article
            v-for="q in reviewQuestions"
            :key="q.id"
            class="v15-fm-review-item"
            :class="answers[q.id] === q.answerIndex ? 'is-good' : 'is-wrong'"
          >
            <div class="v15-fm-review-head">
              <div>
                <span class="v15-fm-review-badge">
                  {{ answers[q.id] === q.answerIndex ? '✅ 答对 (+5分)' : '💡 错题复盘' }}
                </span>
                <strong>第 {{ q.index }} 题 · {{ q.partLabel }}</strong>
              </div>
              <div class="v15-fm-review-btns">
                <button
                  type="button"
                  class="button secondary v15-fm-mini-btn"
                  @click="speakReviewQuestion(q)"
                >
                  <VolumeX v-if="speakingId === q.id" :size="15" aria-hidden="true" />
                  <Volume2 v-else :size="15" aria-hidden="true" />
                  <span>{{ speakingId === q.id ? '停止' : '听读音' }}</span>
                </button>
                <button
                  type="button"
                  class="book-quick-btn v15-fm-mini-btn"
                  :class="{ done: isInVocab(q.vocabTarget.en) }"
                  :aria-pressed="isInVocab(q.vocabTarget.en)"
                  @click="emit('toggle-vocab', q.vocabTarget)"
                >
                  <Check v-if="isInVocab(q.vocabTarget.en)" :size="15" aria-hidden="true" />
                  <BookmarkPlus v-else :size="15" aria-hidden="true" />
                  <span>{{ isInVocab(q.vocabTarget.en) ? '已收宝盒' : `+ ${q.vocabTarget.en}` }}</span>
                </button>
              </div>
            </div>

            <p class="v15-fm-review-prompt">{{ q.prompt }}</p>
            <p v-if="q.subPrompt" class="v15-fm-review-sub">{{ q.subPrompt }}</p>
            <p class="v15-fm-review-ans">
              你的选择：
              <strong>
                {{
                  answers[q.id] !== undefined
                    ? `${String.fromCharCode(65 + answers[q.id]!)}. ${q.options[answers[q.id]!]}`
                    : '未作答'
                }}
              </strong>
              <template v-if="answers[q.id] !== q.answerIndex">
                · 正确答案：
                <strong>{{ String.fromCharCode(65 + q.answerIndex) }}. {{ q.options[q.answerIndex] }}</strong>
              </template>
            </p>
            <p class="v15-fm-review-exp"><strong>精讲解析：</strong>{{ q.explanation }}</p>
          </article>
        </div>
      </section>
    </template>

    <!-- 历史期末模考成绩记录 -->
    <section
      v-if="progress.finalMockHistory.length > 0"
      class="panel v15-fm-history-card"
      aria-label="近期 4A/4B 期末全真综合小测记录"
    >
      <div class="v15-fm-history-head">
        <h3>{{ childName ? `${childName}的` : '' }}近期期末全真模拟记录</h3>
        <span>最近 {{ progress.finalMockHistory.length }} 次（最多保存 20 次）</span>
      </div>
      <ul class="v15-fm-history-list">
        <li
          v-for="rec in progress.finalMockHistory.slice(0, 6)"
          :key="rec.id"
          class="v15-fm-history-row"
        >
          <span class="v15-fm-history-term">{{ rec.term }} 期末卷</span>
          <strong class="v15-fm-history-score">{{ rec.score }} 分（{{ rec.correctCount }}/{{ rec.total }}）</strong>
          <span class="v15-fm-history-time">用时 {{ formatDuration(rec.elapsedSeconds) }}</span>
          <span class="v15-fm-history-date">{{ rec.date }}</span>
        </li>
      </ul>
    </section>

    <!-- ==================== A4 打印节点（仅打印时挂载呈现：学生卷 + 家长参考答案页） ==================== -->
    <Teleport to="body">
      <section
        v-if="activePrintJob"
        class="v15-en-final-mock-print-sheet"
        aria-label="A4 期末模拟卷与家长参考答案"
      >
        <!-- 第 1 部分：学生模拟卷 -->
        <div class="v15-print-student-page">
          <header class="v15-print-header">
            <div>
              <p class="v15-print-kicker">羊驼英语 · 四年级期末提分全真模拟卷（学生卷）</p>
              <h1 class="v15-print-title">{{ activePrintJob.paper.title }}</h1>
            </div>
            <div class="v15-print-meta">
              <span>姓名：{{ activePrintJob.childName || '____________' }}</span>
              <span>日期：{{ activePrintJob.date }}</span>
              <span>用时：20 分钟</span>
              <span>得分：______ / 100</span>
            </div>
          </header>

          <section
            v-for="section in FINAL_MOCK_PART_META"
            :key="`print-${section.id}`"
            class="v15-print-section"
          >
            <h2 class="v15-print-part-title">{{ section.label }}（共 4 题，每题 5 分）</h2>
            <p class="v15-print-part-desc">{{ section.instruction }}</p>

            <div v-if="section.id === 'reading'" class="v15-print-passage">
              <strong>{{ activePrintJob.paper.readingPassage.title }}</strong>
              <p>{{ activePrintJob.paper.readingPassage.text }}</p>
            </div>

            <ol class="v15-print-q-list">
              <li
                v-for="q in activePrintJob.paper.questions.filter((item) => item.part === section.id)"
                :key="`print-q-${q.id}`"
                class="v15-print-q-item"
              >
                <p class="v15-print-q-stem">
                  <strong>{{ q.index }}.</strong> {{ q.prompt }}
                  <span v-if="q.subPrompt" class="v15-print-q-sub">（{{ q.subPrompt }}）</span>
                  <span class="v15-print-q-bracket">（　　）</span>
                </p>
                <div class="v15-print-opts">
                  <span
                    v-for="(opt, optIdx) in q.options"
                    :key="`print-opt-${q.id}-${optIdx}`"
                    class="v15-print-opt"
                  >
                    <strong>{{ String.fromCharCode(65 + optIdx) }}.</strong>
                    <template v-if="q.wordUnderlines && q.wordUnderlines[optIdx]">
                      {{ splitUnderlineSegment(q.wordUnderlines[optIdx]!.word, q.wordUnderlines[optIdx]!.underline).before }}<span class="v15-print-underline">{{ splitUnderlineSegment(q.wordUnderlines[optIdx]!.word, q.wordUnderlines[optIdx]!.underline).match }}</span>{{ splitUnderlineSegment(q.wordUnderlines[optIdx]!.word, q.wordUnderlines[optIdx]!.underline).after }}
                    </template>
                    <template v-else>{{ opt }}</template>
                  </span>
                </div>
              </li>
            </ol>
          </section>
        </div>

        <!-- 第 2 部分：分页打印家长参考答案与解析页 -->
        <div class="v15-print-parent-page">
          <header class="v15-print-header">
            <div>
              <p class="v15-print-kicker">羊驼英语 · 家长参考答案与精讲解析页（请先裁开或折起）</p>
              <h1 class="v15-print-title">{{ activePrintJob.paper.title }} · 参考答案</h1>
            </div>
            <div class="v15-print-meta">
              <span>满分：100 分（每题 5 分）</span>
              <span>日期：{{ activePrintJob.date }}</span>
            </div>
          </header>

          <div class="v15-print-key-grid">
            <span
              v-for="q in activePrintJob.paper.questions"
              :key="`key-${q.id}`"
              class="v15-print-key-cell"
            >
              <strong>{{ q.index }}.</strong> {{ String.fromCharCode(65 + q.answerIndex) }}
            </span>
          </div>

          <p class="v15-print-zh-summary">
            <strong>Part 4 短文中文大意：</strong>{{ activePrintJob.paper.readingPassage.zhSummary }}
          </p>

          <ol class="v15-print-answer-list">
            <li
              v-for="q in activePrintJob.paper.questions"
              :key="`ans-${q.id}`"
              class="v15-print-answer-item"
            >
              <strong>第 {{ q.index }} 题 [{{ String.fromCharCode(65 + q.answerIndex) }}. {{ q.options[q.answerIndex] }}]：</strong>
              <span>{{ q.explanation }}</span>
            </li>
          </ol>

          <footer class="v15-print-footer">
            <span>羊驼学习机 · 四年级英语期末冲刺</span>
            <span>建议将错题同步收进「生词宝盒」按艾宾浩斯节奏巩固</span>
          </footer>
        </div>
      </section>
    </Teleport>
  </section>
</template>

<style scoped>
.v15-fm-lab {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.v15-fm-header,
.v15-fm-nav-card,
.v15-fm-part-card,
.v15-fm-submit-bar,
.v15-fm-result-card,
.v15-fm-history-card {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 20px;
}

.v15-fm-paper-switch {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.v15-fm-paper-btn {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 3px;
  min-height: 58px;
  padding: 12px 16px;
  border-radius: 16px;
  border: 1.5px solid rgba(116, 174, 222, 0.3);
  background: #ffffff;
  color: var(--star-ink, #1e2d48);
  text-align: left;
  cursor: pointer;
}

.v15-fm-paper-btn strong {
  font-size: 15px;
  font-weight: 900;
}

.v15-fm-paper-btn small {
  font-size: 12px;
  color: var(--star-ink-muted, #4b5f82);
}

.v15-fm-paper-btn.active {
  background: linear-gradient(135deg, #e2fbf1 0%, #e7f6ff 100%);
  border-color: #0d9488;
  color: #065f46;
  box-shadow: 0 6px 16px rgba(13, 148, 136, 0.14);
}

.v15-fm-timer-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding-top: 12px;
  border-top: 1px dashed rgba(116, 174, 222, 0.28);
}

.v15-fm-clock-box {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px 14px;
  border-radius: 14px;
  background: #eff8ff;
  border: 1.5px solid rgba(2, 132, 199, 0.24);
  color: #075985;
}

.v15-fm-clock-box.is-urgent {
  background: #fff1f2;
  border-color: rgba(225, 29, 72, 0.36);
  color: #be123c;
}

.v15-fm-clock-label {
  font-size: 13px;
  font-weight: 700;
}

.v15-fm-clock-num {
  font-size: 20px;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
}

.v15-fm-progress-pill {
  padding: 2px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.9);
  color: #065f46;
  font-size: 12px;
  font-weight: 800;
}

.v15-fm-toolbar-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.v15-fm-action-btn {
  min-height: 44px;
  gap: 6px;
}

.v15-fm-pause-banner,
.v15-fm-notice,
.v15-fm-collect-notice {
  margin: 0;
  padding: 10px 14px;
  border-radius: 12px;
  font-size: 14px;
  font-weight: 700;
}

.v15-fm-pause-banner,
.v15-fm-notice {
  background: #fff6e8;
  border: 1px solid rgba(180, 83, 9, 0.26);
  color: #7c4a12;
}

.v15-fm-collect-notice {
  background: #ecfdf5;
  border: 1px solid rgba(5, 150, 105, 0.28);
  color: #065f46;
}

.v15-fm-nav-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}

.v15-fm-nav-head strong {
  font-size: 16px;
  color: var(--star-ink, #1e2d48);
}

.v15-fm-nav-head span {
  font-size: 13px;
  color: var(--star-ink-muted, #4b5f82);
}

.v15-fm-nav-dots {
  display: grid;
  grid-template-columns: repeat(10, minmax(0, 1fr));
  gap: 6px;
}

.v15-fm-nav-dot {
  min-height: 40px;
  border-radius: 10px;
  border: 1.5px solid rgba(116, 174, 222, 0.3);
  background: #ffffff;
  color: var(--star-ink, #1e2d48);
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
}

.v15-fm-nav-dot.answered {
  background: #dcfce7;
  border-color: #059669;
  color: #065f46;
}

.v15-fm-part-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 12px;
}

.v15-fm-part-pill {
  display: inline-flex;
  align-items: center;
  padding: 4px 12px;
  border-radius: 999px;
  background: #e4f5ff;
  color: #075985;
  font-size: 13px;
  font-weight: 800;
}

.v15-fm-part-head p {
  margin: 0;
  font-size: 13px;
  color: var(--star-ink-muted, #4b5f82);
}

.v15-fm-passage-box {
  padding: 16px 18px;
  border-radius: 16px;
  background: linear-gradient(135deg, #f0fdf8 0%, #eff8ff 100%);
  border: 1.5px solid rgba(13, 148, 136, 0.24);
}

.v15-fm-passage-box h3 {
  margin: 0 0 8px;
  font-size: 16px;
  color: #065f46;
}

.v15-fm-passage-text {
  margin: 0;
  font-size: 16px;
  line-height: 1.8;
  color: var(--star-ink, #1e2d48);
}

.v15-fm-q-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.v15-fm-q-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 16px;
  border-radius: 16px;
  border: 1.5px solid rgba(116, 174, 222, 0.24);
  background: #fbfdff;
}

.v15-fm-q-card.answered {
  border-color: rgba(13, 148, 136, 0.34);
}

.v15-fm-q-prompt {
  margin: 0;
  font-size: 16px;
  font-weight: 800;
  line-height: 1.55;
  color: var(--star-ink, #1e2d48);
}

.v15-fm-q-num {
  color: #075985;
  margin-right: 4px;
}

.v15-fm-q-sub {
  margin: 0;
  padding: 8px 12px;
  border-radius: 10px;
  background: #f0f9ff;
  color: #0c4a6e;
  font-size: 14px;
  font-weight: 700;
}

.v15-fm-options-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.v15-fm-opt-btn {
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
}

.v15-fm-opt-btn:hover:not(:disabled) {
  background: #f0f9ff;
  border-color: #4a5fe0;
}

.v15-fm-opt-btn.selected {
  background: linear-gradient(135deg, #e2fbf1 0%, #e7f6ff 100%);
  border-color: #0d9488;
  color: #065f46;
}

.v15-fm-opt-letter {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 999px;
  background: #e4f4ff;
  color: #075985;
  font-size: 13px;
  font-weight: 900;
  flex-shrink: 0;
}

.v15-fm-opt-btn.selected .v15-fm-opt-letter {
  background: #0d9488;
  color: #ffffff;
}

.v15-fm-opt-word {
  font-size: 17px;
  font-weight: 800;
}

.v15-fm-underline {
  text-decoration: underline;
  text-decoration-thickness: 2.5px;
  text-underline-offset: 3px;
  color: #0284c7;
  font-weight: 900;
}

.v15-fm-opt-text {
  line-height: 1.45;
  overflow-wrap: anywhere;
}

.v15-fm-submit-bar {
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
}

.v15-fm-submit-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.v15-fm-submit-info strong {
  font-size: 16px;
}

.v15-fm-submit-info span {
  font-size: 13px;
  color: var(--star-ink-muted, #4b5f82);
}

.v15-fm-submit-btn {
  min-height: 48px;
  gap: 8px;
}

/* ==================== 成绩单与五大题型进度条 ==================== */
.v15-fm-result-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 18px;
}

.v15-fm-score-ring {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 106px;
  height: 106px;
  border-radius: 999px;
  background: linear-gradient(135deg, #dcfce7 0%, #e0f2fe 100%);
  border: 3px solid #0d9488;
  color: #065f46;
  flex-shrink: 0;
}

.v15-fm-score-ring strong {
  font-size: 34px;
  line-height: 1;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
}

.v15-fm-score-ring span {
  font-size: 12px;
  font-weight: 700;
  margin-top: 4px;
}

.v15-fm-result-copy {
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex: 1 1 240px;
}

.v15-fm-result-copy h2 {
  margin: 0;
  font-size: 20px;
}

.v15-fm-result-copy p {
  margin: 0;
  font-size: 14px;
  color: var(--star-ink-muted, #4b5f82);
}

.v15-fm-radar-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 10px;
}

.v15-fm-radar-item {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border-radius: 14px;
  background: #f5faff;
  border: 1px solid rgba(116, 174, 222, 0.24);
}

.v15-fm-radar-top {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.v15-fm-radar-top strong {
  font-size: 14px;
}

.v15-fm-radar-top span {
  font-size: 12px;
  color: var(--star-ink-muted, #4b5f82);
  font-variant-numeric: tabular-nums;
}

.v15-fm-bar-track {
  height: 9px;
  border-radius: 999px;
  background: #dbeafe;
  overflow: hidden;
}

.v15-fm-bar-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #0ea5e9 0%, #14b8a6 100%);
  transition: width 0.25s ease;
}

.v15-fm-bar-fill.is-full {
  background: linear-gradient(90deg, #10b981 0%, #0d9488 100%);
}

.v15-fm-bar-fill.is-low {
  background: linear-gradient(90deg, #f59e0b 0%, #ea580c 100%);
}

.v15-fm-result-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.v15-fm-result-actions .button {
  min-height: 44px;
  gap: 6px;
}

.v15-fm-passage-zh {
  padding: 12px 14px;
  border-radius: 12px;
  background: #f0f9ff;
  border: 1px solid rgba(116, 174, 222, 0.26);
  font-size: 14px;
  line-height: 1.65;
  color: var(--star-ink, #1e2d48);
}

.v15-fm-review-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.v15-fm-review-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 14px 16px;
  border-radius: 16px;
  border: 1.5px solid rgba(116, 174, 222, 0.24);
  background: #ffffff;
}

.v15-fm-review-item.is-good {
  background: linear-gradient(135deg, #f2fdf8 0%, #ffffff 100%);
  border-color: rgba(5, 150, 105, 0.28);
}

.v15-fm-review-item.is-wrong {
  background: linear-gradient(135deg, #fff7ed 0%, #ffffff 100%);
  border-color: rgba(217, 119, 6, 0.34);
}

.v15-fm-review-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}

.v15-fm-review-head > div:first-child {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.v15-fm-review-badge {
  padding: 2px 9px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.92);
  font-size: 12px;
  font-weight: 800;
}

.v15-fm-review-btns {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.v15-fm-mini-btn {
  min-height: 40px;
  padding: 0 12px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 13px;
}

.v15-fm-review-prompt,
.v15-fm-review-sub,
.v15-fm-review-ans,
.v15-fm-review-exp {
  margin: 0;
  font-size: 14px;
  line-height: 1.6;
  color: var(--star-ink, #1e2d48);
}

.v15-fm-history-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}

.v15-fm-history-head h3 {
  margin: 0;
  font-size: 16px;
}

.v15-fm-history-head span {
  font-size: 13px;
  color: var(--star-ink-muted, #4b5f82);
}

.v15-fm-history-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.v15-fm-history-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  padding: 10px 14px;
  border-radius: 12px;
  background: #f5faff;
  border: 1px solid rgba(116, 174, 222, 0.2);
  font-size: 14px;
}

.v15-fm-history-term {
  padding: 2px 9px;
  border-radius: 999px;
  background: #e4f4ff;
  color: #075985;
  font-weight: 800;
}

.v15-fm-history-score {
  color: #065f46;
  font-variant-numeric: tabular-nums;
}

.v15-fm-history-time,
.v15-fm-history-date {
  font-size: 13px;
  color: var(--star-ink-muted, #4b5f82);
}

/* ==================== 暖纸护眼模式适配 ==================== */
:global(body.eye-care) .v15-fm-paper-btn,
:global(body.eye-care) .v15-fm-nav-dot,
:global(body.eye-care) .v15-fm-q-card,
:global(body.eye-care) .v15-fm-opt-btn,
:global(body.eye-care) .v15-fm-radar-item,
:global(body.eye-care) .v15-fm-review-item,
:global(body.eye-care) .v15-fm-history-row {
  background: #fcf7eb;
  border-color: rgba(122, 92, 50, 0.25);
  color: #34291d;
}

:global(body.eye-care) .v15-fm-paper-btn.active,
:global(body.eye-care) .v15-fm-opt-btn.selected,
:global(body.eye-care) .v15-fm-passage-box,
:global(body.eye-care) .v15-fm-score-ring,
:global(body.eye-care) .v15-fm-review-item.is-good,
:global(body.eye-care) .v15-fm-collect-notice {
  background: #e7efde;
  border-color: #3b5e3f;
  color: #254129;
}

:global(body.eye-care) .v15-fm-review-item.is-wrong {
  background: #f7e9d2;
  border-color: #a16207;
  color: #5c3a10;
}

:global(body.eye-care) .v15-fm-part-pill,
:global(body.eye-care) .v15-fm-opt-letter,
:global(body.eye-care) .v15-fm-history-term,
:global(body.eye-care) .v15-fm-clock-box,
:global(body.eye-care) .v15-fm-q-sub,
:global(body.eye-care) .v15-fm-passage-zh {
  background: #efe5cc;
  border-color: rgba(122, 92, 50, 0.26);
  color: #4d3c23;
}

:global(body.eye-care) .v15-fm-underline {
  color: #2c472f;
}

/* ==================== 响应式断点：1024 / 768 / 390 ==================== */
@media (max-width: 1023px) {
  .v15-fm-radar-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 767px) {
  .v15-fm-paper-switch,
  .v15-fm-options-grid {
    grid-template-columns: 1fr;
  }
  .v15-fm-nav-dots {
    grid-template-columns: repeat(5, minmax(0, 1fr));
  }
}

@media (max-width: 599px) {
  .v15-fm-header,
  .v15-fm-nav-card,
  .v15-fm-part-card,
  .v15-fm-submit-bar,
  .v15-fm-result-card,
  .v15-fm-history-card {
    padding: 16px 14px;
  }
  .v15-fm-radar-grid {
    grid-template-columns: 1fr;
  }
  .v15-fm-toolbar-actions,
  .v15-fm-result-actions {
    width: 100%;
  }
  .v15-fm-action-btn,
  .v15-fm-submit-btn,
  .v15-fm-result-actions .button {
    width: 100%;
    justify-content: center;
  }
}
</style>

<style>
/* ==========================================================================
   v15 4A/4B 期末全真综合小测 A4 清洁打印（学生卷 + 分页家长参考答案页）
   ========================================================================== */
.v15-en-final-mock-print-sheet {
  display: none;
}

@media print {
  @page {
    size: A4 portrait;
    margin: 12mm 14mm;
  }

  body.is-v15-en-final-mock-printing {
    background: #ffffff !important;
    color: #111827 !important;
  }

  body.is-v15-en-final-mock-printing > *:not(.v15-en-final-mock-print-sheet) {
    display: none !important;
  }

  body.is-v15-en-final-mock-printing > .v15-en-final-mock-print-sheet {
    display: block !important;
    max-width: 182mm;
    margin: 0 auto;
    background: #ffffff;
    color: #111827;
    font-family:
      'PingFang SC',
      'Hiragino Sans GB',
      'Noto Sans SC',
      -apple-system,
      BlinkMacSystemFont,
      sans-serif;
    font-size: 10pt;
    line-height: 1.48;
  }

  .v15-print-header {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 6mm;
    padding-bottom: 3mm;
    margin-bottom: 4mm;
    border-bottom: 1.8px solid #1e2d48;
  }

  .v15-print-kicker {
    margin: 0;
    font-size: 8.5pt;
    font-weight: 700;
    color: #4b5563;
  }

  .v15-print-title {
    margin: 1mm 0 0;
    font-size: 14.5pt;
    font-weight: 900;
    color: #111827;
  }

  .v15-print-meta {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 3.5mm;
    font-size: 9pt;
    font-weight: 700;
    color: #374151;
  }

  .v15-print-section {
    margin-bottom: 4.5mm;
  }

  .v15-print-part-title {
    margin: 0 0 1mm;
    font-size: 11pt;
    font-weight: 900;
    color: #111827;
  }

  .v15-print-part-desc {
    margin: 0 0 2.5mm;
    font-size: 8.8pt;
    color: #4b5563;
  }

  .v15-print-passage {
    margin-bottom: 3mm;
    padding: 2.5mm 3.5mm;
    border: 1px solid #9ca3af;
    border-radius: 2mm;
    background: #f9fafb;
    font-size: 9.8pt;
  }

  .v15-print-passage p {
    margin: 1mm 0 0;
  }

  .v15-print-q-list {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 2.5mm;
  }

  .v15-print-q-item {
    break-inside: avoid;
    page-break-inside: avoid;
  }

  .v15-print-q-stem {
    margin: 0 0 1mm;
    font-size: 9.8pt;
  }

  .v15-print-q-sub {
    color: #374151;
  }

  .v15-print-q-bracket {
    float: right;
    font-weight: 700;
  }

  .v15-print-opts {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1mm 4mm;
    padding-left: 4mm;
    font-size: 9.5pt;
  }

  .v15-print-underline {
    text-decoration: underline;
    font-weight: 900;
  }

  .v15-print-parent-page {
    break-before: page;
    page-break-before: always;
  }

  .v15-print-key-grid {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 2mm;
    margin-bottom: 4mm;
  }

  .v15-print-key-cell {
    padding: 1.5mm 2.5mm;
    border: 1px solid #d1d5db;
    border-radius: 1.5mm;
    font-size: 9.5pt;
  }

  .v15-print-zh-summary {
    margin: 0 0 3.5mm;
    padding: 2.5mm 3.5mm;
    border: 1px dashed #9ca3af;
    border-radius: 2mm;
    font-size: 9.5pt;
  }

  .v15-print-answer-list {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 1.8mm;
  }

  .v15-print-answer-item {
    font-size: 9.2pt;
    line-height: 1.45;
  }

  .v15-print-footer {
    margin-top: 6mm;
    padding-top: 2.5mm;
    border-top: 1px solid #d1d5db;
    display: flex;
    justify-content: space-between;
    font-size: 8.5pt;
    color: #4b5563;
  }
}
</style>
