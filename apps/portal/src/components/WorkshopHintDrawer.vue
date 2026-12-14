<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { playTapSound } from '../utils/soundEngine';

const props = defineProps<{
  levelId: string;
  hints: string[];
  solved?: boolean;
}>();

const emit = defineEmits<{
  revealed: [count: number];
}>();

const revealedCount = ref(0);

watch(
  () => props.levelId,
  () => {
    revealedCount.value = 0;
  },
  { immediate: true }
);

const cleanHints = computed(() =>
  props.hints.map((h) => h.trim()).filter((h) => h.length > 0).slice(0, 2)
);

const canRevealMore = computed(
  () => !props.solved && revealedCount.value < cleanHints.value.length
);

const buttonLabel = computed(() => {
  const total = cleanHints.value.length;
  if (revealedCount.value === 0) {
    return `💡 思路提示（1/${total}）`;
  }
  return `🔑 关键方法（${revealedCount.value + 1}/${total}）`;
});

function revealNext() {
  if (!canRevealMore.value) return;
  playTapSound();
  revealedCount.value += 1;
  emit('revealed', revealedCount.value);
}
</script>

<template>
  <div v-if="cleanHints.length > 0" class="ws-hint-drawer">
    <div v-if="canRevealMore" class="ws-hint-trigger-row">
      <button type="button" class="btn btn-soft ws-hint-btn" @click="revealNext">
        {{ buttonLabel }}
      </button>
      <span class="ws-hint-caption">
        {{ revealedCount === 0 ? '先自己想一想，卡住再点开提示哦' : '还想再多看一步关键方法吗？' }}
      </span>
    </div>

    <div v-if="revealedCount > 0" class="cur-hints-box ws-hints-box" aria-live="polite">
      <div
        v-for="(hint, idx) in cleanHints.slice(0, revealedCount)"
        :key="idx"
        class="cur-hint-item"
      >
        <span class="cur-hint-tag">{{ idx === 0 ? '思路方向' : '关键方法' }}</span>
        <span>{{ hint }}</span>
      </div>
    </div>
  </div>
</template>
