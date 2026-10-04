import { defineConfig } from 'vite'

import { tanstackStart } from '@tanstack/react-start/plugin/vite'

import viteReact from '@vitejs/plugin-react'
import { nitro } from 'nitro/vite'

/* public/ files keep their names across deploys (no content hash), so a month plus a day of background revalidation
   rather than the year-long immutable cache the hashed /assets/ get */
const unMes = { headers: { 'cache-control': 'public, max-age=2592000, stale-while-revalidate=86400' } }

const config = defineConfig({
  resolve: { tsconfigPaths: true },
  // prototype/ is the throwaway design prototype (static HTML); keep it out of the dev server's watcher
  server: { watch: { ignored: ['**/prototype/**'] } },
  plugins: [
    nitro({
      rollupConfig: { external: [/^@sentry\//] },
      compressPublicAssets: { gzip: true, brotli: true },
      handlers: [{ route: '/**', middleware: true, handler: './src/server/comprimir.ts' }],
      routeRules: { '/fonts/**': unMes, '/brand/**': unMes, '/botes/**': unMes, '/favicon/**': unMes },
    }),

    tanstackStart(),
    viteReact(),
  ],
})

export default config
