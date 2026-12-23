import { expect, it } from 'vitest';
import { type DedosDaEscala, dedosDaEscala } from './dedos';

const MAIOR = [0, 2, 4, 5, 7, 9, 11, 12], MENOR = [0, 2, 3, 5, 7, 8, 10, 12];
const PRETAS = [1, 3, 6, 8, 10];
const todas = [false, true].flatMap((menor) => Array.from({ length: 12 }, (_, tonica) => ({
  nome: `${tonica}${menor ? ' menor' : ''}`, dedos: dedosDaEscala(tonica, menor), preta: (menor ? MENOR : MAIOR).map((i) => PRETAS.includes((tonica + i) % 12)),
})));
const cada = (ver: (dedos: DedosDaEscala, preta: boolean[]) => unknown[]) => todas.map((e) => [e.nome, ver(e.dedos, e.preta)]);
const nenhum = todas.map((e) => [e.nome, []]);

it('usa os dedos que todo método ensina', () => {
  expect(dedosDaEscala(0, false)).toEqual({ direita: [1, 2, 3, 1, 2, 3, 4, 5], esquerda: [5, 4, 3, 2, 1, 3, 2, 1] });
  expect(dedosDaEscala(5, false).direita).toEqual([1, 2, 3, 4, 1, 2, 3, 4]);
  expect(dedosDaEscala(10, false)).toEqual({ direita: [2, 1, 2, 3, 1, 2, 3, 4], esquerda: [3, 2, 1, 4, 3, 2, 1, 3] });
  expect(dedosDaEscala(11, false).esquerda).toEqual([4, 3, 2, 1, 4, 3, 2, 1]);
  expect(dedosDaEscala(6, true)).toEqual({ direita: [3, 4, 1, 2, 3, 1, 2, 3], esquerda: [4, 3, 2, 1, 3, 2, 1, 4] });
});

it('são oito notas, e o polegar nunca cai em tecla preta', () => {
  expect(cada((d, preta) => [d.direita, d.esquerda].flatMap((mao): unknown[] => (mao.length === 8 ? mao.filter((dedo, i) => dedo === 1 && preta[i]) : ['tamanho'])))).toEqual(nenhum);
});

it('subindo, a direita só volta para o polegar e a esquerda só passa por cima dele', () => {
  expect(cada((d) => d.direita.slice(1).filter((dedo, i) => dedo !== 1 && dedo !== d.direita[i]! + 1))).toEqual(nenhum);
  expect(cada((d) => d.esquerda.slice(1).filter((dedo, i) => d.esquerda[i] !== 1 && dedo !== d.esquerda[i]! - 1))).toEqual(nenhum);
});
