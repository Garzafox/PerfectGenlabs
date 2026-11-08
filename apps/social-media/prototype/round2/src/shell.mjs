import { sprite, ic } from './ui.mjs';
import { NAV } from './data.mjs';

const PAGES = [['inicio', 'Inicio'], ['contenido', 'Contenido'], ['estudio', 'Estudio'], ['revision', 'Revisión'], ['componentes', 'Componentes']];
const STYLES = [['a', 'A Sitio'], ['b', 'B Apple'], ['c', 'C HUD']];
const COUNTS = { contenido: '14', revision: '3' };

const JS = `
(function(){
  var d=document;
  d.addEventListener('click',function(e){
    var t=e.target.closest('[data-tab]');
    if(t){var root=t.closest('[data-tabs]');if(root){var v=t.dataset.tab;
      root.querySelectorAll('[data-tab]').forEach(function(b){if(b.closest('[data-tabs]')===root){var on=b.dataset.tab===v;b.setAttribute('aria-selected',on);b.classList.toggle('on',on);}});
      root.querySelectorAll('[data-pane]').forEach(function(p){if(p.closest('[data-tabs]')===root){p.hidden=p.dataset.pane!==v;}});
      root.dataset.active=v;}}
    var r=e.target.closest('[data-radio]');
    if(r){r.parentElement.querySelectorAll('[data-radio]').forEach(function(x){x.classList.toggle('on',x===r);x.setAttribute('aria-pressed',x===r);});}
    var g=e.target.closest('[data-toggle]');
    if(g){g.classList.toggle('on');g.setAttribute('aria-pressed',g.classList.contains('on'));var tg=g.dataset.toggle;if(tg)d.querySelectorAll(tg).forEach(function(x){x.classList.toggle('on')});}
    var o=e.target.closest('[data-sheet]');
    if(o){d.getElementById('sheet').classList.toggle('open',o.dataset.sheet==='open');}
    var s=e.target.closest('[data-diff]');
    if(s){var df=s.closest('.diff');df.dataset.state=s.dataset.diff;}
  });
  d.querySelectorAll('[data-tabs]').forEach(function(root){
    var first=root.querySelector('[data-tab].on')||root.querySelector('[data-tab]');
    if(first&&first.closest('[data-tabs]')===root){first.click();}
  });
})();`;

export function shell({ v, page, title, sub, crumbs = [], actions = '', body, wide = false }) {
  const pageLinks = PAGES.map(([k, l]) => `<a class="plink${k === page ? ' on' : ''}" href="${k}-${v}.html">${l}</a>`).join('');
  const styleLinks = STYLES.map(([k, l]) => `<a class="plink${k === v ? ' on' : ''}" href="${page}-${k}.html">${l}</a>`).join('');
  const nav = NAV.map(([k, l, i]) => {
    const real = !k.startsWith('x-');
    const href = real ? `${k}-${v}.html` : '#';
    const cnt = COUNTS[k] ? `<em class="count">${COUNTS[k]}</em>` : '';
    return `<a href="${href}" title="${l}"${k === page ? ' class="on" aria-current="page"' : ''}${real ? '' : ' aria-disabled="true"'}>${ic(i)}<span>${l}</span>${cnt}</a>`;
  }).join('');
  const tab = [['inicio', 'Inicio', 'home'], ['contenido', 'Contenido', 'grid'], ['estudio', 'Estudio', 'brush'], ['revision', 'Revisión', 'review']]
    .map(([k, l, i]) => `<a href="${k}-${v}.html"${k === page ? ' class="on"' : ''}>${ic(i)}<span>${l}</span></a>`).join('');
  const more = NAV.slice(4).map(([k, l, i]) => {
    const real = !k.startsWith('x-');
    return `<a href="${real ? `${k}-${v}.html` : '#'}"${real ? '' : ' aria-disabled="true"'}>${ic(i)}<span>${l}</span></a>`;
  }).join('');
  const crumbHtml = crumbs.length ? `<nav class="crumbs" aria-label="Ruta">${crumbs.map((c, i) => (i < crumbs.length - 1 ? `<a href="#">${c}</a>${ic('right')}` : `<span>${c}</span>`)).join('')}</nav>` : '';
  return `<!doctype html>
<html lang="es-MX">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · Portal de personas · Estilo ${v.toUpperCase()}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="base.css">
<link rel="stylesheet" href="${v}.css">
</head>
<body class="v-${v} pg-${page}">
${sprite()}
<div class="app">
  <aside class="side">
    <a class="brand" href="inicio-${v}.html"><span class="brand-mark">PG</span><span class="brand-name">Genlabs<small>Portal de personas</small></span></a>
    <nav class="nav" aria-label="Principal">${nav}</nav>
    <div class="side-foot"><span class="me-av">MO</span><span class="me-t"><b>Mariana Ortiz</b><small>Editora</small></span></div>
  </aside>
  <div class="main">
    <div class="proto">
      <div class="pg"><span class="lbl">Pantalla</span>${pageLinks}</div>
      <div class="pg"><span class="lbl">Estilo</span>${styleLinks}</div>
      <a class="plink idx" href="../index.html">Índice</a>
    </div>
    <header class="top">
      <div class="top-t">${crumbHtml}<h1>${title}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}</div>
      <div class="top-a">${actions}</div>
    </header>
    <main class="page${wide ? ' wide' : ''}">
${body}
    </main>
  </div>
</div>
<nav class="tabbar" aria-label="Principal móvil">${tab}<button type="button" data-sheet="open">${ic('more')}<span>Más</span></button></nav>
<div class="sheet" id="sheet"><div class="sheet-bg" data-sheet="close"></div><div class="sheet-card" role="dialog" aria-label="Más secciones"><div class="grabber"></div><div class="sheet-grid">${more}</div><button class="btn secondary" type="button" data-sheet="close">Cerrar</button></div></div>
<script>${JS}</script>
</body>
</html>
`;
}
