<script setup lang="ts">
import { computed, inject, onMounted, ref, watch } from 'vue';
import type { MistakeView, PaperSummary } from '@math/shared';
import { CHILD_FOCUS_MODE_INJECT_KEY } from '../App.vue';
import { request } from '../api/client';
import { listPapers } from '../api/papers';
import SkeletonBlock from '../components/SkeletonBlock.vue';
import { useAuth } from '../stores/auth';
import { computeMistakeDiagnosis } from '../utils/mistakeStats';

const auth = useAuth();
const simpleFocusMode = inject(CHILD_FOCUS_MODE_INJECT_KEY, ref(false));
const showParentExtrasInFocus = ref(false);
const due = ref(0);
const error = ref('');
const loading = ref(true);
const papers = ref<PaperSummary[]>([]);
const recentMistakes = ref<MistakeView[]>([]);

const pendingPapersCount = computed(
  () => papers.value.filter((p) => p.pendingCount > 0).length,
);

const homeDiagnosis = computed(() =>
  computeMistakeDiagnosis(recentMistakes.value),
);

const topTwoReasons = computed(() =>
  homeDiagnosis.value.activeReasons.slice(0, 2),
);

watch(simpleFocusMode, (enabled) => {
  if (!enabled) {
    showParentExtrasInFocus.value = false;
  }
});

let loadSequence = 0;

async function loadPapers() {
  const own = ++loadSequence;
  error.value = '';
  const childQuery = auth.selectedId
    ? `childId=${encodeURIComponent(auth.selectedId)}`
    : '';
  try {
    const [paperRes, dueRes, mistakesResult] = await Promise.all([
      listPapers(auth.selectedId || undefined),
      request<{ items: unknown[] }>(
        `/math/reviews/today${childQuery ? '?' + childQuery : ''}`,
      ),
      request<{ items: MistakeView[] }>(
        `/math/mistakes?page=1${childQuery ? '&' + childQuery : ''}`,
      ).catch(() => ({ items: [] as MistakeView[] })),
    ]);
    if (own !== loadSequence) return;
    papers.value = paperRes.papers;
    due.value = dueRes.items.length;
    recentMistakes.value = Array.isArray(mistakesResult?.items)
      ? mistakesResult.items
      : [];
  } catch (e) {
    if (own === loadSequence) {
      error.value = (e as Error).message;
    }
  }
}

watch(() => auth.selectedId, loadPapers);

onMounted(async () => {
  try {
    await auth.loadChildren();
    await loadPapers();
  } catch (e) {
    error.value = e instanceof Error ? e.message : '加载失败';
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <section class="page-heading mp-hero-banner is-sky">
    <div class="mp-hero-copy">
      <span class="mp-hero-eyebrow">{{
        simpleFocusMode
          ? '羊驼错题本 · 孩子极简专注模式'
          : '羊驼错题本 · 数学整卷精炼'
      }}</span>
      <h1>每一题，都值得弄懂。</h1>
      <p>
        {{
          simpleFocusMode
            ? '先完成今日到期复习，再把卡壳的新错题随手记下来。'
            : '从一张试卷开始，陪孩子看见自己的进步。'
        }}
      </p>
    </div>
    <div class="mp-hero-actions">
      <RouterLink to="/mistakes?quick=1" class="primary-link mp-quick-hero-btn">
        ⚡ 30 秒极速录一题
      </RouterLink>
      <RouterLink
        v-if="!simpleFocusMode"
        to="/papers/new"
        class="secondary-link"
      >
        上传试卷
      </RouterLink>
    </div>
  </section>

  <section
    v-if="simpleFocusMode"
    class="mp-focus-mode-banner"
    role="status"
    aria-live="polite"
  >
    <div class="mp-focus-mode-copy">
      <strong>🧸 孩子极简专注模式已开启</strong>
      <span>
        聚焦今日复习与错题库，已自动收起整卷上传与家长设置。点顶栏「🧸 专注」可随时恢复。
      </span>
    </div>
    <button
      type="button"
      class="mp-focus-extras-btn"
      :aria-expanded="showParentExtrasInFocus"
      @click="showParentExtrasInFocus = !showParentExtrasInFocus"
    >
      {{ showParentExtrasInFocus ? '收起家长卡片' : '临时查看家长卡片' }}
    </button>
  </section>
  <section v-if="error" class="star-error-state review-state-box" role="alert">
    <strong>网络打了个盹</strong>
    <p>{{ error }}</p>
    <div class="actions">
      <button type="button" class="primary-link" @click="loadPapers">
        重试
      </button>
      <a href="/?tab=math" class="star-home-btn">
        <span class="star-home-label">羊驼桌面</span>
      </a>
    </div>
  </section>
  <section class="child-strip">
    <label v-if="auth.children.length" for="child">正在陪伴</label>
    <select v-if="auth.children.length" id="child" v-model="auth.selectedId">
      <option v-for="child in auth.children" :key="child.id" :value="child.id">
        {{ child.nickname }} · {{ child.grade }}年级
      </option>
    </select>
    <span
      v-else-if="loading"
      class="star-skeleton skeleton-chip"
      role="status"
      aria-label="正在加载孩子档案"
    />
    <span v-else>还没有孩子档案</span>
    <RouterLink v-if="!simpleFocusMode" to="/settings">管理档案</RouterLink>
  </section>

  <SkeletonBlock
    v-if="loading && !papers.length"
    variant="detail"
    label="正在加载今日待办与最近试卷…"
  />

  <template v-else>
    <div
      class="home-columns"
      :class="{ 'is-focus-single': simpleFocusMode && !showParentExtrasInFocus }"
    >
      <section class="today mp-today-card">
        <div class="mp-card-head">
          <h2>{{ simpleFocusMode ? '今日复习与错题库' : '今日待办' }}</h2>
          <span class="mp-status-pill is-mint">稳步巩固</span>
        </div>
        <div class="mp-stat-grid">
          <div v-if="!simpleFocusMode" class="mp-stat-tile is-sky">
            <span class="mp-stat-label">待核对试卷</span>
            <strong class="mp-stat-value"
              >{{ pendingPapersCount }}<small>份</small></strong
            >
          </div>
          <div class="mp-stat-tile is-apricot">
            <span class="mp-stat-label">今日到期错题</span>
            <strong class="mp-stat-value">{{ due }}<small>题</small></strong>
          </div>
          <div v-if="simpleFocusMode" class="mp-stat-tile is-sky">
            <span class="mp-stat-label">近期待巩固错题</span>
            <strong class="mp-stat-value"
              >{{ recentMistakes.length }}<small>题</small></strong
            >
          </div>
        </div>
        <p class="mp-today-summary">
          <template v-if="simpleFocusMode">
            今日到期 {{ due }} 题 · 把每道错题真正弄懂就是最大进步
          </template>
          <template v-else>
            待核对试卷 {{ pendingPapersCount }} 份 · 今日到期 {{ due }} 题
          </template>
        </p>
        <div class="actions">
          <RouterLink
            to="/reviews/today"
            :class="simpleFocusMode ? 'primary-link' : 'secondary-link'"
            >开始今日复习</RouterLink
          >
          <RouterLink to="/mistakes" class="secondary-link"
            >进入错题库</RouterLink
          >
          <RouterLink to="/mistakes?quick=1" class="secondary-link"
            >⚡ 30 秒极速录一题</RouterLink
          >
          <RouterLink
            v-if="!simpleFocusMode"
            to="/print"
            class="secondary-link"
            >A4 错题打印</RouterLink
          >
        </div>
        <div
          v-if="!papers.length && !recentMistakes.length && !simpleFocusMode"
          class="star-empty-state"
        >
          <div class="paper-symbol" aria-hidden="true">∑</div>
          <h3>准备好，再迈出第一步</h3>
          <p>
            已开放极速手录单题、整卷上传、家长核对、复习和清洁题面打印。<br />AI服务可在设置中配置启用。
          </p>
          <RouterLink to="/settings" class="secondary-link">
            建立孩子档案
          </RouterLink>
        </div>
      </section>
      <aside
        v-if="!simpleFocusMode || showParentExtrasInFocus"
        class="review-note"
      >
        <h2>让每次判断有依据</h2>
        <ol>
          <li>
            <strong>保留完整试卷</strong>
            <p>支持已批改、未批改和混合试卷，逐页检查覆盖。</p>
          </li>
          <li>
            <strong>家长逐题核对</strong>
            <p>AI 看不清的内容标为待核实，不猜测对错。</p>
          </li>
          <li>
            <strong>确认之后，再复习</strong>
            <p>正式错题仅来自家长确认；打印前还须检查题面是否干净。</p>
          </li>
        </ol>
      </aside>
    </div>

    <section
      v-if="homeDiagnosis.totalMistakes > 0"
      class="mp-home-diagnosis"
      aria-label="最近错因诊断快览"
    >
      <div class="mp-card-head">
        <div class="mp-diagnosis-title-group">
          <h2>最近错因诊断快览</h2>
          <span class="mp-status-pill is-mint">
            已掌握 {{ homeDiagnosis.masteredRate }}%
          </span>
          <span class="mp-status-pill is-sky">
            近 {{ homeDiagnosis.totalMistakes }} 题
          </span>
        </div>
        <RouterLink to="/mistakes" class="secondary-link mp-home-diag-link">
          去错题库看看
        </RouterLink>
      </div>
      <div class="mp-home-diag-grid">
        <div
          v-for="(stat, idx) in topTwoReasons"
          :key="stat.reason"
          class="mp-home-diag-item"
          :class="idx === 0 ? 'is-primary' : 'is-secondary'"
        >
          <div class="mp-home-diag-meta">
            <strong>{{ stat.reason }}</strong>
            <span>{{ stat.count }} 题 · {{ stat.percent }}%</span>
          </div>
          <div class="mp-reason-track" aria-hidden="true">
            <span
              class="mp-reason-fill"
              :style="{ width: Math.max(8, stat.percent) + '%' }"
            />
          </div>
        </div>
      </div>
      <p class="mp-diagnosis-tip">
        <strong>陪伴小建议：</strong>{{ homeDiagnosis.companionTip }}
      </p>
    </section>

    <section
      v-if="!simpleFocusMode || showParentExtrasInFocus"
      class="recent"
    >
      <div class="mp-card-head">
        <h2>最近上传</h2>
        <span v-if="papers.length" class="mp-status-pill is-sky">
          共 {{ papers.length }} 份试卷
        </span>
      </div>
      <p v-if="!papers.length" class="muted">
        还没有试卷，可以拍照或从相册选择图片。
      </p>
      <ul class="paper-list mp-paper-cards">
        <li v-for="p in papers" :key="p.id" class="mp-paper-card">
          <RouterLink :to="`/papers/${p.id}/review`" class="mp-paper-main">
            <strong>{{ p.title }}</strong>
            <div class="mp-paper-pills">
              <span class="mp-status-pill is-sky">{{ p.pageCount }}页</span>
              <span
                class="mp-status-pill"
                :class="p.pendingCount > 0 ? 'is-apricot' : 'is-mint'"
                >{{ p.pendingCount }}题待核对</span
              >
              <span class="mp-status-pill is-lavender"
                >{{ p.confirmedWrongCount }}题确认错</span
              >
            </div>
          </RouterLink>
          <RouterLink
            :to="`/papers/new?draft=${p.id}`"
            class="secondary-link mp-paper-edit"
            >继续上传 / 编辑</RouterLink
          >
        </li>
      </ul>
    </section>
  </template>
</template>

<style scoped>
.mp-hero-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.mp-focus-mode-banner {
  margin-top: 12px;
  padding: 12px 16px;
  border-radius: var(--star-radius-md, 16px);
  background: var(--mp-card-mint, linear-gradient(135deg, #e4fbf2 0%, #f6fefb 100%));
  border: 1.5px solid var(--mp-pill-mint-border, rgba(4, 120, 87, 0.24));
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.mp-focus-mode-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  color: var(--mp-pill-mint-ink, #065f46);
  font-size: 13px;
  line-height: 1.5;
}

.mp-focus-mode-copy strong {
  font-size: 14px;
}

.mp-focus-extras-btn {
  min-height: 40px;
  padding: 6px 14px;
  border-radius: var(--star-radius-pill, 999px);
  background: var(--mp-pill-bg, rgba(255, 255, 255, 0.92));
  border: 1px solid var(--mp-pill-mint-border, rgba(4, 120, 87, 0.28));
  color: var(--mp-pill-mint-ink, #065f46);
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}

.home-columns.is-focus-single {
  grid-template-columns: minmax(0, 1fr);
}

:global(body.eye-care) .mp-focus-mode-banner {
  background: var(--mp-card-mint, linear-gradient(135deg, #e6eedf 0%, #f7f3e6 100%));
  border-color: var(--mp-pill-mint-border, rgba(30, 77, 43, 0.28));
}

:global(body.eye-care) .mp-focus-mode-copy,
:global(body.eye-care) .mp-focus-extras-btn {
  color: var(--mp-pill-mint-ink, #1e4d2b);
}

@media (max-width: 599px) {
  .mp-hero-actions {
    width: 100%;
  }

  .mp-hero-actions :deep(a) {
    flex: 1 1 auto;
    text-align: center;
  }

  .mp-focus-extras-btn {
    width: 100%;
  }
}
</style>
