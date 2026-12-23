import type { Culto, Eu, Progresso, Trilha } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { aulasParaAdiantar, aulasQueFaltam, treinosParaAdiantar } from './adiantar-estudo';

const trilha = (id: string, instrumento: string) => ({ id, instrumento, modulos: [1, 2].map((m) => ({ aulas: [1, 2].map((a) => ({ id: `${id}-${m}-${a}` })) })) }) as unknown as Trilha;
const trilhas = [trilha('baixo', 'baixo'), trilha('voz', 'voz')];
const progresso = (feitas: string[], niveis: string[] = []) => ({
  aulas: feitas.map((aulaId) => ({ aulaId, concluida: true })), niveis: niveis.map((instrumento) => ({ instrumento, nivel: 1 })),
}) as unknown as Progresso;

describe('aulas para ter no aparelho', () => {
  it('as três próximas de cada trilha que a pessoa estuda', () => {
    expect(aulasParaAdiantar(trilhas, progresso(['baixo-1-1']))).toEqual(['baixo-1-2', 'baixo-2-1', 'baixo-2-2']);
    expect(aulasParaAdiantar(trilhas, progresso(['baixo-1-1'], ['voz']), 1)).toEqual(['baixo-1-2', 'voz-1-1']);
  });
  it('começa no módulo do nível e depois volta ao que ficou para trás', () => {
    expect(aulasQueFaltam(trilhas[0]!, new Set(['baixo-2-1']), 2).map((a) => a.id)).toEqual(['baixo-2-2', 'baixo-1-1', 'baixo-1-2']);
  });
  it('quem ainda não começou não baixa nada', () => {
    expect(aulasParaAdiantar(trilhas, progresso([]))).toEqual([]);
  });
});

describe('treinos para ter no aparelho', () => {
  const eu = { usuario: { id: 'ana' }, igrejas: [{ instrumentos: ['teclado'] }] } as unknown as Eu;
  const culto = (escala: object[], musicas = ['m1', 'm2']) => ({ id: 'c', escala, repertorio: musicas.map((musicaId) => ({ musicaId })) }) as unknown as Culto;
  it('as músicas do culto em que está escalada, no instrumento da escala', () => {
    expect(treinosParaAdiantar(culto([{ usuarioId: 'ana', funcao: 'Baixo', confirmacao: 'confirmado' }]), eu))
      .toEqual([{ musicaId: 'm1', instrumento: 'baixo' }, { musicaId: 'm2', instrumento: 'baixo' }]);
  });
  it('fora da escala, nada', () => {
    expect(treinosParaAdiantar(culto([{ usuarioId: 'bia', funcao: 'Baixo', confirmacao: 'confirmado' }]), eu)).toEqual([]);
    expect(treinosParaAdiantar(culto([{ usuarioId: 'ana', funcao: 'Baixo', confirmacao: 'recusado' }]), eu)).toEqual([]);
  });
  it('a mesma música duas vezes no culto vai uma vez só', () => {
    expect(treinosParaAdiantar(culto([{ usuarioId: 'ana', funcao: 'Baixo', confirmacao: 'pendente' }], ['m1', 'm1']), eu)).toHaveLength(1);
  });
});
