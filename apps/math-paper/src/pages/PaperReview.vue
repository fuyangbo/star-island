<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type { Bbox, PaperDetail } from '@math/shared';
import { apiUrl, request } from '../api/client';
import { getPaper } from '../api/papers';
import PaperCanvas from '../components/PaperCanvas.vue';
import RecognitionSteps from '../components/RecognitionSteps.vue';
import SkeletonBlock from '../components/SkeletonBlock.vue';
import { confirmAction, promptPassword, promptText } from '../utils/confirm';
import { showToast } from '../utils/toast';

const redacting = ref(false);
const merged = ref<string[]>([]);
const life = { active: true };
onBeforeUnmount(() => {
  life.active = false;
});
const labels: Record<string, string> = {
  pending: '待家长核对',
  confirmed_wrong: '确认为错',
  confirmed_correct: '确认正确',
  skipped: '忽略',
};
const route = useRoute();
const router = useRouter();
const paper = ref<PaperDetail>();
const pageId = ref('');
const drawing = ref(false);
const box = ref<Bbox | null>(null);
const questionNo = ref('');
const stem = ref('');
const loading = ref(true);
const busy = ref(false);
const error = ref('');
const message = ref('');
let key = crypto.randomUUID();

const page = computed(() =>
  paper.value?.pages.find((p) => p.id === pageId.value),
);
const questions = computed(
  () => paper.value?.questions.filter((q) => q.pageId === pageId.value) ?? [],
);
const nextQuestion = computed(() =>
  paper.value?.questions.find(
    (question) => question.reviewDecision === 'pending',
  ),
);

async function load() {
  loading.value = !paper.value;
  try {
    paper.value = await getPaper(String(route.params.id));
    if (!paper.value.pages.some((p) => p.id === pageId.value)) {
      pageId.value = paper.value.pages[0]?.id ?? '';
    }
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  void load().catch((e) => (error.value = e.message));
});

async function privacy(value: Bbox | null) {
  if (!paper.value || !page.value) return;
  try {
    await request(
      `/math/papers/${paper.value.id}/pages/${page.value.id}/redaction`,
      {
        method: 'PATCH',
        body: JSON.stringify({
          revision: page.value.revision,
          masks: value ? [...(page.value.redactionMask ?? []), value] : [],
        }),
      },
    );
    await load();
    message.value = value
      ? '隐私遮挡已保存，仅云端发送副本会遮挡；原图保留'
      : '隐私遮挡已清除';
    showToast(message.value, 'success');
  } catch (e) {
    error.value = (e as Error).message;
  }
  redacting.value = false;
}

async function save() {
  if (!box.value || busy.value) return;
  busy.value = true;
  error.value = '';
  try {
    const result = await request<{ question: { id: string } }>(
      `/math/papers/${paper.value!.id}/questions/manual`,
      {
        method: 'POST',
        body: JSON.stringify({
          pageId: pageId.value,
          questionKey: key,
          questionNo: questionNo.value,
          stemText: stem.value,
          boundingBox: box.value,
        }),
      },
    );
    box.value = null;
    key = crypto.randomUUID();
    if (life.active) {
      await router.push(
        `/papers/${paper.value!.id}/questions/${result.question.id}`,
      );
    }
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    busy.value = false;
  }
}

async function deletePaper() {
  if (!paper.value) return;
  const password = await promptPassword({
    title: '永久删除本卷',
    description: '将永久删除本卷及其关联错题和复习记录，且无法恢复。',
    tone: 'danger',
    confirmText: '确认删除本卷',
    cancelText: '取消',
    inputLabel: '当前登录密码（安全核验）',
    inputPlaceholder: '请输入当前登录密码',
  });
  if (!password) return;
  try {
    await request(`/math/papers/${paper.value.id}`, {
      method: 'DELETE',
      body: JSON.stringify({ password, confirm: 'DELETE' }),
    });
    showToast('试卷已删除', 'success');
    await router.push('/');
  } catch (e) {
    error.value = (e as Error).message;
    showToast(error.value, 'error');
  }
}

async function merge() {
  if (merged.value.length < 2 || !paper.value) return;
  const no = await promptText({
    title: '合并选中题目',
    description: `已选中 ${merged.value.length} 道相邻分块，合并后将跳转到新题核对页。`,
    confirmText: '确认合并',
    cancelText: '取消',
    inputLabel: '合并后的题号',
    inputPlaceholder: '例如：5 或 12(1)',
    requiredMessage: '请输入合并后的题号',
  });
  if (!no) return;
  try {
    const result = await request<{ id: string }>(
      `/math/papers/${paper.value.id}/questions/merge`,
      {
        method: 'POST',
        body: JSON.stringify({
          questionNo: no,
          questions: paper.value.questions
            .filter((q) => merged.value.includes(q.id))
            .map((q) => ({ id: q.id, revision: q.revision })),
        }),
      },
    );
    await router.push(`/papers/${paper.value.id}/questions/${result.id}`);
  } catch (e) {
    error.value = (e as Error).message;
  }
}

async function complete() {
  const ok = await confirmAction({
    title: '结束本卷核对？',
    description: '请确认每一页都检查过，没有漏题。结束后可随时查看错题库与打印。',
    confirmText: '确认结束核对',
    cancelText: '再检查一下',
  });
  if (!ok) return;
  busy.value = true;
  error.value = '';
  try {
    await request(`/math/papers/${paper.value!.id}/complete-review`, {
      method: 'POST',
    });
    await load();
    message.value = '本卷核对已结束';
    showToast(message.value, 'success');
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <section class="page-heading">
    <div>
      <h1>{{ paper?.title ?? '整卷核对' }}</h1>
      <p>先整页自动识别题目，再逐题核对；框选仅用于补充漏题。</p>
    </div>
    <RouterLink
      v-if="paper"
      :to="`/papers/new?draft=${paper.id}`"
      class="secondary-link"
      >追加或调整页面</RouterLink
    >
  </section>
  <RecognitionSteps :step="paper?.questions.length ? 4 : 2" />
  <div v-if="paper" class="actions">
    <RouterLink
      v-if="nextQuestion"
      :to="`/papers/${paper.id}/questions/${nextQuestion.id}`"
      class="primary-link"
      >核对下一题</RouterLink
    >
    <RouterLink
      :to="`/papers/${paper.id}/progress`"
      :class="{ 'primary-link': !paper.questions.length }"
      >{{
        paper.questions.length
          ? '补充识别 / 查看进度'
          : '整卷自动识别 / 查看进度'
      }}</RouterLink
    >
    <button type="button" class="danger" @click="deletePaper">删除本卷</button>
  </div>
  <p v-if="paper?.questions.length" class="review-guide">
    AI 已拆出
    {{
      paper.questions.length
    }}
    题，接下来逐题核对。只有你确认的错题才会进入错题库；手动框选仅用于补漏。
  </p>
  <p v-if="error" role="alert" class="error">{{ error }}</p>
  <p v-if="message" role="status" class="success-banner">{{ message }}</p>

  <SkeletonBlock
    v-if="loading && !paper"
    variant="detail"
    label="正在加载整卷图像与题目…"
  />

  <div v-else-if="paper" class="work-columns review-columns">
    <section class="editor-panel">
      <label for="review-page">当前页面</label>
      <select
        id="review-page"
        v-model="pageId"
        @change="
          box = null;
          drawing = false;
        "
      >
        <option v-for="p in paper.pages" :key="p.id" :value="p.id">
          第{{ p.pageNo }}页
        </option>
      </select>
      <div class="actions">
        <button
          type="button"
          :disabled="!page"
          :aria-pressed="drawing"
          @click="drawing = !drawing"
        >
          {{ drawing ? '退出框选' : '手动补充漏题' }}
        </button>
        <a v-if="page" :href="apiUrl(page.originalUrl)" target="_blank" rel="noopener"
          >打开原图</a
        >
      </div>
      <p
        v-for="note in page?.qualityNotes ?? []"
        :key="note"
        class="quality-note"
      >
        {{ note }}
      </p>
      <div class="actions">
        <button
          type="button"
          @click="
            redacting = !redacting;
            drawing = false;
          "
        >
          {{ redacting ? '取消隐私框选' : '框选姓名 / 学校遮挡' }}
        </button>
        <button
          v-if="page?.redactionMask?.length"
          type="button"
          @click="privacy(null)"
        >
          清除隐私遮挡
        </button>
      </div>
      <p v-if="page?.redactionMask?.length" class="small">
        已设置
        {{ page.redactionMask.length }}
        个隐私遮挡区域，发送云端前会涂黑；原图保留。
      </p>
      <PaperCanvas
        v-if="page"
        :key="page.id"
        :image-url="apiUrl(page.imageUrl) + '?v=' + page.revision"
        :questions="questions"
        :masks="page.redactionMask"
        :drawing="drawing || redacting"
        @box="
          (value) => {
            if (redacting) {
              privacy(value);
            } else {
              box = value;
              drawing = false;
            }
          }
        "
        @select="(qid) => router.push(`/papers/${paper!.id}/questions/${qid}`)"
      />
    </section>
    <section class="editor-panel">
      <template v-if="box">
        <h2>手工新增题目</h2>
        <form @submit.prevent="save">
          <label for="question-no">题号</label>
          <input
            id="question-no"
            v-model="questionNo"
            maxlength="30"
            required
          />
          <label for="question-stem">题干转写（不填孩子旧答案）</label>
          <textarea
            id="question-stem"
            v-model="stem"
            maxlength="5000"
            rows="5"
            required
          />
          <p class="small">保存后仍为“待家长核对”，不会直接进入错题库。</p>
          <div class="actions">
            <button type="submit" class="primary-link" :disabled="busy">
              保存并核对这题
            </button>
            <button type="button" @click="box = null">取消框选</button>
          </div>
        </form>
      </template>
      <template v-else>
        <h2>本页题目 · {{ questions.length }}题</h2>
        <p>
          全卷共 {{ paper.questions.length }} 题，{{
            paper.pendingCount
          }}
          题待家长核对，{{ paper.confirmedWrongCount }} 题确认为错。
        </p>
        <ul class="question-list">
          <li v-for="q in questions" :key="q.id">
            <label v-if="['pending', 'skipped'].includes(q.reviewDecision)">
              <input v-model="merged" type="checkbox" :value="q.id" />
              选择合并第{{ q.questionNo }}题
            </label>
            <RouterLink :to="`/papers/${paper.id}/questions/${q.id}`">
              第{{ q.questionNo }}题 · {{ labels[q.reviewDecision] }}
              <span>{{ q.stemText }}</span>
            </RouterLink>
          </li>
        </ul>
        <button v-if="merged.length >= 2" type="button" @click="merge">
          合并选中题目（同页）
        </button>
        <div v-if="!questions.length" class="quality-note">
          <template v-if="!paper.questions.length">
            <p>还没有识别结果。先识别整张试卷，无需逐题手动框选。</p>
            <RouterLink
              :to="`/papers/${paper.id}/progress`"
              class="primary-link"
            >
              开始整卷识别
            </RouterLink>
          </template>
          <p v-else>本页暂无题目。可以重新识别整卷，或手动补充漏题。</p>
        </div>
        <p class="quality-note">
          自动识别会记录整页题目。识别后请检查题框是否完整，漏题可手动补充；待核对题不会计入错题或掌握统计。
        </p>
        <button
          v-if="paper.questions.length"
          type="button"
          class="primary-link"
          :disabled="
            busy || paper.pendingCount > 0 || paper.status === 'completed'
          "
          @click="complete"
        >
          {{ paper.status === 'completed' ? '本卷已完成核对' : '结束本卷核对' }}
        </button>
      </template>
    </section>
  </div>
</template>
