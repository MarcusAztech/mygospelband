import { z } from 'zod';

/** Cantar em quatro vozes. As linhas são montadas pelo app a partir da cifra; não são a melodia nem o arranjo da música. */

export const Naipe = z.enum(['soprano', 'contralto', 'tenor', 'baixo']);
export type Naipe = z.infer<typeof Naipe>;

/** Onde cada voz canta sem forçar (números MIDI, 60 = Dó central). */
export const FAIXA_DO_NAIPE: Record<Naipe, { grave: number; aguda: number }> = {
  soprano: { grave: 60, aguda: 77 }, contralto: { grave: 55, aguda: 72 }, tenor: { grave: 48, aguda: 65 }, baixo: { grave: 41, aguda: 60 },
};

const Nota = z.number().int().min(41).max(77);
export const AcordeEmVozes = z.object({ acorde: z.string(), romano: z.string(), soprano: Nota, contralto: Nota, tenor: Nota, baixo: Nota });
export type AcordeEmVozes = z.infer<typeof AcordeEmVozes>;

export const ParteEmVozes = z.object({
  parte: z.string().nullable(),
  acordes: z.array(AcordeEmVozes).min(1),
  /** A parte tem mais acordes do que os que vieram. */
  cortada: z.boolean(),
});
export type ParteEmVozes = z.infer<typeof ParteEmVozes>;

export const CantarEmVozes = z.object({
  /** Músicas com cifra dos cultos recentes e próximos. */
  musicas: z.array(z.object({ id: z.uuid(), titulo: z.string() })),
  /** A música das partes abaixo. Nula: é um caminho comum, para quem ainda não tem música com cifra. */
  musicaId: z.uuid().nullable(),
  tom: z.string(),
  partes: z.array(ParteEmVozes).min(1),
});
export type CantarEmVozes = z.infer<typeof CantarEmVozes>;
