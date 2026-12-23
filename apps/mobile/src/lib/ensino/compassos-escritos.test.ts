import { describe, expect, it } from 'vitest';
import { escreverCompassos, lerCompassos } from './compassos-escritos';
import { entradasDosAcordes } from './improviso';

describe('os compassos que a pessoa escreveu', () => {
  const ler = (t: string) => lerCompassos(t, 32);
  it('sem barra, um acorde por compasso, como sempre foi', () => {
    expect(ler('g D % xx')).toEqual({ compassos: ['G', 'D', 'D'], naoEntendi: ['xx'] });
  });
  it('com barra, os acordes entre duas barras dividem o compasso', () => {
    expect(ler('| G D/F# | Em | C D |')).toEqual({ compassos: ['G_D/F#', 'Em', 'C_D'], naoEntendi: [] });
    // Quem já punha uma barra depois de cada acorde continua com um por compasso.
    expect(ler('G|D|Em|C').compassos).toEqual(['G', 'D', 'Em', 'C']);
  });
  it('% repete o compasso inteiro de antes, e o acorde que não existe não derruba o compasso', () => {
    expect(ler('G D | % | Em zz')).toEqual({ compassos: ['G_D', 'G_D', 'Em'], naoEntendi: ['zz'] });
    expect(ler('% | G')).toEqual({ compassos: ['G'], naoEntendi: ['%'] });
  });
  it('cabem quatro num compasso e no máximo os compassos pedidos', () => {
    expect(ler('C D E F G | A').compassos).toEqual(['C_D_E_F', 'A']);
    expect(lerCompassos('A | B | C', 2).compassos).toEqual(['A', 'B']);
  });
  it('escreve de volta do jeito que se lê', () => {
    for (const c of [['G', 'D'], ['G_D/F#', 'Em'], ['G_D']]) expect(ler(escreverCompassos(c)).compassos).toEqual(c);
    expect(escreverCompassos(['G', 'D'])).toBe('G D');
    expect(escreverCompassos(['G_D', 'Em'])).toBe('G D | Em');
  });
});

it('a troca cai num tempo; o primeiro acorde fica com a sobra', () => {
  expect([1, 2, 3, 4].map((n) => entradasDosAcordes(n, 4))).toEqual([[0], [0, 2], [0, 2, 3], [0, 1, 2, 3]]);
  expect([entradasDosAcordes(2, 3), entradasDosAcordes(2, 2)]).toEqual([[0, 2], [0, 1]]);
  expect(entradasDosAcordes(4, 2)).toEqual([0, 0.5, 1, 1.5]);
});
