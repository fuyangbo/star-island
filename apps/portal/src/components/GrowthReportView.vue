<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue';
import { CHINESE_STORY_CATALOG } from '../data/chineseCatalog';
import {
  GRADE_META,
  TOTAL_LEVEL_COUNT,
  getCatalogForGrade
} from '../data/levelsCatalog';
import {
  CURRICULUM_LEVEL_COUNT,
  getCurriculumCatalogForGrade
} from '../data/curriculumCatalog';
import {
  buildCrossSubjectDiagnosis,
  type DiagnosisSeverity,
  type DiagnosisSubject
} from '../engine/crossSubjectDiagnosis';
import {
  ACTIVITY_SUBJECT_LABELS,
  buildChineseGradeSummaries,
  buildRecentActivityDays,
  buildWeeklyGrowthSummary,
  countValidCompletedStories,
  type RecentActivityDay
} from '../engine/portalInsights';
import { getBeijingWeekdayKey } from '../data/weeklyPlanTemplates';
import { getBeijingDateKey } from '../../../../packages/shared/src/focusTimer';
import {
  OVERLAY_BASE_Z_INDEX,
  isTopOverlay,
  popOverlay,
  pushOverlay
} from '../../../../packages/shared/src/overlayStack';
import { readStudyMinutesHistory } from '../../../../packages/shared/src/screenGuard';
import type { GradeLevel, StarIslandState } from '../types/game';
import type {
  EnglishConnectedSummary,
  EnglishLiveSummary,
  MathLiveSummary
} from '../utils/crossSubjectApi';
import {
  computeWeeklyGoalsAndBadges,
  getRecentBeijingDateKeys
} from '../utils/weeklyGoalsAndBadges';
import {
  downloadGrowthCardPng,
  renderGrowthCardDataUrl,
  type GrowthCardPosterPayload
} from '../utils/growthCardCanvas';
import {
  buildWechatWeeklyBrief,
  copyTextToClipboard
} from '../utils/parentReportBackup';
import { formatMentalMathDuration } from '../engine/mentalMathEngine';
import Grade4HeatmapSection from './Grade4HeatmapSection.vue';
import TabletIcons from './TabletIcons.vue';
import '../styles/mobile-fullscreen-v15.css';

const props = defineProps<{
  state: StarIslandState;
  activeChildId?: string;
  englishSummary?: EnglishLiveSummary;
  mathSummary?: MathLiveSummary;
  totalStars?: number;
  offlineMode?: boolean;
  /** 内嵌到学习机桌面「成长档案」标签页（隐藏独立顶栏，复用桌面左栏与页头） */
  embedded?: boolean;
}>();

const emit = defineEmits<{
  backHome: [];
  openGradeMath: [grade: GradeLevel];
  openGradeChinese: [grade: GradeLevel];
  openParentCorner: [];
  toggleEyeCare: [];
  toggleSound: [];
  openSubmodule: [href: string, label: string];
  navigateTarget: [target: string];
  navigateHeatmapTarget: [targetAction: string];
}>();

const totalLevels = TOTAL_LEVEL_COUNT + CURRICULUM_LEVEL_COUNT;
const totalChineseStories = CHINESE_STORY_CATALOG.length;

/** 与分母 totalLevels / 分年级进度条保持 100% 同一口径（严格排除 tape-*、dec-*、area-*、eq-*、calc-*、frac-*、gsp-*、numdiv-*、think-*、spatial-*、angcalc-*、mulchart-* 与口算等独立拓展关） */
const CORE_MATH_LEVEL_ID_SET = new Set<string>(
  ([4, 5, 6] as const).flatMap((g) => [
    ...getCurriculumCatalogForGrade(g).map((l) => l.id),
    ...getCatalogForGrade('balance', g).map((l) => l.id),
    ...getCatalogForGrade('potion', g).map((l) => l.id),
    ...getCatalogForGrade('geometry', g).map((l) => l.id),
    ...getCatalogForGrade('logic', g).map((l) => l.id)
  ])
);

const totalDone = computed(
  () =>
    Object.keys(props.state.completedLevels).filter(
      (id) =>
        !id.startsWith('tape-') &&
        !id.startsWith('dec-') &&
        !id.startsWith('area-') &&
        !id.startsWith('eq-') &&
        !id.startsWith('calc-') &&
        !id.startsWith('frac-') &&
        !id.startsWith('gsp-') &&
        !id.startsWith('numdiv-') &&
        !id.startsWith('think-') &&
        !id.startsWith('spatial-') &&
        !id.startsWith('angcalc-') &&
        !id.startsWith('mulchart-') &&
        CORE_MATH_LEVEL_ID_SET.has(id)
    ).length
);

const DECIMAL_VERTICAL_TOTAL = 15;
const AREA_CUTOUT_TOTAL = 12;
const EQUATION_BALANCE_TOTAL = 15;
const SMART_CALC_TOTAL = 18;
const FRACTION_DECIMAL_TOTAL = 16;
const GEOMETRY_SPACE_TOTAL = 20;
const NUMBER_DIVISION_TOTAL = 16;
const THINKING_MODELS_TOTAL = 15;
const SPATIAL_STRATEGY_TOTAL = 15;
const ANGLE_CALC_TOTAL = 15;
const MUL_CHART_TOTAL = 15;
const GARDEN_CLOZE_TOTAL = 48;
const CLASSIC_BOOKS_TOTAL = 36;
const CLASSICAL_TEXT_TOTAL = 10;
const RECITE_CALENDAR_TOTAL = 16;
const CULTURE_CARD_TOTAL = 24;
const decimalDoneCount = computed(
  () => Object.keys(props.state.completedLevels).filter((id) => id.startsWith('dec-')).length
);
const areaDoneCount = computed(
  () => Object.keys(props.state.completedLevels).filter((id) => id.startsWith('area-')).length
);
const equationDoneCount = computed(
  () => Object.keys(props.state.completedLevels).filter((id) => id.startsWith('eq-')).length
);
const smartCalcDoneCount = computed(
  () => Object.keys(props.state.completedLevels).filter((id) => id.startsWith('calc-')).length
);
const fractionDecimalDoneCount = computed(
  () => Object.keys(props.state.completedLevels).filter((id) => id.startsWith('frac-')).length
);
const geometrySpaceDoneCount = computed(
  () => Object.keys(props.state.completedLevels).filter((id) => id.startsWith('gsp-')).length
);
const numberDivisionDoneCount = computed(
  () => Object.keys(props.state.completedLevels).filter((id) => id.startsWith('numdiv-')).length
);
const thinkingModelsDoneCount = computed(
  () => Object.keys(props.state.completedLevels).filter((id) => id.startsWith('think-')).length
);
const spatialDone = computed(
  () => Object.keys(props.state.completedLevels).filter((id) => id.startsWith('spatial-')).length
);
const angcalcDone = computed(
  () => Object.keys(props.state.completedLevels).filter((id) => id.startsWith('angcalc-')).length
);
const mulChartDone = computed(
  () => Object.keys(props.state.completedLevels).filter((id) => id.startsWith('mulchart-')).length
);
const chineseMockExams = computed(() => props.state.chinese.mockExams ?? []);
const chineseMockExamCount = computed(() => chineseMockExams.value.length);
const chineseMockExamBestScore = computed<number | null>(() => {
  if (chineseMockExams.value.length === 0) return null;
  let best = 0;
  for (const exam of chineseMockExams.value) {
    if (exam.score > best) best = exam.score;
  }
  return best;
});
const gardenClozeMasteredCount = computed(
  () => props.state.chinese.gardenClozeStats?.masteredIds?.length ?? 0
);
const classicBooksMasteredCount = computed(
  () => props.state.chinese.classicBookStats?.masteredIds?.length ?? 0
);
const guidedSessionDaysCount = computed(
  () => props.state.guidedSessionDates?.length ?? 0
);
const charAnnotationStats = computed(() => props.state.chinese.charAnnotationStats);
const charAnnotationSummary = computed(() => {
  const stats = charAnnotationStats.value;
  if (!stats) {
    return { sessions: 0, masteredCount: 0, accuracy: null as number | null };
  }
  const accuracy =
    stats.totalAnswered > 0
      ? Math.min(100, Math.round((stats.totalCorrect / stats.totalAnswered) * 100))
      : null;
  return {
    sessions: stats.sessions,
    masteredCount: stats.masteredIds?.length ?? 0,
    accuracy
  };
});
const mistakeClearDates = computed(() => props.state.mistakeClearDates ?? []);
const crossOverview = computed(() => ({
  english: props.englishSummary ?? null,
  math: props.mathSummary ?? null
}));
const classicalDoneCount = computed(() => props.state.chinese.classicalIds?.length ?? 0);
const cultureDoneCount = computed(() => props.state.cultureCardIds?.length ?? 0);
const sentenceCraftSummary = computed(() => {
  const stats = props.state.chinese.sentenceCraftStats;
  if (!stats || stats.sessions <= 0) {
    return { sessions: 0, accuracy: null as number | null };
  }
  const accuracy =
    stats.totalAnswered > 0
      ? Math.min(100, Math.round((stats.totalCorrect / stats.totalAnswered) * 100))
      : 0;
  return { sessions: stats.sessions, accuracy };
});
const reciteCalendarSummary = computed(() => {
  const map = props.state.chinese.reciteReviewMap ?? {};
  const entries = Object.values(map).filter((e) => e && e.reviewCount > 0);
  const mastered = entries.filter((e) => e.stage >= 5).length;
  return { started: entries.length, mastered };
});

/* ==================== v13 近 7 天三端学习时长趋势图（北京时间） ==================== */
const WEEKDAY_SHORT_MAP: Record<string, string> = {
  '1': '周一',
  '2': '周二',
  '3': '周三',
  '4': '周四',
  '5': '周五',
  '6': '周六',
  '7': '周日'
};

const studyTrend7 = computed(() => {
  const keys = getRecentBeijingDateKeys(7);
  const cloudMap = props.state.studyMinutesByDate ?? {};
  const localMap = readStudyMinutesHistory(props.activeChildId || 'guest');
  const limitMinutes = props.state.screenGuard?.dailyLimitMinutes ?? 45;

  const days = keys.map((dateKey, idx) => {
    const cloudVal = Object.hasOwn(cloudMap, dateKey) ? Number(cloudMap[dateKey]) || 0 : 0;
    const localVal = Object.hasOwn(localMap, dateKey) ? Number(localMap[dateKey]) || 0 : 0;
    const minutes = Math.max(0, Math.min(480, Math.trunc(Math.max(cloudVal, localVal))));
    const wdKey = getBeijingWeekdayKey(dateKey);
    const weekday = WEEKDAY_SHORT_MAP[wdKey] ?? dateKey.slice(5);
    const isToday = idx === keys.length - 1;
    return {
      dateKey,
      shortDate: dateKey.slice(5).replace('-', '/'),
      weekday,
      axisLabel: isToday ? '今天' : weekday,
      isToday,
      minutes,
      withinLimit: minutes <= limitMinutes
    };
  });

  const totalMinutes = days.reduce((sum, d) => sum + d.minutes, 0);
  const avgMinutes = Math.round(totalMinutes / 7);
  const maxMinutes = Math.max(20, ...days.map((d) => d.minutes));
  const activeDays = days.filter((d) => d.minutes > 0).length;
  const overLimitDays = days.filter((d) => d.minutes > limitMinutes).length;
  const eyeCareBadgeText =
    totalMinutes === 0
      ? '开启陪伴 · 护眼定时守护中'
      : overLimitDays === 0
        ? '🌿 每日适度用眼 · 护眼全达标'
        : `🌿 近 7 天 ${7 - overLimitDays}/7 天护眼达标`;

  return {
    days: days.map((d) => ({
      ...d,
      heightPct: d.minutes > 0 ? Math.max(12, Math.round((d.minutes / maxMinutes) * 100)) : 6
    })),
    totalMinutes,
    avgMinutes,
    activeDays,
    limitMinutes,
    eyeCareBadgeText
  };
});

/* ==================== v13 高清成长纪念卡 PNG 预览与下载（全屏/大画布覆盖视图） ==================== */
const growthCardOpen = ref(false);
const growthCardPanelRef = ref<HTMLElement | null>(null);
const growthCardCloseBtnRef = ref<HTMLButtonElement | null>(null);
const POSTER_OVERLAY_ID = 'portal-growth-poster';
const overlayZIndex = ref(OVERLAY_BASE_Z_INDEX);
let isPosterKeyListening = false;
let posterPreviousFocus: HTMLElement | null = null;
const growthCardDataUrl = ref<string>('');
const growthCardGenerating = ref(false);
const growthCardError = ref('');

function lockPosterBodyScroll(): void {
  overlayZIndex.value = pushOverlay(POSTER_OVERLAY_ID);
}

function unlockPosterBodyScroll(): void {
  popOverlay(POSTER_OVERLAY_ID);
}

function handlePosterKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && growthCardOpen.value && isTopOverlay(POSTER_OVERLAY_ID)) {
    event.preventDefault();
    closeGrowthCardPreview();
  }
}

function attachPosterKeyListener(): void {
  if (typeof window === 'undefined' || isPosterKeyListening) return;
  window.addEventListener('keydown', handlePosterKeyDown);
  isPosterKeyListening = true;
}

function detachPosterKeyListener(): void {
  if (typeof window === 'undefined' || !isPosterKeyListening) return;
  window.removeEventListener('keydown', handlePosterKeyDown);
  isPosterKeyListening = false;
}

function resolveAlpacaStyleLabel(): string {
  const backdrop = props.state.alpacaRoom?.equipped?.backdrop;
  if (backdrop === 'backdrop-sun-garden') return '暖阳花园 · 羊驼小屋';
  if (backdrop === 'backdrop-star-library') return '星光图书馆 · 羊驼小屋';
  return '薄荷书房 · 羊驼小屋';
}

function buildGrowthCardPayload(): GrowthCardPosterPayload {
  const now = new Date();
  const dateRangeLabel = `${now.getFullYear()}年${now.getMonth() + 1}月 · ${weekRangeLabel.value}`;
  const englishSummaryText =
    props.englishSummary?.status === 'connected'
      ? `本周 ${props.englishSummary.weekTasks} 次 · 课内达标 ${props.englishSummary.masteredLessons} 课 · 绘本 ${props.englishSummary.readerCompletedCount} 本`
      : '课本听读与生词宝盒持续打卡中';
  const unlockedBadges = weeklyReport.value.badges
    .filter((b) => b.unlocked)
    .map((b) => `${b.emoji} ${b.title}`)
    .slice(0, 4);
  const highlightBadges =
    unlockedBadges.length > 0
      ? unlockedBadges
      : [`${weekly.value.badge.emoji} ${weekly.value.badge.title}`];

  return {
    childName: props.state.childName,
    gradeLabel: GRADE_META[props.state.currentGrade].label,
    dateRangeLabel,
    totalStars: props.totalStars ?? props.state.totalStars,
    weekStudyMinutes: studyTrend7.value.totalMinutes,
    dailyMinutes7: studyTrend7.value.days.map((d) => ({
      date: d.dateKey,
      label: d.axisLabel,
      minutes: d.minutes
    })),
    mathSummary: `主线 ${totalDone.value}/${totalLevels} 关 · 分小 ${fractionDecimalDoneCount.value}/${FRACTION_DECIMAL_TOTAL} · 图形 ${geometrySpaceDoneCount.value}/${GEOMETRY_SPACE_TOTAL}`,
    chineseSummary: `精读 ${validChineseCompletedCount.value} 课 · 背诵日历 ${reciteCalendarSummary.value.started}/${RECITE_CALENDAR_TOTAL} · 句式 ${sentenceCraftSummary.value.sessions} 轮`,
    englishSummary: englishSummaryText,
    cultureAndScienceSummary: `科学 ${v10Summary.value.scienceCardsMasteredCount}/${v10Summary.value.scienceCardsTotal} 卡 · 文化地理 ${cultureDoneCount.value}/${CULTURE_CARD_TOTAL} 卡`,
    alpacaStyleLabel: resolveAlpacaStyleLabel(),
    highlightBadges,
    parentPraise: diagnosis.value.parentPraise
  };
}

async function openGrowthCardPreview() {
  growthCardError.value = '';
  growthCardGenerating.value = true;
  if (!growthCardOpen.value) {
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      posterPreviousFocus = document.activeElement;
    }
    growthCardOpen.value = true;
    lockPosterBodyScroll();
    attachPosterKeyListener();
    void nextTick(() => {
      (growthCardCloseBtnRef.value ?? growthCardPanelRef.value)?.focus({ preventScroll: true });
    });
  }
  try {
    growthCardDataUrl.value = await renderGrowthCardDataUrl(
      buildGrowthCardPayload(),
      '/icon-192.png'
    );
  } catch (err) {
    growthCardError.value =
      err instanceof Error && err.message ? err.message : '生成高清纪念图失败，请稍后重试。';
  } finally {
    growthCardGenerating.value = false;
  }
}

function closeGrowthCardPreview() {
  growthCardOpen.value = false;
  detachPosterKeyListener();
  unlockPosterBodyScroll();
  if (posterPreviousFocus && typeof posterPreviousFocus.focus === 'function') {
    posterPreviousFocus.focus({ preventScroll: true });
  }
  posterPreviousFocus = null;
}

function handleDownloadGrowthCardPng() {
  if (!growthCardDataUrl.value) return;
  const safeChild = (props.state.childName || '小羊驼').trim();
  const datePart = getBeijingDateKey();
  downloadGrowthCardPng(growthCardDataUrl.value, `羊驼学习机-${safeChild}-成长纪念卡-${datePart}.png`);
}
const wordClinicSummary = computed(() => {
  const stats = props.state.chinese.wordClinicStats;
  if (!stats || stats.sessions <= 0) {
    return { sessions: 0, accuracy: null as number | null };
  }
  const accuracy =
    stats.totalAnswered > 0
      ? Math.min(100, Math.round((stats.totalCorrect / stats.totalAnswered) * 100))
      : 0;
  return { sessions: stats.sessions, accuracy };
});
const recentRedeemedWishes = computed(() =>
  (props.state.wishRewards?.redemptions ?? [])
    .filter((item) => item.status === 'redeemed')
    .slice(0, 6)
);
const essayDraftCount = computed(() => props.state.chinese.essayDrafts?.length ?? 0);

const diagnosis = computed(() =>
  buildCrossSubjectDiagnosis({
    state: props.state,
    mathSummary: props.mathSummary,
    englishSummary: props.englishSummary
  })
);

function diagnosisSubjectLabel(subject: DiagnosisSubject): string {
  switch (subject) {
    case 'math':
      return '数学';
    case 'chinese':
      return '语文';
    case 'english':
      return '英语';
    case 'science':
      return '科学';
  }
}

function diagnosisSeverityLabel(severity: DiagnosisSeverity): string {
  if (severity === 'high') return '优先攻克';
  if (severity === 'medium') return '建议巩固';
  return '冲刺衔接';
}

const englishDates = computed(() =>
  props.englishSummary?.status === 'connected' ? props.englishSummary.activityDates : []
);
const mathReviewDates = computed(() =>
  props.mathSummary?.status === 'connected' ? props.mathSummary.recentActivityDates : []
);

const recentActivity = computed(() =>
  buildRecentActivityDays(
    props.state.dailyPlayDates,
    props.state.chinese.readingDates,
    14,
    new Date(),
    {
      englishDates: englishDates.value,
      mathReviewDates: mathReviewDates.value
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

function percentOf(done: number, total: number): number {
  return total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
}

const gradeSummaries = computed(() => {
  const chineseByGrade = new Map(chineseGradeSummaries.value.map((item) => [item.grade, item]));
  const doneIn = (list: readonly { id: string }[]) =>
    list.filter((l) => Boolean(props.state.completedLevels[l.id])).length;
  return ([4, 5, 6] as const).map((g) => {
    const sync = getCurriculumCatalogForGrade(g);
    const bal = getCatalogForGrade('balance', g);
    const pot = getCatalogForGrade('potion', g);
    const geo = getCatalogForGrade('geometry', g);
    const log = getCatalogForGrade('logic', g);

    const syncDone = doneIn(sync);
    const balDone = doneIn(bal);
    const potDone = doneIn(pot);
    const geoDone = doneIn(geo);
    const logDone = doneIn(log);

    const total = sync.length + bal.length + pot.length + geo.length + log.length;
    const done = syncDone + balDone + potDone + geoDone + logDone;
    return {
      grade: g,
      meta: GRADE_META[g],
      syncDone,
      syncTotal: sync.length,
      balDone,
      balTotal: bal.length,
      potDone,
      potTotal: pot.length,
      geoDone,
      geoTotal: geo.length,
      logDone,
      logTotal: log.length,
      percent: percentOf(done, total),
      chinese: chineseByGrade.get(g)!
    };
  });
});

/* ==================== 本周小勋章 ==================== */
const weekly = computed(() =>
  buildWeeklyGrowthSummary({
    completedLevels: props.state.completedLevels,
    dailyPlayDates: props.state.dailyPlayDates,
    chineseReadingDates: props.state.chinese.readingDates,
    englishDates: englishDates.value,
    mathReviewDates: mathReviewDates.value,
    sentenceImitations: props.state.chinese.sentenceImitations
  })
);

const weekRangeLabel = computed(
  () =>
    `${weekly.value.weekStartKey.slice(5).replace('-', '/')} – ${weekly.value.weekEndKey
      .slice(5)
      .replace('-', '/')}`
);

const weekStatChips = computed(() => [
  { label: '学习天数', value: `${weekly.value.activeDays} 天` },
  { label: '新闯关卡', value: `${weekly.value.mathLevelsDone} 关` },
  { label: '数学星星', value: `${weekly.value.mathStars} 颗` },
  { label: '语文阅读', value: `${weekly.value.chineseReadDays} 天` }
]);

/* ==================== 纪念卡（打印 / 另存为 PDF） ==================== */
const chineseStoryTitleById = new Map(CHINESE_STORY_CATALOG.map((story) => [story.id, story.title]));

function clip(text: string, max: number): string {
  const clean = text.trim();
  return clean.length > max ? `${clean.slice(0, max)}…` : clean;
}

const keepsakeNotes = computed(() =>
  Object.entries(props.state.chinese.storyNotes)
    .filter(([, note]) => typeof note === 'string' && note.trim().length > 0)
    .slice(-3)
    .map(([storyId, note]) => ({
      storyId,
      title: chineseStoryTitleById.get(storyId) ?? '语文精读',
      note: clip(note, 120)
    }))
);

const keepsakeImitations = computed(() =>
  Object.entries(props.state.chinese.sentenceImitations ?? {})
    .filter(([, text]) => typeof text === 'string' && text.trim().length > 0)
    .slice(-4)
    .map(([title, text]) => ({ title, text: clip(text, 80) }))
);

function formatEnglishMastery(summary: EnglishConnectedSummary): string {
  if (summary.total4B > 0) {
    return `课内达标 ${summary.masteredLessons}/${summary.totalLessons}（4A ${summary.mastered4A}/${summary.total4A} · 4B ${summary.mastered4B}/${summary.total4B}）`;
  }
  return `课内达标 ${summary.masteredLessons}/${summary.totalLessons}（4A ${summary.mastered4A}/${summary.total4A}）`;
}

const keepsakeEnglishLine = computed(() => {
  const summary = props.englishSummary;
  if (summary?.status === 'connected') {
    return `近 7 天任务 ${summary.weekTasks} 次 · ${formatEnglishMastery(summary)} · 绘本 ${summary.readerCompletedCount}/${summary.readerTotalCount} 本`;
  }
  return '联网后，这里会汇总羊驼英语的听读足迹';
});

const keepsakeReviewLine = computed(() => {
  const summary = props.mathSummary;
  if (summary?.status === 'connected') {
    return `试卷 ${summary.paperCount} 份 · 待核对 ${summary.pendingPapers} 份 · 到期复习 ${summary.dueReviews} 题`;
  }
  return '联网后，这里会汇总数学错题复习的足迹';
});

const keepsakeDateLabel = computed(() => new Date().toLocaleDateString('zh-CN'));

/* ==================== 本周轻目标、口算/专注云端汇总与羊驼勋章墙 ==================== */
const weeklyReport = computed(() =>
  computeWeeklyGoalsAndBadges({
    state: props.state,
    englishSummary: props.englishSummary,
    mathSummary: props.mathSummary
  })
);

const mentalMathBestTimeLabel = computed(() => {
  const sec = weeklyReport.value.activitySummary.mentalMathBestSeconds;
  return sec !== null ? formatMentalMathDuration(sec * 1000) : '待刷新';
});

const keepsakeMentalFocusLine = computed(() => {
  const s = weeklyReport.value.activitySummary;
  const mmPart =
    s.mentalMathTotalRounds > 0
      ? `口算本周 ${s.mentalMathWeekRounds} 局 / 累计 ${s.mentalMathTotalRounds} 局（最佳 ${s.mentalMathBestAccuracy}% · 连对 ${s.mentalMathBestStreak} 题）`
      : '口算热身暂未打卡';
  const focusPart =
    s.focusTotalSessions > 0
      ? `护眼专注本周 ${s.focusWeekSessions} 轮 ${s.focusWeekMinutes} 分钟 / 累计 ${s.focusTotalSessions} 轮 ${s.focusTotalMinutes} 分钟`
      : '护眼专注钟暂未完成整轮';
  return `${mmPart}；${focusPart}`;
});

const v10Summary = computed(() => weeklyReport.value.v10Summary);

const keepsakeV10Line = computed(() => {
  const v = v10Summary.value;
  const mockPart =
    v.mockExamCount > 0 && v.mockExamBestScore !== null
      ? `数学模拟小测 ${v.mockExamCount} 次（最高 ${v.mockExamBestScore} 分）`
      : '数学模拟小测待开启首测';
  const coachPart =
    v.readingCoachMasteredCount > 0
      ? `语文阅读支架已掌握 ${v.readingCoachMasteredCount}/${v.readingCoachTotal} 篇`
      : '语文阅读支架待点亮';
  const drillPart =
    v.languageDrillSessions > 0
      ? `语文基础快练 ${v.languageDrillSessions} 轮（正确率 ${v.languageDrillAccuracy ?? 0}%）`
      : '语文基础快练待开启';
  const sciPart =
    v.scienceCardsMasteredCount > 0
      ? `小学科学图卡已解锁 ${v.scienceCardsMasteredCount}/${v.scienceCardsTotal} 张`
      : '小学科学百科馆待探索';
  return `${mockPart}；${coachPart}；${drillPart}；${sciPart}`;
});

const parentReportPrinting = ref(false);
let isUnmounted = false;
let cleanupParentPrintListeners: (() => void) | null = null;

/* ==================== v17 微信陪学周报一键复制与内联预览 ==================== */
const wechatBriefText = computed(() =>
  buildWechatWeeklyBrief({
    state: props.state,
    crossSubject: crossOverview.value
  })
);
const wechatBriefPreviewOpen = ref(false);
const wechatCopyStatus = ref<'idle' | 'copied' | 'fallback'>('idle');
let wechatCopyTimer: ReturnType<typeof setTimeout> | null = null;

function clearWechatCopyTimer() {
  if (wechatCopyTimer !== null) {
    clearTimeout(wechatCopyTimer);
    wechatCopyTimer = null;
  }
}

async function handleCopyWechatBrief() {
  const ok = await copyTextToClipboard(wechatBriefText.value);
  clearWechatCopyTimer();
  if (ok) {
    wechatCopyStatus.value = 'copied';
    wechatCopyTimer = setTimeout(() => {
      wechatCopyStatus.value = 'idle';
      wechatCopyTimer = null;
    }, 3500);
  } else {
    wechatCopyStatus.value = 'fallback';
    wechatBriefPreviewOpen.value = true;
  }
}

function cleanupParentReportPrintMode() {
  if (cleanupParentPrintListeners) {
    cleanupParentPrintListeners();
    cleanupParentPrintListeners = null;
  }
  if (typeof document !== 'undefined') {
    document.body.classList.remove('is-v11-parent-report-printing');
  }
  parentReportPrinting.value = false;
}

async function printParentWeeklyReport() {
  if (typeof window === 'undefined' || typeof window.print !== 'function') return;
  cleanupParentReportPrintMode();
  parentReportPrinting.value = true;
  await nextTick();
  if (isUnmounted) {
    cleanupParentReportPrintMode();
    return;
  }
  if (typeof document !== 'undefined') {
    document.body.classList.add('is-v11-parent-report-printing');
  }

  const onAfterPrint = () => cleanupParentReportPrintMode();
  const onFocusFallback = () => cleanupParentReportPrintMode();
  const printMql =
    typeof window.matchMedia === 'function' ? window.matchMedia('print') : null;
  const onMediaChange = (event: MediaQueryListEvent) => {
    if (!event.matches) cleanupParentReportPrintMode();
  };

  window.addEventListener('afterprint', onAfterPrint, { once: true });
  window.addEventListener('focus', onFocusFallback, { once: true });
  printMql?.addEventListener?.('change', onMediaChange);
  const fallbackTimer = window.setTimeout(() => {
    cleanupParentReportPrintMode();
  }, 60_000);

  cleanupParentPrintListeners = () => {
    window.clearTimeout(fallbackTimer);
    window.removeEventListener('afterprint', onAfterPrint);
    window.removeEventListener('focus', onFocusFallback);
    printMql?.removeEventListener?.('change', onMediaChange);
  };

  try {
    window.print();
  } catch {
    cleanupParentReportPrintMode();
  }
}

function printKeepsake() {
  cleanupParentReportPrintMode();
  if (typeof window !== 'undefined' && typeof window.print === 'function') {
    window.print();
  }
}

onBeforeUnmount(() => {
  isUnmounted = true;
  clearWechatCopyTimer();
  cleanupParentReportPrintMode();
  detachPosterKeyListener();
  unlockPosterBodyScroll();
  posterPreviousFocus = null;
});
</script>

<template>
  <div :class="embedded ? 'os1-white-stage report-embedded' : 'os2-screen'">
    <header v-if="!embedded" class="os2-topbar" aria-label="成长档案顶部栏">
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

        <a
          class="os2-badge-pill pink"
          :href="state.subjectLinks.mathMistakes"
          @click.prevent="emit('openSubmodule', state.subjectLinks.mathMistakes, '数学整卷错题本')"
        >
          <span class="os2-badge-icon" aria-hidden="true">
            <TabletIcons name="badge-star" :size="34" />
          </span>
          <span>数学错题库 →</span>
        </a>

        <button type="button" class="os2-badge-pill gold" @click="emit('openParentCorner')">
          <span class="os2-badge-icon" aria-hidden="true">
            <TabletIcons name="badge-parent" :size="34" />
          </span>
          <span>家庭与账号中心</span>
        </button>
      </div>
    </header>

    <component
      :is="embedded ? 'div' : 'main'"
      :class="embedded ? 'report-embedded-body' : 'os2-sheet os2-report-sheet'"
      :aria-label="embedded ? undefined : '学习机成长报告内容'"
    >
      <div v-if="embedded" class="os1-white-head">
        <div>
          <h2><span aria-hidden="true">📊</span> {{ state.childName }}的成长档案 · 语数外全景记录</h2>
          <p>
            数学思维 {{ totalDone }}/{{ totalLevels }} 关 · 语文精读 {{ validChineseCompletedCount }}/{{ totalChineseStories }} 篇 · 累计 {{ totalStars ?? state.totalStars }} 颗星星
          </p>
        </div>
        <div class="os1-inline-actions">
          <button
            type="button"
            class="os2-parent-mini-link v17-wechat-inline-btn"
            @click="handleCopyWechatBrief"
          >
            <span aria-hidden="true">{{ wechatCopyStatus === 'copied' ? '✅' : '📋' }}</span>
            {{ wechatCopyStatus === 'copied' ? '已复制微信周报' : '复制微信周报' }}
          </button>
          <a
            class="os2-parent-mini-link"
            :href="state.subjectLinks.mathMistakes"
            @click.prevent="emit('openSubmodule', state.subjectLinks.mathMistakes, '数学整卷错题本')"
          >
            <span aria-hidden="true">📄</span> 数学错题与打印 →
          </a>
          <button type="button" class="os2-parent-mini-link" @click="emit('openParentCorner')">
            <span aria-hidden="true">⚙️</span> 家庭与账号中心
          </button>
        </div>
      </div>

      <!-- 孩子视角的「本周小勋章」轻叙事横幅 -->
      <section
        class="weekly-badge-banner"
        :class="`tone-${weekly.badge.id}`"
        aria-labelledby="weekly-badge-title"
      >
        <span class="weekly-badge-medal" aria-hidden="true">{{ weekly.badge.emoji }}</span>
        <div class="weekly-badge-copy">
          <p class="weekly-badge-kicker">本周小勋章 · {{ weekRangeLabel }}</p>
          <h2 id="weekly-badge-title" class="weekly-badge-title">{{ weekly.badge.title }}</h2>
          <p class="weekly-badge-story">{{ weekly.badge.story }}</p>
          <ul class="weekly-badge-stats" aria-label="本周学习小数据">
            <li v-for="chip in weekStatChips" :key="chip.label">
              <span>{{ chip.label }}</span>
              <strong>{{ chip.value }}</strong>
            </li>
          </ul>
        </div>
        <button type="button" class="weekly-print-btn" @click="printKeepsake">
          <span aria-hidden="true">🖨️</span> 打印 / 保存本周成长纪念卡
        </button>
      </section>

      <!-- 🩺 v11 本周跨科薄弱点 Top 3 诊断处方 + 家长夸夸语 + 下周 3 条建议 + A4 家长周报打印 -->
      <section class="v11-diagnosis-panel" aria-labelledby="v11-diagnosis-heading">
        <div class="v11-diagnosis-head">
          <div class="v11-diagnosis-head-copy">
            <h2 id="v11-diagnosis-heading">🩺 本周跨科薄弱点 Top 3 诊断处方</h2>
            <p>{{ diagnosis.overallSummary }}</p>
          </div>
          <div class="v13-report-head-actions">
            <button
              type="button"
              class="v17-wechat-copy-btn"
              :class="{ 'is-copied': wechatCopyStatus === 'copied' }"
              @click="handleCopyWechatBrief"
            >
              <span aria-hidden="true">{{ wechatCopyStatus === 'copied' ? '✅' : '📋' }}</span>
              {{ wechatCopyStatus === 'copied' ? '已复制，可直接去微信粘贴' : '复制微信周报' }}
            </button>
            <button
              type="button"
              class="v17-wechat-toggle-btn"
              :aria-expanded="wechatBriefPreviewOpen"
              @click="wechatBriefPreviewOpen = !wechatBriefPreviewOpen"
            >
              <span aria-hidden="true">👀</span>
              {{ wechatBriefPreviewOpen ? '收起简报预览' : '预览微信简报' }}
            </button>
            <button
              type="button"
              class="v13-poster-btn"
              :disabled="growthCardGenerating"
              @click="openGrowthCardPreview"
            >
              <span aria-hidden="true">📸</span>
              {{ growthCardGenerating ? '正在绘制纪念图…' : '生成高清成长纪念图（PNG）' }}
            </button>
            <button
              type="button"
              class="v11-parent-report-btn"
              @click="printParentWeeklyReport"
            >
              <span aria-hidden="true">🖨️</span> 一键打印 A4 家长周报
            </button>
          </div>
        </div>

        <p
          v-if="wechatCopyStatus === 'copied'"
          class="v17-wechat-toast is-ok"
          role="status"
          aria-live="polite"
        >
          ✅ 已复制本周微信陪学简报，直接去微信家庭群或备忘录粘贴即可！
        </p>
        <p
          v-else-if="wechatCopyStatus === 'fallback'"
          class="v17-wechat-toast is-warn"
          role="status"
          aria-live="polite"
        >
          ℹ️ 当前浏览器限制自动写入剪贴板，已为您展开纯文本预览，可直接选中复制。
        </p>

        <div
          v-if="wechatBriefPreviewOpen"
          class="v17-wechat-preview-box"
          aria-label="本周微信陪学简报全文预览"
        >
          <div class="v17-wechat-preview-head">
            <strong>📋 本周微信陪学简报（纯文本，无 Markdown 乱码）</strong>
            <button
              type="button"
              class="v17-wechat-mini-copy"
              @click="handleCopyWechatBrief"
            >
              {{ wechatCopyStatus === 'copied' ? '✅ 已复制' : '📋 再复制一次' }}
            </button>
          </div>
          <pre class="v17-wechat-brief-pre">{{ wechatBriefText }}</pre>
        </div>

        <div class="v11-rx-grid" role="list" aria-label="跨科薄弱点优先处方">
          <article
            v-for="(rx, idx) in diagnosis.prescriptions"
            :key="rx.id"
            role="listitem"
            class="v11-rx-card"
            :class="[`is-${rx.severity}`, `subj-${rx.subject}`]"
          >
            <div class="v11-rx-badges">
              <span class="v11-rx-rank">Top {{ idx + 1 }}</span>
              <span class="v11-rx-subject">{{ diagnosisSubjectLabel(rx.subject) }}</span>
              <span class="v11-rx-severity" :class="`is-${rx.severity}`">
                {{ diagnosisSeverityLabel(rx.severity) }}
              </span>
            </div>
            <h3 class="v11-rx-title">{{ rx.title }}</h3>
            <p class="v11-rx-reason">{{ rx.reason }}</p>
            <button
              type="button"
              class="v11-rx-cta"
              @click="emit('navigateTarget', rx.actionTarget)"
            >
              {{ rx.actionLabel }} <span aria-hidden="true">→</span>
            </button>
          </article>
        </div>

        <div class="v11-praise-and-next">
          <article class="v11-praise-box">
            <h3>💬 家长暖心夸夸语</h3>
            <p>{{ diagnosis.parentPraise }}</p>
          </article>
          <article class="v11-nextweek-box">
            <h3>📋 下周 3 条陪学建议</h3>
            <ol>
              <li v-for="(tip, idx) in diagnosis.nextWeekSuggestion" :key="idx">
                {{ tip }}
              </li>
            </ol>
          </article>
        </div>
      </section>

      <!-- 🚀 v15 家长陪伴快捷工具栏：今日 15 分钟托管陪学 + 周末三科 A4 复习卷 -->
      <section class="v15-report-companion-bar" aria-label="家长一键陪学与周末复习卷工具栏">
        <div class="v15-report-companion-copy">
          <strong>🚀 四年级家长省心陪学工具箱</strong>
          <span>
            已累计托管陪学 {{ guidedSessionDaysCount }} 天 · 自动按 44 格考点热力图串场排关或一键出周末三科 A4 卷
          </span>
        </div>
        <div class="v15-report-companion-actions">
          <button
            type="button"
            class="v15-report-action-btn is-primary"
            @click="emit('navigateHeatmapTarget', 'route:guided-companion')"
          >
            🚀 开启今日 15 分钟托管陪学
          </button>
          <button
            type="button"
            class="v15-report-action-btn is-secondary"
            @click="emit('navigateHeatmapTarget', 'route:weekend-pack')"
          >
            🖨️ 生成周末三科 A4 复习卷
          </button>
        </div>
      </section>

      <!-- 🗺️ v14 四年级全科考点掌握热力图 + 一键打印薄弱项 A4 查漏卷 -->
      <Grade4HeatmapSection
        :state="state"
        :cross-overview="crossOverview"
        :child-name="state.childName"
        @navigate-target="emit('navigateHeatmapTarget', $event)"
      />

      <section class="report-metrics" aria-label="学习总览">
        <div class="os2-metric-tile amber">
          <small><span aria-hidden="true">⭐</span> 累计收获星星</small>
          <strong>{{ totalStars ?? state.totalStars }}</strong>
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

      <!-- ⏱️ v13 近 7 天三端学习时长趋势柱状图 -->
      <section class="v13-study-chart-card" aria-labelledby="v13-study-trend-heading">
        <div class="v13-study-chart-head">
          <div>
            <h2 id="v13-study-trend-heading" class="activity-strip-title">
              ⏱️ 近 7 天三端学习时长趋势
            </h2>
            <p class="v13-study-chart-sub">
              自动汇总主学习机、羊驼英语与数学错题本每日学习时长（北京时间）
            </p>
          </div>
          <div class="v13-study-summary-pills">
            <span class="v13-study-pill is-total">本周累计 {{ studyTrend7.totalMinutes }} 分钟</span>
            <span class="v13-study-pill is-avg">日均 {{ studyTrend7.avgMinutes }} 分钟</span>
            <span class="v13-study-pill is-eyecare">{{ studyTrend7.eyeCareBadgeText }}</span>
          </div>
        </div>

        <div class="v13-study-bars" role="list" aria-label="近 7 天每日学习分钟数柱状图">
          <div
            v-for="day in studyTrend7.days"
            :key="day.dateKey"
            role="listitem"
            class="v13-study-bar-col"
            :class="{ 'is-today': day.isToday, 'has-data': day.minutes > 0 }"
            :aria-label="`${day.dateKey}（${day.weekday}）学习 ${day.minutes} 分钟`"
          >
            <span class="v13-study-bar-val">
              {{ day.minutes > 0 ? `${day.minutes}分` : '0' }}
            </span>
            <div class="v13-study-bar-track" aria-hidden="true">
              <div
                class="v13-study-bar-fill"
                :class="{ 'is-today': day.isToday, 'is-empty': day.minutes === 0 }"
                :style="{ height: `${day.heightPct}%` }"
              ></div>
            </div>
            <span class="v13-study-bar-day">{{ day.axisLabel }}</span>
            <span class="v13-study-bar-date">{{ day.shortDate }}</span>
          </div>
        </div>
      </section>

      <!-- ⚡ 口算热身与 🌿 护眼专注跨端云端汇总（手机端家长可直接查看平板战绩） -->
      <section class="report-sync-duo" aria-labelledby="report-mm-focus-heading">
        <div class="report-sync-duo-head">
          <h2 id="report-mm-focus-heading" class="activity-strip-title">
            ⚡ 口算热身与 🌿 护眼专注
          </h2>
          <span class="activity-strip-meta">跨端云同步 · 近 7 天北京时间统计</span>
        </div>
        <div class="report-sync-duo-grid">
          <article class="report-sync-card is-amber">
            <div class="report-sync-card-head">
              <strong>⚡ 每日口算热身营</strong>
              <span class="report-sync-badge">
                近 7 天 {{ weeklyReport.activitySummary.mentalMathWeekRounds }} 局
              </span>
            </div>
            <div class="report-sync-metrics">
              <span>累计 <b>{{ weeklyReport.activitySummary.mentalMathTotalRounds }}</b> 局</span>
              <span>最佳正确率 <b>{{ weeklyReport.activitySummary.mentalMathBestAccuracy }}%</b></span>
              <span>最高连对 <b>{{ weeklyReport.activitySummary.mentalMathBestStreak }}</b> 题</span>
              <span>最佳用时 <b>{{ mentalMathBestTimeLabel }}</b></span>
            </div>
          </article>

          <article class="report-sync-card is-mint">
            <div class="report-sync-card-head">
              <strong>🌿 20-20-20 护眼专注钟</strong>
              <span class="report-sync-badge">
                近 7 天 {{ weeklyReport.activitySummary.focusWeekSessions }} 轮 · {{ weeklyReport.activitySummary.focusWeekMinutes }} 分钟
              </span>
            </div>
            <div class="report-sync-metrics">
              <span>累计完成 <b>{{ weeklyReport.activitySummary.focusTotalSessions }}</b> 轮</span>
              <span>累计护眼专注 <b>{{ weeklyReport.activitySummary.focusTotalMinutes }}</b> 分钟</span>
              <span>本周轻目标 <b>{{ weeklyReport.goals[3]?.current ?? 0 }}/{{ weeklyReport.goals[3]?.target ?? 3 }}</b> 轮</span>
            </div>
          </article>
        </div>
      </section>

      <!-- 🌟 v10 拓展成长记录：数学模拟小测 / 语文阅读支架 / 语文基础快练 / 小学科学百科 -->
      <section class="report-sync-duo" aria-labelledby="report-v10-extensions-heading">
        <div class="report-sync-duo-head">
          <h2 id="report-v10-extensions-heading" class="activity-strip-title">
            🌟 模拟小测 · 语文支架与科学探索
          </h2>
          <span class="activity-strip-meta">跨端云同步 · 每日 3 分钟积少成多</span>
        </div>
        <div class="report-sync-duo-grid">
          <article class="report-sync-card is-sky">
            <div class="report-sync-card-head">
              <strong>📝 数学 20 分钟模拟小测</strong>
              <span class="report-sync-badge">
                {{ v10Summary.mockExamCount > 0 ? `累计 ${v10Summary.mockExamCount} 次` : '待开启首测' }}
              </span>
            </div>
            <div class="report-sync-metrics">
              <span v-if="v10Summary.mockExamBestScore !== null">
                最高分 <b>{{ v10Summary.mockExamBestScore }}</b> 分
              </span>
              <span v-else>期中/期末限时 10 题实战诊断，薄弱题自动回流错题本</span>
              <span>线段图工坊 <b>{{ v10Summary.tapeDiagramMasteredCount }}/{{ v10Summary.tapeDiagramTotal }}</b> 关</span>
              <span>大数试商实验 <b>{{ numberDivisionDoneCount }}/{{ NUMBER_DIVISION_TOTAL }}</b> 关</span>
              <span>思维模型统计 <b>{{ thinkingModelsDoneCount }}/{{ THINKING_MODELS_TOTAL }}</b> 关</span>
              <span>空间与策略实验 <b>{{ spatialDone }}/{{ SPATIAL_STRATEGY_TOTAL }}</b> 关</span>
              <span>量角与括号手术台 <b>{{ angcalcDone }}/{{ ANGLE_CALC_TOTAL }}</b> 关</span>
              <span>乘法竖式与统计图 <b>{{ mulChartDone }}/{{ MUL_CHART_TOTAL }}</b> 关</span>
              <span>分小桥梁实验 <b>{{ fractionDecimalDoneCount }}/{{ FRACTION_DECIMAL_TOTAL }}</b> 关</span>
              <span>图形空间观察 <b>{{ geometrySpaceDoneCount }}/{{ GEOMETRY_SPACE_TOTAL }}</b> 关</span>
              <span>小数竖式教练 <b>{{ decimalDoneCount }}/{{ DECIMAL_VERTICAL_TOTAL }}</b> 关</span>
              <span>图形割补面积 <b>{{ areaDoneCount }}/{{ AREA_CUTOUT_TOTAL }}</b> 关</span>
              <span>简易方程天平 <b>{{ equationDoneCount }}/{{ EQUATION_BALANCE_TOTAL }}</b> 关</span>
              <span>运算律巧算 <b>{{ smartCalcDoneCount }}/{{ SMART_CALC_TOTAL }}</b> 关</span>
            </div>
          </article>

          <article class="report-sync-card is-mint">
            <div class="report-sync-card-head">
              <strong>🎯 语文阅读支架、小古文与作文</strong>
              <span class="report-sync-badge">
                小古文 {{ classicalDoneCount }}/{{ CLASSICAL_TEXT_TOTAL }} 篇 · 作文 {{ essayDraftCount }} 篇
              </span>
            </div>
            <div class="report-sync-metrics">
              <span>阅读理解 6 大支架 <b>{{ v10Summary.readingCoachMasteredCount }}/{{ v10Summary.readingCoachTotal }}</b> 篇</span>
              <span>古诗背诵日历 <b>{{ reciteCalendarSummary.started }}/{{ RECITE_CALENDAR_TOTAL }}</b> 篇（已熟 {{ reciteCalendarSummary.mastered }}）</span>
              <span>园地日积月累 <b>{{ gardenClozeMasteredCount }}/{{ GARDEN_CLOZE_TOTAL }}</b> 题</span>
              <span>快乐读书吧名著 <b>{{ classicBooksMasteredCount }}/{{ CLASSIC_BOOKS_TOTAL }}</b> 题</span>
              <span>语文期末模拟卷 <b>{{ chineseMockExamCount }}</b> 次<template v-if="chineseMockExamBestScore !== null">（最高 <b>{{ chineseMockExamBestScore }}</b> 分）</template></span>
              <span>小古文精读与断句 <b>{{ classicalDoneCount }}/{{ CLASSICAL_TEXT_TOTAL }}</b> 篇</span>
              <span>同步作文草稿 <b>{{ essayDraftCount }}</b> 篇</span>
            </div>
          </article>

          <article class="report-sync-card is-amber">
            <div class="report-sync-card-head">
              <strong>⚡ 语文基础快练与字词诊所</strong>
              <span class="report-sync-badge">
                {{
                  wordClinicSummary.sessions > 0
                    ? `诊所 ${wordClinicSummary.sessions} 轮 · ${wordClinicSummary.accuracy ?? 0}%`
                    : v10Summary.languageDrillSessions > 0
                      ? `基础快练 ${v10Summary.languageDrillSessions} 轮`
                      : '字词/成语/病句专项'
                }}
              </span>
            </div>
            <div class="report-sync-metrics">
              <template v-if="v10Summary.languageDrillSessions > 0">
                <span>基础快练正确率 <b>{{ v10Summary.languageDrillAccuracy ?? 0 }}%</b>（连对 {{ v10Summary.languageDrillBestStreak }}）</span>
              </template>
              <span v-if="wordClinicSummary.sessions > 0">
                多音形近字诊所 <b>{{ wordClinicSummary.sessions }}</b> 轮（正确率 <b>{{ wordClinicSummary.accuracy ?? 0 }}%</b>）
              </span>
              <span v-if="sentenceCraftSummary.sessions > 0">
                修辞与句式工坊 <b>{{ sentenceCraftSummary.sessions }}</b> 轮（正确率 <b>{{ sentenceCraftSummary.accuracy ?? 0 }}%</b>）
              </span>
              <span v-if="charAnnotationSummary.sessions > 0 || charAnnotationSummary.masteredCount > 0">
                易错字部件与批注 <b>{{ charAnnotationSummary.masteredCount }}</b> 题 · <b>{{ charAnnotationSummary.sessions }}</b> 轮<template v-if="charAnnotationSummary.accuracy !== null">（{{ charAnnotationSummary.accuracy }}%）</template>
              </span>
              <span v-if="v10Summary.languageDrillSessions === 0 && wordClinicSummary.sessions === 0 && sentenceCraftSummary.sessions === 0 && charAnnotationSummary.sessions === 0">
                3 分钟轻刷多音字、易错字部件、批注修改、修辞句式与成语病句
              </span>
            </div>
          </article>

          <article class="report-sync-card is-lavender">
            <div class="report-sync-card-head">
              <strong>🔬 科学文化探索与 🎁 家庭心愿兑换</strong>
              <span class="report-sync-badge">
                科学 {{ v10Summary.scienceCardsMasteredCount }}/{{ v10Summary.scienceCardsTotal }} · 文化 {{ cultureDoneCount }}/{{ CULTURE_CARD_TOTAL }}
              </span>
            </div>
            <div class="report-sync-metrics">
              <span>小学科学图卡 <b>{{ v10Summary.scienceCardsMasteredCount }}/{{ v10Summary.scienceCardsTotal }}</b> 张</span>
              <span>中华文化与古诗地理 <b>{{ cultureDoneCount }}/{{ CULTURE_CARD_TOTAL }}</b> 张</span>
              <span>跨科清错打卡 <b>{{ mistakeClearDates.length }}</b> 天</span>
              <span>已核销心愿 <b>{{ recentRedeemedWishes.length }}</b> 项</span>
            </div>
            <div v-if="recentRedeemedWishes.length > 0" class="v12-report-wish-list" role="list" aria-label="近期已核销家庭心愿">
              <span
                v-for="wish in recentRedeemedWishes"
                :key="wish.id"
                role="listitem"
                class="v12-report-wish-pill"
              >
                🏅 {{ wish.wishTitle }}（{{ (wish.redeemedAt || wish.requestedAt).slice(0, 10) }}）
              </span>
            </div>
          </article>
        </div>
      </section>

      <!-- 🦙 羊驼主题勋章墙（6 枚跨科勋章 + 本周轻目标进度） -->
      <section class="alpaca-badge-wall" aria-labelledby="alpaca-badge-wall-heading">
        <div class="activity-strip-head">
          <h2 id="alpaca-badge-wall-heading" class="activity-strip-title">
            🦙 羊驼主题勋章墙
          </h2>
          <span class="activity-strip-meta">
            已点亮 {{ weeklyReport.badgesUnlockedCount }} / {{ weeklyReport.badges.length }} 枚 · 本周轻目标达成 {{ weeklyReport.goalsCompletedCount }}/4 项
          </span>
        </div>
        <div class="alpaca-badge-grid" role="list">
          <article
            v-for="badge in weeklyReport.badges"
            :key="badge.id"
            role="listitem"
            class="alpaca-badge-card"
            :class="[`tone-${badge.tone}`, { 'is-unlocked': badge.unlocked }]"
          >
            <div class="alpaca-badge-top">
              <span class="alpaca-badge-emoji" aria-hidden="true">{{ badge.emoji }}</span>
              <div>
                <h3 class="alpaca-badge-name">{{ badge.title }}</h3>
                <span class="alpaca-badge-state">
                  {{ badge.unlocked ? '✨ 已点亮' : '🌱 蓄力中' }}
                </span>
              </div>
            </div>
            <p class="alpaca-badge-desc">{{ badge.description }}</p>
            <p class="alpaca-badge-progress">{{ badge.progressText }}</p>
          </article>
        </div>
      </section>

      <section class="os1-live-strip light" aria-label="语数外跨科云端同步摘要">
        <div class="os1-live-pills">
          <strong>🌐 语数外云端同步摘要</strong>
          <span class="os1-live-pill">
            📖 语文精读：已读 {{ validChineseCompletedCount }} / {{ totalChineseStories }} 篇 · 金句 {{ state.chinese.favoriteSentences.length }} 条
          </span>
          <span v-if="englishSummary?.status === 'loading'" class="os1-live-pill is-skeleton star-skeleton" role="status">
            <span class="star-sr-only">英语进度同步中</span>
          </span>
          <span v-else class="os1-live-pill">
            <span aria-hidden="true">🎧</span> 羊驼英语：{{
              englishSummary?.status === 'connected'
                ? `${englishSummary.childName} · ${formatEnglishMastery(englishSummary)} · 绘本 ${englishSummary.readerCompletedCount}/${englishSummary.readerTotalCount} · 待巩固 ${englishSummary.dueReviews} 题`
                : offlineMode || englishSummary?.status === 'offline'
                  ? '离线模式 · 恢复联网后可同步查看'
                  : '未同步'
            }}
          </span>
          <span v-if="mathSummary?.status === 'loading'" class="os1-live-pill is-skeleton star-skeleton" role="status">
            <span class="star-sr-only">数学进度同步中</span>
          </span>
          <span v-else class="os1-live-pill">
            <span aria-hidden="true">📄</span> 数学整卷错题：{{
              mathSummary?.status === 'connected'
                ? `${mathSummary.childName} · 试卷 ${mathSummary.paperCount} 份 · 待核对 ${mathSummary.pendingPapers} 份 · 到期复习 ${mathSummary.dueReviews} 题`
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
                <span>📘 人教版教材同步</span>
                <strong>{{ item.syncDone }} / {{ item.syncTotal }} 关</strong>
              </div>
              <div class="progress-bar-track">
                <div
                  class="progress-bar-fill"
                  :style="{ width: percentOf(item.syncDone, item.syncTotal) + '%' }"
                ></div>
              </div>
            </div>

            <div>
              <div class="report-bar-label">
                <span>⚖️ 魔法天平屋</span>
                <strong>{{ item.balDone }} / {{ item.balTotal }} 关</strong>
              </div>
              <div class="progress-bar-track">
                <div
                  class="progress-bar-fill"
                  :style="{ width: percentOf(item.balDone, item.balTotal) + '%' }"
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
                  :style="{ width: percentOf(item.potDone, item.potTotal) + '%' }"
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
                  :style="{ width: percentOf(item.geoDone, item.geoTotal) + '%' }"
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
                  :style="{ width: percentOf(item.logDone, item.logTotal) + '%' }"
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

      <section v-if="!embedded" class="os2-parent-strip">
        <div>
          <strong>👨‍👩‍👧 家庭与账号中心</strong>
          <span>
            语文与数学思维支持离线伴学并自动合并上云；羊驼英语、数学整卷错题与成员邀请请从右侧进入。
          </span>
        </div>
        <div class="os2-parent-strip-actions">
          <a
            class="btn btn-sky"
            :href="state.subjectLinks.mathMistakes"
            @click.prevent="emit('openSubmodule', state.subjectLinks.mathMistakes, '数学整卷错题本')"
          >
            <span aria-hidden="true">📄</span> 数学错题与打印 →
          </a>
          <a
            class="btn btn-soft"
            :href="state.subjectLinks.english"
            @click.prevent="emit('openSubmodule', state.subjectLinks.english, '羊驼英语')"
          >
            <span aria-hidden="true">🎧</span> 羊驼英语 →
          </a>
          <button type="button" class="btn btn-soft" @click="emit('openParentCorner')">
            <span aria-hidden="true">⚙️</span> 家庭与账号中心
          </button>
        </div>
      </section>
    </component>

    <!-- 本周成长纪念卡：屏幕上隐藏，仅在打印 / 另存为 PDF 时显示（全部为纯文本插值，零 v-html） -->
    <Teleport to="body">
      <article class="growth-keepsake" aria-hidden="true">
        <header class="keepsake-head">
          <span class="keepsake-medal">{{ weekly.badge.emoji }}</span>
          <div>
            <p class="keepsake-kicker">羊驼学习机 · 本周成长纪念卡</p>
            <h1 class="keepsake-title">{{ state.childName }}的 {{ weekRangeLabel }} 小勋章</h1>
            <p class="keepsake-badge-line">{{ weekly.badge.title }}：{{ weekly.badge.story }}</p>
          </div>
        </header>

        <section class="keepsake-section">
          <h2>四科同行足迹</h2>
          <ul class="keepsake-grid">
            <li>
              <strong>🎮 数学思维</strong>
              <span>本周新闯 {{ weekly.mathLevelsDone }} 关 · 累计通关 {{ totalDone }}/{{ totalLevels }} 关</span>
            </li>
            <li>
              <strong>📖 语文精读</strong>
              <span>本周阅读 {{ weekly.chineseReadDays }} 天 · 累计精读 {{ validChineseCompletedCount }}/{{ totalChineseStories }} 篇</span>
            </li>
            <li>
              <strong>🎧 羊驼英语</strong>
              <span>{{ keepsakeEnglishLine }}</span>
            </li>
            <li>
              <strong>📄 数学错题复习</strong>
              <span>{{ keepsakeReviewLine }}</span>
            </li>
          </ul>
        </section>

        <section class="keepsake-section">
          <h2>⚡ 口算热身与 🌿 护眼专注</h2>
          <p class="keepsake-star-line">{{ keepsakeMentalFocusLine }}</p>
        </section>

        <section class="keepsake-section">
          <h2>🌟 模拟小测 · 语文拓展与科学探索</h2>
          <p class="keepsake-star-line">{{ keepsakeV10Line }}</p>
        </section>

        <section class="keepsake-section">
          <h2>🦙 羊驼主题勋章墙（已点亮 {{ weeklyReport.badgesUnlockedCount }}/{{ weeklyReport.badges.length }}）</h2>
          <ul class="keepsake-badge-grid">
            <li
              v-for="badge in weeklyReport.badges"
              :key="badge.id"
              :class="{ 'is-unlocked': badge.unlocked }"
            >
              <strong>{{ badge.emoji }} {{ badge.title }} · {{ badge.unlocked ? '已点亮' : '蓄力中' }}</strong>
              <span>{{ badge.progressText }}</span>
            </li>
          </ul>
        </section>

        <section class="keepsake-section">
          <h2>⭐ 数学星星</h2>
          <p class="keepsake-star-line">
            本周新点亮 {{ weekly.mathStars }} 颗，累计收获 {{ state.totalStars }} 颗星星，本周学习 {{ weekly.activeDays }} 天。
          </p>
        </section>

        <section class="keepsake-section">
          <h2>📝 语文思考笔记</h2>
          <ul v-if="keepsakeNotes.length" class="keepsake-list">
            <li v-for="item in keepsakeNotes" :key="item.storyId">
              <strong>《{{ item.title }}》</strong>
              <span>{{ item.note }}</span>
            </li>
          </ul>
          <p v-else class="keepsake-empty">读完一篇故事写下想法后，笔记会出现在这里。</p>
        </section>

        <section class="keepsake-section">
          <h2>✍️ 我的金句仿写作品</h2>
          <ul v-if="keepsakeImitations.length" class="keepsake-list">
            <li v-for="item in keepsakeImitations" :key="item.title">
              <strong>仿「{{ item.title }}」</strong>
              <span>{{ item.text }}</span>
            </li>
          </ul>
          <p v-else class="keepsake-empty">在金句宝盒里「我也写一句」，作品会收藏到这里。</p>
        </section>

        <footer class="keepsake-foot">生成于 {{ keepsakeDateLabel }} · 每一步进步，都看得见</footer>
      </article>
    </Teleport>

    <!-- v11 A4 家长周报纯文字打印排版（仅 body.is-v11-parent-report-printing 时显示，零 v-html） -->
    <Teleport to="body">
      <article
        v-if="parentReportPrinting"
        class="v11-parent-report-print-sheet"
        aria-hidden="true"
      >
        <header class="v11-pr-head">
          <p class="v11-pr-kicker">羊驼学习机 · A4 家长周报与跨科诊断处方</p>
          <h1>{{ state.childName }}（{{ GRADE_META[state.currentGrade].label }}）本周学习周报</h1>
          <p class="v11-pr-meta">
            统计周期：{{ weekRangeLabel }} · 生成日期：{{ keepsakeDateLabel }} · 累计星星：{{ totalStars ?? state.totalStars }} 颗
          </p>
        </header>

        <section class="v11-pr-section">
          <h2>一、全科学习画像与核心指标</h2>
          <p class="v11-pr-summary">{{ diagnosis.overallSummary }}</p>
          <ul class="v11-pr-stats">
            <li>本周活跃天数：{{ weekly.activeDays }} 天（近 14 天累计 {{ recentActivity.activeDaysCount }} 天，连续 {{ recentActivity.currentStreak }} 天）</li>
            <li>数学常规通关：{{ totalDone }}/{{ totalLevels }} 关 · 量角与括号 {{ angcalcDone }}/{{ ANGLE_CALC_TOTAL }} 关 · 空间与策略 {{ spatialDone }}/{{ SPATIAL_STRATEGY_TOTAL }} 关 · 大数试商 {{ numberDivisionDoneCount }}/{{ NUMBER_DIVISION_TOTAL }} 关 · 思维模型 {{ thinkingModelsDoneCount }}/{{ THINKING_MODELS_TOTAL }} 关 · 分小桥梁 {{ fractionDecimalDoneCount }}/{{ FRACTION_DECIMAL_TOTAL }} 关 · 图形空间 {{ geometrySpaceDoneCount }}/{{ GEOMETRY_SPACE_TOTAL }} 关 · 小数竖式 {{ decimalDoneCount }}/{{ DECIMAL_VERTICAL_TOTAL }} 关 · 割补面积 {{ areaDoneCount }}/{{ AREA_CUTOUT_TOTAL }} 关 · 线段图 {{ v10Summary.tapeDiagramMasteredCount }}/{{ v10Summary.tapeDiagramTotal }} 关</li>
            <li>语文读写积累：精读 {{ validChineseCompletedCount }}/{{ totalChineseStories }} 篇 · 语文模拟卷 {{ chineseMockExamCount }} 次 · 易错字批注 {{ charAnnotationSummary.masteredCount }} 题（{{ charAnnotationSummary.sessions }} 轮） · 背诵日历 {{ reciteCalendarSummary.started }}/{{ RECITE_CALENDAR_TOTAL }} 篇 · 句式工坊 {{ sentenceCraftSummary.sessions }} 轮 · 阅读支架 {{ v10Summary.readingCoachMasteredCount }}/{{ v10Summary.readingCoachTotal }} 篇 · 作文草稿 {{ essayDraftCount }} 篇 · 金句 {{ state.chinese.favoriteSentences.length }} 条</li>
            <li>科学文化与清错习惯：小学科学 {{ v10Summary.scienceCardsMasteredCount }}/{{ v10Summary.scienceCardsTotal }} 卡 · 中华文化与古诗地理 {{ cultureDoneCount }}/{{ CULTURE_CARD_TOTAL }} 卡 · 跨科清错打卡 {{ mistakeClearDates.length }} 天</li>
            <li>羊驼英语与错题本：{{ keepsakeEnglishLine }}；{{ keepsakeReviewLine }}</li>
            <li>口算与专注习惯：{{ keepsakeMentalFocusLine }}</li>
            <li>
              近 7 天学习时长明细（本周累计 {{ studyTrend7.totalMinutes }} 分钟，日均 {{ studyTrend7.avgMinutes }} 分钟）：{{
                studyTrend7.days.map((d) => `${d.shortDate}(${d.weekday}) ${d.minutes}分`).join(' · ')
              }}
            </li>
          </ul>
        </section>

        <section class="v11-pr-section">
          <h2>二、本周跨科薄弱点 Top 3 诊断处方</h2>
          <ol class="v11-pr-rx-list">
            <li v-for="(rx, idx) in diagnosis.prescriptions" :key="rx.id">
              <strong>{{ idx + 1 }}. [{{ diagnosisSubjectLabel(rx.subject) }} · {{ diagnosisSeverityLabel(rx.severity) }}] {{ rx.title }}</strong>
              <p>{{ rx.reason }}</p>
              <small>建议行动：{{ rx.actionLabel }}</small>
            </li>
          </ol>
        </section>

        <section class="v11-pr-section">
          <h2>三、给孩子的家长暖心夸夸语</h2>
          <blockquote class="v11-pr-praise">{{ diagnosis.parentPraise }}</blockquote>
        </section>

        <section class="v11-pr-section">
          <h2>四、下周 3 条具体陪学建议</h2>
          <ol class="v11-pr-next-list">
            <li v-for="(tip, idx) in diagnosis.nextWeekSuggestion" :key="idx">{{ tip }}</li>
          </ol>
        </section>

        <footer class="v11-pr-foot">
          <span>家长陪伴寄语 / 签名：__________________________</span>
          <span>羊驼学习机 · 温和陪伴每一步成长</span>
        </footer>
      </article>
    </Teleport>

    <!-- v13 高清成长纪念卡 PNG 预览与下载全屏覆盖视图（手机长按存图 / 桌面一键下载） -->
    <Teleport to="body">
      <div
        v-if="growthCardOpen"
        class="v18-overlay-backdrop v18-poster-backdrop"
        :style="{ zIndex: overlayZIndex }"
        role="dialog"
        aria-modal="true"
        aria-labelledby="v13-poster-dialog-title"
        @click.self="closeGrowthCardPreview"
      >
        <div
          ref="growthCardPanelRef"
          class="dialog-panel v13-poster-panel v18-overlay-sheet v18-poster-sheet"
          tabindex="-1"
        >
          <div class="dialog-head">
            <h2 id="v13-poster-dialog-title">📸 高清成长纪念卡（900 × 1280 PNG）</h2>
            <button
              ref="growthCardCloseBtnRef"
              type="button"
              class="btn btn-subtle"
              aria-label="关闭成长纪念卡预览"
              @click="closeGrowthCardPreview"
            >
              ✕ 关闭
            </button>
          </div>

          <div class="dialog-body v13-poster-body">
            <div v-if="growthCardGenerating" class="v13-poster-loading" role="status">
              <span aria-hidden="true">🎨</span> 正在为 {{ state.childName }} 绘制薄荷粉彩高清成长纪念卡…
            </div>
            <div v-else-if="growthCardError" class="v13-poster-error" role="alert">
              {{ growthCardError }}
            </div>
            <template v-else-if="growthCardDataUrl">
              <p class="v13-poster-tip">
                📱 手机端可直接<strong>长按下方图片保存</strong>发到家庭群；电脑 / iPad 也可点击下方按钮一键下载高清 PNG。
              </p>
              <div class="v13-poster-frame">
                <img
                  :src="growthCardDataUrl"
                  :alt="`${state.childName}的羊驼学习机高清成长纪念卡`"
                  class="v13-poster-preview-img"
                />
              </div>
              <div class="v13-poster-actions">
                <button
                  type="button"
                  class="btn btn-primary v13-poster-download-btn"
                  @click="handleDownloadGrowthCardPng"
                >
                  ⬇️ 下载高清 PNG 图片
                </button>
                <button
                  type="button"
                  class="btn btn-soft"
                  @click="closeGrowthCardPreview"
                >
                  返回成长档案
                </button>
              </div>
            </template>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style>
/* ==================== v17 微信陪学周报一键复制与内联预览 ==================== */
.v17-wechat-copy-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 40px;
  padding: 8px 15px;
  border-radius: 999px;
  border: 1px solid rgba(16, 185, 129, 0.36);
  background: linear-gradient(135deg, #10b981 0%, #059669 100%);
  color: #ffffff;
  font-size: 0.88rem;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 6px 14px rgba(5, 150, 105, 0.22);
  transition: transform 0.16s ease, box-shadow 0.16s ease, filter 0.16s ease;
  max-width: 100%;
  box-sizing: border-box;
}

.v17-wechat-copy-btn:hover {
  transform: translateY(-1px);
  filter: brightness(1.03);
}

.v17-wechat-copy-btn.is-copied {
  background: linear-gradient(135deg, #059669 0%, #047857 100%);
}

.v17-wechat-toggle-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-height: 40px;
  padding: 8px 13px;
  border-radius: 999px;
  border: 1px solid rgba(15, 118, 110, 0.24);
  background: #f0fdf4;
  color: #065f46;
  font-size: 0.85rem;
  font-weight: 700;
  cursor: pointer;
  max-width: 100%;
  box-sizing: border-box;
}

.v17-wechat-toggle-btn:hover {
  background: #dcfce7;
}

.v17-wechat-toast {
  margin: 10px 0 0;
  padding: 9px 13px;
  border-radius: 12px;
  font-size: 0.86rem;
  font-weight: 700;
  line-height: 1.5;
  overflow-wrap: break-word;
}

.v17-wechat-toast.is-ok {
  background: #ecfdf5;
  border: 1px solid rgba(16, 185, 129, 0.32);
  color: #065f46;
}

.v17-wechat-toast.is-warn {
  background: #fffbeb;
  border: 1px solid rgba(217, 119, 6, 0.32);
  color: #92400e;
}

.v17-wechat-preview-box {
  margin-top: 12px;
  padding: 12px 14px;
  border-radius: 16px;
  border: 1px solid rgba(16, 185, 129, 0.24);
  background: #f7fdf9;
  box-sizing: border-box;
  max-width: 100%;
  overflow: hidden;
}

.v17-wechat-preview-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
  font-size: 0.86rem;
  color: #065f46;
}

.v17-wechat-mini-copy {
  padding: 5px 11px;
  border-radius: 999px;
  border: 1px solid rgba(5, 150, 105, 0.3);
  background: #ffffff;
  color: #047857;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
}

.v17-wechat-brief-pre {
  margin: 0;
  padding: 12px;
  border-radius: 12px;
  background: #ffffff;
  border: 1px solid rgba(15, 23, 42, 0.08);
  color: #1e293b;
  font-family: ui-sans-serif, -apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif;
  font-size: 0.84rem;
  line-height: 1.65;
  white-space: pre-wrap;
  word-break: break-word;
  overflow-wrap: anywhere;
  max-height: 320px;
  overflow-y: auto;
  box-sizing: border-box;
  max-width: 100%;
}

/* 护眼模式适配（body.eye-care / html.eye-care） */
body.eye-care .v17-wechat-copy-btn,
html.eye-care .v17-wechat-copy-btn {
  background: linear-gradient(135deg, #2f6b41 0%, #245332 100%);
  border-color: rgba(47, 107, 65, 0.45);
  box-shadow: 0 6px 14px rgba(47, 107, 65, 0.22);
}

body.eye-care .v17-wechat-toggle-btn,
html.eye-care .v17-wechat-toggle-btn {
  background: #f3ecd9;
  border-color: rgba(122, 92, 50, 0.28);
  color: #3a4f2d;
}

body.eye-care .v17-wechat-toast.is-ok,
html.eye-care .v17-wechat-toast.is-ok {
  background: #e5efe0;
  border-color: rgba(47, 107, 65, 0.32);
  color: #1f4d2d;
}

body.eye-care .v17-wechat-toast.is-warn,
html.eye-care .v17-wechat-toast.is-warn {
  background: #f5ebd1;
  border-color: rgba(148, 99, 28, 0.34);
  color: #6b420b;
}

body.eye-care .v17-wechat-preview-box,
html.eye-care .v17-wechat-preview-box {
  background: #f4eedc;
  border-color: rgba(122, 92, 50, 0.26);
}

body.eye-care .v17-wechat-preview-head,
html.eye-care .v17-wechat-preview-head {
  color: #2c4a2b;
}

body.eye-care .v17-wechat-mini-copy,
html.eye-care .v17-wechat-mini-copy {
  background: #fbf6e8;
  border-color: rgba(122, 92, 50, 0.3);
  color: #2f5b37;
}

body.eye-care .v17-wechat-brief-pre,
html.eye-care .v17-wechat-brief-pre {
  background: #fbf6e9;
  border-color: rgba(122, 92, 50, 0.22);
  color: #3b2f1e;
}

@media (max-width: 640px) {
  .v17-wechat-copy-btn,
  .v17-wechat-toggle-btn {
    width: 100%;
  }
}

/* ==================== v18 全屏/大画布平滑覆盖视图（高清成长纪念卡预览） ==================== */
.v18-poster-backdrop {
  position: fixed;
  inset: 0;
  z-index: 900;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px 16px;
  background: rgba(18, 32, 58, 0.56);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  box-sizing: border-box;
  overflow: hidden;
}

body.eye-care .v18-poster-backdrop,
html.eye-care .v18-poster-backdrop {
  background: rgba(58, 44, 24, 0.54);
}

.v18-poster-sheet {
  width: min(560px, 100%);
  max-width: 560px;
  max-height: 92dvh;
  border-radius: 24px;
  outline: none;
  box-sizing: border-box;
}

body.eye-care .v18-poster-sheet,
html.eye-care .v18-poster-sheet {
  background: #fbf5e6;
  border-color: rgba(122, 92, 50, 0.28);
  color: #3b2e1f;
}

@media (max-width: 639px) {
  .v18-poster-backdrop {
    padding: 0;
    align-items: stretch;
    justify-content: stretch;
    background: var(--pt-card-glass, #ffffff);
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }

  body.eye-care .v18-poster-backdrop,
  html.eye-care .v18-poster-backdrop {
    background: #fbf5e6;
  }

  .v18-poster-sheet {
    width: 100vw;
    max-width: 100vw;
    height: 100dvh;
    max-height: 100dvh;
    border-radius: 0;
    border: none;
    box-shadow: none;
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }

  .v18-poster-sheet .dialog-head {
    position: sticky;
    top: 0;
    z-index: 8;
    flex-shrink: 0;
    border-radius: 0;
    padding: calc(12px + env(safe-area-inset-top)) 14px 12px;
    gap: 10px;
    box-sizing: border-box;
  }

  body.eye-care .v18-poster-sheet .dialog-head,
  html.eye-care .v18-poster-sheet .dialog-head {
    background: linear-gradient(135deg, #f3e7ce 0%, #ece9d4 55%, #f6ebd4 100%);
    border-bottom-color: rgba(122, 92, 50, 0.24);
  }

  .v18-poster-sheet .dialog-head h2 {
    font-size: 1.04rem;
    line-height: 1.3;
    margin: 0;
  }

  .v18-poster-sheet .v13-poster-body {
    flex: 1 1 auto;
    min-height: 0;
    max-height: none;
    overflow-y: auto;
    overflow-x: hidden;
    -webkit-overflow-scrolling: touch;
    padding: 14px 14px calc(22px + env(safe-area-inset-bottom));
    box-sizing: border-box;
  }
}

@media print {
  .v18-poster-backdrop {
    display: none !important;
  }
}
</style>
