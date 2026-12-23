import { expect, it } from 'vitest';
import { dedosDaMao, fraseDoDedo } from './dedo-da-nota';

const nas = (...casas: number[]) => dedosDaMao(casas.map((casa) => ({ corda: 1, casa })));

it('no começo do braço, o dedo tem o número da casa', () => {
  expect(nas(0, 1, 3)).toEqual([null, 1, 3]);
  expect(nas(2, 3)).toEqual([2, 3]);
});

it('mais adiante, o indicador fica na casa mais baixa, como a aula da pentatônica ensina', () => {
  expect(nas(5, 8, 5, 7)).toEqual([1, 4, 1, 3]);
  // Escala de Dó maior no baixo.
  expect(nas(3, 5, 2, 3, 5, 2, 4, 5)).toEqual([2, 4, 1, 2, 4, 1, 3, 4]);
});

it('quando a mão precisa andar, ou tudo é corda solta, não indica nada', () => {
  expect(nas(0, 1, 3, 5)).toBeNull();
  expect(nas(0, 0)).toBeNull();
});

it('forma de acorde pede outro dedilhado: o mesmo dedo não pula de uma corda para a outra', () => {
  const em = (...notas: [corda: number, casa: number][]) => dedosDaMao(notas.map(([corda, casa]) => ({ corda, casa })));
  // Fundamental, quinta e oitava no baixo: a quinta e a oitava ficam na mesma casa.
  expect(em([3, 3], [2, 5], [1, 5])).toBeNull();
  // Ré maior, nota por nota.
  expect(em([3, 2], [2, 3], [1, 2])).toBeNull();
  // Na escala, o dedo volta na corda ao lado depois de outra nota: isso é normal.
  expect(em([6, 5], [6, 8], [5, 5], [5, 7])).toEqual([1, 4, 1, 3]);
});

it('diz o dedo por extenso', () => {
  expect(fraseDoDedo(1)).toBe('dedo 1, indicador');
  expect(fraseDoDedo(4)).toBe('dedo 4, mindinho');
  expect(fraseDoDedo(null)).toBe('corda solta');
});
