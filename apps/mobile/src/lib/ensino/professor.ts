import { tr } from '@/lib/idioma';
import { idadeEm, PRAZO_NA_ANTHROPIC, type PerguntarAoProfessor, type TrocaComProfessor } from '@mgb/contratos';

/** O servidor aceita até 3 trocas anteriores, com respostas de até 4.000 letras. */
export function montarPergunta(pergunta: string, trocas: TrocaComProfessor[], aulaId?: string): PerguntarAoProfessor {
  return { pergunta: pergunta.trim(), aulaId, anteriores: trocas.slice(-3).map((t) => ({ ...t, resposta: t.resposta.slice(0, 4000) })) };
}

export const fraseRestantes = (n: number) =>
  n === 0 ? tr('As perguntas de hoje acabaram.') : n === 1 ? tr('Resta 1 pergunta hoje.') : tr('Restam {0} perguntas hoje.', n);

export const sugestoesDePergunta = (temAula: boolean) => (temAula
  ? [tr('Explique esta aula de um jeito mais simples'), tr('Como praticar isto em 5 minutos por dia?'), tr('Por que a minha nota não sobe?')]
  : [tr('Como manter o tempo sem acelerar?'), tr('Como decorar as músicas do culto?'), tr('O que estudar antes do ensaio?')]);

/** "AAAA-MM-DD" a partir do que a pessoa digitou; null se a data não existe ou não pode ser um nascimento. */
export function montarNascimento(dia: string, mes: string, ano: string, hoje: string): string | null {
  const [d, m, a] = [Number(dia), Number(mes), Number(ano)];
  if (!/^\d{4}$/.test(ano) || !(m >= 1 && m <= 12) || !(d >= 1) || d > new Date(Date.UTC(a, m, 0)).getUTCDate()) return null;
  const data = `${ano}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return data <= hoje && idadeEm(data, hoje) <= 120 ? data : null;
}

export const mensagemAoResponsavel = (link: string) =>
  tr('Oi! Estudo música no MyGospelBand e quero tirar dúvidas com o professor de IA do app. Como tenho menos de 16 anos, preciso que você autorize. Neste link você vê como funciona e responde: {0}', link);

/** O que a pessoa lê antes de perguntar: é IA, para onde vai a pergunta e por quanto tempo fica lá. */
export const avisoDoProfessor = (temAula: boolean) =>
  tr('Quem responde é uma inteligência artificial, e ela pode errar. {0} {1} Não escreva nome, telefone nem endereço.', temAula
    ? tr('Sua pergunta vai para a Anthropic com o conteúdo da aula, a sua nota e o seu nível.')
    : tr('Sua pergunta vai para a Anthropic, a empresa da IA.'), PRAZO_NA_ANTHROPIC);
