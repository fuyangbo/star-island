<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue';
import type { StarIslandState } from '../types/game';
import type { CrossSubjectOverview } from '../utils/grade4Heatmap';
import {
  ALPACA_HALL_BADGE_FILTERS,
  evaluateAlpacaBadgeHall,
  type AlpacaHallBadge,
  type AlpacaHallBadgeFilter,
  type StreakCalendarDay
} from '../utils/alpacaBadges';
import { playCelebrationSound, playTapSound } from '../utils/soundEngine';
import '../styles/badges-v18.css';

const props = defineProps<{
  state: StarIslandState;
  crossSubject?: CrossSubjectOverview | null;
  soundEnabled: boolean;
}>();

const emit = defineEmits<{
  back: [];
  'claim-badge': [payload: { badgeId: string; rewardStars: number; title: string }];
  'open-alpaca-room': [];
  'navigate-action': [targetAction: string];
}>();

const activeFilter = ref<AlpacaHallBadgeFilter>('all');
const selectedDateStr = ref<string>('');
const claimFeedbackText = ref<string>('');
let feedbackTimer: ReturnType<typeof setTimeout> | null = null;

const report = computed(() =>
  evaluateAlpacaBadgeHall(props.state, props.crossSubject ?? null)
);

const childDisplayName = computed(() => {
  const name = props.state.childName?.trim();
  return name || '探险小队员';
});

const heroEncourageText = computed(() => {
  const { claimableCount, claimableStars, unlockedCount, totalCount, streak } = report.value;
  if (claimableCount > 0) {
    return `太厉害了！你有 ${claimableCount} 枚勋章闪闪发光，快点领取 +${claimableStars} 颗荣誉星吧！`;
  }
  if (streak.streakPendingToday) {
    return `昨天已连胜 ${streak.currentStreak} 天，今天完成任意一项学习就能把小火苗继续接下去！`;
  }
  if (streak.todayActive && streak.currentStreak > 0) {
    return `今天已经成功打卡，当前连续坚持 ${streak.currentStreak} 天，已点亮 ${unlockedCount}/${totalCount} 枚勋章！`;
  }
  if (unlockedCount === totalCount) {
    return '恭喜你点亮全部 12 枚四年级探险勋章，你是名副其实的小羊驼满星小队长！';
  }
  return `已点亮 ${unlockedCount}/${totalCount} 枚四年级探险勋章，挑一枚喜欢的勋章去挑战领星星吧！`;
});

const filterCounts = computed<Record<AlpacaHallBadgeFilter, number>>(() => {
  const counts: Record<AlpacaHallBadgeFilter, number> = {
    all: report.value.badges.length,
    habit: 0,
    math: 0,
    chinese: 0,
    english: 0,
    cross: 0
  };
  for (const badge of report.value.badges) {
    counts[badge.category] += 1;
  }
  return counts;
});

const filteredBadges = computed<AlpacaHallBadge[]>(() => {
  if (activeFilter.value === 'all') {
    return report.value.badges;
  }
  return report.value.badges.filter((badge) => badge.category === activeFilter.value);
});

const selectedDay = computed<StreakCalendarDay | null>(() => {
  const days = report.value.streak.days;
  if (days.length === 0) return null;
  if (selectedDateStr.value) {
    const found = days.find((d) => d.dateStr === selectedDateStr.value);
    if (found) return found;
  }
  return days[days.length - 1] ?? null;
});

function playSound(kind: 'tap' | 'celebrate'): void {
  if (!props.soundEnabled) return;
  if (kind === 'celebrate') playCelebrationSound();
  else playTapSound();
}

function handleBack(): void {
  playSound('tap');
  emit('back');
}

function handleOpenAlpacaRoom(): void {
  playSound('tap');
  emit('open-alpaca-room');
}

function handleSelectFilter(filterId: AlpacaHallBadgeFilter): void {
  playSound('tap');
  activeFilter.value = filterId;
}

function handleSelectDay(day: StreakCalendarDay): void {
  playSound('tap');
  selectedDateStr.value = day.dateStr;
}

function handleClaimBadge(badge: AlpacaHallBadge): void {
  if (!badge.claimable) return;
  playSound('celebrate');
  emit('claim-badge', {
    badgeId: badge.id,
    rewardStars: badge.rewardStars,
    title: badge.title
  });
  claimFeedbackText.value = `🎉 已点亮《${badge.title}》，成功领取 +${badge.rewardStars} 颗荣誉星！`;
  if (feedbackTimer) {
    clearTimeout(feedbackTimer);
  }
  feedbackTimer = setTimeout(() => {
    claimFeedbackText.value = '';
    feedbackTimer = null;
  }, 3600);
}

function handleNavigateAction(targetAction: string): void {
  playSound('tap');
  emit('navigate-action', targetAction);
}

function clearFeedback(): void {
  claimFeedbackText.value = '';
  if (feedbackTimer) {
    clearTimeout(feedbackTimer);
    feedbackTimer = null;
  }
}

onBeforeUnmount(() => {
  if (feedbackTimer) {
    clearTimeout(feedbackTimer);
    feedbackTimer = null;
  }
});
</script>

<template>
  <section class="b18-page" aria-label="羊驼四年级探险勋章馆与每日连胜日历">
    <!-- 顶部全屏导航栏 -->
    <header class="b18-topbar">
      <div class="b18-topbar-left">
        <button
          type="button"
          class="b18-btn b18-btn--ghost"
          aria-label="返回羊驼学习机首页"
          @click="handleBack"
        >
          ← 返回首页
        </button>
        <div class="b18-title-wrap">
          <h1>🦙 羊驼四年级探险勋章馆</h1>
          <p>跨三端每日连胜日历 · 点亮 12 枚分科勋章赢荣誉星</p>
        </div>
      </div>

      <div class="b18-topbar-actions">
        <button
          type="button"
          class="b18-btn b18-btn--mint"
          @click="handleOpenAlpacaRoom"
        >
          🧸 去羊驼小屋换装扮
        </button>
      </div>
    </header>

    <!-- 领星成功即时反馈横幅 -->
    <div
      v-if="claimFeedbackText"
      class="b18-toast"
      role="status"
      aria-live="polite"
    >
      <span>{{ claimFeedbackText }}</span>
      <button
        type="button"
        class="b18-btn b18-btn--ghost"
        aria-label="关闭领星提示"
        @click="clearFeedback"
      >
        知道了
      </button>
    </div>

    <!-- 顶部英雄卡 -->
    <section class="b18-hero-card" aria-label="个人探险成长总览">
      <div class="b18-hero-top">
        <div class="b18-hero-greeting">
          <div class="b18-mascot-badge" aria-hidden="true">🦙</div>
          <div class="b18-greeting-copy">
            <h2>{{ childDisplayName }} 的四年级探险荣誉墙</h2>
            <p>{{ heroEncourageText }}</p>
            <div v-if="report.streak.streakPendingToday" class="b18-streak-nudge">
              🔥 今日打卡即可延续 {{ report.streak.currentStreak }} 天连胜！
            </div>
          </div>
        </div>

        <button
          type="button"
          class="b18-btn b18-btn--sky"
          @click="handleNavigateAction('route:guided-companion')"
        >
          🚀 去今日伴读打卡
        </button>
      </div>

      <div class="b18-metrics-grid">
        <div class="b18-metric-tile">
          <span class="b18-metric-label">🔥 当前连续打卡</span>
          <strong class="b18-metric-value">{{ report.streak.currentStreak }} 天</strong>
          <span class="b18-metric-sub">
            历史最长 {{ report.streak.longestStreak }} 天
          </span>
        </div>

        <div class="b18-metric-tile">
          <span class="b18-metric-label">🏅 已点亮勋章</span>
          <strong class="b18-metric-value">
            {{ report.unlockedCount }} / {{ report.totalCount }}
          </strong>
          <span class="b18-metric-sub">
            已领星 {{ report.claimedCount }} 枚（+{{ report.claimedStars }} ★）
          </span>
        </div>

        <div
          class="b18-metric-tile"
          :class="{ 'is-highlight': report.claimableCount > 0 }"
        >
          <span class="b18-metric-label">🎁 可领取奖励</span>
          <strong class="b18-metric-value">
            {{ report.claimableCount > 0 ? `+${report.claimableStars} ★` : '全部领完' }}
          </strong>
          <span class="b18-metric-sub">
            {{
              report.claimableCount > 0
                ? `${report.claimableCount} 枚勋章等你点领`
                : '继续挑战解锁下一枚'
            }}
          </span>
        </div>

        <div class="b18-metric-tile">
          <span class="b18-metric-label">⭐ 累计荣誉星</span>
          <strong class="b18-metric-value">{{ state.totalStars }} ★</strong>
          <span class="b18-metric-sub">
            44 格掌握 {{ report.heatmapSummary.masteredCount }}/{{ report.heatmapSummary.totalNodes }}
          </span>
        </div>
      </div>
    </section>

    <!-- 近 30 天跨端连胜热力日历 -->
    <section class="b18-calendar-card" aria-label="近30天跨三端每日连胜日历">
      <div class="b18-section-head">
        <div class="b18-section-title">
          <h2>📅 近 30 天跨三端坚持脚印</h2>
          <p>
            自动汇总数学、语文、英语与每日清错打卡 · 近 30 天已坚持
            <strong>{{ report.streak.last30ActiveDays }}</strong> 天
          </p>
        </div>

        <div class="b18-legend" aria-label="打卡热度图例">
          <span class="b18-legend-item">
            <span class="b18-legend-swatch lv-0" aria-hidden="true"></span>休息
          </span>
          <span class="b18-legend-item">
            <span class="b18-legend-swatch lv-1" aria-hidden="true"></span>打卡
          </span>
          <span class="b18-legend-item">
            <span class="b18-legend-swatch lv-2" aria-hidden="true"></span>15分+
          </span>
          <span class="b18-legend-item">
            <span class="b18-legend-swatch lv-3" aria-hidden="true"></span>30分+
          </span>
        </div>
      </div>

      <div class="b18-cal-grid" role="list" aria-label="近30天打卡日历格子">
        <button
          v-for="day in report.streak.days"
          :key="day.dateStr"
          type="button"
          class="b18-cal-cell"
          :class="[
            `is-lv-${day.intensity}`,
            {
              'is-today': day.isToday,
              'is-selected': selectedDay?.dateStr === day.dateStr
            }
          ]"
          :aria-pressed="selectedDay?.dateStr === day.dateStr"
          :aria-label="`${day.monthDayLabel} 星期${day.weekdayLabel} ${day.active ? '已打卡' : '未打卡'}${day.minutes > 0 ? ` 学习${day.minutes}分钟` : ''}`"
          @click="handleSelectDay(day)"
        >
          <span class="b18-cal-day">{{ day.isToday ? '今天' : day.dayLabel }}</span>
          <span class="b18-cal-mark" aria-hidden="true">
            {{ day.active ? '✓' : '·' }}
          </span>
        </button>
      </div>

      <div v-if="selectedDay" class="b18-cal-detail">
        <span>
          📆 {{ selectedDay.monthDayLabel }}（周{{ selectedDay.weekdayLabel }}）
          <strong v-if="selectedDay.isToday">· 今天</strong>
        </span>
        <span>
          <template v-if="selectedDay.active">
            ✅ 已完成学习打卡{{ selectedDay.minutes > 0 ? ` · 专注 ${selectedDay.minutes} 分钟` : '' }}
          </template>
          <template v-else-if="selectedDay.isToday && report.streak.streakPendingToday">
            🔥 今天还没打卡，完成 1 次小练习即可延续 {{ report.streak.currentStreak }} 天连胜！
          </template>
          <template v-else>
            🌿 这一天休息充电啦，坚持比完美更重要！
          </template>
        </span>
      </div>
    </section>

    <!-- 12 枚徽章展示墙 -->
    <section class="b18-wall-section" aria-label="12枚四年级分科探险勋章">
      <div class="b18-section-head">
        <div class="b18-section-title">
          <h2>🏆 四年级 12 枚分科探险勋章</h2>
          <p>每枚勋章达成后可一次性领取 3–8 颗荣誉星，去羊驼小屋兑换心仪装扮</p>
        </div>
      </div>

      <div class="b18-filter-bar" role="tablist" aria-label="按学科筛选勋章">
        <button
          v-for="tab in ALPACA_HALL_BADGE_FILTERS"
          :key="tab.id"
          type="button"
          role="tab"
          class="b18-filter-pill"
          :class="{ 'is-active': activeFilter === tab.id }"
          :aria-selected="activeFilter === tab.id"
          @click="handleSelectFilter(tab.id)"
        >
          <span aria-hidden="true">{{ tab.emoji }}</span>
          <span>{{ tab.label }}</span>
          <span class="b18-filter-count">{{ filterCounts[tab.id] }}</span>
        </button>
      </div>

      <div class="b18-badges-grid">
        <article
          v-for="badge in filteredBadges"
          :key="badge.id"
          class="b18-badge-card"
          :class="{
            'is-claimable': badge.claimable,
            'is-claimed': badge.claimed,
            'is-locked': !badge.unlocked
          }"
        >
          <div class="b18-badge-top">
            <div class="b18-badge-icon-wrap" aria-hidden="true">
              {{ badge.emoji }}
            </div>
            <div class="b18-badge-meta">
              <span class="b18-cat-chip">{{ badge.categoryLabel }}</span>
              <span class="b18-star-chip">+{{ badge.rewardStars }} ★</span>
            </div>
          </div>

          <div class="b18-badge-body">
            <h3>{{ badge.title }}</h3>
            <p>{{ badge.description }}</p>
          </div>

          <div class="b18-progress-block">
            <div class="b18-progress-row">
              <span>进度：{{ badge.progressText }}</span>
              <span>{{ badge.progressPct }}%</span>
            </div>
            <div
              class="b18-progress-track"
              role="progressbar"
              :aria-valuenow="badge.progressPct"
              aria-valuemin="0"
              aria-valuemax="100"
              :aria-label="`${badge.title}完成进度${badge.progressPct}%`"
            >
              <div
                class="b18-progress-fill"
                :style="{ width: `${badge.progressPct}%` }"
              ></div>
            </div>
          </div>

          <div class="b18-badge-foot">
            <button
              v-if="badge.claimable"
              type="button"
              class="b18-btn b18-btn--claim"
              @click="handleClaimBadge(badge)"
            >
              🎁 领取 +{{ badge.rewardStars }} 颗星
            </button>

            <div v-else-if="badge.claimed" class="b18-claimed-seal">
              ✅ 已点亮并领星（+{{ badge.rewardStars }} ★）
            </div>

            <button
              v-else
              type="button"
              class="b18-btn b18-btn--sky"
              @click="handleNavigateAction(badge.targetAction)"
            >
              {{ badge.actionLabel }} →
            </button>
          </div>
        </article>
      </div>
    </section>
  </section>
</template>
