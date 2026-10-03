/* The four products, transcribed from the tub labels (docs/productos.md). Single source of truth for every section.
   Copy rules (docs/mexico-suplementos-publicidad.md): describe composition, preparation and storage only — never effects. */

export type ProductoId = 'creatina' | 'electrolitos' | 'colageno' | 'colageno-berry'

/** One row of the nutrition table: name, per serving, per 100 g ('—' = declared per serving only). */
export type FilaNutrimental = readonly [nombre: string, porPorcion: string, por100g: string]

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
  kcal: string
  aguaMl: number
  aguaOz: string
  endulzantes: string | null
  sodio: string | null
  /** Preparation, as on the label. */
  preparacion: string
  /** Daily frequency, only where the label allows it (never for Colágeno). */
  frecuencia: string | null
  /** "Ten en cuenta" note in Cómo prepararlo. */
  nota: string
  /** Product-specific precaution (Electrolitos: sodium). */
  advertencia?: string
  tabla: {
    filas: readonly FilaNutrimental[]
    /** Index of the first row after the thick separator. */
    separador: number
    pie?: string
  }
  ingredientes: string
}

const COLAGENO_FILAS = [
  'Contenido energético',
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
  COLAGENO_FILAS.map((nombre, i) => [nombre, porPorcion[i], por100g[i]] as const)
const COLAGENO_INGREDIENTES =
  'Colágeno hidrolizado bovino (tipo 1), L-lisina, ácido ascórbico, citrato de magnesio, acetato de tocoferol, citrato de zinc, gluconato de manganeso, acetato de retinol, biotina, colecalciferol'
const PREPARA = (g: number, ml: number, oz: string) =>
  `Mezcla un scoop (${g} g) en ${ml} ml (${oz}) de agua fría o la bebida de tu preferencia y agita 30 segundos.`

/** Catalogue order. The page shows them shuffled (see src/lib/orden.ts). */
export const PRODUCTOS: readonly Producto[] = [
  {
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
    kcal: '20',
    aguaMl: 236,
    aguaOz: '8 oz',
    endulzantes: null,
    sodio: null,
    preparacion: PREPARA(5, 236, '8 oz'),
    frecuencia: 'Consúmelo de una a dos veces por día.',
    nota: 'Se disuelve fácil y no tiene sabor, así que puedes mezclarla con tu bebida habitual.',
    tabla: {
      filas: [
        ['Contenido energético', '83.68 kJ / 20.00 kcal', '1673.60 kJ / 400.00 kcal'],
        ['Proteínas', '5.00 g', '100.00 g'],
        ['Grasas (lípidos)', '0.00 g', '0.00 g'],
        ['Carbohidratos', '0.00 g', '0.00 g'],
        ['Sodio', '0.00 mg', '0.00 mg'],
        ['Creatina monohidratada (micronizada)', '5.00 g', '100 g'],
      ],
      separador: 5,
    },
    ingredientes: 'Creatina monohidratada (micronizada).',
  },
  {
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
    kcal: '12.4',
    aguaMl: 296,
    aguaOz: '10 oz',
    endulzantes: 'Sucralosa y stevia',
    sodio: '800 mg',
    preparacion: PREPARA(8, 296, '10 oz'),
    frecuencia: 'Consúmelo de una a dos veces por día.',
    nota: 'Sabor Citrus Punch, endulzado con sucralosa y stevia. 12.4 kcal por porción.',
    advertencia:
      'Contiene sodio. Si llevas una dieta baja en sodio, consulta a un profesional de la salud antes de consumirlo.',
    tabla: {
      filas: [
        ['Contenido energético', '51.88 kJ / 12.40 kcal', '648.52 kJ / 155.00 kcal'],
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
    ingredientes:
      'Cloruro de sodio, taurina, citrato de magnesio, cloruro de potasio, maltodextrina, saborizante natural y saborizante artificial, ácido cítrico, ácido málico, dióxido de silicio, sucralosa 210 mg/100 g y stevia 80 mg/100 g.',
  },
  {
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
    kcal: '18',
    aguaMl: 236,
    aguaOz: '8–10 oz',
    endulzantes: null,
    sodio: null,
    preparacion: PREPARA(6.7, 236, '8–10 oz'),
    frecuencia: null,
    nota: 'No tiene sabor, así que puedes mezclarlo con tu bebida habitual. Lleva lecitina de soya.',
    tabla: {
      filas: zip(
        ['75.31 kJ / 18.00 kcal', '4.50 g', '0.00 g', '0.00 g', '0.00 mg', '5 g', '1 g', '300 mg', '50 mg', '15 mg', '15 mg', '2 mg', '1 000 µg', '300 µg', '10 µg'],
        ['1124.41 kJ / 268.74 kcal', '67.19 g', '0.00 g', '0.00 g', '0.00 mg', '77.4 g', '14.9 g', '4.5 g', '746.5 mg', '224 mg', '224 mg', '29.9 mg', '14.9 mg', '4.5 mg', '149.3 µg'],
      ),
      separador: 5,
    },
    ingredientes: `${COLAGENO_INGREDIENTES} y lecitina de soya.`,
  },
  {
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
    kcal: '22.8',
    aguaMl: 236,
    aguaOz: '8–10 oz',
    endulzantes: 'Stevia y sucralosa',
    sodio: '10.55 mg',
    preparacion: PREPARA(10, 236, '8–10 oz'),
    frecuencia: null,
    nota: 'Sabor Berry, endulzado con stevia y sucralosa. Lleva lecitina de soya y colorantes (rojo 6, rojo 5 y amarillo 5).',
    tabla: {
      filas: zip(
        ['95.40 kJ / 22.80 kcal', '4.50 g', '0.00 g', '1.20 g', '10.55 mg', '5 g', '1 g', '300 mg', '50 mg', '15 mg', '15 mg', '2 mg', '1 000 µg', '300 µg', '10 µg'],
        ['953.95 kJ / 228.00 kcal', '45.00 g', '0.00 g', '12.00 g', '105.50 mg', '50 g', '10 g', '3 g', '500 mg', '150 mg', '150 mg', '20 mg', '10 mg', '3 mg', '100 µg'],
      ),
      separador: 5,
    },
    ingredientes: `${COLAGENO_INGREDIENTES}, saborizante natural y saborizante artificial, maltodextrina, ácido cítrico, ácido málico, goma xantana, lecitina de soya, dióxido de silicio, stevia 180 mg/100 g, sucralosa 180 mg/100 g y colorante (rojo 6, rojo 5 y amarillo 5).`,
  },
]

export const PRODUCTO: Readonly<Record<ProductoId, Producto>> = Object.fromEntries(
  PRODUCTOS.map((p) => [p.id, p]),
) as Record<ProductoId, Producto>

export const POR_PESO = 'Este producto se vende por peso no por volumen.'
/** Precautions printed on every label. */
export const PRECAUCIONES = [
  'No se deje al alcance de los niños. Si es susceptible a alguno de los ingredientes evite su consumo.',
  `Manténgase en un lugar fresco y seco. ${POR_PESO}`,
  'Elaborado en una instalación que también procesa ingredientes derivados de soya, leche, cacahuate, nueces, pescado, crustáceos, mariscos y trigo.',
] as const

export const GMP = 'Fabricado en instalación con certificación GMP'

/* ---------- derived copy ---------- */
/** "Citrus Punch" / "Berry" / "Sin sabor": the flavour without the "Sabor " prefix. */
export const saborCorto = (p: Producto) => p.sabor.replace('Sabor ', '')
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
  /** Base folder of the reader's label textures and zoom panels. */
  lector: `${BOTES}/lector/`,
} as const
