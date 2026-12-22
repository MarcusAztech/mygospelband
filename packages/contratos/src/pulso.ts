import { z } from 'zod';
import { Compasso } from './musicas.js';
import { NivelOuvido } from './ouvido.js';

/** Segurar o tempo: o clique toca, some e volta, e a pessoa não para de bater. */
export const AndamentoDoPulso = z.object({
  /** A música de onde veio. Nulo num andamento comum. */
  titulo: z.string().nullable(),
  /** Conta o pulso: nos compostos (6/8, 12/8), a semínima pontuada. */
  bpm: z.number().int(),
  compasso: Compasso,
  /** Batidas por compasso. */
  pulsos: z.number().int().min(2).max(5),
  /** Compassos seguidos com o clique e, depois, sem ele. */
  comClique: z.number().int().positive(),
  semClique: z.number().int().positive(),
});
export type AndamentoDoPulso = z.infer<typeof AndamentoDoPulso>;

export const TreinoDePulso = z.object({
  nivel: NivelOuvido,
  /** Quantas vezes o clique some. */
  vezes: z.number().int().positive(),
  andamentos: z.array(AndamentoDoPulso).min(1),
});
export type TreinoDePulso = z.infer<typeof TreinoDePulso>;
