import { describe, expect, it } from 'vitest'
import { NAV, SECCION } from './secciones'

describe('secciones', () => {
  it('lists every section id once in the nav', () => {
    const ids = NAV.map((n) => n.id)
    expect(new Set(ids).size).toBe(ids.length)
    const conocidos: readonly string[] = Object.values(SECCION)
    expect(ids.every((id) => conocidos.includes(id))).toBe(true)
  })
})
