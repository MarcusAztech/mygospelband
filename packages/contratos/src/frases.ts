import { z } from 'zod';
import { NivelOuvido } from './ouvido.js';

/** Uma frase curta que o app toca para a pessoa tocar de volta. Notas são números MIDI (60 = Dó central). */
export const FraseDeOuvido = z.object({
  id: z.string(),
  /** Como nas cifras: G, Em. */
  tom: z.string(),
  tomFalado: z.string(),
  /** A primeira é dada para a pessoa começar. */
  notas: z.array(z.object({ midi: z.number().int().min(0).max(127), nome: z.string() })).min(3).max(5),
});
export type FraseDeOuvido = z.infer<typeof FraseDeOuvido>;

export const RodadaFrases = z.object({ nivel: NivelOuvido, frases: z.array(FraseDeOuvido) });
export type RodadaFrases = z.infer<typeof RodadaFrases>;
