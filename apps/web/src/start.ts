import { createMiddleware, createStart } from '@tanstack/react-start'

import { cabecerasCsp, nuevoNonce } from '#/server/seguridad'

const cabecerasCspMiddleware = createMiddleware({ type: 'request' }).server(async ({ next }) => {
  const nonce = nuevoNonce()
  const resultado = await next({ context: { nonce } })
  if (resultado.response.headers.get('content-type')?.startsWith('text/html')) {
    for (const [nombre, valor] of Object.entries(cabecerasCsp(nonce))) resultado.response.headers.set(nombre, valor)
  }
  return resultado
})

export const startInstance = createStart(() => ({ requestMiddleware: [cabecerasCspMiddleware] }))
