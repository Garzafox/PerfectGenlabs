/* Preguntas frecuentes. One list for both layouts: the desktop card grid and the tablet/phone question list. */
import { requerir } from '#/lib/requerir'
import { dinero, ENVIO, ENVIO_GRATIS_DESDE } from './negocio'
import type { Producto } from './productos'
import { endulzantesDe, PRECAUCION, PRODUCTO, unirY } from './productos'

export interface Pregunta {
  id: string
  pregunta: string
  /** Small kicker over the answer in the phone answer panel. */
  tema: string
  /** Text, or built from the page's product order. */
  respuesta: string | ((orden: readonly Producto[]) => string)
  /** Where it is shown; omitted = both layouts. */
  solo?: 'escritorio' | 'movil'
}

/** "sucralosa (210 mg/100 g) y stevia (80 mg/100 g)", or "stevia y sucralosa (180 mg/100 g cada una)" when the amounts match. */
const endulzantesCon = (p: Producto) => {
  const e = endulzantesDe(p)
  const primero = requerir(e[0])
  return e.every((x) => x.mgPor100g === primero.mgPor100g)
    ? `${unirY(e.map((x) => x.endulzante))} (${primero.mgPor100g} mg/100 g cada una)`
    : unirY(e.map((x) => `${x.endulzante} (${x.mgPor100g} mg/100 g)`))
}

export const PREGUNTAS: readonly Pregunta[] = [
  {
    id: 'sabor',
    pregunta: '¿Tienen sabor?',
    tema: 'Sabor',
    respuesta:
      'Creatina y Colágeno sin sabor no tienen sabor, así que puedes mezclarlos con tu bebida habitual. Electrolitos es sabor Citrus Punch y Colágeno Berry es sabor Berry.',
  },
  {
    id: 'endulzantes',
    pregunta: '¿Qué endulzantes usan?',
    tema: 'Endulzantes',
    respuesta: `Electrolitos: ${endulzantesCon(PRODUCTO.electrolitos)}. Colágeno Berry: ${endulzantesCon(PRODUCTO['colageno-berry'])}. Creatina y Colágeno sin sabor no llevan endulzantes.`,
  },
  {
    id: 'alergenos',
    pregunta: '¿Contienen alérgenos?',
    tema: 'Alérgenos',
    respuesta: `Los dos Colágenos llevan lecitina de soya. Los cuatro se elaboran en una instalación que también procesa ${PRECAUCION.procesa}. ${PRECAUCION.susceptible}`,
  },
  {
    id: 'porciones',
    pregunta: '¿Cuántas porciones trae cada bote?',
    tema: 'Porciones',
    solo: 'escritorio',
    respuesta: (orden) =>
      orden
        .map((p) => `${p.id.startsWith('colageno') ? p.completo : p.nombre}: ${p.porciones} porciones (${p.contenidoNetoG} g).`)
        .join(' '),
  },
  {
    id: 'lleno',
    pregunta: '¿Por qué el bote no se ve lleno?',
    tema: 'Contenido neto',
    solo: 'movil',
    respuesta:
      'Se vende por peso, no por volumen. El contenido neto (por ejemplo, 300 g) es el peso del polvo; con el movimiento del envío el polvo se asienta.',
  },
  {
    id: 'guardan',
    pregunta: '¿Cómo se guardan?',
    tema: 'Almacenamiento',
    solo: 'escritorio',
    respuesta:
      'En un lugar fresco y seco, fuera del alcance de los niños. Se venden por peso, no por volumen: es normal que el bote no se vea lleno hasta arriba.',
  },
  {
    id: 'envios',
    pregunta: '¿Cómo son los envíos y pagos?',
    tema: 'Envíos y pagos',
    respuesta: `Envío gratis al comprar ${ENVIO_GRATIS_DESDE} productos; con menos de ${ENVIO_GRATIS_DESDE} el envío cuesta ${dinero(ENVIO)} MXN (por confirmar). Armas tu carrito aquí y cierras el pedido por WhatsApp, donde te compartimos las formas de pago y la entrega.`,
  },
  {
    id: 'para-que',
    pregunta: '¿Por qué no dicen para qué sirve cada uno?',
    tema: 'Suplementos alimenticios',
    respuesta:
      'Porque son suplementos alimenticios: complementan tu alimentación. Su información solo puede describir lo que contienen, cómo se preparan y sus precauciones. Por eso aquí encuentras ingredientes, cantidades y modo de uso.',
  },
]

export const respuestaDe = (q: Pregunta, orden: readonly Producto[]) =>
  typeof q.respuesta === 'function' ? q.respuesta(orden) : q.respuesta
