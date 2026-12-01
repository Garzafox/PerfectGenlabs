import { defineConfig } from 'vitest/config'

/* Separate from vite.config.ts, so that the tests do not start Nitro and TanStack Start.
   Convex tests run in the edge runtime, as convex-test requires. */
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}', 'convex/**/*.ts', 'scripts/**/*.ts'],
      exclude: ['**/*.test.ts', 'convex/_generated/**', 'src/paraglide/**', 'src/routeTree.gen.ts'],
      reporter: ['text-summary', 'json-summary'],
      thresholds: { statements: 21, branches: 16, functions: 19, lines: 21 },
    },
    projects: [
      {
        extends: true,
        test: { name: 'app', include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'], environment: 'node' },
      },
      {
        extends: true,
        test: {
          name: 'convex',
          include: ['convex/**/*.test.ts'],
          environment: 'edge-runtime',
          server: { deps: { inline: ['convex-test'] } },
        },
      },
    ],
  },
})
