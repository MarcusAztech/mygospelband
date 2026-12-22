import { z } from 'zod';

/** O que acontece com as igrejas se a pessoa excluir a conta agora. */
export const PreviaExclusao = z.object({
  /** Só a pessoa participa: a igreja e tudo dela saem junto. */
  igrejasApagadas: z.array(z.object({ id: z.uuid(), nome: z.string() })),
  /** Há outras pessoas e nenhuma na liderança: precisa passar a liderança antes. */
  igrejasSemLider: z.array(z.object({ id: z.uuid(), nome: z.string() })),
});
export type PreviaExclusao = z.infer<typeof PreviaExclusao>;

/** O e-mail da conta, digitado de novo: ninguém exclui por engano. */
export const ExcluirConta = z.object({ email: z.string().trim().max(200) });
export type ExcluirConta = z.infer<typeof ExcluirConta>;
