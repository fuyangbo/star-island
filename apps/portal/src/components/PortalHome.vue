<script setup lang="ts">
import { computed, defineAsyncComponent, h, ref } from 'vue';
import {
  getCatalogStoriesForGrade,
  getRecommendedCatalogStory
} from '../data/chineseCatalog';
import {
  GRADE_META,
  TOTAL_LEVEL_COUNT,
  getCatalogForGrade
} from '../data/levelsCatalog';
import {
  buildRecentActivityDays,
  buildTodayFirstStep,
  getRecommendedMathLevel
} from '../engine/portalInsights';
import { getLocalDateKey } from '../store/progressStore';
import type { GradeLevel, StarIslandState, WorkshopId } from '../types/game';
import type { BootMode } from '../utils/authClient';
import {
  joinSubjectHash,
  type EnglishLiveSummary,
  type MathLiveSummary
} from '../utils/crossSubjectApi';
import TabletIcons from './TabletIcons.vue';

// 非首屏面板按需分包；加载中给出轻量占位，避免整块空白闪烁
function createPanelLoading(label: string) {
  return () =>
    h(
      'section',
      { class: 'os1-white-stage panel-loading', role: 'status', 'aria-live': 'polite' },
      [h('p', { class: 'panel-loading-text' }, label)]
    );
}

const ChineseStudio = defineAsyncComponent({
  loader: () => import('./ChineseStudio.vue'),
  loadingComponent: createPanelLoading('正在翻开语文成长岛…'),
  delay: 120
});
const GrowthReportView = defineAsyncComponent({
  loader: () => import('./GrowthReportView.vue'),
  loadingComponent: createPanelLoading('正在整理成长档案…'),
  delay: 120
});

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
  saveSentenceImitation: [payload: { title: string; text: string }];
  removeSentenceImitation: [title: string];
  retryOnline: [];
  retrySync: [];
  openSubmodule: [href: string, label: string];
}>();

const quoteIdx = ref(0);
const autoOpenChineseStory = ref<string | null>(null);

const recommendedChineseStory = computed(() =>
  getRecommendedCatalogStory(props.activeGrade, props.state.chinese.completedStoryIds)
);
const chineseGradeStories = computed(() => getCatalogStoriesForGrade(props.activeGrade));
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

const balanceForGrade = computed(() => getCatalogForGrade('balance', props.activeGrade));
const potionForGrade = computed(() => getCatalogForGrade('potion', props.activeGrade));
const geometryForGrade = computed(() => getCatalogForGrade('geometry', props.activeGrade));
const logicForGrade = computed(() => getCatalogForGrade('logic', props.activeGrade));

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

const allTotalLevels = TOTAL_LEVEL_COUNT;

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

const playedToday = computed(() => {
  const todayKey = getLocalDateKey();
  return Object.values(props.state.completedLevels).some(
    (rec) => typeof rec.completedAt === 'string' && rec.completedAt.startsWith(todayKey)
  );
});

const todayLabel = computed(() => getLocalDateKey().replace(/-/g, '/'));

const dueMathReviews = computed(() =>
  props.mathSummary.status === 'connected' ? props.mathSummary.dueReviews : 0
);

/** 今日第一步：到期错题 > 高频错因靶向工坊 > 未完成语文精读 > 推荐数学关卡 */
const firstStep = computed(() =>
  buildTodayFirstStep({
    grade: props.activeGrade,
    completedLevels: props.state.completedLevels,
    completedStoryIds: props.state.chinese.completedStoryIds,
    readingDates: props.state.chinese.readingDates,
    dueMathReviews: dueMathReviews.value,
    topErrorReasons:
      props.mathSummary.status === 'connected' ? props.mathSummary.topErrorReasons : [],
    mathMistakesHref: props.state.subjectLinks.mathMistakes
  })
);

function runFirstStep() {
  const target = firstStep.value.target;
  if (target.type === 'submodule') {
    emit('openSubmodule', target.href, target.label);
    return;
  }
  if (target.type === 'math-level') {
    emit('openMathLevel', target.workshopId, target.levelId);
    return;
  }
  autoOpenChineseStory.value = target.storyId;
  setRail('chinese');
}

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

    <!-- 今日第一步：单一主行动，一键直达 -->
    <section
      v-if="railTab === 'ai'"
      class="os1-first-step"
      :class="`kind-${firstStep.kind}`"
      aria-labelledby="portal-first-step-title"
    >
      <span class="os1-first-step-emblem" aria-hidden="true">{{ firstStep.emoji }}</span>
      <div class="os1-first-step-copy">
        <p class="os1-first-step-kicker">今日第一步 · 约 {{ firstStep.estimateLabel }}</p>
        <h2 id="portal-first-step-title" class="os1-first-step-title">{{ firstStep.title }}</h2>
        <p class="os1-first-step-detail">{{ firstStep.detail }}</p>
      </div>
      <button type="button" class="os1-first-step-cta" @click="runFirstStep">
        {{ firstStep.actionLabel }} →
      </button>
    </section>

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
              v-if="mathSummary.status === 'connected' && firstStep.kind !== 'math-review' && (mathSummary.dueReviews > 0 || mathSummary.pendingPapers > 0)"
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
        @save-sentence-imitation="(payload) => emit('saveSentenceImitation', payload)"
        @remove-sentence-imitation="(title) => emit('removeSentenceImitation', title)"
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

      <!-- TAB 5：成长档案（直接复用异步 GrowthReportView，统一 props 与数据流） -->
      <GrowthReportView
        v-else
        embedded
        :state="state"
        :english-summary="englishSummary"
        :math-summary="mathSummary"
        :offline-mode="bootMode === 'offline-cached'"
        @open-grade-math="(grade) => { emit('selectGrade', grade); setRail('math'); }"
        @open-grade-chinese="(grade) => { emit('selectGrade', grade); setRail('chinese'); }"
        @open-parent-corner="emit('openParentCorner')"
        @toggle-eye-care="emit('toggleEyeCare')"
        @toggle-sound="emit('toggleSound')"
        @open-submodule="(href, label) => emit('openSubmodule', href, label)"
      />
    </main>

    <!-- 底部 Dock：收敛为 4 个跨端大入口（小老师在桌面磁贴、成长档案在左侧栏，不再重复） -->
    <footer class="os1-dock" aria-label="四大学习入口">
      <button type="button" class="os1-dock-item" @click="setRail('math')">
        <span class="os1-dock-tile orange">
          <TabletIcons name="dock-math" :size="46" />
        </span>
        <span class="os1-dock-label">数学思维</span>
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

      <a
        class="os1-dock-item"
        :href="state.subjectLinks.mathMistakes"
        @click.prevent="emit('openSubmodule', state.subjectLinks.mathMistakes, '数学整卷错题本')"
      >
        <span class="os1-dock-tile sky">
          <TabletIcons name="dock-report" :size="46" />
        </span>
        <span class="os1-dock-label">数学错题本</span>
      </a>
    </footer>
  </div>
</template>
