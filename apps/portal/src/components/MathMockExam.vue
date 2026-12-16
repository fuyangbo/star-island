<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import '../styles/math-v10.css';
import { findCurriculumCatalogEntry } from '../data/curriculumCatalog';
import {
  normalizeCurriculumKeyInput,
  sanitizeCurriculumPaste
} from '../engine/curriculumEngine';
import {
  EXAM_DURATION_LIMIT_SEC,
  buildMockExamRecord,
  formatExamCountdown,
  generateMockExamPaper,
  gradeMockExam,
  type MathExamTerm,
  type MathMockExamGradeResult,
  type MathMockExamPaper,
  type MathMockExamQuestion,
  type MathMockExamRecord
} from '../engine/mathMockExamEngine';
import type { GradeLevel } from '../types/game';
import {
  playCelebrationSound,
  playMagicSound,
  playSoftNudgeSound,
  playTapSound
} from '../utils/soundEngine';

const props = withDefaults(
  defineProps<{
    initialGrade?: GradeLevel;
    recentRecords?: MathMockExamRecord[];
    childName?: string;
  }>(),
  {
    initialGrade: 4,
    recentRecords: () => [],
    childName: '小羊驼'
  }
);

const emit = defineEmits<{
  back: [];
  'complete-exam': [
    payload: { record: MathMockExamRecord; wrongLevelIds: string[] }
  ];
}>();

type ExamStage = 'setup' | 'running' | 'result';

const stage = ref<ExamStage>('setup');
const selectedGrade = ref<GradeLevel>(props.initialGrade);
const selectedTerm = ref<MathExamTerm>('midterm');
const seedCounter = ref<number>(1);

const activePaper = ref<MathMockExamPaper>(
  generateMockExamPaper(props.initialGrade, 'midterm')
);
const answers = ref<Record<string, string>>({});
const currentIndex = ref<number>(0);
const remainingSec = ref<number>(EXAM_DURATION_LIMIT_SEC);
const isPaused = ref<boolean>(false);
const showSubmitConfirm = ref<boolean>(false);
const gradeResult = ref<MathMockExamGradeResult | null>(null);
const lastDurationSec = ref<number>(0);
const localRecords = ref<MathMockExamRecord[]>([]);

watch(
  () => [props.recentRecords, props.childName] as const,
  () => {
    localRecords.value = [];
  }
);

const printPaper = ref<MathMockExamPaper | null>(null);
const slotButtonRef = ref<HTMLButtonElement | null>(null);

let countdownTimer: ReturnType<typeof setInterval> | null = null;
let afterPrintCleanup: (() => void) | null = null;
let isUnmounted = false;

const keypadDigits = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '0', '.'] as const;

const currentQuestion = computed<MathMockExamQuestion | null>(
  () => activePaper.value.questions[currentIndex.value] ?? null
);

const answeredCount = computed(() =>
  activePaper.value.questions.filter((q) => (answers.value[q.id] ?? '').trim() !== '').length
);

const unansweredCount = computed(
  () => activePaper.value.questions.length - answeredCount.value
);

const timerPercent = computed(() => {
  const limit = Math.max(1, activePaper.value.durationLimitSec);
  return Math.max(0, Math.min(100, Math.round((remainingSec.value / limit) * 100)));
});

const isLowTime = computed(() => remainingSec.value <= 120);

const mergedRecords = computed<MathMockExamRecord[]>(() => {
  const seen = new Set<string>();
  const combined: MathMockExamRecord[] = [];
  for (const rec of [...localRecords.value, ...(props.recentRecords ?? [])]) {
    if (seen.has(rec.id)) continue;
    seen.add(rec.id);
    combined.push(rec);
  }
  return combined.slice(0, 6);
});

const printDateLabel = computed(() => {
  try {
    return new Date().toLocaleDateString('zh-CN');
  } catch {
    return '';
  }
});

const printSectionGroups = computed(() => {
  const paper = printPaper.value;
  if (!paper) return [];
  const sections: Array<{
    key: 'mental' | 'concept' | 'application';
    heading: string;
    questions: MathMockExamQuestion[];
  }> = [
    {
      key: 'mental',
      heading: '一、口算与巧算（共 4 题，每题 10 分，共 40 分）',
      questions: paper.questions.filter((q) => q.section === 'mental')
    },
    {
      key: 'concept',
      heading: '二、核心概念填空（共 4 题，每题 10 分，共 40 分）',
      questions: paper.questions.filter((q) => q.section === 'concept')
    },
    {
      key: 'application',
      heading: '三、生活应用题（共 2 题，每题 10 分，共 20 分）',
      questions: paper.questions.filter((q) => q.section === 'application')
    }
  ];
  return sections;
});

const wrongLevelRecommendations = computed(() => {
  if (!gradeResult.value) return [];
  return gradeResult.value.wrongLevelIds.map((levelId) => {
    const entry = findCurriculumCatalogEntry(levelId);
    return {
      levelId,
      label: entry ? `${entry.unitCode} · ${entry.title}` : levelId
    };
  });
});

function stopCountdown() {
  if (countdownTimer !== null) {
    clearInterval(countdownTimer);
    countdownTimer = null;
  }
}

function startCountdown() {
  stopCountdown();
  countdownTimer = setInterval(() => {
    if (stage.value !== 'running' || isPaused.value) return;
    if (remainingSec.value <= 1) {
      remainingSec.value = 0;
      finalizeExam();
      return;
    }
    remainingSec.value -= 1;
  }, 1000);
}

function makeFreshSeed(): number {
  seedCounter.value += 1;
  return selectedGrade.value * 10000 + (selectedTerm.value === 'midterm' ? 100 : 200) + seedCounter.value;
}

function startExam(useNewSeed = false) {
  playTapSound();
  const seed = useNewSeed ? makeFreshSeed() : undefined;
  const paper = generateMockExamPaper(selectedGrade.value, selectedTerm.value, seed);
  activePaper.value = paper;
  const initAnswers: Record<string, string> = {};
  for (const q of paper.questions) {
    initAnswers[q.id] = '';
  }
  answers.value = initAnswers;
  currentIndex.value = 0;
  remainingSec.value = paper.durationLimitSec;
  isPaused.value = false;
  showSubmitConfirm.value = false;
  gradeResult.value = null;
  stage.value = 'running';
  startCountdown();
}

function togglePause() {
  if (stage.value !== 'running') return;
  playTapSound();
  isPaused.value = !isPaused.value;
  if (isPaused.value) {
    showSubmitConfirm.value = false;
  }
}

function jumpToQuestion(idx: number) {
  if (idx < 0 || idx >= activePaper.value.questions.length) return;
  playTapSound();
  currentIndex.value = idx;
  showSubmitConfirm.value = false;
  void nextTick(() => {
    slotButtonRef.value?.focus({ preventScroll: true });
  });
}

function appendChar(ch: string) {
  if (stage.value !== 'running' || isPaused.value) return;
  const q = currentQuestion.value;
  if (!q) return;
  const current = answers.value[q.id] ?? '';
  if (ch === '.' && current.includes('.')) return;
  if (current.length >= 12) return;
  playTapSound();
  const nextVal = ch === '.' && current === '' ? '0.' : current + ch;
  answers.value = {
    ...answers.value,
    [q.id]: nextVal
  };
}

function backspaceChar() {
  if (stage.value !== 'running' || isPaused.value) return;
  const q = currentQuestion.value;
  if (!q) return;
  const current = answers.value[q.id] ?? '';
  if (!current) return;
  playTapSound();
  answers.value = {
    ...answers.value,
    [q.id]: current.slice(0, -1)
  };
}

function clearCurrentAnswer() {
  if (stage.value !== 'running' || isPaused.value) return;
  const q = currentQuestion.value;
  if (!q || !answers.value[q.id]) return;
  playTapSound();
  answers.value = {
    ...answers.value,
    [q.id]: ''
  };
}

function handleSlotPaste(event: ClipboardEvent) {
  if (stage.value !== 'running' || isPaused.value) return;
  const q = currentQuestion.value;
  if (!q) return;
  event.preventDefault();
  const raw = event.clipboardData?.getData('text') ?? '';
  const cleaned = sanitizeCurriculumPaste(raw, 12);
  if (!cleaned) return;
  answers.value = {
    ...answers.value,
    [q.id]: cleaned
  };
}

function requestSubmitExam() {
  if (stage.value !== 'running') return;
  playTapSound();
  showSubmitConfirm.value = true;
}

function cancelSubmitExam() {
  playTapSound();
  showSubmitConfirm.value = false;
}

function finalizeExam() {
  if (stage.value !== 'running') return;
  stopCountdown();
  showSubmitConfirm.value = false;
  isPaused.value = false;

  const usedSec = Math.max(1, activePaper.value.durationLimitSec - remainingSec.value);
  lastDurationSec.value = usedSec;

  const graded = gradeMockExam(activePaper.value, answers.value);
  gradeResult.value = graded;
  stage.value = 'result';

  const record = buildMockExamRecord(activePaper.value, graded, usedSec);
  localRecords.value = [record, ...localRecords.value].slice(0, 6);

  if (graded.score >= 80) {
    playCelebrationSound();
  } else if (graded.score >= 60) {
    playMagicSound();
  } else {
    playSoftNudgeSound();
  }

  emit('complete-exam', {
    record,
    wrongLevelIds: graded.wrongLevelIds
  });
}

function returnToSetup() {
  playTapSound();
  stopCountdown();
  showSubmitConfirm.value = false;
  isPaused.value = false;
  stage.value = 'setup';
}

function formatUsedDuration(sec: number): string {
  const safe = Math.max(1, Math.round(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return m > 0 ? `${m} 分 ${s} 秒` : `${s} 秒`;
}

function formatRecordDate(iso: string): string {
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return iso.slice(0, 10);
    return `${dt.getMonth() + 1}/${dt.getDate()} ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
  } catch {
    return iso.slice(0, 10);
  }
}

function cleanupPrintMode() {
  if (afterPrintCleanup) {
    afterPrintCleanup();
    afterPrintCleanup = null;
  }
  if (typeof document !== 'undefined') {
    document.body.classList.remove('is-m10-printing');
  }
  printPaper.value = null;
}

async function triggerPrintPaper(paperToPrint: MathMockExamPaper) {
  if (typeof window === 'undefined' || typeof window.print !== 'function') return;
  playTapSound();
  cleanupPrintMode();
  printPaper.value = paperToPrint;
  await nextTick();
  if (isUnmounted) {
    cleanupPrintMode();
    return;
  }
  if (typeof document !== 'undefined') {
    document.body.classList.add('is-m10-printing');
  }

  const onAfterPrint = () => cleanupPrintMode();
  const onFocusFallback = () => cleanupPrintMode();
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
  }
}

function printPreviewBlankPaper() {
  const preview = generateMockExamPaper(selectedGrade.value, selectedTerm.value);
  void triggerPrintPaper(preview);
}

function handleSlotKeydown(event: KeyboardEvent) {
  if (showSubmitConfirm.value) {
    if (event.key === 'Escape') {
      event.preventDefault();
      cancelSubmitExam();
    }
    return;
  }
  if (stage.value !== 'running' || isPaused.value) return;
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.isComposing || event.keyCode === 229) return;

  const digit = normalizeCurriculumKeyInput(event.key);
  if (digit !== null) {
    event.preventDefault();
    appendChar(digit);
    return;
  }

  if (event.key === 'Backspace') {
    event.preventDefault();
    backspaceChar();
    return;
  }

  if (event.key === 'Delete') {
    event.preventDefault();
    clearCurrentAnswer();
    return;
  }

  if (event.key === 'Enter') {
    event.preventDefault();
    if (currentIndex.value + 1 < activePaper.value.questions.length) {
      jumpToQuestion(currentIndex.value + 1);
    } else {
      requestSubmitExam();
    }
  }
}

function handleWindowKeydown(event: KeyboardEvent) {
  if (showSubmitConfirm.value) {
    if (event.key === 'Escape') {
      event.preventDefault();
      cancelSubmitExam();
    }
    return;
  }
  if (stage.value !== 'running' || isPaused.value) return;
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.isComposing || event.keyCode === 229) return;

  if (
    typeof document !== 'undefined' &&
    document.querySelector('dialog[open], [aria-modal="true"], .star-eye-break-backdrop, .star-focus-popover')
  ) {
    return;
  }

  const target = event.target as HTMLElement | null;
  if (target) {
    if (
      target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.tagName === 'SELECT' ||
      target.isContentEditable
    ) {
      return;
    }
    if (target.classList.contains('cur-number-slot')) {
      return;
    }
    if (
      (target.tagName === 'BUTTON' || target.tagName === 'A') &&
      (event.key === 'Enter' || event.key === ' ')
    ) {
      return;
    }
  }

  const digit = normalizeCurriculumKeyInput(event.key);
  if (digit !== null) {
    event.preventDefault();
    appendChar(digit);
    return;
  }

  if (event.key === 'Backspace') {
    event.preventDefault();
    backspaceChar();
    return;
  }

  if (event.key === 'Delete') {
    event.preventDefault();
    clearCurrentAnswer();
    return;
  }

  if (event.key === 'Enter') {
    event.preventDefault();
    if (currentIndex.value + 1 < activePaper.value.questions.length) {
      jumpToQuestion(currentIndex.value + 1);
    } else {
      requestSubmitExam();
    }
  }
}

watch(
  () => props.initialGrade,
  (nextGrade) => {
    if (stage.value === 'setup') {
      selectedGrade.value = nextGrade;
    }
  }
);

onMounted(() => {
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', handleWindowKeydown);
  }
});

onBeforeUnmount(() => {
  isUnmounted = true;
  stopCountdown();
  cleanupPrintMode();
  if (typeof window !== 'undefined') {
    window.removeEventListener('keydown', handleWindowKeydown);
  }
});
</script>

<template>
  <section class="m10-shell" aria-label="20 分钟数学期中期末模拟小测">
    <!-- ==================== 阶段 1：考前选卷与历史战绩 ==================== -->
    <template v-if="stage === 'setup'">
      <header class="m10-card">
        <div class="m10-topbar">
          <div class="m10-topbar-left">
            <button type="button" class="btn btn-soft" @click="emit('back')">
              ← 返回数学工坊
            </button>
            <div class="m10-title-block">
              <p class="m10-kicker">人教版同步诊断 · 限时 20 分钟实战</p>
              <h2 class="m10-title">期中 / 期末数学模拟小测</h2>
            </div>
          </div>

          <span class="m10-pill is-mint">满分 100 分 · 共 10 题</span>
        </div>

        <p class="m10-subtitle">
          {{ childName }}，挑一套学期试卷模拟真实考场吧！考完自动诊断薄弱知识点，还支持一键打印 A4 纸质卷和家长答案页。
        </p>
      </header>

      <div class="m10-exam-setup-grid">
        <!-- 左侧：年级与学期选择 -->
        <section class="m10-card m10-shell" aria-label="选择模拟试卷">
          <div class="m10-picker-group">
            <p class="m10-picker-label">1. 选择年级</p>
            <div class="m10-choice-row" role="radiogroup" aria-label="选择年级">
              <button
                v-for="g in ([4, 5, 6] as GradeLevel[])"
                :key="g"
                type="button"
                role="radio"
                class="m10-choice-btn"
                :class="{ 'is-active': selectedGrade === g }"
                :aria-checked="selectedGrade === g"
                @click="
                  playTapSound();
                  selectedGrade = g;
                "
              >
                <span>{{ g }} 年级</span>
                <small>{{ g === 4 ? '四下冲刺重点' : g === 5 ? '五上衔接进阶' : '小升初综合' }}</small>
              </button>
            </div>
          </div>

          <div class="m10-picker-group">
            <p class="m10-picker-label">2. 选择试卷类型</p>
            <div class="m10-choice-row" role="radiogroup" aria-label="选择试卷类型">
              <button
                type="button"
                role="radio"
                class="m10-choice-btn"
                :class="{ 'is-active': selectedTerm === 'midterm' }"
                :aria-checked="selectedTerm === 'midterm'"
                @click="
                  playTapSound();
                  selectedTerm = 'midterm';
                "
              >
                <span>期中模拟卷</span>
                <small>前半学期核心考点</small>
              </button>
              <button
                type="button"
                role="radio"
                class="m10-choice-btn"
                :class="{ 'is-active': selectedTerm === 'final' }"
                :aria-checked="selectedTerm === 'final'"
                @click="
                  playTapSound();
                  selectedTerm = 'final';
                "
              >
                <span>期末模拟卷</span>
                <small>整册综合压轴检测</small>
              </button>
            </div>
          </div>

          <div class="m10-blueprint-box" aria-label="试卷结构说明">
            <div class="m10-blueprint-item">
              <strong>4 道口算与巧算</strong>
              <span>每题 10 分 · 共 40 分</span>
            </div>
            <div class="m10-blueprint-item">
              <strong>4 道核心概念填空</strong>
              <span>每题 10 分 · 共 40 分</span>
            </div>
            <div class="m10-blueprint-item">
              <strong>2 道生活应用题</strong>
              <span>每题 10 分 · 共 20 分</span>
            </div>
          </div>

          <div class="m10-action-row">
            <button type="button" class="btn btn-primary" @click="startExam(false)">
              🚀 开始 20 分钟模拟小测
            </button>
            <button type="button" class="btn btn-soft" @click="printPreviewBlankPaper">
              🖨️ 打印 A4 模拟卷 + 答案页
            </button>
          </div>
        </section>

        <!-- 右侧：最近模考记录 -->
        <aside class="m10-card m10-shell" aria-label="最近历史模考记录">
          <div class="m10-topbar">
            <h3 class="m10-title" style="font-size: 1.08rem">最近模考记录</h3>
            <span class="m10-pill is-sky">{{ mergedRecords.length }} 次记录</span>
          </div>

          <div v-if="mergedRecords.length > 0" class="m10-history-list">
            <div v-for="rec in mergedRecords" :key="rec.id" class="m10-history-item">
              <div class="m10-history-head">
                <strong>
                  {{ rec.grade }} 年级 · {{ rec.term === 'midterm' ? '期中模拟' : '期末模拟' }}
                </strong>
                <span class="m10-history-score">{{ rec.score }} / {{ rec.total }} 分</span>
              </div>
              <div class="m10-topbar-stats">
                <span class="m10-pill">用时 {{ formatUsedDuration(rec.durationSec) }}</span>
                <span class="m10-pill">{{ formatRecordDate(rec.completedAt) }}</span>
              </div>
              <div v-if="rec.weakTags.length > 0" class="m10-topbar-stats">
                <span
                  v-for="tag in rec.weakTags.slice(0, 3)"
                  :key="tag"
                  class="m10-pill is-amber"
                >
                  待巩固：{{ tag }}
                </span>
              </div>
              <span v-else class="m10-pill is-mint">全卷满分，零薄弱点！</span>
            </div>
          </div>

          <div v-else class="m10-banner is-hint">
            还没有模考记录哦！完成你的第一场 20 分钟小测，这里会自动生成成绩趋势与薄弱知识点档案。
          </div>
        </aside>
      </div>
    </template>

    <!-- ==================== 阶段 2：20 分钟实战考场 ==================== -->
    <template v-else-if="stage === 'running'">
      <header class="m10-exam-hud">
        <div class="m10-topbar-left">
          <div class="m10-title-block">
            <p class="m10-kicker">
              已答 {{ answeredCount }} / {{ activePaper.questions.length }} 题
            </p>
            <h2 class="m10-title">{{ activePaper.title }}</h2>
          </div>
        </div>

        <div class="m10-topbar-stats">
          <div class="m10-timer-box" :class="{ 'is-low': isLowTime }" aria-live="off">
            <span>⏱</span>
            <span>{{ formatExamCountdown(remainingSec) }}</span>
          </div>
          <button type="button" class="btn btn-soft" @click="togglePause">
            {{ isPaused ? '▶ 继续作答' : '⏸ 暂停' }}
          </button>
          <button type="button" class="btn btn-primary" @click="requestSubmitExam">
            ✓ 交卷评分
          </button>
        </div>

        <div class="m10-timer-progress" aria-hidden="true">
          <div
            class="m10-timer-fill"
            :class="{ 'is-low': isLowTime }"
            :style="{ width: `${timerPercent}%` }"
          ></div>
        </div>
      </header>

      <!-- 组件内非原生交卷确认条（严禁 window.confirm） -->
      <div
        v-if="showSubmitConfirm"
        class="m10-confirm-bar"
        role="region"
        aria-label="交卷确认提示"
      >
        <p class="m10-confirm-text">
          {{
            unansweredCount > 0
              ? `还有 ${unansweredCount} 道题未作答（已答 ${answeredCount}/${activePaper.questions.length} 题），确定现在交卷评分吗？`
              : `全部 ${activePaper.questions.length} 道题都填完啦！确定现在交卷查看成绩与解析吗？`
          }}
        </p>
        <div class="m10-action-row">
          <button type="button" class="btn btn-primary" @click="finalizeExam">
            确认交卷评分
          </button>
          <button type="button" class="btn btn-soft" @click="cancelSubmitExam">
            返回继续检查
          </button>
        </div>
      </div>

      <!-- 题号导航胶囊 -->
      <nav class="m10-card" aria-label="题号快捷导航">
        <div class="m10-qnav-grid">
          <button
            v-for="(q, idx) in activePaper.questions"
            :key="q.id"
            type="button"
            class="m10-qnav-btn"
            :class="{
              'is-current': idx === currentIndex,
              'is-answered': (answers[q.id] ?? '').trim() !== ''
            }"
            :aria-current="idx === currentIndex ? 'step' : undefined"
            :aria-label="`第 ${q.index} 题，${(answers[q.id] ?? '').trim() ? '已答' : '未答'}`"
            @click="jumpToQuestion(idx)"
          >
            {{ q.index }}
          </button>
        </div>
      </nav>

      <!-- 暂停遮罩 -->
      <div v-if="isPaused" class="m10-pause-panel" role="status">
        <h3 class="m10-title">⏸ 模拟考场已暂停</h3>
        <p class="m10-subtitle">
          倒计时已定格在 {{ formatExamCountdown(remainingSec) }}，休息一下眼睛，准备好随时继续。
        </p>
        <button type="button" class="btn btn-primary" @click="togglePause">
          ▶ 继续作答
        </button>
      </div>

      <!-- 当前题目卡 + 纯按钮数字槽 + 数字小键盘（0 原生 <input>） -->
      <article v-else-if="currentQuestion" class="m10-card m10-exam-qbox">
        <div class="m10-topbar">
          <div class="m10-topbar-stats">
            <span class="m10-pill is-sky">
              第 {{ currentQuestion.index }} / {{ activePaper.questions.length }} 题
            </span>
            <span class="m10-pill is-violet">{{ currentQuestion.sectionLabel }}</span>
            <span class="m10-pill is-amber">{{ currentQuestion.points }} 分</span>
          </div>
          <span class="m10-pill">考点：{{ currentQuestion.weakTag }}</span>
        </div>

        <p class="m10-exam-qprompt">{{ currentQuestion.prompt }}</p>

        <div class="m10-slot-row is-active">
          <div class="m10-slot-prompt">
            <strong :id="`exam-q-label-${currentQuestion.id}`">你的答案：</strong>
            <small>支持点按下方数字键盘，或使用实体键盘 0-9 / 小数点 / 退格 / 回车</small>
          </div>

          <div class="cur-input-wrap">
            <button
              :id="`exam-slot-${currentQuestion.id}`"
              ref="slotButtonRef"
              type="button"
              class="cur-number-slot is-active"
              role="textbox"
              aria-readonly="true"
              :aria-labelledby="`exam-q-label-${currentQuestion.id}`"
              :class="{ 'is-empty': !(answers[currentQuestion.id] ?? '') }"
              @keydown="handleSlotKeydown"
              @paste="handleSlotPaste"
            >
              <span v-if="answers[currentQuestion.id]" class="cur-slot-value">
                {{ answers[currentQuestion.id] }}
              </span>
              <span v-else class="cur-slot-placeholder">点击下方数字输入</span>
              <span class="cur-slot-caret" aria-hidden="true"></span>
            </button>
            <span v-if="currentQuestion.unit" class="cur-field-unit">
              {{ currentQuestion.unit }}
            </span>
          </div>
        </div>

        <!-- 平板友好大按键数字小键盘（0 原生 <input>） -->
        <div class="cur-keypad" role="group" aria-label="数字输入小键盘">
          <button
            v-for="digit in keypadDigits"
            :key="digit"
            type="button"
            class="cur-key"
            @mousedown.prevent
            @click="appendChar(digit)"
          >
            {{ digit }}
          </button>
          <button
            type="button"
            class="cur-key is-fn"
            aria-label="退格删除"
            @mousedown.prevent
            @click="backspaceChar"
          >
            ⌫
          </button>
          <button
            type="button"
            class="cur-key is-fn is-half"
            @mousedown.prevent
            @click="clearCurrentAnswer"
          >
            清空本题
          </button>
          <button
            type="button"
            class="cur-key is-nav is-half"
            @mousedown.prevent
            @click="
              currentIndex + 1 < activePaper.questions.length
                ? jumpToQuestion(currentIndex + 1)
                : requestSubmitExam()
            "
          >
            {{
              currentIndex + 1 < activePaper.questions.length ? '下一题 →' : '检查并交卷 ✓'
            }}
          </button>
        </div>

        <div class="m10-topbar">
          <button
            type="button"
            class="btn btn-soft"
            :disabled="currentIndex === 0"
            @click="jumpToQuestion(currentIndex - 1)"
          >
            ← 上一题
          </button>

          <button
            v-if="currentIndex + 1 < activePaper.questions.length"
            type="button"
            class="btn btn-sky"
            @click="jumpToQuestion(currentIndex + 1)"
          >
            下一题 →
          </button>
          <button
            v-else
            type="button"
            class="btn btn-primary"
            @click="requestSubmitExam"
          >
            完成全部题目，交卷评分 ✓
          </button>
        </div>
      </article>
    </template>

    <!-- ==================== 阶段 3：考后成绩单 + 薄弱诊断 + 逐题解析 ==================== -->
    <template v-else-if="gradeResult">
      <header class="m10-card m10-shell">
        <div class="m10-topbar">
          <div class="m10-title-block">
            <p class="m10-kicker">模拟小测成绩报告</p>
            <h2 class="m10-title">{{ activePaper.title }}</h2>
          </div>
          <div class="m10-action-row">
            <button
              type="button"
              class="btn btn-soft"
              @click="triggerPrintPaper(activePaper)"
            >
              🖨️ 打印 A4 试卷 + 家长答案页
            </button>
            <button type="button" class="btn btn-primary" @click="startExam(true)">
              🔄 换一套新题再测一次
            </button>
            <button type="button" class="btn btn-soft" @click="returnToSetup">
              返回选卷页
            </button>
          </div>
        </div>

        <div class="m10-score-hero">
          <div class="m10-metric-tile">
            <span class="m10-metric-label">本场总分</span>
            <span class="m10-metric-value">
              {{ gradeResult.score }} / {{ gradeResult.total }}
            </span>
          </div>
          <div class="m10-metric-tile is-sky">
            <span class="m10-metric-label">答对题数 / 正确率</span>
            <span class="m10-metric-value">
              {{ gradeResult.correctCount }}/{{ gradeResult.questionCount }}（{{
                gradeResult.accuracy
              }}%）
            </span>
          </div>
          <div class="m10-metric-tile is-amber">
            <span class="m10-metric-label">实际用时</span>
            <span class="m10-metric-value">{{ formatUsedDuration(lastDurationSec) }}</span>
          </div>
          <div class="m10-metric-tile is-violet">
            <span class="m10-metric-label">待巩固知识点</span>
            <span class="m10-metric-value">{{ gradeResult.weakTags.length }} 项</span>
          </div>
        </div>

        <!-- 薄弱知识点诊断 -->
        <div v-if="gradeResult.weakTags.length > 0" class="m10-banner is-warn">
          <strong>🔎 薄弱知识点诊断：</strong>
          <div class="m10-topbar-stats" style="margin-top: 8px">
            <span
              v-for="tag in gradeResult.weakTags"
              :key="tag"
              class="m10-pill is-amber"
            >
              {{ tag }}
            </span>
          </div>
          <p v-if="wrongLevelRecommendations.length > 0" style="margin: 8px 0 0; font-size: 0.88rem">
            建议回炉教材同步闯关：
            {{ wrongLevelRecommendations.map((r) => r.label).join('、') }}
          </p>
        </div>
        <div v-else class="m10-banner is-good">
          🎉 满分 100 分！{{ childName }} 在「{{ activePaper.title }}」中所有口算、概念与应用题全部一次命中，基础非常扎实！
        </div>
      </header>

      <!-- 逐题标准解析 -->
      <section class="m10-card m10-shell" aria-label="逐题标准解析">
        <h3 class="m10-title" style="font-size: 1.12rem">逐题核对与标准解析</h3>
        <div class="m10-review-list">
          <div
            v-for="item in gradeResult.items"
            :key="item.questionId"
            class="m10-review-item"
            :class="item.isCorrect ? 'is-correct' : 'is-wrong'"
          >
            <div class="m10-review-head">
              <div class="m10-topbar-stats">
                <span class="m10-pill is-sky">第 {{ item.index }} 题 · {{ item.sectionLabel }}</span>
                <span class="m10-pill">{{ item.weakTag }}</span>
              </div>
              <span
                class="m10-pill"
                :class="item.isCorrect ? 'is-mint' : 'is-amber'"
              >
                {{ item.isCorrect ? `✓ 答对 +${item.earnedPoints} 分` : '✗ 待订正（0 分）' }}
              </span>
            </div>

            <p style="margin: 0; font-weight: 800; color: var(--ink)">{{ item.prompt }}</p>

            <div class="m10-review-compare">
              <span>
                你的作答：{{ item.userAnswer || '未填写'
                }}{{ item.userAnswer && item.unit ? ` ${item.unit}` : '' }}
              </span>
              <span>
                标准答案：{{ item.correctAnswerText }}{{ item.unit ? ` ${item.unit}` : '' }}
              </span>
            </div>

            <p class="m10-review-explain">
              <strong>解析：</strong>{{ item.explanation }}
            </p>
          </div>
        </div>
      </section>
    </template>

    <!-- ==================== A4 清洁打印页（试卷页 + 独立分页家长答案页） ==================== -->
    <Teleport to="body">
      <div v-if="printPaper" class="m10-print-sheet" aria-hidden="true">
        <!-- 第 1 页：学生模拟试卷 -->
        <section class="m10-print-page">
          <header class="m10-print-head">
            <p class="m10-print-kicker">羊驼学习机 · 人教版小学数学 20 分钟模拟测试</p>
            <h1 class="m10-print-title">{{ printPaper.title }}</h1>
            <div class="m10-print-meta">
              <span>姓名：{{ childName }}</span>
              <span>限时：20 分钟</span>
              <span>满分：{{ printPaper.totalPoints }} 分</span>
              <span>日期：{{ printDateLabel }}</span>
              <span>得分：________</span>
            </div>
          </header>

          <div v-for="group in printSectionGroups" :key="group.key">
            <h2 class="m10-print-section-title">{{ group.heading }}</h2>
            <ol class="m10-print-list">
              <li v-for="q in group.questions" :key="q.id" class="m10-print-q">
                <p class="m10-print-q-line">{{ q.index }}. {{ q.prompt }}</p>
                <p class="m10-print-blank">
                  答：________________{{ q.unit ? `（${q.unit}）` : '' }}
                </p>
                <div v-if="q.section === 'application'" class="m10-print-scratch"></div>
              </li>
            </ol>
          </div>

          <footer class="m10-print-foot">
            <span>试卷编号：{{ printPaper.paperId }}</span>
            <span>温馨提示：认真审题，注意单位与小数点位置。</span>
          </footer>
        </section>

        <!-- 第 2 页：独立分页家长答案与解析页 -->
        <section class="m10-print-page m10-print-answer-page">
          <header class="m10-print-head">
            <p class="m10-print-kicker">家长核对专用（独立分页）</p>
            <h1 class="m10-print-title">{{ printPaper.title }} · 参考答案与解析</h1>
            <div class="m10-print-meta">
              <span>试卷编号：{{ printPaper.paperId }}</span>
              <span>每题 10 分 · 满分 100 分</span>
            </div>
          </header>

          <ol class="m10-print-list">
            <li
              v-for="q in printPaper.questions"
              :key="`ans-${q.id}`"
              class="m10-print-ans-row"
            >
              <p class="m10-print-ans-main">
                第 {{ q.index }} 题（{{ q.sectionLabel }} · {{ q.weakTag }}）：答案
                {{ q.answerText }}{{ q.unit ? ` ${q.unit}` : '' }}
              </p>
              <p class="m10-print-ans-exp">解析：{{ q.explanation }}</p>
            </li>
          </ol>

          <footer class="m10-print-foot">
            <span>羊驼学习机 · 数学模拟小测</span>
            <span>核对错题后可在「同步闯关」中回炉巩固对应知识点</span>
          </footer>
        </section>
      </div>
    </Teleport>
  </section>
</template>
