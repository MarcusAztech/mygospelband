import { z } from 'zod';

/** Aquecer a voz: desenhos curtos que sobem de meio em meio tom, dentro da extensão da pessoa. Notas são números MIDI (60 = Dó central). */

export const VozDoAquecimento = z.enum(['grave', 'aguda']);
export type VozDoAquecimento = z.infer<typeof VozDoAquecimento>;

const Nota = z.number().int().min(33).max(88);
export const PassoDoAquecimento = z.object({
  id: z.string(),
  nome: z.string(),
  como: z.string(),
  /** Uma por nota do desenho. */
  silabas: z.array(z.string()).min(1),
  /** Semitons acima da base, em ordem. */
  desenho: z.array(z.number().int().min(0).max(12)).min(1),
  segundosPorNota: z.number().positive(),
  /** O desenho é repetido a partir de cada uma destas notas. */
  bases: z.array(Nota).min(1),
});
export type PassoDoAquecimento = z.infer<typeof PassoDoAquecimento>;

export const Aquecimento = z.object({
  /** Verdadeiro: a faixa é a que a pessoa mediu. Falso: é uma comum para voz grave ou aguda. */
  medida: z.boolean(),
  faixa: z.object({ grave: Nota, aguda: Nota }),
  passos: z.array(PassoDoAquecimento).min(1),
});
export type Aquecimento = z.infer<typeof Aquecimento>;
