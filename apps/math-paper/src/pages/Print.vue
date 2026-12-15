<script setup lang="ts">
import { onMounted, watch } from 'vue';
import { apiUrl } from '../api/client';
import SkeletonBlock from '../components/SkeletonBlock.vue';
import { usePrintWorksheet } from '../composables/usePrintWorksheet';
import { formatShanghaiDateTime } from '../utils/date';
import { PRINT_SPACING_OPTIONS } from '../utils/printSpacing';

let initialized = false;
const {
  auth,
  items,
  jobs,
  selected,
  title,
  spacing,
  busy,
  loading,
  error,
  message,
  page,
  total,
  ready,
  changed,
  selectSpacing,
  load,
  init,
  generate,
} = usePrintWorksheet();

onMounted(async () => {
  try {
    await init();
  } finally {
    initialized = true;
  }
});

watch(
  () => auth.selectedId,
  () => {
    if (!initialized) return;
    selected.value = [];
    page.value = 1;
    changed();
    void load();
  },
);
</script>

<template>
  <section class="page-heading mp-hero-banner is-mint">
    <div class="mp-hero-copy">
      <span class="mp-hero-eyebrow">羊驼错题本 · A4 重练工坊</span>
      <h1>A4 打印</h1>
      <p>
        清洁题面经家长确认后，生成独立的孩子练习卷和家长答案页，支持大留白打草稿。
      </p>
    </div>
    <div class="mp-hero-meta" aria-live="polite">
      <span class="mp-status-pill is-sky"
        >本页可打印 {{ ready.length }} 题</span
      >
      <span class="mp-status-pill is-mint"
        >已选 {{ selected.length }} / 10 题</span
      >
    </div>
  </section>

  <section v-if="error" role="alert" class="star-error-state review-state-box">
    <strong>网络打了个盹</strong>
    <p>{{ error }}</p>
    <div class="actions">
      <button type="button" class="primary-link" :disabled="busy" @click="load">
        重试
      </button>
      <a href="/?tab=math" class="star-home-btn">
        <span class="star-home-label">羊驼桌面</span>
      </a>
    </div>
  </section>
  <p v-if="message" role="status" class="success-banner">{{ message }}</p>

  <SkeletonBlock
    v-if="loading"
    variant="detail"
    label="正在加载可打印错题与打印记录…"
  />

  <section
    v-else-if="!auth.children.length"
    class="star-empty-state review-state-box"
  >
    <svg
      class="state-illustration"
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      stroke-width="2.2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <circle cx="32" cy="24" r="10" />
      <path d="M16 50c2.5-8.5 9.2-13 16-13s13.5 4.5 16 13" />
    </svg>
    <h2>还没有孩子档案</h2>
    <p>先在设置中创建一个孩子档案，确认错题和清洁题面后即可生成 A4 练习卷。</p>
    <RouterLink to="/settings" class="primary-link"
      >前往建立孩子档案</RouterLink
    >
  </section>

  <div v-else class="work-columns">
    <section class="editor-panel mp-print-config-card">
      <label for="print-child">孩子</label>
      <select
        id="print-child"
        v-model="auth.selectedId"
        @change="
          selected = [];
          page = 1;
          changed();
          load();
        "
      >
        <option v-for="c in auth.children" :key="c.id" :value="c.id">
          {{ c.nickname }}
        </option>
      </select>

      <label for="print-title">练习卷标题</label>
      <input id="print-title" v-model="title" maxlength="60" @input="changed" />

      <fieldset class="print-spacing-section">
        <legend class="print-spacing-legend">排版留白模式</legend>
        <div
          class="print-spacing-grid"
          role="radiogroup"
          aria-label="排版留白模式"
        >
          <button
            v-for="option in PRINT_SPACING_OPTIONS"
            :key="option.value"
            type="button"
            role="radio"
            class="print-spacing-card"
            :class="{ 'is-selected': spacing === option.value }"
            :aria-checked="spacing === option.value"
            @click="selectSpacing(option.value)"
          >
            <span class="print-spacing-card-head">
              <strong>
                {{ option.label
                }}<template v-if="option.badge"
                  >（{{ option.badge }}）</template
                >
              </strong>
              <span
                v-if="option.badge"
                class="print-spacing-badge"
                aria-hidden="true"
                >{{ option.badge }}</span
              >
            </span>
            <span class="print-spacing-desc">{{ option.description }}</span>
          </button>
        </div>
      </fieldset>

      <p class="mp-selection-summary">
        本页 {{ ready.length }} 道题可打印，已选
        {{ selected.length }} 道（最多10道，建议3–8道）。
      </p>
      <ul class="question-list">
        <li v-for="item in items" :key="item.id">
          <label v-if="item.printableStatus === 'ready'">
            <input
              v-model="selected"
              type="checkbox"
              :value="item.questionId"
              @change="changed"
            />
            第{{ item.questionNo }}题 · {{ item.stemText }}
          </label>
          <template v-else>
            <p>第{{ item.questionNo }}题 · 待确认清洁题面</p>
            <RouterLink
              :to="`/papers/${item.paperId}/questions/${item.questionId}`"
            >
              准备题面和答案
            </RouterLink>
          </template>
        </li>
      </ul>
      <p v-if="!items.length" class="muted">
        暂无错题。先上传并由家长确认为错。
      </p>
      <div class="actions">
        <button
          type="button"
          :disabled="page === 1"
          @click="
            page--;
            load();
          "
        >
          上一页
        </button>
        <span>第{{ page }}页</span>
        <button
          type="button"
          :disabled="page * 20 >= total"
          @click="
            page++;
            load();
          "
        >
          下一页
        </button>
      </div>
      <button
        type="button"
        class="primary-link"
        :disabled="busy || selected.length < 1 || selected.length > 10"
        @click="generate"
      >
        {{ busy ? '正在生成…' : '生成练习卷与答案' }}
      </button>
      <p class="small">
        仅使用独立重建的文字题面；含图形题需完整描述图意。原卷裁图不会放入练习卷。
      </p>
    </section>

    <section class="editor-panel mp-print-history-card">
      <h2>打印记录与预览</h2>
      <p>请分别打开两个文件，先确认孩子卷中没有旧答案，再打印。</p>
      <p v-if="!jobs.length" class="muted">当前孩子还没有生成过 A4 练习卷。</p>
      <ul class="question-list mp-job-list">
        <li v-for="job in jobs" :key="job.id" class="mp-job-card">
          <div class="mp-job-card-head">
            <h3>{{ job.title }}</h3>
            <span
              class="mp-status-pill"
              :class="{
                'is-mint': job.status === 'ready',
                'is-warn': job.status === 'failed',
                'is-sky': job.status !== 'ready' && job.status !== 'failed',
              }"
            >
              {{
                job.status === 'ready'
                  ? '可下载'
                  : job.status === 'failed'
                    ? '生成失败'
                    : '生成中'
              }}
            </span>
          </div>
          <p class="small">{{ formatShanghaiDateTime(job.createdAt) }}</p>
          <div v-if="job.status === 'ready'" class="actions">
            <a
              class="mp-pdf-link is-worksheet"
              :href="apiUrl(`/math/print-jobs/${job.id}/worksheet`)"
              target="_blank"
              rel="noopener"
              >孩子练习卷 PDF</a
            >
            <a
              class="mp-pdf-link is-answers"
              :href="apiUrl(`/math/print-jobs/${job.id}/answers`)"
              target="_blank"
              rel="noopener"
              >家长答案 PDF</a
            >
          </div>
          <p v-else>
            {{
              job.status === 'failed'
                ? '生成失败，请重新生成'
                : '正在生成；刷新查看结果'
            }}
          </p>
        </li>
      </ul>
    </section>
  </div>
</template>
