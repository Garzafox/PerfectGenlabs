import { useState, type ReactNode } from 'react'

import { authClient } from '#/lib/auth-client'
import { authErrorText } from '#/lib/auth-errors'
import { m } from '#/paraglide/messages'
import { Button } from '#/ui/Button'
import { Form, formText } from '#/ui/Form'
import { TextField } from '#/ui/TextField'

import styles from './ChangePasswordForm.module.css'

export function ChangePasswordForm({ actions }: { actions?: ReactNode }) {
  const [error, setError] = useState<string | null>(null)
  const [isPending, setPending] = useState(false)

  const submit = async (data: FormData) => {
    setPending(true)
    setError(null)
    const result = await authClient.changePassword({
      currentPassword: formText(data, 'currentPassword'),
      newPassword: formText(data, 'newPassword'),
      revokeOtherSessions: true,
    })
    if (result.error) {
      setError(authErrorText(result.error))
      setPending(false)
      return
    }
    window.location.assign('/')
  }

  return (
    <Form className={styles.form} onSubmit={(data) => void submit(data)}>
      <TextField label={m.password_current()} name="currentPassword" type="password" autoComplete="current-password" isRequired autoFocus />
      <TextField
        label={m.password_new()}
        description={m.password_new_help()}
        name="newPassword"
        type="password"
        autoComplete="new-password"
        minLength={8}
        maxLength={128}
        isRequired
      />
      {error && (
        <p className={styles.alert} role="alert">
          {error}
        </p>
      )}
      <div className={styles.actions}>
        {actions}
        <Button type="submit" variant="primary" isPending={isPending}>
          {m.password_submit()}
        </Button>
      </div>
    </Form>
  )
}
