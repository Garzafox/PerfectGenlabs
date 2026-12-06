import { defineTable } from 'convex/server'
import { v } from 'convex/values'

export const secretBoxValidator = v.object({ ciphertext: v.string(), iv: v.string(), keyVersion: v.number() })

export const channelStatusValidator = v.union(v.literal('setup'), v.literal('account_created'))

export const genderValidator = v.union(v.literal('female'), v.literal('male'))

/* A Persona and its Channels. A Channel lives in this context until it needs its own (setup steps, tokens). */
export const personasTables = {
  personas: defineTable({
    name: v.string(),
    gender: genderValidator,
    /* The city where the Persona lives, for example "Monterrey, Nuevo León". Not a Location (CONTEXT.md). */
    homeCity: v.string(),
    /* Nationality or background, for example "mexicana" or "coreana, vive en México desde hace 5 años". */
    origin: v.string(),
    /* ISO date (YYYY-MM-DD). Instagram asks for it at sign-up. Optional only for Personas made before it existed. */
    birthday: v.optional(v.string()),
    createdBy: v.string(),
  }),
  channels: defineTable({
    personaId: v.id('personas'),
    platform: v.literal('instagram'),
    handle: v.string(),
    /* The Persona mail address. The catch-all sends it to the inbox mailbox, so nobody creates it. */
    mailAddress: v.string(),
    /* setup: the Instagram account does not exist yet. account_created: a person created it on Instagram. */
    status: channelStatusValidator,
    /* The Instagram password, encrypted (domain/secretBox.ts). An action sets it after the Channel is made. */
    password: v.optional(secretBoxValidator),
  })
    .index('by_platform_and_handle', ['platform', 'handle'])
    .index('by_personaId', ['personaId']),
  channelTokens: defineTable({
    channelId: v.id('channels'),
    token: secretBoxValidator,
    instagramAccountIds: v.array(v.string()),
    connectedBy: v.string(),
    connectedAt: v.number(),
  }).index('by_channelId', ['channelId']),
  oauthStates: defineTable({
    stateHash: v.string(),
    userId: v.string(),
    sessionId: v.string(),
    channelId: v.id('channels'),
    expiresAt: v.number(),
  })
    .index('by_stateHash', ['stateHash'])
    .index('by_userId', ['userId'])
    .index('by_channelId', ['channelId']),
}
