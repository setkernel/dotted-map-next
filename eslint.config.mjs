import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(
  {
    // The build output at the package root, and the coverage report.
    ignores: [
      'index.*',
      'without-countries.*',
      'interactive.*',
      'svg-dotted-map.*',
      'svg-dotted-map-countries.*',
      '_site/',
      'coverage/',
    ],
  },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    rules: {
      'prefer-const': ['error', { destructuring: 'all' }],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { varsIgnorePattern: '^_', ignoreRestSiblings: true },
      ],
    },
  },
  {
    // The tests hand the library parsed JSON and values of the wrong type.
    files: ['test/**/*.ts'],
    rules: { '@typescript-eslint/no-explicit-any': 'off' },
  },
  {
    files: ['scripts/**/*.mjs'],
    languageOptions: {
      globals: {
        console: 'readonly',
        process: 'readonly',
        Request: 'readonly',
        URL: 'readonly',
      },
    },
  },
  {
    // The examples of the site's guide pages: scripts/build-site.mjs runs
    // them, in Node.js or as an edge function, and reads their `svg`.
    files: ['site/pages/**/*.mjs'],
    languageOptions: { globals: { Response: 'readonly' } },
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { varsIgnorePattern: '^svg$' },
      ],
    },
  },
  {
    // The scripts of the guide pages: scripts/build-site.mjs runs them in
    // the page.
    files: ['site/pages/**/*.js'],
    languageOptions: { globals: { document: 'readonly' } },
  },
);
