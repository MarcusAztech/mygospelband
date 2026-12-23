import { expect, it } from 'vitest';
import { lerOndeVer, noInstrumentoDaPessoa } from './onde-ver';

it('acha o acorde da vez no instrumento de quem toca', () => {
  expect(noInstrumentoDaPessoa('G', 'violao')).toEqual({ instrumento: 'violao', forma: [3, 2, 0, 0, 0, 3] });
  expect(noInstrumentoDaPessoa('G/B', 'baixo')).toMatchObject({ instrumento: 'baixo', baixo: 11 });
  const c = noInstrumentoDaPessoa('C', 'teclado');
  expect(c?.instrumento === 'teclado' && c.teclas.map((n) => n % 12)).toEqual([0, 4, 7]);
});

it('acorde que o app não sabe ler não tem desenho', () => {
  expect(noInstrumentoDaPessoa('xyz', 'teclado')).toBeNull();
});

it('a escolha guardada só vale se for uma das que existem', () => {
  expect(lerOndeVer('teclado')).toBe('teclado');
  expect(lerOndeVer('harpa')).toBe('nome');
  expect(lerOndeVer(null)).toBe('nome');
});
