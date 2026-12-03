import { Link } from '@tanstack/react-router'
import { useState } from 'react'

import type { Me } from '#/lib/me'
import { changeLocale, signOut } from '#/lib/session'
import { m } from '#/paraglide/messages'
import { getLocale, isLocale } from '#/paraglide/runtime'
import { Button } from '#/ui/Button'
import { Chip } from '#/ui/Chip'
import { Select } from '#/ui/Select'

import styles from './AccountPanel.module.css'

/* Each language shows its own name, so a person can find it in any locale. */
const LANGUAGES = [
  { id: 'es-MX', label: 'Español (México)' },
  { id: 'en', label: 'English' },
]

export function AccountPanel({ user }: { user: Me }) {
  const [isBusy, setBusy] = useState(false)
  return (
    <>
      <div className={styles.who}>
        <b>{user.name}</b>
        <small>{user.email}</small>
      </div>
      <div>
        <Chip tone={user.role === 'admin' ? 'accent' : 'neutral'}>{user.role === 'admin' ? m.role_admin() : m.role_user()}</Chip>
      </div>
      <Select
        label={m.account_language()}
        options={LANGUAGES}
        value={getLocale()}
        isDisabled={isBusy}
        onChange={(locale) => {
          if (!isLocale(locale)) return
          setBusy(true)
          void changeLocale(locale)
        }}
      />
      <Link to="/change-password" className={styles.link}>
        {m.account_change_password()}
      </Link>
      <Button variant="secondary" isDisabled={isBusy} onPress={() => void signOut()}>
        {m.account_sign_out()}
      </Button>
    </>
  )
}
