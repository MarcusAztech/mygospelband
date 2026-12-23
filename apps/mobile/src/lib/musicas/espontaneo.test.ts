import { expect, it } from 'vitest';
import { voltaQueRepete, voltasPara } from './espontaneo';

const seq = (s: string) => s.split(' ');

it('acha a volta que a parte repete, mesmo com o fim pela metade', () => {
  expect(voltaQueRepete(seq('G D Em C G D Em C G'))).toEqual(seq('G D Em C'));
  expect(voltaQueRepete(seq('G G C G C C'))).toEqual(seq('G C'));
  expect(voltaQueRepete(seq('G D Em C'))).toBeNull();
  expect(voltaQueRepete(seq('G D Em C G D Am C'))).toBeNull();
  expect(voltaQueRepete(['G'])).toBeNull();
});

it('as da música vêm antes, no tom pedido, sem repetir a mesma volta', () => {
  const letra = { tom: 'G', conteudo: '[Refrão]\nC G D Em\nLetra a b c\nC G D Em\nletra d e f\n\n[Ponte]\nEm D/F# G\numa vez so' };
  const v = voltasPara('A', letra);
  expect(v[0]).toEqual({ nome: 'Refrão', acordes: seq('D A E F#m') });
  expect(v.map((x) => x.acordes.join(' '))).toEqual(['D A E F#m', 'A D', 'A E F#m D', 'F#m D A E', 'D E F#m A/C#']);
});

it('escreve as notas do jeito do tom, maior ou menor', () => {
  expect(voltasPara('Eb', null)[1]!.acordes).toEqual(seq('Eb Bb Cm Ab'));
  expect(voltasPara('Bm', null)[1]!.acordes).toEqual(seq('Bm G D A'));
});

it('sem tom não inventa; cifra sem tom conhecido fica de fora', () => {
  expect(voltasPara(null, null)).toEqual([]);
  expect(voltasPara('G', { tom: null, conteudo: '[Refrão]\nC G C G\na b c d' }).some((v) => v.nome === 'Refrão')).toBe(false);
});
