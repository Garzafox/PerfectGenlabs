import { describe, expect, it, vi } from 'vitest'
import type { ProductoId } from '#/data/productos'
import type { Camara } from './camara'
import { crearCamara, LH, LR, PAN, suave, ZOOM_CERCA } from './camara'
import { camara, CY, D2R, ELEV, FOV, M, s0Of, TANH } from './encuadre'

/** A camera open on `id` over a W × H stage. */
function abierta(id: ProductoId = 'electrolitos', W = 560, H = 560, rm = false) {
  const alCambiar = vi.fn()
  const cam = crearCamara({ rm, dprMax: 2, alCambiar })
  cam.medir(W, H)
  cam.abrir(id)
  alCambiar.mockClear()
  return { cam, alCambiar }
}

/** Runs frames until nothing moves (or 10 s of them). */
function asentar(cam: Camara) {
  let r = cam.paso(1 / 60)
  for (let i = 0; i < 600 && r.moviendo; i++) r = cam.paso(1 / 60)
  return r.pose
}

/** The visible half-height (cm) at the tub's front surface for a zoom. */
const medioAlto = (W: number, H: number, z: number) => (s0Of(W, H) / z) * TANH

describe('camara', () => {
  it('opens on the front, at the framing the still was placed for', () => {
    const { cam } = abierta('creatina', 560, 560)
    const pose = asentar(cam)
    const c = camara(s0Of(560, 560) * TANH, FOV, ELEV, CY)
    expect(cam.view).toBe('frente')
    expect(cam.zoomed).toBe(false)
    expect(pose.fov).toBe(FOV)
    expect(pose.mira).toBe(CY)
    expect(pose.y).toBeCloseTo(c.y, 9)
    expect(pose.z).toBeCloseTo(c.z, 9)
    expect(pose.giro).toBeCloseTo(0, 12)
  })

  it('turns a snapped panel to the front, and follows the panel in front once settled', () => {
    const { cam, alCambiar } = abierta('electrolitos')
    cam.snap('tabla')
    expect(cam.view).toBe('tabla')
    expect(alCambiar).toHaveBeenCalledTimes(1)
    const [x0, , x1] = PAN.electrolitos.tabla
    const u = (x0 + x1) / 2 / 4096
    expect(asentar(cam).giro).toBeCloseTo(-(u - 0.5) * 2 * Math.PI, 3)
    expect(cam.zoomed).toBe(false)
    expect(cam.seguirVista()).toBe(false)
  })

  it('jumps instead of easing with reduced motion', () => {
    const { cam } = abierta('creatina', 560, 560, true)
    cam.snap('instr')
    const yaw = cam.yaw
    expect(cam.paso(1 / 60).moviendo).toBe(false)
    expect(cam.yaw).toBe(yaw)
    cam.acercar('toggle')
    expect(cam.zoom).toBeGreaterThan(ZOOM_CERCA)
  })

  it(`counts as zoomed only above ${ZOOM_CERCA}`, () => {
    const { cam, alCambiar } = abierta()
    cam.acercar('in')
    expect(cam.zoomed).toBe(true)
    expect(alCambiar).toHaveBeenCalledTimes(1)
    cam.acercar('out')
    expect(cam.zoomed).toBe(false)
    expect(alCambiar).toHaveBeenCalledTimes(2)
    cam.pellizcar(1.04)
    expect(cam.zoomed).toBe(false)
    cam.pellizcar(1.06)
    expect(cam.zoomed).toBe(true)
  })

  it.each([
    [560, 560],
    [375, 420],
    [1200, 700],
  ])('makes a back panel readable on the toggle (%i × %i)', (W, H) => {
    const { cam } = abierta('electrolitos', W, H)
    cam.snap('tabla')
    asentar(cam)
    cam.acercar('toggle')
    asentar(cam)
    expect(cam.zoomed).toBe(true)
    /* the panel fits on screen, or its ~1 mm print is at least 9.5 css px (or the texture ran out of detail first) */
    const [, y0, , y1] = PAN.electrolitos.tabla
    const cabe = ((y1 - y0) / 1144) * LH <= 2 * medioAlto(W, H, cam.zoom)
    const legible = cam.pxPorCm() >= (W >= 640 ? 120 : 95) - 1e-6
    expect(cabe || legible || cam.zoom === cam.zMax()).toBe(true)
    expect(cam.zoom).toBeGreaterThanOrEqual(1.3)
  })

  it('frames the panel it is turning to, not the one passing in front', () => {
    const { cam } = abierta('creatina')
    cam.snap('instr')
    cam.paso(1 / 60)
    cam.acercar('toggle')
    asentar(cam)
    expect(cam.zoom).toBeCloseTo(cam.readZoom('instr'), 9)
  })

  it('zooms back to 1 and recentres when a snap goes to the front', () => {
    const { cam } = abierta()
    cam.snap('tabla')
    cam.acercar('toggle')
    asentar(cam)
    cam.snap('frente')
    asentar(cam)
    expect(cam.zoom).toBe(1)
    expect(cam.pan).toBe(0)
    expect(cam.zoomed).toBe(false)
  })

  it('pans with the arrow keys only when zoomed, and never off the tub', () => {
    const { cam } = abierta()
    expect(cam.tecla('ArrowUp')).toBe(false)
    expect(cam.tecla('x')).toBe(false)
    cam.acercar('toggle')
    asentar(cam)
    for (let i = 0; i < 40; i++) expect(cam.tecla('ArrowUp')).toBe(true)
    asentar(cam)
    expect(cam.pan).toBeCloseTo(M.lidTop - medioAlto(560, 560, cam.zoom) * 0.6 - CY, 6)
    for (let i = 0; i < 80; i++) cam.tecla('ArrowDown')
    asentar(cam)
    expect(cam.pan).toBeCloseTo(M.labelY0 + medioAlto(560, 560, cam.zoom) * 0.55 - CY, 6)
  })

  it('turns 15° per arrow key and goes home with 0', () => {
    const { cam } = abierta()
    cam.tecla('ArrowRight')
    cam.tecla('ArrowRight')
    expect(asentar(cam).giro).toBeCloseTo(-30 * D2R, 3)
    cam.tecla('+')
    expect(cam.zoomed).toBe(true)
    cam.tecla('0')
    const pose = asentar(cam)
    expect(cam.zoom).toBe(1)
    expect(cam.view).toBe('frente')
    expect(pose.giro).toBeCloseTo(0, 3)
  })

  it('tilts on a vertical drag at zoom 1, within -5° and 20°, and pans instead when zoomed', () => {
    const { cam } = abierta()
    cam.agarrar()
    cam.arrastrar(0, 1000, 16)
    expect(cam.elev).toBeCloseTo(20 * D2R, 12)
    cam.arrastrar(0, -5000, 16)
    expect(cam.elev).toBeCloseTo(-5 * D2R, 12)
    cam.soltar(false)
    cam.acercar('in')
    asentar(cam)
    const elev = cam.elev
    cam.agarrar()
    cam.arrastrar(0, -20, 16)
    expect(cam.elev).toBe(elev)
    expect(cam.pan).toBeLessThan(0)
  })

  it('spins on after a flick, slowing down, but not with reduced motion', () => {
    for (const rm of [false, true]) {
      const { cam } = abierta('creatina', 560, 560, rm)
      cam.agarrar()
      cam.arrastrar(-40, 0, 16)
      const yaw = cam.yaw
      cam.soltar(true)
      cam.paso(1 / 60)
      if (rm) expect(cam.yaw).toBe(yaw)
      else expect(cam.yaw).toBeGreaterThan(yaw)
    }
  })

  it('stands still while held, even with a snap in flight', () => {
    const { cam } = abierta()
    cam.snap('tabla')
    cam.agarrar()
    const yaw = cam.yaw
    expect(cam.paso(1 / 60).moviendo).toBe(false)
    expect(cam.yaw).toBe(yaw)
  })

  it('lets the drawer scroll on a plain wheel until zoomed, and zooms around the cursor', () => {
    const { cam } = abierta()
    const cursor = vi.fn(() => [0, 0] as const)
    expect(cam.rueda(100, false, cursor)).toBe(false)
    expect(cursor).not.toHaveBeenCalled()
    expect(cam.rueda(-100, true, cursor)).toBe(true)
    expect(cam.zoomed).toBe(true)
    expect(cam.rueda(-100, false, () => [0, 100])).toBe(true)
    asentar(cam)
    expect(cam.pan).toBeLessThan(0)
  })

  it('double tap: reads the panel under the finger, or zooms out', () => {
    const { cam } = abierta()
    const punto = { x: Math.sin(0.2) * LR, y: 6, z: Math.cos(0.2) * LR }
    cam.tocarDoble(() => punto)
    expect(cam.zoomed).toBe(true)
    asentar(cam)
    expect(cam.yaw).toBeCloseTo(0.2, 3)
    expect(cam.zoom).toBeGreaterThanOrEqual(1.8)
    const sinMirar = vi.fn(() => punto)
    cam.tocarDoble(sinMirar)
    expect(sinMirar).not.toHaveBeenCalled()
    expect(cam.zoomed).toBe(false)
    asentar(cam)
    expect(cam.zoom).toBe(1)
    cam.tocarDoble(() => null)
    asentar(cam)
    expect(cam.zoom).toBeCloseTo(cam.readZoom('tabla'), 9)
  })

  it('uses a longer lens and no elevation once zoomed in', () => {
    const { cam } = abierta()
    cam.acercar('toggle')
    cam.acercar('in')
    cam.acercar('in')
    const pose = asentar(cam)
    expect(pose.fov).toBeCloseTo(FOV - 11 * suave(cam.zoom, 1.1, 2.4), 12)
    expect(suave(cam.zoom, 1, 1.7)).toBe(1)
    expect(pose.y).toBeCloseTo(pose.mira, 9)
  })

  it('reopens at the front with no zoom, and says whether the product changed', () => {
    const { cam } = abierta('creatina')
    cam.snap('tabla')
    cam.acercar('toggle')
    asentar(cam)
    expect(cam.abrir('creatina')).toBe(false)
    expect(cam.zoom).toBe(1)
    expect(cam.view).toBe('frente')
    expect(cam.abrir('colageno')).toBe(true)
    expect(cam.id).toBe('colageno')
  })
})

describe('suave', () => {
  it('is three.js MathUtils.smoothstep', () => {
    expect(suave(0.5, 1, 2)).toBe(0)
    expect(suave(2.5, 1, 2)).toBe(1)
    expect(suave(1.5, 1, 2)).toBe(0.5)
    expect(suave(1.25, 1, 2)).toBeCloseTo(0.15625, 12)
  })
})
