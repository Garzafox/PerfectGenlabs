import { useState } from 'react'

import { oneOf } from '#/lib/guards'
import { m } from '#/paraglide/messages'
import { Button } from '#/ui/Button'
import { Dialog, DialogActions } from '#/ui/Dialog'
import { Form } from '#/ui/Form'
import { Select } from '#/ui/Select'
import { TextField } from '#/ui/TextField'

import { BirthdayField } from './BirthdayField'
import styles from './Personas.module.css'
import {
  connectErrorText,
  personaErrorText,
  useDisconnect,
  useRemovePersona,
  useRevealPassword,
  useStartConnect,
  useUpdatePersona,
  isGender,
  type Gender,
  type PersonaRow,
} from './personas-api'

export const PERSONA_ACTIONS = ['edit', 'delete', 'password', 'connect', 'disconnect'] as const
export type PersonaAction = (typeof PERSONA_ACTIONS)[number]
export const isPersonaAction = oneOf(PERSONA_ACTIONS)

export function PersonaActionDialog({ action, persona, onClose }: { action: PersonaAction; persona: PersonaRow; onClose: () => void }) {
  if (action === 'password') return <PasswordDialog persona={persona} onClose={onClose} />
  if (action === 'connect') return <ConnectDialog persona={persona} onClose={onClose} />
  if (action === 'disconnect') return <DisconnectDialog persona={persona} onClose={onClose} />
  return action === 'edit' ? <EditDialog persona={persona} onClose={onClose} /> : <DeleteDialog persona={persona} onClose={onClose} />
}

function EditDialog({ persona, onClose }: { persona: PersonaRow; onClose: () => void }) {
  const update = useUpdatePersona()
  const [gender, setGender] = useState<Gender>(persona.gender)
  const [name, setName] = useState(persona.name)
  const [homeCity, setHomeCity] = useState(persona.homeCity)
  const [origin, setOrigin] = useState(persona.origin)
  const [handle, setHandle] = useState(persona.channel?.handle ?? '')
  const [birthday, setBirthday] = useState(persona.birthday ?? '')

  const submit = () => update.mutate({ personaId: persona.id, name, gender, homeCity, origin, birthday, handle }, { onSuccess: onClose })

  return (
    <Dialog title={m.personas_edit_title({ name: persona.name })} isOpen onOpenChange={(open) => !open && onClose()}>
      <Form className={styles.form} onSubmit={submit}>
        <TextField label={m.personas_field_name()} value={name} onChange={setName} isRequired />
        <Select
          label={m.personas_field_gender()}
          options={[
            { id: 'female', label: m.personas_gender_female() },
            { id: 'male', label: m.personas_gender_male() },
          ]}
          value={gender}
          onChange={(value) => isGender(value) && setGender(value)}
        />
        <TextField label={m.personas_field_home_city()} value={homeCity} onChange={setHomeCity} isRequired />
        <TextField
          label={m.personas_field_origin()}
          description={m.personas_field_origin_help()}
          value={origin}
          onChange={setOrigin}
          isRequired
        />
        <TextField
          label={m.personas_field_handle()}
          description={m.personas_edit_handle_help()}
          value={handle}
          onChange={setHandle}
          isRequired
        />
        <BirthdayField value={birthday} onChange={setBirthday} />
        {update.error && (
          <p className={styles.alert} role="alert">
            {personaErrorText(update.error)}
          </p>
        )}
        <DialogActions>
          <Button variant="ghost" onPress={onClose}>
            {m.users_cancel()}
          </Button>
          <Button type="submit" variant="primary" isPending={update.isPending}>
            {m.personas_edit_submit()}
          </Button>
        </DialogActions>
      </Form>
    </Dialog>
  )
}

function DeleteDialog({ persona, onClose }: { persona: PersonaRow; onClose: () => void }) {
  const remove = useRemovePersona()

  return (
    <Dialog title={m.personas_delete_title({ name: persona.name })} isOpen onOpenChange={(open) => !open && onClose()} role="alertdialog">
      <Form className={styles.form} onSubmit={() => remove.mutate({ personaId: persona.id }, { onSuccess: onClose })}>
        <p>{m.personas_delete_lead({ handle: persona.channel?.handle ?? '—' })}</p>
        {remove.error && (
          <p className={styles.alert} role="alert">
            {personaErrorText(remove.error)}
          </p>
        )}
        <DialogActions>
          <Button variant="ghost" onPress={onClose}>
            {m.users_cancel()}
          </Button>
          <Button type="submit" variant="danger" isPending={remove.isPending}>
            {m.personas_delete()}
          </Button>
        </DialogActions>
      </Form>
    </Dialog>
  )
}

/* Shows the Instagram password only after a click, so it is not on the screen by accident. Only for admins. */
function PasswordDialog({ persona, onClose }: { persona: PersonaRow; onClose: () => void }) {
  const reveal = useRevealPassword()

  return (
    <Dialog title={m.personas_password_title({ name: persona.name })} isOpen onOpenChange={(open) => !open && onClose()}>
      <div className={styles.form}>
        {reveal.data ? (
          <dl className={styles.facts}>
            <dt>{m.personas_field_handle()}</dt>
            <dd className={styles.mono}>@{persona.channel?.handle}</dd>
            <dt>{m.personas_field_password()}</dt>
            <dd className={styles.mono}>{reveal.data}</dd>
          </dl>
        ) : (
          <p className={styles.help}>{m.personas_password_lead()}</p>
        )}
        {reveal.error && (
          <p className={styles.alert} role="alert">
            {personaErrorText(reveal.error)}
          </p>
        )}
        <DialogActions>
          <Button variant="ghost" onPress={onClose}>
            {m.users_close()}
          </Button>
          {!reveal.data && (
            <Button variant="primary" isPending={reveal.isPending} onPress={() => reveal.mutate({ personaId: persona.id })}>
              {m.personas_password_show()}
            </Button>
          )}
        </DialogActions>
      </div>
    </Dialog>
  )
}

function ConnectDialog({ persona, onClose }: { persona: PersonaRow; onClose: () => void }) {
  const start = useStartConnect()
  const submit = () => start.mutate({ personaId: persona.id }, { onSuccess: (url) => window.location.assign(url) })

  return (
    <Dialog title={m.personas_connect_title({ name: persona.name })} isOpen onOpenChange={(open) => !open && onClose()}>
      <Form className={styles.form} onSubmit={submit}>
        <p className={styles.help}>{m.personas_connect_lead({ handle: persona.channel?.handle ?? '—' })}</p>
        {start.error && (
          <p className={styles.alert} role="alert">
            {connectErrorText(start.error)}
          </p>
        )}
        <DialogActions>
          <Button variant="ghost" onPress={onClose}>
            {m.users_cancel()}
          </Button>
          <Button type="submit" variant="primary" isPending={start.isPending || start.isSuccess}>
            {m.personas_connect_submit()}
          </Button>
        </DialogActions>
      </Form>
    </Dialog>
  )
}

function DisconnectDialog({ persona, onClose }: { persona: PersonaRow; onClose: () => void }) {
  const disconnect = useDisconnect()

  return (
    <Dialog
      title={m.personas_disconnect_title({ name: persona.name })}
      isOpen
      onOpenChange={(open) => !open && onClose()}
      role="alertdialog"
    >
      <Form className={styles.form} onSubmit={() => disconnect.mutate({ personaId: persona.id }, { onSuccess: onClose })}>
        <p>{m.personas_disconnect_lead({ handle: persona.channel?.handle ?? '—' })}</p>
        {disconnect.error && (
          <p className={styles.alert} role="alert">
            {connectErrorText(disconnect.error)}
          </p>
        )}
        <DialogActions>
          <Button variant="ghost" onPress={onClose}>
            {m.users_cancel()}
          </Button>
          <Button type="submit" variant="danger" isPending={disconnect.isPending}>
            {m.personas_disconnect()}
          </Button>
        </DialogActions>
      </Form>
    </Dialog>
  )
}
