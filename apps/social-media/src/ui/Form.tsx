import type { ReactNode } from 'react'
import { Form as AriaForm } from 'react-aria-components'

import { cx } from './cx'

/* A form that shows field errors from the server next to the fields (`validationErrors`). */
export function Form({
  onSubmit,
  validationErrors,
  className,
  children,
}: {
  onSubmit: (data: FormData) => void
  validationErrors?: Record<string, string>
  className?: string | undefined
  children: ReactNode
}) {
  return (
    <AriaForm
      className={cx(className)}
      {...(validationErrors ? { validationErrors } : {})}
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit(new FormData(event.currentTarget))
      }}
    >
      {children}
    </AriaForm>
  )
}

/* The text value of one field. A file field or a missing field gives an empty string. */
export function formText(data: FormData, name: string): string {
  const value = data.get(name)
  return typeof value === 'string' ? value : ''
}
