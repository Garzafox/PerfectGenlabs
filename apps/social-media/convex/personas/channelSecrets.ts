import { v } from 'convex/values'

import { internal } from '../_generated/api'
import type { Id } from '../_generated/dataModel'
import { config } from '../shared/builders'
import { appError } from '../shared/errors'
import { personasAction, personasInternalAction, personasInternalMutation, personasInternalQuery } from './builders'
import { decryptSecret, encryptSecret, generatePassword, type SecretBox } from './domain/secretBox'
import { secretBoxValidator } from './tables'

/* The Instagram password of each Channel. Generation and encryption run in actions, because only actions have real
   randomness. The Channel ID is the additional data of the encryption. */

/* Gives a Channel a new encrypted password, if it has none. The create and update mutations schedule it.
   `internal.personas.channelSecrets.issuePassword` */
export const issuePassword = personasInternalAction({
  args: { channelId: v.id('channels') },
  handler: async (ctx, args): Promise<null> => {
    ctx.event.enrich({ channel: { id: args.channelId } })
    const existing = await ctx.runQuery(internal.personas.channelSecrets.passwordOf, { channelId: args.channelId })
    if (existing !== null) return null
    const box = await encryptSecret(generatePassword(), config.channelSecretKey, args.channelId)
    await ctx.runMutation(internal.personas.channelSecrets.savePassword, { channelId: args.channelId, password: box })
    return null
  },
})

/* The encrypted password of a Channel, or null. Throws for a Channel that does not exist.
   `internal.personas.channelSecrets.passwordOf` */
export const passwordOf = personasInternalQuery({
  args: { channelId: v.id('channels') },
  handler: async (ctx, args): Promise<SecretBox | null> => {
    const channel = await ctx.db.get('channels', args.channelId)
    if (!channel) throw appError('INVALID', 'This Channel does not exist.')
    return channel.password ?? null
  },
})

/* Saves an encrypted password. It never replaces a password, so two runs of issuePassword cannot change it.
   `internal.personas.channelSecrets.savePassword` */
export const savePassword = personasInternalMutation({
  args: { channelId: v.id('channels'), password: secretBoxValidator },
  handler: async (ctx, args) => {
    ctx.event.enrich({ channel: { id: args.channelId } })
    const channel = await ctx.db.get('channels', args.channelId)
    if (channel && !channel.password) {
      await ctx.db.patch('channels', args.channelId, { password: args.password })
    }
    return null
  },
})

/* The Instagram Channel of a Persona, for revealPassword. `internal.personas.channelSecrets.channelOf` */
export const channelOf = personasInternalQuery({
  args: { personaId: v.id('personas') },
  handler: async (ctx, args): Promise<{ id: Id<'channels'>; mailAddress: string; password: SecretBox | null } | null> => {
    const channel = await ctx.db
      .query('channels')
      .withIndex('by_personaId', (q) => q.eq('personaId', args.personaId))
      .first()
    return channel ? { id: channel._id, mailAddress: channel.mailAddress, password: channel.password ?? null } : null
  },
})

/* The plain Instagram password of a Persona's Channel. Only for admins. `api.personas.channelSecrets.revealPassword` */
export const revealPassword = personasAction({
  role: 'admin',
  args: { personaId: v.id('personas') },
  handler: async (ctx, args): Promise<string> => {
    ctx.event.enrich({ persona: { id: args.personaId } })
    const channel = await ctx.runQuery(internal.personas.channelSecrets.channelOf, { personaId: args.personaId })
    if (!channel?.password) {
      throw appError('INVALID', 'This Persona has no Channel password yet.')
    }
    return decryptSecret(channel.password, config.channelSecretKey, channel.id)
  },
})
