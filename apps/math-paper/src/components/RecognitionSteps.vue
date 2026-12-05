<script setup lang="ts">
defineProps<{ step: number }>();
const steps = ['选照片', '确认识别', '等待结果', '家长核对'];
</script>
<template>
  <ol class="recognition-steps" aria-label="识别步骤">
    <li
      v-for="(label, index) in steps"
      :key="label"
      :aria-current="step === index + 1 ? 'step' : undefined"
      :class="{ done: step > index + 1 }"
    >
      <span aria-hidden="true">{{ index + 1 }}</span
      >{{ label }}
    </li>
  </ol>
</template>
