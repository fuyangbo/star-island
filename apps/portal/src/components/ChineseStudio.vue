<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  CHINESE_DAILY_TASKS,
  CHINESE_GRADE_META,
  CHINESE_SENTENCE_CATEGORIES,
  CHINESE_SENTENCES,
  CHINESE_STORIES,
  type ChineseStory,
  type SentenceCategory
} from '../data/chineseReading';
import { GRADE_META } from '../data/levelsCatalog';
import {
  buildRubySegments,
  buildSentenceReciteSegments,
  buildStoryReciteSegments,
  computeChineseJourneyPhases,
  computeChineseSkillBars,
  getChineseGrowthScore,
  getRecommendedChineseStory,
  getSentencesForGrade,
  getStoriesForGrade,
  getWeeklyReadDays,
  matchesSentenceQuery,
  splitParagraphByEvidence,
  type ReciteSegment
} from '../engine/chineseProgress';
import type { ChineseReadingState, GradeLevel } from '../types/game';
import { createChineseSpeaker } from '../utils/chineseSpeech';
import { attachDialogLightDismissFallback } from '../utils/dialogFallback';
import { MAX_SENTENCE_IMITATION_LENGTH } from '../store/progressStore';
import {
  playCelebrationSound,
  playMagicSound,
  playSoftNudgeSound,
  playTapSound
} from '../utils/soundEngine';
import {
  applyReadSizeCssVar,
  READ_SIZE_LABELS,
  readSharedReadSize,
  subscribeReadSizeSync,
  writeSharedReadSize,
  type ReadSizePreset
} from '../../../../packages/shared/src/readSize';
import {
  prefersReducedMotion,
  triggerStarMoment
} from '../../../../packages/shared/src/starMoment';
import TabletIcons from './TabletIcons.vue';

const props = defineProps<{
  childName: string;
  grade: GradeLevel;
  chineseState: ChineseReadingState;
  totalStars?: number;
  autoOpenStoryId?: string | null;
}>();

const emit = defineEmits<{
  saveStoryNote: [payload: { storyId: string; note: string }];
  toggleFavorite: [title: string];
  saveSentenceImitation: [payload: { title: string; text: string }];
  removeSentenceImitation: [title: string];
  recordReciteBlank: [payload: { storyId: string; blankIndex: number; totalBlanks: number; mastered: boolean }];
  consumedAutoOpen: [];
}>();

const sentenceScope = ref<'grade' | 'all'>('grade');
const activeCategory = ref<SentenceCategory>('全部');
const onlyFavorites = ref(false);
const sentenceQuery = ref('');

const gradeStories = computed(() => getStoriesForGrade(props.grade));
const gradeSentences = computed(() => getSentencesForGrade(props.grade));
const recommendedStory = computed(() =>
  getRecommendedChineseStory(props.grade, props.chineseState.completedStoryIds)
);

const activeStory = ref<ChineseStory>(recommendedStory.value);
const noteDraft = ref('');
const showEvidenceHint = ref(false);
const selectedCheckIndex = ref<0 | 1 | 2 | null>(null);
const savedBanner = ref('');
/** 每次首次打卡 +1，用作印戳元素的 key 以重新触发 1.2s 微动效 */
const stampKey = ref(0);
const showStamp = ref(false);
/** 每条金句的微仿写草稿（未保存前不写回状态） */
const imitationDrafts = ref<Record<string, string>>({});
const imitationNotice = ref('');
const imitationMaxLength = MAX_SENTENCE_IMITATION_LENGTH;

const storyReciteMode = ref(false);
const revealedStoryKeys = ref<Set<string>>(new Set());
const activeAssessKey = ref<string | null>(null);
const sentenceReciteMode = ref(false);
const revealedSentenceKeys = ref<Set<string>>(new Set());

const tocOpen = ref(true);
const mobileToolbarMore = ref(false);
const readSize = ref<ReadSizePreset>(readSharedReadSize());
const READ_SIZE_OPTIONS: readonly ReadSizePreset[] = ['sm', 'md', 'lg'];
let unsubscribeReadSize: (() => void) | null = null;

function setReadSize(preset: ReadSizePreset) {
  playTapSound();
  readSize.value = preset;
  writeSharedReadSize(preset);
  applyReadSizeCssVar(preset);
}

const showRuby = ref(false);
const speaker = createChineseSpeaker();
const speechSupported = computed(() => speaker.isSupported());
const isSpeaking = ref(false);
const speechSlow = ref(false);
const speakingParagraphIndex = ref<number | null>(null);

// 纯本机跟读录音与回放状态（绝不上传服务器）
const MAX_RECORD_SECONDS = 60;
const canRecordAudio = computed(
  () =>
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined'
);
const isRecording = ref(false);
const isRequestingMic = ref(false);
const recordSeconds = ref(0);
const recordedAudioUrl = ref<string | null>(null);
const recordedDurationSec = ref(0);
const isPlayingRecording = ref(false);
const recordNotice = ref('');
const recordNoticeTone = ref<'info' | 'warn'>('info');
const recordedAudioEl = ref<HTMLAudioElement | null>(null);

let mediaRecorder: MediaRecorder | null = null;
let mediaStream: MediaStream | null = null;
let recordedChunks: Blob[] = [];
let recordTimer: number | null = null;
let recordSessionToken = 0;

const supportsStoryRecite = computed(
  () => activeStory.value.genre === '古诗' || activeStory.value.genre === '小古文'
);
const supportsStoryRuby = computed(
  () => Boolean(activeStory.value.rubyGloss && Object.keys(activeStory.value.rubyGloss).length > 0)
);
const storyReciteRows = computed(() => buildStoryReciteSegments(activeStory.value));

const storyBlankIndexMap = computed(() => {
  const map = new Map<string, number>();
  let idx = 0;
  for (const row of storyReciteRows.value) {
    for (const seg of row) {
      if (seg.masked) {
        map.set(seg.key, idx);
        idx += 1;
      }
    }
  }
  return map;
});

const totalStoryBlanks = computed(() => storyBlankIndexMap.value.size);

const masteredStoryBlankSet = computed(() => {
  const entry = props.chineseState.reciteProgress?.[activeStory.value.id];
  return new Set(entry?.mastered ?? []);
});

function getStoryReciteSummary(storyId: string): string {
  const entry = props.chineseState.reciteProgress?.[storyId];
  if (!entry || entry.total <= 0 || entry.mastered.length === 0) return '';
  return `已背 ${entry.mastered.length}/${entry.total}`;
}

const lessonDialogRef = ref<HTMLDialogElement | null>(null);
const lessonBodyRef = ref<HTMLDivElement | null>(null);
const sentencesDialogRef = ref<HTMLDialogElement | null>(null);
const journeyDialogRef = ref<HTMLDialogElement | null>(null);

const dialogCleanups: Array<() => void> = [];

const completedStorySet = computed(() => new Set(props.chineseState.completedStoryIds));
const favoriteSet = computed(() => new Set(props.chineseState.favoriteSentences));

const pickerStories = computed(() => getStoriesForGrade(activeStory.value.grade));

const scopedSentences = computed(() =>
  sentenceScope.value === 'grade' ? gradeSentences.value : CHINESE_SENTENCES
);

const scopedFavoriteCount = computed(
  () => scopedSentences.value.filter((item) => favoriteSet.value.has(item.title)).length
);

const filteredSentences = computed(() =>
  scopedSentences.value.filter((item) => {
    const matchesCat = activeCategory.value === '全部' || item.cat === activeCategory.value;
    const matchesFav = !onlyFavorites.value || favoriteSet.value.has(item.title);
    const matchesSearch = matchesSentenceQuery(item, sentenceQuery.value);
    return matchesCat && matchesFav && matchesSearch;
  })
);

const sentenceReciteMap = computed(() => {
  if (!sentenceReciteMode.value) return new Map<string, ReciteSegment[]>();
  const map = new Map<string, ReciteSegment[]>();
  for (const item of filteredSentences.value) {
    map.set(item.title, buildSentenceReciteSegments(item));
  }
  return map;
});

const gradeDoneCount = computed(
  () => gradeStories.value.filter((story) => completedStorySet.value.has(story.id)).length
);
const favoriteCount = computed(() => favoriteSet.value.size);
const gradeSentenceFavCount = computed(
  () => gradeSentences.value.filter((item) => favoriteSet.value.has(item.title)).length
);

const weeklyReadDays = computed(() => getWeeklyReadDays(props.chineseState.readingDates));
const growthScore = computed(() => getChineseGrowthScore(props.chineseState));

const journeyPhases = computed(() =>
  computeChineseJourneyPhases(props.grade, props.chineseState.completedStoryIds)
);

const activePhase = computed(() =>
  journeyPhases.value.find((phase) => phase.status === 'active')
);

const activePhaseLabel = computed(() => {
  if (activePhase.value) return activePhase.value.title;
  if (journeyPhases.value.every((phase) => phase.status === 'complete')) {
    return '全部完成';
  }
  return journeyPhases.value[0]?.title ?? '读懂内容';
});

const completedPhasesCount = computed(
  () => journeyPhases.value.filter((phase) => phase.status === 'complete').length
);

const skillBars = computed(() =>
  computeChineseSkillBars(props.grade, props.chineseState)
);

const dailyTasks = computed(() =>
  CHINESE_DAILY_TASKS.map((task) =>
    task.id === 'task-read'
      ? {
          ...task,
          durationLabel: recommendedStory.value.durationLabel,
          title: recommendedStory.value.title,
          description: recommendedStory.value.summary
        }
      : task
  )
);

function getStarsFromRatio(done: number, total: number): number {
  if (done <= 0 || total <= 0) return 0;
  const ratio = done / total;
  if (ratio >= 0.99) return 3;
  if (ratio >= 0.45) return 2;
  return 1;
}

const storyStars = computed(() =>
  getStarsFromRatio(gradeDoneCount.value, gradeStories.value.length)
);

const sentenceStars = computed(() => {
  if (favoriteCount.value <= 0) return 0;
  const gradeRatio =
    gradeSentences.value.length > 0
      ? gradeSentenceFavCount.value / gradeSentences.value.length
      : 0;
  const totalRatio =
    CHINESE_SENTENCES.length > 0 ? favoriteCount.value / CHINESE_SENTENCES.length : 0;
  const ratio = Math.max(gradeRatio, totalRatio);
  if (ratio >= 0.99) return 3;
  if (ratio >= 0.45) return 2;
  return 1;
});

const journeyStars = computed(() => {
  if (
    journeyPhases.value.length > 0 &&
    completedPhasesCount.value >= journeyPhases.value.length
  ) {
    return 3;
  }
  if (completedPhasesCount.value >= 1) return 2;
  if (gradeDoneCount.value > 0) return 1;
  return 0;
});

const isCheckCorrect = computed(
  () => selectedCheckIndex.value === activeStory.value.readingCheck.correctIndex
);

const highlightEvidence = computed(
  () =>
    isCheckCorrect.value ||
    showEvidenceHint.value ||
    isStoryCompleted(activeStory.value.id)
);

/** 打卡后的顺滑引导：本年级下一篇未读的篇目（当前篇除外） */
const nextUnreadStory = computed(
  () =>
    getStoriesForGrade(activeStory.value.grade).find(
      (story) => story.id !== activeStory.value.id && !completedStorySet.value.has(story.id)
    ) ?? null
);

const savedImitationCount = computed(
  () => Object.keys(props.chineseState.sentenceImitations ?? {}).length
);

function savedImitationOf(title: string): string {
  return props.chineseState.sentenceImitations?.[title] ?? '';
}

function imitationDraftOf(title: string): string {
  return imitationDrafts.value[title] ?? savedImitationOf(title);
}

function onImitationInput(title: string, event: Event) {
  const value = (event.target as HTMLTextAreaElement).value.slice(0, imitationMaxLength);
  imitationDrafts.value = { ...imitationDrafts.value, [title]: value };
}

function clearImitationDraft(title: string) {
  const { [title]: _dropped, ...rest } = imitationDrafts.value;
  void _dropped;
  imitationDrafts.value = rest;
}

function saveImitation(title: string) {
  const text = imitationDraftOf(title).trim();
  if (!text) {
    imitationNotice.value = '先写下一句话，再点「保存这句」哦～';
    return;
  }
  emit('saveSentenceImitation', { title, text });
  clearImitationDraft(title);
  imitationNotice.value = `「${title}」的仿写已收进你的作品集 ✓`;
  playCelebrationSound();
}

function clearImitation(title: string) {
  playTapSound();
  emit('removeSentenceImitation', title);
  clearImitationDraft(title);
  imitationNotice.value = `已清空「${title}」的仿写，可以重新写一句。`;
}

function goNextStory() {
  const next = nextUnreadStory.value;
  if (!next) return;
  selectStoryInDialog(next);
  void nextTick(() => {
    lessonBodyRef.value?.scrollTo({
      top: 0,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth'
    });
  });
}

function goSentencesFromLesson() {
  closeStoryLesson();
  openSentencesDialog();
}

function isStoryCompleted(storyId: string): boolean {
  return completedStorySet.value.has(storyId);
}

function isSentenceSaved(title: string): boolean {
  return favoriteSet.value.has(title);
}

function phaseStatusLabel(status: 'complete' | 'active' | 'upcoming'): string {
  if (status === 'complete') return '已完成';
  if (status === 'active') return '进行中';
  return '待开启';
}

function stopStorySpeech() {
  speaker.stop();
  isSpeaking.value = false;
  speakingParagraphIndex.value = null;
}

function toggleStorySpeech() {
  if (!speechSupported.value) return;
  if (isSpeaking.value) {
    stopStorySpeech();
    return;
  }
  if (isRecording.value) {
    stopFollowRecording();
  }
  if (recordedAudioEl.value && !recordedAudioEl.value.paused) {
    recordedAudioEl.value.pause();
  }
  playTapSound();
  const started = speaker.speakParagraphs(activeStory.value.paragraphs, {
    rate: speechSlow.value ? 0.8 : 0.96,
    onParagraphChange: (idx) => {
      speakingParagraphIndex.value = idx;
    },
    onEnd: () => {
      isSpeaking.value = false;
      speakingParagraphIndex.value = null;
    },
    onError: () => {
      isSpeaking.value = false;
      speakingParagraphIndex.value = null;
    }
  });
  isSpeaking.value = started;
}

function formatRecordTime(sec: number): string {
  const clamped = Math.max(0, Math.floor(sec));
  const mins = Math.floor(clamped / 60);
  const rem = clamped % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

function stopMediaTracks(stream: MediaStream | null | undefined) {
  if (!stream) return;
  for (const track of stream.getTracks()) {
    try {
      track.stop();
    } catch {
      // 忽略已停止轨道的异常
    }
  }
}

function clearRecordTimer() {
  if (recordTimer !== null) {
    window.clearInterval(recordTimer);
    recordTimer = null;
  }
}

function revokeRecordedAudio() {
  if (recordedAudioEl.value) {
    recordedAudioEl.value.pause();
    recordedAudioEl.value.currentTime = 0;
  }
  isPlayingRecording.value = false;
  if (recordedAudioUrl.value) {
    URL.revokeObjectURL(recordedAudioUrl.value);
    recordedAudioUrl.value = null;
  }
  recordedDurationSec.value = 0;
}

function cleanupFollowRecorder(clearPlayback = true) {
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

async function startFollowRecording() {
  if (isRecording.value || isRequestingMic.value) return;
  stopStorySpeech();

  if (!canRecordAudio.value) {
    recordNoticeTone.value = 'warn';
    recordNotice.value = '当前浏览器暂不支持本机录音，可换用新版 Chrome、Edge 或 Safari 体验跟读回放哦。';
    return;
  }

  playTapSound();
  revokeRecordedAudio();
  recordNotice.value = '';
  isRequestingMic.value = true;
  const session = ++recordSessionToken;

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (session !== recordSessionToken) {
      stopMediaTracks(stream);
      return;
    }

    mediaStream = stream;
    recordedChunks = [];
    const mimeType = pickPreferredAudioMimeType();
    const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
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
      recordNotice.value = '录音中途遇到了一点小状况，请再试一次哦。';
    };

    recorder.onstop = () => {
      clearRecordTimer();
      stopMediaTracks(mediaStream);
      mediaStream = null;
      mediaRecorder = null;
      isRecording.value = false;
      if (session !== recordSessionToken) {
        recordedChunks = [];
        return;
      }

      const chunks = recordedChunks;
      recordedChunks = [];
      if (chunks.length === 0) {
        recordNoticeTone.value = 'info';
        recordNotice.value = '录音时间太短啦，试着多读一句再点停止吧～';
        return;
      }

      const blobType = recorder.mimeType || mimeType || 'audio/webm';
      const blob = new Blob(chunks, { type: blobType });
      if (blob.size <= 0) {
        recordNoticeTone.value = 'info';
        recordNotice.value = '没有录到声音，靠近麦克风再试一句吧～';
        return;
      }

      revokeRecordedAudio();
      recordedAudioUrl.value = URL.createObjectURL(blob);
      recordedDurationSec.value = Math.max(1, recordSeconds.value);
      if (!recordNotice.value) {
        recordNoticeTone.value = 'info';
        recordNotice.value = '录好啦！点「听我的朗读」听听自己的声音吧（仅本机回放，不上传）';
      }
    };

    recorder.start(250);
    isRequestingMic.value = false;
    isRecording.value = true;
    recordSeconds.value = 0;

    recordTimer = window.setInterval(() => {
      recordSeconds.value += 1;
      if (recordSeconds.value >= MAX_RECORD_SECONDS) {
        recordNoticeTone.value = 'info';
        recordNotice.value = '已满 60 秒自动停止录音，快来听听你的朗读吧（仅本机回放，不上传）';
        stopFollowRecording();
      }
    }, 1000);
  } catch (err) {
    if (session !== recordSessionToken) return;
    isRequestingMic.value = false;
    isRecording.value = false;
    stopMediaTracks(mediaStream);
    mediaStream = null;
    const errName = err instanceof Error ? err.name : '';
    recordNoticeTone.value = 'warn';
    if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError' || errName === 'SecurityError') {
      recordNotice.value = '麦克风权限尚未开启，请在浏览器地址栏允许麦克风后再点「录一句听听」。';
    } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
      recordNotice.value = '没有检测到可用的麦克风设备，连接麦克风后再试试吧。';
    } else if (errName === 'NotReadableError' || errName === 'AbortError') {
      recordNotice.value = '麦克风正被其他程序占用，稍后再试一次吧。';
    } else {
      recordNotice.value = '暂时无法启动本机录音，请检查麦克风设置后再试一次哦。';
    }
  }
}

function stopFollowRecording() {
  clearRecordTimer();
  const recorder = mediaRecorder;
  if (recorder && recorder.state !== 'inactive') {
    try {
      recorder.stop();
      return;
    } catch {
      // 回落到手动释放轨道
    }
  }
  stopMediaTracks(mediaStream);
  mediaStream = null;
  mediaRecorder = null;
  isRecording.value = false;
}

function toggleRecordedPlayback() {
  const audio = recordedAudioEl.value;
  if (!audio || !recordedAudioUrl.value) return;
  stopStorySpeech();
  if (isPlayingRecording.value) {
    audio.pause();
  } else {
    void audio.play().catch(() => {
      recordNoticeTone.value = 'warn';
      recordNotice.value = '暂时无法播放这条录音，可以点「重录」再试一句。';
    });
  }
}

function discardFollowRecording() {
  playTapSound();
  revokeRecordedAudio();
  recordNotice.value = '';
}

function toggleSpeechSlow() {
  playTapSound();
  speechSlow.value = !speechSlow.value;
  if (isSpeaking.value) {
    stopStorySpeech();
    toggleStorySpeech();
  }
}

function toggleStoryRuby() {
  if (!supportsStoryRuby.value) return;
  playTapSound();
  showRuby.value = !showRuby.value;
  if (showRuby.value && storyReciteMode.value) {
    resetStoryReciteState();
  }
}

function resetStoryReciteState() {
  storyReciteMode.value = false;
  revealedStoryKeys.value = new Set();
  activeAssessKey.value = null;
}

function resetSentenceReciteState() {
  sentenceReciteMode.value = false;
  revealedSentenceKeys.value = new Set();
}

function toggleRevealedKey(target: { value: Set<string> }, key: string) {
  playTapSound();
  const next = new Set(target.value);
  if (next.has(key)) {
    next.delete(key);
  } else {
    next.add(key);
  }
  target.value = next;
}

function toggleStoryReciteMode() {
  if (!supportsStoryRecite.value) return;
  playTapSound();
  storyReciteMode.value = !storyReciteMode.value;
  revealedStoryKeys.value = new Set();
  activeAssessKey.value = null;
}

function toggleStoryReveal(key: string) {
  playTapSound();
  const next = new Set(revealedStoryKeys.value);
  if (next.has(key)) {
    next.delete(key);
    if (activeAssessKey.value === key) {
      activeAssessKey.value = null;
    }
  } else {
    next.add(key);
    activeAssessKey.value = key;
  }
  revealedStoryKeys.value = next;
}

function assessStoryBlank(key: string, mastered: boolean) {
  const blankIndex = storyBlankIndexMap.value.get(key);
  const total = totalStoryBlanks.value;
  if (blankIndex === undefined || total <= 0) return;

  const prevEntry = props.chineseState.reciteProgress?.[activeStory.value.id];
  const prevSet = masteredStoryBlankSet.value;
  const alreadyRewarded = Boolean(prevEntry?.rewarded) || prevSet.size >= total;
  const nextSet = new Set(prevSet);
  if (mastered) {
    nextSet.add(blankIndex);
  } else {
    nextSet.delete(blankIndex);
  }
  const nowAllMastered = nextSet.size >= total;

  emit('recordReciteBlank', {
    storyId: activeStory.value.id,
    blankIndex,
    totalBlanks: total,
    mastered
  });

  if (mastered) {
    activeAssessKey.value = null;
    if (nowAllMastered && !alreadyRewarded) {
      playCelebrationSound();
      triggerStarMoment({
        tier: 'task',
        stars: 2,
        totalStars: props.totalStars !== undefined ? props.totalStars + 2 : undefined,
        message: '整篇都稳稳背出来啦'
      });
    } else if (nowAllMastered) {
      playCelebrationSound();
      triggerStarMoment({
        tier: 'tap',
        message: '整篇又稳稳背出来一遍啦'
      });
    } else {
      playMagicSound();
    }
  } else {
    playTapSound();
    const nextRevealed = new Set(revealedStoryKeys.value);
    nextRevealed.delete(key);
    revealedStoryKeys.value = nextRevealed;
    activeAssessKey.value = null;
  }
}

function isStoryBlankMastered(key: string): boolean {
  const idx = storyBlankIndexMap.value.get(key);
  return idx !== undefined && masteredStoryBlankSet.value.has(idx);
}

function revealAllStoryBlanks() {
  playTapSound();
  const next = new Set<string>();
  for (const row of storyReciteRows.value) {
    for (const seg of row) {
      if (seg.masked) next.add(seg.key);
    }
  }
  revealedStoryKeys.value = next;
  activeAssessKey.value = null;
}

function hideAllStoryBlanks() {
  playTapSound();
  revealedStoryKeys.value = new Set();
  activeAssessKey.value = null;
}

function toggleSentenceReciteMode() {
  playTapSound();
  sentenceReciteMode.value = !sentenceReciteMode.value;
  revealedSentenceKeys.value = new Set();
}

function toggleSentenceReveal(key: string) {
  toggleRevealedKey(revealedSentenceKeys, key);
}

function revealAllSentenceBlanks() {
  playTapSound();
  const next = new Set<string>();
  for (const segments of sentenceReciteMap.value.values()) {
    for (const seg of segments) {
      if (seg.masked) next.add(seg.key);
    }
  }
  revealedSentenceKeys.value = next;
}

function hideAllSentenceBlanks() {
  playTapSound();
  revealedSentenceKeys.value = new Set();
}

function loadStoryIntoModal(story: ChineseStory) {
  stopStorySpeech();
  cleanupFollowRecorder(true);
  activeStory.value = story;
  noteDraft.value = props.chineseState.storyNotes[story.id] ?? '';
  selectedCheckIndex.value = null;
  showEvidenceHint.value = isStoryCompleted(story.id);
  savedBanner.value = '';
  showStamp.value = false;
  showRuby.value = false;
  resetStoryReciteState();
  if (lessonBodyRef.value) {
    lessonBodyRef.value.scrollTop = 0;
  }
}

function openStoryLesson(story: ChineseStory = recommendedStory.value) {
  playTapSound();
  loadStoryIntoModal(story);
  const el = lessonDialogRef.value;
  if (el && !el.open) {
    el.showModal();
  }
}

function selectStoryInDialog(story: ChineseStory) {
  if (story.id === activeStory.value.id) return;
  playTapSound();
  loadStoryIntoModal(story);
}

function onLessonDialogClose() {
  stopStorySpeech();
  cleanupFollowRecorder(true);
  resetStoryReciteState();
}

function closeStoryLesson() {
  stopStorySpeech();
  cleanupFollowRecorder(true);
  resetStoryReciteState();
  const el = lessonDialogRef.value;
  if (el && el.open) {
    el.close();
  }
}

function openSentencesDialog() {
  playTapSound();
  const el = sentencesDialogRef.value;
  if (el && !el.open) {
    el.showModal();
  }
}

function onSentencesDialogClose() {
  imitationNotice.value = '';
  sentenceQuery.value = '';
  resetSentenceReciteState();
}

function closeSentencesDialog() {
  imitationNotice.value = '';
  sentenceQuery.value = '';
  resetSentenceReciteState();
  const el = sentencesDialogRef.value;
  if (el && el.open) {
    el.close();
  }
}

function openJourneyDialog() {
  playTapSound();
  const el = journeyDialogRef.value;
  if (el && !el.open) {
    el.showModal();
  }
}

function closeJourneyDialog() {
  const el = journeyDialogRef.value;
  if (el && el.open) {
    el.close();
  }
}

function selectCheckOption(index: 0 | 1 | 2) {
  selectedCheckIndex.value = index;
  if (index === activeStory.value.readingCheck.correctIndex) {
    playMagicSound();
  } else {
    playSoftNudgeSound();
  }
}

function submitStoryNote() {
  const trimmed = noteDraft.value.trim();
  if (!trimmed) {
    const textarea = lessonDialogRef.value?.querySelector('textarea');
    textarea?.focus();
    return;
  }
  const firstTime = !isStoryCompleted(activeStory.value.id);
  emit('saveStoryNote', { storyId: activeStory.value.id, note: trimmed });
  showEvidenceHint.value = true;
  savedBanner.value = firstTime
    ? '回答已同步保存到成长档案，额外点亮 +3 颗星星！'
    : '最新思考已同步保存到成长档案 ✓';
  showStamp.value = firstTime;
  if (firstTime) stampKey.value += 1;
  playCelebrationSound();
  if (firstTime) {
    triggerStarMoment({
      tier: 'task',
      stars: 3,
      totalStars: props.totalStars !== undefined ? props.totalStars + 3 : undefined,
      message: '认真读完并写下了自己的想法'
    });
  }
}

function onDailyTaskClick(action: 'story' | 'accumulate') {
  closeJourneyDialog();
  if (action === 'story') {
    openStoryLesson(recommendedStory.value);
    return;
  }
  openSentencesDialog();
}

function openStoryFromJourney(story: ChineseStory) {
  closeJourneyDialog();
  openStoryLesson(story);
}

function setSentenceScope(scope: 'grade' | 'all') {
  if (sentenceScope.value === scope) return;
  playTapSound();
  sentenceScope.value = scope;
}

function toggleOnlyFavorites() {
  playTapSound();
  onlyFavorites.value = !onlyFavorites.value;
}

function selectCategory(cat: SentenceCategory) {
  playTapSound();
  activeCategory.value = cat;
}

function onToggleFavorite(title: string) {
  playTapSound();
  emit('toggleFavorite', title);
}

function consumeAutoOpen(storyId: string | null | undefined) {
  if (!storyId) return;
  const found = CHINESE_STORIES.find((s) => s.id === storyId) ?? recommendedStory.value;
  openStoryLesson(found);
  emit('consumedAutoOpen');
}

watch(recommendedStory, (nextStory) => {
  if (!lessonDialogRef.value?.open) {
    activeStory.value = nextStory;
    selectedCheckIndex.value = null;
    showEvidenceHint.value = isStoryCompleted(nextStory.id);
    noteDraft.value = props.chineseState.storyNotes[nextStory.id] ?? '';
    savedBanner.value = '';
    resetStoryReciteState();
  }
});

watch(speakingParagraphIndex, (idx) => {
  if (idx === null) return;
  void nextTick(() => {
    const targetEl = lessonBodyRef.value?.querySelector(`[data-para-idx="${idx}"]`);
    if (targetEl && typeof targetEl.scrollIntoView === 'function') {
      targetEl.scrollIntoView({
        block: 'center',
        behavior: prefersReducedMotion() ? 'auto' : 'smooth'
      });
    }
  });
});

watch(
  () => props.autoOpenStoryId,
  (storyId) => {
    consumeAutoOpen(storyId);
  }
);

function onRecorderPageHide() {
  cleanupFollowRecorder(false);
}

onMounted(() => {
  applyReadSizeCssVar(readSize.value);
  unsubscribeReadSize = subscribeReadSizeSync((preset) => {
    readSize.value = preset;
    applyReadSizeCssVar(preset);
  });
  window.addEventListener('pagehide', onRecorderPageHide);
  for (const dialogEl of [lessonDialogRef.value, sentencesDialogRef.value, journeyDialogRef.value]) {
    if (dialogEl) {
      dialogCleanups.push(attachDialogLightDismissFallback(dialogEl));
    }
  }
  consumeAutoOpen(props.autoOpenStoryId);
});

onBeforeUnmount(() => {
  window.removeEventListener('pagehide', onRecorderPageHide);
  stopStorySpeech();
  cleanupFollowRecorder(true);
  speaker.dispose();
  unsubscribeReadSize?.();
  unsubscribeReadSize = null;
  while (dialogCleanups.length > 0) {
    dialogCleanups.pop()?.();
  }
});
</script>

<template>
  <section class="os1-white-stage" aria-label="语文成长岛桌面面板">
    <!-- 顶部栏：与数学、英语保持统一学习机桌面风格 -->
    <div class="os1-white-head">
      <div>
        <h2>📖 语文成长岛 · 每日精读与作文金句</h2>
        <p>
          {{ recommendedStory.weekLabel }} · {{ GRADE_META[grade].label }} · {{ CHINESE_GRADE_META[grade].focus }}
        </p>
      </div>
      <button
        type="button"
        class="os2-chamfer-btn mint"
        style="min-width: auto; padding: 9px 22px;"
        @click="openStoryLesson()"
      >
        {{ isStoryCompleted(recommendedStory.id) ? '重温今日精读 →' : '开始今日精读 →' }}
      </button>
    </div>

    <!-- 云端实时学习摘要条：与数学、英语保持完全一致 -->
    <div class="os1-live-strip light">
      <div class="os1-live-pills">
        <strong>☁️ 云端语文学习状态</strong>
        <span class="os1-live-pill">👧 {{ childName }}</span>
        <span class="os1-live-pill">本周阅读 {{ weeklyReadDays }}/5 天</span>
        <span class="os1-live-pill">精读打卡 {{ gradeDoneCount }}/{{ gradeStories.length }} 篇</span>
        <span class="os1-live-pill">作文金句 {{ favoriteCount }} 句</span>
        <span class="os1-live-pill">阅读成长值 {{ growthScore }} 分</span>
      </div>
      <button type="button" class="os2-parent-mini-link" @click="openJourneyDialog">
        12周路线 →
      </button>
    </div>

    <!-- 三联马卡龙渐变竖卡：与英语三联、数学四联同源设计系统 -->
    <div class="os1-inline-three">
      <article class="os2-pillar mint compact">
        <div class="os2-pillar-art">
          <TabletIcons name="chinese" :size="96" />
        </div>
        <h3 class="os2-pillar-title">今日活页精读</h3>
        <div class="os2-pillar-stats">
          <p>
            《{{ recommendedStory.title }}》 ·
            <strong class="stat-mint">{{ isStoryCompleted(recommendedStory.id) ? '已打卡 ✓' : '待精读' }}</strong>
          </p>
          <p>{{ recommendedStory.durationLabel }} · {{ recommendedStory.genre }} · 本年级 {{ gradeDoneCount }}/{{ gradeStories.length }}</p>
          <div class="os2-stars-row" aria-hidden="true">
            <span v-for="i in 3" :key="i" class="os2-star" :class="{ lit: i <= storyStars }">★</span>
          </div>
        </div>
        <button type="button" class="os2-chamfer-btn mint" @click="openStoryLesson()">
          {{ isStoryCompleted(recommendedStory.id) ? '重温故事 →' : '去读故事 →' }}
        </button>
      </article>

      <article class="os2-pillar violet compact">
        <div class="os2-pillar-art">
          <TabletIcons name="teacher" :size="96" />
        </div>
        <h3 class="os2-pillar-title">作文金句宝盒</h3>
        <div class="os2-pillar-stats">
          <p>
            已收藏：<strong class="stat-violet">{{ favoriteCount }}/{{ CHINESE_SENTENCES.length }} 句</strong>
          </p>
          <p>本年级 {{ gradeSentenceFavCount }}/{{ gradeSentences.length }} 句 · 5 类仿写支架</p>
          <div class="os2-stars-row" aria-hidden="true">
            <span v-for="i in 3" :key="i" class="os2-star" :class="{ lit: i <= sentenceStars }">★</span>
          </div>
        </div>
        <button type="button" class="os2-chamfer-btn violet" @click="openSentencesDialog">
          去看金句 →
        </button>
      </article>

      <article class="os2-pillar amber compact">
        <div class="os2-pillar-art">
          <TabletIcons name="report" :size="96" />
        </div>
        <h3 class="os2-pillar-title">12周阅读路线</h3>
        <div class="os2-pillar-stats">
          <p>
            当前阶段：<strong class="stat-amber">{{ activePhaseLabel }}</strong>
          </p>
          <p>已完成 {{ completedPhasesCount }}/{{ journeyPhases.length }} 阶段 · 概括 / 依据 / 表达</p>
          <div class="os2-stars-row" aria-hidden="true">
            <span v-for="i in 3" :key="i" class="os2-star" :class="{ lit: i <= journeyStars }">★</span>
          </div>
        </div>
        <button type="button" class="os2-chamfer-btn amber" @click="openJourneyDialog">
          看路线图 →
        </button>
      </article>
    </div>

    <!-- 弹窗 1：语文书页阅读器（>=1024 全屏书页+目录 | 600–1023 全屏 sheet | <=599 底部抽屉） -->
    <dialog
      ref="lessonDialogRef"
      class="cn-lesson-dialog cn-reader-dialog"
      closedby="any"
      aria-labelledby="cn-lesson-dialog-title"
      @close="onLessonDialogClose"
    >
      <div class="dialog-panel cn-lesson-panel">
        <div class="dialog-head">
          <div>
            <small class="cn-overline">{{ activeStory.weekLabel }} · {{ activeStory.genre }} · {{ activeStory.durationLabel }}</small>
            <h1 id="cn-lesson-dialog-title"><span aria-hidden="true">📘</span> {{ activeStory.title }}</h1>
          </div>
          <div class="cn-reader-head-actions">
            <button
              type="button"
              class="btn btn-subtle cn-toc-toggle-btn"
              :aria-expanded="tocOpen"
              @click="tocOpen = !tocOpen"
            >
              <span aria-hidden="true">📑</span> {{ tocOpen ? '收起目录' : '篇目目录' }}
            </button>
            <form method="dialog">
              <button type="submit" class="btn btn-subtle" aria-label="关闭阅读弹窗" @click="closeStoryLesson">
                关闭
              </button>
            </form>
          </div>
        </div>

        <div class="cn-reader-shell" :class="{ 'toc-collapsed': !tocOpen }">
          <!-- 桌面/横屏左侧可收起 240px 篇目目录 -->
          <aside v-if="tocOpen" class="cn-reader-toc" aria-label="本年级精读篇目目录">
            <p class="cn-reader-toc-heading">{{ GRADE_META[activeStory.grade].label }} · 共 {{ pickerStories.length }} 篇</p>
            <button
              v-for="story in pickerStories"
              :key="story.id"
              type="button"
              class="cn-reader-toc-item"
              :class="{ active: story.id === activeStory.id, done: isStoryCompleted(story.id) }"
              :aria-current="story.id === activeStory.id ? 'page' : undefined"
              @click="selectStoryInDialog(story)"
            >
              <span class="cn-reader-toc-row">
                <span class="cn-chip-genre">{{ story.genre }}</span>
                <span v-if="isStoryCompleted(story.id)" class="cn-chip-done" aria-label="已打卡">✓</span>
              </span>
              <span class="cn-reader-toc-title">{{ story.title }}</span>
              <span v-if="getStoryReciteSummary(story.id)" class="cn-reader-toc-sub">
                {{ getStoryReciteSummary(story.id) }}
              </span>
            </button>
          </aside>

          <div class="cn-reader-main">
            <!-- 吸顶精简工具条：范读 / 慢速 / 注音 / 背诵 / 字号 -->
            <div class="cn-reader-toolbar" role="toolbar" aria-label="阅读器控制工具条">
              <button
                v-if="speechSupported"
                type="button"
                class="cn-recite-toggle cn-speech-btn cn-story-audio-btn"
                :class="{ active: isSpeaking }"
                :aria-pressed="isSpeaking"
                @click="toggleStorySpeech"
              >
                <span aria-hidden="true">{{ isSpeaking ? '⏹' : '🔊' }}</span>
                <span>{{ isSpeaking ? '停止' : '范读' }}</span>
              </button>

              <button
                v-if="!isRecording"
                type="button"
                class="cn-recite-toggle cn-record-btn"
                :disabled="isRequestingMic"
                :aria-busy="isRequestingMic"
                @click="startFollowRecording"
              >
                <span aria-hidden="true">🎙</span>
                <span>{{ isRequestingMic ? '连接麦克风…' : '录一句听听' }}</span>
              </button>
              <button
                v-else
                type="button"
                class="cn-recite-toggle cn-record-btn is-recording"
                aria-pressed="true"
                @click="stopFollowRecording"
              >
                <span class="cn-record-dot" aria-hidden="true"></span>
                <span>⏹ 停止录音 {{ formatRecordTime(recordSeconds) }}/{{ formatRecordTime(MAX_RECORD_SECONDS) }}</span>
              </button>

              <button
                v-if="supportsStoryRuby"
                type="button"
                class="cn-recite-toggle"
                :class="{ active: showRuby }"
                :aria-pressed="showRuby"
                @click="toggleStoryRuby"
              >
                <span aria-hidden="true">🔤</span>
                <span>注音</span>
              </button>

              <button
                v-if="supportsStoryRecite"
                type="button"
                class="cn-recite-toggle"
                :class="{ active: storyReciteMode }"
                :aria-pressed="storyReciteMode"
                @click="toggleStoryReciteMode"
              >
                <span aria-hidden="true">{{ storyReciteMode ? '👁️' : '🙈' }}</span>
                <span>背诵</span>
              </button>

              <button
                type="button"
                class="cn-recite-action cn-toolbar-more-btn"
                :aria-expanded="mobileToolbarMore"
                @click="mobileToolbarMore = !mobileToolbarMore"
              >
                <span>{{ mobileToolbarMore ? '收起' : '更多' }}</span>
              </button>

              <div class="cn-toolbar-secondary" :class="{ 'is-open': mobileToolbarMore }">
                <button
                  v-if="speechSupported"
                  type="button"
                  class="cn-recite-action"
                  :class="{ active: speechSlow }"
                  :aria-pressed="speechSlow"
                  @click="toggleSpeechSlow"
                >
                  <span aria-hidden="true">🐢</span>
                  <span>慢速</span>
                </button>

                <div class="cn-size-group" role="group" aria-label="阅读字号调节">
                  <button
                    v-for="preset in READ_SIZE_OPTIONS"
                    :key="preset"
                    type="button"
                    class="cn-size-btn"
                    :class="{ active: readSize === preset }"
                    :aria-pressed="readSize === preset"
                    :aria-label="`字号 ${READ_SIZE_LABELS[preset]}`"
                    @click="setReadSize(preset)"
                  >
                    {{ READ_SIZE_LABELS[preset] }}
                  </button>
                </div>

                <template v-if="supportsStoryRecite && storyReciteMode">
                  <button
                    type="button"
                    class="cn-recite-action"
                    @click="revealAllStoryBlanks"
                  >
                    全部揭晓
                  </button>
                  <button
                    type="button"
                    class="cn-recite-action"
                    @click="hideAllStoryBlanks"
                  >
                    重新遮住
                  </button>
                </template>
              </div>
            </div>

            <!-- 本地跟读录音状态与回放条（纯本机 Blob，绝不上传） -->
            <div
              v-if="isRecording || recordedAudioUrl || recordNotice"
              class="cn-record-tray"
              role="region"
              aria-label="本机跟读录音与回放"
            >
              <div v-if="isRecording" class="cn-record-live" role="status" aria-live="polite">
                <span class="cn-record-dot" aria-hidden="true"></span>
                <span class="cn-record-live-text">
                  正在跟读录音 {{ formatRecordTime(recordSeconds) }} / 1:00（最长 60 秒自动停止）
                </span>
                <span class="cn-record-privacy">🔒 仅本机回放，不上传</span>
              </div>

              <div v-else-if="recordedAudioUrl" class="cn-record-playback">
                <button
                  type="button"
                  class="cn-recite-toggle cn-record-play-btn"
                  :class="{ active: isPlayingRecording }"
                  :aria-pressed="isPlayingRecording"
                  @click="toggleRecordedPlayback"
                >
                  <span aria-hidden="true">{{ isPlayingRecording ? '⏸' : '▶' }}</span>
                  <span>{{ isPlayingRecording ? '暂停回放' : '听我的朗读' }}</span>
                </button>
                <audio
                  ref="recordedAudioEl"
                  class="cn-record-audio"
                  controls
                  :src="recordedAudioUrl"
                  @play="isPlayingRecording = true"
                  @pause="isPlayingRecording = false"
                  @ended="isPlayingRecording = false"
                ></audio>
                <button
                  type="button"
                  class="cn-recite-action cn-record-reset-btn"
                  @click="discardFollowRecording"
                >
                  <span aria-hidden="true">🗑</span>
                  <span>重录</span>
                </button>
                <span class="cn-record-privacy">
                  🔒 仅本机回放，不上传<template v-if="recordedDurationSec > 0"> · {{ recordedDurationSec }} 秒</template>
                </span>
              </div>

              <p
                v-if="recordNotice && !isRecording"
                class="cn-record-notice"
                :class="recordNoticeTone"
                role="status"
                aria-live="polite"
              >
                {{ recordNotice }}
              </p>
            </div>

            <div ref="lessonBodyRef" class="dialog-body cn-lesson-body">
              <div class="cn-reader-column">
                <!-- 平板竖屏/手机端胶囊切换条（桌面端由左侧目录替代） -->
                <div class="cn-story-picker cn-mobile-story-picker" role="group" aria-label="切换本年级精读篇目">
                  <button
                    v-for="story in pickerStories"
                    :key="story.id"
                    type="button"
                    class="cn-story-chip"
                    :class="{ active: story.id === activeStory.id, done: isStoryCompleted(story.id) }"
                    :aria-pressed="story.id === activeStory.id"
                    @click="selectStoryInDialog(story)"
                  >
                    <span class="cn-chip-genre">{{ story.genre }}</span>
                    <span class="cn-chip-title">{{ story.title }}</span>
                    <span v-if="isStoryCompleted(story.id)" class="cn-chip-done" aria-label="已打卡">✓</span>
                  </button>
                </div>

                <!-- 短文纸张与条件安全高亮（绝不使用 v-html） -->
                <div class="cn-story-paper" :class="{ 'is-poem': activeStory.genre === '古诗' }">
                  <div class="cn-story-meta-bar">
                    <span class="cn-genre-pill">{{ activeStory.genre }}</span>
                    <span v-if="activeStory.authorOrSource" class="cn-story-author">{{ activeStory.authorOrSource }}</span>
                    <span class="cn-story-summary">{{ activeStory.summary }}</span>
                  </div>

                  <!-- 背诵自评进度条 -->
                  <div
                    v-if="supportsStoryRecite && storyReciteMode && totalStoryBlanks > 0"
                    class="cn-recite-status-bar"
                    role="status"
                    aria-live="polite"
                  >
                    <span
                      class="cn-recite-progress-pill"
                      :class="{ 'is-complete': masteredStoryBlankSet.size >= totalStoryBlanks }"
                    >
                      已背出 {{ masteredStoryBlankSet.size }}/{{ totalStoryBlanks }} 句
                    </span>
                    <span class="cn-story-summary">
                      {{
                        masteredStoryBlankSet.size >= totalStoryBlanks
                          ? '整篇都背出来啦，继续巩固更扎实'
                          : '点开遮住的句子背一背，再选「记住了」或「再想想」'
                      }}
                    </span>
                  </div>

                  <template v-if="supportsStoryRecite && storyReciteMode">
                    <p
                      v-for="(row, rowIdx) in storyReciteRows"
                      :key="`${activeStory.id}-recite-${rowIdx}`"
                      :data-para-idx="rowIdx"
                      :class="{ 'cn-speaking-para': isSpeaking && speakingParagraphIndex === rowIdx }"
                    >
                      <template v-for="(seg, segIdx) in row" :key="seg.key"><span
                          v-if="seg.masked"
                          class="cn-recite-blank-wrap"
                        ><button
                            type="button"
                            class="cn-recite-blank"
                            :class="{
                              revealed: revealedStoryKeys.has(seg.key),
                              mastered: isStoryBlankMastered(seg.key)
                            }"
                            :aria-pressed="revealedStoryKeys.has(seg.key)"
                            :aria-label="
                              revealedStoryKeys.has(seg.key)
                                ? undefined
                                : `点击看这句（第${rowIdx + 1}行第${segIdx + 1}处）`
                            "
                            @click="toggleStoryReveal(seg.key)"
                          >{{
                            revealedStoryKeys.has(seg.key)
                              ? `${seg.text}${isStoryBlankMastered(seg.key) ? ' ✓' : ''}`
                              : isStoryBlankMastered(seg.key)
                                ? '已记住 · 点此复习'
                                : '点击看这句'
                          }}</button><span
                            v-if="revealedStoryKeys.has(seg.key) && activeAssessKey === seg.key"
                            class="cn-recite-assess-group"
                            role="group"
                            aria-label="背诵自评"
                          ><button
                              type="button"
                              class="cn-recite-assess-btn is-remembered"
                              @click="assessStoryBlank(seg.key, true)"
                            >记住了</button><button
                              type="button"
                              class="cn-recite-assess-btn is-retry"
                              @click="assessStoryBlank(seg.key, false)"
                            >再想想</button></span></span><template v-else>{{ seg.text }}</template></template>
                    </p>
                  </template>
                  <template v-else>
                    <p
                      v-for="(para, idx) in activeStory.paragraphs"
                      :key="`${activeStory.id}-${idx}`"
                      :data-para-idx="idx"
                      :class="{ 'cn-speaking-para': isSpeaking && speakingParagraphIndex === idx }"
                    >
                      <template v-for="(part, partIdx) in splitParagraphByEvidence(para, activeStory.evidenceQuote)" :key="partIdx"><mark v-if="part.highlight && highlightEvidence" class="cn-evidence-mark"><template v-if="showRuby && activeStory.rubyGloss"><template v-for="(rSeg, rIdx) in buildRubySegments(part.text, activeStory.rubyGloss)" :key="rIdx"><ruby v-if="rSeg.ruby" class="cn-ruby">{{ rSeg.text }}<rp>(</rp><rt>{{ rSeg.ruby }}</rt><rp>)</rp></ruby><template v-else>{{ rSeg.text }}</template></template></template><template v-else>{{ part.text }}</template></mark><template v-else-if="showRuby && activeStory.rubyGloss"><template v-for="(rSeg, rIdx) in buildRubySegments(part.text, activeStory.rubyGloss)" :key="rIdx"><ruby v-if="rSeg.ruby" class="cn-ruby">{{ rSeg.text }}<rp>(</rp><rt>{{ rSeg.ruby }}</rt><rp>)</rp></ruby><template v-else>{{ rSeg.text }}</template></template></template><template v-else>{{ part.text }}</template></template>
                    </p>
                    <p v-if="highlightEvidence" class="cn-evidence-caption">
                      <span aria-hidden="true">✨</span> 已在文中点亮支持想法的关键依据句
                    </p>
                  </template>
                </div>

          <!-- 古诗 / 小古文逐句译文折叠 -->
          <details
            v-if="activeStory.translation?.length"
            :key="`trans-${activeStory.id}`"
            class="cn-translation-box"
          >
            <summary>📖 查看逐句译文与字词小注</summary>
            <div class="cn-translation-body">
              <p
                v-for="(line, idx) in activeStory.translation"
                :key="idx"
                :class="{ 'cn-translation-note': line.startsWith('小注：') }"
              >
                {{ line }}
              </p>
            </div>
          </details>

          <!-- 3 选 1 找依据小测 -->
          <section class="cn-check-card" aria-labelledby="cn-check-heading">
            <div class="cn-check-head">
              <span class="cn-q-badge mint">🔎 找依据小测</span>
              <span v-if="isCheckCorrect" class="cn-check-pass">已找准依据 ✓</span>
            </div>
            <h2 id="cn-check-heading">{{ activeStory.readingCheck.prompt }}</h2>
            <div class="cn-check-options">
              <button
                v-for="(opt, idx) in activeStory.readingCheck.options"
                :key="idx"
                type="button"
                class="cn-check-option"
                :class="{
                  selected: selectedCheckIndex === idx,
                  correct: selectedCheckIndex === idx && idx === activeStory.readingCheck.correctIndex,
                  gentle: selectedCheckIndex === idx && idx !== activeStory.readingCheck.correctIndex
                }"
                :aria-pressed="selectedCheckIndex === idx"
                @click="selectCheckOption(idx as 0 | 1 | 2)"
              >
                <span class="cn-option-letter">{{ ['A', 'B', 'C'][idx] }}</span>
                <span class="cn-option-text">{{ opt }}</span>
              </button>
            </div>
            <div
              v-if="selectedCheckIndex !== null"
              class="cn-check-feedback"
              :class="isCheckCorrect ? 'correct' : 'gentle'"
              role="status"
            >
              <p v-if="isCheckCorrect">
                🌟 找对啦！{{ activeStory.readingCheck.explanation }}
              </p>
              <p v-else>
                🌱 再回到上面短文找一找关键词吧，点一点另一个选项试试看！
              </p>
            </div>
          </section>

          <!-- 阅读思考与微仿写区 -->
          <section class="cn-question-box" aria-labelledby="cn-question-title">
            <span class="cn-q-badge">{{ activeStory.questionBadge }}</span>
            <h2 id="cn-question-title">{{ activeStory.questionTitle }}</h2>
            <p>{{ activeStory.questionGuide }}</p>
            <textarea
              v-model="noteDraft"
              class="cn-textarea"
              rows="4"
              aria-labelledby="cn-question-title"
              placeholder="写下你的想法，或试着完成下面的微仿写，也可以先口头说给家长听……"
            ></textarea>

            <div class="cn-writing-prompt">
              <span class="cn-writing-icon" aria-hidden="true">✍️</span>
              <p>{{ activeStory.writingPrompt }}</p>
            </div>

            <div v-if="showEvidenceHint" class="cn-feedback-box" role="status">
              <p>{{ activeStory.evidenceHint }}</p>
              <small>{{ activeStory.parentTip }}</small>
            </div>

            <div
              v-if="savedBanner"
              class="cn-saved-banner"
              role="status"
              aria-live="polite"
              aria-atomic="true"
            >
              <span
                v-if="showStamp"
                :key="stampKey"
                class="cn-stamp"
                aria-hidden="true"
              >★</span>
              <span class="cn-saved-text">{{ savedBanner }}</span>
            </div>

            <div v-if="savedBanner" class="cn-next-guide" aria-label="接下来可以做什么">
              <span class="cn-next-guide-label">接下来：</span>
              <button
                v-if="nextUnreadStory"
                type="button"
                class="cn-next-guide-btn"
                @click="goNextStory"
              >
                读下一篇《{{ nextUnreadStory.title }}》 →
              </button>
              <span v-else class="cn-next-guide-done">本年级精读全部打卡啦 🎉</span>
              <button type="button" class="cn-next-guide-btn ghost" @click="goSentencesFromLesson">
                去金句宝盒写一句 →
              </button>
            </div>

            <div class="cn-lesson-actions">
              <button type="button" class="os2-chamfer-btn mint" @click="submitStoryNote">
                {{ isStoryCompleted(activeStory.id) ? '更新阅读笔记 ✓' : '保存想法并看看提示 →' }}
              </button>
              <button type="button" class="btn btn-subtle" @click="showEvidenceHint = !showEvidenceHint">
                {{ showEvidenceHint ? '收起提示' : '先看伴读提示' }}
              </button>
            </div>
          </section>
              </div>
            </div>
          </div>
        </div>
      </div>
    </dialog>

    <!-- 弹窗 2：作文金句积累宝盒 -->
    <dialog
      ref="sentencesDialogRef"
      class="cn-lesson-dialog"
      closedby="any"
      aria-labelledby="cn-sentences-dialog-title"
      @close="onSentencesDialogClose"
    >
      <div class="dialog-panel cn-wide-panel">
        <div class="dialog-head">
          <div>
            <small class="cn-overline">WRITING TREASURE BOX · {{ GRADE_META[grade].label }} · 已收藏 {{ favoriteCount }}/{{ CHINESE_SENTENCES.length }} 句</small>
            <h1 id="cn-sentences-dialog-title">✨ 作文金句积累宝盒</h1>
          </div>
          <form method="dialog">
            <button type="submit" class="btn btn-subtle" aria-label="关闭金句弹窗" @click="closeSentencesDialog">
              关闭
            </button>
          </form>
        </div>

        <div class="dialog-body">
          <p class="cn-intro">读懂好句、拆解写法，再借着仿写支架写出自己的精彩句子。</p>
          <p class="cn-imitation-live" role="status" aria-live="polite">
            <template v-if="imitationNotice">{{ imitationNotice }}</template>
            <template v-else-if="savedImitationCount > 0">我的作品集：已写 {{ savedImitationCount }} 句仿写 ✨</template>
          </p>

          <div class="cn-sentence-toolbar">
            <div class="os2-drawer-tabs" role="group" aria-label="金句年级范围">
              <button
                type="button"
                class="os2-drawer-tab"
                :class="{ active: sentenceScope === 'grade' }"
                :aria-pressed="sentenceScope === 'grade'"
                @click="setSentenceScope('grade')"
              >
                {{ GRADE_META[grade].label }}（{{ gradeSentences.length }} 句）
              </button>
              <button
                type="button"
                class="os2-drawer-tab"
                :class="{ active: sentenceScope === 'all' }"
                :aria-pressed="sentenceScope === 'all'"
                @click="setSentenceScope('all')"
              >
                全站（{{ CHINESE_SENTENCES.length }} 句）
              </button>
            </div>

            <div class="cn-sentence-toolbar-actions">
              <button
                type="button"
                class="cn-fav-filter-btn"
                :class="{ active: onlyFavorites }"
                :aria-pressed="onlyFavorites"
                @click="toggleOnlyFavorites"
              >
                <span aria-hidden="true">♥</span> 仅看已收藏（{{ scopedFavoriteCount }}）
              </button>

              <div class="cn-recite-bar" role="group" aria-label="作文金句默写自测控制">
                <button
                  type="button"
                  class="cn-recite-toggle"
                  :class="{ active: sentenceReciteMode }"
                  :aria-pressed="sentenceReciteMode"
                  @click="toggleSentenceReciteMode"
                >
                  <span aria-hidden="true">{{ sentenceReciteMode ? '👁️' : '🙈' }}</span> {{ sentenceReciteMode ? '显示原句' : '默写自测' }}
                </button>
                <template v-if="sentenceReciteMode">
                  <button
                    type="button"
                    class="cn-recite-action"
                    @click="revealAllSentenceBlanks"
                  >
                    全部揭晓
                  </button>
                  <button
                    type="button"
                    class="cn-recite-action"
                    @click="hideAllSentenceBlanks"
                  >
                    重新遮住
                  </button>
                </template>
              </div>
            </div>
          </div>

          <div class="cn-sentence-search-bar">
            <label for="cn-sentence-search-input" class="visually-hidden">搜索作文金句关键词</label>
            <input
              id="cn-sentence-search-input"
              v-model="sentenceQuery"
              type="search"
              class="cn-sentence-search-input"
              placeholder="🔎 搜索金句关键词（如：月亮、心跳、春风、细节…）"
              autocomplete="off"
            />
            <button
              v-if="sentenceQuery.trim()"
              type="button"
              class="cn-recite-action"
              @click="sentenceQuery = ''"
            >
              清空
            </button>
          </div>

          <div class="cn-cat-row" role="group" aria-label="作文金句分类">
            <button
              v-for="cat in CHINESE_SENTENCE_CATEGORIES"
              :key="cat"
              type="button"
              class="cn-cat-pill"
              :class="{ active: activeCategory === cat }"
              :aria-pressed="activeCategory === cat"
              @click="selectCategory(cat)"
            >
              {{ cat }}
            </button>
          </div>

          <div v-if="filteredSentences.length === 0" class="star-empty-state">
            <svg width="64" height="64" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="color: var(--star-brand-600);">
              <rect x="12" y="10" width="40" height="44" rx="8" />
              <path d="M22 24h20M22 33h14M22 42h10" />
              <circle cx="44" cy="42" r="6" />
            </svg>
            <p v-if="sentenceQuery.trim()">还没找到包含「{{ sentenceQuery.trim() }}」的金句，换个词或去全站宝盒逛逛吧</p>
            <p v-else-if="onlyFavorites">你的第一句收藏金句正在等你，点卡片右上角「收藏」收进宝盒吧</p>
            <p v-else>这个分类暂时还没有金句，去全部金句里挑一句喜欢的吧</p>
            <button
              type="button"
              class="btn btn-sky"
              @click="sentenceQuery = ''; onlyFavorites = false; activeCategory = '全部'; sentenceScope = 'all'"
            >
              查看全部金句
            </button>
          </div>

          <div v-else class="cn-sentence-grid">
            <article
              v-for="(item, itemIdx) in filteredSentences"
              :key="item.title"
              class="cn-sentence-card"
            >
              <div class="cn-sentence-meta">
                <span class="cn-sentence-title">
                  {{ item.cat }} · {{ item.title }}
                  <em v-if="sentenceScope === 'all'" class="cn-sentence-grade">{{ GRADE_META[item.grade].label }}</em>
                </span>
                <button
                  type="button"
                  class="cn-heart-btn"
                  :class="{ saved: isSentenceSaved(item.title) }"
                  :aria-pressed="isSentenceSaved(item.title)"
                  :aria-label="isSentenceSaved(item.title) ? `取消收藏${item.title}` : `收藏${item.title}`"
                  @click="onToggleFavorite(item.title)"
                >
                  <span aria-hidden="true">{{ isSentenceSaved(item.title) ? '♥' : '♡' }}</span> {{ isSentenceSaved(item.title) ? '已藏' : '收藏' }}
                </button>
              </div>
              <blockquote v-if="sentenceReciteMode">
                “<template v-for="(seg, segIdx) in (sentenceReciteMap.get(item.title) ?? [])" :key="seg.key"><button
                    v-if="seg.masked"
                    type="button"
                    class="cn-recite-blank"
                    :class="{ revealed: revealedSentenceKeys.has(seg.key) }"
                    :aria-pressed="revealedSentenceKeys.has(seg.key)"
                    :aria-label="revealedSentenceKeys.has(seg.key) ? undefined : `点击看这句（${item.title}第${segIdx + 1}处）`"
                    @click="toggleSentenceReveal(seg.key)"
                  >{{ revealedSentenceKeys.has(seg.key) ? seg.text : '点击看这句' }}</button><template v-else>{{ seg.text }}</template></template>”
              </blockquote>
              <blockquote v-else>“{{ item.text }}”</blockquote>
              <p v-if="savedImitationOf(item.title)" class="cn-my-imitation-saved">
                <span class="cn-my-imitation-badge">我的仿写</span>
                <span class="cn-my-imitation-text">{{ savedImitationOf(item.title) }}</span>
              </p>
              <details class="cn-my-imitation">
                <summary>✍️ 我也写一句（微仿写）</summary>
                <div class="cn-my-imitation-body">
                  <label :for="`cn-imitation-${item.grade}-${itemIdx}`" class="cn-my-imitation-label">
                    照着「{{ item.title }}」的写法，写一句关于你自己生活的句子
                  </label>
                  <textarea
                    :id="`cn-imitation-${item.grade}-${itemIdx}`"
                    class="cn-textarea cn-my-imitation-input"
                    rows="2"
                    :maxlength="imitationMaxLength"
                    :value="imitationDraftOf(item.title)"
                    placeholder="写一句就好，不用很长～"
                    @input="onImitationInput(item.title, $event)"
                  ></textarea>
                  <div class="cn-my-imitation-actions">
                    <span class="cn-my-imitation-count">
                      {{ imitationDraftOf(item.title).length }}/{{ imitationMaxLength }}
                    </span>
                    <button
                      type="button"
                      class="cn-recite-action"
                      :disabled="!savedImitationOf(item.title) && !imitationDraftOf(item.title)"
                      @click="clearImitation(item.title)"
                    >
                      清空
                    </button>
                    <button
                      type="button"
                      class="cn-recite-toggle active"
                      @click="saveImitation(item.title)"
                    >
                      保存这句
                    </button>
                  </div>
                </div>
              </details>
              <details class="cn-tip-details">
                <summary>✨ 这句话可以怎么学与仿写？</summary>
                <p>{{ item.tip }}</p>
                <div class="cn-imitation-box">
                  <div class="cn-imitation-row">
                    <small>🧩 仿写支架</small>
                    <p>{{ item.imitationFrame }}</p>
                  </div>
                  <div class="cn-imitation-row">
                    <small>✍️ 校园生活范例</small>
                    <p>{{ item.sampleImitation }}</p>
                  </div>
                </div>
              </details>
            </article>
          </div>
        </div>
      </div>
    </dialog>

    <!-- 弹窗 3：12 周阅读路线、今日 4 步伴读与能力成长 -->
    <dialog
      ref="journeyDialogRef"
      class="cn-lesson-dialog"
      closedby="any"
      aria-labelledby="cn-journey-dialog-title"
    >
      <div class="dialog-panel cn-wide-panel">
        <div class="dialog-head">
          <div>
            <small class="cn-overline">YOUR 12-WEEK JOURNEY · {{ GRADE_META[grade].label }}</small>
            <h1 id="cn-journey-dialog-title">🌱 12周阅读路线与成长</h1>
          </div>
          <form method="dialog">
            <button type="submit" class="btn btn-subtle" aria-label="关闭阅读路线弹窗" @click="closeJourneyDialog">
              关闭
            </button>
          </form>
        </div>

        <div class="dialog-body">
          <section class="cn-block" aria-labelledby="cn-daily-heading">
            <div class="cn-block-head">
              <div>
                <small class="cn-overline">TODAY · ABOUT 20 MIN</small>
                <h2 id="cn-daily-heading">今天的阅读任务</h2>
              </div>
              <span class="cn-tag">{{ GRADE_META[grade].label }}适用</span>
            </div>
            <div class="cn-task-grid">
              <button
                v-for="task in dailyTasks"
                :key="task.id"
                type="button"
                class="cn-task-card"
                @click="onDailyTaskClick(task.action)"
              >
                <span class="cn-task-icon" :class="task.tone" aria-hidden="true">{{ task.emoji }}</span>
                <div class="cn-task-copy">
                  <small>{{ task.durationLabel }}</small>
                  <strong>{{ task.title }}</strong>
                  <span>{{ task.description }}</span>
                </div>
                <span
                  v-if="task.id === 'task-read' && isStoryCompleted(recommendedStory.id)"
                  class="cn-done-mark"
                  aria-label="已完成"
                >
                  ✓
                </span>
              </button>
            </div>
          </section>

          <section class="cn-block" aria-labelledby="cn-journey-heading">
            <div class="cn-block-head">
              <div>
                <small class="cn-overline">3 STAGES · {{ CHINESE_GRADE_META[grade].phaseGoal }}</small>
                <h2 id="cn-journey-heading">我的阅读路线（{{ gradeDoneCount }}/{{ gradeStories.length }} 篇）</h2>
              </div>
              <span class="cn-tag accent">当前：{{ activePhaseLabel }}</span>
            </div>
            <div class="cn-journey-grid">
              <article
                v-for="phase in journeyPhases"
                :key="phase.id"
                class="cn-phase-card"
                :class="phase.status"
              >
                <div class="cn-phase-top">
                  <span class="cn-phase-marker">{{ phase.step }}</span>
                  <small>{{ phase.weeks.split(' · ')[0] }}</small>
                  <span class="cn-phase-status" :class="phase.status">
                    {{ phaseStatusLabel(phase.status) }}
                  </span>
                  <span class="cn-phase-emoji" aria-hidden="true">{{ phase.emoji }}</span>
                </div>
                <h3>{{ phase.title }}</h3>
                <p>{{ phase.description }}</p>
                <div class="cn-bar">
                  <span :style="{ width: `${phase.progressPercent}%` }"></span>
                </div>
                <span class="cn-phase-foot">{{ phase.footNote }}</span>
                <div class="cn-phase-stories">
                  <button
                    v-for="story in phase.stories"
                    :key="story.id"
                    type="button"
                    class="cn-phase-story-btn"
                    :class="{ done: isStoryCompleted(story.id) }"
                    @click="openStoryFromJourney(story)"
                  >
                    <span class="cn-phase-story-genre">{{ story.genre }}</span>
                    <span class="cn-phase-story-title">{{ story.title }}</span>
                    <span class="cn-phase-story-mark" aria-hidden="true">
                      {{ isStoryCompleted(story.id) ? '✓' : '→' }}
                    </span>
                  </button>
                </div>
              </article>
            </div>
          </section>

          <section class="cn-block cn-growth-panel" aria-labelledby="cn-growth-heading">
            <div class="cn-growth-copy">
              <small class="cn-overline">SMALL STEPS, BIG GROWTH</small>
              <h2 id="cn-growth-heading">每一步进步，都看得见</h2>
              <p>基于真实精读打卡与金句积累，追踪概括、找依据与表达仿写三项能力的成长。</p>
            </div>
            <div class="cn-skills">
              <div v-for="bar in skillBars" :key="bar.label" class="cn-skill-row">
                <span>{{ bar.label }}</span>
                <div class="cn-skill-bar"><i :style="{ width: `${bar.percent}%` }"></i></div>
                <b>{{ bar.status }}</b>
              </div>
            </div>
          </section>
        </div>
      </div>
    </dialog>
  </section>
</template>
