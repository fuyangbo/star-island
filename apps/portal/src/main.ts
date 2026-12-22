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
import './styles/v12-portal-extras.css';
import './styles/v13-portal-extras.css';

createApp(App).mount('#app');

const isProd = Boolean(
  (import.meta as ImportMeta & { env?: { PROD?: boolean } }).env?.PROD
);

if (isProd && typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const notifyUpdateReady = (worker: ServiceWorker | null | undefined) => {
      if (!worker || !navigator.serviceWorker.controller) return;
      window.dispatchEvent(
        new CustomEvent('star-sw-update-ready', {
          detail: { worker }
        })
      );
    };

    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((reg) => {
        if (reg.waiting && navigator.serviceWorker.controller) {
          notifyUpdateReady(reg.waiting);
        }
        reg.addEventListener('updatefound', () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              notifyUpdateReady(reg.waiting ?? installing);
            }
          });
        });
      })
      .catch(() => {
        // 忽略受限浏览器环境下的 SW 注册失败，不影响正常使用
      });
  });
}
