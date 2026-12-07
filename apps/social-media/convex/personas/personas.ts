import { v } from 'convex/values'

import { internal } from '../_generated/api'
import { appError } from '../shared/errors'
import { personasMutation, personasQuery } from './builders'
import { isValidBirthday } from './domain/birthday'
import { isValidHandle, mailAddressFor, toHandle } from './domain/handle'
import { genderValidator } from './tables'

const personaFields = {
  name: v.string(),
  gender: genderValidator,
  homeCity: v.string(),
  origin: v.string(),
  birthday: v.string(),
  handle: v.string(),
}

type PersonaInput = { name: string; homeCity: string; origin: string; birthday: string; handle: string }

/* Trims the text fields and checks them. Throws INVALID for an empty field, a bad birthday or a bad handle. */
function cleanPersona(args: PersonaInput) {
  const name = args.name.trim()
  const homeCity = args.homeCity.trim()
  const origin = args.origin.trim()
  const handle = toHandle(args.handle)
  if (!name || !homeCity || !origin) {
    throw appError('INVALID', 'Name, home city and origin are required.')
  }
  const birthday = args.birthday.trim()
  if (!isValidBirthday(birthday, new Date(Date.now()))) {
    throw appError('INVALID', `"${args.birthday}" is not a birthday of an adult (YYYY-MM-DD, age 18 to 80).`)
  }
  if (!isValidHandle(handle)) {
    throw appError('INVALID', `"${args.handle}" is not a valid Instagram handle.`)
  }
  return { name, homeCity, origin, birthday, handle }
}

/* Makes a Persona and its Instagram Channel in the "setup" state. `api.personas.personas.create` */
export const create = personasMutation({
  args: personaFields,
  handler: async (ctx, args) => {
    const { name, homeCity, origin, birthday, handle } = cleanPersona(args)
    const taken = await ctx.db
      .query('channels')
      .withIndex('by_platform_and_handle', (q) => q.eq('platform', 'instagram').eq('handle', handle))
      .unique()
    if (taken) {
      throw appError('ALREADY_DONE', `The handle @${handle} already belongs to a Channel.`)
    }
    const personaId = await ctx.db.insert('personas', { name, gender: args.gender, homeCity, origin, birthday, createdBy: ctx.user.id })
    const mailAddress = mailAddressFor(handle)
    const channelId = await ctx.db.insert('channels', { personaId, platform: 'instagram', handle, mailAddress, status: 'setup' })
    ctx.event.enrich({ persona: { id: personaId }, channel: { id: channelId } })
    await ctx.scheduler.runAfter(0, internal.personas.channelSecrets.issuePassword, { channelId })
    return { personaId, channelId, handle, mailAddress }
  },
})

/* Changes a Persona and the handle of its Instagram Channel. A new handle also gives a new mail address.
   `api.personas.personas.update` */
export const update = personasMutation({
  args: { personaId: v.id('personas'), ...personaFields },
  handler: async (ctx, args) => {
    const { name, homeCity, origin, birthday, handle } = cleanPersona(args)
    const persona = await ctx.db.get('personas', args.personaId)
    if (!persona) {
      throw appError('INVALID', 'This Persona does not exist.')
    }
    const channel = await ctx.db
      .query('channels')
      .withIndex('by_personaId', (q) => q.eq('personaId', args.personaId))
      .first()
    const taken = await ctx.db
      .query('channels')
      .withIndex('by_platform_and_handle', (q) => q.eq('platform', 'instagram').eq('handle', handle))
      .unique()
    if (taken && taken.personaId !== args.personaId) {
      throw appError('ALREADY_DONE', `The handle @${handle} already belongs to a Channel.`)
    }
    ctx.event.enrich({ persona: { id: args.personaId } })
    await ctx.db.patch('personas', args.personaId, { name, gender: args.gender, homeCity, origin, birthday })
    const mailAddress = mailAddressFor(handle)
    let channelId = channel?._id
    if (channelId) {
      await ctx.db.patch('channels', channelId, { handle, mailAddress })
    } else {
      channelId = await ctx.db.insert('channels', {
        personaId: args.personaId,
        platform: 'instagram',
        handle,
        mailAddress,
        status: 'setup',
      })
    }
    // A Persona made before passwords existed gets one now. The action does nothing when the Channel has one.
    if (!channel?.password) {
      await ctx.scheduler.runAfter(0, internal.personas.channelSecrets.issuePassword, { channelId })
    }
    return { handle, mailAddress }
  },
})

/* Deletes a Persona and all of its Channels. `api.personas.personas.remove` */
export const remove = personasMutation({
  args: { personaId: v.id('personas') },
  handler: async (ctx, args) => {
    ctx.event.enrich({ persona: { id: args.personaId } })
    const persona = await ctx.db.get('personas', args.personaId)
    if (!persona) {
      return null
    }
    for await (const channel of ctx.db.query('channels').withIndex('by_personaId', (q) => q.eq('personaId', args.personaId))) {
      for await (const token of ctx.db.query('channelTokens').withIndex('by_channelId', (q) => q.eq('channelId', channel._id))) {
        await ctx.db.delete('channelTokens', token._id)
      }
      for await (const state of ctx.db.query('oauthStates').withIndex('by_channelId', (q) => q.eq('channelId', channel._id))) {
        await ctx.db.delete('oauthStates', state._id)
      }
      await ctx.db.delete('channels', channel._id)
    }
    await ctx.db.delete('personas', args.personaId)
    return null
  },
})

/* The newest Personas, each with its Instagram Channel. `api.personas.personas.list` */
export const list = personasQuery({
  args: {},
  handler: async (ctx) => {
    const personas = await ctx.db.query('personas').order('desc').take(100)
    return Promise.all(
      personas.map(async (persona) => {
        const channel = await ctx.db
          .query('channels')
          .withIndex('by_personaId', (q) => q.eq('personaId', persona._id))
          .first()
        const token = channel
          ? await ctx.db
              .query('channelTokens')
              .withIndex('by_channelId', (q) => q.eq('channelId', channel._id))
              .first()
          : null
        return {
          id: persona._id,
          name: persona.name,
          gender: persona.gender,
          homeCity: persona.homeCity,
          origin: persona.origin,
          birthday: persona.birthday ?? null,
          channel: channel
            ? {
                handle: channel.handle,
                mailAddress: channel.mailAddress,
                status: channel.status,
                hasPassword: channel.password !== undefined,
                isConnected: token !== null,
              }
            : null,
        }
      }),
    )
  },
})

/* A person confirms that they created the Instagram account of the Persona. `api.personas.personas.markAccountCreated` */
export const markAccountCreated = personasMutation({
  args: { personaId: v.id('personas') },
  handler: async (ctx, args) => {
    ctx.event.enrich({ persona: { id: args.personaId } })
    const channel = await ctx.db
      .query('channels')
      .withIndex('by_personaId', (q) => q.eq('personaId', args.personaId))
      .first()
    if (!channel) {
      throw appError('INVALID', 'This Persona has no Channel.')
    }
    if (channel.status === 'setup') {
      await ctx.db.patch('channels', channel._id, { status: 'account_created' })
    }
    return null
  },
})

/* Saves the user name that the Instagram sign-up form sent, when Instagram changed it (for example, when the name was
   taken). The mail address stays: the account uses the address that the form sent. `api.personas.personas.setSentHandle` */
export const setSentHandle = personasMutation({
  args: { personaId: v.id('personas'), handle: v.string() },
  handler: async (ctx, args) => {
    ctx.event.enrich({ persona: { id: args.personaId } })
    const handle = toHandle(args.handle)
    if (!isValidHandle(handle)) {
      throw appError('INVALID', `"${args.handle}" is not a valid Instagram handle.`)
    }
    const channel = await ctx.db
      .query('channels')
      .withIndex('by_personaId', (q) => q.eq('personaId', args.personaId))
      .first()
    if (!channel) {
      throw appError('INVALID', 'This Persona has no Channel.')
    }
    if (channel.handle === handle) {
      return null
    }
    const taken = await ctx.db
      .query('channels')
      .withIndex('by_platform_and_handle', (q) => q.eq('platform', 'instagram').eq('handle', handle))
      .unique()
    if (taken) {
      throw appError('ALREADY_DONE', `The handle @${handle} already belongs to a Channel.`)
    }
    await ctx.db.patch('channels', channel._id, { handle })
    return null
  },
})
