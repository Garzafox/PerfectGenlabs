/* Glosario de ingredientes (desktop): what each ingredient IS (origin, chemical form), never what it does.
   `en`: amount per serving and place in the ingredient list, per product. */
import type { ProductoId } from './productos'

export interface Ingrediente {
  nombre: string
  forma: string
  clase: string
  definicion: string
  en: Partial<Record<ProductoId, readonly [cantidad: string, lugar: string]>>
}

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
    en: { creatina: ['5 g', '1.º de 1'] },
  },
  colageno: {
    nombre: 'Colágeno hidrolizado',
    forma: 'bovino, tipo 1',
    clase: 'Proteína',
    definicion: 'Proteína de origen bovino, fragmentada (hidrolizada) para disolverse en agua. «Tipo 1» es su clasificación según su estructura.',
    en: { colageno: ['5 g', '1.º de 11'], 'colageno-berry': ['5 g', '1.º de 20'] },
  },
  taurina: {
    nombre: 'Taurina',
    forma: 'compuesto de tipo aminoácido',
    clase: 'Compuesto',
    definicion: 'Un compuesto orgánico de tipo aminoácido. Su nombre viene del latín taurus: se aisló por primera vez de la bilis de toro.',
    en: { electrolitos: ['500 mg', '2.º de 11'] },
  },
  lisina: {
    nombre: 'L-Lisina',
    forma: 'aminoácido',
    clase: 'Compuesto',
    definicion: 'Un aminoácido. La «L» indica su forma química: la misma en la que está en las proteínas de los alimentos.',
    en: { colageno: ['1 g', '2.º de 11'], 'colageno-berry': ['1 g', '2.º de 20'] },
  },
  sodio: {
    nombre: 'Sodio',
    forma: 'de cloruro de sodio',
    clase: 'Mineral',
    definicion: 'Un mineral. Aquí viene de cloruro de sodio, el compuesto de la sal de mesa.',
    en: { electrolitos: ['800 mg', '1.º de 11'] },
  },
  potasio: {
    nombre: 'Potasio',
    forma: 'de cloruro de potasio',
    clase: 'Mineral',
    definicion: 'Un mineral. Aquí viene de cloruro de potasio, una sal mineral.',
    en: { electrolitos: ['200 mg', '4.º de 11'] },
  },
  magnesio: {
    nombre: 'Magnesio',
    forma: 'de citrato de magnesio',
    clase: 'Mineral',
    definicion: 'Un mineral. Aquí viene de citrato de magnesio, la sal de magnesio del ácido cítrico.',
    en: { electrolitos: ['60 mg', '3.º de 11'], colageno: ['15 mg', '4.º de 11'], 'colageno-berry': ['15 mg', '4.º de 20'] },
  },
  zinc: {
    nombre: 'Zinc',
    forma: 'de citrato de zinc',
    clase: 'Mineral',
    definicion: 'Un mineral. Aquí viene de citrato de zinc, la sal de zinc del ácido cítrico.',
    en: { colageno: ['15 mg', '6.º de 11'], 'colageno-berry': ['15 mg', '6.º de 20'] },
  },
  manganeso: {
    nombre: 'Manganeso',
    forma: 'de gluconato de manganeso',
    clase: 'Mineral',
    definicion: 'Un mineral. Aquí viene de gluconato de manganeso, una sal del ácido glucónico.',
    en: { colageno: ['2 mg', '7.º de 11'], 'colageno-berry': ['2 mg', '7.º de 20'] },
  },
  vitc: {
    nombre: 'Vitamina C',
    forma: 'ácido ascórbico',
    clase: 'Vitamina',
    definicion: 'Vitamina hidrosoluble (se disuelve en agua). Su nombre químico es ácido ascórbico.',
    en: { colageno: ['300 mg', '3.º de 11'], 'colageno-berry': ['300 mg', '3.º de 20'] },
  },
  vite: {
    nombre: 'Vitamina E',
    forma: 'acetato de tocoferol',
    clase: 'Vitamina',
    definicion: 'Vitamina liposoluble (se disuelve en grasa). Aquí viene como acetato de tocoferol.',
    en: { colageno: ['50 mg', '5.º de 11'], 'colageno-berry': ['50 mg', '5.º de 20'] },
  },
  vita: {
    nombre: 'Vitamina A',
    forma: 'acetato de retinol',
    clase: 'Vitamina',
    definicion: 'Vitamina liposoluble. Aquí viene como acetato de retinol.',
    en: { colageno: ['1 000 µg', '8.º de 11'], 'colageno-berry': ['1 000 µg', '8.º de 20'] },
  },
  vitd: {
    nombre: 'Vitamina D3',
    forma: 'colecalciferol',
    clase: 'Vitamina',
    definicion: 'La forma D3 de la vitamina D. Su nombre químico es colecalciferol.',
    en: { colageno: ['10 µg', '10.º de 11'], 'colageno-berry': ['10 µg', '10.º de 20'] },
  },
  biotina: {
    nombre: 'Biotina',
    forma: 'vitamina B7',
    clase: 'Vitamina',
    definicion: 'Vitamina hidrosoluble del complejo B, también llamada vitamina B7.',
    en: { colageno: ['300 µg', '9.º de 11'], 'colageno-berry': ['300 µg', '9.º de 20'] },
  },
  endulz: {
    nombre: 'Sucralosa y stevia',
    forma: 'edulcorantes',
    clase: 'Edulcorantes',
    definicion: 'Edulcorantes. La stevia se obtiene de las hojas de la planta Stevia rebaudiana; la sucralosa se elabora a partir del azúcar (sacarosa).',
    en: { electrolitos: ['210 mg y 80 mg por 100 g', '10.º y 11.º de 11'], 'colageno-berry': ['180 mg y 180 mg por 100 g', '18.º y 19.º de 20'] },
  },
  malto: {
    nombre: 'Maltodextrina',
    forma: 'carbohidrato del almidón',
    clase: 'Carbohidrato',
    definicion: 'Un carbohidrato que se obtiene del almidón. La etiqueta no la declara por separado: cuenta dentro de los carbohidratos de la porción.',
    en: {
      electrolitos: ['3.10 g de carbohidratos por porción', '5.º de 11'],
      'colageno-berry': ['1.20 g de carbohidratos por porción', '12.º de 20'],
    },
  },
  lecitina: {
    nombre: 'Lecitina de soya',
    forma: 'derivado de soya',
    clase: 'Otro',
    definicion: 'Una mezcla de fosfolípidos que se obtiene de la soya; se usa para que el polvo se mezcle parejo. Es un derivado de soya.',
    en: { colageno: ['No se declara la cantidad', '11.º de 11'], 'colageno-berry': ['No se declara la cantidad', '16.º de 20'] },
  },
}
