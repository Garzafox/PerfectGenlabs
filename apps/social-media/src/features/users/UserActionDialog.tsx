import { useState } from 'react'

import { authErrorText } from '#/lib/auth-errors'
import { oneOf } from '#/lib/guards'
import { m } from '#/paraglide/messages'
import { Button } from '#/ui/Button'
import { Dialog, DialogActions } from '#/ui/Dialog'
import { Form } from '#/ui/Form'
import { Select } from '#/ui/Select'

import { PasswordField } from './PasswordField'
import { temporaryPassword } from './password'
import { roleOptions } from './roles'
import styles from './UserDialogs.module.css'
import { AuthError, useUserChange, isRole, type Role, type TeamUser, type UserChange } from './users-api'

export const USER_ACTIONS = ['role', 'password', 'disable'] as const
export type UserAction = (typeof USER_ACTIONS)[number]
export const isUserAction = oneOf(USER_ACTIONS)

type Draft = { role: Role; password: string }

function changeFor(action: UserAction, user: TeamUser, draft: Draft): UserChange {
  switch (action) {
    case 'role':
      return { kind: 'role', userId: user.id, role: draft.role }
    case 'password':
      return { kind: 'password', userId: user.id, password: draft.password }
    case 'disable':
      return { kind: 'disable', userId: user.id }
  }
}

const titles: Record<UserAction, (name: string) => string> = {
  role: () => m.users_change_role(),
  password: () => m.users_reset_password(),
  disable: (name) => m.users_disable_title({ name }),
}

const submits: Record<UserAction, () => string> = {
  role: () => m.users_role_submit(),
  password: () => m.users_reset_submit(),
  disable: () => m.users_disable(),
}

/* The dialog for one action on one user: change the role, reset the password, or disable the user. */
export function UserActionDialog({ action, user, onClose }: { action: UserAction; user: TeamUser; onClose: () => void }) {
  const change = useUserChange()
  const [draft, setDraft] = useState<Draft>({ role: user.role, password: temporaryPassword() })
  const isDanger = action === 'disable'

  return (
    <Dialog title={titles[action](user.name)} isOpen onOpenChange={(open) => !open && onClose()} role={isDanger ? 'alertdialog' : 'dialog'}>
      <Form className={styles.form} onSubmit={() => change.mutate(changeFor(action, user, draft), { onSuccess: onClose })}>
        {action === 'role' && (
          <Select
            label={m.users_field_role()}
            options={roleOptions()}
            value={draft.role}
            onChange={(role) => isRole(role) && setDraft({ ...draft, role })}
          />
        )}
        {action === 'password' && (
          <>
            <p className={styles.lead}>{m.users_reset_lead({ name: user.name })}</p>
            <PasswordField value={draft.password} onRenew={() => setDraft({ ...draft, password: temporaryPassword() })} />
          </>
        )}
        {isDanger && <p className={styles.lead}>{m.users_disable_lead()}</p>}
        {change.error && (
          <p className={styles.alert} role="alert">
            {authErrorText(change.error instanceof AuthError ? change.error : null)}
          </p>
        )}
        <DialogActions>
          <Button variant="ghost" onPress={onClose}>
            {m.users_cancel()}
          </Button>
          <Button type="submit" variant={isDanger ? 'danger' : 'primary'} isPending={change.isPending}>
            {submits[action]()}
          </Button>
        </DialogActions>
      </Form>
    </Dialog>
  )
}
