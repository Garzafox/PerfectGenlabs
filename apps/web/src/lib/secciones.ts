/* Section ids: the header nav, the skip link and the sections share them. */
export const SECCION = {
  tienda: 'tienda',
  tablero: 'tablero',
  etiqueta: 'etiqueta',
  ingredientes: 'ingredientes',
  preparar: 'preparar',
  preguntas: 'preguntas',
  contacto: 'contacto',
  preguntasContacto: 'preguntas-y-contacto',
} as const

/** Where a section exists: desktop only (≥ 1024 px), tablet/phone only, or everywhere. */
export type Donde = 'escritorio' | 'movil' | undefined

export const NAV: ReadonlyArray<{ id: string; texto: string; corto?: string; solo?: Donde }> = [
  { id: SECCION.tienda, texto: 'Tienda' },
  { id: SECCION.tablero, texto: 'Tablero' },
  { id: SECCION.etiqueta, texto: 'Etiqueta', solo: 'escritorio' },
  { id: SECCION.ingredientes, texto: 'Ingredientes', solo: 'escritorio' },
  { id: SECCION.preparar, texto: 'Cómo prepararlo', corto: 'Preparar' },
  { id: SECCION.preguntas, texto: 'Preguntas', solo: 'movil' },
  { id: SECCION.contacto, texto: 'Contacto', solo: 'movil' },
  { id: SECCION.preguntasContacto, texto: 'Preguntas y contacto', solo: 'escritorio' },
]
