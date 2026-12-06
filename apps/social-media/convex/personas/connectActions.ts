import type { Auth } from 'convex/server'
import { v } from 'convex/values'

import { internal } from '../_generated/api'
import type { Id } from '../_generated/dataModel'
import { config } from '../shared/builders'
import { appError } from '../shared/errors'
import { readField } from '../shared/fields'
import { assignedInstagramAccounts, exchangeCode, MetaError } from './adapters/meta'
import { personasAction } from './builders'
import { authorizationUrl, hashState, newState, STATE_TTL_MS, tokenAdditionalData, type StateOwner } from './domain/metaOAuth'
import { encryptSecret } from './domain/secretBox'
import { channelKeyring } from './keyring'

const MAX_STATE_LENGTH = 64
const MAX_CODE_LENGTH = 4096

async function sessionOwner(ctx: { auth: Auth }, userId: string): Promise<StateOwner> {
  const identity = await ctx.auth.getUserIdentity()
  const sessionId = identity ? readField(identity, 'sessionId') : undefined
  if (typeof sessionId !== 'string' || sessionId === '') throw appError('UNAUTHENTICATED', 'Sign in again.')
  return { userId, sessionId }
}

export const start = personasAction({
  role: 'admin',
  flag: 'instagram-connect',
  args: { personaId: v.id('personas') },
  handler: async (ctx, args): Promise<string> => {
    ctx.event.enrich({ persona: { id: args.personaId }, meta_connect: { step: 'start' } })
    const channel = await ctx.runQuery(internal.personas.channelSecrets.channelOf, { personaId: args.personaId })
    if (!channel) throw appError('INVALID', 'This Persona has no Channel.')
    ctx.event.enrich({ channel: { id: channel.id } })
    const app = config.metaApp
    const owner = await sessionOwner(ctx, ctx.user.id)
    const state = newState()
    await ctx.runMutation(internal.personas.channelTokens.saveState, {
      stateHash: await hashState(state),
      ...owner,
      channelId: channel.id,
      expiresAt: Date.now() + STATE_TTL_MS,
    })
    return authorizationUrl(app, state)
  },
})

export const complete = personasAction({
  role: 'admin',
  flag: 'instagram-connect',
  args: { state: v.string(), code: v.string() },
  handler: async (ctx, args): Promise<{ personaId: Id<'personas'> }> => {
    ctx.event.enrich({ meta_connect: { step: 'complete' } })
    if (args.state.length > MAX_STATE_LENGTH || args.code.length > MAX_CODE_LENGTH || args.code === '') {
      throw appError('INVALID', 'The Meta answer is not valid.')
    }
    const owner = await sessionOwner(ctx, ctx.user.id)
    const used = await ctx.runMutation(internal.personas.channelTokens.consumeState, { stateHash: await hashState(args.state), ...owner })
    if (used.problem !== null) {
      ctx.event.enrich({ meta_connect: { step: 'complete', state_problem: used.problem } })
      throw appError('INVALID', 'This Meta sign-in did not start in this session, or it expired.')
    }
    ctx.event.enrich({ persona: { id: used.personaId }, channel: { id: used.channelId } })
    const app = config.metaApp
    const keyring = channelKeyring()
    try {
      const token = await exchangeCode(app, args.code)
      const instagramAccountIds = await assignedInstagramAccounts(token)
      const box = await encryptSecret(token, keyring, tokenAdditionalData(used.channelId))
      await ctx.runMutation(internal.personas.channelTokens.saveToken, {
        channelId: used.channelId,
        token: box,
        instagramAccountIds,
        connectedBy: ctx.user.id,
      })
      ctx.event.enrich({ meta_connect: { step: 'complete', instagram_accounts: instagramAccountIds.length } })
      return { personaId: used.personaId }
    } catch (error) {
      if (error instanceof MetaError) throw appError('PROVIDER_FAILED', error.message)
      throw error
    }
  },
})
