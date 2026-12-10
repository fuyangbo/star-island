<script setup lang="ts">
import { ref } from 'vue';
import {
  apiUrl,
  redirectToPortalLogin,
  request,
  setCsrfToken,
} from '../api/client';
import { useAuth } from '../stores/auth';
import { promptPassword } from '../utils/confirm';
import { showToast } from '../utils/toast';

const auth = useAuth();
const current = ref('');
const next = ref('');
const error = ref('');
const message = ref('');
const busy = ref(false);

async function password() {
  busy.value = true;
  error.value = '';
  message.value = '';
  try {
    const res = await request<{ ok: boolean; csrfToken?: string }>(
      '/auth/password',
      {
        method: 'POST',
        body: JSON.stringify({
          currentPassword: current.value,
          newPassword: next.value,
        }),
      },
    );
    if (res.csrfToken) {
      setCsrfToken(res.csrfToken);
    }
    current.value = '';
    next.value = '';
    await auth.load();
    message.value = '密码已修改，其他设备登录已自动退出';
    showToast(message.value, 'success');
  } catch (e) {
    error.value = (e as Error).message;
    showToast(error.value, 'error');
  } finally {
    busy.value = false;
  }
}

async function deleteChild(id: string) {
  if (!auth.isFamilyOwner) return;
  const pwd = await promptPassword({
    title: '永久删除孩子全部数据',
    description:
      '将永久删除这个孩子的全部试卷、错题、复习及关联打印文件，且无法恢复。',
    tone: 'danger',
    confirmText: '确认永久删除',
    cancelText: '取消',
    inputLabel: '当前登录密码（安全核验）',
    inputPlaceholder: '请输入当前登录密码',
  });
  if (!pwd) return;
  busy.value = true;
  error.value = '';
  message.value = '';
  try {
    await request('/children/' + id, {
      method: 'DELETE',
      body: JSON.stringify({ password: pwd, confirm: 'DELETE' }),
    });
    await auth.loadChildren();
    message.value = '孩子数据已删除';
    showToast(message.value, 'success');
  } catch (e) {
    error.value = (e as Error).message;
    showToast(error.value, 'error');
  } finally {
    busy.value = false;
  }
}

async function exportData() {
  busy.value = true;
  error.value = '';
  try {
    const response = await fetch(apiUrl('/math/data/export'), {
      credentials: 'same-origin',
    });
    if (response.status === 401) {
      redirectToPortalLogin();
      return;
    }
    if (!response.ok) throw new Error('导出失败，请重新登录后重试');
    const raw = await response.text();
    const blob = new Blob([raw], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'math-growth-data.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    message.value = '家庭学习数据已导出';
    showToast(message.value, 'success');
  } catch (e) {
    error.value = (e as Error).message;
    showToast(error.value, 'error');
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <section class="editor-panel settings-card">
    <h2>账号与数据</h2>
    <p v-if="error" role="alert" class="error">{{ error }}</p>
    <p v-if="message" role="status" class="success-banner">{{ message }}</p>
    <form @submit.prevent="password">
      <label for="current-password">当前密码</label>
      <input
        id="current-password"
        v-model="current"
        type="password"
        autocomplete="current-password"
        required
      />
      <label for="new-password">新密码</label>
      <input
        id="new-password"
        v-model="next"
        type="password"
        autocomplete="new-password"
        minlength="8"
        maxlength="128"
        required
      />
      <button type="submit" :disabled="busy" class="primary-link settings-submit">
        更改密码（其他设备将退出登录）
      </button>
    </form>
    <button
      type="button"
      class="settings-export"
      :disabled="busy"
      @click="exportData"
    >
      导出家庭学习数据<span aria-hidden="true">↓</span>
    </button>
    <p class="small">
      包含试卷、审核和复习记录。原图通过导出中的私有链接单独下载；备份不包含密钥或密码。
    </p>
    <details
      v-if="auth.isFamilyOwner && auth.children.length"
      class="settings-details settings-danger"
    >
      <summary>
        删除孩子数据<span>仅家庭创建者可操作，永久删除不可恢复</span>
      </summary>
      <ul class="children-list settings-delete-list">
        <li v-for="c in auth.children" :key="c.id">
          <span>{{ c.nickname }}</span>
          <button
            type="button"
            class="danger"
            :disabled="busy"
            @click="deleteChild(c.id)"
          >
            删除孩子全部数据
          </button>
        </li>
      </ul>
    </details>
    <p v-else-if="auth.children.length" class="small">
      仅家庭创建者可删除孩子档案；如需管理家庭成员或邀请，请前往羊驼学习机「家庭与账号中心」。
    </p>
  </section>
</template>
