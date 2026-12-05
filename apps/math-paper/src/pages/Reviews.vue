<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { apiUrl, request } from '../api/client';
import { useAuth } from '../stores/auth';
type Item = {
  id: string;
  questionId: string;
  paperId: string;
  questionNo: string;
  title: string;
  dueAt: string;
  stage: number;
  cleanReady: boolean;
  stemText: string | null;
};
const auth = useAuth(),
  items = ref<Item[]>([]),
  error = ref(''),
  message = ref(''),
  busy = ref(false),
  notes = ref<Record<string, string>>({}),
  shown = ref<string[]>([]);
const keys = new Map<string, string>();
async function load() {
  try {
    items.value = (
      await request<{ items: Item[] }>(
        '/math/reviews/today' +
          (auth.selectedId ? '?childId=' + auth.selectedId : ''),
      )
    ).items;
  } catch (e) {
    error.value = (e as Error).message;
  }
}
onMounted(async () => {
  await auth.loadChildren();
  await load();
});
async function record(item: Item, outcome: string) {
  if (busy.value) return;
  if (!confirm('请由家长核验本次独立作答后确认。')) return;
  busy.value = true;
  error.value = '';
  if (!keys.has(item.id)) keys.set(item.id, crypto.randomUUID());
  try {
    await request(`/math/mistakes/${item.id}/reviews`, {
      method: 'POST',
      body: JSON.stringify({
        outcome,
        notes: notes.value[item.id] ?? '',
        expectedStage: item.stage,
        expectedDueAt: item.dueAt,
        idempotencyKey: keys.get(item.id),
      }),
    });
    keys.delete(item.id);
    message.value = '本次复习已记录，下次日期已更新';
    await load();
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    busy.value = false;
  }
}
async function rest() {
  if (!confirm('将当前列表中的到期题推迟到明天？不会计为做对。')) return;
  busy.value = true;
  try {
    for (const item of items.value)
      await request(`/math/mistakes/${item.id}/schedule`, {
        method: 'PATCH',
        body: JSON.stringify({
          dueAt: new Date(Date.now() + 86400000).toISOString(),
        }),
      });
    await load();
    message.value = '今天休息，明天继续';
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
      <h1>今日复习</h1>
      <p>
        每次选3–8题，先独立作答，再请家长核验。跳过和需要帮助都不计为独立做对。
      </p>
    </div>
    <button :disabled="busy || !items.length" @click="rest">今天休息</button>
  </section>
  <p v-if="error" role="alert" class="error">{{ error }}</p>
  <p v-if="message" role="status">{{ message }}</p>
  <label for="review-child">孩子</label
  ><select id="review-child" v-model="auth.selectedId" @change="load">
    <option v-for="c in auth.children" :key="c.id" :value="c.id">
      {{ c.nickname }}
    </option>
  </select>
  <p v-if="!items.length" class="empty-state">
    今天没有到期题。确认错题后，会自动建立复习安排。
  </p>
  <div class="mistake-grid">
    <article v-for="item in items" :key="item.id" class="editor-panel">
      <h2>第{{ item.questionNo }}题</h2>
      <p class="small">{{ item.title }} · 第{{ item.stage + 1 }}次复习</p>
      <p v-if="item.cleanReady" class="clean-text">{{ item.stemText }}</p>
      <template v-else
        ><p class="quality-note">
          这题尚未确认清洁题面，请使用遮住旧答案的原试卷。也可以先到错题详情重建题面。
        </p>
        <button @click="shown.push(item.id)">查看原题（可能含旧答案）</button
        ><img
          v-if="shown.includes(item.id)"
          class="mistake-crop"
          :src="apiUrl(`/math/questions/${item.questionId}/image`)"
          alt="原题参考，可能含旧答案" /></template
      ><label :for="'note-' + item.id">本次备注</label
      ><textarea
        :id="'note-' + item.id"
        v-model="notes[item.id]"
        maxlength="2000"
        rows="2"
      />
      <div class="actions">
        <button :disabled="busy" @click="record(item, 'independent_correct')">
          独立做对</button
        ><button :disabled="busy" @click="record(item, 'wrong')">仍做错</button
        ><button :disabled="busy" @click="record(item, 'needed_help')">
          需要帮助</button
        ><button :disabled="busy" @click="record(item, 'skipped')">跳过</button>
      </div>
      <RouterLink :to="`/mistakes/${item.id}`">复习记录与题面</RouterLink>
    </article>
  </div>
</template>
