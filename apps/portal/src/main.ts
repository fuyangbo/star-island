import { createApp } from 'vue';
import App from './App.vue';
// 三端共享视觉底座必须最先引入（JS 顺序打包，零 CSS @import，避免阻塞式级联）
import '../../../packages/shared/styles/star-tokens.css';
// 按严格原始级联顺序由 Vite 打包
import './styles/tokens-and-base.css';
import './styles/portal-home.css';
import './styles/workshops.css';
import './styles/curriculum.css';
import './styles/chinese.css';
import './styles/auth-and-report.css';

createApp(App).mount('#app');

const isProd = Boolean(
  (import.meta as ImportMeta & { env?: { PROD?: boolean } }).env?.PROD
);

if (isProd && typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
      // 忽略受限浏览器环境下的 SW 注册失败，不影响正常使用
    });
  });
}
