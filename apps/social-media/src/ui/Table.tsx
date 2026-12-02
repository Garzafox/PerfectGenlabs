import type { ReactNode } from 'react'
import {
  Cell as AriaCell,
  Column as AriaColumn,
  Row as AriaRow,
  Table as AriaTable,
  TableBody as AriaTableBody,
  TableHeader as AriaTableHeader,
  type CellProps,
  type ColumnProps,
  type RowProps,
  type TableBodyProps,
  type TableHeaderProps,
} from 'react-aria-components'

import { cx } from './cx'
import styles from './Table.module.css'

export function Table({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={styles.wrap}>
      <AriaTable aria-label={label} className={cx(styles.table)}>
        {children}
      </AriaTable>
    </div>
  )
}

export function TableHeader<T extends object>(props: Omit<TableHeaderProps<T>, 'className'>) {
  return <AriaTableHeader {...props} />
}

export function Column(props: Omit<ColumnProps, 'className'>) {
  return <AriaColumn {...props} className={cx(styles.column)} />
}

export function TableBody<T extends object>({ emptyText, ...props }: Omit<TableBodyProps<T>, 'className'> & { emptyText: string }) {
  return <AriaTableBody {...props} renderEmptyState={() => <p className={styles.empty}>{emptyText}</p>} />
}

export function Row<T extends object>(props: Omit<RowProps<T>, 'className'>) {
  return <AriaRow {...props} className={cx(styles.row)} />
}

export function Cell(props: Omit<CellProps, 'className'>) {
  return <AriaCell {...props} className={cx(styles.cell)} />
}
