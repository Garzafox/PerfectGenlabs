import { convexTest } from 'convex-test'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { api, components, internal } from '../_generated/api'
import authSchema from '../betterAuth/schema'
import schema from '../schema'
import { authModules, modules } from '../test.setup'

function setup() {
  const t = convexTest(schema, modules)
  t.registerComponent('betterAuth', authSchema, authModules)
  return t
}

async function signedInAdmin(t: ReturnType<typeof setup>) {
  const created = await t.mutation(internal.users.bootstrap.createFirstAdmin, admin)
  const now = Date.now()
  const session = await t.run((ctx) =>
    ctx.runMutation(components.betterAuth.adapter.create, {
      input: {
        model: 'session',
        data: { expiresAt: now + 3_600_000, token: 'session-token', createdAt: now, updatedAt: now, userId: created.id },
      },
    }),
  )
  return t.withIdentity({ subject: created.id, sessionId: session._id })
}

const admin = { email: 'ada@studio.test', name: 'Ada Admin', password: 'a-long-test-password' }

const switchedOff = (name: string) =>
  vi.fn(
    async (..._args: Parameters<typeof fetch>) => new Response(JSON.stringify({ flags: { [name]: { enabled: false } } }), { status: 200 }),
  )

describe('kill switches of the social-media actions', () => {
  beforeEach(() => {
    vi.spyOn(console, 'info').mockImplementation(() => undefined)
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    vi.stubEnv('POSTHOG_PROJECT_TOKEN', 'test-token')
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('stops the name suggestions before the OpenRouter call', async () => {
    const t = setup()
    const asAdmin = await signedInAdmin(t)
    const posthog = switchedOff('name-suggestions')
    vi.stubGlobal('fetch', posthog)
    await expect(
      asAdmin.action(api.personas.nameActions.suggest, { gender: 'female', homeCity: 'Madrid', origin: 'Spain' }),
    ).rejects.toThrow(/DISABLED/)
    expect(posthog).toHaveBeenCalledOnce()
    expect(posthog.mock.calls[0]?.[0]).toContain('posthog.com')
  })

  it('stops the Instagram code read before the inbox call', async () => {
    const t = setup()
    const asAdmin = await signedInAdmin(t)
    const personaId = await t.run((ctx) =>
      ctx.db.insert('personas', {
        name: 'Ada',
        gender: 'female',
        homeCity: 'Madrid',
        origin: 'Spain',
        birthday: '1990-01-01',
        createdBy: 'u1',
      }),
    )
    const posthog = switchedOff('instagram-code-read')
    vi.stubGlobal('fetch', posthog)
    await expect(asAdmin.action(api.personas.inboxActions.latestInstagramCode, { personaId })).rejects.toThrow(/DISABLED/)
    expect(posthog).toHaveBeenCalledOnce()
  })
})
