import { z } from 'zod';

/** Caixinha de sugestões do ministério: quem é do ministério manda (com nome ou anônimo), a liderança lê. */
export const SugestaoMinisterio = z.object({
  id: z.uuid(),
  ministerioId: z.uuid(),
  texto: z.string(),
  /** Nulo quando é anônima. */
  autor: z.object({ id: z.uuid(), nome: z.string() }).nullable(),
  minha: z.boolean(),
  lidaEm: z.string().nullable(),
  criadoEm: z.string(),
});
export type SugestaoMinisterio = z.infer<typeof SugestaoMinisterio>;

export const ListaSugestoesMinisterio = z.object({
  /** true = quem pediu é da liderança e vê todas; false = só as próprias (com nome). */
  todas: z.boolean(),
  naoLidas: z.number().int(),
  itens: z.array(SugestaoMinisterio),
});
export type ListaSugestoesMinisterio = z.infer<typeof ListaSugestoesMinisterio>;

export const MandarSugestao = z.object({
  texto: z.string().trim().min(3).max(1000),
  /** Anônima não guarda quem mandou: nem a pessoa verá depois na lista. */
  anonima: z.boolean().default(false),
});
export type MandarSugestao = z.infer<typeof MandarSugestao>;

export const SugestaoMandada = z.object({ id: z.uuid(), anonima: z.boolean() });
export type SugestaoMandada = z.infer<typeof SugestaoMandada>;

export const MarcarSugestao = z.object({ lida: z.boolean() });
export type MarcarSugestao = z.infer<typeof MarcarSugestao>;

/** Para o Hoje da liderança: ministérios com sugestões não lidas na caixinha. */
export const SugestoesNovas = z.object({
  itens: z.array(z.object({ ministerioId: z.uuid(), ministerio: z.string(), naoLidas: z.number().int() })),
});
export type SugestoesNovas = z.infer<typeof SugestoesNovas>;
