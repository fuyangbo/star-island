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
          if (normalized.endsWith('/src/data/tapeDiagramLevels.ts')) {
            return 'tape-diagram-data';
          }
          if (normalized.endsWith('/src/engine/mathMockExamEngine.ts')) {
            return 'math-mock-exam-engine';
          }
          if (normalized.endsWith('/src/data/chineseReadingCoach.ts')) {
            return 'chinese-reading-coach-data';
          }
          if (normalized.endsWith('/src/data/chineseLanguageDrill.ts')) {
            return 'chinese-language-drill-data';
          }
          if (normalized.endsWith('/src/data/scienceCards.ts')) {
            return 'science-cards-data';
          }
          if (normalized.endsWith('/src/data/decimalVerticalLevels.ts')) {
            return 'decimal-vertical-data';
          }
          if (normalized.endsWith('/src/data/areaCutoutLevels.ts')) {
            return 'area-cutout-data';
          }
          if (normalized.endsWith('/src/data/chineseEssayTopics.ts')) {
            return 'chinese-essay-data';
          }
          if (normalized.endsWith('/src/data/alpacaRoomCatalog.ts')) {
            return 'alpaca-room-data';
          }
          if (normalized.endsWith('/src/engine/crossSubjectDiagnosis.ts')) {
            return 'cross-subject-diagnosis';
          }
          if (normalized.endsWith('/src/data/equationBalanceLevels.ts')) {
            return 'equation-balance-data';
          }
          if (normalized.endsWith('/src/data/smartCalcLevels.ts')) {
            return 'smart-calc-data';
          }
          if (normalized.endsWith('/src/data/chineseClassicalTexts.ts')) {
            return 'chinese-classical-data';
          }
          if (normalized.endsWith('/src/data/chineseWordClinic.ts')) {
            return 'chinese-word-clinic-data';
          }
          if (normalized.endsWith('/src/data/fractionDecimalLevels.ts')) {
            return 'fraction-decimal-data';
          }
          if (normalized.endsWith('/src/data/geometrySpaceLevels.ts')) {
            return 'geometry-space-data';
          }
          if (normalized.endsWith('/src/data/chineseSentenceCraft.ts')) {
            return 'chinese-sentence-craft-data';
          }
          if (normalized.endsWith('/src/data/chineseRecitePlan.ts')) {
            return 'chinese-recite-plan-data';
          }
          if (normalized.endsWith('/src/data/cultureCards.ts')) {
            return 'culture-cards-data';
          }
          if (normalized.endsWith('/src/data/numberDivisionLevels.ts')) {
            return 'math-number-division-data';
          }
          if (normalized.endsWith('/src/data/thinkingModelLevels.ts')) {
            return 'math-thinking-model-data';
          }
          if (normalized.endsWith('/src/data/chineseCharAnnotation.ts')) {
            return 'chinese-char-annotation-data';
          }
          if (normalized.endsWith('/src/data/spatialStrategyLevels.ts')) {
            return 'math-spatial-strategy-data';
          }
          if (normalized.endsWith('/src/data/chineseGardenCloze.ts')) {
            return 'chinese-garden-cloze-data';
          }
          if (normalized.endsWith('/src/data/angleCalcLevels.ts')) {
            return 'math-angle-calc-data';
          }
          if (normalized.endsWith('/src/data/mulChartLevels.ts')) {
            return 'math-mul-chart-data';
          }
          if (normalized.endsWith('/src/data/chineseClassicBooks.ts')) {
            return 'chinese-classic-books-data';
          }
          if (normalized.endsWith('/src/data/mathSpeedSprint.ts')) {
            return 'math-speed-sprint-data';
          }
          if (normalized.endsWith('/src/data/chineseReciteDictation.ts')) {
            return 'chinese-recite-dictation-data';
          }
          if (
            normalized.endsWith('/src/data/chineseMockExam.ts') ||
            normalized.endsWith('/src/data/chineseRadioPlaylist.ts')
          ) {
            return 'chinese-mock-exam-data';
          }
          return undefined;
        }
      }
    }
  }
});
