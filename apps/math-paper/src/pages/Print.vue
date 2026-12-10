<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { apiUrl, request } from '../api/client';
import SkeletonBlock from '../components/SkeletonBlock.vue';
import { useAuth } from '../stores/auth';
import { formatShanghaiDateTime } from '../utils/date';
import { showToast } from '../utils/toast';

type Item = {
  id: string;
  questionId: string;
  paperId: string;
  questionNo: string;
  stemText: string | null;
  printableStatus: string;
};
type Job = { id: string; title: string; status: string; createdAt: string };

const auth = useAuth();
const items = ref<Item[]>([]);
const jobs = ref<Job[]>([]);
const selected = ref<string[]>([]);
const title = ref('数学复习练习');
const busy = ref(false);
const loading = ref(true);
const error = ref('');
const message = ref('');
const page = ref(1);
const total = ref(0);
let initialized = false;
let key = crypto.randomUUID();

const ready = computed(() =>
  items.value.filter((i) => i.printableStatus === 'ready'),
);

function ensureSelectedChild(): string {
  const valid = auth.children.some((c) => c.id === auth.selectedId);
  if (!valid && auth.children.length > 0) {
    auth.selectedId = auth.children[0]!.id;
  }
  return auth.selectedId;
}

function changed() {
  key = crypto.randomUUID();
}

async function load() {
  const childId = ensureSelectedChild();
  if (!childId) {
    items.value = [];
    jobs.value = [];
    total.value = 0;
    return;
  }
  error.value = '';
  try {
    const encodedChild = encodeURIComponent(childId);
    const [mistakeRes, jobsRes] = await Promise.all([
      request<{ items: Item[]; total: number }>(
        `/math/mistakes?childId=${encodedChild}&page=${page.value}`,
      ),
      request<{ items: Job[] }>(`/math/print-jobs?childId=${encodedChild}`),
    ]);
    items.value = mistakeRes.items;
    total.value = mistakeRes.total;
    jobs.value = jobsRes.items;
  } catch (e) {
    error.value = e instanceof Error ? e.message : '加载打印记录失败';
  }
}

onMounted(async () => {
  loading.value = true;
  try {
    await auth.loadChildren();
    ensureSelectedChild();
    await load();
  } catch (e) {
    error.value = e instanceof Error ? e.message : '加载孩子档案失败';
  } finally {
    initialized = true;
    loading.value = false;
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

async function generate() {
  const childId = ensureSelectedChild();
  if (!childId || busy.value) return;
  busy.value = true;
  error.value = '';
  message.value = '';
  try {
    const job = await request<{ id: string; status: string }>(
      '/math/print-jobs',
      {
        method: 'POST',
        body: JSON.stringify({
          childId,
          requestKey: key,
          title: title.value,
          questionIds: selected.value,
        }),
      },
    );
    if (job.status === 'failed') {
      key = crypto.randomUUID();
      throw new Error('上次生成失败，请再次点击生成重试');
    }
    message.value = '练习卷和家长答案已分别生成';
    showToast(message.value, 'success');
    key = crypto.randomUUID();
    await load();
  } catch (e) {
    error.value = e instanceof Error ? e.message : '打印生成失败';
    showToast(error.value, 'error');
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <section class="page-heading">
    <div>
      <h1>A4 打印</h1>
      <p>清洁题面经家长确认后，生成独立的孩子练习卷和家长答案页。</p>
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

  <section v-else-if="!auth.children.length" class="star-empty-state review-state-box">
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
    <RouterLink to="/settings" class="primary-link">前往建立孩子档案</RouterLink>
  </section>

  <div v-else class="work-columns">
    <section class="editor-panel">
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
      <input
        id="print-title"
        v-model="title"
        maxlength="60"
        @input="changed"
      />
      <p>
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

    <section class="editor-panel">
      <h2>打印记录与预览</h2>
      <p>请分别打开两个文件，先确认孩子卷中没有旧答案，再打印。</p>
      <p v-if="!jobs.length" class="muted">
        当前孩子还没有生成过 A4 练习卷。
      </p>
      <ul class="question-list">
        <li v-for="job in jobs" :key="job.id">
          <h3>{{ job.title }}</h3>
          <p class="small">{{ formatShanghaiDateTime(job.createdAt) }}</p>
          <div v-if="job.status === 'ready'" class="actions">
            <a
              :href="apiUrl(`/math/print-jobs/${job.id}/worksheet`)"
              target="_blank"
              rel="noopener"
              >孩子练习卷 PDF</a
            >
            <a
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
