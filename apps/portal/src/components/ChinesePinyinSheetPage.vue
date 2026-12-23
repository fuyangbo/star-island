<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue';
import {
  buildPinyinQuizRound,
  PINYIN_UNIT_PACKS,
  PINYIN_WORD_BANK,
  splitPinyinCells,
  type PinyinQuizChoice,
  type PinyinTerm,
  type PinyinWordItem
} from '../data/chineseClassicBooks';
import { createChineseSpeaker } from '../utils/chineseSpeech';
import {
  playCelebrationSound,
  playMagicSound,
  playSoftNudgeSound,
  playTapSound
} from '../utils/soundEngine';
import '../styles/chinese-v17.css';

const props = defineProps<{
  soundEnabled: boolean;
  childName?: string;
}>();

const emit = defineEmits<{
  back: [];
}>();

type PageMode = 'warmup' | 'print';
type WarmupScope = 'all' | PinyinTerm | string;
type WarmupPhase = 'playing' | 'summary';
type PrintLayoutMode = 'large' | 'compact';
type PrintPreviewView = 'student' | 'answer';

interface WarmupRecord {
  choice: PinyinQuizChoice;
  selectedIdx: number;
  correct: boolean;
}

const ROUND_SIZE = 8;
const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

const activeMode = ref<PageMode>('warmup');

// ==================== 模式 1：屏幕看拼音选字热身（0 系统键盘） ====================
const warmupScope = ref<WarmupScope>('all');
const warmupPhase = ref<WarmupPhase>('playing');
const warmupSeed = ref(0);
const warmupQueue = ref<PinyinQuizChoice[]>(
  buildPinyinQuizRound(PINYIN_WORD_BANK, ROUND_SIZE, 0)
);
const warmupIndex = ref(0);
const selectedIdx = ref<number | null>(null);
const warmupRecords = ref<WarmupRecord[]>([]);
const currentStreak = ref(0);
const bestStreak = ref(0);
const sessionWrongWordIds = ref<string[]>([]);

// ==================== 模式 2：A4 看拼音写词语田字格打印工坊 ====================
const selectedUnitIds = ref<string[]>(['4u-1', '4u-2']);
const printWrongOnly = ref(false);
const printLayoutMode = ref<PrintLayoutMode>('large');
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

// ==================== 计算属性：热身模式 ====================
const upperUnits = computed(() => PINYIN_UNIT_PACKS.filter((u) => u.term === '4u'));
const lowerUnits = computed(() => PINYIN_UNIT_PACKS.filter((u) => u.term === '4d'));

function getWordsForScope(scope: WarmupScope): readonly PinyinWordItem[] {
  if (scope === 'all') return PINYIN_WORD_BANK;
  if (scope === '4u' || scope === '4d') {
    return PINYIN_WORD_BANK.filter((w) => w.term === scope);
  }
  const unit = PINYIN_UNIT_PACKS.find((u) => u.unitId === scope);
  return unit ? unit.words : PINYIN_WORD_BANK;
}

const currentChoice = computed<PinyinQuizChoice | null>(
  () => warmupQueue.value[warmupIndex.value] ?? null
);

const currentCells = computed(() =>
  currentChoice.value ? splitPinyinCells(currentChoice.value.item) : []
);

const warmupProgressPercent = computed(() => {
  const total = warmupQueue.value.length;
  if (total === 0) return 0;
  const done = warmupIndex.value + (selectedIdx.value !== null ? 1 : 0);
  return Math.min(100, Math.round((done / total) * 100));
});

const warmupCorrectCount = computed(
  () => warmupRecords.value.filter((r) => r.correct).length
);

const warmupWrongRecords = computed(() =>
  warmupRecords.value.filter((r) => !r.correct)
);

const warmupAccuracy = computed(() => {
  if (warmupRecords.value.length === 0) return 0;
  return Math.round((warmupCorrectCount.value / warmupRecords.value.length) * 100);
});

const sessionWrongWords = computed<PinyinWordItem[]>(() => {
  const wrongSet = new Set(sessionWrongWordIds.value);
  return PINYIN_WORD_BANK.filter((w) => wrongSet.has(w.id));
});

// ==================== 计算属性：A4 田字格打印工坊 ====================
const printWords = computed<PinyinWordItem[]>(() => {
  if (printWrongOnly.value) {
    return sessionWrongWords.value;
  }
  const unitSet = new Set(selectedUnitIds.value);
  return PINYIN_WORD_BANK.filter((w) => unitSet.has(w.unitId));
});

const printWordEntries = computed(() =>
  printWords.value.map((item, idx) => ({
    index: idx + 1,
    item,
    cells: splitPinyinCells(item),
    isFourChar: Array.from(item.word).length >= 4
  }))
);

const printSheetTitle = computed(() => {
  if (printWrongOnly.value) {
    return `四年级看拼音写词语 · 错词专项巩固纸（${printWords.value.length} 词）`;
  }
  const ids = selectedUnitIds.value;
  const all4u = upperUnits.value.map((u) => u.unitId);
  const all4d = lowerUnits.value.map((u) => u.unitId);
  if (ids.length === 16) return '四年级上下册看拼音写词语全套专项纸';
  if (ids.length === 8 && all4u.every((id) => ids.includes(id))) {
    return '四年级上册（U1–U8）看拼音写词语专项纸';
  }
  if (ids.length === 8 && all4d.every((id) => ids.includes(id))) {
    return '四年级下册（U1–U8）看拼音写词语专项纸';
  }
  const labels = PINYIN_UNIT_PACKS.filter((u) => ids.includes(u.unitId)).map(
    (u) => u.unitLabel
  );
  if (labels.length === 0) return '四年级看拼音写词语专项纸';
  if (labels.length <= 3) return `${labels.join(' / ')} 看拼音写词语`;
  return `四年级自选 ${labels.length} 单元看拼音写词语专项纸`;
});

const printDateLabel = computed(() => new Date().toLocaleDateString('zh-CN'));

// ==================== 模式 1 交互 ====================
function startWarmupRound(nextScope: WarmupScope = warmupScope.value): void {
  stopSpeech();
  warmupScope.value = nextScope;
  warmupSeed.value += 1;
  const pool = getWordsForScope(nextScope);
  warmupQueue.value = buildPinyinQuizRound(pool, ROUND_SIZE, warmupSeed.value * 5);
  warmupIndex.value = 0;
  selectedIdx.value = null;
  warmupRecords.value = [];
  currentStreak.value = 0;
  bestStreak.value = 0;
  warmupPhase.value = 'playing';
}

function selectWarmupScope(nextScope: WarmupScope): void {
  playSound('tap');
  startWarmupRound(nextScope);
}

function chooseWarmupOption(optIdx: number): void {
  const cur = currentChoice.value;
  if (!cur || selectedIdx.value !== null) return;
  stopSpeech();
  selectedIdx.value = optIdx;
  const correct = optIdx === cur.correctIndex;
  warmupRecords.value = [...warmupRecords.value, { choice: cur, selectedIdx: optIdx, correct }];

  if (correct) {
    currentStreak.value += 1;
    if (currentStreak.value > bestStreak.value) {
      bestStreak.value = currentStreak.value;
    }
    playSound('ok');
  } else {
    currentStreak.value = 0;
    if (!sessionWrongWordIds.value.includes(cur.item.id)) {
      sessionWrongWordIds.value = [...sessionWrongWordIds.value, cur.item.id];
    }
    playSound('miss');
  }
}

function goNextWarmup(): void {
  stopSpeech();
  if (warmupIndex.value + 1 >= warmupQueue.value.length) {
    warmupPhase.value = 'summary';
    playSound('win');
    return;
  }
  playSound('tap');
  warmupIndex.value += 1;
  selectedIdx.value = null;
}

function sendWrongWordsToPrintSheet(): void {
  playSound('tap');
  stopSpeech();
  const roundWrongIds = warmupWrongRecords.value.map((r) => r.choice.item.id);
  const merged = Array.from(new Set([...sessionWrongWordIds.value, ...roundWrongIds]));
  sessionWrongWordIds.value = merged;
  if (merged.length > 0) {
    printWrongOnly.value = true;
    printPreviewView.value = 'student';
  }
  activeMode.value = 'print';
}

// ==================== 模式 2 交互（预设勾选与单单元自由多选） ====================
function applyPreset(preset: '4u-all' | '4d-all' | '4u-half' | '4d-half' | 'wrong-only'): void {
  playSound('tap');
  if (preset === 'wrong-only') {
    if (sessionWrongWordIds.value.length === 0) return;
    printWrongOnly.value = true;
    return;
  }
  printWrongOnly.value = false;
  if (preset === '4u-all') {
    selectedUnitIds.value = upperUnits.value.map((u) => u.unitId);
  } else if (preset === '4d-all') {
    selectedUnitIds.value = lowerUnits.value.map((u) => u.unitId);
  } else if (preset === '4u-half') {
    selectedUnitIds.value = ['4u-1', '4u-2', '4u-3', '4u-4'];
  } else {
    selectedUnitIds.value = ['4d-1', '4d-2', '4d-3', '4d-4'];
  }
}

function togglePrintUnit(unitId: string): void {
  playSound('tap');
  printWrongOnly.value = false;
  const exists = selectedUnitIds.value.includes(unitId);
  if (exists) {
    if (selectedUnitIds.value.length <= 1) return;
    selectedUnitIds.value = selectedUnitIds.value.filter((id) => id !== unitId);
  } else {
    selectedUnitIds.value = [...selectedUnitIds.value, unitId];
  }
}

// ==================== A4 独立安全打印（专用类名 is-v17-pinyin-sheet-printing） ====================
function cleanupPrintMode(): void {
  if (afterPrintCleanup) {
    afterPrintCleanup();
    afterPrintCleanup = null;
  }
  if (typeof document !== 'undefined') {
    document.body.classList.remove('is-v17-pinyin-sheet-printing');
  }
  isPrinting.value = false;
}

async function triggerPrintSheet(): Promise<void> {
  if (typeof window === 'undefined' || typeof window.print !== 'function') return;
  if (printWordEntries.value.length === 0) return;
  playSound('tap');
  cleanupPrintMode();
  isPrinting.value = true;
  await nextTick();
  if (isUnmounted) {
    cleanupPrintMode();
    return;
  }
  if (typeof document !== 'undefined') {
    document.body.classList.add('is-v17-pinyin-sheet-printing');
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

// ==================== 顶部导航 ====================
function switchMode(next: PageMode): void {
  if (activeMode.value === next) return;
  playSound('tap');
  stopSpeech();
  activeMode.value = next;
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
  <section class="v17-page" aria-label="四年级分单元看拼音写词语专项与A4田字格打印工坊">
    <!-- 顶部全屏导航栏 -->
    <header class="v17-header">
      <div class="v17-header-left">
        <button
          type="button"
          class="v17-btn v17-btn--ghost"
          @click="handleBack"
        >
          ← 返回语文
        </button>
        <div class="v17-header-copy">
          <h1>✍️ 四上 / 四下看拼音写词语 · A4 田字格专项纸</h1>
          <p>
            <template v-if="childName">{{ childName }} 的期中期末首题满分工坊 · </template>
            部编版 16 单元 × 8 词 = {{ PINYIN_WORD_BANK.length }} 个高频易错必考词（四线三格 + 田字格）
          </p>
        </div>
      </div>
      <div class="v17-header-actions">
        <button
          v-if="activeMode === 'warmup'"
          type="button"
          class="v17-btn v17-btn--soft"
          @click="playSound('tap'); startWarmupRound()"
        >
          🔄 换一组 8 词
        </button>
        <button
          v-else
          type="button"
          class="v17-btn v17-btn--primary"
          :disabled="isPrinting || printWordEntries.length === 0"
          @click="triggerPrintSheet"
        >
          🖨️ 打印 A4 田字格纸（{{ printWordEntries.length }} 词）
        </button>
      </div>
    </header>

    <div class="v17-body">
      <!-- 顶部双模式切换 -->
      <div class="v17-tab-bar" role="tablist" aria-label="切换看拼音写词语模式">
        <button
          type="button"
          role="tab"
          class="v17-tab"
          :class="{ 'is-active': activeMode === 'warmup' }"
          :aria-selected="activeMode === 'warmup'"
          @click="switchMode('warmup')"
        >
          🧩 屏幕看拼音选字热身（0 系统键盘）
        </button>
        <button
          type="button"
          role="tab"
          class="v17-tab"
          :class="{ 'is-active': activeMode === 'print' }"
          :aria-selected="activeMode === 'print'"
          @click="switchMode('print')"
        >
          🖨️ A4 看拼音写词语田字格打印工坊
        </button>
      </div>

      <!-- ==================== 模式 1：屏幕看拼音选字热身 ==================== -->
      <template v-if="activeMode === 'warmup'">
        <div class="v17-filter-bar">
          <div class="v17-badge-row" role="group" aria-label="按学期筛选热身词库">
            <button
              type="button"
              class="v17-pill"
              :class="{ 'is-active': warmupScope === 'all' }"
              @click="selectWarmupScope('all')"
            >
              全部 16 单元（128 词）
            </button>
            <button
              type="button"
              class="v17-pill"
              :class="{ 'is-active': warmupScope === '4u' }"
              @click="selectWarmupScope('4u')"
            >
              四上 U1–U8（64 词）
            </button>
            <button
              type="button"
              class="v17-pill"
              :class="{ 'is-active': warmupScope === '4d' }"
              @click="selectWarmupScope('4d')"
            >
              四下 U1–U8（64 词）
            </button>
          </div>

          <div class="v17-badge-row">
            <span class="v17-badge v17-badge--amber">
              📌 累计错词本：{{ sessionWrongWordIds.length }} 词
            </span>
            <button
              v-if="sessionWrongWordIds.length > 0"
              type="button"
              class="v17-btn v17-btn--mint"
              @click="sendWrongWordsToPrintSheet"
            >
              🖨️ 去打印错词田字格纸
            </button>
          </div>
        </div>

        <!-- 答题舞台 -->
        <template v-if="warmupPhase === 'playing' && currentChoice">
          <div class="v17-toolbar-row">
            <div class="v17-badge-row">
              <span class="v17-badge v17-badge--amber">
                第 {{ warmupIndex + 1 }} / {{ warmupQueue.length }} 词
              </span>
              <span class="v17-badge v17-badge--violet">
                {{ currentChoice.item.unitLabel }}
              </span>
            </div>
            <div class="v17-badge-row">
              <span v-if="currentStreak > 0" class="v17-badge v17-badge--mint">
                🔥 连对 ×{{ currentStreak }}
              </span>
              <span class="v17-badge v17-badge--sky">
                本轮已对 {{ warmupCorrectCount }} 词
              </span>
            </div>
          </div>

          <div class="v17-progress-track" aria-hidden="true">
            <div
              class="v17-progress-fill"
              :style="{ width: `${warmupProgressPercent}%` }"
            />
          </div>

          <article class="v17-panel">
            <div class="v17-toolbar-row">
              <span class="v17-badge v17-badge--sky">
                看上方四线三格拼音 + 语境提示，选出字形完全正确的词语
              </span>
              <button
                v-if="speechSupported"
                type="button"
                class="v17-btn v17-btn--soft"
                @click="
                  toggleSpeakText(
                    `pw-${currentChoice.item.id}`,
                    selectedIdx !== null
                      ? `${currentChoice.item.word}。${currentChoice.item.trapTip}`
                      : currentChoice.item.contextHint.replace(/＿+/g, '这里填词语')
                  )
                "
              >
                {{
                  speakingKey === `pw-${currentChoice.item.id}`
                    ? '⏹ 停止朗读'
                    : selectedIdx !== null
                      ? '🔊 朗读词语与口诀'
                      : '🔊 听语境例句'
                }}
              </button>
            </div>

            <!-- 四线三格 + 田字格舞台 -->
            <div class="v17-pinyin-stage">
              <div class="v17-word-cells" :aria-label="`拼音 ${currentChoice.item.pinyin}`">
                <div
                  v-for="(cell, cIdx) in currentCells"
                  :key="`${currentChoice.item.id}-cell-${cIdx}`"
                  class="v17-char-cell"
                >
                  <span class="v17-pinyin-rail">{{ cell.syllable }}</span>
                  <div class="v17-tianzige">
                    <span
                      v-if="selectedIdx !== null"
                      class="v17-tianzige-char"
                    >
                      {{ cell.char }}
                    </span>
                  </div>
                </div>
              </div>
              <p class="v17-pinyin-context">
                语境提示：{{ currentChoice.item.contextHint }}
              </p>
            </div>

            <!-- 4 个形近/同音混淆词选项 -->
            <div class="v17-opt-grid" role="group" aria-label="选择正确写法">
              <button
                v-for="(optWord, idx) in currentChoice.options"
                :key="`${currentChoice.item.id}-opt-${idx}`"
                type="button"
                class="v17-opt-btn"
                :disabled="selectedIdx !== null"
                :class="{
                  'is-correct': selectedIdx !== null && idx === currentChoice.correctIndex,
                  'is-wrong': selectedIdx === idx && idx !== currentChoice.correctIndex
                }"
                @click="chooseWarmupOption(idx)"
              >
                <span class="v17-opt-letter">{{ OPTION_LETTERS[idx] }}</span>
                <span style="font-size: 1.12rem; letter-spacing: 0.06em;">{{ optWord }}</span>
              </button>
            </div>

            <!-- 答后解析与易错字警示 -->
            <div
              v-if="selectedIdx !== null"
              class="v17-feedback-box"
              :class="selectedIdx === currentChoice.correctIndex ? 'is-ok' : 'is-miss'"
              aria-live="polite"
            >
              <strong>
                {{
                  selectedIdx === currentChoice.correctIndex
                    ? `🌟 火眼金睛！「${currentChoice.item.word}（${currentChoice.item.pinyin}）」一字不差！`
                    : `💡 差点掉进形近字陷阱！正确写法是「${currentChoice.item.word}（${currentChoice.item.pinyin}）」，已加入错词本：`
                }}
              </strong>
              <p>🛡️ 易错字警示：{{ currentChoice.item.trapTip }}</p>
            </div>

            <div
              v-if="selectedIdx !== null"
              class="v17-toolbar-row"
              style="justify-content: flex-end;"
            >
              <button
                type="button"
                class="v17-btn v17-btn--primary"
                @click="goNextWarmup"
              >
                {{ warmupIndex + 1 >= warmupQueue.length ? '查看本轮热身战绩 🏅' : '下一词 →' }}
              </button>
            </div>
          </article>
        </template>

        <!-- 本轮结算 + 一键把错词加入 A4 默写纸 -->
        <template v-else-if="warmupPhase === 'summary'">
          <div class="v17-summary-card">
            <div class="v17-toolbar-row">
              <div>
                <h2 style="margin: 0; font-size: 1.18rem; font-weight: 900;">
                  {{
                    warmupWrongRecords.length === 0
                      ? '🏆 8 词全对！字形辨析无懈可击！'
                      : '🌱 热身完成！把刚才容易混的词打成 A4 田字格纸默写一遍吧！'
                  }}
                </h2>
                <p style="margin: 4px 0 0; font-size: 0.86rem; font-weight: 600;">
                  本轮共 {{ warmupRecords.length }} 词 · 正确率 {{ warmupAccuracy }}% · 最高连对 {{ bestStreak }} 词
                </p>
              </div>
              <div class="v17-badge-row">
                <button
                  v-if="warmupWrongRecords.length > 0 || sessionWrongWordIds.length > 0"
                  type="button"
                  class="v17-btn v17-btn--primary"
                  @click="sendWrongWordsToPrintSheet"
                >
                  📌 一键勾选错词加入 A4 默写纸
                </button>
                <button
                  type="button"
                  class="v17-btn v17-btn--soft"
                  @click="playSound('tap'); startWarmupRound()"
                >
                  🚀 再练一轮 8 词
                </button>
                <button
                  type="button"
                  class="v17-btn v17-btn--ghost"
                  @click="switchMode('print')"
                >
                  🖨️ 去 A4 田字格工坊
                </button>
              </div>
            </div>

            <div class="v17-summary-metrics">
              <div class="v17-stat-tile">
                <small>本轮答对</small>
                <strong>{{ warmupCorrectCount }} / {{ warmupRecords.length }} 词</strong>
              </div>
              <div class="v17-stat-tile">
                <small>本轮错词</small>
                <strong>{{ warmupWrongRecords.length }} 词</strong>
              </div>
              <div class="v17-stat-tile">
                <small>累计错词本</small>
                <strong>{{ sessionWrongWordIds.length }} 词</strong>
              </div>
            </div>
          </div>

          <div v-if="warmupWrongRecords.length > 0" class="v17-panel">
            <h3 style="margin: 0; font-size: 1rem; font-weight: 900;">
              📌 本轮错词清单（{{ warmupWrongRecords.length }} 词）
            </h3>
            <div class="v17-review-list">
              <article
                v-for="rec in warmupWrongRecords"
                :key="rec.choice.item.id"
                class="v17-review-item"
              >
                <div class="v17-toolbar-row">
                  <strong>
                    【{{ rec.choice.item.unitLabel }}】{{ rec.choice.item.word }}（{{ rec.choice.item.pinyin }}）
                  </strong>
                  <span class="v17-badge v17-badge--rose">
                    误选：{{ rec.choice.options[rec.selectedIdx] }}
                  </span>
                </div>
                <span>🛡️ 易错警示：{{ rec.choice.item.trapTip }}</span>
                <span>📖 语境：{{ rec.choice.item.contextHint }}</span>
              </article>
            </div>
          </div>

          <div v-else class="v17-feedback-box is-ok">
            <strong>🎉 本轮零失误！可以直接进入 A4 田字格工坊打印本单元默写纸检验动笔书写！</strong>
          </div>
        </template>
      </template>

      <!-- ==================== 模式 2：A4 看拼音写词语田字格打印工坊 ==================== -->
      <template v-else>
        <div class="v17-panel">
          <div class="v17-toolbar-row">
            <div>
              <h2 style="margin: 0; font-size: 1.08rem; font-weight: 900;">
                🖨️ 家长一键定制 A4 看拼音写词语田字格默写纸
              </h2>
              <p style="margin: 4px 0 0; font-size: 0.84rem; font-weight: 600;">
                标准小学语文期中期末第一大题排版：上方四线三格拼音 + 下方田字格/米字格，支持独立分页家长批改答案页。
              </p>
            </div>
            <button
              type="button"
              class="v17-btn v17-btn--primary"
              :disabled="isPrinting || printWordEntries.length === 0"
              @click="triggerPrintSheet"
            >
              🖨️ 立即打印 A4（{{ printWordEntries.length }} 词）
            </button>
          </div>

          <!-- 快捷预设 -->
          <div class="v17-unit-picker-group">
            <span class="v17-unit-picker-label">1. 一键快捷选词范围：</span>
            <div class="v17-badge-row" role="group" aria-label="快捷打印词库预设">
              <button
                type="button"
                class="v17-pill"
                :class="{
                  'is-active':
                    !printWrongOnly &&
                    selectedUnitIds.length === 8 &&
                    upperUnits.every((u) => selectedUnitIds.includes(u.unitId))
                }"
                @click="applyPreset('4u-all')"
              >
                四上全部（64 词）
              </button>
              <button
                type="button"
                class="v17-pill"
                :class="{
                  'is-active':
                    !printWrongOnly &&
                    selectedUnitIds.length === 8 &&
                    lowerUnits.every((u) => selectedUnitIds.includes(u.unitId))
                }"
                @click="applyPreset('4d-all')"
              >
                四下全部（64 词）
              </button>
              <button
                type="button"
                class="v17-pill"
                :class="{
                  'is-active':
                    !printWrongOnly &&
                    selectedUnitIds.length === 4 &&
                    selectedUnitIds.every((id) => ['4u-1', '4u-2', '4u-3', '4u-4'].includes(id))
                }"
                @click="applyPreset('4u-half')"
              >
                四上期中 U1–U4（32 词）
              </button>
              <button
                type="button"
                class="v17-pill"
                :class="{
                  'is-active':
                    !printWrongOnly &&
                    selectedUnitIds.length === 4 &&
                    selectedUnitIds.every((id) => ['4d-1', '4d-2', '4d-3', '4d-4'].includes(id))
                }"
                @click="applyPreset('4d-half')"
              >
                四下期中 U1–U4（32 词）
              </button>
              <button
                type="button"
                class="v17-pill"
                :class="{ 'is-active': printWrongOnly }"
                :disabled="sessionWrongWordIds.length === 0"
                @click="applyPreset('wrong-only')"
              >
                🎯 仅打刚才做错的词（{{ sessionWrongWordIds.length }} 词）
              </button>
            </div>
          </div>

          <!-- 四上 8 单元自由点选 -->
          <div class="v17-unit-picker-group">
            <span class="v17-unit-picker-label">2. 自由勾选四年级上册单元（每单元 8 词，可任选 1–4 个或多个单元）：</span>
            <div class="v17-badge-row" role="group" aria-label="勾选四上打印单元">
              <button
                v-for="u in upperUnits"
                :key="u.unitId"
                type="button"
                class="v17-pill"
                :class="{ 'is-active': !printWrongOnly && selectedUnitIds.includes(u.unitId) }"
                :aria-pressed="!printWrongOnly && selectedUnitIds.includes(u.unitId)"
                @click="togglePrintUnit(u.unitId)"
              >
                四上 U{{ u.unitNumber }} · {{ u.themeTitle }}
              </button>
            </div>
          </div>

          <!-- 四下 8 单元自由点选 -->
          <div class="v17-unit-picker-group">
            <span class="v17-unit-picker-label">3. 自由勾选四年级下册单元（每单元 8 词）：</span>
            <div class="v17-badge-row" role="group" aria-label="勾选四下打印单元">
              <button
                v-for="u in lowerUnits"
                :key="u.unitId"
                type="button"
                class="v17-pill"
                :class="{ 'is-active': !printWrongOnly && selectedUnitIds.includes(u.unitId) }"
                :aria-pressed="!printWrongOnly && selectedUnitIds.includes(u.unitId)"
                @click="togglePrintUnit(u.unitId)"
              >
                四下 U{{ u.unitNumber }} · {{ u.themeTitle }}
              </button>
            </div>
          </div>

          <!-- 版式与答案页选项 -->
          <div class="v17-toolbar-row">
            <div class="v17-badge-row" role="group" aria-label="选择 A4 排版密度">
              <button
                type="button"
                class="v17-btn"
                :class="printLayoutMode === 'large' ? 'v17-btn--mint' : 'v17-btn--ghost'"
                :aria-pressed="printLayoutMode === 'large'"
                @click="playSound('tap'); printLayoutMode = 'large'"
              >
                📏 每行 4 词大格版（推荐）
              </button>
              <button
                type="button"
                class="v17-btn"
                :class="printLayoutMode === 'compact' ? 'v17-btn--mint' : 'v17-btn--ghost'"
                :aria-pressed="printLayoutMode === 'compact'"
                @click="playSound('tap'); printLayoutMode = 'compact'"
              >
                📑 紧凑复习版
              </button>
              <button
                type="button"
                class="v17-btn"
                :class="includeAnswerPage ? 'v17-btn--amber' : 'v17-btn--ghost'"
                :aria-pressed="includeAnswerPage"
                @click="playSound('tap'); includeAnswerPage = !includeAnswerPage"
              >
                {{ includeAnswerPage ? '✅ 附家长批改答案页' : '⬜ 不附答案页' }}
              </button>
            </div>

            <div class="v17-badge-row" role="group" aria-label="切换屏幕预览页">
              <button
                type="button"
                class="v17-btn"
                :class="printPreviewView === 'student' ? 'v17-btn--soft' : 'v17-btn--ghost'"
                @click="playSound('tap'); printPreviewView = 'student'"
              >
                📄 预览孩子默写纸
              </button>
              <button
                type="button"
                class="v17-btn"
                :class="printPreviewView === 'answer' ? 'v17-btn--amber' : 'v17-btn--ghost'"
                @click="playSound('tap'); printPreviewView = 'answer'"
              >
                🔴 预览家长批改答案
              </button>
            </div>
          </div>
        </div>

        <!-- 屏幕端 A4 模拟预览 -->
        <article class="v17-a4-preview" aria-label="A4 看拼音写词语田字格预览">
          <header class="v17-a4-preview-head">
            <div>
              <span class="v17-badge v17-badge--sky">
                {{
                  printPreviewView === 'student'
                    ? '一、看拼音，写词语。（学生纸面默写预览）'
                    : '家长红字批改对照预览（打印自动独立分页）'
                }}
              </span>
              <h2>{{ printSheetTitle }}</h2>
            </div>
            <div class="v17-badge-row">
              <span>姓名：{{ childName || '________' }}</span>
              <span>日期：{{ printDateLabel }}</span>
              <span>共 {{ printWordEntries.length }} 词</span>
            </div>
          </header>

          <div
            class="v17-a4-grid"
            :class="
              printLayoutMode === 'large'
                ? 'v17-a4-grid--large'
                : 'v17-a4-grid--compact'
            "
          >
            <div
              v-for="entry in printWordEntries"
              :key="`preview-${printPreviewView}-${entry.item.id}`"
              class="v17-a4-word-card"
              :class="{ 'is-four-char': entry.isFourChar }"
            >
              <span class="v17-a4-word-idx">
                {{ entry.index }}. {{ entry.item.unitLabel }}
              </span>
              <div class="v17-word-cells">
                <div
                  v-for="(cell, cIdx) in entry.cells"
                  :key="`pv-${entry.item.id}-${cIdx}`"
                  class="v17-char-cell"
                >
                  <span class="v17-pinyin-rail">{{ cell.syllable }}</span>
                  <div
                    class="v17-tianzige"
                    :class="{ 'v17-tianzige--red': printPreviewView === 'answer' }"
                  >
                    <span
                      v-if="printPreviewView === 'answer'"
                      class="v17-tianzige-char"
                    >
                      {{ cell.char }}
                    </span>
                  </div>
                </div>
              </div>
              <p
                v-if="printPreviewView === 'answer'"
                class="v17-a4-answer-trap"
              >
                {{ entry.item.trapTip }}
              </p>
            </div>
          </div>
        </article>
      </template>
    </div>

    <!-- A4 独立安全打印区：Teleport 至 body，使用专用类名 is-v17-pinyin-sheet-printing -->
    <Teleport to="body">
      <article
        v-if="isPrinting"
        class="v17-pinyin-print-sheet"
        aria-label="羊驼学习机四年级看拼音写词语 A4 田字格默写纸"
      >
        <!-- 第 1 部分：孩子纸面默写纸（四线三格 + 田字格） -->
        <section class="v17-print-page v17-print-page--student">
          <header class="v17-print-head">
            <div>
              <p class="v17-print-kicker">羊驼学习机 · 四年级语文期末必考第一大题专项</p>
              <h1 class="v17-print-title">{{ printSheetTitle }}</h1>
            </div>
            <div class="v17-print-meta">
              <span>姓名：{{ childName || '________' }}</span>
              <span>日期：{{ printDateLabel }}</span>
              <span>得分：____ / {{ printWordEntries.length }}</span>
            </div>
          </header>

          <p class="v17-print-instruction">
            一、看拼音，写词语。（请仔细拼读上方四线三格中的声调与前后鼻音，在下方田字格中把字写端正、写规范。）
          </p>

          <div
            class="v17-print-grid"
            :class="
              printLayoutMode === 'large'
                ? 'v17-print-grid--large'
                : 'v17-print-grid--compact'
            "
          >
            <div
              v-for="entry in printWordEntries"
              :key="`print-stu-${entry.item.id}`"
              class="v17-print-word"
              :class="{ 'is-four-char': entry.isFourChar }"
            >
              <span class="v17-print-word-label">{{ entry.index }}.</span>
              <div class="v17-word-cells">
                <div
                  v-for="(cell, cIdx) in entry.cells"
                  :key="`ps-${entry.item.id}-${cIdx}`"
                  class="v17-char-cell"
                >
                  <span class="v17-pinyin-rail">{{ cell.syllable }}</span>
                  <div class="v17-tianzige" aria-hidden="true" />
                </div>
              </div>
            </div>
          </div>

          <footer class="v17-print-foot">
            <span>共 {{ printWordEntries.length }} 词</span>
            <span>书写工整：☆ ☆ ☆ ☆ ☆</span>
            <span>家长签名：______________</span>
          </footer>
        </section>

        <!-- 第 2 部分：可选独立分页家长批改答案页 -->
        <section
          v-if="includeAnswerPage"
          class="v17-print-page v17-print-page--answer"
        >
          <header class="v17-print-head">
            <div>
              <p class="v17-print-kicker">羊驼学习机 · 家长红字对照批改页（独立分页）</p>
              <h1 class="v17-print-title">{{ printSheetTitle }}（参考答案）</h1>
            </div>
            <div class="v17-print-meta">
              <span>共 {{ printWordEntries.length }} 词</span>
              <span>打印日期：{{ printDateLabel }}</span>
            </div>
          </header>

          <p class="v17-print-instruction">
            批改说明：核对完字形后，请重点对照每词下方的易错字笔画提示，把写错的词用红笔圈出并订正两遍。
          </p>

          <ol class="v17-print-answer-list">
            <li
              v-for="entry in printWordEntries"
              :key="`print-ans-${entry.item.id}`"
              class="v17-print-answer-item"
            >
              <div class="v17-print-answer-top">
                <span>
                  <strong>{{ entry.index }}.</strong>
                  {{ entry.item.pinyin }}
                </span>
                <span class="v17-print-red-word">{{ entry.item.word }}</span>
              </div>
              <p class="v17-print-trap-note">
                【{{ entry.item.unitLabel }}】{{ entry.item.trapTip }}
              </p>
            </li>
          </ol>

          <footer class="v17-print-foot">
            <span>羊驼语文 · 四年级看拼音写词语专项</span>
            <span>核对日期：{{ printDateLabel }}</span>
          </footer>
        </section>
      </article>
    </Teleport>
  </section>
</template>
