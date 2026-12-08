<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { BookOpen, ChartNoAxesColumnIncreasing, Home, Leaf, Users, Star, Gamepad2 } from 'lucide-vue-next';
import TaskList from './components/TaskList.vue';
import BookFeature from './components/BookFeature.vue';
import ParentPanel from './components/ParentPanel.vue';
import LearningPage from './components/LearningPage.vue';
import LearningOverview from './components/LearningOverview.vue';
import QuizPage from './components/QuizPage.vue';
import CurriculumPage from './components/CurriculumPage.vue';
import GamePage from './components/GamePage.vue';
import type { GameId, GameLevel } from './games';
import AccountPanel from './components/AccountPanel.vue';
import { account, api } from './account';
import DailyJourney from './components/DailyJourney.vue';
import type { QuizHistory } from './quiz';
import {
  books,
  filterReadersByBand,
  lessonDoneForDate,
  localDate,
  readerHistoryKinds,
  type ShelfLevelFilter,
  type TaskKind,
} from './domain';
import { assetUrl } from './paths';
import { useLearning } from './useLearning';

type Page = 'today' | 'reading' | 'growth' | 'parent' | 'games' | 'curriculum' | 'review';
const page = ref<Page>('today');
const nav = [
  { id: 'curriculum' as const, label: '校内课程', short: '课程', icon: BookOpen },
  { id: 'today' as const, label: '今日任务', short: '今日', icon: Home },
  { id: 'reading' as const, label: '阅读书架', short: '阅读', icon: BookOpen },
  { id: 'growth' as const, label: '成长记录', short: '成长', icon: ChartNoAxesColumnIncreasing },
  { id: 'games' as const, label: '游戏乐园', short: '游戏', icon: Gamepad2 }
];
const {
  tasks,
  records,
  today,
  totalStars,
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
  lessonRecords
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
const featuredBook = computed(() => books.find((book) => book.id === profile.value.schoolLesson) ?? books[0]!);
const dailyLabel = computed(() =>
  lessonDone(featuredBook.value.id).length ? '继续今天的学习' : '开始今天的学习'
);
const toast = ref('');
const SHARED_EYECARE_KEY = 'star-os:eyecare';
const trailArtStyle = { '--trail-art-bg': `url("${assetUrl('/images/learning-trail-v2.webp')}")` };
const islandArtSrc = assetUrl('/images/learning-island-v2.webp');
const eyeCare = ref(false);

function toggleEyeCare() {
  eyeCare.value = !eyeCare.value;
  document.body.classList.toggle('eye-care', eyeCare.value);
  try {
    localStorage.setItem(SHARED_EYECARE_KEY, eyeCare.value ? '1' : '0');
    localStorage.setItem('island-eyecare', eyeCare.value ? '1' : '0');
  } catch {}
}

try {
  const savedEye = localStorage.getItem(SHARED_EYECARE_KEY) ?? localStorage.getItem('island-eyecare');
  if (savedEye === '1') {
    eyeCare.value = true;
    document.body.classList.add('eye-care');
  }
} catch {}

let toastTimer: ReturnType<typeof setTimeout> | undefined;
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
  const sourceHash = window.location.hash;
  try {
    await finish(kind, expressions, selectedBook.value.id);
    if (window.location.hash !== sourceHash) return;
    if (journey.value && selectedBook.value.unit) {
      if (kind === 'listen') dailyTask('read', selectedBook.value.id);
      else if (kind === 'read') openQuiz(selectedBook.value.id, '', true);
      else navigate('today');
    } else navigate(page.value === 'curriculum' ? 'curriculum' : page.value === 'reading' ? 'reading' : 'today');
    toast.value = alreadyDone ? '任务记录已保存' : '完成一个小任务，收获 10 颗星星！';
  } catch (error) {
    storageError.value = error instanceof Error ? error.message : '记录未能保存，请重试。';
    toast.value = storageError.value;
  }
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.value = '';
  }, 3500);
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
    bookId,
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
  }
);

function openQuiz(lessonId: string, attemptId = '', flow = journey.value) {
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
  try {
    const summary = await api<{ lessons: { id: string; testedAt: number | null }[] }>(
      '/english/children/' + childId + '/overview'
    );
    const history = await api<QuizHistory[]>(
      '/english/children/' + childId + '/quizzes?lessonId=' + encodeURIComponent(id)
    );
    if (account.child.value?.id !== childId || window.location.hash !== sourceHash) return;
    const done = lessonDone(id);
    if (!done.includes('listen')) dailyTask('listen', id);
    else if (!done.includes('read')) dailyTask('read', id);
    else {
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
  if (path?.startsWith('/quiz/') && books.some((book) => book.unit && book.id === path.slice(6))) {
    page.value = 'curriculum';
    activeTask.value = null;
    activeQuiz.value = path.slice(6);
    quizAttempt.value = params.get('attempt') ?? '';
    return;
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
  const kind = path?.startsWith('/tasks/') ? path.slice(7) : '';
  if (['listen', 'read', 'speak', 'words'].includes(kind)) {
    page.value = params.get('from') === 'reading' ? 'reading' : params.get('from') === 'curriculum' ? 'curriculum' : 'today';
    selectedBook.value = books.find((book) => book.id === params.get('book')) ?? featuredBook.value;
    activeTask.value = kind as TaskKind;
  } else {
    activeTask.value = null;
    page.value = ['today', 'reading', 'growth', 'parent', 'games', 'curriculum', 'review'].includes(path?.slice(1) ?? '')
      ? (path!.slice(1) as Page)
      : 'today';
  }
}

applyRoute();
onMounted(() => {
  void account.initialize();
});
window.addEventListener('hashchange', applyRoute);
onBeforeUnmount(() => {
  clearTimeout(toastTimer);
  window.removeEventListener('hashchange', applyRoute);
});
</script>

<template>
  <div
    class="app-shell"
    :style="trailArtStyle"
    :class="{
      'home-view': page === 'today' && !activeTask,
      'focus-view': !!activeTask || !!activeGame || !!activeQuiz || page === 'review'
    }"
  >
    <header class="app-header">
      <div class="os-header-left">
        <a class="os-back-portal" href="/?tab=english" aria-label="返回学习机总桌面" title="返回学习机桌面">←</a>
        <button class="brand" aria-label="返回今日任务" @click="navigate('today')">
          <span class="brand-mark"><Leaf :size="20" /></span>英语成长岛
        </button>
      </div>
      <nav v-if="!activeTask && !activeGame && !activeQuiz && page !== 'review'" class="desktop-nav" aria-label="主导航">
        <button
          v-for="item in nav"
          :key="item.id"
          :class="{ active: page === item.id }"
          :aria-current="page === item.id ? 'page' : undefined"
          @click="navigate(item.id)"
        >
          <component :is="item.icon" :size="18" aria-hidden="true" />{{ item.label }}
        </button>
      </nav>
      <div v-if="!activeTask && !activeGame && !activeQuiz && page !== 'review'" class="os-header-right">
        <button
          type="button"
          class="os-eye-btn"
          :class="{ active: eyeCare }"
          :aria-pressed="eyeCare"
          @click="toggleEyeCare"
        >
          🌿 {{ eyeCare ? '护眼开' : '护眼' }}
        </button>
        <button class="parent-button" :class="{ active: page === 'parent' }" @click="navigate('parent')">
          <Users :size="17" /><span>计划与账号</span>
        </button>
      </div>
    </header>

    <main>
      <div v-if="account.authenticated.value && !activeTask && !activeGame && !activeQuiz && page !== 'review'" class="account-banner">
        <span>
          {{ account.family.value?.name || account.identity.value.user?.nickname }}
          {{ account.child.value ? ' · ' + account.child.value.name : '' }}
        </span>
        <div style="display: flex; gap: 12px; align-items: center;">
          <button class="text-button" @click="navigate('parent')">切换孩子 / 计划</button>
          <button class="text-button" @click="account.logout()">退出登录</button>
        </div>
      </div>

      <DailyJourney
        v-if="journey && account.child.value"
        :step="activeQuiz ? 2 : page === 'review' ? 3 : activeTask === 'read' ? 1 : 0"
      />

      <section
        v-if="account.ready.value && account.serviceError.value && !account.authenticated.value"
        class="panel"
        role="alert"
        style="max-width: 560px; margin: 28px auto; display: flex; flex-direction: column; gap: 16px;"
      >
        <h2>暂时无法连接英语云端档案</h2>
        <p class="error-message" style="margin: 0;">{{ account.serviceError.value }}</p>
        <p class="muted">可能正在短暂维护或当前网络断开，请检查网络后重试。</p>
        <div style="display: flex; gap: 12px; flex-wrap: wrap; align-items: center;">
          <button
            type="button"
            class="button"
            :disabled="account.loading.value"
            @click="retryAccountConnection"
          >
            {{ account.loading.value ? '正在重连…' : '重新连接' }}
          </button>
          <a class="button secondary" href="/?tab=english">← 返回学习机桌面</a>
        </div>
      </section>

      <p
        v-else-if="!account.ready.value || !account.authenticated.value || (account.child.value && !cloudReady && page !== 'parent')"
        class="empty-state"
        role="status"
      >
        正在校验统一登录并加载英语档案…
      </p>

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
        />
      </template>

      <template v-else-if="page === 'review'">
        <button class="text-button" @click="navigate('curriculum')">← 返回校内课程</button>
        <LearningOverview mode="review" :daily-flow="journey" @done="navigate('today')" />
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
      />

      <CurriculumPage
        v-else-if="page === 'curriculum' && !activeTask"
        :next-action="chapterNext"
        :lesson-records="lessonRecords"
        :selected="profile.schoolLesson ?? ''"
        :saving="saving"
        :select-chapter="selectChapter"
        @daily="startDaily"
        @study="startChapterTask"
        @games="openChapterGames"
        @quiz="openQuiz"
        @review="navigate('review')"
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
        :save-game="finishGame"
        @open="startGame"
        @close="navigate('games')"
      />

      <LearningPage
        v-else-if="activeTask"
        :key="activeTask + selectedBook.id + account.child.value.id"
        :next-label="journey ? (activeTask === 'listen' ? '保存，继续阅读' : '保存，进入测验') : undefined"
        :kind="activeTask"
        :grade="profile.grade"
        :book="selectedBook"
        :done="lessonDone(selectedBook.id).includes(activeTask)"
        :reward-available="!today.completed.includes(activeTask)"
        :expressions="today.expressions"
        :saving="saving"
        :submit-error="storageError"
        :draft-scope="account.child.value.id"
        :return-label="page === 'reading' ? '阅读书架' : page === 'curriculum' ? '校内课程' : '今日任务'"
        @close="navigate(page)"
        @finish="completeTask"
        @quiz="openQuiz"
      />

      <template v-else-if="page === 'today'">
        <section class="hero">
          <div class="hero-copy">
            <h1>每天一小步，<br class="mobile-break" />英语更进一步</h1>
            <p>听一个故事，读一本书，说说你的发现。</p>
          </div>
          <img
            class="island-art"
            :src="islandArtSrc"
            alt="小狐狸在开满花的学习岛上读书，身后是树屋和蓝色海洋"
          />
        </section>

        <section class="daily-start panel">
          <div>
            <h2>今天，沿着小岛学一圈</h2>
            <p>听课本 → 读原页 → 做测验 → 复习错题，中途离开也能继续。</p>
          </div>
          <button class="button" :disabled="dailyStarting" @click="startDaily()">
            {{ dailyStarting ? '正在安排…' : dailyLabel }}
          </button>
        </section>

        <div class="home-course-map">
          <section class="panel school-entry">
            <div>
              <span class="game-eyebrow">本学期 · WUCHANG SHIYAN 4A</span>
              <h2>
                <span class="desktop-course-title">{{
                  featuredBook.unit
                    ? 'Unit ' + featuredBook.unit + ' · Lesson ' + featuredBook.lesson + ' · ' + featuredBook.title
                    : '本学期 · WUCHANG SHIYAN 4A'
                }}</span>
                <span class="mobile-course-title">{{
                  featuredBook.unit
                    ? 'U' + featuredBook.unit + ' · L' + featuredBook.lesson + ' · ' + featuredBook.subtitle
                    : '本学期英语 · 4A'
                }}</span>
              </h2>
              <p>{{ featuredBook.unit ? featuredBook.description : '四个单元、十六课，按学校进度自由选择。' }}</p>
            </div>
            <button class="button secondary" @click="navigate('curriculum')">
              {{ featuredBook.unit ? '选择 / 切换章节' : '选择学习章节' }}
            </button>
          </section>
          <LearningOverview
            mode="route"
            :lesson-id="profile.schoolLesson"
            @study="startChapterTask"
            @quiz="openQuiz"
            @review="navigate('review')"
          />
        </div>

        <div class="daily-caption">
          <span>{{ dateLabel }} · {{ profile.grade }} 年级</span>
          <span>今天约 {{ totalMinutes }} 分钟</span>
        </div>

        <div class="content-grid">
          <TaskList :tasks="tasks" :completed="lessonDone(featuredBook.id)" @start="startTask" />
          <BookFeature :book="featuredBook" :stars="totalStars" show-reward @read="startTask('read')" @rewards="navigate('growth')" />
        </div>

        <section class="home-games panel">
          <span class="home-game-icon" aria-hidden="true">🌱</span>
          <div>
            <h2>今天，来玩一小局</h2>
            <p>{{ todayGames.length ? '游戏已打卡，继续探索也很棒。' : '四个英语小游戏，任选一个完成得 10 颗星星。' }}</p>
          </div>
          <button class="button secondary" @click="openChapterGames(featuredBook.id)">去游戏乐园 →</button>
        </section>
      </template>

      <template v-else-if="page === 'reading'">
        <section class="page-heading">
          <h1>发现下一个故事</h1>
          <p>读懂一点，再试着用自己的话讲出来。</p>
        </section>
        <div class="reading-context">
          <BookOpen :size="20" />
          <div>
            <strong>{{ profile.readingSeries || '尚未选择阅读体系' }}{{ profile.readingLevel ? ' · ' + profile.readingLevel : '' }}</strong>
            <p>下方为 {{ originalReaderBooks.length }} 本逐词高亮分级绘本（Level 1 – Level 6）；牛津阅读树书目可从官方书库选择。</p>
          </div>
        </div>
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
        <LearningOverview mode="report" @quiz="openQuiz" @review="navigate('review')" />
        <div class="growth-summary">
          <Star :size="44" class="gold-star" />
          <div>
            <strong>{{ totalStars }} 颗星星</strong>
            <p>
              累计 {{ records.filter((r) => r.completed.length > 0).length }} 个学习日 ·
              {{ records.reduce((sum, r) => sum + r.completed.length, 0) }} 个已完成任务
            </p>
          </div>
        </div>
        <div class="content-grid">
          <section class="panel">
            <h2>我的学习足迹</h2>
            <p v-if="!records.length" class="empty-state">你的第一个故事，正在等你。完成今天的任务，点亮第一天。</p>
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
            <p v-if="!gameRecords.length" class="empty-state">完成任意小游戏，点亮一个游戏日。</p>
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
            <p class="empty-state">期待一个小奖励？和家长一起商量吧。</p>
            <p class="muted">奖品设置与兑换尚未开放。星星依据服务器学习记录统计。</p>
          </section>
        </div>
      </template>

      <p v-if="storageError" class="error-message" role="alert">{{ storageError }}</p>
      <footer class="app-footer">家庭学习记录由服务器保存 · 与星屿学习机全科同步</footer>
    </main>

    <nav v-if="!activeTask && !activeGame && !activeQuiz && page !== 'review'" class="mobile-nav" aria-label="手机主导航">
      <button
        v-for="item in nav"
        :key="item.id"
        :class="{ active: page === item.id }"
        :aria-current="page === item.id ? 'page' : undefined"
        @click="navigate(item.id)"
      >
        <component :is="item.icon" :size="22" /><span>{{ item.short }}</span>
      </button>
    </nav>
    <div v-if="toast" class="toast" role="status">{{ toast }}</div>
  </div>
</template>
