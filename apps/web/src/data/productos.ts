/* The four products, transcribed from the tub labels (docs/productos.md). Single source of truth for every section.
   Copy rules (docs/mexico-suplementos-publicidad.md): describe composition, preparation and storage only — never effects.
   Each label fact is written once below; the printed strings (table cells, ingredient line, sweeteners, kcal, sodium,
   preparation) are derived from it by `producto()`, and the glossary, Tablero, FAQ and label guide read the same facts. */

import { requerir } from '#/lib/requerir'

export type ProductoId = 'creatina' | 'electrolitos' | 'colageno' | 'colageno-berry'

/** One row of the nutrition table: name, per serving, per 100 g ('—' = declared per serving only). */
export type FilaNutrimental = readonly [nombre: string, porPorcion: string, por100g: string]

/** Energy as printed on the label (always with two decimals): 51.88 kJ / 12.40 kcal. */
export interface KjKcal {
  kj: number
  kcal: number
}

/** A sweetener in the ingredient list, which declares its amount per 100 g. */
export interface Endulzante {
  endulzante: string
  mgPor100g: number
}

/** A precaution of one product: the heading Cómo prepararlo shows it under, and the text as on the label. */
export interface Advertencia {
  titulo: string
  texto: string
}

/** One item of the ingredient list, in label order, lower-case (the label capitalises only the first). */
export type ItemLista = string | Endulzante

export interface Producto {
  id: ProductoId
  /** Product name as lettered on the tub (PGL Tina). */
  nombre: string
  /** Full name used in copy, cart lines and aria labels. */
  completo: string
  /** Flavour as printed on the front ("Sin sabor", "Citrus Punch", "Sabor Berry"). */
  sabor: string
  /** Flavour lettering is red on the tub. */
  saborRojo: boolean
  /** Short factual line for the shop card. */
  dato: string
  /** Legal denomination. */
  denominacion: string
  contenidoNeto: string
  contenidoNetoG: number
  porcionG: number
  porciones: number
  /** Contenido energético per serving and per 100 g. */
  contenidoEnergetico: { porcion: KjKcal; cien: KjKcal }
  /** "12.4": kcal per serving, without trailing zeros (derived from `contenidoEnergetico`). */
  kcal: string
  aguaMl: number
  aguaOz: string
  /** "Sucralosa y stevia", in list order (derived from `lista`). */
  endulzantes: string | null
  /** Sodium per serving when the table declares any (derived from the table). */
  sodio: string | null
  /** Preparation, as on the label. */
  preparacion: string
  /** Daily frequency, only where the label allows it (never for Colágeno: `producto()` refuses one). */
  frecuencia: string | null
  /** The modo de empleo as the label prints it: the preparation, then the frequency if any (derived). */
  modoEmpleo: string
  /** "Ten en cuenta" note in Cómo prepararlo. */
  nota: string
  /** Product-specific precaution (Electrolitos: sodium). It goes wherever the product is sold (BuyRow) and leads its
      Cómo prepararlo note, under its own heading. */
  advertencia?: Advertencia
  tabla: {
    /** Starts with the energy row. */
    filas: readonly FilaNutrimental[]
    /** Index of the first row after the thick separator. */
    separador: number
    pie?: string
  }
  /** The ingredient list, item by item. */
  lista: readonly ItemLista[]
  /** The ingredient list as printed (derived from `lista`). */
  ingredientes: string
}

/* ---------- label text helpers ---------- */
const capital = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)
/** "a, b y c" */
export const unirY = (xs: readonly string[]) => (xs.length < 2 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}`)
export const esEndulzante = (x: ItemLista): x is Endulzante => typeof x !== 'string'
/** "sucralosa 210 mg/100 g" */
export const textoItem = (x: ItemLista) => (esEndulzante(x) ? `${x.endulzante} ${x.mgPor100g} mg/100 g` : x)
/** Items [desde, hasta) of the ingredient list as the label prints them: "Cloruro de sodio, taurina, … y stevia 80 mg/100 g". */
export const tramo = ({ lista }: Pick<Producto, 'lista'>, desde = 0, hasta = lista.length) =>
  lista
    .slice(desde, hasta)
    .map((x, i) => {
      const k = desde + i
      const t = k === 0 ? capital(textoItem(x)) : textoItem(x)
      return i === 0 ? t : (k === lista.length - 1 ? ' y ' : ', ') + t
    })
    .join('')
export const endulzantesDe = (p: Pick<Producto, 'lista'>) => p.lista.filter(esEndulzante)
/** ["51.88 kJ", "12.40 kcal"] */
export const kjKcal = (e: KjKcal) => [`${e.kj.toFixed(2)} kJ`, `${e.kcal.toFixed(2)} kcal`] as const
/** "51.88 kJ / 12.40 kcal", the table cell. */
export const textoEnergia = (e: KjKcal) => kjKcal(e).join(' / ')
/** The table's per-serving value for a row ("Magnesio" also finds "Magnesio (citrato de magnesio)"). */
export const porPorcion = (p: Pick<Producto, 'tabla'>, fila: string) =>
  p.tabla.filas.find(([n]) => n === fila || n.startsWith(`${fila} (`))?.[1]

const PREPARA = (g: number, ml: number, oz: string) =>
  `Mezcla un scoop (${g} g) en ${ml} ml (${oz}) de agua fría o la bebida de tu preferencia y agita 30 segundos.`

type Derivado = 'kcal' | 'endulzantes' | 'sodio' | 'preparacion' | 'modoEmpleo' | 'ingredientes'
/** Fills in the printed strings that restate other label facts. */
function producto(d: Omit<Producto, Derivado>): Producto {
  /* docs/decisions.md: never state a daily frequency for Colágeno */
  if (d.denominacion.includes('colágeno') && d.frecuencia) throw new Error(`${d.id}: el colágeno no lleva frecuencia`)
  const preparacion = PREPARA(d.porcionG, d.aguaMl, d.aguaOz)
  const sodio = porPorcion(d, 'Sodio')
  const endulzantes = endulzantesDe(d).map((e) => e.endulzante)
  const { porcion, cien } = d.contenidoEnergetico
  return {
    ...d,
    kcal: String(porcion.kcal),
    endulzantes: endulzantes.length ? capital(unirY(endulzantes)) : null,
    sodio: sodio && parseFloat(sodio) ? sodio : null,
    preparacion,
    modoEmpleo: d.frecuencia ? `${preparacion} ${d.frecuencia}` : preparacion,
    tabla: { ...d.tabla, filas: [['Contenido energético', textoEnergia(porcion), textoEnergia(cien)], ...d.tabla.filas] },
    ingredientes: `${tramo(d)}.`,
  }
}

const COLAGENO_FILAS = [
  'Proteínas',
  'Grasas (lípidos)',
  'Carbohidratos',
  'Sodio',
  'Colágeno hidrolizado',
  'L-Lisina',
  'Vitamina C (ácido ascórbico)',
  'Vitamina E (tocoferol)',
  'Magnesio',
  'Zinc',
  'Manganeso',
  'Vitamina A (retinol)',
  'Biotina',
  'Vitamina D3 (colecalciferol)',
] as const
const zip = (porPorcion: readonly string[], por100g: readonly string[]): FilaNutrimental[] =>
  COLAGENO_FILAS.map((nombre, i) => [nombre, requerir(porPorcion[i]), requerir(por100g[i])] as const)
const COLAGENO_LISTA = [
  'colágeno hidrolizado bovino (tipo 1)',
  'L-lisina',
  'ácido ascórbico',
  'citrato de magnesio',
  'acetato de tocoferol',
  'citrato de zinc',
  'gluconato de manganeso',
  'acetato de retinol',
  'biotina',
  'colecalciferol',
]
const SABORIZANTES = 'saborizante natural y saborizante artificial'

/** Catalogue order. The page shows them shuffled (see src/lib/orden.ts). */
export const PRODUCTOS: readonly Producto[] = [
  producto({
    id: 'creatina',
    nombre: 'Creatina',
    completo: 'Creatina sin sabor',
    sabor: 'Sin sabor',
    saborRojo: false,
    dato: '5 g de creatina monohidratada (micronizada) por porción. Un solo ingrediente.',
    denominacion: 'Suplemento alimenticio en polvo a base de creatina',
    contenidoNeto: '300 g (0.66 lb)',
    contenidoNetoG: 300,
    porcionG: 5,
    porciones: 60,
    contenidoEnergetico: { porcion: { kj: 83.68, kcal: 20 }, cien: { kj: 1673.6, kcal: 400 } },
    aguaMl: 236,
    aguaOz: '8 oz',
    frecuencia: 'Consúmelo de una a dos veces por día.',
    nota: 'Se disuelve fácil y no tiene sabor, así que puedes mezclarla con tu bebida habitual.',
    tabla: {
      filas: [
        ['Proteínas', '5.00 g', '100.00 g'],
        ['Grasas (lípidos)', '0.00 g', '0.00 g'],
        ['Carbohidratos', '0.00 g', '0.00 g'],
        ['Sodio', '0.00 mg', '0.00 mg'],
        ['Creatina monohidratada (micronizada)', '5.00 g', '100 g'],
      ],
      separador: 5,
    },
    lista: ['creatina monohidratada (micronizada)'],
  }),
  producto({
    id: 'electrolitos',
    nombre: 'Electrolitos',
    completo: 'Electrolitos Citrus Punch',
    sabor: 'Citrus Punch',
    saborRojo: true,
    dato: 'Por porción: 1060 mg de mezcla de electrolitos (sodio, potasio y magnesio) y 500 mg de taurina.',
    denominacion: 'Suplemento alimenticio en polvo a base de electrolitos',
    contenidoNeto: '400 g (0.88 lb)',
    contenidoNetoG: 400,
    porcionG: 8,
    porciones: 50,
    contenidoEnergetico: { porcion: { kj: 51.88, kcal: 12.4 }, cien: { kj: 648.52, kcal: 155 } },
    aguaMl: 296,
    aguaOz: '10 oz',
    frecuencia: 'Consúmelo de una a dos veces por día.',
    nota: 'Sabor Citrus Punch, endulzado con sucralosa y stevia. 12.4 kcal por porción.',
    advertencia: {
      titulo: 'Contiene sodio',
      texto: 'Contiene sodio. Si llevas una dieta baja en sodio, consulta a un profesional de la salud antes de consumirlo.',
    },
    tabla: {
      filas: [
        ['Proteínas', '0.00 g', '0.00 g'],
        ['Grasas (lípidos)', '0.00 g', '0.00 g'],
        ['Carbohidratos', '3.10 g', '38.75 g'],
        ['Sodio', '800 mg', '—'],
        ['Taurina', '500 mg', '—'],
        ['Potasio (cloruro de potasio)', '200 mg', '—'],
        ['Magnesio (citrato de magnesio)', '60 mg', '—'],
      ],
      separador: 4,
      pie: '—: sodio, taurina, potasio y magnesio se muestran solo por porción.',
    },
    lista: [
      'cloruro de sodio',
      'taurina',
      'citrato de magnesio',
      'cloruro de potasio',
      'maltodextrina',
      SABORIZANTES,
      'ácido cítrico',
      'ácido málico',
      'dióxido de silicio',
      { endulzante: 'sucralosa', mgPor100g: 210 },
      { endulzante: 'stevia', mgPor100g: 80 },
    ],
  }),
  producto({
    id: 'colageno',
    nombre: 'Colágeno',
    completo: 'Colágeno sin sabor',
    sabor: 'Sin sabor',
    saborRojo: false,
    dato: 'Por porción: 5 g de colágeno hidrolizado, 300 mg de vitamina C y 300 µg de biotina.',
    denominacion: 'Suplemento alimenticio en polvo a base de colágeno hidrolizado',
    contenidoNeto: '201 g (0.44 lb)',
    contenidoNetoG: 201,
    porcionG: 6.7,
    porciones: 30,
    contenidoEnergetico: { porcion: { kj: 75.31, kcal: 18 }, cien: { kj: 1124.41, kcal: 268.74 } },
    aguaMl: 236,
    aguaOz: '8–10 oz',
    frecuencia: null,
    nota: 'No tiene sabor, así que puedes mezclarlo con tu bebida habitual. Lleva lecitina de soya.',
    tabla: {
      filas: zip(
        ['4.50 g', '0.00 g', '0.00 g', '0.00 mg', '5 g', '1 g', '300 mg', '50 mg', '15 mg', '15 mg', '2 mg', '1 000 µg', '300 µg', '10 µg'],
        [
          '67.19 g',
          '0.00 g',
          '0.00 g',
          '0.00 mg',
          '77.4 g',
          '14.9 g',
          '4.5 g',
          '746.5 mg',
          '224 mg',
          '224 mg',
          '29.9 mg',
          '14.9 mg',
          '4.5 mg',
          '149.3 µg',
        ],
      ),
      separador: 5,
    },
    lista: [...COLAGENO_LISTA, 'lecitina de soya'],
  }),
  producto({
    id: 'colageno-berry',
    nombre: 'Colágeno',
    completo: 'Colágeno sabor Berry',
    sabor: 'Sabor Berry',
    saborRojo: true,
    dato: 'Por porción: 5 g de colágeno hidrolizado, 300 mg de vitamina C y 300 µg de biotina.',
    denominacion: 'Suplemento alimenticio en polvo a base de colágeno hidrolizado',
    contenidoNeto: '300 g (0.66 lb)',
    contenidoNetoG: 300,
    porcionG: 10,
    porciones: 30,
    contenidoEnergetico: { porcion: { kj: 95.4, kcal: 22.8 }, cien: { kj: 953.95, kcal: 228 } },
    aguaMl: 236,
    aguaOz: '8–10 oz',
    frecuencia: null,
    nota: 'Sabor Berry, endulzado con stevia y sucralosa. Lleva lecitina de soya y colorantes (rojo 6, rojo 5 y amarillo 5).',
    tabla: {
      filas: zip(
        [
          '4.50 g',
          '0.00 g',
          '1.20 g',
          '10.55 mg',
          '5 g',
          '1 g',
          '300 mg',
          '50 mg',
          '15 mg',
          '15 mg',
          '2 mg',
          '1 000 µg',
          '300 µg',
          '10 µg',
        ],
        [
          '45.00 g',
          '0.00 g',
          '12.00 g',
          '105.50 mg',
          '50 g',
          '10 g',
          '3 g',
          '500 mg',
          '150 mg',
          '150 mg',
          '20 mg',
          '10 mg',
          '3 mg',
          '100 µg',
        ],
      ),
      separador: 5,
    },
    lista: [
      ...COLAGENO_LISTA,
      SABORIZANTES,
      'maltodextrina',
      'ácido cítrico',
      'ácido málico',
      'goma xantana',
      'lecitina de soya',
      'dióxido de silicio',
      { endulzante: 'stevia', mgPor100g: 180 },
      { endulzante: 'sucralosa', mgPor100g: 180 },
      'colorante (rojo 6, rojo 5 y amarillo 5)',
    ],
  }),
]

/** The note Cómo prepararlo highlights: the product's advertencia if it has one (`aviso`), else its "Ten en cuenta" note. */
export const notaPreparar = (p: Producto): Advertencia & { aviso: boolean } =>
  p.advertencia ? { ...p.advertencia, aviso: true } : { titulo: 'Ten en cuenta', texto: p.nota, aviso: false }

const productoDe = (id: ProductoId): Producto =>
  requerir(
    PRODUCTOS.find((p) => p.id === id),
    id,
  )

export const PRODUCTO: Readonly<Record<ProductoId, Producto>> = {
  creatina: productoDe('creatina'),
  electrolitos: productoDe('electrolitos'),
  colageno: productoDe('colageno'),
  'colageno-berry': productoDe('colageno-berry'),
}

/** What else the facility processes (allergen statement). */
const PROCESA = 'ingredientes derivados de soya, leche, cacahuate, nueces, pescado, crustáceos, mariscos y trigo'
/** Precautions printed on every label, sentence by sentence so other copy can quote them; PRECAUCIONES is the printed text. */
export const PRECAUCION = {
  ninos: 'No se deje al alcance de los niños.',
  susceptible: 'Si es susceptible a alguno de los ingredientes evite su consumo.',
  guardar: 'Manténgase en un lugar fresco y seco.',
  porPeso: 'Este producto se vende por peso no por volumen.',
  procesa: PROCESA,
  alergenos: `Elaborado en una instalación que también procesa ${PROCESA}.`,
} as const
export const POR_PESO = PRECAUCION.porPeso
export const PRECAUCIONES = [
  `${PRECAUCION.ninos} ${PRECAUCION.susceptible}`,
  `${PRECAUCION.guardar} ${PRECAUCION.porPeso}`,
  PRECAUCION.alergenos,
] as const

export const GMP = 'Fabricado en instalación con certificación GMP'

/* ---------- derived copy ---------- */
/** "Citrus Punch" / "Berry" / "Sin sabor": the flavour without the "Sabor " prefix. */
export const saborCorto = (p: Producto) => p.sabor.replace('Sabor ', '')
/** The name alone, with the flavour only where two products share a name: "Creatina", "Colágeno", "Colágeno Berry". */
export const nombreCorto = (p: Producto) =>
  p.sabor !== 'Sin sabor' && PRODUCTOS.some((q) => q.id !== p.id && q.nombre === p.nombre) ? `${p.nombre} ${saborCorto(p)}` : p.nombre
/** "Sin sabor · 300 g" */
export const sublinea = (p: Producto) => `${p.sabor} · ${p.contenidoNetoG} g`
/** Factual alt text: no claims. */
export const altBote = (p: Producto) => `Bote de ${p.completo}, ${p.contenidoNetoG} g`

/* ---------- tub images (Blender renders, public/botes/) ---------- */
export type Formato = 'avif' | 'webp'
export const BOTES = '/botes'
export const imagenes = {
  /** Shop card still, 300 × 320 (1×) / 600 × 640 (2×), transparent. */
  tarjeta: (id: ProductoId, f: Formato, x2 = false) => `${BOTES}/tarjeta/${id}${x2 ? '' : '-300'}.${f}`,
  /** Tight crop of the card still for slots ≤ 72 css px; 72 px (1×) / 144 px (2×) tall. */
  mini: (id: ProductoId, f: Formato, x2 = false) => `${BOTES}/mini/${id}-${x2 ? 144 : 72}.${f}`,
  /** Turntable frame k (0–9 = 0–90°); dense = 720 × 900, else 432 × 540. */
  giro: (id: ProductoId, k: number, f: Formato, dense: boolean) =>
    `${BOTES}/giro/${id}/${dense ? '' : 's'}${String(k).padStart(2, '0')}.${f}`,
  /** Label reader: still that faces the nutrition table or the instructions. */
  fija: (id: ProductoId, vista: 'tabla' | 'instr', f: Formato) => `${BOTES}/lector/fijas/${id}-${vista}.${f}`,
  /** Label reader: flat 3× reading panel. */
  zoom: (id: ProductoId, vista: 'tabla' | 'instr') => `${BOTES}/lector/zoom/${id}-${vista}.webp`,
  /** Label reader: the 3D tub's label texture, or its foil mask ('-rim'). */
  etiqueta: (id: ProductoId, rim: '' | '-rim' = '') => `${BOTES}/lector/etiquetas/${id}${rim}.webp`,
} as const
