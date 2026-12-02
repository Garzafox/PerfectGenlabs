import { describe, expect, it } from 'vitest'
import { ORIGEN } from './sitio'
import { cabeza } from './seo'

describe('cabeza', () => {
  const head = cabeza({ ruta: '/aviso', titulo: 'Titulo', descripcion: 'Texto' })
  const contenido = (clave: string, valor: string) =>
    head.meta.flatMap((m) => (Object.entries(m).some(([k, v]) => k === clave && v === valor) && 'content' in m ? [m.content] : []))[0]

  it('sets the title and the description', () => {
    expect(head.meta).toContainEqual({ title: 'Titulo' })
    expect(contenido('name', 'description')).toBe('Texto')
  })

  it('points the canonical and Open Graph URL at the production origin', () => {
    expect(contenido('property', 'og:url')).toBe(`${ORIGEN}/aviso`)
    expect(contenido('property', 'og:image')).toContain(ORIGEN)
    expect(head.links).toContainEqual({ rel: 'canonical', href: `${ORIGEN}/aviso` })
  })
})
