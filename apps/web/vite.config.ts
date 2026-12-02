import { defineConfig } from 'vite'

import { tanstackStart } from '@tanstack/react-start/plugin/vite'

import viteReact from '@vitejs/plugin-react'
import { nitro } from 'nitro/vite'

import { resolveReleaseSha } from './src/server/release-sha'

/* public/ files keep their names across deploys (no content hash), so a month plus a day of background revalidation
   rather than the year-long immutable cache the hashed /assets/ get */
const unMes = { headers: { 'cache-control': 'public, max-age=2592000, stale-while-revalidate=86400' } }

/* Every response, static files included. No full CSP yet: gtag, Clarity and Umami load scripts from three origins and the
   head carries inline scripts, so a script policy needs nonces first. frame-ancestors alone stops other sites framing the
   page (clickjacking); Clarity replays recorded DOM, it doesn't frame the live site. */
const seguridad = {
  headers: {
    'strict-transport-security': 'max-age=31536000',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'strict-origin-when-cross-origin',
    'content-security-policy': "frame-ancestors 'self'",
    'x-frame-options': 'SAMEORIGIN',
    'permissions-policy': 'camera=(), microphone=(), geolocation=()',
  },
}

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
