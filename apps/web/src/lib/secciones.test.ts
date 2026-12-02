import { describe, expect, it } from 'vitest'
import { NAV, SECCION } from './secciones'

describe('secciones', () => {
  it('lists every section id once in the nav', () => {
    const ids = NAV.map((n) => n.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids.every((id) => Object.values(SECCION).includes(id as never))).toBe(true)
  })
})
