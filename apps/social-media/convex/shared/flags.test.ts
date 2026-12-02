import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { flagAnswer, flagValueOf, requireFlagOn } from './flags'
import { runWithEvent, type WideEvent } from './wideEvent'

const answerWith = (body: unknown, ok = true) => vi.fn(async () => new Response(JSON.stringify(body), { status: ok ? 200 : 500 }))

describe('flagValueOf', () => {
  it('reads the enabled value of the flag', () => {
    expect(flagValueOf('name-suggestions', { flags: { 'name-suggestions': { enabled: false } } })).toBe(false)
    expect(flagValueOf('name-suggestions', { flags: { 'name-suggestions': { enabled: true } } })).toBe(true)
  })

  it('gives null when the answer does not settle the flag', () => {
    expect(flagValueOf('name-suggestions', null)).toBeNull()
    expect(flagValueOf('name-suggestions', { flags: {} })).toBeNull()
    expect(
      flagValueOf('name-suggestions', { errorsWhileComputingFlags: true, flags: { 'name-suggestions': { enabled: false } } }),
    ).toBeNull()
  })
})

describe('flagAnswer', () => {
  it('uses the default when no token is set, and does not call PostHog', async () => {
    const ask = answerWith({})
    expect(await flagAnswer('name-suggestions', undefined, ask)).toEqual({ value: true, source: 'unset' })
    expect(ask).not.toHaveBeenCalled()
  })

  it('uses the value of PostHog', async () => {
    const ask = answerWith({ flags: { 'name-suggestions': { enabled: false } } })
    expect(await flagAnswer('name-suggestions', 'token', ask)).toEqual({ value: false, source: 'posthog' })
  })

  it('uses the default when PostHog fails, is slow or lacks the flag', async () => {
    expect(await flagAnswer('name-suggestions', 'token', answerWith({}, false))).toEqual({ value: true, source: 'error' })
    expect(await flagAnswer('name-suggestions', 'token', vi.fn().mockRejectedValue(new Error('down')))).toEqual({
      value: true,
      source: 'error',
    })
    expect(await flagAnswer('name-suggestions', 'token', answerWith({ flags: {} }))).toEqual({ value: true, source: 'missing' })
  })
})

describe('requireFlagOn', () => {
  let events: WideEvent[] = []

  beforeEach(() => {
    events = []
    vi.spyOn(console, 'info').mockImplementation((line: string) => events.push(JSON.parse(line)))
    vi.spyOn(console, 'error').mockImplementation((line: string) => events.push(JSON.parse(line)))
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('stops the work with DISABLED when the owner switched the flag off, and writes one event', async () => {
    const ctx = {}
    const ask = answerWith({ flags: { 'name-suggestions': { enabled: false } } })
    const work = vi.fn()
    await expect(
      runWithEvent({
        kind: 'action',
        visibility: 'public',
        ctx,
        work: async () => {
          await requireFlagOn(ctx, 'name-suggestions', 'token', ask)
          work()
        },
      }),
    ).rejects.toThrow(/DISABLED/)
    expect(work).not.toHaveBeenCalled()
    expect(events).toHaveLength(1)
    expect(events[0]).toMatchObject({
      outcome: 'client_error',
      error: { code: 'DISABLED' },
      flag: { name: 'name-suggestions', value: false, source: 'posthog' },
    })
  })

  it('lets the work run when the flag is on', async () => {
    const ctx = {}
    const work = vi.fn()
    await runWithEvent({
      kind: 'action',
      visibility: 'public',
      ctx,
      work: async () => {
        await requireFlagOn(ctx, 'name-suggestions', undefined)
        work()
      },
    })
    expect(work).toHaveBeenCalledOnce()
    expect(events[0]).toMatchObject({ outcome: 'success', flag: { value: true, source: 'unset' } })
  })
})
