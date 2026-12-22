import { z } from 'zod';

/** A escala de um tom no braço ou no teclado, para ver, ouvir e praticar. */
export const TipoEscala = z.enum(['completa', 'pentatonica']);
export type TipoEscala = z.infer<typeof TipoEscala>;
export const InstrumentoEscala = z.enum(['violao', 'guitarra', 'baixo', 'teclado']);
export type InstrumentoEscala = z.infer<typeof InstrumentoEscala>;

/** Corda 1 é a mais fina; casa 0 é a corda solta. */
const Posicao = z.object({ corda: z.number().int().min(1), casa: z.number().int().min(0).max(24) });

export const LugarDaEscala = z.object({
  /** Casas que o desenho mostra; vazio no teclado. */
  casas: z.array(z.number().int().min(0).max(24)),
  /** Todas as notas da escala nessas casas; vazio no teclado. */
  posicoes: z.array(Posicao),
  /** Uma oitava para praticar, da tônica até a tônica de cima e de volta; vazio no teclado. */
  caminho: z.array(Posicao),
  /** O mesmo caminho em números MIDI. */
  notas: z.array(z.number().int().min(21).max(108)).min(11),
});
export type LugarDaEscala = z.infer<typeof LugarDaEscala>;

export const EscalaDoTom = z.object({
  tom: z.string(),
  tipo: TipoEscala,
  /** O tom menor que tem as mesmas notas do maior, ou o contrário. */
  relativo: z.string(),
  instrumento: InstrumentoEscala,
  /** Cordas soltas em MIDI, da mais grossa para a mais fina; nulo no teclado. */
  afinacao: z.array(z.number().int()).nullable(),
  /** `classe` vai de 0 (Dó) a 11 e `grau` conta a partir da nota que dá nome ao tom. */
  notas: z.array(z.object({ grau: z.number().int().min(1).max(7), nome: z.string(), classe: z.number().int().min(0).max(11) })).min(5).max(7),
  lugares: z.array(LugarDaEscala).min(1),
  /** Músicas dos cultos recentes e próximos, com o tom do culto. */
  musicas: z.array(z.object({ titulo: z.string(), tom: z.string() })),
});
export type EscalaDoTom = z.infer<typeof EscalaDoTom>;
