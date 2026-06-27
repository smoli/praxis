import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'spike/**/*.test.ts'],
    // Coverage is reported for visibility only — never a gate (see CLAUDE.md).
    coverage: {
      provider: 'v8',
      reporter: ['text'],
      reportsDirectory: './coverage',
      include: ['src/**/*.ts', 'spike/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'spike/**/*.test.ts', 'src/types/**'],
    },
  },
})
