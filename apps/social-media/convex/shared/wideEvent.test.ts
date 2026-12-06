import { ConvexError } from 'convex/values'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { eventOf, MESSAGE_LIMIT, outcomeOf, runWithEvent, scrubText, type WideEvent } from './wideEvent'

let lines: { level: 'info' | 'error'; event: WideEvent }[] = []

beforeEach(() => {
  lines = []
  vi.spyOn(console, 'info').mockImplementation((line: string) => lines.push({ level: 'info', event: JSON.parse(line) }))
  vi.spyOn(console, 'error').mockImplementation((line: string) => lines.push({ level: 'error', event: JSON.parse(line) }))
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('scrubText', () => {
  it('removes emails and long tokens', () => {
    const text = scrubText('failed for ada@studio.test with key sk-or-v1-abcdefghijklmnopqrstuvwxyz0123')
    expect(text).not.toContain('ada@studio.test')
    expect(text).not.toContain('abcdefghijklmnopqrstuvwxyz')
  })

  it('removes a Meta access token, alone, in a header and in a URL', () => {
    const token = `EAAGm0PX4ZCpsBA${'Zx9'.repeat(60)}`
    const texts = [
      `token ${token} failed`,
      `Authorization: Bearer ${token}`,
      `GET https://graph.facebook.com/v27.0/me?access_token=${token}&fields=id`,
    ]
    for (const text of texts) {
      const scrubbed = scrubText(text)
      expect(scrubbed).not.toContain(token.slice(0, 24))
      expect(scrubbed).toContain('[redacted]')
    }
  })

  it('cuts the value that a validator error puts after the marker', () => {
    expect(scrubText('ArgumentValidationError: got `secret-value`')).toBe('ArgumentValidationError: ')
  })

  it('limits the length', () => {
    expect(scrubText('a '.repeat(1000)).length).toBe(MESSAGE_LIMIT)
  })
})

describe('outcomeOf', () => {
  it('records only the code of an app error', () => {
    const { outcome, error } = outcomeOf(new ConvexError({ code: 'INVALID', message: 'Name Ada Lovelace is bad' }))
    expect(outcome).toBe('client_error')
    expect(error).toEqual({ code: 'INVALID' })
  })

  it('records the type and a scrubbed message of an unknown error', () => {
    const { outcome, error } = outcomeOf(new TypeError('bad value for ada@studio.test'))
    expect(outcome).toBe('error')
    expect(error.type).toBe('TypeError')
    expect(error.message).not.toContain('ada@studio.test')
  })
})

describe('runWithEvent', () => {
  it('emits one info event with the enrichment on success', async () => {
    const ctx = {}
    const result = await runWithEvent({
      kind: 'action',
      visibility: 'public',
      ctx,
      work: async () => {
        eventOf(ctx).enrich({ user: { id: 'u1', role: 'admin' } })
        eventOf(ctx).enrich({ persona: { id: 'p1' } })
        return 7
      },
    })
    expect(result).toBe(7)
    expect(lines).toHaveLength(1)
    expect(lines[0]?.level).toBe('info')
    expect(lines[0]?.event).toMatchObject({
      wide_event: 1,
      service: 'social-media',
      kind: 'action',
      visibility: 'public',
      outcome: 'success',
      user: { id: 'u1', role: 'admin' },
      persona: { id: 'p1' },
    })
    expect(typeof lines[0]?.event.duration_ms).toBe('number')
  })

  it('emits one error event and throws again on failure', async () => {
    const failure = new Error('boom')
    await expect(runWithEvent({ kind: 'mutation', visibility: 'internal', ctx: {}, work: () => Promise.reject(failure) })).rejects.toBe(
      failure,
    )
    expect(lines).toHaveLength(1)
    expect(lines[0]?.level).toBe('error')
    expect(lines[0]?.event).toMatchObject({ outcome: 'error', error: { type: 'Error', message: 'boom' } })
    expect(lines[0]?.event.duration_ms).toBeUndefined()
  })

  it('does nothing for a context without an event', () => {
    expect(() => eventOf({}).enrich({ persona: { id: 'p1' } })).not.toThrow()
  })
})
