<script setup lang="ts">
import {
  computed,
  defineAsyncComponent,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  watch
} from 'vue';
import AuthGate from './components/AuthGate.vue';
import PortalHome, { type DesktopRailTab } from './components/PortalHome.vue';
import TabletIcons from './components/TabletIcons.vue';
import TabletTopBar from './components/TabletTopBar.vue';

// 非首屏重量级视图按需异步分包加载，降低首屏 JS 解析与下载体积
const AlpacaBadgeHallPage = defineAsyncComponent(
  () => import('./components/AlpacaBadgeHallPage.vue')
);
const AlpacaRoomModal = defineAsyncComponent(() => import('./components/AlpacaRoomModal.vue'));
const AngleCalcLab = defineAsyncComponent(() => import('./components/AngleCalcLab.vue'));
const AreaCutoutLab = defineAsyncComponent(() => import('./components/AreaCutoutLab.vue'));
const BalanceWorkshop = defineAsyncComponent(() => import('./components/BalanceWorkshop.vue'));
const ChineseAudioRadioPage = defineAsyncComponent(
  () => import('./components/ChineseAudioRadioPage.vue')
);
const ChineseCharAnnotationPage = defineAsyncComponent(
  () => import('./components/ChineseCharAnnotationPage.vue')
);
const ChineseClassicBooksPage = defineAsyncComponent(
  () => import('./components/ChineseClassicBooksPage.vue')
);
const ChineseClassicalModal = defineAsyncComponent(
  () => import('./components/ChineseClassicalModal.vue')
);
const ChineseCustomDictationPage = defineAsyncComponent(
  () => import('./components/ChineseCustomDictationPage.vue')
);
const ChineseEssayWorkshopModal = defineAsyncComponent(
  () => import('./components/ChineseEssayWorkshopModal.vue')
);
const ChineseGardenClozePage = defineAsyncComponent(
  () => import('./components/ChineseGardenClozePage.vue')
);
const ChineseLanguageDrillModal = defineAsyncComponent(
  () => import('./components/ChineseLanguageDrillModal.vue')
);
const ChineseMockExamPage = defineAsyncComponent(
  () => import('./components/ChineseMockExamPage.vue')
);
const ChinesePinyinSheetPage = defineAsyncComponent(
  () => import('./components/ChinesePinyinSheetPage.vue')
);
const ChinesePoetryQuizPage = defineAsyncComponent(
  () => import('./components/ChinesePoetryQuizPage.vue')
);
const ChinesePortfolioPage = defineAsyncComponent(
  () => import('./components/ChinesePortfolioPage.vue')
);
const ChineseReadingCoachModal = defineAsyncComponent(
  () => import('./components/ChineseReadingCoachModal.vue')
);
const ChineseReciteCalendarModal = defineAsyncComponent(
  () => import('./components/ChineseReciteCalendarModal.vue')
);
const ChineseReciteDictationPage = defineAsyncComponent(
  () => import('./components/ChineseReciteDictationPage.vue')
);
const ChineseSentenceCraftModal = defineAsyncComponent(
  () => import('./components/ChineseSentenceCraftModal.vue')
);
const ChineseWordClinicModal = defineAsyncComponent(
  () => import('./components/ChineseWordClinicModal.vue')
);
const CultureDiscoveryModal = defineAsyncComponent(
  () => import('./components/CultureDiscoveryModal.vue')
);
const CurriculumChallenge = defineAsyncComponent(() => import('./components/CurriculumChallenge.vue'));
const DecimalVerticalCoach = defineAsyncComponent(() => import('./components/DecimalVerticalCoach.vue'));
const EquationBalanceLab = defineAsyncComponent(() => import('./components/EquationBalanceLab.vue'));
const ExamSprintModal = defineAsyncComponent(() => import('./components/ExamSprintModal.vue'));
const FractionDecimalLab = defineAsyncComponent(() => import('./components/FractionDecimalLab.vue'));
const GeometrySpaceLab = defineAsyncComponent(() => import('./components/GeometrySpaceLab.vue'));
const GeometryWorkshop = defineAsyncComponent(() => import('./components/GeometryWorkshop.vue'));
const GrowthReportView = defineAsyncComponent(() => import('./components/GrowthReportView.vue'));
const GuidedCompanionPage = defineAsyncComponent(
  () => import('./components/GuidedCompanionPage.vue')
);
const LogicWorkshop = defineAsyncComponent(() => import('./components/LogicWorkshop.vue'));
const MathMockExam = defineAsyncComponent(() => import('./components/MathMockExam.vue'));
const MathScratchpadOverlay = defineAsyncComponent(
  () => import('./components/MathScratchpadOverlay.vue')
);
const MathSpeedSprintPage = defineAsyncComponent(
  () => import('./components/MathSpeedSprintPage.vue')
);
const MathWorkshopHub = defineAsyncComponent(() => import('./components/MathWorkshopHub.vue'));
const MentalMathCamp = defineAsyncComponent(() => import('./components/MentalMathCamp.vue'));
const MistakeSprintPage = defineAsyncComponent(() => import('./components/MistakeSprintPage.vue'));
const MulChartLab = defineAsyncComponent(() => import('./components/MulChartLab.vue'));
const NumberDivisionLab = defineAsyncComponent(() => import('./components/NumberDivisionLab.vue'));
const ParentCornerDialog = defineAsyncComponent(() => import('./components/ParentCornerDialog.vue'));
const PotionWorkshop = defineAsyncComponent(() => import('./components/PotionWorkshop.vue'));
const ScienceDiscovery = defineAsyncComponent(() => import('./components/ScienceDiscovery.vue'));
const SmartCalcCoach = defineAsyncComponent(() => import('./components/SmartCalcCoach.vue'));
const SpatialStrategyLab = defineAsyncComponent(() => import('./components/SpatialStrategyLab.vue'));
const TapeDiagramWorkshop = defineAsyncComponent(() => import('./components/TapeDiagramWorkshop.vue'));
const TeacherMode = defineAsyncComponent(() => import('./components/TeacherMode.vue'));
const ThinkingModelLab = defineAsyncComponent(() => import('./components/ThinkingModelLab.vue'));
const WeekendPackPage = defineAsyncComponent(() => import('./components/WeekendPackPage.vue'));
const WishRewardsModal = defineAsyncComponent(() => import('./components/WishRewardsModal.vue'));
import { getCatalogForGrade } from './data/levelsCatalog';
import { getCurriculumCatalogForGrade } from './data/curriculumCatalog';
import {
  getCachedCurriculumLevel,
  loadCurriculumLevelById
} from './data/curriculumLoader';
import {
  addChineseDictationWrongWords,
  applyPortalCloudState,
  cancelWishRedemption,
  claimAlpacaBadgeReward,
  clampPortalGrade,
  createDefaultState,
  deleteChineseEssayDraft,
  deleteCustomDictationList,
  equipAlpacaRoomItem,
  getLocalDateKey,
  importMergedBackupState,
  loadStateFromBrowser,
  markChineseClassicalCompleted,
  markChineseReadingCoachCompleted,
  markCultureCardCompleted,
  markCurriculumMistakeMastered,
  markPoetryMastered,
  markScienceCardMastered,
  markWeeklyPlanTaskDoneIdempotent,
  mergeStudyMinutesByDate,
  recordCharAnnotationSession,
  recordChineseLanguageDrillSession,
  recordChineseMockExam,
  recordChineseReciteBlank,
  recordChineseReciteReview,
  recordChineseSentenceCraftSession,
  recordChineseStoryNote,
  recordChineseWordClinicSession,
  recordClassicBookResult,
  recordCurriculumMistake,
  recordFocusDailySnapshot,
  recordGardenClozeSession,
  recordGuidedSessionComplete,
  recordLevelCompletion,
  recordMathMockExam,
  recordMentalMathRound,
  recordMistakeSprintClear,
  recordReciteDictationResult,
  recordSpeedSprintResult,
  recordTeacherRound,
  redeemWishRequest,
  removeSentenceImitation,
  requestWishRedemption,
  sanitizeSubjectUrl,
  saveChineseEssayDraft,
  saveCustomDictationList,
  saveSentenceImitation,
  saveStateToBrowser,
  setChildFocusMode,
  STORAGE_KEY,
  syncScreenGuardToSharedStorage,
  toggleChineseDictationWrongWord,
  toggleExamSprintDay,
  toggleEyeCareMode,
  toggleFavoriteSentence,
  toggleSoundEnabled,
  toggleWeeklyPlanTaskDone,
  toPortalCloudState,
  unlockAlpacaRoomItem,
  updateChildProfile,
  updateExamSprint,
  updateScreenGuardConfig,
  updateSubjectLinks,
  updateWeeklyPlan,
  updateWishRewards
} from './store/progressStore';
import {
  getBeijingWeekdayKey,
  mapCrossAppCodeToWeeklyTaskCodes
} from './data/weeklyPlanTemplates';
import { getBeijingDateKey, type FocusDailySnapshot } from '../../../packages/shared/src/focusTimer';
import {
  readCrossAppTasksDone,
  subscribeCrossAppCheckinSync
} from '../../../packages/shared/src/crossAppCheckin';
import {
  addDailyUsageSeconds,
  evaluateScreenGuard,
  grantTemporaryUnlock,
  readDailyUsageSeconds,
  readStudyMinutesHistory,
  readTemporaryUnlockUntil,
  recordStudyMinutesHistory,
  subscribeScreenGuardSync,
  writeScreenGuardConfig,
  type ScreenGuardStatus
} from '../../../packages/shared/src/screenGuard';
import {
  readRecentActivities,
  recordRecentActivity,
  type RecentActivityItem
} from './utils/recentActivities';
import { buildRecentActivityDays } from './engine/portalInsights';
import { triggerStarMoment } from '../../../packages/shared/src/starMoment';
import { playCelebrationSound } from './utils/soundEngine';
import type {
  AlpacaRoomEquipped,
  AlpacaRoomState,
  ChineseEssayDraft,
  CurriculumLevel,
  GradeLevel,
  MathMockExamEntry,
  PortalChineseMockExam,
  PortalExamSprint,
  PortalReciteReviewEntry,
  PortalWishRewards,
  ScreenGuardConfig,
  StarIslandState,
  SubjectLinks,
  WeeklyPlanConfig,
  WorkshopId
} from './types/game';
import {
  ACTIVE_CHILD_KEY,
  CACHED_SESSION_KEY,
  fetchAuthMe,
  getPortalState,
  isDirtySync,
  logoutAndWipe,
  mergePortalState,
  readActiveChildId,
  readCachedSession,
  resolveBootMode,
  savePortalStateWithConflictFallback,
  shouldMergeLocalPortalState,
  setDirtySync,
  wipeLocalAuthCaches,
  writeActiveChildId,
  writeCachedSession,
  type AuthUser,
  type BootMode,
  type FamilyInfo,
  type UnifiedChild
} from './utils/authClient';
import {
  fetchEnglishSummary,
  fetchMathSummary,
  fetchUnifiedStars,
  parseInviteTokenFromHash,
  resolveEntryAction,
  resolveUnifiedStars,
  type EnglishLiveSummary,
  type MathLiveSummary,
  type UnifiedStarsSummary
} from './utils/crossSubjectApi';
import { setSoundEnabled } from './utils/soundEngine';
import {
  applyEyeCareClass,
  subscribeEyeCareSync,
  writeSharedEyeCare
} from './utils/eyeCareSync';
import {
  markManualEyeCareOverride,
  resolveAutoEyeCare
} from '../../../packages/shared/src/eyeCare';
import {
  buildPortalHistoryUrl,
  chineseToolToRouteName,
  findGradeForCurriculumLevel,
  findGradeForWorkshopLevel,
  isSamePortalLocation,
  parsePortalLocationFromHash,
  type ChineseWorkshopTool,
  type PortalLocation,
  type PortalViewRoute
} from './utils/portalRouter';

type ViewRoute = PortalViewRoute;

const state = ref<StarIslandState>(loadStateFromBrowser());
const activeGrade = ref<GradeLevel>(state.value.currentGrade);

const initialEntry =
  typeof window !== 'undefined'
    ? resolveEntryAction(window.location.search, window.location.hash)
    : {};

const initialLocation: PortalLocation =
  (typeof window !== 'undefined'
    ? parsePortalLocationFromHash(window.location.hash, initialEntry.initialTab ?? 'ai')
    : null) ?? {
    route: { name: 'portal' },
    tab: initialEntry.initialTab ?? 'ai'
  };

const route = ref<ViewRoute>(initialLocation.route);
const desktopTab = ref<DesktopRailTab>(initialLocation.tab);
const inviteToken = ref<string>(initialEntry.inviteToken ?? '');
const pendingNextPath = ref<string | null>(initialEntry.nextPath ?? null);

function alignGradeForRoute(nextRoute: ViewRoute) {
  if (nextRoute.name === 'curriculum') {
    const syncGrade = findGradeForCurriculumLevel(nextRoute.levelId);
    if (syncGrade) {
      activeGrade.value = syncGrade;
    }
    return;
  }
  if (
    nextRoute.name === 'balance' ||
    nextRoute.name === 'potion' ||
    nextRoute.name === 'geometry' ||
    nextRoute.name === 'logic'
  ) {
    const levelGrade = findGradeForWorkshopLevel(nextRoute.name, nextRoute.levelId);
    if (levelGrade) {
      activeGrade.value = levelGrade;
    }
  }
}

alignGradeForRoute(initialLocation.route);

const bootState = ref<'loading' | BootMode>('loading');
const offlineNoCache = ref(false);
const authUser = ref<AuthUser | null>(null);
const families = ref<FamilyInfo[]>([]);
const childrenList = ref<UnifiedChild[]>([]);
const activeChildId = ref<string>('');
const portalRevision = ref<number>(0);
const cloudSyncedChildId = ref<string>('');
const syncBusy = ref(false);
const dirtySyncFlag = ref(isDirtySync());
const offlineNotice = ref('');
const eyeCareToast = ref('');
const syncErrorNotice = ref('');
const pendingRetryChildId = ref('');
const swWaitingWorker = shallowRef<ServiceWorker | null>(null);
const swUpdating = ref(false);
let swReloadTriggered = false;

const parentDialogOpen = ref(false);
const alpacaRoomMounted = ref(false);
const alpacaRoomOpen = ref(false);
const examSprintMounted = ref(false);
const examSprintOpen = ref(false);
const wishRewardsMounted = ref(false);
const wishRewardsOpen = ref(false);
const pendingChineseStoryId = ref<string | null>(null);
const recentActivities = ref<RecentActivityItem[]>(readRecentActivities(readActiveChildId()));
const englishSummary = ref<EnglishLiveSummary>({ status: 'guest' });
const mathSummary = ref<MathLiveSummary>({ status: 'guest' });
const unifiedStars = ref<UnifiedStarsSummary>({ status: 'guest' });
const crossSubjectOverview = computed(() => ({
  english: englishSummary.value,
  math: mathSummary.value
}));
const dayCelebratedDateKey = ref<string>('');

const resolvedStars = computed(() => resolveUnifiedStars(unifiedStars.value, state.value));
const resolvedAlpacaRoom = computed<AlpacaRoomState>(() => ({
  unlockedIds: state.value.alpacaRoom?.unlockedIds ?? ['backdrop-mint-study'],
  equipped: state.value.alpacaRoom?.equipped ?? { backdrop: 'backdrop-mint-study' },
  spentStars: state.value.alpacaRoom?.spentStars ?? 0
}));

/* ==================== v11 每日时长上限与睡前休眠锁 ==================== */
const screenGuardChildKey = computed(() => activeChildId.value || 'guest');
const screenGuardStatus = ref<ScreenGuardStatus>(
  evaluateScreenGuard(state.value.screenGuard, 0)
);
const guardUnlockExpanded = ref(false);
const guardUnlockInput = ref('');
const guardUnlockError = ref('');
const guardQuizA = ref(14);
const guardQuizB = ref(6);

function rollGuardQuiz() {
  guardQuizA.value = 12 + Math.floor(Math.random() * 17);
  guardQuizB.value = 3 + Math.floor(Math.random() * 6);
}

function refreshScreenGuardStatus() {
  const childKey = screenGuardChildKey.value;
  const usedSec = readDailyUsageSeconds(childKey);
  const unlockUntil = readTemporaryUnlockUntil(childKey);
  screenGuardStatus.value = evaluateScreenGuard(
    state.value.screenGuard,
    usedSec,
    new Date(),
    unlockUntil
  );
}

function toggleGuardUnlockForm() {
  guardUnlockExpanded.value = !guardUnlockExpanded.value;
  guardUnlockInput.value = '';
  guardUnlockError.value = '';
  if (guardUnlockExpanded.value && !state.value.screenGuard?.unlockPin) {
    rollGuardQuiz();
  }
}

function submitGuardUnlock() {
  const pin = (state.value.screenGuard?.unlockPin ?? '').trim();
  const answer = guardUnlockInput.value.trim();
  if (pin && /^\d{4}$/.test(pin)) {
    if (answer !== pin) {
      guardUnlockError.value = '解锁口令不正确，请再检查一下 4 位数字。';
      return;
    }
  } else {
    const expected = guardQuizA.value * guardQuizB.value;
    if (Number(answer) !== expected) {
      guardUnlockError.value = '结果不太对哦，请家长重新核对一下乘积。';
      return;
    }
  }
  grantTemporaryUnlock(screenGuardChildKey.value, 15);
  guardUnlockExpanded.value = false;
  guardUnlockInput.value = '';
  guardUnlockError.value = '';
  refreshScreenGuardStatus();
  showEyeCareToast('家长已验证解锁，本次将临时放行 15 分钟。');
}

const showScreenGuardOverlay = computed(
  () =>
    (bootState.value === 'authenticated' || bootState.value === 'offline-cached') &&
    screenGuardStatus.value.locked &&
    !parentDialogOpen.value
);

function syncStudyMinutesWithScreenGuard(
  childKey: string,
  options: { silent?: boolean } = {}
) {
  const safeChild = (childKey || '').trim() || 'guest';
  const localHistory = readStudyMinutesHistory(safeChild);
  const merged = mergeStudyMinutesByDate(state.value, localHistory);
  if (merged !== state.value) {
    if (options.silent) {
      applyLocalStateSilently(merged);
    } else {
      state.value = merged;
    }
  }
  const latestMap = merged.studyMinutesByDate;
  if (latestMap) {
    for (const [dateKey, mins] of Object.entries(latestMap)) {
      if (mins > (localHistory[dateKey] ?? 0)) {
        recordStudyMinutesHistory(dateKey, mins, safeChild);
      }
    }
  }
}

function recordPortalRecentActivity(
  item: Omit<RecentActivityItem, 'visitedAt'>
) {
  recentActivities.value = recordRecentActivity(screenGuardChildKey.value, item);
}

function trackRecentForRoute(nextRoute: ViewRoute) {
  switch (nextRoute.name) {
    case 'mental-math':
      recordPortalRecentActivity({
        id: 'math-mental',
        title: '3分钟口算热身',
        subject: 'math',
        icon: '⚡',
        routeOrAction: '#/math/mental'
      });
      return;
    case 'fraction-decimal':
      recordPortalRecentActivity({
        id: 'math-fraction-decimal',
        title: '分小桥梁实验室',
        subject: 'math',
        icon: '🍕',
        routeOrAction: '#/math/fraction-decimal'
      });
      return;
    case 'geometry-space':
      recordPortalRecentActivity({
        id: 'math-geometry-space',
        title: '图形与空间观察',
        subject: 'math',
        icon: '📐',
        routeOrAction: '#/math/geometry-space'
      });
      return;
    case 'number-division':
      recordPortalRecentActivity({
        id: 'math-number-division',
        title: '大数与除数试商',
        subject: 'math',
        icon: '🔢',
        routeOrAction: '#/math/number-division'
      });
      return;
    case 'thinking-models':
      recordPortalRecentActivity({
        id: 'math-thinking-models',
        title: '思维模型与统计',
        subject: 'math',
        icon: '🐔',
        routeOrAction: '#/math/thinking-models'
      });
      return;
    case 'spatial-strategy':
      recordPortalRecentActivity({
        id: 'math-spatial-strategy',
        title: '空间与策略实验室',
        subject: 'math',
        icon: '🧊',
        routeOrAction: '#/math/spatial-strategy'
      });
      return;
    case 'angle-calc':
      recordPortalRecentActivity({
        id: 'math-angle-calc',
        title: '动态量角与括号手术台',
        subject: 'math',
        icon: '📐',
        routeOrAction: '#/math/angle-calc'
      });
      return;
    case 'mul-chart':
      recordPortalRecentActivity({
        id: 'math-mul-chart',
        title: '乘法竖式与条形统计图',
        subject: 'math',
        icon: '🧮',
        routeOrAction: '#/math/mul-chart'
      });
      return;
    case 'speed-sprint':
      recordPortalRecentActivity({
        id: 'math-speed-sprint',
        title: '2分钟计算满分冲关',
        subject: 'math',
        icon: '⚡',
        routeOrAction: '#/math/speed-sprint'
      });
      return;
    case 'decimal-vertical':
      recordPortalRecentActivity({
        id: 'math-decimal',
        title: '小数竖式教练',
        subject: 'math',
        icon: '🔢',
        routeOrAction: '#/math/decimal'
      });
      return;
    case 'smart-calc':
      recordPortalRecentActivity({
        id: 'math-smart-calc',
        title: '运算律巧算',
        subject: 'math',
        icon: '🧠',
        routeOrAction: '#/math/smart-calc'
      });
      return;
    case 'tape-diagram':
      recordPortalRecentActivity({
        id: 'math-tape',
        title: '线段图工坊',
        subject: 'math',
        icon: '📏',
        routeOrAction: '#/math/tape'
      });
      return;
    case 'area-cutout':
      recordPortalRecentActivity({
        id: 'math-area',
        title: '多边形割补',
        subject: 'math',
        icon: '🧩',
        routeOrAction: '#/math/area'
      });
      return;
    case 'equation-balance':
      recordPortalRecentActivity({
        id: 'math-equation',
        title: '简易方程天平',
        subject: 'math',
        icon: '⚖️',
        routeOrAction: '#/math/equation'
      });
      return;
    case 'math-mock-exam':
      recordPortalRecentActivity({
        id: 'math-mock',
        title: '20分钟模拟小测',
        subject: 'math',
        icon: '📝',
        routeOrAction: '#/math/mock-exam'
      });
      return;
    case 'science':
      recordPortalRecentActivity({
        id: 'explore-science',
        title: '小学科学百科馆',
        subject: 'explore',
        icon: '🔬',
        routeOrAction: '#/science'
      });
      return;
    case 'culture':
      recordPortalRecentActivity({
        id: 'explore-culture',
        title: '中华文化与古诗地理',
        subject: 'explore',
        icon: '🏯',
        routeOrAction: '#/culture'
      });
      return;
    case 'chinese-reading-coach':
      recordPortalRecentActivity({
        id: 'chinese-coach',
        title: '阅读理解支架',
        subject: 'chinese',
        icon: '🎯',
        routeOrAction: '#/chinese/reading-coach'
      });
      return;
    case 'chinese-language-drill':
      recordPortalRecentActivity({
        id: 'chinese-drill',
        title: '语文基础快练',
        subject: 'chinese',
        icon: '⚡',
        routeOrAction: '#/chinese/language-drill'
      });
      return;
    case 'chinese-essay':
      recordPortalRecentActivity({
        id: 'chinese-essay',
        title: '同步作文工坊',
        subject: 'chinese',
        icon: '✍️',
        routeOrAction: '#/chinese/essay'
      });
      return;
    case 'chinese-classical':
      recordPortalRecentActivity({
        id: 'chinese-classical',
        title: '小古文断句',
        subject: 'chinese',
        icon: '📜',
        routeOrAction: '#/chinese/classical'
      });
      return;
    case 'chinese-word-clinic':
      recordPortalRecentActivity({
        id: 'chinese-word-clinic',
        title: '多音形近字诊所',
        subject: 'chinese',
        icon: '🩺',
        routeOrAction: '#/chinese/word-clinic'
      });
      return;
    case 'chinese-sentence-craft':
      recordPortalRecentActivity({
        id: 'chinese-sentence-craft',
        title: '修辞与句式工坊',
        subject: 'chinese',
        icon: '🪄',
        routeOrAction: '#/chinese/sentence-craft'
      });
      return;
    case 'chinese-recite':
      recordPortalRecentActivity({
        id: 'chinese-recite-calendar',
        title: '古诗背诵日历',
        subject: 'chinese',
        icon: '📅',
        routeOrAction: '#/chinese/recite'
      });
      return;
    case 'chinese-char-annotation':
      recordPortalRecentActivity({
        id: 'chinese-char-annotation',
        title: '易错字与批注修改',
        subject: 'chinese',
        icon: '✍️',
        routeOrAction: '#/chinese/char-annotation'
      });
      return;
    case 'chinese-portfolio':
      recordPortalRecentActivity({
        id: 'chinese-portfolio',
        title: '我的词句作品集',
        subject: 'chinese',
        icon: '🗂️',
        routeOrAction: '#/chinese/portfolio'
      });
      return;
    case 'chinese-garden-cloze':
      recordPortalRecentActivity({
        id: 'chinese-garden-cloze',
        title: '日积月累与课文填空',
        subject: 'chinese',
        icon: '🏮',
        routeOrAction: '#/chinese/garden-cloze'
      });
      return;
    case 'chinese-custom-dictation':
      recordPortalRecentActivity({
        id: 'chinese-custom-dictation',
        title: '自定义语音听写',
        subject: 'chinese',
        icon: '📝',
        routeOrAction: '#/chinese/custom-dictation'
      });
      return;
    case 'chinese-poetry-quiz':
      recordPortalRecentActivity({
        id: 'chinese-poetry-quiz',
        title: '古诗名句接龙',
        subject: 'chinese',
        icon: '🏮',
        routeOrAction: '#/chinese/poetry-quiz'
      });
      return;
    case 'chinese-radio':
      recordPortalRecentActivity({
        id: 'chinese-radio',
        title: '语文磨耳朵电台',
        subject: 'chinese',
        icon: '📻',
        routeOrAction: '#/chinese/radio'
      });
      return;
    case 'chinese-mock-exam':
      recordPortalRecentActivity({
        id: 'chinese-mock-exam',
        title: '语文期末模拟小测',
        subject: 'chinese',
        icon: '📝',
        routeOrAction: '#/chinese/mock-exam'
      });
      return;
    case 'chinese-classic-books':
      recordPortalRecentActivity({
        id: 'chinese-classic-books',
        title: '快乐读书吧名著闯关',
        subject: 'chinese',
        icon: '📚',
        routeOrAction: '#/chinese/classic-books'
      });
      return;
    case 'chinese-pinyin-sheet':
      recordPortalRecentActivity({
        id: 'chinese-pinyin-sheet',
        title: '看拼音写词语田字格',
        subject: 'chinese',
        icon: '✍️',
        routeOrAction: '#/chinese/pinyin-sheet'
      });
      return;
    case 'chinese-recite-dictation':
      recordPortalRecentActivity({
        id: 'chinese-recite-dictation',
        title: '古诗小古文关键字默写',
        subject: 'chinese',
        icon: '🖋️',
        routeOrAction: '#/chinese/recite-dictation'
      });
      return;
    case 'badges':
      recordPortalRecentActivity({
        id: 'alpaca-badges',
        title: '羊驼探险勋章馆',
        subject: 'explore',
        icon: '🏆',
        routeOrAction: '#/badges'
      });
      return;
    case 'mistake-sprint':
      recordPortalRecentActivity({
        id: 'mistake-sprint',
        title: '3分钟消灭错题',
        subject: 'explore',
        icon: '⚡',
        routeOrAction: '#/mistake-sprint'
      });
      return;
    case 'guided-companion':
      recordPortalRecentActivity({
        id: 'guided-companion',
        title: '15分钟一键陪学',
        subject: 'explore',
        icon: '🚀',
        routeOrAction: '#/guided-companion'
      });
      return;
    case 'weekend-pack':
      recordPortalRecentActivity({
        id: 'weekend-pack',
        title: '周末三科复习卷',
        subject: 'explore',
        icon: '🖨️',
        routeOrAction: '#/weekend-pack'
      });
      return;
    default:
      return;
  }
}

function handleVisibilityChange() {
  if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
    refreshScreenGuardStatus();
    syncCrossAppCheckinsForToday();
    if (bootState.value === 'authenticated' || bootState.value === 'offline-cached') {
      syncStudyMinutesWithScreenGuard(screenGuardChildKey.value);
    }
  }
}

function syncCrossAppCheckinsForToday() {
  if (bootState.value !== 'authenticated' && bootState.value !== 'offline-cached') {
    return;
  }
  const plan = state.value.weeklyPlan;
  if (!plan || !plan.enabled) return;
  const todayKey = getBeijingDateKey();
  const weekdayKey = getBeijingWeekdayKey(todayKey);
  const scheduledToday = new Set(plan.days[weekdayKey] ?? []);
  const rawCodes = readCrossAppTasksDone(screenGuardChildKey.value, todayKey);
  if (rawCodes.length === 0) return;

  let next = state.value;
  for (const rawCode of rawCodes) {
    const mapped = mapCrossAppCodeToWeeklyTaskCodes(rawCode);
    for (const taskCode of mapped) {
      if (scheduledToday.size === 0 || scheduledToday.has(taskCode)) {
        next = markWeeklyPlanTaskDoneIdempotent(next, todayKey, taskCode);
      }
    }
  }
  if (next !== state.value) {
    state.value = next;
  }
}

let suppressNextCloudSync = false;
let unsubscribeEyeCareSync: (() => void) | null = null;
let unsubscribeCrossAppCheckin: (() => void) | null = null;
let unsubscribeScreenGuardSync: (() => void) | null = null;
let syncDebounceTimer: ReturnType<typeof setTimeout> | undefined;
let offlineNoticeTimer: ReturnType<typeof setTimeout> | undefined;
let eyeCareToastTimer: ReturnType<typeof setTimeout> | undefined;
let autoEyeCareInterval: ReturnType<typeof setInterval> | undefined;
let screenGuardInterval: ReturnType<typeof setInterval> | undefined;
let crossTabSyncTimer: ReturnType<typeof setTimeout> | undefined;
let mutationVersion = 0;
let syncedMutationVersion = 0;
let inFlightSyncPromise: Promise<void> | null = null;
let summaryRequestSeq = 0;
let submoduleNavigating = false;
const FLUSH_BEFORE_NAV_TIMEOUT_MS = 1200;

function applyLocalStateSilently(
  nextState: StarIslandState,
  options: { persistToBrowser?: boolean } = {}
) {
  suppressNextCloudSync = true;
  state.value = nextState;
  activeGrade.value = nextState.currentGrade;
  alignGradeForRoute(route.value);
  if (options.persistToBrowser !== false) {
    saveStateToBrowser(nextState);
  }
}

function removePortalBrowserState() {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // 忽略存储异常
  }
}

function buildCleanStateForChild(child?: UnifiedChild | null): StarIslandState {
  const fresh = createDefaultState();
  fresh.eyeCareMode = state.value.eyeCareMode;
  fresh.soundEnabled = state.value.soundEnabled;
  if (child) {
    fresh.childName = child.nickname.trim().slice(0, 16) || fresh.childName;
    fresh.currentGrade = clampPortalGrade(child.grade);
  }
  return fresh;
}

function showOfflineNotice(msg: string) {
  offlineNotice.value = msg;
  clearTimeout(offlineNoticeTimer);
  offlineNoticeTimer = setTimeout(() => {
    offlineNotice.value = '';
  }, 4200);
}

function showEyeCareToast(msg: string) {
  eyeCareToast.value = msg;
  clearTimeout(eyeCareToastTimer);
  eyeCareToastTimer = setTimeout(() => {
    eyeCareToast.value = '';
  }, 4200);
}

function evaluateAutoEyeCare() {
  const target = resolveAutoEyeCare(state.value.eyeCareMode);
  if (target === null) return;
  applyEyeCareClass(target);
  writeSharedEyeCare(target);
  const canPersist =
    bootState.value === 'offline-cached' ||
    (bootState.value === 'authenticated' && Boolean(activeChildId.value));
  applyLocalStateSilently(
    { ...state.value, eyeCareMode: target },
    { persistToBrowser: canPersist }
  );
  showEyeCareToast(
    target
      ? '已到晚间护眼时段，自动切换暖纸护眼模式'
      : '已离开晚间护眼时段，恢复清透模式'
  );
}

function commitPortalHistory(
  nextLoc: PortalLocation,
  options: { replace?: boolean; dropTabQuery?: boolean } = {}
) {
  if (typeof window === 'undefined' || !window.history) return;
  if (inviteToken.value || parseInviteTokenFromHash(window.location.hash)) return;
  const targetUrl = buildPortalHistoryUrl(
    window.location.pathname,
    window.location.search,
    nextLoc,
    { dropTabQuery: options.dropTabQuery }
  );
  const currentUrl = window.location.pathname + window.location.search + window.location.hash;
  if (targetUrl === currentUrl) return;
  if (options.replace) {
    window.history.replaceState(null, '', targetUrl);
  } else {
    window.history.pushState(null, '', targetUrl);
  }
}

function navigatePortal(
  nextRoute: ViewRoute,
  options: { tab?: DesktopRailTab; replace?: boolean } = {}
) {
  const prevLoc: PortalLocation = { route: route.value, tab: desktopTab.value };
  const nextTab = options.tab ?? desktopTab.value;
  const nextLoc: PortalLocation = { route: nextRoute, tab: nextTab };
  const routeChanged = prevLoc.route.name !== nextLoc.route.name;

  route.value = nextRoute;
  desktopTab.value = nextTab;
  alignGradeForRoute(nextRoute);
  trackRecentForRoute(nextRoute);

  if (!isSamePortalLocation(prevLoc, nextLoc) || options.replace) {
    commitPortalHistory(nextLoc, {
      replace: options.replace,
      dropTabQuery: true
    });
  }

  if (routeChanged && typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }
}

function handleDesktopTabChange(nextTab: DesktopRailTab) {
  if (route.value.name === 'portal' && desktopTab.value === nextTab) return;
  navigatePortal({ name: 'portal' }, { tab: nextTab });
}

function syncLocationFromBrowser() {
  if (typeof window === 'undefined') return;
  const nextInvite = parseInviteTokenFromHash(window.location.hash);
  inviteToken.value = nextInvite;
  if (nextInvite) return;

  const entry = resolveEntryAction(window.location.search, window.location.hash);
  const parsed = parsePortalLocationFromHash(window.location.hash, entry.initialTab ?? 'ai');
  if (!parsed) return;
  route.value = parsed.route;
  desktopTab.value = parsed.tab;
  alignGradeForRoute(parsed.route);
}

function clearInviteHash() {
  const hadInvite =
    Boolean(inviteToken.value) ||
    Boolean(typeof window !== 'undefined' && parseInviteTokenFromHash(window.location.hash));
  inviteToken.value = '';
  if (hadInvite && typeof window !== 'undefined' && window.history?.replaceState) {
    const targetUrl = buildPortalHistoryUrl(
      window.location.pathname,
      window.location.search,
      { route: route.value, tab: desktopTab.value }
    );
    window.history.replaceState(null, '', targetUrl);
  }
}

async function refreshSubjectSummaries(child: UnifiedChild | null, mode: BootMode) {
  const seq = ++summaryRequestSeq;
  if (mode === 'guest') {
    englishSummary.value = { status: 'guest' };
    mathSummary.value = { status: 'guest' };
    unifiedStars.value = { status: 'guest' };
    return;
  }
  if (mode === 'offline-cached') {
    englishSummary.value = { status: 'offline' };
    mathSummary.value = { status: 'offline' };
    unifiedStars.value = { status: 'offline' };
    return;
  }
  const expectedChildId = child?.id ?? '';
  englishSummary.value = { status: 'loading' };
  mathSummary.value = { status: 'loading' };
  unifiedStars.value = { status: 'loading' };
  const [eng, math, stars] = await Promise.all([
    fetchEnglishSummary(child?.id ?? null, child?.nickname ?? '', 'authenticated'),
    fetchMathSummary(child?.id ?? null, child?.nickname ?? '', 'authenticated'),
    fetchUnifiedStars(child?.id ?? null, 'authenticated')
  ]);
  if (
    seq !== summaryRequestSeq ||
    bootState.value !== 'authenticated' ||
    activeChildId.value !== expectedChildId
  ) {
    return;
  }
  englishSummary.value = eng;
  mathSummary.value = math;
  unifiedStars.value = stars;
}

async function runSyncLoop(): Promise<void> {
  while (
    bootState.value === 'authenticated' &&
    Boolean(activeChildId.value) &&
    cloudSyncedChildId.value === activeChildId.value &&
    mutationVersion > syncedMutationVersion
  ) {
    const targetChildId = activeChildId.value;
    const capturedVersion = mutationVersion;
    const payload = toPortalCloudState(state.value);
    const baseRevision = portalRevision.value;
    syncBusy.value = true;
    try {
      const saved = await savePortalStateWithConflictFallback(
        targetChildId,
        baseRevision,
        payload
      );
      if (bootState.value !== 'authenticated' || activeChildId.value !== targetChildId) {
        return;
      }
      portalRevision.value = saved.revision;
      if (mutationVersion !== capturedVersion) {
        // 飞行中本地又产生了更新的修改：绝不用旧响应覆盖本地最新 state，保留脏标记等待下一次 PUT
        setDirtySync(true);
        dirtySyncFlag.value = true;
        if (syncDebounceTimer) {
          return;
        }
        continue;
      }
      syncedMutationVersion = capturedVersion;
      setDirtySync(false);
      dirtySyncFlag.value = false;
      if (saved.mergedFromConflict) {
        const currentChild = childrenList.value.find((c) => c.id === targetChildId);
        applyLocalStateSilently(
          applyPortalCloudState(state.value, saved.state, currentChild?.nickname, targetChildId)
        );
        syncStudyMinutesWithScreenGuard(targetChildId, { silent: true });
      }
      // 同步落库后静默刷新统一星星账本
      void fetchUnifiedStars(targetChildId, 'authenticated').then((stars) => {
        if (bootState.value === 'authenticated' && activeChildId.value === targetChildId) {
          unifiedStars.value = stars;
        }
      });
      return;
    } catch {
      if (activeChildId.value === targetChildId && bootState.value === 'authenticated') {
        setDirtySync(true);
        dirtySyncFlag.value = true;
      }
      return;
    } finally {
      if (activeChildId.value === targetChildId || bootState.value !== 'authenticated') {
        syncBusy.value = false;
      }
    }
  }
}

function triggerCloudSyncNow(): Promise<void> {
  if (inFlightSyncPromise) {
    return inFlightSyncPromise.then(() => {
      if (!syncDebounceTimer && mutationVersion > syncedMutationVersion) {
        return triggerCloudSyncNow();
      }
    });
  }
  const promise = runSyncLoop().finally(() => {
    if (inFlightSyncPromise === promise) {
      inFlightSyncPromise = null;
    }
  });
  inFlightSyncPromise = promise;
  return promise;
}

async function hydrateChildPortalState(
  child: UnifiedChild,
  preferMerge: boolean,
  options: {
    keepPreviousOnFail?: boolean;
    userMeta?: { id: string; nickname: string };
  } = {}
): Promise<boolean> {
  syncBusy.value = true;
  const owner = options.userMeta ?? authUser.value;
  try {
    const localSnapshot = loadStateFromBrowser();
    const baseState = preferMerge ? localSnapshot : buildCleanStateForChild(child);
    const snapshot = preferMerge
      ? await mergePortalState(child.id, toPortalCloudState(localSnapshot))
      : await getPortalState(child.id);
    portalRevision.value = snapshot.revision;
    cloudSyncedChildId.value = child.id;
    activeChildId.value = child.id;
    writeActiveChildId(child.id);
    if (owner) {
      writeCachedSession({
        userId: owner.id,
        nickname: owner.nickname,
        activeChildId: child.id,
        childName: child.nickname
      });
    }
    syncedMutationVersion = mutationVersion;
    setDirtySync(false);
    dirtySyncFlag.value = false;
    pendingRetryChildId.value = '';
    syncErrorNotice.value = '';
    const mergedState = applyPortalCloudState(baseState, snapshot.state, child.nickname, child.id);
    applyLocalStateSilently(mergedState);
    writeScreenGuardConfig(mergedState.screenGuard, child.id);
    recentActivities.value = readRecentActivities(child.id);
    syncStudyMinutesWithScreenGuard(child.id);
    syncCrossAppCheckinsForToday();
    return true;
  } catch {
    if (preferMerge) {
      activeChildId.value = child.id;
      cloudSyncedChildId.value = child.id;
      writeActiveChildId(child.id);
      if (owner) {
        writeCachedSession({
          userId: owner.id,
          nickname: owner.nickname,
          activeChildId: child.id,
          childName: child.nickname
        });
      }
      if (mutationVersion <= syncedMutationVersion) {
        mutationVersion += 1;
      }
      setDirtySync(true);
      dirtySyncFlag.value = true;
      pendingRetryChildId.value = child.id;
      syncErrorNotice.value = `「${child.nickname}」的云端进度暂未同步，已保留本机进度并将在联网后重试。`;
      return false;
    }

    pendingRetryChildId.value = child.id;
    if (options.keepPreviousOnFail) {
      syncErrorNotice.value = `未能切换到「${child.nickname}」（云端读取失败），当前仍保留原有孩子的学习进度，请检查网络后重试。`;
      return false;
    }

    cloudSyncedChildId.value = '';
    activeChildId.value = '';
    portalRevision.value = 0;
    syncedMutationVersion = mutationVersion;
    setDirtySync(false);
    dirtySyncFlag.value = false;
    applyLocalStateSilently(buildCleanStateForChild(child), { persistToBrowser: false });
    syncErrorNotice.value = `无法从云端加载「${child.nickname}」的学习进度，请检查网络后点击重试。`;
    return false;
  } finally {
    syncBusy.value = false;
  }
}

async function runBootCheck(options: { silent?: boolean } = {}) {
  if (!options.silent || bootState.value !== 'authenticated') {
    bootState.value = 'loading';
  }
  offlineNoCache.value = false;

  const cached = readCachedSession();
  const meOutcome = await fetchAuthMe();
  const mode = resolveBootMode(meOutcome, cached);

  if (mode === 'guest') {
    clearTimeout(syncDebounceTimer);
    syncDebounceTimer = undefined;
    if (meOutcome.ok && !meOutcome.data.authenticated && cached) {
      wipeLocalAuthCaches();
      const fresh = createDefaultState();
      fresh.eyeCareMode = state.value.eyeCareMode;
      applyLocalStateSilently(fresh, { persistToBrowser: false });
    }
    authUser.value = null;
    families.value = [];
    childrenList.value = [];
    activeChildId.value = '';
    cloudSyncedChildId.value = '';
    portalRevision.value = 0;
    pendingRetryChildId.value = '';
    syncErrorNotice.value = '';
    dirtySyncFlag.value = isDirtySync();
    syncedMutationVersion = mutationVersion;
    offlineNoCache.value = !meOutcome.ok;
    bootState.value = 'guest';
    await refreshSubjectSummaries(null, 'guest');
    return;
  }

  if (mode === 'offline-cached' && cached) {
    authUser.value = {
      id: cached.userId,
      email: '',
      nickname: cached.nickname,
      role: 'parent'
    };
    families.value = [];
    childrenList.value = [];
    activeChildId.value = cached.activeChildId;
    cloudSyncedChildId.value = '';
    const local = loadStateFromBrowser();
    if (cached.childName && local.childName === '小星星') {
      applyLocalStateSilently({ ...local, childName: cached.childName });
    } else {
      activeGrade.value = local.currentGrade;
    }
    bootState.value = 'offline-cached';
    await refreshSubjectSummaries(null, 'offline-cached');
    return;
  }

  if (meOutcome.ok && meOutcome.data.authenticated) {
    if (!inviteToken.value && pendingNextPath.value && typeof window !== 'undefined') {
      window.location.replace(pendingNextPath.value);
      return;
    }

    const me = meOutcome.data;
    authUser.value = me.user;
    families.value = me.families;
    childrenList.value = me.children;

    const storedChildId = readActiveChildId();
    const chosen =
      me.children.find((c) => c.id === storedChildId) ?? me.children[0] ?? null;

    if (chosen) {
      const shouldMerge = shouldMergeLocalPortalState(cached, me.user.id, chosen.id);
      const hydrated = await hydrateChildPortalState(chosen, shouldMerge, {
        keepPreviousOnFail: false,
        userMeta: me.user
      });
      if (!hydrated && !shouldMerge && cached && cached.userId !== me.user.id) {
        removePortalBrowserState();
        writeActiveChildId('');
        writeCachedSession({
          userId: me.user.id,
          nickname: me.user.nickname,
          activeChildId: '',
          childName: ''
        });
      }
      if (
        typeof window !== 'undefined' &&
        initialEntry.initialTab &&
        window.history?.replaceState
      ) {
        window.history.replaceState(null, '', window.location.pathname + window.location.hash);
      }
      bootState.value = 'authenticated';
      void refreshSubjectSummaries(hydrated || shouldMerge ? chosen : null, 'authenticated');
      return;
    }

    activeChildId.value = '';
    cloudSyncedChildId.value = '';
    portalRevision.value = 0;
    pendingRetryChildId.value = '';
    syncErrorNotice.value = '';
    syncedMutationVersion = mutationVersion;
    setDirtySync(false);
    dirtySyncFlag.value = false;
    writeActiveChildId('');
    removePortalBrowserState();
    applyLocalStateSilently(buildCleanStateForChild(null), { persistToBrowser: false });
    writeCachedSession({
      userId: me.user.id,
      nickname: me.user.nickname,
      activeChildId: '',
      childName: ''
    });

    if (
      typeof window !== 'undefined' &&
      initialEntry.initialTab &&
      window.history?.replaceState
    ) {
      window.history.replaceState(null, '', window.location.pathname + window.location.hash);
    }

    bootState.value = 'authenticated';
    void refreshSubjectSummaries(null, 'authenticated');
  }
}

async function flushPendingSyncNow(): Promise<void> {
  const hadTimer = Boolean(syncDebounceTimer);
  if (syncDebounceTimer) {
    clearTimeout(syncDebounceTimer);
    syncDebounceTimer = undefined;
  }
  if (bootState.value !== 'authenticated' || !activeChildId.value) return;
  if (!hadTimer && !inFlightSyncPromise && mutationVersion <= syncedMutationVersion) {
    return;
  }
  if (hadTimer && mutationVersion <= syncedMutationVersion) {
    mutationVersion += 1;
  }
  await triggerCloudSyncNow();
}

async function handleSelectChild(childId: string) {
  const chosen = childrenList.value.find((c) => c.id === childId);
  if (!chosen || chosen.id === activeChildId.value) return;
  const hadPreviousChild = Boolean(activeChildId.value);
  if (hadPreviousChild) {
    await flushPendingSyncNow();
  }
  const hydrated = await hydrateChildPortalState(chosen, false, {
    keepPreviousOnFail: hadPreviousChild,
    userMeta: authUser.value ?? undefined
  });
  if (hydrated) {
    void refreshSubjectSummaries(chosen, 'authenticated');
  }
}

async function handleRetrySync() {
  if (bootState.value !== 'authenticated') {
    await runBootCheck();
    return;
  }
  const targetId = pendingRetryChildId.value || activeChildId.value;
  if (!targetId) {
    await handleRefreshAccount();
    return;
  }
  const target = childrenList.value.find((c) => c.id === targetId);
  if (!target) {
    await handleRefreshAccount();
    return;
  }
  if (target.id === activeChildId.value) {
    const preferMerge = dirtySyncFlag.value && cloudSyncedChildId.value === target.id;
    const hydrated = await hydrateChildPortalState(target, preferMerge, {
      keepPreviousOnFail: false,
      userMeta: authUser.value ?? undefined
    });
    if (hydrated) {
      void refreshSubjectSummaries(target, 'authenticated');
    }
    return;
  }
  await handleSelectChild(target.id);
}

async function handleRefreshAccount(preferredChildId?: string) {
  const meOutcome = await fetchAuthMe();
  if (!meOutcome.ok) return;
  if (!meOutcome.data.authenticated) {
    await handleLogout();
    return;
  }
  const me = meOutcome.data;
  const prevActiveId = activeChildId.value;
  const prevActiveStillExists = Boolean(
    prevActiveId && me.children.some((c) => c.id === prevActiveId)
  );
  const chosen =
    (preferredChildId ? me.children.find((c) => c.id === preferredChildId) : undefined) ??
    (prevActiveStillExists ? me.children.find((c) => c.id === prevActiveId) : undefined) ??
    me.children.find((c) => c.id === readActiveChildId()) ??
    me.children[0] ??
    null;

  if (chosen && chosen.id !== prevActiveId && prevActiveStillExists) {
    await flushPendingSyncNow();
  }

  authUser.value = me.user;
  families.value = me.families;
  childrenList.value = me.children;

  if (!chosen) {
    clearTimeout(syncDebounceTimer);
    syncDebounceTimer = undefined;
    activeChildId.value = '';
    cloudSyncedChildId.value = '';
    portalRevision.value = 0;
    pendingRetryChildId.value = '';
    syncErrorNotice.value = '';
    syncedMutationVersion = mutationVersion;
    setDirtySync(false);
    dirtySyncFlag.value = false;
    writeActiveChildId('');
    removePortalBrowserState();
    applyLocalStateSilently(buildCleanStateForChild(null), { persistToBrowser: false });
    writeCachedSession({
      userId: me.user.id,
      nickname: me.user.nickname,
      activeChildId: '',
      childName: ''
    });
    void refreshSubjectSummaries(null, 'authenticated');
    return;
  }

  if (chosen.id !== prevActiveId) {
    clearTimeout(syncDebounceTimer);
    syncDebounceTimer = undefined;
    const hydrated = await hydrateChildPortalState(chosen, false, {
      keepPreviousOnFail: prevActiveStillExists,
      userMeta: me.user
    });
    if (hydrated) {
      void refreshSubjectSummaries(chosen, 'authenticated');
    }
    return;
  }

  const nextChildName = chosen.nickname.trim().slice(0, 16) || state.value.childName;
  if (nextChildName !== state.value.childName) {
    applyLocalStateSilently({
      ...state.value,
      childName: nextChildName
    });
  }
  writeCachedSession({
    userId: me.user.id,
    nickname: me.user.nickname,
    activeChildId: chosen.id,
    childName: chosen.nickname
  });
  void refreshSubjectSummaries(chosen, 'authenticated');
}

async function handleAuthenticated() {
  clearInviteHash();
  await runBootCheck();
}

async function handleCancelInvite() {
  clearInviteHash();
  if (bootState.value !== 'authenticated') {
    await runBootCheck();
  }
}

async function handleLogout() {
  clearTimeout(syncDebounceTimer);
  syncDebounceTimer = undefined;
  parentDialogOpen.value = false;
  alpacaRoomOpen.value = false;
  examSprintOpen.value = false;
  wishRewardsOpen.value = false;
  recentActivities.value = [];
  guardUnlockExpanded.value = false;
  guardUnlockInput.value = '';
  guardUnlockError.value = '';
  bootState.value = 'loading';
  await logoutAndWipe();
  authUser.value = null;
  families.value = [];
  childrenList.value = [];
  activeChildId.value = '';
  cloudSyncedChildId.value = '';
  portalRevision.value = 0;
  pendingRetryChildId.value = '';
  syncErrorNotice.value = '';
  syncBusy.value = false;
  dirtySyncFlag.value = false;
  syncedMutationVersion = mutationVersion;
  offlineNoCache.value = false;
  navigatePortal({ name: 'portal' }, { tab: 'ai', replace: true });
  const fresh = createDefaultState();
  fresh.eyeCareMode = state.value.eyeCareMode;
  applyLocalStateSilently(fresh, { persistToBrowser: false });
  englishSummary.value = { status: 'guest' };
  mathSummary.value = { status: 'guest' };
  unifiedStars.value = { status: 'guest' };
  bootState.value = 'guest';
}

async function handleOpenSubmodule(href: string, label: string) {
  if (bootState.value === 'offline-cached') {
    showOfflineNotice(`当前离线或维护中，「${label}」恢复联网后可用；语文与数学思维可继续学习！`);
    return;
  }
  const safeHref = sanitizeSubjectUrl(href, '/');
  if (typeof window === 'undefined' || safeHref === '/' || submoduleNavigating) {
    return;
  }
  submoduleNavigating = true;
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      flushPendingSyncNow(),
      new Promise<void>((resolve) => {
        timeoutId = setTimeout(resolve, FLUSH_BEFORE_NAV_TIMEOUT_MS);
      })
    ]);
  } catch {
    // 断网或超时兜底不阻塞跳转，localStorage 已持久化最新态与脏标记
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
    submoduleNavigating = false;
  }
  window.location.assign(safeHref);
}

function handlePageShow(event: PageTransitionEvent) {
  if (!event.persisted) return;
  void (async () => {
    if (syncDebounceTimer || inFlightSyncPromise) {
      await flushPendingSyncNow();
    }
    await runBootCheck({ silent: true });
    syncCrossAppCheckinsForToday();
  })();
}

function handleStorageChange(event: StorageEvent) {
  if (
    event.key !== null &&
    event.key !== CACHED_SESSION_KEY &&
    event.key !== ACTIVE_CHILD_KEY
  ) {
    return;
  }
  clearTimeout(crossTabSyncTimer);
  crossTabSyncTimer = setTimeout(() => {
    const otherCached = readCachedSession();
    if (!otherCached) {
      if (bootState.value !== 'guest' || authUser.value) {
        clearTimeout(syncDebounceTimer);
        syncDebounceTimer = undefined;
        void runBootCheck({ silent: true });
      }
      return;
    }
    if (
      bootState.value === 'guest' ||
      (authUser.value && otherCached.userId !== authUser.value.id)
    ) {
      clearTimeout(syncDebounceTimer);
      syncDebounceTimer = undefined;
      void runBootCheck({ silent: true });
      return;
    }
    if (bootState.value === 'authenticated') {
      const nextChildId = readActiveChildId();
      if (nextChildId && nextChildId !== activeChildId.value) {
        void handleRefreshAccount(nextChildId);
      }
    }
  }, 50);
}

function handleSharedEyeCareChange(enabled: boolean) {
  // 其他标签页 / 子应用切换护眼或 BFCache 恢复：只同步本机视觉偏好，不额外制造云端脏标记
  if (state.value.eyeCareMode === enabled) {
    applyEyeCareClass(enabled);
    return;
  }
  applyLocalStateSilently({ ...state.value, eyeCareMode: enabled }, { persistToBrowser: false });
}

function handleSwUpdateReady(event: Event) {
  const custom = event as CustomEvent<{ worker?: ServiceWorker | null }>;
  const worker = custom.detail?.worker ?? null;
  if (worker) {
    swWaitingWorker.value = worker;
  }
}

function handleSwControllerChange() {
  if (!swUpdating.value || swReloadTriggered || typeof window === 'undefined') return;
  swReloadTriggered = true;
  window.location.reload();
}

function applySwUpdateNow() {
  const worker = swWaitingWorker.value;
  if (!worker || swUpdating.value) return;
  swUpdating.value = true;
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('controllerchange', handleSwControllerChange, {
      once: true
    });
  }
  try {
    worker.postMessage({ type: 'SKIP_WAITING' });
  } catch {
    swUpdating.value = false;
  }
}

function dismissSwUpdateBanner() {
  swWaitingWorker.value = null;
}

onMounted(() => {
  if (typeof window !== 'undefined') {
    if (!inviteToken.value && !pendingNextPath.value && !window.location.hash) {
      commitPortalHistory(
        { route: route.value, tab: desktopTab.value },
        { replace: true, dropTabQuery: false }
      );
    }
    window.addEventListener('hashchange', syncLocationFromBrowser);
    window.addEventListener('popstate', syncLocationFromBrowser);
    window.addEventListener('pageshow', handlePageShow);
    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('star-sw-update-ready', handleSwUpdateReady);
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }
  unsubscribeEyeCareSync = subscribeEyeCareSync(handleSharedEyeCareChange);
  unsubscribeCrossAppCheckin = subscribeCrossAppCheckinSync(
    screenGuardChildKey.value,
    syncCrossAppCheckinsForToday
  );
  unsubscribeScreenGuardSync = subscribeScreenGuardSync(
    screenGuardChildKey.value,
    refreshScreenGuardStatus
  );
  evaluateAutoEyeCare();
  refreshScreenGuardStatus();
  syncCrossAppCheckinsForToday();
  autoEyeCareInterval = setInterval(() => {
    evaluateAutoEyeCare();
  }, 60_000);
  screenGuardInterval = setInterval(() => {
    const modeActive =
      bootState.value === 'authenticated' || bootState.value === 'offline-cached';
    const visible =
      typeof document === 'undefined' || document.visibilityState === 'visible';
    if (modeActive && visible && !screenGuardStatus.value.locked) {
      addDailyUsageSeconds(screenGuardChildKey.value, 15);
      syncStudyMinutesWithScreenGuard(screenGuardChildKey.value);
    }
    refreshScreenGuardStatus();
  }, 15_000);
  void runBootCheck();
});

onBeforeUnmount(() => {
  clearTimeout(syncDebounceTimer);
  clearTimeout(offlineNoticeTimer);
  clearTimeout(eyeCareToastTimer);
  clearInterval(autoEyeCareInterval);
  clearInterval(screenGuardInterval);
  clearTimeout(crossTabSyncTimer);
  unsubscribeEyeCareSync?.();
  unsubscribeEyeCareSync = null;
  unsubscribeCrossAppCheckin?.();
  unsubscribeCrossAppCheckin = null;
  unsubscribeScreenGuardSync?.();
  unsubscribeScreenGuardSync = null;
  if (typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', handleVisibilityChange);
  }
  if (typeof window !== 'undefined') {
    window.removeEventListener('hashchange', syncLocationFromBrowser);
    window.removeEventListener('popstate', syncLocationFromBrowser);
    window.removeEventListener('pageshow', handlePageShow);
    window.removeEventListener('storage', handleStorageChange);
    window.removeEventListener('star-sw-update-ready', handleSwUpdateReady);
  }
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    navigator.serviceWorker.removeEventListener('controllerchange', handleSwControllerChange);
  }
});

watch(
  state,
  (next) => {
    setSoundEnabled(next.soundEnabled);
    applyEyeCareClass(next.eyeCareMode);

    const canPersistPortalState =
      bootState.value === 'offline-cached' ||
      (bootState.value === 'authenticated' && Boolean(activeChildId.value));
    if (!canPersistPortalState) {
      writeSharedEyeCare(next.eyeCareMode);
      if (suppressNextCloudSync) {
        suppressNextCloudSync = false;
      }
      return;
    }

    saveStateToBrowser(next);

    if (suppressNextCloudSync) {
      suppressNextCloudSync = false;
      return;
    }

    if (bootState.value === 'offline-cached') {
      mutationVersion += 1;
      setDirtySync(true);
      dirtySyncFlag.value = true;
      return;
    }

    if (
      bootState.value !== 'authenticated' ||
      !activeChildId.value ||
      cloudSyncedChildId.value !== activeChildId.value
    ) {
      return;
    }

    mutationVersion += 1;
    setDirtySync(true);
    dirtySyncFlag.value = true;
    clearTimeout(syncDebounceTimer);
    const targetChildId = activeChildId.value;
    syncDebounceTimer = setTimeout(() => {
      syncDebounceTimer = undefined;
      if (bootState.value !== 'authenticated' || activeChildId.value !== targetChildId) {
        return;
      }
      void triggerCloudSyncNow();
    }, 800);
  },
  { deep: true, immediate: true }
);

watch(
  () => [route.value.name, bootState.value] as const,
  ([name, mode]) => {
    if (typeof document !== 'undefined') {
      document.body.classList.toggle('os-theme-home', mode !== 'authenticated' && mode !== 'offline-cached' ? true : name === 'portal');
      document.body.classList.toggle('os-theme-study', (mode === 'authenticated' || mode === 'offline-cached') && name !== 'portal');
    }
  },
  { immediate: true }
);

watch(
  () => [activeChildId.value, bootState.value, state.value.screenGuard] as const,
  ([nextChildId], [prevChildId]) => {
    if (prevChildId !== undefined && nextChildId !== prevChildId) {
      alpacaRoomOpen.value = false;
      examSprintOpen.value = false;
      wishRewardsOpen.value = false;
      recentActivities.value = readRecentActivities(nextChildId || 'guest');
      guardUnlockExpanded.value = false;
      guardUnlockInput.value = '';
      guardUnlockError.value = '';
      unsubscribeCrossAppCheckin?.();
      unsubscribeCrossAppCheckin = subscribeCrossAppCheckinSync(
        nextChildId || 'guest',
        syncCrossAppCheckinsForToday
      );
      unsubscribeScreenGuardSync?.();
      unsubscribeScreenGuardSync = subscribeScreenGuardSync(
        nextChildId || 'guest',
        refreshScreenGuardStatus
      );
    }
    if (bootState.value === 'authenticated' || bootState.value === 'offline-cached') {
      writeScreenGuardConfig(state.value.screenGuard, nextChildId || 'guest');
      syncStudyMinutesWithScreenGuard(nextChildId || 'guest', { silent: true });
      syncCrossAppCheckinsForToday();
    }
    refreshScreenGuardStatus();
  },
  { deep: true }
);

const GLOBAL_MATH_SCRATCHPAD_ROUTES = new Set<ViewRoute['name']>([
  'curriculum',
  'mental-math',
  'tape-diagram',
  'decimal-vertical',
  'area-cutout',
  'equation-balance',
  'smart-calc',
  'fraction-decimal',
  'geometry-space',
  'number-division',
  'thinking-models',
  'spatial-strategy',
  'angle-calc',
  'mul-chart',
  'math-mock-exam',
  'balance',
  'potion',
  'geometry',
  'logic'
]);

/**
 * 数学全站悬浮草稿纸：覆盖 19 个数学做题视图，严格排除 speed-sprint（其内部已自带一块草稿纸，防止双实例叠层）。
 */
const showGlobalMathScratchpad = computed(
  () =>
    route.value.name !== 'speed-sprint' &&
    GLOBAL_MATH_SCRATCHPAD_ROUTES.has(route.value.name)
);

const mathScratchpadContextKey = computed(() => {
  const current = route.value;
  if ('levelId' in current && current.levelId) {
    return `${current.name}:${current.levelId}`;
  }
  return current.name;
});

const isGameStage = computed(
  () =>
    route.value.name === 'mental-math' ||
    route.value.name === 'tape-diagram' ||
    route.value.name === 'decimal-vertical' ||
    route.value.name === 'area-cutout' ||
    route.value.name === 'equation-balance' ||
    route.value.name === 'smart-calc' ||
    route.value.name === 'fraction-decimal' ||
    route.value.name === 'geometry-space' ||
    route.value.name === 'number-division' ||
    route.value.name === 'thinking-models' ||
    route.value.name === 'spatial-strategy' ||
    route.value.name === 'angle-calc' ||
    route.value.name === 'mul-chart' ||
    route.value.name === 'math-mock-exam' ||
    route.value.name === 'science' ||
    route.value.name === 'curriculum' ||
    route.value.name === 'balance' ||
    route.value.name === 'potion' ||
    route.value.name === 'geometry' ||
    route.value.name === 'logic' ||
    route.value.name === 'teacher'
);

const stageTitle = computed(() => {
  if (route.value.name === 'mental-math') return '每日口算热身营';
  if (route.value.name === 'tape-diagram') return '线段图应用题工坊';
  if (route.value.name === 'decimal-vertical') return '小数竖式对位小教练';
  if (route.value.name === 'area-cutout') return '多边形割补面积实验室';
  if (route.value.name === 'equation-balance') return '简易方程天平建模实验室';
  if (route.value.name === 'smart-calc') return '运算律简便计算巧算教练';
  if (route.value.name === 'fraction-decimal') return '分数与小数桥梁实验室';
  if (route.value.name === 'geometry-space') return '四年级图形与空间观察';
  if (route.value.name === 'number-division') return '四上大数与除数试商实验室';
  if (route.value.name === 'thinking-models') return '四年级思维模型与统计实验室';
  if (route.value.name === 'spatial-strategy') return '四下空间与策略双实验室';
  if (route.value.name === 'angle-calc') return '动态量角器与括号手术台';
  if (route.value.name === 'mul-chart') return '三位数乘两位数与条形统计图';
  if (route.value.name === 'math-mock-exam') return '20 分钟模拟小测';
  if (route.value.name === 'science') return '小学科学百科馆';
  if (route.value.name === 'curriculum') return '人教同步';
  if (route.value.name === 'balance') return '魔法天平屋';
  if (route.value.name === 'potion') return '魔药拆拼台';
  if (route.value.name === 'geometry') return '空间割补屋';
  if (route.value.name === 'logic') return '逻辑侦探社';
  return '女儿当小老师';
});

const tapeCompletedIds = computed(() =>
  Object.keys(state.value.completedLevels).filter((id) => id.startsWith('tape-'))
);
const decimalCompletedIds = computed(() =>
  Object.keys(state.value.completedLevels).filter((id) => id.startsWith('dec-'))
);
const areaCompletedIds = computed(() =>
  Object.keys(state.value.completedLevels).filter((id) => id.startsWith('area-'))
);
const equationCompletedIds = computed(() =>
  Object.keys(state.value.completedLevels).filter((id) => id.startsWith('eq-'))
);
const smartCalcCompletedIds = computed(() =>
  Object.keys(state.value.completedLevels).filter((id) => id.startsWith('calc-'))
);
const fractionDecimalCompletedIds = computed(() =>
  Object.keys(state.value.completedLevels).filter((id) => id.startsWith('frac-'))
);
const geometrySpaceCompletedIds = computed(() =>
  Object.keys(state.value.completedLevels).filter((id) => id.startsWith('gsp-'))
);
const numberDivisionCompletedIds = computed(() =>
  Object.keys(state.value.completedLevels).filter((id) => id.startsWith('numdiv-'))
);
const thinkingModelsCompletedIds = computed(() =>
  Object.keys(state.value.completedLevels).filter((id) => id.startsWith('think-'))
);
const spatialStrategyCompletedIds = computed(() =>
  Object.keys(state.value.completedLevels).filter((id) => id.startsWith('spatial-'))
);
const angleCalcCompletedIds = computed(() =>
  Object.keys(state.value.completedLevels).filter((id) => id.startsWith('angcalc-'))
);
const mulChartCompletedIds = computed(() =>
  Object.keys(state.value.completedLevels).filter((id) => id.startsWith('mulchart-'))
);

// 首屏只依赖轻量目录（id/年级/标题）；完整题库在进入具体工坊时才异步加载
type FullLevelsModule = typeof import('./data/levels');
const fullLevels = shallowRef<FullLevelsModule | null>(null);
const levelsLoadFailed = ref(false);
let levelsLoadPromise: Promise<void> | null = null;

function ensureFullLevelsLoaded(): Promise<void> {
  if (fullLevels.value) return Promise.resolve();
  if (!levelsLoadPromise) {
    levelsLoadFailed.value = false;
    levelsLoadPromise = import('./data/levels')
      .then((mod) => {
        fullLevels.value = mod;
      })
      .catch(() => {
        levelsLoadFailed.value = true;
        levelsLoadPromise = null;
      });
  }
  return levelsLoadPromise;
}

const loadedCurriculumLevel = shallowRef<CurriculumLevel | null>(null);
const curriculumLoadFailed = ref(false);
const curriculumLookupDone = ref(false);
let curriculumLoadSeq = 0;

async function ensureCurrentCurriculumLoaded(targetLevelId?: string): Promise<void> {
  const levelId =
    targetLevelId ?? (route.value.name === 'curriculum' ? route.value.levelId : '');
  if (!levelId) {
    loadedCurriculumLevel.value = null;
    curriculumLoadFailed.value = false;
    curriculumLookupDone.value = false;
    return;
  }

  const cached = getCachedCurriculumLevel(levelId);
  if (cached) {
    loadedCurriculumLevel.value = cached;
    curriculumLoadFailed.value = false;
    curriculumLookupDone.value = true;
    return;
  }

  const seq = ++curriculumLoadSeq;
  loadedCurriculumLevel.value = null;
  curriculumLoadFailed.value = false;
  curriculumLookupDone.value = false;
  try {
    const level = await loadCurriculumLevelById(levelId);
    if (seq !== curriculumLoadSeq) return;
    loadedCurriculumLevel.value = level;
    curriculumLookupDone.value = true;
  } catch {
    if (seq !== curriculumLoadSeq) return;
    curriculumLoadFailed.value = true;
    curriculumLookupDone.value = false;
  }
}

const needsFullLevels = computed(
  () =>
    route.value.name === 'balance' ||
    route.value.name === 'potion' ||
    route.value.name === 'geometry' ||
    route.value.name === 'logic'
);

const currentCurriculumRouteId = computed(() =>
  route.value.name === 'curriculum' ? route.value.levelId : null
);
const needsFullCurriculum = computed(() => currentCurriculumRouteId.value !== null);

watch(
  needsFullLevels,
  (needed) => {
    if (needed) void ensureFullLevelsLoaded();
  },
  { immediate: true }
);

watch(
  currentCurriculumRouteId,
  (levelId) => {
    if (levelId) {
      void ensureCurrentCurriculumLoaded(levelId);
    } else {
      curriculumLoadSeq += 1;
      loadedCurriculumLevel.value = null;
      curriculumLoadFailed.value = false;
      curriculumLookupDone.value = false;
    }
  },
  { immediate: true }
);

const activeCurriculumLevels = computed(() => getCurriculumCatalogForGrade(activeGrade.value));
const currentCurriculumLevel = computed(() => {
  const r = route.value;
  if (r.name !== 'curriculum') return null;
  return loadedCurriculumLevel.value?.id === r.levelId ? loadedCurriculumLevel.value : null;
});
const currentCurriculumIndex = computed(() =>
  currentCurriculumLevel.value
    ? activeCurriculumLevels.value.findIndex((l) => l.id === currentCurriculumLevel.value?.id)
    : 0
);

const activeBalanceLevels = computed(() => getCatalogForGrade('balance', activeGrade.value));
const activePotionLevels = computed(() => getCatalogForGrade('potion', activeGrade.value));
const activeGeometryLevels = computed(() => getCatalogForGrade('geometry', activeGrade.value));
const activeLogicLevels = computed(() => getCatalogForGrade('logic', activeGrade.value));

const currentBalanceLevel = computed(() => {
  const r = route.value;
  return r.name === 'balance'
    ? fullLevels.value?.BALANCE_LEVELS.find((l) => l.id === r.levelId) ?? null
    : null;
});
const currentBalanceIndex = computed(() =>
  currentBalanceLevel.value
    ? activeBalanceLevels.value.findIndex((l) => l.id === currentBalanceLevel.value?.id)
    : 0
);

const currentPotionLevel = computed(() => {
  const r = route.value;
  return r.name === 'potion'
    ? fullLevels.value?.POTION_LEVELS.find((l) => l.id === r.levelId) ?? null
    : null;
});
const currentPotionIndex = computed(() =>
  currentPotionLevel.value
    ? activePotionLevels.value.findIndex((l) => l.id === currentPotionLevel.value?.id)
    : 0
);

const currentGeometryLevel = computed(() => {
  const r = route.value;
  return r.name === 'geometry'
    ? fullLevels.value?.GEOMETRY_LEVELS.find((l) => l.id === r.levelId) ?? null
    : null;
});
const currentGeometryIndex = computed(() =>
  currentGeometryLevel.value
    ? activeGeometryLevels.value.findIndex((l) => l.id === currentGeometryLevel.value?.id)
    : 0
);

const currentLogicLevel = computed(() => {
  const r = route.value;
  return r.name === 'logic'
    ? fullLevels.value?.LOGIC_LEVELS.find((l) => l.id === r.levelId) ?? null
    : null;
});
const currentLogicIndex = computed(() =>
  currentLogicLevel.value
    ? activeLogicLevels.value.findIndex((l) => l.id === currentLogicLevel.value?.id)
    : 0
);

function openQuickBalance() {
  const next =
    activeBalanceLevels.value.find((l) => !state.value.completedLevels[l.id]) ??
    activeBalanceLevels.value[0];
  if (next) navigatePortal({ name: 'balance', levelId: next.id });
}

function openQuickPotion() {
  const next =
    activePotionLevels.value.find((l) => !state.value.completedLevels[l.id]) ??
    activePotionLevels.value[0];
  if (next) navigatePortal({ name: 'potion', levelId: next.id });
}

function openQuickGeometry() {
  const next =
    activeGeometryLevels.value.find((l) => !state.value.completedLevels[l.id]) ??
    activeGeometryLevels.value[0];
  if (next) navigatePortal({ name: 'geometry', levelId: next.id });
}

function openQuickLogic() {
  const next =
    activeLogicLevels.value.find((l) => !state.value.completedLevels[l.id]) ??
    activeLogicLevels.value[0];
  if (next) navigatePortal({ name: 'logic', levelId: next.id });
}

function handleSelectGrade(nextGrade: GradeLevel) {
  activeGrade.value = nextGrade;
  if (state.value.currentGrade !== nextGrade) {
    state.value = updateChildProfile(state.value, { currentGrade: nextGrade });
  }
}

function openMathLevelDirect(workshop: WorkshopId, levelId: string) {
  switch (workshop) {
    case 'balance':
      navigatePortal({ name: 'balance', levelId });
      break;
    case 'potion':
      navigatePortal({ name: 'potion', levelId });
      break;
    case 'geometry':
      navigatePortal({ name: 'geometry', levelId });
      break;
    case 'logic':
      navigatePortal({ name: 'logic', levelId });
      break;
  }
}

function openGradeChineseFromReport(grade: GradeLevel) {
  handleSelectGrade(grade);
  navigatePortal({ name: 'portal' }, { tab: 'chinese' });
}

function handleToggleEyeCare() {
  markManualEyeCareOverride();
  state.value = toggleEyeCareMode(state.value);
}

function handleToggleSound() {
  state.value = toggleSoundEnabled(state.value);
}

function handleToggleChildFocusMode(enabled: boolean) {
  const next = setChildFocusMode(state.value, enabled);
  if (next !== state.value) {
    state.value = next;
  }
}

function isTodayCoreTasksAllDone(s: StarIslandState, todayKey: string): boolean {
  const mathDoneToday = Object.values(s.completedLevels).some(
    (rec) => typeof rec?.completedAt === 'string' && rec.completedAt.startsWith(todayKey)
  );
  const chineseDoneToday = s.chinese.readingDates.some((d) => d.trim() === todayKey);
  return mathDoneToday && chineseDoneToday;
}

function maybeCelebrateDayComplete(
  prevState: StarIslandState,
  nextState: StarIslandState,
  starsJustEarned: number
) {
  const todayKey = getLocalDateKey();
  if (dayCelebratedDateKey.value === todayKey) return;
  if (!isTodayCoreTasksAllDone(prevState, todayKey) && isTodayCoreTasksAllDone(nextState, todayKey)) {
    dayCelebratedDateKey.value = todayKey;
    const activity = buildRecentActivityDays(
      nextState.dailyPlayDates,
      nextState.chinese.readingDates,
      14,
      new Date(),
      {
        englishDates:
          englishSummary.value.status === 'connected' ? englishSummary.value.activityDates : [],
        mathReviewDates:
          mathSummary.value.status === 'connected' ? mathSummary.value.recentActivityDates : []
      }
    );
    setTimeout(() => {
      playCelebrationSound();
      triggerStarMoment({
        tier: 'day',
        stars: starsJustEarned,
        streakDays: activity.currentStreak,
        message: '语文精读和数学思维今天都一步一步完成啦，坚持的节奏真稳！',
        onAgain: () => {
          navigatePortal({ name: 'portal' }, { tab: 'ai' });
        },
        onShowParent: () => {
          navigatePortal({ name: 'portal' }, { tab: 'report' });
        }
      });
    }, 980);
  }
}

function handleCompleteLevel(levelId: string, stars: number) {
  const prev = state.value;
  const next = recordLevelCompletion(prev, levelId, stars);
  state.value = next;
  maybeCelebrateDayComplete(prev, next, next.totalStars - prev.totalStars);
}

function handleCompleteMentalMathRound(payload: {
  levelId: string;
  stars: number;
  accuracy: number;
  elapsedMs: number;
  streak: number;
  correct: number;
  total: number;
  date: string;
}) {
  const prev = state.value;
  let next = recordMentalMathRound(prev, {
    date: payload.date,
    accuracy: payload.accuracy,
    streak: payload.streak,
    correct: payload.correct,
    total: payload.total,
    seconds: Math.max(1, Math.round(payload.elapsedMs / 1000))
  });
  if (payload.stars > 0) {
    next = recordLevelCompletion(next, payload.levelId, payload.stars);
  }
  state.value = next;
  const earned = next.totalStars - prev.totalStars;
  if (earned > 0) {
    triggerStarMoment({
      tier: 'task',
      stars: earned,
      totalStars: resolveUnifiedStars(unifiedStars.value, next).total,
      message: payload.accuracy === 100 ? '口算热身满分通关！' : '口算热身达标打卡！'
    });
  }
  if (payload.stars > 0) {
    maybeCelebrateDayComplete(prev, next, earned);
  }
}

function handleCompleteTapeLevel(payload: {
  levelId: string;
  title: string;
  stars: number;
  grade: GradeLevel;
}) {
  const prev = state.value;
  const next = recordLevelCompletion(prev, payload.levelId, payload.stars);
  state.value = next;
  const earned = next.totalStars - prev.totalStars;
  if (earned > 0) {
    playCelebrationSound();
    triggerStarMoment({
      tier: 'task',
      stars: earned,
      totalStars: resolveUnifiedStars(unifiedStars.value, next).total,
      message: `线段图「${payload.title}」攻克成功！`
    });
  }
  maybeCelebrateDayComplete(prev, next, earned);
}

function handleCompleteDecimalLevel(payload: {
  levelId: string;
  title: string;
  stars: number;
  grade: GradeLevel;
}) {
  const prev = state.value;
  const next = recordLevelCompletion(prev, payload.levelId, payload.stars);
  state.value = next;
  const earned = next.totalStars - prev.totalStars;
  if (earned > 0) {
    playCelebrationSound();
    triggerStarMoment({
      tier: 'task',
      stars: earned,
      totalStars: resolveUnifiedStars(unifiedStars.value, next).total,
      message: `小数竖式「${payload.title}」对位通关！`
    });
  }
  maybeCelebrateDayComplete(prev, next, earned);
}

function handleCompleteAreaLevel(payload: {
  levelId: string;
  title: string;
  stars: number;
  grade: GradeLevel;
}) {
  const prev = state.value;
  const next = recordLevelCompletion(prev, payload.levelId, payload.stars);
  state.value = next;
  const earned = next.totalStars - prev.totalStars;
  if (earned > 0) {
    playCelebrationSound();
    triggerStarMoment({
      tier: 'task',
      stars: earned,
      totalStars: resolveUnifiedStars(unifiedStars.value, next).total,
      message: `割补面积「${payload.title}」推导成功！`
    });
  }
  maybeCelebrateDayComplete(prev, next, earned);
}

function handleCompleteEquationLevel(payload: {
  levelId: string;
  stars: number;
  firstTry: boolean;
}) {
  const prev = state.value;
  let next = recordLevelCompletion(prev, payload.levelId, payload.stars);
  if (next.weeklyPlan?.enabled) {
    next = markWeeklyPlanTaskDoneIdempotent(next, getBeijingDateKey(), 'math-equation');
  }
  state.value = next;
  const earned = next.totalStars - prev.totalStars;
  if (earned > 0) {
    playCelebrationSound();
    triggerStarMoment({
      tier: 'task',
      stars: earned,
      totalStars: resolveUnifiedStars(unifiedStars.value, next).total,
      message: payload.firstTry ? '简易方程天平一次建模成功！' : '简易方程代入验算通关！'
    });
  }
  maybeCelebrateDayComplete(prev, next, earned);
}

function handleCompleteSmartCalcLevel(payload: {
  levelId: string;
  stars: number;
  firstTry: boolean;
}) {
  const prev = state.value;
  let next = recordLevelCompletion(prev, payload.levelId, payload.stars);
  if (next.weeklyPlan?.enabled) {
    next = markWeeklyPlanTaskDoneIdempotent(next, getBeijingDateKey(), 'math-smart-calc');
  }
  state.value = next;
  const earned = next.totalStars - prev.totalStars;
  if (earned > 0) {
    playCelebrationSound();
    triggerStarMoment({
      tier: 'task',
      stars: earned,
      totalStars: resolveUnifiedStars(unifiedStars.value, next).total,
      message: payload.firstTry ? '运算律巧算一次通关！' : '掌握一道简便巧算好技巧！'
    });
  }
  maybeCelebrateDayComplete(prev, next, earned);
}

function handleCompleteFractionDecimalLevel(payload: {
  levelId: string;
  stars: number;
  firstTry: boolean;
}) {
  const prev = state.value;
  let next = recordLevelCompletion(prev, payload.levelId, payload.stars);
  if (next.weeklyPlan?.enabled) {
    next = markWeeklyPlanTaskDoneIdempotent(next, getBeijingDateKey(), 'math-fraction-decimal');
  }
  state.value = next;
  const earned = next.totalStars - prev.totalStars;
  if (earned > 0) {
    playCelebrationSound();
    triggerStarMoment({
      tier: 'task',
      stars: earned,
      totalStars: resolveUnifiedStars(unifiedStars.value, next).total,
      message: payload.firstTry ? '分小桥梁建模一次通关！' : '攻克一道分数与小数互化关卡！'
    });
  }
  maybeCelebrateDayComplete(prev, next, earned);
}

function handleCompleteGeometrySpaceLevel(payload: {
  levelId: string;
  stars: number;
  firstTry: boolean;
}) {
  const prev = state.value;
  let next = recordLevelCompletion(prev, payload.levelId, payload.stars);
  if (next.weeklyPlan?.enabled) {
    next = markWeeklyPlanTaskDoneIdempotent(next, getBeijingDateKey(), 'math-geometry-space');
  }
  state.value = next;
  const earned = next.totalStars - prev.totalStars;
  if (earned > 0) {
    playCelebrationSound();
    triggerStarMoment({
      tier: 'task',
      stars: earned,
      totalStars: resolveUnifiedStars(unifiedStars.value, next).total,
      message: payload.firstTry ? '图形与空间观察一次通关！' : '空间想象力又进了一步！'
    });
  }
  maybeCelebrateDayComplete(prev, next, earned);
}

function handleCompleteNumberDivisionLevel(payload: {
  levelId: string;
  stars: number;
  firstTry: boolean;
}) {
  const prev = state.value;
  let next = recordLevelCompletion(prev, payload.levelId, payload.stars);
  if (next.weeklyPlan?.enabled) {
    next = markWeeklyPlanTaskDoneIdempotent(next, getBeijingDateKey(), 'math-number-division');
  }
  state.value = next;
  const earned = next.totalStars - prev.totalStars;
  if (earned > 0) {
    playCelebrationSound();
    triggerStarMoment({
      tier: 'task',
      stars: earned,
      totalStars: resolveUnifiedStars(unifiedStars.value, next).total,
      message: payload.firstTry ? '大数与除数试商一次通关！' : '攻克一道四上数位与试商硬骨头！'
    });
  }
  maybeCelebrateDayComplete(prev, next, earned);
}

function handleCompleteThinkingModelLevel(payload: {
  levelId: string;
  stars: number;
  firstTry: boolean;
}) {
  const prev = state.value;
  let next = recordLevelCompletion(prev, payload.levelId, payload.stars);
  if (next.weeklyPlan?.enabled) {
    next = markWeeklyPlanTaskDoneIdempotent(next, getBeijingDateKey(), 'math-thinking-models');
  }
  state.value = next;
  const earned = next.totalStars - prev.totalStars;
  if (earned > 0) {
    playCelebrationSound();
    triggerStarMoment({
      tier: 'task',
      stars: earned,
      totalStars: resolveUnifiedStars(unifiedStars.value, next).total,
      message: payload.firstTry ? '思维模型与统计一次建模通关！' : '掌握一道四年级经典思维模型！'
    });
  }
  maybeCelebrateDayComplete(prev, next, earned);
}

function handleCompleteSpatialStrategyLevel(payload: {
  levelId: string;
  stars: number;
  firstTry: boolean;
}) {
  const prev = state.value;
  const next = recordLevelCompletion(prev, payload.levelId, payload.stars);
  state.value = next;
  const earned = next.totalStars - prev.totalStars;
  if (earned > 0) {
    playCelebrationSound();
    triggerStarMoment({
      tier: 'task',
      stars: earned,
      totalStars: resolveUnifiedStars(unifiedStars.value, next).total,
      message: payload.firstTry ? '空间与策略实验室一次通关！' : '攻克一道空间投影与省钱策略关卡！'
    });
  }
  maybeCelebrateDayComplete(prev, next, earned);
}

function handleCompleteAngleCalcLevel(payload: {
  levelId: string;
  stars: number;
  firstTry: boolean;
}) {
  const prev = state.value;
  const next = recordLevelCompletion(prev, payload.levelId, payload.stars);
  state.value = next;
  const earned = next.totalStars - prev.totalStars;
  if (earned > 0) {
    playCelebrationSound();
    triggerStarMoment({
      tier: 'task',
      stars: earned,
      totalStars: resolveUnifiedStars(unifiedStars.value, next).total,
      message: payload.firstTry ? '量角与括号手术台一次通关！' : '攻克一道量角器或四则运算关卡！'
    });
  }
  maybeCelebrateDayComplete(prev, next, earned);
}

function handleCompleteMulChartLevel(payload: {
  levelId: string;
  stars: number;
  title: string;
  firstTry: boolean;
}) {
  const prev = state.value;
  const next = recordLevelCompletion(prev, payload.levelId, payload.stars);
  state.value = next;
  recordPortalRecentActivity({
    id: 'math-mul-chart',
    title: '乘法竖式与条形统计图',
    subject: 'math',
    icon: '🧮',
    routeOrAction: '#/math/mul-chart'
  });
  const earned = next.totalStars - prev.totalStars;
  if (earned > 0) {
    playCelebrationSound();
    triggerStarMoment({
      tier: 'task',
      stars: earned,
      totalStars: resolveUnifiedStars(unifiedStars.value, next).total,
      message: payload.firstTry
        ? `「${payload.title}」一次通关，四年级乘法与统计图全收官！`
        : `攻克「${payload.title}」，收获闪亮小星星！`
    });
  }
  maybeCelebrateDayComplete(prev, next, earned);
}

function handleCompleteClassicBook(payload: {
  masteredIds: string[];
  correctCount: number;
  totalCount: number;
  starsEarned: number;
}) {
  const prev = state.value;
  const outcome = recordClassicBookResult(
    prev,
    payload.masteredIds,
    payload.correctCount,
    payload.totalCount,
    payload.starsEarned
  );
  state.value = outcome.state;
  recordPortalRecentActivity({
    id: 'chinese-classic-books',
    title: '快乐读书吧名著闯关',
    subject: 'chinese',
    icon: '📚',
    routeOrAction: '#/chinese/classic-books'
  });
  const earned = outcome.starsEarned;
  if (earned > 0) {
    playCelebrationSound();
    triggerStarMoment({
      tier: 'task',
      stars: earned,
      totalStars: resolveUnifiedStars(unifiedStars.value, outcome.state).total,
      message:
        payload.correctCount === payload.totalCount && payload.totalCount > 0
          ? `快乐读书吧名著闯关 ${payload.correctCount}/${payload.totalCount} 满分通关！`
          : `快乐读书吧名著闯关答对 ${payload.correctCount}/${payload.totalCount} 题！`
    });
  }
  maybeCelebrateDayComplete(prev, outcome.state, outcome.state.totalStars - prev.totalStars);
}

function handleCompleteSpeedSprint(payload: {
  score: number;
  streak: number;
  correctCount: number;
  totalCount: number;
  weakCategoryIds: string[];
  starsEarned: number;
}) {
  const prev = state.value;
  const outcome = recordSpeedSprintResult(prev, payload);
  state.value = outcome.state;
  recordPortalRecentActivity({
    id: 'math-speed-sprint',
    title: '2分钟计算满分冲关',
    subject: 'math',
    icon: '⚡',
    routeOrAction: '#/math/speed-sprint'
  });
  const earned = outcome.starsEarned;
  const toastMsg =
    earned > 0
      ? `计算满分冲关得分 ${payload.score} 分（连对 ${payload.streak} 题），收获 +${earned}★！`
      : `已完成本轮计算冲关（答对 ${payload.correctCount}/${payload.totalCount} 题），继续保持手感！`;
  showEyeCareToast(toastMsg);
  if (earned > 0) {
    playCelebrationSound();
    triggerStarMoment({
      tier: 'task',
      stars: earned,
      totalStars: resolveUnifiedStars(unifiedStars.value, outcome.state).total,
      message:
        payload.score >= 90
          ? `计算满分冲关 ${payload.score} 分，连对 ${payload.streak} 题！`
          : `完成计算与单位换算冲关（${payload.correctCount}/${payload.totalCount} 题）！`
    });
  }
  maybeCelebrateDayComplete(prev, outcome.state, outcome.state.totalStars - prev.totalStars);
}

function handleCompleteReciteDictation(payload: {
  masteredBlankIds: string[];
  wrongBlankIds: string[];
  correctCount: number;
  totalCount: number;
  starsEarned: number;
}) {
  const prev = state.value;
  const outcome = recordReciteDictationResult(prev, payload);
  state.value = outcome.state;
  recordPortalRecentActivity({
    id: 'chinese-recite-dictation',
    title: '古诗小古文关键字默写',
    subject: 'chinese',
    icon: '🖋️',
    routeOrAction: '#/chinese/recite-dictation'
  });
  const earned = outcome.starsEarned;
  const masteredTotal = outcome.stats.masteredBlankIds.length;
  const toastMsg =
    earned > 0
      ? `古诗默写答对 ${payload.correctCount}/${payload.totalCount} 字，已攻克 ${masteredTotal}/96 字，+${earned}★！`
      : `古诗默写本轮答对 ${payload.correctCount}/${payload.totalCount} 字，已攻克 ${masteredTotal}/96 字！`;
  showEyeCareToast(toastMsg);
  if (earned > 0) {
    playCelebrationSound();
    triggerStarMoment({
      tier: 'task',
      stars: earned,
      totalStars: resolveUnifiedStars(unifiedStars.value, outcome.state).total,
      message:
        payload.correctCount === payload.totalCount && payload.totalCount > 0
          ? `古诗小古文关键字默写 ${payload.correctCount}/${payload.totalCount} 满分通关！`
          : `古诗小古文关键字默写答对 ${payload.correctCount}/${payload.totalCount} 字！`
    });
  }
  maybeCelebrateDayComplete(prev, outcome.state, outcome.state.totalStars - prev.totalStars);
}

function handleClaimAlpacaBadge(payload: {
  badgeId: string;
  rewardStars: number;
  title: string;
}) {
  const prev = state.value;
  const outcome = claimAlpacaBadgeReward(prev, payload.badgeId, payload.rewardStars);
  if (!outcome.claimed) {
    return;
  }
  state.value = outcome.state;
  const earned = outcome.starsEarned;
  showEyeCareToast(`恭喜领取「${payload.title}」勋章奖励 +${earned}★！`);
  if (earned > 0) {
    playCelebrationSound();
    triggerStarMoment({
      tier: 'task',
      stars: earned,
      totalStars: resolveUnifiedStars(unifiedStars.value, outcome.state).total,
      message: `点亮并领取「${payload.title}」探险勋章，收获 +${earned} 颗荣誉星！`
    });
  }
}

function handleCompleteChineseMockExam(payload: PortalChineseMockExam) {
  const prev = state.value;
  const outcome = recordChineseMockExam(prev, payload);
  state.value = outcome.state;
  const earned = outcome.starsEarned;
  if (earned > 0) {
    playCelebrationSound();
    const score = outcome.entry.score;
    const total = outcome.entry.total;
    triggerStarMoment({
      tier: 'task',
      stars: earned,
      totalStars: resolveUnifiedStars(unifiedStars.value, outcome.state).total,
      message:
        score >= Math.round(total * 0.9)
          ? `语文期末模拟小测 ${score}/${total} 分，稳拿高分！`
          : `完成语文期末模拟小测（${score}/${total} 分），再复盘错题更稳！`
    });
  }
  maybeCelebrateDayComplete(prev, outcome.state, outcome.state.totalStars - prev.totalStars);
}

function mapLabMistakeToCurriculumId(levelId: string): string | null {
  if (levelId.startsWith('numdiv-big-')) return 'pep-g4u-u1-1';
  if (levelId.startsWith('numdiv-ha-')) return 'pep-g4u-u2-1';
  if (levelId.startsWith('numdiv-div-')) return 'pep-g4u-u6-1';
  if (levelId.startsWith('think-cr-')) return 'pep-g4d-u9-1';
  if (levelId.startsWith('think-avg-')) return 'pep-g4d-u8-1';
  if (levelId.startsWith('think-opt-')) return 'pep-g4u-u8-1';
  if (levelId.startsWith('spatial-view-')) return 'pep-g4d-u2-1';
  if (levelId.startsWith('spatial-sym-')) return 'pep-g4d-u7-1';
  if (levelId.startsWith('spatial-opt-')) return 'pep-g4d-u1-1';
  if (levelId.startsWith('angcalc-angle-')) return 'pep-g4u-u3-1';
  if (levelId.startsWith('angcalc-order-')) return 'pep-g4d-u1-1';
  if (levelId.startsWith('angcalc-dec-')) return 'pep-g4d-u4-1';
  if (levelId.startsWith('mulchart-')) {
    const num = Number(levelId.slice('mulchart-'.length));
    if (num >= 1 && num <= 10) return 'pep-g4u-u4-1';
    if (num >= 11 && num <= 13) return 'pep-g4u-u7-1';
    if (num >= 14 && num <= 15) return 'pep-g4d-u8-1';
    return 'pep-g4u-u4-1';
  }
  return null;
}

function handleMathLabMistake(payload: {
  levelId: string;
  title: string;
  unitLabel: string;
  errorTag: string;
}) {
  const mappedId = mapLabMistakeToCurriculumId(payload.levelId);
  if (mappedId) {
    handleRecordCurriculumMistake(mappedId);
  }
}

function handleCompleteCharAnnotationSession(payload: {
  correct: number;
  total: number;
  masteredIds: string[];
}) {
  const prev = state.value;
  const todayKey = getBeijingDateKey();
  let next = recordCharAnnotationSession(prev, {
    correct: payload.correct,
    total: payload.total,
    masteredIds: payload.masteredIds,
    dateStr: todayKey
  });
  if (next.weeklyPlan?.enabled) {
    next = markWeeklyPlanTaskDoneIdempotent(next, todayKey, 'chinese-char-annotation');
  }
  state.value = next;
  const earned = next.totalStars - prev.totalStars;
  const passRate = payload.total > 0 ? payload.correct / payload.total : 0;
  if (passRate >= 0.5 && earned > 0) {
    playCelebrationSound();
    triggerStarMoment({
      tier: 'task',
      stars: earned,
      totalStars: resolveUnifiedStars(unifiedStars.value, next).total,
      message: `易错字与批注工坊答对 ${payload.correct}/${payload.total} 题！`
    });
  }
  maybeCelebrateDayComplete(prev, next, earned);
}

function handlePortfolioOpenStory(storyId: string) {
  pendingChineseStoryId.value = storyId;
  navigatePortal({ name: 'portal' }, { tab: 'chinese' });
}

function handlePortfolioMarkWrongWordMastered(payload: { storyId: string; word: string }) {
  handleToggleChineseDictationWrongWord({
    storyId: payload.storyId,
    word: payload.word,
    isWrong: false
  });
}

function handleMistakeSprintComplete(payload: {
  clearedCount: number;
  resolvedMathKeys: string[];
}) {
  const prev = state.value;
  const todayKey = getBeijingDateKey();
  const clearOutcome = recordMistakeSprintClear(prev, todayKey);
  let next = clearOutcome.state;
  for (const mathKey of payload.resolvedMathKeys) {
    next = markCurriculumMistakeMastered(next, mathKey);
  }
  state.value = next;
  const earned = clearOutcome.rewardedStars;
  if (earned > 0) {
    playCelebrationSound();
    triggerStarMoment({
      tier: 'task',
      stars: earned,
      totalStars: resolveUnifiedStars(unifiedStars.value, next).total,
      message: `今日 3 分钟消灭 ${payload.clearedCount} 道错题打卡成功！`
    });
  }
  maybeCelebrateDayComplete(prev, next, next.totalStars - prev.totalStars);
}

function handleCompleteGardenClozeSession(payload: {
  correct: number;
  total: number;
  masteredIds: string[];
}) {
  const prev = state.value;
  const todayKey = getBeijingDateKey();
  const outcome = recordGardenClozeSession(prev, {
    correct: payload.correct,
    total: payload.total,
    masteredIds: payload.masteredIds,
    dateStr: todayKey
  });
  state.value = outcome.state;
  const earned = outcome.starsEarned;
  if (earned > 0) {
    playCelebrationSound();
    triggerStarMoment({
      tier: 'task',
      stars: earned,
      totalStars: resolveUnifiedStars(unifiedStars.value, outcome.state).total,
      message: `语文园地日积月累答对 ${payload.correct}/${payload.total} 题！`
    });
  }
  maybeCelebrateDayComplete(prev, outcome.state, outcome.state.totalStars - prev.totalStars);
}

function handleCompleteGuidedCompanion(payload: {
  totalCorrect: number;
  totalQuestions: number;
  resolvedMistakeKeys: string[];
  masteredGardenIds: string[];
  durationSec: number;
}) {
  const prev = state.value;
  const todayKey = getBeijingDateKey();
  const guidedOutcome = recordGuidedSessionComplete(prev, todayKey);
  let next = guidedOutcome.state;

  for (const mistakeKey of payload.resolvedMistakeKeys) {
    next = markCurriculumMistakeMastered(next, mistakeKey);
  }

  if (payload.masteredGardenIds.length > 0) {
    const prevGarden = next.chinese.gardenClozeStats;
    const mergedIds = Array.from(
      new Set([
        ...(prevGarden?.masteredIds ?? []),
        ...payload.masteredGardenIds.map((id) => id.trim()).filter(Boolean)
      ])
    ).slice(0, 120);
    const nextLastDate =
      prevGarden?.lastDate && prevGarden.lastDate > todayKey ? prevGarden.lastDate : todayKey;
    next = {
      ...next,
      chinese: {
        ...next.chinese,
        gardenClozeStats: {
          totalCorrect: prevGarden?.totalCorrect ?? 0,
          totalAnswered: prevGarden?.totalAnswered ?? 0,
          sessions: prevGarden?.sessions ?? 0,
          masteredIds: mergedIds,
          lastDate: nextLastDate
        }
      }
    };
  }

  state.value = next;
  const earned = guidedOutcome.starsEarned;
  if (earned > 0) {
    playCelebrationSound();
    triggerStarMoment({
      tier: 'task',
      stars: earned,
      totalStars: resolveUnifiedStars(unifiedStars.value, next).total,
      message: `今日 15 分钟一键托管陪学通关（答对 ${payload.totalCorrect}/${payload.totalQuestions} 题）！`
    });
  }
  maybeCelebrateDayComplete(prev, next, next.totalStars - prev.totalStars);
}

function handleOpenGuidedRoute(routeName: 'weekend-pack' | 'mistake-sprint' | 'report') {
  if (routeName === 'weekend-pack') {
    navigatePortal({ name: 'weekend-pack' }, { tab: 'report' });
    return;
  }
  if (routeName === 'mistake-sprint') {
    navigatePortal({ name: 'mistake-sprint' }, { tab: 'ai' });
    return;
  }
  navigatePortal({ name: 'report' }, { tab: 'report' });
}

function handleOpenCultureDiscovery() {
  navigatePortal({ name: 'culture' }, { tab: 'ai' });
}

function handleOpenChineseTool(tool: ChineseWorkshopTool) {
  navigatePortal({ name: chineseToolToRouteName(tool) }, { tab: 'chinese' });
}

function handleCompleteCultureCard(payload: {
  cardId: string;
  title: string;
  firstPass: boolean;
}) {
  const prev = state.value;
  let next = markCultureCardCompleted(prev, payload.cardId, getBeijingDateKey());
  if (next.weeklyPlan?.enabled) {
    next = markWeeklyPlanTaskDoneIdempotent(next, getBeijingDateKey(), 'culture-card');
  }
  state.value = next;
  const earned = next.totalStars - prev.totalStars;
  if (earned > 0) {
    playCelebrationSound();
    triggerStarMoment({
      tier: 'task',
      stars: earned,
      totalStars: resolveUnifiedStars(unifiedStars.value, next).total,
      message: `解锁文化地理图卡《${payload.title}》！`
    });
  }
}

function handleCompleteSentenceCraftSession(payload: { correct: number; total: number }) {
  const prev = state.value;
  const todayKey = getBeijingDateKey();
  let next = recordChineseSentenceCraftSession(prev, payload.correct, payload.total, todayKey);
  if (next.weeklyPlan?.enabled) {
    next = markWeeklyPlanTaskDoneIdempotent(next, todayKey, 'chinese-sentence-craft');
  }
  state.value = next;
  const earned = next.totalStars - prev.totalStars;
  if (earned > 0) {
    playCelebrationSound();
    triggerStarMoment({
      tier: 'task',
      stars: earned,
      totalStars: resolveUnifiedStars(unifiedStars.value, next).total,
      message: `修辞与句式工坊答对 ${payload.correct}/${payload.total} 题！`
    });
  }
  maybeCelebrateDayComplete(prev, next, earned);
}

function handleRecordReciteReview(payload: {
  itemId: string;
  title: string;
  result: 'fluent' | 'fuzzy';
  nextEntry: PortalReciteReviewEntry;
}) {
  const prev = state.value;
  const todayKey = getBeijingDateKey();
  let next = recordChineseReciteReview(
    prev,
    payload.itemId,
    payload.result,
    payload.nextEntry,
    todayKey
  );
  if (next.weeklyPlan?.enabled) {
    next = markWeeklyPlanTaskDoneIdempotent(next, todayKey, 'chinese-recite-calendar');
  }
  state.value = next;
  const earned = next.totalStars - prev.totalStars;
  if (earned > 0) {
    playCelebrationSound();
    triggerStarMoment({
      tier: 'task',
      stars: earned,
      totalStars: resolveUnifiedStars(unifiedStars.value, next).total,
      message: `《${payload.title}》流利复背打卡成功！`
    });
  }
  maybeCelebrateDayComplete(prev, next, earned);
}

function handleOpenRecentActivity(item: RecentActivityItem) {
  const action = (item.routeOrAction || '').trim();
  if (!action) return;
  if (action === 'culture') {
    handleOpenCultureDiscovery();
    return;
  }
  handleNavigateDiagnosisTarget(action);
}

function handleOpenAlpacaRoom() {
  alpacaRoomMounted.value = true;
  alpacaRoomOpen.value = true;
}

function handleOpenExamSprint() {
  examSprintMounted.value = true;
  examSprintOpen.value = true;
}

function handleOpenWishRewards() {
  wishRewardsMounted.value = true;
  wishRewardsOpen.value = true;
}

function handleUnlockAlpacaItem(payload: { itemId: string; cost: number }) {
  state.value = unlockAlpacaRoomItem(state.value, payload.itemId, payload.cost);
}

function handleEquipAlpacaItem(payload: { slot: keyof AlpacaRoomEquipped; itemId: string }) {
  state.value = equipAlpacaRoomItem(state.value, payload.slot, payload.itemId);
}

function handleUpdateWeeklyPlan(plan: WeeklyPlanConfig) {
  state.value = updateWeeklyPlan(state.value, plan);
}

function handleToggleWeeklyTaskDone(payload: { dateKey: string; taskCode: string }) {
  state.value = toggleWeeklyPlanTaskDone(state.value, payload.dateKey, payload.taskCode);
}

function handleUpdateScreenGuard(config: ScreenGuardConfig) {
  state.value = updateScreenGuardConfig(state.value, config, screenGuardChildKey.value);
  refreshScreenGuardStatus();
}

function handleUpdateExamSprint(sprint: PortalExamSprint) {
  state.value = updateExamSprint(state.value, sprint);
}

function handleToggleExamSprintDay(dayIndex: number) {
  state.value = toggleExamSprintDay(state.value, dayIndex);
}

function handleUpdateWishRewards(rewards: PortalWishRewards) {
  state.value = updateWishRewards(state.value, rewards);
}

function handleRequestWishRedemption(wishId: string) {
  state.value = requestWishRedemption(state.value, wishId);
}

function handleRedeemWishRequest(redemptionId: string) {
  state.value = redeemWishRequest(state.value, redemptionId);
}

function handleCancelWishRedemption(redemptionId: string) {
  state.value = cancelWishRedemption(state.value, redemptionId);
}

function handleCompleteChineseClassical(payload: {
  id: string;
  title: string;
  firstPass: boolean;
}) {
  const prev = state.value;
  let next = markChineseClassicalCompleted(prev, payload.id);
  if (next.weeklyPlan?.enabled) {
    next = markWeeklyPlanTaskDoneIdempotent(next, getBeijingDateKey(), 'chinese-classical');
  }
  state.value = next;
  const earned = next.totalStars - prev.totalStars;
  if (earned > 0) {
    playCelebrationSound();
    triggerStarMoment({
      tier: 'task',
      stars: earned,
      totalStars: resolveUnifiedStars(unifiedStars.value, next).total,
      message: `小古文《${payload.title}》精读断句通关！`
    });
  }
  maybeCelebrateDayComplete(prev, next, earned);
}

function handleCompleteChineseWordClinic(payload: {
  correct: number;
  total: number;
  wrongWords: string[];
}) {
  const prev = state.value;
  let next = recordChineseWordClinicSession(prev, {
    correct: payload.correct,
    total: payload.total,
    date: getBeijingDateKey()
  });
  if (next.weeklyPlan?.enabled) {
    next = markWeeklyPlanTaskDoneIdempotent(next, getBeijingDateKey(), 'chinese-word-clinic');
  }
  state.value = next;
  const earned = next.totalStars - prev.totalStars;
  if (earned > 0) {
    playCelebrationSound();
    triggerStarMoment({
      tier: 'task',
      stars: earned,
      totalStars: resolveUnifiedStars(unifiedStars.value, next).total,
      message: `多音形近字诊所完成 ${payload.correct}/${payload.total} 题！`
    });
  }
  maybeCelebrateDayComplete(prev, next, earned);
}

function handleAddWordClinicWrongWords(words: string[]) {
  if (!Array.isArray(words) || words.length === 0) return;
  state.value = addChineseDictationWrongWords(state.value, 'word-clinic', words);
  showEyeCareToast(`已将 ${words.length} 个易错词加入语文听写易错词池！`);
}

function handleSaveEssayDraft(draft: ChineseEssayDraft) {
  const prev = state.value;
  const next = saveChineseEssayDraft(prev, draft);
  state.value = next;
  const earned = next.totalStars - prev.totalStars;
  if (earned > 0) {
    playCelebrationSound();
    triggerStarMoment({
      tier: 'task',
      stars: earned,
      totalStars: resolveUnifiedStars(unifiedStars.value, next).total,
      message: `同步作文《${draft.title}》完成初稿，收获小星星！`
    });
  }
  maybeCelebrateDayComplete(prev, next, earned);
}

function handleDeleteEssayDraft(draftId: string) {
  state.value = deleteChineseEssayDraft(state.value, draftId);
}

function handleNavigateHeatmapTarget(targetAction: string) {
  const action = (targetAction || '').trim();
  if (!action) return;
  if (action.startsWith('curriculum:')) {
    const levelId = action.slice('curriculum:'.length).trim();
    if (levelId) {
      navigatePortal({ name: 'curriculum', levelId }, { tab: 'math' });
      return;
    }
  }
  if (action === 'tab:chinese') {
    navigatePortal({ name: 'portal' }, { tab: 'chinese' });
    return;
  }
  if (action === 'external:english' || action === 'open:english') {
    void handleOpenSubmodule(state.value.subjectLinks.english || '/english/', '羊驼英语');
    return;
  }
  if (action === 'external:math-paper' || action === 'open:math-paper') {
    void handleOpenSubmodule(
      state.value.subjectLinks.mathMistakes || '/math-paper/',
      '数学整卷错题本'
    );
    return;
  }
  if (action.startsWith('route:')) {
    const routeKey = action.slice('route:'.length).trim();
    switch (routeKey) {
      case 'fraction-decimal':
        navigatePortal({ name: 'fraction-decimal' }, { tab: 'math' });
        return;
      case 'geometry-space':
        navigatePortal({ name: 'geometry-space' }, { tab: 'math' });
        return;
      case 'number-division':
        navigatePortal({ name: 'number-division' }, { tab: 'math' });
        return;
      case 'thinking-models':
        navigatePortal({ name: 'thinking-models' }, { tab: 'math' });
        return;
      case 'spatial-strategy':
        navigatePortal({ name: 'spatial-strategy' }, { tab: 'math' });
        return;
      case 'angle-calc':
        navigatePortal({ name: 'angle-calc' }, { tab: 'math' });
        return;
      case 'mul-chart':
        navigatePortal({ name: 'mul-chart' }, { tab: 'math' });
        return;
      case 'speed-sprint':
        navigatePortal({ name: 'speed-sprint' }, { tab: 'math' });
        return;
      case 'decimal-vertical':
        navigatePortal({ name: 'decimal-vertical' }, { tab: 'math' });
        return;
      case 'smart-calc':
        navigatePortal({ name: 'smart-calc' }, { tab: 'math' });
        return;
      case 'chinese-reading-coach':
        navigatePortal({ name: 'chinese-reading-coach' }, { tab: 'chinese' });
        return;
      case 'chinese-language-drill':
        navigatePortal({ name: 'chinese-language-drill' }, { tab: 'chinese' });
        return;
      case 'chinese-essay':
        navigatePortal({ name: 'chinese-essay' }, { tab: 'chinese' });
        return;
      case 'chinese-classical':
        navigatePortal({ name: 'chinese-classical' }, { tab: 'chinese' });
        return;
      case 'chinese-word-clinic':
        navigatePortal({ name: 'chinese-word-clinic' }, { tab: 'chinese' });
        return;
      case 'chinese-sentence-craft':
        navigatePortal({ name: 'chinese-sentence-craft' }, { tab: 'chinese' });
        return;
      case 'chinese-recite':
        navigatePortal({ name: 'chinese-recite' }, { tab: 'chinese' });
        return;
      case 'chinese-char-annotation':
        navigatePortal({ name: 'chinese-char-annotation' }, { tab: 'chinese' });
        return;
      case 'chinese-portfolio':
        navigatePortal({ name: 'chinese-portfolio' }, { tab: 'chinese' });
        return;
      case 'chinese-garden-cloze':
        navigatePortal({ name: 'chinese-garden-cloze' }, { tab: 'chinese' });
        return;
      case 'chinese-custom-dictation':
        navigatePortal({ name: 'chinese-custom-dictation' }, { tab: 'chinese' });
        return;
      case 'chinese-poetry-quiz':
        navigatePortal({ name: 'chinese-poetry-quiz' }, { tab: 'chinese' });
        return;
      case 'chinese-radio':
        navigatePortal({ name: 'chinese-radio' }, { tab: 'chinese' });
        return;
      case 'chinese-mock-exam':
        navigatePortal({ name: 'chinese-mock-exam' }, { tab: 'chinese' });
        return;
      case 'chinese-classic-books':
        navigatePortal({ name: 'chinese-classic-books' }, { tab: 'chinese' });
        return;
      case 'chinese-pinyin-sheet':
        navigatePortal({ name: 'chinese-pinyin-sheet' }, { tab: 'chinese' });
        return;
      case 'chinese-recite-dictation':
        navigatePortal({ name: 'chinese-recite-dictation' }, { tab: 'chinese' });
        return;
      case 'mistake-sprint':
        navigatePortal({ name: 'mistake-sprint' }, { tab: 'ai' });
        return;
      case 'guided-companion':
        navigatePortal({ name: 'guided-companion' }, { tab: 'ai' });
        return;
      case 'weekend-pack':
        navigatePortal({ name: 'weekend-pack' }, { tab: 'report' });
        return;
      case 'badges':
        navigatePortal({ name: 'badges' }, { tab: 'report' });
        return;
    }
  }
  handleNavigateDiagnosisTarget(action);
}

function handleNavigateDiagnosisTarget(rawTarget: string) {
  const target = (rawTarget || '').trim();
  if (!target) return;
  if (
    target.startsWith('curriculum:') ||
    target.startsWith('route:') ||
    target.startsWith('tab:') ||
    target.startsWith('external:') ||
    target.startsWith('open:')
  ) {
    handleNavigateHeatmapTarget(target);
    return;
  }
  if (target.startsWith('/math-paper')) {
    void handleOpenSubmodule(target, '数学整卷错题本');
    return;
  }
  if (target.startsWith('/english')) {
    void handleOpenSubmodule(target, '羊驼英语');
    return;
  }
  if (target === 'culture') {
    handleOpenCultureDiscovery();
    return;
  }
  if (target.startsWith('chinese:')) {
    const rawTool = target.slice('chinese:'.length);
    const tool = rawTool === 'recite' ? 'recite-calendar' : rawTool;
    if (
      tool === 'coach' ||
      tool === 'drill' ||
      tool === 'essay' ||
      tool === 'classical' ||
      tool === 'word-clinic' ||
      tool === 'sentence-craft' ||
      tool === 'recite-calendar' ||
      tool === 'char-annotation' ||
      tool === 'portfolio' ||
      tool === 'garden-cloze' ||
      tool === 'custom-dictation' ||
      tool === 'poetry-quiz' ||
      tool === 'radio' ||
      tool === 'mock-exam' ||
      tool === 'classic-books' ||
      tool === 'pinyin-sheet' ||
      tool === 'recite-dictation'
    ) {
      handleOpenChineseTool(tool);
      return;
    }
    navigatePortal({ name: 'portal' }, { tab: 'chinese' });
    return;
  }
  if (target.startsWith('/?tab=')) {
    const tab = target.slice('/?tab='.length);
    if (tab === 'chinese' || tab === 'math' || tab === 'english' || tab === 'report' || tab === 'ai') {
      navigatePortal({ name: 'portal' }, { tab });
      return;
    }
  }
  if (target.startsWith('#/')) {
    const parsed = parsePortalLocationFromHash(target, desktopTab.value);
    if (parsed) {
      navigatePortal(parsed.route, { tab: parsed.tab });
      return;
    }
  }
  navigatePortal({ name: 'portal' }, { tab: 'ai' });
}

function handleCompleteMathMockExam(payload: {
  record: MathMockExamEntry;
  wrongLevelIds: string[];
}) {
  const prev = state.value;
  const next = recordMathMockExam(prev, payload.record, payload.wrongLevelIds);
  state.value = next;
  const earned = next.totalStars - prev.totalStars;
  if (earned > 0) {
    playCelebrationSound();
    const score = payload.record.score;
    const total = payload.record.total;
    triggerStarMoment({
      tier: 'task',
      stars: earned,
      totalStars: resolveUnifiedStars(unifiedStars.value, next).total,
      message:
        score >= Math.round(total * 0.9)
          ? `模拟小测 ${score}/${total} 分，稳拿高分！`
          : `完成模拟小测（${score}/${total} 分），薄弱题已回流错题本！`
    });
  }
  maybeCelebrateDayComplete(prev, next, earned);
}

function handleMarkScienceCardMastered(cardId: string) {
  const prev = state.value;
  const next = markScienceCardMastered(prev, cardId);
  state.value = next;
  const earned = next.totalStars - prev.totalStars;
  if (earned > 0) {
    playCelebrationSound();
    triggerStarMoment({
      tier: 'task',
      stars: earned,
      totalStars: resolveUnifiedStars(unifiedStars.value, next).total,
      message: '解锁 1 张小学科学探索徽章！'
    });
  }
}

function handleCompleteReadingCoach(passageId: string) {
  const prev = state.value;
  const next = markChineseReadingCoachCompleted(prev, passageId);
  state.value = next;
  const earned = next.totalStars - prev.totalStars;
  if (earned > 0) {
    playCelebrationSound();
    triggerStarMoment({
      tier: 'task',
      stars: earned,
      totalStars: resolveUnifiedStars(unifiedStars.value, next).total,
      message: '掌握 1 篇阅读理解答题支架！'
    });
  }
  maybeCelebrateDayComplete(prev, next, earned);
}

function handleRecordLanguageDrillSession(payload: {
  total: number;
  correct: number;
  bestStreak: number;
  date: string;
}) {
  const prev = state.value;
  const next = recordChineseLanguageDrillSession(prev, payload);
  state.value = next;
  const earned = next.totalStars - prev.totalStars;
  if (earned > 0) {
    playCelebrationSound();
    const pct = payload.total > 0 ? Math.round((payload.correct / payload.total) * 100) : 0;
    triggerStarMoment({
      tier: 'task',
      stars: earned,
      totalStars: resolveUnifiedStars(unifiedStars.value, next).total,
      message: pct >= 80 ? `语文基础快练 ${pct}% 高分通关！` : '完成一轮语文基础 3 分钟快练！'
    });
  }
  maybeCelebrateDayComplete(prev, next, earned);
}

function handleRecordFocusSnapshot(snap: FocusDailySnapshot & { childId?: string }) {
  if (snap.sessions <= 0 && snap.minutes <= 0) return;
  const currentChild = activeChildId.value.trim();
  if (bootState.value === 'authenticated') {
    if (!currentChild || cloudSyncedChildId.value !== currentChild) return;
    if (snap.childId && snap.childId !== currentChild) return;
  } else if (bootState.value === 'offline-cached') {
    if (currentChild && snap.childId && snap.childId !== currentChild) return;
  } else {
    return;
  }
  const next = recordFocusDailySnapshot(state.value, snap);
  if (next !== state.value) {
    state.value = next;
  }
}

function handleNextCurriculum() {
  const next = activeCurriculumLevels.value[currentCurriculumIndex.value + 1];
  if (next) {
    navigatePortal({ name: 'curriculum', levelId: next.id }, { replace: true });
  } else {
    navigatePortal({ name: 'math-hub', track: 'sync' });
  }
}

function handleNextBalance() {
  const next = activeBalanceLevels.value[currentBalanceIndex.value + 1];
  if (next) {
    navigatePortal({ name: 'balance', levelId: next.id }, { replace: true });
  } else {
    navigatePortal({ name: 'math-hub' });
  }
}

function handleNextPotion() {
  const next = activePotionLevels.value[currentPotionIndex.value + 1];
  if (next) {
    navigatePortal({ name: 'potion', levelId: next.id }, { replace: true });
  } else {
    navigatePortal({ name: 'math-hub' });
  }
}

function handleNextGeometry() {
  const next = activeGeometryLevels.value[currentGeometryIndex.value + 1];
  if (next) {
    navigatePortal({ name: 'geometry', levelId: next.id }, { replace: true });
  } else {
    navigatePortal({ name: 'math-hub' });
  }
}

function handleNextLogic() {
  const next = activeLogicLevels.value[currentLogicIndex.value + 1];
  if (next) {
    navigatePortal({ name: 'logic', levelId: next.id }, { replace: true });
  } else {
    navigatePortal({ name: 'math-hub' });
  }
}

function handleCompleteTeacherRound() {
  const prev = state.value;
  const next = recordTeacherRound(prev);
  state.value = next;
  const earned = next.totalStars - prev.totalStars;
  if (earned > 0) {
    triggerStarMoment({
      tier: 'task',
      stars: earned,
      totalStars: resolveUnifiedStars(unifiedStars.value, next).total
    });
  }
}

function handleSaveChineseNote(payload: { storyId: string; note: string }) {
  const prev = state.value;
  const next = recordChineseStoryNote(prev, payload.storyId, payload.note);
  state.value = next;
  maybeCelebrateDayComplete(prev, next, next.totalStars - prev.totalStars);
}

function handleRecordChineseReciteBlank(payload: {
  storyId: string;
  blankIndex: number;
  totalBlanks: number;
  mastered: boolean;
}) {
  const prev = state.value;
  const next = recordChineseReciteBlank(
    prev,
    payload.storyId,
    payload.blankIndex,
    payload.totalBlanks,
    payload.mastered
  );
  state.value = next;
  maybeCelebrateDayComplete(prev, next, next.totalStars - prev.totalStars);
}

function handleToggleChineseFavorite(title: string) {
  state.value = toggleFavoriteSentence(state.value, title);
}

function handleSaveSentenceImitation(payload: { title: string; text: string }) {
  state.value = saveSentenceImitation(state.value, payload.title, payload.text);
}

function handleRemoveSentenceImitation(title: string) {
  state.value = removeSentenceImitation(state.value, title);
}

function handleToggleChineseDictationWrongWord(payload: {
  storyId: string;
  word: string;
  isWrong: boolean;
}) {
  state.value = toggleChineseDictationWrongWord(
    state.value,
    payload.storyId,
    payload.word,
    payload.isWrong
  );
}

function handleSaveCustomDictationList(payload: {
  id?: string;
  title: string;
  words: string[];
}) {
  state.value = saveCustomDictationList(state.value, payload);
}

function handleDeleteCustomDictationList(id: string) {
  state.value = deleteCustomDictationList(state.value, id);
}

function handleCompletePoetryQuizPage(payload: {
  correct: number;
  total: number;
  starsEarned: number;
  masteredIds?: string[];
}) {
  const prev = state.value;
  const todayKey = getBeijingDateKey();
  const safeStars = Math.max(0, Math.min(3, Math.trunc(payload.starsEarned || 0)));
  let updated = prev;
  for (const id of payload.masteredIds ?? []) {
    updated = markPoetryMastered(updated, id, todayKey, 0);
  }
  const hasReadDate = updated.chinese.readingDates.includes(todayKey);
  const hasDailyDate = updated.dailyPlayDates.includes(todayKey);

  const next: StarIslandState = {
    ...updated,
    totalStars: updated.totalStars + safeStars,
    dailyPlayDates: hasDailyDate ? updated.dailyPlayDates : [...updated.dailyPlayDates, todayKey],
    chinese: {
      ...updated.chinese,
      readingDates: hasReadDate
        ? updated.chinese.readingDates
        : [...updated.chinese.readingDates, todayKey]
    }
  };
  state.value = next;
  if (safeStars > 0) {
    playCelebrationSound();
    triggerStarMoment({
      tier: 'task',
      stars: safeStars,
      totalStars: resolveUnifiedStars(unifiedStars.value, next).total,
      message:
        payload.correct === payload.total && payload.total > 0
          ? `古诗与小古文闯关 ${payload.correct}/${payload.total} 满分通关！`
          : `古诗与小古文闯关答对 ${payload.correct}/${payload.total} 题！`
    });
  }
  maybeCelebrateDayComplete(prev, next, safeStars);
}

function handleRecordCurriculumMistake(levelId: string) {
  state.value = recordCurriculumMistake(state.value, levelId);
}

function handleUpdateProfile(patch: { childName: string; currentGrade: GradeLevel }) {
  state.value = updateChildProfile(state.value, patch);
  activeGrade.value = patch.currentGrade;
}

function handleUpdateLinks(links: SubjectLinks) {
  state.value = updateSubjectLinks(state.value, links);
}

function handleSafeImportBackup(detail: {
  payload: Partial<StarIslandState>;
  summary: string;
}) {
  const outcome = importMergedBackupState(state.value, detail.payload);
  state.value = outcome.state;
  activeGrade.value = outcome.state.currentGrade;
  syncScreenGuardToSharedStorage(outcome.state.screenGuard, activeChildId.value);
  const note =
    detail.summary?.trim() ||
    `新增 ${outcome.addedLevels} 关、${outcome.addedStars} 颗星星，已有进度完整保留`;
  showEyeCareToast(`备份已安全无损合并：${note}`);
}

async function handleResyncFromCloud() {
  if (bootState.value !== 'authenticated' || !activeChildId.value) return;
  clearTimeout(syncDebounceTimer);
  syncDebounceTimer = undefined;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // 忽略存储异常
  }
  syncedMutationVersion = mutationVersion;
  setDirtySync(false);
  dirtySyncFlag.value = false;
  const child = childrenList.value.find((c) => c.id === activeChildId.value);
  if (child) {
    await hydrateChildPortalState(child, false);
  }
}
</script>

<template>
  <!-- 状态 1：启动探测中 -->
  <div v-if="bootState === 'loading'" class="boot-skeleton-screen" role="status" aria-live="polite">
    <div class="boot-skeleton-card">
      <div class="float-gentle">
        <TabletIcons name="ai-buddy" :size="76" />
      </div>
      <div class="star-skeleton boot-skeleton-bar" aria-hidden="true"></div>
      <div class="star-skeleton boot-skeleton-sub" aria-hidden="true"></div>
      <p>正在打开羊驼学习机…</p>
    </div>
  </div>

  <!-- 状态 2：未登录 或 已登录访问 /#/invite?token=... -->
  <AuthGate
    v-else-if="bootState === 'guest' || (bootState === 'authenticated' && inviteToken)"
    :invite-token="inviteToken"
    :authenticated="bootState === 'authenticated'"
    :user-email="authUser?.email"
    :user-nickname="authUser?.nickname"
    :eye-care-mode="state.eyeCareMode"
    :offline-no-cache="offlineNoCache"
    :next-path="pendingNextPath"
    @authenticated="handleAuthenticated"
    @retry="runBootCheck"
    @toggle-eye-care="handleToggleEyeCare"
    @cancel-invite="handleCancelInvite"
  />

  <!-- 状态 3：已登录 或 离线伴学模式 -->
  <div
    v-else
    class="app-shell"
    :class="{ 'is-study': route.name !== 'portal' }"
    :inert="showScreenGuardOverlay"
  >
    <TabletTopBar
      v-if="isGameStage"
      :state="state"
      :active-grade="activeGrade"
      :stage-title="stageTitle"
      :total-stars="resolvedStars.total"
      :child-id="activeChildId"
      :hide-back-math="route.name === 'science'"
      @back-math="navigatePortal({ name: 'math-hub', track: route.name === 'curriculum' || route.name === 'mental-math' || route.name === 'tape-diagram' || route.name === 'decimal-vertical' || route.name === 'area-cutout' || route.name === 'equation-balance' || route.name === 'smart-calc' || route.name === 'fraction-decimal' || route.name === 'geometry-space' || route.name === 'number-division' || route.name === 'thinking-models' || route.name === 'spatial-strategy' || route.name === 'angle-calc' || route.name === 'mul-chart' || route.name === 'math-mock-exam' ? 'sync' : 'workshops' })"
      @back-home="navigatePortal({ name: 'portal' })"
      @toggle-eye-care="handleToggleEyeCare"
      @toggle-sound="handleToggleSound"
      @open-parent-corner="parentDialogOpen = true"
      @record-focus-snapshot="handleRecordFocusSnapshot"
    />

    <PortalHome
      v-if="route.name === 'portal'"
      :rail-tab="desktopTab"
      :state="state"
      :active-child-id="activeChildId"
      :active-grade="activeGrade"
      :english-summary="englishSummary"
      :math-summary="mathSummary"
      :unified-stars="resolvedStars"
      :boot-mode="bootState"
      :offline-message="offlineNotice"
      :sync-error="syncErrorNotice"
      :recent-activities="recentActivities"
      :auto-open-chinese-story-id="pendingChineseStoryId"
      @update:rail-tab="handleDesktopTabChange"
      @select-grade="handleSelectGrade"
      @enter-math-full="(track) => navigatePortal({ name: 'math-hub', track: track ?? 'sync' })"
      @open-curriculum-level="(id) => navigatePortal({ name: 'curriculum', levelId: id })"
      @open-math-level="openMathLevelDirect"
      @open-balance-quick="openQuickBalance"
      @open-potion-quick="openQuickPotion"
      @open-geometry-quick="openQuickGeometry"
      @open-logic-quick="openQuickLogic"
      @open-mental-math="navigatePortal({ name: 'mental-math' }, { tab: 'math' })"
      @open-tape-diagram="navigatePortal({ name: 'tape-diagram' }, { tab: 'math' })"
      @open-decimal-vertical="navigatePortal({ name: 'decimal-vertical' }, { tab: 'math' })"
      @open-area-cutout="navigatePortal({ name: 'area-cutout' }, { tab: 'math' })"
      @open-equation-balance="navigatePortal({ name: 'equation-balance' }, { tab: 'math' })"
      @open-smart-calc="navigatePortal({ name: 'smart-calc' }, { tab: 'math' })"
      @open-fraction-decimal="navigatePortal({ name: 'fraction-decimal' }, { tab: 'math' })"
      @open-geometry-space="navigatePortal({ name: 'geometry-space' }, { tab: 'math' })"
      @open-number-division="navigatePortal({ name: 'number-division' }, { tab: 'math' })"
      @open-thinking-models="navigatePortal({ name: 'thinking-models' }, { tab: 'math' })"
      @open-spatial-strategy="navigatePortal({ name: 'spatial-strategy' }, { tab: 'math' })"
      @open-angle-calc="navigatePortal({ name: 'angle-calc' }, { tab: 'math' })"
      @open-mul-chart="navigatePortal({ name: 'mul-chart' }, { tab: 'math' })"
      @open-speed-sprint="navigatePortal({ name: 'speed-sprint' }, { tab: 'math' })"
      @open-badges="navigatePortal({ name: 'badges' }, { tab: 'report' })"
      @open-mistake-sprint="navigatePortal({ name: 'mistake-sprint' }, { tab: 'ai' })"
      @open-guided-companion="navigatePortal({ name: 'guided-companion' }, { tab: 'ai' })"
      @open-weekend-pack="navigatePortal({ name: 'weekend-pack' }, { tab: 'report' })"
      @open-math-mock-exam="navigatePortal({ name: 'math-mock-exam' }, { tab: 'math' })"
      @open-science="navigatePortal({ name: 'science' }, { tab: 'ai' })"
      @open-culture-discovery="handleOpenCultureDiscovery"
      @open-chinese-tool="handleOpenChineseTool"
      @open-recent-activity="handleOpenRecentActivity"
      @open-alpaca-room="handleOpenAlpacaRoom"
      @open-exam-sprint="handleOpenExamSprint"
      @open-wish-rewards="handleOpenWishRewards"
      @open-teacher-mode="navigatePortal({ name: 'teacher' })"
      @open-parent-corner="parentDialogOpen = true"
      @toggle-eye-care="handleToggleEyeCare"
      @toggle-sound="handleToggleSound"
      @toggle-child-focus-mode="handleToggleChildFocusMode"
      @toggle-weekly-task-done="handleToggleWeeklyTaskDone"
      @save-chinese-note="handleSaveChineseNote"
      @toggle-chinese-favorite="handleToggleChineseFavorite"
      @save-sentence-imitation="handleSaveSentenceImitation"
      @remove-sentence-imitation="handleRemoveSentenceImitation"
      @record-chinese-recite-blank="handleRecordChineseReciteBlank"
      @toggle-dictation-wrong-word="handleToggleChineseDictationWrongWord"
      @record-focus-snapshot="handleRecordFocusSnapshot"
      @retry-online="runBootCheck"
      @retry-sync="handleRetrySync"
      @open-submodule="handleOpenSubmodule"
      @navigate-target="handleNavigateDiagnosisTarget"
      @navigate-heatmap-target="handleNavigateHeatmapTarget"
      @consumed-auto-open-chinese-story="pendingChineseStoryId = null"
    />

    <MathWorkshopHub
      v-else-if="route.name === 'math-hub'"
      :state="state"
      :active-grade="activeGrade"
      :child-scope="activeChildId || state.childName"
      :total-stars="resolvedStars.total"
      :track="route.track ?? 'sync'"
      @back-home="navigatePortal({ name: 'portal' })"
      @select-grade="handleSelectGrade"
      @change-track="(track) => navigatePortal({ name: 'math-hub', track }, { replace: true })"
      @open-mental-math="navigatePortal({ name: 'mental-math' })"
      @open-tape-diagram="navigatePortal({ name: 'tape-diagram' }, { tab: 'math' })"
      @open-decimal-vertical="navigatePortal({ name: 'decimal-vertical' }, { tab: 'math' })"
      @open-area-cutout="navigatePortal({ name: 'area-cutout' }, { tab: 'math' })"
      @open-equation-balance="navigatePortal({ name: 'equation-balance' }, { tab: 'math' })"
      @open-smart-calc="navigatePortal({ name: 'smart-calc' }, { tab: 'math' })"
      @open-fraction-decimal="navigatePortal({ name: 'fraction-decimal' }, { tab: 'math' })"
      @open-geometry-space="navigatePortal({ name: 'geometry-space' }, { tab: 'math' })"
      @open-number-division="navigatePortal({ name: 'number-division' }, { tab: 'math' })"
      @open-thinking-models="navigatePortal({ name: 'thinking-models' }, { tab: 'math' })"
      @open-spatial-strategy="navigatePortal({ name: 'spatial-strategy' }, { tab: 'math' })"
      @open-angle-calc="navigatePortal({ name: 'angle-calc' }, { tab: 'math' })"
      @open-mul-chart="navigatePortal({ name: 'mul-chart' }, { tab: 'math' })"
      @open-speed-sprint="navigatePortal({ name: 'speed-sprint' }, { tab: 'math' })"
      @open-math-mock-exam="navigatePortal({ name: 'math-mock-exam' }, { tab: 'math' })"
      @open-curriculum-level="(id) => navigatePortal({ name: 'curriculum', levelId: id })"
      @open-balance-level="(id) => navigatePortal({ name: 'balance', levelId: id })"
      @open-potion-level="(id) => navigatePortal({ name: 'potion', levelId: id })"
      @open-geometry-level="(id) => navigatePortal({ name: 'geometry', levelId: id })"
      @open-logic-level="(id) => navigatePortal({ name: 'logic', levelId: id })"
      @open-teacher-mode="navigatePortal({ name: 'teacher' })"
      @open-report="navigatePortal({ name: 'report' })"
      @open-parent-corner="parentDialogOpen = true"
      @toggle-eye-care="handleToggleEyeCare"
      @toggle-sound="handleToggleSound"
      @record-focus-snapshot="handleRecordFocusSnapshot"
    />

    <GrowthReportView
      v-else-if="route.name === 'report'"
      :state="state"
      :active-child-id="activeChildId"
      :english-summary="englishSummary"
      :math-summary="mathSummary"
      :total-stars="resolvedStars.total"
      :offline-mode="bootState === 'offline-cached'"
      @back-home="navigatePortal({ name: 'portal' })"
      @open-grade-math="(g) => { handleSelectGrade(g); navigatePortal({ name: 'math-hub' }); }"
      @open-grade-chinese="openGradeChineseFromReport"
      @open-parent-corner="parentDialogOpen = true"
      @toggle-eye-care="handleToggleEyeCare"
      @toggle-sound="handleToggleSound"
      @open-submodule="handleOpenSubmodule"
      @navigate-target="handleNavigateDiagnosisTarget"
      @navigate-heatmap-target="handleNavigateHeatmapTarget"
    />

    <MentalMathCamp
      v-else-if="route.name === 'mental-math'"
      :key="activeChildId || state.childName"
      :grade="activeGrade"
      :child-scope="activeChildId || state.childName"
      :child-name="state.childName"
      :cloud-stats="state.mentalMath"
      @back="navigatePortal({ name: 'math-hub', track: 'sync' })"
      @complete-round="handleCompleteMentalMathRound"
    />

    <TapeDiagramWorkshop
      v-else-if="route.name === 'tape-diagram'"
      :key="activeChildId || 'guest'"
      :initial-grade="activeGrade"
      :completed-ids="tapeCompletedIds"
      :child-name="state.childName"
      @back="navigatePortal({ name: 'math-hub', track: 'sync' })"
      @complete-level="handleCompleteTapeLevel"
    />

    <DecimalVerticalCoach
      v-else-if="route.name === 'decimal-vertical'"
      :key="activeChildId || 'guest'"
      :initial-grade="activeGrade"
      :completed-ids="decimalCompletedIds"
      :child-name="state.childName"
      @back="navigatePortal({ name: 'math-hub', track: 'sync' })"
      @complete-level="handleCompleteDecimalLevel"
    />

    <AreaCutoutLab
      v-else-if="route.name === 'area-cutout'"
      :key="activeChildId || 'guest'"
      :initial-grade="activeGrade"
      :completed-ids="areaCompletedIds"
      :child-name="state.childName"
      @back="navigatePortal({ name: 'math-hub', track: 'sync' })"
      @complete-level="handleCompleteAreaLevel"
    />

    <EquationBalanceLab
      v-else-if="route.name === 'equation-balance'"
      :key="activeChildId || 'guest'"
      :completed-ids="equationCompletedIds"
      :sound-enabled="state.soundEnabled"
      :active-child-name="state.childName"
      @complete="handleCompleteEquationLevel"
      @exit="navigatePortal({ name: 'math-hub', track: 'sync' })"
    />

    <SmartCalcCoach
      v-else-if="route.name === 'smart-calc'"
      :key="activeChildId || 'guest'"
      :completed-ids="smartCalcCompletedIds"
      :sound-enabled="state.soundEnabled"
      :active-child-name="state.childName"
      @complete="handleCompleteSmartCalcLevel"
      @exit="navigatePortal({ name: 'math-hub', track: 'sync' })"
    />

    <FractionDecimalLab
      v-else-if="route.name === 'fraction-decimal'"
      :key="activeChildId || 'guest'"
      :completed-ids="fractionDecimalCompletedIds"
      :sound-enabled="state.soundEnabled"
      :active-child-name="state.childName"
      @complete="handleCompleteFractionDecimalLevel"
      @exit="navigatePortal({ name: 'math-hub', track: 'sync' })"
    />

    <GeometrySpaceLab
      v-else-if="route.name === 'geometry-space'"
      :key="activeChildId || 'guest'"
      :completed-ids="geometrySpaceCompletedIds"
      :sound-enabled="state.soundEnabled"
      :active-child-name="state.childName"
      @complete="handleCompleteGeometrySpaceLevel"
      @exit="navigatePortal({ name: 'math-hub', track: 'sync' })"
    />

    <NumberDivisionLab
      v-else-if="route.name === 'number-division'"
      :key="activeChildId || 'guest'"
      :completed-ids="numberDivisionCompletedIds"
      :sound-enabled="state.soundEnabled"
      :active-child-name="state.childName"
      @complete="handleCompleteNumberDivisionLevel"
      @mistake="handleMathLabMistake"
      @exit="navigatePortal({ name: 'math-hub', track: 'sync' })"
    />

    <ThinkingModelLab
      v-else-if="route.name === 'thinking-models'"
      :key="activeChildId || 'guest'"
      :completed-ids="thinkingModelsCompletedIds"
      :sound-enabled="state.soundEnabled"
      :active-child-name="state.childName"
      @complete="handleCompleteThinkingModelLevel"
      @mistake="handleMathLabMistake"
      @exit="navigatePortal({ name: 'math-hub', track: 'sync' })"
    />

    <SpatialStrategyLab
      v-else-if="route.name === 'spatial-strategy'"
      :key="activeChildId || 'guest'"
      :completed-ids="spatialStrategyCompletedIds"
      :sound-enabled="state.soundEnabled"
      :active-child-name="state.childName"
      @complete="handleCompleteSpatialStrategyLevel"
      @mistake="handleMathLabMistake"
      @exit="navigatePortal({ name: 'math-hub', track: 'sync' })"
    />

    <AngleCalcLab
      v-else-if="route.name === 'angle-calc'"
      :key="activeChildId || 'guest'"
      :completed-ids="angleCalcCompletedIds"
      :sound-enabled="state.soundEnabled"
      :active-child-name="state.childName"
      @complete="handleCompleteAngleCalcLevel"
      @mistake="handleMathLabMistake"
      @exit="navigatePortal({ name: 'math-hub', track: 'sync' })"
    />

    <MulChartLab
      v-else-if="route.name === 'mul-chart'"
      :key="activeChildId || 'guest'"
      :completed-ids="mulChartCompletedIds"
      :sound-enabled="state.soundEnabled"
      :child-name="state.childName"
      :active-child-name="state.childName"
      @complete="handleCompleteMulChartLevel"
      @mistake="handleMathLabMistake"
      @back="navigatePortal({ name: 'math-hub', track: 'sync' })"
    />

    <MathSpeedSprintPage
      v-else-if="route.name === 'speed-sprint'"
      :key="activeChildId || 'guest'"
      :stats="state.speedSprintStats"
      :sound-enabled="state.soundEnabled"
      :child-name="state.childName"
      @complete="handleCompleteSpeedSprint"
      @back="navigatePortal({ name: 'math-hub', track: 'sync' })"
    />

    <MathMockExam
      v-else-if="route.name === 'math-mock-exam'"
      :key="activeChildId || 'guest'"
      :initial-grade="activeGrade"
      :recent-records="state.mathMockExams ?? []"
      :child-name="state.childName"
      @back="navigatePortal({ name: 'math-hub', track: 'sync' })"
      @complete-exam="handleCompleteMathMockExam"
    />

    <ScienceDiscovery
      v-else-if="route.name === 'science'"
      :key="activeChildId || 'guest'"
      :mastered-ids="state.scienceCardIds ?? []"
      :child-name="state.childName"
      @back="navigatePortal({ name: 'portal' }, { tab: 'ai' })"
      @mark-mastered="handleMarkScienceCardMastered"
    />

    <CultureDiscoveryModal
      v-else-if="route.name === 'culture'"
      :key="activeChildId || 'guest'"
      :completed-ids="state.cultureCardIds ?? []"
      :active-child-name="state.childName"
      @close="navigatePortal({ name: 'portal' }, { tab: 'ai' })"
      @complete-card="handleCompleteCultureCard"
    />

    <ChineseReadingCoachModal
      v-else-if="route.name === 'chinese-reading-coach'"
      :key="activeChildId || 'guest'"
      :completed-ids="state.chinese.readingCoachIds ?? []"
      :default-grade="activeGrade"
      @close="navigatePortal({ name: 'portal' }, { tab: 'chinese' })"
      @complete="handleCompleteReadingCoach"
    />

    <ChineseLanguageDrillModal
      v-else-if="route.name === 'chinese-language-drill'"
      :key="activeChildId || 'guest'"
      :stats="state.chinese.languageDrillStats"
      @close="navigatePortal({ name: 'portal' }, { tab: 'chinese' })"
      @record-session="handleRecordLanguageDrillSession"
    />

    <ChineseEssayWorkshopModal
      v-else-if="route.name === 'chinese-essay'"
      :key="activeChildId || 'guest'"
      :drafts="state.chinese.essayDrafts ?? []"
      :favorite-sentences="state.chinese.favoriteSentences"
      :imitations="state.chinese.sentenceImitations ?? {}"
      :child-name="state.childName"
      @close="navigatePortal({ name: 'portal' }, { tab: 'chinese' })"
      @save-draft="handleSaveEssayDraft"
      @delete-draft="handleDeleteEssayDraft"
    />

    <ChineseClassicalModal
      v-else-if="route.name === 'chinese-classical'"
      :key="activeChildId || 'guest'"
      :completed-ids="state.chinese.classicalIds ?? []"
      :active-child-name="state.childName"
      @close="navigatePortal({ name: 'portal' }, { tab: 'chinese' })"
      @complete-classical="handleCompleteChineseClassical"
    />

    <ChineseWordClinicModal
      v-else-if="route.name === 'chinese-word-clinic'"
      :key="activeChildId || 'guest'"
      :stats="state.chinese.wordClinicStats"
      :active-child-name="state.childName"
      @close="navigatePortal({ name: 'portal' }, { tab: 'chinese' })"
      @complete-session="handleCompleteChineseWordClinic"
      @add-wrong-words="handleAddWordClinicWrongWords"
    />

    <ChineseSentenceCraftModal
      v-else-if="route.name === 'chinese-sentence-craft'"
      :key="activeChildId || 'guest'"
      :stats="state.chinese.sentenceCraftStats"
      :active-child-name="state.childName"
      @close="navigatePortal({ name: 'portal' }, { tab: 'chinese' })"
      @complete-session="handleCompleteSentenceCraftSession"
    />

    <ChineseReciteCalendarModal
      v-else-if="route.name === 'chinese-recite'"
      :key="activeChildId || 'guest'"
      :review-map="state.chinese.reciteReviewMap ?? {}"
      :active-child-id="activeChildId"
      :active-child-name="state.childName"
      @close="navigatePortal({ name: 'portal' }, { tab: 'chinese' })"
      @record-recite="handleRecordReciteReview"
    />

    <ChineseCharAnnotationPage
      v-else-if="route.name === 'chinese-char-annotation'"
      :key="activeChildId || 'guest'"
      :child-name="state.childName"
      :sound-enabled="state.soundEnabled"
      :stats="state.chinese.charAnnotationStats"
      @complete-session="handleCompleteCharAnnotationSession"
      @exit="navigatePortal({ name: 'portal' }, { tab: 'chinese' })"
    />

    <ChinesePortfolioPage
      v-else-if="route.name === 'chinese-portfolio'"
      :key="activeChildId || 'guest'"
      :child-id="activeChildId || 'local'"
      :child-name="state.childName"
      :chinese-state="state.chinese"
      :initial-tab="route.initialTab"
      @open-story="handlePortfolioOpenStory"
      @go-sentence-box="navigatePortal({ name: 'portal' }, { tab: 'chinese' })"
      @mark-wrong-word-mastered="handlePortfolioMarkWrongWordMastered"
      @exit="navigatePortal({ name: 'portal' }, { tab: 'chinese' })"
    />

    <ChineseGardenClozePage
      v-else-if="route.name === 'chinese-garden-cloze'"
      :key="activeChildId || 'guest'"
      :child-name="state.childName"
      :sound-enabled="state.soundEnabled"
      :stats="state.chinese.gardenClozeStats"
      @complete-session="handleCompleteGardenClozeSession"
      @exit="navigatePortal({ name: 'portal' }, { tab: 'chinese' })"
    />

    <ChineseCustomDictationPage
      v-else-if="route.name === 'chinese-custom-dictation'"
      :key="activeChildId || 'guest'"
      :child-name="state.childName"
      :sound-enabled="state.soundEnabled"
      :lists="state.chinese.customDictationLists ?? []"
      @add-list="handleSaveCustomDictationList"
      @remove-list="handleDeleteCustomDictationList"
      @exit="navigatePortal({ name: 'portal' }, { tab: 'chinese' })"
    />

    <ChinesePoetryQuizPage
      v-else-if="route.name === 'chinese-poetry-quiz'"
      :key="activeChildId || 'guest'"
      :grade="activeGrade"
      :child-name="state.childName"
      :sound-enabled="state.soundEnabled"
      :mastered-ids="state.chinese.poetryMasteredIds"
      @complete-quiz="handleCompletePoetryQuizPage"
      @exit="navigatePortal({ name: 'portal' }, { tab: 'chinese' })"
    />

    <ChineseAudioRadioPage
      v-else-if="route.name === 'chinese-radio'"
      :key="activeChildId || 'guest'"
      :child-name="state.childName"
      :sound-enabled="state.soundEnabled"
      @exit="navigatePortal({ name: 'portal' }, { tab: 'chinese' })"
    />

    <ChineseMockExamPage
      v-else-if="route.name === 'chinese-mock-exam'"
      :key="activeChildId || 'guest'"
      :child-name="state.childName"
      :sound-enabled="state.soundEnabled"
      :history="state.chinese.mockExams ?? []"
      @complete-mock="handleCompleteChineseMockExam"
      @exit="navigatePortal({ name: 'portal' }, { tab: 'chinese' })"
    />

    <ChineseClassicBooksPage
      v-else-if="route.name === 'chinese-classic-books'"
      :key="activeChildId || 'guest'"
      :stats="state.chinese.classicBookStats"
      :sound-enabled="state.soundEnabled"
      :child-name="state.childName"
      @complete="handleCompleteClassicBook"
      @back="navigatePortal({ name: 'portal' }, { tab: 'chinese' })"
    />

    <ChinesePinyinSheetPage
      v-else-if="route.name === 'chinese-pinyin-sheet'"
      :key="activeChildId || 'guest'"
      :sound-enabled="state.soundEnabled"
      :child-name="state.childName"
      @back="navigatePortal({ name: 'portal' }, { tab: 'chinese' })"
    />

    <ChineseReciteDictationPage
      v-else-if="route.name === 'chinese-recite-dictation'"
      :key="activeChildId || 'guest'"
      :stats="state.chinese.reciteDictationStats"
      :sound-enabled="state.soundEnabled"
      :child-name="state.childName"
      @complete="handleCompleteReciteDictation"
      @back="navigatePortal({ name: 'portal' }, { tab: 'chinese' })"
    />

    <MistakeSprintPage
      v-else-if="route.name === 'mistake-sprint'"
      :key="activeChildId || 'guest'"
      :state="state"
      :cross-overview="crossSubjectOverview"
      :child-name="state.childName"
      :sound-enabled="state.soundEnabled"
      @sprint-complete="handleMistakeSprintComplete"
      @open-target="handleNavigateHeatmapTarget"
      @exit="navigatePortal({ name: 'portal' }, { tab: 'ai' })"
    />

    <GuidedCompanionPage
      v-else-if="route.name === 'guided-companion'"
      :key="activeChildId || 'guest'"
      :state="state"
      :cross-subject="crossSubjectOverview"
      :child-name="state.childName"
      :sound-enabled="state.soundEnabled"
      @complete-guided="handleCompleteGuidedCompanion"
      @open-route="handleOpenGuidedRoute"
      @exit="navigatePortal({ name: 'portal' }, { tab: 'ai' })"
    />

    <WeekendPackPage
      v-else-if="route.name === 'weekend-pack'"
      :key="activeChildId || 'guest'"
      :state="state"
      :cross-subject="crossSubjectOverview"
      :child-name="state.childName"
      @exit="navigatePortal({ name: 'portal' }, { tab: 'report' })"
    />

    <AlpacaBadgeHallPage
      v-else-if="route.name === 'badges'"
      :key="activeChildId || 'guest'"
      :state="state"
      :cross-subject="crossSubjectOverview"
      :sound-enabled="state.soundEnabled"
      @claim-badge="handleClaimAlpacaBadge"
      @open-alpaca-room="handleOpenAlpacaRoom"
      @navigate-action="handleNavigateHeatmapTarget"
      @back="navigatePortal({ name: 'portal' }, { tab: 'ai' })"
    />

    <CurriculumChallenge
      v-else-if="route.name === 'curriculum' && currentCurriculumLevel"
      :level="currentCurriculumLevel"
      :level-index="Math.max(0, currentCurriculumIndex)"
      :total-in-grade="activeCurriculumLevels.length"
      :is-completed="Boolean(state.completedLevels[currentCurriculumLevel.id])"
      :curriculum-mistakes="state.curriculumMistakes"
      :total-stars="resolvedStars.total"
      @back="navigatePortal({ name: 'math-hub', track: 'sync' })"
      @complete="handleCompleteLevel"
      @next-level="handleNextCurriculum"
      @record-mistake="handleRecordCurriculumMistake"
      @open-mistake-level="(id) => navigatePortal({ name: 'curriculum', levelId: id })"
    />

    <div
      v-else-if="needsFullCurriculum"
      class="boot-skeleton-screen level-loading-screen"
      role="status"
      aria-live="polite"
    >
      <div v-if="curriculumLoadFailed" class="star-error-state" role="alert">
        <strong>网络打了个盹，同步关卡暂时没打开</strong>
        <p>可以再试一次，或先回羊驼桌面看看其他内容。</p>
        <div class="os1-inline-actions">
          <button type="button" class="btn btn-sky" @click="ensureCurrentCurriculumLoaded()">
            重试
          </button>
          <button type="button" class="star-home-btn" @click="navigatePortal({ name: 'portal' })">
            羊驼桌面
          </button>
        </div>
      </div>
      <div v-else-if="curriculumLookupDone" class="star-empty-state">
        <strong>这一节同步闯关还没找到</strong>
        <p>回教材单元目录挑选一关继续挑战吧。</p>
        <button type="button" class="btn btn-sky" @click="navigatePortal({ name: 'math-hub', track: 'sync' })">
          回到单元目录
        </button>
      </div>
      <div v-else class="boot-skeleton-card">
        <div class="star-skeleton boot-skeleton-bar" aria-hidden="true"></div>
        <div class="star-skeleton boot-skeleton-sub" aria-hidden="true"></div>
        <p>正在打开教材同步关…</p>
      </div>
    </div>

    <BalanceWorkshop
      v-else-if="route.name === 'balance' && currentBalanceLevel"
      :level="currentBalanceLevel"
      :level-index="Math.max(0, currentBalanceIndex)"
      :total-in-grade="activeBalanceLevels.length"
      :is-completed="Boolean(state.completedLevels[currentBalanceLevel.id])"
      :total-stars="resolvedStars.total"
      @back="navigatePortal({ name: 'math-hub' })"
      @complete="handleCompleteLevel"
      @next-level="handleNextBalance"
      @open-teacher-mode="navigatePortal({ name: 'teacher' })"
    />

    <PotionWorkshop
      v-else-if="route.name === 'potion' && currentPotionLevel"
      :level="currentPotionLevel"
      :level-index="Math.max(0, currentPotionIndex)"
      :total-in-grade="activePotionLevels.length"
      :is-completed="Boolean(state.completedLevels[currentPotionLevel.id])"
      :total-stars="resolvedStars.total"
      @back="navigatePortal({ name: 'math-hub' })"
      @complete="handleCompleteLevel"
      @next-level="handleNextPotion"
      @open-teacher-mode="navigatePortal({ name: 'teacher' })"
    />

    <GeometryWorkshop
      v-else-if="route.name === 'geometry' && currentGeometryLevel"
      :level="currentGeometryLevel"
      :level-index="Math.max(0, currentGeometryIndex)"
      :total-in-grade="activeGeometryLevels.length"
      :is-completed="Boolean(state.completedLevels[currentGeometryLevel.id])"
      :total-stars="resolvedStars.total"
      @back="navigatePortal({ name: 'math-hub' })"
      @complete="handleCompleteLevel"
      @next-level="handleNextGeometry"
      @open-teacher-mode="navigatePortal({ name: 'teacher' })"
    />

    <LogicWorkshop
      v-else-if="route.name === 'logic' && currentLogicLevel"
      :level="currentLogicLevel"
      :level-index="Math.max(0, currentLogicIndex)"
      :total-in-grade="activeLogicLevels.length"
      :is-completed="Boolean(state.completedLevels[currentLogicLevel.id])"
      :total-stars="resolvedStars.total"
      @back="navigatePortal({ name: 'math-hub' })"
      @complete="handleCompleteLevel"
      @next-level="handleNextLogic"
      @open-teacher-mode="navigatePortal({ name: 'teacher' })"
    />

    <div
      v-else-if="needsFullLevels"
      class="boot-skeleton-screen level-loading-screen"
      role="status"
      aria-live="polite"
    >
      <div v-if="levelsLoadFailed" class="star-error-state" role="alert">
        <strong>网络打了个盹，关卡暂时没打开</strong>
        <p>可以再试一次，或先回羊驼桌面看看其他内容。</p>
        <div class="os1-inline-actions">
          <button type="button" class="btn btn-sky" @click="ensureFullLevelsLoaded">
            重试
          </button>
          <button type="button" class="star-home-btn" @click="navigatePortal({ name: 'portal' })">
            羊驼桌面
          </button>
        </div>
      </div>
      <div v-else-if="fullLevels" class="star-empty-state">
        <strong>这一关还没找到</strong>
        <p>回选关台挑一个你喜欢的关卡开始挑战吧。</p>
        <button type="button" class="btn btn-sky" @click="navigatePortal({ name: 'math-hub' })">
          回到选关台
        </button>
      </div>
      <div v-else class="boot-skeleton-card">
        <div class="star-skeleton boot-skeleton-bar" aria-hidden="true"></div>
        <div class="star-skeleton boot-skeleton-sub" aria-hidden="true"></div>
        <p>正在打开关卡…</p>
      </div>
    </div>

    <TeacherMode
      v-else-if="route.name === 'teacher'"
      :child-name="state.childName"
      :grade="activeGrade"
      @back="navigatePortal({ name: 'math-hub' })"
      @complete-round="handleCompleteTeacherRound"
    />

    <!-- v18 数学全站悬浮手写草稿纸（严格单实例，已排除 speed-sprint，切孩子自动重建清画布） -->
    <MathScratchpadOverlay
      v-if="showGlobalMathScratchpad"
      :key="activeChildId || 'guest'"
      :context-key="mathScratchpadContextKey"
    />

    <ParentCornerDialog
      :open="parentDialogOpen"
      :state="state"
      :boot-mode="bootState"
      :user="authUser"
      :families="families"
      :children-list="childrenList"
      :active-child-id="activeChildId"
      :sync-busy="syncBusy"
      :dirty-sync="dirtySyncFlag"
      :sync-error="syncErrorNotice"
      :english-summary="englishSummary"
      :math-summary="mathSummary"
      @close="parentDialogOpen = false"
      @import-backup="handleSafeImportBackup"
      @update-profile="handleUpdateProfile"
      @update-links="handleUpdateLinks"
      @resync-from-cloud="handleResyncFromCloud"
      @retry-sync="handleRetrySync"
      @select-child="handleSelectChild"
      @refresh-account="handleRefreshAccount"
      @logout="handleLogout"
      @open-submodule="handleOpenSubmodule"
      @eye-care-schedule-changed="evaluateAutoEyeCare"
      @update-weekly-plan="handleUpdateWeeklyPlan"
      @update-screen-guard="handleUpdateScreenGuard"
      @update-exam-sprint="handleUpdateExamSprint"
      @update-wish-rewards="handleUpdateWishRewards"
      @open-exam-sprint="handleOpenExamSprint"
      @open-wish-rewards="handleOpenWishRewards"
    />

    <AlpacaRoomModal
      v-if="alpacaRoomMounted"
      :key="activeChildId || 'guest'"
      :open="alpacaRoomOpen"
      :total-stars="state.totalStars"
      :room="resolvedAlpacaRoom"
      :child-name="state.childName"
      @close="alpacaRoomOpen = false"
      @unlock="handleUnlockAlpacaItem"
      @equip="handleEquipAlpacaItem"
    />

    <ExamSprintModal
      v-if="examSprintMounted"
      :key="activeChildId || 'guest'"
      :open="examSprintOpen"
      :state="state"
      :active-child-id="activeChildId"
      @close="examSprintOpen = false"
      @toggle-day="handleToggleExamSprintDay"
      @navigate-target="handleNavigateDiagnosisTarget"
      @open-parent-corner="parentDialogOpen = true"
    />

    <WishRewardsModal
      v-if="wishRewardsMounted"
      :key="activeChildId || 'guest'"
      :open="wishRewardsOpen"
      :state="state"
      :total-honor-stars="state.totalStars"
      @close="wishRewardsOpen = false"
      @request-wish="handleRequestWishRedemption"
      @redeem-wish="handleRedeemWishRequest"
      @cancel-wish="handleCancelWishRedemption"
      @open-parent-corner="parentDialogOpen = true"
    />
  </div>

  <!-- v11 全屏护眼休眠锁遮罩（绝不用 window.prompt） -->
  <div
    v-if="showScreenGuardOverlay"
    class="v11-guard-backdrop"
    role="dialog"
    aria-modal="true"
    aria-labelledby="v11-guard-title"
  >
    <div class="v11-guard-card">
      <div class="v11-guard-moon" aria-hidden="true">🌙</div>
      <h2 id="v11-guard-title">小羊驼提醒：先让眼睛休息一下吧</h2>
      <p class="v11-guard-reason">
        <template v-if="screenGuardStatus.reason === 'bedtime'">
          已进入睡前护眼时段（{{ state.screenGuard?.bedtimeStart || '21:30' }}–{{ state.screenGuard?.bedtimeEnd || '06:30' }}）
        </template>
        <template v-else>
          今日已累计学习满 {{ screenGuardStatus.limitMinutes }} 分钟（已用 {{ screenGuardStatus.usedMinutes }} 分钟）
        </template>
      </p>
      <p class="v11-guard-tip">
        学习进度已经稳稳存好啦！去喝口水、眺望一下远方的绿植，让眼睛和小脑袋充充电，明天再继续闯关吧～
      </p>

      <button
        type="button"
        class="btn btn-soft"
        :aria-expanded="guardUnlockExpanded"
        @click="toggleGuardUnlockForm"
      >
        {{ guardUnlockExpanded ? '收起家长解锁 ▲' : '🔑 家长解锁 +15 分钟 ▼' }}
      </button>

      <form
        v-if="guardUnlockExpanded"
        class="v11-guard-unlock-box"
        @submit.prevent="submitGuardUnlock"
      >
        <label for="v11-guard-unlock-input">
          <template v-if="state.screenGuard?.unlockPin && /^\d{4}$/.test(state.screenGuard.unlockPin)">
            请输入 4 位家长解锁口令：
          </template>
          <template v-else>
            家长验证心算：<strong>{{ guardQuizA }} × {{ guardQuizB }} = ?</strong>
          </template>
        </label>
        <div class="v11-guard-unlock-row">
          <input
            id="v11-guard-unlock-input"
            v-model="guardUnlockInput"
            class="text-input"
            :type="state.screenGuard?.unlockPin && /^\d{4}$/.test(state.screenGuard.unlockPin) ? 'password' : 'text'"
            inputmode="numeric"
            autocomplete="off"
            :placeholder="state.screenGuard?.unlockPin && /^\d{4}$/.test(state.screenGuard.unlockPin) ? '输入 4 位口令' : '输入乘积结果'"
          />
          <button type="submit" class="btn btn-sage">确认放行 15 分钟</button>
        </div>
        <p v-if="guardUnlockError" class="v11-guard-error" role="alert">
          {{ guardUnlockError }}
        </p>
      </form>
    </div>
  </div>

  <div v-if="eyeCareToast" class="star-toast" role="status" aria-live="polite">
    {{ eyeCareToast }}
  </div>

  <!-- 温和底部薄荷粉彩 SW 新版本更新提示条（绝不打断做题） -->
  <div
    v-if="swWaitingWorker"
    class="star-sw-update-bar"
    role="status"
    aria-live="polite"
  >
    <span class="star-sw-update-text">
      <span aria-hidden="true">✨</span> 学习机有新版本，点一下立即更新
    </span>
    <div class="star-sw-update-actions">
      <button
        type="button"
        class="star-sw-update-btn"
        :disabled="swUpdating"
        @click="applySwUpdateNow"
      >
        {{ swUpdating ? '正在更新…' : '立即更新' }}
      </button>
      <button
        type="button"
        class="star-sw-dismiss-btn"
        :disabled="swUpdating"
        aria-label="稍后更新"
        @click="dismissSwUpdateBanner"
      >
        稍后
      </button>
    </div>
  </div>
</template>
