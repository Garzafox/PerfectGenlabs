import { describe, expect, it } from 'vitest'
import { rutaCanonica } from './rastreo'

describe('rutaCanonica', () => {
  it('keeps canonical paths', () => {
    expect(rutaCanonica('/')).toBeNull()
    expect(rutaCanonica('/creatina')).toBeNull()
    expect(rutaCanonica('/aviso-privacidad')).toBeNull()
  })

  it('removes a trailing slash', () => {
    expect(rutaCanonica('/creatina/')).toBe('/creatina')
    expect(rutaCanonica('/creatina//')).toBe('/creatina')
  })

  it('moves the store layout path to the page it wraps', () => {
    expect(rutaCanonica('/_tienda')).toBe('/')
    expect(rutaCanonica('/_tienda/')).toBe('/')
    expect(rutaCanonica('/_tienda/creatina')).toBe('/creatina')
    expect(rutaCanonica('/_tienda/colageno-berry/')).toBe('/colageno-berry')
  })

  it('leaves paths that only start with the same letters', () => {
    expect(rutaCanonica('/_tiendas')).toBeNull()
  })
})
