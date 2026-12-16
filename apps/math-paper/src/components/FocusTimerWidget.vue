<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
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
  type FocusTimerState,
} from '../../../../packages/shared/src/focusTimer';

const props = defineProps<{
  childId?: string;
}>();

const resolvedChildId = computed(() => props.childId?.trim() || '');
const rootRef = ref<HTMLElement | null>(null);
const popoverRef = ref<HTMLElement | null>(null);
const isMounted = ref(false);
const popoverOpen = ref(false);
const nowMs = ref(Date.now());
const state = ref<FocusTimerState>(
  readFocusTimerState(undefined, Date.now(), resolvedChildId.value || undefined),
);

let tickTimer: ReturnType<typeof setInterval> | undefined;
let unsubscribeSync: (() => void) | undefined;

const remainingMs = computed(() => getRemainingMs(state.value, nowMs.value));
const countdownText = computed(() => formatCountdown(remainingMs.value));

const isBreakPhase = computed(
  () =>
    state.value.phase === 'break-ready' ||
    state.value.phase === 'break-running' ||
    state.value.phase === 'break-done',
);

const pillClass = computed(() => ({
  'is-running': state.value.phase === 'running',
  'is-paused': state.value.phase === 'paused',
  'is-break': isBreakPhase.value,
}));

const pillAriaLabel = computed(() => {
  switch (state.value.phase) {
    case 'running':
      return `护眼专注钟运行中，剩余 ${countdownText.value}，点击展开控制面板`;
    case 'paused':
      return `护眼专注钟已暂停，剩余 ${countdownText.value}，点击展开控制面板`;
    case 'break-ready':
      return '专注时间已满，请远眺休息 20 秒';
    case 'break-running':
      return `护眼远眺倒计时 ${countdownText.value}`;
    case 'break-done':
      return '远眺休息完成，点击开启下一轮专注';
    default:
      return `20 分钟护眼专注钟，当前预设 ${state.value.durationMinutes} 分钟，点击打开设置`;
  }
});

const statusDescription = computed(() => {
  switch (state.value.phase) {
    case 'running':
      return '专注计时进行中，到点后会柔和提醒远眺 20 秒保护视力。';
    case 'paused':
      return '计时已暂停，准备好可以随时继续这一轮专注。';
    case 'break-ready':
      return '本轮专注已满，建议先看看 6 米外的窗外绿植休息 20 秒。';
    case 'break-running':
      return '正在远眺护眼中，稍等片刻即可恢复学习。';
    case 'break-done':
      return '护眼远眺已完成，精力满满，随时开始下一轮！';
    default:
      return '遵循 20-20-20 护眼原则：专注一轮后远眺 20 秒，跨三端自动同步计时。';
  }
});

function commitState(next: FocusTimerState) {
  state.value = next;
  nowMs.value = Date.now();
  writeFocusTimerState(next, undefined, resolvedChildId.value || undefined);
}

function tick() {
  const currentNow = Date.now();
  nowMs.value = currentNow;
  const reconciled = reconcileFocusTimer(state.value, currentNow);
  const phaseChanged = reconciled.phase !== state.value.phase;
  const dateChanged = reconciled.sessionDate !== state.value.sessionDate;
  if (phaseChanged || dateChanged) {
    state.value = reconciled;
    writeFocusTimerState(reconciled, undefined, resolvedChildId.value || undefined);
  }
  if (
    popoverOpen.value &&
    (reconciled.phase === 'break-ready' ||
      reconciled.phase === 'break-running' ||
      reconciled.phase === 'break-done')
  ) {
    popoverOpen.value = false;
  }
}

function togglePopover() {
  tick();
  popoverOpen.value = !popoverOpen.value;
}

function closePopover() {
  popoverOpen.value = false;
}

function handleSelectPreset(minutes: FocusPresetMinutes) {
  const next = resetFocusTimer(state.value, minutes, Date.now());
  commitState(next);
}

function handleStart() {
  const next = startFocusTimer(
    state.value,
    state.value.durationMinutes,
    Date.now(),
  );
  commitState(next);
}

function handlePause() {
  commitState(pauseFocusTimer(state.value, Date.now()));
}

function handleResume() {
  commitState(resumeFocusTimer(state.value, Date.now()));
}

function handleReset() {
  commitState(resetFocusTimer(state.value, state.value.durationMinutes, Date.now()));
}

function handleStartEyeBreak() {
  popoverOpen.value = false;
  commitState(startEyeBreak(state.value, Date.now()));
}

function handleDismissEyeBreak() {
  popoverOpen.value = false;
  commitState(dismissEyeBreak(state.value, Date.now()));
}

function handleStartNextRound() {
  popoverOpen.value = false;
  const next = startFocusTimer(
    state.value,
    state.value.durationMinutes,
    Date.now(),
  );
  commitState(next);
}

function handleGlobalPointerDown(event: Event) {
  if (!popoverOpen.value) return;
  const target = event.target as Node | null;
  if (!target) return;
  const insideTrigger = rootRef.value?.contains(target) ?? false;
  const insidePopover = popoverRef.value?.contains(target) ?? false;
  if (!insideTrigger && !insidePopover) {
    closePopover();
  }
}

function handleGlobalKeyDown(event: KeyboardEvent) {
  if (event.key === 'Escape' && popoverOpen.value) {
    closePopover();
  }
}

function bindScopeSync() {
  unsubscribeSync?.();
  unsubscribeSync = undefined;
  const scope = resolvedChildId.value || undefined;
  state.value = readFocusTimerState(undefined, Date.now(), scope);
  nowMs.value = Date.now();
  unsubscribeSync = subscribeFocusTimerSync((synced) => {
    state.value = synced;
    nowMs.value = Date.now();
    if (
      popoverOpen.value &&
      (synced.phase === 'break-ready' ||
        synced.phase === 'break-running' ||
        synced.phase === 'break-done')
    ) {
      popoverOpen.value = false;
    }
  }, scope);
}

watch(resolvedChildId, () => {
  popoverOpen.value = false;
  if (isMounted.value) {
    bindScopeSync();
  }
});

function handleVisibilityChange() {
  if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
    state.value = readFocusTimerState(
      undefined,
      Date.now(),
      resolvedChildId.value || undefined,
    );
    tick();
  }
}

onMounted(() => {
  isMounted.value = true;
  bindScopeSync();
  if (typeof window !== 'undefined') {
    tickTimer = setInterval(tick, 500);
    window.addEventListener('keydown', handleGlobalKeyDown);
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('pointerdown', handleGlobalPointerDown);
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }
});

onBeforeUnmount(() => {
  if (tickTimer) clearInterval(tickTimer);
  unsubscribeSync?.();
  if (typeof window !== 'undefined') {
    window.removeEventListener('keydown', handleGlobalKeyDown);
  }
  if (typeof document !== 'undefined') {
    document.removeEventListener('pointerdown', handleGlobalPointerDown);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
  }
});
</script>

<template>
  <div ref="rootRef" class="star-focus-wrap">
    <button
      type="button"
      class="star-focus-pill"
      :class="pillClass"
      :aria-expanded="popoverOpen"
      aria-haspopup="dialog"
      :aria-label="pillAriaLabel"
      @click="togglePopover"
    >
      <span aria-hidden="true">⏱</span>
      <template v-if="state.phase === 'idle'">
        <span class="star-focus-idle-label">专注</span>
        <span class="star-focus-time">{{ state.durationMinutes }}分</span>
      </template>
      <template v-else-if="state.phase === 'break-ready'">
        <span class="star-focus-time">远眺</span>
      </template>
      <template v-else-if="state.phase === 'break-done'">
        <span class="star-focus-time">已休息</span>
      </template>
      <template v-else>
        <span class="star-focus-time">{{ countdownText }}</span>
      </template>
    </button>

    <Teleport v-if="isMounted" to="body">
      <div
        v-if="popoverOpen && !isBreakPhase"
        ref="popoverRef"
        class="star-focus-popover"
        role="dialog"
        aria-label="护眼专注钟控制面板"
      >
        <div class="star-focus-pop-head">
          <strong>护眼专注钟</strong>
          <button
            type="button"
            class="star-focus-pop-close"
            aria-label="关闭专注钟面板"
            @click="closePopover"
          >
            ×
          </button>
        </div>
        <p class="star-focus-pop-sub">{{ statusDescription }}</p>

        <div class="star-focus-presets" role="group" aria-label="选择专注时长">
          <button
            v-for="minutes in FOCUS_PRESET_MINUTES"
            :key="minutes"
            type="button"
            class="star-focus-preset-btn"
            :class="{ 'is-active': state.durationMinutes === minutes }"
            :aria-pressed="state.durationMinutes === minutes"
            @click="handleSelectPreset(minutes)"
          >
            {{ minutes }} 分钟
          </button>
        </div>

        <div class="star-focus-big-clock" aria-live="off">
          {{ countdownText }}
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
            <button
              type="button"
              class="is-primary"
              @click="handleStartNextRound"
            >
              重新开始专注
            </button>
            <button type="button" @click="handleDismissEyeBreak">
              结束提醒
            </button>
          </template>
        </div>

        <div class="star-focus-foot">
          <span>今日已完成 {{ state.completedSessionsToday }} 轮</span>
          <span>羊驼三端同步</span>
        </div>
      </div>

      <div
        v-if="isBreakPhase"
        class="star-eye-break-backdrop"
        role="dialog"
        aria-modal="true"
        aria-label="护眼远眺提醒"
      >
        <div class="star-eye-break-card">
          <span class="star-eye-break-badge">🌿 20-20-20 护眼时刻</span>

          <template v-if="state.phase === 'break-ready'">
            <h2>专注满 {{ state.durationMinutes }} 分钟啦</h2>
            <p>
              让眼睛离开屏幕，望向 6 米外的窗外或远处绿植休息 20 秒，眨眨眼放松一下吧。
            </p>
            <div class="star-eye-break-countdown">{{ countdownText }}</div>
            <div class="star-eye-break-actions">
              <button
                type="button"
                class="is-primary"
                @click="handleStartEyeBreak"
              >
                开始 20 秒远眺
              </button>
              <button type="button" @click="handleDismissEyeBreak">
                稍后再说
              </button>
            </div>
          </template>

          <template v-else-if="state.phase === 'break-running'">
            <h2>正在远眺放松…</h2>
            <p>轻轻眨眨眼、看看远处风景，倒计时结束就可以继续学习啦。</p>
            <div class="star-eye-break-countdown">{{ countdownText }}</div>
            <div class="star-eye-break-actions">
              <button type="button" @click="handleDismissEyeBreak">
                提前结束休息
              </button>
            </div>
          </template>

          <template v-else>
            <h2>眼睛充满电啦！</h2>
            <p>
              今日已完成 {{ state.completedSessionsToday }} 轮护眼专注学习，继续保持稳稳的好节奏。
            </p>
            <div class="star-eye-break-countdown">00:00</div>
            <div class="star-eye-break-actions">
              <button
                type="button"
                class="is-primary"
                @click="handleStartNextRound"
              >
                开始下一轮专注
              </button>
              <button type="button" @click="handleDismissEyeBreak">
                先回错题本
              </button>
            </div>
          </template>
        </div>
      </div>
    </Teleport>
  </div>
</template>
