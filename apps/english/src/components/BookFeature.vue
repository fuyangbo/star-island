<script setup lang="ts">
import { computed } from 'vue';
import { BookOpen, Check, ChevronRight, Star } from 'lucide-vue-next';
import type { Book, TaskKind } from '../domain';
import { assetUrl } from '../paths';
const gardenCoverSrc = assetUrl('/images/garden-cover.jpg');
const props = defineProps<{
  book: Book;
  stars?: number;
  starLabel?: string;
  showReward?: boolean;
  showQuickActions?: boolean;
  completedKinds?: TaskKind[];
}>();
defineEmits<{
  listen: [];
  read: [];
  speak: [];
  words: [];
  games: [];
  rewards: [];
}>();
const toneClass = computed(() =>
  props.book.coverTone ? `tone-${props.book.coverTone}` : '',
);
const doneSet = computed(() => new Set<TaskKind>(props.completedKinds ?? []));
const heardOrRead = computed(
  () => doneSet.value.has('listen') || doneSet.value.has('read'),
);
const doneCount = computed(
  () =>
    (heardOrRead.value ? 1 : 0) +
    (doneSet.value.has('speak') ? 1 : 0) +
    (doneSet.value.has('words') ? 1 : 0),
);
const statusText = computed(() =>
  doneCount.value >= 3
    ? '✓ 已学完 3/3'
    : doneCount.value > 0
      ? `✓ 已读 · ${doneCount.value}/3`
      : '待开启',
);
</script>
<template>
  <section class="panel reading-panel" :class="{ 'reading-shelf-card': showQuickActions }">
    <div v-if="showQuickActions" class="book-card-header">
      <span v-if="book.levelLabel" class="book-level-badge" :class="toneClass">{{ book.levelLabel }}</span>
      <span
        class="book-status-badge"
        :class="{ started: doneCount > 0 && doneCount < 3, completed: doneCount >= 3 }"
      >
        {{ statusText }}
      </span>
    </div>
    <h2 v-else><span class="heading-symbol" aria-hidden="true"><BookOpen :size="25" /></span>今日阅读</h2>
    <div class="book-feature">
      <div
        class="book-cover"
        :class="[book.id === 'garden' ? 'illustrated' : '', toneClass]"
        aria-hidden="true"
      >
        <img v-if="book.id === 'garden'" :src="gardenCoverSrc" alt="">
        <template v-else>
          <span class="book-cover-title">{{ book.title }}</span>
          <BookOpen :size="62" :stroke-width="1.5" />
          <span class="book-cover-footer">{{ book.level ? `LEVEL ${book.level} · STAR ISLAND` : 'GROWTH ISLAND STORIES' }}</span>
        </template>
      </div>
      <div class="book-information">
        <span v-if="!showQuickActions && book.levelLabel" class="book-level-badge inline-badge" :class="toneClass">{{ book.levelLabel }}</span>
        <h3>{{ book.title }}</h3>
        <p class="muted">{{ book.subtitle }}</p>
        <p class="book-description">{{ book.description }}</p>
        <button v-if="showQuickActions" type="button" class="button" @click="$emit('listen')">
          <span aria-hidden="true">🎧</span>
          <span>听读绘本</span>
          <Check v-if="heardOrRead" :size="16" aria-hidden="true" />
        </button>
        <button v-else type="button" class="button" @click="$emit('read')">
          <span>开始阅读</span><ChevronRight :size="18" aria-hidden="true" />
        </button>
      </div>
    </div>
    <div
      v-if="showQuickActions"
      class="book-quick-actions"
      role="group"
      :aria-label="book.title + ' 快捷练习'"
    >
      <button
        type="button"
        class="book-quick-btn"
        :class="{ done: doneSet.has('speak') }"
        @click="$emit('speak')"
      >
        <span aria-hidden="true">🗣️</span>
        <span>口语复述</span>
        <Check v-if="doneSet.has('speak')" :size="14" class="book-quick-check" aria-hidden="true" />
      </button>
      <button
        type="button"
        class="book-quick-btn"
        :class="{ done: doneSet.has('words') }"
        @click="$emit('words')"
      >
        <span aria-hidden="true">✍️</span>
        <span>记表达</span>
        <Check v-if="doneSet.has('words')" :size="14" class="book-quick-check" aria-hidden="true" />
      </button>
      <button type="button" class="book-quick-btn" @click="$emit('games')">
        <span aria-hidden="true">🎮</span>
        <span>玩本绘本游戏</span>
      </button>
    </div>
    <div v-if="showReward" class="reward-band">
      <Star :size="38" class="gold-star" aria-hidden="true" />
      <div>
        <strong>{{ stars }} {{ starLabel || '颗星星' }}</strong>
        <p>完成任务，记录每一次进步。</p>
      </div>
      <button type="button" class="text-button" @click="$emit('rewards')">查看奖励<ChevronRight :size="16" aria-hidden="true" /></button>
    </div>
  </section>
</template>
