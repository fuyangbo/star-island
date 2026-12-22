<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import type { MistakeView } from '@math/shared';
import { apiUrl } from '../api/client';
import { getMistakes } from '../api/papers';
import MistakeDiagnosisCard from '../components/MistakeDiagnosisCard.vue';
import SkeletonBlock from '../components/SkeletonBlock.vue';
import { useMistakesList } from '../composables/useMistakesList';
import {
  extractGrade4UnitIdsFromKnowledgePoints,
  getGrade4UnitById,
  GRADE4_LOWER_UNITS,
  GRADE4_UPPER_UNITS,
  matchesGrade4UnitFallback,
  suggestGrade4UnitsFromText,
  type Grade4UnitMeta,
} from '../utils/grade4Units';
import {
  pickFocusedMistakesForReason,
  type FocusedMistakeCandidate,
  type OfficialErrorReason,
} from '../utils/mistakeStats';
import {
  MAX_PENDING_PRINT_IDS,
  savePendingPrintSelection,
} from '../utils/printSelectionBridge';
import { showToast } from '../utils/toast';

const router = useRouter();
const revealed = ref<string[]>([]);
const stateLabels: Record<string, string> = {
  learning: '待理解',
  reviewing: '复习中',
  mastered: '已掌握',
  paused: '暂停',
};

type MistakeCardItem = MistakeView & {
  knowledgePoints?: string[];
};

const {
  auth,
  childFilter,
  items,
  search,
  reason,
  state,
  page,
  total,
  error,
  busy,
  setChildFilter,
  load,
  init,
} = useMistakesList();

// 四年级人教版 17 单元筛选状态（透传 ?unit=... 并兼容客户端 knowledgePoints 二次兜底）
const unit = ref('');
const unitItems = ref<MistakeCardItem[]>([]);
const unitTotal = ref(0);
const unitBusy = ref(false);
const unitError = ref('');
let unitSequence = 0;

const displayItems = computed<MistakeCardItem[]>(() =>
  unit.value ? unitItems.value : (items.value as MistakeCardItem[]),
);
const displayTotal = computed(() => (unit.value ? unitTotal.value : total.value));
const displayBusy = computed(() => (unit.value ? unitBusy.value : busy.value));
const displayError = computed(() => (unit.value ? unitError.value : error.value));

// 诊断看板基准样本：无筛选条件加载列表时顺带缓存，避免点击错因条筛选后其他错因消失
const baselineChildKey = ref<string | null>(null);
const baselineItems = ref<MistakeView[]>([]);

// 多选进入 A4 重练卷（跨页保留，切孩子自动清空）
const selectedMap = ref<Record<string, { id: string; childId: string }>>({});
const printingReason = ref('');

const hasActiveFilter = computed(
  () =>
    Boolean(search.value.trim()) ||
    Boolean(reason.value) ||
    Boolean(state.value) ||
    Boolean(unit.value),
);

async function loadUnitFiltered(): Promise<void> {
  const targetUnit = unit.value.trim().toLowerCase();
  if (!targetUnit) return;
  const own = ++unitSequence;
  unitBusy.value = true;
  unitError.value = '';
  try {
    const q = new URLSearchParams({
      search: search.value,
      page: String(page.value),
      unit: targetUnit,
    });
    if (childFilter.value) {
      q.set('childId', childFilter.value);
    }
    if (reason.value) q.set('reason', reason.value);
    if (state.value) q.set('state', state.value);

    const result = await getMistakes(q);
    if (own !== unitSequence) return;

    const rawItems = result.items as MistakeCardItem[];
    const fallbackMatched = rawItems.filter((row) =>
      matchesGrade4UnitFallback(row, targetUnit),
    );
    unitItems.value = fallbackMatched;
    unitTotal.value =
      fallbackMatched.length === rawItems.length
        ? result.total
        : fallbackMatched.length;
  } catch (e) {
    if (own === unitSequence) {
      unitError.value = e instanceof Error ? e.message : '按单元筛选错题失败';
    }
  } finally {
    if (own === unitSequence) {
      unitBusy.value = false;
    }
  }
}

async function loadMistakes(): Promise<void> {
  if (unit.value) {
    await loadUnitFiltered();
    return;
  }
  await load();
}

function onUnitFilterChange() {
  page.value = 1;
  void loadMistakes();
}

function resolveCardUnits(item: MistakeCardItem): Grade4UnitMeta[] {
  const unitIds = extractGrade4UnitIdsFromKnowledgePoints(item.knowledgePoints);
  return unitIds
    .map((uid) => getGrade4UnitById(uid))
    .filter((meta): meta is Grade4UnitMeta => Boolean(meta));
}

function resolveSuggestedUnit(item: MistakeCardItem): Grade4UnitMeta | null {
  if (resolveCardUnits(item).length > 0) return null;
  const stem = item.stemText ?? '';
  if (!stem.trim()) return null;
  return suggestGrade4UnitsFromText(stem, 1)[0] ?? null;
}

const diagnosisItems = computed(() => {
  if (
    hasActiveFilter.value &&
    baselineChildKey.value === childFilter.value &&
    baselineItems.value.length > 0
  ) {
    return baselineItems.value;
  }
  return displayItems.value;
});

const diagnosisScopeLabel = computed(() => {
  if (!diagnosisItems.value.length) return '';
  if (hasActiveFilter.value) {
    if (
      baselineChildKey.value === childFilter.value &&
      baselineItems.value.length > 0
    ) {
      return childFilter.value ? '当前孩子错因概览' : '全部孩子错因概览';
    }
    return '当前视图统计';
  }
  return displayTotal.value > displayItems.value.length
    ? '近 20 题概览'
    : '当前视图统计';
});

const selectedEntries = computed(() => Object.values(selectedMap.value));
const selectedIds = computed(() => Object.keys(selectedMap.value));
const selectedCount = computed(() => selectedIds.value.length);

const allPageSelected = computed(
  () =>
    displayItems.value.length > 0 &&
    displayItems.value.every((item) => Boolean(selectedMap.value[item.id])),
);

function isSelected(mistakeId: string): boolean {
  return Boolean(selectedMap.value[mistakeId]);
}

function toggleSelectMistake(item: MistakeView) {
  const next = { ...selectedMap.value };
  if (next[item.id]) {
    delete next[item.id];
    selectedMap.value = next;
    return;
  }
  if (Object.keys(next).length >= MAX_PENDING_PRINT_IDS) {
    showToast(`单次最多勾选 ${MAX_PENDING_PRINT_IDS} 道错题带入打印页`);
    return;
  }
  next[item.id] = { id: item.id, childId: item.childId };
  selectedMap.value = next;
}

function toggleSelectPage() {
  if (!displayItems.value.length) return;
  const next = { ...selectedMap.value };
  if (allPageSelected.value) {
    for (const item of displayItems.value) {
      delete next[item.id];
    }
    selectedMap.value = next;
    return;
  }
  let clipped = false;
  for (const item of displayItems.value) {
    if (next[item.id]) continue;
    if (Object.keys(next).length >= MAX_PENDING_PRINT_IDS) {
      clipped = true;
      break;
    }
    next[item.id] = { id: item.id, childId: item.childId };
  }
  selectedMap.value = next;
  if (clipped) {
    showToast(`已达到单次最多 ${MAX_PENDING_PRINT_IDS} 道错题上限`);
  }
}

function clearSelection() {
  selectedMap.value = {};
}

function onSelectDiagnosisReason(nextReason: OfficialErrorReason) {
  reason.value = reason.value === nextReason ? '' : nextReason;
  page.value = 1;
  void loadMistakes();
}

async function fetchFocusedCandidates(
  childId: string,
  targetReason: OfficialErrorReason,
): Promise<FocusedMistakeCandidate[]> {
  const collected: FocusedMistakeCandidate[] = [];
  const seen = new Set<string>();

  const appendRows = (rows: readonly MistakeView[]) => {
    for (const row of rows) {
      if (!row?.id || seen.has(row.id)) continue;
      seen.add(row.id);
      collected.push(row as FocusedMistakeCandidate);
    }
  };

  const fetchPages = async (includeReasonFilter: boolean) => {
    const firstQuery = new URLSearchParams({
      childId,
      page: '1',
    });
    if (includeReasonFilter) {
      firstQuery.set('reason', targetReason);
    }
    const first = await getMistakes(firstQuery);
    appendRows(first.items);

    const maxPages = Math.min(3, Math.ceil(first.total / 20));
    for (
      let nextPage = 2;
      nextPage <= maxPages && collected.length < 60;
      nextPage += 1
    ) {
      const q = new URLSearchParams({
        childId,
        page: String(nextPage),
      });
      if (includeReasonFilter) {
        q.set('reason', targetReason);
      }
      const next = await getMistakes(q);
      appendRows(next.items);
      if (!next.items.length) break;
    }
  };

  // 「待明确」需同时纳入显式标注「待明确」与空错因题，统一拉取全量候选再由 pickFocusedMistakesForReason 精准筛选
  if (targetReason === '待明确') {
    await fetchPages(false);
  } else {
    await fetchPages(true);
  }

  return collected;
}

async function onPrintDiagnosisReason(payload: {
  reason: OfficialErrorReason;
  label: string;
}) {
  const activeChildId = childFilter.value.trim();
  if (!activeChildId || activeChildId === '__ALL__') {
    showToast('请先在上方选择一位孩子，再生成该孩子的专题巩固卷');
    return;
  }
  if (printingReason.value) return;

  printingReason.value = payload.reason;
  try {
    const candidates = await fetchFocusedCandidates(
      activeChildId,
      payload.reason,
    );
    const picked = pickFocusedMistakesForReason(candidates, payload.reason, 8);
    if (picked.mistakeIds.length === 0) {
      showToast('当前该错因下暂无可打印错题');
      return;
    }

    const label = payload.label.trim() || payload.reason;
    savePendingPrintSelection({
      childId: activeChildId,
      mistakeIds: picked.mistakeIds,
      presetTitle: `${label}专项巩固卷`,
      reasonLabel: label,
    });
    await router.push('/print');
  } catch (e) {
    showToast(
      e instanceof Error ? e.message : '生成专题巩固卷失败，请稍后重试',
      'error',
    );
  } finally {
    printingReason.value = '';
  }
}

function onChildFilterChange(event: Event) {
  const target = event.target as HTMLSelectElement;
  setChildFilter(target.value);
  clearSelection();
  baselineChildKey.value = null;
  baselineItems.value = [];
  void loadMistakes();
}

function goToPrintWorksheet() {
  if (selectedCount.value === 0) return;

  const distinctChildIds = Array.from(
    new Set(
      selectedEntries.value
        .map((entry) => entry.childId)
        .filter((id): id is string => Boolean(id && id.trim())),
    ),
  );

  if (distinctChildIds.length > 1) {
    showToast('请只勾选同一位孩子的错题，再生成 A4 重练卷', 'error');
    return;
  }

  const targetChildId =
    distinctChildIds[0] || childFilter.value || auth.selectedId || undefined;

  savePendingPrintSelection({
    childId: targetChildId,
    mistakeIds: selectedIds.value,
  });

  void router.push('/print');
}

watch(
  items,
  (nextItems) => {
    if (!hasActiveFilter.value && page.value === 1) {
      baselineChildKey.value = childFilter.value;
      baselineItems.value = nextItems;
    }
  },
  { flush: 'post' },
);

watch(childFilter, () => {
  clearSelection();
  baselineChildKey.value = null;
  baselineItems.value = [];
  if (unit.value) {
    page.value = 1;
    void loadUnitFiltered();
  }
});

onMounted(() => {
  void init();
});
</script>

<template>
  <div :class="['mp-mistakes-page', { 'has-selection-bar': selectedCount > 0 }]">
    <section class="page-heading">
      <div>
        <h1>错题库</h1>
        <p>仅收录家长确认为错的题目。可勾选多题一键带入 A4 重练卷。</p>
      </div>
    </section>

    <form
      class="filter-bar"
      @submit.prevent="
        page = 1;
        loadMistakes();
      "
    >
      <div>
        <label for="mistake-child">孩子</label>
        <select
          id="mistake-child"
          :value="childFilter"
          @change="onChildFilterChange"
        >
          <option value="">全部孩子</option>
          <option v-for="c in auth.children" :key="c.id" :value="c.id">
            {{ c.nickname }}
          </option>
        </select>
      </div>
      <div>
        <label for="mistake-unit">四年级单元</label>
        <select
          id="mistake-unit"
          v-model="unit"
          @change="onUnitFilterChange"
        >
          <option value="">全部单元</option>
          <optgroup label="四年级上册（8单元）">
            <option
              v-for="u in GRADE4_UPPER_UNITS"
              :key="u.id"
              :value="u.id"
            >
              {{ u.label }}
            </option>
          </optgroup>
          <optgroup label="四年级下册（9单元）">
            <option
              v-for="u in GRADE4_LOWER_UNITS"
              :key="u.id"
              :value="u.id"
            >
              {{ u.label }}
            </option>
          </optgroup>
        </select>
      </div>
      <div>
        <label for="mistake-search">搜索题干</label>
        <input id="mistake-search" v-model="search" maxlength="100" />
      </div>
      <div>
        <label for="mistake-reason">错误原因</label>
        <select id="mistake-reason" v-model="reason">
          <option value="">全部原因</option>
          <option
            v-for="r in [
              '知识不牢',
              '计算',
              '审题',
              '应用题关系',
              '单位',
              '步骤遗漏',
              '待明确',
            ]"
            :key="r"
          >
            {{ r }}
          </option>
        </select>
      </div>
      <div>
        <label for="mistake-state">掌握状态</label>
        <select id="mistake-state" v-model="state">
          <option value="">全部状态</option>
          <option value="learning">待理解</option>
          <option value="reviewing">复习中</option>
          <option value="mastered">已掌握</option>
          <option value="paused">暂停</option>
        </select>
      </div>
      <button type="submit" class="primary-link" :disabled="displayBusy">
        筛选
      </button>
    </form>

    <MistakeDiagnosisCard
      :items="diagnosisItems"
      :selected-reason="reason"
      :scope-label="diagnosisScopeLabel"
      :loading="displayBusy"
      :printing-reason="printingReason"
      @select-reason="onSelectDiagnosisReason"
      @print-reason="onPrintDiagnosisReason"
    />

    <section
      v-if="displayError"
      role="alert"
      class="star-error-state review-state-box"
    >
      <strong>网络打了个盹</strong>
      <p>{{ displayError }}</p>
      <div class="actions">
        <button
          type="button"
          class="primary-link"
          :disabled="displayBusy"
          @click="loadMistakes"
        >
          重试
        </button>
        <a href="/?tab=math" class="star-home-btn">
          <span class="star-home-label">羊驼桌面</span>
        </a>
      </div>
    </section>

    <div v-if="!displayBusy" class="mp-mistakes-toolbar">
      <p role="status">共 {{ displayTotal }} 道确认错题</p>
      <button
        v-if="displayItems.length"
        type="button"
        class="mp-select-page-btn"
        @click="toggleSelectPage"
      >
        {{ allPageSelected ? '取消全选本页' : '全选本页加入重练' }}
      </button>
    </div>

    <SkeletonBlock
      v-if="displayBusy"
      variant="cards"
      :count="2"
      label="正在加载错题列表…"
    />

    <div v-else class="mistake-grid">
      <article
        v-for="item in displayItems"
        :key="item.id"
        class="editor-panel mp-mistake-card"
        :class="{ 'is-selected': isSelected(item.id) }"
      >
        <div class="mp-mistake-card-head">
          <h2>第{{ item.questionNo }}题</h2>
          <label class="mp-mistake-select-label">
            <input
              type="checkbox"
              :checked="isSelected(item.id)"
              :aria-label="`将第${item.questionNo}题加入重练卷`"
              @change="toggleSelectMistake(item)"
            />
            <span>加入重练卷</span>
          </label>
        </div>

        <div
          v-if="resolveCardUnits(item).length || resolveSuggestedUnit(item)"
          class="mp-unit-badge-row"
        >
          <span
            v-for="u in resolveCardUnits(item)"
            :key="u.id"
            class="mp-unit-badge is-tagged"
            :aria-label="`已归类四年级单元：${u.label}`"
          >
            {{ u.badgeLabel }}
          </span>
          <RouterLink
            v-if="!resolveCardUnits(item).length && resolveSuggestedUnit(item)"
            :to="`/mistakes/${item.id}`"
            class="mp-unit-badge is-suggested"
          >
            ✨ 推荐打标：{{ resolveSuggestedUnit(item)!.badgeLabel }}
          </RouterLink>
        </div>

        <div class="mp-mistake-card-links">
          <RouterLink :to="`/mistakes/${item.id}`">错题详情与复习记录</RouterLink>
          <button
            type="button"
            @click="
              revealed.includes(item.id)
                ? (revealed = revealed.filter((id) => id !== item.id))
                : revealed.push(item.id)
            "
          >
            {{ revealed.includes(item.id) ? '隐藏原卷题图' : '查看原卷题图' }}
          </button>
        </div>
        <template v-if="revealed.includes(item.id)">
          <img
            class="mistake-crop"
            :src="apiUrl(item.imageUrl)"
            :alt="`第${item.questionNo}题原卷裁图`"
          />
          <p class="small">原卷可能含孩子旧答案，不能直接用于打印。</p>
        </template>
        <p>{{ item.stemText }}</p>
        <p class="small">
          来源：{{ item.title }} · 原因：{{
            item.errorReasons.join('、') || '待明确'
          }}
        </p>
        <p class="small">
          状态：{{ stateLabels[item.masteryState] ?? '待明确' }} / 按到期计划复习
        </p>
        <RouterLink
          class="secondary-link"
          :to="`/papers/${item.paperId}/questions/${item.questionId}`"
          >查看原卷并重新核对</RouterLink
        >
      </article>
    </div>

    <section
      v-if="!displayBusy && !displayItems.length"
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
        <rect x="14" y="10" width="36" height="44" rx="6" />
        <path d="M23 24h18M23 34h18M23 44h10" />
      </svg>
      <h2>暂时没有符合条件的错题</h2>
      <p>
        {{
          unit
            ? '当前四年级单元下暂未匹配到错题，可切换「全部单元」或进入错题详情一键归类。'
            : '先上传试卷并由家长核对确认，错题就会自动进入这里。'
        }}
      </p>
      <button
        v-if="unit"
        type="button"
        class="primary-link"
        @click="
          unit = '';
          page = 1;
          loadMistakes();
        "
      >
        查看全部单元
      </button>
      <RouterLink v-else to="/papers/new" class="primary-link">
        上传试卷
      </RouterLink>
    </section>

    <div class="actions">
      <button
        type="button"
        :disabled="displayBusy || page === 1"
        @click="
          page--;
          loadMistakes();
        "
      >
        上一页
      </button>
      <span>第{{ page }}页</span>
      <button
        type="button"
        :disabled="displayBusy || page * 20 >= displayTotal"
        @click="
          page++;
          loadMistakes();
        "
      >
        下一页
      </button>
    </div>

    <!-- 底部悬浮多选重练操作栏 -->
    <div
      v-if="selectedCount > 0"
      class="mp-selection-bar"
      role="region"
      aria-label="批量生成 A4 重练卷操作栏"
    >
      <div class="mp-selection-bar-info">
        <span class="mp-status-pill is-mint">已选 {{ selectedCount }} 题</span>
        <button
          type="button"
          class="mp-selection-ghost-btn"
          @click="toggleSelectPage"
        >
          {{ allPageSelected ? '取消本页' : '全选本页' }}
        </button>
        <button
          type="button"
          class="mp-selection-ghost-btn"
          @click="clearSelection"
        >
          清空
        </button>
      </div>
      <button
        type="button"
        class="primary-link mp-selection-primary-btn"
        @click="goToPrintWorksheet"
      >
        一键生成 A4 重练卷
      </button>
    </div>
  </div>
</template>

<style scoped>
.mp-unit-badge-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 10px 0 6px;
}

.mp-unit-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 10px;
  border-radius: var(--star-radius-pill, 999px);
  font-size: 12px;
  font-weight: 700;
  line-height: 1.4;
  max-width: 100%;
}

.mp-unit-badge.is-tagged {
  background: var(--mp-pill-sky-bg, #e4f4ff);
  border: 1px solid var(--mp-pill-sky-border, rgba(2, 132, 199, 0.24));
  color: var(--mp-pill-sky-ink, #075985);
}

.mp-unit-badge.is-suggested {
  background: var(--mp-pill-apricot-bg, #ffefdc);
  border: 1px dashed var(--mp-pill-apricot-border, rgba(180, 83, 9, 0.34));
  color: var(--mp-pill-apricot-ink, #92400e);
  text-decoration: none;
  min-height: 30px;
  transition: transform 140ms ease-out;
}

.mp-unit-badge.is-suggested:hover {
  transform: translateY(-1px);
}

:global(body.eye-care) .mp-unit-badge.is-tagged {
  background: var(--mp-pill-sky-bg, #dce3e8);
  border-color: var(--mp-pill-sky-border, rgba(45, 86, 118, 0.26));
  color: var(--mp-pill-sky-ink, #234966);
}

:global(body.eye-care) .mp-unit-badge.is-suggested {
  background: var(--mp-pill-apricot-bg, #f3e2be);
  border-color: var(--mp-pill-apricot-border, rgba(122, 83, 30, 0.32));
  color: var(--mp-pill-apricot-ink, #5c3f14);
}
</style>
