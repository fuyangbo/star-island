<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type { PaperDetail, PaperPageView } from '@math/shared';
import { analysisConsent, startPaperAnalysis } from '../api/analysis';
import { apiUrl, request } from '../api/client';
import { getPaper, uploadPage } from '../api/papers';
import RecognitionSteps from '../components/RecognitionSteps.vue';
import { useAuth } from '../stores/auth';
import { confirmAction } from '../utils/confirm';
import { formatShanghaiDate } from '../utils/date';
import { showToast } from '../utils/toast';

const MAX_PAPER_PAGES = 6;

const life = { active: true };
onBeforeUnmount(() => {
  life.active = false;
  syncPreviewDialog(false);
});

const auth = useAuth();
const route = useRoute();
const router = useRouter();
const detail = ref<PaperDetail | null>(null);
const title = ref('数学练习卷');
const date = ref('');
const mode = ref('mixed');
const childId = ref('');
const busy = ref(false);
const error = ref('');
const message = ref('');
const cameraInput = ref<HTMLInputElement | null>(null);
const albumInput = ref<HTMLInputElement | null>(null);
const previewDialogRef = ref<HTMLDialogElement | null>(null);
const previewCloseBtnRef = ref<HTMLButtonElement | null>(null);
const previewPageId = ref<string | null>(null);
let previewPressedOutside = false;
let analysisKey = crypto.randomUUID();
const clientKey = crypto.randomUUID();
const queue = ref<{ file: File; state: string; error: string }[]>([]);

const pages = computed(() => detail.value?.pages ?? []);
const uploadedCount = computed(() => pages.value.length);
const hasPendingQueue = computed(() =>
  queue.value.some((q) => !['已上传', '重复图片'].includes(q.state)),
);
const canAddMorePages = computed(
  () => Boolean(childId.value) && !busy.value && uploadedCount.value < MAX_PAPER_PAGES,
);
const previewPage = computed(
  () => pages.value.find((p) => p.id === previewPageId.value) ?? null,
);
const readinessBadge = computed(() => {
  if (busy.value || hasPendingQueue.value) {
    return { label: '照片上传处理中…', tone: 'is-sky' };
  }
  if (uploadedCount.value === 0) {
    return { label: '待拍照或选图', tone: 'is-apricot' };
  }
  if (uploadedCount.value >= MAX_PAPER_PAGES) {
    return { label: '已拍满 6 页 · 可开始识别', tone: 'is-mint' };
  }
  return { label: '已就绪 · 可继续连拍或识别', tone: 'is-mint' };
});

function syncPreviewDialog(open: boolean) {
  const el = previewDialogRef.value;
  if (!el) return;
  if (open) {
    if (!el.open) {
      if (typeof el.showModal === 'function') {
        el.showModal();
      } else {
        el.setAttribute('open', '');
      }
    }
    void nextTick(() => {
      previewCloseBtnRef.value?.focus();
    });
  } else {
    if (el.open) {
      if (typeof el.close === 'function') {
        el.close();
      } else {
        el.removeAttribute('open');
      }
    }
    previewPressedOutside = false;
  }
}

function openPreview(page: PaperPageView) {
  previewPageId.value = page.id;
}

function closePreview() {
  previewPageId.value = null;
}

function isOutsidePreviewDialog(event: PointerEvent): boolean {
  const el = previewDialogRef.value;
  if (!el) return false;
  const rect = el.getBoundingClientRect();
  return (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  );
}

function onPreviewPointerDown(event: PointerEvent) {
  previewPressedOutside = isOutsidePreviewDialog(event);
}

function onPreviewPointerUp(event: PointerEvent) {
  if (
    previewPressedOutside &&
    isOutsidePreviewDialog(event) &&
    previewPage.value
  ) {
    closePreview();
  }
  previewPressedOutside = false;
}

watch(
  previewPage,
  (page) => {
    syncPreviewDialog(Boolean(page));
  },
  { flush: 'post' },
);

function triggerCameraCapture() {
  if (!childId.value || busy.value) return;
  if (uploadedCount.value >= MAX_PAPER_PAGES) {
    showToast(`每卷最多上传 ${MAX_PAPER_PAGES} 页照片`);
    return;
  }
  cameraInput.value?.click();
}

function triggerAlbumSelect() {
  if (!childId.value || busy.value) return;
  if (uploadedCount.value >= MAX_PAPER_PAGES) {
    showToast(`每卷最多上传 ${MAX_PAPER_PAGES} 页照片`);
    return;
  }
  albumInput.value?.click();
}

async function load() {
  if (!detail.value) return;
  detail.value = await getPaper(detail.value.id);
}

onMounted(async () => {
  try {
    await auth.loadChildren();
    childId.value = auth.selectedId || auth.children[0]?.id || '';
    if (typeof route.query.draft === 'string') {
      detail.value = await getPaper(route.query.draft);
      title.value = detail.value.title;
      date.value = formatShanghaiDate(detail.value.takenOn);
      mode.value = detail.value.correctionMode;
      childId.value = detail.value.childId;
    }
  } catch (e) {
    error.value = (e as Error).message;
  }
});

function metadata() {
  return {
    title: title.value,
    takenOn: date.value || undefined,
    correctionMode: mode.value,
  };
}

async function save() {
  auth.selectedId = childId.value;
  if (!childId.value) throw new Error('请先在设置中创建孩子档案');
  if (!detail.value) {
    const result = await request<{ paper: { id: string } }>('/math/papers', {
      method: 'POST',
      body: JSON.stringify({
        ...metadata(),
        childId: childId.value,
        clientKey,
      }),
    });
    detail.value = await getPaper(result.paper.id);
    if (life.active) {
      await router.replace({
        path: '/papers/new',
        query: { draft: result.paper.id },
      });
    }
  } else {
    await request(`/math/papers/${detail.value.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ ...metadata(), revision: detail.value.revision }),
    });
    await load();
  }
}

async function action(task: () => Promise<void>) {
  if (busy.value) return;
  busy.value = true;
  error.value = '';
  message.value = '';
  try {
    await task();
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    busy.value = false;
  }
}

async function sendQueue() {
  await save();
  for (const item of queue.value.filter(
    (q) => q.state !== '已上传' && q.state !== '重复图片',
  )) {
    item.state = '上传中';
    item.error = '';
    try {
      const result = await uploadPage(detail.value!.id, item.file);
      item.state = result.duplicate ? '重复图片' : '已上传';
      await load();
    } catch (e) {
      item.state = '失败';
      item.error = (e as Error).message;
    }
  }
  message.value = '上传结果已更新。失败的图片可重试；已保存页面不会重复创建。';
  showToast('上传队列已更新', 'success');
}

function choose(e: Event) {
  const input = e.target as HTMLInputElement;
  const files = Array.from(input.files ?? []);
  input.value = '';
  if (!files.length || busy.value) return;
  for (const file of files) {
    queue.value.push({ file, state: '待上传', error: '' });
  }
  void action(sendQueue);
}

async function analyze() {
  if (!detail.value?.pages.length || busy.value) return;
  const ok = await confirmAction({
    title: '确认开始整卷 AI 识别',
    description: analysisConsent,
    confirmText: '确认并开始识别',
    cancelText: '再检查一下',
  });
  if (!ok) return;
  await action(async () => {
    const current = await getPaper(detail.value!.id);
    if (['queued', 'processing'].includes(current.status)) {
      if (life.active) {
        await router.push(`/papers/${current.id}/progress?follow=1`);
      }
      return;
    }
    await save();
    await startPaperAnalysis(detail.value!.id, analysisKey);
    analysisKey = crypto.randomUUID();
    if (life.active) {
      await router.push(`/papers/${detail.value!.id}/progress?follow=1`);
    }
  });
}

async function rotate(page: PaperPageView) {
  await request(`/math/papers/${detail.value!.id}/pages/${page.id}`, {
    method: 'PATCH',
    body: JSON.stringify({
      revision: page.revision,
      rotation: (page.rotation + 90) % 360,
    }),
  });
  await load();
  showToast(`第 ${page.pageNo} 页已旋转`, 'success');
}

async function reorder(index: number, delta: number) {
  const ids = detail.value!.pages.map((p) => p.id);
  [ids[index], ids[index + delta]] = [ids[index + delta]!, ids[index]!];
  await request(`/math/papers/${detail.value!.id}/pages/order`, {
    method: 'PATCH',
    body: JSON.stringify({ revision: detail.value!.revision, pageIds: ids }),
  });
  await load();
}

async function remove(page: PaperPageView) {
  const ok = await confirmAction({
    title: `删除第 ${page.pageNo} 页？`,
    description: '删除后需要重新选择图片上传；已有题目的页面不能删除。',
    tone: 'danger',
    confirmText: '确认删除此页',
    cancelText: '取消',
  });
  if (!ok) return;
  await request(`/math/papers/${detail.value!.id}/pages/${page.id}`, {
    method: 'DELETE',
    body: JSON.stringify({ revision: page.revision }),
  });
  await load();
  showToast('页面已删除', 'success');
}
</script>

<template>
  <section class="page-heading">
    <div>
      <h1>上传试卷</h1>
      <p>选好照片，确认一次就开始整卷识别。</p>
    </div>
    <RouterLink to="/" class="star-back-btn">‹ 返回首页</RouterLink>
  </section>
  <RecognitionSteps :step="uploadedCount ? 2 : 1" />

  <!-- 柔和薄荷粉彩：拍前核对小贴士条 -->
  <section
    class="mp-upload-tips-bar"
    aria-label="拍前核对小贴士"
    aria-live="polite"
  >
    <div class="mp-upload-tips-pills">
      <span class="mp-status-pill is-mint">
        已拍 {{ uploadedCount }} / {{ MAX_PAPER_PAGES }} 页
      </span>
      <span :class="['mp-status-pill', readinessBadge.tone]">
        {{ readinessBadge.label }}
      </span>
    </div>
    <p class="mp-upload-tips-copy">
      拍照小贴士：请将试卷平铺桌面、保持横平竖直与光线充足，避免大面积阴影；拍完可点缩略图放大核对字迹清晰度。
    </p>
  </section>

  <p v-if="error" role="alert" class="error">{{ error }}</p>
  <p v-if="message" role="status" class="success-banner">{{ message }}</p>
  <div class="work-columns upload-flow">
    <section class="editor-panel">
      <h2>拍照或选择照片</h2>
      <label for="upload-child">孩子</label>
      <select id="upload-child" v-model="childId" :disabled="!!detail || busy">
        <option value="">请选择孩子</option>
        <option
          v-for="child in auth.children"
          :key="child.id"
          :value="child.id"
        >
          {{ child.nickname }}
        </option>
      </select>
      <RouterLink v-if="!auth.children.length" to="/settings"
        >先创建孩子档案</RouterLink
      >
      <label for="paper-title">试卷名称</label>
      <input
        id="paper-title"
        v-model="title"
        maxlength="100"
        :disabled="busy"
      />
      <div class="upload-sources">
        <button
          type="button"
          class="upload-choice"
          aria-label="拍照上传"
          :disabled="!canAddMorePages"
          @click="triggerCameraCapture"
        >
          <strong>拍照上传</strong><span>拍下完整一页</span>
        </button>
        <button
          type="button"
          class="upload-choice"
          aria-label="从相册选择"
          :disabled="!canAddMorePages"
          @click="triggerAlbumSelect"
        >
          <strong>从相册选择</strong><span>可一次选择多张</span>
        </button>
      </div>
      <input
        id="paper-camera"
        ref="cameraInput"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        aria-label="拍摄试卷图片"
        hidden
        :disabled="!canAddMorePages"
        @change="choose"
      />
      <input
        id="paper-files"
        ref="albumInput"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        aria-label="从相册选择图片"
        hidden
        :disabled="!canAddMorePages"
        @change="choose"
      />
      <p class="small">
        每卷最多6页，支持 JPG / PNG /
        WebP；每张≤20MB、≤1260万像素。上传照片不会自动发送给 AI。
      </p>
      <p v-if="busy" role="status">正在处理，请稍候…</p>
      <ul class="upload-queue">
        <li v-for="(item, i) in queue" :key="i">
          {{ item.file.name }}：{{ item.state }}
          <span v-if="item.error" class="error">{{ item.error }}</span>
        </li>
      </ul>
      <button
        v-if="queue.some((q) => q.state === '失败')"
        type="button"
        :disabled="busy"
        @click="action(sendQueue)"
      >
        重试失败图片
      </button>
      <details class="settings-details">
        <summary>其他试卷信息<span>日期、批改情况与保存草稿</span></summary>
        <label for="paper-date">考试日期（可选）</label>
        <input id="paper-date" v-model="date" type="date" :disabled="busy" />
        <label for="correction-mode">批改情况</label>
        <select id="correction-mode" v-model="mode" :disabled="busy">
          <option value="marked">已批改</option>
          <option value="unmarked">未批改</option>
          <option value="mixed">混合批改</option>
          <option value="unknown">不确定</option>
        </select>
        <button
          type="button"
          :disabled="busy"
          @click="
            action(async () => {
              await save();
              message = '草稿已保存';
              showToast('草稿已保存', 'success');
            })
          "
        >
          保存试卷信息
        </button>
      </details>
      <p class="small">照片会保存为草稿。下次可从首页继续，不用重新上传。</p>
    </section>
    <section class="editor-panel mp-upload-preview-panel">
      <div class="mp-card-head">
        <h2>检查照片，确认识别</h2>
        <span v-if="uploadedCount" class="mp-status-pill is-sky">
          共 {{ uploadedCount }} 页
        </span>
      </div>
      <p v-if="!uploadedCount">先在左侧或上方添加照片。无需逐题框选。</p>
      <p v-else>
        已上传 {{ uploadedCount }} 页。点击任意缩略图可放大核对字迹，确认方向正确后即可识别。
      </p>

      <!-- 已拍 ≥1 页时，页面列表区快捷连拍操作栏（免来回滚屏） -->
      <div
        v-if="uploadedCount > 0"
        class="mp-quick-capture-bar"
        role="region"
        aria-label="继续连拍或相册补选"
      >
        <button
          type="button"
          class="mp-quick-capture-btn is-camera"
          :disabled="!canAddMorePages"
          aria-label="继续连拍下一页"
          @click="triggerCameraCapture"
        >
          <span aria-hidden="true">📷</span>
          <span>继续连拍下一页</span>
        </button>
        <button
          type="button"
          class="mp-quick-capture-btn is-album"
          :disabled="!canAddMorePages"
          aria-label="相册再选几页"
          @click="triggerAlbumSelect"
        >
          <span aria-hidden="true">🖼️</span>
          <span>相册再选几页</span>
        </button>
      </div>
      <p
        v-if="uploadedCount >= MAX_PAPER_PAGES"
        class="small mp-upload-limit-note"
      >
        已达本卷 {{ MAX_PAPER_PAGES }} 页上限，确认方向与字迹无误后即可开始识别。
      </p>

      <div v-if="pages.length" class="mp-upload-page-grid">
        <article
          v-for="(page, i) in pages"
          :key="page.id"
          class="page-upload mp-page-card"
        >
          <button
            type="button"
            class="mp-page-thumb-btn"
            :aria-label="`点击放大预览第 ${page.pageNo} 页`"
            @click="openPreview(page)"
          >
            <span class="mp-page-badge">第 {{ page.pageNo }} 页</span>
            <img
              :src="apiUrl(page.imageUrl) + '?v=' + page.revision"
              :alt="`第${page.pageNo}页预览`"
              loading="lazy"
            />
            <span class="mp-page-zoom-hint" aria-hidden="true">点图放大</span>
          </button>
          <p v-for="note in page.qualityNotes" :key="note" class="quality-note">
            {{ note }}
          </p>
          <div class="actions mp-page-card-actions">
            <button
              type="button"
              :disabled="busy || i === 0"
              :aria-label="`将第 ${page.pageNo} 页前移`"
              @click="action(() => reorder(i, -1))"
            >
              上移
            </button>
            <button
              type="button"
              :disabled="busy || i === pages.length - 1"
              :aria-label="`将第 ${page.pageNo} 页后移`"
              @click="action(() => reorder(i, 1))"
            >
              下移
            </button>
            <button
              type="button"
              :disabled="busy"
              :aria-label="`将第 ${page.pageNo} 页顺时针旋转 90 度`"
              @click="action(() => rotate(page))"
            >
              旋转90°
            </button>
            <button
              type="button"
              class="danger"
              :disabled="busy"
              :aria-label="`删除第 ${page.pageNo} 页`"
              @click="action(() => remove(page))"
            >
              删除
            </button>
          </div>
        </article>
      </div>

      <template v-if="detail?.pages.length">
        <RouterLink
          v-if="['queued', 'processing'].includes(detail.status)"
          :to="`/papers/${detail.id}/progress?follow=1`"
          class="primary-link upload-start"
          >查看正在进行的识别</RouterLink
        >
        <button
          v-else
          type="button"
          class="primary-link upload-start"
          :disabled="busy || hasPendingQueue"
          @click="analyze"
        >
          {{ busy ? '正在提交…' : '确认并识别整卷' }}
        </button>
        <p class="small">
          确认后将整页发送给已配置的
          AI，使用平台额度或产生费用。完成后自动进入家长核对，错题不会自动入库。
        </p>
        <RouterLink :to="`/papers/${detail.id}/review`" class="upload-manual"
          >先遮挡隐私 / 暂用手工录题</RouterLink
        >
      </template>
    </section>
  </div>

  <!-- 原生 <dialog> 清晰大图预览（支持旋转 90°、Esc 与遮罩点击关闭） -->
  <dialog
    ref="previewDialogRef"
    class="mp-page-preview-dialog"
    aria-labelledby="mp-page-preview-title"
    @cancel.prevent="closePreview"
    @pointerdown="onPreviewPointerDown"
    @pointerup="onPreviewPointerUp"
  >
    <div v-if="previewPage" class="mp-page-preview-card">
      <div class="mp-page-preview-head">
        <div class="mp-page-preview-title-wrap">
          <h2 id="mp-page-preview-title">
            第 {{ previewPage.pageNo }} 页 · 大图核对
          </h2>
          <a
            :href="apiUrl(previewPage.originalUrl)"
            target="_blank"
            rel="noopener"
            class="mp-page-orig-link"
          >
            查看原图
          </a>
        </div>
        <button
          ref="previewCloseBtnRef"
          type="button"
          class="mp-page-preview-close"
          aria-label="关闭大图预览"
          @click="closePreview"
        >
          关闭
        </button>
      </div>
      <div class="mp-page-preview-body">
        <img
          :src="apiUrl(previewPage.imageUrl) + '?v=' + previewPage.revision"
          :alt="`第${previewPage.pageNo}页清晰大图`"
          class="mp-page-preview-img"
        />
      </div>
      <p
        v-for="note in previewPage.qualityNotes"
        :key="note"
        class="quality-note"
      >
        {{ note }}
      </p>
      <div class="mp-page-preview-actions">
        <button
          type="button"
          class="mp-page-preview-rotate"
          :disabled="busy"
          @click="action(() => rotate(previewPage!))"
        >
          {{ busy ? '正在旋转…' : '顺时针旋转 90°' }}
        </button>
        <button
          type="button"
          class="primary-link mp-page-preview-done"
          @click="closePreview"
        >
          核对无误，关闭
        </button>
      </div>
    </div>
  </dialog>
</template>
