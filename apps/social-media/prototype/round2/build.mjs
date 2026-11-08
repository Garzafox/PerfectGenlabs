// Make the 15 pages (5 screens x 3 styles) from the page modules in src/. Run: ./build.sh
import { writeFileSync } from 'node:fs';
import { shell } from './src/shell.mjs';
import inicio from './src/p-inicio.mjs';
import contenido from './src/p-contenido.mjs';
import estudio from './src/p-estudio.mjs';
import revision from './src/p-revision.mjs';
import componentes from './src/p-componentes.mjs';
import carga from './src/p-carga.mjs';

const pages = { inicio, contenido, estudio, revision, componentes };
let n = 0;
for (const [page, make] of Object.entries(pages)) {
  for (const v of ['a', 'b', 'c']) {
    writeFileSync(new URL(`./${page}-${v}.html`, import.meta.url), shell({ v, page, ...make() }));
    n++;
  }
}
// Issue #61: the skeleton prototype exists in style A only.
writeFileSync(new URL('./carga-a.html', import.meta.url), shell({ v: 'a', page: 'carga', ...carga() }));
n++;
console.log(`Made ${n} pages`);
