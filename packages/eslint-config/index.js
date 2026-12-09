import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import security from 'eslint-plugin-security';
import importPlugin from 'eslint-plugin-import';
import n from 'eslint-plugin-n';
import globals from 'globals';

export function createConfig({ tsconfigRootDir, allowProcessEnvIn = [] }) {
  return tseslint.config(
    { ignores: ['dist/**', 'coverage/**', 'node_modules/**', 'src/generated/**'] },
    js.configs.recommended,
    ...tseslint.configs.strictTypeChecked,
    security.configs.recommended,
    {
      languageOptions: {
        globals: { ...globals.node },
        parserOptions: { projectService: true, tsconfigRootDir },
      },
      plugins: { import: importPlugin, n },
      rules: {
        '@typescript-eslint/no-explicit-any': 'error',
        'no-console': 'error',
        'import/no-cycle': 'error',
        '@typescript-eslint/no-extraneous-class': ['error', { allowWithDecorator: true }],
        'n/no-process-env': 'error',
      },
    },
    {
      files: ['**/*.{js,mjs,cjs}'],
      extends: [tseslint.configs.disableTypeChecked],
    },
    ...(allowProcessEnvIn.length > 0
      ? [{ files: allowProcessEnvIn, rules: { 'n/no-process-env': 'off' } }]
      : []),
    {
      files: ['**/*.config.{ts,js,mjs}', '**/*.spec.ts', '**/*.test.{ts,tsx}'],
      rules: {
        'n/no-process-env': 'off',
        'no-console': 'off',
        'security/detect-object-injection': 'off',
      },
    },
  );
}
