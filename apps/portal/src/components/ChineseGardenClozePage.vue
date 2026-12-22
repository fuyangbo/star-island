<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue';
import {
  buildGardenPrintPack,
  computeGardenClozeMastery,
  GARDEN_CLOZE_BANK,
  pickGardenClozeRound,
  splitGardenHighlight,
  type GardenClozeItem,
  type GardenKindFilter,
  type GardenTerm,
  type GardenTermFilter
} from '../data/chineseGardenCloze';
import type { PortalGardenClozeStats } from '../types/game';
import { createChineseSpeaker } from '../utils/chineseSpeech';
import {
  playCelebrationSound,
  playMagicSound,
  playSoftNudgeSound,
  playTapSound
} from '../utils/soundEngine';
import '../styles/chinese-v15.css';

const props = defineProps<{
  childName?: string;
  soundEnabled?: boolean;
  stats?: PortalGardenClozeStats;
}>();

const emit = defineEmits<{
  exit: [];
  completeSession: [payload: { correct: number; total: number; masteredIds: string[] }];
}>();

type WorkshopTab = 'quiz' | 'cheatsheet' | 'print';
type QuizPhase = 'quiz' | 'summary';
type PrintPreviewView = 'student' | 'answer';

interface QuizAnswerRecord {
  item: GardenClozeItem;
  selectedIdx: number;
  correct: boolean;
}

const ROUND_SIZE = 8;
const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;
const UNIT_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

const activeTab = ref<WorkshopTab>('quiz');

// ==================== 模式 1：情景闯关 ====================
const termFilter = ref<GardenTermFilter>('all');
const kindFilter = ref<GardenKindFilter>('all');
const quizPhase = ref<QuizPhase>('quiz');

const localMasteredIds = ref<string[]>([]);

const mergedMasteredIds = computed(() => {
  const combined = new Set<string>([
    ...(props.stats?.masteredIds ?? []),
    ...localMasteredIds.value
  ]);
  return Array.from(combined);
});

const mergedMasteredSet = computed(() => new Set<string>(mergedMasteredIds.value));

const quizQueue = ref<GardenClozeItem[]>(
  pickGardenClozeRound({ term: 'all', kind: 'all', excludeIds: props.stats?.masteredIds }, ROUND_SIZE)
);
const quizIndex = ref(0);
const selectedIdx = ref<number | null>(null);
const quizRecords = ref<QuizAnswerRecord[]>([]);
const currentStreak = ref(0);
const bestStreak = ref(0);

// ==================== 模式 2：16 单元速查卡与遮字自测 ====================
const cheatTermFilter = ref<GardenTermFilter>('all');
const maskMode = ref(false);
const expandedUnits = ref<Set<string>>(new Set(['4u-1', '4d-1']));
const revealedCardIds = ref<Set<string>>(new Set());

// ==================== 模式 3：A4 单元默写纸打印 ====================
const printTerm = ref<GardenTermFilter>('4u');
const printUnitNumber = ref<number | undefined>(undefined);
const printPreviewView = ref<PrintPreviewView>('student');
const isPrinting = ref(false);
let afterPrintCleanup: (() => void) | null = null;
let isUnmounted = false;

// ==================== 语音朗读（复用 createChineseSpeaker） ====================
const speaker = createChineseSpeaker();
const speechSupported = computed(() => speaker.isSupported());
const speakingKey = ref<string | null>(null);

function playSound(kind: 'tap' | 'ok' | 'miss' | 'win'): void {
  if (props.soundEnabled === false) return;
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
    rate: 0.92,
    onEnd: () => {
      if (speakingKey.value === key) speakingKey.value = null;
    },
    onError: () => {
      if (speakingKey.value === key) speakingKey.value = null;
    }
  });
  speakingKey.value = ok ? key : null;
}

// ==================== 计算属性 ====================
const masterySummary = computed(() => computeGardenClozeMastery(mergedMasteredIds.value));

const historyAccuracy = computed(() => {
  const total = props.stats?.totalAnswered ?? 0;
  if (total <= 0) return '—';
  const correct = props.stats?.totalCorrect ?? 0;
  return `${Math.round((correct / total) * 100)}%`;
});

const currentItem = computed<GardenClozeItem | null>(
  () => quizQueue.value[quizIndex.value] ?? null
);

const currentHighlightParts = computed(() =>
  currentItem.value ? splitGardenHighlight(currentItem.value) : null
);

const progressPercent = computed(() => {
  const total = quizQueue.value.length;
  if (total === 0) return 0;
  const done = quizIndex.value + (selectedIdx.value !== null ? 1 : 0);
  return Math.min(100, Math.round((done / total) * 100));
});

const roundCorrectCount = computed(
  () => quizRecords.value.filter((record) => record.correct).length
);

const roundAnsweredCount = computed(() => quizRecords.value.length);

const roundAccuracy = computed(() => {
  if (roundAnsweredCount.value === 0) return 0;
  return Math.round((roundCorrectCount.value / roundAnsweredCount.value) * 100);
});

const wrongRecords = computed(() => quizRecords.value.filter((record) => !record.correct));

const unitGroups = computed(() => {
  const groups: Array<{
    key: string;
    term: GardenTerm;
    unitNumber: number;
    unitLabel: string;
    masteredCount: number;
    items: Array<{
      item: GardenClozeItem;
      parts: ReturnType<typeof splitGardenHighlight>;
      mastered: boolean;
    }>;
  }> = [];

  const terms: GardenTerm[] =
    cheatTermFilter.value === 'all' ? ['4u', '4d'] : [cheatTermFilter.value];

  for (const term of terms) {
    for (const unitNumber of UNIT_NUMBERS) {
      const unitItems = GARDEN_CLOZE_BANK.filter(
        (item) => item.term === term && item.unitNumber === unitNumber
      );
      if (unitItems.length === 0) continue;
      const key = `${term}-${unitNumber}`;
      const mapped = unitItems.map((item) => ({
        item,
        parts: splitGardenHighlight(item),
        mastered: mergedMasteredSet.value.has(item.id)
      }));
      groups.push({
        key,
        term,
        unitNumber,
        unitLabel: unitItems[0]!.unitLabel,
        masteredCount: mapped.filter((entry) => entry.mastered).length,
        items: mapped
      });
    }
  }
  return groups;
});

const printPack = computed(() => buildGardenPrintPack(printTerm.value, printUnitNumber.value));

const printDateLabel = computed(() => new Date().toLocaleDateString('zh-CN'));

// ==================== 模式 1 交互 ====================
function startQuizRound(
  nextTerm: GardenTermFilter = termFilter.value,
  nextKind: GardenKindFilter = kindFilter.value
): void {
  stopSpeech();
  termFilter.value = nextTerm;
  kindFilter.value = nextKind;
  quizQueue.value = pickGardenClozeRound(
    {
      term: nextTerm,
      kind: nextKind,
      excludeIds: mergedMasteredIds.value
    },
    ROUND_SIZE
  );
  quizIndex.value = 0;
  selectedIdx.value = null;
  quizRecords.value = [];
  currentStreak.value = 0;
  bestStreak.value = 0;
  quizPhase.value = 'quiz';
}

function selectTermFilter(nextTerm: GardenTermFilter): void {
  playSound('tap');
  startQuizRound(nextTerm, kindFilter.value);
}

function selectKindFilter(nextKind: GardenKindFilter): void {
  playSound('tap');
  startQuizRound(termFilter.value, nextKind);
}

function chooseOption(optIdx: number): void {
  const item = currentItem.value;
  if (!item || selectedIdx.value !== null) return;
  stopSpeech();
  selectedIdx.value = optIdx;
  const correct = optIdx === item.correctIndex;
  quizRecords.value = [...quizRecords.value, { item, selectedIdx: optIdx, correct }];

  if (correct) {
    currentStreak.value += 1;
    if (currentStreak.value > bestStreak.value) {
      bestStreak.value = currentStreak.value;
    }
    if (!localMasteredIds.value.includes(item.id)) {
      localMasteredIds.value = [...localMasteredIds.value, item.id];
    }
    playSound('ok');
  } else {
    currentStreak.value = 0;
    playSound('miss');
  }
}

function finishQuizRound(): void {
  stopSpeech();
  quizPhase.value = 'summary';
  playSound('win');
  const masteredIds = quizRecords.value
    .filter((record) => record.correct)
    .map((record) => record.item.id);
  emit('completeSession', {
    correct: roundCorrectCount.value,
    total: roundAnsweredCount.value,
    masteredIds
  });
}

function goNextQuestion(): void {
  stopSpeech();
  if (quizIndex.value + 1 >= quizQueue.value.length) {
    finishQuizRound();
    return;
  }
  playSound('tap');
  quizIndex.value += 1;
  selectedIdx.value = null;
}

// ==================== 模式 2 交互 ====================
function toggleUnitExpanded(key: string): void {
  playSound('tap');
  const next = new Set(expandedUnits.value);
  if (next.has(key)) next.delete(key);
  else next.add(key);
  expandedUnits.value = next;
}

function expandAllUnits(): void {
  playSound('tap');
  expandedUnits.value = new Set(unitGroups.value.map((group) => group.key));
}

function collapseAllUnits(): void {
  playSound('tap');
  expandedUnits.value = new Set();
}

function toggleMaskMode(): void {
  playSound('tap');
  maskMode.value = !maskMode.value;
  revealedCardIds.value = new Set();
}

function toggleRevealCard(id: string): void {
  playSound('tap');
  const next = new Set(revealedCardIds.value);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  revealedCardIds.value = next;
}

// ==================== 模式 3 交互与 A4 安全打印（复刻 ChinesePortfolioPage.vue 守卫模式） ====================
function selectPrintTerm(term: GardenTermFilter): void {
  playSound('tap');
  printTerm.value = term;
  if (term === 'all') {
    printUnitNumber.value = undefined;
  }
}

function selectPrintUnit(unit?: number): void {
  playSound('tap');
  printUnitNumber.value = unit;
}

function cleanupPrintMode(): void {
  if (afterPrintCleanup) {
    afterPrintCleanup();
    afterPrintCleanup = null;
  }
  if (typeof document !== 'undefined') {
    document.body.classList.remove('is-cn-printing');
  }
  isPrinting.value = false;
}

async function triggerPrintSheet(): Promise<void> {
  if (typeof window === 'undefined' || typeof window.print !== 'function') return;
  if (printPack.value.totalCount === 0) return;
  playSound('tap');
  cleanupPrintMode();
  isPrinting.value = true;
  await nextTick();
  if (isUnmounted) {
    cleanupPrintMode();
    return;
  }
  if (typeof document !== 'undefined') {
    document.body.classList.add('is-cn-printing');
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

// ==================== 顶部导航与 Tab 切换 ====================
function switchTab(next: WorkshopTab): void {
  if (activeTab.value === next) return;
  playSound('tap');
  stopSpeech();
  activeTab.value = next;
}

function handleExit(): void {
  playSound('tap');
  stopSpeech();
  cleanupPrintMode();
  emit('exit');
}

onBeforeUnmount(() => {
  isUnmounted = true;
  stopSpeech();
  speaker.dispose();
  cleanupPrintMode();
});
</script>

<template>
  <section class="v15-chi-page" aria-label="四年级语文考前必拿分工坊">
    <!-- 顶部全屏返回栏 -->
    <header class="v15-chi-header">
      <div class="v15-chi-header-left">
        <button
          type="button"
          class="v15-btn v15-btn--ghost"
          @click="handleExit"
        >
          ← 返回语文
        </button>
        <div class="v15-chi-header-copy">
          <h1>🌸 四年级考前必拿分 · 园地与课文填空</h1>
          <p>
            <template v-if="childName">{{ childName }} 的期末冲刺工坊 · </template>
            部编版四上 / 四下 16 单元全覆盖 · {{ GARDEN_CLOZE_BANK.length }} 题日积月累与课文易错挖空
          </p>
        </div>
      </div>
      <div class="v15-chi-header-actions">
        <button
          v-if="activeTab === 'quiz'"
          type="button"
          class="v15-btn v15-btn--soft"
          @click="playSound('tap'); startQuizRound()"
        >
          🔄 换一组题
        </button>
        <button
          v-else-if="activeTab === 'print'"
          type="button"
          class="v15-btn v15-btn--primary"
          @click="triggerPrintSheet"
        >
          🖨️ 打印 A4 默写纸
        </button>
      </div>
    </header>

    <div class="v15-chi-body">
      <!-- 进度与统计条 -->
      <div class="v15-stats-strip">
        <div class="v15-stat-tile">
          <small>已攻克必考点</small>
          <strong>{{ masterySummary.totalMastered }} / {{ masterySummary.totalBank }} 题</strong>
        </div>
        <div class="v15-stat-tile">
          <small>日积月累 / 课文挖空</small>
          <strong>
            {{ masterySummary.quoteMastered }}/{{ masterySummary.quoteTotal }} ·
            {{ masterySummary.clozeMastered }}/{{ masterySummary.clozeTotal }}
          </strong>
        </div>
        <div class="v15-stat-tile">
          <small>历史正确率</small>
          <strong>{{ historyAccuracy }}</strong>
        </div>
        <div class="v15-stat-tile">
          <small>累计完成轮次</small>
          <strong>{{ stats?.sessions ?? 0 }} 轮</strong>
        </div>
      </div>

      <!-- 三大模式 Tab（全屏页内平滑切换，零弹窗） -->
      <div class="v15-tab-bar" role="tablist" aria-label="切换工坊模式">
        <button
          type="button"
          role="tab"
          class="v15-tab"
          :class="{ 'is-active': activeTab === 'quiz' }"
          :aria-selected="activeTab === 'quiz'"
          @click="switchTab('quiz')"
        >
          🎯 情景闯关（每轮 {{ ROUND_SIZE }} 题）
        </button>
        <button
          type="button"
          role="tab"
          class="v15-tab"
          :class="{ 'is-active': activeTab === 'cheatsheet' }"
          :aria-selected="activeTab === 'cheatsheet'"
          @click="switchTab('cheatsheet')"
        >
          📖 16 单元背诵与易错字速查卡
        </button>
        <button
          type="button"
          role="tab"
          class="v15-tab"
          :class="{ 'is-active': activeTab === 'print' }"
          :aria-selected="activeTab === 'print'"
          @click="switchTab('print')"
        >
          🖨️ A4 单元默写纸打印
        </button>
      </div>

      <!-- ==================== 模式 1：情景闯关 ==================== -->
      <template v-if="activeTab === 'quiz'">
        <div class="v15-filter-bar">
          <div class="v15-badge-row" role="group" aria-label="按学期筛选">
            <button
              type="button"
              class="v15-pill"
              :class="{ 'is-active': termFilter === 'all' }"
              @click="selectTermFilter('all')"
            >
              全部（48）
            </button>
            <button
              type="button"
              class="v15-pill"
              :class="{ 'is-active': termFilter === '4u' }"
              @click="selectTermFilter('4u')"
            >
              四上（24）
            </button>
            <button
              type="button"
              class="v15-pill"
              :class="{ 'is-active': termFilter === '4d' }"
              @click="selectTermFilter('4d')"
            >
              四下（24）
            </button>
          </div>

          <div class="v15-badge-row" role="group" aria-label="按题型筛选">
            <button
              type="button"
              class="v15-pill"
              :class="{ 'is-active': kindFilter === 'all' }"
              @click="selectKindFilter('all')"
            >
              全部题型
            </button>
            <button
              type="button"
              class="v15-pill"
              :class="{ 'is-active': kindFilter === 'garden-quote' }"
              @click="selectKindFilter('garden-quote')"
            >
              日积月累
            </button>
            <button
              type="button"
              class="v15-pill"
              :class="{ 'is-active': kindFilter === 'text-cloze' }"
              @click="selectKindFilter('text-cloze')"
            >
              课文易错挖空
            </button>
          </div>
        </div>

        <!-- 答题主区 -->
        <template v-if="quizPhase === 'quiz' && currentItem && currentHighlightParts">
          <div class="v15-toolbar-row">
            <div class="v15-badge-row">
              <span class="v15-badge v15-badge--amber">
                第 {{ quizIndex + 1 }} / {{ quizQueue.length }} 题
              </span>
              <span class="v15-badge v15-badge--violet">
                {{ currentItem.unitLabel }}
              </span>
              <span
                class="v15-badge"
                :class="currentItem.kind === 'garden-quote' ? 'v15-badge--mint' : 'v15-badge--sky'"
              >
                {{ currentItem.kind === 'garden-quote' ? '🌿 语文园地·日积月累' : '✍️ 课文易错字挖空' }}
              </span>
            </div>
            <div class="v15-badge-row">
              <span v-if="currentStreak > 0" class="v15-badge v15-badge--mint">
                🔥 连对 ×{{ currentStreak }}
              </span>
              <span class="v15-badge v15-badge--sky">
                本轮已对 {{ roundCorrectCount }} 题
              </span>
            </div>
          </div>

          <div class="v15-progress-track" aria-hidden="true">
            <div class="v15-progress-fill" :style="{ width: `${progressPercent}%` }" />
          </div>

          <article class="v15-panel">
            <div class="v15-toolbar-row">
              <span class="v15-badge v15-badge--sky">
                出处：{{ currentItem.sourceTitle }}
              </span>
              <button
                v-if="selectedIdx !== null && speechSupported"
                type="button"
                class="v15-btn v15-btn--soft"
                @click="toggleSpeakText(`quiz-${currentItem.id}`, currentItem.fullSentence)"
              >
                {{ speakingKey === `quiz-${currentItem.id}` ? '⏹ 停止朗读' : '🔊 朗读原句' }}
              </button>
            </div>

            <p class="v15-prompt-text">{{ currentItem.prompt }}</p>

            <div class="v15-sentence-stage">
              <p class="v15-sentence-line">
                <span>{{ currentHighlightParts.before }}</span>
                <span v-if="selectedIdx === null" class="v15-blank-slot">（ 选一项 ）</span>
                <span v-else class="v15-answer-chip">{{ currentHighlightParts.highlight }}</span>
                <span>{{ currentHighlightParts.after }}</span>
              </p>
            </div>

            <div
              class="v15-opt-grid"
              :class="{ 'v15-opt-grid--single': currentItem.kind === 'garden-quote' }"
              role="group"
              aria-label="选择正确答案"
            >
              <button
                v-for="(optText, idx) in currentItem.options"
                :key="`${currentItem.id}-opt-${idx}`"
                type="button"
                class="v15-opt-btn"
                :disabled="selectedIdx !== null"
                :class="{
                  'is-correct': selectedIdx !== null && idx === currentItem.correctIndex,
                  'is-wrong': selectedIdx === idx && idx !== currentItem.correctIndex
                }"
                @click="chooseOption(idx)"
              >
                <span class="v15-opt-letter">{{ OPTION_LETTERS[idx] }}</span>
                <span>{{ optText }}</span>
              </button>
            </div>

            <!-- 仅答完后展示易错字口诀、解析与完整原句（绝不提前剧透） -->
            <div
              v-if="selectedIdx !== null"
              class="v15-feedback-box"
              :class="selectedIdx === currentItem.correctIndex ? 'is-ok' : 'is-miss'"
              aria-live="polite"
            >
              <strong>
                {{
                  selectedIdx === currentItem.correctIndex
                    ? '🌟 精准拿分！这题必考点稳稳锁住啦！'
                    : `💡 差点丢分啦！正确答案是「${currentItem.options[currentItem.correctIndex]}」，记牢下面的避坑提醒：`
                }}
              </strong>
              <p class="v15-full-quote">📖 完整原句：{{ currentItem.fullSentence }}</p>
              <div class="v15-trap-card">🛡️ 易错字提醒：{{ currentItem.errorTraps }}</div>
              <p>📝 考场解析：{{ currentItem.explanation }}</p>
            </div>

            <div
              v-if="selectedIdx !== null"
              class="v15-toolbar-row"
              style="justify-content: flex-end;"
            >
              <button
                type="button"
                class="v15-btn v15-btn--primary"
                @click="goNextQuestion"
              >
                {{ quizIndex + 1 >= quizQueue.length ? '查看本轮结算 🏅' : '下一题 →' }}
              </button>
            </div>
          </article>
        </template>

        <!-- 本轮结算与错题复盘 -->
        <template v-else-if="quizPhase === 'summary'">
          <div class="v15-summary-card">
            <div class="v15-toolbar-row">
              <div>
                <h2 style="margin: 0; font-size: 1.18rem; font-weight: 900;">
                  {{
                    roundCorrectCount === roundAnsweredCount
                      ? '🏆 满分通关！期末考前必拿分稳了！'
                      : roundAccuracy >= 75
                        ? '🌟 发挥出色！核心考点掌握得很扎实！'
                        : '🌱 收获满满！把错题易错字再看一遍就彻底记牢啦！'
                  }}
                </h2>
                <p style="margin: 4px 0 0; font-size: 0.86rem; font-weight: 600;">
                  本轮共 {{ roundAnsweredCount }} 题 · 战绩与已掌握题目已自动存档
                </p>
              </div>
              <div class="v15-badge-row">
                <button
                  type="button"
                  class="v15-btn v15-btn--primary"
                  @click="playSound('tap'); startQuizRound()"
                >
                  🚀 再练一轮
                </button>
                <button
                  type="button"
                  class="v15-btn v15-btn--soft"
                  @click="switchTab('cheatsheet')"
                >
                  📖 去速查卡巩固
                </button>
                <button
                  type="button"
                  class="v15-btn v15-btn--ghost"
                  @click="switchTab('print')"
                >
                  🖨️ 打印默写纸
                </button>
              </div>
            </div>

            <div class="v15-summary-metrics">
              <div class="v15-stat-tile">
                <small>本轮得分</small>
                <strong>{{ roundCorrectCount }} / {{ roundAnsweredCount }} 题</strong>
              </div>
              <div class="v15-stat-tile">
                <small>本轮正确率</small>
                <strong>{{ roundAccuracy }}%</strong>
              </div>
              <div class="v15-stat-tile">
                <small>最高连对</small>
                <strong>🔥 {{ bestStreak }} 连对</strong>
              </div>
            </div>
          </div>

          <div v-if="wrongRecords.length > 0" class="v15-panel">
            <h3 style="margin: 0; font-size: 1rem; font-weight: 900;">
              📌 本轮错题复盘（{{ wrongRecords.length }} 题）
            </h3>
            <div class="v15-review-list">
              <article
                v-for="rec in wrongRecords"
                :key="rec.item.id"
                class="v15-review-item"
              >
                <div class="v15-toolbar-row">
                  <strong>
                    【{{ rec.item.unitLabel }} · {{ rec.item.sourceTitle }}】
                  </strong>
                  <button
                    v-if="speechSupported"
                    type="button"
                    class="v15-btn v15-btn--soft"
                    @click="toggleSpeakText(`review-${rec.item.id}`, rec.item.fullSentence)"
                  >
                    {{ speakingKey === `review-${rec.item.id}` ? '⏹ 停止' : '🔊 朗读原句' }}
                  </button>
                </div>
                <span>✅ 正确原句：{{ rec.item.fullSentence }}</span>
                <span>🛡️ 易错提醒：{{ rec.item.errorTraps }}</span>
                <span>📝 解析：{{ rec.item.explanation }}</span>
              </article>
            </div>
          </div>

          <div v-else class="v15-feedback-box is-ok">
            <strong>🎉 本轮零失误！可以把本单元默写纸打印出来做一次纸面检验！</strong>
          </div>
        </template>
      </template>

      <!-- ==================== 模式 2：16 单元背诵与易错字速查卡 ==================== -->
      <template v-else-if="activeTab === 'cheatsheet'">
        <div class="v15-filter-bar">
          <div class="v15-badge-row" role="group" aria-label="按学期筛选速查卡">
            <button
              type="button"
              class="v15-pill"
              :class="{ 'is-active': cheatTermFilter === 'all' }"
              @click="playSound('tap'); cheatTermFilter = 'all'"
            >
              全部 16 单元
            </button>
            <button
              type="button"
              class="v15-pill"
              :class="{ 'is-active': cheatTermFilter === '4u' }"
              @click="playSound('tap'); cheatTermFilter = '4u'"
            >
              四年级上册 U1–U8
            </button>
            <button
              type="button"
              class="v15-pill"
              :class="{ 'is-active': cheatTermFilter === '4d' }"
              @click="playSound('tap'); cheatTermFilter = '4d'"
            >
              四年级下册 U1–U8
            </button>
          </div>

          <div class="v15-badge-row">
            <button
              type="button"
              class="v15-btn"
              :class="maskMode ? 'v15-btn--primary' : 'v15-btn--amber'"
              :aria-pressed="maskMode"
              @click="toggleMaskMode"
            >
              {{ maskMode ? '🙈 遮字自测：已开启（点词翻看）' : '👀 开启遮字自测模式' }}
            </button>
            <button
              type="button"
              class="v15-btn v15-btn--ghost"
              @click="expandAllUnits"
            >
              展开全部
            </button>
            <button
              type="button"
              class="v15-btn v15-btn--ghost"
              @click="collapseAllUnits"
            >
              收起全部
            </button>
          </div>
        </div>

        <div class="v15-unit-stack">
          <article
            v-for="group in unitGroups"
            :key="group.key"
            class="v15-unit-card"
          >
            <button
              type="button"
              class="v15-unit-toggle"
              :aria-expanded="expandedUnits.has(group.key)"
              @click="toggleUnitExpanded(group.key)"
            >
              <div class="v15-badge-row">
                <span>{{ expandedUnits.has(group.key) ? '▾' : '▸' }} {{ group.unitLabel }}</span>
                <span class="v15-badge v15-badge--mint">
                  已掌握 {{ group.masteredCount }} / {{ group.items.length }}
                </span>
              </div>
              <span class="v15-badge v15-badge--sky">
                {{ expandedUnits.has(group.key) ? '点击收起' : '点击展开' }}
              </span>
            </button>

            <div v-if="expandedUnits.has(group.key)" class="v15-unit-body">
              <div
                v-for="entry in group.items"
                :key="entry.item.id"
                class="v15-cheat-item"
              >
                <div class="v15-toolbar-row">
                  <div class="v15-badge-row">
                    <span
                      class="v15-badge"
                      :class="entry.item.kind === 'garden-quote' ? 'v15-badge--mint' : 'v15-badge--violet'"
                    >
                      {{ entry.item.kind === 'garden-quote' ? '日积月累' : '课文易错挖空' }}
                    </span>
                    <span class="v15-badge v15-badge--sky">{{ entry.item.sourceTitle }}</span>
                    <span v-if="entry.mastered" class="v15-badge v15-badge--mint">✅ 已掌握</span>
                  </div>
                  <button
                    v-if="speechSupported"
                    type="button"
                    class="v15-btn v15-btn--soft"
                    @click="toggleSpeakText(`cheat-${entry.item.id}`, entry.item.fullSentence)"
                  >
                    {{ speakingKey === `cheat-${entry.item.id}` ? '⏹ 停止' : '🔊 朗读原句' }}
                  </button>
                </div>

                <p class="v15-cheat-sentence">
                  <span>{{ entry.parts.before }}</span>
                  <button
                    v-if="maskMode && !revealedCardIds.has(entry.item.id)"
                    type="button"
                    class="v15-mask-btn"
                    @click="toggleRevealCard(entry.item.id)"
                  >
                    🙈 点我翻看答案
                  </button>
                  <span
                    v-else
                    class="v15-red-ink"
                    @click="maskMode ? toggleRevealCard(entry.item.id) : undefined"
                  >
                    {{ entry.parts.highlight }}
                  </span>
                  <span>{{ entry.parts.after }}</span>
                </p>

                <p
                  v-if="!maskMode || revealedCardIds.has(entry.item.id)"
                  class="v15-cheat-trap"
                >
                  🛡️ 易错对比：{{ entry.item.errorTraps }}
                </p>
              </div>
            </div>
          </article>
        </div>
      </template>

      <!-- ==================== 模式 3：A4 单元默写纸打印 ==================== -->
      <template v-else>
        <div class="v15-panel">
          <div class="v15-toolbar-row">
            <div>
              <h2 style="margin: 0; font-size: 1.06rem; font-weight: 900;">
                🖨️ 选择打印范围（自动附带独立分页的家长红字对照答案页）
              </h2>
              <p style="margin: 4px 0 0; font-size: 0.84rem; font-weight: 600;">
                第 1 部分为孩子纸面默写挖空纸，第 2 部分自动换页为家长红字标答与易错提醒，批改一眼看清。
              </p>
            </div>
            <button
              type="button"
              class="v15-btn v15-btn--primary"
              @click="triggerPrintSheet"
            >
              🖨️ 立即打印 A4（共 {{ printPack.totalCount }} 题）
            </button>
          </div>

          <div class="v15-badge-row" role="group" aria-label="选择打印学期">
            <button
              type="button"
              class="v15-pill"
              :class="{ 'is-active': printTerm === '4u' }"
              @click="selectPrintTerm('4u')"
            >
              四年级上册（24 题）
            </button>
            <button
              type="button"
              class="v15-pill"
              :class="{ 'is-active': printTerm === '4d' }"
              @click="selectPrintTerm('4d')"
            >
              四年级下册（24 题）
            </button>
            <button
              type="button"
              class="v15-pill"
              :class="{ 'is-active': printTerm === 'all' }"
              @click="selectPrintTerm('all')"
            >
              四上 + 四下全套（48 题）
            </button>
          </div>

          <div
            v-if="printTerm !== 'all'"
            class="v15-badge-row"
            role="group"
            aria-label="按单单元筛选打印"
          >
            <button
              type="button"
              class="v15-pill"
              :class="{ 'is-active': printUnitNumber === undefined }"
              @click="selectPrintUnit(undefined)"
            >
              整册全部 8 单元
            </button>
            <button
              v-for="u in UNIT_NUMBERS"
              :key="`print-unit-${u}`"
              type="button"
              class="v15-pill"
              :class="{ 'is-active': printUnitNumber === u }"
              @click="selectPrintUnit(u)"
            >
              第 {{ u }} 单元
            </button>
          </div>

          <div class="v15-toolbar-row">
            <div class="v15-badge-row" role="group" aria-label="切换预览视图">
              <button
                type="button"
                class="v15-btn"
                :class="printPreviewView === 'student' ? 'v15-btn--mint' : 'v15-btn--ghost'"
                @click="playSound('tap'); printPreviewView = 'student'"
              >
                📄 预览：孩子默写挖空纸
              </button>
              <button
                type="button"
                class="v15-btn"
                :class="printPreviewView === 'answer' ? 'v15-btn--amber' : 'v15-btn--ghost'"
                @click="playSound('tap'); printPreviewView = 'answer'"
              >
                🔴 预览：家长红字对照答案页
              </button>
            </div>
            <span class="v15-badge v15-badge--sky">
              当前默写单：{{ printPack.title }}（{{ printPack.totalCount }} 题）
            </span>
          </div>
        </div>

        <!-- 屏幕端 A4 模拟预览 -->
        <article class="v15-a4-preview" aria-label="A4 默写纸预览">
          <header class="v15-a4-preview-head">
            <div>
              <span class="v15-badge v15-badge--sky">
                {{
                  printPreviewView === 'student'
                    ? '学生默写页预览（打印第 1 部分）'
                    : '家长红字答案页预览（打印自动独立分页）'
                }}
              </span>
              <h2>{{ printPack.title }}</h2>
            </div>
            <div class="v15-badge-row">
              <span>姓名：{{ childName || '________' }}</span>
              <span>日期：{{ printDateLabel }}</span>
              <span v-if="printPreviewView === 'student'">得分：____ / {{ printPack.totalCount }}</span>
            </div>
          </header>

          <ol class="v15-a4-list">
            <li
              v-for="item in printPack.items"
              :key="`preview-${printPreviewView}-${item.id}`"
              class="v15-a4-row"
            >
              <div class="v15-a4-row-top">
                <strong>{{ item.index }}. 【{{ item.unitLabel }}】{{ item.sourceTitle }}</strong>
                <span>{{ item.kindLabel }}</span>
              </div>
              <p v-if="printPreviewView === 'student'" class="v15-a4-row-prompt">
                {{ item.prompt }}
              </p>
              <p class="v15-a4-row-blank">
                <span>{{ item.answerBefore }}</span>
                <span
                  v-if="printPreviewView === 'student'"
                  class="v15-a4-write-line"
                  aria-hidden="true"
                />
                <span v-else class="v15-red-ink">{{ item.answerHighlight }}</span>
                <span>{{ item.answerAfter }}</span>
              </p>
              <p v-if="printPreviewView === 'answer'" class="v15-cheat-trap">
                🛡️ 易错批改要点：{{ item.errorTraps }}
              </p>
            </li>
          </ol>
        </article>
      </template>
    </div>

    <!-- A4 清洁打印区：屏幕隐藏，打印时 Teleport 挂载至 body（学生挖空纸 + 独立分页家长红字答案页） -->
    <Teleport to="body">
      <article
        v-if="isPrinting"
        class="cn-print-sheet v15-print-sheet"
        aria-label="羊驼语文四年级考前必拿分 A4 默写纸"
      >
        <!-- 第 1 部分：孩子默写挖空纸 -->
        <section class="v15-print-page v15-print-page--student">
          <header class="v15-print-head">
            <div>
              <p class="v15-print-kicker">羊驼学习机 · 四年级语文考前必拿分 A4 默写纸</p>
              <h1 class="v15-print-title">{{ printPack.title }}</h1>
            </div>
            <div class="v15-print-meta">
              <span>姓名：{{ childName || '________' }}</span>
              <span>日期：{{ printDateLabel }}</span>
              <span>得分：____ / {{ printPack.totalCount }}</span>
            </div>
          </header>

          <p class="v15-print-instruction">
            作答要求：请认真审题，在横线上工整写出对应的古诗名言或课文易错字词，注意偏旁部首与笔画细节。
          </p>

          <ol class="v15-print-list">
            <li
              v-for="item in printPack.items"
              :key="`print-stu-${item.id}`"
              class="v15-print-item"
            >
              <div class="v15-print-item-meta">
                <strong>{{ item.index }}. 【{{ item.unitLabel }}】{{ item.sourceTitle }}</strong>
                <span>{{ item.kindLabel }}</span>
              </div>
              <p class="v15-print-item-prompt">{{ item.prompt }}</p>
              <p class="v15-print-item-sentence">
                <span>{{ item.answerBefore }}</span>
                <span class="v15-print-blank" aria-hidden="true" />
                <span>{{ item.answerAfter }}</span>
              </p>
            </li>
          </ol>

          <footer class="v15-print-foot">
            <span>共 {{ printPack.totalCount }} 题</span>
            <span>错题订正确认：□ 已完成</span>
            <span>家长签名：______________</span>
          </footer>
        </section>

        <!-- 第 2 部分：独立分页的家长红字对照答案页 -->
        <section class="v15-print-page v15-print-page--answer">
          <header class="v15-print-head">
            <div>
              <p class="v15-print-kicker">羊驼学习机 · 家长红字对照批改页（独立分页）</p>
              <h1 class="v15-print-title">{{ printPack.title }}（答案解析）</h1>
            </div>
            <div class="v15-print-meta">
              <span>共 {{ printPack.totalCount }} 题</span>
              <span>打印日期：{{ printDateLabel }}</span>
            </div>
          </header>

          <p class="v15-print-instruction">
            批改说明：红色下划线部分为标准填空答案；每题附易错字核对口诀，请重点检查同音字与偏旁细节。
          </p>

          <ol class="v15-print-list">
            <li
              v-for="item in printPack.items"
              :key="`print-ans-${item.id}`"
              class="v15-print-item"
            >
              <div class="v15-print-item-meta">
                <strong>{{ item.index }}. 【{{ item.unitLabel }}】{{ item.sourceTitle }}</strong>
                <span>标准答案：{{ item.answerText }}</span>
              </div>
              <p class="v15-print-item-sentence">
                <span>{{ item.answerBefore }}</span>
                <span class="v15-print-red-answer">{{ item.answerHighlight }}</span>
                <span>{{ item.answerAfter }}</span>
              </p>
              <p class="v15-print-trap">易错提醒：{{ item.errorTraps }}</p>
            </li>
          </ol>

          <footer class="v15-print-foot">
            <span>羊驼语文 · 四年级考前必拿分</span>
            <span>核对日期：{{ printDateLabel }}</span>
          </footer>
        </section>
      </article>
    </Teleport>
  </section>
</template>
