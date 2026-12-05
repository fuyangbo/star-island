<script setup lang="ts">
import { useRoute } from 'vue-router';
const route = useRoute();
</script>
<template>
  <section class="page-heading">
    <div>
      <h1>{{ route.meta.title }}</h1>
      <p>{{ route.meta.description }}</p>
    </div>
  </section>
  <section class="placeholder">
    <h2>这里已经准备好，等待下一阶段。</h2>
    <p>当前为页面骨架，没有上传、识别或打印任务正在运行。</p>
    <RouterLink to="/" class="secondary-link"> 返回首页 </RouterLink>
  </section>
</template>
