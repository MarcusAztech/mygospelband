import { expect, it } from 'vitest';
import { dedosNaInversao, dedosNasTeclas, fraseDosDedos } from './dedos-do-acorde';

const DIREITA = 'na mão direita';

it('acorde de três notas: o meio muda de dedo conforme a distância', () => {
  // C, C/E e C/G: a primeira inversão é a única que usa o dedo 2.
  expect(fraseDosDedos([60, 64, 67])).toBe(`Dedos: 1, 3 e 5 ${DIREITA}`);
  expect(fraseDosDedos([64, 67, 72])).toBe(`Dedos: 1, 2 e 5 ${DIREITA}`);
  expect(fraseDosDedos([67, 72, 76])).toBe(`Dedos: 1, 3 e 5 ${DIREITA}`);
  // Gsus4: duas teclas vizinhas em cima.
  expect(fraseDosDedos([55, 60, 62])).toBe(`Dedos: 1, 4 e 5 ${DIREITA}`);
});

it('acorde de quatro notas', () => {
  expect(fraseDosDedos([55, 59, 62, 65])).toBe(`Dedos: 1, 2, 3 e 5 ${DIREITA}`);
  // E7 com o Sol# embaixo: as duas de cima são vizinhas.
  expect(fraseDosDedos([56, 59, 62, 64])).toBe(`Dedos: 1, 2, 4 e 5 ${DIREITA}`);
});

it('quando não cabe em uma mão, a mais grave é da esquerda, com o mindinho', () => {
  expect(fraseDosDedos([48, 60, 64, 67])).toBe(`Dedos: 5 na mão esquerda; 1, 3 e 5 ${DIREITA}`);
  expect(fraseDosDedos([67, 48, 64, 60])).toBe(`Dedos: 5 na mão esquerda; 1, 3 e 5 ${DIREITA}`);
});

it('fora disso, melhor não dizer', () => {
  // Dsus4 com o Lá embaixo: o dedo do meio depende do acorde que vem depois.
  expect(fraseDosDedos([57, 62, 67])).toBeNull();
  for (const notas of [[60], [60, 64], [60, 76, 90], [48, 60], [60, 61, 62, 63, 64]]) expect(fraseDosDedos(notas)).toBeNull();
});

it('diz o dedo de cada tecla, na ordem em que vierem', () => {
  expect(dedosNasTeclas([67, 60, 64])).toEqual({ 60: 1, 64: 3, 67: 5 });
  // O mindinho aparece nas duas mãos.
  expect(dedosNasTeclas([48, 60, 64, 67])).toEqual({ 48: 5, 60: 1, 64: 3, 67: 5 });
  expect(dedosNasTeclas([60, 64])).toBeNull();
});

it('ao trocar de acorde, diz que dedo fica, que dedo anda e que nota muda de dedo', () => {
  const nome = (n: number) => ({ 60: 'Dó', 64: 'Mi', 65: 'Fá', 67: 'Sol', 69: 'Lá' })[n] ?? '?';
  // C para F/C: o polegar não sai do lugar.
  expect(dedosNaInversao([60, 64, 67], [60, 65, 69], nome)).toBe('O dedo 1 fica em Dó. O dedo 3 vai de Mi para Fá. O dedo 5 vai de Sol para Lá.');
  // C para Am/C: o Mi continua, com outro dedo.
  expect(dedosNaInversao([60, 64, 67], [60, 64, 69], nome)).toBe('O dedo 1 fica em Dó. Mi passa para o dedo 2. O dedo 5 vai de Sol para Lá.');
  expect(dedosNaInversao([60, 64], [60, 65, 69], nome)).toBeNull();
});

it('com o grave perto, ele ainda é da esquerda quando quem chama diz', () => {
  // G/B: Si na esquerda e a direita logo acima, tudo numa oitava.
  expect(fraseDosDedos([59, 62, 67, 71], true)).toBe(`Dedos: 5 na mão esquerda; 1, 3 e 5 ${DIREITA}`);
  expect(dedosNasTeclas([59, 62, 67, 71], true)).toEqual({ 59: 5, 62: 1, 67: 3, 71: 5 });
});
