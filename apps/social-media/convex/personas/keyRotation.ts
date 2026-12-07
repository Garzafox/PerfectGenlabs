import { v } from 'convex/values'

import { internal } from '../_generated/api'
import type { Id } from '../_generated/dataModel'
import { personasInternalAction, personasInternalMutation, personasInternalQuery } from './builders'
import { tokenAdditionalData } from './domain/metaOAuth'
import { reencryptSecret, type SecretBox } from './domain/secretBox'
import { channelKeyring } from './keyring'
import { secretBoxValidator } from './tables'

const BATCH = 50

type StaleSecrets = {
  passwords: { channelId: Id<'channels'>; box: SecretBox }[]
  tokens: { tokenId: Id<'channelTokens'>; channelId: Id<'channels'>; box: SecretBox }[]
}

export const staleSecrets = personasInternalQuery({
  args: { currentVersion: v.number(), limit: v.number() },
  handler: async (ctx, args): Promise<StaleSecrets> => {
    const found: StaleSecrets = { passwords: [], tokens: [] }
    const isFull = () => found.passwords.length + found.tokens.length >= args.limit
    for await (const channel of ctx.db.query('channels')) {
      if (isFull()) return found
      if (channel.password && channel.password.keyVersion !== args.currentVersion) {
        found.passwords.push({ channelId: channel._id, box: channel.password })
      }
    }
    for await (const row of ctx.db.query('channelTokens')) {
      if (isFull()) return found
      if (row.token.keyVersion !== args.currentVersion) {
        found.tokens.push({ tokenId: row._id, channelId: row.channelId, box: row.token })
      }
    }
    return found
  },
})

export const replacePassword = personasInternalMutation({
  args: { channelId: v.id('channels'), expected: v.string(), box: secretBoxValidator },
  handler: async (ctx, args) => {
    const channel = await ctx.db.get('channels', args.channelId)
    if (channel?.password?.ciphertext === args.expected) await ctx.db.patch('channels', args.channelId, { password: args.box })
    return null
  },
})

export const replaceToken = personasInternalMutation({
  args: { tokenId: v.id('channelTokens'), expected: v.string(), box: secretBoxValidator },
  handler: async (ctx, args) => {
    const row = await ctx.db.get('channelTokens', args.tokenId)
    if (row?.token.ciphertext === args.expected) await ctx.db.patch('channelTokens', args.tokenId, { token: args.box })
    return null
  },
})

export const rotateKeys = personasInternalAction({
  args: {},
  handler: async (ctx): Promise<{ reencrypted: number; more: boolean }> => {
    const keyring = channelKeyring()
    const stale = await ctx.runQuery(internal.personas.keyRotation.staleSecrets, { currentVersion: keyring.current.version, limit: BATCH })
    for (const { channelId, box } of stale.passwords) {
      const next = await reencryptSecret(box, keyring, channelId)
      await ctx.runMutation(internal.personas.keyRotation.replacePassword, { channelId, expected: box.ciphertext, box: next })
    }
    for (const { tokenId, channelId, box } of stale.tokens) {
      const next = await reencryptSecret(box, keyring, tokenAdditionalData(channelId))
      await ctx.runMutation(internal.personas.keyRotation.replaceToken, { tokenId, expected: box.ciphertext, box: next })
    }
    const reencrypted = stale.passwords.length + stale.tokens.length
    const more = reencrypted >= BATCH
    if (more) await ctx.scheduler.runAfter(0, internal.personas.keyRotation.rotateKeys, {})
    ctx.event.enrich({ key_rotation: { reencrypted, more } })
    return { reencrypted, more }
  },
})
