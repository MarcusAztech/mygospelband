import { expect, it } from 'vitest';
import { CABEM } from './melodia-cantada';
import { escreverMelodias, guardarMelodia, lerMelodias, MAXIMO_DE_MELODIAS } from './melodias-guardadas';

const noTempo = (notas: number[]) => notas.map((_, i) => ({ em: i * 500, ate: i * 500 + 400 }));
const m = (nome: string, notas = [60, 62, 64]) => ({ nome, notas, ritmo: noTempo(notas) });

it('a mesma melodia guardada de novo fica no lugar da antiga', () => {
  expect(guardarMelodia([m('Entrada'), m('Final')], m(' entrada ', [55, 57]))).toEqual([m('entrada', [55, 57]), m('Final')]);
});
it('sem nome não guarda, e com a lista cheia não apaga nenhuma sozinha', () => {
  expect(guardarMelodia([], m(' '))).toBeNull();
  const cheia = Array.from({ length: MAXIMO_DE_MELODIAS }, (_, i) => m(`Melodia ${i}`));
  expect(guardarMelodia(cheia, m('Mais uma'))).toBeNull();
  expect(guardarMelodia(cheia, m('Melodia 3', [48, 50]))).toHaveLength(MAXIMO_DE_MELODIAS);
});
it('vai e volta, pulando o que não é melodia', () => {
  const lista = [m('Entrada'), m('Final', [48, 60])];
  expect(lerMelodias(escreverMelodias(lista))).toEqual(lista);
  const ruins = [null, { nome: 'A' }, { nome: 'B', notas: [] }, { nome: 'C', notas: [60, 'x'] }, { nome: 'D', notas: [60, 1e9] }, { nome: 'E', notas: [60, 61.5] }, { nome: 'F', notas: Array(CABEM + 1).fill(60) }, { notas: [60, 62] }, { nome: 'G', notas: [60, 62], ritmo: noTempo([60]) }, { nome: 'H', notas: [60], ritmo: [{ em: 'x', ate: 1 }] }, { nome: 'I', notas: [60, 62], ritmo: [{ em: 500, ate: 900 }, { em: 0, ate: 400 }] }];
  expect(lerMelodias(JSON.stringify([...ruins, m('Boa')]))).toEqual([m('Boa')]);
  for (const t of [null, 'x', '{"a":1}']) expect(lerMelodias(t)).toEqual([]);
});
