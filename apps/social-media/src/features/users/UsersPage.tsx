import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { initials } from '#/shell/AppShell'
import { Page } from '#/shell/PageHeader'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { Button } from '#/ui/Button'
import { Chip } from '#/ui/Chip'
import { Icon } from '#/ui/Icon'
import { ActionMenu, type MenuAction } from '#/ui/Menu'
import { Panel } from '#/ui/Panel'
import { Skeleton } from '#/ui/Skeleton'
import { Cell, Column, Row, Table, TableBody, TableHeader } from '#/ui/Table'

import { CreateUserDialog } from './CreateUserDialog'
import { roleLabel } from './roles'
import { UserActionDialog, isUserAction, type UserAction } from './UserActionDialog'
import styles from './UsersPage.module.css'
import { usersQuery, useUserChange, type TeamUser } from './users-api'

/* An admin cannot change the role of, disable or reset the password of their own user here. */
function actionsFor(user: TeamUser): MenuAction[] {
  return [
    { id: 'role', label: m.users_change_role() },
    { id: 'password', label: m.users_reset_password() },
    user.banned ? { id: 'enable', label: m.users_enable() } : { id: 'disable', label: m.users_disable(), tone: 'danger' },
  ]
}

function UserCell({ user, isMe }: { user: TeamUser; isMe: boolean }) {
  return (
    <div className={`${styles.who} ${user.banned ? styles.disabled : ''}`}>
      <span className={styles.avatar}>{initials(user.name)}</span>
      <span className={styles.whoText}>
        <b>
          {user.name}
          {isMe && <span className={styles.you}>{m.users_you()}</span>}
        </b>
        <small>{user.email}</small>
      </span>
    </div>
  )
}

function Loading() {
  return (
    <div className={styles.bones} aria-busy="true">
      {[60, 45, 52].map((width) => (
        <Skeleton key={width} width={`${width}%`} height={18} />
      ))}
    </div>
  )
}

export function UsersPage({ meId }: { meId: string }) {
  const users = useQuery(usersQuery)
  const enable = useUserChange()
  const [isCreating, setCreating] = useState(false)
  const [open, setOpen] = useState<{ action: UserAction; user: TeamUser } | null>(null)
  const dates = new Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium' })

  const onAction = (user: TeamUser, id: string) => {
    if (id === 'enable') {
      enable.mutate({ kind: 'enable', userId: user.id })
      return
    }
    if (isUserAction(id)) setOpen({ action: id, user })
  }

  return (
    <Page
      title={m.users_title()}
      sub={m.users_lead()}
      actions={
        <Button variant="primary" onPress={() => setCreating(true)}>
          <Icon name="plus" />
          {m.users_add()}
        </Button>
      }
    >
      <Panel
        title={m.users_title()}
        flush
        aside={users.data && <span className={styles.count}>{m.users_count({ count: users.data.length })}</span>}
      >
        {users.isPending && <Loading />}
        {users.isError && (
          <p className={styles.alert} role="alert">
            {m.error_generic()}
          </p>
        )}
        {users.data && (
          <Table label={m.users_title()}>
            <TableHeader>
              <Column isRowHeader>{m.users_col_name()}</Column>
              <Column>{m.users_col_role()}</Column>
              <Column>{m.users_col_status()}</Column>
              <Column>{m.users_col_created()}</Column>
              <Column>
                <span className="visually-hidden">{m.users_col_actions()}</span>
              </Column>
            </TableHeader>
            <TableBody items={users.data} emptyText={m.users_empty()}>
              {(user) => (
                <Row id={user.id}>
                  <Cell>
                    <UserCell user={user} isMe={user.id === meId} />
                  </Cell>
                  <Cell>
                    <Chip tone={user.role === 'admin' ? 'accent' : 'neutral'}>{roleLabel(user.role)}</Chip>
                  </Cell>
                  <Cell>
                    <Chip tone={user.banned ? 'bad' : 'ok'} dot>
                      {user.banned ? m.users_status_disabled() : m.users_status_active()}
                    </Chip>
                  </Cell>
                  <Cell>
                    <span className={styles.date}>{dates.format(user.createdAt)}</span>
                  </Cell>
                  <Cell>
                    {user.id !== meId && (
                      <ActionMenu
                        label={m.users_actions_for({ name: user.name })}
                        actions={actionsFor(user)}
                        onAction={(id) => onAction(user, id)}
                      />
                    )}
                  </Cell>
                </Row>
              )}
            </TableBody>
          </Table>
        )}
      </Panel>
      <CreateUserDialog isOpen={isCreating} onOpenChange={setCreating} />
      {open && <UserActionDialog action={open.action} user={open.user} onClose={() => setOpen(null)} />}
    </Page>
  )
}
