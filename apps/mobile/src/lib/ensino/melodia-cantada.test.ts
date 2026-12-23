import { expect, it } from 'vitest';
import { paraTocar } from './aula-no-instrumento';
import { notaDaCorda } from './avaliacao';
import type { Ponto } from './linha-da-voz';
import { anotar, CABEM, comORitmo, MELODIA_VAZIA, PAUSA_MAXIMA, quadroDaMelodia, tirarUltima } from './melodia-cantada';

/** Uma leitura a cada 50 ms, como o microfone manda: a linha até ali, a cada passo. */
function cantar(...trechos: [midi: number | null, leituras: number][]) {
  let pontos: Ponto[] = [];
  let m = MELODIA_VAZIA;
  for (const [midi, leituras] of trechos) for (let i = 0; i < leituras; i++) { pontos = [...pontos, { t: pontos.length * 50, midi }]; m = anotar(m, pontos); }
  return m;
}

it('anota cada nota em que a voz parou, uma vez só', () => {
  expect(cantar([60, 20], [62, 20], [64, 20]).notas).toEqual([60, 62, 64]);
});

it('a mesma nota de novo só conta depois de um silêncio', () => {
  expect(cantar([60, 10], [null, 6], [60, 10]).notas).toEqual([60, 60]);
  expect(cantar([60, 10], [null, 1], [60, 10]).notas).toEqual([60]);
});

it('quem escorrega de uma nota para outra não anota as do caminho', () => {
  expect(cantar([60, 10], [61, 1], [62, 1], [63, 1], [64, 10]).notas).toEqual([60, 64]);
});

it('para de anotar quando enche', () => {
  expect(cantar(...Array.from({ length: CABEM + 4 }, (_, i): [number, number] => [60 + (i % 2), 10])).notas).toHaveLength(CABEM);
});

it('tirar a última deixa cantar a mesma nota de novo', () => {
  expect(tirarUltima({ notas: [60, 62], ritmo: [{ em: 0, ate: 400 }, { em: 500, ate: 900 }], solta: false })).toEqual({ notas: [60], ritmo: [{ em: 0, ate: 400 }], solta: true });
});

it('a melodia tem lugar no instrumento, mesmo quando a mão precisa andar', () => {
  const longa = [48, 60, 67, 71];
  expect(quadroDaMelodia(longa, 'teclado')!.sons.map((s) => 'nota' in s && s.nota)).toEqual(longa);
  const intervalos = (notas: number[], onde: 'violao' | 'baixo', afinacao: number[]) => { const a = quadroDaMelodia(notas, onde)!.onde!.map((l) => notaDaCorda(afinacao, l.corda, l.casa)); return a.map((n) => n - a[0]!); };
  expect(intervalos(longa, 'violao', [40, 45, 50, 55, 59, 64])).toEqual([0, 12, 19, 23]);
  expect(intervalos([48, 60, 67], 'baixo', [28, 33, 38, 43])).toEqual([0, 12, 19]);
});

it('no contrabaixo, o que passa das casas mostradas em qualquer oitava não vira desenho errado', () => {
  expect(quadroDaMelodia([48, 60, 67, 71], 'baixo')).toBeNull();
});

it('anota quando cada nota começou e até quando durou', () => {
  const { notas, ritmo } = cantar([60, 20], [null, 10], [62, 10], [64, 40]);
  expect(notas).toEqual([60, 62, 64]);
  // A leitura só confirma a nota depois de um instante: o começo não pode atrasar junto.
  const certo = [[0, 950], [1500, 1950], [2000, 3950]];
  ritmo.forEach(({ em, ate }, i) => { expect(Math.abs(em - certo[i]![0]!)).toBeLessThanOrEqual(50); expect(Math.abs(ate - certo[i]![1]!)).toBeLessThanOrEqual(50); });
});

it('toca no ritmo em que se cantou, sem esperar a pausa de quem parou para lembrar', () => {
  const quadro = quadroDaMelodia([60, 62, 64], 'teclado')!;
  const { sons } = comORitmo(quadro, [{ em: 5000, ate: 5400 }, { em: 5500, ate: 6900 }, { em: 20000, ate: 20800 }]);
  expect(sons.map((s) => 'nota' in s && s.nota)).toEqual([60, 62, 64]);
  expect(sons[0]!.em).toBe(0);
  expect(sons[1]!.em).toBeCloseTo(0.5);
  expect(sons[2]!.em).toBeCloseTo(0.5 + PAUSA_MAXIMA / 1000);
  expect(sons.map((s) => 'dura' in s && Math.round(s.dura * 10) / 10)).toEqual([0.4, 1.4, 0.8]);
});

it('repetindo, a volta espera a última nota acabar', () => {
  const quadro = comORitmo(quadroDaMelodia([60, 62], 'teclado')!, [{ em: 0, ate: 400 }, { em: 500, ate: 2500 }]);
  const { sons } = paraTocar(quadro, false, 2);
  expect(sons[2]!.em).toBeGreaterThanOrEqual(2.5);
});
