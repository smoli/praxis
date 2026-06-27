import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['spike/**/*.test.ts'],
    // Coverage is reported for visibility only — never a gate (see CLAUDE.md).
    coverage: {
      provider: 'v8',
      reporter: ['text'],
      reportsDirectory: './coverage',
      include: ['spike/**/*.ts'],
      exclude: ['spike/**/*.test.ts'],
    },
  },
})
