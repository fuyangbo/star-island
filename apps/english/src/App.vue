<script setup lang="ts">
import {
  computed,
  defineAsyncComponent,
  defineComponent,
  h,
  onBeforeUnmount,
  onMounted,
  ref,
  watch
} from 'vue';
import {
  BookmarkCheck,
  BookOpen,
  ChartNoAxesColumnIncreasing,
  Gamepad2,
  GraduationCap,
  Headphones,
  Home,
  Leaf,
  Sparkles,
  Star,
  Users
} from 'lucide-vue-next';
import {
  applyEyeCareClass,
  markManualEyeCareOverride,
  readSharedEyeCare,
  resolveAutoEyeCare,
  subscribeEyeCareSync,
  writeSharedEyeCare
} from '../../../packages/shared/src/eyeCare.ts';
import {
  applyReadSizeCssVar,
  readSharedReadSize,
  subscribeReadSizeSync,
  type ReadSizePreset
} from '../../../packages/shared/src/readSize.ts';
import { triggerStarMoment } from '../../../packages/shared/src/starMoment.ts';
import {
  addDailyUsageSeconds,
  evaluateScreenGuard,
  grantTemporaryUnlock,
  readDailyUsageSeconds,
  readScreenGuardConfig,
  readTemporaryUnlockUntil,
  subscribeScreenGuardSync,
  type ScreenGuardConfig,
  type ScreenGuardStatus
} from '../../../packages/shared/src/screenGuard.ts';
import { markCrossAppTaskDone } from '../../../packages/shared/src/crossAppCheckin.ts';
import TaskList from './components/TaskList.vue';
import BookFeature from './components/BookFeature.vue';
import FocusTimerWidget from './components/FocusTimerWidget.vue';
import type { GameId, GameLevel, GameSubmission } from './games';
import {
  ACTIVE_CHILD_KEY,
  CACHED_SESSION_KEY,
  account,
  api
} from './account';
import type { QuizHistory } from './quiz';
import {
  books,
  filterReadersByBand,
  isLessonQuizSupported,
  lessonDoneForDate,
  localDate,
  readerHistoryKinds,
  resolveBookTerm,
  type ShelfLevelFilter,
  type TaskKind
} from './domain';
import { assetUrl } from './paths';
import { useLearning } from './useLearning';
import { summarizeVocabBox, type VocabFilter } from './vocabBox';
import type { RadioChannel } from './listeningRadio';
import type { ListeningMockScope } from './englishListeningMock';

const AsyncViewSkeleton = defineComponent({
  name: 'AsyncViewSkeleton',
  setup() {
    return () =>
      h('div', { class: 'panel async-view-skeleton', role: 'status', 'aria-live': 'polite' }, [
        h('div', { class: 'star-skeleton async-skeleton-title' }),
        h('div', { class: 'star-skeleton async-skeleton-line' }),
        h('div', { class: 'star-skeleton async-skeleton-line is-short' })
      ]);
  }
});

const asyncViewOpts = {
  loadingComponent: AsyncViewSkeleton,
  delay: 120
};

const CurriculumPage = defineAsyncComponent({
  loader: () => import('./components/CurriculumPage.vue'),
  ...asyncViewOpts
});
const LearningPage = defineAsyncComponent({
  loader: () => import('./components/LearningPage.vue'),
  ...asyncViewOpts
});
const QuizPage = defineAsyncComponent({
  loader: () => import('./components/QuizPage.vue'),
  ...asyncViewOpts
});
const GamePage = defineAsyncComponent({
  loader: () => import('./components/GamePage.vue'),
  ...asyncViewOpts
});
const LearningOverview = defineAsyncComponent({
  loader: () => import('./components/LearningOverview.vue'),
  ...asyncViewOpts
});
const ParentPanel = defineAsyncComponent({
  loader: () => import('./components/ParentPanel.vue'),
  ...asyncViewOpts
});
const AccountPanel = defineAsyncComponent({
  loader: () => import('./components/AccountPanel.vue'),
  ...asyncViewOpts
});
const DailyJourney = defineAsyncComponent({
  loader: () => import('./components/DailyJourney.vue'),
  ...asyncViewOpts
});
const VocabFlashcards = defineAsyncComponent({
  loader: () => import('./components/VocabFlashcards.vue'),
  ...asyncViewOpts
});
const PhonicsGrammarLab = defineAsyncComponent({
  loader: () => import('./components/PhonicsGrammarLab.vue'),
  ...asyncViewOpts
});
const EnglishListeningMockPage = defineAsyncComponent({
  loader: () => import('./components/EnglishListeningMockPage.vue'),
  ...asyncViewOpts
});
const ListeningRadioModal = defineAsyncComponent({
  loader: () => import('./components/ListeningRadioModal.vue')
});

type Page = 'today' | 'reading' | 'vocab' | 'growth' | 'parent' | 'games' | 'curriculum' | 'review' | 'lab' | 'listening-mock';
const page = ref<Page>('today');
const labInitialMode = ref<'phonics' | 'grammar' | 'reading' | 'writing'>('phonics');
const labInitialGrammarSubMode = ref<'context' | 'word-forms'>('context');
const listeningMockInitialScope = ref<ListeningMockScope | undefined>(undefined);
const listeningMockReturnPage = ref<Page>('today');
const radioLoaded = ref(false);
const radioOpen = ref(false);
const radioChannel = ref<RadioChannel>('all');

function openListeningRadio(channel: RadioChannel = 'all') {
  radioChannel.value = channel;
  radioLoaded.value = true;
  radioOpen.value = true;
}

function closeListeningRadio() {
  radioOpen.value = false;
}

function openLabTab(tab: 'phonics' | 'grammar' | 'reading' | 'writing', sub?: 'context' | 'word-forms') {
  const qs = new URLSearchParams({ tab });
  if (tab === 'grammar' && sub) qs.set('sub', sub);
  window.location.hash = '/lab?' + qs.toString();
  applyRoute();
  window.scrollTo(0, 0);
}

function openListeningMock(scope?: ListeningMockScope, fromPage: Page = page.value) {
  listeningMockReturnPage.value = fromPage === 'listening-mock' ? 'today' : fromPage;
  window.location.hash = scope
    ? '/listening-mock?' + new URLSearchParams({ scope }).toString()
    : '/listening-mock';
  applyRoute();
  window.scrollTo(0, 0);
}
const nav = [
  { id: 'today' as const, label: '今日任务', short: '今日', icon: Home },
  { id: 'curriculum' as const, label: '校内课程', short: '课程', icon: BookOpen },
  { id: 'lab' as const, label: '拼读语法', short: '拼读', icon: GraduationCap },
  { id: 'reading' as const, label: '阅读书架', short: '阅读', icon: BookOpen },
  { id: 'vocab' as const, label: '生词宝盒', short: '宝盒', icon: BookmarkCheck },
  { id: 'growth' as const, label: '成长记录', short: '成长', icon: ChartNoAxesColumnIncreasing },
  { id: 'games' as const, label: '游戏乐园', short: '游戏', icon: Gamepad2 }
];

const CHILD_FOCUS_MODE_STORAGE_KEY = 'star-island:child-focus-mode';

function readChildFocusMode(): boolean {
  if (typeof window === 'undefined' || !('localStorage' in window)) return false;
  try {
    return window.localStorage.getItem(CHILD_FOCUS_MODE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeChildFocusMode(enabled: boolean) {
  if (typeof window === 'undefined' || !('localStorage' in window)) return;
  try {
    window.localStorage.setItem(CHILD_FOCUS_MODE_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // 忽略隐私模式或配额异常
  }
}

const childFocusMode = ref(readChildFocusMode());

const visibleNav = computed(() =>
  childFocusMode.value
    ? nav.filter((item) => item.id === 'today' || item.id === 'curriculum' || item.id === 'lab')
    : nav
);

function toggleChildFocusMode() {
  const next = !childFocusMode.value;
  childFocusMode.value = next;
  writeChildFocusMode(next);
  if (next) {
    starPopoverOpen.value = false;
    if (
      !['today', 'curriculum', 'lab', 'listening-mock'].includes(page.value) &&
      !activeTask.value &&
      !activeQuiz.value
    ) {
      navigate('today');
    }
  }
  showToast(
    next ? '已开启极简专注模式，并同步羊驼专注桌面' : '已退出专注模式，恢复完整导航',
    next ? 'success' : ''
  );
}

const {
  tasks,
  records,
  today,
  totalStars,
  unifiedStars,
  unifiedStarsLoaded,
  displayStars,
  refreshUnifiedStars,
  totalMinutes,
  finish,
  storageError,
  profile,
  savePlan,
  saving,
  cloudReady,
  gameRecords,
  todayGames,
  finishGame,
  selectChapter,
  lessonRecords,
  refreshState,
  vocabBox,
  vocabSaving,
  vocabSyncNotice,
  currentDate,
  toggleCollectVocab,
  addCustomVocab,
  toggleVocabItemMastered,
  recordVocabReview,
  deleteVocabItem
} = useLearning();

const chapterNext = ref<'listen' | 'read' | 'quiz' | 'daily'>('listen');
const journey = ref(false);
const journeyBook = ref('');
const dailyStarting = ref(false);
const accountReturn = ref<Page>('today');

function accountSelected() {
  navigate(accountReturn.value);
}

function retryAccountConnection() {
  void account.refresh().catch(() => {});
}

const activeQuiz = ref<string | null>(null);
const quizAttempt = ref('');
const activeGame = ref<GameId | null>(null);
const gameBook = ref('garden');
const gameLevel = ref<GameLevel>('easy');
const activeTask = ref<TaskKind | null>(null);
const selectedBook = ref(books[0]!);
const shelfBand = ref<ShelfLevelFilter>('all');
const originalReaderBooks = computed(() => books.filter((book) => !book.unit));
const filteredReaderBooks = computed(() =>
  filterReadersByBand(originalReaderBooks.value, shelfBand.value)
);
const shelfFilters = computed(() => {
  const list = originalReaderBooks.value;
  const bands: { id: ShelfLevelFilter; label: string }[] = [
    { id: 'all', label: '全部' },
    { id: '1-2', label: 'L1–L2 起步' },
    { id: '3-4', label: 'L3–L4 进阶' },
    { id: '5-6', label: 'L5–L6 高阶' }
  ];
  return bands.map((band) => ({
    ...band,
    count: filterReadersByBand(list, band.id).length
  }));
});

const featuredBook = computed(
  () => books.find((book) => book.id === profile.value.schoolLesson) ?? books[0]!
);
function bookTermLabel(book: { id: string; term?: string }): string {
  return resolveBookTerm(book);
}
function isQuizSupported(book: { id: string; term?: string } | undefined): boolean {
  return isLessonQuizSupported(book);
}
const dailyLabel = computed(() =>
  lessonDone(featuredBook.value.id).length ? '继续今天的学习' : '开始今天的学习'
);
const vocabSummary = computed(() => summarizeVocabBox(vocabBox.value, currentDate.value));
const vocabInitialFilter = ref<VocabFilter | undefined>(undefined);

interface HomeOverviewSummary {
  due: number;
  pendingCount: number;
  currentLessonStatus: string;
  currentLessonScore: number | null;
}

const homeOverview = ref<HomeOverviewSummary>({
  due: 0,
  pendingCount: 0,
  currentLessonStatus: '待测验',
  currentLessonScore: null
});
let overviewSeq = 0;

async function loadHomeOverviewSummary() {
  const childId = account.child.value?.id;
  if (!account.authenticated.value || !childId) {
    homeOverview.value = {
      due: 0,
      pendingCount: 0,
      currentLessonStatus: '待测验',
      currentLessonScore: null
    };
    return;
  }
  const seq = ++overviewSeq;
  try {
    const data = await api<{
      due: number;
      pending: unknown[];
      lessons: { id: string; status: string; score: number | null }[];
    }>('/english/children/' + childId + '/overview');
    if (seq !== overviewSeq || account.child.value?.id !== childId) return;
    const matched = data.lessons.find((entry) => entry.id === profile.value.schoolLesson);
    homeOverview.value = {
      due: data.due ?? 0,
      pendingCount: Array.isArray(data.pending) ? data.pending.length : 0,
      currentLessonStatus: matched?.status ?? '待测验',
      currentLessonScore: matched?.score ?? null
    };
  } catch {
    // 首页轻量摘要拉取失败时不阻塞主任务区域
  }
}

const toast = ref('');
const toastTone = ref<'' | 'success' | 'error'>('');
let toastTimer: ReturnType<typeof setTimeout> | undefined;

function showToast(message: string, tone: '' | 'success' | 'error' = '') {
  toast.value = message;
  toastTone.value = tone;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.value = '';
    toastTone.value = '';
  }, 3500);
}

const EYE_CARE_FALLBACK_KEYS = ['island-eyecare', 'crg-eyecare', 'math-eyecare'];
const trailArtStyle = { '--trail-art-bg': `url("${assetUrl('/images/learning-trail-v2.webp')}")` };
const islandArtSrc = assetUrl('/images/learning-island-v2.webp');
const eyeCare = ref(readSharedEyeCare(EYE_CARE_FALLBACK_KEYS) === true);
applyEyeCareClass(eyeCare.value);

const readSize = ref<ReadSizePreset>(readSharedReadSize());
applyReadSizeCssVar(readSize.value);

function syncReadSize(next: ReadSizePreset) {
  readSize.value = next;
  applyReadSizeCssVar(next);
}

const starPopoverOpen = ref(false);
const starPopoverRef = ref<HTMLElement | null>(null);
const starBreakdownRows = computed(() => {
  const by = unifiedStars.value?.bySubject;
  if (!by) return [];
  const total = Math.max(1, unifiedStars.value?.total ?? 0);
  const rows = [
    { key: 'math', label: '数学思维', value: by.math, cls: 'is-math' },
    { key: 'chinese', label: '语文精读', value: by.chinese, cls: 'is-chinese' },
    { key: 'english', label: '英语学习', value: by.english, cls: 'is-english' },
    { key: 'review', label: '错题复习', value: by.mathReview, cls: 'is-review' }
  ];
  return rows.map((row) => ({
    ...row,
    width: row.value > 0 ? `${Math.max(8, Math.round((row.value / total) * 100))}%` : '0%'
  }));
});

function toggleStarPopover() {
  starPopoverOpen.value = !starPopoverOpen.value;
  if (starPopoverOpen.value && account.authenticated.value && !unifiedStarsLoaded.value) {
    void refreshUnifiedStars();
  }
}

function closeStarPopover() {
  starPopoverOpen.value = false;
}

function handleDocumentClick(event: MouseEvent) {
  if (!starPopoverOpen.value) return;
  const target = event.target as Node | null;
  if (starPopoverRef.value && target && !starPopoverRef.value.contains(target)) {
    starPopoverOpen.value = false;
  }
}

function handleDocumentKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && starPopoverOpen.value) {
    starPopoverOpen.value = false;
  }
}

function syncEyeCare(next: boolean, persist = false) {
  eyeCare.value = next;
  applyEyeCareClass(next);
  if (persist) {
    writeSharedEyeCare(next);
    try {
      localStorage.setItem('island-eyecare', next ? '1' : '0');
    } catch {
      // 忽略隐私模式或存储异常
    }
  }
}

function toggleEyeCare() {
  markManualEyeCareOverride();
  syncEyeCare(!eyeCare.value, true);
}

function checkAutoEyeCareSchedule() {
  const target = resolveAutoEyeCare(eyeCare.value);
  if (target === null) return;
  syncEyeCare(target, true);
  showToast(
    target
      ? '已到晚间护眼时段，自动切换暖纸护眼模式'
      : '已离开晚间护眼时段，恢复清透模式'
  );
}

const dateLabel = computed(() =>
  new Date(localDate() + 'T12:00:00+08:00').toLocaleDateString('zh-CN', {
    month: 'long',
    day: 'numeric',
    weekday: 'long',
    timeZone: 'Asia/Shanghai'
  })
);

async function completeTask(kind: TaskKind, expressions: string) {
  if (saving.value) return;
  const alreadyDone = today.value.completed.includes(kind);
  const prevEnglishStars = totalStars.value;
  const sourceHash = window.location.hash;
  try {
    await finish(kind, expressions, selectedBook.value.id);
    markCrossAppTaskDone(account.child.value?.id, 'english-read');
    markCrossAppTaskDone(account.child.value?.id, 'english-lesson');
    if (window.location.hash !== sourceHash) return;
    const gained = Math.max(0, totalStars.value - prevEnglishStars) || (alreadyDone ? 0 : 10);
    await refreshUnifiedStars();
    if (journey.value && selectedBook.value.unit) {
      if (kind === 'listen') dailyTask('read', selectedBook.value.id);
      else if (kind === 'read') {
        if (isQuizSupported(selectedBook.value)) openQuiz(selectedBook.value.id, '', true);
        else openChapterGames(selectedBook.value.id);
      }
      else navigate('today');
    } else navigate(page.value === 'curriculum' ? 'curriculum' : page.value === 'reading' ? 'reading' : 'today');
    triggerStarMoment({
      tier: 'task',
      stars: gained,
      totalStars: displayStars.value,
      message: gained > 0 ? '一步一步完成了这个英语小任务' : '任务记录已保存'
    });
    showToast(gained > 0 ? `完成一个小任务，收获 ${gained} 颗星星！` : '任务记录已保存', 'success');
  } catch (error) {
    storageError.value = error instanceof Error ? error.message : '记录未能保存，请重试。';
    showToast(storageError.value, 'error');
  }
}

async function handleFinishGame(game: GameId, submission: GameSubmission) {
  const prevEnglishStars = totalStars.value;
  const alreadyRewarded = todayGames.value.length > 0;
  await finishGame(game, submission);
  markCrossAppTaskDone(account.child.value?.id, 'english-lesson');
  markCrossAppTaskDone(account.child.value?.id, 'english-read');
  const gained = Math.max(0, totalStars.value - prevEnglishStars) || (alreadyRewarded ? 0 : 10);
  await refreshUnifiedStars();
  triggerStarMoment({
    tier: 'task',
    stars: gained,
    totalStars: displayStars.value,
    message: gained > 0 ? '专注闯过了一局英语小游戏' : '游戏记录已保存'
  });
  showToast(gained > 0 ? `游戏通关，收获 ${gained} 颗星星！` : '游戏打卡已保存', 'success');
}

async function handleQuizSubmitted(payload: { score: number; passed: boolean }) {
  markCrossAppTaskDone(account.child.value?.id, 'english-lesson');
  markCrossAppTaskDone(account.child.value?.id, 'english-read');
  await refreshUnifiedStars();
  if (payload.passed) {
    triggerStarMoment({
      tier: 'task',
      stars: 0,
      totalStars: displayStars.value,
      message:
        payload.score >= 80
          ? '听音测验达标啦，耳朵越来越灵敏'
          : '认真完成了本课听音测验'
    });
  }
}

async function handleToggleVocab(payload: { en: string; zh: string; audio?: string; source?: string }) {
  const res = await toggleCollectVocab(payload);
  if (res.error) {
    showToast(
      res.added ? `已暂存「${payload.en}」到本机宝盒` : `已从本机宝盒移出「${payload.en}」`,
      ''
    );
  } else {
    showToast(
      res.added ? `已将「${payload.en}」收入生词宝盒` : `已从生词宝盒移出「${payload.en}」`,
      res.added ? 'success' : ''
    );
  }
}

async function handleAddCustomVocab(payload: { en: string; zh: string; source?: string }) {
  const res = await addCustomVocab(payload);
  if (!res.added && !res.updated) return;
  if (res.error) {
    showToast('已保存到本机生词宝盒（联网后自动同步）', '');
  } else {
    showToast(
      res.added ? `已收入新词卡「${payload.en}」` : `已更新词卡「${payload.en}」`,
      'success'
    );
  }
}

async function handleToggleVocabMastered(id: string) {
  const res = await toggleVocabItemMastered(id);
  markCrossAppTaskDone(account.child.value?.id, 'english-vocab');
  const item = vocabBox.value.find((entry) => entry.id === id);
  if (res.error) {
    showToast('掌握状态已在本机更新', '');
  } else if (item) {
    showToast(
      item.mastered ? `太棒了，「${item.en}」已标为掌握` : `「${item.en}」已移回待巩固`,
      'success'
    );
  }
}

async function handleVocabReviewResult(payload: { id: string; remembered: boolean }) {
  const res = await recordVocabReview(payload.id, payload.remembered);
  markCrossAppTaskDone(account.child.value?.id, 'english-vocab');
  const item = res.item ?? vocabBox.value.find((entry) => entry.id === payload.id);
  if (res.error) {
    showToast('复习进度已在本机保存（联网后自动同步）', '');
    return;
  }
  if (!item) return;
  if (payload.remembered) {
    if (item.mastered) {
      showToast(`太棒了，「${item.en}」已完成 5 轮巩固并稳固掌握！`, 'success');
    } else if (item.nextReviewDate) {
      showToast(`记住了！「${item.en}」进入第 ${item.reviewStage ?? 1} 轮，${item.nextReviewDate} 复测`, 'success');
    }
  } else if (item.nextReviewDate) {
    showToast(`没关系，「${item.en}」已安排明天（${item.nextReviewDate}）再练一次`, '');
  }
}

async function handleDeleteVocab(id: string) {
  const res = await deleteVocabItem(id);
  showToast(res.error ? '已从本机生词宝盒移除' : '已从生词宝盒移除', '');
}

function openVocabReview(initialFilter?: VocabFilter) {
  vocabInitialFilter.value = initialFilter;
  navigate('vocab');
}

function navigate(nextPage: Page) {
  window.location.hash = '/' + nextPage;
  applyRoute();
  window.scrollTo(0, 0);
}

function startTask(kind: TaskKind, book = featuredBook.value) {
  window.location.hash =
    '/tasks/' + kind + '?' + new URLSearchParams({ book: book.id, from: page.value }).toString();
  applyRoute();
}

function startGame(game: GameId, book: string, level: GameLevel) {
  window.location.hash =
    '/games/' + game + '?' + new URLSearchParams({ book, level }).toString();
  applyRoute();
}

function startChapterTask(kind: TaskKind, id: string) {
  startTask(kind, books.find((book) => book.id === id));
}

function openChapterGames(id: string) {
  window.location.hash = '/games?book=' + id;
  applyRoute();
}

function lessonDone(bookId: string) {
  return lessonDoneForDate(
    lessonRecords.value,
    today.value.date,
    today.value.completed,
    bookId
  );
}

function readerHistory(bookId: string) {
  return readerHistoryKinds(lessonRecords.value, bookId);
}

watch(
  () => profile.value.schoolLesson,
  () => {
    if (!activeGame.value && page.value === 'games' && !new URLSearchParams(window.location.hash.split('?')[1]).has('book')) {
      gameBook.value = profile.value.schoolLesson || 'garden';
    }
    if (account.authenticated.value && account.child.value) {
      void loadHomeOverviewSummary();
    }
  }
);

watch(
  () => [account.child.value?.id, account.authenticated.value] as const,
  ([childId, authed]) => {
    if (authed && childId) {
      void loadHomeOverviewSummary();
    } else {
      radioOpen.value = false;
      homeOverview.value = {
        due: 0,
        pendingCount: 0,
        currentLessonStatus: '待测验',
        currentLessonScore: null
      };
    }
  }
);

watch(
  () => [page.value, activeQuiz.value, activeTask.value] as const,
  ([nextPage, quizId, taskKind]) => {
    if (nextPage === 'today' && !quizId && !taskKind && account.authenticated.value && account.child.value) {
      void loadHomeOverviewSummary();
    }
  }
);

function openQuiz(lessonId: string, attemptId = '', flow = journey.value) {
  const matchedBook = books.find((book) => book.unit && book.id === lessonId);
  if (matchedBook && !isQuizSupported(matchedBook)) {
    openChapterGames(matchedBook.id);
    return;
  }
  window.location.hash =
    '/quiz/' +
    lessonId +
    (attemptId || flow
      ? '?' + new URLSearchParams({ ...(attemptId ? { attempt: attemptId } : {}), ...(flow ? { journey: '1' } : {}) }).toString()
      : '');
  applyRoute();
}

function reopenQuiz(id: string) {
  if (activeQuiz.value) openQuiz(activeQuiz.value, id);
}

function dailyTask(kind: 'listen' | 'read', id: string) {
  window.location.hash =
    '/tasks/' + kind + '?' + new URLSearchParams({ book: id, from: 'today', journey: '1' }).toString();
  applyRoute();
  window.scrollTo(0, 0);
}

function dailyReview() {
  const id = activeQuiz.value || journeyBook.value;
  window.location.hash = '/review?' + new URLSearchParams({ book: id, journey: '1' }).toString();
  applyRoute();
  window.scrollTo(0, 0);
}

async function startDaily(id = profile.value.schoolLesson ?? '') {
  if (dailyStarting.value) return;
  if (!account.child.value) {
    navigate('parent');
    return;
  }
  if (!books.some((book) => book.unit && book.id === id)) {
    window.location.hash = '/curriculum?next=daily';
    applyRoute();
    window.scrollTo(0, 0);
    return;
  }
  dailyStarting.value = true;
  storageError.value = '';
  const childId = account.child.value.id;
  const sourceHash = window.location.hash;
  const matchedBook = books.find((book) => book.unit && book.id === id);
  const quizSupported = isQuizSupported(matchedBook);
  try {
    const summary = await api<{ lessons: { id: string; testedAt: number | null }[] }>(
      '/english/children/' + childId + '/overview'
    );
    const history = quizSupported
      ? await api<QuizHistory[]>(
          '/english/children/' + childId + '/quizzes?lessonId=' + encodeURIComponent(id)
        )
      : [];
    if (account.child.value?.id !== childId || window.location.hash !== sourceHash) return;
    const done = lessonDone(id);
    if (!done.includes('listen')) dailyTask('listen', id);
    else if (!done.includes('read')) dailyTask('read', id);
    else if (!quizSupported) {
      openChapterGames(id);
    } else {
      const testedAt = summary.lessons.find((lesson) => lesson.id === id)?.testedAt;
      const draft = history.find(
        (attempt) =>
          !attempt.submittedAt &&
          (!testedAt || attempt.createdAt > testedAt) &&
          localDate(new Date(attempt.createdAt)) === today.value.date
      );
      if (draft) openQuiz(id, draft.id, true);
      else if (testedAt && localDate(new Date(testedAt)) === today.value.date) {
        journeyBook.value = id;
        dailyReview();
      } else openQuiz(id, '', true);
    }
  } catch (error) {
    storageError.value = error instanceof Error ? error.message : '每日学习暂未加载，请重试。';
  } finally {
    dailyStarting.value = false;
  }
}

function applyRoute() {
  const [path, query] = window.location.hash.slice(1).split('?');
  const params = new URLSearchParams(query);
  journey.value = params.get('journey') === '1';
  journeyBook.value = params.get('book') ?? path?.slice(6) ?? '';
  chapterNext.value =
    params.get('next') === 'daily'
      ? 'daily'
      : params.get('next') === 'read'
        ? 'read'
        : params.get('next') === 'quiz'
          ? 'quiz'
          : 'listen';
  accountReturn.value = path === '/review' || params.get('next') === 'review' ? 'review' : 'today';
  activeGame.value = null;
  activeQuiz.value = null;
  quizAttempt.value = '';
  if (path?.startsWith('/quiz/')) {
    const matchedBook = books.find((book) => book.unit && book.id === path.slice(6));
    if (matchedBook) {
      if (!isQuizSupported(matchedBook)) {
        // 4B / 5A 课次暂不开放听音测验，自动跳转到本课同步游戏
        openChapterGames(matchedBook.id);
        return;
      }
      page.value = 'curriculum';
      activeTask.value = null;
      activeQuiz.value = matchedBook.id;
      quizAttempt.value = params.get('attempt') ?? '';
      return;
    }
  }
  gameBook.value = books.find((book) => book.id === params.get('book'))?.id ?? profile.value.schoolLesson ?? 'garden';
  if (!gameBook.value) gameBook.value = 'garden';
  gameLevel.value = params.get('level') === 'challenge' ? 'challenge' : 'easy';
  if (path?.startsWith('/games/') && ['listen-word', 'sentence', 'story-order', 'word-garden'].includes(path.slice(7))) {
    activeTask.value = null;
    activeGame.value = path.slice(7) as GameId;
    page.value = 'games';
    return;
  }
  if (path?.startsWith('/games/')) {
    const matchedGameBook = books.find((book) => book.id === path.slice(7));
    if (matchedGameBook) {
      activeTask.value = null;
      gameBook.value = matchedGameBook.id;
      page.value = 'games';
      return;
    }
  }
  const kind = path?.startsWith('/tasks/') ? path.slice(7) : '';
  if (['listen', 'read', 'speak', 'words'].includes(kind)) {
    page.value = params.get('from') === 'reading' ? 'reading' : params.get('from') === 'curriculum' ? 'curriculum' : 'today';
    selectedBook.value = books.find((book) => book.id === params.get('book')) ?? featuredBook.value;
    activeTask.value = kind as TaskKind;
  } else {
    activeTask.value = null;
    if (path === '/lab') {
      const tab = params.get('tab');
      labInitialMode.value =
        tab === 'grammar'
          ? 'grammar'
          : tab === 'reading'
            ? 'reading'
            : tab === 'writing'
              ? 'writing'
              : 'phonics';
      labInitialGrammarSubMode.value =
        params.get('sub') === 'word-forms' ? 'word-forms' : 'context';
    }
    if (path === '/listening-mock') {
      const rawScope = params.get('scope');
      listeningMockInitialScope.value =
        rawScope === '4A' || rawScope === '4B' || rawScope === '4A+4B' || rawScope === '5A' || rawScope === '5B'
          ? rawScope
          : undefined;
    }
    page.value = ['today', 'reading', 'vocab', 'growth', 'parent', 'games', 'curriculum', 'review', 'lab', 'listening-mock'].includes(path?.slice(1) ?? '')
      ? (path!.slice(1) as Page)
      : 'today';
  }
}

/* ==================== v12 三端共享护眼时长限额与睡前休眠锁 ==================== */
const screenGuardChildKey = computed(() => account.child.value?.id || 'guest');
const screenGuardConfig = ref<ScreenGuardConfig>(readScreenGuardConfig(screenGuardChildKey.value));
const screenGuardStatus = ref<ScreenGuardStatus>(
  evaluateScreenGuard(
    screenGuardConfig.value,
    readDailyUsageSeconds(screenGuardChildKey.value),
    new Date(),
    readTemporaryUnlockUntil(screenGuardChildKey.value)
  )
);
const guardUnlockExpanded = ref(false);
const guardUnlockInput = ref('');
const guardUnlockError = ref('');
const guardQuizA = ref(14);
const guardQuizB = ref(6);

const hasGuardPin = computed(() => /^\d{4}$/.test((screenGuardConfig.value.unlockPin ?? '').trim()));

function rollGuardQuiz() {
  guardQuizA.value = 12 + Math.floor(Math.random() * 17);
  guardQuizB.value = 3 + Math.floor(Math.random() * 6);
}

function refreshScreenGuardState() {
  const childKey = screenGuardChildKey.value;
  const latestCfg = readScreenGuardConfig(childKey);
  screenGuardConfig.value = latestCfg;
  const usedSec = readDailyUsageSeconds(childKey);
  const unlockUntil = readTemporaryUnlockUntil(childKey);
  screenGuardStatus.value = evaluateScreenGuard(latestCfg, usedSec, new Date(), unlockUntil);
}

function toggleGuardUnlockForm() {
  guardUnlockExpanded.value = !guardUnlockExpanded.value;
  guardUnlockInput.value = '';
  guardUnlockError.value = '';
  if (guardUnlockExpanded.value && !hasGuardPin.value) {
    rollGuardQuiz();
  }
}

function submitGuardUnlock() {
  const pin = (screenGuardConfig.value.unlockPin ?? '').trim();
  const answer = guardUnlockInput.value.trim();
  if (hasGuardPin.value) {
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
  refreshScreenGuardState();
  showToast('家长已验证解锁，本次将临时放行 15 分钟。', 'success');
}

const showScreenGuardOverlay = computed(
  () => account.authenticated.value && screenGuardStatus.value.locked
);

function pauseAllPlayingAudio() {
  if (typeof document !== 'undefined') {
    document.querySelectorAll('audio').forEach((el) => {
      try {
        el.pause();
      } catch {
        // 忽略音频暂停异常
      }
    });
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // 忽略语音清理异常
    }
  }
}

function handleGuardVisibilityChange() {
  if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
    refreshScreenGuardState();
  }
}

let crossPageSyncTimer: ReturnType<typeof setTimeout> | undefined;
let eyeCareScheduleTimer: ReturnType<typeof setInterval> | undefined;
let screenGuardInterval: ReturnType<typeof setInterval> | undefined;
let unsubscribeEyeCare: (() => void) | undefined;
let unsubscribeReadSize: (() => void) | undefined;
let unsubscribeScreenGuard: (() => void) | undefined;

function setupScreenGuardSync() {
  unsubscribeScreenGuard?.();
  unsubscribeScreenGuard = subscribeScreenGuardSync(
    screenGuardChildKey.value,
    refreshScreenGuardState
  );
}

watch(screenGuardChildKey, () => {
  guardUnlockExpanded.value = false;
  guardUnlockInput.value = '';
  guardUnlockError.value = '';
  setupScreenGuardSync();
  refreshScreenGuardState();
});

watch(showScreenGuardOverlay, (locked) => {
  if (locked) {
    radioOpen.value = false;
    pauseAllPlayingAudio();
  }
});

async function syncCrossPageSession() {
  try {
    const prevUserId = account.identity.value.user?.id ?? '';
    const prevChildId = account.child.value?.id ?? '';
    await account.refresh();
    const nextUserId = account.identity.value.user?.id ?? '';
    const nextChildId = account.child.value?.id ?? '';
    if (account.authenticated.value && nextChildId && prevUserId === nextUserId && prevChildId === nextChildId) {
      await refreshState(false);
    }
    void loadHomeOverviewSummary();
  } catch {
    // 异常由 account.serviceError 或 401 重定向处理
  }
}

function scheduleCrossPageSync() {
  clearTimeout(crossPageSyncTimer);
  crossPageSyncTimer = setTimeout(() => {
    void syncCrossPageSession();
  }, 60);
}

function enforceChildFocusPage() {
  if (
    childFocusMode.value &&
    !['today', 'curriculum', 'lab', 'listening-mock'].includes(page.value) &&
    !activeTask.value &&
    !activeQuiz.value
  ) {
    navigate('today');
  }
}

function handlePageShow(event: PageTransitionEvent) {
  if (event.persisted) {
    const latestEyeCare = readSharedEyeCare(EYE_CARE_FALLBACK_KEYS);
    if (latestEyeCare !== null) {
      syncEyeCare(latestEyeCare, false);
    }
    syncReadSize(readSharedReadSize());
    childFocusMode.value = readChildFocusMode();
    enforceChildFocusPage();
    refreshScreenGuardState();
    scheduleCrossPageSync();
  }
}

function handleStorageChange(event: StorageEvent) {
  if (event.key === null) {
    childFocusMode.value = readChildFocusMode();
    enforceChildFocusPage();
    scheduleCrossPageSync();
    return;
  }
  if (event.key === CHILD_FOCUS_MODE_STORAGE_KEY) {
    childFocusMode.value = event.newValue === '1';
    enforceChildFocusPage();
    return;
  }
  if (event.key === ACTIVE_CHILD_KEY) {
    const nextChildId = event.newValue ?? '';
    if (!nextChildId) {
      scheduleCrossPageSync();
      return;
    }
    if (nextChildId !== account.child.value?.id) {
      const known = account.children.value.some((entry) => entry.id === nextChildId);
      if (known) {
        account.selectChild(nextChildId);
      } else {
        scheduleCrossPageSync();
      }
    }
    return;
  }
  if (event.key === CACHED_SESSION_KEY) {
    if (!event.newValue) {
      scheduleCrossPageSync();
      return;
    }
    try {
      const parsed = JSON.parse(event.newValue) as { userId?: string; activeChildId?: string };
      if (
        parsed.userId !== account.identity.value.user?.id ||
        (parsed.activeChildId && parsed.activeChildId !== account.child.value?.id)
      ) {
        scheduleCrossPageSync();
      }
    } catch {
      scheduleCrossPageSync();
    }
  }
}

applyRoute();
onMounted(() => {
  void account.initialize();
  unsubscribeEyeCare = subscribeEyeCareSync(
    (enabled) => syncEyeCare(enabled, false),
    EYE_CARE_FALLBACK_KEYS
  );
  checkAutoEyeCareSchedule();
  if (typeof window !== 'undefined') {
    eyeCareScheduleTimer = setInterval(checkAutoEyeCareSchedule, 60_000);
  }
  unsubscribeReadSize = subscribeReadSizeSync((preset) => syncReadSize(preset));
  setupScreenGuardSync();
  refreshScreenGuardState();
  if (typeof window !== 'undefined') {
    screenGuardInterval = setInterval(() => {
      const visible =
        typeof document === 'undefined' || document.visibilityState === 'visible';
      const childKey = screenGuardChildKey.value;
      const latestCfg = readScreenGuardConfig(childKey);
      screenGuardConfig.value = latestCfg;
      const anyGuardOn = Boolean(latestCfg.enabled || latestCfg.bedtimeEnabled);
      if (account.authenticated.value && visible && anyGuardOn && !screenGuardStatus.value.locked) {
        addDailyUsageSeconds(childKey, 15);
      }
      refreshScreenGuardState();
    }, 15_000);
  }
  window.addEventListener('pageshow', handlePageShow);
  window.addEventListener('storage', handleStorageChange);
  document.addEventListener('visibilitychange', handleGuardVisibilityChange);
  document.addEventListener('click', handleDocumentClick);
  document.addEventListener('keydown', handleDocumentKeydown);
});
window.addEventListener('hashchange', applyRoute);
onBeforeUnmount(() => {
  clearTimeout(toastTimer);
  clearTimeout(crossPageSyncTimer);
  if (eyeCareScheduleTimer) clearInterval(eyeCareScheduleTimer);
  if (screenGuardInterval) clearInterval(screenGuardInterval);
  unsubscribeEyeCare?.();
  unsubscribeReadSize?.();
  unsubscribeScreenGuard?.();
  window.removeEventListener('hashchange', applyRoute);
  window.removeEventListener('pageshow', handlePageShow);
  window.removeEventListener('storage', handleStorageChange);
  document.removeEventListener('visibilitychange', handleGuardVisibilityChange);
  document.removeEventListener('click', handleDocumentClick);
  document.removeEventListener('keydown', handleDocumentKeydown);
});
</script>

<template>
  <div
    class="app-shell"
    :inert="showScreenGuardOverlay"
    :style="trailArtStyle"
    :class="{
      'home-view': page === 'today' && !activeTask,
      'focus-view': !!activeTask || !!activeGame || !!activeQuiz || page === 'review' || page === 'listening-mock',
      'is-child-focus-mode': childFocusMode
    }"
  >
    <header class="app-header">
      <div class="os-header-left">
        <a
          class="star-home-btn is-compact-icon"
          href="/?tab=english"
          aria-label="回到羊驼桌面"
        >
          <Home :size="18" aria-hidden="true" />
          <span class="star-home-label">羊驼桌面</span>
        </a>
      </div>
      <div class="os-header-center">
        <button type="button" class="brand" aria-label="返回羊驼英语首页" @click="navigate('today')">
          <span class="brand-mark"><Leaf :size="18" aria-hidden="true" /></span>
          <span>羊驼英语</span>
        </button>
      </div>
      <div class="os-header-right">
        <div v-if="!childFocusMode" ref="starPopoverRef" class="os-star-wrap">
          <button
            type="button"
            class="os-star-btn"
            data-star-badge
            :aria-expanded="starPopoverOpen"
            aria-haspopup="dialog"
            :aria-label="
              unifiedStarsLoaded
                ? `全科总星星 ${displayStars} 颗，点击查看分科明细`
                : `英语星 ${displayStars} 颗，点击查看说明`
            "
            @click="toggleStarPopover"
          >
            <span aria-hidden="true">⭐</span>
            <span class="os-star-count">{{ displayStars }}</span>
            <span v-if="!unifiedStarsLoaded" class="os-star-fallback-tag">英语星</span>
          </button>
          <div
            v-if="starPopoverOpen"
            class="star-breakdown-popover os-star-popover"
            role="dialog"
            aria-label="星星账本分科明细"
          >
            <div class="star-breakdown-head">
              <h3 class="star-breakdown-title">
                {{ unifiedStarsLoaded ? '全科星星账本' : '英语星统计' }}
              </h3>
              <span class="star-breakdown-total">{{ displayStars }} ★</span>
            </div>
            <div v-if="unifiedStarsLoaded" class="star-breakdown-list">
              <div v-for="row in starBreakdownRows" :key="row.key" class="star-breakdown-row">
                <div class="star-breakdown-meta">
                  <span>{{ row.label }}</span>
                  <span class="star-breakdown-val">{{ row.value }} ★</span>
                </div>
                <div class="star-breakdown-track" aria-hidden="true">
                  <div class="star-breakdown-fill" :class="row.cls" :style="{ width: row.width }" />
                </div>
              </div>
            </div>
            <div v-else class="os-star-fallback-note">
              <p>当前展示英语学习星星，联网同步家庭档案后可查看全科总星。</p>
              <button
                v-if="account.authenticated.value"
                type="button"
                class="text-button"
                @click="refreshUnifiedStars()"
              >
                重新同步全科星
              </button>
            </div>
            <button type="button" class="text-button os-star-close-btn" @click="closeStarPopover">
              收起
            </button>
          </div>
        </div>
        <FocusTimerWidget :child-id="account.child.value?.id || ''" />
        <button
          type="button"
          class="os-radio-btn"
          aria-label="打开免看屏磨耳朵连播电台"
          @click="openListeningRadio('all')"
        >
          <Headphones :size="16" aria-hidden="true" />
          <span>磨耳朵</span>
        </button>
        <button
          type="button"
          class="os-focus-btn"
          :class="{ active: childFocusMode }"
          :aria-pressed="childFocusMode"
          aria-label="切换孩子极简专注模式"
          @click="toggleChildFocusMode"
        >
          <span aria-hidden="true">🧸</span>
          <span>专注</span>
        </button>
        <button
          type="button"
          class="os-eye-btn"
          :class="{ active: eyeCare }"
          :aria-pressed="eyeCare"
          @click="toggleEyeCare"
        >
          <span aria-hidden="true">🌿</span>
          <span>护眼</span>
        </button>
      </div>
    </header>

    <div
      v-if="!activeTask && !activeGame && !activeQuiz && page !== 'review' && page !== 'listening-mock'"
      class="english-subnav"
    >
      <nav class="desktop-nav" aria-label="主导航">
        <button
          v-for="item in visibleNav"
          :key="item.id"
          type="button"
          :class="{ active: page === item.id }"
          :aria-current="page === item.id ? 'page' : undefined"
          @click="navigate(item.id)"
        >
          <component :is="item.icon" :size="17" aria-hidden="true" />
          <span>{{ item.label }}</span>
          <span v-if="item.id === 'vocab' && vocabSummary.total" class="nav-count-badge">
            {{ vocabSummary.total }}
          </span>
        </button>
      </nav>
      <button
        v-if="!childFocusMode"
        type="button"
        class="parent-button"
        :class="{ active: page === 'parent' }"
        @click="navigate('parent')"
      >
        <Users :size="17" aria-hidden="true" />
        <span>计划与账号</span>
      </button>
    </div>

    <main>
      <div
        v-if="childFocusMode"
        class="child-focus-banner"
        role="status"
      >
        <span>🧸 已同步羊驼专注桌面 · 聚焦今日学习、校内课本与语音练兵</span>
        <button type="button" class="text-button" @click="toggleChildFocusMode">退出专注</button>
      </div>

      <div
        v-if="account.authenticated.value && !childFocusMode && !activeTask && !activeGame && !activeQuiz && page !== 'review' && page !== 'listening-mock'"
        class="account-banner"
      >
        <span>
          {{ account.family.value?.name || account.identity.value.user?.nickname }}
          {{ account.child.value ? ' · ' + account.child.value.name : '' }}
        </span>
        <div class="account-banner-actions">
          <button type="button" class="text-button" @click="navigate('parent')">切换孩子 / 计划</button>
          <button type="button" class="text-button" @click="account.logout()">退出登录</button>
        </div>
      </div>

      <DailyJourney
        v-if="journey && account.child.value"
        :step="activeQuiz ? 2 : page === 'review' ? 3 : activeTask === 'read' ? 1 : 0"
      />

      <section
        v-if="account.ready.value && account.serviceError.value && !account.authenticated.value"
        class="star-error-state account-error-card"
        role="alert"
      >
        <strong>网络打了个盹，暂时连不上英语档案</strong>
        <p>{{ account.serviceError.value }}</p>
        <p>可能是正在短暂维护或网络断开，休息两秒再试一次就好。</p>
        <div class="star-error-actions">
          <button
            type="button"
            class="button"
            :disabled="account.loading.value"
            @click="retryAccountConnection"
          >
            {{ account.loading.value ? '正在重试…' : '重试' }}
          </button>
          <a class="star-home-btn" href="/?tab=english" aria-label="回到羊驼桌面">
            <Home :size="18" aria-hidden="true" />
            <span>羊驼桌面</span>
          </a>
        </div>
      </section>

      <section
        v-else-if="!account.ready.value || !account.authenticated.value || (account.child.value && !cloudReady && page !== 'parent')"
        class="app-loading-skeleton"
        role="status"
        aria-live="polite"
      >
        <span class="star-sr-only">正在打开英语档案…</span>
        <div class="star-skeleton app-skeleton-hero" />
        <div class="app-skeleton-grid">
          <div class="star-skeleton app-skeleton-card" />
          <div class="star-skeleton app-skeleton-card" />
          <div class="star-skeleton app-skeleton-card" />
        </div>
      </section>

      <template v-else-if="page === 'parent' || !account.child.value">
        <AccountPanel @selected="accountSelected" />
        <ParentPanel
          v-if="account.child.value && cloudReady"
          :key="account.child.value.id"
          :tasks="tasks"
          :records="records"
          :profile="profile"
          cloud
          :save-plan="savePlan"
          @review="navigate('review')"
          @quiz="openQuiz"
          @study="startChapterTask"
        />
      </template>

      <template v-else-if="page === 'review'">
        <button type="button" class="star-back-btn" @click="navigate('curriculum')">
          <span aria-hidden="true">‹</span>
          <span>返回校内课程</span>
        </button>
        <LearningOverview
          mode="review"
          :daily-flow="journey"
          :vocab-due-count="vocabSummary.dueToday"
          @done="navigate('today')"
          @open-vocab="openVocabReview('due')"
        />
      </template>

      <QuizPage
        v-else-if="activeQuiz"
        :key="activeQuiz + quizAttempt + account.child.value.id"
        :lesson-id="activeQuiz"
        :attempt-id="quizAttempt"
        :daily-flow="journey"
        @advance="dailyReview"
        @close="navigate('curriculum')"
        @open="reopenQuiz"
        @submitted="handleQuizSubmitted"
      />

      <CurriculumPage
        v-else-if="page === 'curriculum' && !activeTask"
        :next-action="chapterNext"
        :lesson-records="lessonRecords"
        :selected="profile.schoolLesson ?? ''"
        :saving="saving"
        :select-chapter="selectChapter"
        :vocab-items="vocabBox"
        @daily="startDaily"
        @study="startChapterTask"
        @games="openChapterGames"
        @quiz="openQuiz"
        @review="navigate('review')"
        @toggle-vocab="handleToggleVocab"
        @open-radio="openListeningRadio"
        @open-listening-mock="(scope) => openListeningMock(scope, 'curriculum')"
      />

      <GamePage
        v-else-if="page === 'games'"
        :key="(activeGame ?? 'lobby') + gameBook + gameLevel + account.child.value.id"
        :game-id="activeGame"
        :book-id="gameBook"
        :level="gameLevel"
        :grade="profile.grade"
        :today-games="todayGames"
        :saving="saving"
        :save-game="handleFinishGame"
        @open="startGame"
        @close="navigate('games')"
      />

      <LearningPage
        v-else-if="activeTask"
        :key="activeTask + selectedBook.id + account.child.value.id"
        :next-label="journey ? (activeTask === 'listen' ? '保存，继续阅读' : isQuizSupported(selectedBook) ? '保存，进入测验' : '保存，去玩本课游戏') : undefined"
        :kind="activeTask"
        :grade="profile.grade"
        :book="selectedBook"
        :done="lessonDone(selectedBook.id).includes(activeTask)"
        :reward-available="!today.completed.includes(activeTask)"
        :expressions="today.expressions"
        :saving="saving"
        :submit-error="storageError"
        :draft-scope="account.child.value.id"
        :return-label="page === 'reading' ? '阅读书架' : page === 'curriculum' ? '校内课程' : '首页'"
        :vocab-items="vocabBox"
        @close="navigate(page)"
        @finish="completeTask"
        @quiz="openQuiz"
        @toggle-vocab="handleToggleVocab"
      />

      <VocabFlashcards
        v-else-if="page === 'vocab'"
        :key="account.child.value?.id || 'none'"
        :items="vocabBox"
        :saving="vocabSaving"
        :sync-hint="vocabSyncNotice"
        :initial-filter="vocabInitialFilter"
        :today-date="currentDate"
        :child-name="account.child.value?.name"
        @add="handleAddCustomVocab"
        @toggle-mastered="handleToggleVocabMastered"
        @review-result="handleVocabReviewResult"
        @remove="handleDeleteVocab"
        @go-reading="navigate('reading')"
        @back="navigate('today')"
      />

      <PhonicsGrammarLab
        v-else-if="page === 'lab'"
        :key="account.child.value?.id || 'guest'"
        :vocab-items="vocabBox"
        :initial-mode="labInitialMode"
        :initial-grammar-sub-mode="labInitialGrammarSubMode"
        :child-id="account.child.value?.id || ''"
        :child-name="account.child.value?.name || ''"
        @toggle-vocab="handleToggleVocab"
        @open-listening-mock="openListeningMock(undefined, 'lab')"
        @back="navigate('today')"
      />

      <EnglishListeningMockPage
        v-else-if="page === 'listening-mock'"
        :key="(account.child.value?.id || 'guest') + '-' + (listeningMockInitialScope || 'default')"
        :child-id="account.child.value?.id || ''"
        :child-name="account.child.value?.name || ''"
        :school-lesson="profile.schoolLesson ?? ''"
        :initial-scope="listeningMockInitialScope"
        :vocab-items="vocabBox"
        @toggle-vocab="handleToggleVocab"
        @back="navigate(listeningMockReturnPage)"
      />

      <template v-else-if="page === 'today'">
        <section class="hero home-hero-compact">
          <div class="hero-copy">
            <span class="hero-eyebrow-pill">
              {{ dateLabel }} · {{ profile.grade }} 年级 · 每日约 {{ totalMinutes }} 分钟 ·
              <span aria-hidden="true">⭐</span>
              <span>{{ unifiedStarsLoaded ? '全科星' : '英语星' }} {{ displayStars }}</span>
            </span>
            <h1>
              {{
                featuredBook.unit
                  ? `${bookTermLabel(featuredBook)} U${featuredBook.unit} · L${featuredBook.lesson} ${featuredBook.title}`
                  : '每天一小步，英语更进一步'
              }}
            </h1>
            <p>
              {{
                featuredBook.unit
                  ? `${featuredBook.subtitle} · ${featuredBook.description}`
                  : '听一个故事，读一本书，积累你的个人生词闪卡。'
              }}
            </p>
            <div class="hero-actions">
              <button type="button" class="button hero-primary-cta" :disabled="dailyStarting" @click="startDaily()">
                <Sparkles :size="17" aria-hidden="true" />
                <span>{{ dailyStarting ? '正在安排…' : dailyLabel }}</span>
              </button>
              <button type="button" class="button secondary" @click="navigate('curriculum')">
                {{ featuredBook.unit ? '切换章节' : '选择章节' }}
              </button>
            </div>
          </div>
          <img
            class="island-art"
            :src="islandArtSrc"
            alt="小狐狸在开满花的学习岛上读书，身后是树屋和蓝色海洋"
          />
        </section>

        <section
          v-if="vocabSummary.dueToday > 0 && !childFocusMode"
          class="panel vocab-due-banner"
          aria-label="今日待巩固生词快捷入口"
        >
          <div class="vocab-due-banner-copy">
            <span class="vocab-due-banner-eyebrow">艾宾浩斯间隔复习 · 每日 2 分钟</span>
            <h2>🔥 今日待巩固 {{ vocabSummary.dueToday }} 个生词</h2>
            <p>按 1 / 2 / 4 / 7 / 15 天节奏复习到期词卡，记牢更轻松。</p>
          </div>
          <button
            type="button"
            class="button vocab-due-banner-cta"
            @click="openVocabReview('due')"
          >
            立即复习生词 →
          </button>
        </section>

        <section class="home-focus-strip" aria-label="首屏核心学习入口">
          <article class="panel home-focus-card is-action">
            <span class="focus-card-eyebrow">今日推荐行动 · {{ lessonDone(featuredBook.id).length }}/4 项</span>
            <h2>{{ featuredBook.unit ? featuredBook.subtitle : featuredBook.title }}</h2>
            <p>按「听音频 → 读原页 → 做测验」顺序完成今日打卡。</p>
            <button
              type="button"
              class="button"
              @click="startTask(lessonDone(featuredBook.id).includes('listen') ? 'read' : 'listen')"
            >
              {{ lessonDone(featuredBook.id).includes('listen') ? '继续读与练' : '去听本课音频' }}
            </button>
          </article>

          <article class="panel home-focus-card is-review">
            <span class="focus-card-eyebrow">到期测验复习 · {{ homeOverview.currentLessonStatus }}</span>
            <h2>
              {{
                homeOverview.due > 0
                  ? `${homeOverview.due} 题到期复习`
                  : homeOverview.pendingCount > 0
                    ? `${homeOverview.pendingCount} 题待到点巩固`
                    : '错题记忆很稳固'
              }}
            </h2>
            <p>
              {{
                homeOverview.currentLessonScore !== null
                  ? `本课最近测验 ${homeOverview.currentLessonScore} 分，按 1 / 3 / 7 天巩固`
                  : '完成本课听读与测验后，错题会自动安排间隔复习'
              }}
            </p>
            <button
              type="button"
              class="button secondary"
              @click="homeOverview.due > 0 ? navigate('review') : featuredBook.unit ? (isQuizSupported(featuredBook) ? openQuiz(featuredBook.id) : openChapterGames(featuredBook.id)) : navigate('curriculum')"
            >
              {{ homeOverview.due > 0 ? '立即去复习 →' : featuredBook.unit ? (isQuizSupported(featuredBook) ? '进入本课测验 →' : '玩本课小游戏 →') : '选课去练习 →' }}
            </button>
          </article>

          <article class="panel home-focus-card is-vocab">
            <span class="focus-card-eyebrow">我的生词宝盒 · 闪卡自测</span>
            <h2>
              {{ vocabSummary.total > 0 ? `${vocabSummary.total} 张个人词卡` : '开启个人生词宝盒' }}
            </h2>
            <p>
              {{
                vocabSummary.dueToday > 0
                  ? `今日待巩固 ${vocabSummary.dueToday} 张 · 已掌握 ${vocabSummary.mastered} 张`
                  : vocabSummary.total > 0
                    ? `待巩固 ${vocabSummary.pending} 张 · 已掌握 ${vocabSummary.mastered} 张`
                    : '收藏课本与绘本重点词句，支持听音猜义与看中想英'
              }}
            </p>
            <button
              type="button"
              class="button"
              @click="openVocabReview(vocabSummary.dueToday > 0 ? 'due' : undefined)"
            >
              {{ vocabSummary.dueToday > 0 ? '去复习到期生词 →' : '打开闪卡宝盒 →' }}
            </button>
          </article>
        </section>

        <div class="content-grid">
          <TaskList :tasks="tasks" :completed="lessonDone(featuredBook.id)" @start="startTask" />
          <BookFeature
            :book="featuredBook"
            :stars="displayStars"
            :star-label="unifiedStarsLoaded ? '颗全科星星' : '颗英语星'"
            show-reward
            @read="startTask('read')"
            @rewards="navigate('growth')"
          />
        </div>

        <div v-if="!childFocusMode" class="home-extend-grid">
          <section class="home-games panel home-extend-card">
            <span class="home-game-icon" aria-hidden="true">🌱</span>
            <div>
              <h2>英语游戏乐园</h2>
              <p>{{ todayGames.length ? `今天已完成 ${todayGames.length} 局游戏，继续探索也很棒。` : '四个英语小游戏，任选一个完成得 10 颗星星。' }}</p>
            </div>
            <button type="button" class="button secondary" @click="openChapterGames(featuredBook.id)">
              去玩一局 →
            </button>
          </section>

          <section class="panel home-extend-card is-shelf">
            <span class="home-game-icon" aria-hidden="true">📚</span>
            <div>
              <h2>分级绘本书架</h2>
              <p>收录 {{ originalReaderBooks.length }} 本 Level 1–6 逐词高亮绘本，随读随收重点词句。</p>
            </div>
            <button type="button" class="button secondary" @click="navigate('reading')">
              去逛书架 →
            </button>
          </section>

          <section class="panel home-extend-card is-lab">
            <span class="home-game-icon" aria-hidden="true">🔤</span>
            <div>
              <h2>拼读 · 词形 · 阅读 &amp; 写话</h2>
              <p>12 组自然拼读 + 48 题词汇闯关 + 四年级词形变化 60 题 + 12 篇考场阅读 + 8 大高频英语写话。</p>
            </div>
            <div class="home-extend-actions is-quad">
              <button type="button" class="button secondary" @click="openLabTab('phonics')">
                拼读语法 →
              </button>
              <button type="button" class="button" @click="openLabTab('grammar', 'word-forms')">
                ✨ 词形 60 题 →
              </button>
              <button type="button" class="button secondary" @click="openLabTab('reading')">
                📖 考场阅读 →
              </button>
              <button type="button" class="button secondary" @click="openLabTab('writing')">
                ✍️ 写话工坊 →
              </button>
            </div>
          </section>

          <section class="panel home-extend-card is-radio">
            <span class="home-game-icon" aria-hidden="true">🎧</span>
            <div>
              <h2>磨耳朵电台 &amp; 听力模拟小测</h2>
              <p>76 首真音频免看屏连播 + 4A/4B 跨单元 10 题考场听力模拟（自动连播 2 遍）。</p>
            </div>
            <div class="home-extend-actions">
              <button type="button" class="button" @click="openListeningMock(undefined, 'today')">
                🎯 听力模考 →
              </button>
              <button type="button" class="button secondary" @click="openListeningRadio('all')">
                🎧 磨耳朵电台 →
              </button>
            </div>
          </section>
        </div>
      </template>

      <template v-else-if="page === 'reading'">
        <section class="page-heading">
          <h1>发现下一个故事</h1>
          <p>读懂一点，再试着用自己的话讲出来。</p>
        </section>
        <div class="reading-context">
          <BookOpen :size="20" aria-hidden="true" />
          <div>
            <strong>{{ profile.readingSeries || '尚未选择阅读体系' }}{{ profile.readingLevel ? ' · ' + profile.readingLevel : '' }}</strong>
            <p>下方为 {{ originalReaderBooks.length }} 本逐词高亮分级绘本（Level 1 – Level 6）；牛津阅读树书目可从官方书库选择。</p>
          </div>
        </div>
        <section class="reading-v11-strip" aria-label="阅读专项与磨耳朵电台入口">
          <article class="panel reading-v11-card is-exam">
            <div>
              <span class="focus-card-eyebrow">五年级考场专项 · 8 篇 32 题</span>
              <h2>📖 考场英语阅读理解微练</h2>
              <p>四下冲刺到五上衔接真题风短文，2 道判断 + 2 道细节选择，提交后高亮原文定位依据。</p>
            </div>
            <button type="button" class="button" @click="openLabTab('reading')">
              进入考场阅读微练 →
            </button>
          </article>
          <article class="panel reading-v11-card is-radio">
            <div>
              <span class="focus-card-eyebrow">免看屏护眼 · 76 首真音频</span>
              <h2>🎧 绘本 &amp; 课本磨耳朵电台</h2>
              <p>支持 4A / 4B / 5A / 5B / 12 本绘本顺序连播、慢速倍速、熄屏省眼与睡眠定时自动停。</p>
            </div>
            <button type="button" class="button secondary" @click="openListeningRadio('readers')">
              打开磨耳朵电台 →
            </button>
          </article>
        </section>
        <section class="panel">
          <h2>牛津阅读树 · 官方书库</h2>
          <p>Oxford Owl 提供部分牛津阅读树电子书，需要在官方平台注册或登录。</p>
          <a
            class="button secondary"
            href="https://www.oxfordowl.co.uk/for-home/library-page?series=Oxford+Reading+Tree&amp;type=book&amp;view=details"
            target="_blank"
            rel="noopener noreferrer"
          >打开 Oxford Owl 官方书库 ↗</a>
          <p class="footnote">将在新页面打开，外部阅读进度暂不自动同步。年级与阅读级别分别记录。</p>
        </section>
        <div class="shelf-filter-bar" role="group" aria-label="按阅读等级筛选绘本">
          <button
            v-for="item in shelfFilters"
            :key="item.id"
            type="button"
            class="shelf-filter-btn"
            :class="{ active: shelfBand === item.id }"
            :aria-pressed="shelfBand === item.id"
            @click="shelfBand = item.id"
          >
            {{ item.label }}（{{ item.count }}）
          </button>
        </div>
        <div class="book-grid">
          <BookFeature
            v-for="book in filteredReaderBooks"
            :key="book.id"
            :book="book"
            show-quick-actions
            :completed-kinds="readerHistory(book.id)"
            @listen="startTask('listen', book)"
            @speak="startTask('speak', book)"
            @words="startTask('words', book)"
            @games="openChapterGames(book.id)"
          />
        </div>
      </template>

      <template v-else-if="page === 'growth'">
        <section class="page-heading">
          <h1>每一点努力，都算数</h1>
          <p>看看你已经走过的路，也为下一次探索留一点期待。</p>
        </section>
        <LearningOverview
          mode="report"
          :vocab-due-count="vocabSummary.dueToday"
          @quiz="openQuiz"
          @study="startChapterTask"
          @review="navigate('review')"
          @open-vocab="openVocabReview('due')"
        />
        <div class="growth-summary">
          <Star :size="44" class="gold-star" aria-hidden="true" />
          <div>
            <strong>{{ displayStars }} {{ unifiedStarsLoaded ? '颗全科星星' : '颗英语星' }}</strong>
            <p>
              <template v-if="unifiedStarsLoaded">英语学习 {{ totalStars }} 颗 · </template>
              累计 {{ records.filter((r) => r.completed.length > 0).length }} 个学习日 ·
              {{ records.reduce((sum, r) => sum + r.completed.length, 0) }} 个已完成任务
            </p>
          </div>
        </div>
        <div class="content-grid">
          <section class="panel">
            <h2>我的学习足迹</h2>
            <div v-if="!records.length" class="star-empty-state">
              <BookOpen :size="44" class="star-empty-icon" aria-hidden="true" />
              <p>你的第一个故事正在等你，完成今天的小任务就能点亮第一天。</p>
              <button type="button" class="button" @click="navigate('today')">去开始今日任务</button>
            </div>
            <ul v-else class="record-list">
              <li v-for="record in [...records].reverse()" :key="record.date">
                <strong>{{ record.date }}</strong>
                <span>{{ record.completed.length }}/4 项完成</span>
                <p v-if="record.expressions">{{ record.expressions }}</p>
              </li>
            </ul>
          </section>
          <section class="panel">
            <h2>游戏足迹</h2>
            <div v-if="!gameRecords.length" class="star-empty-state">
              <Gamepad2 :size="44" class="star-empty-icon" aria-hidden="true" />
              <p>四个英语小游戏在等你，完成一局就能点亮游戏日。</p>
              <button type="button" class="button secondary" @click="navigate('games')">去玩一局游戏</button>
            </div>
            <ul v-else class="record-list">
              <li v-for="record in [...gameRecords].reverse()" :key="record.date">
                <strong>{{ record.date }}</strong>
                <span>{{ record.games.length }} 个游戏 · 10 颗星星</span>
              </li>
            </ul>
          </section>
        </div>
        <div class="content-grid">
          <section class="panel">
            <h2>奖励小铺</h2>
            <div class="star-empty-state">
              <Sparkles :size="44" class="star-empty-icon" aria-hidden="true" />
              <p>期待一个小奖励？和爸爸妈妈一起约定星星目标吧。</p>
              <button type="button" class="button secondary" @click="navigate('parent')">查看计划与账号</button>
            </div>
            <p class="muted">奖品设置与兑换尚未开放。星星依据服务器学习记录统计。</p>
          </section>
        </div>
      </template>

      <div v-if="storageError" class="star-error-state inline-error-state" role="alert">
        <strong>网络打了个盹，学习记录还没同步完</strong>
        <p>{{ storageError }}</p>
        <div class="star-error-actions">
          <button type="button" class="button" @click="refreshState(false)">重试</button>
          <a class="star-home-btn" href="/?tab=english" aria-label="回到羊驼桌面">
            <Home :size="18" aria-hidden="true" />
            <span>羊驼桌面</span>
          </a>
        </div>
      </div>
      <footer v-if="!childFocusMode" class="app-footer">家庭学习记录由服务器保存 · 与羊驼学习机全科同步</footer>
    </main>

    <nav v-if="!activeTask && !activeGame && !activeQuiz && page !== 'review' && page !== 'listening-mock'" class="mobile-nav" aria-label="手机主导航">
      <button
        v-for="item in visibleNav"
        :key="item.id"
        type="button"
        :class="{ active: page === item.id }"
        :aria-current="page === item.id ? 'page' : undefined"
        @click="navigate(item.id)"
      >
        <component :is="item.icon" :size="20" aria-hidden="true" />
        <span>{{ item.short }}</span>
      </button>
    </nav>

    <button
      v-if="!activeTask && !activeGame && !activeQuiz && page !== 'review' && page !== 'listening-mock'"
      type="button"
      class="mobile-radio-fab"
      aria-label="打开免看屏磨耳朵连播电台"
      @click="openListeningRadio('all')"
    >
      <Headphones :size="18" aria-hidden="true" />
      <span>磨耳朵</span>
    </button>

    <ListeningRadioModal
      v-if="radioLoaded"
      :open="radioOpen"
      :initial-channel="radioChannel"
      :child-id="account.child.value?.id || ''"
      @close="closeListeningRadio"
    />

    <div
      v-if="toast"
      class="star-toast"
      :class="toastTone ? 'is-' + toastTone : ''"
      role="status"
      aria-live="polite"
    >
      {{ toast }}
    </div>
  </div>

  <!-- v12 三端共享护眼休眠锁遮罩（与主学习机视觉及解锁体验一致） -->
  <div
    v-if="showScreenGuardOverlay"
    class="v11-guard-backdrop"
    role="dialog"
    aria-modal="true"
    aria-labelledby="v12-en-guard-title"
  >
    <div class="v11-guard-card">
      <div class="v11-guard-moon" aria-hidden="true">🌙</div>
      <h2 id="v12-en-guard-title">小羊驼提醒：先让眼睛休息一下吧</h2>
      <p class="v11-guard-reason">
        <template v-if="screenGuardStatus.reason === 'bedtime'">
          已进入睡前护眼时段（{{ screenGuardConfig.bedtimeStart || '21:30' }}–{{ screenGuardConfig.bedtimeEnd || '06:30' }}）
        </template>
        <template v-else>
          今日已累计学习满 {{ screenGuardStatus.limitMinutes }} 分钟（已用 {{ screenGuardStatus.usedMinutes }} 分钟）
        </template>
      </p>
      <p class="v11-guard-tip">
        英语学习进度已经稳稳存好啦！去喝口水、眺望一下远方的绿植，让眼睛和小脑袋充充电，明天再继续闯关吧～
      </p>

      <button
        type="button"
        class="button secondary v11-guard-toggle-btn"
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
        <label for="v12-en-guard-unlock-input">
          <template v-if="hasGuardPin">
            请输入 4 位家长解锁口令：
          </template>
          <template v-else>
            家长验证心算：<strong>{{ guardQuizA }} × {{ guardQuizB }} = ?</strong>
          </template>
        </label>
        <div class="v11-guard-unlock-row">
          <input
            id="v12-en-guard-unlock-input"
            v-model="guardUnlockInput"
            class="v11-guard-input"
            :type="hasGuardPin ? 'password' : 'text'"
            inputmode="numeric"
            autocomplete="off"
            :placeholder="hasGuardPin ? '输入 4 位口令' : '输入乘积结果'"
          />
          <button type="submit" class="button v11-guard-submit-btn">临时延长 15 分钟</button>
        </div>
        <p v-if="guardUnlockError" class="v11-guard-error" role="alert">
          {{ guardUnlockError }}
        </p>
      </form>
    </div>
  </div>
</template>

<style>
.os-focus-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 38px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1.5px solid rgba(116, 174, 222, 0.34);
  background: rgba(255, 255, 255, 0.92);
  color: var(--star-ink, #1e2d48);
  font-size: 13px;
  font-weight: 800;
  white-space: nowrap;
  cursor: pointer;
}

.os-focus-btn.active {
  background: linear-gradient(135deg, #e4fbf2 0%, #e4f4ff 100%);
  border-color: #0d9488;
  color: #065f46;
}

.child-focus-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 14px;
  padding: 10px 14px;
  border-radius: 16px;
  background: linear-gradient(135deg, #e4fbf2 0%, #edf7ff 100%);
  border: 1.5px solid rgba(13, 148, 136, 0.28);
  color: #065f46;
  font-size: 13px;
  font-weight: 800;
}

body.eye-care .os-focus-btn {
  background: #fcf7eb;
  border-color: rgba(122, 92, 50, 0.26);
  color: #34291d;
}

body.eye-care .os-focus-btn.active,
body.eye-care .child-focus-banner {
  background: #e7efde;
  border-color: #3b5e3f;
  color: #254129;
}

@media (max-width: 599px) {
  .app-header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    row-gap: 8px;
    height: auto;
    min-height: 54px;
    padding-top: 8px;
    padding-bottom: 8px;
  }

  .os-header-left,
  .os-header-center {
    flex: 0 0 auto;
  }

  .os-header-center .brand {
    white-space: nowrap;
  }

  .os-header-right {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 6px;
  }

  .os-focus-btn {
    min-height: 36px;
    padding: 0 10px;
    font-size: 13px;
  }
}

@media (max-width: 480px) {
  .os-header-right {
    width: 100%;
    justify-content: flex-start;
  }
}
</style>
