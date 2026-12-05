<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { Button as VanButton } from 'vant';
import { useAuth } from '../stores/auth';
const auth = useAuth();
const router = useRouter();
const email = ref('');
const password = ref('');
const error = ref('');
const busy = ref(false);
async function submit() {
  if (busy.value) return;
  busy.value = true;
  error.value = '';
  try {
    await auth.login(email.value.trim().toLowerCase(), password.value);
    password.value = '';
    await router.replace('/');
  } catch (e) {
    error.value = e instanceof Error ? e.message : '登录失败';
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <div class="login-layout">
    <section class="login-intro">
      <span class="wordmark">数学成长岛</span>
      <h1>让错题，成为<br />下一次的进步。</h1>
      <p>收集一张试卷，理清一个疑问。<br />陪孩子慢慢找到自己的解题方式。</p>
      <div class="principle">
        AI 提供建议<br /><strong>家长确认，才正式入库。</strong>
      </div>
    </section>
    <section class="login-form">
      <h2>家长登录</h2>
      <p>从这里，开始今天的陪伴。</p>
      <form @submit.prevent="submit">
        <label for="email">邮箱</label
        ><input
          id="email"
          v-model="email"
          autocomplete="username"
          inputmode="email"
          type="email"
          maxlength="254"
          required
        /><label for="password">密码</label
        ><input
          id="password"
          v-model="password"
          type="password"
          autocomplete="current-password"
          minlength="8"
          maxlength="128"
          required
        />
        <p v-if="error" class="error" role="alert">
          {{ error }}
        </p>
        <VanButton native-type="submit" type="primary" block :loading="busy">
          登录
        </VanButton>
      </form>
      <p class="muted small">
        仅限家长账号登录，暂不提供公开注册。
      </p>
      <p style="margin-top: 12px">
        <a class="secondary-link" href="/?tab=math">← 返回星星学习机桌面</a>
      </p>
    </section>
  </div>
</template>
