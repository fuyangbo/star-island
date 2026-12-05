<script setup lang="ts">
import { ref, onMounted, watch } from 'vue';
import type { MistakeView } from '@math/shared';
import { apiUrl } from '../api/client';
import { getMistakes } from '../api/papers';
import { useAuth } from '../stores/auth';
const revealed = ref<string[]>([]);
const stateLabels: Record<string, string> = {
  learning: '待理解',
  reviewing: '复习中',
  mastered: '已掌握',
  paused: '暂停',
};
const auth = useAuth(),
  items = ref<MistakeView[]>([]),
  search = ref(''),
  reason = ref(''),
  state = ref(''),
  page = ref(1),
  total = ref(0),
  error = ref(''),
  busy = ref(false);
let sequence = 0;
async function load() {
  const own = ++sequence;
  busy.value = true;
  error.value = '';
  try {
    const q = new URLSearchParams({
      search: search.value,
      page: String(page.value),
    });
    if (auth.selectedId) q.set('childId', auth.selectedId);
    if (reason.value) q.set('reason', reason.value);
    if (state.value) q.set('state', state.value);
    const result = await getMistakes(q);
    if (own !== sequence) return;
    items.value = result.items;
    total.value = result.total;
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    if (own === sequence) busy.value = false;
  }
}
onMounted(async () => {
  await auth.loadChildren().catch(() => {});
  await load();
});
watch(
  () => auth.selectedId,
  () => {
    page.value = 1;
    void load();
  },
);
</script>
<template>
  <section class="page-heading">
    <div>
      <h1>错题库</h1>
      <p>仅收录家长确认为错的题目。打印前还需单独清洁题面。</p>
    </div>
  </section>
  <form
    class="filter-bar"
    @submit.prevent="
      page = 1;
      load();
    "
  >
    <div>
      <label for="mistake-child">孩子</label
      ><select id="mistake-child" v-model="auth.selectedId">
        <option value="">全部孩子</option>
        <option v-for="c in auth.children" :key="c.id" :value="c.id">
          {{ c.nickname }}
        </option>
      </select>
    </div>
    <div>
      <label for="mistake-search">搜索题干</label
      ><input id="mistake-search" v-model="search" maxlength="100" />
    </div>
    <div>
      <label for="mistake-reason">错误原因</label
      ><select id="mistake-reason" v-model="reason">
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
      <label for="mistake-state">掌握状态</label
      ><select id="mistake-state" v-model="state">
        <option value="">全部状态</option>
        <option value="learning">待理解</option>
        <option value="reviewing">复习中</option>
        <option value="mastered">已掌握</option>
        <option value="paused">暂停</option>
      </select>
    </div>
    <button class="primary-link" :disabled="busy">筛选</button>
  </form>
  <p v-if="error" role="alert" class="error">{{ error }}</p>
  <p role="status">{{ busy ? '正在加载…' : `共 ${total} 道确认错题` }}</p>
  <div class="mistake-grid">
    <article v-for="item in items" :key="item.id" class="editor-panel">
      <h2>第{{ item.questionNo }}题</h2>
      <RouterLink :to="`/mistakes/${item.id}`">错题详情与复习记录</RouterLink>
      <button
        type="button"
        @click="
          revealed.includes(item.id)
            ? (revealed = revealed.filter((id) => id !== item.id))
            : revealed.push(item.id)
        "
      >
        {{
          revealed.includes(item.id) ? '隐藏原卷题图' : '查看原卷题图'
        }}</button
      ><template v-if="revealed.includes(item.id)"
        ><img
          class="mistake-crop"
          :src="apiUrl(item.imageUrl)"
          :alt="`第${item.questionNo}题原卷裁图`"
        />
        <p class="small">原卷可能含孩子旧答案，不能直接用于打印。</p></template
      >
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
  <p v-if="!busy && !items.length" class="empty-state">
    尚无符合条件的错题。先上传试卷并由家长确认。
  </p>
  <div class="actions">
    <button
      :disabled="busy || page === 1"
      @click="
        page--;
        load();
      "
    >
      上一页</button
    ><span>第{{ page }}页</span
    ><button
      :disabled="busy || page * 20 >= total"
      @click="
        page++;
        load();
      "
    >
      下一页
    </button>
  </div>
</template>
