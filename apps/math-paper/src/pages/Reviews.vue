<script setup lang="ts">
import { computed, onMounted, watch } from 'vue';
import { useRoute } from 'vue-router';
import { apiUrl } from '../api/client';
import SkeletonBlock from '../components/SkeletonBlock.vue';
import {
  useReviewsToday,
  type ChildSelfChoice,
  type ReviewTodayItem,
} from '../composables/useReviewsToday';
import {
  PRINT_SPACING_OPTIONS,
  printSpacingLabel,
} from '../utils/printSpacing';

const route = useRoute();
const childMode = computed(() => route.query.mode === 'child');

const {
  auth,
  isChildMode,
  items,
  recentActivityDates,
  topErrorReasons,
  viewMode,
  activeIndex,
  sessionCompleted,
  sessionMastered,
  sessionEarnedStars,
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
  printSpacing,
  generatedPrintJob,
  childBatchQueue,
  childVerifyPhase,
  childRemainingItems,
  childCurrentItem,
  childRoundTotal,
  childAnsweredCount,
  childProgressPercent,
  childBatchSummary,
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
  isChildHintOpen,
  toggleChildHint,
  recordChildChoice,
  enterChildVerifyPhase,
  resumeChildPractice,
  setBatchParentOutcome,
  submitChildBatchVerification,
  recordOutcome,
  restToday,
  setPrintSpacing,
  generateTodayPrintJob,
} = useReviewsToday({ childMode });

const CHILD_CHOICE_LABELS: Record<ChildSelfChoice, string> = {
  mastered: '孩子自评：我会了',
  review_hint: '孩子自评：看懂思路，下次再试',
  later: '孩子自评：明天再练',
};

const REASON_GUIDES: Record<string, string> = {
  审题: '重新读一遍题目，把已知条件和要问的问题圈出来。',
  计算: '在草稿纸上对齐数位一步步算，算完再用逆运算验算一次。',
  单位: '先检查每个数字后面的单位是不是一样，需要换算的先换算。',
  应用题关系: '画一条简单的线段图，看看谁多谁少、谁是谁的几倍。',
  步骤遗漏: '按顺序写出每一步算式，最后核对有没有回答完所有小问。',
  知识不牢: '先回忆这道题用到的公式或规律，再把数字代入试试。',
};

function buildHintSteps(item: ReviewTodayItem): string[] {
  const tips: string[] = [];
  for (const reason of item.errorReasons) {
    const matched = REASON_GUIDES[reason];
    if (matched && !tips.includes(matched)) {
      tips.push(matched);
    }
  }
  if (!tips.length) {
    tips.push('先大声读一遍题目，找出已知条件和最后要求的问题。');
  }
  tips.push('在草稿纸上写出每一步算式，把最后答案代回原题检查是否合理。');
  return tips;
}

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
  <section v-if="!isChildMode" class="page-heading">
    <div>
      <h1>今日复习</h1>
      <p>
        每次选3–8题，先独立作答，再请家长核验。再看思路和明天再练都不计为独立做对。
      </p>
    </div>
    <div class="page-heading-actions">
      <div
        class="review-spacing-switch"
        role="group"
        aria-label="A4 重练卷排版留白模式"
      >
        <button
          v-for="option in PRINT_SPACING_OPTIONS"
          :key="option.value"
          type="button"
          class="review-spacing-btn"
          :aria-pressed="printSpacing === option.value"
          :disabled="busy || printBusy"
          @click="setPrintSpacing(option.value)"
        >
          {{ option.shortLabel }}
        </button>
      </div>
      <button
        type="button"
        class="primary-link"
        :disabled="busy || printBusy || !items.length"
        @click="generateTodayPrintJob"
      >
        {{ printBusy ? '正在生成重练卷…' : '一键生成今日到期 A4 重练卷' }}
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

  <section v-else class="child-challenge-head">
    <div>
      <h1>今天的错题挑战</h1>
      <p>一道一道慢慢思考，做完本轮再请爸爸或家长一次性核验并计星。</p>
    </div>
    <button
      v-if="childBatchQueue.length > 0 && !childVerifyPhase"
      type="button"
      class="secondary-link child-early-verify-btn"
      :disabled="busy"
      @click="enterChildVerifyPhase"
    >
      提前请爸爸核验（已答 {{ childBatchQueue.length }} 题）
    </button>
  </section>

  <div class="sr-only" aria-live="polite" role="status">
    {{ liveAnnouncement }}
  </div>

  <section v-if="error" role="alert" class="star-error-state review-state-box">
    <strong>网络打了个盹</strong>
    <p>{{ error }}</p>
    <div class="actions">
      <button
        type="button"
        class="primary-link"
        :disabled="busy"
        @click="load({ preserveSession: true })"
      >
        重试
      </button>
      <a href="/?tab=math" class="star-home-btn">
        <span class="star-home-label">羊驼桌面</span>
      </a>
    </div>
  </section>

  <p v-if="message" role="status" class="success-banner">{{ message }}</p>
  <p v-if="!isChildMode && printNotice" role="status" class="quality-note">
    {{ printNotice }}
  </p>

  <section v-if="!isChildMode && generatedPrintJob" class="print-ready-card">
    <div class="print-ready-head">
      <h2>{{ generatedPrintJob.title }} 已就绪</h2>
      <span class="mp-status-pill is-mint">
        {{ printSpacingLabel(generatedPrintJob.spacing) }}
      </span>
    </div>
    <p class="small">
      已选入
      {{ generatedPrintJob.includedCount }} 道清洁题面，孩子练习卷不含旧答案。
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

  <section v-if="!isChildMode" class="review-toolbar">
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
      !isChildMode &&
      (recentActivityDates.length || topErrorReasons.length || uncleanCount > 0)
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
    <span
      v-if="uncleanCount > 0 && cleanReadyItems.length > 0"
      class="insight-chip"
    >
      可打印清洁题 {{ cleanReadyItems.length }} / {{ items.length }}
    </span>
  </div>

  <SkeletonBlock
    v-if="loading"
    variant="detail"
    label="正在加载今日到期复习题…"
  />

  <section v-else-if="allCompleted" class="review-celebration-card">
    <span class="celebration-badge">
      <span aria-hidden="true">★</span> 今日复习勋章
    </span>
    <h2>今日到期错题已全部完成！</h2>
    <p>
      本轮共完成 {{ sessionCompleted }} 道错题复习，其中独立掌握
      {{ sessionMastered }} 道<template v-if="sessionEarnedStars > 0"
        >，收获 +{{ sessionEarnedStars }} 颗星</template
      >。每一道弄懂的题，都在变成你的底气。
    </p>
    <div class="actions">
      <a v-if="isChildMode" href="/?tab=math" class="primary-link">
        回到羊驼桌面
      </a>
      <template v-else>
        <RouterLink to="/mistakes" class="secondary-link"
          >查看错题库</RouterLink
        >
        <RouterLink to="/print" class="secondary-link">前往 A4 打印</RouterLink>
      </template>
    </div>
  </section>

  <section
    v-else-if="!isChildMode && snoozedToday && !items.length"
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
      <circle cx="32" cy="32" r="22" />
      <path d="M24 30h4M36 30h4M24 40c2.5 2.5 5.2 3.5 8 3.5s5.5-1 8-3.5" />
    </svg>
    <h2>今天休息，明天继续</h2>
    <p>今日到期错题已批量推迟，规律节奏比一口气刷完更有效。</p>
    <RouterLink to="/mistakes" class="secondary-link">去错题库逛逛</RouterLink>
  </section>

  <section
    v-else-if="!items.length && !childBatchQueue.length"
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
      <path
        d="M32 10l6.2 12.6 13.8 2-10 9.8 2.4 13.6L32 41.5 19.6 48l2.4-13.6-10-9.8 13.8-2L32 10z"
      />
    </svg>
    <h2>今天的错题挑战已经清空啦</h2>
    <p>
      {{
        isChildMode
          ? '没有待复习的到期错题，可以回到羊驼桌面选下一项有趣的任务。'
          : '今天没有到期题。确认错题后，会自动建立复习安排。'
      }}
    </p>
    <a v-if="isChildMode" href="/?tab=math" class="primary-link">
      回到羊驼桌面
    </a>
    <RouterLink v-else to="/mistakes" class="primary-link">
      前往错题库
    </RouterLink>
  </section>

  <!-- ==================== 孩子专注模式：Q2 无打断连续作答 + 家长一次性批量核验 ==================== -->
  <template v-else-if="isChildMode">
    <!-- 阶段 B：请爸爸/家长一次性批量核验卡片 -->
    <section
      v-if="childVerifyPhase && childBatchQueue.length"
      class="editor-panel child-verify-card"
      aria-labelledby="child-verify-heading"
    >
      <div class="child-verify-head">
        <div>
          <span class="child-verify-tag">家长核验</span>
          <h2 id="child-verify-heading">请爸爸 / 家长核验</h2>
          <p>
            本轮已完成 {{ childBatchSummary.totalCount }} 题，当前勾选独立做对
            {{ childBatchSummary.masteredCount }} 题（预计 +{{
              childBatchSummary.estimatedStars
            }}
            <span aria-hidden="true">★</span>）。确认无误后一次提交计星。
          </p>
        </div>
        <div class="child-verify-star-pill" aria-live="polite">
          <span aria-hidden="true">★</span> +{{
            childBatchSummary.estimatedStars
          }}
        </div>
      </div>

      <ul class="child-verify-list">
        <li
          v-for="entry in childBatchQueue"
          :key="entry.item.id"
          class="child-verify-item"
        >
          <div class="child-verify-item-info">
            <div class="child-verify-item-title">
              <strong>第{{ entry.item.questionNo }}题</strong>
              <span class="small">{{ entry.item.title }}</span>
              <span class="child-self-pill">{{
                CHILD_CHOICE_LABELS[entry.childChoice]
              }}</span>
            </div>
            <p
              v-if="entry.item.cleanReady && entry.item.stemText"
              class="child-verify-stem"
            >
              {{ entry.item.stemText }}
            </p>
            <p v-else class="small">
              （原试卷第 {{ entry.item.questionNo }} 题，未建清洁题面）
            </p>
          </div>

          <div
            class="child-verify-controls"
            role="group"
            :aria-label="`第${entry.item.questionNo}题核验判定`"
          >
            <button
              type="button"
              class="child-verify-toggle is-mastered"
              :aria-pressed="entry.parentOutcome === 'independent_correct'"
              :disabled="busy"
              @click="
                setBatchParentOutcome(entry.item.id, 'independent_correct')
              "
            >
              独立做对（+5<span aria-hidden="true">★</span>）
            </button>
            <button
              type="button"
              class="child-verify-toggle is-help"
              :aria-pressed="entry.parentOutcome === 'needed_help'"
              :disabled="busy"
              @click="setBatchParentOutcome(entry.item.id, 'needed_help')"
            >
              还需提示
            </button>
            <button
              type="button"
              class="child-verify-toggle is-later"
              :aria-pressed="entry.parentOutcome === 'skipped'"
              :disabled="busy"
              @click="setBatchParentOutcome(entry.item.id, 'skipped')"
            >
              明天再练
            </button>
          </div>
        </li>
      </ul>

      <div class="child-verify-footer">
        <button
          type="button"
          class="primary-link child-verify-submit"
          :disabled="busy"
          @click="submitChildBatchVerification"
        >
          {{
            busy
              ? '正在提交核验并计星…'
              : childBatchSummary.estimatedStars > 0
                ? `确认核验并计星（+${childBatchSummary.estimatedStars} ★）`
                : '确认核验结果'
          }}
        </button>
        <button
          v-if="childRemainingItems.length > 0"
          type="button"
          class="secondary-link"
          :disabled="busy"
          @click="resumeChildPractice"
        >
          继续做剩下的 {{ childRemainingItems.length }} 题
        </button>
      </div>
    </section>

    <!-- 阶段 A：孩子无打断连续作答单题流 -->
    <div v-else-if="childCurrentItem" class="focus-shell child-focus-shell">
      <div class="focus-progress">
        <div class="focus-progress-head">
          <span>
            挑战进度：已作答 {{ childAnsweredCount }} / 共
            {{ childRoundTotal }} 题
          </span>
          <span>还剩 {{ childRemainingItems.length }} 题</span>
        </div>
        <div
          class="focus-progress-track"
          role="progressbar"
          aria-label="今天的错题挑战进度"
          :aria-valuemin="0"
          :aria-valuemax="childRoundTotal"
          :aria-valuenow="childAnsweredCount"
        >
          <div
            class="focus-progress-fill"
            :style="{ width: childProgressPercent + '%' }"
          />
        </div>
      </div>

      <article class="editor-panel focus-card child-focus-card">
        <div class="focus-card-head">
          <div>
            <h2>第{{ childCurrentItem.questionNo }}题</h2>
            <p class="small">{{ childCurrentItem.title }}</p>
          </div>
          <span class="focus-stage-pill"
            >第{{ childCurrentItem.stage + 1 }}次复习</span
          >
        </div>

        <div
          v-if="childCurrentItem.errorReasons.length"
          class="focus-reason-chips"
        >
          <span
            v-for="reason in childCurrentItem.errorReasons"
            :key="reason"
            class="reason-chip"
            >{{ reason }}</span
          >
        </div>

        <div
          v-if="childCurrentItem.cleanReady"
          class="focus-stem-box child-stem-box"
        >
          <p class="clean-text">{{ childCurrentItem.stemText }}</p>
        </div>
        <div v-else class="quality-note">
          这道题请先用纸质原卷（遮住旧答案）独立重做一遍，完成后点击下方按钮。
        </div>

        <!-- 思路引导抽屉：点击「再看思路」展开 -->
        <section
          v-if="isChildHintOpen(childCurrentItem.id)"
          class="child-hint-panel"
          aria-label="本题思路引导"
        >
          <h3>思路小提示</h3>
          <ol class="child-hint-steps">
            <li
              v-for="(stepText, idx) in buildHintSteps(childCurrentItem)"
              :key="idx"
            >
              {{ stepText }}
            </li>
          </ol>
          <div class="child-hint-actions">
            <button
              type="button"
              class="secondary-link"
              :disabled="busy"
              @click="recordChildChoice(childCurrentItem, 'review_hint')"
            >
              看懂了，下次再试
            </button>
          </div>
        </section>

        <!-- 三选一操作按钮：高度 >= 56px，视觉权重 我会了 > 再看思路 > 明天再练 -->
        <div class="child-actions">
          <button
            type="button"
            class="child-action-btn is-mastered"
            :disabled="busy"
            @click="recordChildChoice(childCurrentItem, 'mastered')"
          >
            我会了
          </button>
          <button
            type="button"
            class="child-action-btn is-help"
            :aria-expanded="isChildHintOpen(childCurrentItem.id)"
            :disabled="busy"
            @click="toggleChildHint(childCurrentItem.id)"
          >
            {{ isChildHintOpen(childCurrentItem.id) ? '收起思路' : '再看思路' }}
          </button>
          <button
            type="button"
            class="child-action-btn is-later"
            :disabled="busy"
            @click="recordChildChoice(childCurrentItem, 'later')"
          >
            明天再练
          </button>
        </div>
      </article>
    </div>
  </template>

  <!-- ==================== 家长模式：原有专注流与全部列表 ==================== -->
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
          <button type="button" @click="toggleOriginalImage(currentItem.id)">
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

  <!-- 可切换：全部列表视图（家长模式） -->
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
            shown.includes(item.id) ? '隐藏原题图' : '查看原题（可能含旧答案）'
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
