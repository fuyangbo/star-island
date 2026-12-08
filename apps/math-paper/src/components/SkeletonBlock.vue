<script setup lang="ts">
withDefaults(
  defineProps<{
    variant?: 'cards' | 'list' | 'detail' | 'form' | 'line';
    count?: number;
    label?: string;
  }>(),
  {
    variant: 'cards',
    count: 2,
    label: '正在加载内容…',
  },
);
</script>

<template>
  <div class="skeleton-stack" role="status" aria-busy="true">
    <span class="sr-only">{{ label }}</span>

    <template v-if="variant === 'line'">
      <div class="star-skeleton skeleton-line is-medium" />
    </template>

    <template v-else-if="variant === 'list'">
      <div v-for="n in count" :key="n" class="skeleton-card">
        <div class="star-skeleton skeleton-title" />
        <div class="star-skeleton skeleton-line" />
        <div class="star-skeleton skeleton-line is-short" />
      </div>
    </template>

    <template v-else-if="variant === 'form'">
      <div class="skeleton-card">
        <div class="star-skeleton skeleton-title" />
        <div class="star-skeleton skeleton-line" />
        <div class="star-skeleton skeleton-input" />
        <div class="star-skeleton skeleton-line is-short" />
        <div class="star-skeleton skeleton-input" />
      </div>
    </template>

    <template v-else-if="variant === 'detail'">
      <div class="skeleton-detail-grid">
        <div class="skeleton-card">
          <div class="star-skeleton skeleton-title" />
          <div class="star-skeleton skeleton-block" />
          <div class="star-skeleton skeleton-line is-medium" />
        </div>
        <div class="skeleton-card">
          <div class="star-skeleton skeleton-title" />
          <div class="star-skeleton skeleton-line" />
          <div class="star-skeleton skeleton-line" />
          <div class="star-skeleton skeleton-input" />
        </div>
      </div>
    </template>

    <template v-else>
      <div class="mistake-grid">
        <div v-for="n in count" :key="n" class="skeleton-card">
          <div class="star-skeleton skeleton-title" />
          <div class="star-skeleton skeleton-line" />
          <div class="star-skeleton skeleton-line is-medium" />
          <div class="star-skeleton skeleton-line is-short" />
        </div>
      </div>
    </template>
  </div>
</template>
