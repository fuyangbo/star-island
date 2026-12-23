<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  createScratchpadController,
  renderScratchpadStrokes,
  resolveScratchpadInkColor,
  resolveScratchpadLineWidth,
  type ScratchpadColorId,
  type ScratchpadPaperMode,
  type ScratchpadTool,
  type ScratchpadWidthId
} from '../../../../packages/shared/src/scratchpadEngine';
import {
  OVERLAY_BASE_Z_INDEX,
  isTopOverlay,
  popOverlay,
  pushOverlay
} from '../../../../packages/shared/src/overlayStack';
import '../styles/math-v18.css';

const props = withDefaults(
  defineProps<{
    contextKey?: string;
    bottomOffset?: number;
    defaultPaperMode?: ScratchpadPaperMode;
  }>(),
  {
    contextKey: '',
    bottomOffset: 84,
    defaultPaperMode: 'grid'
  }
);

const PAPER_OPTIONS: ReadonlyArray<{
  id: ScratchpadPaperMode;
  label: string;
  ariaLabel: string;
}> = [
  { id: 'grid', label: '# 方格', ariaLabel: '方格演算纸' },
  { id: 'transparent', label: '🪟 透明圈画', ariaLabel: '透明圈画题干模式' },
  { id: 'plain', label: '📄 纯白', ariaLabel: '纯白演算纸' }
];

const COLOR_OPTIONS: ReadonlyArray<{ id: ScratchpadColorId; label: string }> = [
  { id: 'ink', label: '深蓝黑画笔' },
  { id: 'red', label: '红批注画笔' },
  { id: 'teal', label: '翠绿画笔' },
  { id: 'amber', label: '琥珀画笔' }
];

const WIDTH_OPTIONS: ReadonlyArray<{ id: ScratchpadWidthId; label: string }> = [
  { id: 'thin', label: '细' },
  { id: 'medium', label: '中' },
  { id: 'bold', label: '粗' }
];

const controller = createScratchpadController();
const isOpen = ref(false);
const paperMode = ref<ScratchpadPaperMode>(props.defaultPaperMode);
const activeTool = ref<ScratchpadTool>('pen');
const activeColor = ref<ScratchpadColorId>('ink');
const activeWidth = ref<ScratchpadWidthId>('medium');
const strokeCount = ref(0);
const isEyeCare = ref(false);
const contextChangedNotice = ref(false);

const stageRef = ref<HTMLDivElement | null>(null);
const canvasRef = ref<HTMLCanvasElement | null>(null);

const overlayId = `portal-math-scratchpad-${Math.random().toString(36).slice(2, 10)}`;
const overlayZIndex = ref(OVERLAY_BASE_Z_INDEX);

let activePointerId: number | null = null;
let rafId: number | null = null;
let resizeObserver: ResizeObserver | null = null;
let eyeCareObserver: MutationObserver | null = null;

const canUndo = computed(() => strokeCount.value > 0);
const fabStyle = computed(() => ({
  '--v18-sp-bottom': `${Math.max(16, Math.round(props.bottomOffset))}px`
}));

function syncStrokeMeta(): void {
  strokeCount.value = controller.getStrokeCount();
}

function readEyeCareState(): boolean {
  if (typeof document === 'undefined') return false;
  return (
    document.body.classList.contains('eye-care') ||
    document.documentElement.classList.contains('eye-care')
  );
}

function lockBodyScroll(): void {
  overlayZIndex.value = pushOverlay(overlayId);
}

function unlockBodyScroll(): void {
  popOverlay(overlayId);
}

function redrawCanvas(): void {
  const canvas = canvasRef.value;
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;

  const dpr = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
  const targetWidth = Math.round(rect.width * dpr);
  const targetHeight = Math.round(rect.height * dpr);
  if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
    canvas.width = targetWidth;
    canvas.height = targetHeight;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  renderScratchpadStrokes(ctx, rect.width, rect.height, controller.getStrokes(), {
    eyeCare: isEyeCare.value
  });
}

function scheduleRedraw(): void {
  if (typeof window === 'undefined') return;
  if (rafId !== null) return;
  rafId = window.requestAnimationFrame(() => {
    rafId = null;
    redrawCanvas();
  });
}

function toNormalizedPoint(event: PointerEvent): {
  x: number;
  y: number;
  pressure?: number;
} | null {
  const canvas = canvasRef.value;
  if (!canvas) return null;
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  return {
    x: (event.clientX - rect.left) / rect.width,
    y: (event.clientY - rect.top) / rect.height,
    pressure: typeof event.pressure === 'number' ? event.pressure : undefined
  };
}

function handlePointerDown(event: PointerEvent): void {
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  if (activePointerId !== null && activePointerId !== event.pointerId) return;

  const point = toNormalizedPoint(event);
  if (!point) return;

  event.preventDefault();
  activePointerId = event.pointerId;
  try {
    canvasRef.value?.setPointerCapture(event.pointerId);
  } catch {
    // 忽略部分模拟环境不支持 pointer capture
  }

  controller.beginStroke(point, {
    tool: activeTool.value,
    colorId: activeColor.value,
    widthId: activeWidth.value
  });
  contextChangedNotice.value = false;
  syncStrokeMeta();
  redrawCanvas();
}

function handlePointerMove(event: PointerEvent): void {
  if (activePointerId === null || event.pointerId !== activePointerId) return;
  event.preventDefault();

  const coalesced =
    typeof event.getCoalescedEvents === 'function' ? event.getCoalescedEvents() : [];
  const eventsToProcess = coalesced.length > 0 ? coalesced : [event];
  let appended = false;

  for (const item of eventsToProcess) {
    const pt = toNormalizedPoint(item);
    if (pt && controller.appendPoint(pt)) {
      appended = true;
    }
  }

  if (appended) {
    scheduleRedraw();
  }
}

function finishActiveStroke(event?: PointerEvent): void {
  if (activePointerId === null) return;
  if (event && event.pointerId !== activePointerId) return;

  const pid = activePointerId;
  activePointerId = null;
  try {
    if (canvasRef.value?.hasPointerCapture(pid)) {
      canvasRef.value.releasePointerCapture(pid);
    }
  } catch {
    // 忽略释放失败
  }

  controller.endStroke();
  syncStrokeMeta();
  redrawCanvas();
}

function selectColor(colorId: ScratchpadColorId): void {
  activeColor.value = colorId;
  activeTool.value = 'pen';
}

function selectEraser(): void {
  activeTool.value = activeTool.value === 'eraser' ? 'pen' : 'eraser';
}

function handleUndo(): void {
  if (!canUndo.value) return;
  controller.undo();
  syncStrokeMeta();
  redrawCanvas();
}

function handleClear(): void {
  controller.clear();
  contextChangedNotice.value = false;
  syncStrokeMeta();
  redrawCanvas();
}

function openPad(): void {
  isEyeCare.value = readEyeCareState();
  isOpen.value = true;
  lockBodyScroll();
  void nextTick(() => {
    attachResizeObserver();
    redrawCanvas();
  });
}

function closePad(): void {
  finishActiveStroke();
  detachResizeObserver();
  isOpen.value = false;
  unlockBodyScroll();
}

function handleWindowResize(): void {
  if (isOpen.value) {
    scheduleRedraw();
  }
}

function handleKeydown(event: KeyboardEvent): void {
  if (!isOpen.value || !isTopOverlay(overlayId)) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    closePad();
    return;
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
    event.preventDefault();
    handleUndo();
  }
}

function attachResizeObserver(): void {
  detachResizeObserver();
  if (typeof ResizeObserver === 'undefined' || !stageRef.value) return;
  resizeObserver = new ResizeObserver(() => {
    scheduleRedraw();
  });
  resizeObserver.observe(stageRef.value);
}

function detachResizeObserver(): void {
  if (resizeObserver) {
    resizeObserver.disconnect();
    resizeObserver = null;
  }
}

function previewDotSize(widthId: ScratchpadWidthId): string {
  const px = Math.round(resolveScratchpadLineWidth('pen', widthId) * 2.2);
  return `${Math.max(5, Math.min(14, px))}px`;
}

watch(
  () => props.contextKey,
  (nextKey, prevKey) => {
    if (prevKey && nextKey && prevKey !== nextKey && controller.getStrokeCount() > 0) {
      contextChangedNotice.value = true;
    }
  }
);

watch(isEyeCare, () => {
  if (isOpen.value) {
    redrawCanvas();
  }
});

onMounted(() => {
  isEyeCare.value = readEyeCareState();
  if (typeof window !== 'undefined') {
    window.addEventListener('resize', handleWindowResize);
    window.addEventListener('keydown', handleKeydown);
  }
  if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined') {
    eyeCareObserver = new MutationObserver(() => {
      const next = readEyeCareState();
      if (next !== isEyeCare.value) {
        isEyeCare.value = next;
      }
    });
    eyeCareObserver.observe(document.body, {
      attributes: true,
      attributeFilter: ['class']
    });
    eyeCareObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class']
    });
  }
});

onBeforeUnmount(() => {
  finishActiveStroke();
  detachResizeObserver();
  if (eyeCareObserver) {
    eyeCareObserver.disconnect();
    eyeCareObserver = null;
  }
  if (rafId !== null && typeof window !== 'undefined') {
    window.cancelAnimationFrame(rafId);
    rafId = null;
  }
  if (typeof window !== 'undefined') {
    window.removeEventListener('resize', handleWindowResize);
    window.removeEventListener('keydown', handleKeydown);
  }
  unlockBodyScroll();
});
</script>

<template>
  <button
    v-if="!isOpen"
    type="button"
    class="v18-sp-fab"
    :style="fabStyle"
    aria-label="打开全屏手写草稿纸"
    @click="openPad"
  >
    <span aria-hidden="true">✍️</span>
    <span>草稿纸</span>
    <span v-if="strokeCount > 0" class="v18-sp-fab-badge" aria-label="已有笔迹">
      {{ strokeCount }}
    </span>
  </button>

  <div
    v-else
    class="v18-sp-overlay"
    :class="`is-paper-${paperMode}`"
    :style="{ zIndex: overlayZIndex }"
    role="region"
    aria-label="全屏手写草稿纸"
  >
    <div class="v18-sp-toolbar-wrap">
      <div class="v18-sp-toolbar" role="toolbar" aria-label="草稿纸工具栏">
        <!-- 纸面切换 -->
        <div class="v18-sp-group" role="group" aria-label="纸面背景">
          <button
            v-for="mode in PAPER_OPTIONS"
            :key="mode.id"
            type="button"
            class="v18-sp-btn"
            :class="{ 'is-active': paperMode === mode.id }"
            :aria-label="mode.ariaLabel"
            :aria-pressed="paperMode === mode.id"
            @click="paperMode = mode.id"
          >
            {{ mode.label }}
          </button>
        </div>

        <span class="v18-sp-divider" aria-hidden="true" />

        <!-- 4 色画笔 + 橡皮擦 -->
        <div class="v18-sp-group" role="group" aria-label="画笔颜色与橡皮擦">
          <button
            v-for="color in COLOR_OPTIONS"
            :key="color.id"
            type="button"
            class="v18-sp-swatch"
            :class="{ 'is-active': activeTool === 'pen' && activeColor === color.id }"
            :aria-label="color.label"
            :aria-pressed="activeTool === 'pen' && activeColor === color.id"
            @click="selectColor(color.id)"
          >
            <span
              class="v18-sp-swatch-dot"
              :style="{ backgroundColor: resolveScratchpadInkColor(color.id, isEyeCare) }"
            />
          </button>

          <button
            type="button"
            class="v18-sp-btn"
            :class="{ 'is-active': activeTool === 'eraser' }"
            aria-label="橡皮擦"
            :aria-pressed="activeTool === 'eraser'"
            @click="selectEraser"
          >
            🧹 橡皮
          </button>
        </div>

        <span class="v18-sp-divider" aria-hidden="true" />

        <!-- 3 档笔粗 -->
        <div class="v18-sp-group" role="group" aria-label="笔迹粗细">
          <button
            v-for="w in WIDTH_OPTIONS"
            :key="w.id"
            type="button"
            class="v18-sp-btn"
            :class="{ 'is-active': activeWidth === w.id }"
            :aria-label="`笔粗：${w.label}`"
            :aria-pressed="activeWidth === w.id"
            @click="activeWidth = w.id"
          >
            <span
              class="v18-sp-width-dot"
              :style="{ width: previewDotSize(w.id), height: previewDotSize(w.id) }"
              aria-hidden="true"
            />
            <span>{{ w.label }}</span>
          </button>
        </div>

        <span class="v18-sp-divider" aria-hidden="true" />

        <!-- 撤销 / 清空 / 收起 -->
        <div class="v18-sp-group" role="group" aria-label="画布操作">
          <button
            type="button"
            class="v18-sp-btn"
            :disabled="!canUndo"
            aria-label="撤销上一笔"
            @click="handleUndo"
          >
            ↩️ 撤销
          </button>
          <button
            type="button"
            class="v18-sp-btn"
            :disabled="!canUndo"
            aria-label="一键清空草稿纸"
            @click="handleClear"
          >
            🗑️ 清空
          </button>
          <button
            type="button"
            class="v18-sp-btn is-close"
            aria-label="收起草稿纸并保留笔迹"
            @click="closePad"
          >
            收起 ✕
          </button>
        </div>
      </div>

      <!-- 切题自动提示条（温和可控，零弹窗） -->
      <div
        v-if="contextChangedNotice && canUndo"
        class="v18-sp-context-banner"
        role="status"
      >
        <span>✨ 已切换到新题目，要清空上一题草稿吗？</span>
        <button type="button" class="v18-sp-context-btn" @click="handleClear">
          清空重画
        </button>
        <button
          type="button"
          class="v18-sp-context-btn"
          @click="contextChangedNotice = false"
        >
          继续保留
        </button>
      </div>
    </div>

    <div ref="stageRef" class="v18-sp-stage">
      <canvas
        ref="canvasRef"
        class="v18-sp-canvas"
        :class="{ 'is-eraser': activeTool === 'eraser' }"
        aria-label="手写演算画布"
        @pointerdown="handlePointerDown"
        @pointermove="handlePointerMove"
        @pointerup="finishActiveStroke"
        @pointercancel="finishActiveStroke"
        @lostpointercapture="finishActiveStroke"
      />
      <div class="v18-sp-hint-pill" aria-hidden="true">
        {{
          paperMode === 'transparent'
            ? '透明圈画模式：直接对着下方题目圈重点 · Esc 可收起'
            : `已画 ${strokeCount} 笔 · 收起会保留当前笔迹 · Esc 可收起`
        }}
      </div>
    </div>
  </div>
</template>
