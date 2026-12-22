import type { Exercicio } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { acordeAgora, duracaoProvavel, duracoesPossiveis, montarBanda } from './banda';

type Musica = Extract<Exercicio, { tipo: 'musica' }>;
const musica = (partes: Musica['partes'], compasso: Musica['compasso'] = '4/4'): Musica => {
  const porCompasso = { '4/4': 4, '3/4': 3, '2/4': 2, '5/4': 5, '6/8': 2, '12/8': 4 }[compasso];
  const fim = partes.at(-1)!;
  return { id: 'm', tipo: 'musica', instrucao: '', bpm: 100, compasso, tempos: fim.tempo + fim.compassos * porCompasso, partes, golpes: [{ tempo: 0 }] };
};
const verso = { nome: 'Verso', tempo: 0, compassos: 4, acordes: ['C', 'G/B', 'Am', 'F'] };

describe('quanto dura cada acorde da parte', () => {
  it('a cifra não diz: vale o que encaixa nos compassos', () => {
    expect(duracaoProvavel(4, 4, '4/4')).toBe(1);
    expect(duracaoProvavel(4, 8, '4/4')).toBe(2);
    expect(duracaoProvavel(8, 4, '4/4')).toBe(0.5);
  });

  it('sem encaixe certo, fica o mais perto', () => {
    expect(duracaoProvavel(3, 8, '4/4')).toBe(2);
    expect(duracaoProvavel(5, 4, '4/4')).toBe(1);
    expect(duracaoProvavel(1, 16, '4/4')).toBe(2);
  });

  it('compasso ímpar não se parte ao meio', () => {
    expect(duracoesPossiveis('3/4')).toEqual([1, 2]);
    expect(duracoesPossiveis('6/8')).toEqual([0.5, 1, 2]);
    expect(duracaoProvavel(8, 4, '3/4')).toBe(1);
  });
});

describe('a banda de apoio', () => {
  it('troca de acorde no tempo certo e volta ao começo quando a sequência acaba', () => {
    const { acordes } = montarBanda(musica([{ ...verso, compassos: 6 }]), [], { Verso: 1 });
    expect(acordes.map((a) => [a.tempo, a.nome])).toEqual([[0, 'C'], [4, 'G/B'], [8, 'Am'], [12, 'F'], [16, 'C'], [20, 'G/B']]);
  });

  it('com muitos acordes, corta na próxima parte', () => {
    const refrao = { nome: 'Refrão', tempo: 8, compassos: 2, acordes: ['F', 'G'] };
    const { acordes } = montarBanda(musica([{ ...verso, compassos: 2 }, refrao]), [], { Verso: 1, Refrão: 1 });
    expect(acordes.map((a) => [a.tempo, a.nome, a.dura])).toEqual([[0, 'C', 4], [4, 'G/B', 4], [8, 'F', 4], [12, 'G', 4]]);
  });

  it('a mesma duração vale para todas as vezes da parte', () => {
    const { acordes } = montarBanda(musica([{ ...verso, nome: 'Refrão (1 de 2)' }, { ...verso, nome: 'Refrão (2 de 2)', tempo: 16 }]), [], { Refrão: 2 });
    expect(acordes.map((a) => a.nome)).toEqual(['C', 'G/B', 'C', 'G/B']);
  });

  it('o baixo toca a nota depois da barra, grave, e repete a cada dois tempos', () => {
    const { sons } = montarBanda(musica([verso]), [], { Verso: 1 });
    const baixo = sons.filter((s) => s.quem === 'baixo');
    expect(baixo.slice(0, 4).map((s) => s.tempo)).toEqual([0, 2, 4, 6]);
    expect(baixo[2]!.notas![0]! % 12).toBe(11);
    expect(baixo.every((s) => s.notas![0]! >= 33 && s.notas![0]! < 45)).toBe(true);
  });

  it('num compasso de três, o baixo não atravessa a barra', () => {
    const { sons } = montarBanda(musica([{ nome: 'Verso', tempo: 0, compassos: 2, acordes: ['C', 'F'] }], '3/4'), [], { Verso: 1 });
    expect(sons.filter((s) => s.quem === 'baixo').map((s) => [s.tempo, s.dura])).toEqual([[0, 3], [3, 3]]);
  });

  it('a bateria vem da levada, e parte sem acordes fica só com ela', () => {
    const r = montarBanda(musica([{ nome: 'Intro', tempo: 0, compassos: 2 }]), [{ tempo: 0, peca: 'bumbo' }, { tempo: 1, peca: 'caixa' }], {});
    expect(r.sons).toEqual([{ quem: 'bateria', tempo: 0, dura: 0, peca: 'bumbo' }, { quem: 'bateria', tempo: 1, dura: 0, peca: 'caixa' }]);
    expect(r.semSom).toEqual([]);
  });

  it('acorde que não sei ler aparece, mas não toca nada inventado', () => {
    const r = montarBanda(musica([{ nome: 'Verso', tempo: 0, compassos: 2, acordes: ['C', 'Gxyz'] }]), [], { Verso: 1 });
    expect(r.acordes.map((a) => a.nome)).toEqual(['C', 'Gxyz']);
    expect(r.sons.every((s) => s.tempo < 4)).toBe(true);
    expect(r.semSom).toEqual(['Gxyz']);
  });

  it('diz o acorde de agora e o próximo diferente', () => {
    const { acordes } = montarBanda(musica([verso]), [], { Verso: 1 });
    expect(acordeAgora(acordes, -2)).toEqual({ agora: 'C', depois: 'G/B' });
    expect(acordeAgora(acordes, 5)).toEqual({ agora: 'G/B', depois: 'Am' });
    expect(acordeAgora(acordes, 15)).toEqual({ agora: 'F', depois: null });
    expect(acordeAgora([], 0)).toBeNull();
  });
});
