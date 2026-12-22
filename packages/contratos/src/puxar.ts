import { z } from 'zod';
import { Compasso } from './musicas.js';
import { NivelOuvido } from './ouvido.js';

/** Puxar a música: começar no andamento certo, de memória, sem metrônomo tocando. */
export const MusicaParaPuxar = z.object({
  /** A música de onde veio. Nulo num andamento comum. */
  titulo: z.string().nullable(),
  /** Conta o pulso: nos compostos (6/8, 12/8), a semínima pontuada. */
  bpm: z.number().int(),
  compasso: Compasso,
  /** Batidas por compasso. */
  pulsos: z.number().int().min(2).max(5),
  /** O andamento toca antes de a pessoa puxar. */
  ouvir: z.boolean(),
  /** Outro andamento que toca no meio, como a música que vinha antes no culto. */
  noMeio: z.number().int().nullable(),
});
export type MusicaParaPuxar = z.infer<typeof MusicaParaPuxar>;

export const RodadaPuxar = z.object({ nivel: NivelOuvido, itens: z.array(MusicaParaPuxar).min(1) });
export type RodadaPuxar = z.infer<typeof RodadaPuxar>;
