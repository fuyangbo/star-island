<script setup lang="ts">
import { onMounted, ref } from 'vue';
import AiSettings from '../components/AiSettings.vue';
import DataSettings from '../components/DataSettings.vue';
import { Button as VanButton } from 'vant';
import { useAuth } from '../stores/auth';
import { request } from '../api/client';
const auth = useAuth();
const activeTab = ref('children');
const tabs = [
  { id: 'children', label: '孩子档案' },
  { id: 'ai', label: 'AI 识别' },
  { id: 'account', label: '账号数据' },
];
function moveTab(event: KeyboardEvent, index: number) {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  const next =
    event.key === 'Home'
      ? 0
      : event.key === 'End'
        ? tabs.length - 1
        : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) %
          tabs.length;
  activeTab.value = tabs[next]!.id;
  document.getElementById('settings-tab-' + activeTab.value)?.focus();
}
const nickname = ref('');
const grade = ref(4);
const busy = ref(false);
const error = ref('');
const message = ref('');
onMounted(async () => {
  try {
    await auth.loadChildren();
  } catch {
    error.value = '孩子档案加载失败，请刷新重试';
  }
});
async function save() {
  busy.value = true;
  error.value = '';
  message.value = '';
  try {
    await request('/children', {
      method: 'POST',
      body: JSON.stringify({ nickname: nickname.value, grade: grade.value }),
    });
    nickname.value = '';
    await auth.loadChildren();
    message.value = '孩子档案已创建';
  } catch (e) {
    error.value = e instanceof Error ? e.message : '保存失败';
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <section class="page-heading settings-heading">
    <div>
      <h1>设置</h1>
      <p>照顾好孩子，也管理好每一份学习记录。</p>
    </div>
  </section>
  <div class="settings-page">
    <div class="settings-tabs" role="tablist" aria-label="设置分类">
      <button
        v-for="(tab, index) in tabs"
        :id="'settings-tab-' + tab.id"
        :key="tab.id"
        type="button"
        role="tab"
        :aria-selected="activeTab === tab.id"
        :aria-controls="'settings-panel-' + tab.id"
        :tabindex="activeTab === tab.id ? 0 : -1"
        @click="activeTab = tab.id"
        @keydown="moveTab($event, index)"
      >
        {{ tab.label }}
      </button>
    </div>
    <div
      id="settings-panel-children"
      v-show="activeTab === 'children'"
      role="tabpanel"
      aria-labelledby="settings-tab-children"
      tabindex="0"
    >
      <section class="settings-form settings-card">
        <h2>孩子档案</h2>
        <p class="small">为孩子建立专属的试卷与复习记录。</p>
        <ul v-if="auth.children.length" class="children-list settings-children">
          <li v-for="child in auth.children" :key="child.id">
            <strong>{{ child.nickname }}</strong
            ><span>{{ child.grade }} 年级</span>
          </li>
        </ul>
        <form @submit.prevent="save">
          <label for="nickname">孩子昵称</label
          ><input
            id="nickname"
            v-model="nickname"
            required
            maxlength="40"
            placeholder="填写孩子的昵称"
            autocomplete="off"
          />
          <label for="grade">年级</label
          ><select id="grade" v-model.number="grade">
            <option v-for="n in 9" :key="n" :value="n">{{ n }}年级</option>
          </select>
          <p v-if="error" role="alert" class="error">{{ error }}</p>
          <p v-if="message" role="status">{{ message }}</p>
          <VanButton
            class="settings-submit"
            native-type="submit"
            type="primary"
            :loading="busy"
            >添加孩子</VanButton
          >
        </form>
      </section>
    </div>
    <div
      id="settings-panel-ai"
      v-show="activeTab === 'ai'"
      role="tabpanel"
      aria-labelledby="settings-tab-ai"
      tabindex="0"
    >
      <AiSettings />
    </div>
    <div
      id="settings-panel-account"
      v-show="activeTab === 'account'"
      role="tabpanel"
      aria-labelledby="settings-tab-account"
      tabindex="0"
    >
      <DataSettings />
    </div>
    <p class="settings-privacy">试卷私密保存 · AI 建议须由家长确认</p>
  </div>
</template>
