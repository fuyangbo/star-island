<script setup lang="ts">
defineProps<{step:number}>();
const steps=['听课本','读原页','做测验','复习错题'];
</script>
<template>
<section class="daily-journey" aria-label="今日连续学习"><p>今日学习路线 · 第 {{ step+1 }} / 4 步</p><ol><li v-for="(label,index) in steps" :key="label" :class="{current:step===index,past:step>index}" :aria-current="step===index?'step':undefined"><span aria-hidden="true">{{ step>index?'✓':index+1 }}</span>{{ label }}</li></ol></section>
</template>
