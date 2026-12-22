import { z } from 'zod';

/** Professor de IA por texto. A pergunta vai para a Anthropic (Claude); o servidor não guarda nem a pergunta nem a resposta. */
export const SituacaoProfessor = z.object({
  /** Falso quando o servidor não tem chave de IA. O app esconde o professor. */
  ligado: z.boolean(),
  porDia: z.number().int(),
  /** Quantas perguntas esta pessoa ainda pode fazer hoje. Zero também quando acabaram as perguntas do mês de todo o app. */
  restantesHoje: z.number().int().min(0),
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
