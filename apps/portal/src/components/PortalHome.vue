<script setup lang="ts">
import { computed, defineAsyncComponent, h, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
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
  buildRecentActivityDays,
  buildTodayFirstStep,
  buildTodayOptionalTasks,
  resolveExamSprintHomeSummary,
  resolveTodayWeeklyPlanChecklist,
  type TodayFirstStepTarget
} from '../engine/portalInsights';
import { getBeijingDateKey, type FocusDailySnapshot } from '../../../../packages/shared/src/focusTimer';
import {
  OVERLAY_BASE_Z_INDEX,
  getActiveOverlayStack,
  isTopOverlay,
  popOverlay,
  pushOverlay
} from '../../../../packages/shared/src/overlayStack';
import { getLocalDateKey } from '../store/progressStore';
import type {
  GradeLevel,
  StarIslandState,
  WorkshopId
} from '../types/game';
import type { ChineseWorkshopTool } from '../utils/portalRouter';
import type { BootMode } from '../utils/authClient';
import type { RecentActivityItem } from '../utils/recentActivities';
import {
  computeLocalStarsBreakdown,
  joinSubjectHash,
  type EnglishLiveSummary,
  type MathLiveSummary,
  type ResolvedUnifiedStars
} from '../utils/crossSubjectApi';
import { computeWeeklyGoalsAndBadges } from '../utils/weeklyGoalsAndBadges';
import { evaluateAlpacaBadgeHall } from '../utils/alpacaBadges';
import TabletIcons from './TabletIcons.vue';
import FocusTimerWidget from './FocusTimerWidget.vue';
import '../styles/focus-mode-v16.css';

// 非首屏面板按需分包；使用共享 .star-skeleton 结构骨架（>=300ms 才显示，避免闪烁）
function createPanelLoading(label: string) {
  return () =>
    h(
      'section',
      { class: 'os1-white-stage panel-loading', role: 'status', 'aria-live': 'polite' },
      [
        h('span', { class: 'star-sr-only' }, label),
        h('div', { class: 'panel-loading-head', 'aria-hidden': 'true' }, [
          h('div', { class: 'star-skeleton panel-loading-title' }),
          h('div', { class: 'star-skeleton panel-loading-sub' })
        ]),
        h('div', { class: 'panel-loading-grid', 'aria-hidden': 'true' }, [
          h('div', { class: 'star-skeleton panel-loading-card' }),
          h('div', { class: 'star-skeleton panel-loading-card' }),
          h('div', { class: 'star-skeleton panel-loading-card' })
        ])
      ]
    );
}

const ChineseStudio = defineAsyncComponent({
  loader: () => import('./ChineseStudio.vue'),
  loadingComponent: createPanelLoading('正在翻开羊驼语文…'),
  delay: 300
});
const GrowthReportView = defineAsyncComponent({
  loader: () => import('./GrowthReportView.vue'),
  loadingComponent: createPanelLoading('正在整理成长档案…'),
  delay: 300
});

export type DesktopRailTab = 'ai' | 'chinese' | 'math' | 'english' | 'report';

const props = defineProps<{
  state: StarIslandState;
  activeChildId?: string;
  activeGrade: GradeLevel;
  railTab: DesktopRailTab;
  englishSummary: EnglishLiveSummary;
  mathSummary: MathLiveSummary;
  unifiedStars?: ResolvedUnifiedStars;
  bootMode?: BootMode;
  offlineMessage?: string;
  syncError?: string;
  recentActivities?: RecentActivityItem[];
  autoOpenChineseStoryId?: string | null;
}>();

const emit = defineEmits<{
  'update:railTab': [tab: DesktopRailTab];
  selectGrade: [grade: GradeLevel];
  enterMathFull: [track?: 'sync' | 'workshops'];
  openCurriculumLevel: [levelId: string];
  openMathLevel: [workshop: WorkshopId, levelId: string];
  openBalanceQuick: [];
  openPotionQuick: [];
  openGeometryQuick: [];
  openLogicQuick: [];
  openMentalMath: [];
  openTapeDiagram: [];
  openDecimalVertical: [];
  openAreaCutout: [];
  openEquationBalance: [];
  openSmartCalc: [];
  openFractionDecimal: [];
  openGeometrySpace: [];
  openNumberDivision: [];
  openThinkingModels: [];
  openSpatialStrategy: [];
  openAngleCalc: [];
  openMulChart: [];
  openSpeedSprint: [];
  openBadges: [];
  openMistakeSprint: [];
  openGuidedCompanion: [];
  openWeekendPack: [];
  openMathMockExam: [];
  openScience: [];
  openCultureDiscovery: [];
  openChineseTool: [tool: ChineseWorkshopTool];
  openRecentActivity: [item: RecentActivityItem];
  openAlpacaRoom: [];
  openExamSprint: [];
  openWishRewards: [];
  openTeacherMode: [];
  openParentCorner: [];
  toggleEyeCare: [];
  toggleSound: [];
  toggleChildFocusMode: [enabled: boolean];
  toggleWeeklyTaskDone: [payload: { dateKey: string; taskCode: string }];
  saveChineseNote: [payload: { storyId: string; note: string }];
  toggleChineseFavorite: [title: string];
  saveSentenceImitation: [payload: { title: string; text: string }];
  removeSentenceImitation: [title: string];
  recordChineseReciteBlank: [payload: { storyId: string; blankIndex: number; totalBlanks: number; mastered: boolean }];
  toggleDictationWrongWord: [payload: { storyId: string; word: string; isWrong: boolean }];
  recordFocusSnapshot: [snapshot: FocusDailySnapshot & { childId?: string }];
  retryOnline: [];
  retrySync: [];
  openSubmodule: [href: string, label: string];
  navigateTarget: [target: string];
  navigateHeatmapTarget: [targetAction: string];
  consumedAutoOpenChineseStory: [];
}>();

const quoteIdx = ref(0);
const quoteExpanded = ref(false);
const autoOpenChineseStory = ref<string | null>(null);
const resolvedAutoOpenChineseStory = computed(
  () => autoOpenChineseStory.value ?? props.autoOpenChineseStoryId ?? null
);
function handleConsumedAutoOpenChineseStory() {
  autoOpenChineseStory.value = null;
  if (props.autoOpenChineseStoryId) {
    emit('consumedAutoOpenChineseStory');
  }
}
const starPopoverOpen = ref(false);
const starPopoverWrapRef = ref<HTMLElement | null>(null);
const shortcutDialogOpen = ref(false);
const shortcutOverlayRef = ref<HTMLElement | null>(null);
const shortcutPanelRef = ref<HTMLElement | null>(null);
const shortcutCloseBtnRef = ref<HTMLButtonElement | null>(null);
const SHORTCUT_OVERLAY_ID = 'portal-shortcut-help';
const overlayZIndex = ref(OVERLAY_BASE_Z_INDEX);
let isShortcutKeyListening = false;
let shortcutPreviousFocus: HTMLElement | null = null;

const RAIL_SHORTCUT_TABS: readonly DesktopRailTab[] = ['ai', 'chinese', 'math', 'english', 'report'];

// ==================== v16 孩子极简专注桌面与轻内联 4 位 PIN 校验 ====================
const isChildFocusMode = computed(() => Boolean(props.state.childFocusMode));
const configuredUnlockPin = computed(() => {
  const raw = (props.state.screenGuard?.unlockPin ?? '').trim();
  return /^\d{4}$/.test(raw) ? raw : '';
});
const pinPadOpen = ref(false);
const pinDigits = ref('');
const pinError = ref('');
const PIN_ROW_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

const focusRecentActivities = computed(() => (props.recentActivities ?? []).slice(0, 3));

function enableChildFocusMode() {
  pinPadOpen.value = false;
  pinDigits.value = '';
  pinError.value = '';
  starPopoverOpen.value = false;
  if (props.railTab === 'report') {
    setRail('ai');
  }
  emit('toggleChildFocusMode', true);
}

function requestExitChildFocusMode() {
  starPopoverOpen.value = false;
  if (!configuredUnlockPin.value) {
    pinPadOpen.value = false;
    pinDigits.value = '';
    pinError.value = '';
    emit('toggleChildFocusMode', false);
    return;
  }
  pinPadOpen.value = !pinPadOpen.value;
  pinDigits.value = '';
  pinError.value = '';
}

function closePinPad() {
  pinPadOpen.value = false;
  pinDigits.value = '';
  pinError.value = '';
}

function pressPinDigit(digit: string) {
  if (pinDigits.value.length >= 4) return;
  pinError.value = '';
  pinDigits.value += digit;
  if (pinDigits.value.length === 4) {
    if (pinDigits.value === configuredUnlockPin.value) {
      closePinPad();
      emit('toggleChildFocusMode', false);
    } else {
      pinError.value = '4 位家长口令不对，请重新点选数字';
      pinDigits.value = '';
    }
  }
}

function backspacePinDigit() {
  if (!pinDigits.value) return;
  pinDigits.value = pinDigits.value.slice(0, -1);
  pinError.value = '';
}

function clearPinDigits() {
  pinDigits.value = '';
  pinError.value = '';
}

watch(isChildFocusMode, (enabled) => {
  if (!enabled) {
    closePinPad();
  } else if (props.railTab === 'report') {
    setRail('ai');
  }
});

const resolvedStars = computed<ResolvedUnifiedStars>(() => {
  if (props.unifiedStars) return props.unifiedStars;
  const local = computeLocalStarsBreakdown(props.state);
  return {
    total: local.math + local.chinese,
    bySubject: local,
    synced: false
  };
});

const starBreakdownRows = computed(() => {
  const { bySubject, total } = resolvedStars.value;
  const pct = (val: number) => (total > 0 ? Math.min(100, Math.round((val / total) * 100)) : 0);
  return [
    { key: 'math', label: '数学思维', value: bySubject.math, pct: pct(bySubject.math), tone: 'is-math' },
    { key: 'chinese', label: '语文精读', value: bySubject.chinese, pct: pct(bySubject.chinese), tone: 'is-chinese' },
    { key: 'english', label: '英语学习', value: bySubject.english, pct: pct(bySubject.english), tone: 'is-english' },
    { key: 'review', label: '错题复习', value: bySubject.mathReview, pct: pct(bySubject.mathReview), tone: 'is-review' }
  ];
});

function toggleStarPopover() {
  starPopoverOpen.value = !starPopoverOpen.value;
}

function handleDocumentPointerDown(event: MouseEvent) {
  if (!starPopoverOpen.value) return;
  const wrap = starPopoverWrapRef.value;
  if (wrap && !wrap.contains(event.target as Node)) {
    starPopoverOpen.value = false;
  }
}

function isEditableElement(node: EventTarget | null): boolean {
  if (!(node instanceof Element)) return false;
  const tag = node.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (node instanceof HTMLElement && node.isContentEditable) return true;
  return Boolean(node.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])'));
}

function hasOtherModalOpen(selfEl: HTMLElement | null): boolean {
  if (typeof document === 'undefined') return false;
  const ariaModals = document.querySelectorAll('[aria-modal="true"]');
  for (const el of ariaModals) {
    if (el !== selfEl && !selfEl?.contains(el)) return true;
  }
  return false;
}

function lockShortcutBodyScroll(): void {
  overlayZIndex.value = pushOverlay(SHORTCUT_OVERLAY_ID);
}

function unlockShortcutBodyScroll(): void {
  popOverlay(SHORTCUT_OVERLAY_ID);
}

function handleShortcutEscKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && shortcutDialogOpen.value && isTopOverlay(SHORTCUT_OVERLAY_ID)) {
    event.preventDefault();
    closeShortcutDialog();
  }
}

function attachShortcutKeyListener(): void {
  if (typeof window === 'undefined' || isShortcutKeyListening) return;
  window.addEventListener('keydown', handleShortcutEscKeyDown);
  isShortcutKeyListening = true;
}

function detachShortcutKeyListener(): void {
  if (typeof window === 'undefined' || !isShortcutKeyListening) return;
  window.removeEventListener('keydown', handleShortcutEscKeyDown);
  isShortcutKeyListening = false;
}

function openShortcutDialog(): void {
  if (shortcutDialogOpen.value) return;
  starPopoverOpen.value = false;
  if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
    shortcutPreviousFocus = document.activeElement;
  }
  shortcutDialogOpen.value = true;
  lockShortcutBodyScroll();
  attachShortcutKeyListener();
  void nextTick(() => {
    (shortcutCloseBtnRef.value ?? shortcutPanelRef.value)?.focus({ preventScroll: true });
  });
}

function closeShortcutDialog(): void {
  if (!shortcutDialogOpen.value) return;
  shortcutDialogOpen.value = false;
  detachShortcutKeyListener();
  unlockShortcutBodyScroll();
  if (shortcutPreviousFocus && typeof shortcutPreviousFocus.focus === 'function') {
    shortcutPreviousFocus.focus({ preventScroll: true });
  }
  shortcutPreviousFocus = null;
}

function toggleShortcutDialog(): void {
  if (shortcutDialogOpen.value) {
    closeShortcutDialog();
  } else {
    openShortcutDialog();
  }
}

function handleDocumentKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && shortcutDialogOpen.value) {
    if (isTopOverlay(SHORTCUT_OVERLAY_ID)) {
      event.preventDefault();
      closeShortcutDialog();
    }
    return;
  }
  if (event.key === 'Escape' && getActiveOverlayStack().length > 0) {
    return;
  }
  if (event.key === 'Escape' && pinPadOpen.value) {
    closePinPad();
    return;
  }
  if (event.key === 'Escape' && starPopoverOpen.value) {
    starPopoverOpen.value = false;
    return;
  }
  if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey) {
    return;
  }
  if (
    isEditableElement(event.target) ||
    (typeof document !== 'undefined' && isEditableElement(document.activeElement))
  ) {
    return;
  }

  const selfOverlay = shortcutOverlayRef.value;
  if (hasOtherModalOpen(selfOverlay)) {
    return;
  }

  const isHelpKey = event.key === '?' || (event.shiftKey && event.key === '/');
  if (isHelpKey) {
    event.preventDefault();
    toggleShortcutDialog();
    return;
  }

  if (shortcutDialogOpen.value || pinPadOpen.value || event.shiftKey) {
    return;
  }

  const digitIndex = Number(event.key) - 1;
  if (event.key.length === 1 && digitIndex >= 0 && digitIndex < RAIL_SHORTCUT_TABS.length) {
    const targetTab = RAIL_SHORTCUT_TABS[digitIndex];
    if (targetTab && (!isChildFocusMode.value || targetTab !== 'report')) {
      event.preventDefault();
      setRail(targetTab);
    }
  }
}

onMounted(() => {
  if (typeof document !== 'undefined') {
    document.addEventListener('mousedown', handleDocumentPointerDown);
    document.addEventListener('keydown', handleDocumentKeydown);
  }
});

onBeforeUnmount(() => {
  detachShortcutKeyListener();
  unlockShortcutBodyScroll();
  shortcutPreviousFocus = null;
  if (typeof document !== 'undefined') {
    document.removeEventListener('mousedown', handleDocumentPointerDown);
    document.removeEventListener('keydown', handleDocumentKeydown);
  }
});

const QUOTES = [
  '子曰：“温故而知新，可以为师矣。” 今天先玩 5 分钟数学小游戏，再当一次小老师考考爸妈吧！',
  '数学不是死背公式，是魔法天平、巧算魔药、空间割补和侦探破案！不计时也不打红叉哦～',
  '每天轻松 10 分钟，玩一局数学思维、读一篇语文故事、听一段英语绘本，进步悄悄看得见！'
];

const activeQuote = computed(() => QUOTES[quoteIdx.value % QUOTES.length]);

function cycleQuote() {
  quoteIdx.value = (quoteIdx.value + 1) % QUOTES.length;
}

function toggleQuoteBubble() {
  quoteExpanded.value = !quoteExpanded.value;
}

function setRail(tab: DesktopRailTab) {
  emit('update:railTab', tab);
}

const syncCatalogForGrade = computed(() => getCurriculumCatalogForGrade(props.activeGrade));
const syncDoneForGrade = computed(
  () => syncCatalogForGrade.value.filter((l) => Boolean(props.state.completedLevels[l.id])).length
);
const nextSyncLevelForGrade = computed(
  () =>
    syncCatalogForGrade.value.find((l) => !props.state.completedLevels[l.id]) ??
    syncCatalogForGrade.value[0]
);
const allMathTotalLevels = TOTAL_LEVEL_COUNT + CURRICULUM_LEVEL_COUNT;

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

const TAPE_DIAGRAM_TOTAL = 18;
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
const SCIENCE_CARD_TOTAL = 24;
const CULTURE_CARD_TOTAL = 24;

const tapeDoneCount = computed(
  () => Object.keys(props.state.completedLevels).filter((id) => id.startsWith('tape-')).length
);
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
const spatialStrategyDoneCount = computed(
  () => Object.keys(props.state.completedLevels).filter((id) => id.startsWith('spatial-')).length
);
const angleCalcDoneCount = computed(
  () => Object.keys(props.state.completedLevels).filter((id) => id.startsWith('angcalc-')).length
);
const mulChartDoneCount = computed(
  () => Object.keys(props.state.completedLevels).filter((id) => id.startsWith('mulchart-')).length
);
const speedSprintBestScore = computed(() => props.state.speedSprintStats?.bestScore ?? 0);
const speedSprintBestStreak = computed(() => props.state.speedSprintStats?.bestStreak ?? 0);
const speedSprintTotalRounds = computed(() => props.state.speedSprintStats?.totalRounds ?? 0);
const badgeHallReport = computed(() =>
  evaluateAlpacaBadgeHall(props.state, {
    english: props.englishSummary,
    math: props.mathSummary
  })
);
const guidedSessionDaysCount = computed(() => props.state.guidedSessionDates?.length ?? 0);
const guidedSessionDoneToday = computed(() =>
  (props.state.guidedSessionDates ?? []).includes(beijingTodayKey.value)
);
const unresolvedMathMistakeCount = computed(() =>
  Object.values(props.state.curriculumMistakes ?? {}).filter(
    (entry) => Boolean(entry) && !entry.mastered && (entry.count ?? 0) > 0
  ).length
);
const chineseWrongWordCount = computed(() =>
  Object.values(props.state.chinese.dictationWrongWords ?? {}).reduce(
    (sum, words) => sum + (Array.isArray(words) ? words.length : 0),
    0
  )
);
const mistakeClearDaysCount = computed(() => props.state.mistakeClearDates?.length ?? 0);
const mistakeClearedToday = computed(() =>
  (props.state.mistakeClearDates ?? []).includes(beijingTodayKey.value)
);
const cultureMasteredCount = computed(() => props.state.cultureCardIds?.length ?? 0);
const pendingWishCount = computed(
  () =>
    (props.state.wishRewards?.redemptions ?? []).filter((r) => r.status === 'pending').length
);
const availableAlpacaStars = computed(() => {
  const total = Number.isFinite(props.state.totalStars)
    ? Math.max(0, Math.floor(props.state.totalStars))
    : 0;
  const spent = Number.isFinite(props.state.alpacaRoom?.spentStars)
    ? Math.max(0, Math.floor(props.state.alpacaRoom?.spentStars ?? 0))
    : 0;
  return Math.max(0, total - spent);
});
const alpacaThemeBadge = computed(() => {
  const backdrop = props.state.alpacaRoom?.equipped?.backdrop;
  if (backdrop === 'backdrop-sun-garden') return '🌻 暖阳花园';
  if (backdrop === 'backdrop-star-library') return '🌌 星光图书馆';
  return '🍃 薄荷书房';
});
const scienceMasteredCount = computed(() => props.state.scienceCardIds?.length ?? 0);
const mathMockExamCount = computed(() => props.state.mathMockExams?.length ?? 0);
const mathMockExamBestScore = computed<number | null>(() => {
  const exams = props.state.mathMockExams;
  if (!exams || exams.length === 0) return null;
  let best = 0;
  for (const item of exams) {
    if (item.score > best) best = item.score;
  }
  return best;
});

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

const todayLabel = computed(() => getLocalDateKey().replace(/-/g, '/'));

const dueMathReviews = computed(() =>
  props.mathSummary.status === 'connected' ? props.mathSummary.dueReviews : 0
);

const dueEnglishReviews = computed(() =>
  props.englishSummary.status === 'connected' ? props.englishSummary.dueReviews : 0
);

const beijingTodayKey = computed(() => getBeijingDateKey());

const todayWeeklyPlan = computed(() =>
  resolveTodayWeeklyPlanChecklist(props.state.weeklyPlan, {
    todayKey: beijingTodayKey.value,
    mathMistakesHref: props.state.subjectLinks.mathMistakes,
    englishHref: props.state.subjectLinks.english
  })
);

const examSprintHomeSummary = computed(() =>
  resolveExamSprintHomeSummary(props.state.examSprint, beijingTodayKey.value)
);

/** 今日第一步：家长今日陪学任务单 > 数学到期错题 > 英语待巩固 >= 5 > 错因靶向工坊 > 语文未读 > 数学推荐关 */
const firstStep = computed(() =>
  buildTodayFirstStep({
    grade: props.activeGrade,
    completedLevels: props.state.completedLevels,
    completedStoryIds: props.state.chinese.completedStoryIds,
    readingDates: props.state.chinese.readingDates,
    dueMathReviews: dueMathReviews.value,
    dueEnglishReviews: dueEnglishReviews.value,
    englishHref: props.state.subjectLinks.english,
    topErrorReasons:
      props.mathSummary.status === 'connected' ? props.mathSummary.topErrorReasons : [],
    mathMistakesHref: props.state.subjectLinks.mathMistakes,
    weeklyPlan: props.state.weeklyPlan,
    examSprint: props.state.examSprint,
    todayKey: beijingTodayKey.value
  })
);

/** 今天还可以：排除与「今日第一步」重复的那一项，最多保留 3 行 */
const optionalTasks = computed(() =>
  buildTodayOptionalTasks({
    grade: props.activeGrade,
    completedLevels: props.state.completedLevels,
    completedStoryIds: props.state.chinese.completedStoryIds,
    readingDates: props.state.chinese.readingDates,
    englishActivityDates:
      props.englishSummary.status === 'connected' ? props.englishSummary.activityDates : [],
    mathReviewActivityDates:
      props.mathSummary.status === 'connected' ? props.mathSummary.recentActivityDates : [],
    dueMathReviews: dueMathReviews.value,
    pendingMathPapers:
      props.mathSummary.status === 'connected' ? props.mathSummary.pendingPapers : 0,
    mathConnected: props.mathSummary.status === 'connected',
    dueEnglishReviews: dueEnglishReviews.value,
    englishConnected: props.englishSummary.status === 'connected',
    englishReaderDone:
      props.englishSummary.status === 'connected' ? props.englishSummary.readerCompletedCount : 0,
    englishReaderTotal:
      props.englishSummary.status === 'connected' ? props.englishSummary.readerTotalCount : 12,
    englishMasteredLessons:
      props.englishSummary.status === 'connected' ? props.englishSummary.masteredLessons : 0,
    offlineCached: props.bootMode === 'offline-cached',
    englishHref: props.state.subjectLinks.english,
    mathMistakesHref: props.state.subjectLinks.mathMistakes,
    firstStepDedupeKey: firstStep.value.dedupeKey
  })
);

function openTaskTarget(target: TodayFirstStepTarget) {
  if (target.type === 'submodule') {
    emit('openSubmodule', target.href, target.label);
    return;
  }
  if (target.type === 'math-level') {
    emit('openMathLevel', target.workshopId, target.levelId);
    return;
  }
  if (target.type === 'portal-route') {
    switch (target.route) {
      case 'mental-math':
        emit('openMentalMath');
        return;
      case 'math-sync':
        emit('enterMathFull', 'sync');
        return;
      case 'tape-diagram':
        emit('openTapeDiagram');
        return;
      case 'decimal-vertical':
        emit('openDecimalVertical');
        return;
      case 'area-cutout':
        emit('openAreaCutout');
        return;
      case 'equation-balance':
        emit('openEquationBalance');
        return;
      case 'smart-calc':
        emit('openSmartCalc');
        return;
      case 'fraction-decimal':
        emit('openFractionDecimal');
        return;
      case 'geometry-space':
        emit('openGeometrySpace');
        return;
      case 'math-mock-exam':
        emit('openMathMockExam');
        return;
      case 'science':
        emit('openScience');
        return;
      case 'culture':
        emit('openCultureDiscovery');
        return;
    }
  }
  if (target.type === 'chinese-tool') {
    if (
      target.tool === 'coach' ||
      target.tool === 'drill' ||
      target.tool === 'essay' ||
      target.tool === 'classical' ||
      target.tool === 'word-clinic' ||
      target.tool === 'sentence-craft' ||
      target.tool === 'recite-calendar'
    ) {
      emit('openChineseTool', target.tool);
      return;
    }
    setRail('chinese');
    return;
  }
  autoOpenChineseStory.value = target.storyId;
  setRail('chinese');
}

function runFirstStep() {
  openTaskTarget(firstStep.value.target);
}

const weeklyReport = computed(() =>
  computeWeeklyGoalsAndBadges({
    state: props.state,
    englishSummary: props.englishSummary,
    mathSummary: props.mathSummary
  })
);

function getStarsLit(done: number, total: number): number {
  if (done <= 0 || total <= 0) return 0;
  const r = done / total;
  if (r >= 0.99) return 3;
  if (r >= 0.45) return 2;
  return 1;
}
</script>

<template>
  <div class="os-home-screen" :class="{ 'is-child-focus': isChildFocusMode }">
    <!-- 完整桌面顶部栏（非专注模式） -->
    <header v-if="!isChildFocusMode" class="os1-header" aria-label="羊驼学习机桌面顶部栏">
      <div class="os1-buddy-row">
        <button
          type="button"
          class="os1-buddy-btn float-gentle"
          aria-label="切换伴学小伙伴鼓励语"
          @click="cycleQuote"
        >
          <TabletIcons name="ai-buddy" :size="68" />
        </button>

        <button
          type="button"
          class="os1-speech-pill"
          :class="{ 'is-expanded': quoteExpanded }"
          :aria-expanded="quoteExpanded"
          @click="toggleQuoteBubble"
        >
          <span class="os1-brand-title">羊驼学习机</span>
          <span class="os1-speech-text">{{ activeQuote }}</span>
        </button>
      </div>

      <div class="os1-right-controls">
        <button
          type="button"
          class="fm-trigger-pill"
          aria-label="开启孩子极简专注桌面"
          @click="enableChildFocusMode"
        >
          <span aria-hidden="true">🧸</span>
          <span>孩子专注桌面</span>
        </button>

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
          :aria-label="state.soundEnabled ? '音效：开' : '音效：关'"
          @click="emit('toggleSound')"
        >
          <TabletIcons
            :name="state.soundEnabled ? 'nav-sound-on' : 'nav-sound-off'"
            :size="18"
            class="os1-nav-icon"
          />
        </button>

        <button
          type="button"
          class="os1-eye-pill"
          :class="{ active: state.eyeCareMode }"
          :aria-pressed="state.eyeCareMode"
          :aria-label="state.eyeCareMode ? '护眼模式：开' : '护眼模式：关'"
          @click="emit('toggleEyeCare')"
        >
          <TabletIcons name="nav-eyecare" :size="18" class="os1-nav-icon" />
          <span class="os1-eye-label">护眼</span>
        </button>

        <FocusTimerWidget
          :child-id="activeChildId"
          @focus-snapshot="(snap) => emit('recordFocusSnapshot', snap)"
        />

        <div ref="starPopoverWrapRef" class="os1-star-popover-wrap">
          <button
            type="button"
            class="os1-star-pill"
            data-star-badge
            aria-haspopup="dialog"
            :aria-expanded="starPopoverOpen"
            :aria-label="`已收获 ${resolvedStars.total} 颗星星，查看分科明细`"
            @click="toggleStarPopover"
          >
            <TabletIcons name="nav-star" :size="18" class="os1-nav-icon" />
            <span>{{ resolvedStars.total }}</span>
          </button>

          <div
            v-if="starPopoverOpen"
            class="star-breakdown-popover os1-star-popover"
            role="dialog"
            aria-label="分科星星账本明细"
          >
            <div class="star-breakdown-head">
              <h3 class="star-breakdown-title">我的星星账本</h3>
              <span class="star-breakdown-total"><span aria-hidden="true">★</span> {{ resolvedStars.total }}</span>
            </div>
            <div class="star-breakdown-list">
              <div v-for="row in starBreakdownRows" :key="row.key" class="star-breakdown-row">
                <div class="star-breakdown-meta">
                  <span>{{ row.label }}</span>
                  <span class="star-breakdown-val">{{ row.value }} 颗</span>
                </div>
                <div class="star-breakdown-track">
                  <div
                    class="star-breakdown-fill"
                    :class="row.tone"
                    :style="{ width: `${row.pct}%` }"
                  ></div>
                </div>
              </div>
            </div>
            <p v-if="!resolvedStars.synced" class="os1-star-popover-foot">
              当前展示本机语文与数学星星，联网后自动汇总英语与错题复习星星。
            </p>
          </div>
        </div>

        <button
          type="button"
          class="os1-avatar-btn"
          aria-label="打开家庭与账号中心"
          @click="emit('openParentCorner')"
        >
          <span class="os1-avatar-face" aria-hidden="true">👧</span>
        </button>
      </div>
    </header>

    <!-- 孩子极简专注桌面顶部温和欢迎条 -->
    <header v-else class="fm-header" aria-label="孩子专注桌面顶部栏">
      <div class="fm-header-welcome">
        <span class="fm-welcome-badge" aria-hidden="true">🧸</span>
        <div class="fm-welcome-copy">
          <p class="fm-welcome-title">
            专注模式已开启 · {{ state.childName || '小星星' }}，一次只专注做好一件事
          </p>
          <p class="fm-welcome-sub">
            {{ GRADE_META[activeGrade].label }} · 轻松学完再休息
          </p>
        </div>
      </div>

      <div class="fm-header-actions">
        <div ref="starPopoverWrapRef" class="os1-star-popover-wrap">
          <button
            type="button"
            class="os1-star-pill"
            data-star-badge
            aria-haspopup="dialog"
            :aria-expanded="starPopoverOpen"
            :aria-label="`已收获 ${resolvedStars.total} 颗星星，查看分科明细`"
            @click="toggleStarPopover"
          >
            <TabletIcons name="nav-star" :size="18" class="os1-nav-icon" />
            <span>{{ resolvedStars.total }}</span>
          </button>

          <div
            v-if="starPopoverOpen"
            class="star-breakdown-popover os1-star-popover"
            role="dialog"
            aria-label="分科星星账本明细"
          >
            <div class="star-breakdown-head">
              <h3 class="star-breakdown-title">我的星星账本</h3>
              <span class="star-breakdown-total"><span aria-hidden="true">★</span> {{ resolvedStars.total }}</span>
            </div>
            <div class="star-breakdown-list">
              <div v-for="row in starBreakdownRows" :key="row.key" class="star-breakdown-row">
                <div class="star-breakdown-meta">
                  <span>{{ row.label }}</span>
                  <span class="star-breakdown-val">{{ row.value }} 颗</span>
                </div>
                <div class="star-breakdown-track">
                  <div
                    class="star-breakdown-fill"
                    :class="row.tone"
                    :style="{ width: `${row.pct}%` }"
                  ></div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <button
          type="button"
          class="os1-eye-pill"
          :class="{ active: state.soundEnabled }"
          :aria-pressed="state.soundEnabled"
          :aria-label="state.soundEnabled ? '音效：开' : '音效：关'"
          @click="emit('toggleSound')"
        >
          <TabletIcons
            :name="state.soundEnabled ? 'nav-sound-on' : 'nav-sound-off'"
            :size="18"
            class="os1-nav-icon"
          />
        </button>

        <button
          type="button"
          class="os1-eye-pill"
          :class="{ active: state.eyeCareMode }"
          :aria-pressed="state.eyeCareMode"
          :aria-label="state.eyeCareMode ? '护眼模式：开' : '护眼模式：关'"
          @click="emit('toggleEyeCare')"
        >
          <TabletIcons name="nav-eyecare" :size="18" class="os1-nav-icon" />
          <span class="os1-eye-label">护眼</span>
        </button>

        <button
          type="button"
          class="fm-exit-btn"
          :aria-expanded="configuredUnlockPin ? pinPadOpen : undefined"
          @click="requestExitChildFocusMode"
        >
          <span aria-hidden="true">🔓</span>
          <span>切回完整桌面</span>
        </button>
      </div>
    </header>

    <!-- 轻内联 4 位家长数字 PIN 校验面板（0-9 点选，零系统键盘、零 window.prompt） -->
    <section
      v-if="isChildFocusMode && pinPadOpen"
      class="fm-pin-panel"
      role="region"
      aria-label="家长 4 位口令校验"
    >
      <div class="fm-pin-head">
        <h2 class="fm-pin-title">🔐 家长口令验证</h2>
        <button type="button" class="fm-pin-cancel-btn" @click="closePinPad">
          取消
        </button>
      </div>
      <p class="fm-pin-sub">请点选 4 位解锁数字，切回完整桌面</p>

      <div class="fm-pin-dots" aria-live="polite" :aria-label="`已输入 ${pinDigits.length} 位，共 4 位`">
        <span
          v-for="idx in 4"
          :key="idx"
          class="fm-pin-dot"
          :class="{ 'is-filled': idx <= pinDigits.length }"
          aria-hidden="true"
        ></span>
      </div>

      <p v-if="pinError" class="fm-pin-error" role="alert">
        {{ pinError }}
      </p>

      <div class="fm-pin-keypad" role="group" aria-label="数字点选键盘">
        <button
          v-for="digit in PIN_ROW_KEYS"
          :key="digit"
          type="button"
          class="fm-pin-key"
          @click="pressPinDigit(digit)"
        >
          {{ digit }}
        </button>
        <button
          type="button"
          class="fm-pin-key is-fn"
          @click="clearPinDigits"
        >
          清空
        </button>
        <button
          type="button"
          class="fm-pin-key"
          @click="pressPinDigit('0')"
        >
          0
        </button>
        <button
          type="button"
          class="fm-pin-key is-fn"
          aria-label="删除一位"
          @click="backspacePinDigit"
        >
          ⌫
        </button>
      </div>
    </section>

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

    <!-- v12 考前 7 天冲刺温和提示条（仅完整桌面且启用时显示） -->
    <section
      v-if="!isChildFocusMode && railTab === 'ai' && examSprintHomeSummary && examSprintHomeSummary.visible"
      class="v12-sprint-banner"
      aria-label="考前 7 天冲刺提示"
    >
      <div class="v12-sprint-banner-copy">
        <div class="v12-sprint-banner-head">
          <span class="v12-sprint-pill">🎯 {{ examSprintHomeSummary.countdown.badgeText }}</span>
          <span class="v12-sprint-progress">
            7 日冲刺已完成 {{ examSprintHomeSummary.completedCount }}/{{ examSprintHomeSummary.totalDays }} 天
          </span>
        </div>
        <h2 class="v12-sprint-banner-title">{{ examSprintHomeSummary.countdown.headline }}</h2>
      </div>
      <button
        type="button"
        class="v12-sprint-banner-cta"
        @click="emit('openExamSprint')"
      >
        打开冲刺日程与 A4 手卡 →
      </button>
    </section>

    <!-- 今日第一步：单一主行动，一键直达（仅完整桌面） -->
    <section
      v-if="!isChildFocusMode && railTab === 'ai'"
      class="os1-first-step"
      :class="`kind-${firstStep.kind}`"
      aria-labelledby="portal-first-step-title"
    >
      <span class="os1-first-step-emblem" aria-hidden="true">{{ firstStep.emoji }}</span>
      <div class="os1-first-step-copy">
        <p class="os1-first-step-kicker">
          {{ firstStep.kicker || '今日第一步' }} · 约 {{ firstStep.estimateLabel }}
        </p>
        <h2 id="portal-first-step-title" class="os1-first-step-title">{{ firstStep.title }}</h2>
        <p class="os1-first-step-detail">{{ firstStep.detail }}</p>
      </div>
      <button type="button" class="os1-first-step-cta" @click="runFirstStep">
        {{ firstStep.actionLabel }} <span aria-hidden="true">→</span>
      </button>
    </section>

    <!-- v15 高可见度：今日 15 分钟一键托管陪学 + 周末三科 A4 复习卷双入口（仅完整桌面） -->
    <section
      v-if="!isChildFocusMode && railTab === 'ai'"
      class="v15-home-companion-grid"
      aria-label="今日 15 分钟托管陪学与周末三科 A4 复习卷"
    >
      <article
        class="v15-companion-hero-card"
        :class="{ 'is-done-today': guidedSessionDoneToday }"
      >
        <div class="v15-companion-hero-copy">
          <div class="v15-companion-hero-head">
            <span class="v15-companion-badge">🚀 今日 15 分钟一键托管陪学</span>
            <span class="v15-companion-status" :class="{ 'is-done': guidedSessionDoneToday }">
              {{ guidedSessionDoneToday ? '✓ 今日已完成' : '自动按 44 格热力图排关 · +3 星' }}
            </span>
          </div>
          <p class="v15-companion-desc">
            热身清错 3 分 → 数学攻坚 5 分 → 语文园地 4 分 → 英语收尾 3 分 · 累计已陪学 <strong>{{ guidedSessionDaysCount }}</strong> 天
          </p>
        </div>
        <button
          type="button"
          class="v15-companion-cta"
          @click="emit('openGuidedCompanion')"
        >
          {{ guidedSessionDoneToday ? '再来一轮保鲜 →' : '立即一键托管 →' }}
        </button>
      </article>

      <article class="v15-weekend-pack-card">
        <div class="v15-companion-hero-copy">
          <div class="v15-companion-hero-head">
            <span class="v15-companion-badge is-pack">🖨️ 周末三科 A4 复习卷</span>
            <span class="v15-companion-status is-pack">语数外合一 · 含家长标答</span>
          </div>
          <p class="v15-companion-desc">
            按四上 / 四下 / 全年与 20 / 35 分钟一键组卷，清洁 A4 直接打印
          </p>
        </div>
        <button
          type="button"
          class="v15-companion-cta is-pack"
          @click="emit('openWeekendPack')"
        >
          生成周末 A4 卷 →
        </button>
      </article>
    </section>

    <!-- v14 跨科 3 分钟清错快刷紧凑入口卡（仅完整桌面） -->
    <section
      v-if="!isChildFocusMode && railTab === 'ai'"
      class="v14-mistake-sprint-strip"
      :class="{ 'is-done-today': mistakeClearedToday }"
      aria-label="今日 3 分钟消灭 3 道错题快刷入口"
    >
      <div class="v14-sprint-strip-copy">
        <div class="v14-sprint-strip-head">
          <span class="v14-sprint-strip-badge">⚡ 今日 3 分钟消灭 3 道错题</span>
          <span class="v14-sprint-strip-status" :class="{ 'is-done': mistakeClearedToday }">
            {{ mistakeClearedToday ? '✓ 今日已清错打卡' : '待打卡 · 完赛奖 +2★' }}
          </span>
        </div>
        <p class="v14-sprint-strip-meta">
          数学未消错题 <strong>{{ unresolvedMathMistakeCount }}</strong> 道 ·
          语文易错词 <strong>{{ chineseWrongWordCount }}</strong> 个 ·
          累计清错 <strong>{{ mistakeClearDaysCount }}</strong> 天
        </p>
      </div>
      <button
        type="button"
        class="v14-sprint-strip-cta"
        @click="emit('openMistakeSprint')"
      >
        {{ mistakeClearedToday ? '再来一轮保鲜 →' : '立即消灭 3 题 →' }}
      </button>
    </section>

    <!-- v13 最近练过：单行清爽快捷胶囊条（仅完整桌面） -->
    <section
      v-if="!isChildFocusMode && railTab === 'ai' && recentActivities && recentActivities.length > 0"
      class="v13-recent-strip"
      aria-label="最近练过快捷入口"
    >
      <span class="v13-recent-label"><span aria-hidden="true">⏱️</span> 最近练过</span>
      <div class="v13-recent-pills" role="list">
        <button
          v-for="item in recentActivities"
          :key="item.id"
          type="button"
          role="listitem"
          class="v13-recent-pill"
          :class="`is-${item.subject}`"
          @click="emit('openRecentActivity', item)"
        >
          <span aria-hidden="true">{{ item.icon }}</span>
          <span>{{ item.title }}</span>
        </button>
      </div>
    </section>

    <!-- 家长今日陪学任务清单横向胶囊条（仅完整桌面） -->
    <section
      v-if="!isChildFocusMode && railTab === 'ai' && todayWeeklyPlan.enabled && todayWeeklyPlan.totalCount > 0"
      class="os1-weekly-plan-strip"
      aria-label="今日陪学清单"
    >
      <div class="os1-weekly-plan-head">
        <strong>📋 今日陪学清单（已完成 {{ todayWeeklyPlan.doneCount }}/{{ todayWeeklyPlan.totalCount }}）</strong>
        <button
          type="button"
          class="os1-weekly-plan-edit"
          @click="emit('openParentCorner')"
        >
          调整任务单 ›
        </button>
      </div>
      <div class="os1-weekly-plan-pills" role="list">
        <div
          v-for="item in todayWeeklyPlan.items"
          :key="item.code"
          role="listitem"
          class="os1-weekly-plan-pill"
          :class="{ 'is-done': item.done }"
        >
          <button
            type="button"
            class="os1-weekly-plan-check"
            :aria-pressed="item.done"
            :aria-label="item.done ? `取消勾选 ${item.label}` : `标记完成 ${item.label}`"
            @click="emit('toggleWeeklyTaskDone', { dateKey: todayWeeklyPlan.dateKey, taskCode: item.code })"
          >
            {{ item.done ? '✓' : '' }}
          </button>
          <button
            type="button"
            class="os1-weekly-plan-go"
            @click="openTaskTarget(item.resolvedTarget)"
          >
            <span aria-hidden="true">{{ item.emoji }}</span>
            <span>{{ item.label }}</span>
            <small>{{ item.estimateMinutes }}分</small>
          </button>
        </div>
      </div>
    </section>

    <div v-if="!isChildFocusMode && railTab === 'ai'" class="os1-teacher-sublink-row">
      <button
        type="button"
        class="os1-teacher-sublink v18-badge-hall-sublink"
        :class="{ 'has-claimable': badgeHallReport.claimableCount > 0 }"
        @click="emit('openBadges')"
      >
        <span aria-hidden="true">🏆</span>
        <span>
          羊驼四年级探险勋章馆 & 连胜日历（已点亮 {{ badgeHallReport.unlockedCount }} / {{ badgeHallReport.totalCount }} 枚）›
        </span>
        <span
          v-if="badgeHallReport.claimableCount > 0"
          class="v18-claimable-pill"
          :aria-label="`有 ${badgeHallReport.claimableCount} 枚待领星勋章，共 +${badgeHallReport.claimableStars} 颗星`"
        >
          待领 {{ badgeHallReport.claimableCount }} 枚 +{{ badgeHallReport.claimableStars }}★
        </span>
      </button>
      <button type="button" class="os1-teacher-sublink is-alpaca-room" @click="emit('openAlpacaRoom')">
        <span aria-hidden="true">🦙</span>
        <span>羊驼小屋（可用 {{ availableAlpacaStars }}★）· {{ alpacaThemeBadge }} ›</span>
      </button>
      <button type="button" class="os1-teacher-sublink is-wish-rewards" @click="emit('openWishRewards')">
        <span aria-hidden="true">🎁</span>
        <span>心愿兑换券 ›</span>
        <span v-if="pendingWishCount > 0" class="v12-pending-dot" :aria-label="`有 ${pendingWishCount} 条待家长核销`">
          {{ pendingWishCount }}
        </span>
      </button>
      <button type="button" class="os1-teacher-sublink" @click="emit('openTeacherMode')">
        <span aria-hidden="true">👩‍🏫</span>
        <span>女儿当小老师 · 考考爸妈 ›</span>
      </button>
    </div>

    <!-- 孩子极简专注桌面首屏（真正做减法：唯一主卡 + 三科清透大卡 + 最近练过 3 项 + 温和折叠提示） -->
    <main
      v-if="isChildFocusMode && (railTab === 'ai' || railTab === 'report')"
      class="fm-stage"
      aria-label="孩子极简专注桌面"
    >
      <!-- 第一屏唯一主卡 -->
      <section class="fm-hero-card" aria-labelledby="fm-hero-heading">
        <div class="fm-hero-top">
          <span class="fm-hero-kicker">🌟 今日专注主任务 · {{ GRADE_META[activeGrade].label }}</span>
          <span v-if="guidedSessionDoneToday" class="fm-hero-done-pill">✓ 今日陪学已完成</span>
        </div>
        <h1 id="fm-hero-heading" class="fm-hero-heading">
          先完成今日 15 分钟陪学，轻松拿星星
        </h1>
        <p class="fm-hero-desc">
          清错热身 → 数学攻坚 → 语文园地 → 英语收尾，一步一步跟着做就好
        </p>
        <div class="fm-hero-actions">
          <button
            type="button"
            class="fm-primary-cta"
            @click="emit('openGuidedCompanion')"
          >
            <span aria-hidden="true">🚀</span>
            <span>{{ guidedSessionDoneToday ? '再来一轮 15 分钟托管陪学' : '开始今日 15 分钟一键托管陪学' }}</span>
          </button>
          <button
            type="button"
            class="fm-secondary-cta"
            @click="emit('openMistakeSprint')"
          >
            <span aria-hidden="true">🎯</span>
            <span>3 分钟消灭 3 道错题</span>
          </button>
        </div>
      </section>

      <!-- 三科清透大卡片（无冗余角标，点击直接进学科） -->
      <section class="fm-subjects-grid" aria-label="三科学习入口">
        <button
          type="button"
          class="fm-subject-card is-chinese"
          @click="setRail('chinese')"
        >
          <TabletIcons name="chinese" :size="72" />
          <span class="fm-subject-copy">
            <span class="fm-subject-title">语文</span>
            <span class="fm-subject-sub">每日精读与字词</span>
          </span>
        </button>

        <button
          type="button"
          class="fm-subject-card is-math"
          @click="setRail('math')"
        >
          <TabletIcons name="balance" :size="72" />
          <span class="fm-subject-copy">
            <span class="fm-subject-title">数学</span>
            <span class="fm-subject-sub">教材同步与思维</span>
          </span>
        </button>

        <button
          type="button"
          class="fm-subject-card is-english"
          @click="setRail('english')"
        >
          <TabletIcons name="english" :size="72" />
          <span class="fm-subject-copy">
            <span class="fm-subject-title">英语</span>
            <span class="fm-subject-sub">课本听读与绘本</span>
          </span>
        </button>
      </section>

      <!-- 最近练过（最多 3 项）极简快捷条 -->
      <section
        v-if="focusRecentActivities.length > 0"
        class="fm-recent-strip"
        aria-label="最近练过"
      >
        <span class="fm-recent-label"><span aria-hidden="true">⏱️</span> 最近练过</span>
        <div class="fm-recent-pills" role="list">
          <button
            v-for="item in focusRecentActivities"
            :key="item.id"
            type="button"
            role="listitem"
            class="fm-recent-pill"
            @click="emit('openRecentActivity', item)"
          >
            <span aria-hidden="true">{{ item.icon }}</span>
            <span>{{ item.title }}</span>
          </button>
        </div>
      </section>

      <!-- v18 专注桌面轻激励打卡入口：探险勋章馆 & 连胜日历 -->
      <section class="v18-focus-badge-strip" aria-label="羊驼四年级探险勋章馆与连胜日历入口">
        <button
          type="button"
          class="v18-focus-badge-btn"
          :class="{ 'has-claimable': badgeHallReport.claimableCount > 0 }"
          @click="emit('openBadges')"
        >
          <span class="v18-focus-badge-copy">
            <strong>
              <span aria-hidden="true">🏆</span> 羊驼四年级探险勋章馆 & 连胜日历
            </strong>
            <span>
              已点亮 {{ badgeHallReport.unlockedCount }} / {{ badgeHallReport.totalCount }} 枚
              <template v-if="badgeHallReport.streak.currentStreak > 0">
                · 连胜 {{ badgeHallReport.streak.currentStreak }} 天
              </template>
            </span>
          </span>
          <span class="v18-focus-badge-tail">
            <span v-if="badgeHallReport.claimableCount > 0" class="v18-claimable-pill">
              待领 {{ badgeHallReport.claimableCount }} 枚 +{{ badgeHallReport.claimableStars }}★
            </span>
            <span v-else class="v18-focus-badge-go">打卡领星 →</span>
          </span>
        </button>
      </section>

      <!-- 温和折叠提示 -->
      <p class="fm-collapsed-note" role="note">
        <span aria-hidden="true">🌿</span>
        <span>家长管理与打印工具已在专注模式中收起</span>
      </p>
    </main>

    <!-- 专注模式进入学科子页时的精简顶部返回与三科切换条 -->
    <nav
      v-if="isChildFocusMode && (railTab === 'chinese' || railTab === 'math' || railTab === 'english')"
      class="fm-subject-subbar"
      aria-label="专注模式学科导航"
    >
      <button type="button" class="fm-back-home-btn" @click="setRail('ai')">
        <span aria-hidden="true">←</span> 返回专注首页
      </button>
      <div class="fm-subbar-tabs" role="group" aria-label="切换学科">
        <button
          type="button"
          class="fm-subbar-tab"
          :class="{ active: railTab === 'chinese' }"
          :aria-current="railTab === 'chinese' ? 'page' : undefined"
          @click="setRail('chinese')"
        >
          语文
        </button>
        <button
          type="button"
          class="fm-subbar-tab"
          :class="{ active: railTab === 'math' }"
          :aria-current="railTab === 'math' ? 'page' : undefined"
          @click="setRail('math')"
        >
          数学
        </button>
        <button
          type="button"
          class="fm-subbar-tab"
          :class="{ active: railTab === 'english' }"
          :aria-current="railTab === 'english' ? 'page' : undefined"
          @click="setRail('english')"
        >
          英语
        </button>
      </div>
    </nav>

    <!-- 参考图 1 中央主舞台：完整桌面为左侧 5 栏 + 主内容；专注模式下仅用于承载语/数/英单列沉浸内容 -->
    <main
      v-if="!isChildFocusMode || (railTab !== 'ai' && railTab !== 'report')"
      class="os1-stage"
      :class="{ 'fm-subject-stage': isChildFocusMode }"
      aria-label="学习机桌面主区域"
    >
      <!-- 左侧半透明蓝紫竖排学科栏（专注模式下自动隐藏） -->
      <nav v-if="!isChildFocusMode" class="os1-left-rail" aria-label="学科导航栏">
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
        <section class="os1-blue-panel os1-plan-panel" aria-label="今天还可以做的学习清单">
          <div class="os1-panel-head">
            <div>
              <h2>今天还可以</h2>
              <p class="os1-panel-date">
                {{ todayLabel }} · 语数外轻伴学{{ recentActivity.currentStreak > 0 ? ` · 连续 ${recentActivity.currentStreak} 天` : '' }}
              </p>
            </div>
          </div>

          <div class="os1-plan-list">
            <template v-for="task in optionalTasks" :key="task.id">
              <a
                v-if="task.target.type === 'submodule'"
                class="os1-plan-row"
                :class="{ 'is-done': task.doneToday }"
                :href="task.target.href"
                @click.prevent="openTaskTarget(task.target)"
              >
                <div class="os1-plan-copy">
                  <span class="os1-plan-name">{{ task.title }}</span>
                  <span class="os1-plan-time">{{ task.meta }}</span>
                </div>
                <div class="os1-plan-tail">
                  <em v-if="task.offlineOnly" class="os1-offline-chip">联网可用</em>
                  <em v-else-if="task.doneToday" class="os1-done-chip">
                    <span aria-hidden="true">✓</span> 已完成
                  </em>
                  <em v-else class="os1-done-chip is-todo">
                    <span class="os1-todo-dot" aria-hidden="true"></span> 待开始
                  </em>
                  <span class="os1-plan-emblem" :class="task.emblemTone" aria-hidden="true">{{ task.emblemIcon }}</span>
                </div>
              </a>

              <button
                v-else
                type="button"
                class="os1-plan-row"
                :class="{ 'is-done': task.doneToday }"
                @click="openTaskTarget(task.target)"
              >
                <div class="os1-plan-copy">
                  <span class="os1-plan-name">{{ task.title }}</span>
                  <span class="os1-plan-time">{{ task.meta }}</span>
                </div>
                <div class="os1-plan-tail">
                  <em v-if="task.doneToday" class="os1-done-chip">
                    <span aria-hidden="true">✓</span> 已完成
                  </em>
                  <em v-else class="os1-done-chip is-todo">
                    <span class="os1-todo-dot" aria-hidden="true"></span> 待开始
                  </em>
                  <span class="os1-plan-emblem" :class="task.emblemTone" aria-hidden="true">{{ task.emblemIcon }}</span>
                </div>
              </button>
            </template>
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

            <button type="button" class="os1-glass-tile is-teacher-tile" @click="emit('openTeacherMode')">
              <TabletIcons name="teacher" :size="82" />
              <strong>女儿当小老师</strong>
            </button>
          </div>
        </section>
      </template>

      <!-- TAB 2：语文（原生完整内嵌羊驼语文） -->
      <ChineseStudio
        v-else-if="railTab === 'chinese'"
        :active-child-id="activeChildId"
        :child-name="state.childName"
        :grade="activeGrade"
        :chinese-state="state.chinese"
        :reading-coach-ids="state.chinese.readingCoachIds ?? []"
        :language-drill-stats="state.chinese.languageDrillStats"
        :total-stars="resolvedStars.total"
        :auto-open-story-id="resolvedAutoOpenChineseStory"
        @save-story-note="(payload) => emit('saveChineseNote', payload)"
        @toggle-favorite="(title) => emit('toggleChineseFavorite', title)"
        @save-sentence-imitation="(payload) => emit('saveSentenceImitation', payload)"
        @remove-sentence-imitation="(title) => emit('removeSentenceImitation', title)"
        @record-recite-blank="(payload) => emit('recordChineseReciteBlank', payload)"
        @toggle-dictation-wrong-word="(payload) => emit('toggleDictationWrongWord', payload)"
        @open-chinese-tool="(tool) => emit('openChineseTool', tool)"
        @consumed-auto-open="handleConsumedAutoOpenChineseStory"
      />

      <!-- TAB 3：数学（页内切换！顶部家长条直达数学错题本，确保手机端无须滚动即可找到） -->
      <section v-else-if="railTab === 'math'" class="os1-white-stage" aria-label="奇思数学思维四联工坊面板">
        <div class="os1-white-head">
          <div>
            <h2><span aria-hidden="true">🎮</span> 奇思数学思维 · {{ currentGradeInfo.label }}（已点亮 {{ gradeDoneCount }}/{{ gradeTotalCount }} 关）</h2>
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
            <button type="button" class="os2-parent-mini-link" @click="emit('enterMathFull', 'sync')">
              全部 {{ allMathTotalLevels }} 关目录 ›
            </button>
          </div>
        </div>

        <!-- 人教版教材同步主线入口 -->
        <div class="os1-live-strip light" aria-label="人教版教材同步闯关">
          <div class="os1-live-pills">
            <strong><span aria-hidden="true">📘</span> 人教版教材同步 · {{ currentGradeInfo.label }}</strong>
            <span class="os1-live-pill">已掌握 {{ syncDoneForGrade }}/{{ syncCatalogForGrade.length }} 关</span>
            <span v-if="nextSyncLevelForGrade" class="os1-live-pill">
              推荐：{{ nextSyncLevelForGrade.unitCode }} {{ nextSyncLevelForGrade.title }}
            </span>
          </div>
          <div style="display: flex; gap: 8px; flex-wrap: wrap;">
            <button
              v-if="nextSyncLevelForGrade"
              type="button"
              class="btn btn-primary"
              @click="emit('openCurriculumLevel', nextSyncLevelForGrade.id)"
            >
              开始同步闯关 →
            </button>
            <button
              type="button"
              class="os2-parent-mini-link"
              @click="emit('enterMathFull', 'sync')"
            >
              全部单元目录
            </button>
          </div>
        </div>

        <!-- 数学专项实验室直达入口 -->
        <div class="os1-math-v10-grid" aria-label="数学专题实验室与模拟小测">
          <button
            type="button"
            class="os1-math-v10-card is-amber"
            @click="emit('openSpeedSprint')"
          >
            <div class="os1-math-v10-head">
              <strong><span aria-hidden="true">⚡</span> 计算 & 单位换算 2 分钟满分冲关</strong>
              <span class="os1-live-pill">
                {{
                  speedSprintTotalRounds > 0
                    ? `最高 ${speedSprintBestScore} 分 · 连对 ${speedSprintBestStreak}`
                    : '含草稿纸 + A4 速算单'
                }}
              </span>
            </div>
            <p>乘除竖式、简便运算、单位换算与小数速算，零键盘直答 + A4 打印 →</p>
          </button>
          <button
            type="button"
            class="os1-math-v10-card is-coral"
            @click="emit('openMulChart')"
          >
            <div class="os1-math-v10-head">
              <strong><span aria-hidden="true">🧮</span> 三位数乘两位数 & 条形统计图（{{ MUL_CHART_TOTAL }} 关）</strong>
              <span class="os1-live-pill">已过 {{ mulChartDoneCount }}/{{ MUL_CHART_TOTAL }}</span>
            </div>
            <p>17 单元教具 100% 收官：竖式对位、积的规律促销排雷与复式统计图 →</p>
          </button>
          <button
            type="button"
            class="os1-math-v10-card is-sky"
            @click="emit('openAngleCalc')"
          >
            <div class="os1-math-v10-head">
              <strong><span aria-hidden="true">📐</span> 动态量角器 & 四则括号手术台（{{ ANGLE_CALC_TOTAL }} 关）</strong>
              <span class="os1-live-pill">已过 {{ angleCalcDoneCount }}/{{ ANGLE_CALC_TOTAL }}</span>
            </div>
            <p>透明量角器防读反、钟面夹角、中括号运算顺序与小数点搬家 →</p>
          </button>
          <button
            type="button"
            class="os1-math-v10-card is-teal"
            @click="emit('openSpatialStrategy')"
          >
            <div class="os1-math-v10-head">
              <strong><span aria-hidden="true">🧊</span> 空间与策略双实验室（{{ SPATIAL_STRATEGY_TOTAL }} 关）</strong>
              <span class="os1-live-pill">已过 {{ spatialStrategyDoneCount }}/{{ SPATIAL_STRATEGY_TOTAL }}</span>
            </div>
            <p>四下立体积木三视图、轴对称平移拼面积与租船购票最省钱 →</p>
          </button>

          <button
            type="button"
            class="os1-math-v10-card is-violet"
            @click="emit('openNumberDivision')"
          >
            <div class="os1-math-v10-head">
              <strong><span aria-hidden="true">🔢</span> 大数与除数试商（{{ NUMBER_DIVISION_TOTAL }} 关）</strong>
              <span class="os1-live-pill">已过 {{ numberDivisionDoneCount }}/{{ NUMBER_DIVISION_TOTAL }}</span>
            </div>
            <p>四上亿级四位分级读写、试商调商竖式台与公顷平方千米 →</p>
          </button>

          <button
            type="button"
            class="os1-math-v10-card is-amber"
            @click="emit('openThinkingModels')"
          >
            <div class="os1-math-v10-head">
              <strong><span aria-hidden="true">🐔</span> 思维模型与统计（{{ THINKING_MODELS_TOTAL }} 关）</strong>
              <span class="os1-live-pill">已过 {{ thinkingModelsDoneCount }}/{{ THINKING_MODELS_TOTAL }}</span>
            </div>
            <p>鸡兔同笼假设变身、平均数移多补少与烙饼沏茶统筹优化 →</p>
          </button>

          <button
            type="button"
            class="os1-math-v10-card is-teal"
            @click="emit('openFractionDecimal')"
          >
            <div class="os1-math-v10-head">
              <strong><span aria-hidden="true">🍕</span> 分数与小数桥梁（{{ FRACTION_DECIMAL_TOTAL }} 关）</strong>
              <span class="os1-live-pill">已过 {{ fractionDecimalDoneCount }}/{{ FRACTION_DECIMAL_TOTAL }}</span>
            </div>
            <p>百格图与数轴直观建模，主攻四下小数意义与分小互化 →</p>
          </button>

          <button
            type="button"
            class="os1-math-v10-card is-sky"
            @click="emit('openGeometrySpace')"
          >
            <div class="os1-math-v10-head">
              <strong><span aria-hidden="true">📐</span> 图形与空间观察（{{ GEOMETRY_SPACE_TOTAL }} 关）</strong>
              <span class="os1-live-pill">已过 {{ geometrySpaceDoneCount }}/{{ GEOMETRY_SPACE_TOTAL }}</span>
            </div>
            <p>量角器读角、四上梯形找高剪拼、三视图观察与展开图 →</p>
          </button>

          <button
            type="button"
            class="os1-math-v10-card is-mint"
            @click="emit('openTapeDiagram')"
          >
            <div class="os1-math-v10-head">
              <strong><span aria-hidden="true">📐</span> 线段图工坊（{{ TAPE_DIAGRAM_TOTAL }} 关）</strong>
              <span class="os1-live-pill">已攻克 {{ tapeDoneCount }}/{{ TAPE_DIAGRAM_TOTAL }}</span>
            </div>
            <p>动手等分线段，看透和差倍、归一与行程应用题 →</p>
          </button>

          <button
            type="button"
            class="os1-math-v10-card is-sky"
            @click="emit('openMathMockExam')"
          >
            <div class="os1-math-v10-head">
              <strong><span aria-hidden="true">📝</span> 20 分钟模拟小测</strong>
              <span class="os1-live-pill">
                {{
                  mathMockExamBestScore !== null
                    ? `最高 ${mathMockExamBestScore} 分 · ${mathMockExamCount} 次`
                    : '期中/期末诊断 + A4 卷'
                }}
              </span>
            </div>
            <p>限时 10 题实战诊断，错题自动回流同步错题本 →</p>
          </button>

          <button
            type="button"
            class="os1-math-v10-card is-amber"
            @click="emit('openDecimalVertical')"
          >
            <div class="os1-math-v10-head">
              <strong><span aria-hidden="true">🔢</span> 小数竖式教练（{{ DECIMAL_VERTICAL_TOTAL }} 关）</strong>
              <span class="os1-live-pill">已过 {{ decimalDoneCount }}/{{ DECIMAL_VERTICAL_TOTAL }}</span>
            </div>
            <p>小数点对齐、末尾补 0 与小数乘法数小数位专项训练 →</p>
          </button>

          <button
            type="button"
            class="os1-math-v10-card is-violet"
            @click="emit('openAreaCutout')"
          >
            <div class="os1-math-v10-head">
              <strong><span aria-hidden="true">🧩</span> 图形割补面积（{{ AREA_CUTOUT_TOTAL }} 关）</strong>
              <span class="os1-live-pill">已过 {{ areaDoneCount }}/{{ AREA_CUTOUT_TOTAL }}</span>
            </div>
            <p>动手平移旋转拼合平行四边形、三角形与梯形推导面积 →</p>
          </button>

          <button
            type="button"
            class="os1-math-v10-card is-teal"
            @click="emit('openEquationBalance')"
          >
            <div class="os1-math-v10-head">
              <strong><span aria-hidden="true">⚖️</span> 简易方程天平（{{ EQUATION_BALANCE_TOTAL }} 关）</strong>
              <span class="os1-live-pill">已过 {{ equationDoneCount }}/{{ EQUATION_BALANCE_TOTAL }}</span>
            </div>
            <p>看天平建式与代入验算，轻松掌握等式性质解方程 →</p>
          </button>

          <button
            type="button"
            class="os1-math-v10-card is-coral"
            @click="emit('openSmartCalc')"
          >
            <div class="os1-math-v10-head">
              <strong><span aria-hidden="true">🧠</span> 运算律巧算教练（{{ SMART_CALC_TOTAL }} 关）</strong>
              <span class="os1-live-pill">已过 {{ smartCalcDoneCount }}/{{ SMART_CALC_TOTAL }}</span>
            </div>
            <p>凑整好朋友 + 乘法分配律拆式 + 3 分钟挑战与 A4 卷 →</p>
          </button>
        </div>

        <div class="os1-live-strip light">
          <div class="os1-live-pills">
            <strong><span aria-hidden="true">📄</span> 数学错题本与 A4 打印</strong>
            <template v-if="mathSummary.status === 'connected'">
              <span class="os1-live-pill">{{ mathSummary.childName }}</span>
              <span class="os1-live-pill">试卷 {{ mathSummary.paperCount }} 份</span>
              <span class="os1-live-pill">待核对 {{ mathSummary.pendingPapers }} 份</span>
              <span class="os1-live-pill">今日到期复习 {{ mathSummary.dueReviews }} 题</span>
            </template>
            <span v-else-if="mathSummary.status === 'loading'" class="os1-live-pill is-skeleton star-skeleton" role="status">
              <span class="star-sr-only">数学错题进度同步中</span>
            </span>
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
            进入数学错题本 <span aria-hidden="true">→</span>
          </a>
        </div>

        <div class="os2-four-cards">
          <article class="os2-pillar cyan compact">
            <div class="os2-pillar-art"><TabletIcons name="balance" :size="92" /></div>
            <h3 class="os2-pillar-title">魔法天平屋</h3>
            <div class="os2-pillar-stats">
              <p>进度：<strong class="stat-cyan">{{ balDone }}/{{ balanceForGrade.length }} 关</strong></p>
              <div class="os2-stars-row" aria-hidden="true">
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
              <div class="os2-stars-row" aria-hidden="true">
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
              <div class="os2-stars-row" aria-hidden="true">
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
              <div class="os2-stars-row" aria-hidden="true">
                <span v-for="i in 3" :key="i" class="os2-star" :class="{ lit: i <= getStarsLit(logDone, logicForGrade.length) }">★</span>
              </div>
            </div>
            <button type="button" class="os2-chamfer-btn amber" @click="emit('openLogicQuick')">
              去破案
            </button>
          </article>
        </div>
      </section>

      <!-- TAB 4：英语（页内切换 + 同源实时进度 + 直达 /english/ 完整工作台） -->
      <section v-else-if="railTab === 'english'" class="os1-white-stage" aria-label="羊驼英语桌面面板">
        <div class="os1-white-head">
          <div>
            <h2><span aria-hidden="true">🎧</span> 羊驼英语 · 课本听读与词句乐园</h2>
            <p>同步 4A / 4B 课本跟读音频、逐词高亮阅读、4 款词句游戏与艾宾浩斯复习</p>
          </div>
          <a
            class="os2-chamfer-btn cyan"
            style="min-width: auto; padding: 9px 22px;"
            :href="state.subjectLinks.english"
            @click.prevent="emit('openSubmodule', state.subjectLinks.english, '羊驼英语')"
          >
            进入完整羊驼英语 <span aria-hidden="true">→</span>
          </a>
        </div>

        <div class="os1-live-strip light">
          <div class="os1-live-pills">
            <strong><span aria-hidden="true">☁️</span> 云端英语学习状态</strong>
            <template v-if="englishSummary.status === 'connected'">
              <span class="os1-live-pill"><span aria-hidden="true">👧</span> {{ englishSummary.childName }}</span>
              <span class="os1-live-pill">近 7 天任务 {{ englishSummary.weekTasks }} 次</span>
              <span class="os1-live-pill">测验达标 {{ englishSummary.masteredLessons }} 课</span>
              <span class="os1-live-pill">待巩固错题 {{ englishSummary.dueReviews }} 题</span>
            </template>
            <span v-else-if="englishSummary.status === 'loading'" class="os1-live-pill is-skeleton star-skeleton" role="status">
              <span class="star-sr-only">英语进度同步中</span>
            </span>
            <span v-else class="os1-live-pill">
              当前离线 · 羊驼英语恢复联网后可用
            </span>
          </div>
          <a
            class="os2-parent-mini-link"
            :href="joinSubjectHash(state.subjectLinks.english, '#/review')"
            @click.prevent="emit('openSubmodule', joinSubjectHash(state.subjectLinks.english, '#/review'), '英语错题巩固')"
          >
            错题巩固 <span aria-hidden="true">→</span>
          </a>
        </div>

        <div class="os1-inline-three">
          <a
            class="os2-pillar cyan compact"
            :href="joinSubjectHash(state.subjectLinks.english, '#/curriculum')"
            @click.prevent="emit('openSubmodule', joinSubjectHash(state.subjectLinks.english, '#/curriculum'), '4A / 4B 校内同步课本')"
          >
            <div class="os2-pillar-art"><TabletIcons name="english" :size="96" /></div>
            <h3 class="os2-pillar-title">4A / 4B 校内同步课本</h3>
            <div class="os2-pillar-stats">
              <p>听同步跟读音轨 → 读课本短文 → 测验</p>
              <p>八单元三十二课随心切换</p>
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
        :active-child-id="activeChildId"
        :english-summary="englishSummary"
        :math-summary="mathSummary"
        :total-stars="resolvedStars.total"
        :offline-mode="bootMode === 'offline-cached'"
        @open-grade-math="(grade) => { emit('selectGrade', grade); setRail('math'); }"
        @open-grade-chinese="(grade) => { emit('selectGrade', grade); setRail('chinese'); }"
        @open-parent-corner="emit('openParentCorner')"
        @toggle-eye-care="emit('toggleEyeCare')"
        @toggle-sound="emit('toggleSound')"
        @open-submodule="(href, label) => emit('openSubmodule', href, label)"
        @navigate-target="(target) => emit('navigateTarget', target)"
        @navigate-heatmap-target="(target) => emit('navigateHeatmapTarget', target)"
      />
    </main>

    <!-- 科学百科馆 + 中华文化与古诗地理 双栏轻探索卡片（仅完整桌面 AI智学首页展示） -->
    <section
      v-if="!isChildFocusMode && railTab === 'ai'"
      class="v13-explore-duo-grid"
      aria-label="科学百科与中华文化轻探索入口"
    >
      <article class="os1-science-banner v13-explore-card is-science" aria-labelledby="os1-science-heading">
        <div class="os1-science-copy">
          <div class="os1-science-head">
            <span class="os1-science-badge">🔬 小学科学百科馆</span>
            <span class="os1-science-stat">已探索 {{ scienceMasteredCount }}/{{ SCIENCE_CARD_TOTAL }} 张图卡</span>
          </div>
          <h2 id="os1-science-heading">每天 3 分钟「十万个为什么」· 24 张科普图卡 + 居家实验</h2>
        </div>
        <button
          type="button"
          class="os1-science-cta"
          @click="emit('openScience')"
        >
          探索科学馆 <span aria-hidden="true">→</span>
        </button>
      </article>

      <article class="os1-science-banner v13-explore-card is-culture" aria-labelledby="v13-culture-heading">
        <div class="os1-science-copy">
          <div class="os1-science-head">
            <span class="os1-science-badge is-culture">🏯 中华文化与古诗地理</span>
            <span class="os1-science-stat is-culture">已探索 {{ cultureMasteredCount }}/{{ CULTURE_CARD_TOTAL }} 张图卡</span>
          </div>
          <h2 id="v13-culture-heading">古诗名山大川 · 二十四节气 · 四大名著与中华发明 24 卡</h2>
        </div>
        <button
          type="button"
          class="os1-science-cta is-culture"
          @click="emit('openCultureDiscovery')"
        >
          探索文化馆 <span aria-hidden="true">→</span>
        </button>
      </article>
    </section>

    <!-- 本周轻目标 & 羊驼勋章轻卡片（仅完整桌面 AI智学首页展示） -->
    <section
      v-if="!isChildFocusMode && railTab === 'ai'"
      class="os1-weekly-card"
      aria-labelledby="os1-weekly-heading"
    >
      <div class="os1-weekly-head">
        <div>
          <h2 id="os1-weekly-heading">
            <span aria-hidden="true">🦙</span> 本周轻目标 & 羊驼勋章
          </h2>
          <p class="os1-weekly-sub">
            近 7 天温和节奏：已达标 {{ weeklyReport.goalsCompletedCount }}/4 项 · 已点亮
            {{ weeklyReport.badgesUnlockedCount }}/{{ weeklyReport.badges.length }} 枚勋章
          </p>
        </div>
        <button type="button" class="os1-progress-pill" @click="setRail('report')">
          成长档案勋章墙 ›
        </button>
      </div>

      <div class="os1-weekly-goals-grid" role="list" aria-label="本周轻目标进度">
        <div
          v-for="goal in weeklyReport.goals"
          :key="goal.id"
          role="listitem"
          class="os1-goal-chip"
          :class="[`tone-${goal.tone}`, { 'is-done': goal.done }]"
        >
          <div class="os1-goal-top">
            <span class="os1-goal-label">
              <span aria-hidden="true">{{ goal.emoji }}</span> {{ goal.label }}
            </span>
            <strong class="os1-goal-value">
              <template v-if="goal.offline">联网统计</template>
              <template v-else>{{ goal.current }}/{{ goal.target }}{{ goal.unit }}</template>
              <span v-if="goal.done" class="os1-goal-check" aria-label="已达标">✓</span>
            </strong>
          </div>
          <div class="os1-goal-track" aria-hidden="true">
            <div class="os1-goal-fill" :style="{ width: `${goal.percent}%` }"></div>
          </div>
        </div>
      </div>

      <div class="os1-badge-preview-row" role="list" aria-label="羊驼主题勋章预览">
        <button
          v-for="badge in weeklyReport.badges"
          :key="badge.id"
          type="button"
          role="listitem"
          class="os1-badge-mini"
          :class="[`tone-${badge.tone}`, { 'is-unlocked': badge.unlocked }]"
          :title="`${badge.title}：${badge.progressText}`"
          @click="setRail('report')"
        >
          <span class="os1-badge-mini-emoji" aria-hidden="true">{{ badge.emoji }}</span>
          <span class="os1-badge-mini-title">{{ badge.title }}</span>
        </button>
      </div>
    </section>

    <!-- 底部 Dock：iPad / 桌面 4 个跨端大入口（专注模式自动隐藏以减负） -->
    <footer v-if="!isChildFocusMode" class="os1-dock" aria-label="四大学习入口">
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
        @click.prevent="emit('openSubmodule', state.subjectLinks.english, '羊驼英语')"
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
        <span class="os1-dock-tile mistakes">
          <TabletIcons name="dock-mistakes" :size="46" />
        </span>
        <span class="os1-dock-label">数学错题本</span>
      </a>
    </footer>

    <!-- 手机端（<= 599px）固定底部 Tab Bar：完整桌面 5 项 / 专注桌面精简为 4 项（隐藏成长档案） -->
    <nav
      class="os1-mobile-tabbar"
      :class="{ 'fm-mobile-tabbar': isChildFocusMode }"
      aria-label="底部主导航"
    >
      <button
        type="button"
        class="os1-mobile-tab"
        :class="{ active: railTab === 'ai' }"
        :aria-current="railTab === 'ai' ? 'page' : undefined"
        @click="setRail('ai')"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M12 3l2.6 5.3 5.9.9-4.2 4.1 1 5.8L12 16.3 6.7 19.1l1-5.8-4.2-4.1 5.9-.9L12 3z" />
        </svg>
        <span>{{ isChildFocusMode ? '专注' : '今天' }}</span>
      </button>

      <button
        type="button"
        class="os1-mobile-tab"
        :class="{ active: railTab === 'chinese' }"
        :aria-current="railTab === 'chinese' ? 'page' : undefined"
        @click="setRail('chinese')"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H12v17H6.5A2.5 2.5 0 0 1 4 17.5v-12z" />
          <path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H12v17h5.5a2.5 2.5 0 0 0 2.5-2.5v-12z" />
        </svg>
        <span>语文</span>
      </button>

      <button
        type="button"
        class="os1-mobile-tab"
        :class="{ active: railTab === 'math' }"
        :aria-current="railTab === 'math' ? 'page' : undefined"
        @click="setRail('math')"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M4 7h16" />
          <path d="M12 4v16" />
          <path d="M7 20h10" />
          <path d="M6 7l-2.5 6h5L6 7z" />
          <path d="M18 7l-2.5 6h5L18 7z" />
        </svg>
        <span>数学</span>
      </button>

      <button
        type="button"
        class="os1-mobile-tab"
        :class="{ active: railTab === 'english' }"
        :aria-current="railTab === 'english' ? 'page' : undefined"
        @click="setRail('english')"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M4 13a8 8 0 0 1 16 0" />
          <rect x="3" y="13" width="4" height="7" rx="2" />
          <rect x="17" y="13" width="4" height="7" rx="2" />
        </svg>
        <span>英语</span>
      </button>

      <button
        v-if="!isChildFocusMode"
        type="button"
        class="os1-mobile-tab"
        :class="{ active: railTab === 'report' }"
        :aria-current="railTab === 'report' ? 'page' : undefined"
        @click="setRail('report')"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="4" />
          <path d="M8 16v-4" />
          <path d="M12 16V9" />
          <path d="M16 16v-6" />
        </svg>
        <span>档案</span>
      </button>
    </nav>

    <!-- 桌面键盘快捷键小提示（全屏/大画布覆盖视图，支持 Esc / 点击遮罩 / 按钮关闭） -->
    <Teleport to="body">
      <div
        v-if="shortcutDialogOpen"
        ref="shortcutOverlayRef"
        class="v18-overlay-backdrop v18-shortcut-backdrop"
        :style="{ zIndex: overlayZIndex }"
        role="dialog"
        aria-modal="true"
        aria-labelledby="os1-shortcut-title"
        @click.self="closeShortcutDialog"
      >
        <div
          ref="shortcutPanelRef"
          class="dialog-panel os1-shortcut-panel v18-overlay-sheet v18-shortcut-sheet"
          tabindex="-1"
        >
          <div class="dialog-head">
            <h1 id="os1-shortcut-title">⌨️ 桌面键盘快捷键</h1>
            <button
              ref="shortcutCloseBtnRef"
              type="button"
              class="btn btn-subtle"
              aria-label="关闭桌面键盘快捷键提示"
              @click="closeShortcutDialog"
            >
              ✕ 关闭
            </button>
          </div>
          <div class="dialog-body os1-shortcut-body">
            <ul class="os1-shortcut-list">
              <li class="os1-shortcut-row">
                <span class="os1-shortcut-keys">
                  <kbd>1</kbd> – <kbd>5</kbd>
                </span>
                <span class="os1-shortcut-desc">
                  切换左侧 5 个学科栏（1 AI智学 · 2 语文 · 3 数学 · 4 英语 · 5 成长档案）
                </span>
              </li>
              <li class="os1-shortcut-row">
                <span class="os1-shortcut-keys">
                  <kbd>空格</kbd> / <kbd>←</kbd> / <kbd>→</kbd>
                </span>
                <span class="os1-shortcut-desc">
                  英语闪卡翻面、切换上一张 / 下一张词卡
                </span>
              </li>
              <li class="os1-shortcut-row">
                <span class="os1-shortcut-keys">
                  <kbd>?</kbd>
                </span>
                <span class="os1-shortcut-desc">
                  打开或关闭本快捷键提示面板（亦可用 <kbd>Shift</kbd> + <kbd>/</kbd>）
                </span>
              </li>
              <li class="os1-shortcut-row">
                <span class="os1-shortcut-keys">
                  <kbd>Esc</kbd>
                </span>
                <span class="os1-shortcut-desc">
                  关闭当前提示面板或浮层
                </span>
              </li>
            </ul>
            <p class="os1-shortcut-foot">在输入框中打字时快捷键会自动暂停，不会打断输入。</p>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style>
/* ==================== v18 全屏/大画布平滑覆盖视图（桌面键盘快捷键提示） ==================== */
.v18-shortcut-backdrop {
  position: fixed;
  inset: 0;
  z-index: 900;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px 16px;
  background: rgba(24, 38, 66, 0.42);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  box-sizing: border-box;
  overflow: hidden;
}

body.eye-care .v18-shortcut-backdrop,
html.eye-care .v18-shortcut-backdrop {
  background: rgba(58, 44, 24, 0.48);
}

.v18-shortcut-sheet {
  width: min(520px, 100%);
  max-width: 520px;
  max-height: 92dvh;
  border-radius: 24px;
  outline: none;
  box-sizing: border-box;
}

body.eye-care .v18-shortcut-sheet,
html.eye-care .v18-shortcut-sheet {
  background: #fbf5e6;
  border-color: rgba(122, 92, 50, 0.28);
  color: #3b2e1f;
}

@media (max-width: 639px) {
  .v18-shortcut-backdrop {
    padding: 0;
    align-items: stretch;
    justify-content: stretch;
    background: var(--pt-card-glass, #ffffff);
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }

  body.eye-care .v18-shortcut-backdrop,
  html.eye-care .v18-shortcut-backdrop {
    background: #fbf5e6;
  }

  .v18-shortcut-sheet {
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

  .v18-shortcut-sheet .dialog-head {
    position: sticky;
    top: 0;
    z-index: 8;
    flex-shrink: 0;
    border-radius: 0;
    padding: calc(12px + env(safe-area-inset-top)) 14px 12px;
    gap: 10px;
    box-sizing: border-box;
  }

  body.eye-care .v18-shortcut-sheet .dialog-head,
  html.eye-care .v18-shortcut-sheet .dialog-head {
    background: linear-gradient(135deg, #f3e7ce 0%, #ece9d4 55%, #f6ebd4 100%);
    border-bottom-color: rgba(122, 92, 50, 0.24);
  }

  .v18-shortcut-sheet .dialog-body {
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
  .v18-shortcut-backdrop {
    display: none !important;
  }
}

/* ==================== v18 羊驼探险勋章馆首页与专注桌面入口样式 ==================== */
.v18-badge-hall-sublink {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.v18-badge-hall-sublink.has-claimable {
  border-color: rgba(245, 158, 11, 0.52);
  background: linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%);
  color: #854d0e;
}

body.eye-care .v18-badge-hall-sublink.has-claimable,
html.eye-care .v18-badge-hall-sublink.has-claimable {
  border-color: rgba(180, 119, 32, 0.48);
  background: linear-gradient(135deg, #f9eed2 0%, #f3dfae 100%);
  color: #5c3a0d;
}

.v18-claimable-pill {
  display: inline-flex;
  align-items: center;
  padding: 2px 9px;
  border-radius: 999px;
  background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);
  color: #ffffff;
  font-size: 0.78rem;
  font-weight: 800;
  line-height: 1.4;
  white-space: nowrap;
}

body.eye-care .v18-claimable-pill,
html.eye-care .v18-claimable-pill {
  background: linear-gradient(135deg, #b47720 0%, #925c14 100%);
  color: #fffdf6;
}

.v18-focus-badge-strip {
  width: 100%;
  max-width: 100%;
  min-width: 0;
  box-sizing: border-box;
}

.v18-focus-badge-btn {
  width: 100%;
  min-height: 54px;
  padding: 12px 16px;
  border-radius: 18px;
  border: 1.5px solid rgba(116, 174, 222, 0.34);
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.96) 0%, rgba(235, 250, 245, 0.94) 100%);
  color: var(--ink, #1e2d48);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  text-align: left;
  box-shadow: 0 6px 16px rgba(38, 86, 148, 0.08);
  box-sizing: border-box;
}

.v18-focus-badge-btn.has-claimable {
  border-color: rgba(245, 158, 11, 0.56);
  background: linear-gradient(135deg, #fffbeb 0%, #fef3c7 65%, #fff7ed 100%);
}

body.eye-care .v18-focus-badge-btn,
html.eye-care .v18-focus-badge-btn {
  border-color: rgba(122, 92, 50, 0.28);
  background: linear-gradient(135deg, #fbf5e6 0%, #f1ebd4 100%);
  color: #3b2e1f;
}

body.eye-care .v18-focus-badge-btn.has-claimable,
html.eye-care .v18-focus-badge-btn.has-claimable {
  border-color: rgba(180, 119, 32, 0.5);
  background: linear-gradient(135deg, #f9eed2 0%, #f3dfae 100%);
}

.v18-focus-badge-copy {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
  flex: 1 1 200px;
}

.v18-focus-badge-copy strong {
  font-size: 0.96rem;
  font-weight: 900;
  overflow-wrap: anywhere;
}

.v18-focus-badge-copy span {
  font-size: 0.84rem;
  color: var(--ink-muted, #4b5f82);
}

body.eye-care .v18-focus-badge-copy span,
html.eye-care .v18-focus-badge-copy span {
  color: #664f33;
}

.v18-focus-badge-tail {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
}

.v18-focus-badge-go {
  display: inline-flex;
  align-items: center;
  padding: 6px 12px;
  border-radius: 999px;
  background: rgba(14, 165, 233, 0.12);
  color: #0369a1;
  font-size: 0.84rem;
  font-weight: 800;
  white-space: nowrap;
}

body.eye-care .v18-focus-badge-go,
html.eye-care .v18-focus-badge-go {
  background: rgba(75, 119, 70, 0.14);
  color: #2f552b;
}
</style>
