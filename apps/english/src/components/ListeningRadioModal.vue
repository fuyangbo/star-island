<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  Headphones,
  Moon,
  Pause,
  Play,
  Repeat,
  Repeat1,
  SkipBack,
  SkipForward,
  Timer,
  Volume2,
  X
} from 'lucide-vue-next';
import {
  RADIO_CHANNELS,
  RADIO_RATES,
  RADIO_SLEEP_OPTIONS,
  buildRadioPlaylist,
  filterRadioTracks,
  formatAudioTime,
  formatSleepCountdown,
  getNextTrackIndex,
  getPrevTrackIndex,
  type RadioChannel,
  type RadioPlayMode,
  type RadioPlaybackRate,
  type RadioSleepMinutes
} from '../listeningRadio';
import { markCrossAppTaskDone } from '../../../../packages/shared/src/crossAppCheckin.ts';

const props = defineProps<{
  open: boolean;
  initialChannel?: RadioChannel;
  initialTrackId?: string;
  childId?: string;
}>();

const emit = defineEmits<{
  close: [];
}>();

const dialogRef = ref<HTMLDialogElement | null>(null);
const audioRef = ref<HTMLAudioElement | null>(null);

const allTracks = buildRadioPlaylist();
const activeChannel = ref<RadioChannel>(props.initialChannel ?? 'all');
const currentIndex = ref(0);
const playMode = ref<RadioPlayMode>('sequence');
const playbackRate = ref<RadioPlaybackRate>(0.85);
const sleepMinutes = ref<RadioSleepMinutes>(0);
const sleepRemainingSeconds = ref(0);
const sleepDoneNotice = ref('');
const screenOffMode = ref(false);

const isPlaying = ref(false);
const currentTime = ref(0);
const duration = ref(0);
const audioError = ref('');

let closingFromProp = false;
let sleepInterval: ReturnType<typeof setInterval> | undefined;
let sleepEndsAtMs = 0;
let autoSkipTimer: ReturnType<typeof setTimeout> | undefined;
let consecutiveErrorCount = 0;

const filteredTracks = computed(() => filterRadioTracks(allTracks, activeChannel.value));

const channelCounts = computed<Record<RadioChannel, number>>(() => ({
  all: allTracks.length,
  '4A': allTracks.filter((t) => t.channel === '4A').length,
  '4B': allTracks.filter((t) => t.channel === '4B').length,
  '5A': allTracks.filter((t) => t.channel === '5A').length,
  '5B': allTracks.filter((t) => t.channel === '5B').length,
  readers: allTracks.filter((t) => t.channel === 'readers').length
}));

const currentTrack = computed(
  () => filteredTracks.value[currentIndex.value] ?? filteredTracks.value[0] ?? null
);

const progressPercent = computed(() => {
  if (!Number.isFinite(duration.value) || duration.value <= 0) return 0;
  return Math.min(100, Math.max(0, (currentTime.value / duration.value) * 100));
});

const formattedCurrentTime = computed(() => formatAudioTime(currentTime.value));
const formattedDuration = computed(() => formatAudioTime(duration.value));
const formattedSleepCountdown = computed(() =>
  sleepRemainingSeconds.value > 0 ? formatSleepCountdown(sleepRemainingSeconds.value) : ''
);

function clearAutoSkipTimer() {
  if (autoSkipTimer !== undefined) {
    clearTimeout(autoSkipTimer);
    autoSkipTimer = undefined;
  }
}

function clearSleepTimer() {
  if (sleepInterval !== undefined) {
    clearInterval(sleepInterval);
    sleepInterval = undefined;
  }
  sleepEndsAtMs = 0;
  sleepRemainingSeconds.value = 0;
}

function cancelGlobalSpeech() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // 忽略部分浏览器清理异常
    }
  }
}

function pauseOtherPageAudios() {
  if (typeof document === 'undefined') return;
  document.querySelectorAll('audio').forEach((el) => {
    if (el !== audioRef.value) {
      try {
        el.pause();
      } catch {
        // 忽略暂停异常
      }
    }
  });
}

function stopPlaybackAndTimers() {
  clearAutoSkipTimer();
  clearSleepTimer();
  cancelGlobalSpeech();
  const el = audioRef.value;
  if (el) {
    try {
      el.pause();
    } catch {
      // 忽略暂停异常
    }
  }
  isPlaying.value = false;
  consecutiveErrorCount = 0;
}

function applyPlaybackRate() {
  const el = audioRef.value;
  if (el) {
    el.playbackRate = playbackRate.value;
  }
}

function setPlaybackRate(rate: RadioPlaybackRate) {
  playbackRate.value = rate;
  applyPlaybackRate();
}

function setSleepTimer(minutes: RadioSleepMinutes) {
  sleepMinutes.value = minutes;
  sleepDoneNotice.value = '';
  clearSleepTimer();
  if (minutes <= 0) return;

  const totalSeconds = minutes * 60;
  sleepEndsAtMs = Date.now() + totalSeconds * 1000;
  sleepRemainingSeconds.value = totalSeconds;
  sleepInterval = setInterval(() => {
    const remainSec = Math.max(0, Math.ceil((sleepEndsAtMs - Date.now()) / 1000));
    sleepRemainingSeconds.value = remainSec;
    if (remainSec <= 0) {
      clearSleepTimer();
      clearAutoSkipTimer();
      const el = audioRef.value;
      if (el) {
        try {
          el.pause();
        } catch {
          // 忽略暂停异常
        }
      }
      isPlaying.value = false;
      sleepMinutes.value = 0;
      sleepDoneNotice.value = '磨耳朵时间到，晚安好梦！';
    }
  }, 1000);
}

async function playCurrentTrack(resetPosition = false) {
  const el = audioRef.value;
  if (!el || !currentTrack.value) return;
  clearAutoSkipTimer();
  audioError.value = '';
  sleepDoneNotice.value = '';
  cancelGlobalSpeech();
  pauseOtherPageAudios();
  if (resetPosition) {
    el.currentTime = 0;
    currentTime.value = 0;
  }
  applyPlaybackRate();
  try {
    await el.play();
    isPlaying.value = true;
    consecutiveErrorCount = 0;
    markCrossAppTaskDone(props.childId, 'english-radio');
  } catch {
    isPlaying.value = false;
    audioError.value = '浏览器拦截了自动播放或音频暂未就绪，请轻点中间播放键再试一次。';
  }
}

function togglePlayPause() {
  const el = audioRef.value;
  if (!el || !currentTrack.value) return;
  if (isPlaying.value) {
    clearAutoSkipTimer();
    el.pause();
    isPlaying.value = false;
  } else {
    void playCurrentTrack(false);
  }
}

async function selectTrackByIndex(index: number, autoPlay = true) {
  const list = filteredTracks.value;
  if (!list.length) return;
  const safeIndex = ((index % list.length) + list.length) % list.length;
  clearAutoSkipTimer();
  audioError.value = '';
  sleepDoneNotice.value = '';
  currentIndex.value = safeIndex;
  currentTime.value = 0;
  duration.value = 0;
  await nextTick();
  const el = audioRef.value;
  if (el) {
    el.load();
    applyPlaybackRate();
  }
  if (autoPlay) {
    await playCurrentTrack(true);
  }
}

function handlePrevTrack() {
  consecutiveErrorCount = 0;
  const prevIdx = getPrevTrackIndex(currentIndex.value, filteredTracks.value.length);
  if (prevIdx >= 0) {
    void selectTrackByIndex(prevIdx, true);
  }
}

function handleNextTrack(
  manual = true,
  options?: { resetErrorCounter?: boolean; forceAdvance?: boolean }
) {
  const shouldResetError = options?.resetErrorCounter ?? manual;
  const shouldForceAdvance = options?.forceAdvance ?? manual;
  if (shouldResetError) {
    consecutiveErrorCount = 0;
  }
  const nextIdx = getNextTrackIndex(
    currentIndex.value,
    filteredTracks.value.length,
    playMode.value,
    shouldForceAdvance
  );
  if (nextIdx < 0) return;
  if (nextIdx === currentIndex.value && !shouldForceAdvance) {
    void playCurrentTrack(true);
  } else {
    void selectTrackByIndex(nextIdx, true);
  }
}

function selectChannel(channel: RadioChannel) {
  if (activeChannel.value === channel) return;
  const wasPlaying = isPlaying.value;
  clearAutoSkipTimer();
  audioError.value = '';
  activeChannel.value = channel;
  currentIndex.value = 0;
  currentTime.value = 0;
  duration.value = 0;
  consecutiveErrorCount = 0;
  void nextTick().then(() => {
    const el = audioRef.value;
    if (el) {
      el.load();
      applyPlaybackRate();
    }
    if (wasPlaying) {
      void playCurrentTrack(true);
    }
  });
}

function togglePlayMode() {
  playMode.value = playMode.value === 'sequence' ? 'repeat-one' : 'sequence';
}

function handleTimeUpdate() {
  const el = audioRef.value;
  if (!el) return;
  currentTime.value = Number.isFinite(el.currentTime) ? el.currentTime : 0;
  if (Number.isFinite(el.duration) && el.duration > 0) {
    duration.value = el.duration;
  }
}

function handleLoadedMetadata() {
  const el = audioRef.value;
  if (!el) return;
  duration.value = Number.isFinite(el.duration) ? el.duration : 0;
  applyPlaybackRate();
}

function handleSeek(event: Event) {
  const el = audioRef.value;
  if (!el || !duration.value) return;
  const input = event.target as HTMLInputElement;
  const nextTime = Number(input.value);
  if (Number.isFinite(nextTime)) {
    el.currentTime = Math.min(duration.value, Math.max(0, nextTime));
    currentTime.value = el.currentTime;
  }
}

function handleAudioEnded() {
  isPlaying.value = false;
  markCrossAppTaskDone(props.childId, 'english-radio');
  handleNextTrack(false);
}

function handleAudioError() {
  isPlaying.value = false;
  consecutiveErrorCount += 1;
  const listLen = filteredTracks.value.length;
  if (listLen > 1 && consecutiveErrorCount < Math.min(3, listLen)) {
    audioError.value = '当前音频加载遇到小问题，2 秒后自动跳到下一首…';
    clearAutoSkipTimer();
    autoSkipTimer = setTimeout(() => {
      autoSkipTimer = undefined;
      handleNextTrack(false, { resetErrorCounter: false, forceAdvance: true });
    }, 2000);
  } else {
    audioError.value = '音频暂时无法加载，请检查网络连接后点选其他曲目重试。';
  }
}

function applyInitialSelection() {
  const channelChanged = Boolean(
    props.initialChannel && props.initialChannel !== activeChannel.value
  );
  if (channelChanged && props.initialChannel) {
    activeChannel.value = props.initialChannel;
    currentIndex.value = 0;
    currentTime.value = 0;
    duration.value = 0;
  }
  if (props.initialTrackId) {
    const idx = filteredTracks.value.findIndex((t) => t.id === props.initialTrackId);
    if (idx >= 0) {
      currentIndex.value = idx;
      currentTime.value = 0;
      duration.value = 0;
      void nextTick(() => {
        const el = audioRef.value;
        if (el) {
          el.load();
          applyPlaybackRate();
        }
      });
      return;
    }
  }
  if (currentIndex.value >= filteredTracks.value.length) {
    currentIndex.value = 0;
  }
  if (channelChanged) {
    void nextTick(() => {
      const el = audioRef.value;
      if (el) {
        el.load();
        applyPlaybackRate();
      }
    });
  }
}

function syncDialogState(isOpen: boolean) {
  const el = dialogRef.value;
  if (!el) return;
  if (isOpen) {
    sleepDoneNotice.value = '';
    audioError.value = '';
    applyInitialSelection();
    if (!el.open && typeof el.showModal === 'function') {
      el.showModal();
    }
  } else {
    stopPlaybackAndTimers();
    screenOffMode.value = false;
    if (el.open && typeof el.close === 'function') {
      closingFromProp = true;
      el.close();
      closingFromProp = false;
    }
  }
}

function requestClose() {
  stopPlaybackAndTimers();
  screenOffMode.value = false;
  const el = dialogRef.value;
  if (el?.open && typeof el.close === 'function') {
    el.close();
  } else if (props.open) {
    emit('close');
  }
}

function handleNativeClose() {
  stopPlaybackAndTimers();
  screenOffMode.value = false;
  if (!closingFromProp) {
    emit('close');
  }
}

function handleBackdropClick(event: MouseEvent) {
  if (screenOffMode.value) return;
  if (event.target === dialogRef.value) {
    requestClose();
  }
}

watch(
  () => props.open,
  (nextOpen) => {
    void nextTick(() => syncDialogState(nextOpen));
  }
);

watch(
  () => props.childId,
  (nextId, prevId) => {
    if (nextId !== prevId) {
      stopPlaybackAndTimers();
      sleepMinutes.value = 0;
      sleepDoneNotice.value = '';
    }
  }
);

onMounted(() => {
  if (props.open) {
    syncDialogState(true);
  }
});

onBeforeUnmount(() => {
  stopPlaybackAndTimers();
  const el = dialogRef.value;
  if (el?.open && typeof el.close === 'function') {
    closingFromProp = true;
    el.close();
    closingFromProp = false;
  }
});
</script>

<template>
  <dialog
    ref="dialogRef"
    class="radio-dialog"
    :class="{ 'is-screen-off': screenOffMode }"
    aria-labelledby="radio-dialog-title"
    @close="handleNativeClose"
    @click="handleBackdropClick"
  >
    <audio
      ref="audioRef"
      :src="currentTrack?.audioUrl || ''"
      preload="metadata"
      @timeupdate="handleTimeUpdate"
      @loadedmetadata="handleLoadedMetadata"
      @play="isPlaying = true"
      @pause="isPlaying = false"
      @ended="handleAudioEnded"
      @error="handleAudioError"
    />

    <!-- ==================== 熄屏省眼极简大控台 ==================== -->
    <div v-if="screenOffMode" class="radio-screen-off-stage">
      <div class="radio-dim-meta">
        <span class="radio-dim-pill">🌙 熄屏省眼模式 · 低亮度暖光</span>
        <p class="radio-dim-title">
          {{ currentTrack ? `${currentTrack.badge} · ${currentTrack.title}` : '准备播放' }}
        </p>
        <p v-if="formattedSleepCountdown" class="radio-dim-timer" role="timer">
          睡眠定时剩余 {{ formattedSleepCountdown }}
        </p>
        <p v-if="sleepDoneNotice" class="radio-dim-notice" role="status">
          {{ sleepDoneNotice }}
        </p>
      </div>

      <button
        type="button"
        class="radio-dim-play-btn"
        :aria-label="isPlaying ? '暂停播放' : '继续播放'"
        @click="togglePlayPause"
      >
        <Pause v-if="isPlaying" :size="40" aria-hidden="true" />
        <Play v-else :size="40" aria-hidden="true" />
        <span>{{ isPlaying ? '暂停' : '播放' }}</span>
      </button>

      <div class="radio-dim-footer">
        <button
          type="button"
          class="radio-dim-exit-btn"
          @click="screenOffMode = false"
        >
          退出熄屏模式
        </button>
      </div>
    </div>

    <!-- ==================== 标准清透薄荷 / 暖纸护眼大控台 ==================== -->
    <div v-else class="radio-shell">
      <header class="radio-head">
        <div class="radio-head-copy">
          <span class="radio-eyebrow">
            <Headphones :size="15" aria-hidden="true" />
            <span>免看屏磨耳朵连播电台 · 共 {{ allTracks.length }} 首真实原声</span>
          </span>
          <h2 id="radio-dialog-title">英语磨耳朵电台</h2>
        </div>
        <div class="radio-head-actions">
          <button
            type="button"
            class="radio-screenoff-btn"
            @click="screenOffMode = true"
          >
            <Moon :size="16" aria-hidden="true" />
            <span>熄屏省眼模式</span>
          </button>
          <button
            type="button"
            class="radio-close-btn"
            aria-label="关闭磨耳朵电台并停止播放"
            @click="requestClose"
          >
            <X :size="20" aria-hidden="true" />
          </button>
        </div>
      </header>

      <div class="radio-channel-bar" role="group" aria-label="选择电台频道">
        <button
          v-for="ch in RADIO_CHANNELS"
          :key="ch.id"
          type="button"
          class="radio-channel-pill"
          :class="{ active: activeChannel === ch.id }"
          :aria-pressed="activeChannel === ch.id"
          @click="selectChannel(ch.id)"
        >
          <span>{{ ch.label }}</span>
          <small>{{ channelCounts[ch.id] }}</small>
        </button>
      </div>

      <section class="radio-console" aria-live="polite">
        <div class="radio-now-meta">
          <span class="radio-track-badge">{{ currentTrack?.badge || '电台' }}</span>
          <span class="radio-track-counter">
            第 {{ filteredTracks.length ? currentIndex + 1 : 0 }} / {{ filteredTracks.length }} 首
          </span>
        </div>

        <h3 class="radio-now-title">{{ currentTrack?.title || '暂无可播曲目' }}</h3>
        <p class="radio-now-sub">
          {{ currentTrack ? `${currentTrack.subtitle} · ${currentTrack.description}` : '' }}
        </p>

        <div class="radio-progress-wrap">
          <input
            type="range"
            class="radio-progress-range"
            min="0"
            :max="duration || 100"
            step="0.2"
            :value="currentTime"
            :style="{ '--radio-progress': `${progressPercent}%` }"
            aria-label="音频播放进度"
            @input="handleSeek"
          />
          <div class="radio-time-row">
            <span>{{ formattedCurrentTime }}</span>
            <span>{{ formattedDuration }}</span>
          </div>
        </div>

        <div class="radio-transport" role="group" aria-label="电台播放控制">
          <button
            type="button"
            class="radio-circle-btn"
            aria-label="上一首"
            @click="handlePrevTrack"
          >
            <SkipBack :size="22" aria-hidden="true" />
          </button>
          <button
            type="button"
            class="radio-circle-btn is-primary"
            :aria-label="isPlaying ? '暂停播放' : '播放当前曲目'"
            @click="togglePlayPause"
          >
            <Pause v-if="isPlaying" :size="28" aria-hidden="true" />
            <Play v-else :size="28" aria-hidden="true" />
          </button>
          <button
            type="button"
            class="radio-circle-btn"
            aria-label="下一首"
            @click="handleNextTrack(true)"
          >
            <SkipForward :size="22" aria-hidden="true" />
          </button>
        </div>

        <div class="radio-options-grid">
          <div class="radio-option-group">
            <span class="radio-option-label">播放模式</span>
            <button
              type="button"
              class="radio-chip-btn is-active"
              @click="togglePlayMode"
            >
              <Repeat1 v-if="playMode === 'repeat-one'" :size="15" aria-hidden="true" />
              <Repeat v-else :size="15" aria-hidden="true" />
              <span>{{ playMode === 'repeat-one' ? '单曲循环' : '顺序连播' }}</span>
            </button>
          </div>

          <div class="radio-option-group">
            <span class="radio-option-label">语速调节</span>
            <div class="radio-chip-row" role="group" aria-label="播放倍速">
              <button
                v-for="item in RADIO_RATES"
                :key="item.value"
                type="button"
                class="radio-chip-btn"
                :class="{ 'is-active': playbackRate === item.value }"
                :aria-pressed="playbackRate === item.value"
                @click="setPlaybackRate(item.value)"
              >
                {{ item.value.toFixed(2).replace(/\.00$/, '.0') }}x
              </button>
            </div>
          </div>

          <div class="radio-option-group is-full">
            <span class="radio-option-label">
              <Timer :size="14" aria-hidden="true" />
              <span>睡眠定时</span>
              <strong v-if="formattedSleepCountdown" class="radio-countdown-badge" role="timer">
                剩余 {{ formattedSleepCountdown }}
              </strong>
            </span>
            <div class="radio-chip-row" role="group" aria-label="睡眠定时自动停">
              <button
                v-for="opt in RADIO_SLEEP_OPTIONS"
                :key="opt.minutes"
                type="button"
                class="radio-chip-btn"
                :class="{ 'is-active': sleepMinutes === opt.minutes }"
                :aria-pressed="sleepMinutes === opt.minutes"
                @click="setSleepTimer(opt.minutes)"
              >
                {{ opt.label }}
              </button>
            </div>
          </div>
        </div>

        <p v-if="sleepDoneNotice" class="radio-banner is-sleep" role="status">
          🌙 {{ sleepDoneNotice }}
        </p>
        <p v-if="audioError" class="radio-banner is-error" role="alert">
          {{ audioError }}
        </p>
      </section>

      <section class="radio-playlist-wrap" aria-label="磨耳朵曲目歌单">
        <div class="radio-playlist-head">
          <strong>当前频道歌单（点选即播）</strong>
          <span>{{ filteredTracks.length }} 首</span>
        </div>
        <ol class="radio-playlist">
          <li v-for="(track, idx) in filteredTracks" :key="track.id">
            <button
              type="button"
              class="radio-track-row"
              :class="{ active: idx === currentIndex }"
              :aria-current="idx === currentIndex ? 'true' : undefined"
              @click="selectTrackByIndex(idx, true)"
            >
              <span class="radio-row-index">{{ String(idx + 1).padStart(2, '0') }}</span>
              <span class="radio-row-copy">
                <strong>{{ track.title }}</strong>
                <small>{{ track.badge }} · {{ track.subtitle }}</small>
              </span>
              <span class="radio-row-status">
                <Volume2 v-if="idx === currentIndex && isPlaying" :size="16" aria-hidden="true" />
                <span v-else-if="idx === currentIndex">当前</span>
              </span>
            </button>
          </li>
        </ol>
      </section>
    </div>
  </dialog>
</template>

<style scoped>
.radio-dialog {
  width: min(760px, calc(100vw - 24px));
  max-width: 760px;
  max-height: min(88dvh, 840px);
  margin: auto;
  padding: 0;
  border: 1.5px solid rgba(116, 174, 222, 0.34);
  border-radius: 26px;
  background: linear-gradient(160deg, #f2fbff 0%, #f4fdf9 55%, #fff9f2 100%);
  color: var(--star-ink, #1e2d48);
  box-shadow: 0 24px 56px rgba(30, 58, 95, 0.22);
  overflow: hidden;
}

.radio-dialog::backdrop {
  background: rgba(25, 42, 68, 0.42);
  backdrop-filter: blur(4px);
}

.radio-dialog.is-screen-off {
  width: min(520px, calc(100vw - 24px));
  max-height: min(82dvh, 640px);
  border-color: rgba(214, 192, 152, 0.24);
  background: #1a1713;
  color: #dfd0b4;
}

.radio-dialog.is-screen-off::backdrop {
  background: rgba(16, 14, 11, 0.86);
}

.radio-shell {
  display: flex;
  flex-direction: column;
  gap: 14px;
  max-height: min(88dvh, 840px);
  padding: 18px 20px 20px;
  overflow-y: auto;
}

.radio-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.radio-head-copy {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.radio-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 800;
  color: #065f46;
}

.radio-head-copy h2 {
  margin: 0;
  font-size: 22px;
  font-weight: 900;
  color: var(--star-ink, #1e2d48);
}

.radio-head-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.radio-screenoff-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  padding: 0 14px;
  border-radius: 999px;
  border: 1.5px solid rgba(180, 83, 9, 0.26);
  background: linear-gradient(135deg, #fff3e2 0%, #fffaf2 100%);
  color: #78350f;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
}

.radio-close-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  border: 1.5px solid rgba(58, 92, 168, 0.2);
  background: rgba(255, 255, 255, 0.92);
  color: var(--star-ink, #1e2d48);
  cursor: pointer;
}

.radio-channel-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.radio-channel-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 40px;
  padding: 0 14px;
  border-radius: 999px;
  border: 1.5px solid rgba(116, 174, 222, 0.28);
  background: rgba(255, 255, 255, 0.92);
  color: var(--star-ink-muted, #4b5f82);
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
}

.radio-channel-pill small {
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(116, 174, 222, 0.14);
  font-variant-numeric: tabular-nums;
}

.radio-channel-pill.active {
  background: linear-gradient(135deg, #dcf8ee 0%, #e1f4ff 100%);
  border-color: rgba(4, 120, 87, 0.36);
  color: #065f46;
}

.radio-console {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 18px;
  border-radius: 22px;
  background: rgba(255, 255, 255, 0.94);
  border: 1.5px solid rgba(116, 174, 222, 0.24);
  box-shadow: 0 8px 20px rgba(74, 118, 176, 0.08);
}

.radio-now-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.radio-track-badge {
  display: inline-flex;
  align-items: center;
  padding: 4px 10px;
  border-radius: 999px;
  background: #e2f7ee;
  color: #065f46;
  font-size: 12px;
  font-weight: 800;
}

.radio-track-counter {
  font-size: 13px;
  font-weight: 700;
  color: var(--star-ink-muted, #4b5f82);
  font-variant-numeric: tabular-nums;
}

.radio-now-title {
  margin: 0;
  font-size: 21px;
  font-weight: 900;
  color: var(--star-ink, #1e2d48);
  line-height: 1.3;
}

.radio-now-sub {
  margin: 0;
  font-size: 13px;
  color: var(--star-ink-muted, #4b5f82);
  line-height: 1.5;
}

.radio-progress-wrap {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.radio-progress-range {
  width: 100%;
  height: 8px;
  accent-color: #0d9488;
  cursor: pointer;
}

.radio-time-row {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  font-weight: 700;
  color: var(--star-ink-muted, #4b5f82);
  font-variant-numeric: tabular-nums;
}

.radio-transport {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 20px;
  padding: 4px 0;
}

.radio-circle-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  border-radius: 50%;
  border: 1.5px solid rgba(116, 174, 222, 0.35);
  background: linear-gradient(135deg, #eff8ff 0%, #f5fefb 100%);
  color: var(--star-ink, #1e2d48);
  cursor: pointer;
  transition: transform 0.14s ease, box-shadow 0.14s ease;
}

.radio-circle-btn:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 14px rgba(74, 118, 176, 0.16);
}

.radio-circle-btn.is-primary {
  width: 66px;
  height: 66px;
  border-color: transparent;
  background: linear-gradient(135deg, #0d9488 0%, #0284c7 100%);
  color: #ffffff;
  box-shadow: 0 10px 22px rgba(13, 148, 136, 0.28);
}

.radio-options-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  padding-top: 8px;
  border-top: 1px dashed rgba(116, 174, 222, 0.28);
}

.radio-option-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.radio-option-group.is-full {
  grid-column: 1 / -1;
}

.radio-option-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 800;
  color: var(--star-ink-muted, #4b5f82);
}

.radio-countdown-badge {
  padding: 2px 8px;
  border-radius: 999px;
  background: #fef3c7;
  color: #92400e;
  font-variant-numeric: tabular-nums;
}

.radio-chip-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.radio-chip-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 36px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1.5px solid rgba(58, 92, 168, 0.18);
  background: #f8fbff;
  color: var(--star-ink, #1e2d48);
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}

.radio-chip-btn.is-active {
  background: #dff7ec;
  border-color: rgba(4, 120, 87, 0.36);
  color: #065f46;
}

.radio-banner {
  margin: 0;
  padding: 10px 14px;
  border-radius: 14px;
  font-size: 13px;
  font-weight: 700;
}

.radio-banner.is-sleep {
  background: #fef3c7;
  color: #78350f;
}

.radio-banner.is-error {
  background: #fee2e2;
  color: #991b1b;
}

.radio-playlist-wrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.radio-playlist-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
  color: var(--star-ink-muted, #4b5f82);
}

.radio-playlist {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 240px;
  overflow-y: auto;
}

.radio-track-row {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 48px;
  padding: 8px 12px;
  border-radius: 14px;
  border: 1px solid rgba(116, 174, 222, 0.2);
  background: rgba(255, 255, 255, 0.9);
  color: var(--star-ink, #1e2d48);
  text-align: left;
  cursor: pointer;
}

.radio-track-row.active {
  background: linear-gradient(135deg, #e1f8ef 0%, #e7f5ff 100%);
  border-color: rgba(4, 120, 87, 0.36);
}

.radio-row-index {
  width: 26px;
  font-size: 12px;
  font-weight: 800;
  color: var(--star-ink-muted, #4b5f82);
  font-variant-numeric: tabular-nums;
  flex-shrink: 0;
}

.radio-row-copy {
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex: 1;
}

.radio-row-copy strong {
  font-size: 14px;
  font-weight: 800;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.radio-row-copy small {
  font-size: 12px;
  color: var(--star-ink-muted, #4b5f82);
}

.radio-row-status {
  font-size: 12px;
  font-weight: 800;
  color: #065f46;
  flex-shrink: 0;
}

/* ==================== 熄屏省眼低亮度暖暗模式 ==================== */
.radio-screen-off-stage {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  gap: 28px;
  min-height: 420px;
  padding: 32px 24px;
  text-align: center;
  background: radial-gradient(circle at 50% 35%, #272119 0%, #171410 75%);
  color: #dfd0b4;
}

.radio-dim-meta {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.radio-dim-pill {
  padding: 5px 14px;
  border-radius: 999px;
  background: rgba(216, 199, 168, 0.12);
  border: 1px solid rgba(216, 199, 168, 0.24);
  color: #cdb995;
  font-size: 12px;
  font-weight: 700;
}

.radio-dim-title {
  margin: 0;
  font-size: 17px;
  font-weight: 700;
  color: #e6d7bb;
  max-width: 360px;
}

.radio-dim-timer {
  margin: 0;
  font-size: 14px;
  color: #bfa982;
  font-variant-numeric: tabular-nums;
}

.radio-dim-notice {
  margin: 0;
  padding: 8px 14px;
  border-radius: 12px;
  background: rgba(216, 199, 168, 0.14);
  color: #eedbb8;
  font-size: 14px;
  font-weight: 700;
}

.radio-dim-play-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 120px;
  height: 120px;
  border-radius: 50%;
  border: 2px solid rgba(216, 199, 168, 0.36);
  background: #2b241c;
  color: #ebd9b7;
  font-size: 15px;
  font-weight: 800;
  cursor: pointer;
}

.radio-dim-play-btn:hover {
  background: #352c22;
}

.radio-dim-exit-btn {
  min-height: 46px;
  padding: 0 22px;
  border-radius: 999px;
  border: 1px solid rgba(216, 199, 168, 0.3);
  background: rgba(216, 199, 168, 0.1);
  color: #dfd0b4;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
}

/* ==================== 暖纸护眼模式兼容 ==================== */
:global(body.eye-care) .radio-dialog:not(.is-screen-off) {
  background: linear-gradient(160deg, #faf3e2 0%, #f5ecda 100%);
  border-color: rgba(122, 92, 50, 0.28);
  color: #34291d;
}

:global(body.eye-care) .radio-eyebrow,
:global(body.eye-care) .radio-track-badge,
:global(body.eye-care) .radio-row-status {
  color: #2f5234;
}

:global(body.eye-care) .radio-console,
:global(body.eye-care) .radio-track-row,
:global(body.eye-care) .radio-channel-pill,
:global(body.eye-care) .radio-close-btn {
  background: #fcf7eb;
  border-color: rgba(122, 92, 50, 0.22);
  color: #34291d;
}

:global(body.eye-care) .radio-channel-pill.active,
:global(body.eye-care) .radio-track-row.active,
:global(body.eye-care) .radio-chip-btn.is-active {
  background: #e5eedc;
  border-color: #6d8f66;
  color: #27442b;
}

:global(body.eye-care) .radio-circle-btn {
  background: #f5ecda;
  border-color: rgba(122, 92, 50, 0.26);
  color: #34291d;
}

:global(body.eye-care) .radio-circle-btn.is-primary {
  background: linear-gradient(135deg, #3c6642 0%, #2f5234 100%);
  color: #fcf7eb;
}

:global(body.eye-care) .radio-chip-btn {
  background: #f5ecda;
  border-color: rgba(122, 92, 50, 0.22);
  color: #34291d;
}

@media (max-width: 599px) {
  .radio-shell {
    padding: 14px 14px 16px;
  }
  .radio-options-grid {
    grid-template-columns: 1fr;
  }
  .radio-playlist {
    max-height: 200px;
  }
}
</style>
