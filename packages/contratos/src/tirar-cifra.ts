import { z } from 'zod';
import { NivelOuvido } from './ouvido.js';

/** Tirar a cifra de ouvido: o app toca acordes seguidos e a pessoa escreve um por um. Notas são números MIDI, para o app sintetizar. */
export const TrechoDeCifra = z.object({
  id: z.string(),
  /** Como na cifra: "G", "Em". */
  tom: z.string(),
  /** De onde vem o tom, como: No tom de G, o de "Nome da música". */
  contexto: z.string(),
  /** Os acordes que podem ter tocado, o de casa primeiro. */
  opcoes: z.array(z.object({
    nome: z.string(),
    /** O grau no tom, em algarismos: "I", "VIm", "V/VII". */
    grau: z.string(),
    /** O baixo primeiro, depois as três notas do acorde. */
    notas: z.array(z.number().int().min(36).max(72)).length(4),
  })).min(3).max(8),
  /** Na ordem em que tocam: posições em `opcoes`. */
  certos: z.array(z.number().int().min(0)).min(4).max(6),
});
export type TrechoDeCifra = z.infer<typeof TrechoDeCifra>;

export const RodadaCifra = z.object({ nivel: NivelOuvido, trechos: z.array(TrechoDeCifra).min(1) });
export type RodadaCifra = z.infer<typeof RodadaCifra>;
