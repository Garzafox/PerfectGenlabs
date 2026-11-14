import { m } from '#/paraglide/messages'
import { Chip } from '#/ui/Chip'

export type ChannelStatus = 'setup' | 'account_created'

/* The setup state of a Channel. "Esperando cuenta" until a person confirms that the Instagram account exists. */
export function ChannelStatusChip({ status }: { status: ChannelStatus }) {
  return status === 'setup' ? (
    <Chip tone="accent" dot>
      {m.personas_status_awaiting_account()}
    </Chip>
  ) : (
    <Chip tone="ok" dot>
      {m.personas_status_account_created()}
    </Chip>
  )
}
