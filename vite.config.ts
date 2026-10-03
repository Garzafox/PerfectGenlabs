import { defineConfig } from 'vite'

import { tanstackStart } from '@tanstack/react-start/plugin/vite'

import viteReact from '@vitejs/plugin-react'
import { nitro } from 'nitro/vite'

const config = defineConfig({
  resolve: { tsconfigPaths: true },
  // prototype/ is the throwaway prototype branch checked out as a worktree; keep it out of the dev server
  server: { watch: { ignored: ['**/prototype/**'] } },
  plugins: [
    // renderer: false — TanStack Start renders every page. Without it Nitro adopts any index.html in the project root as
    // its catch-all renderer template (the prototype shell, since the prototype branch was merged into main).
    nitro({ renderer: false, rollupConfig: { external: [/^@sentry\//] } }),

    tanstackStart(),
    viteReact(),
  ],
})

export default config
