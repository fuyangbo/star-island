<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuth } from './stores/auth';
const route = useRoute();
const router = useRouter();
const auth = useAuth();
const loginPage = computed(() => route.path === '/login');
const SHARED_EYECARE_KEY = 'star-os:eyecare';
const eyeCare = ref(false);
function toggleEyeCare() {
  eyeCare.value = !eyeCare.value;
  document.body.classList.toggle('eye-care', eyeCare.value);
  try {
    localStorage.setItem(SHARED_EYECARE_KEY, eyeCare.value ? '1' : '0');
    localStorage.setItem('math-eyecare', eyeCare.value ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}
try {
  const savedEye =
    localStorage.getItem(SHARED_EYECARE_KEY) ??
    localStorage.getItem('math-eyecare');
  if (savedEye === '1') {
    eyeCare.value = true;
    document.body.classList.add('eye-care');
  }
} catch {
  // ignore storage errors
}
const links = [
  { path: '/', label: '首页' },
  { path: '/mistakes', label: '错题库' },
  { path: '/reviews/today', label: '复习' },
  { path: '/print', label: '打印' },
  { path: '/settings', label: '设置' },
];
async function logout() {
  try {
    await auth.logout();
    await router.push('/login');
  } catch {
    alert('退出失败，请稍后重试');
  }
}
</script>
<template>
  <div :class="['app', { 'login-page': loginPage }]">
    <aside v-if="!loginPage" class="sidebar">
      <RouterLink to="/" class="brand">
        数学成长岛<span>陪孩子，把每一步弄懂。</span>
      </RouterLink>
      <nav aria-label="主要导航">
        <RouterLink v-for="link in links" :key="link.path" :to="link.path">
          {{ link.label }}
        </RouterLink>
      </nav>
      <a class="os-portal-back" href="/?tab=math">← 返回学习机桌面</a>
      <div class="side-note">每一次确认，<br />都是理解的开始。</div>
    </aside>
    <div class="workspace">
      <header v-if="!loginPage" class="topbar">
        <RouterLink to="/" class="mobile-brand"> 数学成长岛 </RouterLink>
        <span class="pad-title">家长错题工作台</span>
        <div class="topbar-right">
          <a class="os-top-pill" href="/?tab=math">🏠 学习机桌面</a>
          <button
            type="button"
            class="os-top-pill"
            :class="{ active: eyeCare }"
            :aria-pressed="eyeCare"
            @click="toggleEyeCare"
          >
            🌿 {{ eyeCare ? '护眼开' : '护眼' }}
          </button>
          <button class="text-button" @click="logout">退出登录</button>
        </div>
      </header>
      <main id="main">
        <RouterView />
      </main>
      <footer v-if="!loginPage" class="footnote">
        家庭学习版 · V1 · AI 建议须由家长确认
      </footer>
    </div>
    <nav v-if="!loginPage" class="bottom-nav" aria-label="移动端导航">
      <RouterLink v-for="link in links" :key="link.path" :to="link.path">
        {{ link.label }}
      </RouterLink>
    </nav>
  </div>
</template>
