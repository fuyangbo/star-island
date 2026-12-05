<script setup lang="ts">
import { onMounted } from 'vue';

onMounted(() => {
  if (typeof window !== 'undefined') {
    window.location.replace('/');
  }
});
</script>

<template>
  <section class="placeholder" style="max-width: 480px; margin: 48px auto; text-align: center;">
    <h1>正在前往星屿学习机统一登录…</h1>
    <p>数学错题本已接入家庭单点登录，无需单独重复输入密码。</p>
    <p style="margin-top: 20px;">
      <a class="primary-link" href="/">前往星屿学习机登录</a>
    </p>
  </section>
</template>
