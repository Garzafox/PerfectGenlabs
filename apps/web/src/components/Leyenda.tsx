import { LEYENDA } from '#/data/negocio'
import { cx } from '#/lib/cx'

/** The required legal notice: full size, bold, uppercase (global `.leyenda`). */
export function Leyenda({ className }: { className?: string | undefined }) {
  return <p className={cx('leyenda', className)}>{LEYENDA}</p>
}
