import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { ChannelStatusChip, type ChannelStatus } from '#/features/personas/ChannelStatusChip'
import { personaErrorText, personasQuery, useRevealPassword, type PersonaRow } from '#/features/personas/personas-api'
import { meQuery } from '#/lib/me'
import { omitUndefined } from '#/lib/guards'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { Button } from '#/ui/Button'
import { Panel } from '#/ui/Panel'
import { Select } from '#/ui/Select'

import styles from './LiveBrowser.module.css'
import type { SignUpState, StudioMessage } from './protocol'
import { checkSignUp, type FieldCheck, type SignUpCheck } from './signup-check'
import { StageRow, useSignUpSync } from './SignUpProgress'

const COPIED_MS = 1500

/* Copies a value and shows "Copiado" on its button for a short time. */
function useCopy() {
  const [copied, setCopied] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const copy = async (key: string, value: string | (() => Promise<string>)) => {
    setFailed(false)
    try {
      await navigator.clipboard.writeText(typeof value === 'string' ? value : await value())
      setCopied(key)
      setTimeout(() => setCopied((current) => (current === key ? null : current)), COPIED_MS)
    } catch {
      setFailed(true)
    }
  }
  return { copied, failed, copy }
}

function formatBirthday(iso: string): string {
  const [year = 0, month = 1, day = 1] = iso.split('-').map(Number)
  return new Intl.DateTimeFormat(getLocale(), { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(year, month - 1, day)))
}

type FactProps = {
  label: string
  shown: string
  onCopy: () => void
  isCopied: boolean
  isDisabled?: boolean | undefined
  check?: FieldCheck | undefined
  note?: string | undefined
  noteAction?: { label: string; onPress: () => void; isPending: boolean } | undefined
}

const CHECK_MARK: Record<FieldCheck, string> = { ok: '✓', different: '!', empty: '' }

/* One value for the form. `check` compares it with the live form: ✓ the form has it, ! the form has another value. */
function Fact({ label, shown, onCopy, isCopied, isDisabled, check, note, noteAction }: FactProps) {
  return (
    <div className={styles.fact}>
      <dt>
        {label}
        {check && check !== 'empty' && (
          <span
            className={check === 'ok' ? styles.ok : styles.warn}
            aria-label={check === 'ok' ? m.live_check_ok() : m.live_check_different()}
          >
            {CHECK_MARK[check]}
          </span>
        )}
      </dt>
      <dd>{shown}</dd>
      <Button variant="secondary" size="sm" onPress={onCopy} {...omitUndefined({ isDisabled })}>
        {isCopied ? m.live_copied() : m.live_copy()}
      </Button>
      {note && <p className={styles.note}>{note}</p>}
      {noteAction && (
        <Button variant="ghost" size="sm" isPending={noteAction.isPending} onPress={noteAction.onPress}>
          {noteAction.label}
        </Button>
      )}
    </div>
  )
}

/* The birthday and the button that fills the three Instagram birthday lists. */
type BirthdayRowProps = {
  birthday: string | null
  check?: FieldCheck | undefined
  canFill: boolean
  send: (message: StudioMessage) => void
}

function BirthdayRow({ birthday, check, canFill, send }: BirthdayRowProps) {
  return (
    <div className={styles.birthdayRow}>
      <div>
        <span className={styles.factLabel}>
          {m.personas_field_birthday()}
          {check && check !== 'empty' && <span className={check === 'ok' ? styles.ok : styles.warn}>{CHECK_MARK[check]}</span>}
        </span>
        <p className={styles.factValue}>{birthday ? formatBirthday(birthday) : m.live_no_birthday()}</p>
      </div>
      <Button
        variant="primary"
        size="sm"
        isDisabled={!canFill || !birthday}
        onPress={() => birthday && send({ type: 'fillBirthday', birthday })}
      >
        {m.live_fill_birthday()}
      </Button>
    </div>
  )
}

type StatusRowProps = { status: ChannelStatus; isPending: boolean; onMark: () => void }

/* The Channel state, and the button that confirms the Instagram account exists. */
function StatusRow({ status, isPending, onMark }: StatusRowProps) {
  return (
    <div className={styles.statusRow}>
      <ChannelStatusChip status={status} />
      {status === 'setup' && (
        <Button variant="secondary" size="sm" isPending={isPending} onPress={onMark}>
          {m.live_mark_created()}
        </Button>
      )}
    </div>
  )
}

type FactsProps = {
  persona: PersonaRow
  channel: NonNullable<PersonaRow['channel']>
  check: SignUpCheck | null
  formHandle: string | null
  isAdmin: boolean
  copied: string | null
  copy: (key: string, value: string | (() => Promise<string>)) => Promise<void>
  revealPassword: () => Promise<string>
  onUseFormHandle: () => void
  isSavingHandle: boolean
}

/* The four values to paste into the form, each with its check against the live form. */
function FactsList({
  persona,
  channel,
  check,
  formHandle,
  isAdmin,
  copied,
  copy,
  revealPassword,
  onUseFormHandle,
  isSavingHandle,
}: FactsProps) {
  return (
    <dl className={styles.facts}>
      <Fact
        label={m.personas_field_mail()}
        shown={channel.mailAddress}
        check={check?.mail}
        isCopied={copied === 'mail'}
        onCopy={() => void copy('mail', channel.mailAddress)}
      />
      <Fact
        label={m.personas_field_name()}
        shown={persona.name}
        check={check?.name}
        isCopied={copied === 'name'}
        onCopy={() => void copy('name', persona.name)}
      />
      <Fact
        label={m.personas_field_handle()}
        shown={channel.handle}
        check={check?.username}
        note={formHandle ? m.live_handle_in_form({ handle: formHandle }) : undefined}
        noteAction={
          formHandle ? { label: m.live_use_handle({ handle: formHandle }), onPress: onUseFormHandle, isPending: isSavingHandle } : undefined
        }
        isCopied={copied === 'handle'}
        onCopy={() => void copy('handle', channel.handle)}
      />
      <Fact
        label={m.personas_field_password()}
        shown={isAdmin ? '••••••••••••' : m.live_password_admin_only()}
        check={check?.password}
        isDisabled={!isAdmin || !channel.hasPassword}
        isCopied={copied === 'password'}
        onCopy={() => void copy('password', revealPassword)}
      />
    </dl>
  )
}

/* The check of the live form against the Persona, and the user name in the form when it is another one. */
function formCheck(persona: PersonaRow, signUp: SignUpState) {
  const channel = persona.channel
  if (!channel || !signUp.form) return { check: null, formHandle: null }
  const check = checkSignUp(signUp.form, { ...channel, name: persona.name, birthday: persona.birthday })
  return { check, formHandle: check.username === 'different' ? signUp.form.username : null }
}

type DetailsProps = { persona: PersonaRow; isAdmin: boolean; canFill: boolean; signUp: SignUpState; send: (message: StudioMessage) => void }

/* The sign-up data of one Persona. The password is never on the screen: its button copies it straight to the clipboard. */
function PersonaDetails({ persona, isAdmin, canFill, signUp, send }: DetailsProps) {
  const reveal = useRevealPassword()
  const { setHandle, markCreated } = useSignUpSync(persona, signUp)
  const { copied, failed, copy } = useCopy()
  const channel = persona.channel
  if (!channel) return null
  const { check, formHandle } = formCheck(persona, signUp)
  const error = reveal.error ?? markCreated.error ?? setHandle.error

  return (
    <>
      <FactsList
        persona={persona}
        channel={channel}
        check={check}
        formHandle={formHandle}
        isAdmin={isAdmin}
        copied={copied}
        copy={copy}
        revealPassword={() => reveal.mutateAsync({ personaId: persona.id })}
        onUseFormHandle={() => formHandle && setHandle.mutate({ personaId: persona.id, handle: formHandle })}
        isSavingHandle={setHandle.isPending}
      />
      <BirthdayRow birthday={persona.birthday} check={check?.birthday} canFill={canFill} send={send} />
      <StageRow
        persona={persona}
        signUp={signUp}
        isReady={check?.isReady ?? false}
        canFill={canFill}
        send={send}
        copyCode={(code) => void copy('code', code)}
        isCodeCopied={copied === 'code'}
      />
      {(failed || error) && (
        <p className={styles.alert} role="alert">
          {failed ? m.live_copy_failed() : personaErrorText(error)}
        </p>
      )}
      <StatusRow status={channel.status} isPending={markCreated.isPending} onMark={() => markCreated.mutate({ personaId: persona.id })} />
    </>
  )
}

/* The data for the Instagram sign-up form, next to the live view. The person pastes each value into the form. */
type SignUpPanelProps = { canFill: boolean; signUp: SignUpState; send: (message: StudioMessage) => void }

export function SignUpPanel({ canFill, signUp, send }: SignUpPanelProps) {
  const personas = useQuery(personasQuery)
  const me = useQuery(meQuery)
  const withChannel = (personas.data ?? []).filter((persona) => persona.channel)
  const [chosenId, setChosenId] = useState('')
  const firstWaiting = withChannel.find((persona) => persona.channel?.status === 'setup') ?? withChannel[0]
  const persona = withChannel.find((item) => item.id === chosenId) ?? firstWaiting

  return (
    <Panel title={m.live_signup_title()} edge="blue">
      <div className={styles.signUp}>
        {withChannel.length === 0 ? (
          <p className={styles.help}>{m.live_no_personas()}</p>
        ) : (
          <Select
            label={m.personas_title()}
            options={withChannel.map((item) => ({ id: item.id, label: item.name }))}
            value={persona?.id ?? ''}
            onChange={setChosenId}
          />
        )}
        {persona && (
          <PersonaDetails
            key={persona.id}
            persona={persona}
            isAdmin={me.data?.role === 'admin'}
            canFill={canFill}
            signUp={signUp}
            send={send}
          />
        )}
      </div>
    </Panel>
  )
}
