import { ic, photo, btn, lineChart, donut, spark, PASOS } from './ui.mjs';
import { PERSONAS, post, FUNNEL, TRENDS, COSTS } from './data.mjs';

const panel = (title, body, { head = '', cls = '' } = {}) =>
  `<section class="panel ${cls}"><header class="panel-head"><h2>${title}</h2><span class="spacer"></span>${head}</header><div class="panel-body">${body}</div></section>`;

const who = (p) => (p.p === 'ana' ? 'Ana Robles' : p.p === 'val' ? 'Valeria Cruz' : 'Leo Marín');

export function queue() {
  const items = [
    { p: post(1), why: 'block', det: 'Falta etiqueta de contenido IA', act: ['Corregir', 'primary', 'review'] },
    { p: post(7), why: 'approve', det: 'Espera tu Aprobación hace 1 d 3 h', act: ['Revisar', 'primary', 'eye'] },
    { p: post(11), why: 'gen', det: 'Veo 3 rechazó el prompt del video', act: ['Reintentar', 'secondary', 'refresh'] },
    { p: post(6), why: 'approve', det: 'Espera tu Aprobación hace 9 h · 2 advertencias', act: ['Aprobar', 'primary', 'check'] },
    { p: post(2), why: 'gen', det: 'ElevenLabs agotó el tiempo de espera', act: ['Reintentar', 'secondary', 'refresh'] },
    { p: post(8), why: 'block', det: 'Programado hoy 21:00 · se detendrá', act: ['Corregir', 'primary', 'review'] },
  ];
  const lab = { block: ['sev-block', 'lock', 'Check bloqueante'], approve: ['s-rev', 'clock', 'Aprobación'], gen: ['sev-warn', 'alert', 'Generación fallida'] };
  return panel('Te necesita ahora', `<ul class="queue">${items.map((i) => `
    <li>
      <span class="thumb sq">${photo(i.p.img, '')}</span>
      <div class="q-main"><b>${i.p.t}</b><small>${who(i.p)} · ${i.p.f} · ${i.det}</small></div>
      <span class="chip ${lab[i.why][0]} q-chip">${ic(lab[i.why][1])}${lab[i.why][2]}</span>
      ${btn(i.act[0], i.act[1] + ' sm', i.act[2])}
    </li>`).join('')}</ul>`,
  { head: `<span class="chip sev-block">6 pendientes</span>`, cls: 'now' });
}

export function funnel() {
  const max = Math.max(...FUNNEL.map((f) => f.h));
  const cells = FUNNEL.map((f, i) => {
    const bar = f.h ? Math.max(6, Math.round((f.h / max) * 100)) : 0;
    return `<li class="fn s-${f.k}${f.slow ? ' slow' : ''}">
      <span class="fn-n">${f.n}</span><span class="fn-l">${PASOS[i][1]}</span>
      <span class="fn-bar"><i style="width:${bar}%"></i></span>
      <span class="fn-t">${f.k === 'pub' ? 'esta semana' : 'promedio ' + f.t}</span>
      ${f.slow ? `<span class="fn-flag">${ic('alert')}Cuello de botella</span>` : ''}
    </li>`;
  }).join('');
  return panel('Embudo de Pasos', `<ol class="funnel">${cells}</ol><p class="note">Revisión retiene 11 Posts y tarda 4 veces más que el promedio de los demás Pasos. Dos Posts esperan más de 24 h.</p>`,
    { head: `<span class="muted-s">Últimos 7 días</span>${btn('Ver en Contenido', 'ghost sm', 'arrow')}`, cls: 'funnel-panel' });
}

function today() {
  const rows = [['09:30', 9, 'Publicado', 'ok'], ['12:00', 5, 'Publicado', 'ok'], ['18:30', 3, 'Programado', 'wait'], ['21:00', 8, 'Detenido por Check', 'bad']];
  const ch = (id) => (post(id).p === 'ana' ? '@ana.robles' : post(id).p === 'val' ? '@valeria.cruz' : '@leo.marin');
  return panel('Programado para hoy', `<ol class="timeline">${rows.map(([h, id, st, k]) => `
    <li class="tl-${k}"><time>${h}</time><i class="tl-dot"></i><span class="thumb sq">${photo(post(id).img)}</span>
      <div class="q-main"><b>${post(id).t}</b><small>Instagram ${ch(id)} · ${post(id).f}</small></div>
      <span class="chip ${k === 'ok' ? 'sev-pass' : k === 'bad' ? 'sev-block' : 's-prog'}">${st}</span></li>`).join('')}</ol>
    <div class="panel-foot"><span>Sáb 7 nov · hora de Ciudad de México</span>${btn('Abrir calendario', 'ghost sm', 'calendar')}</div>`,
  { head: `<span class="chip s-prog">4 Posts</span>`, cls: 'today' });
}

function trends() {
  return panel('Tendencias para tus Personas', `<ul class="trends">${TRENDS.map((t) => `
    <li><div class="q-main"><b>${t.t}</b><small>${t.tag} · sugerida para ${t.who}</small></div>${spark(t.s, { cls: t.d.startsWith('-') ? 'neg' : '' })}<span class="delta ${t.d.startsWith('-') ? 'neg' : 'pos'}">${t.d}</span><button class="btn ghost sm icon" type="button" aria-label="Crear Idea" title="Crear Idea">${ic('plus')}</button></li>`).join('')}</ul>`,
  { head: `<span class="muted-s">Instagram · 7 días</span>`, cls: 'trends-p' });
}

function costs() {
  const total = COSTS.now.reduce((a, b) => a + b, 0);
  const don = donut({ items: [{ l: 'Flux 1.1 Pro', v: 21.6 }, { l: 'Veo 3', v: 19.8 }, { l: 'Ideogram 3', v: 4.1 }, { l: 'ElevenLabs', v: 4.9 }, { l: 'Claude', v: 3.7 }], size: 132, center: ['$54', 'semana'] });
  return panel('Costo de generación', `
    <div class="cost-top">
      <div class="kpi"><small>Esta semana</small><b>$${total.toFixed(2)}</b><em class="delta neg">+9% vs. anterior</em></div>
      <div class="kpi"><small>Costo por Post</small><b>$2.35</b><em class="delta pos">-4%</em></div>
      <div class="kpi"><small>Más caro</small><b>Reel</b><em>$3.10 en promedio</em></div>
    </div>
    <div class="cost-grid">
      <figure class="fig">${lineChart({ labels: COSTS.days, series: [{ name: 'Esta semana', data: COSTS.now }, { name: 'Semana anterior', data: COSTS.prev, dashed: true }], w: 420, h: 190, max: 12, ticks: 3 })}
        <figcaption><i class="sw a1"></i>Esta semana<i class="sw a2 dashed"></i>Semana anterior</figcaption></figure>
      ${don}
    </div>`, { head: `<span class="muted-s">Proveedor y modelo</span>`, cls: 'costs' });
}

export function personas() {
  return `<div class="persona-row">${Object.values(PERSONAS).map((p) => `
    <article class="pcard">
      <div class="pcard-ph">${photo(p.img, p.name).replace('<img', `<img style="object-position:${p.pos}"`)}<span class="pcard-n">${p.name}</span></div>
      <div class="pcard-b">
        <p class="pbio">${p.bio}</p>
        <ul class="canales">${p.canales.map((c) => `<li>${ic('link')}${c}</li>`).join('')}</ul>
        <div class="pstats"><div><small>Seguidores</small><b>${p.seg}</b><em class="delta ${p.delta.startsWith('-') ? 'neg' : 'pos'}">${p.delta}</em></div><div><small>Engagement</small><b>${p.eng}</b></div><div><small>Posts 7 d</small><b>${p.posts}</b></div></div>
        ${spark(p.spark, { w: 220, h: 34, cls: 'wide' })}
      </div>
    </article>`).join('')}</div>`;
}

export default function inicio() {
  return {
    title: 'Inicio',
    sub: 'Sábado 7 de noviembre · 3 Personas · 5 Canales',
    actions: btn('Nuevo Post', 'primary', 'plus'),
    body: `
<div class="stats">
  <div class="stat"><small>Posts publicados</small><b>23</b><em class="delta pos">+5 vs. semana anterior</em></div>
  <div class="stat"><small>Esperan Aprobación</small><b>3</b><em class="delta neg">1 pasa de 24 h</em></div>
  <div class="stat"><small>Checks bloqueantes</small><b>2</b><em>en 2 Posts</em></div>
  <div class="stat"><small>Generaciones fallidas</small><b>2</b><em>hoy</em></div>
</div>
<div class="g12">
  <div class="s7">${queue()}</div>
  <div class="s5">${today()}</div>
</div>
${funnel()}
<div class="g12">
  <div class="s5">${trends()}</div>
  <div class="s7">${costs()}</div>
</div>
<h2 class="sec">Personas</h2>
${personas()}`,
  };
}
