<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type { Bbox, PaperDetail } from '@math/shared';
import { apiUrl, request } from '../api/client';
import { getPaper } from '../api/papers';
import PaperCanvas from '../components/PaperCanvas.vue';
import SkeletonBlock from '../components/SkeletonBlock.vue';
import { confirmAction } from '../utils/confirm';
import { showToast } from '../utils/toast';

const life = { active: true };
onBeforeUnmount(() => (life.active = false));

const route = useRoute();
const router = useRouter();
const paper = ref<PaperDetail>();
const loading = ref(true);
const error = ref('');
const message = ref('');
const busy = ref(false);
const stem = ref('');
const notes = ref('');
const decision = ref('pending');
const reasons = ref<string[]>([]);
const questionNo = ref('');
const topics = ref('');
const box = ref<Bbox>();
const drawing = ref(false);
const cleanStem = ref('');
const cleanAnswer = ref('');
const noOld = ref(false);
const complete = ref(false);

const options = [
  '知识不牢',
  '计算',
  '审题',
  '应用题关系',
  '单位',
  '步骤遗漏',
  '待明确',
];
const aiLabels: Record<string, string> = {
  correct: '建议正确',
  incorrect: '疑似错误',
  uncertain: '无法确定',
  unanswered: '疑似未作答',
};
const marks: Record<string, string> = {
  right: '正确标记',
  wrong: '错误标记',
  partial: '部分正确/扣分',
  none: '无教师标记',
  unclear: '无法看清',
};

const question = computed(() =>
  paper.value?.questions.find((q) => q.id === String(route.params.qid)),
);
const page = computed(() =>
  paper.value?.pages.find((p) => p.id === question.value?.pageId),
);

async function load() {
  loading.value = !paper.value;
  try {
    paper.value = await getPaper(String(route.params.id));
    if (!question.value) throw new Error('题目不存在');
    const q = question.value;
    stem.value = q.stemText ?? '';
    notes.value = q.parentNotes ?? '';
    decision.value = q.reviewDecision;
    reasons.value = q.errorReasons;
    questionNo.value = q.questionNo;
    topics.value = q.knowledgePoints?.join('、') ?? '';
    box.value = { ...q.boundingBox };
    cleanStem.value = q.cleanStemText ?? q.stemText ?? '';
    cleanAnswer.value = q.cleanAnswerText ?? '';
    noOld.value = false;
    complete.value = false;
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    loading.value = false;
  }
}

onMounted(load);
watch(() => route.params.qid, load);

async function action(fn: () => Promise<void>) {
  if (busy.value) return;
  busy.value = true;
  error.value = '';
  message.value = '';
  try {
    await fn();
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    busy.value = false;
  }
}

async function save(next = false) {
  await action(async () => {
    if (!question.value) return;
    await request(`/math/questions/${question.value.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        revision: question.value.revision,
        stemText: stem.value,
        parentNotes: notes.value,
        reviewDecision: decision.value,
        errorReasons: decision.value === 'confirmed_wrong' ? reasons.value : [],
      }),
    });
    if (!life.active) return;
    showToast('家长决定已保存', 'success');
    if (next) {
      await load();
      const q = paper.value?.questions.find(
        (item) => item.reviewDecision === 'pending' && item.id !== question.value?.id,
      );
      await router.push(
        q
          ? `/papers/${paper.value!.id}/questions/${q.id}`
          : `/papers/${paper.value!.id}/review`,
      );
    } else {
      await router.push(`/papers/${paper.value!.id}/review`);
    }
  });
}

async function geometry() {
  await action(async () => {
    if (!question.value || !box.value) return;
    await request(`/math/questions/${question.value.id}/geometry`, {
      method: 'PATCH',
      body: JSON.stringify({
        revision: question.value.revision,
        questionNo: questionNo.value,
        boundingBox: box.value,
        knowledgePoints: topics.value
          .split(/[、,，]/)
          .map((x) => x.trim())
          .filter(Boolean),
      }),
    });
    await load();
    message.value = '题号、题框与知识点已保存';
    showToast(message.value, 'success');
  });
}

async function clean() {
  await action(async () => {
    if (!question.value) return;
    await request(`/math/questions/${question.value.id}/clean`, {
      method: 'PATCH',
      body: JSON.stringify({
        revision: question.value.revision,
        cleanStemText: cleanStem.value,
        cleanAnswerText: cleanAnswer.value,
        confirmedNoOldAnswer: noOld.value,
        confirmedComplete: complete.value,
      }),
    });
    await load();
    message.value = '清洁题面已由家长确认，可以加入打印卷';
    showToast(message.value, 'success');
  });
}

async function remove() {
  if (!question.value) return;
  const ok = await confirmAction({
    title: '删除这道题？',
    description: '删除后无法恢复；已确认的题请先改为待定或忽略。',
    tone: 'danger',
    confirmText: '确认删除',
    cancelText: '取消',
  });
  if (!ok) return;
  await action(async () => {
    await request(`/math/questions/${question.value!.id}`, {
      method: 'DELETE',
      body: JSON.stringify({
        revision: question.value!.revision,
        confirm: 'DELETE',
      }),
    });
    showToast('题目已删除', 'success');
    await router.push(`/papers/${paper.value!.id}/review`);
  });
}

async function split() {
  if (!question.value) return;
  const ok = await confirmAction({
    title: '拆分为两道题？',
    description:
      '将题框按上下拆成两题？新题均待核对，之后可分别重新框选和修改题干。',
    confirmText: '确认拆分',
    cancelText: '取消',
  });
  if (!ok) return;
  await action(async () => {
    const q = question.value!;
    const b = q.boundingBox;
    const mid = (b.y1 + b.y2) / 2;
    await request(`/math/questions/${q.id}/split`, {
      method: 'POST',
      body: JSON.stringify({
        revision: q.revision,
        parts: [
          {
            questionNo: q.questionNo + '(1)',
            boundingBox: { ...b, y2: mid },
            stemText: q.stemText || '请核对题干',
            knowledgePoints: q.knowledgePoints ?? [],
          },
          {
            questionNo: q.questionNo + '(2)',
            boundingBox: { ...b, y1: mid },
            stemText: q.stemText || '请核对题干',
            knowledgePoints: q.knowledgePoints ?? [],
          },
        ],
      }),
    });
    showToast('已拆分为两道待核对题', 'success');
    await router.push(`/papers/${paper.value!.id}/review`);
  });
}
</script>

<template>
  <section class="page-heading">
    <div>
      <h1>第{{ question?.questionNo ?? '—' }}题 · 家长核对</h1>
      <p>AI与教师标记都是核对依据，家长最终确认后才正式入库。</p>
    </div>
    <RouterLink :to="`/papers/${route.params.id}/review`" class="star-back-btn"
      >‹ 返回整卷</RouterLink
    >
  </section>
  <p v-if="error" role="alert" class="error">{{ error }}</p>
  <p v-if="message" role="status" class="success-banner">{{ message }}</p>

  <SkeletonBlock
    v-if="loading && !question"
    variant="detail"
    label="正在加载单题信息…"
  />

  <div v-else-if="question && page" class="work-columns">
    <section class="editor-panel">
      <button type="button" :aria-pressed="drawing" @click="drawing = !drawing">
        {{ drawing ? '取消重新框选' : '重新框选题框' }}
      </button>
      <PaperCanvas
        :image-url="apiUrl(page.imageUrl) + '?v=' + page.revision"
        :questions="[{ ...question, boundingBox: box ?? question.boundingBox }]"
        :selected="question.id"
        :masks="page.redactionMask"
        :drawing="drawing"
        @box="
          (value) => {
            box = value;
            drawing = false;
          }
        "
      />
      <label for="edit-number">题号</label>
      <input id="edit-number" v-model="questionNo" maxlength="30" />
      <label for="edit-topics">知识点（顿号分隔）</label>
      <input id="edit-topics" v-model="topics" maxlength="600" />
      <div class="actions">
        <button type="button" :disabled="busy" @click="geometry">
          保存题号、题框与知识点
        </button>
        <button type="button" :disabled="busy" @click="split">
          上下拆分为两题
        </button>
        <button type="button" :disabled="busy" class="danger" @click="remove">
          删除题目
        </button>
      </div>
      <p class="small">
        已确认的题先改为待定后才能拆分或删除。更改题面或框选后须重新确认清洁题面。
      </p>
    </section>
    <div>
      <section class="editor-panel">
        <aside
          v-if="
            question.aiExplanation ||
            question.studentAnswerText ||
            question.teacherMark !== 'unclear'
          "
          class="ai-evidence"
        >
          <h2>识别证据 · 待家长核实</h2>
          <p>
            {{ marks[question.teacherMark] }} ·
            {{ aiLabels[question.aiJudgment] }}
          </p>
          <p v-if="question.studentAnswerText">
            识别的学生答案：{{ question.studentAnswerText }}
          </p>
          <p class="clean-text">{{ question.aiExplanation }}</p>
          <ul>
            <li v-for="reason in question.uncertaintyReasons" :key="reason">
              {{ reason }}
            </li>
          </ul>
        </aside>
        <form @submit.prevent="save(false)">
          <label for="edit-stem">题干</label>
          <textarea
            id="edit-stem"
            v-model="stem"
            required
            rows="5"
            maxlength="5000"
          />
          <label for="review-decision">家长最终决定</label>
          <select id="review-decision" v-model="decision">
            <option value="pending">暂不确定（继续待核对）</option>
            <option value="confirmed_wrong">确认为错，加入错题库</option>
            <option value="confirmed_correct">确认正确，不入错题库</option>
            <option value="skipped">忽略，不入错题库</option>
          </select>
          <fieldset
            v-if="decision === 'confirmed_wrong'"
            class="reason-options"
          >
            <legend>错误原因（可多选）</legend>
            <label v-for="reason in options" :key="reason">
              <input v-model="reasons" type="checkbox" :value="reason" />
              {{ reason }}
            </label>
          </fieldset>
          <label for="review-notes">家长备注</label>
          <textarea
            id="review-notes"
            v-model="notes"
            rows="3"
            maxlength="2000"
          />
          <p class="small">
            改判为正确、待定或忽略会移除正式错题及其复习计划。
          </p>
          <div class="actions">
            <button type="submit" class="primary-link" :disabled="busy">
              {{ busy ? '正在保存…' : '保存家长决定' }}
            </button>
            <button type="button" :disabled="busy" @click="save(true)">
              保存并核对下一题
            </button>
          </div>
        </form>
      </section>
      <section
        v-if="question.reviewDecision === 'confirmed_wrong'"
        class="editor-panel settings-extra"
      >
        <h2>清洁题面与家长答案</h2>
        <p>
          重新写出不带旧答案的完整题干，图形题需完整描述图意。不能完整重建的题请暂不打印。
        </p>
        <form @submit.prevent="clean">
          <label for="clean-stem">孩子练习题面（不含答案）</label>
          <textarea
            id="clean-stem"
            v-model="cleanStem"
            rows="5"
            maxlength="1800"
            required
          />
          <div class="answer-preview">
            <strong>孩子卷题面预览</strong>
            <p>{{ cleanStem }}</p>
          </div>
          <label for="clean-answer">家长核实的答案与解析（单独输出）</label>
          <textarea
            id="clean-answer"
            v-model="cleanAnswer"
            rows="4"
            maxlength="1800"
            required
          />
          <label class="check-label">
            <input v-model="noOld" type="checkbox" required />
            我确认孩子题面不包含旧答案、批改痕迹或正确解析
          </label>
          <label class="check-label">
            <input v-model="complete" type="checkbox" required />
            我确认题意完整，答案已经核实
          </label>
          <button type="submit" :disabled="busy || !noOld || !complete">
            确认清洁题面可打印
          </button>
          <p v-if="question.printableStatus === 'ready'" class="small">
            已保存清洁题面，可前往打印页面选择。
          </p>
        </form>
      </section>
    </div>
  </div>
</template>
