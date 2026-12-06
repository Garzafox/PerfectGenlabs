import { convexQuery, useConvexAction, useConvexMutation } from '@convex-dev/react-query'
import { useMutation, useQuery } from '@tanstack/react-query'
import type { FunctionReturnType } from 'convex/server'
import { ConvexError } from 'convex/values'

import { api } from '#convex/_generated/api'
import { readField } from '#convex/shared/fields'
import { oneOf } from '#/lib/guards'
import { withDefaultQueryFn } from '#/lib/live-query'
import { m } from '#/paraglide/messages'

export const personasQuery = withDefaultQueryFn(convexQuery(api.personas.personas.list, {}))

export type PersonaRow = FunctionReturnType<typeof api.personas.personas.list>[number]
export type NameSuggestion = FunctionReturnType<typeof api.personas.nameActions.suggest>[number]
export const GENDERS = ['female', 'male'] as const
export type Gender = (typeof GENDERS)[number]
export const isGender = oneOf(GENDERS)

export function useSuggestNames() {
  return useMutation({ mutationFn: useConvexAction(api.personas.nameActions.suggest) })
}

/* The list is a live Convex query, so it shows the new Persona without a reload. */
export function useCreatePersona() {
  return useMutation({ mutationFn: useConvexMutation(api.personas.personas.create) })
}

/* The text for an error from a Convex function. The server sends a code; the message is for the logs. */
export function personaErrorText(error: unknown): string {
  const code = error instanceof ConvexError ? readField(error.data, 'code') : undefined
  switch (code) {
    case 'ALREADY_DONE':
      return m.personas_error_handle_taken()
    case 'INVALID':
      return m.personas_error_invalid()
    case 'NOT_CONFIGURED':
    case 'PROVIDER_FAILED':
    case 'DISABLED':
      return m.personas_error_suggest()
    default:
      return m.error_generic()
  }
}

export function useUpdatePersona() {
  return useMutation({ mutationFn: useConvexMutation(api.personas.personas.update) })
}

export function useRemovePersona() {
  return useMutation({ mutationFn: useConvexMutation(api.personas.personas.remove) })
}

/* An admin-only action: the server decrypts the Channel password and sends it to this browser only. */
export function useRevealPassword() {
  return useMutation({ mutationFn: useConvexAction(api.personas.channelSecrets.revealPassword) })
}

export function useMarkAccountCreated() {
  return useMutation({ mutationFn: useConvexMutation(api.personas.personas.markAccountCreated) })
}

export function useSetSentHandle() {
  return useMutation({ mutationFn: useConvexMutation(api.personas.personas.setSentHandle) })
}

export function useStartConnect() {
  return useMutation({ mutationFn: useConvexAction(api.personas.connectActions.start) })
}

export function useCompleteConnect() {
  return useMutation({ mutationFn: useConvexAction(api.personas.connectActions.complete) })
}

export function useDisconnect() {
  return useMutation({ mutationFn: useConvexMutation(api.personas.channelTokens.disconnect) })
}

export function connectErrorText(error: unknown): string {
  const code = error instanceof ConvexError ? readField(error.data, 'code') : undefined
  switch (code) {
    case 'INVALID':
    case 'UNAUTHENTICATED':
      return m.connect_error_session()
    case 'PROVIDER_FAILED':
      return m.connect_error_provider()
    case 'NOT_CONFIGURED':
      return m.connect_error_setup()
    case 'DISABLED':
      return m.connect_error_disabled()
    default:
      return m.error_generic()
  }
}

const CODE_POLL_MS = 5000

/* The newest Instagram code in the Persona inbox. It asks again every 5 seconds while `isActive`. Only for admins. */
export function useInstagramCode(personaId: PersonaRow['id'], isActive: boolean) {
  const latest = useConvexAction(api.personas.inboxActions.latestInstagramCode)
  return useQuery({
    queryKey: ['instagram-code', personaId],
    queryFn: () => latest({ personaId }),
    enabled: isActive,
    refetchInterval: isActive ? CODE_POLL_MS : false,
  })
}
