import { z } from 'zod';

/** Teoria em graus: os sete acordes de um tom, o papel de cada um e as músicas da igreja escritas assim. As notas são números MIDI. */
const NotasDoAcorde = z.array(z.number().int().min(21).max(108)).min(3).max(4);

export const TomEscolhido = z.string().regex(/^[A-G][#b]?m?$/, 'Escreva o tom como G, F# ou Em.');

export const PapelDoGrau = z.enum(['repouso', 'preparacao', 'tensao']);
export type PapelDoGrau = z.infer<typeof PapelDoGrau>;

export const GrauDoTom = z.object({
  numero: z.number().int().min(1).max(7),
  /** Maiúsculo é maior, minúsculo é menor e o ° é diminuto. */
  romano: z.string(),
  acorde: z.string(),
  papel: PapelDoGrau,
  notas: NotasDoAcorde,
});
export type GrauDoTom = z.infer<typeof GrauDoTom>;

export const AcordeEmGrau = z.object({
  acorde: z.string(),
  romano: z.string(),
  /** Falso para acorde de fora dos sete do tom. */
  doTom: z.boolean(),
  notas: NotasDoAcorde,
});
export type AcordeEmGrau = z.infer<typeof AcordeEmGrau>;

export const MusicaEmGraus = z.object({
  titulo: z.string(),
  /** Tom em que os acordes estão escritos aqui. */
  tom: z.string(),
  partes: z.array(z.object({ parte: z.string().nullable(), acordes: z.array(AcordeEmGrau).min(1) })).min(1),
});
export type MusicaEmGraus = z.infer<typeof MusicaEmGraus>;

export const TeoriaEmGraus = z.object({
  tom: z.string(),
  graus: z.array(GrauDoTom).length(7),
  /** Caminhos muito usados, pelos números dos graus. */
  caminhos: z.array(z.array(z.number().int().min(1).max(7)).min(3).max(4)),
  /** Músicas dos cultos recentes e próximos que têm cifra. */
  musicas: z.array(MusicaEmGraus),
});
export type TeoriaEmGraus = z.infer<typeof TeoriaEmGraus>;
