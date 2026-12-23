// Monta o trabalhador do navegador em dist/navegador: o código, o motor (WebAssembly) e os modelos.
import { copyFileSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const aqui = import.meta.dirname;
const saida = join(aqui, 'dist/navegador');
const motor = dirname(fileURLToPath(import.meta.resolve('onnxruntime-web/wasm')));
// O motor sem o código embutido: ele abre os próprios ajudantes a partir do endereço dele.
const semEmbutir = join(motor, 'ort.wasm.min.mjs');

rmSync(saida, { recursive: true, force: true });
mkdirSync(saida, { recursive: true });
await build({
  entryPoints: [join(aqui, 'src/navegador/trabalhador.ts')], outfile: join(saida, 'trabalhador.js'),
  bundle: true, minify: true, format: 'esm', platform: 'browser', target: 'es2022', legalComments: 'none',
  // Só o caminho do Node usa.
  external: ['node:*'],
  // Um motor só: SCNet não ganha com a placa de vídeo, e os outros dois pesam 28 MB cada.
  alias: { 'onnxruntime-web/wasm': semEmbutir, 'onnxruntime-web/webgpu': semEmbutir, 'onnxruntime-web/webgl': semEmbutir },
});
for (const f of ['ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm']) copyFileSync(join(motor, f), join(saida, f));
for (const f of ['acordes.onnx', 'notas.onnx', 'piano.onnx', 'piano-notas.onnx']) copyFileSync(join(aqui, 'modelos', f), join(saida, f));
copyFileSync(join(aqui, 'LICENCAS.md'), join(saida, 'LICENCAS.md'));
