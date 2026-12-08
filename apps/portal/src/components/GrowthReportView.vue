<script setup lang="ts">
import { computed } from 'vue';
import { CHINESE_STORIES } from '../data/chineseReading';
import {
  BALANCE_LEVELS,
  GEOMETRY_LEVELS,
  GRADE_META,
  LOGIC_LEVELS,
  POTION_LEVELS
} from '../data/levels';
import {
  ACTIVITY_SUBJECT_LABELS,
  buildChineseGradeSummaries,
  buildRecentActivityDays,
  countValidCompletedStories,
  type RecentActivityDay
} from '../engine/portalInsights';
import type { GradeLevel, StarIslandState } from '../types/game';
import type { EnglishLiveSummary, MathLiveSummary } from '../utils/crossSubjectApi';
import TabletIcons from './TabletIcons.vue';

const props = defineProps<{
  state: StarIslandState;
  englishSummary?: EnglishLiveSummary;
  mathSummary?: MathLiveSummary;
  offlineMode?: boolean;
}>();

const emit = defineEmits<{
  backHome: [];
  openGradeMath: [grade: GradeLevel];
  openGradeChinese: [grade: GradeLevel];
  openParentCorner: [];
  toggleEyeCare: [];
  toggleSound: [];
  openSubmodule: [href: string, label: string];
}>();

const totalLevels =
  BALANCE_LEVELS.length +
  POTION_LEVELS.length +
  GEOMETRY_LEVELS.length +
  LOGIC_LEVELS.length;

const totalDone = computed(() => Object.keys(props.state.completedLevels).length);

const recentActivity = computed(() =>
  buildRecentActivityDays(
    props.state.dailyPlayDates,
    props.state.chinese.readingDates,
    14,
    new Date(),
    {
      englishDates:
        props.englishSummary?.status === 'connected' ? props.englishSummary.activityDates : [],
      mathReviewDates:
        props.mathSummary?.status === 'connected' ? props.mathSummary.recentActivityDates : []
    }
  )
);

const validChineseCompletedCount = computed(() =>
  countValidCompletedStories(props.state.chinese.completedStoryIds)
);

function formatActivityDayNote(day: RecentActivityDay): string {
  if (!day.active) return `${day.dateKey}（周${day.weekdayLabel}）未打卡`;
  const labels = day.subjects.map((s) => ACTIVITY_SUBJECT_LABELS[s]).join('、');
  return `${day.dateKey}（周${day.weekdayLabel}）已学习：${labels || '已打卡'}`;
}

const chineseGradeSummaries = computed(() =>
  buildChineseGradeSummaries(
    props.state.chinese.completedStoryIds,
    props.state.chinese.favoriteSentences
  )
);

const gradeSummaries = computed(() => {
  const chineseByGrade = new Map(chineseGradeSummaries.value.map((item) => [item.grade, item]));
  return ([4, 5, 6] as const).map((g) => {
    const bal = BALANCE_LEVELS.filter((l) => l.grade === g);
    const pot = POTION_LEVELS.filter((l) => l.grade === g);
    const geo = GEOMETRY_LEVELS.filter((l) => l.grade === g);
    const log = LOGIC_LEVELS.filter((l) => l.grade === g);

    const balDone = bal.filter((l) => Boolean(props.state.completedLevels[l.id])).length;
    const potDone = pot.filter((l) => Boolean(props.state.completedLevels[l.id])).length;
    const geoDone = geo.filter((l) => Boolean(props.state.completedLevels[l.id])).length;
    const logDone = log.filter((l) => Boolean(props.state.completedLevels[l.id])).length;

    const total = bal.length + pot.length + geo.length + log.length;
    const done = balDone + potDone + geoDone + logDone;
    return {
      grade: g,
      meta: GRADE_META[g],
      balDone,
      balTotal: bal.length,
      potDone,
      potTotal: pot.length,
      geoDone,
      geoTotal: geo.length,
      logDone,
      logTotal: log.length,
      percent: total > 0 ? Math.round((done / total) * 100) : 0,
      chinese: chineseByGrade.get(g)!
    };
  });
});
</script>

<template>
  <div class="os2-screen">
    <header class="os2-topbar" aria-label="成长档案顶部栏">
      <div class="os2-topbar-left">
        <button
          type="button"
          class="os2-back-btn"
          aria-label="返回学习机桌面"
          @click="emit('backHome')"
        >
          ←
        </button>
        <div class="os2-avatar-circle" aria-hidden="true">📊</div>
        <div class="os2-course-pill static">
          <span>{{ state.childName }}的成长档案 · 4维思维阶梯</span>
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

        <a
          class="os2-badge-pill pink"
          :href="state.subjectLinks.mathMistakes"
          @click.prevent="emit('openSubmodule', state.subjectLinks.mathMistakes, '数学整卷错题本')"
        >
          <span class="os2-badge-icon">
            <TabletIcons name="badge-star" :size="34" />
          </span>
          <span>数学错题库 →</span>
        </a>

        <button type="button" class="os2-badge-pill gold" @click="emit('openParentCorner')">
          <span class="os2-badge-icon">
            <TabletIcons name="badge-parent" :size="34" />
          </span>
          <span>家庭与账号中心</span>
        </button>
      </div>
    </header>

    <main class="os2-sheet os2-report-sheet" aria-label="学习机成长报告内容">
      <section class="report-metrics">
        <div class="os2-metric-tile amber">
          <small>⭐ 累计收获星星</small>
          <strong>{{ state.totalStars }}</strong>
        </div>
        <div class="os2-metric-tile emerald">
          <small>📅 亲子同行天数</small>
          <strong>{{ state.dailyPlayDates.length }} 天</strong>
        </div>
        <div class="os2-metric-tile sky">
          <small>🎯 思维工坊已通关</small>
          <strong>{{ totalDone }} / {{ totalLevels }}</strong>
        </div>
        <div class="os2-metric-tile violet">
          <small>👩‍🏫 小老师出题局数</small>
          <strong>{{ state.teacherRoundsCompleted }} 次</strong>
        </div>
      </section>

      <section class="activity-strip-card" aria-labelledby="report-activity-heading">
        <div class="activity-strip-head">
          <h2 id="report-activity-heading" class="activity-strip-title">🗓️ 近 14 天四科同行足迹</h2>
          <span class="activity-strip-meta">
            近 14 天活跃 {{ recentActivity.activeDaysCount }}/14 天 · 连续 {{ recentActivity.currentStreak }} 天
          </span>
        </div>
        <ol class="activity-dots-grid" role="list">
          <li
            v-for="day in recentActivity.days"
            :key="day.dateKey"
            class="activity-day-cell"
            :class="{ active: day.active, today: day.isToday }"
            :title="formatActivityDayNote(day)"
          >
            <span class="activity-day-dot" aria-hidden="true">{{ day.active ? '✓' : '·' }}</span>
            <span class="activity-day-label" aria-hidden="true">
              {{ day.isToday ? '今天' : day.shortLabel }}
            </span>
            <span class="visually-hidden">
              {{ formatActivityDayNote(day) }}{{ day.isToday ? '（今天）' : '' }}
            </span>
          </li>
        </ol>
      </section>

      <section class="os1-live-strip light" aria-label="语数外跨科云端同步摘要">
        <div class="os1-live-pills">
          <strong>🌐 语数外云端同步摘要</strong>
          <span class="os1-live-pill">
            📖 语文精读：已读 {{ validChineseCompletedCount }} / {{ CHINESE_STORIES.length }} 篇 · 金句 {{ state.chinese.favoriteSentences.length }} 条
          </span>
          <span class="os1-live-pill">
            🎧 英语成长岛：{{
              englishSummary?.status === 'connected'
                ? `${englishSummary.childName} · 4A 达标 ${englishSummary.masteredLessons}/16 · 绘本 ${englishSummary.readerCompletedCount}/${englishSummary.readerTotalCount} · 待巩固 ${englishSummary.dueReviews} 题`
                : englishSummary?.status === 'loading'
                  ? '正在加载英语进度…'
                  : offlineMode || englishSummary?.status === 'offline'
                    ? '离线模式 · 恢复联网后可同步查看'
                    : '未同步'
            }}
          </span>
          <span class="os1-live-pill">
            📄 数学整卷错题：{{
              mathSummary?.status === 'connected'
                ? `${mathSummary.childName} · 试卷 ${mathSummary.paperCount} 份 · 待核对 ${mathSummary.pendingPapers} 份 · 到期复习 ${mathSummary.dueReviews} 题`
                : mathSummary?.status === 'loading'
                  ? '正在加载数学进度…'
                  : offlineMode || mathSummary?.status === 'offline'
                    ? '离线模式 · 恢复联网后可同步查看'
                    : '未同步'
            }}
          </span>
        </div>
      </section>

      <section class="os2-three-cards report-mode" aria-label="四到六年级能力阶梯">
        <article
          v-for="(item, idx) in gradeSummaries"
          :key="item.grade"
          class="os2-pillar report-pillar"
          :class="idx === 0 ? 'cyan' : idx === 1 ? 'violet' : 'amber'"
        >
          <div class="report-pillar-head">
            <div>
              <h2>{{ item.meta.label }}思维阶梯</h2>
              <small>{{ item.meta.focus }}</small>
            </div>
            <span class="pill-badge star">{{ item.percent }}%</span>
          </div>

          <div class="report-bars">
            <div>
              <div class="report-bar-label">
                <span>⚖️ 魔法天平屋</span>
                <strong>{{ item.balDone }} / {{ item.balTotal }} 关</strong>
              </div>
              <div class="progress-bar-track">
                <div
                  class="progress-bar-fill"
                  :style="{ width: Math.round((item.balDone / item.balTotal) * 100) + '%' }"
                ></div>
              </div>
            </div>

            <div>
              <div class="report-bar-label">
                <span>🧪 魔药拆拼台</span>
                <strong>{{ item.potDone }} / {{ item.potTotal }} 关</strong>
              </div>
              <div class="progress-bar-track">
                <div
                  class="progress-bar-fill"
                  :style="{ width: Math.round((item.potDone / item.potTotal) * 100) + '%' }"
                ></div>
              </div>
            </div>

            <div>
              <div class="report-bar-label">
                <span>📐 空间割补屋</span>
                <strong>{{ item.geoDone }} / {{ item.geoTotal }} 关</strong>
              </div>
              <div class="progress-bar-track">
                <div
                  class="progress-bar-fill"
                  :style="{ width: Math.round((item.geoDone / item.geoTotal) * 100) + '%' }"
                ></div>
              </div>
            </div>

            <div>
              <div class="report-bar-label">
                <span>🕵️ 逻辑侦探社</span>
                <strong>{{ item.logDone }} / {{ item.logTotal }} 关</strong>
              </div>
              <div class="progress-bar-track">
                <div
                  class="progress-bar-fill"
                  :style="{ width: Math.round((item.logDone / item.logTotal) * 100) + '%' }"
                ></div>
              </div>
            </div>
            <div class="report-chinese-mini">
              <div class="report-bar-label">
                <span>📖 语文精读</span>
                <strong>{{ item.chinese.doneCount }}/{{ item.chinese.totalCount }} 篇 · 金句 {{ item.chinese.favoriteCount }}/{{ item.chinese.totalSentences }} 条</strong>
              </div>
              <div class="progress-bar-track">
                <div
                  class="progress-bar-fill"
                  :style="{ width: item.chinese.percent + '%' }"
                ></div>
              </div>
            </div>
          </div>

          <div class="report-card-actions">
            <button
              type="button"
              class="os2-chamfer-btn"
              :class="idx === 0 ? 'cyan' : idx === 1 ? 'violet' : 'amber'"
              @click="emit('openGradeMath', item.grade)"
            >
              进入{{ item.meta.label }}数学
            </button>
            <button
              type="button"
              class="btn btn-soft report-secondary-btn"
              @click="emit('openGradeChinese', item.grade)"
            >
              去读{{ item.meta.label }}语文
            </button>
          </div>
        </article>
      </section>

      <section class="os2-parent-strip">
        <div>
          <strong>👨‍👩‍👧 家庭与账号中心</strong>
          <span>
            语文与数学思维支持离线伴学并自动合并上云；英语成长岛、数学整卷错题与成员邀请请从右侧进入。
          </span>
        </div>
        <div class="os2-parent-strip-actions">
          <a
            class="btn btn-sky"
            :href="state.subjectLinks.mathMistakes"
            @click.prevent="emit('openSubmodule', state.subjectLinks.mathMistakes, '数学整卷错题本')"
          >
            📄 数学错题与打印 →
          </a>
          <a
            class="btn btn-soft"
            :href="state.subjectLinks.english"
            @click.prevent="emit('openSubmodule', state.subjectLinks.english, '英语成长岛')"
          >
            🎧 英语成长岛 →
          </a>
          <button type="button" class="btn btn-soft" @click="emit('openParentCorner')">
            ⚙️ 家庭与账号中心
          </button>
        </div>
      </section>
    </main>
  </div>
</template>
