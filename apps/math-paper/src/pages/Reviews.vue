<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { apiUrl } from '../api/client';
import MathScratchpadOverlay from '../components/MathScratchpadOverlay.vue';
import SkeletonBlock from '../components/SkeletonBlock.vue';
import {
  useReviewsToday,
  type ChildSelfChoice,
  type ReviewOutcome,
  type ReviewTodayItem,
} from '../composables/useReviewsToday';
import {
  createMathQuestionSpeaker,
  extractGrade4UnitIdsFromKnowledgePoints,
  getGrade4UnitById,
  suggestGrade4UnitsFromText,
  type Grade4UnitMeta,
} from '../utils/grade4Units';
import {
  pickVariantForMistake,
  type Grade4VariantQuestion,
} from '../utils/grade4Variants';
import {
  PRINT_SPACING_OPTIONS,
  printSpacingLabel,
} from '../utils/printSpacing';
import { showToast } from '../utils/toast';

type ReviewItemWithMeta = ReviewTodayItem & {
  knowledgePoints?: string[];
  unitIds?: string[];
};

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

const REDO_STEPS = [
  '① 听/读清题目',
  '② 在草稿纸独立重做',
  '③ 核对参考答案与错因提醒',
  '④ 诚实自评是否彻底弄懂',
] as const;

// 柔和语音读题器（zh-CN 0.9x），切题/退出/卸载严格停播防串音
const speaker = createMathQuestionSpeaker();
const speakingItemId = ref<string | null>(null);

// 遮盖旧错重做模式：默认开启，支持一键掀开核对，切题自动重新遮盖
const coverModeEnabled = ref(true);
const peekingIds = ref<string[]>([]);

// 标记「彻底掌握」后给出一句温和的四年级热力图同步提示
const heatmapSyncNotice = ref('');

// 当前复习题上下文标识，供悬浮手写草稿纸在切题时温和提示是否清空
const scratchpadContextKey = computed(() =>
  isChildMode.value
    ? (childCurrentItem.value?.id ?? '')
    : (currentItem.value?.id ?? ''),
);

// v17 同源变式举一反三检验状态（按错题 ID 独立维护，页内嵌入式展开）
type VariantCheckState = {
  open: boolean;
  question: Grade4VariantQuestion;
  selectedIndex: number | null;
  showHint: boolean;
  seenIds: string[];
};

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;
const variantStateByItem = ref<Record<string, VariantCheckState>>({});

function pickItemVariant(
  item: ReviewTodayItem,
  excludeIds: string[] = [],
): Grade4VariantQuestion {
  const enriched = item as ReviewItemWithMeta;
  return pickVariantForMistake({
    unitIds: enriched.unitIds,
    knowledgePoints: enriched.knowledgePoints,
    stemText: item.stemText,
    excludeIds,
  });
}

function getVariantState(itemId: string): VariantCheckState | undefined {
  return variantStateByItem.value[itemId];
}

function isVariantOpen(itemId: string): boolean {
  return Boolean(variantStateByItem.value[itemId]?.open);
}

function isVariantPassed(itemId: string): boolean {
  const st = variantStateByItem.value[itemId];
  return Boolean(
    st && st.selectedIndex !== null && st.selectedIndex === st.question.correctIndex,
  );
}

function toggleVariantCheck(item: ReviewTodayItem): void {
  const existing = variantStateByItem.value[item.id];
  if (existing) {
    variantStateByItem.value = {
      ...variantStateByItem.value,
      [item.id]: { ...existing, open: !existing.open },
    };
    return;
  }
  const question = pickItemVariant(item);
  variantStateByItem.value = {
    ...variantStateByItem.value,
    [item.id]: {
      open: true,
      question,
      selectedIndex: null,
      showHint: false,
      seenIds: [question.id],
    },
  };
}

function selectVariantOption(itemId: string, optionIndex: number): void {
  const existing = variantStateByItem.value[itemId];
  if (!existing) return;
  variantStateByItem.value = {
    ...variantStateByItem.value,
    [itemId]: {
      ...existing,
      selectedIndex: optionIndex,
    },
  };
}

function toggleVariantHint(itemId: string): void {
  const existing = variantStateByItem.value[itemId];
  if (!existing) return;
  variantStateByItem.value = {
    ...variantStateByItem.value,
    [itemId]: {
      ...existing,
      showHint: !existing.showHint,
    },
  };
}

function switchNextVariant(item: ReviewTodayItem): void {
  const existing = variantStateByItem.value[item.id];
  const seenIds = existing ? [...existing.seenIds] : [];
  const nextQuestion = pickItemVariant(item, seenIds);
  const nextSeen = seenIds.includes(nextQuestion.id)
    ? [...seenIds.filter((id) => id !== nextQuestion.id), nextQuestion.id]
    : [...seenIds, nextQuestion.id];
  variantStateByItem.value = {
    ...variantStateByItem.value,
    [item.id]: {
      open: true,
      question: nextQuestion,
      selectedIndex: null,
      showHint: false,
      seenIds: nextSeen,
    },
  };
}

function stopSpeaking(): void {
  speaker.stop();
  speakingItemId.value = null;
}

function buildSpeakableText(item: ReviewTodayItem): string {
  if (item.stemText?.trim()) {
    return `第${item.questionNo}题。${item.stemText.trim()}`;
  }
  if (item.hasImage === false) {
    return `第${item.questionNo}题。这是一道极速手录题，请先核对题目内容并在草稿纸上独立重做一遍。`;
  }
  return `第${item.questionNo}题。请看纸质原卷题目，先在草稿纸上独立重做一遍。`;
}

function toggleSpeakItem(item: ReviewTodayItem): void {
  if (speakingItemId.value === item.id) {
    stopSpeaking();
    return;
  }
  if (!speaker.supported) {
    showToast('当前浏览器暂不支持语音朗读', '');
    return;
  }
  const text = buildSpeakableText(item);
  const started = speaker.speak(text, {
    onStart: () => {
      speakingItemId.value = item.id;
    },
    onEnd: () => {
      if (speakingItemId.value === item.id) {
        speakingItemId.value = null;
      }
    },
    onError: () => {
      if (speakingItemId.value === item.id) {
        speakingItemId.value = null;
      }
    },
  });
  if (started) {
    speakingItemId.value = item.id;
  }
}

function isItemCovered(itemId: string): boolean {
  return coverModeEnabled.value && !peekingIds.value.includes(itemId);
}

function togglePeekItem(itemId: string): void {
  if (peekingIds.value.includes(itemId)) {
    peekingIds.value = peekingIds.value.filter((id) => id !== itemId);
  } else {
    peekingIds.value = [...peekingIds.value, itemId];
  }
}

function toggleCoverMode(): void {
  coverModeEnabled.value = !coverModeEnabled.value;
  peekingIds.value = [];
}

function resolveReviewUnits(item: ReviewTodayItem): {
  units: Grade4UnitMeta[];
  isSuggested: boolean;
} {
  const enriched = item as ReviewItemWithMeta;
  const rawIds =
    Array.isArray(enriched.unitIds) && enriched.unitIds.length > 0
      ? enriched.unitIds
      : extractGrade4UnitIdsFromKnowledgePoints(enriched.knowledgePoints);
  const tagged = rawIds
    .map((uid) => getGrade4UnitById(uid))
    .filter((meta): meta is Grade4UnitMeta => Boolean(meta));
  if (tagged.length > 0) {
    return { units: tagged, isSuggested: false };
  }
  if (item.stemText?.trim()) {
    const suggested = suggestGrade4UnitsFromText(item.stemText, 1);
    if (suggested.length > 0) {
      return { units: suggested, isSuggested: true };
    }
  }
  return { units: [], isSuggested: false };
}

function buildHeatmapSyncNotice(item?: ReviewTodayItem): string {
  const unitInfo = item ? resolveReviewUnits(item) : null;
  const unitNames =
    unitInfo && !unitInfo.isSuggested && unitInfo.units.length > 0
      ? unitInfo.units.map((u) => u.badgeLabel).join('、')
      : '';
  return unitNames
    ? `本题所属四年级单元进度将同步回写到羊驼热力图（${unitNames}）。`
    : '本题所属四年级单元进度将同步回写到羊驼热力图。';
}

function handlePrevQuestion(): void {
  stopSpeaking();
  prevQuestion();
}

function handleNextQuestion(): void {
  stopSpeaking();
  nextQuestion();
}

function handleChildChoice(
  item: ReviewTodayItem,
  choice: ChildSelfChoice,
): void {
  stopSpeaking();
  recordChildChoice(item, choice);
}

async function handleSubmitChildBatchVerification(): Promise<void> {
  stopSpeaking();
  const hasMastered = childBatchSummary.value.masteredCount > 0;
  const ok = await submitChildBatchVerification();
  if (ok && hasMastered) {
    heatmapSyncNotice.value = buildHeatmapSyncNotice();
  }
}

async function handleRecordOutcome(
  item: ReviewTodayItem,
  outcome: ReviewOutcome,
): Promise<void> {
  stopSpeaking();
  const ok = await recordOutcome(item, outcome);
  if (ok && outcome === 'independent_correct') {
    heatmapSyncNotice.value = buildHeatmapSyncNotice(item);
  }
}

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

onBeforeUnmount(() => {
  speaker.dispose();
});

watch(
  () => [
    currentItem.value?.id ?? '',
    childCurrentItem.value?.id ?? '',
    viewMode.value,
    childVerifyPhase.value,
  ],
  () => {
    stopSpeaking();
    peekingIds.value = [];
  },
);

watch(
  () => auth.selectedId,
  () => {
    stopSpeaking();
    peekingIds.value = [];
    heatmapSyncNotice.value = '';
    variantStateByItem.value = {};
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
  <p v-if="heatmapSyncNotice" role="status" class="mp-heatmap-sync-banner">
    🌿 {{ heatmapSyncNotice }}
  </p>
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
              <span
                v-for="u in resolveReviewUnits(entry.item).units"
                :key="`verify-unit-${entry.item.id}-${u.id}`"
                class="mp-review-unit-chip"
                :class="{
                  'is-suggested': resolveReviewUnits(entry.item).isSuggested,
                }"
              >
                📍 {{ u.badgeLabel }}
              </span>
            </div>
            <p
              v-if="entry.item.stemText"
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
          @click="handleSubmitChildBatchVerification"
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
          <div class="mp-card-head-badges">
            <span
              v-if="childCurrentItem.hasImage === false"
              class="mp-manual-review-pill"
              >✍️ 极速手录题</span
            >
            <span class="focus-stage-pill"
              >第{{ childCurrentItem.stage + 1 }}次复习</span
            >
          </div>
        </div>

        <div
          v-if="resolveReviewUnits(childCurrentItem).units.length"
          class="mp-review-unit-row"
        >
          <span
            v-for="u in resolveReviewUnits(childCurrentItem).units"
            :key="`child-unit-${u.id}`"
            class="mp-review-unit-chip"
            :class="{
              'is-suggested': resolveReviewUnits(childCurrentItem).isSuggested,
            }"
          >
            📍 {{ u.badgeLabel }}
          </span>
        </div>

        <!-- 语音朗读、遮盖旧错重做与同源变式检验工具栏 -->
        <div class="mp-review-assist-bar">
          <button
            type="button"
            class="mp-assist-btn is-audio"
            :aria-pressed="speakingItemId === childCurrentItem.id"
            @click="toggleSpeakItem(childCurrentItem)"
          >
            {{
              speakingItemId === childCurrentItem.id
                ? '⏹ 停止朗读'
                : '🔊 朗读题目'
            }}
          </button>
          <button
            type="button"
            class="mp-assist-btn is-cover"
            :aria-pressed="coverModeEnabled"
            @click="toggleCoverMode"
          >
            {{
              coverModeEnabled
                ? '🙈 遮盖旧错重做：已开启'
                : '👁 遮盖旧错重做：已关闭'
            }}
          </button>
          <button
            type="button"
            class="mp-assist-btn is-variant"
            :aria-expanded="isVariantOpen(childCurrentItem.id)"
            @click="toggleVariantCheck(childCurrentItem)"
          >
            {{
              isVariantOpen(childCurrentItem.id)
                ? '收起变式检验'
                : '🧪 变式题举一反三'
            }}
          </button>
        </div>

        <ol class="mp-redo-steps" aria-label="独立重做四步引导">
          <li v-for="stepLabel in REDO_STEPS" :key="stepLabel">
            {{ stepLabel }}
          </li>
        </ol>

        <div
          v-if="childCurrentItem.stemText"
          class="focus-stem-box child-stem-box"
        >
          <p class="clean-text">{{ childCurrentItem.stemText }}</p>
        </div>
        <div v-else-if="childCurrentItem.hasImage === false" class="quality-note">
          这是一道极速手录题（暂未填参考答案），请先在草稿纸上独立重做，完成后点击下方按钮。
        </div>
        <div v-else class="quality-note">
          这道题请先用纸质原卷（遮住旧答案）独立重做一遍，完成后点击下方按钮。
        </div>

        <!-- 嵌入式同源变式举一反三检验卡片（页内嵌入式展开） -->
        <section
          v-if="
            isVariantOpen(childCurrentItem.id) &&
            getVariantState(childCurrentItem.id)
          "
          class="mp-variant-card"
          aria-label="同源变式举一反三检验"
        >
          <div class="mp-variant-head">
            <div>
              <span class="mp-variant-eyebrow">🧪 检验是否真懂（换数同源变式）</span>
              <h3>{{ getVariantState(childCurrentItem.id)!.question.title }}</h3>
            </div>
            <span class="mp-review-unit-chip">
              📍 {{ getVariantState(childCurrentItem.id)!.question.unitLabel }}
            </span>
          </div>
          <p class="mp-variant-question">
            {{ getVariantState(childCurrentItem.id)!.question.question }}
          </p>
          <div class="mp-variant-options" role="group" aria-label="变式题选项">
            <button
              v-for="(opt, optIdx) in getVariantState(childCurrentItem.id)!
                .question.options"
              :key="`child-vopt-${optIdx}`"
              type="button"
              class="mp-variant-opt-btn"
              :class="{
                'is-picked':
                  getVariantState(childCurrentItem.id)!.selectedIndex ===
                  optIdx,
                'is-correct':
                  getVariantState(childCurrentItem.id)!.selectedIndex !==
                    null &&
                  optIdx ===
                    getVariantState(childCurrentItem.id)!.question.correctIndex,
                'is-wrong':
                  getVariantState(childCurrentItem.id)!.selectedIndex ===
                    optIdx &&
                  optIdx !==
                    getVariantState(childCurrentItem.id)!.question.correctIndex,
              }"
              @click="selectVariantOption(childCurrentItem.id, optIdx)"
            >
              <span class="mp-variant-letter">{{ OPTION_LETTERS[optIdx] }}</span>
              <span>{{ opt }}</span>
            </button>
          </div>

          <div class="mp-variant-toolbar">
            <button
              type="button"
              class="mp-variant-sub-btn"
              :aria-expanded="getVariantState(childCurrentItem.id)!.showHint"
              @click="toggleVariantHint(childCurrentItem.id)"
            >
              {{
                getVariantState(childCurrentItem.id)!.showHint
                  ? '收起锦囊'
                  : '💡 思路锦囊'
              }}
            </button>
            <button
              type="button"
              class="mp-variant-sub-btn"
              @click="switchNextVariant(childCurrentItem)"
            >
              🔄 再换一道变式
            </button>
          </div>

          <p
            v-if="getVariantState(childCurrentItem.id)!.showHint"
            class="mp-variant-hint"
          >
            💡 {{ getVariantState(childCurrentItem.id)!.question.hint }}
          </p>

          <div
            v-if="getVariantState(childCurrentItem.id)!.selectedIndex !== null"
            class="mp-variant-feedback"
            :class="isVariantPassed(childCurrentItem.id) ? 'is-pass' : 'is-retry'"
            role="status"
            aria-live="polite"
          >
            <strong v-if="isVariantPassed(childCurrentItem.id)">
              🎉 举一反三通过，不是背答案！
            </strong>
            <strong v-else>
              🌱 差一点点！再看看解析，换一道同源变式巩固一下吧
            </strong>
            <p>{{ getVariantState(childCurrentItem.id)!.question.explanation }}</p>
            <button
              v-if="isVariantPassed(childCurrentItem.id)"
              type="button"
              class="primary-link mp-variant-pass-btn"
              :disabled="busy"
              @click="handleChildChoice(childCurrentItem, 'mastered')"
            >
              ✅ 确认我会了，进下一题
            </button>
          </div>
        </section>

        <!-- 遮盖旧错提醒区域：默认遮盖错因与旧错线索，独立重做后再一键掀开核对 -->
        <section
          v-if="isItemCovered(childCurrentItem.id)"
          class="mp-cover-shield"
          aria-label="旧错提醒已遮盖"
        >
          <p class="small">
            🙈 已遮盖旧错原因与思路提醒，先在草稿纸上独立做一遍，做完再掀开核对。
          </p>
          <button
            type="button"
            class="mp-cover-peek-btn"
            @click="togglePeekItem(childCurrentItem.id)"
          >
            一键掀开核对错因提醒
          </button>
        </section>

        <div
          v-else-if="childCurrentItem.errorReasons.length || coverModeEnabled"
          class="mp-cover-revealed"
        >
          <div class="mp-cover-revealed-head">
            <span class="small">错因提醒与检查要点</span>
            <button
              v-if="coverModeEnabled"
              type="button"
              class="mp-cover-rehide-btn"
              @click="togglePeekItem(childCurrentItem.id)"
            >
              重新遮盖
            </button>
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
          <p v-else class="small">本题暂无特定错因标签，核对步骤与单位即可。</p>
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
              @click="handleChildChoice(childCurrentItem, 'review_hint')"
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
            @click="handleChildChoice(childCurrentItem, 'mastered')"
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
            @click="handleChildChoice(childCurrentItem, 'later')"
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
        <div class="mp-card-head-badges">
          <span
            v-if="currentItem.hasImage === false"
            class="mp-manual-review-pill"
            >✍️ 极速手录题</span
          >
          <span class="focus-stage-pill"
            >第{{ currentItem.stage + 1 }}次复习</span
          >
        </div>
      </div>

      <div
        v-if="resolveReviewUnits(currentItem).units.length"
        class="mp-review-unit-row"
      >
        <span
          v-for="u in resolveReviewUnits(currentItem).units"
          :key="`focus-unit-${u.id}`"
          class="mp-review-unit-chip"
          :class="{
            'is-suggested': resolveReviewUnits(currentItem).isSuggested,
          }"
        >
          📍 {{ u.badgeLabel }}
        </span>
      </div>

      <!-- 语音朗读、遮盖旧错重做与同源变式举一反三工具栏 -->
      <div class="mp-review-assist-bar">
        <button
          type="button"
          class="mp-assist-btn is-audio"
          :aria-pressed="speakingItemId === currentItem.id"
          @click="toggleSpeakItem(currentItem)"
        >
          {{
            speakingItemId === currentItem.id ? '⏹ 停止朗读' : '🔊 朗读题目'
          }}
        </button>
        <button
          type="button"
          class="mp-assist-btn is-cover"
          :aria-pressed="coverModeEnabled"
          @click="toggleCoverMode"
        >
          {{
            coverModeEnabled
              ? '🙈 遮盖旧错重做：已开启'
              : '👁 遮盖旧错重做：已关闭'
          }}
        </button>
        <button
          type="button"
          class="mp-assist-btn is-variant"
          :aria-expanded="isVariantOpen(currentItem.id)"
          @click="toggleVariantCheck(currentItem)"
        >
          {{
            isVariantOpen(currentItem.id)
              ? '收起变式检验'
              : '🧪 变式题举一反三'
          }}
        </button>
      </div>

      <ol class="mp-redo-steps" aria-label="独立重做四步引导">
        <li v-for="stepLabel in REDO_STEPS" :key="stepLabel">
          {{ stepLabel }}
        </li>
      </ol>

      <div v-if="currentItem.stemText" class="focus-stem-box">
        <p class="clean-text">{{ currentItem.stemText }}</p>
      </div>
      <div v-else-if="currentItem.hasImage === false" class="quality-note">
        这是一道极速手录题（暂未填参考答案），请点下方「查看错题详情」核对完整题干或补充答案，独立重做后再标记掌握。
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

      <!-- 嵌入式同源变式举一反三检验卡片（页内嵌入式展开） -->
      <section
        v-if="isVariantOpen(currentItem.id) && getVariantState(currentItem.id)"
        class="mp-variant-card"
        aria-label="同源变式举一反三检验"
      >
        <div class="mp-variant-head">
          <div>
            <span class="mp-variant-eyebrow">🧪 检验是否真懂（换数同源变式）</span>
            <h3>{{ getVariantState(currentItem.id)!.question.title }}</h3>
          </div>
          <span class="mp-review-unit-chip">
            📍 {{ getVariantState(currentItem.id)!.question.unitLabel }}
          </span>
        </div>
        <p class="mp-variant-question">
          {{ getVariantState(currentItem.id)!.question.question }}
        </p>
        <div class="mp-variant-options" role="group" aria-label="变式题选项">
          <button
            v-for="(opt, optIdx) in getVariantState(currentItem.id)!.question
              .options"
            :key="`focus-vopt-${optIdx}`"
            type="button"
            class="mp-variant-opt-btn"
            :class="{
              'is-picked':
                getVariantState(currentItem.id)!.selectedIndex === optIdx,
              'is-correct':
                getVariantState(currentItem.id)!.selectedIndex !== null &&
                optIdx ===
                  getVariantState(currentItem.id)!.question.correctIndex,
              'is-wrong':
                getVariantState(currentItem.id)!.selectedIndex === optIdx &&
                optIdx !==
                  getVariantState(currentItem.id)!.question.correctIndex,
            }"
            @click="selectVariantOption(currentItem.id, optIdx)"
          >
            <span class="mp-variant-letter">{{ OPTION_LETTERS[optIdx] }}</span>
            <span>{{ opt }}</span>
          </button>
        </div>

        <div class="mp-variant-toolbar">
          <button
            type="button"
            class="mp-variant-sub-btn"
            :aria-expanded="getVariantState(currentItem.id)!.showHint"
            @click="toggleVariantHint(currentItem.id)"
          >
            {{
              getVariantState(currentItem.id)!.showHint
                ? '收起锦囊'
                : '💡 思路锦囊'
            }}
          </button>
          <button
            type="button"
            class="mp-variant-sub-btn"
            @click="switchNextVariant(currentItem)"
          >
            🔄 再换一道变式
          </button>
        </div>

        <p
          v-if="getVariantState(currentItem.id)!.showHint"
          class="mp-variant-hint"
        >
          💡 {{ getVariantState(currentItem.id)!.question.hint }}
        </p>

        <div
          v-if="getVariantState(currentItem.id)!.selectedIndex !== null"
          class="mp-variant-feedback"
          :class="isVariantPassed(currentItem.id) ? 'is-pass' : 'is-retry'"
          role="status"
          aria-live="polite"
        >
          <strong v-if="isVariantPassed(currentItem.id)">
            🎉 举一反三通过，不是背答案！
          </strong>
          <strong v-else>
            🌱 差一点点！先看解析理清思路，再换一道同源变式试试吧
          </strong>
          <p>{{ getVariantState(currentItem.id)!.question.explanation }}</p>
          <button
            v-if="isVariantPassed(currentItem.id)"
            type="button"
            class="primary-link mp-variant-pass-btn"
            :disabled="busy"
            @click="handleRecordOutcome(currentItem, 'independent_correct')"
          >
            ✅ 顺手记为独立掌握
          </button>
        </div>
      </section>

      <!-- 遮盖旧错重做核对区：默认隐藏错因与旧解法，独立做完再一键掀开核对 -->
      <section
        v-if="isItemCovered(currentItem.id)"
        class="mp-cover-shield"
        aria-label="旧错原因与参考核对已遮盖"
      >
        <p class="small">
          🙈 已遮盖上次错因与参考提示，先让孩子在草稿纸独立重做，完成后一键掀开核对。
        </p>
        <button
          type="button"
          class="mp-cover-peek-btn"
          @click="togglePeekItem(currentItem.id)"
        >
          一键掀开核对答案与错因
        </button>
      </section>

      <section v-else class="mp-cover-revealed" aria-label="错因提醒与核对区">
        <div class="mp-cover-revealed-head">
          <span class="small">参考核对与错因提醒</span>
          <button
            v-if="coverModeEnabled"
            type="button"
            class="mp-cover-rehide-btn"
            @click="togglePeekItem(currentItem.id)"
          >
            重新遮盖
          </button>
        </div>
        <div v-if="currentItem.errorReasons.length" class="focus-reason-chips">
          <span
            v-for="reason in currentItem.errorReasons"
            :key="reason"
            class="reason-chip"
            >{{ reason }}</span
          >
        </div>
        <ul class="mp-cover-hint-list">
          <li
            v-for="(tip, idx) in buildHintSteps(currentItem)"
            :key="`focus-tip-${idx}`"
          >
            {{ tip }}
          </li>
        </ul>
      </section>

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
          @click="handleRecordOutcome(currentItem, 'independent_correct')"
        >
          我会了（彻底掌握）
        </button>
        <button
          type="button"
          class="focus-action-btn is-help"
          :disabled="busy"
          @click="handleRecordOutcome(currentItem, 'needed_help')"
        >
          再看思路
        </button>
        <button
          type="button"
          class="focus-action-btn is-later"
          :disabled="busy"
          @click="handleRecordOutcome(currentItem, 'skipped')"
        >
          明天再练
        </button>
      </div>

      <div class="focus-nav">
        <div class="focus-nav-links">
          <button
            type="button"
            :disabled="busy || activeIndex === 0"
            @click="handlePrevQuestion"
          >
            上一题
          </button>
          <button
            type="button"
            :disabled="busy || activeIndex >= items.length - 1"
            @click="handleNextQuestion"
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
      <div class="mp-list-card-head">
        <div>
          <div class="mp-list-title-row">
            <h2>第{{ item.questionNo }}题</h2>
            <span v-if="item.hasImage === false" class="mp-manual-review-pill">
              ✍️ 手录题
            </span>
          </div>
          <p class="small">{{ item.title }} · 第{{ item.stage + 1 }}次复习</p>
        </div>
        <div class="mp-list-head-actions">
          <button
            type="button"
            class="mp-assist-btn is-audio is-compact"
            :aria-pressed="speakingItemId === item.id"
            @click="toggleSpeakItem(item)"
          >
            {{ speakingItemId === item.id ? '⏹ 停止' : '🔊 朗读题目' }}
          </button>
          <button
            type="button"
            class="mp-assist-btn is-variant is-compact"
            :aria-expanded="isVariantOpen(item.id)"
            @click="toggleVariantCheck(item)"
          >
            {{ isVariantOpen(item.id) ? '收起变式' : '🧪 变式举一反三' }}
          </button>
        </div>
      </div>
      <div
        v-if="resolveReviewUnits(item).units.length"
        class="mp-review-unit-row"
      >
        <span
          v-for="u in resolveReviewUnits(item).units"
          :key="`list-unit-${item.id}-${u.id}`"
          class="mp-review-unit-chip"
          :class="{ 'is-suggested': resolveReviewUnits(item).isSuggested }"
        >
          📍 {{ u.badgeLabel }}
        </span>
      </div>
      <div v-if="item.errorReasons.length && !isItemCovered(item.id)" class="focus-reason-chips">
        <span
          v-for="reason in item.errorReasons"
          :key="reason"
          class="reason-chip"
          >{{ reason }}</span
        >
      </div>
      <div v-else-if="item.errorReasons.length && isItemCovered(item.id)" class="mp-cover-inline">
        <span class="small">🙈 旧错原因已遮盖</span>
        <button
          type="button"
          class="mp-cover-rehide-btn"
          @click="togglePeekItem(item.id)"
        >
          掀开
        </button>
      </div>
      <p v-if="item.stemText" class="clean-text">{{ item.stemText }}</p>
      <p v-else-if="item.hasImage === false" class="quality-note">
        这是一道极速手录题（暂未填参考答案），可点击下方「复习记录与题面」查看完整题干。
      </p>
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

      <!-- 列表视图嵌入式变式题检验卡片 -->
      <section
        v-if="isVariantOpen(item.id) && getVariantState(item.id)"
        class="mp-variant-card"
        aria-label="同源变式举一反三检验"
      >
        <div class="mp-variant-head">
          <div>
            <span class="mp-variant-eyebrow">🧪 检验是否真懂（换数同源变式）</span>
            <h3>{{ getVariantState(item.id)!.question.title }}</h3>
          </div>
          <span class="mp-review-unit-chip">
            📍 {{ getVariantState(item.id)!.question.unitLabel }}
          </span>
        </div>
        <p class="mp-variant-question">
          {{ getVariantState(item.id)!.question.question }}
        </p>
        <div class="mp-variant-options" role="group" aria-label="变式题选项">
          <button
            v-for="(opt, optIdx) in getVariantState(item.id)!.question.options"
            :key="`list-vopt-${item.id}-${optIdx}`"
            type="button"
            class="mp-variant-opt-btn"
            :class="{
              'is-picked': getVariantState(item.id)!.selectedIndex === optIdx,
              'is-correct':
                getVariantState(item.id)!.selectedIndex !== null &&
                optIdx === getVariantState(item.id)!.question.correctIndex,
              'is-wrong':
                getVariantState(item.id)!.selectedIndex === optIdx &&
                optIdx !== getVariantState(item.id)!.question.correctIndex,
            }"
            @click="selectVariantOption(item.id, optIdx)"
          >
            <span class="mp-variant-letter">{{ OPTION_LETTERS[optIdx] }}</span>
            <span>{{ opt }}</span>
          </button>
        </div>
        <div class="mp-variant-toolbar">
          <button
            type="button"
            class="mp-variant-sub-btn"
            :aria-expanded="getVariantState(item.id)!.showHint"
            @click="toggleVariantHint(item.id)"
          >
            {{ getVariantState(item.id)!.showHint ? '收起锦囊' : '💡 思路锦囊' }}
          </button>
          <button
            type="button"
            class="mp-variant-sub-btn"
            @click="switchNextVariant(item)"
          >
            🔄 再换一道变式
          </button>
        </div>
        <p v-if="getVariantState(item.id)!.showHint" class="mp-variant-hint">
          💡 {{ getVariantState(item.id)!.question.hint }}
        </p>
        <div
          v-if="getVariantState(item.id)!.selectedIndex !== null"
          class="mp-variant-feedback"
          :class="isVariantPassed(item.id) ? 'is-pass' : 'is-retry'"
          role="status"
          aria-live="polite"
        >
          <strong v-if="isVariantPassed(item.id)">
            🎉 举一反三通过，不是背答案！
          </strong>
          <strong v-else>
            🌱 差一点点！看看解析，再换一道巩固一下
          </strong>
          <p>{{ getVariantState(item.id)!.question.explanation }}</p>
          <button
            v-if="isVariantPassed(item.id)"
            type="button"
            class="primary-link mp-variant-pass-btn"
            :disabled="busy"
            @click="handleRecordOutcome(item, 'independent_correct')"
          >
            ✅ 顺手记为独立掌握
          </button>
        </div>
      </section>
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
          @click="handleRecordOutcome(item, 'independent_correct')"
        >
          我会了（彻底掌握）
        </button>
        <button
          type="button"
          :disabled="busy"
          @click="handleRecordOutcome(item, 'needed_help')"
        >
          再看思路
        </button>
        <button
          type="button"
          :disabled="busy"
          @click="handleRecordOutcome(item, 'skipped')"
        >
          明天再练
        </button>
      </div>
      <RouterLink :to="`/mistakes/${item.id}`">复习记录与题面</RouterLink>
    </article>
  </div>

  <!-- 复习页右下角一键呼出手写草稿纸（复用 @math/shared 共享笔迹引擎） -->
  <MathScratchpadOverlay :context-key="scratchpadContextKey" />
</template>

<style scoped>
.mp-heatmap-sync-banner {
  margin: 12px 0;
  padding: 12px 14px;
  border-radius: var(--star-radius-sm, 10px);
  background: var(--mp-pill-mint-bg, #dff7ec);
  border: 1px solid var(--mp-pill-mint-border, rgba(4, 120, 87, 0.28));
  color: var(--mp-pill-mint-ink, #065f46);
  font-size: 14px;
  font-weight: 700;
}

.mp-review-unit-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 10px 0 4px;
}

.mp-review-unit-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 10px;
  border-radius: var(--star-radius-pill, 999px);
  background: var(--mp-pill-sky-bg, #e4f4ff);
  border: 1px solid var(--mp-pill-sky-border, rgba(2, 132, 199, 0.26));
  color: var(--mp-pill-sky-ink, #075985);
  font-size: 12px;
  font-weight: 700;
}

.mp-review-unit-chip.is-suggested {
  background: var(--mp-pill-apricot-bg, #ffefdc);
  border-color: var(--mp-pill-apricot-border, rgba(180, 83, 9, 0.28));
  color: var(--mp-pill-apricot-ink, #92400e);
}

.mp-review-assist-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin: 12px 0 10px;
}

.editor-panel .mp-assist-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 44px;
  padding: 8px 14px;
  border-radius: var(--star-radius-pill, 999px);
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
}

.editor-panel .mp-assist-btn.is-audio {
  background: var(--mp-pill-sky-bg, #e4f4ff);
  border: 1.5px solid var(--mp-pill-sky-border, rgba(2, 132, 199, 0.3));
  color: var(--mp-pill-sky-ink, #075985);
}

.editor-panel .mp-assist-btn.is-audio[aria-pressed='true'] {
  background: var(--mp-pill-mint-bg, #dff7ec);
  border-color: var(--mp-pill-mint-border, rgba(4, 120, 87, 0.42));
  color: var(--mp-pill-mint-ink, #065f46);
}

.editor-panel .mp-assist-btn.is-cover {
  background: var(--mp-pill-lavender-bg, #efeaff);
  border: 1.5px solid var(--mp-pill-lavender-border, rgba(112, 68, 214, 0.26));
  color: var(--mp-pill-lavender-ink, #5230a8);
}

.editor-panel .mp-assist-btn.is-variant {
  background: var(--mp-pill-mint-bg, #dff7ec);
  border: 1.5px solid var(--mp-pill-mint-border, rgba(4, 120, 87, 0.34));
  color: var(--mp-pill-mint-ink, #065f46);
}

.mp-card-head-badges,
.mp-list-title-row,
.mp-list-head-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.mp-manual-review-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 10px;
  border-radius: var(--star-radius-pill, 999px);
  background: var(--mp-pill-lavender-bg, #efeaff);
  border: 1px solid var(--mp-pill-lavender-border, rgba(112, 68, 214, 0.26));
  color: var(--mp-pill-lavender-ink, #5230a8);
  font-size: 12px;
  font-weight: 800;
}

/* v17 嵌入式同源变式举一反三检验卡片（页内嵌入式展开） */
.mp-variant-card {
  margin: 14px 0;
  padding: 16px;
  border-radius: var(--star-radius-md, 16px);
  background: var(--mp-card-mint, linear-gradient(135deg, #e4fbf2 0%, #f6fefb 100%));
  border: 1.5px solid var(--mp-pill-mint-border, rgba(4, 120, 87, 0.3));
  display: grid;
  gap: 12px;
}

.mp-variant-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.mp-variant-eyebrow {
  display: inline-block;
  font-size: 12px;
  font-weight: 800;
  color: var(--mp-pill-mint-ink, #065f46);
}

.mp-variant-head h3 {
  margin: 4px 0 0;
  font-size: 16px;
  color: var(--star-ink, #1e2d48);
}

.mp-variant-question {
  margin: 0;
  padding: 12px 14px;
  border-radius: var(--star-radius-sm, 12px);
  background: var(--mp-card-glass, rgba(255, 255, 255, 0.94));
  border: 1px solid var(--star-border, rgba(58, 92, 168, 0.16));
  font-size: 15px;
  font-weight: 700;
  line-height: 1.65;
  color: var(--star-ink, #1e2d48);
}

.mp-variant-options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.editor-panel .mp-variant-opt-btn {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 48px;
  padding: 10px 14px;
  border-radius: var(--star-radius-sm, 12px);
  border: 1.5px solid var(--star-border, rgba(58, 92, 168, 0.2));
  background: var(--mp-option-bg, rgba(255, 255, 255, 0.95));
  color: var(--star-ink, #1e2d48);
  font-size: 14px;
  font-weight: 700;
  text-align: left;
  cursor: pointer;
}

.editor-panel .mp-variant-opt-btn.is-correct {
  background: var(--mp-pill-mint-bg, #dff7ec);
  border-color: var(--mp-pill-mint-border, rgba(4, 120, 87, 0.52));
  color: var(--mp-pill-mint-ink, #065f46);
}

.editor-panel .mp-variant-opt-btn.is-wrong {
  background: var(--mp-pill-apricot-bg, #ffefdc);
  border-color: var(--mp-pill-apricot-border, rgba(180, 83, 9, 0.45));
  color: var(--mp-pill-apricot-ink, #92400e);
}

.mp-variant-letter {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: var(--mp-pill-sky-bg, #e4f4ff);
  color: var(--mp-pill-sky-ink, #075985);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  font-weight: 800;
  flex-shrink: 0;
}

.mp-variant-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.editor-panel .mp-variant-sub-btn {
  min-height: 40px;
  padding: 6px 14px;
  border-radius: var(--star-radius-pill, 999px);
  background: var(--mp-pill-bg, rgba(255, 255, 255, 0.92));
  border: 1px solid var(--star-border, rgba(58, 92, 168, 0.22));
  color: var(--star-ink, #1e2d48);
  font-size: 13px;
  font-weight: 700;
}

.mp-variant-hint {
  margin: 0;
  padding: 10px 12px;
  border-radius: var(--star-radius-sm, 10px);
  background: var(--mp-card-sky, linear-gradient(135deg, #e7f6ff 0%, #f6fbff 100%));
  border: 1px solid var(--mp-pill-sky-border, rgba(2, 132, 199, 0.24));
  color: var(--mp-pill-sky-ink, #075985);
  font-size: 13px;
  line-height: 1.6;
}

.mp-variant-feedback {
  padding: 12px 14px;
  border-radius: var(--star-radius-sm, 12px);
  display: grid;
  gap: 8px;
  font-size: 14px;
  line-height: 1.6;
}

.mp-variant-feedback p {
  margin: 0;
}

.mp-variant-feedback.is-pass {
  background: var(--mp-pill-mint-bg, #dff7ec);
  border: 1.5px solid var(--mp-pill-mint-border, rgba(4, 120, 87, 0.4));
  color: var(--mp-pill-mint-ink, #065f46);
}

.mp-variant-feedback.is-retry {
  background: var(--mp-pill-apricot-bg, #ffefdc);
  border: 1.5px solid var(--mp-pill-apricot-border, rgba(180, 83, 9, 0.34));
  color: var(--mp-pill-apricot-ink, #92400e);
}

.mp-variant-pass-btn {
  justify-self: start;
}

:global(body.eye-care) .mp-variant-card {
  background: var(--mp-card-mint, linear-gradient(135deg, #e6eedf 0%, #f7f3e6 100%));
  border-color: var(--mp-pill-mint-border, rgba(30, 77, 43, 0.3));
}

:global(body.eye-care) .mp-variant-eyebrow {
  color: var(--mp-pill-mint-ink, #1e4d2b);
}

:global(body.eye-care) .mp-variant-question {
  background: var(--star-surface, #fcf7eb);
  border-color: rgba(122, 92, 50, 0.24);
}

:global(body.eye-care) .mp-variant-feedback.is-pass {
  background: var(--mp-pill-mint-bg, #dbe6d0);
  border-color: var(--mp-pill-mint-border, rgba(30, 77, 43, 0.34));
  color: var(--mp-pill-mint-ink, #1e4d2b);
}

:global(body.eye-care) .mp-variant-feedback.is-retry {
  background: var(--mp-pill-apricot-bg, #f3e2be);
  border-color: var(--mp-pill-apricot-border, rgba(122, 83, 30, 0.34));
  color: var(--mp-pill-apricot-ink, #5c3f14);
}

.editor-panel .mp-assist-btn.is-compact {
  padding: 6px 12px;
  font-size: 13px;
  flex-shrink: 0;
}

.mp-redo-steps {
  list-style: none;
  margin: 0 0 12px;
  padding: 10px 12px;
  border-radius: var(--star-radius-sm, 10px);
  background: var(--mp-card-mint, linear-gradient(135deg, #e4fbf2 0%, #f6fefb 100%));
  border: 1px solid var(--mp-pill-mint-border, rgba(4, 120, 87, 0.2));
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px 12px;
  font-size: 13px;
  font-weight: 600;
  color: var(--star-ink, #1e2d48);
}

.mp-cover-shield {
  margin: 12px 0;
  padding: 14px;
  border-radius: var(--star-radius-md, 16px);
  background: var(--mp-card-lavender, linear-gradient(135deg, #f0ecff 0%, #faf8ff 100%));
  border: 1.5px dashed var(--mp-pill-lavender-border, rgba(112, 68, 214, 0.3));
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.mp-cover-shield .small {
  margin: 0;
  color: var(--star-ink, #1e2d48);
  flex: 1 1 220px;
}

.editor-panel .mp-cover-peek-btn {
  min-height: 44px;
  padding: 8px 14px;
  border-radius: var(--star-radius-pill, 999px);
  background: var(--mp-pill-bg, rgba(255, 255, 255, 0.94));
  border: 1.5px solid var(--mp-pill-lavender-border, rgba(112, 68, 214, 0.34));
  color: var(--mp-pill-lavender-ink, #5230a8);
  font-size: 13px;
  font-weight: 800;
}

.mp-cover-revealed {
  margin: 12px 0;
  padding: 12px 14px;
  border-radius: var(--star-radius-md, 16px);
  background: var(--mp-card-apricot, linear-gradient(135deg, #fff1e2 0%, #fffaf4 100%));
  border: 1px solid var(--mp-pill-apricot-border, rgba(180, 83, 9, 0.24));
  display: grid;
  gap: 8px;
}

.mp-cover-revealed-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.mp-cover-revealed-head .small {
  margin: 0;
  font-weight: 700;
  color: var(--mp-pill-apricot-ink, #92400e);
}

.editor-panel .mp-cover-rehide-btn {
  min-height: 36px;
  padding: 4px 12px;
  border-radius: var(--star-radius-pill, 999px);
  font-size: 12px;
  font-weight: 700;
}

.mp-cover-hint-list {
  margin: 0;
  padding-left: 18px;
  display: grid;
  gap: 4px;
  font-size: 13px;
  color: var(--star-ink, #1e2d48);
}

.mp-list-card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.mp-cover-inline {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin: 8px 0;
  padding: 6px 10px;
  border-radius: var(--star-radius-sm, 10px);
  background: var(--mp-card-lavender, #f6f3ff);
}

.mp-cover-inline .small {
  margin: 0;
}

:global(body.eye-care) .mp-heatmap-sync-banner {
  background: var(--mp-pill-mint-bg, #dbe6d0);
  border-color: var(--mp-pill-mint-border, rgba(30, 77, 43, 0.3));
  color: var(--mp-pill-mint-ink, #1e4d2b);
}

:global(body.eye-care) .mp-redo-steps {
  background: var(--mp-card-mint, linear-gradient(135deg, #e6eedf 0%, #f7f3e6 100%));
  border-color: var(--mp-pill-mint-border, rgba(30, 77, 43, 0.24));
}

:global(body.eye-care) .mp-cover-shield {
  background: var(--mp-card-lavender, linear-gradient(135deg, #eee7e8 0%, #f9f4e9 100%));
  border-color: var(--mp-pill-lavender-border, rgba(99, 73, 158, 0.28));
}

:global(body.eye-care) .mp-cover-revealed {
  background: var(--mp-card-apricot, linear-gradient(135deg, #f5e6cc 0%, #fbf5e8 100%));
  border-color: var(--mp-pill-apricot-border, rgba(122, 83, 30, 0.28));
}

@media (max-width: 599px) {
  .mp-review-assist-bar {
    flex-direction: column;
  }

  .editor-panel .mp-assist-btn {
    width: 100%;
  }

  .mp-redo-steps {
    grid-template-columns: 1fr;
  }

  .editor-panel .mp-cover-peek-btn {
    width: 100%;
  }

  .mp-variant-options {
    grid-template-columns: 1fr;
  }

  .mp-variant-pass-btn {
    width: 100%;
  }
}
</style>
