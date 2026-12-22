import { z } from 'zod';

const NotaNoBaixo = z.object({
  /** Como na cifra: "G", "D/F#". */
  acorde: z.string(),
  /** A nota que o baixo toca nele: "Sol", "Fá#". */
  nome: z.string(),
  corda: z.number().int().min(1).max(4), casa: z.number().int().min(0).max(12), nota: z.number().int(),
});

/** Uma troca de acorde e as notas que levam a mão de um ao outro, antes do tempo 1. */
export const TrocaParaLigar = z.object({
  de: NotaNoBaixo, para: NotaNoBaixo,
  /** Da mais grave para a mais aguda. `distancia` em semitons até a chegada: -1 é meio tom abaixo dela. */
  ligacoes: z.array(z.object({ nome: z.string(), nota: z.number().int(), distancia: z.number().int().min(-2).max(2) })).min(1).max(4),
});
export type TrocaParaLigar = z.infer<typeof TrocaParaLigar>;

export const RodadaLigar = z.object({
  /** Do Mi grave ao Sol, como número MIDI. */
  afinacao: z.array(z.number().int()).length(4),
  sequencias: z.array(z.object({
    /** Música do culto de onde os acordes vêm; nula nas sequências comuns. */
    musica: z.string().nullable(), tom: z.string(), trocas: z.array(TrocaParaLigar).min(1).max(3),
  })).min(1),
});
export type RodadaLigar = z.infer<typeof RodadaLigar>;
