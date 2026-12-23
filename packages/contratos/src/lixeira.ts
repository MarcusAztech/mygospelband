import { z } from 'zod';

/** Dias que um encontro apagado fica na lixeira, podendo voltar. */
export const DIAS_LIXEIRA = 30;

/** Um encontro apagado que ainda dá para restaurar. */
export const ItemLixeira = z.object({
  id: z.uuid(),
  data: z.iso.datetime(),
  tipo: z.enum(['culto', 'ensaio', 'evento']),
  titulo: z.string().nullable(),
  ministerio: z.string().nullable(),
  /** Quantas pessoas estavam na escala. */
  escalados: z.number().int(),
  apagadoEm: z.iso.datetime(),
  apagadoPor: z.string().nullable(),
});
export type ItemLixeira = z.infer<typeof ItemLixeira>;
export const ListaLixeira = z.object({ itens: z.array(ItemLixeira) });
export type ListaLixeira = z.infer<typeof ListaLixeira>;

/** O que voltou e o que não deu (pessoa que saiu da igreja, repertório que foi apagado). */
export const Restaurado = z.object({
  cultoId: z.uuid(),
  escalas: z.number().int(),
  /** Pessoas que não estão mais na igreja: não voltam para a escala. */
  semVolta: z.number().int(),
  repertorio: z.boolean(),
  /** Quantas pessoas da escala foram avisadas de que o encontro voltou (só encontro futuro). */
  avisados: z.number().int().default(0),
});
export type Restaurado = z.infer<typeof Restaurado>;
