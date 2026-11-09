import { useState } from 'react'

import { authErrorText } from '#/lib/auth-errors'
import { authClient } from '#/lib/auth-client'
import { startSession } from '#/lib/session'
import { m } from '#/paraglide/messages'
import { Button } from '#/ui/Button'
import { Form, formText } from '#/ui/Form'
import { TextField } from '#/ui/TextField'

import styles from './SignIn.module.css'

export function SignIn({ redirectTo }: { redirectTo: string }) {
  const [error, setError] = useState<string | null>(null)
  const [isPending, setPending] = useState(false)

  const submit = async (data: FormData) => {
    setPending(true)
    setError(null)
    const result = await authClient.signIn.email({ email: formText(data, 'email'), password: formText(data, 'password') })
    if (result.error) {
      setError(authErrorText(result.error))
      setPending(false)
      return
    }
    startSession(result.data.user.locale, redirectTo)
  }

  return (
    <main className={styles.screen}>
      <div className={styles.frame}>
        <div className={styles.card}>
          <div className={styles.brand}>
            <span className={styles.mark}>PG</span>
            <span className={styles.brandName}>{m.app_name()}</span>
          </div>
          <div>
            <h1 className={styles.title}>{m.sign_in_title()}</h1>
            <p className={styles.lead}>{m.sign_in_lead()}</p>
          </div>
          <Form className={styles.form} onSubmit={(data) => void submit(data)}>
            <TextField label={m.sign_in_email()} name="email" type="email" autoComplete="username" isRequired autoFocus />
            <TextField label={m.sign_in_password()} name="password" type="password" autoComplete="current-password" isRequired />
            {error && (
              <p className={styles.alert} role="alert">
                {error}
              </p>
            )}
            <Button type="submit" variant="primary" isPending={isPending}>
              {m.sign_in_submit()}
            </Button>
          </Form>
          <p className={styles.foot}>{m.sign_in_no_account()}</p>
        </div>
      </div>
    </main>
  )
}
