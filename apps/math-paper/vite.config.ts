import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  base: process.env.VITE_BASE_PATH ?? '/',
  plugins: [vue()],
  server: {
    port: 5186,
    strictPort: true,
    proxy: {
      '/api': { target: 'http://127.0.0.1:3016', changeOrigin: false },
      '/math-api': {
        target: 'http://127.0.0.1:3016',
        changeOrigin: false,
        rewrite: (path) => path.replace(/^\/math-api/, '/api'),
      },
    },
  },
});
