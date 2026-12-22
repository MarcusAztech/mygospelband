import { z } from 'zod';

/** Dedos da mão direita: polegar, indicador, médio e anelar. O polegar toca a corda mais grossa que soa no acorde; os outros, a 3ª, a 2ª e a 1ª. */
export const DedoDaMaoDireita = z.enum(['P', 'I', 'M', 'A']);
export type DedoDaMaoDireita = z.infer<typeof DedoDaMaoDireita>;

export const DesenhoDeDedilhado = z.object({
  id: z.string(), nome: z.string(), explica: z.string(),
  /** Uma volta do desenho: um dedo por vez, sempre no mesmo passo. */
  dedos: z.array(DedoDaMaoDireita).min(4).max(8),
});
export type DesenhoDeDedilhado = z.infer<typeof DesenhoDeDedilhado>;

export const SequenciaDeDedilhado = z.object({
  /** Música do culto de onde os acordes vêm; nula nas sequências comuns. */
  musica: z.string().nullable(),
  /** O desenho que cai bem no compasso da música. */
  desenho: z.string(),
  /** `casas` vai da corda mais grossa para a mais fina; nulo é corda que não se toca. */
  acordes: z.array(z.object({ nome: z.string(), casas: z.array(z.number().int().min(0).max(24).nullable()).length(6) })).min(2).max(4),
});
export type SequenciaDeDedilhado = z.infer<typeof SequenciaDeDedilhado>;

export const TreinoDeDedilhado = z.object({ desenhos: z.array(DesenhoDeDedilhado).min(1), sequencias: z.array(SequenciaDeDedilhado).min(1) });
export type TreinoDeDedilhado = z.infer<typeof TreinoDeDedilhado>;
