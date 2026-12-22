<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  BookmarkPlus,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Mic,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Volume2,
  VolumeX
} from 'lucide-vue-next';
import { triggerStarMoment } from '../../../../packages/shared/src/starMoment.ts';
import { markCrossAppTaskDone } from '../../../../packages/shared/src/crossAppCheckin.ts';
import { localDate } from '../domain';
import { hasVocabItem, type EnglishVocabItem } from '../vocabBox';
import {
  ENGLISH_SPEAKING_SENTENCES,
  ENGLISH_WH_SPRINT_BANK,
  filterSpeakingSentences,
  getWhCategoryMeta,
  markWhRoundCompleted,
  pickWhSprintDeck,
  readSpeakingSprintProgress,
  recordSpeakingSentenceCheckin,
  recordWhQuestionResult,
  type SpeakingSentenceItem,
  type SpeakingSprintProgress,
  type SpeakingTermFilter,
  type WhSprintQuestion
} from '../englishSpeakingSprint';

const props = defineProps<{
  childId?: string;
  vocabItems?: EnglishVocabItem[];
  initialMode?: 'speaking' | 'wh-sprint';
}>();

const emit = defineEmits<{
  'toggle-vocab': [payload: { en: string; zh: string; source?: string }];
}>();

const MAX_RECORD_SECONDS = 15;
const WH_ROUND_SIZE = 8;

// ==================== 双模式页内切换与持久化进度 ====================
const activeMode = ref<'speaking' | 'wh-sprint'>(props.initialMode ?? 'speaking');
const progress = ref<SpeakingSprintProgress>(readSpeakingSprintProgress(props.childId));

// ==================== Web Speech en-US 安全封装（支持 0.85x / 1.0x） ====================
const speechSupported = computed(
  () =>
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
);
const speechRate = ref<0.85 | 1>(0.85);
const speakingKey = ref('');
const speechNotice = ref('');
let speechSeq = 0;

function stopSpeech() {
  speechSeq += 1;
  speakingKey.value = '';
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // 忽略部分浏览器清理异常
    }
  }
}

function speakEnglishText(key: string, text: string, rate: number = speechRate.value) {
  speechNotice.value = '';
  const clean = text.trim();
  if (!clean) return;
  if (speakingKey.value === key) {
    stopSpeech();
    return;
  }
  stopPlaybackAudio();
  stopSpeech();
  if (!speechSupported.value) {
    speechNotice.value = '当前浏览器暂不支持英语语音示范，可直接对照重音口诀大声跟读。';
    return;
  }
  const seq = speechSeq;
  try {
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = 'en-US';
    utterance.rate = rate;
    speakingKey.value = key;
    utterance.onend = () => {
      if (seq === speechSeq) speakingKey.value = '';
    };
    utterance.onerror = () => {
      if (seq === speechSeq) {
        speakingKey.value = '';
        speechNotice.value = '语音朗读暂未就绪，请稍后再试一次。';
      }
    };
    window.speechSynthesis.speak(utterance);
  } catch {
    if (seq === speechSeq) {
      speakingKey.value = '';
      speechNotice.value = '语音朗读暂未就绪，请稍后再试一次。';
    }
  }
}

// ==================== 本地录音对比（MediaRecorder + 严格资源释放 + 优雅降级） ====================
const recorderSupported = computed(
  () =>
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function') &&
    typeof MediaRecorder !== 'undefined'
);
const micFallbackMode = ref(false);
const micNotice = ref('');
const isRecording = ref(false);
const isRequestingMic = ref(false);
const recordingSeconds = ref(0);
const recordedDuration = ref(0);
const recordingUrl = ref('');
const isPlayingRecording = ref(false);

let activeStream: MediaStream | null = null;
let activeRecorder: MediaRecorder | null = null;
let recordedChunks: BlobPart[] = [];
let recordTickTimer: ReturnType<typeof setInterval> | null = null;
let recordStopTimer: ReturnType<typeof setTimeout> | null = null;
let discardPendingBlob = false;
let playbackAudio: HTMLAudioElement | null = null;
let recordSessionToken = 0;
let isUnmounted = false;

function clearRecordTimers() {
  if (recordTickTimer !== null) {
    clearInterval(recordTickTimer);
    recordTickTimer = null;
  }
  if (recordStopTimer !== null) {
    clearTimeout(recordStopTimer);
    recordStopTimer = null;
  }
}

function stopActiveMediaTracks() {
  if (!activeStream) return;
  try {
    activeStream.getTracks().forEach((track) => {
      try {
        track.stop();
      } catch {
        // 忽略单轨道停止异常
      }
    });
  } catch {
    // 忽略轨道遍历异常
  }
  activeStream = null;
}

function stopPlaybackAudio() {
  isPlayingRecording.value = false;
  if (!playbackAudio) return;
  try {
    playbackAudio.onended = null;
    playbackAudio.onerror = null;
    playbackAudio.pause();
    playbackAudio.currentTime = 0;
    playbackAudio.src = '';
  } catch {
    // 忽略清理异常
  }
  playbackAudio = null;
}

function revokeRecordingObjectUrl() {
  if (!recordingUrl.value) return;
  try {
    URL.revokeObjectURL(recordingUrl.value);
  } catch {
    // 忽略释放异常
  }
  recordingUrl.value = '';
  recordedDuration.value = 0;
}

function cleanupRecordingResources() {
  recordSessionToken += 1;
  discardPendingBlob = true;
  clearRecordTimers();
  isRecording.value = false;
  isRequestingMic.value = false;
  recordingSeconds.value = 0;

  if (activeRecorder) {
    const rec = activeRecorder;
    activeRecorder = null;
    rec.ondataavailable = null;
    rec.onstop = null;
    rec.onerror = null;
    try {
      if (rec.state !== 'inactive') {
        rec.stop();
      }
    } catch {
      // 忽略停止异常
    }
  }

  stopActiveMediaTracks();
  stopPlaybackAudio();
  revokeRecordingObjectUrl();
  recordedChunks = [];
}

async function startLocalRecording() {
  if (isRequestingMic.value) return;
  micNotice.value = '';
  if (!recorderSupported.value) {
    micFallbackMode.value = true;
    micNotice.value =
      '当前浏览器暂不支持本地麦克风录音，已为你切换为「开口跟读自评打卡模式」。';
    return;
  }

  stopSpeech();
  cleanupRecordingResources();
  const myToken = ++recordSessionToken;
  discardPendingBlob = false;

  const targetSentence = currentSentence.value;
  if (!targetSentence) return;

  isRequestingMic.value = true;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (isUnmounted || myToken !== recordSessionToken) {
      stream.getTracks().forEach((t) => t.stop());
      if (myToken === recordSessionToken) {
        isRequestingMic.value = false;
      }
      return;
    }

    isRequestingMic.value = false;
    activeStream = stream;
    recordedChunks = [];

    const recorder = new MediaRecorder(stream);
    activeRecorder = recorder;

    recorder.ondataavailable = (event: BlobEvent) => {
      if (event.data && event.data.size > 0) {
        recordedChunks.push(event.data);
      }
    };

    recorder.onerror = () => {
      if (isUnmounted || myToken !== recordSessionToken) return;
      cleanupRecordingResources();
      micFallbackMode.value = true;
      micNotice.value = '录音设备暂不可用，已切换为「开口跟读自评打卡模式」。';
    };

    recorder.onstop = () => {
      clearRecordTimers();
      isRecording.value = false;
      const finalDuration = Math.max(1, recordingSeconds.value);
      stopActiveMediaTracks();
      activeRecorder = null;

      if (isUnmounted || myToken !== recordSessionToken || discardPendingBlob || recordedChunks.length === 0) {
        recordedChunks = [];
        return;
      }

      const mimeType = recorder.mimeType || 'audio/webm';
      const blob = new Blob(recordedChunks, { type: mimeType });
      recordedChunks = [];
      revokeRecordingObjectUrl();
      recordingUrl.value = URL.createObjectURL(blob);
      recordedDuration.value = finalDuration;

      completeSentenceCheckin(targetSentence.id, '录音对比已完成，打卡 +1！');
    };

    recorder.start();
    isRecording.value = true;
    recordingSeconds.value = 0;
    micFallbackMode.value = false;

    recordTickTimer = setInterval(() => {
      recordingSeconds.value = Math.min(MAX_RECORD_SECONDS, recordingSeconds.value + 1);
    }, 1000);

    recordStopTimer = setTimeout(() => {
      stopLocalRecording();
    }, MAX_RECORD_SECONDS * 1000);
  } catch {
    if (isUnmounted || myToken !== recordSessionToken) return;
    cleanupRecordingResources();
    micFallbackMode.value = true;
    micNotice.value =
      '未开启麦克风权限或设备忙碌，已无缝切换为「开口跟读自评打卡模式」——大声朗读 2 遍同样可以打卡！';
  }
}

function stopLocalRecording() {
  clearRecordTimers();
  if (activeRecorder && activeRecorder.state !== 'inactive') {
    try {
      activeRecorder.stop();
    } catch {
      cleanupRecordingResources();
    }
  } else {
    isRecording.value = false;
    stopActiveMediaTracks();
  }
}

function togglePlayMyRecording() {
  if (!recordingUrl.value) return;
  if (isPlayingRecording.value) {
    stopPlaybackAudio();
    return;
  }
  stopSpeech();
  stopPlaybackAudio();
  try {
    const audio = new Audio(recordingUrl.value);
    playbackAudio = audio;
    isPlayingRecording.value = true;
    audio.onended = () => {
      stopPlaybackAudio();
    };
    audio.onerror = () => {
      stopPlaybackAudio();
      micNotice.value = '本地录音回放失败，可以点击「重录本句」再试一次。';
    };
    void audio.play().catch(() => {
      stopPlaybackAudio();
      micNotice.value = '浏览器限制自动回放，请再点一次「听我的录音」。';
    });
  } catch {
    stopPlaybackAudio();
    micNotice.value = '当前环境暂不支持回放本地录音，请使用自评打卡。';
  }
}

// ==================== 模式一：48 句原声跟读对比状态 ====================
const speakingTermFilter = ref<SpeakingTermFilter>('all');
const speakingUnitFilter = ref<number | 'all'>('all');
const onlyUnpracticed = ref(false);
const sessionPinnedSentenceId = ref<string>('');
const sentenceIndex = ref(0);
const sessionCheckinCount = ref(0);

const unitOptions: readonly (1 | 2 | 3 | 4 | 5 | 6)[] = [1, 2, 3, 4, 5, 6];

const practicedSet = computed(() => new Set(progress.value.practicedSentenceIds));
const practicedCount = computed(() => progress.value.practicedSentenceIds.length);
const totalSentenceCount = ENGLISH_SPEAKING_SENTENCES.length;

const filteredSentences = computed<SpeakingSentenceItem[]>(() => {
  const base = filterSpeakingSentences(speakingTermFilter.value, speakingUnitFilter.value);
  if (!onlyUnpracticed.value) return base;
  const pinnedId = sessionPinnedSentenceId.value;
  const remaining = base.filter(
    (item) => !practicedSet.value.has(item.id) || (pinnedId !== '' && item.id === pinnedId)
  );
  return remaining.length > 0 ? remaining : base;
});

const currentSentence = computed<SpeakingSentenceItem | undefined>(
  () => filteredSentences.value[sentenceIndex.value] ?? filteredSentences.value[0]
);

const isCurrentSentencePracticed = computed(() =>
  Boolean(currentSentence.value && practicedSet.value.has(currentSentence.value.id))
);

function setSpeakingTerm(term: SpeakingTermFilter) {
  if (speakingTermFilter.value === term) return;
  stopSpeech();
  cleanupRecordingResources();
  sessionPinnedSentenceId.value = '';
  speakingTermFilter.value = term;
  sentenceIndex.value = 0;
}

function setSpeakingUnit(unit: number | 'all') {
  if (speakingUnitFilter.value === unit) return;
  stopSpeech();
  cleanupRecordingResources();
  sessionPinnedSentenceId.value = '';
  speakingUnitFilter.value = unit;
  sentenceIndex.value = 0;
}

function toggleOnlyUnpracticed() {
  stopSpeech();
  cleanupRecordingResources();
  sessionPinnedSentenceId.value = '';
  onlyUnpracticed.value = !onlyUnpracticed.value;
  sentenceIndex.value = 0;
}

function jumpToSentence(idx: number) {
  if (idx < 0 || idx >= filteredSentences.value.length || idx === sentenceIndex.value) return;
  const target = filteredSentences.value[idx];
  if (!target) return;
  stopSpeech();
  cleanupRecordingResources();
  micNotice.value = '';
  if (sessionPinnedSentenceId.value) {
    sessionPinnedSentenceId.value = '';
    const resolvedIdx = filteredSentences.value.findIndex((item) => item.id === target.id);
    sentenceIndex.value = resolvedIdx >= 0 ? resolvedIdx : 0;
    return;
  }
  sentenceIndex.value = idx;
}

function goPrevSentence() {
  if (sentenceIndex.value <= 0) return;
  jumpToSentence(sentenceIndex.value - 1);
}

function goNextSentence() {
  if (sentenceIndex.value >= filteredSentences.value.length - 1) return;
  jumpToSentence(sentenceIndex.value + 1);
}

function completeSentenceCheckin(sentenceId: string, toastMessage: string) {
  if (onlyUnpracticed.value) {
    sessionPinnedSentenceId.value = sentenceId;
  }
  const already = practicedSet.value.has(sentenceId);
  progress.value = recordSpeakingSentenceCheckin(props.childId, sentenceId, localDate());
  if (!already) {
    sessionCheckinCount.value += 1;
  }
  triggerStarMoment({ tier: 'tap', message: toastMessage });
  if (progress.value.practicedSentenceIds.length >= 3 || sessionCheckinCount.value >= 2) {
    markCrossAppTaskDone(props.childId, 'english-lab', localDate());
  }
}

function selfCheckinCurrentSentence() {
  const item = currentSentence.value;
  if (!item) return;
  completeSentenceCheckin(item.id, '开口跟读 2 遍打卡成功！');
}

// ==================== 模式二：24 题考场易混问句速刷状态 ====================
const whTermFilter = ref<SpeakingTermFilter>('all');
const whDeck = ref<WhSprintQuestion[]>(pickWhSprintDeck('all', WH_ROUND_SIZE));
const whIndex = ref(0);
const whAnswers = ref<Record<string, number>>({});
const whRetryWrongIds = ref<string[] | null>(null);
const whShowSummary = ref(false);
const whRoundRecorded = ref(false);

const whActiveList = computed<WhSprintQuestion[]>(() => {
  if (!whRetryWrongIds.value) return whDeck.value;
  const set = new Set(whRetryWrongIds.value);
  const subset = whDeck.value.filter((q) => set.has(q.id));
  return subset.length > 0 ? subset : whDeck.value;
});

const currentWh = computed<WhSprintQuestion | undefined>(
  () => whActiveList.value[whIndex.value] ?? whActiveList.value[0]
);

const currentWhPicked = computed<number | undefined>(() =>
  currentWh.value ? whAnswers.value[currentWh.value.id] : undefined
);

const currentWhCategoryMeta = computed(() =>
  currentWh.value ? getWhCategoryMeta(currentWh.value.category) : null
);

const whMasteredCount = computed(() => progress.value.masteredWhIds.length);
const whTotalCount = ENGLISH_WH_SPRINT_BANK.length;

const whRoundStats = computed(() => {
  let answered = 0;
  let correct = 0;
  const wrongIds: string[] = [];
  for (const q of whDeck.value) {
    const picked = whAnswers.value[q.id];
    if (picked !== undefined) {
      answered += 1;
      if (picked === q.correctIndex) correct += 1;
      else wrongIds.push(q.id);
    }
  }
  return {
    answered,
    correct,
    wrongIds,
    total: whDeck.value.length
  };
});

function startNewWhRound(nextTerm: SpeakingTermFilter = whTermFilter.value) {
  stopSpeech();
  speechNotice.value = '';
  whTermFilter.value = nextTerm;
  whDeck.value = pickWhSprintDeck(nextTerm, WH_ROUND_SIZE);
  whIndex.value = 0;
  whAnswers.value = {};
  whRetryWrongIds.value = null;
  whShowSummary.value = false;
  whRoundRecorded.value = false;
}

function pickWhOption(question: WhSprintQuestion, optionIndex: number) {
  if (whAnswers.value[question.id] !== undefined) return;
  whAnswers.value = {
    ...whAnswers.value,
    [question.id]: optionIndex
  };
  const isRight = optionIndex === question.correctIndex;
  progress.value = recordWhQuestionResult(props.childId, question.id, isRight, localDate());
  if (isRight) {
    triggerStarMoment({ tier: 'tap', message: '易混问句一眼秒杀！' });
  }

  const allDone =
    whActiveList.value.length > 0 &&
    whActiveList.value.every((q) => whAnswers.value[q.id] !== undefined);
  if (allDone && !whRoundRecorded.value) {
    whRoundRecorded.value = true;
    progress.value = markWhRoundCompleted(props.childId, localDate());
    if (whRoundStats.value.correct >= Math.ceil(whDeck.value.length * 0.6)) {
      markCrossAppTaskDone(props.childId, 'english-lab', localDate());
    }
  }
}

function jumpToWhQuestion(idx: number) {
  if (idx < 0 || idx >= whActiveList.value.length || idx === whIndex.value) return;
  stopSpeech();
  whIndex.value = idx;
}

function goNextWhQuestion() {
  stopSpeech();
  if (whIndex.value < whActiveList.value.length - 1) {
    whIndex.value += 1;
  } else {
    whShowSummary.value = true;
    if (whRoundStats.value.correct >= Math.ceil(whDeck.value.length * 0.6)) {
      markCrossAppTaskDone(props.childId, 'english-lab', localDate());
    }
    triggerStarMoment({
      tier: 'task',
      message:
        whRoundStats.value.wrongIds.length === 0
          ? `易混问句速刷满分通关（${whRoundStats.value.correct}/${whRoundStats.value.total}）！`
          : `完成本轮易混问句速刷（答对 ${whRoundStats.value.correct}/${whRoundStats.value.total} 题）！`
    });
  }
}

function retryWhWrongQuestions() {
  const wrong = whRoundStats.value.wrongIds;
  if (wrong.length === 0) return;
  stopSpeech();
  const next = { ...whAnswers.value };
  for (const id of wrong) delete next[id];
  whAnswers.value = next;
  whRetryWrongIds.value = [...wrong];
  whIndex.value = 0;
  whShowSummary.value = false;
}

// ==================== 模式切换、生词宝盒与生命周期清理 ====================
function switchMode(next: 'speaking' | 'wh-sprint') {
  if (activeMode.value === next) return;
  stopSpeech();
  cleanupRecordingResources();
  sessionPinnedSentenceId.value = '';
  speechNotice.value = '';
  micNotice.value = '';
  activeMode.value = next;
}

function isInVocab(word: string): boolean {
  return hasVocabItem(props.vocabItems ?? [], word);
}

function handleVisibilityChange() {
  if (typeof document !== 'undefined' && document.hidden) {
    stopSpeech();
    if (isRecording.value || isRequestingMic.value) {
      cleanupRecordingResources();
    } else {
      stopPlaybackAudio();
    }
  }
}

function handlePageHide() {
  stopSpeech();
  cleanupRecordingResources();
}

onMounted(() => {
  if (!recorderSupported.value) {
    micFallbackMode.value = true;
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', handlePageHide);
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }
});

onBeforeUnmount(() => {
  isUnmounted = true;
  stopSpeech();
  cleanupRecordingResources();
  if (typeof window !== 'undefined') {
    window.removeEventListener('pagehide', handlePageHide);
  }
  if (typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', handleVisibilityChange);
  }
});

watch(
  () => props.childId,
  (nextId) => {
    stopSpeech();
    cleanupRecordingResources();
    sessionPinnedSentenceId.value = '';
    progress.value = readSpeakingSprintProgress(nextId);
    sessionCheckinCount.value = 0;
    sentenceIndex.value = 0;
    startNewWhRound(whTermFilter.value);
  }
);
</script>

<template>
  <section class="v16-ss-lab" aria-label="48 句原声跟读对比与考场易混问句速刷">
    <!-- 顶部双模式切换卡 -->
    <section class="panel v16-ss-header" aria-label="口语跟读与易混问句模式切换">
      <div class="v16-ss-header-top">
        <div>
          <span class="v16-ss-pill">PEP 4A+4B 期末口语 &amp; 问句冲刺 · 本地对比绝不上传</span>
          <h2 class="v16-ss-title">48 句高频原声跟读对比 &amp; 考场易混问句速刷</h2>
        </div>
        <div class="v16-ss-kpi-row">
          <span class="v16-ss-kpi is-mint">跟读打卡 {{ practicedCount }}/{{ totalSentenceCount }}</span>
          <span class="v16-ss-kpi">问句掌握 {{ whMasteredCount }}/{{ whTotalCount }}</span>
        </div>
      </div>

      <div class="v16-ss-mode-switch" role="tablist" aria-label="专项模式切换">
        <button
          type="button"
          role="tab"
          class="v16-ss-mode-btn"
          :class="{ active: activeMode === 'speaking' }"
          :aria-selected="activeMode === 'speaking'"
          @click="switchMode('speaking')"
        >
          <span>🎙️ 48 句原声跟读对比</span>
          <small>{{ practicedCount }}/{{ totalSentenceCount }}</small>
        </button>
        <button
          type="button"
          role="tab"
          class="v16-ss-mode-btn"
          :class="{ active: activeMode === 'wh-sprint' }"
          :aria-selected="activeMode === 'wh-sprint'"
          @click="switchMode('wh-sprint')"
        >
          <span>⚡ 考场易混问句速刷（每轮 8 题）</span>
          <small>{{ whMasteredCount }}/{{ whTotalCount }}</small>
        </button>
      </div>
    </section>

    <p v-if="speechNotice" class="v16-ss-notice" role="status">{{ speechNotice }}</p>

    <!-- ==================== 模式一：48 句原声跟读对比 ==================== -->
    <template v-if="activeMode === 'speaking'">
      <section class="panel v16-ss-filter-card" aria-label="48 句筛选">
        <div class="v16-ss-chip-row" role="group" aria-label="按学期筛选句子">
          <button
            type="button"
            class="v16-ss-chip"
            :class="{ active: speakingTermFilter === 'all' }"
            :aria-pressed="speakingTermFilter === 'all'"
            @click="setSpeakingTerm('all')"
          >
            全部 4A+4B（48 句）
          </button>
          <button
            type="button"
            class="v16-ss-chip"
            :class="{ active: speakingTermFilter === '4A' }"
            :aria-pressed="speakingTermFilter === '4A'"
            @click="setSpeakingTerm('4A')"
          >
            4A 上册（24 句）
          </button>
          <button
            type="button"
            class="v16-ss-chip"
            :class="{ active: speakingTermFilter === '4B' }"
            :aria-pressed="speakingTermFilter === '4B'"
            @click="setSpeakingTerm('4B')"
          >
            4B 下册（24 句）
          </button>
          <button
            type="button"
            class="v16-ss-chip is-toggle"
            :class="{ active: onlyUnpracticed }"
            :aria-pressed="onlyUnpracticed"
            @click="toggleOnlyUnpracticed"
          >
            {{ onlyUnpracticed ? '✓ 仅看未打卡句' : '筛：只看未打卡' }}
          </button>
        </div>

        <div class="v16-ss-chip-row" role="group" aria-label="按单元筛选句子">
          <button
            type="button"
            class="v16-ss-chip is-compact"
            :class="{ active: speakingUnitFilter === 'all' }"
            :aria-pressed="speakingUnitFilter === 'all'"
            @click="setSpeakingUnit('all')"
          >
            全部单元
          </button>
          <button
            v-for="u in unitOptions"
            :key="u"
            type="button"
            class="v16-ss-chip is-compact"
            :class="{ active: speakingUnitFilter === u }"
            :aria-pressed="speakingUnitFilter === u"
            @click="setSpeakingUnit(u)"
          >
            Unit {{ u }}
          </button>
        </div>
      </section>

      <section v-if="currentSentence" class="panel v16-ss-stage" aria-live="polite">
        <div class="v16-ss-stage-meta">
          <div class="v16-ss-badges">
            <span class="v16-ss-unit-badge">{{ currentSentence.unitLabel }}</span>
            <span class="v16-ss-scene-badge">{{ currentSentence.sceneTag }}</span>
            <span v-if="isCurrentSentencePracticed" class="v16-ss-done-badge">✅ 已打卡</span>
          </div>
          <div class="v16-ss-nav-counter">
            <strong>第 {{ sentenceIndex + 1 }} / {{ filteredSentences.length }} 句</strong>
            <button
              type="button"
              class="book-quick-btn v16-ss-vocab-btn"
              :class="{ done: isInVocab(currentSentence.vocabTarget.en) }"
              :aria-pressed="isInVocab(currentSentence.vocabTarget.en)"
              @click="
                emit('toggle-vocab', {
                  en: currentSentence.vocabTarget.en,
                  zh: currentSentence.vocabTarget.zh,
                  source: `48句跟读 · ${currentSentence.unitLabel}`
                })
              "
            >
              <Check v-if="isInVocab(currentSentence.vocabTarget.en)" :size="15" aria-hidden="true" />
              <BookmarkPlus v-else :size="15" aria-hidden="true" />
              <span>{{ isInVocab(currentSentence.vocabTarget.en) ? '已收宝盒' : '+ 宝盒' }}</span>
            </button>
          </div>
        </div>

        <!-- 大字清晰句子展示区 -->
        <div class="v16-ss-sentence-box">
          <p class="v16-ss-en">{{ currentSentence.en }}</p>
          <p class="v16-ss-zh">{{ currentSentence.zh }}</p>
          <div class="v16-ss-stress-tip">
            <strong>💡 重音 / 连读 / 语调口诀：</strong>
            <span>{{ currentSentence.stressTip }}</span>
          </div>
        </div>

        <!-- 左右对比区：原声示范 vs 本地跟读录音 -->
        <div class="v16-ss-compare-grid">
          <!-- 左卡：原声示范 -->
          <div class="v16-ss-action-card is-demo">
            <div class="v16-ss-card-head">
              <strong>🔊 听原声示范（en-US）</strong>
              <div class="v16-ss-rate-group" role="group" aria-label="语速切换">
                <button
                  type="button"
                  class="v16-ss-rate-btn"
                  :class="{ active: speechRate === 0.85 }"
                  :aria-pressed="speechRate === 0.85"
                  @click="speechRate = 0.85"
                >
                  0.85x 慢速
                </button>
                <button
                  type="button"
                  class="v16-ss-rate-btn"
                  :class="{ active: speechRate === 1 }"
                  :aria-pressed="speechRate === 1"
                  @click="speechRate = 1"
                >
                  1.0x 常速
                </button>
              </div>
            </div>
            <p class="v16-ss-card-hint">
              先用 0.85x 听清重音和连读，再用 1.0x 挑战考场自然语速。
            </p>
            <button
              type="button"
              class="button v16-ss-main-btn"
              :class="{ 'is-speaking': speakingKey === currentSentence.id }"
              @click="speakEnglishText(currentSentence.id, currentSentence.en, speechRate)"
            >
              <VolumeX v-if="speakingKey === currentSentence.id" :size="18" aria-hidden="true" />
              <Volume2 v-else :size="18" aria-hidden="true" />
              <span>
                {{
                  speakingKey === currentSentence.id
                    ? '停止原声示范'
                    : `🔊 听示范（${speechRate === 0.85 ? '0.85x 慢速' : '1.0x 常速'}）`
                }}
              </span>
            </button>
          </div>

          <!-- 右卡：本地跟读录音对比（绝不上传） / 自评降级 -->
          <div class="v16-ss-action-card is-record">
            <div class="v16-ss-card-head">
              <strong>🎙️ 录制我的跟读（本地对比，绝不上传）</strong>
              <span v-if="isRecording" class="v16-ss-rec-timer" role="status">
                🔴 {{ String(recordingSeconds).padStart(2, '0') }}s / {{ MAX_RECORD_SECONDS }}s
              </span>
              <span v-else-if="recordingUrl" class="v16-ss-rec-ready">
                ✓ 已录 {{ recordedDuration }}s
              </span>
            </div>

            <p v-if="micNotice" class="v16-ss-mic-notice" role="status">{{ micNotice }}</p>
            <p v-else class="v16-ss-card-hint">
              最长可录 15 秒，仅存于当前页面内存供左右对比听音，切句或离开自动清理释放。
            </p>

            <div class="v16-ss-rec-controls">
              <template v-if="isRecording">
                <button
                  type="button"
                  class="button v16-ss-stop-btn"
                  @click="stopLocalRecording"
                >
                  <Square :size="17" aria-hidden="true" />
                  <span>⏹️ 停止录音并生成对比</span>
                </button>
              </template>

              <template v-else-if="recordingUrl">
                <button
                  type="button"
                  class="button v16-ss-play-btn"
                  @click="togglePlayMyRecording"
                >
                  <Square v-if="isPlayingRecording" :size="17" aria-hidden="true" />
                  <Play v-else :size="17" aria-hidden="true" />
                  <span>{{ isPlayingRecording ? '停止回放我的录音' : '▶️ 听我的录音（对比原声）' }}</span>
                </button>
                <button
                  type="button"
                  class="button secondary v16-ss-sub-btn"
                  :disabled="isRequestingMic"
                  @click="startLocalRecording"
                >
                  <RotateCcw :size="16" aria-hidden="true" />
                  <span>{{ isRequestingMic ? '请求权限中…' : '重录本句' }}</span>
                </button>
              </template>

              <template v-else-if="!micFallbackMode">
                <button
                  type="button"
                  class="button v16-ss-rec-btn"
                  :disabled="isRequestingMic"
                  @click="startLocalRecording"
                >
                  <Mic :size="18" aria-hidden="true" />
                  <span>{{ isRequestingMic ? '🎙️ 正在请求麦克风权限…' : '🎙️ 开始录制我的跟读（15 秒内）' }}</span>
                </button>
              </template>

              <button
                type="button"
                class="v16-ss-checkin-btn"
                :class="{
                  'is-primary-fallback': micFallbackMode && !recordingUrl,
                  'is-done': isCurrentSentencePracticed
                }"
                @click="selfCheckinCurrentSentence"
              >
                <CheckCircle2 :size="17" aria-hidden="true" />
                <span>
                  {{
                    isCurrentSentencePracticed
                      ? '✅ 本句已完成跟读打卡'
                      : '✅ 我已开口跟读 2 遍（自评打卡）'
                  }}
                </span>
              </button>
            </div>
          </div>
        </div>

        <!-- 句间切换与快捷索引 -->
        <div class="v16-ss-pager">
          <button
            type="button"
            class="button secondary v16-ss-nav-btn"
            :disabled="sentenceIndex <= 0"
            @click="goPrevSentence"
          >
            <ChevronLeft :size="18" aria-hidden="true" />
            <span>上一句</span>
          </button>

          <div class="v16-ss-dots" role="group" aria-label="快捷切换句子">
            <button
              v-for="(item, idx) in filteredSentences"
              :key="item.id"
              type="button"
              class="v16-ss-dot"
              :class="{
                current: idx === sentenceIndex,
                practiced: practicedSet.has(item.id)
              }"
              :aria-label="'第 ' + (idx + 1) + ' 句'"
              @click="jumpToSentence(idx)"
            >
              {{ idx + 1 }}
            </button>
          </div>

          <button
            type="button"
            class="button v16-ss-nav-btn"
            :disabled="sentenceIndex >= filteredSentences.length - 1"
            @click="goNextSentence"
          >
            <span>下一句</span>
            <ChevronRight :size="18" aria-hidden="true" />
          </button>
        </div>
      </section>
    </template>

    <!-- ==================== 模式二：24 题考场易混问句速刷 ==================== -->
    <template v-else>
      <section class="panel v16-ss-filter-card" aria-label="易混问句学期筛选">
        <div class="v16-ss-wh-top">
          <div class="v16-ss-chip-row" role="group" aria-label="按学期筛选易混问句">
            <button
              type="button"
              class="v16-ss-chip"
              :class="{ active: whTermFilter === 'all' }"
              :aria-pressed="whTermFilter === 'all'"
              @click="startNewWhRound('all')"
            >
              全部 4A+4B（8 大类 · 24 题）
            </button>
            <button
              type="button"
              class="v16-ss-chip"
              :class="{ active: whTermFilter === '4A' }"
              :aria-pressed="whTermFilter === '4A'"
              @click="startNewWhRound('4A')"
            >
              4A 上册（9 题）
            </button>
            <button
              type="button"
              class="v16-ss-chip"
              :class="{ active: whTermFilter === '4B' }"
              :aria-pressed="whTermFilter === '4B'"
              @click="startNewWhRound('4B')"
            >
              4B 下册（15 题）
            </button>
          </div>

          <button
            type="button"
            class="button secondary v16-ss-redraw-btn"
            @click="startNewWhRound(whTermFilter)"
          >
            <Sparkles :size="16" aria-hidden="true" />
            <span>重抽 8 题新速刷</span>
          </button>
        </div>
      </section>

      <!-- 轮次总结 -->
      <section v-if="whShowSummary" class="panel v16-ss-summary" aria-live="polite">
        <h3>
          {{
            whRoundStats.wrongIds.length === 0
              ? '🌟 太棒了！本轮 8 道易混问句全部一眼秒杀！'
              : `本轮完成：答对 ${whRoundStats.correct} / ${whRoundStats.total} 题`
          }}
        </h3>
        <p>
          累计已掌握 {{ whMasteredCount }} / {{ whTotalCount }} 道高频疑问词/一般疑问句考题。考试时先圈开头疑问词（What time / What colour / Whose / How much / How many / Where），1 秒锁定答句绝不看串！
        </p>
        <div class="v16-ss-summary-actions">
          <button
            v-if="whRoundStats.wrongIds.length > 0"
            type="button"
            class="button"
            @click="retryWhWrongQuestions"
          >
            <RotateCcw :size="16" aria-hidden="true" />
            <span>只重刷本轮错题（{{ whRoundStats.wrongIds.length }} 题）</span>
          </button>
          <button
            type="button"
            class="button secondary"
            @click="startNewWhRound(whTermFilter)"
          >
            <Sparkles :size="16" aria-hidden="true" />
            <span>再来一轮 8 题速刷</span>
          </button>
        </div>
      </section>

      <!-- 做题主区（严格防剧透：答题前不显示疑问词口诀、中文对照与朗读完整问答） -->
      <section v-else-if="currentWh" class="panel v16-ss-wh-card" aria-live="polite">
        <div class="v16-ss-stage-meta">
          <div class="v16-ss-badges">
            <span class="v16-ss-unit-badge">{{ currentWh.unitLabel }}</span>
            <span class="v16-ss-scene-badge">
              {{ currentWh.direction === 'q-to-a' ? '看问句 → 选答句' : '看答句 → 反推问句' }}
            </span>
            <strong>
              {{ whRetryWrongIds ? '错题重刷 · ' : '' }}第 {{ whIndex + 1 }} / {{ whActiveList.length }} 题
            </strong>
          </div>

          <div class="v16-ss-dots" role="group" aria-label="速刷题号切换">
            <button
              v-for="(q, idx) in whActiveList"
              :key="q.id"
              type="button"
              class="v16-ss-dot"
              :class="{
                current: idx === whIndex,
                practiced: whAnswers[q.id] === q.correctIndex,
                wrong: whAnswers[q.id] !== undefined && whAnswers[q.id] !== q.correctIndex
              }"
              :aria-label="'第 ' + (idx + 1) + ' 题'"
              @click="jumpToWhQuestion(idx)"
            >
              {{ idx + 1 }}
            </button>
          </div>
        </div>

        <div class="v16-ss-wh-prompt-box">
          <span class="v16-ss-wh-instruction">
            {{
              currentWh.direction === 'q-to-a'
                ? '根据下面的英文问句，选出最匹配的答句：'
                : '根据下面的英文答句，反推最正确的问句：'
            }}
          </span>
          <p class="v16-ss-wh-en">{{ currentWh.promptEn }}</p>
        </div>

        <div class="v16-ss-options-grid" role="group" aria-label="易混问句四个选项">
          <button
            v-for="(opt, optIdx) in currentWh.options"
            :key="`${currentWh.id}-${optIdx}`"
            type="button"
            class="v16-ss-option-btn"
            :class="{
              'is-correct': currentWhPicked !== undefined && optIdx === currentWh.correctIndex,
              'is-wrong': currentWhPicked === optIdx && optIdx !== currentWh.correctIndex
            }"
            :disabled="currentWhPicked !== undefined"
            @click="pickWhOption(currentWh, optIdx)"
          >
            <span class="v16-ss-opt-letter">{{ String.fromCharCode(65 + optIdx) }}</span>
            <span class="v16-ss-opt-text">{{ opt }}</span>
          </button>
        </div>

        <!-- 作答后即时反馈区 -->
        <div
          v-if="currentWhPicked !== undefined"
          class="v16-ss-feedback"
          :class="currentWhPicked === currentWh.correctIndex ? 'is-good' : 'is-warn'"
          role="status"
        >
          <div class="v16-ss-feedback-head">
            <strong>
              {{
                currentWhPicked === currentWh.correctIndex
                  ? '✅ 秒杀答对！疑问词抓得非常准！'
                  : `💡 正确答案是 ${String.fromCharCode(65 + currentWh.correctIndex)}. ${currentWh.options[currentWh.correctIndex]}`
              }}
            </strong>
            <span v-if="currentWhCategoryMeta" class="v16-ss-cat-pill">
              {{ currentWhCategoryMeta.label }}
            </span>
          </div>

          <p class="v16-ss-feedback-zh"><strong>📘 中文释义：</strong>{{ currentWh.zhPair }}</p>
          <p class="v16-ss-feedback-tip"><strong>⚡ 疑问词秒杀口诀：</strong>{{ currentWh.whTip }}</p>

          <div class="v16-ss-feedback-actions">
            <button
              type="button"
              class="button secondary v16-ss-mini-btn"
              :class="{ 'is-speaking': speakingKey === currentWh.id }"
              @click="speakEnglishText(currentWh.id, currentWh.audioQa, 0.9)"
            >
              <VolumeX v-if="speakingKey === currentWh.id" :size="16" aria-hidden="true" />
              <Volume2 v-else :size="16" aria-hidden="true" />
              <span>{{ speakingKey === currentWh.id ? '停止朗读' : '🔊 朗读问答' }}</span>
            </button>

            <button
              type="button"
              class="book-quick-btn v16-ss-mini-btn"
              :class="{ done: isInVocab(currentWh.vocabTarget.en) }"
              :aria-pressed="isInVocab(currentWh.vocabTarget.en)"
              @click="
                emit('toggle-vocab', {
                  en: currentWh.vocabTarget.en,
                  zh: currentWh.vocabTarget.zh,
                  source: `易混问句 · ${currentWh.unitLabel}`
                })
              "
            >
              <Check v-if="isInVocab(currentWh.vocabTarget.en)" :size="15" aria-hidden="true" />
              <BookmarkPlus v-else :size="15" aria-hidden="true" />
              <span>{{ isInVocab(currentWh.vocabTarget.en) ? '已收宝盒' : '+ 收进生词宝盒' }}</span>
            </button>

            <button type="button" class="button v16-ss-next-btn" @click="goNextWhQuestion">
              <span>{{ whIndex < whActiveList.length - 1 ? '下一题 →' : '查看本轮成绩' }}</span>
            </button>
          </div>
        </div>
      </section>
    </template>
  </section>
</template>

<style scoped>
.v16-ss-lab {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.v16-ss-header,
.v16-ss-filter-card,
.v16-ss-stage,
.v16-ss-wh-card,
.v16-ss-summary {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 20px;
}

.v16-ss-header-top,
.v16-ss-stage-meta,
.v16-ss-wh-top,
.v16-ss-card-head,
.v16-ss-feedback-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
}

.v16-ss-pill,
.v16-ss-unit-badge,
.v16-ss-cat-pill {
  display: inline-flex;
  align-items: center;
  padding: 4px 12px;
  border-radius: 999px;
  background: #e4f5ff;
  color: #075985;
  font-size: 12px;
  font-weight: 800;
}

.v16-ss-scene-badge {
  display: inline-flex;
  align-items: center;
  padding: 4px 11px;
  border-radius: 999px;
  background: #f0fdf4;
  color: #065f46;
  font-size: 12px;
  font-weight: 800;
}

.v16-ss-done-badge {
  display: inline-flex;
  align-items: center;
  padding: 4px 10px;
  border-radius: 999px;
  background: #dcfce7;
  color: #166534;
  font-size: 12px;
  font-weight: 800;
}

.v16-ss-title {
  margin: 6px 0 0;
  font-size: 20px;
  color: var(--star-ink, #1e2d48);
}

.v16-ss-kpi-row,
.v16-ss-badges,
.v16-ss-nav-counter {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.v16-ss-kpi {
  padding: 6px 12px;
  border-radius: 999px;
  background: #eef6ff;
  color: #075985;
  font-size: 13px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}

.v16-ss-kpi.is-mint {
  background: #e4fbf2;
  color: #065f46;
}

.v16-ss-mode-switch {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.v16-ss-mode-btn {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 48px;
  padding: 10px 16px;
  border-radius: 16px;
  border: 1.5px solid rgba(116, 174, 222, 0.28);
  background: var(--en-card-glass, rgba(255, 255, 255, 0.94));
  color: var(--star-ink-muted, #4b5f82);
  font-size: 15px;
  font-weight: 800;
  cursor: pointer;
  text-align: left;
}

.v16-ss-mode-btn small {
  padding: 3px 9px;
  border-radius: 999px;
  background: #e4f4ff;
  color: #075985;
  font-size: 12px;
  white-space: nowrap;
  flex-shrink: 0;
}

.v16-ss-mode-btn.active {
  background: linear-gradient(135deg, #e4fbf2 0%, #e7f6ff 100%);
  border-color: #0d9488;
  color: var(--star-ink, #1e2d48);
  box-shadow: 0 6px 14px rgba(13, 148, 136, 0.14);
}

.v16-ss-notice,
.v16-ss-mic-notice {
  margin: 0;
  padding: 10px 14px;
  border-radius: 12px;
  background: #fff7ed;
  border: 1px solid rgba(217, 119, 6, 0.32);
  color: #92400e;
  font-size: 13px;
  line-height: 1.55;
  font-weight: 700;
}

.v16-ss-chip-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.v16-ss-chip {
  min-height: 40px;
  padding: 6px 14px;
  border-radius: 999px;
  border: 1.5px solid rgba(116, 174, 222, 0.28);
  background: #ffffff;
  color: var(--star-ink-muted, #4b5f82);
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
}

.v16-ss-chip.is-compact {
  min-height: 36px;
  padding: 5px 12px;
}

.v16-ss-chip.active {
  background: linear-gradient(135deg, #e4fbf2 0%, #e7f6ff 100%);
  border-color: #0d9488;
  color: #065f46;
}

.v16-ss-vocab-btn {
  min-height: 38px;
  padding: 0 12px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 13px;
}

.v16-ss-sentence-box {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 20px;
  border-radius: 18px;
  background: linear-gradient(135deg, #f0fdf8 0%, #f0f9ff 100%);
  border: 1.5px solid rgba(13, 148, 136, 0.22);
}

.v16-ss-en {
  margin: 0;
  font-size: 25px;
  line-height: 1.45;
  font-weight: 900;
  color: var(--star-ink, #1e2d48);
  letter-spacing: 0.01em;
}

.v16-ss-zh {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  color: var(--star-ink-muted, #4b5f82);
}

.v16-ss-stress-tip {
  padding: 10px 14px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.9);
  border: 1px solid rgba(13, 148, 136, 0.2);
  font-size: 14px;
  line-height: 1.6;
  color: var(--star-ink, #1e2d48);
}

.v16-ss-compare-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.v16-ss-action-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px;
  border-radius: 16px;
  background: #ffffff;
  border: 1.5px solid rgba(116, 174, 222, 0.24);
}

.v16-ss-action-card.is-demo {
  background: linear-gradient(135deg, #f4faff 0%, #ffffff 100%);
}

.v16-ss-action-card.is-record {
  background: linear-gradient(135deg, #f3fdf8 0%, #ffffff 100%);
}

.v16-ss-card-hint {
  margin: 0;
  font-size: 13px;
  line-height: 1.55;
  color: var(--star-ink-muted, #4b5f82);
}

.v16-ss-rate-group {
  display: inline-flex;
  gap: 6px;
}

.v16-ss-rate-btn {
  min-height: 32px;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid rgba(116, 174, 222, 0.34);
  background: #ffffff;
  color: var(--star-ink-muted, #4b5f82);
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
}

.v16-ss-rate-btn.active {
  background: #0d9488;
  border-color: #0d9488;
  color: #ffffff;
}

.v16-ss-rec-timer {
  padding: 4px 10px;
  border-radius: 999px;
  background: #fee2e2;
  color: #b91c1c;
  font-size: 12px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}

.v16-ss-rec-ready {
  padding: 4px 10px;
  border-radius: 999px;
  background: #dcfce7;
  color: #166534;
  font-size: 12px;
  font-weight: 800;
}

.v16-ss-rec-controls {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.v16-ss-main-btn,
.v16-ss-rec-btn,
.v16-ss-play-btn,
.v16-ss-stop-btn,
.v16-ss-sub-btn {
  min-height: 46px;
  gap: 6px;
}

.v16-ss-stop-btn {
  background: #dc2626;
  border-color: #b91c1c;
  color: #ffffff;
}

.v16-ss-checkin-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 44px;
  padding: 8px 14px;
  border-radius: 14px;
  border: 1.5px solid rgba(13, 148, 136, 0.34);
  background: #f0fdf8;
  color: #065f46;
  font-size: 14px;
  font-weight: 800;
  cursor: pointer;
}

.v16-ss-checkin-btn.is-primary-fallback {
  background: linear-gradient(135deg, #0d9488 0%, #0284c7 100%);
  border-color: #0d9488;
  color: #ffffff;
}

.v16-ss-checkin-btn.is-done {
  background: #dcfce7;
  border-color: #16a34a;
  color: #166534;
}

.v16-ss-pager {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  padding-top: 4px;
}

.v16-ss-nav-btn {
  min-height: 44px;
  gap: 4px;
}

.v16-ss-dots {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  max-width: 100%;
}

.v16-ss-dot {
  min-width: 34px;
  height: 34px;
  padding: 0 6px;
  border-radius: 10px;
  border: 1.5px solid rgba(116, 174, 222, 0.28);
  background: #ffffff;
  color: var(--star-ink-muted, #4b5f82);
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
  font-variant-numeric: tabular-nums;
}

.v16-ss-dot.practiced {
  background: #dcfce7;
  border-color: #16a34a;
  color: #166534;
}

.v16-ss-dot.wrong {
  background: #ffedd5;
  border-color: #d97706;
  color: #9a3412;
}

.v16-ss-dot.current {
  border-color: #0284c7;
  box-shadow: 0 0 0 2px rgba(2, 132, 199, 0.2);
  color: #075985;
}

/* ==================== 模式二：易混问句速刷样式 ==================== */
.v16-ss-redraw-btn {
  min-height: 40px;
  gap: 6px;
  white-space: nowrap;
}

.v16-ss-wh-prompt-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 18px;
  border-radius: 16px;
  background: linear-gradient(135deg, #f0f9ff 0%, #f0fdf8 100%);
  border: 1.5px solid rgba(116, 174, 222, 0.28);
}

.v16-ss-wh-instruction {
  font-size: 13px;
  font-weight: 800;
  color: var(--star-ink-muted, #4b5f82);
}

.v16-ss-wh-en {
  margin: 0;
  font-size: 22px;
  line-height: 1.45;
  font-weight: 900;
  color: var(--star-ink, #1e2d48);
}

.v16-ss-options-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.v16-ss-option-btn {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 54px;
  padding: 12px 14px;
  border-radius: 14px;
  border: 1.5px solid rgba(116, 174, 222, 0.32);
  background: #ffffff;
  color: var(--star-ink, #1e2d48);
  font-size: 15px;
  font-weight: 800;
  text-align: left;
  cursor: pointer;
}

.v16-ss-option-btn:hover:not(:disabled) {
  background: #f0f9ff;
  border-color: #0d9488;
}

.v16-ss-opt-letter {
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

.v16-ss-opt-text {
  min-width: 0;
  line-height: 1.45;
}

.v16-ss-option-btn.is-correct {
  background: #ecfdf5;
  border-color: #16a34a;
  color: #166534;
}

.v16-ss-option-btn.is-correct .v16-ss-opt-letter {
  background: #16a34a;
  color: #ffffff;
}

.v16-ss-option-btn.is-wrong {
  background: #fff7ed;
  border-color: #d97706;
  color: #9a3412;
}

.v16-ss-option-btn.is-wrong .v16-ss-opt-letter {
  background: #d97706;
  color: #ffffff;
}

.v16-ss-feedback {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px;
  border-radius: 16px;
  border: 1.5px solid rgba(5, 150, 105, 0.32);
  background: linear-gradient(135deg, #ecfdf5 0%, #f0f9ff 100%);
}

.v16-ss-feedback.is-warn {
  border-color: rgba(217, 119, 6, 0.38);
  background: linear-gradient(135deg, #fff7ed 0%, #fffbeb 100%);
}

.v16-ss-feedback-zh,
.v16-ss-feedback-tip {
  margin: 0;
  font-size: 14px;
  line-height: 1.6;
  color: var(--star-ink, #1e2d48);
}

.v16-ss-feedback-actions,
.v16-ss-summary-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding-top: 4px;
}

.v16-ss-mini-btn,
.v16-ss-next-btn {
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
}

/* ==================== 暖纸护眼模式适配（body.eye-care） ==================== */
:global(body.eye-care) .v16-ss-mode-btn,
:global(body.eye-care) .v16-ss-chip,
:global(body.eye-care) .v16-ss-action-card,
:global(body.eye-care) .v16-ss-dot,
:global(body.eye-care) .v16-ss-option-btn,
:global(body.eye-care) .v16-ss-rate-btn,
:global(body.eye-care) .v16-ss-stress-tip {
  background: #fcf7eb;
  border-color: rgba(122, 92, 50, 0.26);
  color: #34291d;
}

:global(body.eye-care) .v16-ss-sentence-box,
:global(body.eye-care) .v16-ss-wh-prompt-box {
  background: #f5eedb;
  border-color: rgba(122, 92, 50, 0.26);
}

:global(body.eye-care) .v16-ss-mode-btn.active,
:global(body.eye-care) .v16-ss-chip.active,
:global(body.eye-care) .v16-ss-dot.practiced,
:global(body.eye-care) .v16-ss-option-btn.is-correct,
:global(body.eye-care) .v16-ss-feedback,
:global(body.eye-care) .v16-ss-checkin-btn {
  background: #e7efde;
  border-color: #3b5e3f;
  color: #254129;
}

:global(body.eye-care) .v16-ss-rate-btn.active {
  background: #3b5e3f;
  border-color: #3b5e3f;
  color: #fdfbf5;
}

:global(body.eye-care) .v16-ss-option-btn.is-wrong,
:global(body.eye-care) .v16-ss-feedback.is-warn,
:global(body.eye-care) .v16-ss-notice,
:global(body.eye-care) .v16-ss-mic-notice {
  background: #f7e9d2;
  border-color: #a16207;
  color: #5c3a10;
}

:global(body.eye-care) .v16-ss-pill,
:global(body.eye-care) .v16-ss-unit-badge,
:global(body.eye-care) .v16-ss-scene-badge,
:global(body.eye-care) .v16-ss-cat-pill,
:global(body.eye-care) .v16-ss-kpi,
:global(body.eye-care) .v16-ss-mode-btn small,
:global(body.eye-care) .v16-ss-opt-letter {
  background: #efe5cc;
  color: #4d3c23;
}

/* ==================== 响应式断点：768px / 390px ==================== */
@media (max-width: 767px) {
  .v16-ss-mode-switch,
  .v16-ss-compare-grid,
  .v16-ss-options-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 599px) {
  .v16-ss-header,
  .v16-ss-filter-card,
  .v16-ss-stage,
  .v16-ss-wh-card,
  .v16-ss-summary {
    padding: 16px 14px;
  }
  .v16-ss-en {
    font-size: 21px;
  }
  .v16-ss-wh-en {
    font-size: 19px;
  }
  .v16-ss-main-btn,
  .v16-ss-rec-btn,
  .v16-ss-play-btn,
  .v16-ss-stop-btn,
  .v16-ss-sub-btn,
  .v16-ss-checkin-btn,
  .v16-ss-redraw-btn,
  .v16-ss-mini-btn,
  .v16-ss-next-btn,
  .v16-ss-summary-actions .button {
    width: 100%;
    justify-content: center;
  }
  .v16-ss-nav-btn {
    flex: 1 1 45%;
    justify-content: center;
  }
}
</style>
