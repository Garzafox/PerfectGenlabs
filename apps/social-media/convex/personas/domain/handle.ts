/* Rules for an Instagram handle and the Persona mail address. Pure: no Convex. */

export const MAIL_DOMAIN = 'creators.perfect-genlabs.com'

/* Instagram: 1 to 30 characters, lowercase letters, digits, "." and "_". No "." at the start or end, no "..". */
const HANDLE = /^(?!\.)(?!.*\.\.)(?!.*\.$)[a-z0-9._]{1,30}$/

export function isValidHandle(handle: string): boolean {
  return HANDLE.test(handle)
}

/* Turns a name or a typed handle into a valid handle: "Sofía Cantú" becomes "sofia.cantu". Gives "" when nothing is left. */
export function toHandle(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/^@/, '')
    .replace(/[\s-]+/g, '.')
    .replace(/[^a-z0-9._]/g, '')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.+/, '')
    .slice(0, 30)
    .replace(/\.+$/, '')
}

/* The handle is also a valid mail local part, because the handle rules are stricter. */
export function mailAddressFor(handle: string): string {
  return `${handle}@${MAIL_DOMAIN}`
}
