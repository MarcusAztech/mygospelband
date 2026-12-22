import type { RelatorioEscala } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { fraseDaPessoa, respostasDaPessoa, resumoDoTico, sobrecarregados } from './relatorio-escala';

const p = (membroId: string, vezes: number, funcoes: { funcao: string; vezes: number }[] = []) => ({
  membroId, nome: membroId, avatar: null, vezes, confirmou: vezes, recusou: 0, semResposta: 0, veio: 0, faltou: 0, funcoes, ultima: null,
});
const rel = (pessoas: ReturnType<typeof p>[], cultos = 4): RelatorioEscala =>
  ({ de: '2026-09-01T00:00:00.000Z', ate: '2026-12-01T00:00:00.000Z', cultos, pessoas, funcoes: [], convidados: 0 });

describe('relatório da escala no app', () => {
  it('frase da pessoa com as funções', () => {
    expect(fraseDaPessoa(p('a', 3, [{ funcao: 'Voz', vezes: 2 }, { funcao: 'Violão', vezes: 1 }]))).toBe('Tocou 3 vezes: Voz (2), Violão');
    expect(fraseDaPessoa(p('b', 0))).toBe('Não tocou no período');
  });

  it('respostas sem os zeros', () => {
    expect(respostasDaPessoa({ ...p('a', 3), confirmou: 1, recusou: 1, semResposta: 1 })).toEqual(['1 confirmou', '1 não pôde', '1 sem resposta']);
    expect(respostasDaPessoa(p('b', 0))).toEqual([]);
    expect(respostasDaPessoa({ ...p('c', 3), veio: 1, faltou: 2 })).toEqual(['3 confirmou', 'faltou 2 vezes']);
  });

  it('quem toca o dobro da média aparece como sobrecarregado', () => {
    const r = rel([p('a', 8), p('b', 2), p('c', 2), p('d', 0)]);
    expect([...sobrecarregados(r)]).toEqual(['a']);
    expect(resumoDoTico(r)).toBe('4 cultos no período. 1 pessoa está tocando demais: dá um descanso. 1 pessoa não tocou: chama pro rodízio.');
    expect(resumoDoTico(rel([p('a', 2), p('b', 2), p('c', 2)]))).toMatch(/equilibrado/);
    expect(resumoDoTico(rel([], 0))).toMatch(/^Nenhum culto/);
  });
});
