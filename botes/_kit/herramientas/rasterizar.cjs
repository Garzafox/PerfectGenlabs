// Rasterise the label SVGs with headless Chrome (the SVG carries its own font, so this proves the lettering renders anywhere).
//   NODE_PATH=<dir with node_modules/playwright-core> node rasterizar.cjs [ids...]
// -> ../etiquetas/<id>.png (4096 x 1144) and ../etiquetas/<id>-rim.png ; then `python reducir.py` writes the 2048/1024 versions.
const path = require('path');
const { chromium } = require('playwright-core');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const HERE = __dirname, OUT = path.join(HERE, '..', 'etiquetas');
const ids = process.argv.slice(2).length ? process.argv.slice(2) : ['creatina', 'electrolitos', 'colageno', 'colageno-berry'];
(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const page = await browser.newPage({ viewport: { width: 4096, height: 1144 }, deviceScaleFactor: 1 });
  for (const id of ids) {
    for (const [src, dst] of [[path.join(OUT, id + '.svg'), path.join(OUT, id + '.png')],
                              [path.join(HERE, 'tmp', id + '-rim.svg'), path.join(OUT, id + '-rim.png')]]) {
      await page.goto('file://' + src);
      await page.evaluate(() => document.fonts ? document.fonts.ready : null);
      await page.waitForTimeout(150);
      await page.screenshot({ path: dst, clip: { x: 0, y: 0, width: 4096, height: 1144 }, omitBackground: false });
      console.log(dst);
    }
  }
  await browser.close();
})();
