import { v } from 'convex/values'

import type { Id } from '../_generated/dataModel'
import { appError } from '../shared/errors'
import { personasInternalMutation, personasMutation } from './builders'
import { stateProblem, type StateProblem } from './domain/metaOAuth'
import { secretBoxValidator } from './tables'

export const saveState = personasInternalMutation({
  args: { stateHash: v.string(), userId: v.string(), sessionId: v.string(), channelId: v.id('channels'), expiresAt: v.number() },
  handler: async (ctx, args) => {
    ctx.event.enrich({ channel: { id: args.channelId } })
    const now = Date.now()
    for await (const old of ctx.db.query('oauthStates').withIndex('by_userId', (q) => q.eq('userId', args.userId))) {
      if (old.expiresAt <= now) await ctx.db.delete('oauthStates', old._id)
    }
    await ctx.db.insert('oauthStates', args)
    return null
  },
})

export const consumeState = personasInternalMutation({
  args: { stateHash: v.string(), userId: v.string(), sessionId: v.string() },
  handler: async (
    ctx,
    args,
  ): Promise<{ problem: StateProblem } | { problem: null; channelId: Id<'channels'>; personaId: Id<'personas'> }> => {
    const stored = await ctx.db
      .query('oauthStates')
      .withIndex('by_stateHash', (q) => q.eq('stateHash', args.stateHash))
      .unique()
    if (stored) await ctx.db.delete('oauthStates', stored._id)
    const problem = stateProblem(stored, { userId: args.userId, sessionId: args.sessionId }, Date.now())
    if (problem !== null || !stored) return { problem: problem ?? 'unknown' }
    const channel = await ctx.db.get('channels', stored.channelId)
    if (!channel) return { problem: 'unknown' }
    return { problem: null, channelId: channel._id, personaId: channel.personaId }
  },
})

export const saveToken = personasInternalMutation({
  args: { channelId: v.id('channels'), token: secretBoxValidator, instagramAccountIds: v.array(v.string()), connectedBy: v.string() },
  handler: async (ctx, args) => {
    ctx.event.enrich({ channel: { id: args.channelId } })
    const channel = await ctx.db.get('channels', args.channelId)
    if (!channel) throw appError('INVALID', 'This Channel does not exist.')
    for await (const old of ctx.db.query('channelTokens').withIndex('by_channelId', (q) => q.eq('channelId', args.channelId))) {
      await ctx.db.delete('channelTokens', old._id)
    }
    await ctx.db.insert('channelTokens', { ...args, connectedAt: Date.now() })
    return null
  },
})

export const disconnect = personasMutation({
  role: 'admin',
  args: { personaId: v.id('personas') },
  handler: async (ctx, args) => {
    ctx.event.enrich({ persona: { id: args.personaId }, meta_connect: { step: 'disconnect' } })
    const channel = await ctx.db
      .query('channels')
      .withIndex('by_personaId', (q) => q.eq('personaId', args.personaId))
      .first()
    if (!channel) throw appError('INVALID', 'This Persona has no Channel.')
    ctx.event.enrich({ channel: { id: channel._id } })
    for await (const token of ctx.db.query('channelTokens').withIndex('by_channelId', (q) => q.eq('channelId', channel._id))) {
      await ctx.db.delete('channelTokens', token._id)
    }
    return null
  },
})
