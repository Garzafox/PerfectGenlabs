/* Glosario de ingredientes (desktop): what each ingredient IS (origin, chemical form), never what it does.
   `en`: amount per serving and place in the ingredient list, per product, read off productos.ts. */
import { requerir } from '#/lib/requerir'
import type { ItemLista, Producto, ProductoId } from './productos'
import { endulzantesDe, porPorcion, PRODUCTOS, unirY } from './productos'

export interface Ingrediente {
  nombre: string
  forma: string
  clase: string
  definicion: string
  en: Partial<Record<ProductoId, readonly [cantidad: string, lugar: string]>>
}

/** "2.º de 11", "10.º y 11.º de 11": places in the product's ingredient list. */
const lugar = (p: Producto, items: readonly ItemLista[]) => `${unirY(items.map((x) => `${p.lista.indexOf(x) + 1}.º`))} de ${p.lista.length}`
/** Every product whose ingredient list has `item`: [amount, place]. */
const en = (item: ItemLista, cantidad: (p: Producto) => string): Ingrediente['en'] =>
  Object.fromEntries(PRODUCTOS.filter((p) => p.lista.includes(item)).map((p) => [p.id, [cantidad(p), lugar(p, [item])] as const]))
/** The table's per-serving amount, without empty decimals ("5.00 g" → "5 g"). */
const deTabla = (fila: string) => (p: Producto) => requerir(porPorcion(p, fila), fila).replace(/\.0+ /, ' ')
/** Sweeteners, declared per 100 g: "210 mg y 80 mg por 100 g". */
const endulzantesEn = (): Ingrediente['en'] =>
  Object.fromEntries(
    PRODUCTOS.map((p) => [p, endulzantesDe(p)] as const)
      .filter(([, e]) => e.length)
      .map(([p, e]) => [p.id, [`${unirY(e.map((x) => `${x.mgPor100g} mg`))} por 100 g`, lugar(p, e)] as const]),
  )

export const GRUPOS = [
  { titulo: 'Compuestos', ids: ['creatina', 'colageno', 'taurina', 'lisina'] },
  { titulo: 'Minerales', ids: ['sodio', 'potasio', 'magnesio', 'zinc', 'manganeso'] },
  { titulo: 'Vitaminas', ids: ['vitc', 'vite', 'vita', 'vitd', 'biotina'] },
  { titulo: 'Endulzantes y otros', ids: ['endulz', 'malto', 'lecitina'] },
] as const

export type IngredienteId = (typeof GRUPOS)[number]['ids'][number]

export const INGREDIENTES: Readonly<Record<IngredienteId, Ingrediente>> = {
  creatina: {
    nombre: 'Creatina monohidratada',
    forma: 'micronizada',
    clase: 'Compuesto',
    definicion: 'Creatina unida a una molécula de agua. «Micronizada» significa molida en partículas finas; por eso se disuelve fácil.',
    en: en('creatina monohidratada (micronizada)', deTabla('Creatina monohidratada')),
  },
  colageno: {
    nombre: 'Colágeno hidrolizado',
    forma: 'bovino, tipo 1',
    clase: 'Proteína',
    definicion:
      'Proteína de origen bovino, fragmentada (hidrolizada) para disolverse en agua. «Tipo 1» es su clasificación según su estructura.',
    en: en('colágeno hidrolizado bovino (tipo 1)', deTabla('Colágeno hidrolizado')),
  },
  taurina: {
    nombre: 'Taurina',
    forma: 'compuesto de tipo aminoácido',
    clase: 'Compuesto',
    definicion: 'Un compuesto orgánico de tipo aminoácido. Su nombre viene del latín taurus: se aisló por primera vez de la bilis de toro.',
    en: en('taurina', deTabla('Taurina')),
  },
  lisina: {
    nombre: 'L-Lisina',
    forma: 'aminoácido',
    clase: 'Compuesto',
    definicion: 'Un aminoácido. La «L» indica su forma química: la misma en la que está en las proteínas de los alimentos.',
    en: en('L-lisina', deTabla('L-Lisina')),
  },
  sodio: {
    nombre: 'Sodio',
    forma: 'de cloruro de sodio',
    clase: 'Mineral',
    definicion: 'Un mineral. Aquí viene de cloruro de sodio, el compuesto de la sal de mesa.',
    en: en('cloruro de sodio', deTabla('Sodio')),
  },
  potasio: {
    nombre: 'Potasio',
    forma: 'de cloruro de potasio',
    clase: 'Mineral',
    definicion: 'Un mineral. Aquí viene de cloruro de potasio, una sal mineral.',
    en: en('cloruro de potasio', deTabla('Potasio')),
  },
  magnesio: {
    nombre: 'Magnesio',
    forma: 'de citrato de magnesio',
    clase: 'Mineral',
    definicion: 'Un mineral. Aquí viene de citrato de magnesio, la sal de magnesio del ácido cítrico.',
    en: en('citrato de magnesio', deTabla('Magnesio')),
  },
  zinc: {
    nombre: 'Zinc',
    forma: 'de citrato de zinc',
    clase: 'Mineral',
    definicion: 'Un mineral. Aquí viene de citrato de zinc, la sal de zinc del ácido cítrico.',
    en: en('citrato de zinc', deTabla('Zinc')),
  },
  manganeso: {
    nombre: 'Manganeso',
    forma: 'de gluconato de manganeso',
    clase: 'Mineral',
    definicion: 'Un mineral. Aquí viene de gluconato de manganeso, una sal del ácido glucónico.',
    en: en('gluconato de manganeso', deTabla('Manganeso')),
  },
  vitc: {
    nombre: 'Vitamina C',
    forma: 'ácido ascórbico',
    clase: 'Vitamina',
    definicion: 'Vitamina hidrosoluble (se disuelve en agua). Su nombre químico es ácido ascórbico.',
    en: en('ácido ascórbico', deTabla('Vitamina C')),
  },
  vite: {
    nombre: 'Vitamina E',
    forma: 'acetato de tocoferol',
    clase: 'Vitamina',
    definicion: 'Vitamina liposoluble (se disuelve en grasa). Aquí viene como acetato de tocoferol.',
    en: en('acetato de tocoferol', deTabla('Vitamina E')),
  },
  vita: {
    nombre: 'Vitamina A',
    forma: 'acetato de retinol',
    clase: 'Vitamina',
    definicion: 'Vitamina liposoluble. Aquí viene como acetato de retinol.',
    en: en('acetato de retinol', deTabla('Vitamina A')),
  },
  vitd: {
    nombre: 'Vitamina D3',
    forma: 'colecalciferol',
    clase: 'Vitamina',
    definicion: 'La forma D3 de la vitamina D. Su nombre químico es colecalciferol.',
    en: en('colecalciferol', deTabla('Vitamina D3')),
  },
  biotina: {
    nombre: 'Biotina',
    forma: 'vitamina B7',
    clase: 'Vitamina',
    definicion: 'Vitamina hidrosoluble del complejo B, también llamada vitamina B7.',
    en: en('biotina', deTabla('Biotina')),
  },
  endulz: {
    nombre: 'Sucralosa y stevia',
    forma: 'edulcorantes',
    clase: 'Edulcorantes',
    definicion:
      'Edulcorantes. La stevia se obtiene de las hojas de la planta Stevia rebaudiana; la sucralosa se elabora a partir del azúcar (sacarosa).',
    en: endulzantesEn(),
  },
  malto: {
    nombre: 'Maltodextrina',
    forma: 'carbohidrato del almidón',
    clase: 'Carbohidrato',
    definicion:
      'Un carbohidrato que se obtiene del almidón. La etiqueta no la declara por separado: cuenta dentro de los carbohidratos de la porción.',
    en: en('maltodextrina', (p) => `${porPorcion(p, 'Carbohidratos')} de carbohidratos por porción`),
  },
  lecitina: {
    nombre: 'Lecitina de soya',
    forma: 'derivado de soya',
    clase: 'Otro',
    definicion: 'Una mezcla de fosfolípidos que se obtiene de la soya; se usa para que el polvo se mezcle parejo. Es un derivado de soya.',
    en: en('lecitina de soya', () => 'No se declara la cantidad'),
  },
}
