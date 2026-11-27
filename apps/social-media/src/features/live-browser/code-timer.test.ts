import { describe, expect, it } from 'vitest'

import { CODE_LIFETIME_MS, formatCountdown, msLeft } from './code-timer'

const received = '2026-11-14T05:31:32Z'
const receivedMs = Date.UTC(2026, 10, 14, 5, 31, 32)

describe('msLeft', () => {
  it('gives the full lifetime when the mail just arrived', () => {
    expect(msLeft(received, receivedMs)).toBe(CODE_LIFETIME_MS)
  })

  it('counts down from the time the mail arrived', () => {
    expect(msLeft(received, receivedMs + 60_000)).toBe(4 * 60_000)
  })

  it('gives 0 after 5 minutes, never a negative number', () => {
    expect(msLeft(received, receivedMs + CODE_LIFETIME_MS)).toBe(0)
    expect(msLeft(received, receivedMs + 60 * 60_000)).toBe(0)
  })

  it('gives the same result for the same moment in another time zone', () => {
    expect(msLeft('2026-11-13T23:31:32-06:00', receivedMs + 60_000)).toBe(4 * 60_000)
  })

  it('takes a time without a zone as UTC', () => {
    expect(msLeft('2026-11-14T05:31:32', receivedMs + 60_000)).toBe(4 * 60_000)
  })

  it('gives 0 for a time it cannot read', () => {
    expect(msLeft('not a date', receivedMs)).toBe(0)
  })
})

describe('formatCountdown', () => {
  it('shows minutes and seconds', () => {
    expect(formatCountdown(5 * 60_000)).toBe('5:00')
    expect(formatCountdown(247_000)).toBe('4:07')
  })

  it('rounds partial seconds up', () => {
    expect(formatCountdown(500)).toBe('0:01')
    expect(formatCountdown(0)).toBe('0:00')
  })
})
