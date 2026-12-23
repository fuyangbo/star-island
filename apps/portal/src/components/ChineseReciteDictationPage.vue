<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import {
  buildReciteDictationRound,
  computeReciteDictationStars,
  RECITE_DICTATION_BLANKS,
  RECITE_DICTATION_POEM_PACKS,
  splitLineByMultipleBlanks,
  type ReciteDictationBlank,
  type ReciteDictationQuestion,
  type ReciteDictationScope
} from '../data/chineseReciteDictation';
import { GRADE4_RECITE_ITEMS, type RecitePlanItem, type ReciteTerm } from '../data/chineseRecitePlan';
import type { PortalReciteDictationStats } from '../types/game';
import { createChineseSpeaker } from '../utils/chineseSpeech';
import {
  playCelebrationSound,
  playMagicSound,
  playSoftNudgeSound,
  playTapSound
} from '../utils/soundEngine';
import '../styles/chinese-v18.css';

const props = defineProps<{
  stats?: PortalReciteDictationStats;
  soundEnabled: boolean;
  childName?: string;
}>();

const emit = defineEmits<{
  back: [];
  complete: [
    payload: {
      masteredBlankIds: string[];
      wrongBlankIds: string[];
      correctCount: number;
      totalCount: number;
      starsEarned: number;
    }
  ];
}>();

type PageMode = 'poem' | 'drill' | 'print';
type PoemTermFilter = 'all' | ReciteTerm;
type RoundPhase = 'playing' | 'summary';
type PrintScope = 'all' | ReciteTerm | 'wrong';
type PrintPreviewView = 'student' | 'answer';

interface AnswerRecord {
  question: ReciteDictationQuestion;
  selectedIndex: number;
  correct: boolean;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;
const DRILL_ROUND_SIZE = 8;

const activeMode = ref<PageMode>('poem');

// ==================== 本地乐观同步缓存（随 props.stats / props.childName 清理） ====================
const localMasteredIds = ref<string[]>([]);
const localWrongIds = ref<string[]>([]);
const localClearedWrongIds = ref<string[]>([]);

const mergedWrongIds = computed<string[]>(() => {
  const cleared = new Set<string>(localClearedWrongIds.value);
  const out: string[] = [];
  const seen = new Set<string>();
  for (const id of props.stats?.wrongBlankIds ?? []) {
    if (cleared.has(id) || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  for (const id of localWrongIds.value) {
    if (cleared.has(id) || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
});

const mergedWrongSet = computed<ReadonlySet<string>>(() => new Set(mergedWrongIds.value));

const mergedMasteredSet = computed<ReadonlySet<string>>(() => {
  const wrongSet = mergedWrongSet.value;
  const set = new Set<string>();
  for (const id of props.stats?.masteredBlankIds ?? []) {
    if (!wrongSet.has(id)) {
      set.add(id);
    }
  }
  for (const id of localMasteredIds.value) {
    if (!wrongSet.has(id)) {
      set.add(id);
    }
  }
  return set;
});

// ==================== 共享答题舞台状态（按篇模式 & 抽测/回炉模式） ====================
const poemTermFilter = ref<PoemTermFilter>('all');
const selectedReciteId = ref<string>(GRADE4_RECITE_ITEMS[0]!.id);
const drillScope = ref<ReciteDictationScope>('wrong');
const hidePinyin = ref(false);
const roundSeed = ref(0);
const roundPhase = ref<RoundPhase>('playing');
const roundQueue = ref<ReciteDictationQuestion[]>(
  buildReciteDictationRound({
    reciteId: GRADE4_RECITE_ITEMS[0]!.id,
    wrongBlankIds: props.stats?.wrongBlankIds ?? [],
    masteredBlankIds: props.stats?.masteredBlankIds ?? [],
    seedOffset: 0
  })
);
const roundIndex = ref(0);
const selectedOptIdx = ref<number | null>(null);
const roundRecords = ref<AnswerRecord[]>([]);
const currentStreak = ref(0);
const bestStreak = ref(0);
const roundReported = ref(false);

// ==================== 模式 3：A4 古诗小古文易错字巩固纸状态 ====================
const printScope = ref<PrintScope>('all');
const printWithPinyin = ref(true);
const includeAnswerPage = ref(true);
const printPreviewView = ref<PrintPreviewView>('student');
const isPrinting = ref(false);
let afterPrintCleanup: (() => void) | null = null;
let isUnmounted = false;

// ==================== 语音朗读与音效 ====================
const speaker = createChineseSpeaker();
const speechSupported = computed(() => speaker.isSupported());
const speakingKey = ref<string | null>(null);

function playSound(kind: 'tap' | 'ok' | 'miss' | 'win'): void {
  if (!props.soundEnabled) return;
  if (kind === 'tap') playTapSound();
  else if (kind === 'ok') playMagicSound();
  else if (kind === 'miss') playSoftNudgeSound();
  else playCelebrationSound();
}

function stopSpeech(): void {
  speaker.stop();
  speakingKey.value = null;
}

function toggleSpeakText(key: string, text: string): void {
  if (!speechSupported.value) return;
  if (speakingKey.value === key) {
    stopSpeech();
    return;
  }
  playSound('tap');
  stopSpeech();
  const ok = speaker.speakParagraphs([text], {
    rate: 0.9,
    onEnd: () => {
      if (speakingKey.value === key) speakingKey.value = null;
    },
    onError: () => {
      if (speakingKey.value === key) speakingKey.value = null;
    }
  });
  speakingKey.value = ok ? key : null;
}

// ==================== 切孩子与外部 stats 变化同步隔离 ====================
function rebuildCurrentRound(resetSeed = false): void {
  stopSpeech();
  if (resetSeed) {
    roundSeed.value = 0;
  } else {
    roundSeed.value += 1;
  }
  if (activeMode.value === 'drill') {
    roundQueue.value = buildReciteDictationRound({
      scope: drillScope.value,
      wrongBlankIds: mergedWrongIds.value,
      masteredBlankIds: Array.from(mergedMasteredSet.value),
      count: DRILL_ROUND_SIZE,
      seedOffset: roundSeed.value * 3
    });
  } else {
    roundQueue.value = buildReciteDictationRound({
      reciteId: selectedReciteId.value,
      wrongBlankIds: mergedWrongIds.value,
      masteredBlankIds: Array.from(mergedMasteredSet.value),
      seedOffset: roundSeed.value
    });
  }
  roundIndex.value = 0;
  selectedOptIdx.value = null;
  roundRecords.value = [];
  currentStreak.value = 0;
  bestStreak.value = 0;
  roundPhase.value = 'playing';
  roundReported.value = false;
}

watch(
  [() => props.stats, () => props.childName],
  ([, nextChild], [, prevChild]) => {
    localMasteredIds.value = [];
    localWrongIds.value = [];
    localClearedWrongIds.value = [];
    if (prevChild !== undefined && nextChild !== prevChild) {
      stopSpeech();
      cleanupPrintMode();
      hidePinyin.value = false;
      printScope.value = 'all';
      printPreviewView.value = 'student';
      selectedReciteId.value = GRADE4_RECITE_ITEMS[0]!.id;
      rebuildCurrentRound(true);
    }
  }
);

// ==================== 统计与派生视图数据 ====================
const totalMasteredCount = computed(() => {
  let count = 0;
  for (const blank of RECITE_DICTATION_BLANKS) {
    if (mergedMasteredSet.value.has(blank.id)) count += 1;
  }
  return count;
});

const historyAccuracyLabel = computed(() => {
  const total = props.stats?.totalAnswered ?? 0;
  if (total <= 0) return '—';
  const correct = props.stats?.totalCorrect ?? 0;
  return `${Math.round((correct / total) * 100)}%`;
});

const filteredPoemPacks = computed(() => {
  if (poemTermFilter.value === 'all') return RECITE_DICTATION_POEM_PACKS;
  return RECITE_DICTATION_POEM_PACKS.filter((p) => p.item.term === poemTermFilter.value);
});

function countPoemMastered(reciteId: string): number {
  const pack = RECITE_DICTATION_POEM_PACKS.find((p) => p.item.id === reciteId);
  if (!pack) return 0;
  return pack.blanks.filter((b) => mergedMasteredSet.value.has(b.id)).length;
}

function countPoemWrong(reciteId: string): number {
  const pack = RECITE_DICTATION_POEM_PACKS.find((p) => p.item.id === reciteId);
  if (!pack) return 0;
  return pack.blanks.filter((b) => mergedWrongSet.value.has(b.id)).length;
}

const currentQuestion = computed<ReciteDictationQuestion | null>(
  () => roundQueue.value[roundIndex.value] ?? null
);

const roundAnswerMap = computed<ReadonlyMap<string, AnswerRecord>>(() => {
  const map = new Map<string, AnswerRecord>();
  for (const rec of roundRecords.value) {
    map.set(rec.question.blank.id, rec);
  }
  return map;
});

const progressPercent = computed(() => {
  const total = roundQueue.value.length;
  if (total === 0) return 0;
  const done = roundIndex.value + (selectedOptIdx.value !== null ? 1 : 0);
  return Math.min(100, Math.round((done / total) * 100));
});

const roundCorrectCount = computed(
  () => roundRecords.value.filter((r) => r.correct).length
);

const roundWrongRecords = computed(() =>
  roundRecords.value.filter((r) => !r.correct)
);

const roundAccuracy = computed(() => {
  if (roundRecords.value.length === 0) return 0;
  return Math.round((roundCorrectCount.value / roundRecords.value.length) * 100);
});

const roundStarsEarned = computed(() =>
  computeReciteDictationStars(roundCorrectCount.value, roundRecords.value.length)
);

const currentRoundWrongRetryCount = computed(
  () => roundQueue.value.filter((q) => q.isWrongRetry).length
);

/**
 * 为按篇模式渲染整首诗/小古文的每一句：
 * - 当前正在作答的挖空：未答显示拼音+虚线空格（盲默隐藏拼音），答对绿卡嵌入，答错琥珀揭晓；
 * - 本篇其他已答完的挖空：直接显示嵌入答案卡；
 * - 本篇其他尚未答到的挖空：以柔和空格占位，保证整篇零剧透。
 */
const activePoemRenderLines = computed(() => {
  const q = currentQuestion.value;
  if (!q) return [];
  const pack = RECITE_DICTATION_POEM_PACKS.find((p) => p.item.id === q.reciteItem.id);
  const poemBlanks = pack ? pack.blanks : [q.blank];
  return q.reciteItem.lines.map((line, lineIdx) => {
    const lineBlanks = poemBlanks.filter((b) => b.lineIndex === lineIdx);
    const pieces = splitLineByMultipleBlanks(line, lineBlanks);
    return {
      lineIdx,
      line,
      isActiveLine: lineIdx === q.blank.lineIndex,
      pieces
    };
  });
});

// ==================== A4 巩固纸派生数据 ====================
const printItems = computed<ReciteDictationBlank[]>(() => {
  if (printScope.value === 'wrong') {
    const wrongSet = mergedWrongSet.value;
    return RECITE_DICTATION_BLANKS.filter((b) => wrongSet.has(b.id));
  }
  if (printScope.value === 'g4u' || printScope.value === 'g4l') {
    const poemIds = new Set(
      GRADE4_RECITE_ITEMS.filter((item) => item.term === printScope.value).map((item) => item.id)
    );
    return RECITE_DICTATION_BLANKS.filter((b) => poemIds.has(b.reciteId));
  }
  return [...RECITE_DICTATION_BLANKS];
});

interface PrintPoemSection {
  item: RecitePlanItem;
  blanks: ReciteDictationBlank[];
  lines: {
    lineIdx: number;
    pieces: ReturnType<typeof splitLineByMultipleBlanks>;
  }[];
}

const printPoemSections = computed<PrintPoemSection[]>(() => {
  const blankSet = new Set(printItems.value.map((b) => b.id));
  const sections: PrintPoemSection[] = [];
  for (const pack of RECITE_DICTATION_POEM_PACKS) {
    const blanks = pack.blanks.filter((b) => blankSet.has(b.id));
    if (blanks.length === 0) continue;
    const lines = pack.item.lines.map((line, lineIdx) => ({
      lineIdx,
      pieces: splitLineByMultipleBlanks(
        line,
        blanks.filter((b) => b.lineIndex === lineIdx)
      )
    }));
    sections.push({
      item: pack.item,
      blanks,
      lines
    });
  }
  return sections;
});

const printSheetTitle = computed(() => {
  if (printScope.value === 'wrong') {
    return `四年级古诗小古文 · 历史错字专项巩固纸（${printItems.value.length} 空）`;
  }
  if (printScope.value === 'g4u') {
    return '四年级上册 8 篇必背古诗 / 小古文易错字默写巩固纸';
  }
  if (printScope.value === 'g4l') {
    return '四年级下册 8 篇必背古诗 / 宋词 / 小古文易错字默写巩固纸';
  }
  return '四年级上下册 16 篇必背古诗 / 小古文易错字默写巩固纸';
});

const printDateLabel = computed(() => new Date().toLocaleDateString('zh-CN'));

// ==================== 模式切换与答题交互 ====================
function switchMode(next: PageMode): void {
  if (activeMode.value === next) return;
  playSound('tap');
  stopSpeech();
  activeMode.value = next;
  if (next === 'poem' || next === 'drill') {
    rebuildCurrentRound(false);
  }
}

function selectPoem(reciteId: string): void {
  playSound('tap');
  selectedReciteId.value = reciteId;
  activeMode.value = 'poem';
  rebuildCurrentRound(false);
}

function selectDrillScope(next: ReciteDictationScope): void {
  playSound('tap');
  drillScope.value = next;
  activeMode.value = 'drill';
  rebuildCurrentRound(false);
}

function toggleHidePinyin(): void {
  playSound('tap');
  hidePinyin.value = !hidePinyin.value;
}

function chooseOption(optIdx: number): void {
  const q = currentQuestion.value;
  if (!q || selectedOptIdx.value !== null) return;
  stopSpeech();
  selectedOptIdx.value = optIdx;
  const correct = optIdx === q.correctIndex;
  roundRecords.value = [...roundRecords.value, { question: q, selectedIndex: optIdx, correct }];

  if (correct) {
    currentStreak.value += 1;
    if (currentStreak.value > bestStreak.value) {
      bestStreak.value = currentStreak.value;
    }
    if (!localMasteredIds.value.includes(q.blank.id)) {
      localMasteredIds.value = [...localMasteredIds.value, q.blank.id];
    }
    if (!localClearedWrongIds.value.includes(q.blank.id)) {
      localClearedWrongIds.value = [...localClearedWrongIds.value, q.blank.id];
    }
    localWrongIds.value = localWrongIds.value.filter((id) => id !== q.blank.id);
    playSound('ok');
  } else {
    currentStreak.value = 0;
    localMasteredIds.value = localMasteredIds.value.filter((id) => id !== q.blank.id);
    localClearedWrongIds.value = localClearedWrongIds.value.filter((id) => id !== q.blank.id);
    if (!localWrongIds.value.includes(q.blank.id)) {
      localWrongIds.value = [...localWrongIds.value, q.blank.id];
    }
    playSound('miss');
  }
}

function finishRound(): void {
  roundPhase.value = 'summary';
  playSound('win');
  if (roundReported.value || roundRecords.value.length === 0) return;
  roundReported.value = true;

  const masteredBlankIds = Array.from(
    new Set(roundRecords.value.filter((r) => r.correct).map((r) => r.question.blank.id))
  );
  const wrongBlankIds = Array.from(
    new Set(roundRecords.value.filter((r) => !r.correct).map((r) => r.question.blank.id))
  );
  const correctCount = roundCorrectCount.value;
  const totalCount = roundRecords.value.length;
  const starsEarned = computeReciteDictationStars(correctCount, totalCount);

  emit('complete', {
    masteredBlankIds,
    wrongBlankIds,
    correctCount,
    totalCount,
    starsEarned
  });
}

function goNextQuestion(): void {
  stopSpeech();
  if (roundIndex.value + 1 >= roundQueue.value.length) {
    finishRound();
    return;
  }
  playSound('tap');
  roundIndex.value += 1;
  selectedOptIdx.value = null;
}

function goNextPoem(): void {
  playSound('tap');
  const idx = GRADE4_RECITE_ITEMS.findIndex((item) => item.id === selectedReciteId.value);
  const nextItem = GRADE4_RECITE_ITEMS[(idx + 1) % GRADE4_RECITE_ITEMS.length]!;
  selectedReciteId.value = nextItem.id;
  activeMode.value = 'poem';
  rebuildCurrentRound(false);
}

function goToWrongDrill(): void {
  playSound('tap');
  drillScope.value = 'wrong';
  activeMode.value = 'drill';
  rebuildCurrentRound(false);
}

function goToPrintWrongSheet(): void {
  playSound('tap');
  stopSpeech();
  if (mergedWrongIds.value.length > 0) {
    printScope.value = 'wrong';
  }
  printPreviewView.value = 'student';
  activeMode.value = 'print';
}

function charArray(text: string): string[] {
  return Array.from(text);
}

function blankPlaceholder(target: string): string {
  return Array.from(target)
    .map(() => '＿')
    .join('');
}

// ==================== A4 独立安全打印（专用类名 is-v18-recite-dictation-printing） ====================
function cleanupPrintMode(): void {
  if (afterPrintCleanup) {
    afterPrintCleanup();
    afterPrintCleanup = null;
  }
  if (typeof document !== 'undefined') {
    document.body.classList.remove('is-v18-recite-dictation-printing');
  }
  isPrinting.value = false;
}

async function triggerPrintSheet(): Promise<void> {
  if (typeof window === 'undefined' || typeof window.print !== 'function') return;
  if (printItems.value.length === 0) return;
  playSound('tap');
  stopSpeech();
  cleanupPrintMode();
  isPrinting.value = true;
  await nextTick();
  if (isUnmounted) {
    cleanupPrintMode();
    return;
  }
  if (typeof document !== 'undefined') {
    document.body.classList.add('is-v18-recite-dictation-printing');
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

function handleBack(): void {
  playSound('tap');
  stopSpeech();
  cleanupPrintMode();
  emit('back');
}

onBeforeUnmount(() => {
  isUnmounted = true;
  stopSpeech();
  speaker.dispose();
  cleanupPrintMode();
});
</script>

<template>
  <section class="v18-page" aria-label="四年级16篇古诗小古文关键字挖空默写验收台">
    <!-- 顶部全屏导航栏 -->
    <header class="v18-header">
      <div class="v18-header-left">
        <button
          type="button"
          class="v18-btn v18-btn--ghost"
          @click="handleBack"
        >
          ← 返回语文
        </button>
        <div class="v18-header-copy">
          <h1>🖋️ 16 篇古诗 / 小古文关键字挖空默写验收台</h1>
          <p>
            <template v-if="childName">{{ childName }} 的古诗文零错字通关室 · </template>
            四上 8 篇 + 四下 8 篇 = {{ RECITE_DICTATION_BLANKS.length }} 个期末高频易错关键字（0 系统键盘 + A4 巩固纸）
          </p>
        </div>
      </div>
      <div class="v18-header-actions">
        <button
          v-if="activeMode !== 'print'"
          type="button"
          class="v18-btn"
          :class="hidePinyin ? 'v18-btn--amber' : 'v18-btn--soft'"
          :aria-pressed="hidePinyin"
          @click="toggleHidePinyin"
        >
          {{ hidePinyin ? '🙈 硬核盲默中（已隐藏拼音）' : '🔤 显示拼音提示' }}
        </button>
        <button
          v-if="activeMode === 'print'"
          type="button"
          class="v18-btn v18-btn--primary"
          :disabled="isPrinting || printItems.length === 0"
          @click="triggerPrintSheet"
        >
          🖨️ 打印 A4 巩固纸（{{ printItems.length }} 空）
        </button>
      </div>
    </header>

    <div class="v18-body">
      <!-- 顶部战绩速览条 -->
      <div class="v18-stats-strip">
        <div class="v18-stat-tile">
          <small>已掌握易错字</small>
          <strong>{{ totalMasteredCount }} / {{ RECITE_DICTATION_BLANKS.length }} 空</strong>
        </div>
        <div class="v18-stat-tile">
          <small>待回炉错字本</small>
          <strong>{{ mergedWrongIds.length }} 空</strong>
        </div>
        <div class="v18-stat-tile">
          <small>历史默写正确率</small>
          <strong>{{ historyAccuracyLabel }}</strong>
        </div>
        <div class="v18-stat-tile">
          <small>已完成验收轮次</small>
          <strong>{{ props.stats?.roundsCompleted ?? 0 }} 轮</strong>
        </div>
      </div>

      <!-- 三大模式自由切换 -->
      <div class="v18-tab-bar" role="tablist" aria-label="切换古诗小古文默写模式">
        <button
          type="button"
          role="tab"
          class="v18-tab"
          :class="{ 'is-active': activeMode === 'poem' }"
          :aria-selected="activeMode === 'poem'"
          @click="switchMode('poem')"
        >
          🖋️ 按篇逐句默写验收
        </button>
        <button
          type="button"
          role="tab"
          class="v18-tab"
          :class="{ 'is-active': activeMode === 'drill' }"
          :aria-selected="activeMode === 'drill'"
          @click="switchMode('drill')"
        >
          🔥 错字回炉 / 综合抽测（8 题）
        </button>
        <button
          type="button"
          role="tab"
          class="v18-tab"
          :class="{ 'is-active': activeMode === 'print' }"
          :aria-selected="activeMode === 'print'"
          @click="switchMode('print')"
        >
          🖨️ A4 古诗小古文易错字默写巩固纸
        </button>
      </div>

      <!-- ==================== 模式 1 & 2：按篇逐句验收 / 错字回炉综合抽测 ==================== -->
      <template v-if="activeMode === 'poem' || activeMode === 'drill'">
        <!-- 模式 1 专属：16 篇诗文选篇目录 -->
        <section v-if="activeMode === 'poem'" class="v18-panel" aria-label="选择要验收的古诗或小古文">
          <div class="v18-toolbar-row">
            <div class="v18-badge-row" role="group" aria-label="按学期筛选篇目">
              <button
                type="button"
                class="v18-pill"
                :class="{ 'is-active': poemTermFilter === 'all' }"
                @click="playSound('tap'); poemTermFilter = 'all'"
              >
                全部 16 篇
              </button>
              <button
                type="button"
                class="v18-pill"
                :class="{ 'is-active': poemTermFilter === 'g4u' }"
                @click="playSound('tap'); poemTermFilter = 'g4u'"
              >
                四上 8 篇
              </button>
              <button
                type="button"
                class="v18-pill"
                :class="{ 'is-active': poemTermFilter === 'g4l' }"
                @click="playSound('tap'); poemTermFilter = 'g4l'"
              >
                四下 8 篇
              </button>
            </div>
            <span class="v18-badge v18-badge--sky">
              点击任意一篇立即开始 6 个核心易错字逐句验收
            </span>
          </div>

          <div class="v18-poem-grid">
            <button
              v-for="pack in filteredPoemPacks"
              :key="pack.item.id"
              type="button"
              class="v18-poem-card"
              :class="{
                'is-selected': selectedReciteId === pack.item.id,
                'is-all-mastered': countPoemMastered(pack.item.id) === pack.blanks.length
              }"
              @click="selectPoem(pack.item.id)"
            >
              <div class="v18-badge-row">
                <span class="v18-badge v18-badge--violet">
                  {{ pack.item.termLabel }} · {{ pack.item.genre }}
                </span>
                <span class="v18-badge v18-badge--sky">
                  {{ pack.item.unitLabel }}
                </span>
              </div>
              <h3 class="v18-poem-card-title">《{{ pack.item.title }}》</h3>
              <p class="v18-poem-card-author">{{ pack.item.author }}</p>
              <div class="v18-poem-card-foot">
                <span
                  class="v18-badge"
                  :class="
                    countPoemMastered(pack.item.id) === pack.blanks.length
                      ? 'v18-badge--mint'
                      : 'v18-badge--amber'
                  "
                >
                  已掌握 {{ countPoemMastered(pack.item.id) }} / {{ pack.blanks.length }} 字
                </span>
                <span
                  v-if="countPoemWrong(pack.item.id) > 0"
                  class="v18-badge v18-badge--rose"
                >
                  错字 {{ countPoemWrong(pack.item.id) }}
                </span>
              </div>
            </button>
          </div>
        </section>

        <!-- 模式 2 专属：错字回炉 / 综合抽测范围切换条 -->
        <div v-else class="v18-filter-bar">
          <div class="v18-badge-row" role="group" aria-label="选择综合抽测或错字回炉范围">
            <button
              type="button"
              class="v18-pill"
              :class="{ 'is-active': drillScope === 'wrong' }"
              @click="selectDrillScope('wrong')"
            >
              🔥 专攻错字回炉（错字本 {{ mergedWrongIds.length }} 空）
            </button>
            <button
              type="button"
              class="v18-pill"
              :class="{ 'is-active': drillScope === 'all' }"
              @click="selectDrillScope('all')"
            >
              📚 全部 16 篇混考（8 题）
            </button>
            <button
              type="button"
              class="v18-pill"
              :class="{ 'is-active': drillScope === 'g4u' }"
              @click="selectDrillScope('g4u')"
            >
              📘 四上 8 篇抽考
            </button>
            <button
              type="button"
              class="v18-pill"
              :class="{ 'is-active': drillScope === 'g4l' }"
              @click="selectDrillScope('g4l')"
            >
              📗 四下 8 篇抽考
            </button>
          </div>
          <button
            type="button"
            class="v18-btn v18-btn--soft"
            @click="playSound('tap'); rebuildCurrentRound(false)"
          >
            🔄 换一组 8 题
          </button>
        </div>

        <!-- 答题舞台 -->
        <template v-if="roundPhase === 'playing' && currentQuestion">
          <div class="v18-toolbar-row">
            <div class="v18-badge-row">
              <span class="v18-badge v18-badge--amber">
                第 {{ roundIndex + 1 }} / {{ roundQueue.length }} 题
              </span>
              <span class="v18-badge v18-badge--violet">
                {{ currentQuestion.reciteItem.termLabel }} · 《{{ currentQuestion.reciteItem.title }}》
              </span>
              <span v-if="currentQuestion.isWrongRetry" class="v18-badge v18-badge--rose">
                🔥 错字回炉题
              </span>
              <span
                v-if="activeMode === 'drill' && currentRoundWrongRetryCount > 0"
                class="v18-badge v18-badge--sky"
              >
                本轮含 {{ currentRoundWrongRetryCount }} 道历史错字
              </span>
            </div>
            <div class="v18-badge-row">
              <span v-if="currentStreak > 0" class="v18-badge v18-badge--mint">
                🔥 连对 ×{{ currentStreak }}
              </span>
              <span class="v18-badge v18-badge--sky">
                本轮已对 {{ roundCorrectCount }} 题
              </span>
            </div>
          </div>

          <div class="v18-progress-track" aria-hidden="true">
            <div
              class="v18-progress-fill"
              :style="{ width: `${progressPercent}%` }"
            />
          </div>

          <article class="v18-panel">
            <!-- 诗文逐句展板 -->
            <div class="v18-stage-card">
              <div class="v18-poem-meta">
                <h2>《{{ currentQuestion.reciteItem.title }}》</h2>
                <p>
                  {{ currentQuestion.reciteItem.author }} · {{ currentQuestion.reciteItem.unitLabel }}
                </p>
              </div>

              <!-- 模式 1（按篇）：呈现整首诗文，当前句高亮，其余未答题零剧透占位 -->
              <div v-if="activeMode === 'poem'" class="v18-lines-board">
                <div
                  v-for="row in activePoemRenderLines"
                  :key="`${currentQuestion.reciteItem.id}-line-${row.lineIdx}`"
                  class="v18-poem-line"
                  :class="row.isActiveLine ? 'is-active' : 'is-dim'"
                >
                  <template
                    v-for="(piece, pIdx) in row.pieces"
                    :key="`${row.lineIdx}-p-${pIdx}`"
                  >
                    <span v-if="piece.kind === 'text'">{{ piece.text }}</span>
                    <span
                      v-else-if="piece.blank && piece.blank.id === currentQuestion.blank.id"
                      class="v18-blank-slot"
                    >
                      <span
                        class="v18-blank-pinyin"
                        :class="{ 'is-hidden': hidePinyin && selectedOptIdx === null }"
                      >
                        {{
                          hidePinyin && selectedOptIdx === null
                            ? '盲默'
                            : currentQuestion.blank.pinyin
                        }}
                      </span>
                      <span
                        class="v18-blank-box"
                        :class="{
                          'is-correct':
                            selectedOptIdx !== null &&
                            selectedOptIdx === currentQuestion.correctIndex,
                          'is-reveal-miss':
                            selectedOptIdx !== null &&
                            selectedOptIdx !== currentQuestion.correctIndex
                        }"
                      >
                        {{
                          selectedOptIdx !== null
                            ? currentQuestion.blank.target
                            : blankPlaceholder(currentQuestion.blank.target)
                        }}
                      </span>
                    </span>
                    <span
                      v-else-if="piece.blank && roundAnswerMap.has(piece.blank.id)"
                      class="v18-blank-slot"
                    >
                      <span
                        class="v18-blank-box"
                        :class="
                          roundAnswerMap.get(piece.blank.id)?.correct
                            ? 'is-correct'
                            : 'is-reveal-miss'
                        "
                      >
                        {{ piece.blank.target }}
                      </span>
                    </span>
                    <span v-else-if="piece.blank" class="v18-blank-slot">
                      <span class="v18-blank-box">
                        {{ blankPlaceholder(piece.blank.target) }}
                      </span>
                    </span>
                  </template>
                </div>
              </div>

              <!-- 模式 2（抽测/回炉）：单句大字居中展示 -->
              <div v-else class="v18-lines-board">
                <div class="v18-poem-line is-active">
                  <span>{{ currentQuestion.segment.before }}</span>
                  <span class="v18-blank-slot">
                    <span
                      class="v18-blank-pinyin"
                      :class="{ 'is-hidden': hidePinyin && selectedOptIdx === null }"
                    >
                      {{
                        hidePinyin && selectedOptIdx === null
                          ? '盲默'
                          : currentQuestion.blank.pinyin
                      }}
                    </span>
                    <span
                      class="v18-blank-box"
                      :class="{
                        'is-correct':
                          selectedOptIdx !== null &&
                          selectedOptIdx === currentQuestion.correctIndex,
                        'is-reveal-miss':
                          selectedOptIdx !== null &&
                          selectedOptIdx !== currentQuestion.correctIndex
                      }"
                    >
                      {{
                        selectedOptIdx !== null
                          ? currentQuestion.blank.target
                          : blankPlaceholder(currentQuestion.blank.target)
                      }}
                    </span>
                  </span>
                  <span>{{ currentQuestion.segment.after }}</span>
                </div>
              </div>

              <!-- 朗读控制区：答后可点击喇叭朗读整句（答前不朗读目标字以防剧透） -->
              <div class="v18-toolbar-row" style="justify-content: center;">
                <button
                  type="button"
                  class="v18-btn"
                  :class="hidePinyin ? 'v18-btn--amber' : 'v18-btn--ghost'"
                  :aria-pressed="hidePinyin"
                  @click="toggleHidePinyin"
                >
                  {{ hidePinyin ? '🙈 盲默中 · 点此显示拼音' : '🙈 隐藏拼音硬核盲默' }}
                </button>
                <button
                  v-if="speechSupported && selectedOptIdx !== null"
                  type="button"
                  class="v18-btn v18-btn--mint"
                  @click="
                    toggleSpeakText(
                      `line-${currentQuestion.blank.id}`,
                      `${currentQuestion.lineText}。${currentQuestion.blank.tip}`
                    )
                  "
                >
                  {{
                    speakingKey === `line-${currentQuestion.blank.id}`
                      ? '⏹ 停止朗读'
                      : '🔊 朗读整句与解析'
                  }}
                </button>
              </div>
            </div>

            <!-- 4 选 1 精准字卡点选（0 系统键盘） -->
            <div class="v18-opt-grid" role="group" aria-label="选择正确字卡填入诗句">
              <button
                v-for="(optText, idx) in currentQuestion.options"
                :key="`${currentQuestion.blank.id}-opt-${idx}`"
                type="button"
                class="v18-opt-btn"
                :disabled="selectedOptIdx !== null"
                :class="{
                  'is-correct': selectedOptIdx !== null && idx === currentQuestion.correctIndex,
                  'is-wrong': selectedOptIdx === idx && idx !== currentQuestion.correctIndex
                }"
                @click="chooseOption(idx)"
              >
                <span class="v18-opt-letter">{{ OPTION_LETTERS[idx] }}</span>
                <span class="v18-opt-word">{{ optText }}</span>
              </button>
            </div>

            <!-- 答后即时反馈与易错字形解析 -->
            <div
              v-if="selectedOptIdx !== null"
              class="v18-feedback-box"
              :class="selectedOptIdx === currentQuestion.correctIndex ? 'is-ok' : 'is-miss'"
              aria-live="polite"
            >
              <strong>
                {{
                  selectedOptIdx === currentQuestion.correctIndex
                    ? `🌟 精准入句！「${currentQuestion.blank.target}（${currentQuestion.blank.pinyin}）」一笔不差！`
                    : `💡 差点写错！课本正确字形是「${currentQuestion.blank.target}（${currentQuestion.blank.pinyin}）」，已自动加入错字巩固本：`
                }}
              </strong>
              <p>🛡️ 易错字形解析：{{ currentQuestion.blank.tip }}</p>
            </div>

            <div
              v-if="selectedOptIdx !== null"
              class="v18-toolbar-row"
              style="justify-content: flex-end;"
            >
              <button
                type="button"
                class="v18-btn v18-btn--primary"
                @click="goNextQuestion"
              >
                {{
                  roundIndex + 1 >= roundQueue.length ? '完成验收并结算战绩 🏅' : '下一空 →'
                }}
              </button>
            </div>
          </article>
        </template>

        <!-- 本轮验收结算卡 -->
        <template v-else-if="roundPhase === 'summary'">
          <div class="v18-summary-card">
            <div class="v18-toolbar-row">
              <div>
                <h2 style="margin: 0; font-size: 1.18rem; font-weight: 900;">
                  {{
                    roundWrongRecords.length === 0
                      ? '🏆 全部默对！古诗文关键字零失误通关！'
                      : '🌱 本轮验收完成！把错字回炉再刷一遍就能稳拿满分！'
                  }}
                </h2>
                <p style="margin: 4px 0 0; font-size: 0.86rem; font-weight: 600;">
                  本轮共 {{ roundRecords.length }} 空 · 正确率 {{ roundAccuracy }}% · 最高连对 {{ bestStreak }} 空 · 获得 {{ roundStarsEarned }} 颗星
                </p>
              </div>
              <div class="v18-badge-row">
                <button
                  v-if="mergedWrongIds.length > 0"
                  type="button"
                  class="v18-btn v18-btn--primary"
                  @click="goToWrongDrill"
                >
                  🔥 立即专攻错字回炉
                </button>
                <button
                  v-if="mergedWrongIds.length > 0"
                  type="button"
                  class="v18-btn v18-btn--amber"
                  @click="goToPrintWrongSheet"
                >
                  🖨️ 打印错字巩固纸
                </button>
                <button
                  v-if="activeMode === 'poem'"
                  type="button"
                  class="v18-btn v18-btn--mint"
                  @click="goNextPoem"
                >
                  📚 验收下一篇 →
                </button>
                <button
                  type="button"
                  class="v18-btn v18-btn--soft"
                  @click="playSound('tap'); rebuildCurrentRound(false)"
                >
                  🔄 再测一轮
                </button>
              </div>
            </div>

            <div class="v18-summary-metrics">
              <div class="v18-stat-tile">
                <small>本轮答对</small>
                <strong>{{ roundCorrectCount }} / {{ roundRecords.length }} 空</strong>
              </div>
              <div class="v18-stat-tile">
                <small>本轮错字</small>
                <strong>{{ roundWrongRecords.length }} 空</strong>
              </div>
              <div class="v18-stat-tile">
                <small>本轮获星</small>
                <strong>⭐ +{{ roundStarsEarned }} 颗</strong>
              </div>
            </div>
          </div>

          <div v-if="roundWrongRecords.length > 0" class="v18-panel">
            <h3 style="margin: 0; font-size: 1rem; font-weight: 900;">
              📌 本轮错字复盘清单（{{ roundWrongRecords.length }} 空）
            </h3>
            <div class="v18-review-list">
              <article
                v-for="rec in roundWrongRecords"
                :key="rec.question.blank.id"
                class="v18-review-item"
              >
                <div class="v18-toolbar-row">
                  <strong>
                    《{{ rec.question.reciteItem.title }}》 · {{ rec.question.blank.target }}（{{ rec.question.blank.pinyin }}）
                  </strong>
                  <span class="v18-badge v18-badge--rose">
                    误选：{{ rec.question.options[rec.selectedIndex] }}
                  </span>
                </div>
                <span>📖 原句：{{ rec.question.lineText }}</span>
                <span>🛡️ 解析：{{ rec.question.blank.tip }}</span>
              </article>
            </div>
          </div>

          <div v-else class="v18-feedback-box is-ok">
            <strong>🎉 本轮零失误！可以开启「🙈 隐藏拼音硬核盲默」挑战更高难度，或前往 A4 巩固纸动笔写一遍！</strong>
          </div>
        </template>
      </template>

      <!-- ==================== 模式 3：A4 古诗小古文易错字默写巩固纸 ==================== -->
      <template v-else>
        <div class="v18-panel">
          <div class="v18-toolbar-row">
            <div>
              <h2 style="margin: 0; font-size: 1.08rem; font-weight: 900;">
                🖨️ 家长一键生成 A4 古诗 / 小古文易错字默写巩固纸
              </h2>
              <p style="margin: 4px 0 0; font-size: 0.84rem; font-weight: 600;">
                按篇挖空全部期末易错字，上方拼音提示 + 田字格书写框，并支持自动独立分页的家长红字批改答案页。
              </p>
            </div>
            <button
              type="button"
              class="v18-btn v18-btn--primary"
              :disabled="isPrinting || printItems.length === 0"
              @click="triggerPrintSheet"
            >
              🖨️ 立即打印 A4（{{ printItems.length }} 空）
            </button>
          </div>

          <!-- 打印范围切换 -->
          <div class="v18-badge-row" role="group" aria-label="选择 A4 巩固纸打印范围">
            <button
              type="button"
              class="v18-pill"
              :class="{ 'is-active': printScope === 'all' }"
              @click="playSound('tap'); printScope = 'all'"
            >
              全部 16 篇（96 空）
            </button>
            <button
              type="button"
              class="v18-pill"
              :class="{ 'is-active': printScope === 'g4u' }"
              @click="playSound('tap'); printScope = 'g4u'"
            >
              四上 8 篇（48 空）
            </button>
            <button
              type="button"
              class="v18-pill"
              :class="{ 'is-active': printScope === 'g4l' }"
              @click="playSound('tap'); printScope = 'g4l'"
            >
              四下 8 篇（48 空）
            </button>
            <button
              type="button"
              class="v18-pill"
              :class="{ 'is-active': printScope === 'wrong' }"
              :disabled="mergedWrongIds.length === 0"
              @click="playSound('tap'); printScope = 'wrong'"
            >
              🎯 仅打历史错字（{{ mergedWrongIds.length }} 空）
            </button>
          </div>

          <!-- 打印选项与预览切换 -->
          <div class="v18-toolbar-row">
            <div class="v18-badge-row" role="group" aria-label="设置打印纸样式">
              <button
                type="button"
                class="v18-btn"
                :class="printWithPinyin ? 'v18-btn--mint' : 'v18-btn--ghost'"
                :aria-pressed="printWithPinyin"
                @click="playSound('tap'); printWithPinyin = !printWithPinyin"
              >
                {{ printWithPinyin ? '🔤 附带拼音提示' : '🙈 纯盲默无拼音' }}
              </button>
              <button
                type="button"
                class="v18-btn"
                :class="includeAnswerPage ? 'v18-btn--amber' : 'v18-btn--ghost'"
                :aria-pressed="includeAnswerPage"
                @click="playSound('tap'); includeAnswerPage = !includeAnswerPage"
              >
                {{ includeAnswerPage ? '✅ 附家长独立分页答案页' : '⬜ 不附答案页' }}
              </button>
            </div>

            <div class="v18-badge-row" role="group" aria-label="切换屏幕预览页">
              <button
                type="button"
                class="v18-btn"
                :class="printPreviewView === 'student' ? 'v18-btn--soft' : 'v18-btn--ghost'"
                @click="playSound('tap'); printPreviewView = 'student'"
              >
                📄 预览孩子默写卷
              </button>
              <button
                type="button"
                class="v18-btn"
                :class="printPreviewView === 'answer' ? 'v18-btn--amber' : 'v18-btn--ghost'"
                @click="playSound('tap'); printPreviewView = 'answer'"
              >
                🔴 预览家长答案页
              </button>
            </div>
          </div>
        </div>

        <!-- 屏幕端 A4 模拟预览 -->
        <article class="v18-a4-preview" aria-label="A4 古诗小古文易错字默写巩固纸预览">
          <header class="v18-a4-head">
            <div>
              <span class="v18-badge v18-badge--sky">
                {{
                  printPreviewView === 'student'
                    ? '古诗文易错字默写卷（学生书写预览）'
                    : '家长红字批改对照预览（打印自动独立分页）'
                }}
              </span>
              <h2>{{ printSheetTitle }}</h2>
            </div>
            <div class="v18-badge-row">
              <span>姓名：{{ childName || '________' }}</span>
              <span>日期：{{ printDateLabel }}</span>
              <span>共 {{ printPoemSections.length }} 篇 / {{ printItems.length }} 空</span>
            </div>
          </header>

          <div v-if="printItems.length === 0" class="v18-empty-state">
            暂无可打印的历史错字记录！先去「按篇逐句验收」或「综合抽测」做一轮，或切换上方范围勾选全部/四上/四下篇目。
          </div>

          <div v-else class="v18-a4-poem-list">
            <section
              v-for="(sec, sIdx) in printPoemSections"
              :key="`pv-sec-${sec.item.id}`"
              class="v18-a4-poem-block"
            >
              <h3 class="v18-a4-poem-title">
                {{ sIdx + 1 }}. 《{{ sec.item.title }}》 {{ sec.item.author }}（{{ sec.item.termLabel }} · {{ sec.blanks.length }} 空）
              </h3>
              <div
                v-for="row in sec.lines"
                :key="`pv-${sec.item.id}-l-${row.lineIdx}`"
                class="v18-a4-line"
              >
                <template
                  v-for="(piece, pIdx) in row.pieces"
                  :key="`pv-${sec.item.id}-${row.lineIdx}-${pIdx}`"
                >
                  <span v-if="piece.kind === 'text'">{{ piece.text }}</span>
                  <span v-else-if="piece.blank" class="v18-a4-blank">
                    <span v-if="printWithPinyin" class="v18-a4-blank-py">
                      {{ piece.blank.pinyin }}
                    </span>
                    <span class="v18-a4-blank-cells">
                      <span
                        v-for="(ch, cIdx) in charArray(piece.blank.target)"
                        :key="`pv-cell-${piece.blank.id}-${cIdx}`"
                        class="v18-a4-cell"
                      >
                        <span
                          v-if="printPreviewView === 'answer'"
                          class="v18-a4-cell-char"
                        >
                          {{ ch }}
                        </span>
                      </span>
                    </span>
                  </span>
                </template>
              </div>
              <ol v-if="printPreviewView === 'answer'" class="v18-a4-answer-notes">
                <li v-for="b in sec.blanks" :key="`pv-tip-${b.id}`">
                  <strong>{{ b.target }}（{{ b.pinyin }}）</strong>：{{ b.tip }}
                </li>
              </ol>
            </section>
          </div>
        </article>
      </template>
    </div>

    <!-- A4 独立安全打印区：Teleport 至 body，使用专用类名 is-v18-recite-dictation-printing -->
    <Teleport to="body">
      <article
        v-if="isPrinting"
        class="v18-recite-print-sheet"
        aria-label="羊驼学习机四年级古诗小古文易错字 A4 默写巩固纸"
      >
        <!-- 第 1 部分：孩子纸面挖空默写卷 -->
        <section class="v18-print-page v18-print-page--student">
          <header class="v18-print-head">
            <div>
              <p class="v18-print-kicker">羊驼学习机 · 四年级古诗文默写零错字专项</p>
              <h1 class="v18-print-title">{{ printSheetTitle }}</h1>
            </div>
            <div class="v18-print-meta">
              <span>姓名：{{ childName || '________' }}</span>
              <span>日期：{{ printDateLabel }}</span>
              <span>得分：____ / {{ printItems.length }}</span>
            </div>
          </header>

          <p class="v18-print-instruction">
            {{
              printWithPinyin
                ? '一、看诗句语境与拼音提示，在田字格中规范默写易错关键字词。'
                : '一、硬核盲默挑战：根据古诗文上下文，在田字格中准确写出缺失的关键字词。'
            }}
          </p>

          <div class="v18-print-poem-grid">
            <section
              v-for="(sec, sIdx) in printPoemSections"
              :key="`pr-sec-${sec.item.id}`"
              class="v18-print-poem-card"
            >
              <h2 class="v18-print-poem-title">
                {{ sIdx + 1 }}. 《{{ sec.item.title }}》 {{ sec.item.author }}（{{ sec.item.termLabel }} · {{ sec.item.unitLabel }}）
              </h2>
              <div
                v-for="row in sec.lines"
                :key="`pr-${sec.item.id}-l-${row.lineIdx}`"
                class="v18-print-line"
              >
                <template
                  v-for="(piece, pIdx) in row.pieces"
                  :key="`pr-${sec.item.id}-${row.lineIdx}-${pIdx}`"
                >
                  <span v-if="piece.kind === 'text'">{{ piece.text }}</span>
                  <span v-else-if="piece.blank" class="v18-print-blank">
                    <span v-if="printWithPinyin" class="v18-print-blank-py">
                      {{ piece.blank.pinyin }}
                    </span>
                    <span class="v18-print-blank-cells">
                      <span
                        v-for="(_, cIdx) in charArray(piece.blank.target)"
                        :key="`pr-cell-${piece.blank.id}-${cIdx}`"
                        class="v18-print-cell"
                        aria-hidden="true"
                      />
                    </span>
                  </span>
                </template>
              </div>
            </section>
          </div>

          <footer class="v18-print-foot">
            <span>共 {{ printPoemSections.length }} 篇 · {{ printItems.length }} 空</span>
            <span>书写工整：☆ ☆ ☆ ☆ ☆</span>
            <span>家长签名：______________</span>
          </footer>
        </section>

        <!-- 第 2 部分：独立分页家长批改答案页 -->
        <section
          v-if="includeAnswerPage"
          class="v18-print-page v18-print-page--answer"
        >
          <header class="v18-print-head">
            <div>
              <p class="v18-print-kicker">羊驼学习机 · 家长红字对照批改页（独立分页）</p>
              <h1 class="v18-print-title">{{ printSheetTitle }}（参考答案）</h1>
            </div>
            <div class="v18-print-meta">
              <span>共 {{ printItems.length }} 空</span>
              <span>打印日期：{{ printDateLabel }}</span>
            </div>
          </header>

          <p class="v18-print-instruction">
            批改说明：核对字形后，请用红笔圈出写错的易错字，结合下方字形口诀在空白处订正两遍。
          </p>

          <ol class="v18-print-answer-list">
            <li
              v-for="(blank, idx) in printItems"
              :key="`pr-ans-${blank.id}`"
              class="v18-print-answer-item"
            >
              <div class="v18-print-answer-top">
                <span>
                  <strong>{{ idx + 1 }}.</strong>
                  《{{ GRADE4_RECITE_ITEMS.find((i) => i.id === blank.reciteId)?.title }}》 · {{ blank.pinyin }}
                </span>
                <span class="v18-print-red-word">{{ blank.target }}</span>
              </div>
              <p class="v18-print-tip">{{ blank.tip }}</p>
            </li>
          </ol>

          <footer class="v18-print-foot">
            <span>羊驼语文 · 四年级 16 篇古诗小古文易错字巩固纸</span>
            <span>核对日期：{{ printDateLabel }}</span>
          </footer>
        </section>
      </article>
    </Teleport>
  </section>
</template>
