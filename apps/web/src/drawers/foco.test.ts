import { fromAny } from '@total-typescript/shoehorn'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { atraparFoco, destinoTab, devolverFoco, primeroQue } from './foco'

describe('destinoTab', () => {
  const f = ['×', 'menos', 'más', 'pedir']

  it('lets the browser move between the controls in the middle', () => {
    expect(destinoTab(f, 'menos', true, false)).toBeNull()
    expect(destinoTab(f, 'más', true, true)).toBeNull()
  })

  it('wraps at both ends', () => {
    expect(destinoTab(f, 'pedir', true, false)).toBe('×')
    expect(destinoTab(f, '×', true, true)).toBe('pedir')
  })

  it('brings focus that slipped out back in, at the end Tab is heading for', () => {
    expect(destinoTab(f, 'body', false, false)).toBe('×')
    expect(destinoTab(f, 'body', false, true)).toBe('pedir')
  })

  it('does nothing in a drawer with no controls', () => {
    expect(destinoTab([], 'body', false, false)).toBeNull()
  })
})

describe('primeroQue', () => {
  it('skips missing candidates and the ones that cannot take focus', () => {
    expect(primeroQue([null, 1, 2, 3], (x) => x > 1)).toBe(2)
    expect(primeroQue([null], () => true)).toBeUndefined()
  })
})

/** An element as devolverFoco sees it. */
function boton(nombre: string, { conectado = true, visible = true } = {}) {
  return fromAny<HTMLElement & { focus: ReturnType<typeof vi.fn> }, unknown>({
    nombre,
    isConnected: conectado,
    checkVisibility: () => visible,
    focus: vi.fn(),
  })
}

describe('devolverFoco', () => {
  it('returns focus to the opener when it is still there', () => {
    const abridor = boton('Ver etiqueta')
    const carrito = boton('Carrito')
    devolverFoco(abridor, [carrito])
    expect(abridor.focus).toHaveBeenCalledWith({ preventScroll: true })
    expect(carrito.focus).not.toHaveBeenCalled()
  })

  it('falls back to the first visible cart button when the opener is gone or hidden', () => {
    const escritorio = boton('Carrito (escritorio)', { visible: false })
    const movil = boton('Carrito (móvil)')
    devolverFoco(boton('Ver carrito', { visible: false }), [escritorio, movil])
    expect(escritorio.focus).not.toHaveBeenCalled()
    expect(movil.focus).toHaveBeenCalled()
    const otro = boton('Carrito')
    devolverFoco(boton('Quitar', { conectado: false }), [otro])
    expect(otro.focus).toHaveBeenCalled()
  })

  it('does nothing when nothing can take focus', () => {
    expect(() => devolverFoco(null, [])).not.toThrow()
  })
})

describe('atraparFoco', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  /** A drawer with controls, and the document's key handler. */
  function cajon(controles: Array<HTMLElement & { focus: ReturnType<typeof vi.fn> }>) {
    let onKey: ((e: Partial<KeyboardEvent>) => void) | undefined
    const sinActivo: unknown = null
    const doc = {
      activeElement: sinActivo,
      body: {},
      addEventListener: (_: string, f: typeof onKey) => (onKey = f),
      removeEventListener: vi.fn(() => (onKey = undefined)),
    }
    let mutacion: () => void = () => {}
    vi.stubGlobal('document', doc)
    vi.stubGlobal(
      'MutationObserver',
      class {
        constructor(f: () => void) {
          mutacion = f
        }
        observe() {}
        disconnect() {}
      },
    )
    vi.useFakeTimers()
    vi.stubGlobal('window', { setTimeout, clearTimeout })
    const oyentes: Record<string, (e: unknown) => void> = {}
    const d = fromAny<HTMLElement, unknown>({
      querySelectorAll: () => controles.map((c) => Object.assign(c, { offsetParent: {}, getAttribute: () => null })),
      querySelector: (sel: string) => (sel === 'button' ? controles[0] : null),
      contains: (x: unknown) => controles.some((c) => c === x),
      addEventListener: (t: string, f: (e: unknown) => void) => (oyentes[t] = f),
      removeEventListener: vi.fn(),
    })
    const tecla = (key: string, shiftKey = false) => {
      const e = { key, shiftKey, preventDefault: vi.fn() }
      onKey?.(e)
      return e.preventDefault.mock.calls.length > 0
    }
    return { d, doc, tecla, enfocar: (x: unknown) => oyentes.focusin?.({ target: x }), mutar: () => mutacion(), activo: () => onKey }
  }

  it('focuses the first control once the drawer starts sliding in', () => {
    const x = boton('×')
    const { d } = cajon([x])
    atraparFoco(
      d,
      () => x,
      () => {},
    )
    expect(x.focus).not.toHaveBeenCalled()
    vi.advanceTimersByTime(30)
    expect(x.focus).toHaveBeenCalled()
  })

  it('closes on Esc and wraps Tab', () => {
    const [x, pedir] = [boton('×'), boton('Pedir')]
    const { d, doc, tecla } = cajon([x, pedir])
    const alEsc = vi.fn()
    atraparFoco(d, () => x, alEsc)
    expect(tecla('Escape')).toBe(true)
    expect(alEsc).toHaveBeenCalled()
    doc.activeElement = pedir
    expect(tecla('Tab')).toBe(true)
    expect(x.focus).toHaveBeenCalled()
    doc.activeElement = x
    expect(tecla('Tab')).toBe(false)
    expect(tecla('a')).toBe(false)
  })

  it('moves focus to the first button when the focused control disappears', () => {
    const [x, menos] = [boton('×'), boton('Menos')]
    const { d, doc, enfocar, mutar } = cajon([x, menos])
    atraparFoco(
      d,
      () => x,
      () => {},
    )
    enfocar(menos)
    mutar()
    expect(x.focus).not.toHaveBeenCalled()
    Object.assign(menos, { isConnected: false })
    doc.activeElement = doc.body
    mutar()
    expect(x.focus).toHaveBeenCalledWith({ preventScroll: true })
  })

  it('stops listening once cleaned up', () => {
    const x = boton('×')
    const { d, activo } = cajon([x])
    const soltar = atraparFoco(
      d,
      () => x,
      () => {},
    )
    soltar()
    vi.advanceTimersByTime(30)
    expect(x.focus).not.toHaveBeenCalled()
    expect(activo()).toBeUndefined()
  })
})
