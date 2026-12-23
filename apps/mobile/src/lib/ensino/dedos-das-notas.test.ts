import { expect, it } from 'vitest';
import { dedosDasNotas } from './dedos-das-notas';

it('cinco teclas brancas seguidas: um dedo em cada, com a mão parada', () => {
  expect(dedosDasNotas([60, 62, 64, 65, 67])).toEqual({ mao: 'direita', dedos: { 60: 1, 62: 2, 64: 3, 65: 4, 67: 5 } });
  expect(dedosDasNotas([67, 65, 64, 62, 60])).toEqual(dedosDasNotas([60, 62, 64, 65, 67]));
});

it('abaixo do Dó central é a mão esquerda, que começa pelo mindinho', () => {
  expect(dedosDasNotas([48, 50, 52, 53, 55])).toEqual({ mao: 'esquerda', dedos: { 48: 5, 50: 4, 52: 3, 53: 2, 55: 1 } });
});

it('na escala de Dó inteira, o polegar passa por baixo no Fá, subindo ou descendo', () => {
  const direita = { mao: 'direita', dedos: { 60: 1, 62: 2, 64: 3, 65: 1, 67: 2, 69: 3, 71: 4, 72: 5 } };
  expect(dedosDasNotas([60, 62, 64, 65, 67, 69, 71, 72])).toEqual(direita);
  expect(dedosDasNotas([72, 71, 69, 67, 65, 64, 62, 60])).toEqual(direita);
});

it('fora disso, melhor não dizer', () => {
  // Uma nota, saltos, uma preta no meio, poucas notas e um trecho que atravessa o Dó central.
  for (const notas of [[60], [48, 55, 57, 53], [62, 64, 66, 67, 69], [60, 62, 64], [57, 59, 60, 62, 64]]) expect(dedosDasNotas(notas)).toBeNull();
});
