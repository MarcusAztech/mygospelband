import { z } from 'zod';
import { PecaBateria } from './batidas.js';
import { NivelOuvido } from './ouvido.js';

/** Um som do trecho. `passo` conta colcheias desde o começo e `dura` também é em colcheias. */
export const SomDoTrecho = z.object({
  passo: z.number().int().min(0),
  dura: z.number().int().positive(),
  pecas: z.array(PecaBateria),
  /** Notas MIDI (60 = Dó central), para o app sintetizar. */
  notas: z.array(z.number().int()),
});
export type SomDoTrecho = z.infer<typeof SomDoTrecho>;

/** Reconhecer o compasso de ouvido. Cada opção é o mesmo trecho tocado noutro compasso, para comparar depois. */
export const PerguntaCompasso = z.object({
  id: z.string(),
  msPorPasso: z.number().int().positive(),
  opcoes: z.array(z.object({ rotulo: z.string(), passos: z.number().int().positive(), sons: z.array(SomDoTrecho).min(1) })).min(3).max(5),
  /** Posição da opção que é tocada. */
  certa: z.number().int().min(0).max(4),
  explicacao: z.string(),
});
export type PerguntaCompasso = z.infer<typeof PerguntaCompasso>;

export const RodadaCompasso = z.object({ nivel: NivelOuvido, perguntas: z.array(PerguntaCompasso) });
export type RodadaCompasso = z.infer<typeof RodadaCompasso>;
