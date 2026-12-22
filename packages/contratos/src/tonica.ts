import { z } from 'zod';
import { NivelOuvido } from './ouvido.js';

/** Treino de achar o tom de quem começou a cantar. Notas são números MIDI (60 = Dó central) e tempos em segundos, para o app sintetizar. */
export const PerguntaTonica = z.object({
  id: z.string(),
  melodia: z.array(z.object({ nota: z.number().int().min(48).max(80), em: z.number().min(0), dura: z.number().positive() })).min(6),
  /** A nota que dá nome ao tom, de 0 (Dó) a 11 (Si). */
  tonica: z.number().int().min(0).max(11),
  menor: z.boolean(),
  /** Como na cifra: "G", "Em". */
  tom: z.string(),
  tomFalado: z.string(),
  /** Se a melodia para em outra nota, não vale chutar a última. */
  terminaNaTonica: z.boolean(),
});
export type PerguntaTonica = z.infer<typeof PerguntaTonica>;

export const RodadaTonica = z.object({
  nivel: NivelOuvido,
  /** Só no difícil a pessoa também diz se é maior ou menor. */
  perguntaModo: z.boolean(),
  perguntas: z.array(PerguntaTonica),
});
export type RodadaTonica = z.infer<typeof RodadaTonica>;
