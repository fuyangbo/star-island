<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue';
import {
  CHINESE_RADIO_CHANNELS,
  getRadioChannelById,
  getTotalRadioTrackCount,
  type ChineseRadioChannelId,
  type ChineseRadioTrack
} from '../data/chineseRadioPlaylist';
import { createChineseSpeaker } from '../utils/chineseSpeech';
import { playMagicSound, playSoftNudgeSound, playTapSound } from '../utils/soundEngine';
import '../styles/chinese-v16.css';

const props = defineProps<{
  childName?: string;
  soundEnabled?: boolean;
}>();

const emit = defineEmits<{
  exit: [];
}>();

type RadioPlayMode = 'continuous' | 'follow';
type RadioLoopMode = 'all' | 'single';
type RadioRateOption = 0.85 | 1.0;
type SleepPresetMinutes = 0 | 10 | 15 | 20;

const FOLLOW_PAUSE_SEC = 4;
const LINE_GAP_MS = 550;
const TRACK_GAP_MS = 1200;
const SLEEP_PRESETS: readonly SleepPresetMinutes[] = [0, 10, 15, 20];

const speaker = createChineseSpeaker();
const speechSupported = computed(() => speaker.isSupported());
const totalTracksCount = getTotalRadioTrackCount();

const activeChannelId = ref<ChineseRadioChannelId>('poetry');
const trackIndex = ref(0);
const activeLineIndex = ref(0);

const isPlaying = ref(false);
const playMode = ref<RadioPlayMode>('continuous');
const loopMode = ref<RadioLoopMode>('all');
const speechRate = ref<RadioRateOption>(0.85);
const minimalScreenMode = ref(false);

const waitingFollow = ref(false);
const followCountdown = ref(0);

const sleepMinutes = ref<SleepPresetMinutes>(0);
const sleepRemainingSec = ref(0);
const sleepEndedNotice = ref(false);
const speechErrorText = ref('');

// 严格的单调令牌与定时器句柄，彻底防止切频/切曲/卸载后的串音与定时器泄漏
let playbackToken = 0;
let stepTimerId: ReturnType<typeof setTimeout> | null = null;
let followIntervalId: ReturnType<typeof setInterval> | null = null;
let sleepIntervalId: ReturnType<typeof setInterval> | null = null;

const currentChannel = computed(() => getRadioChannelById(activeChannelId.value));
const currentTrack = computed<ChineseRadioTrack>(
  () => currentChannel.value.tracks[trackIndex.value] ?? currentChannel.value.tracks[0]!
);

const sleepCountdownLabel = computed(() => {
  if (sleepMinutes.value === 0 || sleepRemainingSec.value <= 0) return '不定时';
  const min = Math.floor(sleepRemainingSec.value / 60);
  const sec = sleepRemainingSec.value % 60;
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
});

function playSound(kind: 'tap' | 'ok' | 'nudge'): void {
  if (props.soundEnabled === false) return;
  if (kind === 'tap') playTapSound();
  else if (kind === 'ok') playMagicSound();
  else playSoftNudgeSound();
}

function clearPlaybackTimers(): void {
  if (stepTimerId !== null) {
    clearTimeout(stepTimerId);
    stepTimerId = null;
  }
  if (followIntervalId !== null) {
    clearInterval(followIntervalId);
    followIntervalId = null;
  }
  waitingFollow.value = false;
  followCountdown.value = 0;
}

function clearSleepTimer(): void {
  if (sleepIntervalId !== null) {
    clearInterval(sleepIntervalId);
    sleepIntervalId = null;
  }
}

function stopPlayback(): void {
  playbackToken += 1;
  clearPlaybackTimers();
  speaker.stop();
  isPlaying.value = false;
}

function scheduleNextLineOrTrack(token: number, finishedLineIdx: number): void {
  if (token !== playbackToken) return;
  const track = currentTrack.value;
  const hasNextLine = finishedLineIdx + 1 < track.lines.length;

  const proceed = () => {
    if (token !== playbackToken) return;
    if (hasNextLine) {
      speakLineAt(finishedLineIdx + 1, token);
      return;
    }

    // 当前篇读完：单篇循环或顺序连播下一篇
    if (loopMode.value === 'single') {
      stepTimerId = setTimeout(() => {
        stepTimerId = null;
        if (token !== playbackToken) return;
        speakLineAt(0, token);
      }, TRACK_GAP_MS);
    } else {
      stepTimerId = setTimeout(() => {
        stepTimerId = null;
        if (token !== playbackToken) return;
        const total = currentChannel.value.tracks.length;
        trackIndex.value = (trackIndex.value + 1) % total;
        speakLineAt(0, token);
      }, TRACK_GAP_MS);
    }
  };

  if (playMode.value === 'follow') {
    waitingFollow.value = true;
    followCountdown.value = FOLLOW_PAUSE_SEC;
    followIntervalId = setInterval(() => {
      if (token !== playbackToken) {
        clearPlaybackTimers();
        return;
      }
      if (followCountdown.value > 1) {
        followCountdown.value -= 1;
      }
    }, 1000);

    stepTimerId = setTimeout(() => {
      clearPlaybackTimers();
      proceed();
    }, FOLLOW_PAUSE_SEC * 1000);
  } else {
    stepTimerId = setTimeout(() => {
      stepTimerId = null;
      proceed();
    }, LINE_GAP_MS);
  }
}

function speakLineAt(lineIdx: number, existingToken?: number): void {
  if (!speechSupported.value) {
    speechErrorText.value = '当前浏览器暂不支持语音朗读引擎，可直接阅读上方大字字幕跟读。';
    isPlaying.value = false;
    return;
  }

  const token = existingToken ?? ++playbackToken;
  clearPlaybackTimers();
  speechErrorText.value = '';
  sleepEndedNotice.value = false;

  const track = currentTrack.value;
  const safeIdx = Math.max(0, Math.min(lineIdx, track.lines.length - 1));
  activeLineIndex.value = safeIdx;
  const lineText = track.lines[safeIdx] ?? '';
  if (!lineText.trim()) {
    scheduleNextLineOrTrack(token, safeIdx);
    return;
  }

  isPlaying.value = true;
  const ok = speaker.speakParagraphs([lineText], {
    rate: speechRate.value,
    onEnd: () => {
      if (token !== playbackToken) return;
      scheduleNextLineOrTrack(token, safeIdx);
    },
    onError: () => {
      if (token !== playbackToken) return;
      clearPlaybackTimers();
      isPlaying.value = false;
      speechErrorText.value = '朗读被打断，轻点播放键即可从当前句继续。';
    }
  });

  if (!ok && token === playbackToken) {
    clearPlaybackTimers();
    isPlaying.value = false;
    speechErrorText.value = '朗读未能启动，请检查设备音量或静音开关后重试。';
  }
}

function togglePlayPause(): void {
  playSound('tap');
  if (isPlaying.value) {
    stopPlayback();
    return;
  }
  sleepEndedNotice.value = false;
  speakLineAt(activeLineIndex.value);
}

function selectChannel(channelId: ChineseRadioChannelId): void {
  if (activeChannelId.value === channelId) return;
  playSound('tap');
  const shouldResume = isPlaying.value;
  stopPlayback();
  activeChannelId.value = channelId;
  trackIndex.value = 0;
  activeLineIndex.value = 0;
  if (shouldResume) {
    speakLineAt(0);
  }
}

function selectTrack(idx: number): void {
  playSound('tap');
  stopPlayback();
  trackIndex.value = idx;
  activeLineIndex.value = 0;
  speakLineAt(0);
}

function stepTrack(delta: -1 | 1): void {
  playSound('tap');
  const total = currentChannel.value.tracks.length;
  if (total <= 0) return;
  const shouldResume = isPlaying.value;
  stopPlayback();
  trackIndex.value = (trackIndex.value + delta + total) % total;
  activeLineIndex.value = 0;
  if (shouldResume) {
    speakLineAt(0);
  }
}

function jumpToLine(idx: number): void {
  playSound('tap');
  stopPlayback();
  activeLineIndex.value = idx;
  speakLineAt(idx);
}

function setPlayMode(mode: RadioPlayMode): void {
  if (playMode.value === mode) return;
  playSound('tap');
  playMode.value = mode;
  if (isPlaying.value) {
    const resumeIdx = activeLineIndex.value;
    stopPlayback();
    speakLineAt(resumeIdx);
  }
}

function setSpeechRate(rate: RadioRateOption): void {
  if (speechRate.value === rate) return;
  playSound('tap');
  speechRate.value = rate;
  if (isPlaying.value) {
    const resumeIdx = activeLineIndex.value;
    stopPlayback();
    speakLineAt(resumeIdx);
  }
}

function toggleLoopMode(): void {
  playSound('tap');
  loopMode.value = loopMode.value === 'all' ? 'single' : 'all';
}

function setSleepPreset(minutes: SleepPresetMinutes): void {
  playSound('tap');
  clearSleepTimer();
  sleepMinutes.value = minutes;
  sleepEndedNotice.value = false;

  if (minutes === 0) {
    sleepRemainingSec.value = 0;
    return;
  }

  sleepRemainingSec.value = minutes * 60;
  sleepIntervalId = setInterval(() => {
    if (sleepRemainingSec.value <= 1) {
      clearSleepTimer();
      sleepRemainingSec.value = 0;
      sleepMinutes.value = 0;
      stopPlayback();
      sleepEndedNotice.value = true;
      playSound('nudge');
      return;
    }
    sleepRemainingSec.value -= 1;
  }, 1000);
}

function toggleMinimalScreen(): void {
  playSound('tap');
  minimalScreenMode.value = !minimalScreenMode.value;
}

function handleExit(): void {
  playSound('tap');
  stopPlayback();
  clearSleepTimer();
  emit('exit');
}

onBeforeUnmount(() => {
  stopPlayback();
  clearSleepTimer();
  speaker.dispose();
});
</script>

<template>
  <section
    class="v16-chi-page v16-radio-page"
    :class="{ 'is-minimal': minimalScreenMode }"
    aria-label="语文睡前与通勤免看屏磨耳朵电台"
  >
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
          <h1>🎧 语文磨耳朵电台 · 睡前 / 通勤免看屏</h1>
          <p>
            <template v-if="childName">{{ childName }} 的随身听书台 · </template>
            四上 / 四下 4 大精选频道 · 共 {{ totalTracksCount }} 篇逐句跟读
          </p>
        </div>
      </div>

      <div class="v16-chi-header-actions">
        <span v-if="sleepMinutes > 0" class="v16-badge v16-badge--violet">
          🌙 定时停播 {{ sleepCountdownLabel }}
        </span>
        <button
          type="button"
          class="v16-btn"
          :class="minimalScreenMode ? 'v16-btn--amber' : 'v16-btn--primary'"
          :aria-pressed="minimalScreenMode"
          @click="toggleMinimalScreen"
        >
          {{ minimalScreenMode ? '☀️ 退出极简夜听态' : '🌙 极简免看屏护眼态' }}
        </button>
      </div>
    </header>

    <div class="v16-chi-body">
      <!-- 睡眠定时到点柔和晚安横幅（零弹窗） -->
      <div
        v-if="sleepEndedNotice"
        class="v16-sleep-notice"
        role="status"
        aria-live="polite"
      >
        <span>🌙 睡眠定时已到，电台已温柔暂停。闭上眼睛好好休息，保护视力，晚安好梦！</span>
        <button
          type="button"
          class="v16-btn v16-btn--ghost"
          @click="sleepEndedNotice = false"
        >
          知道了
        </button>
      </div>

      <!-- 四大频道切换（极简免看屏模式下自动收起） -->
      <div
        v-if="!minimalScreenMode"
        class="v16-radio-channels"
        role="tablist"
        aria-label="选择语文磨耳朵频道"
      >
        <button
          v-for="ch in CHINESE_RADIO_CHANNELS"
          :key="ch.id"
          type="button"
          role="tab"
          class="v16-channel-card"
          :class="{ 'is-active': activeChannelId === ch.id }"
          :aria-selected="activeChannelId === ch.id"
          @click="selectChannel(ch.id)"
        >
          <div class="v16-channel-title">
            <span>{{ ch.icon }} {{ ch.shortName }}</span>
            <span class="v16-badge v16-badge--mint">{{ ch.badgeText }}</span>
          </div>
          <span class="v16-channel-sub">{{ ch.name }}</span>
        </button>
      </div>

      <!-- 大字护眼字幕舞台 + 超大播控区 -->
      <article class="v16-radio-stage" aria-label="当前朗读大字字幕舞台">
        <div class="v16-badge-row" style="justify-content: center;">
          <span class="v16-badge v16-badge--sky">
            {{ currentChannel.icon }} {{ currentChannel.name }}
          </span>
          <span class="v16-badge v16-badge--mint">
            第 {{ trackIndex + 1 }} / {{ currentChannel.tracks.length }} 篇
          </span>
          <span class="v16-badge v16-badge--amber">
            {{ playMode === 'follow' ? '🗣️ 单句跟读（停顿 4 秒）' : '🎵 连播磨耳朵' }}
          </span>
          <span class="v16-badge v16-badge--violet">
            {{ speechRate === 0.85 ? '0.85x 舒缓跟读' : '1.0x 标准普通话' }}
          </span>
        </div>

        <div class="v16-radio-track-head">
          <h2>{{ currentTrack.title }}</h2>
          <p>{{ currentTrack.subtitle }}</p>
        </div>

        <!-- 逐句高亮大字幕 -->
        <div class="v16-subtitle-box" aria-live="polite">
          <button
            v-for="(line, idx) in currentTrack.lines"
            :key="`${currentTrack.id}-line-${idx}`"
            type="button"
            class="v16-subtitle-line"
            :class="{ 'is-active': idx === activeLineIndex }"
            @click="jumpToLine(idx)"
          >
            {{ line }}
          </button>
        </div>

        <!-- 跟读留白倒计时提示 -->
        <div v-if="waitingFollow" class="v16-follow-banner" role="status">
          🗣️ 留白跟读中：请大声开口跟读一遍（{{ followCountdown }} 秒后自动播下一句）
        </div>

        <p v-if="speechErrorText" class="v16-badge v16-badge--rose" role="status">
          ⚠️ {{ speechErrorText }}
        </p>

        <!-- 一句话诗意 / 白话大意 / 写作妙处 -->
        <p class="v16-radio-summary">
          💡 {{ currentTrack.summary }}
        </p>

        <!-- 超大播控栏（盲操作友好） -->
        <div class="v16-radio-controls" role="group" aria-label="电台播放控制">
          <button
            type="button"
            class="v16-btn v16-btn--ghost"
            @click="stepTrack(-1)"
          >
            ⏮ 上一篇
          </button>

          <button
            type="button"
            class="v16-play-main-btn"
            :disabled="!speechSupported"
            @click="togglePlayPause"
          >
            {{ isPlaying ? '⏸ 暂停朗读' : '▶ 开始磨耳朵' }}
          </button>

          <button
            type="button"
            class="v16-btn v16-btn--ghost"
            @click="stepTrack(1)"
          >
            下一篇 ⏭
          </button>

          <button
            type="button"
            class="v16-btn"
            :class="loopMode === 'single' ? 'v16-btn--amber' : 'v16-btn--mint'"
            @click="toggleLoopMode"
          >
            {{ loopMode === 'single' ? '🔂 单篇循环' : '🔁 全部连播' }}
          </button>
        </div>
      </article>

      <!-- 播放模式 / 语速 / 睡眠定时设置面板 -->
      <section class="v16-panel" aria-label="电台播控参数设置">
        <div class="v16-radio-settings-grid">
          <div class="v16-setting-box">
            <span class="v16-setting-label">🎙️ 朗读模式</span>
            <div class="v16-badge-row">
              <button
                type="button"
                class="v16-pill"
                :class="{ 'is-active': playMode === 'continuous' }"
                @click="setPlayMode('continuous')"
              >
                连播磨耳朵
              </button>
              <button
                type="button"
                class="v16-pill"
                :class="{ 'is-active': playMode === 'follow' }"
                @click="setPlayMode('follow')"
              >
                单句跟读留白（4s）
              </button>
            </div>
          </div>

          <div class="v16-setting-box">
            <span class="v16-setting-label">🎚️ 语速调节</span>
            <div class="v16-badge-row">
              <button
                type="button"
                class="v16-pill"
                :class="{ 'is-active': speechRate === 0.85 }"
                @click="setSpeechRate(0.85)"
              >
                0.85x 舒缓跟读
              </button>
              <button
                type="button"
                class="v16-pill"
                :class="{ 'is-active': speechRate === 1.0 }"
                @click="setSpeechRate(1.0)"
              >
                1.0x 标准普通话
              </button>
            </div>
          </div>

          <div class="v16-setting-box">
            <span class="v16-setting-label">
              🌙 睡眠定时停（当前：{{ sleepCountdownLabel }}）
            </span>
            <div class="v16-badge-row">
              <button
                v-for="mins in SLEEP_PRESETS"
                :key="`sleep-${mins}`"
                type="button"
                class="v16-pill"
                :class="{ 'is-active': sleepMinutes === mins }"
                @click="setSleepPreset(mins)"
              >
                {{ mins === 0 ? '不定时' : `${mins} 分钟` }}
              </button>
            </div>
          </div>
        </div>
      </section>

      <!-- 当前频道曲目播放列表（极简免看屏态自动收起，减轻夜间屏幕亮度） -->
      <section
        v-if="!minimalScreenMode"
        class="v16-panel"
        aria-label="当前频道曲目清单"
      >
        <div class="v16-toolbar-row">
          <div>
            <h3 style="margin: 0; font-size: 1.02rem; font-weight: 900;">
              {{ currentChannel.icon }} {{ currentChannel.name }}（{{ currentChannel.tracks.length }} 篇）
            </h3>
            <p style="margin: 4px 0 0; font-size: 0.84rem; font-weight: 600;">
              {{ currentChannel.description }}
            </p>
          </div>
          <span class="v16-badge v16-badge--sky">轻点任意一篇立即起播</span>
        </div>

        <div class="v16-track-list">
          <button
            v-for="(item, idx) in currentChannel.tracks"
            :key="item.id"
            type="button"
            class="v16-track-item"
            :class="{ 'is-active': idx === trackIndex }"
            @click="selectTrack(idx)"
          >
            <div class="v16-track-meta">
              <strong>{{ idx + 1 }}. {{ item.title }}</strong>
              <small>{{ item.subtitle }} · {{ item.lines.length }} 句</small>
            </div>
            <span
              class="v16-badge"
              :class="idx === trackIndex ? 'v16-badge--mint' : 'v16-badge--sky'"
            >
              {{ idx === trackIndex && isPlaying ? '🔊 播放中' : item.termTag }}
            </span>
          </button>
        </div>
      </section>
    </div>
  </section>
</template>
