<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { analysisConsent, startPaperAnalysis } from '../api/analysis';
import { request } from '../api/client';
import RecognitionSteps from '../components/RecognitionSteps.vue';
import SkeletonBlock from '../components/SkeletonBlock.vue';
import { confirmAction } from '../utils/confirm';

type Progress = {
  status: string;
  state?: string;
  errorCode?: string;
  model?: string;
  pagesDone: number;
  pagesTotal: number;
  coverageNotes: string[];
  reservedUsd?: string;
};

const route = useRoute();
const router = useRouter();
const data = ref<Progress>();
const error = ref('');
const busy = ref(false);
let timer: ReturnType<typeof setTimeout> | undefined;
let alive = true;
let returnToReview = route.query.follow === '1';
let requestKey = crypto.randomUUID();
let loadFailures = 0;

const errorText = computed(() => {
  if (data.value?.errorCode === 'NO_QUESTIONS_DETECTED') {
    return '整卷未识别出题目。请检查图片清晰度、方向，以及所选模型是否支持图片，再重新识别。';
  }
  return data.value?.errorCode
    ? `识别未完成（${data.value.errorCode}），请检查 AI 服务配置或稍后重试。`
    : '';
});

async function load() {
  clearTimeout(timer);
  try {
    const next = await request<Progress>(
      `/math/papers/${route.params.id}/progress`,
    );
    if (!alive) return;
    data.value = next;
    error.value = '';
    loadFailures = 0;
    if (returnToReview && next.state === 'completed') {
      await router.replace(`/papers/${route.params.id}/review`);
      return;
    }
    if (['queued', 'processing'].includes(next.status)) {
      returnToReview = true;
      timer = setTimeout(load, 2500);
    }
  } catch (e) {
    if (!alive) return;
    error.value =
      '暂时无法更新进度，可重新加载；不会重复提交识别。' +
      (e as Error).message;
    if (returnToReview && ++loadFailures <= 3) timer = setTimeout(load, 5000);
  }
}

onMounted(load);
onBeforeUnmount(() => {
  alive = false;
  clearTimeout(timer);
});

async function analyze() {
  if (busy.value) return;
  const ok = await confirmAction({
    title: '确认开始整卷 AI 识别',
    description: analysisConsent,
    confirmText: '确认并开始识别',
    cancelText: '再检查一下',
  });
  if (!ok) return;
  busy.value = true;
  error.value = '';
  try {
    await startPaperAnalysis(String(route.params.id), requestKey);
    requestKey = crypto.randomUUID();
    returnToReview = true;
    await load();
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    busy.value = false;
  }
}

async function cancel() {
  const ok = await confirmAction({
    title: '取消当前自动识别？',
    description:
      '取消后将不采纳尚未提交的 AI 建议，已发出的请求可能仍计费。确定继续？',
    tone: 'danger',
    confirmText: '确认取消并转手工核对',
    cancelText: '继续等待',
  });
  if (!ok) return;
  busy.value = true;
  error.value = '';
  try {
    await request(`/math/papers/${route.params.id}/cancel-analysis`, {
      method: 'POST',
    });
    returnToReview = false;
    clearTimeout(timer);
    if (alive) await router.replace(`/papers/${route.params.id}/review`);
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
      <h1>整卷自动识别</h1>
      <p>
        直接识别每张完整试卷，自动拆分题目、提取题干和作答，无需先手动框选。识别结果由家长核对。
      </p>
    </div>
    <RouterLink
      :to="`/papers/${route.params.id}/review`"
      class="star-back-btn"
      >‹ 返回试卷</RouterLink
    >
  </section>
  <RecognitionSteps
    :step="
      data && ['queued', 'processing'].includes(data.status)
        ? 3
        : data?.state === 'completed'
          ? 4
          : 2
    "
  />
  <section v-if="error" role="alert" class="star-error-state review-state-box">
    <strong>网络打了个盹</strong>
    <p>{{ error }}</p>
    <div class="actions">
      <button type="button" class="primary-link" @click="load">
        重新加载进度
      </button>
      <a href="/?tab=math" class="star-home-btn">
        <span class="star-home-label">星星桌面</span>
      </a>
    </div>
  </section>

  <SkeletonBlock
    v-if="!data && !error"
    variant="form"
    label="正在加载整卷识别进度…"
  />

  <section v-if="data" class="editor-panel">
    <h2>
      {{
        data.state === 'completed'
          ? '识别完成，请核对题目'
          : data.status === 'queued'
            ? '正在排队'
            : data.status === 'processing'
              ? '正在逐页识别题目'
              : data.state === 'failed'
                ? '识别未完成'
                : '准备识别整张试卷'
      }}
    </h2>
    <p>
      完成 {{ data.pagesDone }} / {{ data.pagesTotal }} 页<span
        v-if="data.model"
      >
        · {{ data.model }}</span
      >
    </p>
    <div
      v-if="['queued', 'processing'].includes(data.status)"
      class="recognition-waiting"
      role="status"
    >
      <progress
        :value="data.pagesDone"
        :max="data.pagesTotal || 1"
        aria-label="已识别页数"
      />
      <p>
        正在自动拆题和读取作答，完成后会进入家长核对。可以离开页面，任务仍会继续。
      </p>
    </div>
    <p v-if="errorText" role="alert" class="quality-note">{{ errorText }}</p>
    <p v-if="data.state === 'completed'">
      <RouterLink
        :to="`/papers/${route.params.id}/review`"
        class="primary-link"
      >
        查看识别结果并核对
      </RouterLink>
    </p>
    <ul>
      <li v-for="note in data.coverageNotes" :key="note">{{ note }}</li>
    </ul>
    <div class="actions">
      <button
        v-if="!['queued', 'processing'].includes(data.status)"
        type="button"
        class="primary-link"
        :disabled="busy || !data.pagesTotal"
        @click="analyze"
      >
        {{
          data.state === 'failed'
            ? '重新识别整卷'
            : data.state === 'completed'
              ? '补充识别漏题'
              : '开始整卷识别'
        }}
      </button>
      <button v-else type="button" :disabled="busy" @click="cancel">
        取消并转手工核对
      </button>
      <RouterLink to="/settings">AI服务与预算设置</RouterLink>
    </div>
    <p class="small">
      识别会把整页图片发送给已配置的视觉模型，可能产生费用。请先检查姓名、学校等隐私遮挡。完成后自动进入核对，保留手动补漏；模糊题不会自动判为正确，重新识别不会覆盖人工结论。
    </p>
  </section>
</template>
