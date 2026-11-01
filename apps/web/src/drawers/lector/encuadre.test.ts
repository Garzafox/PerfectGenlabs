import { describe, expect, it } from 'vitest'
import { cajaPoster, CY, FOV, M, s0Of, TANH, yPantalla } from './encuadre'

/* The placement LabelReader used to derive by hand, before the framing lived in one place. */
function posterAntes(W: number, H: number) {
  const T = Math.tan((11 * Math.PI) / 180)
  const e = (7 * Math.PI) / 180
  const s0 = Math.max((10.5 * 1.27) / 2 / T, (9 * 1.36) / 2 / ((T * W) / H))
  const dist = 4.5 + s0
  const cy = 5.25 + Math.sin(e) * dist
  const cz = Math.cos(e) * dist
  const yOf = (y: number, z: number) => {
    const dy = y - cy
    const dz = z - cz
    const f = -Math.sin(e) * dy - Math.cos(e) * dz
    const u = Math.cos(e) * dy - Math.sin(e) * dz
    return H / 2 - (u / f / T) * (H / 2)
  }
  const top = yOf(10.5, -4.28)
  const bot = yOf(0, 4.5) - 0.007 * H
  const k = ((bot - top) / 618) * 1.03
  return { height: 900 * k, left: W / 2 - 360 * k, top: bot - 784 * k }
}

const ESCENARIOS: Array<[number, number]> = [
  [560, 560],
  [375, 420],
  [720, 480],
  [300, 600],
  [1200, 700],
]

describe('encuadre', () => {
  it('keeps the camera the reader had: 22° lens, aimed at the middle of the tub', () => {
    expect(FOV).toBe(22)
    expect(TANH).toBeCloseTo(Math.tan((11 * Math.PI) / 180), 15)
    expect(CY).toBe(5.25)
    expect(M.R).toBe(4.5)
    expect(M.lidTop).toBe(10.5)
  })

  it('fits the tub by height on wide stages and by width on narrow ones', () => {
    const alto = (10.5 * 1.27) / 2 / TANH
    expect(s0Of(800, 400)).toBeCloseTo(alto, 12)
    expect(s0Of(300, 600)).toBeGreaterThan(alto)
    expect(s0Of(300, 600)).toBeCloseTo((9 * 1.36) / 2 / (TANH * 0.5), 12)
  })

  it('projects the look-at point to the middle of the stage', () => {
    for (const [W, H] of ESCENARIOS) expect(yPantalla(W, H, CY, 0)).toBeCloseTo(H / 2, 9)
  })

  it.each(ESCENARIOS)('places the still exactly where it was placed before (%i × %i)', (W, H) => {
    const a = cajaPoster(W, H)
    const b = posterAntes(W, H)
    expect(a.height).toBeCloseTo(b.height, 6)
    expect(a.left).toBeCloseTo(b.left, 6)
    expect(a.top).toBeCloseTo(b.top, 6)
  })

  it('centres the still horizontally', () => {
    for (const [W, H] of ESCENARIOS) {
      const c = cajaPoster(W, H)
      const k = c.height / 900
      expect(c.left + 360 * k).toBeCloseTo(W / 2, 9)
    }
  })
})
