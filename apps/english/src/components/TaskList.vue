<script setup lang="ts">
import { Headphones, BookOpen, Mic, Star, Check, ChevronRight } from 'lucide-vue-next';
import type { Task, TaskKind } from '../domain';
defineProps<{ tasks: Task[]; completed: TaskKind[] }>();
defineEmits<{ start: [kind: TaskKind] }>();
const hints = { listen: '听见故事里的小世界', read: '发现书里的新朋友', speak: '勇敢说说你的发现', words: '收集今天的新表达' };
const icons = { listen: Headphones, read: BookOpen, speak: Mic, words: Star };
</script>
<template>
  <section class="panel task-panel">
    <div class="section-heading"><h2><span class="heading-symbol" aria-hidden="true"><Star :size="24" /></span>今日任务</h2><span class="muted">{{ completed.length }}/4</span></div>
    <progress :value="completed.length" max="4" aria-label="今日任务进度" />
    <ul class="task-list">
      <li v-for="task in tasks" :key="task.id" class="task-row" :class="task.id">
        <span class="task-icon" :class="task.id" aria-hidden="true"><component :is="icons[task.id]" :size="28" :stroke-width="1.8" /></span>
        <div class="task-label"><h3>{{ task.title }}</h3><p>{{ task.minutes }} 分钟<span class="task-hint"> · {{ hints[task.id] }}</span></p></div>
        <button type="button" class="button task-button" :class="{ done: completed.includes(task.id) }" @click="$emit('start', task.id)">
          <Check v-if="completed.includes(task.id)" :size="16" aria-hidden="true" /><span>{{ completed.includes(task.id) ? '已完成' : '开始任务' }}</span><ChevronRight v-if="!completed.includes(task.id)" :size="16" aria-hidden="true" />
        </button>
      </li>
    </ul>
    <p v-if="completed.length === 4" class="success-message" role="status">太棒了，今天的四个小任务都完成了！</p>
  </section>
</template>
