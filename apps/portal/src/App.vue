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
const BalanceWorkshop = defineAsyncComponent(() => import('./components/BalanceWorkshop.vue'));
const CurriculumChallenge = defineAsyncComponent(() => import('./components/CurriculumChallenge.vue'));
const GeometryWorkshop = defineAsyncComponent(() => import('./components/GeometryWorkshop.vue'));
const GrowthReportView = defineAsyncComponent(() => import('./components/GrowthReportView.vue'));
const LogicWorkshop = defineAsyncComponent(() => import('./components/LogicWorkshop.vue'));
const MathMockExam = defineAsyncComponent(() => import('./components/MathMockExam.vue'));
const MathWorkshopHub = defineAsyncComponent(() => import('./components/MathWorkshopHub.vue'));
const MentalMathCamp = defineAsyncComponent(() => import('./components/MentalMathCamp.vue'));
const ParentCornerDialog = defineAsyncComponent(() => import('./components/ParentCornerDialog.vue'));
const PotionWorkshop = defineAsyncComponent(() => import('./components/PotionWorkshop.vue'));
const ScienceDiscovery = defineAsyncComponent(() => import('./components/ScienceDiscovery.vue'));
const TapeDiagramWorkshop = defineAsyncComponent(() => import('./components/TapeDiagramWorkshop.vue'));
const TeacherMode = defineAsyncComponent(() => import('./components/TeacherMode.vue'));
import { getCatalogForGrade } from './data/levelsCatalog';
import { getCurriculumCatalogForGrade } from './data/curriculumCatalog';
import {
  getCachedCurriculumLevel,
  loadCurriculumLevelById
} from './data/curriculumLoader';
import {
  applyPortalCloudState,
  clampPortalGrade,
  createDefaultState,
  deleteCustomDictationList,
  getLocalDateKey,
  importStateJson,
  loadStateFromBrowser,
  markChineseReadingCoachCompleted,
  markPoetryMastered,
  markScienceCardMastered,
  recordChineseLanguageDrillSession,
  recordChineseReciteBlank,
  recordChineseStoryNote,
  recordCurriculumMistake,
  recordFocusDailySnapshot,
  recordLevelCompletion,
  recordMathMockExam,
  recordMentalMathRound,
  recordTeacherRound,
  removeSentenceImitation,
  sanitizeSubjectUrl,
  saveCustomDictationList,
  saveSentenceImitation,
  saveStateToBrowser,
  STORAGE_KEY,
  toggleChineseDictationWrongWord,
  toggleEyeCareMode,
  toggleFavoriteSentence,
  toggleSoundEnabled,
  toPortalCloudState,
  updateChildProfile,
  updateSubjectLinks
} from './store/progressStore';
import { getBeijingDateKey, type FocusDailySnapshot } from '../../../packages/shared/src/focusTimer';
import { buildRecentActivityDays } from './engine/portalInsights';
import { triggerStarMoment } from '../../../packages/shared/src/starMoment';
import { playCelebrationSound } from './utils/soundEngine';
import type {
  CurriculumLevel,
  GradeLevel,
  MathMockExamEntry,
  StarIslandState,
  SubjectLinks,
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
  findGradeForCurriculumLevel,
  findGradeForWorkshopLevel,
  isSamePortalLocation,
  parsePortalLocationFromHash,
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
const englishSummary = ref<EnglishLiveSummary>({ status: 'guest' });
const mathSummary = ref<MathLiveSummary>({ status: 'guest' });
const unifiedStars = ref<UnifiedStarsSummary>({ status: 'guest' });
const dayCelebratedDateKey = ref<string>('');

const resolvedStars = computed(() => resolveUnifiedStars(unifiedStars.value, state.value));

let suppressNextCloudSync = false;
let unsubscribeEyeCareSync: (() => void) | null = null;
let syncDebounceTimer: ReturnType<typeof setTimeout> | undefined;
let offlineNoticeTimer: ReturnType<typeof setTimeout> | undefined;
let eyeCareToastTimer: ReturnType<typeof setTimeout> | undefined;
let autoEyeCareInterval: ReturnType<typeof setInterval> | undefined;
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
          applyPortalCloudState(state.value, saved.state, currentChild?.nickname)
        );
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
    const mergedState = applyPortalCloudState(baseState, snapshot.state, child.nickname);
    applyLocalStateSilently(mergedState);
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
  unsubscribeEyeCareSync = subscribeEyeCareSync(handleSharedEyeCareChange);
  evaluateAutoEyeCare();
  autoEyeCareInterval = setInterval(() => {
    evaluateAutoEyeCare();
  }, 60_000);
  void runBootCheck();
});

onBeforeUnmount(() => {
  clearTimeout(syncDebounceTimer);
  clearTimeout(offlineNoticeTimer);
  clearTimeout(eyeCareToastTimer);
  clearInterval(autoEyeCareInterval);
  clearTimeout(crossTabSyncTimer);
  unsubscribeEyeCareSync?.();
  unsubscribeEyeCareSync = null;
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

const isGameStage = computed(
  () =>
    route.value.name === 'mental-math' ||
    route.value.name === 'tape-diagram' ||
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

function handleCompletePoetryQuiz(payload: {
  masteredIds: string[];
  score: number;
  total: number;
}) {
  const prev = state.value;
  const todayKey = getBeijingDateKey();
  const prevMastered = new Set(prev.chinese.poetryMasteredIds ?? []);
  const newlyMasteredIds = payload.masteredIds.filter((id) => !prevMastered.has(id));
  const roundStars =
    newlyMasteredIds.length > 0 && payload.score >= 3
      ? payload.score === payload.total
        ? 3
        : 2
      : 0;

  let next = prev;
  let starsAwarded = false;
  for (const id of payload.masteredIds) {
    const isNew = !prevMastered.has(id);
    const giveNow = isNew && !starsAwarded ? roundStars : 0;
    if (giveNow > 0) starsAwarded = true;
    next = markPoetryMastered(next, id, todayKey, giveNow);
  }
  if (payload.masteredIds.length === 0) {
    // 即使本轮 0 题答对，也记录一次当日语文阅读学习足迹
    const hasReadDate = next.chinese.readingDates.includes(todayKey);
    const hasDailyDate = next.dailyPlayDates.includes(todayKey);
    if (!hasReadDate || !hasDailyDate) {
      next = {
        ...next,
        dailyPlayDates: hasDailyDate ? next.dailyPlayDates : [...next.dailyPlayDates, todayKey],
        chinese: {
          ...next.chinese,
          readingDates: hasReadDate
            ? next.chinese.readingDates
            : [...next.chinese.readingDates, todayKey]
        }
      };
    }
  }
  state.value = next;
  maybeCelebrateDayComplete(prev, next, next.totalStars - prev.totalStars);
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

async function handleImportJson(
  raw: string
): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  const res = importStateJson(raw);
  if (!res.ok) {
    return { ok: false, error: res.error };
  }

  if (bootState.value === 'authenticated') {
    if (!activeChildId.value) {
      return {
        ok: false,
        error: '当前尚未选择孩子档案，请先创建或选择孩子后再导入备份。'
      };
    }
    clearTimeout(syncDebounceTimer);
    syncDebounceTimer = undefined;
    syncBusy.value = true;
    const targetChildId = activeChildId.value;
    try {
      const merged = await mergePortalState(
        targetChildId,
        toPortalCloudState(res.state)
      );
      if (activeChildId.value !== targetChildId || bootState.value !== 'authenticated') {
        return { ok: false, error: '当前账号或孩子档案已切换，请重试导入。' };
      }
      portalRevision.value = merged.revision;
      syncedMutationVersion = mutationVersion;
      setDirtySync(false);
      dirtySyncFlag.value = false;
      const currentChild = childrenList.value.find((c) => c.id === targetChildId);
      applyLocalStateSilently(
        applyPortalCloudState(state.value, merged.state, currentChild?.nickname)
      );
      return {
        ok: true,
        message: '已成功导入备份并与云端记录无损合并，不会丢失已有通关和笔记！'
      };
    } catch (err) {
      const detail = err instanceof Error && err.message ? err.message : '请检查网络后重试';
      return {
        ok: false,
        error: `备份导入失败：云端无损合并未完成（${detail}）。`
      };
    } finally {
      if (activeChildId.value === targetChildId || bootState.value !== 'authenticated') {
        syncBusy.value = false;
      }
    }
  }

  if (bootState.value === 'offline-cached') {
    state.value = res.state;
    activeGrade.value = res.state.currentGrade;
    return {
      ok: true,
      message: '已导入本机备份（联网后将自动与云端无损合并）。'
    };
  }

  return { ok: false, error: '请先登录后再导入备份。' };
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
  <div v-else class="app-shell" :class="{ 'is-study': route.name !== 'portal' }">
    <TabletTopBar
      v-if="isGameStage"
      :state="state"
      :active-grade="activeGrade"
      :stage-title="stageTitle"
      :total-stars="resolvedStars.total"
      :child-id="activeChildId"
      :hide-back-math="route.name === 'science'"
      @back-math="navigatePortal({ name: 'math-hub', track: route.name === 'curriculum' || route.name === 'mental-math' || route.name === 'tape-diagram' || route.name === 'math-mock-exam' ? 'sync' : 'workshops' })"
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
      @update:rail-tab="handleDesktopTabChange"
      @select-grade="handleSelectGrade"
      @enter-math-full="(track) => navigatePortal({ name: 'math-hub', track: track ?? 'sync' })"
      @open-curriculum-level="(id) => navigatePortal({ name: 'curriculum', levelId: id })"
      @open-math-level="openMathLevelDirect"
      @open-balance-quick="openQuickBalance"
      @open-potion-quick="openQuickPotion"
      @open-geometry-quick="openQuickGeometry"
      @open-logic-quick="openQuickLogic"
      @open-tape-diagram="navigatePortal({ name: 'tape-diagram' }, { tab: 'math' })"
      @open-math-mock-exam="navigatePortal({ name: 'math-mock-exam' }, { tab: 'math' })"
      @open-science="navigatePortal({ name: 'science' }, { tab: 'ai' })"
      @open-teacher-mode="navigatePortal({ name: 'teacher' })"
      @open-parent-corner="parentDialogOpen = true"
      @toggle-eye-care="handleToggleEyeCare"
      @toggle-sound="handleToggleSound"
      @save-chinese-note="handleSaveChineseNote"
      @toggle-chinese-favorite="handleToggleChineseFavorite"
      @save-sentence-imitation="handleSaveSentenceImitation"
      @remove-sentence-imitation="handleRemoveSentenceImitation"
      @record-chinese-recite-blank="handleRecordChineseReciteBlank"
      @toggle-dictation-wrong-word="handleToggleChineseDictationWrongWord"
      @save-custom-dictation-list="handleSaveCustomDictationList"
      @delete-custom-dictation-list="handleDeleteCustomDictationList"
      @complete-poetry-quiz="handleCompletePoetryQuiz"
      @complete-reading-coach="handleCompleteReadingCoach"
      @record-language-drill-session="handleRecordLanguageDrillSession"
      @record-focus-snapshot="handleRecordFocusSnapshot"
      @retry-online="runBootCheck"
      @retry-sync="handleRetrySync"
      @open-submodule="handleOpenSubmodule"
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
      :import-backup="handleImportJson"
      @close="parentDialogOpen = false"
      @update-profile="handleUpdateProfile"
      @update-links="handleUpdateLinks"
      @resync-from-cloud="handleResyncFromCloud"
      @retry-sync="handleRetrySync"
      @select-child="handleSelectChild"
      @refresh-account="handleRefreshAccount"
      @logout="handleLogout"
      @open-submodule="handleOpenSubmodule"
      @eye-care-schedule-changed="evaluateAutoEyeCare"
    />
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
