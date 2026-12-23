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
  type ScratchpadWidthId,
} from '../../../../packages/shared/src/scratchpadEngine';
import {
  OVERLAY_BASE_Z_INDEX,
  isTopOverlay,
  popOverlay,
  pushOverlay,
} from '../../../../packages/shared/src/overlayStack';

const props = withDefaults(
  defineProps<{
    contextKey?: string;
    bottomOffset?: number;
    defaultPaperMode?: ScratchpadPaperMode;
  }>(),
  {
    contextKey: '',
    bottomOffset: 84,
    defaultPaperMode: 'grid',
  },
);

const PAPER_OPTIONS: ReadonlyArray<{
  id: ScratchpadPaperMode;
  label: string;
  ariaLabel: string;
}> = [
  { id: 'grid', label: '# 方格', ariaLabel: '方格演算纸' },
  { id: 'transparent', label: '🪟 透明圈画', ariaLabel: '透明圈画题干模式' },
  { id: 'plain', label: '📄 纯白', ariaLabel: '纯白演算纸' },
];

const COLOR_OPTIONS: ReadonlyArray<{ id: ScratchpadColorId; label: string }> = [
  { id: 'ink', label: '深蓝黑画笔' },
  { id: 'red', label: '红批注画笔' },
  { id: 'teal', label: '翠绿画笔' },
  { id: 'amber', label: '琥珀画笔' },
];

const WIDTH_OPTIONS: ReadonlyArray<{ id: ScratchpadWidthId; label: string }> = [
  { id: 'thin', label: '细' },
  { id: 'medium', label: '中' },
  { id: 'bold', label: '粗' },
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

const overlayId = `math-paper-scratchpad-${Math.random().toString(36).slice(2, 10)}`;
const overlayZIndex = ref(OVERLAY_BASE_Z_INDEX);

let activePointerId: number | null = null;
let rafId: number | null = null;
let resizeObserver: ResizeObserver | null = null;
let eyeCareObserver: MutationObserver | null = null;

const canUndo = computed(() => strokeCount.value > 0);
const fabStyle = computed(() => ({
  '--mp-sp-bottom': `${Math.max(16, Math.round(props.bottomOffset))}px`,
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
    eyeCare: isEyeCare.value,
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
    pressure: typeof event.pressure === 'number' ? event.pressure : undefined,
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
    // 忽略部分环境不支持 pointer capture
  }

  controller.beginStroke(point, {
    tool: activeTool.value,
    colorId: activeColor.value,
    widthId: activeWidth.value,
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
  },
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
      attributeFilter: ['class'],
    });
    eyeCareObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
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
    class="mp-sp-fab"
    :style="fabStyle"
    aria-label="打开全屏手写草稿纸"
    @click="openPad"
  >
    <span aria-hidden="true">✍️</span>
    <span>草稿纸</span>
    <span v-if="strokeCount > 0" class="mp-sp-fab-badge" aria-label="已有笔迹">
      {{ strokeCount }}
    </span>
  </button>

  <div
    v-else
    class="mp-sp-overlay"
    :class="`is-paper-${paperMode}`"
    :style="{ zIndex: overlayZIndex }"
    role="region"
    aria-label="全屏手写草稿纸"
  >
    <div class="mp-sp-toolbar-wrap">
      <div class="mp-sp-toolbar" role="toolbar" aria-label="草稿纸工具栏">
        <div class="mp-sp-group" role="group" aria-label="纸面背景">
          <button
            v-for="mode in PAPER_OPTIONS"
            :key="mode.id"
            type="button"
            class="mp-sp-btn"
            :class="{ 'is-active': paperMode === mode.id }"
            :aria-label="mode.ariaLabel"
            :aria-pressed="paperMode === mode.id"
            @click="paperMode = mode.id"
          >
            {{ mode.label }}
          </button>
        </div>

        <span class="mp-sp-divider" aria-hidden="true" />

        <div class="mp-sp-group" role="group" aria-label="画笔颜色与橡皮擦">
          <button
            v-for="color in COLOR_OPTIONS"
            :key="color.id"
            type="button"
            class="mp-sp-swatch"
            :class="{ 'is-active': activeTool === 'pen' && activeColor === color.id }"
            :aria-label="color.label"
            :aria-pressed="activeTool === 'pen' && activeColor === color.id"
            @click="selectColor(color.id)"
          >
            <span
              class="mp-sp-swatch-dot"
              :style="{ backgroundColor: resolveScratchpadInkColor(color.id, isEyeCare) }"
            />
          </button>

          <button
            type="button"
            class="mp-sp-btn"
            :class="{ 'is-active': activeTool === 'eraser' }"
            aria-label="橡皮擦"
            :aria-pressed="activeTool === 'eraser'"
            @click="selectEraser"
          >
            🧹 橡皮
          </button>
        </div>

        <span class="mp-sp-divider" aria-hidden="true" />

        <div class="mp-sp-group" role="group" aria-label="笔迹粗细">
          <button
            v-for="w in WIDTH_OPTIONS"
            :key="w.id"
            type="button"
            class="mp-sp-btn"
            :class="{ 'is-active': activeWidth === w.id }"
            :aria-label="`笔粗：${w.label}`"
            :aria-pressed="activeWidth === w.id"
            @click="activeWidth = w.id"
          >
            <span
              class="mp-sp-width-dot"
              :style="{ width: previewDotSize(w.id), height: previewDotSize(w.id) }"
              aria-hidden="true"
            />
            <span>{{ w.label }}</span>
          </button>
        </div>

        <span class="mp-sp-divider" aria-hidden="true" />

        <div class="mp-sp-group" role="group" aria-label="画布操作">
          <button
            type="button"
            class="mp-sp-btn"
            :disabled="!canUndo"
            aria-label="撤销上一笔"
            @click="handleUndo"
          >
            ↩️ 撤销
          </button>
          <button
            type="button"
            class="mp-sp-btn"
            :disabled="!canUndo"
            aria-label="一键清空草稿纸"
            @click="handleClear"
          >
            🗑️ 清空
          </button>
          <button
            type="button"
            class="mp-sp-btn is-close"
            aria-label="收起草稿纸并保留笔迹"
            @click="closePad"
          >
            收起 ✕
          </button>
        </div>
      </div>

      <div
        v-if="contextChangedNotice && canUndo"
        class="mp-sp-context-banner"
        role="status"
      >
        <span>✨ 已切换到新错题，要清空上一题草稿吗？</span>
        <button type="button" class="mp-sp-context-btn" @click="handleClear">
          清空重画
        </button>
        <button
          type="button"
          class="mp-sp-context-btn"
          @click="contextChangedNotice = false"
        >
          继续保留
        </button>
      </div>
    </div>

    <div ref="stageRef" class="mp-sp-stage">
      <canvas
        ref="canvasRef"
        class="mp-sp-canvas"
        :class="{ 'is-eraser': activeTool === 'eraser' }"
        aria-label="手写演算画布"
        @pointerdown="handlePointerDown"
        @pointermove="handlePointerMove"
        @pointerup="finishActiveStroke"
        @pointercancel="finishActiveStroke"
        @lostpointercapture="finishActiveStroke"
      />
      <div class="mp-sp-hint-pill" aria-hidden="true">
        {{
          paperMode === 'transparent'
            ? '透明圈画模式：直接对着下方错题圈条件、画线段图 · Esc 可收起'
            : `已画 ${strokeCount} 笔 · 收起会保留当前笔迹 · Esc 可收起`
        }}
      </div>
    </div>
  </div>
</template>

<style scoped>
.mp-sp-fab {
  position: fixed;
  right: 16px;
  bottom: var(--mp-sp-bottom, 84px);
  z-index: 58;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 46px;
  padding: 10px 16px;
  border-radius: 999px;
  border: 2px solid rgba(255, 255, 255, 0.72);
  background: linear-gradient(135deg, #0d9488 0%, #0284c7 100%);
  color: #ffffff;
  font-size: 15px;
  font-weight: 800;
  box-shadow: 0 10px 24px rgba(13, 148, 136, 0.32);
  cursor: pointer;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
}

.mp-sp-fab-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 22px;
  height: 22px;
  padding: 0 6px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.28);
  color: #ffffff;
  font-size: 12px;
  font-weight: 900;
}

.mp-sp-overlay {
  position: fixed;
  inset: 0;
  z-index: 65;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  overflow: hidden;
  user-select: none;
  -webkit-user-select: none;
}

.mp-sp-overlay.is-paper-grid {
  background-color: #fcfeff;
  background-image:
    linear-gradient(to right, rgba(14, 165, 233, 0.16) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(14, 165, 233, 0.16) 1px, transparent 1px);
  background-size: 24px 24px;
}

.mp-sp-overlay.is-paper-plain {
  background-color: #ffffff;
}

.mp-sp-overlay.is-paper-transparent {
  background: rgba(255, 255, 255, 0.12);
}

.mp-sp-toolbar-wrap {
  position: relative;
  z-index: 2;
  padding: 10px 12px 6px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  pointer-events: none;
}

.mp-sp-toolbar {
  pointer-events: auto;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 8px;
  max-width: min(1060px, 100%);
  padding: 8px 12px;
  border-radius: 20px;
  background: rgba(255, 255, 255, 0.95);
  border: 1.5px solid rgba(13, 148, 136, 0.28);
  box-shadow: 0 12px 30px rgba(15, 23, 42, 0.14);
  backdrop-filter: blur(10px);
}

.mp-sp-group {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.mp-sp-divider {
  width: 1px;
  height: 26px;
  background: rgba(148, 163, 184, 0.42);
  flex-shrink: 0;
}

.mp-sp-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-height: 44px;
  padding: 6px 12px;
  border-radius: 999px;
  border: 1.5px solid rgba(148, 163, 184, 0.42);
  background: #f8fafc;
  color: #1e293b;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
}

.mp-sp-btn:disabled {
  opacity: 0.42;
  cursor: not-allowed;
}

.mp-sp-btn.is-active {
  background: #ccfbf1;
  border-color: #0d9488;
  color: #0f766e;
}

.mp-sp-btn.is-close {
  background: linear-gradient(135deg, #0d9488 0%, #0284c7 100%);
  border-color: transparent;
  color: #ffffff;
}

.mp-sp-swatch {
  width: 44px;
  height: 44px;
  padding: 0;
  border-radius: 999px;
  border: 2px solid rgba(148, 163, 184, 0.42);
  background: #f8fafc;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.mp-sp-swatch.is-active {
  border-color: #0d9488;
  background: #ccfbf1;
}

.mp-sp-swatch-dot {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  display: block;
}

.mp-sp-width-dot {
  border-radius: 50%;
  background: currentColor;
  display: inline-block;
  flex-shrink: 0;
}

.mp-sp-context-banner {
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 6px 12px;
  border-radius: 999px;
  background: #fef3c7;
  border: 1.5px solid #f59e0b;
  color: #92400e;
  font-size: 13px;
  font-weight: 800;
}

.mp-sp-context-btn {
  min-height: 36px;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid #f59e0b;
  background: rgba(255, 255, 255, 0.9);
  color: #92400e;
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
}

.mp-sp-stage {
  position: relative;
  flex: 1 1 auto;
  min-height: 0;
  width: 100%;
  overflow: hidden;
}

.mp-sp-canvas {
  display: block;
  width: 100%;
  height: 100%;
  touch-action: none;
  cursor: crosshair;
}

.mp-sp-canvas.is-eraser {
  cursor: cell;
}

.mp-sp-hint-pill {
  position: absolute;
  left: 14px;
  bottom: 14px;
  z-index: 2;
  pointer-events: none;
  padding: 6px 12px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.92);
  border: 1px solid rgba(13, 148, 136, 0.24);
  color: #1e293b;
  font-size: 12px;
  font-weight: 700;
}

:global(body.eye-care) .mp-sp-fab {
  background: linear-gradient(135deg, #2f6b41 0%, #3d6b85 100%);
  color: #fbf6e8;
}

:global(body.eye-care) .mp-sp-overlay.is-paper-grid {
  background-color: #f8f2e2;
  background-image:
    linear-gradient(to right, rgba(122, 92, 50, 0.16) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(122, 92, 50, 0.16) 1px, transparent 1px);
}

:global(body.eye-care) .mp-sp-overlay.is-paper-plain {
  background-color: #fbf6e8;
}

:global(body.eye-care) .mp-sp-overlay.is-paper-transparent {
  background: rgba(248, 242, 226, 0.16);
}

:global(body.eye-care) .mp-sp-toolbar {
  background: rgba(252, 247, 235, 0.96);
  border-color: rgba(122, 92, 50, 0.32);
}

:global(body.eye-care) .mp-sp-btn,
:global(body.eye-care) .mp-sp-swatch {
  background: #f6efe0;
  border-color: rgba(122, 92, 50, 0.3);
  color: #382a16;
}

:global(body.eye-care) .mp-sp-btn.is-active,
:global(body.eye-care) .mp-sp-swatch.is-active {
  background: #d8e8cf;
  border-color: #2f6b41;
  color: #1e4b2b;
}

:global(body.eye-care) .mp-sp-btn.is-close {
  background: linear-gradient(135deg, #2f6b41 0%, #3d6b85 100%);
  border-color: transparent;
  color: #fbf6e8;
}

:global(body.eye-care) .mp-sp-hint-pill {
  background: rgba(252, 247, 235, 0.94);
  border-color: rgba(122, 92, 50, 0.28);
  color: #382a16;
}

@media print {
  .mp-sp-fab,
  .mp-sp-overlay {
    display: none !important;
  }
}

@media (max-width: 768px) {
  .mp-sp-divider {
    display: none;
  }
}
</style>
