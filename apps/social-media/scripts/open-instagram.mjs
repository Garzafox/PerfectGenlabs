// Opens Instagram in a visible Chrome driven by patchright, and stays open until the window is closed.
// The profile in .chrome-profile/ keeps the session, so you sign in by hand once.
//   pnpm --filter @perfect-genlabs/social-media open:instagram
import { chromium } from 'patchright'
import { fileURLToPath } from 'node:url'

const perfil = fileURLToPath(new URL('../.chrome-profile', import.meta.url))

// The settings patchright recommends: the installed Chrome, headed, no fixed viewport.
const contexto = await chromium.launchPersistentContext(perfil, { channel: 'chrome', headless: false, viewport: null })
const pagina = contexto.pages()[0] ?? (await contexto.newPage())
await pagina.goto('https://www.instagram.com/')
console.log('Instagram open:', pagina.url())

await new Promise((listo) => contexto.on('close', listo))
