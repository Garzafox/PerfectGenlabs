import { describe, expect, test } from 'vitest'
import { PRODUCTOS } from '#/data/productos'
import { requerir } from '#/lib/requerir'
import { DATOS, unidad, valorCorto } from '#/data/tablero'

const dato = (titulo: string) => requerir(DATOS.find((d) => d.titulo === titulo))

describe('tablero', () => {
  test('valores cortos de los ocho datos (catálogo: creatina, electrolitos, colágeno, colágeno berry)', () => {
    expect(Object.fromEntries(DATOS.map((d) => [d.titulo, PRODUCTOS.map((p) => valorCorto(d.valor(p)))]))).toEqual({
      Porción: ['5 g', '8 g', '6.7 g', '10 g'],
      Porciones: ['60 porciones', '50 porciones', '30 porciones', '30 porciones'],
      'Contenido neto': ['300 g', '400 g', '201 g', '300 g'],
      kcal: ['20 kcal', '12.4 kcal', '18 kcal', '22.8 kcal'],
      'Se mezcla en': ['236 ml', '296 ml', '236 ml', '236 ml'],
      Sabor: ['Sin sabor', 'Citrus Punch', 'Sin sabor', 'Berry'],
      Endulzantes: ['Ninguno', 'Sucralosa y stevia', 'Ninguno', 'Stevia y sucralosa'],
      'Contiene sodio': ['No', 'Sí · 800 mg', 'No', 'Sí · 10.55 mg'],
    })
  })

  test('la unidad completa lleva la equivalencia en oz', () => {
    const x = dato('Se mezcla en').valor(requerir(PRODUCTOS[1]))
    expect(x.tipo === 'num' && [unidad(x), unidad(x, true)]).toEqual(['ml · 10 oz', 'ml'])
  })

  test('fuentes: lo que dice la etiqueta', () => {
    const fuentes = (titulo: string) => PRODUCTOS.map((p) => dato(titulo).valor(p).fuente)
    expect(fuentes('kcal')).toEqual([
      'Contenido energético: 83.68 kJ / 20.00 kcal por porción',
      'Contenido energético: 51.88 kJ / 12.40 kcal por porción',
      'Contenido energético: 75.31 kJ / 18.00 kcal por porción',
      'Contenido energético: 95.40 kJ / 22.80 kcal por porción',
    ])
    expect(fuentes('Endulzantes')).toEqual([
      'La lista de ingredientes no incluye edulcorantes.',
      'sucralosa 210 mg/100 g y stevia 80 mg/100 g',
      'La lista de ingredientes no incluye edulcorantes.',
      'stevia 180 mg/100 g, sucralosa 180 mg/100 g',
    ])
    expect(fuentes('Contiene sodio')).toEqual([
      'Sodio: 0.00 mg por porción',
      'Sodio: 800 mg por porción. Contiene sodio. Si llevas una dieta baja en sodio, consulta a un profesional de la salud antes de consumirlo.',
      'Sodio: 0.00 mg por porción',
      'Sodio: 10.55 mg por porción',
    ])
  })

  test('la fuente de los endulzantes está tal cual en la lista de ingredientes', () => {
    for (const p of PRODUCTOS) if (p.endulzantes) expect(p.ingredientes).toContain(dato('Endulzantes').valor(p).fuente)
  })
})
