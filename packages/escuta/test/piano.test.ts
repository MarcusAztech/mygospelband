import { expect, it } from 'vitest';
import { melhorCaminho } from '../src/piano.js';
import { transcrever } from '../src/transcrever.js';
import { modeloDePiano, tocar } from './ajuda.js';

it('escolhe as notas que juntas valem mais', () => {
  const n = 6;
  const pares = new Float32Array(n * n).fill(-1);
  const nota = (de: number, ate: number, vale: number) => { pares[ate * n + de] = vale; };
  nota(0, 2, 1); nota(2, 5, 1); nota(1, 4, 1.2);
  // As duas seguidas somam 5; a do meio, sozinha, 3,6.
  expect(melhorCaminho(pares, new Float32Array(n).fill(-1), 0, 0, n)).toEqual([[0, 2], [2, 5]]);
});

it('ouve as notas do piano, inclusive na emenda dos pedaços', async () => {
  const som = new Float32Array(16 * 44_100);
  // O segundo pedaço começa em 8 segundos: o Fá começa antes e acaba depois. Notas mais agudas deste som de mentira o modelo não toma por piano.
  const tocadas: [number, number][] = [[60, 1], [64, 2], [67, 3], [65, 7.8], [48, 11]];
  for (const [n, em] of tocadas) tocar(som, n, em, 1.5, 0.2, 8, 44_100);
  const passos: number[] = [];
  const notas = await transcrever([som], 'piano', { notas: null, piano: await modeloDePiano() }, (f) => passos.push(f));
  for (const [n, em] of tocadas) expect(notas.filter((x) => x.nota === n && Math.abs(x.em - em) < 0.05), `nota ${n}`).toHaveLength(1);
  expect(passos.at(-1)).toBe(1);
}, 180_000);
