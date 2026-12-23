import { expect, it } from 'vitest';
import { lerAcorde } from '../musicas/acorde';
import { tonsDaMelodia } from './tom-da-melodia';

const cifras = (notas: number[]) => tonsDaMelodia(notas).map((t) => t.cifra);

it('acha o tom pelas notas e por onde a melodia descansa', () => {
  expect(cifras([60, 62, 64, 60, 64, 65, 67, 64, 62, 60])[0]).toBe('C');
  expect(cifras([57, 59, 60, 64, 62, 60, 59, 57])[0]).toBe('Am');
});

it('a mesma melodia em outra altura muda só o tom', () => {
  const maior = [0, 2, 4, 0, 4, 5, 7, 4, 2, 0], menor = [0, 2, 3, 7, 5, 3, 2, 0];
  const cada = (m: number[]) => Array.from({ length: 12 }, (_, i) => cifras(m.map((n) => n + 48 + i))[0]);
  expect(cada(maior)).toEqual(['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']);
  expect(cada(menor)).toEqual(['Cm', 'C#m', 'Dm', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm']);
});

it('com poucas notas não arrisca', () => {
  expect(tonsDaMelodia([60, 62, 64])).toEqual([]);
  expect(tonsDaMelodia([60, 67, 60, 67, 60])).toEqual([]);
});

it('na dúvida, diz os dois', () => {
  expect(cifras([55, 60, 64, 60, 64, 62, 60, 57, 55]).sort()).toEqual(['C', 'G']);
});

it('uma nota de fora pesa contra o tom', () => {
  expect(cifras([64, 62, 60, 62, 64, 57])[0]).toBe('Am');
  expect(cifras([64, 62, 60, 62, 64, 57])).not.toContain('A');
});

it('os acordes de cada tom vêm prontos para a banda', () => {
  for (let i = 0; i < 12; i++) for (const m of [[0, 2, 4, 5, 7, 0], [0, 2, 3, 5, 7, 0]]) for (const t of tonsDaMelodia(m.map((n) => n + 48 + i))) {
    expect(t.acordes).toHaveLength(4);
    expect(t.acordes.every((a) => lerAcorde(a))).toBe(true);
  }
});
