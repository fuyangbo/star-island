<script setup lang="ts">
import { computed } from 'vue';
import { GRADE_META } from '../data/levelsCatalog';
import type { GradeLevel, StarIslandState } from '../types/game';
import TabletIcons from './TabletIcons.vue';

const props = defineProps<{
  state: StarIslandState;
  activeGrade: GradeLevel;
  stageTitle: string;
}>();

const emit = defineEmits<{
  backMath: [];
  backHome: [];
  toggleEyeCare: [];
  toggleSound: [];
  openParentCorner: [];
}>();

const gradeLabel = computed(() => GRADE_META[props.activeGrade].label);
</script>

<template>
  <header class="os2-topbar stage-topbar" aria-label="互动课堂顶部导航栏">
    <div class="os2-topbar-left">
      <button
        type="button"
        class="os2-back-btn orange"
        aria-label="返回数学思维工坊"
        @click="emit('backMath')"
      >
        ←
      </button>

      <button
        type="button"
        class="os2-home-chip"
        @click="emit('backHome')"
      >
        🏠 桌面
      </button>

      <div class="os2-course-pill static">
        <span>{{ gradeLabel }} · {{ stageTitle }}</span>
      </div>
    </div>

    <div class="os2-topbar-right">
      <button
        type="button"
        class="os2-eye-mini"
        :class="{ active: state.soundEnabled }"
        :aria-pressed="state.soundEnabled"
        aria-label="切换音效"
        @click="emit('toggleSound')"
      >
        {{ state.soundEnabled ? '🔊' : '🔇' }}
      </button>

      <button
        type="button"
        class="os2-eye-mini"
        :class="{ active: state.eyeCareMode }"
        :aria-pressed="state.eyeCareMode"
        @click="emit('toggleEyeCare')"
      >
        🌿 {{ state.eyeCareMode ? '护眼开' : '护眼' }}
      </button>

      <span class="os2-badge-pill pink static-pill">
        <span class="os2-badge-icon">
          <TabletIcons name="badge-star" :size="32" />
        </span>
        <span>⭐ {{ state.totalStars }} 颗星</span>
      </span>

      <button type="button" class="os2-badge-pill gold" @click="emit('openParentCorner')">
        <span class="os2-badge-icon">
          <TabletIcons name="badge-parent" :size="32" />
        </span>
        <span>家长角</span>
      </button>
    </div>
  </header>
</template>
