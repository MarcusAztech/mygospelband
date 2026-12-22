import { z } from 'zod';

export const SequenciaDeInversoes = z.object({
  /** Música do culto de onde os acordes vêm; nula nas sequências comuns. */
  musica: z.string().nullable(),
  /** Cada acorde na posição mais perto da anterior; o primeiro, com a nota que dá o nome embaixo. Notas são números MIDI, da mais grave para a mais aguda. */
  acordes: z.array(z.object({ nome: z.string(), notas: z.array(z.number().int().min(36).max(96)).length(3) })).min(2).max(4),
});
export type SequenciaDeInversoes = z.infer<typeof SequenciaDeInversoes>;

/** Trocar de acorde no teclado andando o mínimo com a mão direita. */
export const RodadaInversoes = z.object({ sequencias: z.array(SequenciaDeInversoes).min(1) });
export type RodadaInversoes = z.infer<typeof RodadaInversoes>;
