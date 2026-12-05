<script setup lang="ts">
import { ref, computed } from 'vue';
import type { QuestionView, Bbox } from '@math/shared';
const props = defineProps<{
  imageUrl: string;
  questions: QuestionView[];
  drawing?: boolean;
  selected?: string;
  masks?: Bbox[];
}>();
const emit = defineEmits<{
  box: [box: Bbox];
  select: [id: string];
}>();
const surface = ref<HTMLElement>();
const start = ref<{ x: number; y: number } | null>(null);
const end = ref<{ x: number; y: number } | null>(null);
const zoom = ref(1);
const box = computed(() =>
  start.value && end.value
    ? {
        x1: Math.min(start.value.x, end.value.x),
        y1: Math.min(start.value.y, end.value.y),
        x2: Math.max(start.value.x, end.value.x),
        y2: Math.max(start.value.y, end.value.y),
      }
    : null,
);
function position(e: PointerEvent) {
  const r = surface.value!.getBoundingClientRect();
  return {
    x: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)),
    y: Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)),
  };
}
function down(e: PointerEvent) {
  if (!props.drawing) return;
  surface.value?.setPointerCapture(e.pointerId);
  start.value = position(e);
  end.value = start.value;
}
function move(e: PointerEvent) {
  if (start.value) end.value = position(e);
}
function finish() {
  if (
    box.value &&
    box.value.x2 - box.value.x1 > 0.02 &&
    box.value.y2 - box.value.y1 > 0.02
  )
    emit('box', box.value);
  start.value = null;
  end.value = null;
}
function style(b: Bbox) {
  return {
    left: b.x1 * 100 + '%',
    top: b.y1 * 100 + '%',
    width: (b.x2 - b.x1) * 100 + '%',
    height: (b.y2 - b.y1) * 100 + '%',
  };
}
</script>
<template>
  <div class="image-toolbar">
    <button type="button" @click="zoom = Math.max(1, zoom - 0.5)">缩小</button
    ><span>{{ Math.round(zoom * 100) }}%</span
    ><button type="button" @click="zoom = Math.min(3, zoom + 0.5)">放大</button>
  </div>
  <div class="image-scroll">
    <div
      ref="surface"
      class="paper-canvas"
      :class="{ drawing }"
      :style="{ width: zoom * 100 + '%' }"
      data-testid="paper-canvas"
      @pointerdown="down"
      @pointermove="move"
      @pointerup="finish"
      @pointercancel="
        start = null;
        end = null;
      "
    >
      <img
        :src="imageUrl"
        alt="私有试卷页，可放大查看"
        draggable="false"
      /><button
        v-for="q in questions"
        :key="q.id"
        type="button"
        :aria-label="`查看第${q.questionNo}题`"
        class="question-box"
        :class="[q.reviewDecision, { selected: q.id === selected }]"
        :style="style(q.boundingBox)"
        @click.stop="emit('select', q.id)"
      >
        <span>{{ q.questionNo }}</span>
      </button>
      <div
        v-for="(mask, index) in masks ?? []"
        :key="index"
        class="privacy-mask"
        :style="style(mask)"
      >
        隐私遮挡
      </div>
      <div v-if="box" class="selection-box" :style="style(box)" />
    </div>
  </div>
  <p v-if="drawing" class="small muted">
    在图片上按住拖动框选题目；退出框选模式后可滚动、放大和选择已有题目。
  </p>
</template>
