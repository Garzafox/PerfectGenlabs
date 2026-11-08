import { ic, photo, btn, chip, pasoChip } from './ui.mjs';

const SLIDES = [['ana-1', 'Ana sonriendo con suéter rojo'], ['ana-3', 'Retrato de Ana con blusa de rayas'], ['ana-2', 'Ana en estudio con luz lateral'], ['yoga', 'Clase de yoga junto a la ventana'], ['ana-4', 'Ana con el cabello recogido']];

const check = ({ s, kind, title, why, model, where, cta }) => `
<li class="chk-item sev-${s}">
  <span class="chk-ic">${ic(s === 'pass' ? 'check' : s === 'warn' ? 'alert' : 'lock')}</span>
  <div class="chk-b">
    <div class="chk-t"><b>${title}</b></div>
    <p>${why}</p>
    <div class="chk-m"><span class="chip kind k-${kind[0].toLowerCase()}">${kind}</span><small>${model}</small>${where ? `<small>${where}</small>` : ''}</div>
  </div>
  ${cta ? `<div class="chk-a">${cta}</div>` : ''}
</li>`;

export default function revision() {
  const block = [
    { s: 'block', kind: 'Regla', title: 'Falta etiqueta de contenido IA', why: 'La caption no incluye la etiqueta "Contenido generado con IA" que exige Instagram para Personas virtuales.', model: 'Regla de plataforma · sin modelo', where: 'Caption', cta: btn('Añadir etiqueta', 'secondary sm', 'plus') },
    { s: 'block', kind: 'Guía de marca', title: 'Mención de efecto en el cuerpo', why: 'Mención de efecto en el cuerpo: viola guía de Perfect Genlabs. Los Posts no pueden prometer resultados físicos.', model: 'Claude Sonnet · 0.97 de confianza', where: 'Caption, línea 3', cta: btn('Ver sugerencia', 'secondary sm', 'spark') },
  ].map(check).join('');
  const warn = [
    { s: 'warn', kind: 'Visión', title: 'Texto del letrero de fondo', why: 'El texto del letrero de fondo no se ve real. Las letras se mezclan y no forman palabras.', model: 'Gemini 2.5 Vision · 0.81', where: 'Slide 3', cta: btn('Ver en Slide 3', 'ghost sm', 'eye') },
    { s: 'warn', kind: 'Visión', title: 'Iluminación inconsistente', why: 'Iluminación inconsistente con la referencia: la luz llega desde la derecha y en la referencia llega desde la izquierda.', model: 'Gemini 2.5 Vision · 0.74', where: 'Slide 2', cta: btn('Abrir en Estudio', 'ghost sm', 'brush') },
  ].map(check).join('');
  const pass = [
    ['Regla', 'Formato 4:5 y 5 Slides', 'Dentro del límite de 10 Slides', 'Regla de plataforma'],
    ['Visión', 'Rostro consistente con la Persona', 'Similitud de 0.94 con las 6 referencias de Ana Robles', 'Gemini 2.5 Vision'],
    ['Guía de marca', 'Tono de voz de la Marca', 'Cercano y sin superlativos', 'Claude Sonnet'],
    ['Regla', 'Hashtags dentro del límite', '6 de 15 permitidos', 'Regla de plataforma'],
    ['Visión', 'Sin marcas de agua ni logos ajenos', 'Revisados los 5 Slides', 'Gemini 2.5 Vision'],
    ['Regla', 'Idioma y ortografía', 'es-MX, sin errores', 'Claude Haiku'],
  ].map(([k, t, w, m]) => check({ s: 'pass', kind: k, title: t, why: w, model: m })).join('');

  const asset = `
<div class="carousel">
  <div class="car-main">
    <button class="car-nav prev btn secondary icon" type="button" aria-label="Slide anterior">${ic('left')}</button>
    ${photo(SLIDES[0][0], SLIDES[0][1], 'car-img')}
    <button class="car-nav next btn secondary icon" type="button" aria-label="Slide siguiente">${ic('right')}</button>
    <span class="chip fmt car-n">1 / 5</span>
    <span class="chip sev-warn car-flag">${ic('alert')}1 advertencia en Slide 3</span>
  </div>
  <div class="car-thumbs">${SLIDES.map(([n, a], i) => `<button type="button" class="car-t${i === 0 ? ' on' : ''}${i === 2 ? ' warn' : ''}" aria-label="Slide ${i + 1}">${photo(n, '')}<em>${i + 1}</em></button>`).join('')}</div>
</div>`;

  const caption = `
<div class="cap">
  <p class="cap-text">Empezar el día con 10 minutos de yoga cambió mi rutina. Mi secreto: respirar antes de abrir el celular.
  <span class="diff" data-state="open"><del>Con el efecto Glow de Perfect Genlabs mi piel se ve increíble desde la primera semana.</del><ins>Mi rutina de piel favorita, de Perfect Genlabs, va después del yoga.</ins><span class="dbtn"><button type="button" class="ok" data-diff="accept" aria-label="Aceptar cambio">${ic('check')}</button><button type="button" class="no" data-diff="reject" aria-label="Rechazar cambio">${ic('x')}</button></span></span>
  ¿Quién se anima mañana?
  <span class="diff" data-state="open"><ins>Persona virtual creada con IA.</ins><span class="dbtn"><button type="button" class="ok" data-diff="accept" aria-label="Aceptar cambio">${ic('check')}</button><button type="button" class="no" data-diff="reject" aria-label="Rechazar cambio">${ic('x')}</button></span></span>
  <span class="diff" data-state="open"><del>#yoga #bienestar #mañanas #rutina #piel #glow #selfcare #viral</del><ins>#yoga #bienestar #mañanas #rutina #piel #selfcare</ins><span class="dbtn"><button type="button" class="ok" data-diff="accept" aria-label="Aceptar cambio">${ic('check')}</button><button type="button" class="no" data-diff="reject" aria-label="Rechazar cambio">${ic('x')}</button></span></span></p>
  <div class="cap-foot"><span class="muted-s">214 de 2200 caracteres · 6 hashtags</span><span class="spacer"></span>${btn('Rechazar todo', 'ghost sm', 'x')}${btn('Aceptar 3 sugerencias', 'secondary sm', 'spark')}</div>
</div>`;

  const history = [
    ['Idea', 'Mar 3 nov', '2 d 1 h', 'done', 'Mariana Ortiz'],
    ['Generación', 'Jue 5 nov', '14 min', 'done', '5 Assets · $1.12'],
    ['Edición', 'Jue 5 nov', '1 h 05 min', 'done', '3 Versiones'],
    ['Revisión', 'Hoy 08:15', '4 h 10 min', 'now', '2 Checks bloqueantes'],
    ['Programado', 'Pendiente', '—', 'next', 'Dom 8 nov 06:30'],
    ['Publicado', 'Pendiente', '—', 'next', 'Instagram @ana.robles'],
  ].map(([n, d, t, st, x]) => `<li class="h-${st}"><i class="h-dot"></i><div><b>${n}</b><small>${d} · ${x}</small></div><span class="h-t">${t}</span></li>`).join('');

  return {
    title: 'Revisión',
    crumbs: ['Contenido', 'Revisión', 'Rutina de yoga al amanecer'],
    sub: `Carrusel de 5 Slides para <b>Ana Robles</b> en Instagram @ana.robles. ${pasoChip('rev')}`,
    actions: `${btn('Pedir cambios', 'secondary', 'refresh')}${btn('Aprobar', 'primary', 'lock', 'disabled aria-disabled="true" aria-describedby="why-no"')}`,
    wide: true,
    body: `
<div class="rev">
  <div class="rev-main">
    <section class="panel"><header class="panel-head"><h2>Assets del Post</h2><span class="spacer"></span><span class="muted-s">Versiones en uso: v3, v2, v6, v1, v2</span></header><div class="panel-body">${asset}</div></section>
    <section class="panel"><header class="panel-head"><h2>Caption</h2><span class="spacer"></span><span class="chip s-gen">${ic('spark')}3 sugerencias de IA</span></header><div class="panel-body">${caption}</div></section>
  </div>
  <aside class="rev-side">
    <section class="panel approve"><div class="panel-body">
      <div class="ap-top"><span class="ap-ic">${ic('lock')}</span><div><b>No puedes dar la Aprobación</b><p id="why-no">2 Checks bloqueantes fallan. Corrígelos y corre los Checks otra vez.</p></div></div>
      <div class="ap-btns">${btn('Aprobar', 'primary', 'lock', 'disabled aria-disabled="true"')}${btn('Correr Checks', 'secondary', 'refresh')}</div>
    </div></section>
    <section class="panel"><header class="panel-head"><h2>Checks</h2><span class="spacer"></span><span class="chip sev-block">2</span><span class="chip sev-warn">2</span><span class="chip sev-pass">6</span></header>
      <div class="panel-body flush">
        <h3 class="grp g-block">${ic('lock')}Bloqueantes <em>2</em></h3><ul class="chk-list">${block}</ul>
        <h3 class="grp g-warn">${ic('alert')}Advertencias <em>2</em></h3><ul class="chk-list">${warn}</ul>
        <details class="grp-d"><summary class="grp g-pass">${ic('check')}Pasaron <em>6</em>${ic('down', 'chev')}</summary><ul class="chk-list">${pass}</ul></details>
      </div></section>
    <section class="panel brand"><header class="panel-head"><h2>Marca promovida</h2></header><div class="panel-body">
      <div class="brand-row"><span class="brand-logo">PG</span><div><b>Perfect Genlabs</b><small>Guía de marca v2.3 · actualizada el 28 oct</small></div>${btn('Abrir guía', 'ghost sm', 'link')}</div>
      <ul class="rules"><li>${ic('check')}Tono cercano y sin superlativos</li><li>${ic('x')}No prometer efectos en el cuerpo</li><li>${ic('check')}Etiqueta de contenido IA en toda caption</li></ul>
    </div></section>
    <section class="panel"><header class="panel-head"><h2>Historial del Run</h2><span class="spacer"></span><span class="muted-s">Total 2 d 6 h</span></header><div class="panel-body"><ol class="hist">${history}</ol></div></section>
  </aside>
</div>`,
  };
}
