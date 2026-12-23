import { z } from 'zod';

/** Meta do ministério (ex.: "Aprender 4 músicas novas"), com progresso em passos (feitos de total). */
export const MetaMinisterio = z.object({
  id: z.uuid(),
  ministerioId: z.uuid(),
  titulo: z.string(),
  total: z.number().int(),
  feitos: z.number().int(),
  /** Dia (AAAA-MM-DD) até quando, se houver. */
  prazo: z.string().nullable(),
  concluidaEm: z.string().nullable(),
  criadoEm: z.string(),
});
export type MetaMinisterio = z.infer<typeof MetaMinisterio>;

export const ListaMetasMinisterio = z.object({
  /** Quem pediu é da liderança (cria, avança e apaga). */
  lideranca: z.boolean(),
  itens: z.array(MetaMinisterio),
});
export type ListaMetasMinisterio = z.infer<typeof ListaMetasMinisterio>;

const Dia = z.iso.date();

export const CriarMeta = z.object({
  titulo: z.string().trim().min(3).max(120),
  total: z.number().int().min(1).max(1000).default(1),
  prazo: Dia.nullable().default(null),
});
export type CriarMeta = z.infer<typeof CriarMeta>;

/** Muda o que vier. `feitos` acima do total vira o total; ao chegar no total, a meta fica cumprida. */
export const MudarMeta = z.object({
  titulo: z.string().trim().min(3).max(120).optional(),
  total: z.number().int().min(1).max(1000).optional(),
  feitos: z.number().int().min(0).max(1000).optional(),
  prazo: Dia.nullable().optional(),
});
export type MudarMeta = z.infer<typeof MudarMeta>;

/** Cada ministério tem no máximo tantas metas guardadas (cumpridas incluídas). */
export const MAX_METAS_MINISTERIO = 20;
