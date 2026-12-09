<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { apiUrl, request } from '../api/client';
import SkeletonBlock from '../components/SkeletonBlock.vue';
import {
  formatShanghaiDate,
  formatShanghaiDateTime,
  resolveScheduleDueAtIso,
} from '../utils/date';
import { showToast } from '../utils/toast';

type Detail = {
  id: string;
  errorReasons: string[];
  masteryState: string;
  question: {
    id: string;
    paperId: string;
    questionNo: string;
    stemText: string | null;
    cleanStemText: string | null;
    cleanAnswerText: string | null;
    parentNotes: string | null;
    knowledgePoints: string[];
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
        <span class="star-home-label">星星桌面</span>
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
      <h2>第{{ item.question.questionNo }}题</h2>
      <p class="clean-text">
        {{ item.question.cleanStemText ?? item.question.stemText }}
      </p>
      <p>错因：{{ item.errorReasons.join('、') || '待明确' }}</p>
      <p>
        知识点：{{ item.question.knowledgePoints.join('、') || '尚未标注' }}
      </p>
      <p v-if="item.question.parentNotes">{{ item.question.parentNotes }}</p>
      <div class="actions">
        <button type="button" @click="showOld = !showOld">
          {{ showOld ? '隐藏旧解法' : '查看原卷旧解法' }}
        </button>
        <button
          v-if="item.question.cleanAnswerText"
          type="button"
          @click="showAnswer = !showAnswer"
        >
          {{ showAnswer ? '隐藏家长答案' : '查看家长确认答案' }}
        </button>
      </div>
      <img
        v-if="showOld"
        class="mistake-crop"
        :src="apiUrl(`/math/questions/${item.question.id}/image`)"
        alt="含旧解法的原卷裁图"
      />
      <p v-if="showAnswer" class="clean-text">
        {{ item.question.cleanAnswerText }}
      </p>
      <RouterLink
        class="secondary-link"
        :to="`/papers/${item.question.paperId}/questions/${item.question.id}`"
        >重新核对 / 准备清洁题面</RouterLink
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
