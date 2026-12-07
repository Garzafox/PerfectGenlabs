import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { meQuery } from '#/lib/me'
import { m } from '#/paraglide/messages'
import { Page } from '#/shell/PageHeader'
import { Button } from '#/ui/Button'
import { Chip } from '#/ui/Chip'
import { Icon } from '#/ui/Icon'
import { ActionMenu, type MenuAction } from '#/ui/Menu'
import { Panel } from '#/ui/Panel'
import { Skeleton } from '#/ui/Skeleton'
import { Cell, Column, Row, Table, TableBody, TableHeader } from '#/ui/Table'

import { ChannelStatusChip } from './ChannelStatusChip'
import { NewPersonaDialog } from './NewPersonaDialog'
import { PersonaActionDialog, isPersonaAction, type PersonaAction } from './PersonaActionDialog'
import styles from './Personas.module.css'
import { personasQuery, type PersonaRow } from './personas-api'

export function PersonasPage() {
  const personas = useQuery(personasQuery)
  const [isCreating, setCreating] = useState(false)
  const [open, setOpen] = useState<{ action: PersonaAction; persona: PersonaRow } | null>(null)
  const me = useQuery(meQuery)
  const isAdmin = me.data?.role === 'admin'
  const actionsFor = (persona: PersonaRow): MenuAction[] => [
    { id: 'edit', label: m.personas_edit() },
    ...(isAdmin ? [{ id: 'password', label: m.personas_password_show() }] : []),
    ...(isAdmin && persona.channel
      ? [
          persona.channel.isConnected
            ? { id: 'disconnect', label: m.personas_disconnect() }
            : { id: 'connect', label: m.personas_connect() },
        ]
      : []),
    { id: 'delete', label: m.personas_delete(), tone: 'danger' },
  ]

  return (
    <Page
      title={m.personas_title()}
      sub={m.personas_lead()}
      actions={
        <Button variant="primary" onPress={() => setCreating(true)}>
          <Icon name="plus" />
          {m.personas_new()}
        </Button>
      }
    >
      <Panel title={m.personas_title()} flush>
        {personas.isPending && (
          <div className={styles.bones} aria-busy="true">
            <Skeleton width="55%" height={18} />
            <Skeleton width="40%" height={18} />
          </div>
        )}
        {personas.isError && (
          <p className={styles.alert} role="alert">
            {m.error_generic()}
          </p>
        )}
        {personas.data && (
          <Table label={m.personas_title()}>
            <TableHeader>
              <Column isRowHeader>{m.personas_col_persona()}</Column>
              <Column>{m.personas_col_channel()}</Column>
              <Column>{m.personas_col_status()}</Column>
              <Column>
                <span className="visually-hidden">{m.personas_col_actions()}</span>
              </Column>
            </TableHeader>
            <TableBody items={personas.data} emptyText={m.personas_empty()}>
              {(persona) => (
                <Row id={persona.id}>
                  <Cell>
                    <span className={styles.who}>
                      <b>{persona.name}</b>
                      <small>
                        {persona.homeCity} · {persona.origin}
                      </small>
                    </span>
                  </Cell>
                  <Cell>
                    {persona.channel && (
                      <span className={styles.who}>
                        <b className={styles.mono}>@{persona.channel.handle}</b>
                        <small className={styles.mono}>{persona.channel.mailAddress}</small>
                      </span>
                    )}
                  </Cell>
                  <Cell>
                    {persona.channel && (
                      <span className={styles.chips}>
                        <ChannelStatusChip status={persona.channel.status} />
                        {persona.channel.isConnected && <Chip tone="ok">{m.personas_connected()}</Chip>}
                      </span>
                    )}
                  </Cell>
                  <Cell>
                    <ActionMenu
                      label={m.personas_actions_for({ name: persona.name })}
                      actions={actionsFor(persona)}
                      onAction={(id) => isPersonaAction(id) && setOpen({ action: id, persona })}
                    />
                  </Cell>
                </Row>
              )}
            </TableBody>
          </Table>
        )}
      </Panel>
      <NewPersonaDialog isOpen={isCreating} onOpenChange={setCreating} />
      {open && <PersonaActionDialog action={open.action} persona={open.persona} onClose={() => setOpen(null)} />}
    </Page>
  )
}
