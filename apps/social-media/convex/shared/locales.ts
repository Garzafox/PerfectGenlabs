/* The portal languages. `es-MX` is the default (issue #69). The same list is in project.inlang/settings.json. */
export const LOCALES = ['es-MX', 'en'] as const

export type Locale = (typeof LOCALES)[number]

export const DEFAULT_LOCALE: Locale = 'es-MX'

export function isLocale(value: unknown): value is Locale {
  return LOCALES.some((locale) => locale === value)
}
