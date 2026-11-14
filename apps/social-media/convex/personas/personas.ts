import { v } from 'convex/values'

import { appError } from '../shared/errors'
import { personasMutation, personasQuery } from './builders'
import { isValidHandle, mailAddressFor, toHandle } from './domain/handle'
import { genderValidator } from './tables'

/* Makes a Persona and its Instagram Channel in the "setup" state. `api.personas.personas.create` */
export const create = personasMutation({
  args: { name: v.string(), gender: genderValidator, homeCity: v.string(), origin: v.string(), handle: v.string() },
  handler: async (ctx, args) => {
    const name = args.name.trim()
    const homeCity = args.homeCity.trim()
    const origin = args.origin.trim()
    const handle = toHandle(args.handle)
    if (!name || !homeCity || !origin) {
      throw appError('INVALID', 'Name, home city and origin are required.')
    }
    if (!isValidHandle(handle)) {
      throw appError('INVALID', `"${args.handle}" is not a valid Instagram handle.`)
    }
    const taken = await ctx.db
      .query('channels')
      .withIndex('by_platform_and_handle', (q) => q.eq('platform', 'instagram').eq('handle', handle))
      .unique()
    if (taken) {
      throw appError('ALREADY_DONE', `The handle @${handle} already belongs to a Channel.`)
    }
    const personaId = await ctx.db.insert('personas', { name, gender: args.gender, homeCity, origin, createdBy: ctx.user.id })
    const mailAddress = mailAddressFor(handle)
    const channelId = await ctx.db.insert('channels', { personaId, platform: 'instagram', handle, mailAddress, status: 'setup' })
    return { personaId, channelId, handle, mailAddress }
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
        return {
          id: persona._id,
          name: persona.name,
          homeCity: persona.homeCity,
          origin: persona.origin,
          channel: channel ? { handle: channel.handle, mailAddress: channel.mailAddress, status: channel.status } : null,
        }
      }),
    )
  },
})
