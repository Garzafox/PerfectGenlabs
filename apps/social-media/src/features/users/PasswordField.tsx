import { useState } from 'react'

import { m } from '#/paraglide/messages'
import { Button } from '#/ui/Button'
import { Icon } from '#/ui/Icon'

import styles from './UserDialogs.module.css'

/* Shows a temporary password once, with copy and "make a new one". The portal sends no email (issue #64). */
export function PasswordField({ value, onRenew }: { value: string; onRenew?: (() => void) | undefined }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className={styles.password}>
      <span className={styles.passwordLabel}>{m.users_field_password()}</span>
      <div className={styles.passwordRow}>
        <output className={styles.passwordValue} aria-live="polite">
          {value}
        </output>
        <Button
          size="sm"
          onPress={() => {
            void navigator.clipboard.writeText(value).then(() => setCopied(true))
          }}
        >
          {copied ? <Icon name="check" /> : null}
          {copied ? m.users_password_copied() : m.users_password_copy()}
        </Button>
        {onRenew && (
          <Button
            size="sm"
            variant="ghost"
            onPress={() => {
              setCopied(false)
              onRenew()
            }}
          >
            <Icon name="refresh" />
            {m.users_password_new()}
          </Button>
        )}
      </div>
      <p className={styles.help}>{m.users_password_help()}</p>
    </div>
  )
}
