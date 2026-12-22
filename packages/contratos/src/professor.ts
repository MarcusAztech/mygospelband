import { z } from 'zod';

/**
 * Prazo da API da Anthropic (privacy.claude.com, artigos 7996866 e 15425996, lidos em 22/12/2026).
 * A mesma frase aparece no app, na página do responsável e na documentação da API.
 */
export const PRAZO_NA_ANTHROPIC =
  'A Anthropic apaga a pergunta e a resposta em até 30 dias, mas pode guardar por mais tempo o que for sinalizado por segurança ou exigido por lei.';

/** Professor de IA por texto. A pergunta vai para a Anthropic (Claude); o servidor não guarda nem a pergunta nem a resposta. */
export const SituacaoProfessor = z.object({
  /** Falso quando o servidor não tem chave de IA. O app esconde o professor. */
  ligado: z.boolean(),
  porDia: z.number().int(),
  /** Quantas perguntas esta pessoa ainda pode fazer hoje. Zero também quando acabaram as perguntas do mês de todo o app. */
  restantesHoje: z.number().int().min(0),
  /** O que falta para esta pessoa usar: dizer quando nasceu ou, com menos de 16 anos, a autorização do responsável. */
  acesso: z.enum(['liberado', 'falta_idade', 'falta_responsavel']),
});
export type SituacaoProfessor = z.infer<typeof SituacaoProfessor>;

export const TrocaComProfessor = z.object({
  pergunta: z.string().trim().min(1).max(500),
  resposta: z.string().trim().min(1).max(4000),
});
export type TrocaComProfessor = z.infer<typeof TrocaComProfessor>;

export const PerguntarAoProfessor = z.object({
  pergunta: z.string().trim().min(3).max(500),
  /** A aula de onde a pergunta saiu: a teoria, os exercícios e a minha melhor nota nela vão junto. */
  aulaId: z.string().regex(/^[a-z]+-\d+-\d+$/).optional(),
  /** As últimas trocas desta conversa, da mais antiga para a mais nova. */
  anteriores: z.array(TrocaComProfessor).max(3).optional(),
});
export type PerguntarAoProfessor = z.infer<typeof PerguntarAoProfessor>;

export const RespostaDoProfessor = z.object({ resposta: z.string(), restantesHoje: z.number().int().min(0) });
export type RespostaDoProfessor = z.infer<typeof RespostaDoProfessor>;

/** Menor de 16 anos só usa o professor com autorização de um responsável. */
export const IDADE_SEM_RESPONSAVEL = 16;

/** Anos completos em `hoje`. As duas datas são "AAAA-MM-DD". */
export function idadeEm(nascimento: string, hoje: string): number {
  const anos = Number(hoje.slice(0, 4)) - Number(nascimento.slice(0, 4));
  return hoje.slice(5) < nascimento.slice(5) ? anos - 1 : anos;
}

export const InformarNascimento = z.object({ nascimento: z.iso.date() });
export type InformarNascimento = z.infer<typeof InformarNascimento>;

/** Página que o responsável abre sem ter conta. Serve para autorizar e, depois, para retirar a autorização. */
export const LinkDoResponsavel = z.object({ url: z.url() });
export type LinkDoResponsavel = z.infer<typeof LinkDoResponsavel>;
