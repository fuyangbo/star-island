<script lang="ts">
export interface ChineseMockExamRecord {
  id: string;
  term: '4u' | '4d';
  score: number;
  total: number;
  durationSec: number;
  completedAt: string;
  weakTags?: string[];
}
</script>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import {
  CHINESE_MOCK_PAPERS,
  CHINESE_MOCK_SECTIONS,
  getMockPaperById,
  gradeMockExam,
  type ChineseMockGradeReport,
  type ChineseMockPaperId,
  type ChineseMockQuestion
} from '../data/chineseMockExam';
import {
  playCelebrationSound,
  playMagicSound,
  playSoftNudgeSound,
  playTapSound
} from '../utils/soundEngine';
import '../styles/chinese-v16.css';

const props = defineProps<{
  childName?: string;
  soundEnabled?: boolean;
  history?: ChineseMockExamRecord[];
}>();

const emit = defineEmits<{
  exit: [];
  completeMock: [payload: ChineseMockExamRecord];
}>();

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

const activePaperId = ref<ChineseMockPaperId>('paper-4u');
const currentIndex = ref(0);
const answers = ref<Record<string, number>>({});
const submittedReport = ref<ChineseMockGradeReport | null>(null);
const onlyWrongReview = ref(false);
const showSubmitConfirm = ref(false);
const localHistory = ref<ChineseMockExamRecord[]>([]);

// 20 分钟倒计时
const remainingSec = ref(getMockPaperById('paper-4u').durationSec);
const timerPaused = ref(false);
const autoSubmittedByTimeout = ref(false);
let countdownIntervalId: ReturnType<typeof setInterval> | null = null;

// A4 独立安全打印（严格使用独立类名 is-v16-cn-mock-printing）
const isPrinting = ref(false);
let afterPrintCleanup: (() => void) | null = null;
let isUnmounted = false;

const currentPaper = computed(() => getMockPaperById(activePaperId.value));
const currentQuestion = computed<ChineseMockQuestion>(
  () => currentPaper.value.questions[currentIndex.value] ?? currentPaper.value.questions[0]!
);

const answeredCount = computed(() => Object.keys(answers.value).length);
const unansweredCount = computed(
  () => Math.max(0, currentPaper.value.questions.length - answeredCount.value)
);

const formattedRemaining = computed(() => {
  const min = Math.floor(remainingSec.value / 60);
  const sec = remainingSec.value % 60;
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
});

const elapsedSec = computed(() =>
  Math.max(1, currentPaper.value.durationSec - remainingSec.value)
);

const formattedElapsed = computed(() => {
  const min = Math.floor(elapsedSec.value / 60);
  const sec = elapsedSec.value % 60;
  return `${min} 分 ${sec} 秒`;
});

const sectionGroups = computed(() =>
  CHINESE_MOCK_SECTIONS.map((sec) => ({
    ...sec,
    questions: currentPaper.value.questions.filter((q) => q.sectionId === sec.id)
  }))
);

const reviewItems = computed(() => {
  if (!submittedReport.value) return [];
  return onlyWrongReview.value
    ? submittedReport.value.details.filter((d) => !d.isCorrect)
    : submittedReport.value.details;
});

const mergedHistory = computed<ChineseMockExamRecord[]>(() => {
  const seen = new Set<string>();
  const combined = [...localHistory.value, ...(props.history ?? [])];
  const unique: ChineseMockExamRecord[] = [];
  for (const rec of combined) {
    if (seen.has(rec.id)) continue;
    seen.add(rec.id);
    unique.push(rec);
  }
  return unique.slice(0, 8);
});

const printDateLabel = computed(() => new Date().toLocaleDateString('zh-CN'));

function playSound(kind: 'tap' | 'ok' | 'miss' | 'win'): void {
  if (props.soundEnabled === false) return;
  if (kind === 'tap') playTapSound();
  else if (kind === 'ok') playMagicSound();
  else if (kind === 'miss') playSoftNudgeSound();
  else playCelebrationSound();
}

function clearCountdownTimer(): void {
  if (countdownIntervalId !== null) {
    clearInterval(countdownIntervalId);
    countdownIntervalId = null;
  }
}

function startCountdownTimer(): void {
  clearCountdownTimer();
  countdownIntervalId = setInterval(() => {
    if (timerPaused.value || submittedReport.value !== null) return;
    if (remainingSec.value <= 1) {
      remainingSec.value = 0;
      autoSubmittedByTimeout.value = true;
      finalizeSubmit();
      return;
    }
    remainingSec.value -= 1;
  }, 1000);
}

function resetExamForPaper(paperId: ChineseMockPaperId): void {
  activePaperId.value = paperId;
  const paper = getMockPaperById(paperId);
  currentIndex.value = 0;
  answers.value = {};
  submittedReport.value = null;
  onlyWrongReview.value = false;
  showSubmitConfirm.value = false;
  autoSubmittedByTimeout.value = false;
  remainingSec.value = paper.durationSec;
  timerPaused.value = false;
  startCountdownTimer();
}

function switchPaper(paperId: ChineseMockPaperId): void {
  if (activePaperId.value === paperId && submittedReport.value === null && answeredCount.value === 0) {
    return;
  }
  playSound('tap');
  resetExamForPaper(paperId);
}

function toggleTimerPause(): void {
  if (submittedReport.value !== null) return;
  playSound('tap');
  timerPaused.value = !timerPaused.value;
}

function selectOption(questionId: string, optionIdx: number): void {
  if (submittedReport.value !== null) return;
  playSound('tap');
  answers.value = { ...answers.value, [questionId]: optionIdx };
  showSubmitConfirm.value = false;
}

function jumpToQuestion(idx: number): void {
  playSound('tap');
  currentIndex.value = Math.max(0, Math.min(idx, currentPaper.value.questions.length - 1));
}

function goPrevQuestion(): void {
  if (currentIndex.value <= 0) return;
  playSound('tap');
  currentIndex.value -= 1;
}

function goNextQuestion(): void {
  if (currentIndex.value + 1 >= currentPaper.value.questions.length) return;
  playSound('tap');
  currentIndex.value += 1;
}

function requestSubmit(): void {
  if (submittedReport.value !== null) return;
  playSound('tap');
  if (unansweredCount.value > 0 && !showSubmitConfirm.value) {
    showSubmitConfirm.value = true;
    return;
  }
  finalizeSubmit();
}

function finalizeSubmit(): void {
  clearCountdownTimer();
  showSubmitConfirm.value = false;
  const paper = currentPaper.value;
  const report = gradeMockExam(paper, answers.value);
  submittedReport.value = report;
  onlyWrongReview.value = report.correctCount < report.totalCount;

  if (report.score >= 85) playSound('win');
  else if (report.score >= 60) playSound('ok');
  else playSound('miss');

  const record: ChineseMockExamRecord = {
    id: `cn-mock-${paper.term}-${Date.now()}`,
    term: paper.term,
    score: report.score,
    total: report.totalScore,
    durationSec: elapsedSec.value,
    completedAt: new Date().toISOString(),
    weakTags: report.weakTags
  };
  localHistory.value = [record, ...localHistory.value].slice(0, 8);
  emit('completeMock', record);
}

function formatExamCompletedAt(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return trimmed;
  const yyyy = parsed.getFullYear();
  const mm = String(parsed.getMonth() + 1).padStart(2, '0');
  const dd = String(parsed.getDate()).padStart(2, '0');
  const hh = String(parsed.getHours()).padStart(2, '0');
  const min = String(parsed.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}分${String(s).padStart(2, '0')}秒`;
}

// ==================== A4 独立安全打印 ====================
function cleanupPrintMode(): void {
  if (afterPrintCleanup) {
    afterPrintCleanup();
    afterPrintCleanup = null;
  }
  if (typeof document !== 'undefined') {
    document.body.classList.remove('is-v16-cn-mock-printing');
  }
  isPrinting.value = false;
}

async function triggerPrintExam(): Promise<void> {
  if (typeof window === 'undefined' || typeof window.print !== 'function') return;
  playSound('tap');
  cleanupPrintMode();
  isPrinting.value = true;
  await nextTick();
  if (isUnmounted) {
    cleanupPrintMode();
    return;
  }
  if (typeof document !== 'undefined') {
    document.body.classList.add('is-v16-cn-mock-printing');
  }

  const onDone = () => cleanupPrintMode();
  const printMql =
    typeof window.matchMedia === 'function' ? window.matchMedia('print') : null;
  const onMediaChange = (event: MediaQueryListEvent) => {
    if (!event.matches) cleanupPrintMode();
  };
  const fallbackTimer = window.setTimeout(onDone, 60_000);

  window.addEventListener('afterprint', onDone, { once: true });
  window.addEventListener('focus', onDone, { once: true });
  printMql?.addEventListener?.('change', onMediaChange);

  afterPrintCleanup = () => {
    window.clearTimeout(fallbackTimer);
    window.removeEventListener('afterprint', onDone);
    window.removeEventListener('focus', onDone);
    printMql?.removeEventListener?.('change', onMediaChange);
  };

  try {
    window.print();
  } catch {
    cleanupPrintMode();
  }
}

function handleExit(): void {
  playSound('tap');
  clearCountdownTimer();
  cleanupPrintMode();
  emit('exit');
}

onMounted(() => {
  startCountdownTimer();
});

onBeforeUnmount(() => {
  isUnmounted = true;
  clearCountdownTimer();
  cleanupPrintMode();
});
</script>

<template>
  <section class="v16-chi-page" aria-label="四年级语文 20 分钟期末综合模拟小测">
    <!-- 顶部全屏导航栏 -->
    <header class="v16-chi-header">
      <div class="v16-chi-header-left">
        <button
          type="button"
          class="v16-btn v16-btn--ghost"
          @click="handleExit"
        >
          ← 返回语文
        </button>
        <div class="v16-chi-header-copy">
          <h1>📝 四年级期末综合模拟小测（20 分钟）</h1>
          <p>
            <template v-if="childName">{{ childName }} 的考前全真演练 · </template>
            {{ currentPaper.subtitle }}
          </p>
        </div>
      </div>

      <div class="v16-chi-header-actions">
        <span
          v-if="submittedReport === null"
          class="v16-timer-pill"
          :class="{ 'is-urgent': remainingSec <= 180 }"
          role="timer"
        >
          ⏱️ {{ formattedRemaining }}
        </span>
        <button
          v-if="submittedReport === null"
          type="button"
          class="v16-btn v16-btn--soft"
          @click="toggleTimerPause"
        >
          {{ timerPaused ? '▶ 继续计时' : '⏸ 暂停' }}
        </button>
        <button
          type="button"
          class="v16-btn v16-btn--amber"
          @click="triggerPrintExam"
        >
          🖨️ 打印 A4 模拟卷
        </button>
      </div>
    </header>

    <div class="v16-chi-body">
      <!-- 试卷切换栏与进度状态 -->
      <section class="v16-panel" aria-label="试卷切换与作答进度">
        <div class="v16-toolbar-row">
          <div class="v16-badge-row" role="group" aria-label="选择四上或四下模拟卷">
            <button
              v-for="paper in CHINESE_MOCK_PAPERS"
              :key="paper.id"
              type="button"
              class="v16-pill"
              :class="{ 'is-active': activePaperId === paper.id }"
              @click="switchPaper(paper.id)"
            >
              {{ paper.shortTitle }}（20 题）
            </button>
          </div>

          <div class="v16-badge-row">
            <span class="v16-badge v16-badge--mint">
              已答 {{ answeredCount }} / {{ currentPaper.questions.length }} 题
            </span>
            <button
              v-if="submittedReport === null"
              type="button"
              class="v16-btn v16-btn--primary"
              @click="requestSubmit"
            >
              ✅ 交卷判分
            </button>
            <button
              v-else
              type="button"
              class="v16-btn v16-btn--primary"
              @click="playSound('tap'); resetExamForPaper(activePaperId)"
            >
              🔄 重考本套试卷
            </button>
          </div>
        </div>

        <!-- 零弹窗页内柔和交卷确认条 -->
        <div
          v-if="showSubmitConfirm && submittedReport === null"
          class="v16-inline-confirm"
          role="status"
          aria-live="polite"
        >
          <span>
            📌 还有 {{ unansweredCount }} 题尚未作答，确认现在直接交卷判分吗？
          </span>
          <div class="v16-badge-row">
            <button
              type="button"
              class="v16-btn v16-btn--ghost"
              @click="playSound('tap'); showSubmitConfirm = false"
            >
              继续检查未答题
            </button>
            <button
              type="button"
              class="v16-btn v16-btn--primary"
              @click="finalizeSubmit"
            >
              确认立即交卷
            </button>
          </div>
        </div>

        <!-- 1–20 题号速跳网格（按四大考场板块分组） -->
        <div class="v16-qgrid-wrap" aria-label="1 到 20 题号速跳网格">
          <div
            v-for="sec in sectionGroups"
            :key="sec.id"
            class="v16-qgrid-group"
          >
            <span class="v16-qgrid-label">{{ sec.indexLabel }}、{{ sec.shortTitle }}</span>
            <div class="v16-qgrid-nums">
              <button
                v-for="q in sec.questions"
                :key="q.id"
                type="button"
                class="v16-qnum-btn"
                :class="{
                  'is-current': submittedReport === null && currentQuestion.id === q.id,
                  'is-answered': submittedReport === null && answers[q.id] !== undefined && currentQuestion.id !== q.id,
                  'is-correct': submittedReport !== null && answers[q.id] === q.correctIndex,
                  'is-wrong': submittedReport !== null && answers[q.id] !== q.correctIndex
                }"
                :aria-label="`跳到第 ${q.number} 题`"
                @click="jumpToQuestion(q.number - 1)"
              >
                {{ q.number }}
              </button>
            </div>
          </div>
        </div>
      </section>

      <!-- ==================== 考试作答阶段 ==================== -->
      <template v-if="submittedReport === null">
        <!-- 第 16-20 题短文阅读理解：在题干上方完整展示原创短文 -->
        <article
          v-if="currentQuestion.sectionId === 'reading'"
          class="v16-passage-card"
          aria-label="短文阅读原文"
        >
          <div class="v16-toolbar-row">
            <span class="v16-badge v16-badge--mint">📖 短文阅读原文（第 16–20 题共用）</span>
            <span class="v16-badge v16-badge--sky">{{ currentPaper.passageAuthorNote }}</span>
          </div>
          <h3>《{{ currentPaper.passageTitle }}》</h3>
          <p
            v-for="(para, pIdx) in currentPaper.passageParagraphs"
            :key="`passage-p-${pIdx}`"
            class="v16-passage-para"
          >
            {{ para }}
          </p>
        </article>

        <!-- 当前题目卡片（严格防剧透：交卷前不展示解析和知识点剧透标签） -->
        <article class="v16-panel" aria-label="当前模拟试题">
          <div class="v16-toolbar-row">
            <div class="v16-badge-row">
              <span class="v16-badge v16-badge--amber">
                第 {{ currentQuestion.number }} / {{ currentPaper.questions.length }} 题
              </span>
              <span class="v16-badge v16-badge--violet">
                {{ currentQuestion.sectionTitle }}
              </span>
              <span class="v16-badge v16-badge--sky">
                本题 {{ currentQuestion.score }} 分
              </span>
            </div>
            <span v-if="timerPaused" class="v16-badge v16-badge--rose">
              ⏸ 计时已暂停
            </span>
          </div>

          <p class="v16-q-prompt">
            {{ currentQuestion.number }}. {{ currentQuestion.prompt }}
          </p>

          <div class="v16-opt-list" role="group" aria-label="选择本题答案">
            <button
              v-for="(optText, optIdx) in currentQuestion.options"
              :key="`${currentQuestion.id}-opt-${optIdx}`"
              type="button"
              class="v16-opt-btn"
              :class="{ 'is-selected': answers[currentQuestion.id] === optIdx }"
              @click="selectOption(currentQuestion.id, optIdx)"
            >
              <span class="v16-opt-letter">{{ OPTION_LETTERS[optIdx] }}</span>
              <span>{{ optText }}</span>
            </button>
          </div>

          <div class="v16-toolbar-row">
            <button
              type="button"
              class="v16-btn v16-btn--ghost"
              :disabled="currentIndex === 0"
              @click="goPrevQuestion"
            >
              ← 上一题
            </button>

            <div class="v16-badge-row">
              <button
                v-if="currentIndex + 1 < currentPaper.questions.length"
                type="button"
                class="v16-btn v16-btn--primary"
                @click="goNextQuestion"
              >
                下一题 →
              </button>
              <button
                v-else
                type="button"
                class="v16-btn v16-btn--primary"
                @click="requestSubmit"
              >
                🎯 交卷查看成绩与诊断
              </button>
            </div>
          </div>
        </article>
      </template>

      <!-- ==================== 交卷成绩单、四大板块薄弱诊断与错题复盘 ==================== -->
      <template v-else>
        <section class="v16-score-hero" aria-label="模拟小测成绩单与薄弱诊断">
          <div class="v16-toolbar-row">
            <div>
              <h2 style="margin: 0; font-size: 1.24rem; font-weight: 900;">
                {{
                  submittedReport.score >= 95
                    ? '🏆 考场学霸级表现！期末高分稳稳拿捏！'
                    : submittedReport.score >= 85
                      ? '🌟 表现优秀！核心考点非常扎实！'
                      : submittedReport.score >= 70
                        ? '💪 基础不错！把下面的薄弱板块补齐就能冲 95+！'
                        : '🌱 发现提分宝藏啦！顺着错题解析逐一攻克吧！'
                }}
              </h2>
              <p style="margin: 4px 0 0; font-size: 0.86rem; font-weight: 700;">
                {{ currentPaper.title }}
                <template v-if="autoSubmittedByTimeout"> · 20 分钟倒计时结束自动交卷</template>
              </p>
            </div>

            <div class="v16-badge-row">
              <button
                type="button"
                class="v16-btn v16-btn--amber"
                @click="triggerPrintExam"
              >
                🖨️ 打印 A4 卷 + 红字答案
              </button>
              <button
                type="button"
                class="v16-btn v16-btn--primary"
                @click="playSound('tap'); resetExamForPaper(activePaperId)"
              >
                🔄 再考一次
              </button>
            </div>
          </div>

          <div class="v16-stats-strip">
            <div class="v16-stat-tile">
              <small>模拟总分</small>
              <strong>{{ submittedReport.score }} / {{ submittedReport.totalScore }} 分</strong>
            </div>
            <div class="v16-stat-tile">
              <small>答对题数</small>
              <strong>{{ submittedReport.correctCount }} / {{ submittedReport.totalCount }} 题</strong>
            </div>
            <div class="v16-stat-tile">
              <small>实际用时</small>
              <strong>{{ formattedElapsed }}</strong>
            </div>
            <div class="v16-stat-tile">
              <small>薄弱诊断</small>
              <strong>
                {{
                  submittedReport.weakTags.length > 0
                    ? submittedReport.weakTags.join('、')
                    : '四大板块全达标'
                }}
              </strong>
            </div>
          </div>

          <!-- 四大板块得分诊断条 -->
          <div class="v16-diag-grid">
            <div
              v-for="sec in submittedReport.sections"
              :key="`diag-${sec.sectionId}`"
              class="v16-diag-card"
              :class="{ 'is-weak': sec.isWeak }"
            >
              <div class="v16-toolbar-row">
                <strong style="font-size: 0.92rem;">{{ sec.sectionTitle }}</strong>
                <span
                  class="v16-badge"
                  :class="sec.isWeak ? 'v16-badge--rose' : 'v16-badge--mint'"
                >
                  {{ sec.earned }} / {{ sec.fullScore }} 分（{{ sec.accuracy }}%）
                </span>
              </div>
              <div class="v16-bar-track" aria-hidden="true">
                <div
                  class="v16-bar-fill"
                  :class="{ 'is-weak': sec.isWeak }"
                  :style="{ width: `${sec.accuracy}%` }"
                />
              </div>
              <small style="font-size: 0.8rem; font-weight: 700;">
                {{
                  sec.isWeak
                    ? `⚠️ 建议重点巩固：答对 ${sec.correctCount}/${sec.totalCount} 题`
                    : `✅ 掌握稳固：答对 ${sec.correctCount}/${sec.totalCount} 题`
                }}
              </small>
            </div>
          </div>
        </section>

        <!-- 逐题解析与仅看错题复盘 -->
        <section class="v16-panel" aria-label="试题解析与错题复盘">
          <div class="v16-toolbar-row">
            <h3 style="margin: 0; font-size: 1.04rem; font-weight: 900;">
              📋 交卷解析与错题复盘
            </h3>
            <div class="v16-badge-row">
              <button
                type="button"
                class="v16-pill"
                :class="{ 'is-active': !onlyWrongReview }"
                @click="playSound('tap'); onlyWrongReview = false"
              >
                全部 20 题
              </button>
              <button
                type="button"
                class="v16-pill"
                :class="{ 'is-active': onlyWrongReview }"
                @click="playSound('tap'); onlyWrongReview = true"
              >
                仅看错题（{{ submittedReport.totalCount - submittedReport.correctCount }} 题）
              </button>
            </div>
          </div>

          <div
            v-if="reviewItems.length === 0"
            class="v16-sleep-notice"
            role="status"
          >
            🎉 太棒了！本套模拟卷全部答对，一道错题都没有！
          </div>

          <article
            v-for="item in reviewItems"
            :key="`rev-${item.question.id}`"
            class="v16-review-card"
            :class="{ 'is-wrong': !item.isCorrect }"
          >
            <div class="v16-toolbar-row">
              <div class="v16-badge-row">
                <span
                  class="v16-badge"
                  :class="item.isCorrect ? 'v16-badge--mint' : 'v16-badge--rose'"
                >
                  {{ item.isCorrect ? '✅ 答对 +5分' : '❌ 需复盘' }}
                </span>
                <span class="v16-badge v16-badge--sky">
                  {{ item.question.sectionTitle }}
                </span>
                <span class="v16-badge v16-badge--violet">
                  考点：{{ item.question.knowledgeTag }}
                </span>
              </div>
              <span class="v16-badge v16-badge--amber">
                标答：{{ OPTION_LETTERS[item.question.correctIndex] }}
              </span>
            </div>

            <p style="margin: 0; font-size: 0.96rem; font-weight: 800; line-height: 1.6;">
              {{ item.question.number }}. {{ item.question.prompt }}
            </p>
            <p style="margin: 0; font-size: 0.88rem; font-weight: 700;">
              你的选择：
              <strong>
                {{
                  item.selectedIndex === null
                    ? '未作答'
                    : `${OPTION_LETTERS[item.selectedIndex]}. ${item.question.options[item.selectedIndex]}`
                }}
              </strong>
              ｜ 正确答案：
              <strong>
                {{ OPTION_LETTERS[item.question.correctIndex] }}.
                {{ item.question.options[item.question.correctIndex] }}
              </strong>
            </p>
            <p style="margin: 0; font-size: 0.88rem; font-weight: 600; line-height: 1.6;">
              📝 考场解析：{{ item.question.explanation }}
            </p>
          </article>
        </section>
      </template>

      <!-- 历史模拟成绩记录 -->
      <section
        v-if="mergedHistory.length > 0"
        class="v16-panel"
        aria-label="历史模拟成绩记录"
      >
        <div class="v16-toolbar-row">
          <h3 style="margin: 0; font-size: 1rem; font-weight: 900;">
            🏅 历史模拟成绩记录（最近 {{ mergedHistory.length }} 次）
          </h3>
        </div>
        <div class="v16-history-list">
          <div
            v-for="rec in mergedHistory"
            :key="rec.id"
            class="v16-history-item"
          >
            <div>
              <strong>{{ rec.term === '4u' ? '四上期末模拟卷' : '四下期末模拟卷' }}</strong>
              <div style="font-size: 0.78rem; font-weight: 600; opacity: 0.8;">
                {{ formatExamCompletedAt(rec.completedAt) }} · 用时 {{ formatDuration(rec.durationSec) }}
              </div>
            </div>
            <div class="v16-badge-row">
              <span
                class="v16-badge"
                :class="rec.score >= 85 ? 'v16-badge--mint' : 'v16-badge--amber'"
              >
                {{ rec.score }} / {{ rec.total }} 分
              </span>
              <span
                v-if="rec.weakTags && rec.weakTags.length > 0"
                class="v16-badge v16-badge--rose"
              >
                待巩固：{{ rec.weakTags.join('、') }}
              </span>
            </div>
          </div>
        </div>
      </section>
    </div>

    <!-- A4 清洁打印区：屏幕隐藏，打印时 Teleport 挂载至 body，独立类名 is-v16-cn-mock-printing -->
    <Teleport to="body">
      <article
        v-if="isPrinting"
        class="v16-cn-mock-print"
        aria-label="羊驼四年级语文期末模拟小测 A4 试卷与红字答案页"
      >
        <!-- 第 1 部分：A4 学生模拟卷 -->
        <section class="v16-print-page v16-print-page--student">
          <header class="v16-print-head">
            <div>
              <p class="v16-print-kicker">羊驼学习机 · 小学语文四年级考前 20 分钟全真模拟卷</p>
              <h1 class="v16-print-title">{{ currentPaper.title }}</h1>
            </div>
            <div class="v16-print-meta">
              <span>姓名：{{ childName || '________' }}</span>
              <span>日期：{{ printDateLabel }}</span>
              <span>得分：____ / 100</span>
            </div>
          </header>

          <template v-for="sec in sectionGroups" :key="`print-sec-${sec.id}`">
            <h2 class="v16-print-sec-title">
              {{ sec.title }}（每题 5 分，共 {{ sec.fullScore }} 分）
            </h2>

            <div v-if="sec.id === 'reading'" class="v16-print-passage">
              <h3>《{{ currentPaper.passageTitle }}》</h3>
              <p
                v-for="(para, pIdx) in currentPaper.passageParagraphs"
                :key="`print-p-${pIdx}`"
              >
                {{ para }}
              </p>
            </div>

            <div
              v-for="q in sec.questions"
              :key="`print-q-${q.id}`"
              class="v16-print-q"
            >
              <p class="v16-print-q-prompt">{{ q.number }}. {{ q.prompt }}</p>
              <ul class="v16-print-q-opts">
                <li v-for="(opt, oIdx) in q.options" :key="`print-opt-${q.id}-${oIdx}`">
                  {{ OPTION_LETTERS[oIdx] }}. {{ opt }}
                </li>
              </ul>
            </div>
          </template>

          <footer class="v16-print-foot">
            <span>建议用时：20 分钟 · 满分 100 分</span>
            <span>家长签名：______________</span>
          </footer>
        </section>

        <!-- 第 2 部分：独立分页红字家长答案解析页 -->
        <section class="v16-print-page v16-print-page--answer">
          <header class="v16-print-head">
            <div>
              <p class="v16-print-kicker">羊驼学习机 · 家长红字批改答案页（独立分页）</p>
              <h1 class="v16-print-title">{{ currentPaper.title }}（标准答案与解析）</h1>
            </div>
            <div class="v16-print-meta">
              <span>共 20 题 · 每题 5 分</span>
              <span>打印日期：{{ printDateLabel }}</span>
            </div>
          </header>

          <template v-for="sec in sectionGroups" :key="`print-ans-sec-${sec.id}`">
            <h2 class="v16-print-sec-title">{{ sec.title }}</h2>
            <div
              v-for="q in sec.questions"
              :key="`print-ans-${q.id}`"
              class="v16-print-q"
            >
              <p class="v16-print-q-prompt">
                {{ q.number }}.
                <span class="v16-print-ans-red">
                  参考答案：{{ OPTION_LETTERS[q.correctIndex] }}（{{ q.options[q.correctIndex] }}）
                </span>
                · 考点：{{ q.knowledgeTag }}
              </p>
              <p class="v16-print-explain">解析：{{ q.explanation }}</p>
            </div>
          </template>

          <footer class="v16-print-foot">
            <span>羊驼语文 · 四年级期末综合模拟卷</span>
            <span>核对日期：{{ printDateLabel }}</span>
          </footer>
        </section>
      </article>
    </Teleport>
  </section>
</template>
