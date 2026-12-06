import { useNavigate } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'

import { m } from '#/paraglide/messages'
import { Page } from '#/shell/PageHeader'
import { Button } from '#/ui/Button'
import { Panel } from '#/ui/Panel'

import styles from './Personas.module.css'
import { connectErrorText, useCompleteConnect } from './personas-api'

export type ConnectAnswer = { code: string | undefined; state: string | undefined; error: string | undefined }

export function ConnectCallbackPage({ answer }: { answer: ConnectAnswer }) {
  const navigate = useNavigate()
  const complete = useCompleteConnect()
  const [first] = useState(answer)
  const isSent = useRef(false)
  const isDenied = !first.code || !first.state || first.error !== undefined

  useEffect(() => {
    if (isSent.current) return
    isSent.current = true
    void navigate({ to: '/instagram/callback', search: { code: undefined, state: undefined, error: undefined }, replace: true })
    if (first.code && first.state && first.error === undefined) complete.mutate({ code: first.code, state: first.state })
  }, [complete, first, navigate])

  return (
    <Page title={m.connect_callback_title()}>
      <Panel title={m.connect_callback_title()}>
        <div className={styles.form}>
          {isDenied && (
            <p className={styles.alert} role="alert">
              {m.connect_callback_denied()}
            </p>
          )}
          {!isDenied && (complete.isIdle || complete.isPending) && <p aria-busy="true">{m.connect_callback_pending()}</p>}
          {complete.isSuccess && <p role="status">{m.connect_callback_done()}</p>}
          {complete.error && (
            <p className={styles.alert} role="alert">
              {connectErrorText(complete.error)}
            </p>
          )}
          <div>
            <Button variant="primary" onPress={() => void navigate({ to: '/personas' })}>
              {m.connect_callback_back()}
            </Button>
          </div>
        </div>
      </Panel>
    </Page>
  )
}
