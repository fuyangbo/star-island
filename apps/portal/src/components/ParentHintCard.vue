<script setup lang="ts">
import type { ParentGuide } from '../types/game';

defineProps<{
  guide: ParentGuide;
  solved?: boolean;
}>();
</script>

<template>
  <details class="parent-hint-details">
    <summary>
      <span>💡 家长灵感卡（点此展开启发提问 · 不直接给答案）</span>
      <span style="font-size: 0.84rem; color: var(--amber-deep);">{{ guide.concept }}</span>
    </summary>
    <div class="parent-hint-body">
      <div>
        <strong>可以这样笑着问她：</strong>
        <ul>
          <li v-for="(prompt, idx) in guide.prompts" :key="idx">{{ prompt }}</li>
        </ul>
      </div>
      <div
        class="parent-hint-praise"
        role="status"
        aria-live="polite"
        style="padding: 10px 14px; border-radius: 12px; background: #ecfdf5; color: #065f46; font-weight: 700;"
      >
        🌟 {{ solved ? '现在可以这样夸她：' : '通关后可以这样夸她：' }}{{ guide.encouragement }}
      </div>
    </div>
  </details>
</template>
