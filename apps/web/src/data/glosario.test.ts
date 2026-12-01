import { describe, expect, test } from 'vitest'
import { requerir } from '#/lib/requerir'
import { GRUPOS, INGREDIENTES } from '#/data/glosario'
import { PRODUCTO, PRODUCTOS } from '#/data/productos'

describe('glosario', () => {
  test('cantidades y lugares en la lista', () => {
    expect(Object.fromEntries(Object.entries(INGREDIENTES).map(([id, it]) => [id, it.en]))).toEqual({
      creatina: { creatina: ['5 g', '1.º de 1'] },
      colageno: { colageno: ['5 g', '1.º de 11'], 'colageno-berry': ['5 g', '1.º de 20'] },
      taurina: { electrolitos: ['500 mg', '2.º de 11'] },
      lisina: { colageno: ['1 g', '2.º de 11'], 'colageno-berry': ['1 g', '2.º de 20'] },
      sodio: { electrolitos: ['800 mg', '1.º de 11'] },
      potasio: { electrolitos: ['200 mg', '4.º de 11'] },
      magnesio: { electrolitos: ['60 mg', '3.º de 11'], colageno: ['15 mg', '4.º de 11'], 'colageno-berry': ['15 mg', '4.º de 20'] },
      zinc: { colageno: ['15 mg', '6.º de 11'], 'colageno-berry': ['15 mg', '6.º de 20'] },
      manganeso: { colageno: ['2 mg', '7.º de 11'], 'colageno-berry': ['2 mg', '7.º de 20'] },
      vitc: { colageno: ['300 mg', '3.º de 11'], 'colageno-berry': ['300 mg', '3.º de 20'] },
      vite: { colageno: ['50 mg', '5.º de 11'], 'colageno-berry': ['50 mg', '5.º de 20'] },
      vita: { colageno: ['1 000 µg', '8.º de 11'], 'colageno-berry': ['1 000 µg', '8.º de 20'] },
      vitd: { colageno: ['10 µg', '10.º de 11'], 'colageno-berry': ['10 µg', '10.º de 20'] },
      biotina: { colageno: ['300 µg', '9.º de 11'], 'colageno-berry': ['300 µg', '9.º de 20'] },
      endulz: {
        electrolitos: ['210 mg y 80 mg por 100 g', '10.º y 11.º de 11'],
        'colageno-berry': ['180 mg y 180 mg por 100 g', '18.º y 19.º de 20'],
      },
      malto: {
        electrolitos: ['3.10 g de carbohidratos por porción', '5.º de 11'],
        'colageno-berry': ['1.20 g de carbohidratos por porción', '12.º de 20'],
      },
      lecitina: { colageno: ['No se declara la cantidad', '11.º de 11'], 'colageno-berry': ['No se declara la cantidad', '16.º de 20'] },
    })
  })

  test('cada grupo nombra ingredientes que existen', () => {
    expect(GRUPOS.flatMap((g) => g.ids).sort()).toEqual(Object.keys(INGREDIENTES).sort())
  })

  test('cada producto tiene al menos un ingrediente en el glosario', () => {
    for (const p of PRODUCTOS) expect(Object.values(INGREDIENTES).some((it) => it.en[p.id])).toBe(true)
  })

  test('sigue a la tabla cuando cambia', () => {
    const [, porcion] = requerir(PRODUCTO.electrolitos.tabla.filas.find(([n]) => n === 'Taurina'))
    expect(requerir(INGREDIENTES.taurina.en.electrolitos)[0]).toBe(porcion)
  })
})
