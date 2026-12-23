import type { PecaBateria } from '@mgb/contratos';
import { expect, it } from 'vitest';
import { marcasDaLevada, maosDaLevada } from './maos-da-levada';

const golpes = (...partes: [PecaBateria, ...number[]][]) => partes.flatMap(([peca, ...tempos]) => tempos.map((tempo) => ({ peca, tempo })));
const maos = (...partes: Parameters<typeof golpes>) => maosDaLevada(golpes(...partes))?.map((m) => m ?? '-').join('') ?? null;

it('na levada comum, a direita fica no chimbal, a esquerda na caixa e o pé não leva letra', () => {
  expect(maos(['chimbal', 0, 0.5, 1, 1.5], ['caixa', 1], ['bumbo', 0])).toBe('DDDDE-');
  expect(maos(['bumbo', 0, 2], ['caixa', 1, 3])).toBe('--EE');
  expect(maos(['prato', 0], ['chimbal', 0.5, 1], ['caixa', 1])).toBe('DDDE');
});

it('na virada, as mãos se alternam e a direita chega no prato', () => {
  expect(maos(['chimbal', 1, 1.5], ['caixa', 1, 2, 2.5, 3, 3.5], ['prato', 4])).toBe('DDEDEDED');
  expect(maos(['caixa', 3, 3.25, 3.5, 3.75], ['prato', 4])).toBe('DEDED');
  // O bumbo ocupa o lugar de uma das mãos.
  expect(maos(['caixa', 2, 2.5, 3.5], ['bumbo', 3], ['prato', 4])).toBe('DEE-D');
  expect(maos(['caixa', 4, 13 / 3, 14 / 3, 5, 16 / 3, 17 / 3], ['prato', 6])).toBe('DEDEDED');
});

it('com o chimbal em quatro por tempo, as duas mãos ficam nele e a direita desce para a caixa', () => {
  expect(maos(['chimbal', 0, 0.25, 0.5, 0.75, 1.25, 1.5, 1.75], ['caixa', 1])).toBe('DEDEEDED');
});

it('quando há mais de um jeito comum, melhor não dizer', () => {
  // Três toques e o prato: ou começa pela esquerda, ou repete a mão.
  expect(maos(['caixa', 3, 10 / 3, 11 / 3], ['prato', 4])).toBeNull();
  expect(maos(['caixa', 2, 2.5, 3], ['prato', 3.5])).toBeNull();
  // A mesma mão em duas peças ao mesmo tempo.
  expect(maos(['chimbal', 0, 0.25, 0.5, 0.75, 1], ['caixa', 1])).toBeNull();
  expect(maos(['chimbal', 0], ['prato', 0])).toBeNull();
  // Só o pé.
  expect(maos(['bumbo', 0, 1])).toBeNull();
});

it('a grade escreve a mão no lugar da bolinha, e sem resposta fica como era', () => {
  expect(marcasDaLevada(golpes(['bumbo', 0], ['caixa', 1]))).toEqual({ marcas: ['●', 'E'], legenda: 'D é a mão direita, E é a esquerda e ● é o pé, para quem toca destro.' });
  expect(marcasDaLevada(golpes(['caixa', 1])).legenda).toBe('D é a mão direita e E é a esquerda, para quem toca destro.');
  expect(marcasDaLevada(golpes(['bumbo', 0, 1]))).toEqual({ marcas: ['●', '●'], legenda: null });
});
