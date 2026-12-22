import { PerguntarAoProfessor } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { avisoDoProfessor, fraseRestantes, mensagemAoResponsavel, montarNascimento, montarPergunta, sugestoesDePergunta } from './professor';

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

it('antes de perguntar, a pessoa sabe que é IA, para onde vai a pergunta e por quanto tempo fica lá', () => {
  for (const temAula of [true, false]) {
    const aviso = avisoDoProfessor(temAula);
    expect(aviso).toContain('inteligência artificial');
    expect(aviso).toContain('Anthropic');
    expect(aviso).toContain('30 dias');
  }
  expect(avisoDoProfessor(true)).toContain('a sua nota');
  expect(avisoDoProfessor(false)).not.toContain('a sua nota');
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

describe('montarNascimento', () => {
  const hoje = '2026-12-22';
  it('junta dia, mês e ano', () => expect(montarNascimento('3', '5', '2014', hoje)).toBe('2014-05-03'));
  it('29 de fevereiro só em ano bissexto', () => {
    expect(montarNascimento('29', '2', '2012', hoje)).toBe('2012-02-29');
    expect(montarNascimento('29', '2', '2013', hoje)).toBeNull();
  });
  it('recusa data incompleta, futura ou antiga demais', () => {
    for (const [d, m, a] of [['', '5', '2014'], ['3', '13', '2014'], ['3', '5', '14'], ['23', '12', '2026'], ['1', '1', '1850']] as const) {
      expect(montarNascimento(d, m, a, hoje)).toBeNull();
    }
  });
});

it('a mensagem ao responsável leva o link e diz para que serve', () => {
  const m = mensagemAoResponsavel('https://exemplo.com/x?t=1');
  expect(m).toContain('https://exemplo.com/x?t=1');
  expect(m).toMatch(/autoriz/);
});
