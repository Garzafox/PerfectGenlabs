/* Tablero: the eight label facts compared across the four products. Description only, read off the labels. */
import type { Producto } from './productos'
import { saborCorto } from './productos'

export type Valor =
  | { tipo: 'num'; v: string; u: string; fuente: string }
  | { tipo: 'txt'; t: string; u?: string; tenue?: boolean; fuente: string }
  | { tipo: 'si'; d: string; fuente: string }

export interface Dato {
  titulo: string
  sub: string
  /** What the fact means, shown in the read-out panel. */
  definicion: string
  valor: (p: Producto) => Valor
}

const endulzantesEnIngredientes = (p: Producto) =>
  (p.ingredientes.match(/(sucralosa|stevia)[^,]*(,| y) ?(stevia|sucralosa)[^,.]*/i) ?? [''])[0]

export const DATOS: readonly Dato[] = [
  {
    titulo: 'Porción',
    sub: 'g por scoop',
    definicion: 'Lo que mide un scoop. La tabla nutrimental declara todos sus valores por porción y por 100 g.',
    valor: (p) => ({ tipo: 'num', v: String(p.porcionG), u: 'g', fuente: `Porción ${p.porcionG} g` }),
  },
  {
    titulo: 'Porciones',
    sub: 'por envase',
    definicion: 'Cuántos scoops trae el bote: contenido neto entre porción.',
    valor: (p) => ({ tipo: 'num', v: String(p.porciones), u: 'porciones', fuente: `${p.porciones} porciones por envase` }),
  },
  {
    titulo: 'Contenido neto',
    sub: 'peso del polvo',
    definicion: 'El peso del polvo, sin contar el bote. Se vende por peso, no por volumen.',
    valor: (p) => ({ tipo: 'num', v: String(p.contenidoNetoG), u: 'g', fuente: `Cont. net ${p.contenidoNeto}` }),
  },
  {
    titulo: 'kcal',
    sub: 'por porción',
    definicion: 'Contenido energético de una porción, tal como aparece en la tabla nutrimental (también en kJ).',
    valor: (p) => ({
      tipo: 'num',
      v: p.kcal,
      u: 'kcal',
      fuente: `Contenido energético: ${p.tabla.filas[0][1]} por porción`,
    }),
  },
  {
    titulo: 'Se mezcla en',
    sub: 'agua fría',
    definicion: 'Mililitros de agua fría o de la bebida de tu preferencia para un scoop, según el modo de empleo.',
    valor: (p) => ({ tipo: 'num', v: String(p.aguaMl), u: `ml · ${p.aguaOz}`, fuente: p.preparacion }),
  },
  {
    titulo: 'Sabor',
    sub: 'en la etiqueta',
    definicion: 'El sabor impreso al frente del bote.',
    valor: (p) => ({ tipo: 'txt', t: saborCorto(p), fuente: `Al frente: ${p.sabor.toUpperCase()}` }),
  },
  {
    titulo: 'Endulzantes',
    sub: 'edulcorantes',
    definicion: 'Edulcorantes que aparecen en la lista de ingredientes, con su cantidad por 100 g.',
    valor: (p) =>
      p.endulzantes
        ? { tipo: 'txt', t: p.endulzantes, fuente: endulzantesEnIngredientes(p) }
        : { tipo: 'txt', t: 'Ninguno', tenue: true, fuente: 'La lista de ingredientes no incluye edulcorantes.' },
  },
  {
    titulo: 'Contiene sodio',
    sub: 'por porción',
    definicion: 'Si la tabla nutrimental declara sodio y cuánto trae una porción.',
    valor: (p) =>
      p.sodio
        ? { tipo: 'si', d: p.sodio, fuente: `Sodio: ${p.sodio} por porción${p.advertencia ? '. ' + p.advertencia : ''}` }
        : { tipo: 'txt', t: 'No', u: '0 mg', fuente: 'Sodio: 0.00 mg por porción' },
  },
]

/** Plain-text value, for aria labels. */
export const valorTexto = (x: Valor) =>
  x.tipo === 'si' ? `Sí ${x.d}` : x.tipo === 'txt' ? x.t + (x.u ? ' ' + x.u : '') : `${x.v} ${x.u}`
/** Short value for the read-out's "all four products" list. */
export const valorCorto = (x: Valor) =>
  x.tipo === 'si' ? `Sí · ${x.d}` : x.tipo === 'txt' ? x.t : `${x.v} ${x.u.split(' · ')[0]}`
