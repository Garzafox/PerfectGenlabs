import { defineConfig } from 'vite'

import { paraglideVitePlugin } from '@inlang/paraglide-js'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import { nitro } from 'nitro/vite'

import { resolveReleaseSha } from './src/lib/release-sha'

/* Security headers on every response. The portal is internal, so no page can be framed by another site. */
const security = {
  headers: {
    'strict-transport-security': 'max-age=31536000',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'strict-origin-when-cross-origin',
    'content-security-policy': "frame-ancestors 'none'",
    'x-frame-options': 'DENY',
    'permissions-policy': 'camera=(), microphone=(), geolocation=()',
  },
}

/* Fonts and patterns keep their names across deploys, so they get one month and not the immutable cache of /assets/. */
const oneMonth = { headers: { 'cache-control': 'public, max-age=2592000, stale-while-revalidate=86400' } }

const config = defineConfig({
  define: { __RELEASE_SHA__: JSON.stringify(resolveReleaseSha(process.env['GIT_SHA'], import.meta.dirname)) },
  resolve: { tsconfigPaths: true },
  server: { watch: { ignored: ['**/convex/**'] } },
  /* The Better Auth component must be bundled for SSR, or Node cannot resolve its imports (Convex + Better Auth guide). */
  ssr: { noExternal: ['@convex-dev/better-auth'] },
  plugins: [
    /* The locale comes from the cookie, then from the base locale. There is no URL prefix (issue #69). */
    paraglideVitePlugin({
      project: './project.inlang',
      outdir: './src/paraglide',
      emitTsDeclarations: true,
      strategy: ['cookie', 'globalVariable', 'baseLocale'],
    }),
    nitro({
      compressPublicAssets: { gzip: true, brotli: true },
      routeRules: { '/**': security, '/fonts/**': oneMonth, '/patterns/**': oneMonth },
    }),
    tanstackStart(),
    viteReact(),
  ],
})

export default config
