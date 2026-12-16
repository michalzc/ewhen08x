export default {
  extends: ['stylelint-config-standard'],
  rules: {
    // The legacy stylesheet relies on source order for overrides; reordering rules would change the cascade.
    'no-descending-specificity': null,
  },
  ignoreFiles: ['node_modules/**', 'build/**', 'dist/**'],
};
