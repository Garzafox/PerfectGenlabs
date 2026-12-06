import { makeBuilders } from '../shared/builders'

export const {
  query: personasQuery,
  mutation: personasMutation,
  action: personasAction,
  internalQuery: personasInternalQuery,
  internalMutation: personasInternalMutation,
  internalAction: personasInternalAction,
} = makeBuilders<'personas' | 'channels' | 'channelTokens' | 'oauthStates'>()
