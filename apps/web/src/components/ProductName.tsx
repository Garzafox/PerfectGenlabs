import type { Producto, ProductoId } from '#/data/productos'
import { cx } from '#/lib/cx'
import s from './ProductName.module.css'

/* Tina letter accents that follow the printed tubs: Electrolitos red-edged T's, Colágeno sin sabor solid-yellow Á/G/O.
   Accented names switch ligatures off (the whole-word logos would swallow the per-letter colour). */
const ACENTOS: Partial<Record<ProductoId, { clase: string; letras: number[] }>> = {
  electrolitos: { clase: s.redT ?? '', letras: [4, 9] },
  colageno: { clase: s.yellow ?? '', letras: [3, 4, 7] },
}

/** The product name in PGL Tina, as lettered on the tub. Size comes from the parent's className. */
export function ProductName({ p, className, as: Tag = 'span' }: { p: Producto; className?: string | undefined; as?: 'span' | 'h3' }) {
  const texto = p.nombre.toUpperCase()
  const acento = ACENTOS[p.id]
  if (!acento) return <Tag className={cx(s.z, className)}>{texto}</Tag>
  return (
    <Tag className={cx(s.z, s.letters, className)}>
      {Array.from(texto).map((ch, k) =>
        acento.letras.includes(k) ? (
          <span key={k} className={acento.clase}>
            {ch}
          </span>
        ) : (
          ch
        ),
      )}
    </Tag>
  )
}

/** The flavour in PGL Tina ("SIN SABOR", red "CITRUS PUNCH" …). */
export function ProductFlavor({ p, className }: { p: Producto; className?: string | undefined }) {
  return <span className={cx(s.z, s.flavor, p.saborRojo && s.red, className)}>{p.sabor.toUpperCase()}</span>
}
