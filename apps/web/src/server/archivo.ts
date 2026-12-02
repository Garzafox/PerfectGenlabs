/* Hashed /assets/ files from earlier builds. Each deploy ships only its own hashes, but Clarity replays a session with the
   stylesheet URLs it was recorded with and fetches them later, so a session from before a redeploy played back unstyled.
   The container copies each build's /assets/ into ASSETS_ARCHIVE (a persistent volume, see the Dockerfile) on start, and
   this serves from there whatever the current build's static table no longer has. Hashed names never change content, so
   they keep the year-long immutable cache. No ASSETS_ARCHIVE (dev, preview) and this does nothing. */
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { defineMiddleware } from 'nitro/h3'

import { loadServerEnv } from './env'

const env = loadServerEnv()

const TIPOS: Record<string, string> = {
  css: 'text/css; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  mjs: 'text/javascript; charset=utf-8',
  json: 'application/json',
  svg: 'image/svg+xml',
  png: 'image/png',
  webp: 'image/webp',
  woff2: 'font/woff2',
  wasm: 'application/wasm',
}

/* one file name straight under /assets/: no subfolders, no dot segments, no encoded slashes */
const ARCHIVABLE = /^\/assets\/([\w-][\w.-]*)$/

export async function buscarArchivado(dir: string, pathname: string) {
  const nombre = ARCHIVABLE.exec(pathname)?.[1]
  if (!nombre || nombre.includes('..')) return null
  try {
    const cuerpo = await readFile(join(dir, nombre))
    return { cuerpo, tipo: TIPOS[nombre.split('.').pop() ?? ''] ?? 'application/octet-stream' }
  } catch {
    return null
  }
}

export default defineMiddleware(async (event, next) => {
  const dir = env.assetsArchive
  if (!dir) return next()
  const archivado = await buscarArchivado(dir, new URL(event.req.url).pathname)
  if (!archivado) return next()
  return new Response(new Uint8Array(archivado.cuerpo), {
    headers: { 'content-type': archivado.tipo, 'cache-control': 'public, max-age=31536000, immutable' },
  })
})
