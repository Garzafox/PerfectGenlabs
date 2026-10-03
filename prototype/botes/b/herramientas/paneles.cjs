// Rasterise the back panels of each label straight from the kit SVG (vector, PGL Tina embedded) at 3x the 4096 label,
// i.e. 435 px/cm. These are the "zoom textures": b.html lays them on a cylinder patch exactly over the 4096 label
// when the reader zooms in. Panel boxes = _kit/herramientas/diseno.py PANELS (4096-px label coordinates).
//   NODE_PATH=<node_modules with playwright-core> node paneles.cjs http://127.0.0.1:PORT
const { chromium } = require('playwright-core');
const fs = require('fs'), path = require('path');
const BASE = process.argv[2]; const S = +(process.argv[3] || 3), M = 14;
const PANELS = {
  creatina:        { tabla: [305, 108, 1247, 1088], instr: [3186, 105, 4005, 1102] },
  colageno:        { tabla: [330, 60, 1225, 1092],  instr: [3135, 65, 4055, 1072] },
  'colageno-berry':{ tabla: [300, 79, 1260, 1104],  instr: [3130, 103, 4060, 1095] },
  electrolitos:    { tabla: [290, 106, 1282, 1091], instr: [3190, 111, 4060, 1083] },
};
const OUT = path.join(__dirname, '..', 'zoom');
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
  const meta = {};
  for (const [id, ps] of Object.entries(PANELS)) {
    meta[id] = {};
    for (const [k, r] of Object.entries(ps)) {
      const x0 = Math.max(0, r[0] - M), y0 = Math.max(0, r[1] - M), x1 = Math.min(4096, r[2] + M), y1 = Math.min(1144, r[3] + M);
      const w = Math.round((x1 - x0) * S), hh = Math.round((y1 - y0) * S);
      const p = await b.newPage({ viewport: { width: w, height: hh }, deviceScaleFactor: 1 });
      await p.goto(`${BASE}/botes/b/herramientas/vacio.html`);
      await p.evaluate(([src, x0, y0, S]) => new Promise(res => {
        const im = new Image(); im.onload = () => res(); im.src = src;
        im.style.cssText = `position:absolute;left:${-x0 * S}px;top:${-y0 * S}px;width:${4096 * S}px;height:${1144 * S}px`;
        document.body.appendChild(im);
      }), [`${BASE}/botes/_kit/etiquetas/${id}.svg`, x0, y0, S]);
      await p.waitForTimeout(400);
      const png = path.join(OUT, `${id}-${k}.png`);
      await p.screenshot({ path: png });
      await p.close();
      meta[id][k] = { box: [x0, y0, x1, y1], px: [w, hh] };
      console.log(id, k, w, hh);
    }
  }
  fs.writeFileSync(path.join(OUT, 'paneles.json'), JSON.stringify({ escala: S, etiqueta: [4096, 1144], paneles: meta }, null, 1));
  await b.close();
})();
