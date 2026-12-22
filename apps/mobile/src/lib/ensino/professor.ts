import type { PerguntarAoProfessor, TrocaComProfessor } from '@mgb/contratos';

/** O servidor aceita até 3 trocas anteriores, com respostas de até 4.000 letras. */
export function montarPergunta(pergunta: string, trocas: TrocaComProfessor[], aulaId?: string): PerguntarAoProfessor {
  return { pergunta: pergunta.trim(), aulaId, anteriores: trocas.slice(-3).map((t) => ({ ...t, resposta: t.resposta.slice(0, 4000) })) };
}

export const fraseRestantes = (n: number) =>
  n === 0 ? 'As perguntas de hoje acabaram.' : n === 1 ? 'Resta 1 pergunta hoje.' : `Restam ${n} perguntas hoje.`;

export const sugestoesDePergunta = (temAula: boolean) => (temAula
  ? ['Explique esta aula de um jeito mais simples', 'Como praticar isto em 5 minutos por dia?', 'Por que a minha nota não sobe?']
  : ['Como manter o tempo sem acelerar?', 'Como decorar as músicas do culto?', 'O que estudar antes do ensaio?']);
