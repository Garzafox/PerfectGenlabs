import { describe, expect, it } from 'vitest'
import { PRODUCTO } from '#/data/productos'
import { esHostProduccion, esProduccion, migasProducto, ORIGEN, PAGINAS_PUBLICAS, rutaProducto } from './sitio'

describe('production hosts', () => {
  it('counts the origin and its aliases, and nothing else', () => {
    for (const h of ['perfect-genlabs.com', 'www.perfect-genlabs.com', 'perfectgenlabs.com.mx', 'www.perfectgenlabs.com.mx']) {
      expect(esHostProduccion(h)).toBe(true)
    }
    for (const h of ['staging.perfect-genlabs.com', 'localhost', 'perfect-genlabs.com.evil.example']) {
      expect(esHostProduccion(h)).toBe(false)
    }
  })

  it('reads the host of a request the same way, port or not', () => {
    expect(esProduccion(new Request(`${ORIGEN}/creatina`))).toBe(true)
    expect(esProduccion(new Request('https://www.perfectgenlabs.com.mx/'))).toBe(true)
    expect(esProduccion(new Request('https://staging.perfect-genlabs.com/'))).toBe(false)
    expect(esProduccion(new Request('http://localhost:3000/'))).toBe(false)
  })
})

describe('página de producto', () => {
  it('lives at /<id>, which the sitemap lists', () => {
    expect(rutaProducto('colageno-berry')).toBe('/colageno-berry')
    expect(PAGINAS_PUBLICAS).toContain(rutaProducto('creatina'))
  })

  it('has the shop and then the producto as its breadcrumb', () => {
    expect(migasProducto(PRODUCTO.creatina)).toEqual([
      { nombre: 'Tienda', ruta: '/' },
      { nombre: PRODUCTO.creatina.completo, ruta: '/creatina' },
    ])
  })
})
