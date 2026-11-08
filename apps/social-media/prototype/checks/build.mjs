// PROTOTYPE, throwaway. Ticket "Check registry and the review Step".
// Makes the Revisión screen in six cases, the Workflow settings and the Check registry, in style A.
// It reuses the shell, icons and CSS of round2. Run: node build.mjs
import { writeFileSync } from 'node:fs';
import { shell } from '../round2/src/shell.mjs';
import { ic, btn, photo } from '../round2/src/ui.mjs';

/* ---------------- small parts ---------------- */
const KIND = { r: ['Regla', 'k-r'], v: ['Visión', 'k-v'], g: ['Guía de marca', 'k-g'] };
const SRC = {
  pol: `<span class="chip src pol">${ic('lock')}Política</span>`,
  wf: `<span class="chip src wf">Paso del Workflow</span>`,
  br: `<span class="chip src br">Marca · Perfect Genlabs</span>`,
};
const MODEL = 'google/gemini-3-pro · versión 2026-09';
const kindChip = (k) => `<span class="chip kind ${KIND[k][1]}">${KIND[k][0]}</span>`;

const scoreBar = (v, th, ok) => `<div class="score" style="--c: var(${ok ? '--ok' : '--bad'})"><div class="score-bar"><i style="width:${v}%"></i><b style="left:${th}%" title="Mínimo ${th}"></b></div><small>${v} de 100 · mínimo ${th}</small></div>`;

// one result row of checkResults, as the portal shows it
function result(c) {
  const cls = c.out === 'pass' ? 'sev-pass' : c.out === 'error' || c.out === 'pending' ? 'sev-err' : c.sev === 'block' ? 'sev-block' : 'sev-warn';
  const icon = c.out === 'pass' ? 'check' : c.out === 'error' ? 'refresh' : c.out === 'pending' ? 'clock' : c.sev === 'block' ? 'lock' : 'alert';
  const by = c.out === 'pending' ? '' : c.by || (c.kind === 'r' ? 'Regla en código' : `Modelo ${MODEL}`);
  const meta = [kindChip(c.kind), `<small>${c.target}</small>`, `<span class="chip crev">r${c.rev || 1}</span>`];
  if (c.tries > 1) meta.push(`<small>${c.tries} intentos</small>`);
  if (c.cost) meta.push(`<small>$${c.cost}</small>`);
  return `
<li class="chk-item ${cls}">
  <span class="chk-ic">${ic(icon)}</span>
  <div class="chk-b">
    <div class="chk-t"><b>${c.title}</b></div>
    <p>${c.why}</p>
    ${c.score ? scoreBar(c.score[0], c.score[1], c.out === 'pass') : ''}
    ${c.out === 'error' && c.sev === 'block' ? `<div class="closed">${ic('lock')}Es bloqueante y no se pudo correr, así que bloquea igual que si fallara.</div>` : ''}
    <div class="chk-m">${meta.join('')}</div>
    ${by ? `<div class="chk-src"><small>Decidido por:</small><span class="chip by">${ic(c.by ? 'users' : c.kind === 'r' ? 'grid' : 'spark')}${by}</span></div>` : ''}
    <div class="chk-src"><small>Activo por:</small>${c.src.map((s) => SRC[s]).join('')}${c.sevFrom ? `<small>${c.sevFrom}</small>` : ''}</div>
  </div>
  ${c.cta ? `<div class="chk-a">${c.cta}</div>` : ''}
</li>`;
}

function checksPanel(rows) {
  const blocking = rows.filter((r) => r.out !== 'pass' && r.sev === 'block');
  const warns = rows.filter((r) => r.out !== 'pass' && r.sev === 'warn');
  const passed = rows.filter((r) => r.out === 'pass');
  const n = (a) => `<em>${a.length}</em>`;
  return `
<section class="panel"><header class="panel-head"><h2>Checks</h2><span class="spacer"></span>
  ${blocking.length ? `<span class="chip sev-block">${blocking.length}</span>` : ''}${warns.length ? `<span class="chip sev-warn">${warns.length}</span>` : ''}<span class="chip sev-pass">${passed.length}</span></header>
  <div class="panel-body flush">
    ${blocking.length ? `<h3 class="grp g-block">${ic('lock')}Bloquean la Aprobación ${n(blocking)}</h3><ul class="chk-list">${blocking.map(result).join('')}</ul>` : ''}
    ${warns.length ? `<h3 class="grp g-warn">${ic('alert')}Advertencias ${n(warns)}</h3><ul class="chk-list">${warns.map(result).join('')}</ul>` : ''}
    <details class="grp-d"${blocking.length || warns.length ? '' : ' open'}><summary class="grp g-pass">${ic('check')}Pasaron ${n(passed)}${ic('down', 'chev')}</summary><ul class="chk-list">${passed.map(result).join('')}</ul></details>
  </div>
  <div class="panel-foot"><span>Intento ${rows[0].attempt || 1} de Correr Checks</span><span>Costo de Checks: $${rows.reduce((a, r) => a + (r.cost || 0), 0).toFixed(3)}</span></div>
</section>`;
}

const STEPS = ['Generar imagen', 'Correr Checks', 'Revisión', 'Programar', 'Publicar'];
function flowPanel(now, regens, note) {
  const steps = STEPS.map((s, i) => {
    const st = i < now ? 'done' : i === now ? 'now' : 'next';
    return `${i ? `<span class="flow-arrow">${ic('right')}</span>` : ''}<div class="flow-step ${st}"><small>Paso ${i + 1}</small><b>${s}</b></div>`;
  }).join('');
  return `
<section class="panel"><header class="panel-head"><h2>Workflow · Post de imagen</h2><span class="spacer"></span><a class="btn ghost sm" href="ajustes.html">${ic('grid')}Ajustes del Workflow</a></header>
  <div class="panel-body"><div class="flow">${steps}</div>
    <div class="loop">${ic('refresh')}<span>Si falla el <b>Check de rostro</b> (en modo Automático), el Run regresa solo a <b>Generar imagen</b> con el motivo como nota.</span>
      <span class="spacer"></span><span class="pips">${[0, 1].map((i) => `<i class="${i < regens ? 'on' : ''}"></i>`).join('')}</span><b>${regens} de 2 regeneraciones automáticas</b></div>
    ${note ? `<p class="ap-note">${ic('info')}${note}</p>` : ''}
  </div></section>`;
}

function versions(list, onIdx) {
  const main = list[onIdx];
  return `
<section class="panel"><header class="panel-head"><h2>Asset del Post</h2><span class="spacer"></span><span class="muted-s">En uso: v${onIdx + 1}</span></header>
  <div class="panel-body">
    <div class="vwrap"><div class="vmain">${photo(main.img, main.alt)}${main.flag ? `<span class="chip ${main.flag[0]} car-flag">${ic(main.flag[1])}${main.flag[2]}</span>` : ''}</div>
    <div class="vstrip">${list.map((v, i) => `<div class="vcard ${i === onIdx ? 'on' : ''} ${v.face === null ? '' : v.face >= 80 ? 'good' : 'bad'}">${photo(v.img, '')}<em>v${i + 1}</em><span>${v.face === null ? '<i>sin puntaje</i>' : `<i>Rostro ${v.face}</i><i>${v.face >= 80 ? '✓' : '✕'}</i>`}</span></div>`).join('')}</div></div>
  </div></section>`;
}

function caption(text, foot) {
  return `
<section class="panel"><header class="panel-head"><h2>Caption</h2></header>
  <div class="panel-body"><p class="cap-text">${text}</p><div class="cap-foot"><span class="muted-s">${foot}</span><span class="spacer"></span>${btn('Editar caption', 'secondary sm', 'brush')}</div></div></section>`;
}

function gate({ tone, icon, title, text, buttons, note }) {
  return `
<section class="panel approve ${tone}"><div class="panel-body">
  <div class="ap-top"><span class="ap-ic">${ic(icon)}</span><div><b>${title}</b><p>${text}</p></div></div>
  <div class="ap-btns col">${buttons}</div>
  ${note ? `<p class="ap-note">${ic('info')}${note}</p>` : ''}
</div></section>`;
}

const hist = (items) => `
<section class="panel"><header class="panel-head"><h2>Historial del Run</h2></header><div class="panel-body"><ol class="hist">
${items.map(([cls, t, d, x, q]) => `<li class="${cls}"><i class="h-dot"></i><div><b>${t}</b><small>${d}</small>${q ? `<span class="q">${q}</span>` : ''}</div><span class="h-t">${x || ''}</span></li>`).join('')}
</ol></div></section>`;

const brandPanel = (on) => `
<section class="panel brand"><header class="panel-head"><h2>Marca promovida</h2></header><div class="panel-body">
${on ? `<div class="brand-row"><span class="brand-logo">PG</span><div><b>Perfect Genlabs</b><small>Suma 3 Checks de copy y pide Aprobación</small></div></div>`
    : `<p class="muted-s">Este Post no promueve una Marca. No se suman Checks de Marca y no necesita Aprobación.</p>`}
</div></section>`;

/* ---------------- standard results ---------------- */
const R = {
  aiLabel: { out: 'pass', sev: 'block', kind: 'r', title: 'Etiqueta de IA activa', why: 'El Post es de IA, así que se publica con la etiqueta "Info de IA" de Meta.', target: 'Post', src: ['pol'] },
  bio: { out: 'pass', sev: 'block', kind: 'r', title: 'La bio del Canal declara IA', why: 'La bio de @ana.robles dice "Persona virtual creada con IA".', target: 'Canal @ana.robles', src: ['pol'] },
  capLen: { out: 'pass', sev: 'block', kind: 'r', title: 'Caption dentro de los límites de Instagram', why: '214 de 2200 caracteres.', target: 'Caption', src: ['wf'] },
  tags: { out: 'pass', sev: 'warn', kind: 'r', title: 'No más de 15 hashtags', why: '6 hashtags.', target: 'Caption', src: ['wf'] },
  face: (v, rev = 1) => ({ out: 'pass', sev: 'block', kind: 'v', title: 'El rostro coincide con el Set de referencia', why: 'Ojos, mandíbula y nacimiento del cabello coinciden con las 5 referencias enviadas.', score: [v, 80], target: 'Asset v' + rev, src: ['wf'], cost: 0.003 }),
  claims: { out: 'pass', sev: 'block', kind: 'r', title: 'Sin afirmaciones prohibidas de suplementos', why: 'No hay promesas de fuerza, potencia ni rendimiento.', target: 'Caption', src: ['br'] },
  legend: { out: 'pass', sev: 'block', kind: 'r', title: 'Tiene la leyenda "Este producto no es un medicamento"', why: 'La leyenda está al final de la caption.', target: 'Caption', src: ['br'] },
  avoid: { out: 'pass', sev: 'warn', kind: 'r', title: 'Sin palabras a evitar', why: 'No usa "ayuda", "cura" ni "milagro" sobre el producto.', target: 'Caption', src: ['br'] },
};
const faceFail = (v, ver) => ({ out: 'fail', sev: 'block', kind: 'v', title: 'El rostro coincide con el Set de referencia', why: 'La mandíbula es más ancha y la forma de los ojos no coincide con el Set de referencia.', score: [v, 80], target: 'Asset ' + ver, src: ['wf'], cost: 0.003 });

const CAP_OK = 'Café, diez minutos de estiramiento y luego a trabajar. ¿Cuál es tu primer hábito del día? #mañanas #rutina #café #bienestar #cdmx #hábitos';

/* ---------------- the six cases ---------------- */
const CASES = [
  {
    key: 'pasa-sola', label: '1 · Pasa sola', title: 'Café de la mañana', brand: false, step: 3,
    sub: 'Imagen para <b>Ana Robles</b> en Instagram @ana.robles.',
    actions: btn('Ver en el calendario', 'secondary', 'calendar'),
    gate: { tone: 'ok', icon: 'check', title: 'La Revisión pasó sola', text: 'Todos los Checks bloqueantes pasaron. Este Post no promueve una Marca, así que no necesita Aprobación. El Run siguió a Programar sin esperar a nadie.', buttons: btn('Ver en el calendario', 'secondary', 'calendar'), note: 'Ajuste del Paso Revisión: Aprobación "Solo Posts de Marca".' },
    versions: [{ img: 'ana-4', alt: 'Ana con el cabello recogido', face: 91 }], on: 0, regens: 0,
    caption: [CAP_OK, '142 de 2200 caracteres · 6 hashtags'],
    rows: [R.face(91), R.aiLabel, R.bio, R.capLen, R.tags],
    hist: [['', 'Generar imagen · intento 1', 'Hoy 08:02 · v1 · $0.13', '41 s'], ['', 'Correr Checks · intento 1', 'Hoy 08:03 · 5 pasaron', '6 s'], ['', 'Revisión', 'Pasó sola: no necesita Aprobación', '0 s'], ['h-now', 'Programar', 'Hoy 18:30', '']],
  },
  {
    key: 'regenerada', label: '2 · Rostro corregido solo', title: 'Rutina de piel de noche', brand: true, step: 2,
    sub: 'Imagen para <b>Ana Robles</b> en Instagram @ana.robles. Promueve Perfect Genlabs.',
    actions: btn('Regresar a Generar imagen', 'secondary', 'refresh') + btn('Aprobar', 'primary', 'check'),
    gate: { tone: 'wait', icon: 'review', title: 'Lista para tu Aprobación', text: 'Todos los Checks bloqueantes pasaron en v2. Este Post promueve Perfect Genlabs, así que necesita tu Aprobación.', buttons: btn('Aprobar', 'primary', 'check') + btn('Regresar a Generar imagen', 'secondary', 'refresh') },
    versions: [{ img: 'val-3', alt: 'Versión 1: otra persona', face: 54 }, { img: 'ana-1', alt: 'Versión 2: Ana sonriendo', face: 91 }], on: 1, regens: 1,
    note: 'v1 falló el rostro. El Run regresó solo a Generar imagen, sin que nadie hiciera nada. v2 pasó.',
    caption: ['Mi rutina de noche es corta: limpiar, hidratar y dormir temprano. Mi crema favorita es de Perfect Genlabs. #skincare #noche #rutina #bienestar<br><small>Este producto no es un medicamento.</small>', '168 de 2200 caracteres · 4 hashtags'],
    rows: [{ ...R.face(91, 2), attempt: 2 }, R.aiLabel, R.bio, R.capLen, R.claims, R.legend, R.tags, R.avoid],
    hist: [
      ['', 'Generar imagen · intento 1', 'Hoy 09:10 · v1 · $0.13', '44 s'],
      ['h-bad', 'Correr Checks · intento 1', 'Rostro 54 de 100: falla el Check bloqueante del Asset', '7 s'],
      ['h-auto', 'Regeneración automática 1 de 2', 'Regresa solo a Generar imagen', '', 'Nota para el prompt: "La mandíbula es más ancha y la forma de los ojos no coincide con el Set de referencia."'],
      ['', 'Generar imagen · intento 2', 'Hoy 09:11 · v2 · $0.13', '39 s'],
      ['', 'Correr Checks · intento 2', '8 pasaron', '7 s'],
      ['h-now', 'Revisión', 'Espera tu Aprobación desde las 09:12', '12 min'],
    ],
  },
  {
    key: 'rostro', label: '3 · Rostro falla 3 veces', title: 'Look de lluvia', brand: false, step: 2,
    sub: 'Imagen para <b>Ana Robles</b> en Instagram @ana.robles.',
    actions: btn('Abrir en Estudio', 'secondary', 'brush') + btn('Aprobar', 'primary', 'lock', 'disabled aria-disabled="true"'),
    gate: { tone: '', icon: 'lock', title: 'No puedes dar la Aprobación', text: 'El rostro falló en v1, v2 y v3. Ya se usaron las 2 regeneraciones automáticas, así que el Run te espera.', buttons: btn('Aprobar', 'primary', 'lock', 'disabled aria-disabled="true"') + btn('Regresar a Generar imagen', 'secondary', 'refresh') + btn('Abrir en Estudio', 'ghost', 'brush'), note: 'Si lo regresas, las regeneraciones automáticas empiezan otra vez en 0. El límite de 10 intentos por Paso sigue igual.' },
    versions: [{ img: 'val-3', alt: 'Versión 1', face: 54 }, { img: 'val-1', alt: 'Versión 2', face: 61 }, { img: 'val-2', alt: 'Versión 3', face: 66 }], on: 2, regens: 2,
    caption: [CAP_OK, '142 de 2200 caracteres · 6 hashtags'],
    rows: [{ ...faceFail(66, 'v3'), attempt: 3 }, R.aiLabel, R.bio, R.capLen, R.tags],
    hist: [
      ['', 'Generar imagen · intento 1', 'v1 · $0.13', '40 s'], ['h-bad', 'Correr Checks · intento 1', 'Rostro 54: falla', '7 s'],
      ['h-auto', 'Regeneración automática 1 de 2', 'Regresa solo a Generar imagen', ''], ['', 'Generar imagen · intento 2', 'v2 · $0.13', '42 s'], ['h-bad', 'Correr Checks · intento 2', 'Rostro 61: falla', '7 s'],
      ['h-auto', 'Regeneración automática 2 de 2', 'Regresa solo a Generar imagen', ''], ['', 'Generar imagen · intento 3', 'v3 · $0.13', '38 s'], ['h-bad', 'Correr Checks · intento 3', 'Rostro 66: falla. No quedan regeneraciones automáticas.', '7 s'],
      ['h-now', 'Revisión', 'Te necesita ahora', '25 min'],
    ],
  },
  {
    key: 'copy', label: '4 · Copy prohibido', title: 'Proteína después del gimnasio', brand: true, step: 2,
    sub: 'Imagen para <b>Ana Robles</b> en Instagram @ana.robles. Promueve Perfect Genlabs.',
    actions: btn('Editar caption', 'secondary', 'brush') + btn('Aprobar', 'primary', 'lock', 'disabled aria-disabled="true"'),
    gate: { tone: '', icon: 'lock', title: 'No puedes dar la Aprobación', text: 'La caption promete "más fuerza". Una imagen nueva no corrige la caption, así que no hubo regeneración automática: el Run vino directo a ti.', buttons: btn('Aprobar', 'primary', 'lock', 'disabled aria-disabled="true"') + btn('Editar caption', 'secondary', 'brush') + btn('Correr Checks otra vez', 'ghost', 'refresh') },
    versions: [{ img: 'ana-3', alt: 'Ana con blusa de rayas', face: 88 }], on: 0, regens: 0,
    caption: ['Después de entrenar tomo mi batido de Perfect Genlabs: <mark class="ev bad">más fuerza</mark> para el día. Además <mark class="ev warn">te ayuda a</mark> recuperarte. #gym #proteína #rutina<br><small>Este producto no es un medicamento.</small>', '151 de 2200 caracteres · 3 hashtags'],
    rows: [
      { out: 'fail', sev: 'block', kind: 'r', title: 'Sin afirmaciones prohibidas de suplementos', why: 'Promete más fuerza: es un modificador del estado físico (RLGSMP 21).', target: 'Caption, línea 1', src: ['br'], cta: btn('Ver en la caption', 'ghost sm', 'eye') },
      { out: 'fail', sev: 'warn', kind: 'r', title: 'Sin palabras a evitar', why: 'Usa "te ayuda a" sobre el producto. La guía de etiquetado pide evitarlo.', target: 'Caption, línea 1', src: ['br'] },
      R.face(88), R.aiLabel, R.bio, R.capLen, R.legend, R.tags,
    ],
    hist: [['', 'Generar imagen · intento 1', 'v1 · $0.13', '40 s'], ['h-bad', 'Correr Checks · intento 1', 'Falla un Check de la caption: no se regenera la imagen', '6 s'], ['h-now', 'Revisión', 'Te necesita ahora', '3 min']],
  },
  {
    key: 'error', label: '5 · Modelo de visión caído', title: 'Domingo de parque', brand: false, step: 2,
    sub: 'Imagen para <b>Ana Robles</b> en Instagram @ana.robles.',
    actions: btn('Correr Checks otra vez', 'secondary', 'refresh') + btn('Aprobar', 'primary', 'lock', 'disabled aria-disabled="true"'),
    gate: { tone: '', icon: 'lock', title: 'No puedes dar la Aprobación', text: 'El Check de rostro no se pudo correr: el modelo de visión no respondió en 3 intentos. Un error no es lo mismo que un fallo, pero un Check bloqueante sin resultado bloquea igual.', buttons: btn('Aprobar', 'primary', 'lock', 'disabled aria-disabled="true"') + btn('Correr Checks otra vez', 'secondary', 'refresh'), note: 'No hubo regeneración automática: la imagen puede estar bien, el problema es el modelo.' },
    versions: [{ img: 'ana-2', alt: 'Ana en estudio con luz lateral', face: null, flag: ['err', 'refresh', 'Rostro sin revisar'] }], on: 0, regens: 0,
    caption: [CAP_OK, '142 de 2200 caracteres · 6 hashtags'],
    rows: [
      { out: 'error', sev: 'block', kind: 'v', title: 'El rostro coincide con el Set de referencia', why: 'El modelo de visión respondió HTTP 503 en los 3 intentos. La respuesta del proveedor está guardada.', target: 'Asset v1', src: ['wf'], tries: 3, cost: 0 },
      R.aiLabel, R.bio, R.capLen, R.tags,
    ],
    hist: [['', 'Generar imagen · intento 1', 'v1 · $0.13', '43 s'], ['h-err', 'Correr Checks · intento 1', 'Rostro: no se pudo correr (3 intentos, HTTP 503)', '1 min 30 s'], ['h-now', 'Revisión', 'Te necesita ahora', '8 min']],
  },
  {
    key: 'canal', label: '6 · Bio sin declarar IA', title: 'Libros de noviembre', brand: false, step: 2,
    sub: 'Imagen para <b>Ana Robles</b> en Instagram @ana.robles.',
    actions: btn('Abrir Canal @ana.robles', 'secondary', 'link') + btn('Aprobar', 'primary', 'lock', 'disabled aria-disabled="true"'),
    gate: { tone: '', icon: 'lock', title: 'No puedes dar la Aprobación', text: 'La bio del Canal @ana.robles ya no dice que la Persona es de IA. Es un Check de Política: ningún Workflow ni Marca lo puede apagar. Una imagen nueva tampoco lo corrige.', buttons: btn('Aprobar', 'primary', 'lock', 'disabled aria-disabled="true"') + btn('Abrir Canal @ana.robles', 'secondary', 'link') + btn('Correr Checks otra vez', 'ghost', 'refresh') },
    versions: [{ img: 'ana-1', alt: 'Ana sonriendo', face: 93 }], on: 0, regens: 0,
    caption: [CAP_OK, '142 de 2200 caracteres · 6 hashtags'],
    rows: [
      { out: 'fail', sev: 'block', kind: 'r', title: 'La bio del Canal declara IA', why: 'La bio dice "café, libros y CDMX" y no tiene la declaración de IA.', target: 'Canal @ana.robles', src: ['pol'], cta: btn('Abrir Canal', 'ghost sm', 'link') },
      R.face(93), R.aiLabel, R.capLen, R.tags,
    ],
    hist: [['', 'Generar imagen · intento 1', 'v1 · $0.13', '41 s'], ['h-bad', 'Correr Checks · intento 1', 'Falla un Check del Canal: no se regenera la imagen', '6 s'], ['h-now', 'Revisión', 'Te necesita ahora', '1 h 02 min']],
  },
  {
    key: 'a-pedido', label: '7 · Rostro a pedido', title: 'Tarde de lectura', brand: false, step: 2, mode: 'A pedido',
    sub: 'Imagen para <b>Ana Robles</b> en Instagram @ana.robles.',
    actions: btn('Aprobar', 'primary', 'lock', 'disabled aria-disabled="true"'),
    gate: { tone: 'wait', icon: 'clock', title: 'Falta el Check de rostro', text: 'En este Workflow el Check de rostro está en modo <b>A pedido</b> para ahorrar costo, y nadie lo ha corrido. Es bloqueante, así que la Aprobación espera hasta que alguien lo decida.', buttons: btn('Correr Check de rostro · $0.003', 'primary', 'spark') + btn('Marcar a ojo: pasa', 'secondary', 'eye') + btn('Marcar a ojo: falla', 'ghost', 'x'), note: 'Si lo marcas a ojo, el resultado guarda tu nombre. Si lo corres, guarda el modelo y su versión.' },
    versions: [{ img: 'ana-3', alt: 'Ana con blusa de rayas', face: null, flag: ['err', 'clock', 'Rostro sin revisar'] }], on: 0, regens: 0,
    note: 'La regeneración automática no aplica: solo funciona cuando el Check de rostro está en modo Automático.',
    caption: [CAP_OK, '142 de 2200 caracteres · 6 hashtags'],
    rows: [
      { out: 'pending', sev: 'block', kind: 'v', title: 'El rostro coincide con el Set de referencia', why: 'Modo A pedido: todavía no se corre. Correrlo cuesta $0.003.', target: 'Asset v1', src: ['wf'] },
      R.aiLabel, R.bio, R.capLen, { ...R.tags, out: 'pass', why: '6 hashtags. Lo marcó una persona a ojo.', by: 'Mariana Ortiz · a ojo' },
    ],
    hist: [['', 'Generar imagen · intento 1', 'v1 · $0.13', '40 s'], ['', 'Correr Checks · intento 1', 'Corrió solo los Checks automáticos (gratis)', '1 s'], ['h-now', 'Revisión', 'Falta decidir el Check de rostro', '6 min']],
  },
];

/* ---------------- settings and registry ---------------- */
const seg = (opts, on, disabled = []) => `<div class="seg" role="group">${opts.map((o) => `<button type="button" class="${o === on ? 'on' : ''}" ${disabled.includes(o) ? 'disabled title="Solo puedes hacer un Check más estricto"' : 'data-radio'}>${o}</button>`).join('')}</div>`;
const MODES = ['Automático', 'A pedido', 'Apagado'];
const modeSeg = (on, locked) => locked ? `<span class="locked">${ic('lock')}Siempre automático</span>` : seg(MODES, on);
const sevChip = (s) => s === 'Bloqueante' ? `<span class="chip sev-block">${ic('lock')}Bloqueante</span>` : `<span class="chip sev-warn">${ic('alert')}Advertencia</span>`;

function ajustes() {
  const rows = [
    ['El rostro coincide con el Set de referencia', 'faceMatch', 'v', 'Asset', 'Bloqueante', 'Automático', '$0.003', false],
    ['Respeta la guía de la Marca', 'brandGuidelines', 'g', 'Post', 'Advertencia', 'Apagado', '$0.002', false],
    ['Caption dentro de los límites de Instagram', 'captionLimits', 'r', 'Caption', 'Bloqueante', 'Automático', 'gratis', false],
    ['No más de 15 hashtags', 'hashtagCount', 'r', 'Caption', 'Advertencia', 'Automático', 'gratis', false],
    ['Etiqueta de IA activa', 'aiLabel', 'r', 'Post', 'Bloqueante', 'Automático', 'gratis', true],
    ['La bio del Canal declara IA', 'bioAiStatement', 'r', 'Canal', 'Bloqueante', 'Automático', 'gratis', true],
  ].map(([n, k, kind, t, sev, mode, cost, pol]) => `<tr>
    <td class="name"><b>${n}</b><small class="reg-key">${k}</small></td><td>${kindChip(kind)}</td><td>${t}</td>
    <td>${sevChip(sev)}</td><td class="muted-s">${cost}</td><td>${modeSeg(mode, pol)}</td><td>${pol ? SRC.pol : SRC.wf}</td></tr>`).join('');
  const brandRows = [
    ['Sin afirmaciones prohibidas de suplementos', 'copyBannedClaims', 'Bloqueante', ['Advertencia']],
    ['Tiene la leyenda "Este producto no es un medicamento"', 'copyRequiredLegend', 'Bloqueante', ['Advertencia']],
    ['Sin palabras a evitar', 'copyWordsToAvoid', 'Advertencia', []],
  ].map(([n, k, on]) => `<tr><td class="name"><b>${n}</b><small class="reg-key">${k}</small></td><td>${kindChip('r')}</td><td>Caption</td><td>${sevChip(on)}</td><td class="muted-s">gratis</td></tr>`).join('');

  return {
    title: 'Ajustes del Workflow',
    crumbs: ['Workflows', 'Post de imagen', 'Ajustes'],
    sub: 'Workflow <b>Post de imagen</b>, revisión 3. Los cambios crean la revisión 4. Los Runs abiertos siguen con la revisión 3.',
    actions: btn('Descartar', 'ghost', 'x') + btn('Guardar revisión 4', 'primary', 'check'),
    wide: true,
    body: `
<div class="set-grid">
  <div class="set-col">
    <section class="panel"><header class="panel-head"><h2>Paso 2 · Correr Checks</h2><span class="spacer"></span><span class="muted-s">Tipo de Paso: runChecks · automático</span></header>
      <div class="panel-body flush"><div class="tbl-wrap"><table class="tbl set-tbl"><thead><tr><th>Check</th><th>Tipo</th><th>Revisa</th><th>Severidad</th><th>Costo</th><th>Modo</th><th>Origen</th></tr></thead><tbody>${rows}</tbody></table></div></div>
      <p class="hint">${ic('info')}<span><b>Automático</b>: corre solo en cada Post. <b>A pedido</b>: una persona lo corre o lo marca a ojo; si es bloqueante, la Aprobación lo espera. <b>Apagado</b>: no corre. La severidad está fija en el código en v1. Los Checks de Política son gratis y siempre automáticos.</span></p>
      <div class="panel-body"><div class="kv">
        <div class="kv-row"><div><b>Regeneración automática</b><small>Cuando falla el Check de rostro, el Run regresa solo a Generar imagen con el motivo como nota. Solo funciona si ese Check está en modo Automático.</small></div><input class="num-in" type="number" value="2" min="0" max="5" aria-label="Regeneraciones automáticas"></div>
        <div class="kv-row"><div><b>Solo para Checks del Asset</b><small>Un fallo de caption o de Canal, o un Check que no se pudo correr, va directo a una persona. Una imagen nueva no lo corrige.</small></div><span class="locked">${ic('lock')}Fijo</span></div>
      </div></div>
    </section>
    <section class="panel"><header class="panel-head"><h2>Checks de la Marca Perfect Genlabs</h2><span class="spacer"></span><a class="btn ghost sm" href="#">${ic('link')}Abrir Marca</a></header>
      <div class="panel-body flush"><div class="tbl-wrap"><table class="tbl set-tbl"><thead><tr><th>Check</th><th>Tipo</th><th>Revisa</th><th>Severidad</th><th>Costo</th></tr></thead><tbody>${brandRows}</tbody></table></div></div>
      <p class="hint">${ic('info')}<span>Estos Checks viven en la Marca, no en el Workflow. Se suman solo cuando el Post promueve Perfect Genlabs. Vienen de <code>packages/copy-rules</code>.</span></p>
    </section>
  </div>
  <div class="set-col">
    <section class="panel"><header class="panel-head"><h2>Paso 3 · Revisión</h2></header><div class="panel-body"><div class="kv">
      <div class="kv-row"><div><b>Aprobación</b><small>Quién debe aprobar antes de Programar.</small></div></div>
      ${seg(['Siempre', 'Solo Posts de Marca', 'Nunca'], 'Solo Posts de Marca')}
      <p class="ap-note">${ic('info')}Sin Aprobación, la Revisión pasa sola cuando no falla ningún Check bloqueante.</p>
    </div></div></section>
    <section class="panel"><header class="panel-head"><h2>Cómo se juntan los Checks</h2></header><div class="panel-body"><div class="join">
      <div class="join-row">${SRC.pol}<p>Siempre activos. Nadie los apaga.</p></div>
      <div class="join-row">${SRC.wf}<p>Los que elige este Paso.</p></div>
      <div class="join-row">${SRC.br}<p>Solo si el Post promueve la Marca.</p></div>
      <div class="join-eq">= Checks activos del Post</div>
      <p class="ap-note">${ic('info')}Si dos fuentes piden el mismo Check, gana la severidad más estricta.</p>
    </div></div></section>
    <section class="panel"><header class="panel-head"><h2>Aprobación de referencias</h2></header><div class="panel-body"><div class="kv">
      <div class="kv-row"><div><b>Quién aprueba</b><small>Ajuste de todo el portal. "Un Check" llega después.</small></div></div>
      ${seg(['Una persona', 'Un Check'], 'Una persona', ['Un Check'])}
    </div></div></section>
  </div>
</div>`,
  };
}

function registro() {
  const reg = [
    ['faceMatch', 'El rostro coincide con el Set de referencia', 'v', 'Asset', 'Bloqueante', '2', 'Hoy 10:40: cambió el prompt', true],
    ['aiLabel', 'Etiqueta de IA activa', 'r', 'Post', 'Bloqueante · Política', '1', '2 nov'],
    ['bioAiStatement', 'La bio del Canal declara IA', 'r', 'Canal', 'Bloqueante · Política', '1', '2 nov'],
    ['captionLimits', 'Caption dentro de los límites de Instagram', 'r', 'Caption', 'Bloqueante', '1', '2 nov'],
    ['hashtagCount', 'No más de 15 hashtags', 'r', 'Caption', 'Advertencia', '1', '2 nov'],
    ['copyBannedClaims', 'Sin afirmaciones prohibidas de suplementos', 'r', 'Caption', 'Bloqueante', '1', '4 nov'],
    ['copyRequiredLegend', 'Tiene la leyenda "Este producto no es un medicamento"', 'r', 'Caption', 'Bloqueante', '1', '4 nov'],
    ['copyWordsToAvoid', 'Sin palabras a evitar', 'r', 'Caption', 'Advertencia', '1', '4 nov'],
    ['brandGuidelines', 'Respeta la guía de la Marca', 'g', 'Post', 'Advertencia', '1', '5 nov'],
  ].map(([k, n, kind, t, sev, rev, when, ch]) => `<tr class="${ch ? 'changed-row' : ''}"><td><span class="reg-key">${k}</span></td><td>${n}</td><td>${kindChip(kind)}</td><td>${t}</td><td>${sev}</td><td class="num"><span class="chip crev">r${rev}</span></td><td class="muted-s">${when}</td></tr>`).join('');
  const posts = [
    ['Café de la mañana', 'Publicado', 'r1', 'Se queda con r1. No se revisa otra vez.', ''],
    ['Look de lluvia', 'En Revisión', 'r1', 'Puedes correr los Checks otra vez: el nuevo resultado tendrá r2.', btn('Correr Checks otra vez', 'secondary sm', 'refresh')],
    ['Rutina de piel de noche', 'Nuevo Run', 'r2', 'Los Runs nuevos usan r2.', ''],
  ].map(([t, st, r, why, cta]) => `<tr><td><b>${t}</b></td><td>${st}</td><td><span class="chip crev">${r}</span></td><td class="muted-s">${why}</td><td>${cta}</td></tr>`).join('');
  return {
    title: 'Checks',
    crumbs: ['Ajustes', 'Checks'],
    sub: 'El registro de Checks vive en el código. Aquí solo se ve. Cada cambio de lógica o de prompt sube la revisión.',
    wide: true,
    body: `
<div class="set-col">
  <section class="panel"><header class="panel-head"><h2>Registro</h2><span class="spacer"></span><span class="muted-s">9 Checks</span></header>
    <div class="panel-body flush"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>key</th><th>Nombre</th><th>Tipo</th><th>Revisa</th><th>Severidad base</th><th class="num">Revisión</th><th>Último cambio</th></tr></thead><tbody>${reg}</tbody></table></div></div></section>
  <section class="panel"><header class="panel-head"><h2>Qué pasa con faceMatch r2</h2></header>
    <div class="panel-body flush"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Post</th><th>Estado</th><th>Resultado guardado</th><th>Qué pasa</th><th></th></tr></thead><tbody>${posts}</tbody></table></div></div>
    <p class="hint">${ic('info')}<span>Ningún Post se revisa otra vez solo. Cada resultado guarda la revisión del Check que lo hizo.</span></p></section>
</div>`,
  };
}

/* ---------------- pages ---------------- */
function revisionPage(c) {
  return {
    title: c.title,
    crumbs: ['Contenido', 'Revisión', c.title],
    sub: c.sub,
    actions: c.actions,
    wide: true,
    body: `
<div class="rev">
  <div class="rev-main">
    ${flowPanel(c.step, c.regens, c.note)}
    ${versions(c.versions, c.on)}
    ${caption(...c.caption)}
  </div>
  <aside class="rev-side">
    ${gate(c.gate)}
    ${checksPanel(c.rows)}
    ${brandPanel(c.brand)}
    ${hist(c.hist)}
  </aside>
</div>`,
  };
}

const LINKS = [...CASES.map((c) => [`revision-${c.key}.html`, c.label]), ['ajustes.html', 'Ajustes del Workflow'], ['registro.html', 'Registro de Checks']];

function finish(html, file) {
  const bar = `<div class="proto"><div class="pg"><span class="lbl">Prototipo · Casos de Revisión</span>${LINKS.slice(0, CASES.length).map(([f, l]) => `<a class="plink${f === file ? ' on' : ''}" href="${f}">${l}</a>`).join('')}</div><div class="pg"><span class="lbl">Ajustes</span>${LINKS.slice(CASES.length).map(([f, l]) => `<a class="plink${f === file ? ' on' : ''}" href="${f}">${l}</a>`).join('')}</div></div>`;
  return html
    .replace(/<div class="proto">[\s\S]*?Índice<\/a>\s*<\/div>/, bar)
    .replace('href="base.css"', 'href="../round2/base.css"')
    .replace('<link rel="stylesheet" href="a.css">', '<link rel="stylesheet" href="../round2/a.css">\n<link rel="stylesheet" href="checks.css">')
    .replaceAll('src="assets/', 'src="../round2/assets/')
    .replace(/href="((?:inicio|contenido|estudio|revision|componentes)-a\.html)"/g, 'href="../round2/$1"');
}

const pages = [
  ...CASES.map((c) => [`revision-${c.key}.html`, 'revision', revisionPage(c)]),
  ['ajustes.html', 'x', ajustes()],
  ['registro.html', 'x', registro()],
];
for (const [file, page, p] of pages) {
  writeFileSync(new URL(`./${file}`, import.meta.url), finish(shell({ v: 'a', page, ...p }), file));
}
writeFileSync(new URL('./index.html', import.meta.url), `<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=revision-${CASES[1].key}.html"><title>Checks</title>`);
console.log(`Made ${pages.length} pages`);
