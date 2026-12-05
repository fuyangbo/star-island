<script setup lang="ts">
import { BookOpen, ChevronRight, Star } from 'lucide-vue-next';
import type { Book } from '../domain';
import { assetUrl } from '../paths';
const gardenCoverSrc = assetUrl('/images/garden-cover.jpg');
defineProps<{ book: Book; stars?: number; showReward?: boolean }>();
defineEmits<{ read: []; rewards: [] }>();
</script>
<template>
  <section class="panel reading-panel">
    <h2><span class="heading-symbol" aria-hidden="true"><BookOpen :size="25" /></span>今日阅读</h2>
    <div class="book-feature">
      <div class="book-cover" :class="{ illustrated: book.id === 'garden' }" aria-hidden="true"><img v-if="book.id === 'garden'" :src="gardenCoverSrc" alt=""><template v-else><span>{{ book.title }}</span><BookOpen :size="78" :stroke-width="1.5" /><span class="book-cover-footer">GROWTH ISLAND STORIES</span></template></div>
      <div class="book-information"><h3>{{ book.title }}</h3><p class="muted">{{ book.subtitle }}</p><p class="book-description">{{ book.description }}</p><button class="button" @click="$emit('read')">开始阅读<ChevronRight :size="18" /></button></div>
    </div>
    <div v-if="showReward" class="reward-band"><Star :size="38" class="gold-star" /><div><strong>{{ stars }} 颗星星</strong><p>完成任务，记录每一次进步。</p></div><button class="text-button" @click="$emit('rewards')">查看奖励<ChevronRight :size="16" /></button></div>
  </section>
</template>
