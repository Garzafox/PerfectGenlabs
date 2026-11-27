import { m } from '#/paraglide/messages'

/* Better Auth error codes, as text for the user. Other codes get the generic text. */
export function authErrorText(error: { code?: string | undefined } | null | undefined): string {
  switch (error?.code) {
    case 'INVALID_EMAIL_OR_PASSWORD':
      return m.error_invalid_credentials()
    case 'BANNED_USER':
      return m.error_banned()
    case 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL':
    case 'USER_ALREADY_EXISTS':
      return m.error_user_exists()
    default:
      return m.error_generic()
  }
}
