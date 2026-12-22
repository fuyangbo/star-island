import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import tailwind from '@tailwindcss/vite';

export default defineConfig({
  base: process.env.VITE_BASE_PATH ?? '/',
  plugins: [vue(), tailwind()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('phonicsGrammarData')) {
            return 'phonics-grammar-data';
          }
          if (id.includes('englishWordForms')) {
            return 'english-word-forms-data';
          }
          if (id.includes('englishReadingPassages')) {
            return 'english-reading-quiz-data';
          }
          if (id.includes('englishWritingTopics')) {
            return 'english-writing-data';
          }
          return undefined;
        },
      },
    },
  },
  server: {
    proxy: {
      '/api': process.env.API_PROXY_TARGET ?? 'http://127.0.0.1:3016',
    },
  },
});
