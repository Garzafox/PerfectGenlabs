import type { ReactNode } from 'react'
import { I18nProvider } from 'react-aria-components'

/* React Aria gets the same locale as Paraglide, for dates, numbers and the reading direction (issue #69). */
export function UiProvider({ locale, children }: { locale: string; children: ReactNode }) {
  return <I18nProvider locale={locale}>{children}</I18nProvider>
}
