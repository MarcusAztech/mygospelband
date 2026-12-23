import { z } from 'zod';
import { NivelOuvido } from './ouvido.js';

/** Treino de ouvir a distância entre duas notas. Notas são números MIDI (60 = Dó central), para o app sintetizar. */
export const PerguntaIntervalo = z.object({
  id: z.string(),
  /** A nota que toca primeiro; em `juntas`, a mais grave. */
  base: z.number().int().min(48).max(76),
  sentido: z.enum(['sobe', 'desce', 'juntas']),
  /** Da menor distância para a maior. */
  opcoes: z.array(z.object({ semitons: z.number().int().min(1).max(12), rotulo: z.string() })).min(3).max(4),
  /** Posição da opção que é tocada. */
  certa: z.number().int().min(0).max(3),
  explicacao: z.string(),
  /** O nome da nota de base e o da outra, com a letra que a distância pede. Falta nas rodadas guardadas no aparelho antes disto. */
  nomes: z.tuple([z.string(), z.string()]).optional(),
});
export type PerguntaIntervalo = z.infer<typeof PerguntaIntervalo>;

export const RodadaIntervalos = z.object({ nivel: NivelOuvido, perguntas: z.array(PerguntaIntervalo) });
export type RodadaIntervalos = z.infer<typeof RodadaIntervalos>;
