import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as ort from 'onnxruntime-web';
import { expect, it } from 'vitest';
import { INSTRUMENTOS } from '../src/index.js';
import { separar } from '../src/separar.js';
import { banda, HZ } from './ajuda.js';

/**
 * O modelo que separa tem 13 MB e não fica no repositório. `.github/workflows/escuta.yml` baixa, com a mesma conferência
 * do Dockerfile, e aponta ESCUTA_SEPARADOR para a pasta que tem scnet/scnet.int8.onnx.
 */
const pasta = process.env.ESCUTA_SEPARADOR;

/** Quanto duas faixas andam juntas, de -1 a 1. */
function juntas(a: Float32Array, b: Float32Array): number {
  let ab = 0; let aa = 1e-12; let bb = 1e-12;
  for (let i = 0; i < Math.min(a.length, b.length); i += 1) { ab += a[i]! * b[i]!; aa += a[i]! ** 2; bb += b[i]! ** 2; }
  return ab / Math.sqrt(aa * bb);
}
const dobrar = (som: Float32Array) => Float32Array.from({ length: som.length * 2 }, (_, i) => (i % 2 ? (som[(i - 1) / 2]! + (som[(i + 1) / 2] ?? 0)) / 2 : som[i / 2]!));

it('o Dockerfile baixa exatamente o arquivo que o separador espera', () => {
  const docker = readFileSync(new URL('../../../services/api/Dockerfile', import.meta.url), 'utf8');
  const pacote = readFileSync(fileURLToPath(import.meta.resolve('@audio/neural-separate')), 'utf8');
  const [, soma] = /--checksum=sha256:(\w{64})/.exec(docker)!;
  const [, revisao] = /audiojs\/scnet\/resolve\/(\w{40})\/scnet\.int8\.onnx/.exec(docker)!;
  expect(pacote).toContain(soma);
  expect(pacote).toContain(revisao);
  const daFumaca = readFileSync(new URL('../../../.github/workflows/escuta.yml', import.meta.url), 'utf8');
  expect(daFumaca).toContain(soma);
  expect(daFumaca).toContain(revisao);
});

it.skipIf(!pasta)('separa de verdade: baixo e bateria saem cada um na sua faixa', async () => {
  const arquivo = join(pasta!, 'scnet/scnet.int8.onnx');
  expect(existsSync(arquivo)).toBe(true);
  console.log('modelo', createHash('sha256').update(readFileSync(arquivo)).digest('hex'));
  const { som, separados } = banda(100, 0.3, [{ acordes: ['G', 'D', 'Em', 'C'], bate: true }]);
  const inteiro = dobrar(som);
  const s = await ort.InferenceSession.create(new Uint8Array(readFileSync(arquivo)), { executionProviders: ['wasm'], enableCpuMemArena: false, enableMemPattern: false });
  const feitos: number[] = [];
  const faixas = await separar([inteiro, inteiro.slice()], {
    weights: pasta!,
    progress: ({ chunk, totalChunks }) => feitos.push(chunk / totalChunks),
    // O mesmo motor do navegador: no Node o pacote usaria outro.
    session: async () => ({
      inputs: s.inputNames.map((name) => ({ name })), outputs: s.outputNames.map((name) => ({ name })),
      run: async (entradas: Record<string, { data: Float32Array; dims: number[] }>) => {
        const r = await s.run(Object.fromEntries(Object.entries(entradas).map(([k, t]) => [k, new ort.Tensor('float32', t.data, t.dims)])));
        return Object.fromEntries(Object.entries(r).map(([k, t]) => [k, { data: t.data, dims: [...t.dims], type: t.type }]));
      },
    }) as never,
  });
  expect(feitos.at(-1)).toBe(1);
  for (const k of INSTRUMENTOS) expect(faixas[k].length).toBe(inteiro.length);
  const tabela = Object.fromEntries(INSTRUMENTOS.map((k) => [k, Object.fromEntries((['bateria', 'baixo', 'outros'] as const).map((c) => [c, Math.round(juntas(faixas[k], dobrar(separados[c])) * 100) / 100]))]));
  console.log(`${(inteiro.length / HZ / 2).toFixed(0)} s de música`, JSON.stringify(tabela));
  expect(tabela.bateria!.bateria).toBeGreaterThan(0.6);
  expect(tabela.baixo!.baixo).toBeGreaterThan(0.6);
  expect(tabela.bateria!.baixo).toBeLessThan(0.3);
  expect(tabela.baixo!.bateria).toBeLessThan(0.3);
}, 600_000);
