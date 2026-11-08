import { ic, photo, btn, chip } from './ui.mjs';

const VERS = [
  ['v1', 'Generación inicial', 'Flux 1.1 Pro · seed 482910', 'filter:saturate(.8) brightness(.95)', '50% 30%'],
  ['v2', 'Inpaint: manos', 'Máscara 12% del cuadro', 'filter:saturate(.9)', '50% 40%'],
  ['v3', 'Upscale 2×', '800 → 1600 px', 'filter:contrast(1.05)', '50% 30%'],
  ['v4', 'Fondo desenfocado', 'Inpaint con máscara', 'filter:saturate(1.1) contrast(1.05)', '50% 25%'],
  ['v5', 'Recorte 4:5', 'Recorte desde 2:3', 'filter:saturate(1.1)', '50% 20%'],
  ['v6', 'Corrección de tono', 'Calidez +8, sombras +12', 'filter:saturate(1.2) sepia(.15) brightness(1.04)', '50% 30%'],
];
const REFS = [['ana-1', '50% 20%'], ['ana-2', '50% 20%'], ['ana-3', '50% 25%'], ['ana-4', '50% 20%'], ['ana-1', '40% 70%'], ['ana-3', '60% 65%']];

const tool = (id, ic_, label, on) => `<button class="tool${on ? ' on' : ''}" type="button" data-radio aria-label="${label}" aria-pressed="${!!on}" title="${label}">${ic(ic_)}<span>${label}</span></button>`;

export default function estudio() {
  const left = `
<div class="pane-in">
  <div class="field"><label for="prompt">Prompt</label><textarea id="prompt" class="ctl area" rows="5">Ana en la terraza de un café al amanecer, luz suave lateral, vestido verde salvia, mirada a la cámara, fotografía de 85 mm, piel natural, fondo desenfocado.</textarea><small class="hint">164 de 1000 caracteres</small></div>
  <div class="field"><label for="neg">Prompt negativo</label><input id="neg" class="ctl" value="manos extra, texto ilegible, piel plástica"></div>
  <div class="field"><label for="model">Modelo</label><span class="sel"><select id="model" class="ctl"><option>Flux 1.1 Pro Ultra · $0.06</option><option>Ideogram 3 · $0.05</option><option>Imagen 4 · $0.04</option></select>${ic('down')}</span></div>
  <div class="field"><label>Proporción</label><div class="seg" role="group"><button type="button" data-radio>1:1</button><button type="button" data-radio class="on">4:5</button><button type="button" data-radio>9:16</button><button type="button" data-radio>16:9</button></div></div>
  <div class="field"><label>Referencias de Ana Robles <em class="muted-s">6 de 8</em></label>
    <div class="refs">${REFS.map(([n, pos], i) => `<button type="button" class="ref${i < 4 ? ' on' : ''}" data-toggle aria-pressed="${i < 4}" aria-label="Referencia ${i + 1}"><img class="ph" src="assets/photos/${n}.jpg" style="object-position:${pos}" alt="" width="800" height="1200"></button>`).join('')}<button type="button" class="ref add" aria-label="Añadir referencia">${ic('plus')}</button></div>
    <small class="hint">4 activas. Más referencias mantienen el rostro, pero cuestan más.</small></div>
  <div class="field row"><div><label for="seed">Seed</label><div class="seedbox"><input id="seed" class="ctl" value="482910" inputmode="numeric"><button class="btn secondary icon" type="button" aria-label="Seed aleatoria">${ic('dice')}</button></div></div>
    <div><label>Variantes</label><div class="seg"><button type="button" data-radio>1</button><button type="button" data-radio class="on">2</button><button type="button" data-radio>4</button></div></div></div>
  <div class="gen-bar"><div><small>Costo estimado</small><b>$0.12</b></div>${btn('Generar', 'primary', 'spark')}</div>
</div>`;

  const center = `
<div class="canvas-wrap">
  <div class="canvas-bar"><span class="chip s-edi"><i class="dot"></i>v6 actual</span><span class="muted-s">Ana Robles · 1600 × 2000</span><span class="spacer"></span>
    <button class="btn ghost icon sm" type="button" aria-label="Alejar">−</button><span class="zoom">100%</span><button class="btn ghost icon sm" type="button" aria-label="Acercar">+</button></div>
  <div class="canvas-main">
    <div class="tools" role="toolbar" aria-label="Herramientas">
      ${tool('t1', 'cursor', 'Seleccionar')}${tool('t2', 'mask', 'Máscara e inpaint', true)}${tool('t3', 'crop', 'Recortar')}${tool('t4', 'upscale', 'Escalar')}${tool('t5', 'compare', 'Comparar A/B')}
    </div>
    <div class="stage">
      <div class="art">
        ${photo('ana-1', 'Ana Robles sentada en una terraza de café', 'art-img')}
        ${photo('ana-1', '', 'art-a')}<span class="split" aria-hidden="true"></span>
        <svg class="mask" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M58 62 C66 56 80 60 84 70 C86 80 74 88 62 84 C54 80 52 68 58 62Z"/><path d="M18 78 C22 72 32 74 34 80 C34 88 24 92 18 88 C14 85 15 81 18 78Z"/></svg>
        <span class="brush-ring" aria-hidden="true"></span>
        <span class="tag tag-a">A · v4</span><span class="tag tag-b">B · v6</span>
        <div class="crop-guides" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      </div>
    </div>
    <div class="tool-opts"><label>Pincel</label><input type="range" min="4" max="80" value="32" aria-label="Tamaño del pincel"><span class="muted-s">32 px</span><label>Dureza</label><input type="range" min="0" max="100" value="60" aria-label="Dureza"><span class="spacer"></span>${btn('Borrar máscara', 'ghost sm', 'trash')}${btn('Aplicar inpaint', 'primary sm', 'spark')}</div>
  </div>
</div>`;

  const right = `
<div class="pane-in vers">
  <p class="muted-s">Cada edición crea una Versión nueva. El Post usa la v6.</p>
  <ol class="ver-list">${VERS.map(([v, t, s, fil, pos], i) => `
    <li class="ver${i === 5 ? ' on' : ''}"><span class="vthumb"><img class="ph" src="assets/photos/ana-1.jpg" style="${fil};object-position:${pos}" alt="" width="800" height="1200"></span><div class="v-t"><b>${v} · ${t}</b><small>${s}</small></div>${i === 5 ? '<span class="chip s-prog">En uso</span>' : '<button class="btn ghost sm" type="button">Restaurar</button>'}</li>`).join('')}</ol>
  <div class="ver-foot">${btn('Comparar v4 y v6', 'secondary sm', 'compare')}${btn('Usar en el Post', 'primary sm', 'check')}</div>
</div>`;

  const queue = `
<div class="pane-in qlist">
  <ul class="jobs">
    <li class="job running"><span class="j-i">${ic('brush')}</span><div class="j-m"><b>Inpaint: fondo desenfocado</b><small>Flux Fill · v6</small><span class="bar"><i style="width:62%"></i></span></div><div class="j-s"><span class="chip s-gen"><i class="dot"></i>Corriendo</span><small>00:14 · $0.04</small></div></li>
    <li class="job"><span class="j-i">${ic('image')}</span><div class="j-m"><b>Variantes ×2 del prompt</b><small>Flux 1.1 Pro Ultra</small></div><div class="j-s"><span class="chip s-idea">En cola</span><small>~00:40 · $0.12</small></div></li>
    <li class="job"><span class="j-i">${ic('upscale')}</span><div class="j-m"><b>Escalar v6 a 4×</b><small>Topaz Gigapixel</small></div><div class="j-s"><span class="chip s-idea">En cola</span><small>~00:25 · $0.08</small></div></li>
    <li class="job failed"><span class="j-i">${ic('film')}</span><div class="j-m"><b>Video de 5 s desde v6</b><small>Veo 3 · El proveedor rechazó el prompt</small></div><div class="j-s"><span class="chip sev-block">Falló</span><small>00:09 · $0.00</small></div>${btn('Reintentar', 'secondary sm', 'refresh')}</li>
    <li class="job done"><span class="j-i">${ic('check')}</span><div class="j-m"><b>Generación inicial</b><small>Flux 1.1 Pro Ultra · seed 482910</small></div><div class="j-s"><span class="chip sev-pass">Lista</span><small>00:08 · $0.06</small></div></li>
  </ul>
  <div class="q-sum"><div><small>Sesión</small><b>$0.30</b></div><div><small>Trabajos</small><b>5</b></div><div><small>Tiempo medio</small><b>00:11</b></div></div>
</div>`;

  return {
    title: 'Estudio',
    crumbs: ['Contenido', 'Café de la mañana', 'Asset 1'],
    sub: 'Asset de imagen para el Post "Café de la mañana" · Ana Robles',
    actions: `${btn('Descartar', 'ghost', '')}${btn('Guardar Versión', 'primary', 'check')}`,
    wide: true,
    body: `
<div class="studio" data-tabs="est">
  <div class="mtabs tabs" role="tablist"><button type="button" role="tab" class="on" data-tab="prompt">Prompt</button><button type="button" role="tab" data-tab="versiones">Versiones<em>6</em></button><button type="button" role="tab" data-tab="cola">Cola<em>5</em></button></div>
  <section class="panel st-canvas">${center}</section>
  <section class="panel st-left" data-pane="prompt"><header class="panel-head"><h2>Generación</h2></header>${left}</section>
  <section class="panel st-right" data-pane="versiones" hidden><header class="panel-head"><h2>Historial de Versiones</h2><span class="spacer"></span><span class="chip s-edi">6</span></header>${right}</section>
  <section class="panel st-queue" data-pane="cola" hidden><header class="panel-head"><h2>Cola de generación</h2><span class="spacer"></span><span class="chip s-gen">1 corriendo</span><span class="chip sev-block">1 falló</span></header>${queue}</section>
</div>`,
  };
}
