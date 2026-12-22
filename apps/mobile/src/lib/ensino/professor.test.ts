import { PerguntarAoProfessor } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { fraseRestantes, montarPergunta, sugestoesDePergunta } from './professor';

const troca = (n: number, resposta = `r${n}`) => ({ pergunta: `p${n}`, resposta });

describe('montarPergunta', () => {
  it('leva a aula e só as três últimas trocas, da mais antiga para a mais nova', () => {
    expect(montarPergunta('  E agora?  ', [1, 2, 3, 4].map((n) => troca(n)), 'voz-1-1')).toEqual({
      pergunta: 'E agora?', aulaId: 'voz-1-1', anteriores: [troca(2), troca(3), troca(4)],
    });
  });

  it('resposta comprida é cortada para caber no que o servidor aceita', () => {
    expect(PerguntarAoProfessor.safeParse(montarPergunta('E agora?', [troca(1, 'a'.repeat(9000))])).success).toBe(true);
  });
});

it('frase das perguntas que restam', () => {
  expect(fraseRestantes(3)).toBe('Restam 3 perguntas hoje.');
  expect(fraseRestantes(1)).toBe('Resta 1 pergunta hoje.');
  expect(fraseRestantes(0)).toBe('As perguntas de hoje acabaram.');
});

it('as sugestões mudam com a aula e cabem no contrato', () => {
  expect(sugestoesDePergunta(true)).not.toEqual(sugestoesDePergunta(false));
  for (const s of [...sugestoesDePergunta(true), ...sugestoesDePergunta(false)]) expect(PerguntarAoProfessor.safeParse({ pergunta: s }).success).toBe(true);
});
