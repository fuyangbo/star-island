<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type { MistakeView } from '@math/shared';
import { apiUrl, request } from '../api/client';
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

const route = useRoute();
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
  hasImage?: boolean;
  printableStatus?: string;
};

const QUICK_REASON_OPTIONS = [
  '计算',
  '审题',
  '知识不牢',
  '应用题关系',
  '步骤遗漏',
  '单位',
] as const;

const QUICK_STEM_TEMPLATES: ReadonlyArray<{ label: string; text: string }> = [
  { label: '列竖式计算', text: '列竖式计算：' },
  { label: '简便计算', text: '用简便方法计算：' },
  { label: '应用题', text: '应用题：' },
  { label: '单位换算', text: '单位换算：' },
];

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

/* ==================== v17 30 秒极速录单题内联表单（页内展开，无弹窗） ==================== */
const quickOpen = ref(route.query.quick === '1');
const quickChildId = ref('');
const quickStemText = ref('');
const quickUnitId = ref('');
const quickErrorReasons = ref<string[]>(['计算']);
const quickAnswerText = ref('');
const quickParentNotes = ref('');
const quickQuestionNo = ref('');
const quickSubmitting = ref(false);
const quickError = ref('');
const quickSuccess = ref('');
const quickSubmittedCount = ref(0);

const quickSuggestedUnits = computed<Grade4UnitMeta[]>(() => {
  if (quickStemText.value.trim().length < 2) return [];
  return suggestGrade4UnitsFromText(quickStemText.value, 2);
});

function syncQuickChildDefault(): void {
  const validIds = new Set(auth.children.map((c) => c.id));
  if (quickChildId.value && validIds.has(quickChildId.value)) {
    return;
  }
  if (childFilter.value && validIds.has(childFilter.value)) {
    quickChildId.value = childFilter.value;
    return;
  }
  if (auth.selectedId && validIds.has(auth.selectedId)) {
    quickChildId.value = auth.selectedId;
    return;
  }
  quickChildId.value = auth.children[0]?.id ?? '';
}

function toggleQuickPanel(): void {
  quickOpen.value = !quickOpen.value;
  quickError.value = '';
  if (quickOpen.value) {
    syncQuickChildDefault();
  }
}

function applyStemTemplate(templateText: string): void {
  const current = quickStemText.value.trim();
  if (!current) {
    quickStemText.value = templateText;
  } else if (!current.startsWith(templateText)) {
    quickStemText.value = `${templateText}${current}`;
  }
}

function toggleQuickReason(target: string): void {
  quickError.value = '';
  if (quickErrorReasons.value.includes(target)) {
    if (quickErrorReasons.value.length <= 1) {
      quickError.value = '请至少保留 1 项错因标签';
      return;
    }
    quickErrorReasons.value = quickErrorReasons.value.filter(
      (r) => r !== target,
    );
    return;
  }
  if (quickErrorReasons.value.length >= 5) {
    quickError.value = '最多选择 5 项错因标签';
    return;
  }
  quickErrorReasons.value = [...quickErrorReasons.value, target];
}

function selectSuggestedQuickUnit(unitId: string): void {
  quickUnitId.value = quickUnitId.value === unitId ? '' : unitId;
}

async function submitQuickMistake(): Promise<void> {
  if (quickSubmitting.value) return;
  quickError.value = '';
  quickSuccess.value = '';

  syncQuickChildDefault();
  const targetChildId = quickChildId.value.trim();
  const stem = quickStemText.value.trim();
  const reasons = quickErrorReasons.value
    .map((r) => r.trim())
    .filter(Boolean)
    .slice(0, 5);

  if (!targetChildId) {
    quickError.value = '请先在设置中建立或选择一位孩子档案';
    return;
  }
  if (stem.length < 2) {
    quickError.value = '请填写题目内容（至少 2 个字）';
    return;
  }
  if (stem.length > 1800) {
    quickError.value = '题目内容请控制在 1800 字以内';
    return;
  }
  if (!reasons.length) {
    quickError.value = '请至少选择 1 项错因标签';
    return;
  }

  const payload: {
    childId: string;
    stemText: string;
    unitId?: string;
    errorReasons: string[];
    answerText?: string;
    parentNotes?: string;
    questionNo?: string;
  } = {
    childId: targetChildId,
    stemText: stem,
    errorReasons: reasons,
  };
  if (quickUnitId.value.trim()) {
    payload.unitId = quickUnitId.value.trim();
  }
  if (quickAnswerText.value.trim()) {
    payload.answerText = quickAnswerText.value.trim();
  }
  if (quickParentNotes.value.trim()) {
    payload.parentNotes = quickParentNotes.value.trim();
  }
  if (quickQuestionNo.value.trim()) {
    payload.questionNo = quickQuestionNo.value.trim();
  }

  quickSubmitting.value = true;
  try {
    const res = await request<{
      ok: boolean;
      mistake?: { printableStatus?: string; questionNo?: string };
    }>('/api/math/mistakes/quick', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    quickSubmittedCount.value += 1;
    const readyHint =
      res.mistake?.printableStatus === 'ready'
        ? '，并已可勾选打印 A4 重练卷'
        : '';
    const msg = `已入库并加入今日复习与热力图${readyHint}（可继续录入下一题）`;
    quickSuccess.value = msg;
    showToast(msg, 'success');

    // 清空本道题表单内容，保留当前孩子与所选单元方便家长连续速录
    quickStemText.value = '';
    quickAnswerText.value = '';
    quickParentNotes.value = '';
    quickQuestionNo.value = '';
    quickErrorReasons.value = ['计算'];

    page.value = 1;
    await loadMistakes();
  } catch (e) {
    const errMsg = e instanceof Error ? e.message : '快速录入失败，请稍后重试';
    quickError.value = errMsg;
    showToast(errMsg, 'error');
  } finally {
    quickSubmitting.value = false;
  }
}

watch(
  () => route.query.quick,
  (val) => {
    if (val === '1') {
      quickOpen.value = true;
      syncQuickChildDefault();
    }
  },
);

watch(
  () => [auth.children.length, childFilter.value, auth.selectedId] as const,
  () => {
    if (childFilter.value) {
      quickChildId.value = childFilter.value;
    } else {
      syncQuickChildDefault();
    }
  },
);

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

onMounted(async () => {
  await init();
  syncQuickChildDefault();
});
</script>

<template>
  <div :class="['mp-mistakes-page', { 'has-selection-bar': selectedCount > 0 }]">
    <section class="page-heading mp-mistakes-heading">
      <div>
        <h1>错题库</h1>
        <p>仅收录家长确认为错的题目。支持 30 秒极速手录单题，或勾选多题一键带入 A4 重练卷。</p>
      </div>
      <div class="mp-heading-actions">
        <button
          type="button"
          class="primary-link mp-quick-toggle-btn"
          :aria-expanded="quickOpen"
          aria-controls="mp-quick-entry-panel"
          @click="toggleQuickPanel"
        >
          {{ quickOpen ? '收起极速录题' : '⚡ 30 秒极速录一题' }}
        </button>
      </div>
    </section>

    <!-- v17 内联「30 秒极速录单题」粉彩表单（页内展开，无弹窗） -->
    <section
      v-if="quickOpen"
      id="mp-quick-entry-panel"
      class="mp-quick-entry-card"
      aria-label="30 秒极速录单题"
    >
      <div class="mp-quick-entry-head">
        <div>
          <h2>⚡ 30 秒极速录一题</h2>
          <p class="small">
            不用拍照传整卷，随手记下一道卡壳题，提交后立刻加入今日复习与四年级热力图。
          </p>
        </div>
        <span v-if="quickSubmittedCount > 0" class="mp-status-pill is-mint">
          本轮已录入 {{ quickSubmittedCount }} 题
        </span>
      </div>

      <p v-if="quickSuccess" role="status" class="success-banner mp-quick-banner">
        ✅ {{ quickSuccess }}
      </p>
      <p v-if="quickError" role="alert" class="mp-quick-error">
        {{ quickError }}
      </p>

      <form class="mp-quick-form" @submit.prevent="submitQuickMistake">
        <div class="mp-quick-row-two">
          <div class="mp-quick-field">
            <label for="quick-child">所属孩子（必填）</label>
            <select
              id="quick-child"
              v-model="quickChildId"
              :disabled="quickSubmitting || !auth.children.length"
            >
              <option v-if="!auth.children.length" value="">
                暂无孩子档案，请先前往设置新建
              </option>
              <option v-for="c in auth.children" :key="c.id" :value="c.id">
                {{ c.nickname }} · {{ c.grade }}年级
              </option>
            </select>
          </div>

          <div class="mp-quick-field">
            <label for="quick-unit">四年级教材单元（可选）</label>
            <select
              id="quick-unit"
              v-model="quickUnitId"
              :disabled="quickSubmitting"
            >
              <option value="">暂不确定（不指定单元）</option>
              <optgroup label="四年级上册（8单元）">
                <option
                  v-for="u in GRADE4_UPPER_UNITS"
                  :key="`quick-${u.id}`"
                  :value="u.id"
                >
                  {{ u.label }}
                </option>
              </optgroup>
              <optgroup label="四年级下册（9单元）">
                <option
                  v-for="u in GRADE4_LOWER_UNITS"
                  :key="`quick-${u.id}`"
                  :value="u.id"
                >
                  {{ u.label }}
                </option>
              </optgroup>
            </select>
          </div>
        </div>

        <div class="mp-quick-field">
          <div class="mp-quick-label-bar">
            <label for="quick-stem">题目内容（必填，2–1800 字）</label>
            <div class="mp-quick-templates" aria-label="快捷题干模板">
              <button
                v-for="tpl in QUICK_STEM_TEMPLATES"
                :key="tpl.label"
                type="button"
                class="mp-quick-tpl-btn"
                :disabled="quickSubmitting"
                @click="applyStemTemplate(tpl.text)"
              >
                + {{ tpl.label }}
              </button>
            </div>
          </div>
          <textarea
            id="quick-stem"
            v-model="quickStemText"
            rows="3"
            maxlength="1800"
            :disabled="quickSubmitting"
            placeholder="例如：列竖式计算 468 ÷ 24 = ？ 或 应用题：一块长方形果园长 400 米、宽 250 米，占地面积是多少公顷？"
          />
          <div
            v-if="quickSuggestedUnits.length"
            class="mp-quick-suggest-row"
            aria-label="智能推荐四年级单元"
          >
            <span class="small">✨ 猜是这单元：</span>
            <button
              v-for="u in quickSuggestedUnits"
              :key="`quick-sug-${u.id}`"
              type="button"
              class="mp-quick-suggest-chip"
              :class="{ 'is-active': quickUnitId === u.id }"
              :disabled="quickSubmitting"
              @click="selectSuggestedQuickUnit(u.id)"
            >
              {{ quickUnitId === u.id ? '✓ ' : '' }}{{ u.label }}
            </button>
          </div>
        </div>

        <div class="mp-quick-field">
          <span class="mp-quick-group-label">错因标签（可多选 1–5 项，默认计算）</span>
          <div class="mp-quick-reason-chips" role="group" aria-label="错因标签多选">
            <button
              v-for="tag in QUICK_REASON_OPTIONS"
              :key="tag"
              type="button"
              class="mp-quick-reason-chip"
              :class="{ 'is-selected': quickErrorReasons.includes(tag) }"
              :aria-pressed="quickErrorReasons.includes(tag)"
              :disabled="quickSubmitting"
              @click="toggleQuickReason(tag)"
            >
              {{ quickErrorReasons.includes(tag) ? '✓ ' : '' }}{{ tag }}
            </button>
          </div>
        </div>

        <div class="mp-quick-row-two">
          <div class="mp-quick-field">
            <label for="quick-answer">参考答案（选填，≤800 字）</label>
            <textarea
              id="quick-answer"
              v-model="quickAnswerText"
              rows="2"
              maxlength="800"
              :disabled="quickSubmitting"
              placeholder="例如：19……12（或完整解题步骤）"
            />
            <span class="small mp-quick-hint">
              💡 填写参考答案后，本题可立即勾选打印 A4 重练卷（自动就绪清洁题面）。
            </span>
          </div>

          <div class="mp-quick-field">
            <label for="quick-notes">家长备注 / 题号（均选填）</label>
            <input
              id="quick-question-no"
              v-model="quickQuestionNo"
              type="text"
              maxlength="20"
              :disabled="quickSubmitting"
              placeholder="可选题号，如 练习册P24第3题（留空自动编号）"
            />
            <textarea
              id="quick-notes"
              v-model="quickParentNotes"
              rows="2"
              maxlength="600"
              :disabled="quickSubmitting"
              placeholder="选填家长备注：例如 试商偏大没调商、忘写单位"
            />
          </div>
        </div>

        <div class="mp-quick-actions">
          <button
            type="submit"
            class="primary-link"
            :disabled="quickSubmitting"
          >
            {{ quickSubmitting ? '正在入库…' : '⚡ 一键入库并加入今日复习' }}
          </button>
          <button
            type="button"
            class="secondary-link"
            :disabled="quickSubmitting"
            @click="quickOpen = false"
          >
            先收起
          </button>
        </div>
      </form>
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
          <div class="mp-mistake-title-wrap">
            <h2>第{{ item.questionNo }}题</h2>
            <span v-if="item.hasImage === false" class="mp-manual-badge">
              ✍️ 手录题面
            </span>
            <span
              v-if="
                item.hasImage === false && item.printableStatus === 'ready'
              "
              class="mp-manual-ready-badge"
            >
              🖨️ 可打 A4 卷
            </span>
          </div>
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
            v-if="item.hasImage !== false"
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
        <template v-if="item.hasImage !== false && revealed.includes(item.id)">
          <img
            class="mistake-crop"
            :src="apiUrl(item.imageUrl)"
            :alt="`第${item.questionNo}题原卷裁图`"
          />
          <p class="small">原卷可能含孩子旧答案，不能直接用于打印。</p>
        </template>
        <p :class="{ 'mp-manual-card-stem': item.hasImage === false }">
          {{ item.stemText }}
        </p>
        <p class="small">
          来源：{{ item.title }} · 原因：{{
            item.errorReasons.join('、') || '待明确'
          }}
        </p>
        <p class="small">
          状态：{{ stateLabels[item.masteryState] ?? '待明确' }} / 按到期计划复习
        </p>
        <RouterLink
          v-if="item.hasImage !== false"
          class="secondary-link"
          :to="`/papers/${item.paperId}/questions/${item.questionId}`"
          >查看原卷并重新核对</RouterLink
        >
        <RouterLink
          v-else
          class="secondary-link"
          :to="`/mistakes/${item.id}`"
          >查看手录详情与打标</RouterLink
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
.mp-mistakes-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.mp-heading-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.mp-quick-entry-card {
  margin: 14px 0 18px;
  padding: 20px;
  border-radius: var(--star-radius-lg, 24px);
  background: var(--mp-card-mint, linear-gradient(135deg, #e4fbf2 0%, #f6fefb 100%));
  border: 1.5px solid var(--mp-pill-mint-border, rgba(4, 120, 87, 0.26));
  box-shadow: var(--mp-shadow-soft, 0 12px 26px rgba(74, 118, 176, 0.1));
  display: grid;
  gap: 14px;
}

.mp-quick-entry-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.mp-quick-entry-head h2 {
  margin: 0;
  font-size: 18px;
  color: var(--star-ink, #1e2d48);
}

.mp-quick-entry-head .small {
  margin: 4px 0 0;
}

.mp-quick-banner {
  margin: 0;
}

.mp-quick-error {
  margin: 0;
  padding: 10px 14px;
  border-radius: var(--star-radius-sm, 10px);
  background: #fef2f2;
  border: 1px solid rgba(185, 28, 28, 0.28);
  color: #b91c1c;
  font-size: 13px;
  font-weight: 700;
}

.mp-quick-form {
  display: grid;
  gap: 14px;
}

.mp-quick-row-two {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.mp-quick-field {
  display: grid;
  gap: 6px;
  align-content: start;
}

.mp-quick-field label,
.mp-quick-group-label {
  font-size: 13px;
  font-weight: 800;
  color: var(--star-ink, #1e2d48);
}

.mp-quick-label-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.mp-quick-templates {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.mp-quick-tpl-btn {
  min-height: 32px;
  padding: 4px 10px;
  border-radius: var(--star-radius-pill, 999px);
  border: 1px solid var(--mp-pill-sky-border, rgba(2, 132, 199, 0.28));
  background: var(--mp-pill-bg, rgba(255, 255, 255, 0.92));
  color: var(--mp-pill-sky-ink, #075985);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.mp-quick-suggest-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.mp-quick-suggest-chip {
  min-height: 36px;
  padding: 4px 12px;
  border-radius: var(--star-radius-pill, 999px);
  border: 1px dashed var(--mp-pill-apricot-border, rgba(180, 83, 9, 0.36));
  background: var(--mp-pill-apricot-bg, #ffefdc);
  color: var(--mp-pill-apricot-ink, #92400e);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.mp-quick-suggest-chip.is-active {
  border-style: solid;
  background: var(--mp-pill-mint-bg, #dff7ec);
  border-color: var(--mp-pill-mint-border, rgba(4, 120, 87, 0.42));
  color: var(--mp-pill-mint-ink, #065f46);
}

.mp-quick-reason-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.mp-quick-reason-chip {
  min-height: 44px;
  padding: 6px 14px;
  border-radius: var(--star-radius-pill, 999px);
  border: 1.5px solid var(--star-border, rgba(58, 92, 168, 0.22));
  background: var(--mp-option-bg, rgba(255, 255, 255, 0.94));
  color: var(--star-ink, #1e2d48);
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}

.mp-quick-reason-chip.is-selected {
  background: var(--mp-pill-sky-bg, #e4f4ff);
  border-color: var(--mp-option-active-border, #3f51cc);
  color: var(--mp-option-active-ink, #2b42a0);
}

.mp-quick-hint {
  color: var(--mp-pill-mint-ink, #065f46);
  font-weight: 600;
}

.mp-quick-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.mp-mistake-title-wrap {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.mp-manual-badge {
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

.mp-manual-ready-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 10px;
  border-radius: var(--star-radius-pill, 999px);
  background: var(--mp-pill-mint-bg, #dff7ec);
  border: 1px solid var(--mp-pill-mint-border, rgba(4, 120, 87, 0.26));
  color: var(--mp-pill-mint-ink, #065f46);
  font-size: 12px;
  font-weight: 800;
}

.mp-manual-card-stem {
  padding: 12px 14px;
  border-radius: var(--star-radius-sm, 12px);
  background: var(--mp-card-sky, linear-gradient(135deg, #e7f6ff 0%, #f6fbff 100%));
  border: 1px solid var(--mp-pill-sky-border, rgba(2, 132, 199, 0.2));
  white-space: pre-wrap;
  line-height: 1.65;
}

:global(body.eye-care) .mp-quick-entry-card {
  background: var(--mp-card-mint, linear-gradient(135deg, #e6eedf 0%, #f7f3e6 100%));
  border-color: var(--mp-pill-mint-border, rgba(30, 77, 43, 0.28));
}

:global(body.eye-care) .mp-quick-reason-chip.is-selected {
  background: var(--mp-option-active-bg);
  border-color: var(--mp-option-active-border);
  color: var(--mp-option-active-ink);
}

:global(body.eye-care) .mp-manual-card-stem {
  background: var(--mp-card-sky, linear-gradient(135deg, #e7ece9 0%, #f8f4e8 100%));
  border-color: var(--mp-pill-sky-border, rgba(45, 86, 118, 0.24));
}

:global(body.eye-care) .mp-quick-hint {
  color: var(--mp-pill-mint-ink, #1e4d2b);
}

@media (max-width: 767px) {
  .mp-quick-row-two {
    grid-template-columns: 1fr;
  }

  .mp-quick-entry-card {
    padding: 14px 12px;
  }

  .mp-heading-actions,
  .mp-quick-toggle-btn {
    width: 100%;
    text-align: center;
  }

  .mp-quick-actions button {
    width: 100%;
  }
}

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
