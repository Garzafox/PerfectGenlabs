import { defineConfig } from 'vite'

import { tanstackStart } from '@tanstack/react-start/plugin/vite'

import viteReact from '@vitejs/plugin-react'
import { nitro } from 'nitro/vite'

import { resolveReleaseSha } from './src/server/release-sha'
import { CABECERAS_SEGURIDAD } from './src/server/cabeceras'

/* public/ files keep their names across deploys (no content hash), so a month plus a day of background revalidation
   rather than the year-long immutable cache the hashed /assets/ get */
const unMes = { headers: { 'cache-control': 'public, max-age=2592000, stale-while-revalidate=86400' } }

const seguridad = { headers: CABECERAS_SEGURIDAD }

const config = defineConfig({
  define: { __RELEASE_SHA__: JSON.stringify(resolveReleaseSha(process.env['GIT_SHA'], import.meta.dirname)) },
  resolve: { tsconfigPaths: true },
  // prototype/ is the throwaway design prototype (static HTML); keep it out of the dev server's watcher
  server: { watch: { ignored: ['**/prototype/**'] } },
  plugins: [
    nitro({
      rollupConfig: { external: [/^@sentry\//] },
      compressPublicAssets: { gzip: true, brotli: true },
      handlers: [
        { route: '/**', middleware: true, handler: './src/server/rastreo.ts' },
        { route: '/**', middleware: true, handler: './src/server/comprimir.ts' },
        // '/**' and not '/assets/**': this Nitro beta's route-scoped middleware throws "fn is not a function"; archivo.ts filters itself
        { route: '/**', middleware: true, handler: './src/server/archivo.ts' },
      ],
      routeRules: { '/**': seguridad, '/fonts/**': unMes, '/brand/**': unMes, '/botes/**': unMes, '/favicon/**': unMes },
    }),

    tanstackStart(),
    viteReact(),
  ],
})

export default config
