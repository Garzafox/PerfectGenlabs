// Headless-Chrome screenshot of a WebGL page, with the flags that make WebGL actually render (README.md).
//   NODE_PATH=<dir with node_modules/playwright-core> node captura.cjs <url> <out.png> [width] [height] [--chromium]
// Waits for window.__ready (r3f-boot sets it after 3 rendered frames), prints the GL renderer string and any
// console errors. Exit code 1 if WebGL is unavailable or the page never got ready.
const { chromium } = require('playwright-core');
const fs = require('fs'), path = require('path'), os = require('os');
const [url, out, w = '900', hgt = '1100'] = process.argv.slice(2).filter(a => !a.startsWith('--'));
const useChromium = process.argv.includes('--chromium');
function playwrightChromium() {
  const base = path.join(os.homedir(), 'Library/Caches/ms-playwright');
  const d = fs.readdirSync(base).filter(n => n.startsWith('chromium-')).sort().pop();
  return path.join(base, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing');
}
const EXE = useChromium ? playwrightChromium() : '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
// Chrome >= 137 no longer falls back to SwiftShader silently: without --enable-unsafe-swiftshader a headless
// run on a box without a usable GPU gets no WebGL context. ANGLE+SwiftShader is deterministic and works everywhere.
const ARGS = (process.env.GL_ARGS || '--use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist --enable-webgl').split(' ');
(async () => {
  const browser = await chromium.launch({ executablePath: EXE, headless: true, args: ARGS });
  const page = await browser.newPage({ viewport: { width: +w, height: +hgt }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  const gl = await page.evaluate(() => {
    const c = document.createElement('canvas'); const g = c.getContext('webgl2') || c.getContext('webgl');
    if (!g) return null; const e = g.getExtension('WEBGL_debug_renderer_info');
    return { version: g.getParameter(g.VERSION), renderer: e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER),
             maxAniso: (g.getExtension('EXT_texture_filter_anisotropic') ? g.getParameter(0x84FF) : 0) };
  });
  console.log('exe:', EXE); console.log('args:', ARGS.join(' ')); console.log('webgl:', JSON.stringify(gl));
  await page.goto(url, { waitUntil: 'load' });
  let ok = true;
  try { await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 }); } catch (e) { ok = false; }
  await page.waitForTimeout(300);
  await page.screenshot({ path: out });
  const three = await page.evaluate(() => window.__THREE__ || null);
  console.log('ready:', ok, '| three revision:', three, '| msg:', await page.evaluate(() => (document.getElementById('msg') || {}).textContent || ''));
  if (errors.length) console.log('console:\n  ' + errors.join('\n  ')); else console.log('console: clean');
  await browser.close();
  process.exit(gl && ok ? 0 : 1);
})();
