import { midiEscrito } from '@mgb/contratos';
import { expect, it } from 'vitest';
import { claveDe, linhasDaPauta, notaEscrita } from './partitura';

it('toda tecla vira uma nota escrita que soa como ela', () => {
  for (let n = 36; n <= 96; n++) expect(midiEscrito(notaEscrita(n))).toBe(n);
  expect(notaEscrita(60)).toEqual({ passo: 28, acidente: 0 });
});

it('escolhe a clave pelo lugar das notas e quebra em linhas de oito', () => {
  expect(claveDe([48, 55])).toBe('fa');
  expect(claveDe([48, 60])).toBe('sol');
  expect(linhasDaPauta(Array.from({ length: 15 }, (_, i) => i)).map((l) => l.length)).toEqual([8, 7]);
});
