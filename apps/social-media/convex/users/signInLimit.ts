import { v } from 'convex/values'

import { components } from '../_generated/api'
import { EMAIL_SIGN_IN_LIMIT } from '../shared/passwords'
import { usersInternalMutation } from './builders'

export const consume = usersInternalMutation({
  args: { key: v.string() },
  handler: async (ctx, { key }) => {
    const now = Date.now()
    const where: Array<{ field: 'key'; value: string }> = [{ field: 'key', value: key }]
    const row = await ctx.runQuery(components.betterAuth.adapter.findOne, { model: 'rateLimit', where })
    if (!row) {
      await ctx.runMutation(components.betterAuth.adapter.create, {
        input: { model: 'rateLimit', data: { key, count: 1, lastRequest: now } },
      })
      return true
    }
    const fresh = now - Number(row.lastRequest) >= EMAIL_SIGN_IN_LIMIT.window * 1000
    if (!fresh && Number(row.count) >= EMAIL_SIGN_IN_LIMIT.max) return false
    const count = fresh ? 1 : Number(row.count) + 1
    await ctx.runMutation(components.betterAuth.adapter.updateOne, {
      input: { model: 'rateLimit', where, update: { count, lastRequest: now } },
    })
    return true
  },
})

export const reset = usersInternalMutation({
  args: { key: v.string() },
  handler: async (ctx, { key }) => {
    await ctx.runMutation(components.betterAuth.adapter.deleteOne, { input: { model: 'rateLimit', where: [{ field: 'key', value: key }] } })
  },
})
