<script setup lang="ts">
import { onMounted, watch } from 'vue';
import { apiUrl } from '../api/client';
import SkeletonBlock from '../components/SkeletonBlock.vue';
import { useReviewsToday } from '../composables/useReviewsToday';

const {
  auth,
  items,
  recentActivityDates,
  topErrorReasons,
  viewMode,
  activeIndex,
  sessionCompleted,
  sessionMastered,
  snoozedToday,
  loading,
  busy,
  printBusy,
  error,
  message,
  printNotice,
  liveAnnouncement,
  notes,
  shown,
  generatedPrintJob,
  currentItem,
  progressTotal,
  progressCurrent,
  progressPercent,
  cleanReadyItems,
  uncleanCount,
  allCompleted,
  load,
  init,
  prevQuestion,
  nextQuestion,
  toggleOriginalImage,
  recordOutcome,
  restToday,
  generateTodayPrintJob,
} = useReviewsToday();

onMounted(() => {
  void init();
});

watch(
  () => auth.selectedId,
  () => {
    if (!loading.value) {
      void load({ preserveSession: false });
    }
  },
);
</script>

<template>
  <section class="page-heading">
    <div>
      <h1>今日复习</h1>
      <p>
        每次选3–8题，先独立作答，再请家长核验。再看思路和明天再练都不计为独立做对。
      </p>
    </div>
    <div class="page-heading-actions">
      <button
        type="button"
        class="primary-link"
        :disabled="busy || printBusy || !items.length"
        @click="generateTodayPrintJob"
      >
        {{
          printBusy ? '正在生成重练卷…' : '一键生成今日到期 A4 重练卷'
        }}
      </button>
      <button
        type="button"
        class="secondary-link"
        :disabled="busy || !items.length"
        @click="restToday"
      >
        今天休息
      </button>
    </div>
  </section>

  <div class="sr-only" aria-live="polite" role="status">
    {{ liveAnnouncement }}
  </div>

  <p v-if="error" role="alert" class="error">{{ error }}</p>
  <p v-if="message" role="status" class="success-banner">{{ message }}</p>
  <p v-if="printNotice" role="status" class="quality-note">{{ printNotice }}</p>

  <section v-if="generatedPrintJob" class="print-ready-card">
    <h2>{{ generatedPrintJob.title }} 已就绪</h2>
    <p class="small">
      已选入 {{ generatedPrintJob.includedCount }} 道清洁题面，孩子练习卷不含旧答案。
    </p>
    <div v-if="generatedPrintJob.status === 'ready'" class="actions">
      <a
        :href="apiUrl(generatedPrintJob.worksheetUrl)"
        target="_blank"
        rel="noopener"
        >预览/下载孩子练习卷 PDF</a
      >
      <a
        :href="apiUrl(generatedPrintJob.answersUrl)"
        target="_blank"
        rel="noopener"
        >预览/下载家长答案 PDF</a
      >
      <RouterLink to="/print">前往 A4 打印页</RouterLink>
    </div>
    <p v-else class="small">
      任务已提交（当前状态：{{ generatedPrintJob.status }}），可前往
      <RouterLink to="/print">A4 打印页</RouterLink> 查看并下载 PDF。
    </p>
  </section>

  <section class="review-toolbar">
    <div class="review-child-field">
      <label for="review-child">孩子</label>
      <select
        id="review-child"
        v-model="auth.selectedId"
        @change="load({ preserveSession: false })"
      >
        <option v-if="!auth.children.length" value="">暂无孩子档案</option>
        <option v-for="c in auth.children" :key="c.id" :value="c.id">
          {{ c.nickname }}
        </option>
      </select>
    </div>

    <div class="review-view-switch" role="group" aria-label="复习视图切换">
      <button
        type="button"
        :aria-pressed="viewMode === 'focus'"
        @click="viewMode = 'focus'"
      >
        专注流
      </button>
      <button
        type="button"
        :aria-pressed="viewMode === 'list'"
        @click="viewMode = 'list'"
      >
        全部列表（{{ items.length }}）
      </button>
    </div>
  </section>

  <div
    v-if="
      recentActivityDates.length || topErrorReasons.length || uncleanCount > 0
    "
    class="review-insights"
  >
    <span v-if="recentActivityDates.length" class="insight-chip">
      近30天已坚持 {{ recentActivityDates.length }} 天复习
    </span>
    <span
      v-for="entry in topErrorReasons"
      :key="entry.reason"
      class="insight-chip"
    >
      高频错因：{{ entry.reason }}（{{ entry.count }}）
    </span>
    <span v-if="uncleanCount > 0 && cleanReadyItems.length > 0" class="insight-chip">
      可打印清洁题 {{ cleanReadyItems.length }} / {{ items.length }}
    </span>
  </div>

  <SkeletonBlock
    v-if="loading"
    variant="detail"
    label="正在加载今日到期复习题…"
  />

  <section v-else-if="allCompleted" class="review-celebration-card">
    <span class="celebration-badge">★ 今日复习勋章</span>
    <h2>今日到期错题已全部完成！</h2>
    <p>
      本轮共完成 {{ sessionCompleted }} 道错题复习，其中独立掌握
      {{ sessionMastered }} 道。每一道弄懂的题，都在变成你的底气。
    </p>
    <div class="actions">
      <RouterLink to="/mistakes" class="secondary-link">查看错题库</RouterLink>
      <RouterLink to="/print" class="secondary-link">前往 A4 打印</RouterLink>
    </div>
  </section>

  <section v-else-if="snoozedToday && !items.length" class="empty-guide-card">
    <h2>今天休息，明天继续</h2>
    <p>今日到期错题已批量推迟，规律节奏比一口气刷完更有效。</p>
    <RouterLink to="/mistakes" class="secondary-link">去错题库逛逛</RouterLink>
  </section>

  <p v-else-if="!items.length" class="empty-state">
    今天没有到期题。确认错题后，会自动建立复习安排。
  </p>

  <!-- 默认进入：单题专注流视图 -->
  <div v-else-if="viewMode === 'focus' && currentItem" class="focus-shell">
    <div class="focus-progress">
      <div class="focus-progress-head">
        <span>今日专注进度：{{ progressCurrent }} / {{ progressTotal }}</span>
        <span>已完成 {{ sessionCompleted }} 题</span>
      </div>
      <div
        class="focus-progress-track"
        role="progressbar"
        aria-label="今日复习进度"
        :aria-valuemin="0"
        :aria-valuemax="progressTotal"
        :aria-valuenow="progressCurrent"
      >
        <div
          class="focus-progress-fill"
          :style="{ width: progressPercent + '%' }"
        />
      </div>
    </div>

    <article class="editor-panel focus-card">
      <div class="focus-card-head">
        <div>
          <h2>第{{ currentItem.questionNo }}题</h2>
          <p class="small">{{ currentItem.title }}</p>
        </div>
        <span class="focus-stage-pill"
          >第{{ currentItem.stage + 1 }}次复习</span
        >
      </div>

      <div v-if="currentItem.errorReasons.length" class="focus-reason-chips">
        <span
          v-for="reason in currentItem.errorReasons"
          :key="reason"
          class="reason-chip"
          >{{ reason }}</span
        >
      </div>

      <div v-if="currentItem.cleanReady" class="focus-stem-box">
        <p class="clean-text">{{ currentItem.stemText }}</p>
      </div>
      <template v-else>
        <p class="quality-note">
          这题尚未确认清洁题面，请使用遮住旧答案的原试卷。也可以先到错题详情重建题面。
        </p>
        <div class="actions">
          <button
            type="button"
            @click="toggleOriginalImage(currentItem.id)"
          >
            {{
              shown.includes(currentItem.id)
                ? '隐藏原题图'
                : '查看原题（可能含旧答案）'
            }}
          </button>
        </div>
        <img
          v-if="shown.includes(currentItem.id)"
          class="mistake-crop"
          :src="apiUrl(`/math/questions/${currentItem.questionId}/image`)"
          alt="原题参考，可能含旧答案"
        />
      </template>

      <div>
        <label :for="'focus-note-' + currentItem.id">本次备注（可选）</label>
        <textarea
          :id="'focus-note-' + currentItem.id"
          v-model="notes[currentItem.id]"
          maxlength="2000"
          rows="2"
          placeholder="记录孩子卡壳的步骤或思路亮点"
        />
      </div>

      <div class="focus-actions">
        <button
          type="button"
          class="focus-action-btn is-mastered"
          :disabled="busy"
          @click="recordOutcome(currentItem, 'independent_correct')"
        >
          我会了
        </button>
        <button
          type="button"
          class="focus-action-btn is-help"
          :disabled="busy"
          @click="recordOutcome(currentItem, 'needed_help')"
        >
          再看思路
        </button>
        <button
          type="button"
          class="focus-action-btn is-later"
          :disabled="busy"
          @click="recordOutcome(currentItem, 'skipped')"
        >
          明天再练
        </button>
      </div>

      <div class="focus-nav">
        <div class="focus-nav-links">
          <button
            type="button"
            :disabled="busy || activeIndex === 0"
            @click="prevQuestion"
          >
            上一题
          </button>
          <button
            type="button"
            :disabled="busy || activeIndex >= items.length - 1"
            @click="nextQuestion"
          >
            下一题
          </button>
        </div>
        <RouterLink :to="`/mistakes/${currentItem.id}`"
          >查看错题详情与旧解法</RouterLink
        >
      </div>
    </article>
  </div>

  <!-- 可切换：全部列表视图 -->
  <div v-else class="mistake-grid">
    <article v-for="item in items" :key="item.id" class="editor-panel">
      <h2>第{{ item.questionNo }}题</h2>
      <p class="small">{{ item.title }} · 第{{ item.stage + 1 }}次复习</p>
      <div v-if="item.errorReasons.length" class="focus-reason-chips">
        <span
          v-for="reason in item.errorReasons"
          :key="reason"
          class="reason-chip"
          >{{ reason }}</span
        >
      </div>
      <p v-if="item.cleanReady" class="clean-text">{{ item.stemText }}</p>
      <template v-else>
        <p class="quality-note">
          这题尚未确认清洁题面，请使用遮住旧答案的原试卷。也可以先到错题详情重建题面。
        </p>
        <button type="button" @click="toggleOriginalImage(item.id)">
          {{
            shown.includes(item.id)
              ? '隐藏原题图'
              : '查看原题（可能含旧答案）'
          }}
        </button>
        <img
          v-if="shown.includes(item.id)"
          class="mistake-crop"
          :src="apiUrl(`/math/questions/${item.questionId}/image`)"
          alt="原题参考，可能含旧答案"
        />
      </template>
      <label :for="'note-' + item.id">本次备注</label>
      <textarea
        :id="'note-' + item.id"
        v-model="notes[item.id]"
        maxlength="2000"
        rows="2"
      />
      <div class="actions">
        <button
          type="button"
          :disabled="busy"
          @click="recordOutcome(item, 'independent_correct')"
        >
          我会了
        </button>
        <button
          type="button"
          :disabled="busy"
          @click="recordOutcome(item, 'needed_help')"
        >
          再看思路
        </button>
        <button
          type="button"
          :disabled="busy"
          @click="recordOutcome(item, 'skipped')"
        >
          明天再练
        </button>
      </div>
      <RouterLink :to="`/mistakes/${item.id}`">复习记录与题面</RouterLink>
    </article>
  </div>
</template>
