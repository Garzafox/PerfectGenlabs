import { Link } from '@tanstack/react-router'

import cardStyles from '#/features/sign-in/SignIn.module.css'
import { signOut } from '#/lib/session'
import { m } from '#/paraglide/messages'
import { Button } from '#/ui/Button'

import { ChangePasswordForm } from './ChangePasswordForm'

export function ChangePasswordPage({ isForced }: { isForced: boolean }) {
  return (
    <main className={cardStyles.screen}>
      <div className={cardStyles.frame}>
        <div className={cardStyles.card}>
          <div className={cardStyles.brand}>
            <span className={cardStyles.mark}>PG</span>
            <span className={cardStyles.brandName}>{m.app_name()}</span>
          </div>
          <div>
            <h1 className={cardStyles.title}>{isForced ? m.password_forced_title() : m.account_change_password()}</h1>
            {isForced && <p className={cardStyles.lead}>{m.password_forced_lead()}</p>}
          </div>
          <ChangePasswordForm
            actions={
              isForced ? (
                <Button variant="ghost" onPress={() => void signOut()}>
                  {m.account_sign_out()}
                </Button>
              ) : (
                <Link to="/">{m.password_cancel()}</Link>
              )
            }
          />
        </div>
      </div>
    </main>
  )
}
