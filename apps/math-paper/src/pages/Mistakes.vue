<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { apiUrl } from '../api/client';
import SkeletonBlock from '../components/SkeletonBlock.vue';
import { useMistakesList } from '../composables/useMistakesList';

const revealed = ref<string[]>([]);
const stateLabels: Record<string, string> = {
  learning: '待理解',
  reviewing: '复习中',
  mastered: '已掌握',
  paused: '暂停',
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

function onChildFilterChange(event: Event) {
  const target = event.target as HTMLSelectElement;
  setChildFilter(target.value);
  void load();
}

onMounted(() => {
  void init();
});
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
    <button type="submit" class="primary-link" :disabled="busy">筛选</button>
  </form>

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
  <p v-if="!busy" role="status">共 {{ total }} 道确认错题</p>
  <SkeletonBlock v-if="busy" variant="cards" :count="2" label="正在加载错题列表…" />

  <div v-else class="mistake-grid">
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
        {{ revealed.includes(item.id) ? '隐藏原卷题图' : '查看原卷题图' }}
      </button>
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
  <section v-if="!busy && !items.length" class="star-empty-state review-state-box">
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
    <p>先上传试卷并由家长核对确认，错题就会自动进入这里。</p>
    <RouterLink to="/papers/new" class="primary-link">上传试卷</RouterLink>
  </section>
  <div class="actions">
    <button
      type="button"
      :disabled="busy || page === 1"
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
