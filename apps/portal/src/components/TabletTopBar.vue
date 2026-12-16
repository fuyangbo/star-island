<script setup lang="ts">
import { computed } from 'vue';
import { GRADE_META } from '../data/levelsCatalog';
import type { FocusDailySnapshot } from '../../../../packages/shared/src/focusTimer';
import type { GradeLevel, StarIslandState } from '../types/game';
import FocusTimerWidget from './FocusTimerWidget.vue';
import TabletIcons from './TabletIcons.vue';

const props = defineProps<{
  state: StarIslandState;
  activeGrade: GradeLevel;
  stageTitle: string;
  totalStars?: number;
  childId?: string;
  hideBackMath?: boolean;
}>();

const emit = defineEmits<{
  backMath: [];
  backHome: [];
  toggleEyeCare: [];
  toggleSound: [];
  openParentCorner: [];
  recordFocusSnapshot: [snapshot: FocusDailySnapshot & { childId?: string }];
}>();

const gradeLabel = computed(() => GRADE_META[props.activeGrade].label);
const displayStars = computed(() => props.totalStars ?? props.state.totalStars);
</script>

<template>
  <header class="os2-topbar stage-topbar" aria-label="互动课堂顶部导航栏">
    <div class="os2-topbar-left">
      <button
        type="button"
        class="star-home-btn is-compact-icon"
        aria-label="回到羊驼桌面"
        @click="emit('backHome')"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M3 10.5L12 3l9 7.5" />
          <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
          <path d="M9.5 21v-6.5h5V21" />
        </svg>
        <span class="star-home-label">羊驼桌面</span>
      </button>

      <button
        v-if="!hideBackMath"
        type="button"
        class="star-back-btn"
        @click="emit('backMath')"
      >
        <span aria-hidden="true">‹</span> 返回工坊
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
        :aria-label="state.soundEnabled ? '音效：开' : '音效：关'"
        @click="emit('toggleSound')"
      >
        <span aria-hidden="true">{{ state.soundEnabled ? '🔊' : '🔇' }}</span>
      </button>

      <button
        type="button"
        class="os2-eye-mini"
        :class="{ active: state.eyeCareMode }"
        :aria-pressed="state.eyeCareMode"
        @click="emit('toggleEyeCare')"
      >
        <span aria-hidden="true">🌿</span> 护眼
      </button>

      <FocusTimerWidget
        :child-id="childId"
        @focus-snapshot="(snap) => emit('recordFocusSnapshot', snap)"
      />

      <span class="os2-badge-pill pink static-pill" data-star-badge>
        <span class="os2-badge-icon" aria-hidden="true">
          <TabletIcons name="badge-star" :size="32" />
        </span>
        <span><span aria-hidden="true">⭐</span> {{ displayStars }} 颗星</span>
      </span>

      <button type="button" class="os2-badge-pill gold" @click="emit('openParentCorner')">
        <span class="os2-badge-icon" aria-hidden="true">
          <TabletIcons name="badge-parent" :size="32" />
        </span>
        <span>家长角</span>
      </button>
    </div>
  </header>
</template>
