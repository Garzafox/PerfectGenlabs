import { useState } from 'react'

import { authErrorText } from '#/lib/auth-errors'
import { m } from '#/paraglide/messages'
import { Button } from '#/ui/Button'
import { Dialog, DialogActions } from '#/ui/Dialog'
import { Form, formText } from '#/ui/Form'
import { Select } from '#/ui/Select'
import { TextField } from '#/ui/TextField'

import { PasswordField } from './PasswordField'
import { temporaryPassword } from './password'
import { roleOptions } from './roles'
import styles from './UserDialogs.module.css'
import { AuthError, useUserChange, isRole, type Role } from './users-api'

export function CreateUserDialog({ isOpen, onOpenChange }: { isOpen: boolean; onOpenChange: (isOpen: boolean) => void }) {
  const change = useUserChange()
  const [role, setRole] = useState<Role>('user')
  const [password, setPassword] = useState(() => temporaryPassword())
  const [created, setCreated] = useState<string | null>(null)

  const close = (open: boolean) => {
    onOpenChange(open)
    if (!open) {
      change.reset()
      setCreated(null)
      setRole('user')
      setPassword(temporaryPassword())
    }
  }

  const submit = (data: FormData) => {
    const name = formText(data, 'name').trim()
    change.mutate({ kind: 'create', name, email: formText(data, 'email').trim(), role, password }, { onSuccess: () => setCreated(name) })
  }

  return (
    <Dialog title={m.users_add()} isOpen={isOpen} onOpenChange={close}>
      <Form className={styles.form} onSubmit={submit}>
        <TextField label={m.users_field_name()} name="name" isRequired autoFocus isReadOnly={created !== null} />
        <TextField label={m.users_field_email()} name="email" type="email" isRequired isReadOnly={created !== null} />
        <Select
          label={m.users_field_role()}
          options={roleOptions()}
          value={role}
          onChange={(value) => isRole(value) && setRole(value)}
          isDisabled={created !== null}
        />
        <PasswordField value={password} onRenew={created ? undefined : () => setPassword(temporaryPassword())} />
        {change.error && (
          <p className={styles.alert} role="alert">
            {authErrorText(change.error instanceof AuthError ? change.error : null)}
          </p>
        )}
        {created && <p role="status">{m.users_done_created({ name: created })}</p>}
        <DialogActions>
          <Button variant="ghost" onPress={() => close(false)}>
            {created ? m.users_close() : m.users_cancel()}
          </Button>
          {!created && (
            <Button type="submit" variant="primary" isPending={change.isPending}>
              {m.users_create_submit()}
            </Button>
          )}
        </DialogActions>
      </Form>
    </Dialog>
  )
}
