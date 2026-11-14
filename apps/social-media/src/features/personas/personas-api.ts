import { convexQuery, useConvexAction, useConvexMutation } from '@convex-dev/react-query'
import { useMutation } from '@tanstack/react-query'
import type { FunctionReturnType } from 'convex/server'
import { ConvexError } from 'convex/values'

import { api } from '#convex/_generated/api'
import { m } from '#/paraglide/messages'

export const personasQuery = convexQuery(api.personas.personas.list, {})

export type PersonaRow = FunctionReturnType<typeof api.personas.personas.list>[number]
export type NameSuggestion = FunctionReturnType<typeof api.personas.nameActions.suggest>[number]
export type Gender = 'female' | 'male'

export function useSuggestNames() {
  return useMutation({ mutationFn: useConvexAction(api.personas.nameActions.suggest) })
}

/* The list is a live Convex query, so it shows the new Persona without a reload. */
export function useCreatePersona() {
  return useMutation({ mutationFn: useConvexMutation(api.personas.personas.create) })
}

/* The text for an error from a Convex function. The server sends a code; the message is for the logs. */
export function personaErrorText(error: unknown): string {
  const code = error instanceof ConvexError ? (error.data as { code?: string }).code : undefined
  switch (code) {
    case 'ALREADY_DONE':
      return m.personas_error_handle_taken()
    case 'INVALID':
      return m.personas_error_invalid()
    case 'NOT_CONFIGURED':
    case 'PROVIDER_FAILED':
      return m.personas_error_suggest()
    default:
      return m.error_generic()
  }
}
