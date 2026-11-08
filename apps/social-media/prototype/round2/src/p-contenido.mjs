import { ic, photo, btn, chip, pasoChip, PASOS, pasoName } from './ui.mjs';
import { POSTS, PERSONAS, MARCAS, post, money } from './data.mjs';

const handle = (p) => PERSONAS[p.p].handle;
const pname = (p) => PERSONAS[p.p].name;
const canal = (p) => `Instagram ${handle(p)}`;
const FIcon = { Imagen: 'image', Carrusel: 'grid', Reel: 'film', Historia: 'play' };

const checks = (p) => {
  if (p.state === 'failed') return `<span class="ck"><i class="b">!</i></span>`;
  if (p.b === undefined || (p.b + p.w + p.ok === 0)) return `<span class="ck none">Sin correr</span>`;
  return `<span class="ck" title="${p.b} bloqueantes, ${p.w} advertencias, ${p.ok} pasaron">${p.b ? `<i class="b">${p.b}</i>` : ''}${p.w ? `<i class="w">${p.w}</i>` : ''}<i class="ok">${p.ok}</i></span>`;
};

export function card(p) {
  const st = p.state === 'running' ? ' running' : p.state === 'failed' ? ' failed' : p.b ? ' blocked' : '';
  const media = `<div class="c-ph">${photo(p.img, '')}<span class="chip fmt">${ic(FIcon[p.f])}${p.f}${p.dur ? ' · ' + p.dur : ''}</span>${p.state === 'running' ? '<span class="c-prog"><i></i></span>' : ''}</div>`;
  return `<article class="card${st}" tabindex="0">
    ${media}
    <h3>${p.t}</h3>
    <div class="c-who">${`<span class="avatar xs">${photo(PERSONAS[p.p].img)}</span>`}<span>${pname(p)}</span><small>${handle(p)}</small></div>
    ${p.state === 'failed' ? `<p class="c-err">${ic('alert')}Veo 3 rechazó el prompt. Edita y reintenta.</p>` : ''}
    ${p.state === 'running' ? `<p class="c-run">Generando video · 62%</p>` : ''}
    <div class="c-foot"><span class="c-t">${ic('clock')}${p.time}</span><span class="c-cost">${money(p.cost)}</span>${checks(p)}</div>
  </article>`;
}

function board() {
  const cols = PASOS.map(([k, l]) => {
    const ps = POSTS.filter((p) => p.paso === k);
    return `<section class="col" data-pane="${k}" aria-label="${l}"><header class="col-h s-${k}"><i class="dot"></i><b>${l}</b><em>${ps.length}</em><button class="btn ghost icon sm" type="button" aria-label="Añadir Post a ${l}">${ic('plus')}</button></header><div class="col-b">${ps.map(card).join('')}</div></section>`;
  }).join('');
  const sel = PASOS.map(([k, l]) => `<button type="button" class="s-${k}" data-tab="${k}" role="tab">${l}<em>${POSTS.filter((p) => p.paso === k).length}</em></button>`).join('');
  return `<div class="board-wrap" data-tabs="paso"><div class="paso-sel" role="tablist" aria-label="Paso">${sel}</div><div class="board">${cols}</div></div>`;
}

export function table() {
  const th = (l, sort) => `<th scope="col"${sort ? ` aria-sort="${sort}"` : ''}><button type="button">${l}${ic('sort')}</button></th>`;
  const rows = POSTS.map((p) => `<tr>
    <td data-l="Post" class="t-post"><span class="thumb sq">${photo(p.img)}</span><div><b>${p.t}</b><small>${p.brand}</small></div></td>
    <td data-l="Persona"><span class="avatar xs">${photo(PERSONAS[p.p].img)}</span>${pname(p)}</td>
    <td data-l="Canal">${canal(p)}</td>
    <td data-l="Formato"><span class="chip fmt">${ic(FIcon[p.f])}${p.f}</span></td>
    <td data-l="Paso">${pasoChip(p.paso)}</td>
    <td data-l="Tiempo en Paso" class="num">${p.time}</td>
    <td data-l="Costo" class="num">${money(p.cost)}</td>
    <td data-l="Checks">${checks(p)}</td>
  </tr>`).join('');
  return `<div class="tbl-wrap"><table class="tbl stack"><thead><tr>${th('Post')}${th('Persona')}${th('Canal')}${th('Formato')}${th('Paso')}${th('Tiempo en Paso', 'descending')}${th('Costo')}<th scope="col">Checks</th></tr></thead><tbody>${rows}</tbody></table></div>
  <div class="tbl-foot"><span>14 de 52 Posts</span><div class="pager"><button class="btn ghost icon sm" aria-label="Anterior">${ic('left')}</button><button class="btn secondary sm on">1</button><button class="btn ghost sm">2</button><button class="btn ghost sm">3</button><button class="btn ghost icon sm" aria-label="Siguiente">${ic('right')}</button></div></div>`;
}

function week() {
  const days = [['Lun', 2], ['Mar', 3], ['Mié', 4], ['Jue', 5], ['Vie', 6], ['Sáb', 7], ['Dom', 8]];
  const items = {
    4: [[18, '18:00', 14, 'pub']],
    5: [[12, '12:00', 10, 'pub']],
    7: [['09:30', '09:30', 9, 'pub'], ['12:00', '12:00', 5, 'pub'], ['18:30', '18:30', 3, 'prog'], ['21:00', '21:00', 8, 'prog']],
    8: [['06:30', '06:30', 1, 'draft']],
  };
  const cols = days.map(([d, n]) => {
    const list = (items[n] || []).map(([, h, id, st]) => {
      const p = post(id);
      return `<article class="wk ${st}"><span class="thumb sq">${photo(p.img)}</span><div><time>${h}</time><b>${p.t}</b><small>${handle(p)} · ${p.f}</small></div></article>`;
    }).join('') || `<button class="slot" type="button">${ic('plus')}Programar</button>`;
    return `<section class="wk-col${n === 7 ? ' today' : ''}"><header><b>${d}</b><span>${n}</span></header><div class="wk-b">${list}</div></section>`;
  }).join('');
  return `<div class="week">${cols}</div>`;
}

const sel = (label, opts) => `<label class="f-sel"><span>${label}</span><span class="sel"><select class="ctl">${opts.map((o) => `<option>${o}</option>`).join('')}</select>${ic('down')}</span></label>`;

export default function contenido() {
  return {
    title: 'Contenido',
    sub: '52 Posts en 3 Personas y 5 Canales. Se muestran 14.',
    actions: `${btn('Importar Asset', 'secondary', 'plus')}${btn('Nuevo Post', 'primary', 'plus')}`,
    body: `
<div class="filters">
  ${sel('Persona', ['Todas las Personas', 'Ana Robles', 'Valeria Cruz', 'Leo Marín'])}
  ${sel('Canal', ['Todos los Canales', 'Instagram @ana.robles', 'Instagram @valeria.cruz', 'Instagram @leo.marin'])}
  ${sel('Formato', ['Todos', 'Imagen', 'Carrusel', 'Reel', 'Historia'])}
  ${sel('Marca', ['Todas las Marcas', ...MARCAS])}
  <label class="f-search">${ic('search')}<input class="ctl" type="search" placeholder="Buscar Post" aria-label="Buscar Post"></label>
  <button class="btn ghost sm" type="button">${ic('filter')}Más filtros</button>
</div>
<section class="panel views" data-tabs="vista">
  <header class="panel-head">
    <div class="tabs" role="tablist" aria-label="Vista">
      <button type="button" role="tab" data-tab="tablero" class="on">${ic('grid')}Tablero</button>
      <button type="button" role="tab" data-tab="tabla">${ic('sort')}Tabla</button>
      <button type="button" role="tab" data-tab="semana">${ic('calendar')}Semana</button>
    </div>
    <span class="spacer"></span><span class="muted-s">Semana del 2 al 8 de noviembre</span>
  </header>
  <div class="panel-body flush">
    <div data-pane="tablero">${board()}</div>
    <div data-pane="tabla" hidden>${table()}</div>
    <div data-pane="semana" hidden>${week()}</div>
  </div>
</section>`,
  };
}
