import { z } from 'zod';

/** Aviso de que algo numa aula parece errado. Quem revisa vê o texto, sem saber de quem é. */
export const AvisarErroNaAula = z.object({ texto: z.string().trim().min(5).max(500) });
export type AvisarErroNaAula = z.infer<typeof AvisarErroNaAula>;

export const MeuAvisoDaAula = z.object({
  /** O último que mandei sobre esta aula; nulo se nunca mandei. */
  aviso: z.object({ texto: z.string(), resolvido: z.boolean(), resposta: z.string().nullable() }).nullable(),
});
export type MeuAvisoDaAula = z.infer<typeof MeuAvisoDaAula>;

export const AvisosDeAulas = z.object({
  itens: z.array(z.object({
    id: z.uuid(), aulaId: z.string(), aula: z.string(), trilha: z.string(), texto: z.string(), criadoEm: z.iso.datetime(),
  })),
});
export type AvisosDeAulas = z.infer<typeof AvisosDeAulas>;

/** A resposta é opcional; quem avisou lê na própria aula. */
export const ResolverAvisoDaAula = z.object({ resposta: z.string().trim().max(300).optional() });
export type ResolverAvisoDaAula = z.infer<typeof ResolverAvisoDaAula>;
