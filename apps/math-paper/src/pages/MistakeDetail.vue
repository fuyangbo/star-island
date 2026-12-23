<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { apiUrl, request } from '../api/client';
import { getPaper } from '../api/papers';
import SkeletonBlock from '../components/SkeletonBlock.vue';
import {
  formatShanghaiDate,
  formatShanghaiDateTime,
  resolveScheduleDueAtIso,
} from '../utils/date';
import {
  extractGrade4UnitIdsFromKnowledgePoints,
  getGrade4UnitById,
  GRADE4_LOWER_UNITS,
  GRADE4_UPPER_UNITS,
  suggestGrade4UnitsFromText,
  toggleGrade4UnitInKnowledgePoints,
  type Grade4UnitMeta,
} from '../utils/grade4Units';
import { showToast } from '../utils/toast';

type Detail = {
  id: string;
  errorReasons: string[];
  masteryState: string;
  hasImage?: boolean;
  question: {
    id: string;
    paperId: string;
    questionNo: string;
    stemText: string | null;
    cleanStemText: string | null;
    cleanAnswerText: string | null;
    parentNotes: string | null;
    knowledgePoints: string[];
    hasImage?: boolean;
  };
  schedule: { dueAt: string; stage: number } | null;
  events: {
    id: string;
    performedAt: string;
    outcome: string;
    notes: string | null;
  }[];
};

const route = useRoute();
const item = ref<Detail>();
const loading = ref(true);
const busy = ref(false);
const error = ref('');
const showAnswer = ref(false);
const showOld = ref(false);
const date = ref('');
const message = ref('');
const showAllUnits = ref(false);
const tagBusy = ref(false);
const savingUnitId = ref('');

const hasOriginalImage = computed<boolean>(
  () => item.value?.hasImage !== false && item.value?.question.hasImage !== false,
);

const selectedUnitIds = computed<string[]>(() =>
  extractGrade4UnitIdsFromKnowledgePoints(item.value?.question.knowledgePoints),
);

const selectedUnits = computed<Grade4UnitMeta[]>(() =>
  selectedUnitIds.value
    .map((uid) => getGrade4UnitById(uid))
    .filter((meta): meta is Grade4UnitMeta => Boolean(meta)),
);

const suggestedUnits = computed<Grade4UnitMeta[]>(() => {
  const q = item.value?.question;
  if (!q) return [];
  const combined = [
    q.cleanStemText ?? '',
    q.stemText ?? '',
    q.parentNotes ?? '',
  ]
    .filter(Boolean)
    .join(' ');
  return suggestGrade4UnitsFromText(combined, 2);
});

const suggestedUnitIdSet = computed(
  () => new Set(suggestedUnits.value.map((u) => u.id)),
);

function isUnitSelected(unitId: string): boolean {
  return selectedUnitIds.value.includes(unitId);
}

async function toggleUnitTag(unitId: string) {
  if (!item.value || tagBusy.value || busy.value) return;
  const currentQuestion = item.value.question;

  tagBusy.value = true;
  savingUnitId.value = unitId;
  error.value = '';
  message.value = '';

  try {
    // 通过已有整卷详情读取该题最新 revision、boundingBox 与 knowledgePoints，避免用旧快照静默覆盖其他端修改
    const paper = await getPaper(currentQuestion.paperId);
    const matched = paper.questions.find((q) => q.id === currentQuestion.id);
    if (!matched) {
      throw new Error('未找到对应原卷题目，请刷新后重试');
    }

    const nextPoints = toggleGrade4UnitInKnowledgePoints(
      matched.knowledgePoints ?? [],
      unitId,
    );

    const wasCleanReady =
      matched.printableStatus === 'ready' &&
      Boolean(matched.cleanStemText?.trim()) &&
      Boolean(matched.cleanAnswerText?.trim());
    const prevCleanStem = matched.cleanStemText?.trim() ?? '';
    const prevCleanAnswer = matched.cleanAnswerText?.trim() ?? '';

    await request(`/math/questions/${matched.id}/geometry`, {
      method: 'PATCH',
      body: JSON.stringify({
        revision: matched.revision,
        questionNo: matched.questionNo,
        boundingBox: matched.boundingBox,
        knowledgePoints: nextPoints,
      }),
    });

    // 若原题已由家长确认过清洁题面，自动恢复清洁题面状态，避免打标影响 A4 打印
    if (wasCleanReady && prevCleanStem && prevCleanAnswer) {
      try {
        await request(`/math/questions/${matched.id}/clean`, {
          method: 'PATCH',
          body: JSON.stringify({
            revision: matched.revision + 1,
            cleanStemText: prevCleanStem,
            cleanAnswerText: prevCleanAnswer,
            confirmedNoOldAnswer: true,
            confirmedComplete: true,
          }),
        });
      } catch {
        await load();
        error.value =
          '单元标签已保存，但清洁题面状态恢复失败，请点『重新核对 / 准备清洁题面』确认';
        showToast(error.value, 'error');
        return;
      }
    }

    await load();
    message.value = '已同步到羊驼热力图';
    showToast(message.value, 'success');
  } catch (e) {
    error.value = e instanceof Error ? e.message : '保存四年级单元标签失败';
    showToast(error.value, 'error');
  } finally {
    tagBusy.value = false;
    savingUnitId.value = '';
  }
}

const labels: Record<string, string> = {
  independent_correct: '独立做对',
  wrong: '仍做错',
  needed_help: '需要帮助',
  skipped: '跳过',
};

async function load() {
  loading.value = !item.value;
  error.value = '';
  try {
    item.value = await request<Detail>('/math/mistakes/' + route.params.id);
    date.value = formatShanghaiDate(item.value.schedule?.dueAt);
  } catch (e) {
    error.value = e instanceof Error ? e.message : '加载错题详情失败';
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  void load();
});

async function schedule(paused = false) {
  if (busy.value) return;
  error.value = '';
  message.value = '';

  if (!paused && !date.value.trim()) {
    error.value = '请先选择下次复习日期';
    showToast(error.value, 'error');
    return;
  }

  busy.value = true;
  try {
    const dueAt = resolveScheduleDueAtIso(
      date.value,
      item.value?.schedule?.dueAt,
    );
    await request(`/math/mistakes/${route.params.id}/schedule`, {
      method: 'PATCH',
      body: JSON.stringify({
        dueAt,
        paused,
      }),
    });
    await load();
    message.value = paused ? '已暂停复习' : '复习日期已更新';
    showToast(message.value, 'success');
  } catch (e) {
    error.value = e instanceof Error ? e.message : '更新复习安排失败';
    showToast(error.value, 'error');
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <section class="page-heading">
    <div>
      <h1>错题详情</h1>
      <p>保留真实的确认与独立重做记录。</p>
    </div>
    <RouterLink to="/mistakes" class="star-back-btn">‹ 返回错题库</RouterLink>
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
    v-if="loading && !item"
    variant="detail"
    label="正在加载错题详情…"
  />

  <div v-else-if="item" class="work-columns">
    <section class="editor-panel">
      <div class="mp-detail-title-row">
        <h2>第{{ item.question.questionNo }}题</h2>
        <span v-if="!hasOriginalImage" class="mp-manual-pill">
          ✍️ 极速手录题面
        </span>
      </div>

      <div v-if="!hasOriginalImage" class="mp-manual-stem-card">
        <p class="clean-text mp-manual-stem-text">
          {{ item.question.cleanStemText ?? item.question.stemText }}
        </p>
        <div class="mp-manual-tag-row">
          <span
            v-for="r in item.errorReasons"
            :key="`manual-reason-${r}`"
            class="mp-manual-reason-chip"
          >
            {{ r }}
          </span>
          <span v-if="!item.errorReasons.length" class="mp-manual-reason-chip">
            待明确
          </span>
          <span
            v-if="item.question.cleanAnswerText"
            class="mp-manual-print-chip"
          >
            🖨️ 已配参考答案 · 可打 A4 卷
          </span>
        </div>
      </div>
      <p v-else class="clean-text">
        {{ item.question.cleanStemText ?? item.question.stemText }}
      </p>

      <p>错因：{{ item.errorReasons.join('、') || '待明确' }}</p>
      <p>
        知识点：{{ item.question.knowledgePoints.join('、') || '尚未标注' }}
      </p>
      <p v-if="item.question.parentNotes">
        家长备注：{{ item.question.parentNotes }}
      </p>

      <!-- 四年级人教版 17 单元快捷打标面板 -->
      <section
        class="mp-unit-tag-panel"
        aria-label="四年级教材单元标签快捷打标"
      >
        <div class="mp-unit-tag-head">
          <div>
            <h3>📍 四年级教材单元标签（联动主学习机热力图）</h3>
            <p class="small">
              点选单元即可保存，自动同步到羊驼学习机四年级全科热力图。
            </p>
          </div>
          <button
            type="button"
            class="mp-unit-expand-btn"
            :aria-expanded="showAllUnits"
            @click="showAllUnits = !showAllUnits"
          >
            {{ showAllUnits ? '收起全部 17 单元' : '展开全部 17 单元' }}
          </button>
        </div>

        <div v-if="selectedUnits.length" class="mp-unit-active-row">
          <span class="small mp-unit-sublabel">已归类：</span>
          <button
            v-for="u in selectedUnits"
            :key="`active-${u.id}`"
            type="button"
            class="mp-unit-chip is-selected"
            :disabled="tagBusy || busy"
            :aria-pressed="true"
            @click="toggleUnitTag(u.id)"
          >
            <span>✓ {{ u.label }}</span>
            <span v-if="savingUnitId === u.id" class="mp-unit-saving">…</span>
          </button>
        </div>

        <div v-if="suggestedUnits.length" class="mp-unit-suggest-row">
          <span class="small mp-unit-sublabel">基于题干推荐：</span>
          <button
            v-for="u in suggestedUnits"
            :key="`suggest-${u.id}`"
            type="button"
            class="mp-unit-chip is-recommended"
            :class="{ 'is-selected': isUnitSelected(u.id) }"
            :disabled="tagBusy || busy"
            :aria-pressed="isUnitSelected(u.id)"
            @click="toggleUnitTag(u.id)"
          >
            <span class="mp-unit-rec-tag">✨ 推荐</span>
            <span>{{ u.label }}</span>
            <span v-if="savingUnitId === u.id" class="mp-unit-saving">…</span>
          </button>
        </div>
        <p v-else-if="!selectedUnits.length" class="small mp-unit-empty-hint">
          暂未从题干识别到具体单元，点击右上角「展开全部 17 单元」手动点选归类。
        </p>

        <div v-if="showAllUnits" class="mp-unit-catalog">
          <div class="mp-unit-term-group">
            <h4>四年级上册（8 单元）</h4>
            <div class="mp-unit-chip-grid">
              <button
                v-for="u in GRADE4_UPPER_UNITS"
                :key="u.id"
                type="button"
                class="mp-unit-chip"
                :class="{
                  'is-selected': isUnitSelected(u.id),
                  'is-recommended': suggestedUnitIdSet.has(u.id),
                }"
                :disabled="tagBusy || busy"
                :aria-pressed="isUnitSelected(u.id)"
                @click="toggleUnitTag(u.id)"
              >
                <span
                  v-if="suggestedUnitIdSet.has(u.id)"
                  class="mp-unit-rec-tag"
                >
                  ✨ 推荐
                </span>
                <span>{{ u.label }}</span>
                <span v-if="savingUnitId === u.id" class="mp-unit-saving">
                  …
                </span>
              </button>
            </div>
          </div>

          <div class="mp-unit-term-group">
            <h4>四年级下册（9 单元）</h4>
            <div class="mp-unit-chip-grid">
              <button
                v-for="u in GRADE4_LOWER_UNITS"
                :key="u.id"
                type="button"
                class="mp-unit-chip"
                :class="{
                  'is-selected': isUnitSelected(u.id),
                  'is-recommended': suggestedUnitIdSet.has(u.id),
                }"
                :disabled="tagBusy || busy"
                :aria-pressed="isUnitSelected(u.id)"
                @click="toggleUnitTag(u.id)"
              >
                <span
                  v-if="suggestedUnitIdSet.has(u.id)"
                  class="mp-unit-rec-tag"
                >
                  ✨ 推荐
                </span>
                <span>{{ u.label }}</span>
                <span v-if="savingUnitId === u.id" class="mp-unit-saving">
                  …
                </span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <div class="actions">
        <button v-if="hasOriginalImage" type="button" @click="showOld = !showOld">
          {{ showOld ? '隐藏旧解法' : '查看原卷旧解法' }}
        </button>
        <button
          v-if="item.question.cleanAnswerText"
          type="button"
          @click="showAnswer = !showAnswer"
        >
          {{ showAnswer ? '隐藏参考答案' : '查看参考答案' }}
        </button>
      </div>
      <img
        v-if="hasOriginalImage && showOld"
        class="mistake-crop"
        :src="apiUrl(`/math/questions/${item.question.id}/image`)"
        alt="含旧解法的原卷裁图"
      />
      <p
        v-if="!hasOriginalImage && !item.question.cleanAnswerText"
        class="small mp-manual-answer-hint"
      >
        这是一道文字手录错题（无拍照原图）。补充参考答案并确认清洁题面后，即可直接勾选打印 A4 重练卷。
      </p>
      <p v-if="showAnswer" class="clean-text">
        {{ item.question.cleanAnswerText }}
      </p>
      <RouterLink
        class="secondary-link"
        :to="`/papers/${item.question.paperId}/questions/${item.question.id}`"
        >{{
          hasOriginalImage ? '重新核对 / 准备清洁题面' : '编辑题干 / 补充参考答案'
        }}</RouterLink
      >
    </section>

    <section class="editor-panel">
      <h2>复习安排与记录</h2>
      <p>
        默认当天理解，再于3、7、21天复习。独立做对才推进，做错或需要帮助后次日再试。
      </p>
      <label for="next-date">下次复习日期</label>
      <input id="next-date" v-model="date" type="date" />
      <div class="actions">
        <button type="button" :disabled="busy" @click="schedule(false)">
          调整日期 / 恢复复习
        </button>
        <button type="button" :disabled="busy" @click="schedule(true)">
          暂停复习
        </button>
      </div>
      <ul class="question-list">
        <li v-for="event in item.events" :key="event.id">
          <strong>{{ labels[event.outcome] ?? event.outcome }}</strong>
          <p>
            {{ formatShanghaiDateTime(event.performedAt)
            }}<template v-if="event.notes"> · {{ event.notes }}</template>
          </p>
        </li>
      </ul>
      <p v-if="!item.events.length" class="muted">还没有独立重做记录。</p>
    </section>
  </div>
</template>

<style scoped>
.mp-detail-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.mp-manual-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 12px;
  border-radius: var(--star-radius-pill, 999px);
  background: var(--mp-pill-lavender-bg, #efeaff);
  border: 1px solid var(--mp-pill-lavender-border, rgba(112, 68, 214, 0.26));
  color: var(--mp-pill-lavender-ink, #5230a8);
  font-size: 12px;
  font-weight: 800;
}

.mp-manual-stem-card {
  margin: 12px 0;
  padding: 16px;
  border-radius: var(--star-radius-md, 16px);
  background: var(--mp-card-mint, linear-gradient(135deg, #e4fbf2 0%, #f6fefb 100%));
  border: 1.5px solid var(--mp-pill-mint-border, rgba(4, 120, 87, 0.24));
  display: grid;
  gap: 10px;
}

.mp-manual-stem-text {
  margin: 0;
  font-size: 16px;
  line-height: 1.7;
  font-weight: 600;
  white-space: pre-wrap;
}

.mp-manual-tag-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.mp-manual-reason-chip {
  display: inline-flex;
  align-items: center;
  padding: 3px 10px;
  border-radius: var(--star-radius-pill, 999px);
  background: var(--mp-pill-apricot-bg, #ffefdc);
  border: 1px solid var(--mp-pill-apricot-border, rgba(180, 83, 9, 0.28));
  color: var(--mp-pill-apricot-ink, #92400e);
  font-size: 12px;
  font-weight: 700;
}

.mp-manual-print-chip {
  display: inline-flex;
  align-items: center;
  padding: 3px 10px;
  border-radius: var(--star-radius-pill, 999px);
  background: var(--mp-pill-mint-bg, #dff7ec);
  border: 1px solid var(--mp-pill-mint-border, rgba(4, 120, 87, 0.28));
  color: var(--mp-pill-mint-ink, #065f46);
  font-size: 12px;
  font-weight: 700;
}

.mp-manual-answer-hint {
  margin: 8px 0 12px;
}

:global(body.eye-care) .mp-manual-stem-card {
  background: var(--mp-card-mint, linear-gradient(135deg, #e6eedf 0%, #f7f3e6 100%));
  border-color: var(--mp-pill-mint-border, rgba(30, 77, 43, 0.28));
}

.mp-unit-tag-panel {
  margin: 18px 0;
  padding: 16px;
  border-radius: var(--star-radius-md, 16px);
  background: var(--mp-card-sky, linear-gradient(135deg, #e7f6ff 0%, #f6fbff 100%));
  border: 1.5px solid var(--mp-pill-sky-border, rgba(2, 132, 199, 0.24));
  display: grid;
  gap: 12px;
}

.mp-unit-tag-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.mp-unit-tag-head h3 {
  font-size: 15px;
  line-height: 1.4;
  color: var(--star-ink, #1e2d48);
}

.mp-unit-tag-head .small {
  margin-top: 4px;
}

.editor-panel .mp-unit-expand-btn {
  min-height: 44px;
  padding: 6px 14px;
  border-radius: var(--star-radius-pill, 999px);
  font-size: 13px;
  font-weight: 700;
  background: var(--mp-pill-bg, rgba(255, 255, 255, 0.92));
  color: var(--mp-pill-sky-ink, #075985);
  border: 1px solid var(--mp-pill-sky-border, rgba(2, 132, 199, 0.28));
  flex-shrink: 0;
}

.mp-unit-active-row,
.mp-unit-suggest-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.mp-unit-sublabel {
  font-weight: 700;
  color: var(--star-ink, #1e2d48);
}

.mp-unit-empty-hint {
  margin: 0;
}

.mp-unit-catalog {
  display: grid;
  gap: 14px;
  padding-top: 8px;
  border-top: 1px dashed var(--star-border, rgba(58, 92, 168, 0.2));
}

.mp-unit-term-group {
  display: grid;
  gap: 8px;
}

.mp-unit-term-group h4 {
  margin: 0;
  font-size: 13px;
  font-weight: 800;
  color: var(--muted);
}

.mp-unit-chip-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.editor-panel .mp-unit-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  padding: 6px 12px;
  border-radius: var(--star-radius-pill, 999px);
  border: 1.5px solid var(--star-border, rgba(58, 92, 168, 0.22));
  background: var(--mp-option-bg, rgba(255, 255, 255, 0.94));
  color: var(--star-ink, #1e2d48);
  font-size: 13px;
  font-weight: 700;
  text-align: left;
  transition:
    transform 140ms ease-out,
    background-color 140ms ease-out,
    border-color 140ms ease-out;
}

.editor-panel .mp-unit-chip.is-recommended {
  background: var(--mp-pill-apricot-bg, #ffefdc);
  border-color: var(--mp-pill-apricot-border, rgba(180, 83, 9, 0.34));
  color: var(--mp-pill-apricot-ink, #92400e);
}

.editor-panel .mp-unit-chip.is-selected {
  background: var(--mp-pill-mint-bg, #dff7ec);
  border-color: var(--mp-pill-mint-border, rgba(4, 120, 87, 0.42));
  color: var(--mp-pill-mint-ink, #065f46);
  box-shadow: 0 3px 10px rgba(4, 120, 87, 0.12);
}

.mp-unit-rec-tag {
  display: inline-flex;
  align-items: center;
  padding: 1px 6px;
  border-radius: var(--star-radius-pill, 999px);
  background: rgba(255, 255, 255, 0.78);
  color: var(--mp-pill-apricot-ink, #92400e);
  font-size: 11px;
  font-weight: 800;
}

.mp-unit-saving {
  font-weight: 800;
}

:global(body.eye-care) .mp-unit-tag-panel {
  background: var(--mp-card-sky, linear-gradient(135deg, #e7ece9 0%, #f8f4e8 100%));
  border-color: var(--mp-pill-sky-border, rgba(45, 86, 118, 0.26));
}

:global(body.eye-care) .editor-panel .mp-unit-chip.is-recommended {
  background: var(--mp-pill-apricot-bg, #f3e2be);
  border-color: var(--mp-pill-apricot-border, rgba(122, 83, 30, 0.34));
  color: var(--mp-pill-apricot-ink, #5c3f14);
}

:global(body.eye-care) .editor-panel .mp-unit-chip.is-selected {
  background: var(--mp-pill-mint-bg, #dbe6d0);
  border-color: var(--mp-pill-mint-border, rgba(30, 77, 43, 0.36));
  color: var(--mp-pill-mint-ink, #1e4d2b);
}

@media (max-width: 599px) {
  .mp-unit-tag-panel {
    padding: 14px 12px;
  }

  .editor-panel .mp-unit-expand-btn {
    width: 100%;
  }

  .editor-panel .mp-unit-chip {
    font-size: 12px;
    padding: 6px 10px;
  }
}
</style>
