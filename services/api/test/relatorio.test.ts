import { describe, expect, it } from 'vitest';
import { resumirEscala, type LinhaEscala } from '../src/servicos/relatorio.js';

const l = (membroId: string | null, funcao: string, confirmacao: LinhaEscala['confirmacao'], dia: number): LinhaEscala =>
  ({ membroId, funcao, confirmacao, data: new Date(Date.UTC(2026, 11, dia, 22)) });

describe('relatório da escala', () => {
  it('soma por pessoa, conta respostas e funções, e mostra quem não tocou', () => {
    const r = resumirEscala(
      [{ membroId: 'a', nome: 'Ana', avatar: null }, { membroId: 'b', nome: 'Bia', avatar: null }, { membroId: 'c', nome: 'Caio', avatar: null }],
      [
        l('a', 'Voz', 'confirmado', 6), l('a', 'Violão', 'recusado', 13), l('a', 'Voz', 'pendente', 20),
        l('b', 'Teclado', 'confirmado', 13), l(null, 'Bateria', 'pendente', 13),
      ],
    );
    expect(r.pessoas.map((p) => [p.nome, p.vezes])).toEqual([['Ana', 3], ['Bia', 1], ['Caio', 0]]);
    expect(r.pessoas[0]).toMatchObject({ confirmou: 1, recusou: 1, semResposta: 1, ultima: '2026-12-20T22:00:00.000Z' });
    expect(r.pessoas[0]!.funcoes).toEqual([{ funcao: 'Voz', vezes: 2 }, { funcao: 'Violão', vezes: 1 }]);
    expect(r.pessoas[2]).toMatchObject({ vezes: 0, ultima: null, funcoes: [] });
    expect(r.funcoes[0]).toEqual({ funcao: 'Voz', vezes: 2 });
    expect(r.convidados).toBe(1);
  });

  it('conta a chamada: veio, faltou e sem chamada', () => {
    const r = resumirEscala([{ membroId: 'a', nome: 'Ana', avatar: null }], [
      { ...l('a', 'Voz', 'confirmado', 6), presente: true },
      { ...l('a', 'Voz', 'confirmado', 13), presente: false },
      l('a', 'Voz', 'confirmado', 20),
    ]);
    expect(r.pessoas[0]).toMatchObject({ vezes: 3, veio: 1, faltou: 1 });
  });
});
