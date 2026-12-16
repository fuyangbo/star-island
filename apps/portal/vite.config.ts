import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  plugins: [vue()],
  build: {
    target: 'es2022',
    outDir: 'dist',
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replace(/\\/g, '/');
          if (normalized.endsWith('/src/data/chineseReading.ts')) {
            return 'chinese-reading-data';
          }
          if (normalized.endsWith('/src/data/chineseDictationWords.ts')) {
            return 'chinese-dictation-data';
          }
          if (normalized.endsWith('/src/data/chinesePoetryQuiz.ts')) {
            return 'chinese-poetry-quiz-data';
          }
          if (normalized.endsWith('/src/data/curriculumGrade4Upper.ts')) {
            return 'curriculum-g4-upper';
          }
          if (normalized.endsWith('/src/data/curriculumGrade4Lower.ts')) {
            return 'curriculum-g4-lower';
          }
          if (normalized.endsWith('/src/data/curriculumGrade56.ts')) {
            return 'curriculum-g56';
          }
          return undefined;
        }
      }
    }
  }
});
