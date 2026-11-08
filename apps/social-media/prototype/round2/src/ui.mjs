// Small helpers shared by all pages: icons, chips, avatars, charts.

const ICONS = {
  home: 'M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  brush: 'M9 11.9l8.1-8.1a2.85 2.85 0 1 1 4 4L13 15.9M7 14.9c-1.7 0-3 1.4-3 3 0 1.3-2.5 1.5-2 2 1.1 1.1 2.5 2 4 2 2.2 0 4-1.8 4-4a3 3 0 0 0-3-3z',
  review: 'M22 11.1V12a10 10 0 1 1-5.9-9.1M22 4L12 14l-3-3',
  calendar: 'M3 5h18v16H3zM16 3v4M8 3v4M3 10h18',
  trend: 'M3 17l6-6 4 4 8-8M15 7h6v6',
  users: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  tag: 'M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8zM7 7h.01',
  chart: 'M18 20V10M12 20V4M6 20v-6',
  cube: 'M21 16V8l-9-5-9 5v8l9 5zM3.3 7L12 12l8.7-5M12 22V12',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
  alert: 'M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01',
  x: 'M18 6L6 18M6 6l12 12',
  plus: 'M12 5v14M5 12h14',
  play: 'M6 3l14 9-14 9z',
  refresh: 'M23 4v6h-6M1 20v-6h6M3.5 9a9 9 0 0 1 14.9-3.4L23 10M1 14l4.6 4.4A9 9 0 0 0 20.5 15',
  check: 'M20 6L9 17l-5-5',
  arrow: 'M5 12h14M12 5l7 7-7 7',
  down: 'M6 9l6 6 6-6',
  left: 'M15 18l-6-6 6-6',
  right: 'M9 18l6-6-6-6',
  cursor: 'M3 3l7 18 2.5-7.5L20 11z',
  crop: 'M6 2v14a2 2 0 0 0 2 2h14M2 6h14a2 2 0 0 1 2 2v14',
  mask: 'M12 19l7-7 3 3-7 7zM18 13l-1.5-7.5L2 2l3.5 14.5L13 18zM2 2l7.6 7.6',
  upscale: 'M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7',
  compare: 'M12 3v18M3 5h6v14H3zM15 5h6v14h-6z',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2',
  dollar: 'M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6',
  image: 'M3 3h18v18H3zM8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM21 15l-5-5L5 21',
  film: 'M2 2h20v20H2zM7 2v20M17 2v20M2 12h20M2 7h5M2 17h5M17 17h5M17 7h5',
  dice: 'M3 3h18v18H3zM8 8h.01M16 8h.01M8 16h.01M16 16h.01M12 12h.01',
  spark: 'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 16l.9 2.1L22 19l-2.1.9L19 22l-.9-2.1L16 19l2.1-.9z',
  lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4',
  info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 16v-4M12 8h.01',
  eye: 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0',
  trash: 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6',
  filter: 'M22 3H2l8 9.5V19l4 2v-8.5z',
  sort: 'M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4',
  mic: 'M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3zM19 10v2a7 7 0 0 1-14 0v-2M12 19v3',
  link: 'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7',
  grip: 'M9 5h.01M9 12h.01M9 19h.01M15 5h.01M15 12h.01M15 19h.01',
};

export function sprite() {
  const s = Object.entries(ICONS).map(([k, d]) => `<symbol id="i-${k}" viewBox="0 0 24 24"><path d="${d}"/></symbol>`).join('');
  return `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${s}</defs></svg>`;
}
export const ic = (n, cls = '') => `<svg class="ic ${cls}" aria-hidden="true"><use href="#i-${n}"/></svg>`;

export const PASOS = [
  ['idea', 'Idea'], ['gen', 'Generación'], ['edi', 'Edición'], ['rev', 'Revisión'], ['prog', 'Programado'], ['pub', 'Publicado'],
];
export const pasoName = (k) => PASOS.find((p) => p[0] === k)[1];
export const photo = (n, alt = '', cls = '') => `<img class="ph ${cls}" src="assets/photos/${n}.jpg" alt="${alt}" width="800" height="1200" decoding="async">`;
export const pasoChip = (k) => `<span class="chip s-${k}"><i class="dot"></i>${pasoName(k)}</span>`;
export const chip = (txt, cls = '') => `<span class="chip ${cls}">${txt}</span>`;
export const sev = (k) => ({
  block: `<span class="chip sev-block">${ic('lock')}Bloqueante</span>`,
  warn: `<span class="chip sev-warn">${ic('alert')}Advertencia</span>`,
  pass: `<span class="chip sev-pass">${ic('check')}Pasó</span>`,
}[k]);
export const avatar = (img, size = '') => `<span class="avatar ${size}">${photo(img)}</span>`;
export const btn = (label, cls = 'secondary', icon = '', extra = '') =>
  `<button class="btn ${cls}" type="button" ${extra}>${icon ? ic(icon) : ''}${label}</button>`;

// ---------- charts (inline SVG, restyled by CSS variables) ----------
let uid = 0;
const f = (n) => Math.round(n * 10) / 10;

export function lineChart({ labels, series, w = 440, h = 210, max, unit = '$', ticks = 4 }) {
  const id = `lc${++uid}`;
  const pad = { l: 40, r: 12, t: 14, b: 26 };
  const iw = w - pad.l - pad.r, ih = h - pad.t - pad.b;
  const top = max || Math.ceil(Math.max(...series.flatMap((s) => s.data)) / 2) * 2;
  const x = (i) => pad.l + (iw * i) / (labels.length - 1);
  const y = (v) => pad.t + ih - (ih * v) / top;
  let g = '';
  for (let i = 0; i <= ticks; i++) {
    const v = (top * i) / ticks;
    g += `<line class="grid" x1="${pad.l}" x2="${w - pad.r}" y1="${f(y(v))}" y2="${f(y(v))}"/><text class="ylab" x="${pad.l - 8}" y="${f(y(v) + 3.5)}" text-anchor="end">${unit}${v % 1 ? v.toFixed(1) : v}</text>`;
  }
  const xl = labels.map((l, i) => `<text class="xlab" x="${f(x(i))}" y="${h - 8}" text-anchor="middle">${l}</text>`).join('');
  const lines = series.map((s, k) => {
    const pts = s.data.map((v, i) => `${f(x(i))},${f(y(v))}`);
    const path = 'M' + pts.join('L');
    const area = k === 0 ? `<path d="${path}L${f(x(labels.length - 1))},${pad.t + ih}L${pad.l},${pad.t + ih}Z" fill="url(#${id})"/>` : '';
    const dots = k === 0 ? s.data.map((v, i) => `<circle class="dot s${k + 1}" cx="${f(x(i))}" cy="${f(y(v))}" r="3.2"><title>${labels[i]}: ${unit}${v}</title></circle>`).join('') : '';
    return `${area}<path class="ln s${k + 1}${s.dashed ? ' dashed' : ''}" d="${path}"/>${dots}`;
  }).join('');
  return `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Gráfica de líneas: ${series.map((s) => s.name).join(', ')}"><defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" class="stop1"/><stop offset="1" class="stop2"/></linearGradient></defs>${g}${xl}${lines}</svg>`;
}

export function barChart({ items, w = 440, h = 210, unit = '$', max, ticks = 4 }) {
  const pad = { l: 40, r: 10, t: 14, b: 38 };
  const iw = w - pad.l - pad.r, ih = h - pad.t - pad.b;
  const top = max || Math.ceil(Math.max(...items.map((i) => i.v)) / 5) * 5;
  const y = (v) => pad.t + ih - (ih * v) / top;
  const bw = Math.min(46, (iw / items.length) * 0.58);
  let g = '';
  for (let i = 0; i <= ticks; i++) {
    const v = (top * i) / ticks;
    g += `<line class="grid" x1="${pad.l}" x2="${w - pad.r}" y1="${f(y(v))}" y2="${f(y(v))}"/><text class="ylab" x="${pad.l - 8}" y="${f(y(v) + 3.5)}" text-anchor="end">${unit}${v}</text>`;
  }
  const bars = items.map((it, i) => {
    const cx = pad.l + (iw / items.length) * (i + 0.5);
    return `<rect class="bx b${(i % 5) + 1}" x="${f(cx - bw / 2)}" y="${f(y(it.v))}" width="${f(bw)}" height="${f(pad.t + ih - y(it.v))}" rx="2"><title>${it.l}: ${unit}${it.v}</title></rect><text class="val" x="${f(cx)}" y="${f(y(it.v) - 5)}" text-anchor="middle">${unit}${it.v}</text><text class="xlab" x="${f(cx)}" y="${h - 20}" text-anchor="middle">${it.l}</text><text class="xlab sub" x="${f(cx)}" y="${h - 8}" text-anchor="middle">${it.s || ''}</text>`;
  }).join('');
  return `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Gráfica de barras">${g}${bars}</svg>`;
}

export function donut({ items, size = 168, center = ['', ''] }) {
  const total = items.reduce((a, b) => a + b.v, 0);
  const r = 62, c = 2 * Math.PI * r;
  let off = 0;
  const arcs = items.map((it, i) => {
    const len = (it.v / total) * c;
    const s = `<circle class="arc a${i + 1}" cx="80" cy="80" r="${r}" fill="none" stroke-width="20" stroke-dasharray="${f(len - 2)} ${f(c - len + 2)}" stroke-dashoffset="${f(-off)}" transform="rotate(-90 80 80)"><title>${it.l}: ${Math.round((it.v / total) * 100)}%</title></circle>`;
    off += len;
    return s;
  }).join('');
  const legend = items.map((it, i) => `<li><i class="sw a${i + 1}"></i><span>${it.l}</span><b>${Math.round((it.v / total) * 100)}%</b></li>`).join('');
  return `<div class="donut"><svg class="chart" width="${size}" height="${size}" viewBox="0 0 160 160" role="img" aria-label="Gráfica de dona">${arcs}<text class="big" x="80" y="78" text-anchor="middle">${center[0]}</text><text class="xlab" x="80" y="96" text-anchor="middle">${center[1]}</text></svg><ul class="legend">${legend}</ul></div>`;
}

export function spark(data, { w = 96, h = 28, cls = '' } = {}) {
  const mn = Math.min(...data), mx = Math.max(...data);
  const pts = data.map((v, i) => `${f((w * i) / (data.length - 1))},${f(h - 3 - ((h - 6) * (v - mn)) / (mx - mn || 1))}`);
  const last = pts[pts.length - 1].split(',');
  return `<svg class="spark ${cls}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><path class="ln s1" d="M${pts.join('L')}"/><circle class="dot s1" cx="${last[0]}" cy="${last[1]}" r="2.6"/></svg>`;
}
