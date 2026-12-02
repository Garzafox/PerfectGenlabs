import { convexTest } from 'convex-test'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { api, internal } from '../_generated/api'
import authSchema from '../betterAuth/schema'
import schema from '../schema'
import { authModules, modules } from '../test.setup'
import type { WideEvent } from './wideEvent'

let lines: WideEvent[] = []

beforeEach(() => {
  lines = []
  const keep = (line: unknown) => {
    if (typeof line === 'string' && line.startsWith('{"wide_event"')) lines.push(JSON.parse(line))
  }
  vi.spyOn(console, 'info').mockImplementation(keep)
  vi.spyOn(console, 'error').mockImplementation(keep)
})

afterEach(() => {
  vi.restoreAllMocks()
})

function setup() {
  const t = convexTest(schema, modules)
  t.registerComponent('betterAuth', authSchema, authModules)
  return t
}

describe('wide events of Convex functions', () => {
  it('writes one client_error event for a signed-out public mutation', async () => {
    const t = setup()
    const args = {
      name: 'Ada Lovelace',
      gender: 'female' as const,
      homeCity: 'Madrid',
      origin: 'Spain',
      birthday: '1990-01-01',
      handle: 'ada.lovelace',
    }
    await expect(t.mutation(api.personas.personas.create, args)).rejects.toThrow(/UNAUTHENTICATED/)
    expect(lines).toHaveLength(1)
    expect(lines[0]).toMatchObject({ kind: 'mutation', visibility: 'public', outcome: 'client_error', error: { code: 'UNAUTHENTICATED' } })
    expect(JSON.stringify(lines)).not.toContain('Ada')
    expect(JSON.stringify(lines)).not.toContain('Madrid')
  })

  it('writes one success event with the channel ID for an internal mutation', async () => {
    const t = setup()
    const channelId = await t.run(async (ctx) => {
      const personaId = await ctx.db.insert('personas', {
        name: 'Ada',
        gender: 'female',
        homeCity: 'Madrid',
        origin: 'Spain',
        birthday: '1990-01-01',
        createdBy: 'u1',
      })
      return ctx.db.insert('channels', { personaId, platform: 'instagram', handle: 'ada', mailAddress: 'ada@x.test', status: 'setup' })
    })
    await t.mutation(internal.personas.channelSecrets.savePassword, {
      channelId,
      password: { iv: 'iv', ciphertext: 'secret-cipher-value', keyVersion: 1 },
    })
    expect(lines).toHaveLength(1)
    expect(lines[0]).toMatchObject({ kind: 'mutation', visibility: 'internal', outcome: 'success', channel: { id: channelId } })
    expect(JSON.stringify(lines)).not.toContain('secret-cipher-value')
  })

  it('writes one event for an internal action, with the app error code', async () => {
    const t = setup()
    const channelId = await t.run(async (ctx) => {
      const personaId = await ctx.db.insert('personas', {
        name: 'Ada',
        gender: 'female',
        homeCity: 'Madrid',
        origin: 'Spain',
        birthday: '1990-01-01',
        createdBy: 'u1',
      })
      return ctx.db.insert('channels', { personaId, platform: 'instagram', handle: 'ada', mailAddress: 'ada@x.test', status: 'setup' })
    })
    await expect(t.action(internal.personas.channelSecrets.issuePassword, { channelId })).rejects.toThrow(/NOT_CONFIGURED/)
    const actionEvents = lines.filter((line) => line.kind === 'action')
    expect(actionEvents).toHaveLength(1)
    expect(actionEvents[0]).toMatchObject({ visibility: 'internal', outcome: 'client_error', channel: { id: channelId } })
    expect(typeof actionEvents[0]?.duration_ms).toBe('number')
  })
})
