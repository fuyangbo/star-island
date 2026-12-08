<script setup lang="ts">
import { computed, defineAsyncComponent, ref } from 'vue';
import {
  BALANCE_LEVELS,
  GEOMETRY_LEVELS,
  GRADE_META,
  LOGIC_LEVELS,
  POTION_LEVELS
} from '../data/levels';
import { CHINESE_STORIES } from '../data/chineseReading';
import { getRecommendedChineseStory, getStoriesForGrade } from '../engine/chineseProgress';
import {
  ACTIVITY_SUBJECT_LABELS,
  buildChineseGradeSummaries,
  buildRecentActivityDays,
  countValidCompletedStories,
  getRecommendedMathLevel,
  type RecentActivityDay
} from '../engine/portalInsights';
import { getLocalDateKey } from '../store/progressStore';
import type { GradeLevel, StarIslandState, WorkshopId } from '../types/game';
import type { BootMode } from '../utils/authClient';
import type { EnglishLiveSummary, MathLiveSummary } from '../utils/crossSubjectApi';
import TabletIcons from './TabletIcons.vue';

const ChineseStudio = defineAsyncComponent(() => import('./ChineseStudio.vue'));

export type DesktopRailTab = 'ai' | 'chinese' | 'math' | 'english' | 'report';

const props = defineProps<{
  state: StarIslandState;
  activeGrade: GradeLevel;
  railTab: DesktopRailTab;
  englishSummary: EnglishLiveSummary;
  mathSummary: MathLiveSummary;
  bootMode?: BootMode;
  offlineMessage?: string;
  syncError?: string;
}>();

const emit = defineEmits<{
  'update:railTab': [tab: DesktopRailTab];
  selectGrade: [grade: GradeLevel];
  enterMathFull: [];
  openMathLevel: [workshop: WorkshopId, levelId: string];
  openBalanceQuick: [];
  openPotionQuick: [];
  openGeometryQuick: [];
  openLogicQuick: [];
  openTeacherMode: [];
  openParentCorner: [];
  toggleEyeCare: [];
  toggleSound: [];
  saveChineseNote: [payload: { storyId: string; note: string }];
  toggleChineseFavorite: [title: string];
  retryOnline: [];
  retrySync: [];
  openSubmodule: [href: string, label: string];
}>();

const quoteIdx = ref(0);
const autoOpenChineseStory = ref<string | null>(null);

function joinSubjectHash(base: string, hash: string): string {
  const cleanBase = base.replace(/\/+$/, '');
  const cleanHash = hash.replace(/^\/+/, '');
  return `${cleanBase}/${cleanHash}`;
}

const recommendedChineseStory = computed(() =>
  getRecommendedChineseStory(props.activeGrade, props.state.chinese.completedStoryIds)
);
const chineseGradeStories = computed(() => getStoriesForGrade(props.activeGrade));
const chineseGradeDoneCount = computed(
  () =>
    chineseGradeStories.value.filter((story) =>
      props.state.chinese.completedStoryIds.includes(story.id)
    ).length
);

function openChineseReadingDirect() {
  autoOpenChineseStory.value = recommendedChineseStory.value.id;
  setRail('chinese');
}

const QUOTES = [
  '子曰：“温故而知新，可以为师矣。” 今天先玩 5 分钟数学小游戏，再当一次小老师考考爸妈吧！',
  '数学不是死背公式，是魔法天平、巧算魔药、空间割补和侦探破案！不计时也不打红叉哦～',
  '每天轻松 10 分钟，玩一局数学思维、读一篇语文故事、听一段英语绘本，进步悄悄看得见！'
];

const activeQuote = computed(() => QUOTES[quoteIdx.value % QUOTES.length]);

function cycleQuote() {
  quoteIdx.value = (quoteIdx.value + 1) % QUOTES.length;
}

function setRail(tab: DesktopRailTab) {
  emit('update:railTab', tab);
}

const GRADE_OPTIONS: readonly GradeLevel[] = [4, 5, 6];

function handleGradeSelectChange(event: Event) {
  const raw = Number((event.target as HTMLSelectElement).value);
  if (raw === 4 || raw === 5 || raw === 6) {
    emit('selectGrade', raw);
  }
}

const currentGradeInfo = computed(() => GRADE_META[props.activeGrade]);

const balanceForGrade = computed(() => BALANCE_LEVELS.filter((l) => l.grade === props.activeGrade));
const potionForGrade = computed(() => POTION_LEVELS.filter((l) => l.grade === props.activeGrade));
const geometryForGrade = computed(() => GEOMETRY_LEVELS.filter((l) => l.grade === props.activeGrade));
const logicForGrade = computed(() => LOGIC_LEVELS.filter((l) => l.grade === props.activeGrade));

const balDone = computed(() => balanceForGrade.value.filter((l) => Boolean(props.state.completedLevels[l.id])).length);
const potDone = computed(() => potionForGrade.value.filter((l) => Boolean(props.state.completedLevels[l.id])).length);
const geoDone = computed(() => geometryForGrade.value.filter((l) => Boolean(props.state.completedLevels[l.id])).length);
const logDone = computed(() => logicForGrade.value.filter((l) => Boolean(props.state.completedLevels[l.id])).length);

const gradeTotalCount = computed(
  () =>
    balanceForGrade.value.length +
    potionForGrade.value.length +
    geometryForGrade.value.length +
    logicForGrade.value.length
);

const gradeDoneCount = computed(() => balDone.value + potDone.value + geoDone.value + logDone.value);

const allTotalLevels =
  BALANCE_LEVELS.length + POTION_LEVELS.length + GEOMETRY_LEVELS.length + LOGIC_LEVELS.length;
const allDoneLevels = computed(() => Object.keys(props.state.completedLevels).length);

const WORKSHOP_ICONS: Record<WorkshopId, string> = {
  balance: '⚖️',
  potion: '🧪',
  geometry: '📐',
  logic: '🕵️'
};

const recommendedMath = computed(() =>
  getRecommendedMathLevel(props.activeGrade, props.state.completedLevels)
);

const recentActivity = computed(() =>
  buildRecentActivityDays(
    props.state.dailyPlayDates,
    props.state.chinese.readingDates,
    14,
    new Date(),
    {
      englishDates:
        props.englishSummary.status === 'connected' ? props.englishSummary.activityDates : [],
      mathReviewDates:
        props.mathSummary.status === 'connected' ? props.mathSummary.recentActivityDates : []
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
    const balD = bal.filter((l) => Boolean(props.state.completedLevels[l.id])).length;
    const potD = pot.filter((l) => Boolean(props.state.completedLevels[l.id])).length;
    const geoD = geo.filter((l) => Boolean(props.state.completedLevels[l.id])).length;
    const logD = log.filter((l) => Boolean(props.state.completedLevels[l.id])).length;
    const total = bal.length + pot.length + geo.length + log.length;
    const done = balD + potD + geoD + logD;
    const chinese = chineseByGrade.get(g)!;
    return {
      grade: g,
      meta: GRADE_META[g],
      balText: `${balD}/${bal.length}`,
      potText: `${potD}/${pot.length}`,
      geoText: `${geoD}/${geo.length}`,
      logText: `${logD}/${log.length}`,
      done,
      total,
      percent: total > 0 ? Math.round((done / total) * 100) : 0,
      chinese
    };
  });
});

const playedToday = computed(() => {
  const todayKey = getLocalDateKey();
  return Object.values(props.state.completedLevels).some(
    (rec) => typeof rec.completedAt === 'string' && rec.completedAt.startsWith(todayKey)
  );
});

const todayLabel = computed(() => getLocalDateKey().replace(/-/g, '/'));

function getStarsLit(done: number, total: number): number {
  if (done <= 0 || total <= 0) return 0;
  const r = done / total;
  if (r >= 0.99) return 3;
  if (r >= 0.45) return 2;
  return 1;
}
</script>

<template>
  <div class="os-home-screen">
    <!-- 参考图 1 顶部：悬浮 3D 伴学小星宝 + 每日暖心气泡 + 年级/音效/护眼/头像 -->
    <header class="os1-header" aria-label="学习机桌面顶部栏">
      <div class="os1-buddy-row">
        <button
          type="button"
          class="os1-buddy-btn float-gentle"
          aria-label="切换伴学小伙伴鼓励语"
          @click="cycleQuote"
        >
          <TabletIcons name="ai-buddy" :size="68" />
        </button>

        <button type="button" class="os1-speech-pill" @click="cycleQuote">
          <span class="os1-speech-text">{{ activeQuote }}</span>
        </button>
      </div>

      <div class="os1-right-controls">
        <div class="os1-grade-select-wrap">
          <select
            class="os1-grade-pill os1-grade-select"
            name="active-grade"
            aria-label="切换学习年级"
            :value="activeGrade"
            @change="handleGradeSelectChange"
          >
            <option
              v-for="grade in GRADE_OPTIONS"
              :key="grade"
              :value="grade"
              :data-badge="GRADE_META[grade].badge"
            >
              {{ GRADE_META[grade].label }}
            </option>
          </select>
          <span class="os1-caret os1-select-caret" aria-hidden="true">▾</span>
        </div>

        <button
          type="button"
          class="os1-eye-pill"
          :class="{ active: state.soundEnabled }"
          :aria-pressed="state.soundEnabled"
          aria-label="切换轻柔音效"
          @click="emit('toggleSound')"
        >
          <span>{{ state.soundEnabled ? '🔊' : '🔇' }}</span>
        </button>

        <button
          type="button"
          class="os1-eye-pill"
          :class="{ active: state.eyeCareMode }"
          :aria-pressed="state.eyeCareMode"
          @click="emit('toggleEyeCare')"
        >
          <span>🌿</span>
          <span>{{ state.eyeCareMode ? '护眼已开' : '护眼' }}</span>
        </button>

        <button
          type="button"
          class="os1-avatar-btn"
          aria-label="打开家庭与账号中心"
          @click="emit('openParentCorner')"
        >
          <span class="os1-avatar-face" aria-hidden="true">👧</span>
          <span class="os1-avatar-star">⭐{{ state.totalStars }}</span>
        </button>
      </div>
    </header>

    <div
      v-if="bootMode === 'offline-cached'"
      class="os1-offline-banner"
      role="status"
      aria-live="polite"
    >
      <span>☁️ 当前离线或服务维护中 · 语文与数学思维照常可用，联网后自动同步</span>
      <button type="button" class="os2-parent-mini-link" @click="emit('retryOnline')">
        尝试重连
      </button>
    </div>

    <div v-if="syncError" class="os1-sync-error-banner" role="alert">
      <span>⚠️ {{ syncError }}</span>
      <button type="button" class="os2-parent-mini-link" @click="emit('retrySync')">
        重试同步
      </button>
    </div>

    <div v-if="offlineMessage" class="os1-offline-toast" role="alert">
      {{ offlineMessage }}
    </div>

    <!-- 参考图 1 中央主舞台：左侧 5 栏交互 100% 统一（全部在右侧页内切换！） -->
    <main class="os1-stage" aria-label="学习机桌面主区域">
      <!-- 左侧半透明蓝紫竖排学科栏 -->
      <nav class="os1-left-rail" aria-label="学科导航栏">
        <button
          type="button"
          class="os1-rail-item"
          :class="{ active: railTab === 'ai' }"
          :aria-current="railTab === 'ai' ? 'page' : undefined"
          @click="setRail('ai')"
        >
          <TabletIcons v-if="railTab === 'ai'" name="bulb" :size="28" />
          <span>AI智学</span>
        </button>

        <button
          type="button"
          class="os1-rail-item"
          :class="{ active: railTab === 'chinese' }"
          :aria-current="railTab === 'chinese' ? 'page' : undefined"
          @click="setRail('chinese')"
        >
          <TabletIcons v-if="railTab === 'chinese'" name="bulb" :size="28" />
          <span>语文</span>
        </button>

        <button
          type="button"
          class="os1-rail-item"
          :class="{ active: railTab === 'math' }"
          :aria-current="railTab === 'math' ? 'page' : undefined"
          @click="setRail('math')"
        >
          <TabletIcons v-if="railTab === 'math'" name="bulb" :size="28" />
          <span>数学</span>
        </button>

        <button
          type="button"
          class="os1-rail-item"
          :class="{ active: railTab === 'english' }"
          :aria-current="railTab === 'english' ? 'page' : undefined"
          @click="setRail('english')"
        >
          <TabletIcons v-if="railTab === 'english'" name="bulb" :size="28" />
          <span>英语</span>
        </button>

        <button
          type="button"
          class="os1-rail-item"
          :class="{ active: railTab === 'report' }"
          :aria-current="railTab === 'report' ? 'page' : undefined"
          @click="setRail('report')"
        >
          <TabletIcons v-if="railTab === 'report'" name="bulb" :size="28" />
          <span>成长档案</span>
        </button>
      </nav>

      <!-- TAB 1：AI智学总桌面 -->
      <template v-if="railTab === 'ai'">
        <section class="os1-blue-panel os1-plan-panel" aria-label="今日亲子计划">
          <div class="os1-panel-head">
            <div>
              <h2>今日计划</h2>
              <p class="os1-panel-date">
                {{ todayLabel }} · 语数外轻伴学{{ recentActivity.currentStreak > 0 ? ` · 连续 ${recentActivity.currentStreak} 天` : '' }}
              </p>
            </div>
            <button
              type="button"
              class="os1-circle-arrow"
              aria-label="切换到数学思维页"
              @click="setRail('math')"
            >
              ›
            </button>
          </div>

          <div class="os1-plan-list">
            <button
              type="button"
              class="os1-plan-row"
              @click="emit('openMathLevel', recommendedMath.workshopId, recommendedMath.levelId)"
            >
              <div class="os1-plan-copy">
                <strong class="os1-plan-time">5 分钟</strong>
                <span class="os1-plan-name">
                  数学思维 · {{ recommendedMath.workshopLabel }}《{{ recommendedMath.levelTitle }}》
                  <em v-if="recommendedMath.allGradeDone" class="os1-done-chip">本年级全通关 ✓</em>
                  <em v-else-if="playedToday" class="os1-done-chip">今日已玩 ✓</em>
                  <em v-else class="os1-done-chip muted">
                    本年级 {{ recommendedMath.gradeDone }}/{{ recommendedMath.gradeTotal }} 关
                  </em>
                </span>
              </div>
              <span class="os1-plan-emblem white" aria-hidden="true">{{ WORKSHOP_ICONS[recommendedMath.workshopId] }}</span>
            </button>

            <button type="button" class="os1-plan-row" @click="openChineseReadingDirect">
              <div class="os1-plan-copy">
                <strong class="os1-plan-time">10 分钟</strong>
                <span class="os1-plan-name">
                  语文成长岛精读 · 《{{ recommendedChineseStory.title }}》
                  <em class="os1-done-chip" :class="{ muted: chineseGradeDoneCount === 0 }">
                    本年级已读 {{ chineseGradeDoneCount }}/{{ chineseGradeStories.length }} 篇
                  </em>
                </span>
              </div>
              <span class="os1-plan-emblem orange" aria-hidden="true">📖</span>
            </button>

            <a
              class="os1-plan-row"
              :href="state.subjectLinks.english"
              @click.prevent="emit('openSubmodule', state.subjectLinks.english, '英语成长岛')"
            >
              <div class="os1-plan-copy">
                <strong class="os1-plan-time">10 分钟</strong>
                <span class="os1-plan-name">
                  英语成长岛听读 · 12 本分级绘本
                  <em
                    v-if="englishSummary.status === 'connected' && englishSummary.dueReviews > 0"
                    class="os1-done-chip"
                  >
                    待巩固 {{ englishSummary.dueReviews }} · 绘本 {{ englishSummary.readerCompletedCount }}/{{ englishSummary.readerTotalCount }}
                  </em>
                  <em
                    v-else-if="englishSummary.status === 'connected'"
                    class="os1-done-chip"
                    :class="{ muted: englishSummary.readerCompletedCount === 0 && englishSummary.weekTasks === 0 }"
                  >
                    绘本 {{ englishSummary.readerCompletedCount }}/{{ englishSummary.readerTotalCount }} · 4A 达标 {{ englishSummary.masteredLessons }}/16
                  </em>
                  <em v-else-if="bootMode === 'offline-cached'" class="os1-offline-chip">
                    恢复联网后可用
                  </em>
                </span>
              </div>
              <span class="os1-plan-emblem sky" aria-hidden="true">🎧</span>
            </a>

            <a
              v-if="mathSummary.status === 'connected' && (mathSummary.dueReviews > 0 || mathSummary.pendingPapers > 0)"
              class="os1-plan-row"
              :href="joinSubjectHash(state.subjectLinks.mathMistakes, '#/reviews/today')"
              @click.prevent="
                emit(
                  'openSubmodule',
                  joinSubjectHash(state.subjectLinks.mathMistakes, '#/reviews/today'),
                  '数学今日错题复习'
                )
              "
            >
              <div class="os1-plan-copy">
                <strong class="os1-plan-time">5 分钟</strong>
                <span class="os1-plan-name">
                  数学整卷错题复习 · 巩固薄弱点
                  <em class="os1-done-chip">
                    {{
                      mathSummary.dueReviews > 0
                        ? `今日到期 ${mathSummary.dueReviews} 题`
                        : `待核对试卷 ${mathSummary.pendingPapers} 份`
                    }}
                  </em>
                </span>
              </div>
              <span class="os1-plan-emblem pink" aria-hidden="true">📄</span>
            </a>
          </div>
        </section>

        <section class="os1-blue-panel os1-companion-panel" aria-label="智慧伴学与数学思维工坊">
          <div class="os1-panel-head">
            <h2>智慧伴学 · 思维工坊</h2>
            <button type="button" class="os1-progress-pill" @click="setRail('math')">
              {{ currentGradeInfo.label }} · 已点亮 {{ gradeDoneCount }}/{{ gradeTotalCount }} 关 ›
            </button>
          </div>

          <div class="os1-bento-grid">
            <button type="button" class="os1-glass-tile tall" @click="emit('openBalanceQuick')">
              <TabletIcons name="balance" :size="116" />
              <span class="os1-tile-copy">
                <strong>魔法天平屋</strong>
                <small>等量代换 · 方程比例</small>
              </span>
            </button>

            <button type="button" class="os1-glass-tile" @click="emit('openPotionQuick')">
              <TabletIcons name="potion" :size="82" />
              <strong>魔药拆拼台</strong>
            </button>

            <button type="button" class="os1-glass-tile" @click="emit('openGeometryQuick')">
              <TabletIcons name="geometry" :size="82" />
              <strong>空间割补屋</strong>
            </button>

            <button type="button" class="os1-glass-tile" @click="emit('openLogicQuick')">
              <TabletIcons name="logic" :size="82" />
              <strong>逻辑侦探社</strong>
            </button>

            <button type="button" class="os1-glass-tile" @click="emit('openTeacherMode')">
              <TabletIcons name="teacher" :size="82" />
              <strong>女儿当小老师</strong>
            </button>
          </div>
        </section>
      </template>

      <!-- TAB 2：语文（原生完整内嵌语文成长岛） -->
      <ChineseStudio
        v-else-if="railTab === 'chinese'"
        :child-name="state.childName"
        :grade="activeGrade"
        :chinese-state="state.chinese"
        :auto-open-story-id="autoOpenChineseStory"
        @save-story-note="(payload) => emit('saveChineseNote', payload)"
        @toggle-favorite="(title) => emit('toggleChineseFavorite', title)"
        @consumed-auto-open="autoOpenChineseStory = null"
      />

      <!-- TAB 3：数学（页内切换！保留左侧栏与底部 Dock，同时可一键展开全屏选关工作台） -->
      <section v-else-if="railTab === 'math'" class="os1-white-stage" aria-label="奇思数学思维四联工坊面板">
        <div class="os1-white-head">
          <div>
            <h2>🎮 奇思数学思维 · {{ currentGradeInfo.label }}（已点亮 {{ gradeDoneCount }}/{{ gradeTotalCount }} 关）</h2>
            <p>{{ currentGradeInfo.focus }}</p>
          </div>
          <div class="os1-inline-actions">
            <div class="os2-drawer-tabs" role="tablist" aria-label="切换年级">
              <button
                v-for="g in ([4, 5, 6] as const)"
                :key="g"
                type="button"
                role="tab"
                :aria-selected="activeGrade === g"
                class="os2-drawer-tab"
                :class="{ active: activeGrade === g }"
                @click="emit('selectGrade', g)"
              >
                {{ GRADE_META[g].label }}
              </button>
            </div>
            <button type="button" class="os2-parent-mini-link" @click="emit('enterMathFull')">
              全部 {{ allTotalLevels }} 关选关台 ›
            </button>
          </div>
        </div>

        <div class="os2-four-cards">
          <article class="os2-pillar cyan compact">
            <div class="os2-pillar-art"><TabletIcons name="balance" :size="92" /></div>
            <h3 class="os2-pillar-title">魔法天平屋</h3>
            <div class="os2-pillar-stats">
              <p>进度：<strong class="stat-cyan">{{ balDone }}/{{ balanceForGrade.length }} 关</strong></p>
              <div class="os2-stars-row">
                <span v-for="i in 3" :key="i" class="os2-star" :class="{ lit: i <= getStarsLit(balDone, balanceForGrade.length) }">★</span>
              </div>
            </div>
            <button type="button" class="os2-chamfer-btn cyan" @click="emit('openBalanceQuick')">
              去玩天平
            </button>
          </article>

          <article class="os2-pillar violet compact">
            <div class="os2-pillar-art"><TabletIcons name="potion" :size="92" /></div>
            <h3 class="os2-pillar-title">魔药拆拼台</h3>
            <div class="os2-pillar-stats">
              <p>进度：<strong class="stat-violet">{{ potDone }}/{{ potionForGrade.length }} 关</strong></p>
              <div class="os2-stars-row">
                <span v-for="i in 3" :key="i" class="os2-star" :class="{ lit: i <= getStarsLit(potDone, potionForGrade.length) }">★</span>
              </div>
            </div>
            <button type="button" class="os2-chamfer-btn violet" @click="emit('openPotionQuick')">
              去调魔药
            </button>
          </article>

          <article class="os2-pillar mint compact">
            <div class="os2-pillar-art"><TabletIcons name="geometry" :size="92" /></div>
            <h3 class="os2-pillar-title">空间割补屋</h3>
            <div class="os2-pillar-stats">
              <p>进度：<strong class="stat-mint">{{ geoDone }}/{{ geometryForGrade.length }} 关</strong></p>
              <div class="os2-stars-row">
                <span v-for="i in 3" :key="i" class="os2-star" :class="{ lit: i <= getStarsLit(geoDone, geometryForGrade.length) }">★</span>
              </div>
            </div>
            <button type="button" class="os2-chamfer-btn mint" @click="emit('openGeometryQuick')">
              去玩割补
            </button>
          </article>

          <article class="os2-pillar amber compact">
            <div class="os2-pillar-art"><TabletIcons name="logic" :size="92" /></div>
            <h3 class="os2-pillar-title">逻辑侦探社</h3>
            <div class="os2-pillar-stats">
              <p>进度：<strong class="stat-amber">{{ logDone }}/{{ logicForGrade.length }} 关</strong></p>
              <div class="os2-stars-row">
                <span v-for="i in 3" :key="i" class="os2-star" :class="{ lit: i <= getStarsLit(logDone, logicForGrade.length) }">★</span>
              </div>
            </div>
            <button type="button" class="os2-chamfer-btn amber" @click="emit('openLogicQuick')">
              去破案
            </button>
          </article>
        </div>

        <div class="os1-live-strip light">
          <div class="os1-live-pills">
            <strong>📄 数学整卷错题与 A4 打印</strong>
            <template v-if="mathSummary.status === 'connected'">
              <span class="os1-live-pill">{{ mathSummary.childName }}</span>
              <span class="os1-live-pill">试卷 {{ mathSummary.paperCount }} 份</span>
              <span class="os1-live-pill">待核对 {{ mathSummary.pendingPapers }} 份</span>
              <span class="os1-live-pill">今日到期复习 {{ mathSummary.dueReviews }} 题</span>
            </template>
            <span v-else-if="bootMode === 'offline-cached'" class="os1-live-pill">
              离线模式 · 恢复联网后可同步查看
            </span>
            <span v-else class="os1-live-pill">拍卷上传 · 叠框核对 · 错题间隔复习 · 清洁 A4 打印</span>
          </div>
          <a
            class="os2-parent-mini-link"
            :href="state.subjectLinks.mathMistakes"
            @click.prevent="emit('openSubmodule', state.subjectLinks.mathMistakes, '数学整卷错题本')"
          >
            进入数学错题本 →
          </a>
        </div>
      </section>

      <!-- TAB 4：英语（页内切换 + 同源实时进度 + 直达 /english/ 完整工作台） -->
      <section v-else-if="railTab === 'english'" class="os1-white-stage" aria-label="英语成长岛桌面面板">
        <div class="os1-white-head">
          <div>
            <h2>🎧 英语成长岛 · 课本听读与词句乐园</h2>
            <p>同步 4A 课本原版音频与原页、逐词高亮阅读、4 款词句游戏与艾宾浩斯复习</p>
          </div>
          <a
            class="os2-chamfer-btn cyan"
            style="min-width: auto; padding: 9px 22px;"
            :href="state.subjectLinks.english"
            @click.prevent="emit('openSubmodule', state.subjectLinks.english, '英语成长岛')"
          >
            进入完整英语岛 →
          </a>
        </div>

        <div class="os1-live-strip light">
          <div class="os1-live-pills">
            <strong>☁️ 云端英语学习状态</strong>
            <template v-if="englishSummary.status === 'connected'">
              <span class="os1-live-pill">👧 {{ englishSummary.childName }}</span>
              <span class="os1-live-pill">近 7 天任务 {{ englishSummary.weekTasks }} 次</span>
              <span class="os1-live-pill">测验达标 {{ englishSummary.masteredLessons }} 课</span>
              <span class="os1-live-pill">待巩固错题 {{ englishSummary.dueReviews }} 题</span>
            </template>
            <span v-else-if="englishSummary.status === 'loading'" class="os1-live-pill">
              正在同步云端英语状态…
            </span>
            <span v-else class="os1-live-pill">
              当前离线 · 英语成长岛恢复联网后可用
            </span>
          </div>
          <a
            class="os2-parent-mini-link"
            :href="joinSubjectHash(state.subjectLinks.english, '#/review')"
            @click.prevent="emit('openSubmodule', joinSubjectHash(state.subjectLinks.english, '#/review'), '英语错题巩固')"
          >
            错题巩固 →
          </a>
        </div>

        <div class="os1-inline-three">
          <a
            class="os2-pillar cyan compact"
            :href="joinSubjectHash(state.subjectLinks.english, '#/curriculum')"
            @click.prevent="emit('openSubmodule', joinSubjectHash(state.subjectLinks.english, '#/curriculum'), '4A 校内同步课本')"
          >
            <div class="os2-pillar-art"><TabletIcons name="english" :size="96" /></div>
            <h3 class="os2-pillar-title">4A 校内同步课本</h3>
            <div class="os2-pillar-stats">
              <p>听原版音轨 → 读课本原页 → 测验</p>
              <p>四单元十六课随心切换</p>
            </div>
            <span class="os2-chamfer-btn cyan">去听课本 →</span>
          </a>

          <a
            class="os2-pillar violet compact"
            :href="joinSubjectHash(state.subjectLinks.english, '#/reading')"
            @click.prevent="emit('openSubmodule', joinSubjectHash(state.subjectLinks.english, '#/reading'), '英语阅读书架')"
          >
            <div class="os2-pillar-art"><TabletIcons name="report" :size="96" /></div>
            <h3 class="os2-pillar-title">英语阅读书架</h3>
            <div class="os2-pillar-stats">
              <p>12 本逐词高亮分级绘本（L1–L6）+ 牛津树书库</p>
              <p>
                {{
                  englishSummary.status === 'connected'
                    ? `已打卡 ${englishSummary.readerCompletedCount}/${englishSummary.readerTotalCount} 本 · 每天轻松磨耳朵`
                    : '每天轻松磨耳朵'
                }}
              </p>
            </div>
            <span class="os2-chamfer-btn violet">去看书架 →</span>
          </a>

          <a
            class="os2-pillar amber compact"
            :href="joinSubjectHash(state.subjectLinks.english, '#/games')"
            @click.prevent="emit('openSubmodule', joinSubjectHash(state.subjectLinks.english, '#/games'), '英语游戏乐园')"
          >
            <div class="os2-pillar-art"><TabletIcons name="logic" :size="96" /></div>
            <h3 class="os2-pillar-title">英语游戏乐园</h3>
            <div class="os2-pillar-stats">
              <p>听音识词 · 造句 · 故事排序</p>
              <p>每玩一局再赢 10 颗星</p>
            </div>
            <span class="os2-chamfer-btn amber">去玩游戏 →</span>
          </a>
        </div>
      </section>

      <!-- TAB 5：成长档案（页内切换！汇聚语数外三科成长总览） -->
      <section v-else class="os1-white-stage" aria-label="成长档案桌面面板">
        <div class="os1-white-head">
          <div>
            <h2>📊 {{ state.childName }}的成长档案 · 语数外全景记录</h2>
            <p>
              数学思维 {{ allDoneLevels }}/{{ allTotalLevels }} 关 · 语文精读 {{ validChineseCompletedCount }}/{{ CHINESE_STORIES.length }} 篇 · 收藏金句 {{ state.chinese.favoriteSentences.length }} 条 · 累计 {{ state.totalStars }} 颗星星
            </p>
          </div>
          <div class="os1-inline-actions">
            <a
              class="os2-parent-mini-link"
              :href="state.subjectLinks.mathMistakes"
              @click.prevent="emit('openSubmodule', state.subjectLinks.mathMistakes, '数学整卷错题本')"
            >
              📄 数学错题与打印 →
            </a>
            <button type="button" class="os2-parent-mini-link" @click="emit('openParentCorner')">
              ⚙️ 家庭与账号中心
            </button>
          </div>
        </div>

        <div class="os1-live-strip light">
          <div class="os1-live-pills">
            <strong>🌐 全科同步进度</strong>
            <span class="os1-live-pill">
              📖 语文：已读 {{ validChineseCompletedCount }}/{{ CHINESE_STORIES.length }} 篇 / 金句 {{ state.chinese.favoriteSentences.length }} 条
            </span>
            <span class="os1-live-pill">
              🎧 英语：{{
                englishSummary.status === 'connected'
                  ? `${englishSummary.childName} · 4A 达标 ${englishSummary.masteredLessons}/16 · 绘本 ${englishSummary.readerCompletedCount}/${englishSummary.readerTotalCount} · 待巩固 ${englishSummary.dueReviews} 题`
                  : englishSummary.status === 'loading'
                    ? '正在同步…'
                    : '离线模式 · 恢复联网后同步'
              }}
            </span>
            <span class="os1-live-pill">
              📄 数学错题：{{
                mathSummary.status === 'connected'
                  ? `${mathSummary.childName} · 待核对${mathSummary.pendingPapers}份 · 到期复习${mathSummary.dueReviews}题`
                  : mathSummary.status === 'loading'
                    ? '正在同步…'
                    : '离线模式 · 恢复联网后同步'
              }}
            </span>
          </div>
        </div>

        <div class="report-metrics compact-metrics">
          <div class="os2-metric-tile amber">
            <small>⭐ 累计星星</small>
            <strong>{{ state.totalStars }}</strong>
          </div>
          <div class="os2-metric-tile emerald">
            <small>📅 同行天数</small>
            <strong>{{ state.dailyPlayDates.length }} 天</strong>
          </div>
          <div class="os2-metric-tile sky">
            <small>🎯 已通关数</small>
            <strong>{{ allDoneLevels }} / {{ allTotalLevels }}</strong>
          </div>
          <div class="os2-metric-tile violet">
            <small>👩‍🏫 小老师局数</small>
            <strong>{{ state.teacherRoundsCompleted }} 次</strong>
          </div>
        </div>

        <section class="activity-strip-card" aria-labelledby="portal-activity-heading">
          <div class="activity-strip-head">
            <h3 id="portal-activity-heading" class="activity-strip-title">🗓️ 近 14 天四科同行足迹</h3>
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

        <div class="os1-inline-three">
          <article
            v-for="(item, idx) in gradeSummaries"
            :key="item.grade"
            class="os2-pillar report-pillar compact"
            :class="idx === 0 ? 'cyan' : idx === 1 ? 'violet' : 'amber'"
          >
            <div class="report-pillar-head">
              <div>
                <h3 style="margin: 0; font-size: 1.12rem; font-weight: 900;">{{ item.meta.label }}思维阶梯</h3>
                <small>{{ item.done }} / {{ item.total }} 关</small>
              </div>
              <span class="pill-badge star">{{ item.percent }}%</span>
            </div>
            <div class="os1-mini-breakdown">
              <span>⚖️ 天平 {{ item.balText }}</span>
              <span>🧪 魔药 {{ item.potText }}</span>
              <span>📐 空间 {{ item.geoText }}</span>
              <span>🕵️ 逻辑 {{ item.logText }}</span>
            </div>
            <div class="progress-bar-track" style="position: relative; z-index: 1;">
              <div class="progress-bar-fill" :style="{ width: item.percent + '%' }"></div>
            </div>
            <div class="report-chinese-mini">
              <span>📖 语文精读 {{ item.chinese.doneCount }}/{{ item.chinese.totalCount }} 篇 · 金句 {{ item.chinese.favoriteCount }}/{{ item.chinese.totalSentences }} 条</span>
            </div>
            <div class="report-card-actions">
              <button
                type="button"
                class="os2-chamfer-btn"
                :class="idx === 0 ? 'cyan' : idx === 1 ? 'violet' : 'amber'"
                @click="emit('selectGrade', item.grade); setRail('math')"
              >
                去玩数学
              </button>
              <button
                type="button"
                class="btn btn-soft report-secondary-btn"
                @click="emit('selectGrade', item.grade); setRail('chinese')"
              >
                去读语文
              </button>
            </div>
          </article>
        </div>
      </section>
    </main>

    <!-- 参考图 1 底部：5 枚糖果渐变 3D 应用 Dock -->
    <footer class="os1-dock" aria-label="快捷应用栏">
      <button type="button" class="os1-dock-item" @click="setRail('math')">
        <span class="os1-dock-tile orange">
          <TabletIcons name="dock-math" :size="46" />
        </span>
        <span class="os1-dock-label">数学思维</span>
      </button>

      <button type="button" class="os1-dock-item" @click="emit('openTeacherMode')">
        <span class="os1-dock-tile purple">
          <TabletIcons name="dock-teacher" :size="46" />
        </span>
        <span class="os1-dock-label">当小老师</span>
      </button>

      <button type="button" class="os1-dock-item" @click="setRail('chinese')">
        <span class="os1-dock-tile green">
          <TabletIcons name="dock-chinese" :size="46" />
        </span>
        <span class="os1-dock-label">语文阅读</span>
      </button>

      <a
        class="os1-dock-item"
        :href="state.subjectLinks.english"
        @click.prevent="emit('openSubmodule', state.subjectLinks.english, '英语成长岛')"
      >
        <span class="os1-dock-tile coral">
          <TabletIcons name="dock-english" :size="46" />
        </span>
        <span class="os1-dock-label">英语听读</span>
      </a>

      <button type="button" class="os1-dock-item" @click="setRail('report')">
        <span class="os1-dock-tile sky">
          <TabletIcons name="dock-report" :size="46" />
        </span>
        <span class="os1-dock-label">成长档案</span>
      </button>
    </footer>
  </div>
</template>
