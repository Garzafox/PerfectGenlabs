import { describe, expect, test } from 'vitest'
import { requerir } from '#/lib/requerir'
import { notaPreparar, PRECAUCIONES, PRODUCTO, PRODUCTOS, porPorcion, tramo } from '#/data/productos'

/* The strings below are printed on the labels: the derived copy must reproduce them exactly. */
describe('texto derivado de la etiqueta', () => {
  test('ingredientes', () => {
    expect(PRODUCTO.creatina.ingredientes).toBe('Creatina monohidratada (micronizada).')
    expect(PRODUCTO.electrolitos.ingredientes).toBe(
      'Cloruro de sodio, taurina, citrato de magnesio, cloruro de potasio, maltodextrina, saborizante natural y saborizante artificial, ácido cítrico, ácido málico, dióxido de silicio, sucralosa 210 mg/100 g y stevia 80 mg/100 g.',
    )
    expect(PRODUCTO.colageno.ingredientes).toBe(
      'Colágeno hidrolizado bovino (tipo 1), L-lisina, ácido ascórbico, citrato de magnesio, acetato de tocoferol, citrato de zinc, gluconato de manganeso, acetato de retinol, biotina, colecalciferol y lecitina de soya.',
    )
    expect(PRODUCTO['colageno-berry'].ingredientes).toBe(
      'Colágeno hidrolizado bovino (tipo 1), L-lisina, ácido ascórbico, citrato de magnesio, acetato de tocoferol, citrato de zinc, gluconato de manganeso, acetato de retinol, biotina, colecalciferol, saborizante natural y saborizante artificial, maltodextrina, ácido cítrico, ácido málico, goma xantana, lecitina de soya, dióxido de silicio, stevia 180 mg/100 g, sucralosa 180 mg/100 g y colorante (rojo 6, rojo 5 y amarillo 5).',
    )
  })

  test('un tramo de la lista es texto de la etiqueta', () => {
    for (const p of PRODUCTOS) {
      for (let a = 0; a < p.lista.length; a++)
        for (let b = a + 1; b <= p.lista.length; b++) expect(p.ingredientes).toContain(tramo(p, a, b))
    }
  })

  test('contenido energético', () => {
    expect(PRODUCTOS.map((p) => p.tabla.filas[0])).toEqual([
      ['Contenido energético', '83.68 kJ / 20.00 kcal', '1673.60 kJ / 400.00 kcal'],
      ['Contenido energético', '51.88 kJ / 12.40 kcal', '648.52 kJ / 155.00 kcal'],
      ['Contenido energético', '75.31 kJ / 18.00 kcal', '1124.41 kJ / 268.74 kcal'],
      ['Contenido energético', '95.40 kJ / 22.80 kcal', '953.95 kJ / 228.00 kcal'],
    ])
    expect(PRODUCTOS.map((p) => p.kcal)).toEqual(['20', '12.4', '18', '22.8'])
  })

  test('endulzantes, sodio y preparación', () => {
    expect(PRODUCTOS.map((p) => p.endulzantes)).toEqual([null, 'Sucralosa y stevia', null, 'Stevia y sucralosa'])
    expect(PRODUCTOS.map((p) => p.sodio)).toEqual([null, '800 mg', null, '10.55 mg'])
    expect(PRODUCTO.electrolitos.preparacion).toBe(
      'Mezcla un scoop (8 g) en 296 ml (10 oz) de agua fría o la bebida de tu preferencia y agita 30 segundos.',
    )
    expect(PRODUCTO.colageno.preparacion).toBe(
      'Mezcla un scoop (6.7 g) en 236 ml (8–10 oz) de agua fría o la bebida de tu preferencia y agita 30 segundos.',
    )
  })

  test('modo de empleo: la preparación y, salvo en el colágeno, la frecuencia', () => {
    expect(PRODUCTO.creatina.modoEmpleo).toBe(`${PRODUCTO.creatina.preparacion} Consúmelo de una a dos veces por día.`)
    for (const p of [PRODUCTO.colageno, PRODUCTO['colageno-berry']]) {
      expect(p.frecuencia).toBeNull()
      expect(p.modoEmpleo).toBe(p.preparacion)
      expect(p.modoEmpleo).not.toMatch(/d[ií]a|diari|veces/)
    }
  })

  test('la advertencia encabeza la nota de preparación; sin ella, la nota', () => {
    expect(notaPreparar(PRODUCTO.electrolitos)).toEqual({
      titulo: 'Contiene sodio',
      texto: 'Contiene sodio. Si llevas una dieta baja en sodio, consulta a un profesional de la salud antes de consumirlo.',
      aviso: true,
    })
    expect(notaPreparar(PRODUCTO.creatina)).toEqual({ titulo: 'Ten en cuenta', texto: PRODUCTO.creatina.nota, aviso: false })
  })

  test('precauciones', () => {
    expect(PRECAUCIONES).toEqual([
      'No se deje al alcance de los niños. Si es susceptible a alguno de los ingredientes evite su consumo.',
      'Manténgase en un lugar fresco y seco. Este producto se vende por peso no por volumen.',
      'Elaborado en una instalación que también procesa ingredientes derivados de soya, leche, cacahuate, nueces, pescado, crustáceos, mariscos y trigo.',
    ])
  })
})

/* Prose that restates label facts: it stays hand-written, so these keep it in step with the facts. */
describe('la prosa coincide con la etiqueta', () => {
  test('la nota menciona sus endulzantes y kcal', () => {
    for (const p of PRODUCTOS) if (p.endulzantes) expect(p.nota).toContain(`endulzado con ${p.endulzantes.toLowerCase()}`)
    expect(PRODUCTO.electrolitos.nota).toContain(`${PRODUCTO.electrolitos.kcal} kcal por porción`)
  })

  test('el dato de la tarjeta usa las cantidades de la tabla', () => {
    const e = PRODUCTO.electrolitos
    const mg = (fila: string) => parseFloat(requerir(porPorcion(e, fila)))
    expect(e.dato).toContain(`${mg('Sodio') + mg('Potasio') + mg('Magnesio')} mg de mezcla de electrolitos`)
    expect(e.dato).toContain(`${porPorcion(e, 'Taurina')} de taurina`)
    for (const p of [PRODUCTO.colageno, PRODUCTO['colageno-berry']]) {
      expect(p.dato).toBe(
        `Por porción: ${porPorcion(p, 'Colágeno hidrolizado')} de colágeno hidrolizado, ${porPorcion(p, 'Vitamina C')} de vitamina C y ${porPorcion(p, 'Biotina')} de biotina.`,
      )
    }
  })

  test('sólo Electrolitos y Colágeno Berry llevan sodio', () => {
    expect(PRODUCTOS.filter((p) => p.sodio).map((p) => p.id)).toEqual(['electrolitos', 'colageno-berry'])
  })
})
