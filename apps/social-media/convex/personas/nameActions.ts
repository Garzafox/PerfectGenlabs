import { v } from 'convex/values'

import { appError } from '../shared/errors'
import { config } from '../shared/builders'
import { chatJson, ProviderError } from './adapters/openRouter'
import { personasAction } from './builders'
import { cleanSuggestions, type NameSuggestion } from './domain/suggestions'
import { genderValidator } from './tables'

const MODEL = 'anthropic/claude-haiku-5.5'
const COUNT = 5

const SYSTEM = `You suggest names for a new virtual persona that a company runs on Instagram.
Each suggestion is a full name that a real person with the given origin, living in the given home city, could have,
and an Instagram handle for it.
Rules:
- Names must sound natural for that origin and place. For an immigrant, use names that fit the origin; a local
  nickname is fine if it is common.
- Do not use names of famous people or of well-known influencers.
- Handles: lowercase, 5 to 20 characters, only a-z, 0-9, "." and "_", based on the name. No digits unless needed.
- Make the ${COUNT} suggestions different from each other.`

const SCHEMA = {
  type: 'object',
  properties: {
    suggestions: {
      type: 'array',
      items: {
        type: 'object',
        properties: { name: { type: 'string' }, handle: { type: 'string' } },
        required: ['name', 'handle'],
        additionalProperties: false,
      },
    },
  },
  required: ['suggestions'],
  additionalProperties: false,
}

/* Name suggestions for a new Persona, from the gender, home city and origin. `api.personas.nameActions.suggest` */
export const suggest = personasAction({
  flag: 'name-suggestions',
  args: { gender: genderValidator, homeCity: v.string(), origin: v.string() },
  handler: async (ctx, args): Promise<NameSuggestion[]> => {
    const homeCity = args.homeCity.trim()
    const origin = args.origin.trim()
    if (!homeCity || !origin) {
      throw appError('INVALID', 'Home city and origin are required.')
    }
    let answer: unknown
    try {
      answer = await chatJson({
        apiKey: config.openRouterApiKey,
        model: MODEL,
        system: SYSTEM,
        user: `Gender: ${args.gender === 'female' ? 'woman' : 'man'}\nHome city: ${homeCity}\nOrigin: ${origin}\nGive ${COUNT} suggestions.`,
        schemaName: 'name_suggestions',
        schema: SCHEMA,
      })
    } catch (error) {
      if (error instanceof ProviderError) {
        throw appError('PROVIDER_FAILED', error.message)
      }
      throw error
    }
    const suggestions = cleanSuggestions(answer, COUNT)
    ctx.event.enrich({ suggestions: { count: suggestions.length } })
    return suggestions
  },
})
