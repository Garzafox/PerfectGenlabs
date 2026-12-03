import { m } from '#/paraglide/messages'

type AuthErrorLike = { code?: string | undefined; status?: number | undefined } | null | undefined

const TEXT_BY_CODE: Readonly<Record<string, () => string>> = {
  INVALID_EMAIL_OR_PASSWORD: m.error_invalid_credentials,
  BANNED_USER: m.error_banned,
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: m.error_user_exists,
  USER_ALREADY_EXISTS: m.error_user_exists,
  PASSWORD_TOO_COMMON: m.error_password_too_common,
  PASSWORD_TOO_SHORT: m.error_password_too_short,
  INVALID_PASSWORD: m.error_password_wrong,
  TEMPORARY_PASSWORD_EXPIRED: m.error_temporary_password_expired,
}

export function authErrorText(error: AuthErrorLike): string {
  if (error?.status === 429) return m.error_too_many_attempts()
  const text = error?.code ? TEXT_BY_CODE[error.code] : undefined
  return text ? text() : m.error_generic()
}
