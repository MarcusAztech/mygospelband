import { z } from 'zod';

/** O que acontece com as igrejas se a pessoa excluir a conta agora. */
export const PreviaExclusao = z.object({
  /** Só a pessoa participa: a igreja e tudo dela saem junto. */
  igrejasApagadas: z.array(z.object({ id: z.uuid(), nome: z.string() })),
  /** Há outras pessoas e nenhuma na liderança: precisa passar a liderança antes. */
  igrejasSemLider: z.array(z.object({ id: z.uuid(), nome: z.string() })),
  /** A pessoa assina o plano Individual: ele é cancelado na hora. */
  assinaturaPropria: z.literal(true).optional(),
});
export type PreviaExclusao = z.infer<typeof PreviaExclusao>;

/** O e-mail da conta, digitado de novo: ninguém exclui por engano. */
export const ExcluirConta = z.object({ email: z.string().trim().max(200) });
export type ExcluirConta = z.infer<typeof ExcluirConta>;

/**
 * "Baixar todos os meus dados" (LGPD, art. 18): cada linha vem como o banco guarda, em JSON.
 * `pessoal` é o que não depende de igreja; `igrejas` traz, por igreja, o que a pessoa fez lá.
 */
export const MeusDados = z.object({
  geradoEm: z.string(),
  explicacao: z.string(),
  conta: z.record(z.string(), z.unknown()),
  pessoal: z.record(z.string(), z.array(z.unknown())),
  avaliacoesSobreMim: z.unknown(),
  igrejas: z.array(z.object({ id: z.uuid(), nome: z.string(), dados: z.record(z.string(), z.array(z.unknown())) })),
});
export type MeusDados = z.infer<typeof MeusDados>;
