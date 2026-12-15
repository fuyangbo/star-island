<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import type { MistakeView, PaperSummary } from '@math/shared';
import { request } from '../api/client';
import { listPapers } from '../api/papers';
import SkeletonBlock from '../components/SkeletonBlock.vue';
import { useAuth } from '../stores/auth';
import { computeMistakeDiagnosis } from '../utils/mistakeStats';

const auth = useAuth();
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
      <span class="mp-hero-eyebrow">羊驼错题本 · 数学整卷精炼</span>
      <h1>每一题，都值得弄懂。</h1>
      <p>从一张试卷开始，陪孩子看见自己的进步。</p>
    </div>
    <RouterLink to="/papers/new" class="primary-link">上传试卷</RouterLink>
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
    <RouterLink to="/settings">管理档案</RouterLink>
  </section>

  <SkeletonBlock
    v-if="loading && !papers.length"
    variant="detail"
    label="正在加载今日待办与最近试卷…"
  />

  <template v-else>
    <div class="home-columns">
      <section class="today mp-today-card">
        <div class="mp-card-head">
          <h2>今日待办</h2>
          <span class="mp-status-pill is-mint">稳步巩固</span>
        </div>
        <div class="mp-stat-grid">
          <div class="mp-stat-tile is-sky">
            <span class="mp-stat-label">待核对试卷</span>
            <strong class="mp-stat-value"
              >{{ pendingPapersCount }}<small>份</small></strong
            >
          </div>
          <div class="mp-stat-tile is-apricot">
            <span class="mp-stat-label">今日到期错题</span>
            <strong class="mp-stat-value">{{ due }}<small>题</small></strong>
          </div>
        </div>
        <p class="mp-today-summary">
          待核对试卷 {{ pendingPapersCount }} 份 · 今日到期 {{ due }} 题
        </p>
        <div class="actions">
          <RouterLink to="/reviews/today" class="secondary-link"
            >开始今日复习</RouterLink
          >
          <RouterLink to="/print" class="secondary-link"
            >A4 错题打印</RouterLink
          >
        </div>
        <div v-if="!papers.length" class="star-empty-state">
          <div class="paper-symbol" aria-hidden="true">∑</div>
          <h3>准备好，再迈出第一步</h3>
          <p>
            已开放整卷上传、家长核对、复习和清洁题面打印。<br />AI服务可在设置中配置启用。
          </p>
          <RouterLink to="/settings" class="secondary-link">
            建立孩子档案
          </RouterLink>
        </div>
      </section>
      <aside class="review-note">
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

    <section class="recent">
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
