// Copia o que foi montado para a pasta pública do app web. Rodar depois de `pnpm --filter @mgb/escuta build`.
import { cpSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const de = join(import.meta.dirname, 'dist/navegador');
const para = join(import.meta.dirname, '../../apps/mobile/public/escuta');
if (!existsSync(de)) throw new Error('Rode antes: pnpm --filter @mgb/escuta build');
rmSync(para, { recursive: true, force: true });
cpSync(de, para, { recursive: true });
