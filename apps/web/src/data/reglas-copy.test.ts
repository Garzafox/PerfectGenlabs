/* The copy-compliance rules (reglas-copy.json, also read by scripts/revisar-copy.py against the rendered pages) run here
   over every string the data modules hold, so forbidden wording fails CI before anyone renders a page. */
import { describe, expect, it } from 'vitest'
import { requerir } from '#/lib/requerir'
import { INGREDIENTES } from './glosario'
import { TERMINOS } from './etiqueta'
import * as negocio from './negocio'
import { agregarProducto, fraseEnvio, textoPedido, pedido } from './pedido'
import type { LugarEnvio } from './pedido'
import { PREGUNTAS, respuestaDe } from './preguntas'
import { PRECAUCIONES, PRODUCTOS } from './productos'
import REGLAS from './reglas-copy.json'
import { DATOS } from './tablero'

/** Lower-case, accents stripped: what the rules are written against. */
const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')

/** Every string under a value, with the path that leads to it. */
function textos(v: unknown, ruta: string, out: Array<[string, string]> = []) {
  if (typeof v === 'string') out.push([ruta, v])
  else if (Array.isArray(v)) v.forEach((x, i) => textos(x, `${ruta}[${i}]`, out))
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) textos(x, `${ruta}.${k}`, out)
  return out
}

const LUGARES: LugarEnvio[] = ['carrito', 'tienda', 'aviso', 'sugerencia', 'vacio', 'etiqueta']
const COPY: Array<[string, string]> = [
  ...textos(negocio, 'negocio'),
  ...textos(PRODUCTOS, 'PRODUCTOS'),
  ...textos(PRECAUCIONES, 'PRECAUCIONES'),
  ...textos(INGREDIENTES, 'INGREDIENTES'),
  ...textos(TERMINOS, 'TERMINOS'),
  ...PREGUNTAS.flatMap((q) => textos({ ...q, respuesta: respuestaDe(q, PRODUCTOS) }, `PREGUNTAS.${q.id}`)),
  ...DATOS.flatMap((d) => textos({ ...d, valor: PRODUCTOS.map((p) => d.valor(p)) }, `DATOS.${d.titulo}`)),
  ...[0, 1, 2, 3, 4].flatMap((n) => LUGARES.map((l): [string, string] => [`fraseEnvio(${n}, ${l})`, fraseEnvio(n, l)])),
  ...PRODUCTOS.flatMap((p) => textos(agregarProducto([], p.id), `agregarProducto(${p.id})`)),
  ['textoPedido', textoPedido(pedido(PRODUCTOS.map((p) => ({ id: p.id, cantidad: 1 }))))],
]

describe('reglas de copy', () => {
  it('reads the data it is meant to check', () => {
    expect(COPY.length).toBeGreaterThan(300)
  })

  it.each(REGLAS.errores.map((r) => [r.por, r.rx]))('no data string says: %s', (_, rx) => {
    const re = new RegExp(rx)
    expect(COPY.filter(([, t]) => re.test(norm(t)))).toEqual([])
  })

  it.each(REGLAS.errores_sin_normalizar.map((r) => [r.por, r.rx]))('no data string says: %s', (_, rx) => {
    const re = new RegExp(rx, 'i')
    expect(COPY.filter(([, t]) => re.test(t))).toEqual([])
  })

  it('has the leyenda and the precautions the pages must show', () => {
    const todo = norm(COPY.map(([, t]) => t).join('\n'))
    const enDatos = [
      'este producto no es un medicamento',
      'responsabilidad de quien',
      'no se deje al alcance',
      'contiene sodio',
      'porfirio diaz',
    ]
    for (const r of REGLAS.requeridos.filter((r) => enDatos.some((x) => r.rx.startsWith(x)))) {
      expect(todo, r.por).toMatch(new RegExp(r.rx))
    }
    expect(norm(negocio.LEYENDA)).toContain(REGLAS.leyenda)
  })

  it('never gives Colágeno a daily frequency', () => {
    const dosis = new RegExp(requerir(REGLAS.avisos.find((r) => r.por.includes('Colágeno'))).rx)
    for (const p of PRODUCTOS.filter((p) => p.denominacion.includes('colágeno'))) {
      expect(textos(p, p.id).filter(([, t]) => dosis.test(norm(t)))).toEqual([])
    }
  })
})
