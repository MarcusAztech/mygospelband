import { z } from 'zod';
import { NivelOuvido } from './ouvido.js';

/** Cantar pelo número: o app toca só o acorde da casa e a pessoa canta a frase lendo 1, 2, 3. Notas são números MIDI (60 = Dó central). */
const Nota = z.number().int().min(28).max(93);

export const FraseEmNumeros = z.object({
  id: z.string(),
  /** Como na cifra: "G", "Em". */
  tom: z.string(),
  tomFalado: z.string(),
  /** De que música dos cultos vem o tom. A frase é do treino, nunca da música. */
  musica: z.string().nullable(),
  /** O 1 e as outras duas notas do acorde da casa, da mais grave para a mais aguda. */
  casa: z.array(Nota).length(3),
  /** O que a pessoa lê e a nota de cada número, na mesma ordem. */
  numeros: z.array(z.number().int().min(1).max(7)).min(3),
  notas: z.array(Nota).min(3),
});
export type FraseEmNumeros = z.infer<typeof FraseEmNumeros>;

export const RodadaNumeros = z.object({
  nivel: NivelOuvido,
  /** Verdadeiro: as notas já estão na extensão que a pessoa mediu. Falso: numa faixa comum de voz grave; a voz aguda canta uma oitava acima. */
  medida: z.boolean(),
  frases: z.array(FraseEmNumeros),
});
export type RodadaNumeros = z.infer<typeof RodadaNumeros>;
