import { LEAKED_TOP_3000 } from './commonPasswords'

export const TEMPORARY_PASSWORD_LIFETIME_MS = 72 * 60 * 60 * 1000

export const EMAIL_SIGN_IN_LIMIT = { window: 60, max: 5 }

export async function emailSignInKey(email: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(email.trim().toLowerCase()))
  const hex = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
  return `email:${hex}|/sign-in/email`
}

let commonPasswords: ReadonlySet<string> | undefined

function commonPasswordSet(): ReadonlySet<string> {
  commonPasswords ??= new Set(LEAKED_TOP_3000.split('\n').filter(Boolean))
  return commonPasswords
}

export function isCommonPassword(password: string): boolean {
  return commonPasswordSet().has(password.toLowerCase())
}

export function commonPasswordListSize(): number {
  return commonPasswordSet().size
}

export function isTemporaryPasswordExpired(expiresAt: number | null | undefined, now: number): boolean {
  return typeof expiresAt === 'number' && expiresAt <= now
}

export function mustChangePassword(expiresAt: number | null | undefined): boolean {
  return typeof expiresAt === 'number'
}
