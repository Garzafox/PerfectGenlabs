import { describe, expect, test } from 'vitest'
import { requerir } from '#/lib/requerir'
import { TERMINOS } from '#/data/etiqueta'
import { PREGUNTAS, respuestaDe } from '#/data/preguntas'
import { PRECAUCIONES, PRODUCTOS } from '#/data/productos'

const respuesta = (id: string) => respuestaDe(requerir(PREGUNTAS.find((q) => q.id === id)), PRODUCTOS)
const termino = (id: string) => requerir(TERMINOS.find((t) => t.id === id))

describe('preguntas', () => {
  test('endulzantes', () => {
    expect(respuesta('endulzantes')).toBe(
      'Electrolitos: sucralosa (210 mg/100 g) y stevia (80 mg/100 g). Colágeno Berry: stevia y sucralosa (180 mg/100 g cada una). Creatina y Colágeno sin sabor no llevan endulzantes.',
    )
    expect(PRODUCTOS.filter((p) => !p.endulzantes).map((p) => p.completo)).toEqual(['Creatina sin sabor', 'Colágeno sin sabor'])
  })

  test('alérgenos', () => {
    expect(respuesta('alergenos')).toBe(
      'Los dos Colágenos llevan lecitina de soya. Los cuatro se elaboran en una instalación que también procesa ingredientes derivados de soya, leche, cacahuate, nueces, pescado, crustáceos, mariscos y trigo. Si es susceptible a alguno de los ingredientes evite su consumo.',
    )
    expect(PRODUCTOS.filter((p) => p.lista.includes('lecitina de soya')).map((p) => p.nombre)).toEqual(['Colágeno', 'Colágeno'])
  })
})

describe('guía de etiqueta', () => {
  test('contenido energético', () => {
    expect(termino('kcal').dice).toBe('51.88 kJ / 12.40 kcal por porción')
    expect(termino('kcal').explicacion).toContain('1 kcal = 4.184 kJ, por eso 12.40 kcal = 51.88 kJ.')
  })

  test('ingredientes', () => {
    expect(termino('ingr').dice).toBe('Cloruro de sodio, taurina, citrato de magnesio…')
    expect(termino('ingr').explicacion).toContain(
      'Aquí el primero es cloruro de sodio y los últimos son los endulzantes, sucralosa y stevia, que además declaran',
    )
  })

  test('precauciones citan la etiqueta', () => {
    expect(PRECAUCIONES[0].startsWith(termino('prec').dice.replace('…', ''))).toBe(true)
  })
})
