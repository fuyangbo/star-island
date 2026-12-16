<script setup lang="ts">
import LearningOverview from './LearningOverview.vue';
import { ref } from 'vue';
import type { Task, DayRecord, LearningProfile } from '../domain';
const emit = defineEmits<{ review: []; quiz: [id: string]; study: [kind: 'listen' | 'read', id: string] }>();
const props = defineProps<{ tasks: Task[]; records: DayRecord[]; profile: LearningProfile; cloud?: boolean; savePlan: (tasks: Task[], profile: LearningProfile) => Promise<void> }>();
const draft = ref(props.tasks.map(t => ({ ...t })));
const profileDraft = ref({ ...props.profile });
const message = ref('');
const saving = ref(false);
async function save() {
  if (draft.value.some(t => !Number.isInteger(t.minutes) || t.minutes < 1 || t.minutes > 60)) { message.value = '每项时长请填写 1–60 的整数。'; return; }
  saving.value = true;
  try { await props.savePlan(draft.value.map(t => ({ ...t })), { ...profileDraft.value }); message.value = props.cloud ? '学习计划已保存到服务器。' : '学习计划已保存到本机。'; }
  catch (error) { message.value = error instanceof Error ? error.message : '保存失败，请重试。'; }
  finally { saving.value = false; }
}
</script>
<template>
  <section class="page-heading"><h1>家长工作台</h1><p>安排适合孩子的节奏，留意每一点成长。</p></section>
  <LearningOverview v-if="cloud" mode="report" @review="emit('review')" @quiz="id => emit('quiz',id)" @study="(kind, id) => emit('study', kind, id)" />
  <div class="content-grid">
    <section class="panel"><h2>学习档案与计划</h2><p class="muted">年级与阅读能力分别记录，升年级不用重建档案。</p><form class="plan-form" @submit.prevent="save"><label class="field"><span>当前年级</span><select v-model.number="profileDraft.grade"><option v-for="grade in 6" :key="grade" :value="grade">{{ grade }} 年级</option></select></label><label class="field"><span>校内教材版本</span><input v-model="profileDraft.schoolTextbook" maxlength="80" placeholder="如：人教版 PEP 四年级上册"></label><label class="field"><span>课外阅读体系</span><input v-model="profileDraft.readingSeries" maxlength="80" placeholder="如：牛津阅读树、RAZ 或其他"></label><label class="field"><span>当前阅读级别</span><input v-model="profileDraft.readingLevel" maxlength="40" placeholder="家长按试读结果填写，可暂留空"></label><p class="footnote">不同教材级别独立管理，不按年级自动换算。当前示例故事不属于所填写教材。</p><h3>每日任务时长</h3><label v-for="task in draft" :key="task.id"><span>{{ task.title }}</span><span class="time-input"><input v-model.number="task.minutes" type="number" min="1" max="60" required :aria-label="task.title + '分钟数'">分钟</span></label><button class="button" type="submit" :disabled="saving">{{ saving ? '正在保存…' : '保存计划' }}</button><p role="status" class="muted">{{ message }}</p></form></section>
    <section class="panel"><h2>学习记录</h2><div v-if="!records.length" class="star-empty-state"><p>还没有学习记录，孩子完成第一个任务后就会点亮这里。</p></div><ul v-else class="record-list"><li v-for="record in [...records].reverse()" :key="record.date"><strong>{{ record.date }}</strong><span>完成 {{ record.completed.length }}/4 项</span><p v-if="record.expressions">新表达：{{ record.expressions }}</p></li></ul><p class="footnote">{{ cloud ? '同一家庭的家长可以共同查看这些服务器学习记录。' : '这是本机演示入口，演示记录仅在当前浏览器保存。' }}</p></section>
  </div>
</template>
