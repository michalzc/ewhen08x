import js from '@eslint/js';
import stylistic from '@stylistic/eslint-plugin';
import html from '@html-eslint/eslint-plugin';
import htmlParser from '@html-eslint/parser';
import globals from 'globals';
import handlebars from './tools/eslint-handlebars.mjs';

export default [
  { ignores: ['node_modules/**', 'build/**', 'dist/**', 'foundryvtt-api/**', 'foundryvtt-data/**', '.dev/**', 'helium-dev-dir/**'] },
  {
    files: ['**/*.{js,mjs}'],
    plugins: { '@stylistic': stylistic },
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module' },
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: {
      ...js.configs.recommended.rules,
      'eqeqeq': ['error', 'always', { null: 'ignore' }],
      'no-var': 'error',
      'prefer-const': 'error',
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' }],
      'no-duplicate-imports': 'error',
      // Browsers and Node resolve relative ES module paths literally.
      'no-restricted-syntax': ['error', ...['ImportDeclaration', 'ExportNamedDeclaration', 'ExportAllDeclaration', 'ImportExpression'].map(node => ({
        selector: `${node}[source.value=/^[.](?!.*[.](js|mjs|css|json)$)/]`,
        message: 'Relative imports must include the file extension.',
      }))],
      '@stylistic/indent': ['error', 2, { SwitchCase: 1 }],
      '@stylistic/quotes': ['error', 'single', { avoidEscape: true }],
      '@stylistic/semi': ['error', 'always'],
      '@stylistic/eol-last': ['error', 'always'],
      '@stylistic/no-trailing-spaces': 'error',
    },
  },
  {
    files: ['*.{js,mjs}', 'tools/**/*.{js,mjs}'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['src/**/*.{js,mjs}'],
    languageOptions: {
      globals: {
        ...globals.browser,
        // Foundry globals used by the system; extend this list as APIs are adopted.
        Hooks: 'readonly',
        foundry: 'readonly',
        game: 'readonly',
        ui: 'readonly',
        CONFIG: 'readonly',
        CONST: 'readonly',
        // Legacy (pre-v13) globals, until #24 moves them under `foundry.*`.
        Actor: 'readonly',
        Item: 'readonly',
        Actors: 'readonly',
        Items: 'readonly',
        ActorSheet: 'readonly',
        ItemSheet: 'readonly',
        Combat: 'readonly',
        Dialog: 'readonly',
        Roll: 'readonly',
        ChatMessage: 'readonly',
        Handlebars: 'readonly',
        $: 'readonly',
        renderTemplate: 'readonly',
        loadTemplates: 'readonly',
      },
    },
  },
  {
    // Scripts the agent evaluates in the Foundry page (the run-foundry skill).
    files: ['.claude/skills/**/*.js'],
    languageOptions: {
      globals: {
        ...globals.browser,
        Hooks: 'readonly',
        foundry: 'readonly',
        game: 'readonly',
        ui: 'readonly',
        CONFIG: 'readonly',
        Actor: 'readonly',
        Scene: 'readonly',
        Combat: 'readonly',
        ChatMessage: 'readonly',
      },
    },
  },
  {
    files: ['src/**/*.{hbs,handlebars,html}', 'public/**/*.{hbs,handlebars,html}'],
    plugins: { '@html-eslint': html, handlebars },
    languageOptions: {
      parser: htmlParser,
      parserOptions: { templateEngineSyntax: htmlParser.TEMPLATE_ENGINE_SYNTAX.HANDLEBAR_EXTENDED },
    },
    rules: {
      'handlebars/valid-syntax': 'error',
      '@html-eslint/no-duplicate-attrs': 'error',
      '@html-eslint/no-duplicate-id': 'error',
      '@html-eslint/require-closing-tags': 'error',
      '@html-eslint/require-img-alt': 'error',
      '@html-eslint/no-obsolete-tags': 'error',
      '@html-eslint/quotes': ['error', 'double'],
    },
  },
];
