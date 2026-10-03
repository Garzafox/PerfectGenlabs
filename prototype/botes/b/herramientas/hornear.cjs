// Bake the still images from b.html's own 3D scene (?bake mode): transparent PNG -> WebP.
//   fotos/<id>-<vista>.webp (1000 × 1100, hero fallback for no WebGL)  ·  fotos/<id>-tarjeta.webp (520 × 572, C's cards / line-up fallback)
//   NODE_PATH=<node_modules with playwright-core> node hornear.cjs http://127.0.0.1:PORT
const { chromium } = require('playwright-core');
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path');
const BASE = process.argv[2], OUT = path.join(__dirname, '..', 'fotos'); fs.mkdirSync(OUT, { recursive: true });
const IDS = ['creatina', 'electrolitos', 'colageno', 'colageno-berry'], VISTAS = ['frente', 'tabla', 'instr'];
(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
  for (const id of IDS) for (const v of VISTAS) {
    const p = await b.newPage({ viewport: { width: 1000, height: 1100 }, deviceScaleFactor: 1 });
    await p.goto(`${BASE}/botes/b.html?bake&id=${id}&vista=${v}&fondo=transparente&margen=1.1`);
    await p.waitForFunction(() => window.__ready === true, null, { timeout: 90000 }); await p.waitForTimeout(400);
    const png = path.join(OUT, `${id}-${v}.png`); await p.screenshot({ path: png, omitBackground: true }); await p.close();
    execFileSync('cwebp', ['-quiet', '-q', '84', '-alpha_q', '90', '-m', '6', png, '-o', png.replace('.png', '.webp')]);
    if (v === 'frente') execFileSync('cwebp', ['-quiet', '-q', '86', '-alpha_q', '90', '-m', '6', '-resize', '520', '572', png, '-o', path.join(OUT, `${id}-tarjeta.webp`)]);
    fs.unlinkSync(png); console.log(id, v);
  }
  await b.close();
})();
