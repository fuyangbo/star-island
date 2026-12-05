<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { apiUrl, request } from '../api/client';
import { useAuth } from '../stores/auth';
type Item = {
  id: string;
  questionId: string;
  paperId: string;
  questionNo: string;
  stemText: string | null;
  printableStatus: string;
};
type Job = { id: string; title: string; status: string; createdAt: string };
const auth = useAuth(),
  items = ref<Item[]>([]),
  jobs = ref<Job[]>([]),
  selected = ref<string[]>([]),
  title = ref('数学复习练习'),
  busy = ref(false),
  error = ref(''),
  message = ref(''),
  page = ref(1),
  total = ref(0);
const ready = computed(() =>
  items.value.filter((i) => i.printableStatus === 'ready'),
);
let key = crypto.randomUUID();
async function load() {
  try {
    const result = await request<{ items: Item[]; total: number }>(
      '/math/mistakes?childId=' + auth.selectedId + '&page=' + page.value,
    );
    items.value = result.items;
    total.value = result.total;
    jobs.value = (await request<{ items: Job[] }>('/math/print-jobs')).items;
  } catch (e) {
    error.value = (e as Error).message;
  }
}
onMounted(async () => {
  await auth.loadChildren();
  if (auth.selectedId) await load();
});
async function generate() {
  if (busy.value) return;
  busy.value = true;
  error.value = '';
  try {
    const job = await request<{ id: string; status: string }>(
      '/math/print-jobs',
      {
      method: 'POST',
      body: JSON.stringify({
        childId: auth.selectedId,
        requestKey: key,
        title: title.value,
        questionIds: selected.value,
      }),
    });
    if (job.status === 'failed') {
      key = crypto.randomUUID();
      throw new Error('上次生成失败，请再次点击生成重试');
    }
    message.value = '练习卷和家长答案已分别生成';
    key = crypto.randomUUID();
    await load();
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    busy.value = false;
  }
}
function changed() {
  key = crypto.randomUUID();
}
</script>
<template>
  <section class="page-heading">
    <div>
      <h1>A4 打印</h1>
      <p>清洁题面经家长确认后，生成独立的孩子练习卷和家长答案页。</p>
    </div>
  </section>
  <p v-if="error" role="alert" class="error">{{ error }}</p>
  <p v-if="message" role="status">{{ message }}</p>
  <div class="work-columns">
    <section class="editor-panel">
      <label for="print-child">孩子</label
      ><select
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
        </option></select
      ><label for="print-title">练习卷标题</label
      ><input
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
          <label v-if="item.printableStatus === 'ready'"
            ><input
              v-model="selected"
              type="checkbox"
              :value="item.questionId"
              @change="changed"
            />第{{ item.questionNo }}题 · {{ item.stemText }}</label
          ><template v-else
            ><p>第{{ item.questionNo }}题 · 待确认清洁题面</p>
            <RouterLink
              :to="`/papers/${item.paperId}/questions/${item.questionId}`"
              >准备题面和答案</RouterLink
            ></template
          >
        </li>
      </ul>
      <p v-if="!items.length" class="muted">
        暂无错题。先上传并由家长确认为错。
      </p>
      <div class="actions">
        <button
          :disabled="page === 1"
          @click="
            page--;
            load();
          "
        >
          上一页</button
        ><span>第{{ page }}页</span
        ><button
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
      <ul class="question-list">
        <li v-for="job in jobs" :key="job.id">
          <h3>{{ job.title }}</h3>
          <p class="small">{{ new Date(job.createdAt).toLocaleString() }}</p>
          <div v-if="job.status === 'ready'" class="actions">
            <a
              :href="apiUrl(`/math/print-jobs/${job.id}/worksheet`)"
              target="_blank"
              rel="noopener"
              >孩子练习卷 PDF</a
            ><a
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
