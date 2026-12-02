import { useState } from 'react'

import { m } from '#/paraglide/messages'
import { Button } from '#/ui/Button'
import { Dialog, DialogActions } from '#/ui/Dialog'
import { Form } from '#/ui/Form'
import { Icon } from '#/ui/Icon'
import { Select } from '#/ui/Select'
import { TextField } from '#/ui/TextField'

import { BirthdayField } from './BirthdayField'
import styles from './Personas.module.css'
import { personaErrorText, useCreatePersona, useSuggestNames, isGender, type Gender } from './personas-api'

const DEFAULTS = { homeCity: 'Monterrey, Nuevo León', origin: 'mexicana' }

type Created = { name: string; handle: string; mailAddress: string }

/* Step 1 of a new Channel (issue #72): describe the Persona, choose a name, and get the handle and the mail address. */
export function NewPersonaDialog({ isOpen, onOpenChange }: { isOpen: boolean; onOpenChange: (isOpen: boolean) => void }) {
  const suggest = useSuggestNames()
  const create = useCreatePersona()
  const [gender, setGender] = useState<Gender>('female')
  const [homeCity, setHomeCity] = useState(DEFAULTS.homeCity)
  const [origin, setOrigin] = useState(DEFAULTS.origin)
  const [name, setName] = useState('')
  const [handle, setHandle] = useState('')
  const [birthday, setBirthday] = useState('')
  const [created, setCreated] = useState<Created | null>(null)

  const close = (open: boolean) => {
    onOpenChange(open)
    if (!open) {
      suggest.reset()
      create.reset()
      setName('')
      setHandle('')
      setBirthday('')
      setCreated(null)
    }
  }

  const askForNames = () => suggest.mutate({ gender, homeCity, origin })

  const submit = () =>
    create.mutate(
      { name, gender, homeCity, origin, birthday, handle },
      { onSuccess: (result) => setCreated({ name: name.trim(), handle: result.handle, mailAddress: result.mailAddress }) },
    )

  if (created) {
    return <CreatedDialog created={created} isOpen={isOpen} close={close} />
  }

  return (
    <Dialog title={m.personas_new()} isOpen={isOpen} onOpenChange={close}>
      <Form className={styles.form} onSubmit={submit}>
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
        <Button variant="secondary" onPress={askForNames} isPending={suggest.isPending} isDisabled={!homeCity.trim() || !origin.trim()}>
          <Icon name="refresh" />
          {suggest.data ? m.personas_suggest_again() : m.personas_suggest()}
        </Button>
        {suggest.error && (
          <p className={styles.alert} role="alert">
            {personaErrorText(suggest.error)}
          </p>
        )}
        {suggest.data && (
          <div className={styles.suggestions} role="group" aria-label={m.personas_suggestions()}>
            {suggest.data.map((option) => (
              <Button
                key={option.handle}
                variant={option.handle === handle ? 'primary' : 'ghost'}
                size="sm"
                onPress={() => {
                  setName(option.name)
                  setHandle(option.handle)
                }}
              >
                {option.name} · @{option.handle}
              </Button>
            ))}
          </div>
        )}
        <TextField label={m.personas_field_name()} description={m.personas_field_name_help()} value={name} onChange={setName} isRequired />
        <TextField label={m.personas_field_handle()} value={handle} onChange={setHandle} isRequired />
        <BirthdayField value={birthday} onChange={setBirthday} />
        {create.error && (
          <p className={styles.alert} role="alert">
            {personaErrorText(create.error)}
          </p>
        )}
        <DialogActions>
          <Button variant="ghost" onPress={() => close(false)}>
            {m.users_cancel()}
          </Button>
          <Button type="submit" variant="primary" isPending={create.isPending}>
            {m.personas_create_submit()}
          </Button>
        </DialogActions>
      </Form>
    </Dialog>
  )
}

/* The facts of the new Persona. The person creates the Instagram account with them. */
function CreatedDialog({ created, isOpen, close }: { created: Created; isOpen: boolean; close: (open: boolean) => void }) {
  return (
    <Dialog title={m.personas_new()} isOpen={isOpen} onOpenChange={close}>
      <div className={styles.form}>
        <p role="status">{m.personas_done({ name: created.name })}</p>
        <dl className={styles.facts}>
          <dt>{m.personas_field_handle()}</dt>
          <dd className={styles.mono}>@{created.handle}</dd>
          <dt>{m.personas_field_mail()}</dt>
          <dd className={styles.mono}>{created.mailAddress}</dd>
        </dl>
        <p className={styles.help}>{m.personas_done_next()}</p>
        <DialogActions>
          <Button variant="primary" onPress={() => close(false)}>
            {m.users_close()}
          </Button>
        </DialogActions>
      </div>
    </Dialog>
  )
}
