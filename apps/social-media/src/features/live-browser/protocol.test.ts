import { describe, expect, it } from 'vitest'

import { heldModifiers, parseHelperMessage, shouldForwardKey, toFramePoint, toMouseButton, toPagePoint } from './protocol'

const rect = { left: 100, top: 50, width: 400, height: 200 }

describe('toFramePoint', () => {
  it('gives fractions of the canvas', () => {
    expect(toFramePoint(300, 150, rect)).toEqual({ x: 0.5, y: 0.5 })
  })

  it('keeps a point outside the canvas on its edge', () => {
    expect(toFramePoint(0, 900, rect)).toEqual({ x: 0, y: 1 })
  })

  it('gives the corner for an empty canvas', () => {
    expect(toFramePoint(10, 10, { left: 0, top: 0, width: 0, height: 0 })).toEqual({ x: 0, y: 0 })
  })
})

describe('toPagePoint', () => {
  it('scales the fractions to page pixels', () => {
    expect(toPagePoint({ x: 0.25, y: 0.5 }, { width: 1280, height: 800 })).toEqual({ x: 320, y: 400 })
  })
})

describe('toMouseButton', () => {
  it('maps the DOM button numbers', () => {
    expect([0, 1, 2].map(toMouseButton)).toEqual(['left', 'middle', 'right'])
  })
})

describe('shouldForwardKey', () => {
  const key = (value: string, extra: Partial<{ metaKey: boolean; ctrlKey: boolean; isComposing: boolean }> = {}) => ({
    key: value,
    metaKey: false,
    ctrlKey: false,
    ...extra,
  })

  it('forwards letters, Enter and shortcuts', () => {
    expect(shouldForwardKey(key('a'))).toBe(true)
    expect(shouldForwardKey(key('Enter'))).toBe(true)
    expect(shouldForwardKey(key('a', { metaKey: true }))).toBe(true)
  })

  it('keeps paste in the Studio', () => {
    expect(shouldForwardKey(key('v', { metaKey: true }))).toBe(false)
    expect(shouldForwardKey(key('V', { ctrlKey: true }))).toBe(false)
  })

  it('skips keys that cannot be replayed', () => {
    expect(shouldForwardKey(key('Dead'))).toBe(false)
    expect(shouldForwardKey(key('n', { isComposing: true }))).toBe(false)
  })
})

describe('parseHelperMessage', () => {
  it('reads a status message', () => {
    expect(parseHelperMessage('{"type":"status","mode":"script","step":"x","url":"u"}')).toEqual({
      type: 'status',
      mode: 'script',
      step: 'x',
      url: 'u',
    })
  })

  it('ignores bad JSON and unknown types', () => {
    expect(parseHelperMessage('nope')).toBeNull()
    expect(parseHelperMessage('{"type":"other"}')).toBeNull()
  })
})

describe('heldModifiers', () => {
  it('lists the held modifiers in a fixed order', () => {
    expect(heldModifiers({ altKey: false, ctrlKey: true, metaKey: true, shiftKey: false })).toEqual(['Control', 'Meta'])
    expect(heldModifiers({ altKey: false, ctrlKey: false, metaKey: false, shiftKey: false })).toEqual([])
  })
})
