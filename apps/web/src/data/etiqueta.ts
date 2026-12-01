/* Cómo leer la etiqueta (desktop): generic label literacy, using the Electrolitos label as the example. */
import { requerir } from '#/lib/requerir'
import { kjKcal, PRODUCTO, textoEnergia, textoItem, tramo } from './productos'

export const EJEMPLO = PRODUCTO.electrolitos

export type TerminoId = 'den' | 'neto' | 'porcion' | 'porciones' | 'cols' | 'kcal' | 'ingr' | 'prec' | 'ley' | 'lote'

export interface Termino {
  id: TerminoId
  /** Chip / card title. */
  titulo: string
  /** Callout tag on the label's left edge. */
  etiqueta: string
  /** "Aquí dice": what the example label prints. */
  dice: string
  explicacion: string
}

const p = EJEMPLO
const [kj, kcal] = kjKcal(p.contenidoEnergetico.porcion)
export const TERMINOS: readonly Termino[] = [
  {
    id: 'den',
    titulo: 'Denominación',
    etiqueta: 'Denominación',
    dice: p.denominacion,
    explicacion:
      'Dice qué tipo de producto es, en qué presentación viene y cuál es su ingrediente base. «Suplemento alimenticio» es una categoría legal en México: productos que complementan la alimentación. No son medicamentos.',
  },
  {
    id: 'neto',
    titulo: 'Contenido neto',
    etiqueta: 'Contenido neto',
    dice: `Cont. net ${p.contenidoNeto}`,
    explicacion:
      'Cuánto producto trae el envase, sin contar el bote. Se vende por peso y no por volumen: es normal que el polvo se asiente y el bote no se vea lleno hasta el borde.',
  },
  {
    id: 'porcion',
    titulo: 'Tamaño de porción',
    etiqueta: 'Porción',
    dice: `${p.porcionG} g (1 scoop)`,
    explicacion:
      'La cantidad a la que se refieren todos los datos de la columna «Por porción». Si usas medio scoop, cada valor de esa columna se reduce a la mitad.',
  },
  {
    id: 'porciones',
    titulo: 'Porciones por envase',
    etiqueta: 'Porciones por envase',
    dice: String(p.porciones),
    explicacion: `Cuántas porciones trae el envase: el contenido neto dividido entre el tamaño de porción. Aquí, ${p.contenidoNetoG} g ÷ ${p.porcionG} g = ${p.porciones}.`,
  },
  {
    id: 'cols',
    titulo: 'Por porción / por 100 g',
    etiqueta: 'Por porción / 100 g',
    dice: 'Dos columnas de valores',
    explicacion:
      '«Por porción» dice cuánto hay en un scoop. «Por 100 g» pone a todos los productos en la misma base, para compararlos aunque sus porciones sean distintas. Un guion (—) indica que ese dato se declara solo por porción.',
  },
  {
    id: 'kcal',
    titulo: 'Contenido energético',
    etiqueta: 'Contenido energético',
    dice: `${textoEnergia(p.contenidoEnergetico.porcion)} por porción`,
    explicacion: `Es lo que coloquialmente se llama «calorías». Se declara en dos unidades que expresan lo mismo: kilojoules (kJ) y kilocalorías (kcal). 1 kcal = 4.184 kJ, por eso ${kcal} = ${kj}.`,
  },
  {
    id: 'ingr',
    titulo: 'Ingredientes',
    etiqueta: 'Ingredientes',
    dice: `${tramo(p, 0, 3)}…`,
    explicacion: `Se enlistan en orden descendente: del que más hay en la fórmula al que menos. Aquí el primero es ${textoItem(requerir(p.lista[0]))} y los últimos son los endulzantes, ${requerir(p.endulzantes).toLowerCase()}, que además declaran su cantidad por cada 100 g.`,
  },
  {
    id: 'prec',
    titulo: 'Precauciones y alérgenos',
    etiqueta: 'Precauciones',
    dice: 'No se deje al alcance de los niños…',
    explicacion:
      'Las precauciones dicen cómo guardar y manejar el producto. La declaración de alérgenos avisa qué otros ingredientes se procesan en la misma planta, aunque no formen parte de la fórmula.',
  },
  {
    id: 'ley',
    titulo: 'Leyendas',
    etiqueta: 'Leyendas',
    dice: 'Este producto no es un medicamento…',
    explicacion:
      'Todo suplemento alimenticio en México debe llevarlas, en mayúsculas y negritas. Recuerdan que no es un medicamento y que su consumo es responsabilidad de quien lo recomienda y de quien lo usa.',
  },
  {
    id: 'lote',
    titulo: 'Lote y caducidad',
    etiqueta: 'Lote y caducidad',
    dice: 'Impresos en el envase',
    explicacion:
      'El lote identifica el grupo de producción al que pertenece tu envase; tenlo a la mano si nos escribes por una duda o aclaración. La caducidad indica hasta cuándo se conservan las características del producto, guardado como dice la etiqueta.',
  },
]
