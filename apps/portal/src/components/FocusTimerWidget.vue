<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  EYE_BREAK_SECONDS,
  FOCUS_PRESET_MINUTES,
  dismissEyeBreak,
  formatCountdown,
  getFocusDailySnapshot,
  getRemainingMs,
  pauseFocusTimer,
  readFocusTimerState,
  reconcileFocusTimer,
  resetFocusTimer,
  resumeFocusTimer,
  startEyeBreak,
  startFocusTimer,
  subscribeFocusTimerSync,
  writeFocusTimerState,
  type FocusDailySnapshot,
  type FocusPresetMinutes,
  type FocusTimerState
} from '../../../../packages/shared/src/focusTimer';
import { playCelebrationSound, playMagicSound, playTapSound } from '../utils/soundEngine';

const props = defineProps<{
  childId?: string;
}>();

const emit = defineEmits<{
  focusSnapshot: [snapshot: FocusDailySnapshot & { childId?: string }];
}>();

const resolvedChildId = computed(() => props.childId?.trim() || '');
const timerState = ref<FocusTimerState>(
  readFocusTimerState(undefined, Date.now(), resolvedChildId.value || undefined)
);
const nowMs = ref<number>(Date.now());
const popoverOpen = ref(false);
const wrapRef = ref<HTMLElement | null>(null);
const popoverRef = ref<HTMLElement | null>(null);

let tickInterval: ReturnType<typeof setInterval> | null = null;
let unsubscribeSync: (() => void) | null = null;

const isRunning = computed(() => timerState.value.phase === 'running');
const isPaused = computed(() => timerState.value.phase === 'paused');
const isBreakPhase = computed(
  () =>
    timerState.value.phase === 'break-ready' ||
    timerState.value.phase === 'break-running' ||
    timerState.value.phase === 'break-done'
);

const remainingMs = computed(() => getRemainingMs(timerState.value, nowMs.value));
const formattedClock = computed(() => formatCountdown(remainingMs.value));
const breakRemainingSec = computed(() =>
  Math.max(0, Math.ceil(remainingMs.value / 1000))
);

const pillClass = computed(() => ({
  'is-running': isRunning.value,
  'is-paused': isPaused.value,
  'is-break': isBreakPhase.value
}));

const pillAriaLabel = computed(() => {
  const phase = timerState.value.phase;
  if (phase === 'running') return `护眼专注钟运行中，剩余 ${formattedClock.value}`;
  if (phase === 'paused') return `护眼专注钟已暂停，剩余 ${formattedClock.value}`;
  if (phase === 'break-ready') return '20 分钟专注完成，请开始 20 秒远眺护眼';
  if (phase === 'break-running') return `护眼远眺倒计时 ${breakRemainingSec.value} 秒`;
  if (phase === 'break-done') return '护眼远眺已完成';
  return `打开护眼专注钟，当前设定 ${timerState.value.durationMinutes} 分钟`;
});

const phaseDescription = computed(() => {
  switch (timerState.value.phase) {
    case 'running':
      return '正在专注学习中，到点会温柔提醒你远眺窗外 20 秒。';
    case 'paused':
      return '专注钟已暂停，准备好可以随时继续。';
    case 'break-ready':
      return '这一轮专注完成啦！请抬头看看 6 米外的远景放松眼睛。';
    case 'break-running':
      return '正在远眺护眼中，眨眨眼让睫状肌彻底放松～';
    case 'break-done':
      return '眼睛充满电啦，可以继续探索羊驼学习机！';
    default:
      return '20-20-20 护眼法：专注 20 分钟后远眺 20 秒，跨数学、语文与英语自动同步。';
  }
});

function commitState(next: FocusTimerState) {
  timerState.value = next;
  nowMs.value = Date.now();
  writeFocusTimerState(next, undefined, resolvedChildId.value || undefined);
}

function syncTick() {
  const now = Date.now();
  nowMs.value = now;
  const prevPhase = timerState.value.phase;
  const reconciled = reconcileFocusTimer(timerState.value, now);
  if (reconciled.phase !== prevPhase) {
    timerState.value = reconciled;
    writeFocusTimerState(reconciled, undefined, resolvedChildId.value || undefined);
    if (reconciled.phase === 'break-ready') {
      popoverOpen.value = false;
      playMagicSound();
    } else if (reconciled.phase === 'break-done') {
      playCelebrationSound();
    }
  }
}

function stopTicker() {
  if (tickInterval !== null) {
    clearInterval(tickInterval);
    tickInterval = null;
  }
}

function ensureTicker() {
  const active =
    timerState.value.phase === 'running' || timerState.value.phase === 'break-running';
  if (!active) {
    stopTicker();
    return;
  }
  if (tickInterval === null) {
    tickInterval = setInterval(syncTick, 250);
  }
}

watch(
  () => timerState.value.phase,
  () => {
    ensureTicker();
  },
  { immediate: true }
);

let lastEmittedFocusSig = '';
function emitFocusDailySnapshotIfNeeded(state: FocusTimerState) {
  if (state.completedSessionsToday <= 0 && state.completedMinutesToday <= 0) return;
  const snap = getFocusDailySnapshot(state);
  if (snap.sessions <= 0 && snap.minutes <= 0) return;
  const cid = resolvedChildId.value;
  const sig = `${cid}|${snap.date}:${snap.sessions}:${snap.minutes}`;
  if (sig === lastEmittedFocusSig) return;
  lastEmittedFocusSig = sig;
  emit('focusSnapshot', cid ? { ...snap, childId: cid } : snap);
}

function bindScopeSync() {
  unsubscribeSync?.();
  unsubscribeSync = null;
  const scope = resolvedChildId.value || undefined;
  timerState.value = readFocusTimerState(undefined, Date.now(), scope);
  syncTick();
  ensureTicker();
  unsubscribeSync = subscribeFocusTimerSync((nextState) => {
    timerState.value = reconcileFocusTimer(nextState, Date.now());
    nowMs.value = Date.now();
  }, scope);
}

watch(resolvedChildId, () => {
  lastEmittedFocusSig = '';
  popoverOpen.value = false;
  bindScopeSync();
});

watch(
  () => [
    timerState.value.sessionDate,
    timerState.value.completedSessionsToday,
    timerState.value.completedMinutesToday
  ] as const,
  () => {
    emitFocusDailySnapshotIfNeeded(timerState.value);
  },
  { immediate: true }
);

function togglePopover() {
  playTapSound();
  syncTick();
  popoverOpen.value = !popoverOpen.value;
}

function closePopover() {
  popoverOpen.value = false;
}

function selectPreset(minutes: FocusPresetMinutes) {
  playTapSound();
  const current = reconcileFocusTimer(timerState.value, Date.now());
  if (current.phase === 'running' || current.phase === 'paused') {
    commitState(startFocusTimer(current, minutes, Date.now()));
  } else {
    commitState(resetFocusTimer(current, minutes, Date.now()));
  }
}

function handleStart() {
  playTapSound();
  commitState(startFocusTimer(timerState.value, timerState.value.durationMinutes, Date.now()));
}

function handlePause() {
  playTapSound();
  commitState(pauseFocusTimer(timerState.value, Date.now()));
}

function handleResume() {
  playTapSound();
  commitState(resumeFocusTimer(timerState.value, Date.now()));
}

function handleReset() {
  playTapSound();
  commitState(resetFocusTimer(timerState.value, timerState.value.durationMinutes, Date.now()));
}

function handleStartEyeBreak() {
  playTapSound();
  popoverOpen.value = false;
  commitState(startEyeBreak(timerState.value, Date.now()));
}

function handleDismissEyeBreak() {
  playTapSound();
  popoverOpen.value = false;
  commitState(dismissEyeBreak(timerState.value, Date.now()));
}

function handleStartNextRoundFromBreak() {
  playTapSound();
  popoverOpen.value = false;
  const idle = dismissEyeBreak(timerState.value, Date.now());
  commitState(startFocusTimer(idle, idle.durationMinutes, Date.now()));
}

function handleDocumentPointerDown(event: Event) {
  if (!popoverOpen.value) return;
  const target = event.target as Node | null;
  if (!target) return;
  if (wrapRef.value?.contains(target) || popoverRef.value?.contains(target)) {
    return;
  }
  popoverOpen.value = false;
}

function handleDocumentKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && popoverOpen.value) {
    popoverOpen.value = false;
  }
}

function handleVisibilityChange() {
  if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
    timerState.value = readFocusTimerState(
      undefined,
      Date.now(),
      resolvedChildId.value || undefined
    );
    syncTick();
  }
}

onMounted(() => {
  bindScopeSync();
  if (typeof document !== 'undefined') {
    document.addEventListener('pointerdown', handleDocumentPointerDown);
    document.addEventListener('keydown', handleDocumentKeydown);
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }
});

onBeforeUnmount(() => {
  stopTicker();
  unsubscribeSync?.();
  unsubscribeSync = null;
  if (typeof document !== 'undefined') {
    document.removeEventListener('pointerdown', handleDocumentPointerDown);
    document.removeEventListener('keydown', handleDocumentKeydown);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
  }
});
</script>

<template>
  <div ref="wrapRef" class="star-focus-wrap">
    <button
      type="button"
      class="star-focus-pill"
      :class="pillClass"
      aria-haspopup="dialog"
      :aria-expanded="popoverOpen"
      :aria-label="pillAriaLabel"
      @click="togglePopover"
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2.2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="13" r="8" />
        <path d="M12 9v4l2.5 1.5" />
        <path d="M5 3 2 6" />
        <path d="m22 6-3-3" />
      </svg>
      <span v-if="isRunning || isPaused" class="star-focus-time">{{ formattedClock }}</span>
      <span v-else-if="isBreakPhase" class="star-focus-time">远眺</span>
      <span v-else class="star-focus-idle-label">专注</span>
    </button>

    <Teleport to="body">
      <div
        v-if="popoverOpen && !isBreakPhase"
        ref="popoverRef"
        class="star-focus-popover"
        role="dialog"
        aria-label="20 分钟护眼专注钟"
      >
        <div class="star-focus-pop-head">
          <strong>⏱️ 护眼专注钟</strong>
          <button
            type="button"
            class="star-focus-pop-close"
            aria-label="关闭专注钟面板"
            @click="closePopover"
          >
            ✕
          </button>
        </div>

        <p class="star-focus-pop-sub">{{ phaseDescription }}</p>

        <div class="star-focus-presets" role="group" aria-label="选择专注时长">
          <button
            v-for="minutes in FOCUS_PRESET_MINUTES"
            :key="minutes"
            type="button"
            class="star-focus-preset-btn"
            :class="{ 'is-active': timerState.durationMinutes === minutes }"
            :aria-pressed="timerState.durationMinutes === minutes"
            @click="selectPreset(minutes)"
          >
            {{ minutes }} 分钟
          </button>
        </div>

        <div class="star-focus-big-clock" aria-live="off">{{ formattedClock }}</div>

        <div class="star-focus-actions">
          <button
            v-if="timerState.phase === 'idle'"
            type="button"
            class="is-primary"
            @click="handleStart"
          >
            开始专注
          </button>
          <template v-else-if="timerState.phase === 'running'">
            <button type="button" class="is-primary" @click="handlePause">暂停</button>
            <button type="button" @click="handleReset">重置</button>
          </template>
          <template v-else-if="timerState.phase === 'paused'">
            <button type="button" class="is-primary" @click="handleResume">继续专注</button>
            <button type="button" @click="handleReset">重置</button>
          </template>
        </div>

        <div class="star-focus-foot">
          <span>今日已完成 {{ timerState.completedSessionsToday }} 轮护眼专注</span>
          <span>远眺 {{ EYE_BREAK_SECONDS }} 秒</span>
        </div>
      </div>

      <div
        v-if="isBreakPhase"
        class="star-eye-break-backdrop"
        role="dialog"
        aria-modal="true"
        aria-labelledby="star-eye-break-heading"
      >
        <div class="star-eye-break-card">
          <span class="star-eye-break-badge">
            🌿 {{ timerState.phase === 'break-done' ? '护眼小歇完成' : '20-20-20 护眼时刻' }}
          </span>

          <h2 id="star-eye-break-heading">
            <template v-if="timerState.phase === 'break-ready'">
              专注满 {{ timerState.durationMinutes }} 分钟啦，远眺休息一下吧！
            </template>
            <template v-else-if="timerState.phase === 'break-running'">
              抬头看 6 米外的远景，慢慢眨眨眼
            </template>
            <template v-else>
              眼睛放松好啦，今天已完成 {{ timerState.completedSessionsToday }} 轮！
            </template>
          </h2>

          <p>
            <template v-if="timerState.phase === 'break-ready'">
              把视线离开屏幕，看看窗外绿树或远处建筑 {{ EYE_BREAK_SECONDS }} 秒，保护视力更高效。
            </template>
            <template v-else-if="timerState.phase === 'break-running'">
              保持肩膀放松，再坚持几秒钟，倒计时结束后会轻声提醒你。
            </template>
            <template v-else>
              劳逸结合是最棒的学习习惯，现在可以继续完成今天的任务，或开启下一轮专注。
            </template>
          </p>

          <div
            v-if="timerState.phase === 'break-running'"
            class="star-eye-break-countdown"
            role="timer"
            aria-live="polite"
          >
            {{ breakRemainingSec }}s
          </div>

          <div class="star-eye-break-actions">
            <template v-if="timerState.phase === 'break-ready'">
              <button type="button" class="is-primary" @click="handleStartEyeBreak">
                开始 {{ EYE_BREAK_SECONDS }} 秒远眺
              </button>
              <button type="button" @click="handleDismissEyeBreak">
                稍后再歇
              </button>
            </template>
            <template v-else-if="timerState.phase === 'break-running'">
              <button type="button" @click="handleDismissEyeBreak">
                提前结束休息
              </button>
            </template>
            <template v-else>
              <button type="button" class="is-primary" @click="handleStartNextRoundFromBreak">
                再开启一轮（{{ timerState.durationMinutes }} 分钟）
              </button>
              <button type="button" @click="handleDismissEyeBreak">
                回到学习页面
              </button>
            </template>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
