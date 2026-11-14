import { defineTable } from 'convex/server'
import { v } from 'convex/values'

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
    createdBy: v.string(),
  }),
  channels: defineTable({
    personaId: v.id('personas'),
    platform: v.literal('instagram'),
    handle: v.string(),
    /* The Persona mail address. The catch-all sends it to the inbox mailbox, so nobody creates it. */
    mailAddress: v.string(),
    status: v.literal('setup'),
  })
    .index('by_platform_and_handle', ['platform', 'handle'])
    .index('by_personaId', ['personaId']),
}
