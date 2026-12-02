import { v } from 'convex/values'

import { internal } from '../_generated/api'
import { config } from '../shared/builders'
import { appError } from '../shared/errors'
import { MailError, recentMailTo } from './adapters/jmap'
import { personasAction } from './builders'
import { findInstagramCode, type FoundCode } from './domain/instagramCode'

const MAILS_TO_READ = 10

/* The newest Instagram confirmation code in the Persona inbox, or null. Only for admins, because the code gives access
   to the account. `api.personas.inboxActions.latestInstagramCode` */
export const latestInstagramCode = personasAction({
  role: 'admin',
  flag: 'instagram-code-read',
  args: { personaId: v.id('personas') },
  handler: async (ctx, args): Promise<FoundCode | null> => {
    ctx.event.enrich({ persona: { id: args.personaId } })
    const channel = await ctx.runQuery(internal.personas.channelSecrets.channelOf, { personaId: args.personaId })
    if (!channel) throw appError('INVALID', 'This Persona has no Channel.')
    try {
      const found = findInstagramCode(await recentMailTo(config.mailApiKey, channel.mailAddress, MAILS_TO_READ))
      ctx.event.enrich({ channel: { id: channel.id }, instagram_code: { found: found !== null } })
      return found
    } catch (error) {
      if (error instanceof MailError) throw appError('PROVIDER_FAILED', error.message)
      throw error
    }
  },
})
