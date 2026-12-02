import type { ProductoId } from '#/data/productos'
import { imagenes } from '#/data/productos'
import { cx } from '#/lib/cx'
import ui from './ui.module.css'

/** Small tub (≤ 72 css px slots): a tight crop of the card still, 72 / 144 px tall. Decorative (the name sits next to it). */
export function MiniTub({ id, className }: { id: ProductoId; className?: string | undefined }) {
  return (
    <span className={cx(ui.mt, className)}>
      <picture>
        <source type="image/avif" srcSet={`${imagenes.mini(id, 'avif')} 1x, ${imagenes.mini(id, 'avif', true)} 2x`} />
        <img
          src={imagenes.mini(id, 'webp')}
          srcSet={`${imagenes.mini(id, 'webp')} 1x, ${imagenes.mini(id, 'webp', true)} 2x`}
          width={55}
          height={72}
          alt=""
          loading="lazy"
          decoding="async"
        />
      </picture>
    </span>
  )
}
