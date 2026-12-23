import { z } from 'zod';

/** Um "obrigado" a quem serviu no ministério. */
export const Obrigado = z.object({
  id: z.uuid(),
  ministerioId: z.uuid(),
  /** Primeiro nome de quem agradeceu (nulo se a conta foi apagada). */
  de: z.string().nullable(),
  /** Primeiro nome de quem recebeu. */
  para: z.string(),
  paraId: z.uuid(),
  texto: z.string(),
  /** Encontro a que se refere, se houver: dia (AAAA-MM-DD) e título. */
  encontro: z.object({ id: z.uuid(), dia: z.string(), titulo: z.string() }).nullable(),
  /** Se fui eu que escrevi (posso apagar). */
  meu: z.boolean(),
  /** Se é para mim. */
  paraMim: z.boolean(),
  criadoEm: z.string(),
});
export type Obrigado = z.infer<typeof Obrigado>;

export const ListaObrigados = z.object({
  lideranca: z.boolean(),
  /** Últimos 60 dias, mais novos antes. Até 50. */
  itens: z.array(Obrigado),
});
export type ListaObrigados = z.infer<typeof ListaObrigados>;

export const Agradecer = z.object({
  paraUsuarioId: z.uuid(),
  texto: z.string().trim().min(3).max(200),
  cultoId: z.uuid().nullable().optional(),
});
export type Agradecer = z.infer<typeof Agradecer>;

/** Para o Hoje: obrigados que recebi nos últimos 30 dias (de todos os ministérios), e quantos ainda não vi. */
export const ObrigadosParaMim = z.object({
  naoVistos: z.number().int(),
  itens: z.array(Obrigado.extend({ ministerio: z.string(), visto: z.boolean() })),
});
export type ObrigadosParaMim = z.infer<typeof ObrigadosParaMim>;
