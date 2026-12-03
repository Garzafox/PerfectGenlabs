import { convexTest } from 'convex-test'
import { makeFunctionReference } from 'convex/server'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import authorizationDoc from '../../../../docs/authorization.md?raw'
import { components, internal } from '../_generated/api'
import authSchema from '../betterAuth/schema'
import schema from '../schema'
import { authModules, modules } from '../test.setup'
import { makeBuilders } from './builders'
import { FLAGS, POSTHOG_FLAGS_URL, type FlagName } from './flags'

type Kind = 'query' | 'mutation' | 'action'
type Who = 'signed-in' | 'admin'
type Rule = { kind: Kind; who: Who; flag: FlagName | 'none' }
type Loader = () => Promise<unknown>
type Found = { name: string; kind: Kind; fn: object }
type Args = Record<string, unknown>

const FLAG_NAMES = Object.keys(FLAGS).filter((name): name is FlagName => name in FLAGS)

function kindOf(value: unknown): Kind | null {
  if (typeof value !== 'function' || Reflect.get(value, 'isPublic') !== true) return null
  if (Reflect.get(value, 'isQuery') === true) return 'query'
  if (Reflect.get(value, 'isMutation') === true) return 'mutation'
  if (Reflect.get(value, 'isAction') === true) return 'action'
  return null
}

async function publicFunctions(loaders: Record<string, Loader>): Promise<Found[]> {
  const found: Found[] = []
  for (const [path, load] of Object.entries(loaders)) {
    if (path.includes('/_generated/')) continue
    const mod = await load()
    if (typeof mod !== 'object' || mod === null) continue
    const file = path.replace(/^\.\//, '').replace(/\.ts$/, '')
    for (const [exported, value] of Object.entries(mod)) {
      const kind = kindOf(value)
      if (kind && typeof value === 'function') found.push({ name: `${file}:${exported}`, kind, fn: value })
    }
  }
  return found.sort((a, b) => a.name.localeCompare(b.name))
}

function isKind(value: string): value is Kind {
  return value === 'query' || value === 'mutation' || value === 'action'
}

function isWho(value: string): value is Who {
  return value === 'signed-in' || value === 'admin'
}

function isFlag(value: string): value is FlagName | 'none' {
  return value === 'none' || FLAG_NAMES.some((name) => name === value)
}

function ruleOf(cells: string[]): [string, Rule] | null {
  const [, name = '', kind = '', who = '', flag = ''] = cells
  if (!name.includes(':')) return null
  if (!isKind(kind) || !isWho(who) || !isFlag(flag)) throw new Error(`docs/authorization.md: the row of ${name} is not valid.`)
  return [name, { kind, who, flag }]
}

function documentedRules(markdown: string): Map<string, Rule> {
  const section = markdown.split(/^## /m).find((part) => part.startsWith('Public Convex functions')) ?? ''
  const rows = section.split('\n').map((line) => ruleOf(line.split('|').map((cell) => cell.trim().replaceAll('`', ''))))
  return new Map(rows.filter((row) => row !== null))
}

function undocumented(found: Found[], rules: Map<string, Rule>): string[] {
  return found.filter(({ name }) => !rules.has(name)).map(({ name }) => name)
}

function differences(observed: Map<string, Rule>, rules: Map<string, Rule>): string[] {
  const problems: string[] = []
  for (const [name, rule] of rules) {
    const actual = observed.get(name)
    if (!actual) problems.push(`${name}: documented, but it is not a public function`)
    else if (JSON.stringify(actual) !== JSON.stringify(rule)) {
      problems.push(`${name}: documented ${JSON.stringify(rule)}, observed ${JSON.stringify(actual)}`)
    }
  }
  return problems
}

function fieldsOf(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? Object.fromEntries(Object.entries(value)) : {}
}

const PLAIN_SAMPLES: Record<string, unknown> = { string: 'x', number: 1, boolean: true }

function sampleOf(validator: unknown, ids: Record<string, string>): unknown {
  const { type, value, tableName } = fieldsOf(validator)
  if (typeof type === 'string' && type in PLAIN_SAMPLES) return PLAIN_SAMPLES[type]
  if (type === 'literal') return value
  if (type === 'array') return []
  if (type === 'union' && Array.isArray(value)) return sampleOf(value[0], ids)
  if (type === 'object') {
    return Object.fromEntries(Object.entries(fieldsOf(value)).map(([key, field]) => [key, sampleOf(fieldsOf(field).fieldType, ids)]))
  }
  return idSample(type === 'id' ? tableName : undefined, ids)
}

function idSample(tableName: unknown, ids: Record<string, string>): string {
  const id = typeof tableName === 'string' ? ids[tableName] : undefined
  if (!id) throw new Error(`Add a sample value for this validator (table ${String(tableName)}) to the test.`)
  return id
}

function sampleArgs(fn: object, ids: Record<string, string>): Record<string, unknown> {
  const exportArgs: unknown = Reflect.get(fn, 'exportArgs')
  if (typeof exportArgs !== 'function') return {}
  const json: unknown = JSON.parse(String(exportArgs.call(fn)))
  return fieldsOf(sampleOf(json, ids))
}

function setup() {
  const t = convexTest(schema, modules)
  t.registerComponent('betterAuth', authSchema, authModules)
  return t
}

type T = ReturnType<typeof setup>
type Caller = Pick<T, 'query' | 'mutation' | 'action'>

async function sessionFor(t: T, userId: string, token: string) {
  const now = Date.now()
  const session = await t.run((ctx) =>
    ctx.runMutation(components.betterAuth.adapter.create, {
      input: { model: 'session', data: { expiresAt: now + 3_600_000, token, createdAt: now, updatedAt: now, userId } },
    }),
  )
  return t.withIdentity({ subject: userId, sessionId: session._id })
}

async function callers(t: T) {
  const admin = await t.mutation(internal.users.bootstrap.createFirstAdmin, {
    email: 'ada@studio.test',
    name: 'Ada Admin',
    password: 'a-long-test-password',
  })
  const now = Date.now()
  const user = await t.run((ctx) =>
    ctx.runMutation(components.betterAuth.adapter.create, {
      input: {
        model: 'user',
        data: { email: 'una@studio.test', name: 'Una User', emailVerified: true, role: 'user', createdAt: now, updatedAt: now },
      },
    }),
  )
  return { anonymous: t, user: await sessionFor(t, user._id, 'user-token'), admin: await sessionFor(t, admin.id, 'admin-token') }
}

async function sampleIds(t: T): Promise<Record<string, string>> {
  return await t.run(async (ctx) => {
    const personas = await ctx.db.insert('personas', {
      name: 'Sample',
      gender: 'female',
      homeCity: 'Madrid',
      origin: 'Spain',
      birthday: '1990-01-01',
      createdBy: 'nobody',
    })
    const channels = await ctx.db.insert('channels', {
      personaId: personas,
      platform: 'instagram',
      handle: 'sample',
      mailAddress: 'sample@creators.perfect-genlabs.com',
      status: 'setup',
    })
    return { personas, channels }
  })
}

async function errorCode(caller: Caller, found: Found, args: Record<string, unknown>): Promise<string> {
  try {
    if (found.kind === 'query') await caller.query(makeFunctionReference<'query', Args>(found.name), args)
    else if (found.kind === 'mutation') await caller.mutation(makeFunctionReference<'mutation', Args>(found.name), args)
    else await caller.action(makeFunctionReference<'action', Args>(found.name), args)
    return 'OK'
  } catch (error) {
    const text = `${error instanceof Error ? error.message : String(error)} ${JSON.stringify(Reflect.get(Object(error), 'data') ?? '')}`
    return /UNAUTHENTICATED|FORBIDDEN|DISABLED/.exec(text)?.[0] ?? `OTHER ${text}`
  }
}

function flagsAnswer(off: FlagName | null) {
  return vi.fn(async (input: Parameters<typeof fetch>[0]) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    if (url !== POSTHOG_FLAGS_URL) return new Response('{}', { status: 503 })
    const flags = Object.fromEntries(FLAG_NAMES.map((name) => [name, { enabled: name !== off }]))
    return new Response(JSON.stringify({ flags }), { status: 200 })
  })
}

async function observe(found: Found[]): Promise<Map<string, Rule>> {
  const observed = new Map<string, Rule>()
  for (const entry of found) {
    const t = setup()
    const { anonymous, user, admin } = await callers(t)
    const args = sampleArgs(entry.fn, await sampleIds(t))
    vi.stubGlobal('fetch', flagsAnswer(null))
    const asAnonymous = await errorCode(anonymous, entry, args)
    if (asAnonymous !== 'UNAUTHENTICATED') throw new Error(`${entry.name} answers a signed-out caller with ${asAnonymous}.`)
    const asUser = await errorCode(user, entry, args)
    let flag: FlagName | 'none' = 'none'
    for (const name of FLAG_NAMES) {
      vi.stubGlobal('fetch', flagsAnswer(name))
      if ((await errorCode(admin, entry, args)) === 'DISABLED') flag = name
    }
    observed.set(entry.name, { kind: entry.kind, who: asUser === 'FORBIDDEN' ? 'admin' : 'signed-in', flag })
  }
  return observed
}

describe('authorization of the public Convex functions (docs/authorization.md)', () => {
  let found: Found[] = []
  let observed = new Map<string, Rule>()
  const rules = documentedRules(authorizationDoc)

  beforeAll(async () => {
    vi.spyOn(console, 'info').mockImplementation(() => undefined)
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    vi.stubEnv('POSTHOG_PROJECT_TOKEN', 'test-token')
    found = await publicFunctions(modules)
    observed = await observe(found)
  }, 60_000)

  afterAll(() => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('finds the public functions', () => {
    expect(found.map(({ name }) => name)).toContain('personas/channelSecrets:revealPassword')
    expect(found.map(({ name }) => name)).not.toContain('personas/channelSecrets:passwordOf')
  })

  it('has a documented rule for each public function', () => {
    expect(undocumented(found, rules)).toEqual([])
  })

  it('refuses a signed-out caller and matches each documented role and kill switch', () => {
    expect(differences(observed, rules)).toEqual([])
  })

  it('canary: fails for a new public function without a documented rule', async () => {
    const canary = makeBuilders<'personas'>().query({ args: {}, handler: async () => null })
    const withCanary = await publicFunctions({ ...modules, './canary.ts': async () => ({ undocumented: canary }) })
    expect(undocumented(withCanary, rules)).toEqual(['canary:undocumented'])
  })

  it('canary: fails when a documented role is not the enforced role', () => {
    const weaker = new Map(rules)
    weaker.set('personas/channelSecrets:revealPassword', { kind: 'action', who: 'signed-in', flag: 'none' })
    expect(differences(observed, weaker)).toEqual([
      'personas/channelSecrets:revealPassword: documented {"kind":"action","who":"signed-in","flag":"none"}, observed {"kind":"action","who":"admin","flag":"none"}',
    ])
  })
})
