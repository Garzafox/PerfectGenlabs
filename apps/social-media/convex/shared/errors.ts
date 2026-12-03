import { ConvexError } from 'convex/values'

/* Error codes that the portal shows to the user. The client translates the code; the message is for logs. */
export type ErrorCode =
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'ALREADY_DONE'
  | 'NOT_CONFIGURED'
  | 'INVALID'
  | 'PROVIDER_FAILED'
  | 'DISABLED'
  | 'PASSWORD_CHANGE_REQUIRED'

export function appError(code: ErrorCode, message: string) {
  return new ConvexError({ code, message })
}
