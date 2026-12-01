import { defineConfig } from 'vitest/config'

/* Separate from vite.config.ts so the tests don't boot Nitro and TanStack Start: they only need the #/ alias. */
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    include: ['src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.ts', 'src/routeTree.gen.ts'],
      reporter: ['text-summary', 'json-summary'],
      thresholds: { statements: 31, branches: 30, functions: 31, lines: 30 },
    },
  },
})
