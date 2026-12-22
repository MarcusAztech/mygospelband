import { z } from 'zod';
import { NivelOuvido } from './ouvido.js';

/** Treino de mudar de tom de cabeça. */
export const PerguntaTom = z.object({
  id: z.string(),
  /**
   * `mudar`: a cifra está em `de` e o culto é em `para`: que acorde tocar no lugar de `acorde`?
   * `soar`: capotraste na casa `semitons`, forma de `acorde`: que acorde soa?
   * `casa`: formas de `de` para soar em `para`: em que casa vai o capotraste?
   */
  tipo: z.enum(['mudar', 'soar', 'casa']),
  de: z.string(),
  para: z.string(),
  /** De `de` até `para`: positivo sobe, negativo desce. */
  semitons: z.number().int().min(-5).max(7),
  acorde: z.string().nullable(),
  /** Música do culto de onde veio o acorde. */
  musica: z.string().nullable(),
  opcoes: z.array(z.string()).length(4),
  certa: z.string(),
});
export type PerguntaTom = z.infer<typeof PerguntaTom>;

export const RodadaTom = z.object({ nivel: NivelOuvido, perguntas: z.array(PerguntaTom) });
export type RodadaTom = z.infer<typeof RodadaTom>;
