// PROTOTYPE (issue #61): leopard-spot skeleton shimmer in style A.
// Four variants of the same loading screen, switched with ?variant= and the floating bar:
//   ventanas  — one fixed leopard pattern behind the page; bones are windows on it; a yellow light band crosses the viewport.
//   deriva    — the spots drift slowly inside each bone; no light band.
//   foil      — bones show the persona-frame foil under the spots; the foil moves.
//   plano     — control: the plain round 2 grey sweep, no leopard.
//   manchas   — like ventanas, but the light band shows only through the spots.
//   mezcla-manchas — manchas for data bones, foil for media bones.
//   mezcla    — ventanas for data bones (text, numbers, chips), foil only for media bones (photos, thumbnails).
// The real components render under the bones, so the skeleton has the exact shape of the loaded page.
import { btn, ic } from './ui.mjs';
import { POSTS } from './data.mjs';
import { queue, funnel, personas } from './p-inicio.mjs';
import { card, table } from './p-contenido.mjs';

const jobs = `<section class="panel"><header class="panel-head"><h2>Cola de generación</h2><span class="spacer"></span><span class="chip s-gen">2 corriendo</span></header><div class="panel-body">
  <ul class="jobs">
    <li class="job running"><span class="j-i">${ic('brush')}</span><div class="j-m"><b>Inpaint: fondo desenfocado</b><small>Gemini 3 Pro Image · v6</small><span class="bar"><i style="width:62%"></i></span></div><div class="j-s"><span class="chip s-gen"><i class="dot"></i>Corriendo</span><small>00:14 · $0.13</small></div></li>
    <li class="job running"><span class="j-i">${ic('image')}</span><div class="j-m"><b>Variantes ×2 del prompt</b><small>Seedream 4.5</small><span class="bar"><i style="width:28%"></i></span></div><div class="j-s"><span class="chip s-gen"><i class="dot"></i>Corriendo</span><small>00:06 · $0.08</small></div></li>
    <li class="job"><span class="j-i">${ic('film')}</span><div class="j-m"><b>Reel de 6 s desde v6</b><small>MiniMax Hailuo 3</small></div><div class="j-s"><span class="chip s-idea">En cola</span><small>~01:20 · $0.28</small></div></li>
    <li class="job failed"><span class="j-i">${ic('alert')}</span><div class="j-m"><b>Voz para Historia</b><small>El proveedor agotó el tiempo</small></div><div class="j-s"><span class="chip sev-block">Falló</span><small>00:30 · $0.00</small></div>${btn('Reintentar', 'secondary sm', 'refresh')}</li>
  </ul></div></section>`;

const cards = `<section class="panel"><header class="panel-head"><h2>Posts recientes</h2><span class="spacer"></span><span class="muted-s">Tarjetas de medios</span></header><div class="panel-body"><div class="sk-cards">${POSTS.slice(0, 5).map(card).join('')}</div></div></section>`;

const tbl = `<section class="panel"><header class="panel-head"><h2>Todos los Posts</h2><span class="spacer"></span><span class="muted-s">Tabla</span></header><div class="panel-body flush">${table()}</div></section>`;

const SWITCHER = `
<div class="pbar" role="toolbar" aria-label="Prototipo de carga">
  <button type="button" data-step="-1" aria-label="Variante anterior">←</button>
  <span class="pbar-l" aria-live="polite"></span>
  <button type="button" data-step="1" aria-label="Variante siguiente">→</button>
  <span class="pbar-sep"></span>
  <button type="button" data-act="state">Cargado</button>
  <button type="button" data-act="replay">Cargar de nuevo</button>
  <button type="button" data-act="motion" aria-pressed="false">Reducir movimiento</button>
</div>
<script>
(function(){
  var V=[['ventanas','Ventanas: patrón fijo + barrido amarillo'],['deriva','Deriva: manchas que se mueven'],['foil','Foil: marco de Persona'],['plano','Plano: control sin leopardo'],['mezcla','Mezcla: Ventanas en datos + Foil en medios'],['manchas','Manchas: el brillo solo en las manchas'],['mezcla-manchas','Mezcla + brillo solo en las manchas']];
  var d=document, root=d.querySelector('.sk-root'), lab=d.querySelector('.pbar-l');
  var q=new URLSearchParams(location.search), cur=Math.max(0,V.findIndex(function(v){return v[0]===q.get('variant');}));
  function show(){
    root.dataset.variant=V[cur][0];root.setAttribute('aria-busy',root.dataset.state==='loading');
    lab.textContent=String.fromCharCode(65+cur)+' · '+V[cur][1]+' · '+(root.dataset.state==='loading'?'cargando':'cargado');
    var u=new URL(location.href);u.searchParams.set('variant',V[cur][0]);history.replaceState(null,'',u);
    d.querySelector('[data-act=state]').textContent=root.dataset.state==='loading'?'Ver cargado':'Ver cargando';
  }
  function step(n){cur=(cur+n+V.length)%V.length;show();}
  var timer;
  function replay(){clearTimeout(timer);root.dataset.state='loading';show();timer=setTimeout(function(){root.dataset.state='ready';show();},2600);}
  d.querySelector('.pbar').addEventListener('click',function(e){
    var b=e.target.closest('button');if(!b)return;
    if(b.dataset.step)step(+b.dataset.step);
    if(b.dataset.act==='state'){clearTimeout(timer);root.dataset.state=root.dataset.state==='loading'?'ready':'loading';show();}
    if(b.dataset.act==='replay')replay();
    if(b.dataset.act==='motion'){var on=d.documentElement.classList.toggle('rm');b.setAttribute('aria-pressed',on);}
  });
  d.addEventListener('keydown',function(e){
    if(e.target.closest('input,textarea,select,[contenteditable]'))return;
    if(e.key==='ArrowLeft')step(-1); if(e.key==='ArrowRight')step(1);
  });
  root.dataset.state=q.get('state')==='ready'?'ready':'loading';
  show();
})();
</script>`;

export default function carga() {
  return {
    title: 'Carga',
    sub: 'Prototipo · esqueleto de carga con manchas de leopardo · issue #61',
    crumbs: ['Prototipo', 'Carga'],
    actions: btn('Nuevo Post', 'primary', 'plus'),
    body: `<link rel="stylesheet" href="carga.css">
<div class="sk-root" data-state="loading" aria-busy="true">
<div class="stats">
  <div class="stat"><small>Posts publicados</small><b>23</b><em class="delta pos">+5 vs. semana anterior</em></div>
  <div class="stat"><small>Esperan Aprobación</small><b>3</b><em class="delta neg">1 pasa de 24 h</em></div>
  <div class="stat"><small>Checks bloqueantes</small><b>2</b><em>en 2 Posts</em></div>
  <div class="stat"><small>Generaciones fallidas</small><b>2</b><em>hoy</em></div>
</div>
<div class="g12">
  <div class="s7">${queue()}</div>
  <div class="s5">${jobs}</div>
</div>
${funnel()}
${cards}
${tbl}
<h2 class="sec">Personas</h2>
${personas()}
</div>
${SWITCHER}`,
  };
}
