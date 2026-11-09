import { convexTest } from 'convex-test'
import { describe, expect, it } from 'vitest'

import { api, internal } from '../_generated/api'
import authSchema from '../betterAuth/schema'
import schema from '../schema'
import { authModules, modules } from '../test.setup'

function setup() {
  const t = convexTest(schema, modules)
  t.registerComponent('betterAuth', authSchema, authModules)
  return t
}

const admin = { email: 'Ada@Studio.test', name: 'Ada Admin', password: 'a-long-test-password' }

describe('createFirstAdmin', () => {
  it('creates the first admin, with the email in lower case', async () => {
    const t = setup()
    const created = await t.mutation(internal.users.bootstrap.createFirstAdmin, admin)
    expect(created.email).toBe('ada@studio.test')
  })

  it('refuses to run when a user exists', async () => {
    const t = setup()
    await t.mutation(internal.users.bootstrap.createFirstAdmin, admin)
    await expect(t.mutation(internal.users.bootstrap.createFirstAdmin, { ...admin, email: 'second@studio.test' })).rejects.toThrow(
      /ALREADY_DONE/,
    )
  })
})

describe('users.me.get', () => {
  it('refuses a signed-out caller', async () => {
    const t = setup()
    await expect(t.query(api.users.me.get, {})).rejects.toThrow(/UNAUTHENTICATED/)
  })
})
