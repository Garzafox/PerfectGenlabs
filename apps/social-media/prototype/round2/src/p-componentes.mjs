import { ic, photo, btn, pasoChip, chip, sev, avatar, lineChart, barChart, donut, spark, PASOS } from './ui.mjs';

const sec = (t, body, cls = '') => `<section class="panel comp ${cls}"><header class="panel-head"><h2>${t}</h2></header><div class="panel-body">${body}</div></section>`;
const sel = (id, opts) => `<span class="sel"><select id="${id}" class="ctl">${opts.map((o) => `<option>${o}</option>`).join('')}</select>${ic('down')}</span>`;

export default function componentes() {
  const buttons = `
<div class="stack-row">${btn('Aprobar', 'primary', 'check')}${btn('Cancelar', 'secondary')}${btn('Ver detalle', 'ghost')}${btn('Eliminar Post', 'danger', 'trash')}</div>
<div class="stack-row"><button class="btn secondary icon" type="button" aria-label="Más">${ic('more')}</button><button class="btn primary icon" type="button" aria-label="Añadir">${ic('plus')}</button>
<button class="btn primary loading" type="button" aria-busy="true"><i class="spin"></i>Generando</button>${btn('Deshabilitado', 'secondary', '', 'disabled')}${btn('Pequeño', 'secondary sm')}</div>`;

  const fields = `
<div class="field"><label for="c-t">Título del Post</label><input id="c-t" class="ctl" value="Rutina de yoga al amanecer"><small class="hint">Máximo 80 caracteres</small></div>
<div class="field err"><label for="c-e">Hashtags</label><input id="c-e" class="ctl" value="#yoga #bienestar #glow" aria-invalid="true"><small class="hint bad">${ic('alert')}Quita #glow: la Marca no permite mencionar efectos.</small></div>
<div class="field"><label for="c-a">Caption</label><textarea id="c-a" class="ctl area" rows="3">Empezar el día con 10 minutos de yoga cambió mi rutina.</textarea></div>
<div class="field"><label for="c-s">Marca</label>${sel('c-s', ['Perfect Genlabs', 'Nomada Run', 'Lumi Skin'])}</div>
<div class="field"><label for="c-c">Persona (combobox)</label><div class="combo"><span class="combo-in">${ic('search')}<input id="c-c" class="ctl" role="combobox" aria-expanded="true" value="Va"></span>
<ul class="listbox" role="listbox"><li role="option" aria-selected="true"><span class="avatar xs">${photo('val-1')}</span><span><b>Va</b>leria Cruz</span><small>@valeria.cruz</small></li><li role="option"><span class="avatar xs">${photo('ana-1')}</span>Ana Robles<small>@ana.robles</small></li></ul></div></div>`;

  const controls = `
<div class="ctl-grid">
<fieldset class="grp-c"><legend>Casillas</legend><label class="chk"><input type="checkbox" checked><i></i>Instagram</label><label class="chk"><input type="checkbox"><i></i>TikTok</label><label class="chk"><input type="checkbox" disabled><i></i>YouTube Shorts</label></fieldset>
<fieldset class="grp-c"><legend>Interruptores</legend><label class="sw"><input type="checkbox" checked><i></i>Correr Checks al guardar</label><label class="sw"><input type="checkbox"><i></i>Publicar sin Aprobación</label></fieldset>
<fieldset class="grp-c"><legend>Formato</legend><label class="rad"><input type="radio" name="f" checked><i></i>Carrusel</label><label class="rad"><input type="radio" name="f"><i></i>Reel</label><label class="rad"><input type="radio" name="f"><i></i>Historia</label></fieldset>
<div class="grp-c"><label for="c-r" class="lg">Fuerza de la referencia <b>0.65</b></label><input id="c-r" class="range" type="range" min="0" max="1" step="0.05" value="0.65"><label class="lg" for="c-r2">Pasos de inferencia <b>28</b></label><input id="c-r2" class="range" type="range" min="10" max="50" value="28"></div>
</div>
<div class="stack-row"><div class="seg" role="group"><button type="button" data-radio class="on">1:1</button><button type="button" data-radio>4:5</button><button type="button" data-radio>9:16</button></div></div>`;

  const nav = `
<div class="tabs demo" role="tablist" data-tabs="demo"><button type="button" role="tab" data-tab="a" class="on">Assets</button><button type="button" role="tab" data-tab="b">Versiones</button><button type="button" role="tab" data-tab="c">Checks<em>4</em></button>
<div class="sr" data-pane="a">Assets</div><div class="sr" data-pane="b" hidden>Versiones</div><div class="sr" data-pane="c" hidden>Checks</div></div>
<nav class="crumbs demo" aria-label="Ruta ejemplo"><a href="#">Contenido</a>${ic('right')}<a href="#">Rutina de yoga</a>${ic('right')}<span>Revisión</span></nav>
<div class="pager"><button class="btn ghost icon sm" aria-label="Anterior">${ic('left')}</button><button class="btn secondary sm">1</button><button class="btn ghost sm">2</button><button class="btn ghost sm">3</button><span class="muted-s">…</span><button class="btn ghost sm">9</button><button class="btn ghost icon sm" aria-label="Siguiente">${ic('right')}</button></div>`;

  const table = `
<div class="tbl-wrap"><table class="tbl"><thead><tr><th scope="col"><button type="button">Post${ic('sort')}</button></th><th scope="col">Paso</th><th scope="col" class="num">Costo</th></tr></thead>
<tbody><tr><td>Café de la mañana</td><td>${pasoChip('prog')}</td><td class="num">$0.62</td></tr><tr><td>Rutina de yoga</td><td>${pasoChip('rev')}</td><td class="num">$1.84</td></tr><tr><td>Pierna en 20 minutos</td><td>${pasoChip('gen')}</td><td class="num">$3.10</td></tr></tbody></table></div>`;

  const chips = `
<div class="chips">${PASOS.map(([k]) => pasoChip(k)).join('')}</div>
<div class="chips">${sev('block')}${sev('warn')}${sev('pass')}<span class="chip kind k-r">Regla</span><span class="chip kind k-v">Visión</span><span class="chip kind k-g">Guía de marca</span></div>
<div class="prog-demo"><label>Subiendo Asset <b>72%</b></label><div class="bar"><i style="width:72%"></i></div><label>Generando video <b>en curso</b></label><div class="bar run"><i style="width:40%"></i></div></div>`;

  const overlay = `
<div class="dialog" role="dialog" aria-label="Eliminar Post"><h3>¿Eliminar "Café de la mañana"?</h3><p>El Post y sus 3 Versiones se quitan del tablero. Los Assets quedan en la biblioteca.</p><div class="dlg-btns">${btn('Cancelar', 'secondary')}${btn('Eliminar Post', 'danger', 'trash')}</div></div>
<div class="overlay-row">
  <ul class="menu" role="menu"><li role="menuitem">${ic('eye')}Abrir en Revisión</li><li role="menuitem">${ic('brush')}Editar en Estudio</li><li role="menuitem">${ic('calendar')}Reprogramar</li><li class="sep"></li><li role="menuitem" class="bad">${ic('trash')}Eliminar</li></ul>
  <div class="stack-col">
    <div class="toast" role="status">${ic('check')}<div><b>Post aprobado</b><small>Se programó para hoy 18:30.</small></div><button class="btn ghost sm" type="button">Deshacer</button></div>
    <div class="tip-demo"><button class="btn secondary" type="button">${ic('dollar')}Costo</button><span class="tip" role="tooltip">Flux 1.1 Pro Ultra: $0.06 por imagen</span></div>
  </div>
</div>`;

  const states = `
<div class="empty"><span class="e-ic">${ic('image')}</span><b>Aún no hay Assets en este Post</b><p>Genera una imagen en el Estudio o importa un archivo.</p>${btn('Abrir Estudio', 'primary', 'brush')}</div>
<div class="errbox" role="alert">${ic('alert')}<div><b>No se pudo generar el video</b><p>Veo 3 rechazó el prompt. Quita referencias a marcas ajenas y reintenta.</p><div class="stack-row">${btn('Reintentar', 'secondary sm', 'refresh')}${btn('Ver detalle', 'ghost sm')}</div></div></div>
<div class="skel-demo"><i class="skel av"></i><div><i class="skel l1"></i><i class="skel l2"></i></div></div>`;

  const media = `
<div class="media-row">
<div class="stack-row">${avatar('ana-1', 'lg')}${avatar('val-1')}${avatar('leo-1', 'sm')}<span class="avatar txt">MO</span></div>
<div class="mc-row">
  <article class="mcard"><div class="mc-ph">${photo('ana-2')}<span class="chip fmt">${ic('image')}Imagen</span></div><div class="mc-b"><b>Ana · terraza</b><small>v6 · 1600 × 2000</small></div></article>
  <article class="mcard"><div class="mc-ph">${photo('fit')}<span class="play">${ic('play')}</span><span class="dur">0:24</span></div><div class="mc-b"><b>Pierna en 20 min</b><small>Video · Veo 3</small></div></article>
</div></div>`;

  const charts = `
<div class="chart-grid">
<figure class="fig"><figcaption class="ft">Costo diario</figcaption>${lineChart({ labels: ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'], series: [{ name: 'Costo', data: [6.2, 8.9, 7.1, 9.8, 8.4, 6.5, 7.2] }], w: 400, h: 200, max: 12, ticks: 3 })}</figure>
<figure class="fig"><figcaption class="ft">Costo por modelo (semana)</figcaption>${barChart({ items: [{ l: 'Flux', s: 'fal.ai', v: 21.6 }, { l: 'Veo 3', s: 'Google', v: 19.8 }, { l: 'Voz', s: 'ElevenLabs', v: 4.9 }, { l: 'Ideogram', s: 'Ideogram', v: 4.1 }, { l: 'Claude', s: 'Anthropic', v: 3.7 }], w: 400, h: 200, max: 25, ticks: 5 })}</figure>
<figure class="fig"><figcaption class="ft">Posts por formato</figcaption>${donut({ items: [{ l: 'Carrusel', v: 9 }, { l: 'Reel', v: 7 }, { l: 'Imagen', v: 5 }, { l: 'Historia', v: 2 }], center: ['23', 'Posts'] })}</figure>
<figure class="fig"><figcaption class="ft">Seguidores de Ana Robles</figcaption><div class="spark-row"><b>48.2 K</b>${spark([31, 33, 32, 36, 38, 41, 44], { w: 160, h: 44 })}<span class="delta pos">+3.1%</span></div></figure>
</div>`;

  return {
    title: 'Componentes',
    sub: 'Hoja de componentes del estilo. Los mismos elementos en los tres estilos.',
    actions: btn('Copiar tokens', 'secondary', 'link'),
    wide: true,
    body: `<div class="masonry">
${sec('Botones', buttons)}
${sec('Campos de formulario', fields)}
${sec('Controles de selección', controls)}
${sec('Navegación', nav)}
${sec('Tabla', table)}
${sec('Estados y progreso', chips)}
${sec('Diálogo, menú, aviso y tooltip', overlay, 'overlays')}
${sec('Vacío, error y carga', states)}
${sec('Avatares y tarjetas de media', media)}
${sec('Gráficas', charts, 'wide-c')}
</div>`,
  };
}
