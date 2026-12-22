import { copyFileSync, cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { montar } from './html.js';
import { PAGINAS } from './paginas.js';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const saida = join(raiz, 'dist');
const { resolve } = createRequire(import.meta.url);

rmSync(saida, { recursive: true, force: true });
cpSync(join(raiz, 'public'), saida, { recursive: true });
copyFileSync(join(raiz, 'src/site.css'), join(saida, 'site.css'));
for (const fonte of ['fredoka', 'nunito']) {
  copyFileSync(resolve(`@fontsource-variable/${fonte}/files/${fonte}-latin-wght-normal.woff2`), join(saida, `${fonte}.woff2`));
}
for (const p of PAGINAS) {
  // A 404 é um arquivo solto: a API a devolve em qualquer endereço do site que não exista.
  const arquivo = p.caminho === '404' ? '404.html' : join(p.caminho, 'index.html');
  mkdirSync(dirname(join(saida, arquivo)), { recursive: true });
  writeFileSync(join(saida, arquivo), montar(p));
}
console.log(`Site: ${PAGINAS.length} páginas em ${saida}`);
