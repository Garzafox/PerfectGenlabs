import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { m } from '#/paraglide/messages'
import { Page } from '#/shell/PageHeader'
import { Button } from '#/ui/Button'
import { Chip } from '#/ui/Chip'
import { Icon } from '#/ui/Icon'
import { Panel } from '#/ui/Panel'
import { Skeleton } from '#/ui/Skeleton'
import { Cell, Column, Row, Table, TableBody, TableHeader } from '#/ui/Table'

import { NewPersonaDialog } from './NewPersonaDialog'
import styles from './Personas.module.css'
import { personasQuery } from './personas-api'

export function PersonasPage() {
  const personas = useQuery(personasQuery)
  const [isCreating, setCreating] = useState(false)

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
                      <Chip tone="neutral" dot>
                        {m.personas_status_setup()}
                      </Chip>
                    )}
                  </Cell>
                </Row>
              )}
            </TableBody>
          </Table>
        )}
      </Panel>
      <NewPersonaDialog isOpen={isCreating} onOpenChange={setCreating} />
    </Page>
  )
}
