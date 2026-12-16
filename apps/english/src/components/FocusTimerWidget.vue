<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { Clock } from 'lucide-vue-next';
import {
  EYE_BREAK_SECONDS,
  FOCUS_PRESET_MINUTES,
  dismissEyeBreak,
  formatCountdown,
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
  type FocusPresetMinutes,
  type FocusTimerState
} from '../../../../packages/shared/src/focusTimer.ts';

const props = defineProps<{
  childId?: string;
}>();

const resolvedChildId = computed(() => props.childId?.trim() || '');
const mounted = ref(false);
const popoverOpen = ref(false);
const breakDismissedManually = ref(false);
const wrapRef = ref<HTMLElement | null>(null);
const popoverRef = ref<HTMLElement | null>(null);

const nowMs = ref(Date.now());
const state = ref<FocusTimerState>(
  readFocusTimerState(undefined, nowMs.value, resolvedChildId.value || undefined)
);

let tickTimer: ReturnType<typeof setInterval> | undefined;
let unsubscribeSync: (() => void) | undefined;

const remainingMs = computed(() => getRemainingMs(state.value, nowMs.value));
const formattedTime = computed(() => formatCountdown(remainingMs.value));

const isBreakPhase = computed(
  () =>
    state.value.phase === 'break-ready' ||
    state.value.phase === 'break-running' ||
    state.value.phase === 'break-done'
);

const showBreakModal = computed(
  () => mounted.value && isBreakPhase.value && !breakDismissedManually.value
);

const pillStateClass = computed(() => {
  if (state.value.phase === 'running') return 'is-running';
  if (state.value.phase === 'paused') return 'is-paused';
  if (isBreakPhase.value) return 'is-break';
  return '';
});

const pillAriaLabel = computed(() => {
  if (state.value.phase === 'running') {
    return `护眼专注钟运行中，剩余 ${formattedTime.value}，点击展开控制面板`;
  }
  if (state.value.phase === 'paused') {
    return `护眼专注钟已暂停，剩余 ${formattedTime.value}，点击继续或重置`;
  }
  if (state.value.phase === 'break-ready') {
    return '专注时间已到，请远眺休息 20 秒，点击打开护眼提示';
  }
  if (state.value.phase === 'break-running') {
    return `远眺休息中，剩余 ${formattedTime.value}`;
  }
  if (state.value.phase === 'break-done') {
    return '本次远眺休息已完成，点击开启下一轮专注';
  }
  return `护眼专注钟，当前设定 ${state.value.durationMinutes} 分钟，点击开始`;
});

const breakCountdownSeconds = computed(() =>
  Math.max(0, Math.ceil(remainingMs.value / 1000))
);

function commitState(next: FocusTimerState) {
  state.value = next;
  nowMs.value = Date.now();
  writeFocusTimerState(next, undefined, resolvedChildId.value || undefined);
}

function tick() {
  const now = Date.now();
  nowMs.value = now;
  const prevPhase = state.value.phase;
  const next = reconcileFocusTimer(state.value, now);
  if (
    next.phase !== prevPhase ||
    next.completedSessionsToday !== state.value.completedSessionsToday ||
    next.sessionDate !== state.value.sessionDate
  ) {
    state.value = next;
    writeFocusTimerState(next, undefined, resolvedChildId.value || undefined);
    if (next.phase === 'break-ready' || next.phase === 'break-done') {
      breakDismissedManually.value = false;
    }
  }
}

function togglePopover() {
  popoverOpen.value = !popoverOpen.value;
  if (popoverOpen.value) {
    tick();
  }
}

function closePopover() {
  popoverOpen.value = false;
}

function selectPreset(minutes: FocusPresetMinutes) {
  breakDismissedManually.value = false;
  if (state.value.phase === 'running') {
    commitState(startFocusTimer(state.value, minutes));
  } else {
    commitState(resetFocusTimer(state.value, minutes));
  }
}

function handleStart() {
  breakDismissedManually.value = false;
  commitState(startFocusTimer(state.value));
}

function handlePause() {
  commitState(pauseFocusTimer(state.value));
}

function handleResume() {
  breakDismissedManually.value = false;
  commitState(resumeFocusTimer(state.value));
}

function handleReset() {
  breakDismissedManually.value = false;
  commitState(resetFocusTimer(state.value));
}

function handleStartEyeBreak() {
  breakDismissedManually.value = false;
  popoverOpen.value = false;
  commitState(startEyeBreak(state.value));
}

function handleDismissEyeBreak() {
  breakDismissedManually.value = false;
  popoverOpen.value = false;
  commitState(dismissEyeBreak(state.value));
}

function handleStartNextRound() {
  breakDismissedManually.value = false;
  popoverOpen.value = false;
  commitState(startFocusTimer(state.value));
}

function handleOpenBreakModal() {
  popoverOpen.value = false;
  breakDismissedManually.value = false;
}

function handleDocumentClick(event: Event) {
  if (!popoverOpen.value) return;
  const target = event.target as Node | null;
  if (!target) return;
  if (wrapRef.value?.contains(target) || popoverRef.value?.contains(target)) {
    return;
  }
  popoverOpen.value = false;
}

function handleDocumentKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape') return;
  if (popoverOpen.value) {
    popoverOpen.value = false;
  } else if (showBreakModal.value && state.value.phase !== 'break-running') {
    breakDismissedManually.value = true;
  }
}

function bindScopeSync() {
  unsubscribeSync?.();
  unsubscribeSync = undefined;
  const scope = resolvedChildId.value || undefined;
  state.value = readFocusTimerState(undefined, Date.now(), scope);
  tick();
  unsubscribeSync = subscribeFocusTimerSync((synced) => {
    const prevPhase = state.value.phase;
    state.value = synced;
    nowMs.value = Date.now();
    if (
      (synced.phase === 'break-ready' || synced.phase === 'break-done') &&
      synced.phase !== prevPhase
    ) {
      breakDismissedManually.value = false;
    }
  }, scope);
}

watch(resolvedChildId, () => {
  popoverOpen.value = false;
  breakDismissedManually.value = false;
  if (mounted.value) {
    bindScopeSync();
  }
});

function handleVisibilityChange() {
  if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
    state.value = readFocusTimerState(
      undefined,
      Date.now(),
      resolvedChildId.value || undefined
    );
    tick();
  }
}

onMounted(() => {
  mounted.value = true;
  bindScopeSync();
  tickTimer = setInterval(tick, 1000);
  if (typeof document !== 'undefined') {
    document.addEventListener('pointerdown', handleDocumentClick);
    document.addEventListener('keydown', handleDocumentKeydown);
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }
});

onBeforeUnmount(() => {
  if (tickTimer) {
    clearInterval(tickTimer);
    tickTimer = undefined;
  }
  unsubscribeSync?.();
  unsubscribeSync = undefined;
  if (typeof document !== 'undefined') {
    document.removeEventListener('pointerdown', handleDocumentClick);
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
      :class="pillStateClass"
      :aria-expanded="popoverOpen"
      aria-haspopup="dialog"
      :aria-label="pillAriaLabel"
      @click="togglePopover"
    >
      <Clock :size="16" aria-hidden="true" />
      <span v-if="state.phase === 'idle'" class="star-focus-idle-label">专注</span>
      <span v-if="state.phase === 'break-ready'" class="star-focus-time">远眺</span>
      <span v-else-if="state.phase === 'break-done'" class="star-focus-time">已休息</span>
      <span v-else class="star-focus-time">{{ formattedTime }}</span>
    </button>

    <Teleport to="body">
      <div
        v-if="mounted && popoverOpen"
        ref="popoverRef"
        class="star-focus-popover english-focus-popover"
        role="dialog"
        aria-label="20 分钟护眼专注钟"
      >
        <div class="star-focus-pop-head">
          <strong>20 分钟护眼专注钟</strong>
          <button
            type="button"
            class="star-focus-pop-close english-focus-close"
            aria-label="关闭专注钟面板"
            @click="closePopover"
          >
            ✕
          </button>
        </div>

        <p class="star-focus-pop-sub">
          遵循 20-20-20 护眼法：每专注学习一段时间，向 6 米外远眺 {{ EYE_BREAK_SECONDS }} 秒放松眼睛。
        </p>

        <div class="star-focus-presets" role="group" aria-label="选择专注时长">
          <button
            v-for="preset in FOCUS_PRESET_MINUTES"
            :key="preset"
            type="button"
            class="star-focus-preset-btn"
            :class="{ 'is-active': state.durationMinutes === preset }"
            :aria-pressed="state.durationMinutes === preset"
            @click="selectPreset(preset)"
          >
            {{ preset }} 分钟
          </button>
        </div>

        <div class="star-focus-big-clock" aria-live="off">
          {{ state.phase === 'break-done' ? '00:00' : formattedTime }}
        </div>

        <div class="star-focus-actions">
          <template v-if="state.phase === 'idle'">
            <button type="button" class="is-primary" @click="handleStart">
              开始专注
            </button>
          </template>
          <template v-else-if="state.phase === 'running'">
            <button type="button" @click="handlePause">暂停</button>
            <button type="button" @click="handleReset">重置</button>
          </template>
          <template v-else-if="state.phase === 'paused'">
            <button type="button" class="is-primary" @click="handleResume">
              继续专注
            </button>
            <button type="button" @click="handleReset">重置</button>
          </template>
          <template v-else>
            <button type="button" class="is-primary" @click="handleOpenBreakModal">
              查看远眺提醒
            </button>
            <button type="button" @click="handleReset">重置</button>
          </template>
        </div>

        <div class="star-focus-foot">
          <span>今日已完成 {{ state.completedSessionsToday }} 轮</span>
          <span>全站同步计时</span>
        </div>
      </div>

      <div
        v-if="showBreakModal"
        class="star-eye-break-backdrop english-eye-break-backdrop"
        role="dialog"
        aria-modal="true"
        aria-labelledby="english-eye-break-title"
      >
        <div class="star-eye-break-card english-eye-break-card">
          <span class="star-eye-break-badge">
            <span aria-hidden="true">🌿</span>
            <span>20-20-20 护眼小歇</span>
          </span>

          <template v-if="state.phase === 'break-ready'">
            <h2 id="english-eye-break-title">专注满 {{ state.durationMinutes }} 分钟啦！</h2>
            <p>
              先让小眼睛歇一歇，抬起头望向 6 米外的绿植或窗外远方，慢慢眨眨眼睛坚持 {{ EYE_BREAK_SECONDS }} 秒。
            </p>
            <div class="star-eye-break-countdown">{{ EYE_BREAK_SECONDS }}s</div>
            <div class="star-eye-break-actions">
              <button type="button" class="is-primary" @click="handleStartEyeBreak">
                开始 20 秒远眺
              </button>
              <button type="button" @click="handleDismissEyeBreak">
                稍后再歇
              </button>
            </div>
          </template>

          <template v-else-if="state.phase === 'break-running'">
            <h2 id="english-eye-break-title">正在远眺放松中…</h2>
            <p>放松肩膀，望向远处不动，跟着倒计时自然眨眼。</p>
            <div class="star-eye-break-countdown" role="timer" aria-live="polite">
              {{ breakCountdownSeconds }}s
            </div>
            <div class="star-eye-break-actions">
              <button type="button" @click="handleDismissEyeBreak">
                提前结束休息
              </button>
            </div>
          </template>

          <template v-else>
            <h2 id="english-eye-break-title">眼睛充好电啦！</h2>
            <p>
              太棒了，你今天已经认真完成 {{ state.completedSessionsToday }} 轮护眼专注学习，继续出发吧！
            </p>
            <div class="star-eye-break-actions">
              <button type="button" class="is-primary" @click="handleStartNextRound">
                开启下一轮专注
              </button>
              <button type="button" @click="handleDismissEyeBreak">
                回到羊驼英语
              </button>
            </div>
          </template>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
/* 为 star-tokens.css 中未定义的可选变量提供安全回退，保证层级、圆角与 44px 触控热区 */
.english-focus-popover {
  z-index: var(--star-z-modal, 840);
}

.english-focus-popover .star-focus-pop-head strong {
  font-size: var(--star-text-base, 1rem);
}

.english-focus-close {
  min-width: 44px;
  min-height: 44px;
}

.english-eye-break-backdrop {
  z-index: calc(var(--star-z-modal, 840) + 10);
}

.english-eye-break-card {
  border-radius: var(--star-radius-xl, 24px);
}
</style>
