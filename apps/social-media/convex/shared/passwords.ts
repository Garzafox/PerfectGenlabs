import { LEAKED_TOP_3000 } from './commonPasswords'

export const TEMPORARY_PASSWORD_LIFETIME_MS = 72 * 60 * 60 * 1000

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
