<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { apiUrl, request } from '../api/client';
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
const route = useRoute(),
  item = ref<Detail>(),
  error = ref(''),
  showAnswer = ref(false),
  showOld = ref(false),
  date = ref(''),
  message = ref('');
const labels: Record<string, string> = {
  independent_correct: '独立做对',
  wrong: '仍做错',
  needed_help: '需要帮助',
  skipped: '跳过',
};
async function load() {
  item.value = await request<Detail>('/math/mistakes/' + route.params.id);
  date.value = item.value.schedule?.dueAt.slice(0, 10) ?? '';
}
onMounted(() => void load().catch((e) => (error.value = e.message)));
async function schedule(paused = false) {
  try {
    await request(`/math/mistakes/${route.params.id}/schedule`, {
      method: 'PATCH',
      body: JSON.stringify({
        dueAt: new Date(date.value + 'T12:00:00+08:00').toISOString(),
        paused,
      }),
    });
    await load();
    message.value = paused ? '已暂停复习' : '复习日期已更新';
  } catch (e) {
    error.value = (e as Error).message;
  }
}
</script>
<template>
  <section class="page-heading">
    <div>
      <h1>错题详情</h1>
      <p>保留真实的确认与独立重做记录。</p>
    </div>
    <RouterLink to="/mistakes">返回错题库</RouterLink>
  </section>
  <p v-if="error" role="alert" class="error">{{ error }}</p>
  <p v-if="message" role="status">{{ message }}</p>
  <div v-if="item" class="work-columns">
    <section class="editor-panel">
      <h2>第{{ item.question.questionNo }}题</h2>
      <p class="clean-text">
        {{ item.question.cleanStemText ?? item.question.stemText }}
      </p>
      <p>错因：{{ item.errorReasons.join('、') || '待明确' }}</p>
      <p>
        知识点：{{ item.question.knowledgePoints.join('、') || '尚未标注' }}
      </p>
      <p>{{ item.question.parentNotes }}</p>
      <button @click="showOld = !showOld">
        {{ showOld ? '隐藏旧解法' : '查看原卷旧解法' }}</button
      ><img
        v-if="showOld"
        class="mistake-crop"
        :src="apiUrl(`/math/questions/${item.question.id}/image`)"
        alt="含旧解法的原卷裁图"
      /><button
        v-if="item.question.cleanAnswerText"
        @click="showAnswer = !showAnswer"
      >
        {{ showAnswer ? '隐藏家长答案' : '查看家长确认答案' }}
      </button>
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
      <label for="next-date">下次复习日期</label
      ><input id="next-date" v-model="date" type="date" />
      <div class="actions">
        <button @click="schedule(false)">调整日期 / 恢复复习</button
        ><button @click="schedule(true)">暂停复习</button>
      </div>
      <ul class="question-list">
        <li v-for="event in item.events" :key="event.id">
          <strong>{{ labels[event.outcome] }}</strong>
          <p>
            {{ new Date(event.performedAt).toLocaleString() }} ·
            {{ event.notes }}
          </p>
        </li>
      </ul>
      <p v-if="!item.events.length" class="muted">还没有独立重做记录。</p>
    </section>
  </div>
</template>
