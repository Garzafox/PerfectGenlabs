import { describe, expect, it } from 'vitest'

import { isValidHandle, mailAddressFor, toHandle } from './handle'

describe('toHandle', () => {
  it('removes accents and joins the words with a dot', () => {
    expect(toHandle('Sofía Cantú')).toBe('sofia.cantu')
    expect(toHandle('Mariana Treviño')).toBe('mariana.trevino')
  })

  it('keeps underscores and digits, and removes other characters', () => {
    expect(toHandle('@Ji-woo_Kim 92!')).toBe('ji.woo_kim.92')
  })

  it('removes dots at the ends and repeated dots', () => {
    expect(toHandle('..ana...garza..')).toBe('ana.garza')
  })

  it('cuts the handle at 30 characters without a dot at the end', () => {
    const handle = toHandle('valentina alejandra villarreal elizondo')
    expect(handle.length).toBeLessThanOrEqual(30)
    expect(isValidHandle(handle)).toBe(true)
  })

  it('gives an empty text when no valid character is left', () => {
    expect(toHandle('김지우')).toBe('')
  })
})

describe('isValidHandle', () => {
  it('accepts Instagram handles', () => {
    expect(isValidHandle('vale.garza')).toBe(true)
    expect(isValidHandle('dani_elizondo')).toBe(true)
  })

  it('rejects dots at the ends, repeated dots, capitals and long handles', () => {
    for (const handle of ['.vale', 'vale.', 'va..le', 'Vale', 'a'.repeat(31), '']) {
      expect(isValidHandle(handle)).toBe(false)
    }
  })
})

it('builds the Persona mail address from the handle', () => {
  expect(mailAddressFor('vale.garza')).toBe('vale.garza@creators.perfect-genlabs.com')
})
