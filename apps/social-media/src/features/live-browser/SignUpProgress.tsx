import { useEffect, useRef, useState } from 'react'

import { useInstagramCode, useMarkAccountCreated, useSetSentHandle, type PersonaRow } from '#/features/personas/personas-api'
import { m } from '#/paraglide/messages'
import { Button } from '#/ui/Button'

import { formatCountdown, msLeft } from './code-timer'
import styles from './LiveBrowser.module.css'
import type { SignUpState, StudioMessage } from './protocol'
import { changedHandle } from './signup-check'

/* Keeps the Channel the same as the Instagram account. When Instagram asks for the code, it accepted the form, so the
   Channel saves the user name that the form sent. When the sign-up is done, the Channel becomes "Cuenta creada". */
export function useSignUpSync(persona: PersonaRow, signUp: SignUpState) {
  const setHandle = useSetSentHandle()
  const markCreated = useMarkAccountCreated()
  const synced = useRef<string | null>(null)
  const marked = useRef(false)
  const accepted = signUp.stage === 'code' || signUp.stage === 'done'
  const sent = accepted && signUp.form ? changedHandle(signUp.form, persona.channel?.handle ?? '') : null
  const isDone = signUp.stage === 'done' && persona.channel?.status === 'setup'

  useEffect(() => {
    if (!sent || synced.current === sent) return
    synced.current = sent
    setHandle.mutate({ personaId: persona.id, handle: sent })
  }, [sent, persona.id, setHandle])

  useEffect(() => {
    if (!isDone || marked.current) return
    marked.current = true
    markCreated.mutate({ personaId: persona.id })
  }, [isDone, persona.id, markCreated])

  return { setHandle, markCreated }
}

const TICK_MS = 1000

/* Epoch milliseconds, updated every second while `isActive`. */
function useNow(isActive: boolean): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!isActive) return
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), TICK_MS)
    return () => clearInterval(timer)
  }, [isActive])
  return now
}

/* The time left to use the code. Both times are epoch milliseconds, so the viewer's time zone does not change it. */
function CodeTimer({ receivedAt }: { receivedAt: string }) {
  const left = msLeft(receivedAt, useNow(true))
  if (left === 0)
    return (
      <p className={styles.codeExpired} role="alert">
        {m.live_code_expired()}
      </p>
    )
  return (
    <p className={styles.help}>
      {m.live_code_expires_in()} <span className={styles.countdown}>{formatCountdown(left)}</span>
    </p>
  )
}

/* The Instagram code from the Persona inbox, while Instagram asks for it. */
function CodeBox({ persona, onCopy, isCopied }: { persona: PersonaRow; onCopy: (code: string) => void; isCopied: boolean }) {
  const code = useInstagramCode(persona.id, true)
  // The viewer's local time, only for reading. The countdown does not use it.
  const time = code.data ? new Date(code.data.receivedAt).toLocaleTimeString() : null
  return (
    <div className={styles.codeBox} role="status">
      <span className={styles.factLabel}>{m.live_code_title()}</span>
      {code.data ? (
        <div className={styles.codeRow}>
          <span className={styles.code}>{code.data.code}</span>
          <Button variant="primary" size="sm" onPress={() => onCopy(code.data!.code)}>
            {isCopied ? m.live_copied() : m.live_copy()}
          </Button>
        </div>
      ) : (
        <p className={styles.help}>
          {code.isError ? m.live_code_mail_failed() : m.live_code_waiting({ mail: persona.channel?.mailAddress ?? '' })}
        </p>
      )}
      {time && <p className={styles.help}>{m.live_code_received({ time })}</p>}
      {code.data && <CodeTimer receivedAt={code.data.receivedAt} />}
    </div>
  )
}

export type StageRowProps = {
  persona: PersonaRow
  signUp: SignUpState
  isReady: boolean
  canFill: boolean
  send: (message: StudioMessage) => void
  copyCode: (code: string) => void
  isCodeCopied: boolean
}

/* What the person does now: send the form, accept the terms, enter the code, or nothing more. */
export function StageRow({ persona, signUp, isReady, canFill, send, copyCode, isCodeCopied }: StageRowProps) {
  if (signUp.stage === 'sent')
    return (
      <p className={styles.sent} role="status">
        {m.live_stage_terms()}
      </p>
    )
  if (signUp.stage === 'code') return <CodeBox persona={persona} onCopy={copyCode} isCopied={isCodeCopied} />
  if (signUp.stage === 'done')
    return (
      <p className={styles.sent} role="status">
        {m.live_stage_done()}
      </p>
    )
  return (
    <div className={styles.submitRow}>
      <p className={styles.help}>
        {signUp.stage === 'form' ? (isReady ? m.live_signup_ready() : m.live_signup_missing()) : m.live_signup_no_form()}
      </p>
      <Button variant="primary" isDisabled={!canFill || signUp.stage !== 'form' || !isReady} onPress={() => send({ type: 'submitSignUp' })}>
        {m.live_signup_submit()}
      </Button>
    </div>
  )
}
