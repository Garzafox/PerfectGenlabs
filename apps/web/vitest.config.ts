import { defineConfig } from 'vitest/config'

/* Separate from vite.config.ts so the tests don't boot Nitro and TanStack Start: they only need the #/ alias. */
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: { include: ['src/**/*.test.ts'] },
})
