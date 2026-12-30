import tseslint from 'typescript-eslint'
export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/build/**',
      '**/coverage/**',
      '**/*.min.js',
      '**/node_modules/**',
      '.specify/**',
      '.agents/**',
    ],
  },
  ...tseslint.configs.recommended,
)
