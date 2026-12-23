<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  ArrowLeftRight,
  BookmarkPlus,
  Check,
  CheckCircle2,
  ChevronRight,
  Eye,
  Headphones,
  Mic,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Volume2
} from 'lucide-vue-next';
import { triggerStarMoment } from '../../../../packages/shared/src/starMoment.ts';
import { markCrossAppTaskDone } from '../../../../packages/shared/src/crossAppCheckin.ts';
import { localDate } from '../domain';
import { hasVocabItem, type EnglishVocabItem } from '../vocabBox';
import {
  ROLEPLAY_THEATER_SCENES,
  countDualRoleMasteredScenes,
  filterRoleplayScenes,
  getRoleplaySceneById,
  getSpeechParamsForSpeaker,
  readRoleplayProgress,
  recordRoleplayCompletion,
  type RoleplayLine,
  type RoleplayPromptMode,
  type RoleplayScene,
  type RoleplaySpeaker,
  type RoleplayTermFilter,
  type RoleplayTheaterProgress
} from '../englishRoleplayTheater';

const props = defineProps<{
  childId?: string;
  vocabItems?: EnglishVocabItem[];
  initialSceneId?: string;
}>();

const emit = defineEmits<{
  'toggle-vocab': [payload: { en: string; zh: string; source?: string }];
}>();

const MAX_RECORD_SECONDS = 15;

// ==================== 剧目选择、选角与剧场状态 ====================
const progress = ref<RoleplayTheaterProgress>(readRoleplayProgress(props.childId));
const termFilter = ref<RoleplayTermFilter>('all');
const selectedSceneId = ref<string>(
  (props.initialSceneId && getRoleplaySceneById(props.initialSceneId)?.id) ||
    ROLEPLAY_THEATER_SCENES[0]!.id
);
const userRole = ref<RoleplaySpeaker>('B');
const promptMode = ref<RoleplayPromptMode>('full');
const speechRate = ref<0.85 | 1>(0.85);

type TheaterPhase = 'setup' | 'performing' | 'finished';
const stagePhase = ref<TheaterPhase>('setup');
const activeLineIndex = ref<number>(0);
const completedLineIds = ref<string[]>([]);
const peekLineIds = ref<string[]>([]);
const theaterNotice = ref<string>('');
const micNotice = ref<string>('');
const micFallbackMode = ref<boolean>(false);

// 每句孩子录下的本地 Blob URL（严格追踪并在覆盖/切幕/切角/卸载时全部 URL.revokeObjectURL）
const lineRecordingUrls = ref<Record<string, string>>({});
const lineRecordingDurations = ref<Record<string, number>>({});

// 语音播放与合播状态
const speakingLineId = ref<string>('');
const playingAudioLineId = ref<string>('');
const isComboPlaying = ref<boolean>(false);
const comboActiveLineIndex = ref<number>(-1);
const comboLineStatusText = ref<string>('');

// 录音状态
const isRecording = ref<boolean>(false);
const isRequestingMic = ref<boolean>(false);
const recordingSeconds = ref<number>(0);
const recordingTargetLineId = ref<string>('');

const speechSupported = computed(
  () =>
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
);

const recorderSupported = computed(
  () =>
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function') &&
    typeof MediaRecorder !== 'undefined'
);

const filteredScenes = computed<RoleplayScene[]>(() => filterRoleplayScenes(termFilter.value));

const currentScene = computed<RoleplayScene>(
  () =>
    getRoleplaySceneById(selectedSceneId.value) ??
    filteredScenes.value[0] ??
    ROLEPLAY_THEATER_SCENES[0]!
);

const systemRole = computed<RoleplaySpeaker>(() => (userRole.value === 'A' ? 'B' : 'A'));
const userRoleMeta = computed(() => currentScene.value.roles[userRole.value]);
const systemRoleMeta = computed(() => currentScene.value.roles[systemRole.value]);

const currentLine = computed<RoleplayLine | undefined>(
  () => currentScene.value.lines[activeLineIndex.value]
);

const isUserTurn = computed(
  () =>
    stagePhase.value === 'performing' &&
    Boolean(currentLine.value && currentLine.value.speaker === userRole.value)
);

const isSystemTurn = computed(
  () =>
    stagePhase.value === 'performing' &&
    Boolean(currentLine.value && currentLine.value.speaker === systemRole.value)
);

const completedSceneSet = computed(() => new Set(progress.value.completedSceneIds));
const completedSceneCount = computed(() => progress.value.completedSceneIds.length);
const dualRoleMasteredCount = computed(() => countDualRoleMasteredScenes(progress.value));

const recordedUserLineCount = computed(() =>
  currentScene.value.lines.filter(
    (line) => line.speaker === userRole.value && Boolean(lineRecordingUrls.value[line.id])
  ).length
);

const userTotalLineCount = computed(
  () => currentScene.value.lines.filter((line) => line.speaker === userRole.value).length
);

// ==================== 非响应底层资源句柄与单调令牌 ====================
let speechSeq = 0;
let turnAdvanceToken = 0;
let comboPlaybackToken = 0;
let recordSessionToken = 0;
let isUnmounted = false;

let activeStream: MediaStream | null = null;
let activeRecorder: MediaRecorder | null = null;
let recordedChunks: BlobPart[] = [];
let recordTickTimer: ReturnType<typeof setInterval> | null = null;
let recordStopTimer: ReturnType<typeof setTimeout> | null = null;
let turnDelayTimer: ReturnType<typeof setTimeout> | null = null;
let activeWaitResolve: ((completed: boolean) => void) | null = null;
let speechSafetyTimer: ReturnType<typeof setTimeout> | null = null;
let activeSpeechFinish: ((ok: boolean) => void) | null = null;
let discardPendingBlob = false;
let playbackAudio: HTMLAudioElement | null = null;
let activeAudioFinish: ((ok: boolean) => void) | null = null;

// ==================== 音频、语音与录音安全清理工具 ====================
function clearTurnDelayTimer() {
  if (turnDelayTimer !== null) {
    clearTimeout(turnDelayTimer);
    turnDelayTimer = null;
  }
  if (activeWaitResolve) {
    const resolveWait = activeWaitResolve;
    activeWaitResolve = null;
    resolveWait(false);
  }
}

function clearSpeechSafetyTimer() {
  if (speechSafetyTimer !== null) {
    clearTimeout(speechSafetyTimer);
    speechSafetyTimer = null;
  }
}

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

function stopSpeech() {
  speechSeq += 1;
  clearSpeechSafetyTimer();
  speakingLineId.value = '';
  if (activeSpeechFinish) {
    const finishSpeech = activeSpeechFinish;
    activeSpeechFinish = null;
    finishSpeech(false);
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // 忽略部分浏览器清理异常
    }
  }
}

function stopPlaybackAudio() {
  playingAudioLineId.value = '';
  if (activeAudioFinish) {
    const finishAudio = activeAudioFinish;
    activeAudioFinish = null;
    finishAudio(false);
  }
  if (!playbackAudio) return;
  const audio = playbackAudio;
  playbackAudio = null;
  try {
    audio.onended = null;
    audio.onerror = null;
    audio.pause();
    audio.currentTime = 0;
    audio.src = '';
  } catch {
    // 忽略清理异常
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

function stopActiveRecorderOnly() {
  recordSessionToken += 1;
  discardPendingBlob = true;
  clearRecordTimers();
  isRecording.value = false;
  isRequestingMic.value = false;
  recordingSeconds.value = 0;
  recordingTargetLineId.value = '';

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
  recordedChunks = [];
}

function revokeSingleRecordingUrl(lineId: string) {
  const existing = lineRecordingUrls.value[lineId];
  if (!existing) return;
  try {
    URL.revokeObjectURL(existing);
  } catch {
    // 忽略释放异常
  }
  const nextUrls = { ...lineRecordingUrls.value };
  delete nextUrls[lineId];
  lineRecordingUrls.value = nextUrls;

  const nextDurations = { ...lineRecordingDurations.value };
  delete nextDurations[lineId];
  lineRecordingDurations.value = nextDurations;
}

function revokeAllRecordingUrls() {
  const urls = Object.values(lineRecordingUrls.value);
  for (const url of urls) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // 忽略释放异常
    }
  }
  lineRecordingUrls.value = {};
  lineRecordingDurations.value = {};
}

function stopComboPlayback() {
  comboPlaybackToken += 1;
  clearTurnDelayTimer();
  isComboPlaying.value = false;
  comboActiveLineIndex.value = -1;
  comboLineStatusText.value = '';
  stopSpeech();
  stopPlaybackAudio();
}

function stopAllActiveMedia(revokeBlobs: boolean) {
  turnAdvanceToken += 1;
  clearTurnDelayTimer();
  stopComboPlayback();
  stopActiveRecorderOnly();
  if (revokeBlobs) {
    revokeAllRecordingUrls();
  }
}

// ==================== 角色语音朗读（区分 A/B 音高与语速 + 超时兜底） ====================
function speakLinePromise(
  scene: RoleplayScene,
  line: RoleplayLine,
  overrideRate?: 0.85 | 1
): Promise<boolean> {
  return new Promise((resolve) => {
    stopSpeech();
    const clean = line.en.trim();
    if (!clean || !speechSupported.value) {
      resolve(false);
      return;
    }

    const mySeq = speechSeq;
    const params = getSpeechParamsForSpeaker(scene, line.speaker, overrideRate ?? speechRate.value);
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      if (activeSpeechFinish === finish) {
        activeSpeechFinish = null;
      }
      clearSpeechSafetyTimer();
      if (mySeq === speechSeq) {
        speakingLineId.value = '';
      }
      resolve(ok);
    };
    activeSpeechFinish = finish;

    try {
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.lang = 'en-US';
      utterance.pitch = params.pitch;
      utterance.rate = params.rate;
      speakingLineId.value = line.id;

      utterance.onend = () => finish(true);
      utterance.onerror = () => finish(false);

      // 安全兜底，防止个别浏览器 speechSynthesis 不回调 onend 导致卡住
      const fallbackMs = Math.max(4500, Math.min(11000, clean.length * 140));
      speechSafetyTimer = setTimeout(() => {
        finish(true);
      }, fallbackMs);

      window.speechSynthesis.speak(utterance);
    } catch {
      finish(false);
    }
  });
}

function playPreviewLine(line: RoleplayLine) {
  theaterNotice.value = '';
  if (speakingLineId.value === line.id) {
    stopSpeech();
    return;
  }
  stopComboPlayback();
  stopPlaybackAudio();
  if (!speechSupported.value) {
    theaterNotice.value = '当前浏览器暂不支持英语语音示范，可直接对照发音提示开口演戏。';
    return;
  }
  void speakLinePromise(currentScene.value, line);
}

function playAudioBlobPromise(lineId: string, url: string): Promise<boolean> {
  return new Promise((resolve) => {
    stopPlaybackAudio();
    try {
      const audio = new Audio(url);
      playbackAudio = audio;
      playingAudioLineId.value = lineId;

      let settled = false;
      const finish = (ok: boolean) => {
        if (settled) return;
        settled = true;
        if (activeAudioFinish === finish) {
          activeAudioFinish = null;
        }
        if (playbackAudio === audio) {
          stopPlaybackAudio();
        }
        resolve(ok);
      };
      activeAudioFinish = finish;

      audio.onended = () => finish(true);
      audio.onerror = () => finish(false);

      void audio.play().catch(() => finish(false));
    } catch {
      stopPlaybackAudio();
      resolve(false);
    }
  });
}

function togglePlaySingleRecording(lineId: string) {
  const url = lineRecordingUrls.value[lineId];
  if (!url) return;
  if (playingAudioLineId.value === lineId && !isComboPlaying.value) {
    stopPlaybackAudio();
    return;
  }
  stopComboPlayback();
  stopSpeech();
  void playAudioBlobPromise(lineId, url).then((ok) => {
    if (!ok && !isUnmounted) {
      micNotice.value = '本地录音回放未就绪，可以点击重录或直接继续演戏。';
    }
  });
}

function waitMs(ms: number): Promise<boolean> {
  clearTurnDelayTimer();
  return new Promise((resolve) => {
    activeWaitResolve = resolve;
    turnDelayTimer = setTimeout(() => {
      turnDelayTimer = null;
      if (activeWaitResolve === resolve) {
        activeWaitResolve = null;
      }
      resolve(true);
    }, ms);
  });
}

// ==================== 剧场主流程：开演、对手轮、孩子录音/自检、杀青 ====================
function resetSceneSession(keepPhase: TheaterPhase = 'setup') {
  stopAllActiveMedia(true);
  stagePhase.value = keepPhase;
  activeLineIndex.value = 0;
  completedLineIds.value = [];
  peekLineIds.value = [];
  theaterNotice.value = '';
  micNotice.value = '';
}

function selectTerm(term: RoleplayTermFilter) {
  if (termFilter.value === term) return;
  termFilter.value = term;
  const list = filterRoleplayScenes(term);
  if (list.length > 0 && !list.some((s) => s.id === selectedSceneId.value)) {
    selectedSceneId.value = list[0]!.id;
    resetSceneSession('setup');
  }
}

function selectScene(sceneId: string) {
  if (selectedSceneId.value === sceneId) return;
  selectedSceneId.value = sceneId;
  resetSceneSession('setup');
}

function chooseRole(role: RoleplaySpeaker) {
  if (userRole.value === role) return;
  userRole.value = role;
  resetSceneSession('setup');
}

function swapRoleAndRestart() {
  userRole.value = userRole.value === 'A' ? 'B' : 'A';
  startPerformance();
}

function startPerformance() {
  resetSceneSession('performing');
  void runCurrentTurnIfSystem();
}

async function runCurrentTurnIfSystem() {
  if (stagePhase.value !== 'performing') return;
  const line = currentLine.value;
  if (!line || line.speaker !== systemRole.value) return;

  const myToken = ++turnAdvanceToken;
  theaterNotice.value = '';

  if (speechSupported.value) {
    await speakLinePromise(currentScene.value, line);
  } else {
    theaterNotice.value = '当前环境无系统语音，可阅读对手台词后点击「轮到我了 →」。';
    await waitMs(1300);
  }

  if (isUnmounted || myToken !== turnAdvanceToken || stagePhase.value !== 'performing') return;
  await waitMs(420);
  if (isUnmounted || myToken !== turnAdvanceToken || stagePhase.value !== 'performing') return;

  advanceAfterLine(line.id);
}

function replaySystemCurrentLine() {
  const line = currentLine.value;
  if (!line || line.speaker !== systemRole.value) return;
  turnAdvanceToken += 1;
  clearTurnDelayTimer();
  void runCurrentTurnIfSystem();
}

function skipSystemWait() {
  const line = currentLine.value;
  if (!line || line.speaker !== systemRole.value) return;
  turnAdvanceToken += 1;
  clearTurnDelayTimer();
  stopSpeech();
  advanceAfterLine(line.id);
}

function advanceAfterLine(lineId: string) {
  if (!completedLineIds.value.includes(lineId)) {
    completedLineIds.value = [...completedLineIds.value, lineId];
  }
  const nextIndex = activeLineIndex.value + 1;
  if (nextIndex >= currentScene.value.lines.length) {
    finishPerformance();
    return;
  }
  activeLineIndex.value = nextIndex;
  void runCurrentTurnIfSystem();
}

function finishPerformance() {
  turnAdvanceToken += 1;
  clearTurnDelayTimer();
  stopSpeech();
  stopActiveRecorderOnly();
  stagePhase.value = 'finished';

  progress.value = recordRoleplayCompletion(
    props.childId,
    currentScene.value.id,
    userRole.value,
    localDate()
  );
  markCrossAppTaskDone(props.childId, 'english-lab', localDate());
  triggerStarMoment({
    tier: 'task',
    message: `🎬 杀青啦！完成《${currentScene.value.title}》（扮演 ${userRoleMeta.value.name}）！`
  });
}

function goNextScene() {
  const list = filteredScenes.value;
  if (list.length === 0) return;
  const idx = list.findIndex((s) => s.id === currentScene.value.id);
  const next = list[(idx + 1) % list.length];
  if (!next) return;
  selectedSceneId.value = next.id;
  resetSceneSession('setup');
}

// ==================== 孩子演戏录音（完全沿用 v16 加固生命周期） ====================
async function startUserLineRecording(targetLine?: RoleplayLine) {
  const line = targetLine ?? currentLine.value;
  if (!line || isRequestingMic.value) return;

  micNotice.value = '';
  if (!recorderSupported.value) {
    micFallbackMode.value = true;
    micNotice.value =
      '当前浏览器暂不支持本地麦克风录音，已为你切换为「无录音跟演自检模式」——大声开口演完直接点下方打卡即可！';
    return;
  }

  stopComboPlayback();
  stopSpeech();
  stopPlaybackAudio();
  stopActiveRecorderOnly();

  const myToken = ++recordSessionToken;
  discardPendingBlob = false;
  isRequestingMic.value = true;
  recordingTargetLineId.value = line.id;

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (isUnmounted || myToken !== recordSessionToken) {
      stream.getTracks().forEach((track) => track.stop());
      if (myToken === recordSessionToken) {
        isRequestingMic.value = false;
        recordingTargetLineId.value = '';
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
      stopActiveRecorderOnly();
      micFallbackMode.value = true;
      micNotice.value =
        '录音设备暂不可用，已切换为「无录音跟演自检模式」，可以直接点击「我已开口读完」。';
    };

    recorder.onstop = () => {
      clearRecordTimers();
      isRecording.value = false;
      const finalDuration = Math.max(1, recordingSeconds.value);
      stopActiveMediaTracks();
      activeRecorder = null;
      recordingTargetLineId.value = '';

      if (
        isUnmounted ||
        myToken !== recordSessionToken ||
        discardPendingBlob ||
        recordedChunks.length === 0
      ) {
        recordedChunks = [];
        return;
      }

      const mimeType = recorder.mimeType || 'audio/webm';
      const blob = new Blob(recordedChunks, { type: mimeType });
      recordedChunks = [];

      // 覆盖同一句旧录音前必须先释放旧 Blob URL
      revokeSingleRecordingUrl(line.id);
      const nextUrl = URL.createObjectURL(blob);
      lineRecordingUrls.value = {
        ...lineRecordingUrls.value,
        [line.id]: nextUrl
      };
      lineRecordingDurations.value = {
        ...lineRecordingDurations.value,
        [line.id]: finalDuration
      };

      triggerStarMoment({ tier: 'tap', message: '🎙️ 这句配音录好啦！' });

      if (stagePhase.value === 'performing' && currentLine.value?.id === line.id) {
        advanceAfterLine(line.id);
      }
    };

    recorder.start();
    isRecording.value = true;
    recordingSeconds.value = 0;
    micFallbackMode.value = false;

    recordTickTimer = setInterval(() => {
      recordingSeconds.value = Math.min(MAX_RECORD_SECONDS, recordingSeconds.value + 1);
    }, 1000);

    recordStopTimer = setTimeout(() => {
      stopUserLineRecording();
    }, MAX_RECORD_SECONDS * 1000);
  } catch {
    if (isUnmounted || myToken !== recordSessionToken) return;
    stopActiveRecorderOnly();
    micFallbackMode.value = true;
    micNotice.value =
      '未开启麦克风权限或设备忙碌，已无缝切换为「无录音跟演自检模式」——自信开口演完点「我已开口读完」即可推进！';
  }
}

function stopUserLineRecording() {
  clearRecordTimers();
  if (activeRecorder && activeRecorder.state !== 'inactive') {
    try {
      activeRecorder.stop();
    } catch {
      stopActiveRecorderOnly();
    }
  } else {
    isRecording.value = false;
    recordingTargetLineId.value = '';
    stopActiveMediaTracks();
  }
}

function completeUserLineWithoutRecording() {
  const line = currentLine.value;
  if (!line || line.speaker !== userRole.value) return;
  if (isRecording.value || isRequestingMic.value) {
    stopActiveRecorderOnly();
  }
  stopSpeech();
  stopPlaybackAudio();
  triggerStarMoment({ tier: 'tap', message: '开口跟演打卡 +1！' });
  advanceAfterLine(line.id);
}

// ==================== 杀青整段合播回放（系统对手语音 + 孩子真实配音交替） ====================
async function toggleComboPlayback() {
  if (isComboPlaying.value) {
    stopComboPlayback();
    return;
  }

  stopActiveRecorderOnly();
  stopSpeech();
  stopPlaybackAudio();
  theaterNotice.value = '';
  micNotice.value = '';

  const myComboToken = ++comboPlaybackToken;
  isComboPlaying.value = true;
  const scene = currentScene.value;

  for (let idx = 0; idx < scene.lines.length; idx += 1) {
    if (isUnmounted || myComboToken !== comboPlaybackToken) return;
    const line = scene.lines[idx]!;
    comboActiveLineIndex.value = idx;

    if (line.speaker === userRole.value) {
      const userAudioUrl = lineRecordingUrls.value[line.id];
      if (userAudioUrl) {
        comboLineStatusText.value = `🎙️ 正在播放你的真实配音（${userRoleMeta.value.name}）`;
        const ok = await playAudioBlobPromise(line.id, userAudioUrl);
        if (!ok && myComboToken === comboPlaybackToken && speechSupported.value) {
          comboLineStatusText.value = '🔊 本地音频受限，学习机替身补位朗读中…';
          await speakLinePromise(scene, line);
        }
      } else {
        comboLineStatusText.value = '✨ 本句未录音，学习机替身补位朗读中…';
        if (speechSupported.value) {
          await speakLinePromise(scene, line);
        } else {
          await waitMs(1100);
        }
      }
    } else {
      comboLineStatusText.value = `🔊 对手 ${systemRoleMeta.value.name} 正在念台词…`;
      if (speechSupported.value) {
        await speakLinePromise(scene, line);
      } else {
        await waitMs(1100);
      }
    }

    if (isUnmounted || myComboToken !== comboPlaybackToken) return;
    await waitMs(380);
  }

  if (!isUnmounted && myComboToken === comboPlaybackToken) {
    isComboPlaying.value = false;
    comboActiveLineIndex.value = -1;
    comboLineStatusText.value = '';
    theaterNotice.value = '🎉 整幕合播完毕！你和学习机配合得太默契啦，试试互换角色再演一遍！';
  }
}

// ==================== 提词显示与生词宝盒辅助 ====================
function isLinePeeked(lineId: string): boolean {
  return peekLineIds.value.includes(lineId);
}

function togglePeekLine(lineId: string) {
  if (isLinePeeked(lineId)) {
    peekLineIds.value = peekLineIds.value.filter((id) => id !== lineId);
  } else {
    peekLineIds.value = [...peekLineIds.value, lineId];
  }
}

function shouldShowLineEnglish(line: RoleplayLine, idx: number): boolean {
  if (stagePhase.value === 'finished') return true;
  if (promptMode.value === 'full') return true;
  if (line.speaker !== userRole.value) return true;
  if (completedLineIds.value.includes(line.id)) return true;
  if (isLinePeeked(line.id)) return true;
  // setup 预热阶段或盲演/只看中文阶段对孩子台词隐藏英文
  return idx < activeLineIndex.value;
}

function shouldShowLineChinese(line: RoleplayLine, idx: number): boolean {
  if (stagePhase.value === 'finished') return true;
  if (promptMode.value !== 'blind') return true;
  if (line.speaker !== userRole.value) return true;
  if (completedLineIds.value.includes(line.id)) return true;
  if (isLinePeeked(line.id)) return true;
  return idx < activeLineIndex.value;
}

function isInVocab(word: string): boolean {
  return hasVocabItem(props.vocabItems ?? [], word);
}

function scenePlayedRoles(sceneId: string): RoleplaySpeaker[] {
  return progress.value.completedRolesByScene[sceneId] ?? [];
}

// ==================== 页面切后台与卸载清理 ====================
function handleVisibilityChange() {
  if (typeof document !== 'undefined' && document.hidden) {
    stopComboPlayback();
    if (isRecording.value || isRequestingMic.value) {
      stopActiveRecorderOnly();
    } else {
      stopSpeech();
      stopPlaybackAudio();
    }
  }
}

function handlePageHide() {
  stopAllActiveMedia(true);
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
  stopAllActiveMedia(true);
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
    progress.value = readRoleplayProgress(nextId);
    resetSceneSession('setup');
  }
);
</script>

<template>
  <section class="v18-rp-lab" aria-label="PEP 4A+4B 课本 Let's talk 分角色配音剧场">
    <!-- ==================== 顶部剧场概览卡 ==================== -->
    <section class="panel v18-rp-header" aria-label="分角色配音剧场总览">
      <div class="v18-rp-header-top">
        <div>
          <span class="v18-rp-pill">PEP 4A+4B 课本 Let's talk 12 幕情景剧 · 72 句纯正口语 · 本地配音不上传</span>
          <h2 class="v18-rp-title">🎭 英语 4A+4B 分角色配音剧场</h2>
          <p class="v18-rp-sub">
            选好你想演的课本角色，和学习机一问一答飙英语！演完 6 句即可「整段合播回放」，听见自己真正演完一整幕英文小剧场。
          </p>
        </div>
        <div class="v18-rp-kpi-row">
          <span class="v18-rp-kpi is-mint">已杀青 {{ completedSceneCount }}/12 幕</span>
          <span class="v18-rp-kpi is-sky">双角演满 {{ dualRoleMasteredCount }}/12</span>
          <span class="v18-rp-kpi">累计演出 {{ progress.totalPerformances }} 场</span>
        </div>
      </div>

      <div class="v18-rp-term-bar" role="group" aria-label="按学期筛选剧目">
        <button
          type="button"
          class="v18-rp-chip"
          :class="{ active: termFilter === 'all' }"
          :aria-pressed="termFilter === 'all'"
          @click="selectTerm('all')"
        >
          全部剧目（12 幕）
        </button>
        <button
          type="button"
          class="v18-rp-chip"
          :class="{ active: termFilter === '4A' }"
          :aria-pressed="termFilter === '4A'"
          @click="selectTerm('4A')"
        >
          4A 上册（6 幕）
        </button>
        <button
          type="button"
          class="v18-rp-chip"
          :class="{ active: termFilter === '4B' }"
          :aria-pressed="termFilter === '4B'"
          @click="selectTerm('4B')"
        >
          4B 下册（6 幕）
        </button>
      </div>
    </section>

    <!-- ==================== 12 幕剧目选单 ==================== -->
    <section class="v18-rp-scene-grid" aria-label="12 幕情景对话剧本选择">
      <button
        v-for="scene in filteredScenes"
        :key="scene.id"
        type="button"
        class="v18-rp-scene-card"
        :class="{
          active: currentScene.id === scene.id,
          completed: completedSceneSet.has(scene.id)
        }"
        :aria-pressed="currentScene.id === scene.id"
        @click="selectScene(scene.id)"
      >
        <span class="v18-rp-scene-top">
          <span class="v18-rp-unit-tag">{{ scene.sceneEmoji }} {{ scene.unitLabel }}</span>
          <span
            v-if="scenePlayedRoles(scene.id).length === 2"
            class="v18-rp-done-pill is-dual"
          >
            🏆 双角满贯
          </span>
          <span
            v-else-if="completedSceneSet.has(scene.id)"
            class="v18-rp-done-pill"
          >
            ✅ 已演 {{ scenePlayedRoles(scene.id).join('/') }}
          </span>
        </span>
        <strong class="v18-rp-scene-en">{{ scene.title }}</strong>
        <span class="v18-rp-scene-zh">{{ scene.zhTitle }}</span>
        <span class="v18-rp-scene-cast">
          {{ scene.roles.A.name }} &amp; {{ scene.roles.B.name }} · 6 句
        </span>
      </button>
    </section>

    <!-- ==================== 当前剧目控制与沉浸式配音舞台 ==================== -->
    <section class="panel v18-rp-stage" aria-live="polite">
      <div class="v18-rp-stage-head">
        <div class="v18-rp-stage-title-box">
          <div class="v18-rp-stage-tags">
            <span class="v18-rp-unit-tag">{{ currentScene.sceneEmoji }} {{ currentScene.unitLabel }}</span>
            <span class="v18-rp-role-tag">
              你演：{{ userRoleMeta.emoji }} {{ userRoleMeta.name }}（{{ userRoleMeta.zhName }}）
            </span>
            <span class="v18-rp-role-tag is-partner">
              对手：{{ systemRoleMeta.emoji }} {{ systemRoleMeta.name }}
            </span>
          </div>
          <h3>{{ currentScene.title }} · {{ currentScene.zhTitle }}</h3>
          <p class="v18-rp-scene-desc">{{ currentScene.sceneDesc }}</p>
        </div>

        <button
          type="button"
          class="book-quick-btn v18-rp-vocab-btn"
          :class="{ done: isInVocab(currentScene.keyVocab.en) }"
          :aria-pressed="isInVocab(currentScene.keyVocab.en)"
          @click="
            emit('toggle-vocab', {
              en: currentScene.keyVocab.en,
              zh: currentScene.keyVocab.zh,
              source: `配音剧场 · ${currentScene.unitLabel}`
            })
          "
        >
          <Check v-if="isInVocab(currentScene.keyVocab.en)" :size="15" aria-hidden="true" />
          <BookmarkPlus v-else :size="15" aria-hidden="true" />
          <span>
            {{
              isInVocab(currentScene.keyVocab.en)
                ? `已收「${currentScene.keyVocab.en}」`
                : `+ 宝盒：${currentScene.keyVocab.en}`
            }}
          </span>
        </button>
      </div>

      <!-- 选角 / 难度 / 语速控制台 -->
      <div class="v18-rp-controls-grid">
        <div class="v18-rp-control-block">
          <span class="v18-rp-control-label">1. 选择我要演的角色</span>
          <div class="v18-rp-role-switch" role="group" aria-label="选择扮演角色">
            <button
              type="button"
              class="v18-rp-role-btn"
              :class="{ active: userRole === 'A' }"
              :aria-pressed="userRole === 'A'"
              @click="chooseRole('A')"
            >
              <span>{{ currentScene.roles.A.emoji }} 我演 A：{{ currentScene.roles.A.name }}</span>
              <small>{{ currentScene.roles.A.zhName }}</small>
            </button>
            <button
              type="button"
              class="v18-rp-role-btn"
              :class="{ active: userRole === 'B' }"
              :aria-pressed="userRole === 'B'"
              @click="chooseRole('B')"
            >
              <span>{{ currentScene.roles.B.emoji }} 我演 B：{{ currentScene.roles.B.name }}</span>
              <small>{{ currentScene.roles.B.zhName }}</small>
            </button>
          </div>
        </div>

        <div class="v18-rp-control-block">
          <span class="v18-rp-control-label">2. 提词难度 &amp; 对手语速</span>
          <div class="v18-rp-mode-row">
            <div class="v18-rp-seg-group" role="group" aria-label="提词难度模式">
              <button
                type="button"
                class="v18-rp-seg-btn"
                :class="{ active: promptMode === 'full' }"
                :aria-pressed="promptMode === 'full'"
                @click="promptMode = 'full'"
              >
                👀 显示英中台词
              </button>
              <button
                type="button"
                class="v18-rp-seg-btn"
                :class="{ active: promptMode === 'zh-only' }"
                :aria-pressed="promptMode === 'zh-only'"
                @click="promptMode = 'zh-only'"
              >
                🌗 只看中文提示
              </button>
              <button
                type="button"
                class="v18-rp-seg-btn"
                :class="{ active: promptMode === 'blind' }"
                :aria-pressed="promptMode === 'blind'"
                @click="promptMode = 'blind'"
              >
                🙈 隐藏英文盲演
              </button>
            </div>

            <div class="v18-rp-rate-group" role="group" aria-label="对手朗读语速">
              <button
                type="button"
                class="v18-rp-rate-btn"
                :class="{ active: speechRate === 0.85 }"
                :aria-pressed="speechRate === 0.85"
                @click="speechRate = 0.85"
              >
                0.85x 慢速
              </button>
              <button
                type="button"
                class="v18-rp-rate-btn"
                :class="{ active: speechRate === 1 }"
                :aria-pressed="speechRate === 1"
                @click="speechRate = 1"
              >
                1.0x 原速
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- 顶部主操作条（开演前 / 演戏中 / 杀青后） -->
      <div v-if="stagePhase === 'setup'" class="v18-rp-launch-bar">
        <button type="button" class="button v18-rp-launch-btn" @click="startPerformance">
          <Play :size="18" aria-hidden="true" />
          <span>🎬 开始本幕分角色配音（我演 {{ userRoleMeta.name }}）</span>
        </button>
        <p class="v18-rp-launch-hint">
          开演前也可以点击下方任意气泡的「听示范」熟悉台词；无麦克风时自动支持「无录音跟演自检模式」。
        </p>
      </div>

      <div v-else-if="stagePhase === 'performing'" class="v18-rp-progress-strip">
        <div class="v18-rp-progress-copy">
          <strong>
            🎬 正在演出：第 {{ activeLineIndex + 1 }} / {{ currentScene.lines.length }} 句
          </strong>
          <span v-if="isUserTurn" class="v18-rp-turn-badge is-user">
            🎙️ 轮到你啦！扮演 {{ userRoleMeta.name }}
          </span>
          <span v-else class="v18-rp-turn-badge is-partner">
            🔊 对手 {{ systemRoleMeta.name }} 念台词中…
          </span>
        </div>
        <button
          type="button"
          class="text-button v18-rp-reset-btn"
          @click="resetSceneSession('setup')"
        >
          <RotateCcw :size="15" aria-hidden="true" />
          <span>返回选角</span>
        </button>
      </div>

      <!-- 🎉 杀青荣誉与整段合播卡 -->
      <section
        v-else
        class="v18-rp-finish-card"
        aria-label="本幕配音杀青与整段合播回放"
      >
        <div class="v18-rp-finish-head">
          <div>
            <span class="v18-rp-finish-pill">
              <Sparkles :size="15" aria-hidden="true" />
              <span>🎉 剧场杀青 · 精彩演完 6 句对话！</span>
            </span>
            <h4>
              太棒了！你扮演 {{ userRoleMeta.emoji }} {{ userRoleMeta.name }} 完成了《{{ currentScene.title }}》
            </h4>
            <p>
              本次共录制了 <strong>{{ recordedUserLineCount }}/{{ userTotalLineCount }}</strong> 句你的真实声音，点击下方即可把「学习机对手 + 你的配音」拼成一整幕英语情景剧合播回放！
            </p>
          </div>
        </div>

        <p v-if="isComboPlaying && comboLineStatusText" class="v18-rp-combo-status" role="status">
          {{ comboLineStatusText }}
        </p>

        <div class="v18-rp-finish-actions">
          <button
            type="button"
            class="button v18-rp-combo-btn"
            :class="{ 'is-playing': isComboPlaying }"
            @click="toggleComboPlayback"
          >
            <Square v-if="isComboPlaying" :size="17" aria-hidden="true" />
            <Headphones v-else :size="17" aria-hidden="true" />
            <span>{{ isComboPlaying ? '⏹️ 停止整段合播' : '🎧 整段对话合播回放' }}</span>
          </button>

          <button
            type="button"
            class="button secondary v18-rp-action-btn"
            @click="swapRoleAndRestart"
          >
            <ArrowLeftRight :size="16" aria-hidden="true" />
            <span>🔄 互换角色演 {{ systemRoleMeta.name }}</span>
          </button>

          <button
            type="button"
            class="button secondary v18-rp-action-btn"
            @click="startPerformance"
          >
            <RotateCcw :size="16" aria-hidden="true" />
            <span>再演一遍 {{ userRoleMeta.name }}</span>
          </button>

          <button
            type="button"
            class="button secondary v18-rp-action-btn"
            @click="goNextScene"
          >
            <span>下一幕剧场</span>
            <ChevronRight :size="16" aria-hidden="true" />
          </button>
        </div>
      </section>

      <p v-if="theaterNotice" class="v18-rp-notice" role="status">{{ theaterNotice }}</p>
      <p v-if="micNotice" class="v18-rp-notice is-mic" role="status">{{ micNotice }}</p>

      <!-- ==================== 双人对话剧场气泡流 ==================== -->
      <div class="v18-rp-dialogue-stream" role="list" aria-label="6 句双人对话剧本">
        <article
          v-for="(line, idx) in currentScene.lines"
          :key="line.id"
          role="listitem"
          class="v18-rp-bubble-row"
          :class="{
            'is-user-side': line.speaker === userRole,
            'is-partner-side': line.speaker !== userRole,
            'is-active-turn': stagePhase === 'performing' && idx === activeLineIndex,
            'is-user-turn-pulse':
              stagePhase === 'performing' && idx === activeLineIndex && line.speaker === userRole,
            'is-combo-active': isComboPlaying && idx === comboActiveLineIndex,
            'is-done': completedLineIds.includes(line.id) || stagePhase === 'finished'
          }"
        >
          <div class="v18-rp-bubble-card">
            <div class="v18-rp-bubble-head">
              <span class="v18-rp-speaker-badge">
                <span>{{ currentScene.roles[line.speaker].emoji }}</span>
                <strong>{{ currentScene.roles[line.speaker].name }}</strong>
                <small>{{ line.speaker === userRole ? '你演' : '对手' }} · 第 {{ idx + 1 }} 句</small>
              </span>

              <div class="v18-rp-bubble-status">
                <span
                  v-if="stagePhase === 'performing' && idx === activeLineIndex && line.speaker === userRole"
                  class="v18-rp-live-pill is-your-turn"
                >
                  🎙️ 轮到你啦！
                </span>
                <span
                  v-else-if="stagePhase === 'performing' && idx === activeLineIndex && line.speaker !== userRole"
                  class="v18-rp-live-pill is-partner-speaking"
                >
                  🔊 对手念词中…
                </span>
                <span
                  v-else-if="isComboPlaying && idx === comboActiveLineIndex"
                  class="v18-rp-live-pill is-combo"
                >
                  🎧 合播中…
                </span>
                <span
                  v-else-if="lineRecordingUrls[line.id]"
                  class="v18-rp-recorded-tag"
                >
                  🎙️ 已录 {{ lineRecordingDurations[line.id] ?? 1 }}s
                </span>
                <span
                  v-else-if="completedLineIds.includes(line.id) || stagePhase === 'finished'"
                  class="v18-rp-done-tag"
                >
                  ✅ 已完成
                </span>
              </div>
            </div>

            <!-- 英文台词（支持三档提词与偷看） -->
            <p v-if="shouldShowLineEnglish(line, idx)" class="v18-rp-line-en">
              {{ line.en }}
            </p>
            <p v-else class="v18-rp-line-hidden">
              🙈 英文台词已隐藏，试着直接开口说出来吧！
            </p>

            <!-- 中文台词 -->
            <p v-if="shouldShowLineChinese(line, idx)" class="v18-rp-line-zh">
              {{ line.zh }}
            </p>
            <p v-else class="v18-rp-line-hidden is-blind">
              🎭 盲演挑战中：先听对手台词，再结合下方语调提示脱口而出！
            </p>

            <!-- 发音 / 语调提示 -->
            <p class="v18-rp-line-tip">
              <strong>💡 演戏贴士：</strong>{{ line.tip }}
            </p>

            <!-- 气泡内工具按钮（非当前交互句：示范、偷看、回放我的录音） -->
            <div class="v18-rp-bubble-tools">
              <button
                type="button"
                class="v18-rp-mini-btn"
                :class="{ 'is-speaking': speakingLineId === line.id }"
                @click="playPreviewLine(line)"
              >
                <Volume2 :size="15" aria-hidden="true" />
                <span>{{ speakingLineId === line.id ? '停止示范' : '听示范' }}</span>
              </button>

              <button
                v-if="
                  line.speaker === userRole &&
                  promptMode !== 'full' &&
                  stagePhase !== 'finished' &&
                  !completedLineIds.includes(line.id)
                "
                type="button"
                class="v18-rp-mini-btn"
                @click="togglePeekLine(line.id)"
              >
                <Eye :size="15" aria-hidden="true" />
                <span>{{ isLinePeeked(line.id) ? '重新遮挡' : '偷看台词' }}</span>
              </button>

              <button
                v-if="lineRecordingUrls[line.id]"
                type="button"
                class="v18-rp-mini-btn is-mine"
                :class="{ 'is-speaking': playingAudioLineId === line.id }"
                @click="togglePlaySingleRecording(line.id)"
              >
                <Square v-if="playingAudioLineId === line.id" :size="14" aria-hidden="true" />
                <Play v-else :size="14" aria-hidden="true" />
                <span>
                  {{ playingAudioLineId === line.id ? '停止我的配音' : '听我的配音' }}
                </span>
              </button>

              <button
                v-if="stagePhase === 'finished' && line.speaker === userRole"
                type="button"
                class="v18-rp-mini-btn"
                :class="{ 'is-speaking': isRecording && recordingTargetLineId === line.id }"
                :disabled="isRequestingMic || (isRecording && recordingTargetLineId !== line.id)"
                @click="
                  isRecording && recordingTargetLineId === line.id
                    ? stopUserLineRecording()
                    : startUserLineRecording(line)
                "
              >
                <Square
                  v-if="isRecording && recordingTargetLineId === line.id"
                  :size="14"
                  aria-hidden="true"
                />
                <Mic v-else :size="14" aria-hidden="true" />
                <span>
                  {{
                    isRecording && recordingTargetLineId === line.id
                      ? `停止重录（${recordingSeconds}s）`
                      : lineRecordingUrls[line.id]
                        ? '重录这句'
                        : '补录这句'
                  }}
                </span>
              </button>
            </div>

            <!-- 当前激活句交互控制台 -->
            <div
              v-if="stagePhase === 'performing' && idx === activeLineIndex && isSystemTurn"
              class="v18-rp-turn-panel is-partner"
            >
              <button
                type="button"
                class="button secondary v18-rp-turn-btn"
                @click="replaySystemCurrentLine"
              >
                <Volume2 :size="16" aria-hidden="true" />
                <span>重听对手这句</span>
              </button>
              <button
                type="button"
                class="button v18-rp-turn-btn"
                @click="skipSystemWait"
              >
                <span>进入下一句</span>
                <ChevronRight :size="16" aria-hidden="true" />
              </button>
            </div>

            <div
              v-else-if="stagePhase === 'performing' && idx === activeLineIndex && isUserTurn"
              class="v18-rp-turn-panel is-user"
            >
              <button
                v-if="!isRecording"
                type="button"
                class="button v18-rp-turn-btn"
                :class="{ secondary: micFallbackMode }"
                :disabled="isRequestingMic"
                @click="startUserLineRecording(line)"
              >
                <Mic :size="17" aria-hidden="true" />
                <span>
                  {{
                    isRequestingMic
                      ? '正在请求麦克风…'
                      : micFallbackMode
                        ? '重试麦克风录音'
                        : '🎙️ 开始录音演这句'
                  }}
                </span>
              </button>

              <button
                v-else
                type="button"
                class="button v18-rp-turn-btn v18-rp-stop-rec-btn"
                @click="stopUserLineRecording"
              >
                <Square :size="16" aria-hidden="true" />
                <span>⏹️ 录好了，演下一句（{{ recordingSeconds }}s / {{ MAX_RECORD_SECONDS }}s）</span>
              </button>

              <button
                type="button"
                class="v18-rp-self-btn"
                :class="{ 'is-primary-fallback': micFallbackMode }"
                @click="completeUserLineWithoutRecording"
              >
                <CheckCircle2 :size="17" aria-hidden="true" />
                <span>✅ 我已开口读完（下一句）</span>
              </button>
            </div>
          </div>
        </article>
      </div>
    </section>
  </section>
</template>

<style scoped>
.v18-rp-lab {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
  box-sizing: border-box;
}

.v18-rp-header,
.v18-rp-stage {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 20px;
  min-width: 0;
  box-sizing: border-box;
}

.v18-rp-header-top,
.v18-rp-stage-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}

.v18-rp-pill,
.v18-rp-unit-tag,
.v18-rp-role-tag,
.v18-rp-kpi {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 11px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 800;
}

.v18-rp-pill {
  background: #f0ecff;
  color: #5b21b6;
  margin-bottom: 6px;
}

.v18-rp-title {
  margin: 0;
  font-size: 22px;
  line-height: 1.35;
  color: var(--star-ink, #1e2d48);
}

.v18-rp-sub {
  margin: 6px 0 0;
  font-size: 14px;
  line-height: 1.6;
  color: var(--star-ink-muted, #4b5f82);
}

.v18-rp-kpi-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.v18-rp-kpi {
  background: #f3f0ff;
  color: #5b21b6;
  font-variant-numeric: tabular-nums;
}

.v18-rp-kpi.is-mint {
  background: #e4fbf2;
  color: #065f46;
}

.v18-rp-kpi.is-sky {
  background: #e4f4ff;
  color: #075985;
}

.v18-rp-term-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.v18-rp-chip {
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

.v18-rp-chip.active {
  background: linear-gradient(135deg, #e4fbf2 0%, #e7f6ff 100%);
  border-color: #0d9488;
  color: #065f46;
}

/* ==================== 12 幕剧目选择网格 ==================== */
.v18-rp-scene-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.v18-rp-scene-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 5px;
  min-height: 104px;
  padding: 12px 14px;
  border-radius: 16px;
  border: 1.5px solid rgba(116, 174, 222, 0.24);
  background: var(--en-card-glass, rgba(255, 255, 255, 0.94));
  color: var(--star-ink, #1e2d48);
  text-align: left;
  cursor: pointer;
  min-width: 0;
  transition: transform 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease;
}

.v18-rp-scene-card:hover {
  border-color: #0d9488;
  transform: translateY(-1px);
}

.v18-rp-scene-card.active {
  background: linear-gradient(135deg, #e4fbf2 0%, #eff8ff 100%);
  border-color: #0d9488;
  box-shadow: 0 6px 16px rgba(13, 148, 136, 0.14);
}

.v18-rp-scene-card.completed:not(.active) {
  background: linear-gradient(135deg, #f3fdf8 0%, #ffffff 100%);
  border-color: rgba(16, 185, 129, 0.34);
}

.v18-rp-scene-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  width: 100%;
  flex-wrap: wrap;
}

.v18-rp-unit-tag {
  background: #e4f4ff;
  color: #075985;
}

.v18-rp-done-pill {
  padding: 2px 8px;
  border-radius: 999px;
  background: #dcfce7;
  color: #166534;
  font-size: 11px;
  font-weight: 800;
  white-space: nowrap;
}

.v18-rp-done-pill.is-dual {
  background: #fef3c7;
  color: #92400e;
}

.v18-rp-scene-en {
  font-size: 15px;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.v18-rp-scene-zh {
  font-size: 13px;
  font-weight: 700;
  color: var(--star-ink-muted, #4b5f82);
}

.v18-rp-scene-cast {
  font-size: 12px;
  color: var(--star-ink-muted, #4b5f82);
}

/* ==================== 舞台头与选角控制台 ==================== */
.v18-rp-stage-title-box {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  flex: 1 1 280px;
}

.v18-rp-stage-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.v18-rp-role-tag {
  background: #e4fbf2;
  color: #065f46;
}

.v18-rp-role-tag.is-partner {
  background: #f0ecff;
  color: #5b21b6;
}

.v18-rp-stage-title-box h3 {
  margin: 0;
  font-size: 20px;
  line-height: 1.35;
  color: var(--star-ink, #1e2d48);
  overflow-wrap: anywhere;
}

.v18-rp-scene-desc {
  margin: 0;
  font-size: 14px;
  line-height: 1.6;
  color: var(--star-ink-muted, #4b5f82);
}

.v18-rp-vocab-btn {
  min-height: 40px;
  padding: 0 12px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  flex-shrink: 0;
}

.v18-rp-controls-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  padding: 14px;
  border-radius: 16px;
  background: linear-gradient(135deg, #f5fbff 0%, #f4fdf9 100%);
  border: 1px solid rgba(116, 174, 222, 0.24);
}

.v18-rp-control-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.v18-rp-control-label {
  font-size: 12px;
  font-weight: 800;
  color: var(--star-ink-muted, #4b5f82);
}

.v18-rp-role-switch {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.v18-rp-role-btn {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-height: 48px;
  padding: 8px 12px;
  border-radius: 13px;
  border: 1.5px solid rgba(116, 174, 222, 0.3);
  background: #ffffff;
  color: var(--star-ink, #1e2d48);
  font-size: 13px;
  font-weight: 800;
  text-align: left;
  cursor: pointer;
}

.v18-rp-role-btn small {
  font-size: 11px;
  font-weight: 700;
  color: var(--star-ink-muted, #4b5f82);
}

.v18-rp-role-btn.active {
  background: linear-gradient(135deg, #e4fbf2 0%, #e7f6ff 100%);
  border-color: #0d9488;
  color: #065f46;
}

.v18-rp-mode-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.v18-rp-seg-group,
.v18-rp-rate-group {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.v18-rp-seg-btn,
.v18-rp-rate-btn {
  min-height: 36px;
  padding: 5px 11px;
  border-radius: 999px;
  border: 1.5px solid rgba(116, 174, 222, 0.3);
  background: #ffffff;
  color: var(--star-ink-muted, #4b5f82);
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
}

.v18-rp-seg-btn.active {
  background: #eef2ff;
  border-color: #4f46e5;
  color: #3730a3;
}

.v18-rp-rate-btn.active {
  background: #0d9488;
  border-color: #0d9488;
  color: #ffffff;
}

/* ==================== 开演条 / 进度条 / 杀青合播卡 ==================== */
.v18-rp-launch-bar {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
}

.v18-rp-launch-btn {
  min-height: 48px;
  gap: 8px;
  font-size: 15px;
}

.v18-rp-launch-hint {
  margin: 0;
  font-size: 13px;
  line-height: 1.55;
  color: var(--star-ink-muted, #4b5f82);
}

.v18-rp-progress-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  padding: 12px 16px;
  border-radius: 14px;
  background: linear-gradient(135deg, #eef7ff 0%, #ecfdf5 100%);
  border: 1.5px solid rgba(13, 148, 136, 0.28);
}

.v18-rp-progress-copy {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 14px;
  color: var(--star-ink, #1e2d48);
}

.v18-rp-turn-badge {
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 800;
}

.v18-rp-turn-badge.is-user {
  background: #dcfce7;
  color: #166534;
}

.v18-rp-turn-badge.is-partner {
  background: #e0f2fe;
  color: #075985;
}

.v18-rp-reset-btn {
  min-height: 38px;
  gap: 5px;
}

.v18-rp-finish-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 18px;
  border-radius: 18px;
  background: linear-gradient(135deg, #e4fbf2 0%, #eff8ff 100%);
  border: 1.5px solid rgba(13, 148, 136, 0.36);
}

.v18-rp-finish-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 12px;
  border-radius: 999px;
  background: #fef3c7;
  color: #92400e;
  font-size: 12px;
  font-weight: 900;
  margin-bottom: 6px;
}

.v18-rp-finish-head h4 {
  margin: 0;
  font-size: 18px;
  color: var(--star-ink, #1e2d48);
}

.v18-rp-finish-head p {
  margin: 6px 0 0;
  font-size: 14px;
  line-height: 1.6;
  color: var(--star-ink-muted, #4b5f82);
}

.v18-rp-combo-status {
  margin: 0;
  padding: 9px 14px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.9);
  border: 1px solid rgba(13, 148, 136, 0.3);
  color: #065f46;
  font-size: 13px;
  font-weight: 800;
}

.v18-rp-finish-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.v18-rp-combo-btn,
.v18-rp-action-btn {
  min-height: 46px;
  gap: 6px;
}

.v18-rp-combo-btn.is-playing {
  background: #dc2626;
  border-color: #b91c1c;
  color: #ffffff;
}

.v18-rp-notice {
  margin: 0;
  padding: 10px 14px;
  border-radius: 12px;
  background: #ecfdf5;
  border: 1px solid rgba(16, 185, 129, 0.34);
  color: #065f46;
  font-size: 13px;
  font-weight: 700;
  line-height: 1.55;
}

.v18-rp-notice.is-mic {
  background: #fff7ed;
  border-color: rgba(217, 119, 6, 0.34);
  color: #92400e;
}

/* ==================== 双人聊天气泡剧场 ==================== */
.v18-rp-dialogue-stream {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.v18-rp-bubble-row {
  display: flex;
  width: 100%;
  min-width: 0;
}

.v18-rp-bubble-row.is-partner-side {
  justify-content: flex-start;
}

.v18-rp-bubble-row.is-user-side {
  justify-content: flex-end;
}

.v18-rp-bubble-card {
  width: min(100%, 680px);
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px 16px;
  border-radius: 18px;
  border: 1.5px solid rgba(116, 174, 222, 0.26);
  background: #ffffff;
  box-sizing: border-box;
  min-width: 0;
  transition: border-color 0.18s ease, box-shadow 0.18s ease, background 0.18s ease;
}

.v18-rp-bubble-row.is-partner-side .v18-rp-bubble-card {
  border-top-left-radius: 6px;
  background: linear-gradient(135deg, #f8fbff 0%, #ffffff 100%);
}

.v18-rp-bubble-row.is-user-side .v18-rp-bubble-card {
  border-top-right-radius: 6px;
  background: linear-gradient(135deg, #f2fdf8 0%, #ffffff 100%);
  border-color: rgba(13, 148, 136, 0.28);
}

.v18-rp-bubble-row.is-active-turn .v18-rp-bubble-card,
.v18-rp-bubble-row.is-combo-active .v18-rp-bubble-card {
  border-color: #0284c7;
  box-shadow: 0 0 0 3px rgba(2, 132, 199, 0.16);
}

@keyframes rpTurnPulse {
  0%,
  100% {
    box-shadow: 0 0 0 3px rgba(13, 148, 136, 0.22);
  }
  50% {
    box-shadow: 0 0 0 7px rgba(13, 148, 136, 0.1);
  }
}

.v18-rp-bubble-row.is-user-turn-pulse .v18-rp-bubble-card {
  border-color: #0d9488;
  animation: rpTurnPulse 1.8s ease-in-out infinite;
}

.v18-rp-bubble-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}

.v18-rp-speaker-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--star-ink, #1e2d48);
}

.v18-rp-speaker-badge small {
  padding: 2px 7px;
  border-radius: 999px;
  background: #e4f4ff;
  color: #075985;
  font-size: 11px;
  font-weight: 800;
}

.v18-rp-bubble-status {
  display: flex;
  align-items: center;
  gap: 6px;
}

.v18-rp-live-pill,
.v18-rp-recorded-tag,
.v18-rp-done-tag {
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 800;
  white-space: nowrap;
}

.v18-rp-live-pill.is-your-turn {
  background: #0d9488;
  color: #ffffff;
}

.v18-rp-live-pill.is-partner-speaking,
.v18-rp-live-pill.is-combo {
  background: #0284c7;
  color: #ffffff;
}

.v18-rp-recorded-tag {
  background: #dcfce7;
  color: #166534;
}

.v18-rp-done-tag {
  background: #e7f6ff;
  color: #075985;
}

.v18-rp-line-en {
  margin: 0;
  font-size: 19px;
  line-height: 1.48;
  font-weight: 900;
  color: var(--star-ink, #1e2d48);
  overflow-wrap: anywhere;
}

.v18-rp-line-zh {
  margin: 0;
  font-size: 14px;
  font-weight: 700;
  color: var(--star-ink-muted, #4b5f82);
}

.v18-rp-line-hidden {
  margin: 0;
  padding: 8px 12px;
  border-radius: 10px;
  background: #f5f3ff;
  border: 1px dashed rgba(91, 33, 182, 0.3);
  color: #5b21b6;
  font-size: 13px;
  font-weight: 800;
}

.v18-rp-line-hidden.is-blind {
  background: #fffbeb;
  border-color: rgba(217, 119, 6, 0.34);
  color: #92400e;
}

.v18-rp-line-tip {
  margin: 0;
  padding: 8px 11px;
  border-radius: 10px;
  background: rgba(248, 250, 252, 0.9);
  border: 1px solid rgba(116, 174, 222, 0.2);
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--star-ink-muted, #4b5f82);
}

.v18-rp-bubble-tools {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.v18-rp-mini-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 36px;
  padding: 5px 11px;
  border-radius: 10px;
  border: 1px solid rgba(116, 174, 222, 0.32);
  background: #ffffff;
  color: var(--star-ink, #1e2d48);
  font-size: 12.5px;
  font-weight: 800;
  cursor: pointer;
}

.v18-rp-mini-btn.is-mine {
  border-color: rgba(13, 148, 136, 0.34);
  background: #f0fdf8;
  color: #065f46;
}

.v18-rp-mini-btn.is-speaking {
  border-color: #0284c7;
  background: #e0f2fe;
  color: #075985;
}

.v18-rp-turn-panel {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px dashed rgba(13, 148, 136, 0.26);
}

.v18-rp-turn-btn {
  min-height: 46px;
  gap: 6px;
}

.v18-rp-stop-rec-btn {
  background: #dc2626;
  border-color: #b91c1c;
  color: #ffffff;
}

.v18-rp-self-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 46px;
  padding: 8px 14px;
  border-radius: 14px;
  border: 1.5px solid rgba(13, 148, 136, 0.36);
  background: #f0fdf8;
  color: #065f46;
  font-size: 14px;
  font-weight: 800;
  cursor: pointer;
}

.v18-rp-self-btn.is-primary-fallback {
  background: linear-gradient(135deg, #0d9488 0%, #0284c7 100%);
  border-color: #0d9488;
  color: #ffffff;
}

/* ==================== 暖纸护眼模式适配（body.eye-care） ==================== */
:global(body.eye-care) .v18-rp-scene-card,
:global(body.eye-care) .v18-rp-chip,
:global(body.eye-care) .v18-rp-role-btn,
:global(body.eye-care) .v18-rp-seg-btn,
:global(body.eye-care) .v18-rp-rate-btn,
:global(body.eye-care) .v18-rp-bubble-card,
:global(body.eye-care) .v18-rp-mini-btn,
:global(body.eye-care) .v18-rp-line-tip {
  background: #fcf7eb;
  border-color: rgba(122, 92, 50, 0.26);
  color: #34291d;
}

:global(body.eye-care) .v18-rp-controls-grid,
:global(body.eye-care) .v18-rp-progress-strip,
:global(body.eye-care) .v18-rp-bubble-row.is-partner-side .v18-rp-bubble-card {
  background: #f5eedb;
  border-color: rgba(122, 92, 50, 0.26);
}

:global(body.eye-care) .v18-rp-bubble-row.is-user-side .v18-rp-bubble-card,
:global(body.eye-care) .v18-rp-scene-card.active,
:global(body.eye-care) .v18-rp-chip.active,
:global(body.eye-care) .v18-rp-role-btn.active,
:global(body.eye-care) .v18-rp-finish-card,
:global(body.eye-care) .v18-rp-self-btn,
:global(body.eye-care) .v18-rp-mini-btn.is-mine {
  background: #e7efde;
  border-color: #3b5e3f;
  color: #254129;
}

:global(body.eye-care) .v18-rp-seg-btn.active,
:global(body.eye-care) .v18-rp-rate-btn.active {
  background: #3b5e3f;
  border-color: #3b5e3f;
  color: #fdfbf5;
}

:global(body.eye-care) .v18-rp-pill,
:global(body.eye-care) .v18-rp-unit-tag,
:global(body.eye-care) .v18-rp-role-tag,
:global(body.eye-care) .v18-rp-kpi,
:global(body.eye-care) .v18-rp-speaker-badge small,
:global(body.eye-care) .v18-rp-done-tag {
  background: #efe5cc;
  color: #4d3c23;
}

:global(body.eye-care) .v18-rp-notice,
:global(body.eye-care) .v18-rp-line-hidden {
  background: #f7e9d2;
  border-color: #a16207;
  color: #5c3a10;
}

/* ==================== 响应式断点：1023px / 767px / 599px（390px 零横向溢出） ==================== */
@media (max-width: 1023px) {
  .v18-rp-scene-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .v18-rp-controls-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 599px) {
  .v18-rp-header,
  .v18-rp-stage {
    padding: 16px 14px;
  }
  .v18-rp-title {
    font-size: 19px;
  }
  .v18-rp-scene-grid {
    grid-template-columns: 1fr;
  }
  .v18-rp-role-switch {
    grid-template-columns: 1fr;
  }
  .v18-rp-line-en {
    font-size: 17px;
  }
  .v18-rp-vocab-btn,
  .v18-rp-launch-btn,
  .v18-rp-combo-btn,
  .v18-rp-action-btn,
  .v18-rp-turn-btn,
  .v18-rp-self-btn {
    width: 100%;
    justify-content: center;
  }
  .v18-rp-bubble-card {
    width: 100%;
    padding: 13px 12px;
  }
}
</style>
