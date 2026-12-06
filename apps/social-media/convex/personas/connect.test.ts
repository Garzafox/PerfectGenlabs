import { convexTest } from 'convex-test'
import { makeFunctionReference } from 'convex/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { api, components, internal } from '../_generated/api'
import type { Id } from '../_generated/dataModel'
import authSchema from '../betterAuth/schema'
import schema from '../schema'
import { authModules, modules } from '../test.setup'
import { hashState, tokenAdditionalData } from './domain/metaOAuth'
import { decryptSecret, encryptSecret, keyringOf } from './domain/secretBox'

const META_TOKEN = `EAAGm0PX4ZCpsBA${'Zx9'.repeat(60)}`
const keyBytes = (fill: number) => btoa(String.fromCharCode(...new Uint8Array(32).fill(fill)))
const KEY_1 = keyBytes(7)
const KEY_2 = keyBytes(8)

type Args = Record<string, unknown>

function setup() {
  const t = convexTest(schema, modules)
  t.registerComponent('betterAuth', authSchema, authModules)
  return t
}

type T = ReturnType<typeof setup>

async function sessionFor(t: T, userId: string, token: string) {
  const now = Date.now()
  const session = await t.run((ctx) =>
    ctx.runMutation(components.betterAuth.adapter.create, {
      input: { model: 'session', data: { expiresAt: now + 3_600_000, token, createdAt: now, updatedAt: now, userId } },
    }),
  )
  return t.withIdentity({ subject: userId, sessionId: session._id })
}

async function adminSessions(t: T) {
  const admin = await t.mutation(internal.users.bootstrap.createFirstAdmin, {
    email: 'ada@studio.test',
    name: 'Ada Admin',
    password: 'a-long-test-password',
  })
  return { first: await sessionFor(t, admin.id, 'session-one'), second: await sessionFor(t, admin.id, 'session-two') }
}

async function personaWithChannel(t: T) {
  return t.run(async (ctx) => {
    const personaId = await ctx.db.insert('personas', {
      name: 'Ada',
      gender: 'female',
      homeCity: 'Madrid',
      origin: 'Spain',
      birthday: '1990-01-01',
      createdBy: 'u1',
    })
    const channelId = await ctx.db.insert('channels', {
      personaId,
      platform: 'instagram',
      handle: 'ada',
      mailAddress: 'ada@creators.perfect-genlabs.com',
      status: 'account_created',
    })
    return { personaId, channelId }
  })
}

function urlOf(input: Parameters<typeof fetch>[0]): string {
  return typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
}

function metaFake() {
  return vi.fn(async (input: Parameters<typeof fetch>[0], _init?: RequestInit) => {
    const url = urlOf(input)
    if (url.endsWith('/oauth/access_token')) return new Response(JSON.stringify({ access_token: META_TOKEN, token_type: 'bearer' }))
    if (url.endsWith('/me/assigned_instagram_accounts')) return new Response(JSON.stringify({ data: [{ id: '17841400000000001' }] }))
    return new Response('{}', { status: 503 })
  })
}

function stateOf(url: string): string {
  return new URL(url).searchParams.get('state') ?? ''
}

function logLines(): string[] {
  const info = vi.mocked(console.info).mock.calls
  const error = vi.mocked(console.error).mock.calls
  return [...info, ...error].map((call) => call.map(String).join(' '))
}

async function storedToken(t: T, channelId: Id<'channels'>) {
  return t.run((ctx) =>
    ctx.db
      .query('channelTokens')
      .withIndex('by_channelId', (q) => q.eq('channelId', channelId))
      .unique(),
  )
}

describe('Meta connect flow', () => {
  beforeEach(() => {
    vi.spyOn(console, 'info').mockImplementation(() => undefined)
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    vi.stubEnv('CHANNEL_SECRET_KEY', KEY_1)
    vi.stubEnv('META_APP_ID', '123')
    vi.stubEnv('META_CONFIG_ID', '456')
    vi.stubEnv('META_APP_SECRET', 'test-app-secret')
    vi.stubEnv('META_REDIRECT_URI', 'https://studio.example.com/instagram/callback')
    vi.stubGlobal('fetch', metaFake())
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('stores only the hash of the state, bound to the user and the session', async () => {
    const t = setup()
    const { first } = await adminSessions(t)
    const { personaId, channelId } = await personaWithChannel(t)
    const url = await first.action(api.personas.connectActions.start, { personaId })
    const state = stateOf(url)
    expect(state.length).toBeGreaterThanOrEqual(43)
    const rows = await t.run((ctx) => ctx.db.query('oauthStates').collect())
    expect(rows).toHaveLength(1)
    expect(rows[0]?.channelId).toBe(channelId)
    expect(rows[0]?.stateHash).toBe(await hashState(state))
    expect(JSON.stringify(rows)).not.toContain(state)
  })

  it('stores the token encrypted and returns only the Persona ID', async () => {
    const t = setup()
    const { first } = await adminSessions(t)
    const { personaId, channelId } = await personaWithChannel(t)
    const state = stateOf(await first.action(api.personas.connectActions.start, { personaId }))
    const result = await first.action(api.personas.connectActions.complete, { state, code: 'the-code' })
    expect(result).toEqual({ personaId })
    const row = await storedToken(t, channelId)
    expect(row?.instagramAccountIds).toEqual(['17841400000000001'])
    expect(JSON.stringify(row)).not.toContain(META_TOKEN)
    if (!row) throw new Error('no token row')
    await expect(decryptSecret(row.token, keyringOf({ key: KEY_1 }), tokenAdditionalData(channelId))).resolves.toBe(META_TOKEN)
    const list = await first.query(api.personas.personas.list, {})
    expect(list[0]?.channel?.isConnected).toBe(true)
  })

  it('accepts a state only one time', async () => {
    const t = setup()
    const { first } = await adminSessions(t)
    const { personaId } = await personaWithChannel(t)
    const state = stateOf(await first.action(api.personas.connectActions.start, { personaId }))
    await first.action(api.personas.connectActions.complete, { state, code: 'the-code' })
    await expect(first.action(api.personas.connectActions.complete, { state, code: 'the-code' })).rejects.toThrow(/INVALID/)
  })

  it('refuses a state of another session, before it calls Meta', async () => {
    const t = setup()
    const { first, second } = await adminSessions(t)
    const { personaId, channelId } = await personaWithChannel(t)
    const state = stateOf(await first.action(api.personas.connectActions.start, { personaId }))
    await expect(second.action(api.personas.connectActions.complete, { state, code: 'the-code' })).rejects.toThrow(/INVALID/)
    expect(vi.mocked(fetch)).not.toHaveBeenCalled()
    expect(await storedToken(t, channelId)).toBeNull()
  })

  it('refuses a state that the portal did not make, and an expired state', async () => {
    const t = setup()
    const { first } = await adminSessions(t)
    const { personaId } = await personaWithChannel(t)
    await expect(first.action(api.personas.connectActions.complete, { state: 'forged', code: 'the-code' })).rejects.toThrow(/INVALID/)
    const state = stateOf(await first.action(api.personas.connectActions.start, { personaId }))
    await t.run(async (ctx) => {
      for (const row of await ctx.db.query('oauthStates').collect()) await ctx.db.patch('oauthStates', row._id, { expiresAt: 0 })
    })
    await expect(first.action(api.personas.connectActions.complete, { state, code: 'the-code' })).rejects.toThrow(/INVALID/)
    expect(vi.mocked(fetch)).not.toHaveBeenCalled()
  })

  it('writes no token, code or state to the wide events', async () => {
    const t = setup()
    const { first } = await adminSessions(t)
    const { personaId } = await personaWithChannel(t)
    const state = stateOf(await first.action(api.personas.connectActions.start, { personaId }))
    await first.action(api.personas.connectActions.complete, { state, code: 'the-secret-code' })
    const lines = logLines()
    expect(lines.some((line) => line.includes('"meta_connect":{"step":"complete","instagram_accounts":1}'))).toBe(true)
    for (const line of lines) {
      expect(line).not.toContain(META_TOKEN)
      expect(line).not.toContain('the-secret-code')
      expect(line).not.toContain(state)
    }
  })

  it('deletes the token on disconnect and on remove', async () => {
    const t = setup()
    const { first } = await adminSessions(t)
    const { personaId, channelId } = await personaWithChannel(t)
    const connect = async () =>
      first.action(api.personas.connectActions.complete, {
        state: stateOf(await first.action(api.personas.connectActions.start, { personaId })),
        code: 'the-code',
      })
    await connect()
    await first.mutation(api.personas.channelTokens.disconnect, { personaId })
    expect(await storedToken(t, channelId)).toBeNull()
    await connect()
    await first.action(api.personas.connectActions.start, { personaId })
    await first.mutation(api.personas.personas.remove, { personaId })
    expect(await t.run((ctx) => ctx.db.query('channelTokens').collect())).toEqual([])
    expect(await t.run((ctx) => ctx.db.query('oauthStates').collect())).toEqual([])
  })
})

type PublicFunction = { name: string; kind: 'query' | 'mutation' | 'action'; args: string[] }

function publicFunctionOf(file: string, exported: string, value: unknown): PublicFunction | null {
  if (typeof value !== 'function' || Reflect.get(value, 'isPublic') !== true) return null
  const kind = Reflect.get(value, 'isQuery') ? 'query' : Reflect.get(value, 'isMutation') ? 'mutation' : 'action'
  const exportArgs: unknown = Reflect.get(value, 'exportArgs')
  const json: unknown = typeof exportArgs === 'function' ? JSON.parse(String(exportArgs.call(value))) : {}
  return { name: `${file}:${exported}`, kind, args: Object.keys(Object(Reflect.get(Object(json), 'value'))) }
}

const isDestructive = (name: string) => name.endsWith(':remove') || name.endsWith(':disconnect')

async function publicFunctions(): Promise<PublicFunction[]> {
  const found: PublicFunction[] = []
  for (const [path, load] of Object.entries(modules)) {
    const mod: unknown = await load()
    const file = path.replace(/^\.\//, '').replace(/\.ts$/, '')
    for (const [exported, value] of Object.entries(Object(mod))) {
      const fn = publicFunctionOf(file, exported, value)
      if (fn) found.push(fn)
    }
  }
  return found.sort((a, b) => Number(isDestructive(a.name)) - Number(isDestructive(b.name)) || a.name.localeCompare(b.name))
}

type Caller = Pick<T, 'query' | 'mutation' | 'action'>

async function answerText(caller: Caller, fn: PublicFunction, input: Args): Promise<string> {
  try {
    if (fn.kind === 'query') return JSON.stringify(await caller.query(makeFunctionReference<'query', Args>(fn.name), input)) ?? ''
    if (fn.kind === 'mutation') return JSON.stringify(await caller.mutation(makeFunctionReference<'mutation', Args>(fn.name), input)) ?? ''
    return JSON.stringify(await caller.action(makeFunctionReference<'action', Args>(fn.name), input)) ?? ''
  } catch (error) {
    return error instanceof Error ? error.message : String(error)
  }
}

describe('no public function returns a token', () => {
  beforeEach(() => {
    vi.spyOn(console, 'info').mockImplementation(() => undefined)
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    vi.stubEnv('CHANNEL_SECRET_KEY', KEY_1)
    vi.stubGlobal('fetch', metaFake())
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('gives no plain or encrypted token from any public function, with sample arguments', async () => {
    const t = setup()
    const { first } = await adminSessions(t)
    const { personaId, channelId } = await personaWithChannel(t)
    const box = await encryptSecret(META_TOKEN, keyringOf({ key: KEY_1 }), tokenAdditionalData(channelId))
    await t.run((ctx) =>
      ctx.db.insert('channelTokens', { channelId, token: box, instagramAccountIds: ['1'], connectedBy: 'u1', connectedAt: 0 }),
    )
    const samples: Args = { personaId, state: 'x', code: 'x', handle: 'ada', name: 'Ada', gender: 'female', homeCity: 'Madrid' }
    const found = await publicFunctions()
    expect(found.map(({ name }) => name)).toContain('personas/personas:list')
    for (const fn of found) {
      const text = await answerText(first, fn, Object.fromEntries(fn.args.map((arg) => [arg, samples[arg] ?? 'x'])))
      expect(text, fn.name).not.toContain(META_TOKEN)
      expect(text, fn.name).not.toContain(box.ciphertext)
    }
  })
})

describe('key rotation', () => {
  beforeEach(() => {
    vi.spyOn(console, 'info').mockImplementation(() => undefined)
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
  })

  it('re-encrypts each password and token with the new key', async () => {
    const t = setup()
    const { channelId } = await personaWithChannel(t)
    const v1 = keyringOf({ key: KEY_1 })
    const password = await encryptSecret('pass-word', v1, channelId)
    const token = await encryptSecret(META_TOKEN, v1, tokenAdditionalData(channelId))
    await t.run(async (ctx) => {
      await ctx.db.patch('channels', channelId, { password })
      await ctx.db.insert('channelTokens', { channelId, token, instagramAccountIds: [], connectedBy: 'u1', connectedAt: 0 })
    })
    vi.stubEnv('CHANNEL_SECRET_KEY', KEY_2)
    vi.stubEnv('CHANNEL_SECRET_KEY_VERSION', '2')
    vi.stubEnv('CHANNEL_SECRET_PREVIOUS_KEY', KEY_1)
    await expect(t.action(internal.personas.keyRotation.rotateKeys, {})).resolves.toEqual({ reencrypted: 2, more: false })
    await expect(t.action(internal.personas.keyRotation.rotateKeys, {})).resolves.toEqual({ reencrypted: 0, more: false })
    const v2Only = keyringOf({ key: KEY_2, version: '2' })
    const channel = await t.run((ctx) => ctx.db.get('channels', channelId))
    const row = await storedToken(t, channelId)
    if (!channel?.password || !row) throw new Error('missing rows')
    expect(channel.password.keyVersion).toBe(2)
    expect(row.token.keyVersion).toBe(2)
    await expect(decryptSecret(channel.password, v2Only, channelId)).resolves.toBe('pass-word')
    await expect(decryptSecret(row.token, v2Only, tokenAdditionalData(channelId))).resolves.toBe(META_TOKEN)
  })

  it('stops when the keyring has no key for an old value', async () => {
    const t = setup()
    const { channelId } = await personaWithChannel(t)
    const password = await encryptSecret('pass-word', keyringOf({ key: KEY_1 }), channelId)
    await t.run((ctx) => ctx.db.patch('channels', channelId, { password }))
    vi.stubEnv('CHANNEL_SECRET_KEY', KEY_2)
    vi.stubEnv('CHANNEL_SECRET_KEY_VERSION', '2')
    await expect(t.action(internal.personas.keyRotation.rotateKeys, {})).rejects.toThrow(/key version 1/)
  })
})
