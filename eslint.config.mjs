import ts from 'typescript-eslint';
import vue from 'eslint-plugin-vue';
export default ts.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      'unified-dist/**',
      'test-results/**',
      'docs/reference/**',
      'release/**',
      '.local/**',
      '.superpowers/**',
    ],
  },
  ...ts.configs.recommended,
  ...vue.configs['flat/essential'],
  {
    files: ['**/*.vue'],
    languageOptions: { parserOptions: { parser: ts.parser } },
    rules: { 'vue/multi-word-component-names': 'off' },
  },
  { rules: { '@typescript-eslint/no-explicit-any': 'error' } },
);
