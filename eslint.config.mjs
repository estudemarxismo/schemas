import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      // Saída do build (`tsc -p tsconfig.json`).
      'dist/**',
      'node_modules/**',
      'coverage/**',
      // Artefato do Autodoc (`npm run docs:build`): HTML/JS gerados pelo TypeDoc
      // + baseline de warnings. Documentação, não código-fonte — nunca entra no lint.
      'docs/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      globals: {
        ...globals.node,
      },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  {
    // Código publicado (`src/`) roda sob o ruleset TYPE-AWARE: é ele que dá gate a
    // `@typescript-eslint/no-floating-promises` e aos `no-unsafe-*`, o buraco que
    // motivou este card (S1 do review `destacar-na-timeline`). `tsconfig.json` inclui
    // só `src/**`, então `tests/` e `scripts/` ficam no ruleset sintático acima.
    files: ['src/**/*.ts'],
    extends: [...tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      globals: {
        ...globals.node,
      },
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
);
