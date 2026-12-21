import type { PessoaProntidao, ProntidaoCulto } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { faltaTreinar, fraseDaEquipe, juntar } from './prontidao-dados';

const pessoa = (nome: string, percentual: number | null, estados: PessoaProntidao['musicas'][number]['estado'][]): PessoaProntidao => ({
  membroId: nome, usuarioId: nome, nome, avatar: null, funcoes: ['Baixo'], percentual,
  musicas: estados.map((estado, n) => ({ musicaId: `m${n}`, titulo: `Canção ${n + 1}`, tom: null, estado, rever: false })),
});
const culto = (percentual: number | null, pessoas: PessoaProntidao[]): ProntidaoCulto => ({ cultoId: 'c', percentual, pessoas, musicas: [] });

describe('prontidão na tela', () => {
  it('junta nomes como se fala', () => {
    expect([juntar(['A']), juntar(['A', 'B']), juntar(['A', 'B', 'C'])]).toEqual(['A', 'A e B', 'A, B e C']);
  });

  it('só entra no "falta treinar" o que não está pronto', () => {
    expect(faltaTreinar(pessoa('Ana', 50, ['pronta', 'nao_comecei', 'treinando'])).map((m) => m.titulo)).toEqual(['Canção 2', 'Canção 3']);
  });

  it('a frase diz o percentual e quem precisa treinar o quê', () => {
    expect(fraseDaEquipe(culto(75, [pessoa('Ana Lima', 50, ['pronta', 'nao_comecei']), pessoa('Beto', 100, ['pronta', 'pronta'])])))
      .toBe('Sua equipe está 75% pronta. Ana precisa treinar Canção 2.');
  });

  it('com muita gente para treinar, a frase não vira uma lista', () => {
    const p = culto(0, ['Ana', 'Beto', 'Caio'].map((n) => pessoa(n, 0, ['nao_comecei'])));
    expect(fraseDaEquipe(p)).toBe('Sua equipe está 0% pronta. 3 pessoas ainda têm música para treinar.');
  });

  it('todos prontos, sem escala e sem músicas têm frase própria', () => {
    expect(fraseDaEquipe(culto(100, [pessoa('Ana', 100, ['pronta'])]))).toBe('Equipe 100% pronta. Agora é só não correr no tempo.');
    expect(fraseDaEquipe(culto(null, []))).toBe('Escale a equipe para acompanhar quem já está pronto.');
    expect(fraseDaEquipe(culto(null, [pessoa('Ana', null, [])]))).toBe('Escolha as músicas do culto para a equipe marcar o que já sabe.');
  });
});
