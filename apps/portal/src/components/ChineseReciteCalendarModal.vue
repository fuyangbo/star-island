<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  advanceReciteEntry,
  buildMaskedLineDisplay,
  buildMonthCalendarGrid,
  buildTodayReciteQueue,
  GRADE4_RECITE_ITEMS,
  STAGE_INTERVAL_DAYS,
  type RecitePlanItem,
  type ReciteQueueItem,
  type ReciteReviewRecord
} from '../data/chineseRecitePlan';
import { getBeijingDateKey } from '../../../../packages/shared/src/focusTimer';
import {
  deleteLessonRecording,
  listLessonRecordingMeta,
  loadLessonRecording,
  saveLessonRecording
} from '../utils/chineseRecorderDb';
import { createChineseSpeaker } from '../utils/chineseSpeech';
import {
  playCelebrationSound,
  playMagicSound,
  playSoftNudgeSound,
  playTapSound
} from '../utils/soundEngine';
import '../styles/chinese-v13.css';

export type { ReciteReviewRecord };

const props = defineProps<{
  reviewMap?: Record<string, ReciteReviewRecord>;
  activeChildId?: string;
  activeChildName?: string;
}>();

const emit = defineEmits<{
  close: [];
  'record-recite': [
    payload: {
      itemId: string;
      title: string;
      result: 'fluent' | 'fuzzy';
      nextEntry: ReciteReviewRecord;
    }
  ];
}>();

type ReciteFilter = 'all' | 'today' | 'g4u' | 'g4l';

function parseDateKeyYearMonth(dateKey: string): { year: number; month: number } {
  const [yStr, mStr] = dateKey.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  if (Number.isFinite(y) && Number.isFinite(m) && m >= 1 && m <= 12) {
    return { year: y, month: m - 1 };
  }
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() };
}

const initialTodayKey = getBeijingDateKey();
const initialYm = parseDateKeyYearMonth(initialTodayKey);
const todayKey = ref<string>(initialTodayKey);
const calendarYear = ref<number>(initialYm.year);
const calendarMonth = ref<number>(initialYm.month);

const localOverrides = ref<Record<string, ReciteReviewRecord>>({});
watch(
  () => props.reviewMap,
  () => {
    localOverrides.value = {};
  },
  { deep: true }
);

const effectiveReviewMap = computed<Record<string, ReciteReviewRecord>>(() => ({
  ...(props.reviewMap ?? {}),
  ...localOverrides.value
}));

const activeFilter = ref<ReciteFilter>('all');
const activeItemId = ref<string>(GRADE4_RECITE_ITEMS[0]!.id);
const mobileDrawerOpen = ref(false);
const maskEnabled = ref(false);
const revealedLineIndices = ref<Set<number>>(new Set());
const showNotes = ref(true);
const checkinFeedback = ref<{
  tone: 'fluent' | 'fuzzy';
  message: string;
} | null>(null);

// 语音朗读
const speaker = createChineseSpeaker();
const speechSupported = computed(() => speaker.isSupported());
const isSpeaking = ref(false);

// 本机录音（复用 IndexedDB 录音库）
const canRecordAudio = computed(
  () =>
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined'
);

const childRecorderScope = computed(() => {
  const activeId = (props.activeChildId ?? '').trim();
  if (activeId) return activeId;
  const cleaned = (props.activeChildName ?? '').trim();
  return cleaned || 'local';
});

const isRecording = ref(false);
const isRequestingMic = ref(false);
const recordSeconds = ref(0);
const recordedAudioUrl = ref<string | null>(null);
const recordedDurationSec = ref(0);
const recordedUpdatedAt = ref<number | null>(null);
const recordNotice = ref('');
const recordNoticeTone = ref<'info' | 'warn'>('info');
const confirmDeleteRecording = ref(false);
const savedRecordingIds = ref<Set<string>>(new Set());
const recordedAudioEl = ref<HTMLAudioElement | null>(null);

let mediaRecorder: MediaRecorder | null = null;
let mediaStream: MediaStream | null = null;
let recordedChunks: Blob[] = [];
let recordTimer: number | null = null;
let deleteConfirmTimer: number | null = null;
let recordSessionToken = 0;
let loadRecordingSeq = 0;
let isUnmounted = false;

// 队列与统计
const reciteQueue = computed<ReciteQueueItem[]>(() =>
  buildTodayReciteQueue(GRADE4_RECITE_ITEMS, effectiveReviewMap.value, todayKey.value, 3)
);

const todayRecommendedList = computed(() =>
  reciteQueue.value.filter((row) => row.isTodayRecommended)
);

const dueCount = computed(
  () => reciteQueue.value.filter((row) => row.status === 'due').length
);

const startedCount = computed(
  () => reciteQueue.value.filter((row) => row.status !== 'new').length
);

const masteredCount = computed(
  () => reciteQueue.value.filter((row) => row.status === 'mastered').length
);

const filteredQueue = computed<ReciteQueueItem[]>(() => {
  if (activeFilter.value === 'today') {
    const dueOrRec = reciteQueue.value.filter(
      (row) => row.status === 'due' || row.isTodayRecommended
    );
    return dueOrRec.length > 0 ? dueOrRec : reciteQueue.value.slice(0, 3);
  }
  if (activeFilter.value === 'g4u') {
    return reciteQueue.value.filter((row) => row.item.term === 'g4u');
  }
  if (activeFilter.value === 'g4l') {
    return reciteQueue.value.filter((row) => row.item.term === 'g4l');
  }
  return reciteQueue.value;
});

const activeQueueRow = computed<ReciteQueueItem>(
  () =>
    reciteQueue.value.find((row) => row.item.id === activeItemId.value) ??
    reciteQueue.value[0]!
);

const activeItem = computed<RecitePlanItem>(() => activeQueueRow.value.item);

const activeStage = computed(() => activeQueueRow.value.entry?.stage ?? 0);

const isReviewedToday = computed(
  () => activeQueueRow.value.entry?.lastReviewedAt === todayKey.value
);

const calendarCells = computed(() =>
  buildMonthCalendarGrid(
    calendarYear.value,
    calendarMonth.value,
    effectiveReviewMap.value,
    todayKey.value
  )
);

const calendarMonthLabel = computed(
  () => `${calendarYear.value} 年 ${calendarMonth.value + 1} 月`
);

const WEEKDAY_LABELS = ['一', '二', '三', '四', '五', '六', '日'] as const;

function statusBadgeMeta(row: ReciteQueueItem): { text: string; cls: string } {
  if (row.status === 'due') {
    return {
      text: row.daysUntil < 0 ? `超期 ${Math.abs(row.daysUntil)} 天` : '今日急背',
      cls: 'v13-badge--rose'
    };
  }
  if (row.status === 'mastered') {
    return { text: '滚瓜烂熟', cls: 'v13-badge--mint' };
  }
  if (row.status === 'scheduled') {
    return { text: `${Math.max(1, row.daysUntil)} 天后复背`, cls: 'v13-badge--sky' };
  }
  return { text: row.isTodayRecommended ? '今日新背' : '未开始', cls: 'v13-badge--amber' };
}

function shiftCalendarMonth(delta: number): void {
  playTapSound();
  const next = new Date(Date.UTC(calendarYear.value, calendarMonth.value + delta, 1));
  calendarYear.value = next.getUTCFullYear();
  calendarMonth.value = next.getUTCMonth();
}

function stopSpeech(): void {
  speaker.stop();
  isSpeaking.value = false;
}

function toggleSpeakPoem(): void {
  if (!speechSupported.value) return;
  if (isSpeaking.value) {
    stopSpeech();
    return;
  }
  if (isRecording.value) {
    stopReciteRecording();
  }
  if (recordedAudioEl.value && !recordedAudioEl.value.paused) {
    recordedAudioEl.value.pause();
  }
  playTapSound();
  const paragraphs = [
    activeItem.value.title,
    activeItem.value.author,
    ...activeItem.value.lines
  ];
  const ok = speaker.speakParagraphs(paragraphs, {
    rate: 0.86,
    onEnd: () => {
      isSpeaking.value = false;
    },
    onError: () => {
      isSpeaking.value = false;
    }
  });
  isSpeaking.value = ok;
}

/* ==================== 遮罩背诵 ==================== */
function toggleMaskMode(): void {
  playTapSound();
  maskEnabled.value = !maskEnabled.value;
  revealedLineIndices.value = new Set();
}

function toggleRevealLine(idx: number): void {
  if (!maskEnabled.value) return;
  playTapSound();
  const next = new Set(revealedLineIndices.value);
  if (next.has(idx)) {
    next.delete(idx);
  } else {
    next.add(idx);
  }
  revealedLineIndices.value = next;
}

function revealAllLines(): void {
  playTapSound();
  revealedLineIndices.value = new Set(activeItem.value.lines.map((_, i) => i));
}

function hideAllLines(): void {
  playTapSound();
  revealedLineIndices.value = new Set();
}

/* ==================== 本机录音管理 ==================== */
function formatRecordTime(sec: number): string {
  const clamped = Math.max(0, Math.floor(sec));
  const mins = Math.floor(clamped / 60);
  const rem = clamped % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

function formatSavedTime(timestamp: number): string {
  const d = new Date(timestamp);
  if (Number.isNaN(d.getTime())) return '';
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${m}-${day} ${hh}:${mm}`;
}

function stopMediaTracks(stream: MediaStream | null | undefined): void {
  if (!stream) return;
  for (const track of stream.getTracks()) {
    try {
      track.stop();
    } catch {
      // 忽略已停止轨道异常
    }
  }
}

function clearRecordTimer(): void {
  if (recordTimer !== null) {
    window.clearInterval(recordTimer);
    recordTimer = null;
  }
}

function clearDeleteConfirmTimer(): void {
  if (deleteConfirmTimer !== null) {
    window.clearTimeout(deleteConfirmTimer);
    deleteConfirmTimer = null;
  }
}

function revokeRecordedAudio(): void {
  if (recordedAudioEl.value) {
    recordedAudioEl.value.pause();
    recordedAudioEl.value.currentTime = 0;
  }
  if (recordedAudioUrl.value) {
    URL.revokeObjectURL(recordedAudioUrl.value);
    recordedAudioUrl.value = null;
  }
  recordedDurationSec.value = 0;
  recordedUpdatedAt.value = null;
  clearDeleteConfirmTimer();
  confirmDeleteRecording.value = false;
}

function cleanupRecorder(clearPlayback = true): void {
  recordSessionToken += 1;
  clearRecordTimer();
  const recorder = mediaRecorder;
  mediaRecorder = null;
  if (recorder) {
    recorder.ondataavailable = null;
    recorder.onstop = null;
    recorder.onerror = null;
    if (recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        // 忽略已停止状态
      }
    }
  }
  stopMediaTracks(mediaStream);
  mediaStream = null;
  recordedChunks = [];
  isRecording.value = false;
  isRequestingMic.value = false;
  recordSeconds.value = 0;
  if (clearPlayback) {
    loadRecordingSeq += 1;
    revokeRecordedAudio();
    recordNotice.value = '';
  }
}

function pickPreferredAudioMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return undefined;
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus'
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type));
}

async function refreshSavedRecordingIds(): Promise<void> {
  const scope = childRecorderScope.value;
  try {
    const list = await listLessonRecordingMeta(scope);
    if (isUnmounted || scope !== childRecorderScope.value) return;
    savedRecordingIds.value = new Set(list.map((m) => m.storyId));
  } catch {
    if (isUnmounted || scope !== childRecorderScope.value) return;
    savedRecordingIds.value = new Set();
  }
}

async function hydrateRecordingForItem(itemId: string): Promise<void> {
  const seq = ++loadRecordingSeq;
  const scope = childRecorderScope.value;
  revokeRecordedAudio();
  recordNotice.value = '';
  try {
    const saved = await loadLessonRecording(scope, itemId);
    if (
      isUnmounted ||
      seq !== loadRecordingSeq ||
      scope !== childRecorderScope.value ||
      itemId !== activeItemId.value ||
      isRecording.value ||
      isRequestingMic.value
    ) {
      return;
    }
    if (!saved) return;
    recordedAudioUrl.value = URL.createObjectURL(saved.blob);
    recordedDurationSec.value = saved.durationSec;
    recordedUpdatedAt.value = saved.updatedAt;
  } catch {
    if (isUnmounted || seq !== loadRecordingSeq || itemId !== activeItemId.value) {
      return;
    }
    recordNoticeTone.value = 'warn';
    recordNotice.value = '本机存储空间不足或处于无痕模式，历史录音暂无法读取（不影响正常背诵打卡）。';
  }
}

async function startReciteRecording(): Promise<void> {
  if (isRecording.value || isRequestingMic.value) return;
  stopSpeech();

  if (!canRecordAudio.value) {
    recordNoticeTone.value = 'warn';
    recordNotice.value =
      '当前浏览器暂不支持本机麦克风录音，先大声跟读背诵，或换用新版 Chrome / Edge / Safari 体验录音回放哦～';
    return;
  }

  playTapSound();
  revokeRecordedAudio();
  recordNotice.value = '';
  isRequestingMic.value = true;
  const session = ++recordSessionToken;
  const targetItemId = activeItem.value.id;
  const targetScope = childRecorderScope.value;

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (session !== recordSessionToken || isUnmounted) {
      stopMediaTracks(stream);
      return;
    }

    mediaStream = stream;
    recordedChunks = [];
    const mimeType = pickPreferredAudioMimeType();
    const recorder = mimeType
      ? new MediaRecorder(stream, { mimeType })
      : new MediaRecorder(stream);
    mediaRecorder = recorder;

    recorder.ondataavailable = (event: BlobEvent) => {
      if (event.data && event.data.size > 0) {
        recordedChunks.push(event.data);
      }
    };

    recorder.onerror = () => {
      clearRecordTimer();
      stopMediaTracks(mediaStream);
      mediaStream = null;
      mediaRecorder = null;
      recordedChunks = [];
      isRecording.value = false;
      isRequestingMic.value = false;
      recordNoticeTone.value = 'warn';
      recordNotice.value = '录音中途遇到一点小状况，请检查麦克风后再试一次哦。';
    };

    recorder.onstop = async () => {
      clearRecordTimer();
      stopMediaTracks(mediaStream);
      mediaStream = null;
      mediaRecorder = null;
      isRecording.value = false;
      if (session !== recordSessionToken || isUnmounted) {
        recordedChunks = [];
        return;
      }

      const chunks = recordedChunks;
      recordedChunks = [];
      if (chunks.length === 0) {
        recordNoticeTone.value = 'info';
        recordNotice.value = '录音时间太短啦，试着多背两句再点停止保存哦～';
        return;
      }

      const blobType = recorder.mimeType || mimeType || 'audio/webm';
      const blob = new Blob(chunks, { type: blobType });
      const duration = Math.max(1, recordSeconds.value);
      try {
        const saved = await saveLessonRecording(
          targetScope,
          targetItemId,
          blob,
          duration,
          blobType
        );
        if (session !== recordSessionToken || isUnmounted || targetItemId !== activeItemId.value) {
          return;
        }
        revokeRecordedAudio();
        recordedAudioUrl.value = URL.createObjectURL(saved.blob);
        recordedDurationSec.value = saved.durationSec;
        recordedUpdatedAt.value = saved.updatedAt;
        const nextSet = new Set(savedRecordingIds.value);
        nextSet.add(targetItemId);
        savedRecordingIds.value = nextSet;
        recordNoticeTone.value = 'info';
        recordNotice.value = '🎉 背诵录音已保存到本机！点击下方播放条听听自己背得流不流利吧～';
        playMagicSound();
      } catch {
        if (session !== recordSessionToken || isUnmounted || targetItemId !== activeItemId.value) {
          return;
        }
        recordNoticeTone.value = 'warn';
        recordNotice.value = '本机存储空间不足或处于无痕模式，录音暂无法保存（不影响继续背诵打卡）。';
      }
    };

    recorder.start(250);
    isRequestingMic.value = false;
    isRecording.value = true;
    recordSeconds.value = 0;
    clearRecordTimer();
    recordTimer = window.setInterval(() => {
      recordSeconds.value += 1;
      if (recordSeconds.value >= 120) {
        stopReciteRecording();
      }
    }, 1000);
  } catch {
    isRequestingMic.value = false;
    isRecording.value = false;
    stopMediaTracks(mediaStream);
    mediaStream = null;
    recordNoticeTone.value = 'warn';
    recordNotice.value = '未能获得麦克风权限，请在浏览器地址栏允许麦克风后再录音哦（不影响直接口头背诵）。';
  }
}

function stopReciteRecording(): void {
  if (!mediaRecorder || mediaRecorder.state === 'inactive') return;
  playTapSound();
  try {
    mediaRecorder.stop();
  } catch {
    cleanupRecorder(false);
  }
}

async function handleDeleteRecordingClick(): Promise<void> {
  if (!confirmDeleteRecording.value) {
    playTapSound();
    confirmDeleteRecording.value = true;
    clearDeleteConfirmTimer();
    deleteConfirmTimer = window.setTimeout(() => {
      confirmDeleteRecording.value = false;
    }, 4500);
    return;
  }
  playTapSound();
  clearDeleteConfirmTimer();
  confirmDeleteRecording.value = false;
  const itemId = activeItem.value.id;
  try {
    await deleteLessonRecording(childRecorderScope.value, itemId);
    revokeRecordedAudio();
    const nextSet = new Set(savedRecordingIds.value);
    nextSet.delete(itemId);
    savedRecordingIds.value = nextSet;
    recordNoticeTone.value = 'info';
    recordNotice.value = '已删除本篇旧录音，随时可以重新录一段更流利的背诵！';
  } catch {
    recordNoticeTone.value = 'warn';
    recordNotice.value = '本机存储空间不足或处于无痕模式，旧录音暂无法删除，请稍后重试。';
  }
}

/* ==================== 篇目切换与艾宾浩斯打卡 ==================== */
function selectItem(itemId: string): void {
  playTapSound();
  stopSpeech();
  cleanupRecorder(true);
  activeItemId.value = itemId;
  revealedLineIndices.value = new Set();
  checkinFeedback.value = null;
  mobileDrawerOpen.value = false;
  void hydrateRecordingForItem(itemId);
}

function handleRecordResult(result: 'fluent' | 'fuzzy'): void {
  if (isReviewedToday.value) return;
  stopSpeech();
  const item = activeItem.value;
  const existing = effectiveReviewMap.value[item.id];
  const nextEntry = advanceReciteEntry(existing, result, todayKey.value);

  localOverrides.value = {
    ...localOverrides.value,
    [item.id]: nextEntry
  };

  if (result === 'fluent') {
    playCelebrationSound();
    const intervalIdx = Math.min(
      STAGE_INTERVAL_DAYS.length - 1,
      Math.max(0, nextEntry.stage - 1)
    );
    const waitDays = STAGE_INTERVAL_DAYS[intervalIdx]!;
    checkinFeedback.value = {
      tone: 'fluent',
      message:
        nextEntry.stage >= 5
          ? `🏆 太棒了！《${item.title}》升至第 ${nextEntry.stage} 阶，已达成「滚瓜烂熟」里程碑！（下次巩固：${nextEntry.nextReviewDate}）`
          : `🌟 打卡成功！《${item.title}》升至第 ${nextEntry.stage} 阶记忆，下次复背安排在 ${nextEntry.nextReviewDate}（${waitDays} 天后）！`
    };
  } else {
    playSoftNudgeSound();
    checkinFeedback.value = {
      tone: 'fuzzy',
      message: `🔁 没关系！已为《${item.title}》贴上加强标签，安排在明天（${nextEntry.nextReviewDate}）优先再复背一遍！`
    };
  }

  emit('record-recite', {
    itemId: item.id,
    title: item.title,
    result,
    nextEntry
  });
}

function goNextRecommended(): void {
  const next = reciteQueue.value.find(
    (row) => row.item.id !== activeItem.value.id && (row.status === 'due' || row.status === 'new')
  );
  if (next) {
    selectItem(next.item.id);
    return;
  }
  const idx = reciteQueue.value.findIndex((row) => row.item.id === activeItem.value.id);
  const fallback = reciteQueue.value[(idx + 1) % reciteQueue.value.length];
  if (fallback) {
    selectItem(fallback.item.id);
  }
}

function pickInitialItem(): void {
  const first = reciteQueue.value[0];
  if (first) {
    activeItemId.value = first.item.id;
  }
  maskEnabled.value = false;
  revealedLineIndices.value = new Set();
  checkinFeedback.value = null;
}

function handleBackClick(): void {
  playTapSound();
  stopSpeech();
  clearDeleteConfirmTimer();
  cleanupRecorder(true);
  emit('close');
}

watch(childRecorderScope, () => {
  stopSpeech();
  cleanupRecorder(true);
  void refreshSavedRecordingIds();
  void hydrateRecordingForItem(activeItemId.value);
});

onMounted(() => {
  todayKey.value = getBeijingDateKey();
  const ym = parseDateKeyYearMonth(todayKey.value);
  calendarYear.value = ym.year;
  calendarMonth.value = ym.month;
  mobileDrawerOpen.value = false;
  pickInitialItem();
  void refreshSavedRecordingIds();
  void hydrateRecordingForItem(activeItemId.value);
});

onBeforeUnmount(() => {
  isUnmounted = true;
  stopSpeech();
  clearDeleteConfirmTimer();
  cleanupRecorder(true);
  speaker.dispose();
});
</script>

<template>
  <section class="v13-page" aria-label="四年级古诗与小古文抗遗忘背诵日历">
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
          <h1 id="v13-rec-heading">📅 四年级古诗与小古文 · 抗遗忘背诵日历</h1>
          <p>
            <template v-if="activeChildName">{{ activeChildName }} 的记忆日历 · </template>
            部编版四上 + 四下必背 {{ GRADE4_RECITE_ITEMS.length }} 篇 · 艾宾浩斯科学安排 1→2→4→7→15→30 天复背
          </p>
        </div>
      </div>
    </header>

      <!-- 顶部概览卡 + 本月背诵打卡小日历 -->
      <section class="v13-rec-overview" aria-label="今日背诵概览与本月打卡日历">
        <div class="v13-rec-kpi-panel">
          <div class="v13-rec-kpis">
            <div class="v13-stat-tile">
              <small>🔥 今日待复背</small>
              <strong>{{ dueCount }} 篇</strong>
            </div>
            <div class="v13-stat-tile">
              <small>📖 已开始记忆</small>
              <strong>{{ startedCount }} / {{ GRADE4_RECITE_ITEMS.length }} 篇</strong>
            </div>
            <div class="v13-stat-tile">
              <small>🏆 滚瓜烂熟</small>
              <strong>{{ masteredCount }} 篇</strong>
            </div>
          </div>

          <div class="v13-rec-today-strip">
            <span class="v13-rec-today-label">✨ 今日推荐背诵（2–3 篇）：</span>
            <template v-if="todayRecommendedList.length > 0">
              <button
                v-for="row in todayRecommendedList"
                :key="`today-${row.item.id}`"
                type="button"
                class="v13-rec-today-chip"
                :class="{ 'is-active': row.item.id === activeItem.id }"
                @click="selectItem(row.item.id)"
              >
                <span>{{ row.status === 'due' ? '🔥' : '🌱' }}</span>
                <span>《{{ row.item.title }}》</span>
              </button>
            </template>
            <span v-else class="v13-badge v13-badge--mint">
              🎉 今日计划已清空，可自由挑选篇目巩固！
            </span>
          </div>
        </div>

        <!-- 本月背诵打卡小日历网格 -->
        <div class="v13-cal-box" aria-label="本月背诵打卡小日历">
          <div class="v13-cal-head">
            <button
              type="button"
              class="v13-cal-nav-btn"
              aria-label="上一个月"
              @click="shiftCalendarMonth(-1)"
            >
              ‹
            </button>
            <span class="v13-cal-title">{{ calendarMonthLabel }}</span>
            <button
              type="button"
              class="v13-cal-nav-btn"
              aria-label="下一个月"
              @click="shiftCalendarMonth(1)"
            >
              ›
            </button>
          </div>
          <div class="v13-cal-weekdays">
            <span v-for="w in WEEKDAY_LABELS" :key="w">{{ w }}</span>
          </div>
          <div class="v13-cal-grid">
            <div
              v-for="cell in calendarCells"
              :key="cell.dateKey"
              class="v13-cal-cell"
              :class="{
                'is-out': !cell.inCurrentMonth,
                'is-reviewed': cell.reviewedCount > 0,
                'is-today': cell.isToday
              }"
              :title="
                cell.reviewedCount > 0
                  ? `${cell.dateKey}：复背打卡 ${cell.reviewedCount} 篇`
                  : cell.scheduledCount > 0
                    ? `${cell.dateKey}：计划复背 ${cell.scheduledCount} 篇`
                    : cell.dateKey
              "
            >
              <span>{{ cell.dayOfMonth }}</span>
              <span v-if="cell.scheduledCount > 0" class="v13-cal-dot" aria-hidden="true" />
            </div>
          </div>
          <div class="v13-cal-legend">
            <span>🟢 绿格：已复背打卡</span>
            <span>🟠 小点：待复背安排</span>
          </div>
        </div>
      </section>

      <!-- 移动端篇目抽屉开关 -->
      <div class="v13-rec-toolbar-mobile">
        <span class="v13-badge v13-badge--mint">当前：《{{ activeItem.title }}》</span>
        <button
          type="button"
          class="v13-btn v13-btn--ghost"
          :aria-expanded="mobileDrawerOpen"
          @click="mobileDrawerOpen = !mobileDrawerOpen"
        >
          {{ mobileDrawerOpen ? '收起 16 篇清单 ▲' : '切换 16 篇清单 ▼' }}
        </button>
      </div>

      <div class="v13-rec-body">
        <!-- 左侧 16 篇抗遗忘排序清单 -->
        <aside
          class="v13-rec-sidebar"
          :class="{ 'is-open': mobileDrawerOpen }"
          aria-label="四年级必背古诗与小古文清单"
        >
          <div class="v13-rec-filter-row" role="group" aria-label="筛选背诵篇目">
            <button
              type="button"
              class="v13-rec-filter-btn"
              :class="{ 'is-active': activeFilter === 'all' }"
              @click="activeFilter = 'all'"
            >
              全部(16)
            </button>
            <button
              type="button"
              class="v13-rec-filter-btn"
              :class="{ 'is-active': activeFilter === 'today' }"
              @click="activeFilter = 'today'"
            >
              今日任务
            </button>
            <button
              type="button"
              class="v13-rec-filter-btn"
              :class="{ 'is-active': activeFilter === 'g4u' }"
              @click="activeFilter = 'g4u'"
            >
              四上(8)
            </button>
            <button
              type="button"
              class="v13-rec-filter-btn"
              :class="{ 'is-active': activeFilter === 'g4l' }"
              @click="activeFilter = 'g4l'"
            >
              四下(8)
            </button>
          </div>

          <div class="v13-rec-list">
            <button
              v-for="row in filteredQueue"
              :key="row.item.id"
              type="button"
              class="v13-rec-item"
              :class="{ 'is-active': row.item.id === activeItem.id }"
              @click="selectItem(row.item.id)"
            >
              <div class="v13-rec-item-top">
                <span class="v13-badge v13-badge--violet">
                  {{ row.item.termLabel }} · {{ row.item.genre }}
                </span>
                <span class="v13-badge" :class="statusBadgeMeta(row).cls">
                  {{ statusBadgeMeta(row).text }}
                </span>
              </div>
              <span class="v13-rec-item-title">
                《{{ row.item.title }}》
                <template v-if="savedRecordingIds.has(row.item.id)"> 🎙️</template>
              </span>
              <span class="v13-rec-item-sub">
                {{ row.item.author }} · 记忆第 {{ row.entry?.stage ?? 0 }}/6 阶
              </span>
            </button>
          </div>
        </aside>

        <!-- 右侧交互背诵舞台 -->
        <section class="v13-rec-main" aria-label="交互背诵卡片与录音区">
          <article class="v13-rec-paper">
            <div class="v13-rec-paper-head">
              <div>
                <div class="v13-badge-row">
                  <span class="v13-badge v13-badge--sky">
                    {{ activeItem.termLabel }} · {{ activeItem.unitLabel }}
                  </span>
                  <span class="v13-badge v13-badge--violet">{{ activeItem.genre }}</span>
                  <span class="v13-badge" :class="statusBadgeMeta(activeQueueRow).cls">
                    {{ statusBadgeMeta(activeQueueRow).text }}
                  </span>
                </div>
                <h3 class="v13-rec-paper-title">《{{ activeItem.title }}》</h3>
                <p class="v13-rec-paper-author">
                  {{ activeItem.author }} · {{ activeItem.themeNote }}
                </p>
              </div>

              <div class="v13-badge-row">
                <button
                  type="button"
                  class="v13-btn"
                  :class="maskEnabled ? 'v13-btn--primary' : 'v13-btn--amber'"
                  :aria-pressed="maskEnabled"
                  @click="toggleMaskMode"
                >
                  {{ maskEnabled ? '👀 显示完整原文' : '🙈 遮罩背诵（首字提示）' }}
                </button>
                <button
                  v-if="speechSupported"
                  type="button"
                  class="v13-btn"
                  :class="isSpeaking ? 'v13-btn--mint' : 'v13-btn--soft'"
                  @click="toggleSpeakPoem"
                >
                  {{ isSpeaking ? '⏹ 停止朗读' : '🔊 示范朗读' }}
                </button>
              </div>
            </div>

            <!-- 艾宾浩斯记忆阶梯 -->
            <div class="v13-rec-stage-bar">
              <span style="font-size: 0.8rem; font-weight: 800;">
                记忆进度：第 {{ activeStage }} / 6 阶
              </span>
              <span
                v-for="idx in 6"
                :key="`stage-${idx}`"
                class="v13-stage-pip"
                :class="{ 'is-lit': idx <= activeStage }"
              />
              <span
                v-if="activeQueueRow.entry"
                style="font-size: 0.78rem; font-weight: 700; opacity: 0.85;"
              >
                已复背 {{ activeQueueRow.entry.reviewCount }} 次 · 下次计划：{{ activeQueueRow.entry.nextReviewDate }}
              </span>
            </div>

            <!-- 遮罩快捷操作栏 -->
            <div v-if="maskEnabled" class="v13-badge-row">
              <span class="v13-badge v13-badge--sky">
                ✨ 已开启首字提示遮罩：先在心里默背，点击任意一句即可揭晓对照！
              </span>
              <button type="button" class="v13-btn v13-btn--ghost" @click="revealAllLines">
                全部揭晓
              </button>
              <button type="button" class="v13-btn v13-btn--ghost" @click="hideAllLines">
                重新全遮
              </button>
            </div>

            <!-- 逐句原文 / 首字遮罩背诵行 -->
            <div class="v13-rec-lines">
              <button
                v-for="(line, lIdx) in activeItem.lines"
                :key="`${activeItem.id}-line-${lIdx}`"
                type="button"
                class="v13-rec-line-btn"
                :class="{ 'is-masked': maskEnabled && !revealedLineIndices.has(lIdx) }"
                @click="toggleRevealLine(lIdx)"
              >
                <span v-if="!maskEnabled || revealedLineIndices.has(lIdx)">
                  {{ line }}
                </span>
                <span v-else>
                  <span class="v13-rec-first-char">{{ buildMaskedLineDisplay(line).firstChar }}</span>
                  <span>{{ buildMaskedLineDisplay(line).maskedRest }}</span>
                </span>
                <span v-if="maskEnabled" class="v13-rec-line-tip">
                  {{ revealedLineIndices.has(lIdx) ? '点此再遮' : '点击揭晓' }}
                </span>
              </button>
            </div>

            <!-- 易错字与记忆提示 -->
            <div>
              <button
                type="button"
                class="v13-btn v13-btn--ghost"
                :aria-expanded="showNotes"
                @click="showNotes = !showNotes"
              >
                {{ showNotes ? '收起易错字与背诵提示 ▲' : '查看易错字与背诵提示 ▼' }}
              </button>
            </div>
            <div v-if="showNotes" class="v13-rec-notes-box">
              <p>💡 <strong>必背考点与易错字：</strong>{{ activeItem.keyNotes }}</p>
            </div>
          </article>

          <!-- 本机背诵录音与回放卡 -->
          <div class="v13-rec-audio-card">
            <div class="v13-rec-audio-head">
              <div>
                <strong style="font-size: 0.94rem;">🎙️ 我的背诵录音回放</strong>
                <span
                  v-if="recordedUpdatedAt"
                  class="v13-badge v13-badge--mint"
                  style="margin-left: 8px;"
                >
                  已录 {{ formatRecordTime(recordedDurationSec) }} · {{ formatSavedTime(recordedUpdatedAt) }}
                </span>
              </div>

              <div class="v13-badge-row">
                <button
                  v-if="!isRecording"
                  type="button"
                  class="v13-btn"
                  :class="canRecordAudio ? 'v13-btn--soft' : 'v13-btn--ghost'"
                  :disabled="isRequestingMic"
                  @click="startReciteRecording"
                >
                  {{ isRequestingMic ? '⏳ 正在连接麦克风…' : '🎙️ 开始背诵录音' }}
                </button>
                <button
                  v-else
                  type="button"
                  class="v13-btn v13-btn--rose"
                  @click="stopReciteRecording"
                >
                  ⏹ 停止并保存（{{ formatRecordTime(recordSeconds) }}）
                </button>

                <button
                  v-if="recordedAudioUrl && !isRecording"
                  type="button"
                  class="v13-btn"
                  :class="confirmDeleteRecording ? 'v13-btn--rose' : 'v13-btn--ghost'"
                  @click="handleDeleteRecordingClick"
                >
                  {{ confirmDeleteRecording ? '再点一次确认删除' : '🗑️ 删除录音' }}
                </button>
              </div>
            </div>

            <audio
              v-if="recordedAudioUrl"
              ref="recordedAudioEl"
              :src="recordedAudioUrl"
              controls
              class="v13-rec-audio-player"
              :aria-label="`回放《${activeItem.title}》的背诵录音`"
            />

            <p v-else-if="!recordNotice" class="v13-rec-notice">
              {{
                canRecordAudio
                  ? '这篇还没有录过背诵音频哦～可以先点“示范朗读”跟读一遍，再录下自己的背诵声音听听效果！'
                  : '当前浏览器暂不支持本机麦克风录音，先大声跟读背诵，或换用新版 Chrome / Edge / Safari 体验录音回放哦～'
              }}
            </p>

            <p
              v-if="recordNotice"
              class="v13-rec-notice"
              :class="{ 'is-warn': recordNoticeTone === 'warn' }"
              aria-live="polite"
            >
              {{ recordNotice }}
            </p>
          </div>

          <!-- 艾宾浩斯打卡反馈 -->
          <div
            v-if="checkinFeedback"
            class="v13-rec-toast"
            :class="{ 'is-fuzzy': checkinFeedback.tone === 'fuzzy' }"
            aria-live="polite"
          >
            <span>{{ checkinFeedback.message }}</span>
            <button
              type="button"
              class="v13-btn v13-btn--primary"
              @click="goNextRecommended"
            >
              背下一篇推荐 →
            </button>
          </div>

          <!-- 底部艾宾浩斯打卡结算栏 -->
          <div class="v13-rec-action-bar">
            <div style="display: flex; flex-direction: column; gap: 3px;">
              <strong style="font-size: 0.94rem;">🎯 背完《{{ activeItem.title }}》了吗？记录本次熟练度：</strong>
              <span style="font-size: 0.8rem; opacity: 0.86;">
                流利背出会按艾宾浩斯曲线拉长间隔；有点卡壳会自动安排明天再复背一次！
              </span>
            </div>

            <div class="v13-rec-checkin-btns">
              <span v-if="isReviewedToday" class="v13-badge v13-badge--mint">
                今日已完成本篇打卡 ✓
              </span>
              <button
                v-if="isReviewedToday && !checkinFeedback"
                type="button"
                class="v13-btn v13-btn--primary"
                @click="goNextRecommended"
              >
                背下一篇推荐 →
              </button>
              <button
                type="button"
                class="v13-btn v13-btn--primary"
                :disabled="isReviewedToday"
                @click="handleRecordResult('fluent')"
              >
                🌟 流利背出 (+1★)
              </button>
              <button
                type="button"
                class="v13-btn v13-btn--amber"
                :disabled="isReviewedToday"
                @click="handleRecordResult('fuzzy')"
              >
                🔁 还有点卡壳（明天再背一遍）
              </button>
            </div>
          </div>
        </section>
      </div>
  </section>
</template>
