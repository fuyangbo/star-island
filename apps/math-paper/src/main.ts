import '../../../packages/shared/styles/star-tokens.css';
import { createApp } from 'vue';
import { createPinia } from 'pinia';
import './styles/main.css';
import './styles/tablet-os.css';
import App from './App.vue';
import { router } from './router';

createApp(App).use(createPinia()).use(router).mount('#app');
