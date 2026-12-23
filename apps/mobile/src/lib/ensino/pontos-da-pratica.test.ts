import type { PontosDaPratica } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { guardavel } from '../rede-ou-copia';
import { fraseDaMudanca, resumoDosPontos } from './pontos-da-pratica';

type Ponto = PontosDaPratica['itens'][number];
const ponto = (mais: Partial<Ponto> = {}): Ponto => ({ instrumento: 'violao', area: 'tempo', nota: 60, exercicios: 8, antes: null, treino: 'pulso', ...mais });

describe('o que mais escapa', () => {
  it('diz a área mais fraca pelo nome, e o instrumento só quando há mais de um', () => {
    expect(resumoDosPontos([ponto(), ponto({ area: 'acordes', nota: 95 })])).toBe('O que mais escapa é tocar no tempo.');
    expect(resumoDosPontos([ponto({ area: 'acordes' }), ponto({ instrumento: 'voz', area: 'canto', nota: 80 })])).toBe('O que mais escapa é acertar os acordes, no violão.');
    expect(resumoDosPontos([ponto({ instrumento: 'voz', area: 'canto' }), ponto({ nota: 80 })])).toBe('O que mais escapa é cantar afinado.');
  });

  it('com tudo firme, comemora em vez de apontar defeito', () => {
    expect(resumoDosPontos([ponto({ nota: 90, treino: null })])).toBe('Está tudo firme. Bom momento para uma aula nova.');
  });

  it('só fala em mudança quando ela é maior do que o acaso', () => {
    expect(fraseDaMudanca(ponto())).toBeNull();
    expect(fraseDaMudanca(ponto({ antes: 57 }))).toBe('Parecido com o mês anterior.');
    expect(fraseDaMudanca(ponto({ antes: 50 }))).toBe('Subiu 10 pontos em um mês.');
    expect(fraseDaMudanca(ponto({ antes: 72 }))).toBe('Caiu 12 pontos em um mês.');
  });

  it('abre sem internet', () => {
    expect(guardavel('/v1/praticas/pontos')).toBe(true);
  });
});
