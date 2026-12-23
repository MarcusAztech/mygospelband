import { z } from 'zod';

/*
 * Solos para ver, ouvir e tocar numa guitarra em 3D. O tempo é contado em pulsos: a semínima no 3/4 e no 4/4,
 * a colcheia no 6/8. O som e o movimento da mão são calculados no aparelho a partir destas notas.
 */

export const TecnicaDoSolo = z.enum(['palheta', 'ligado', 'deslize', 'tapping', 'harmonico']);
export type TecnicaDoSolo = z.infer<typeof TecnicaDoSolo>;

export const NotaDoSolo = z.object({
  em: z.number().min(0),
  dura: z.number().positive(),
  /** 1 é a corda mais fina. */
  corda: z.number().int().min(1).max(6),
  casa: z.number().int().min(0).max(22),
  /** Da mão esquerda: 1 é o indicador e 4 o mínimo. 0 no tapping, que é da mão direita. */
  dedo: z.number().int().min(0).max(4),
  tecnica: TecnicaDoSolo,
  /** Quantos semitons o bend sobe. 0 é sem bend. */
  sobe: z.number().min(0).max(3),
  vibrato: z.boolean(),
});
export type NotaDoSolo = z.infer<typeof NotaDoSolo>;

export const EstiloDaBase = z.enum(['dedilhado', 'rock']);
export type EstiloDaBase = z.infer<typeof EstiloDaBase>;
export const TimbreDoSolo = z.enum(['limpo', 'quente', 'rock']);
export type TimbreDoSolo = z.infer<typeof TimbreDoSolo>;

export const ResumoDoSolo = z.object({
  id: z.string(),
  titulo: z.string(),
  /** De quem é a melodia e por que pode estar aqui. */
  credito: z.string(),
  descricao: z.string(),
  nivel: z.number().int().min(1).max(3),
  tomFalado: z.string(),
  segundos: z.number().int().positive(),
});
export type ResumoDoSolo = z.infer<typeof ResumoDoSolo>;

export const Solo = ResumoDoSolo.extend({
  compasso: z.enum(['3/4', '4/4', '6/8']),
  pulsosPorCompasso: z.number().int().positive(),
  pulsosPorMinuto: z.number().positive(),
  /** Pulsos antes do primeiro compasso inteiro. */
  anacruse: z.number().min(0),
  /** Da corda mais grossa para a mais fina, em números MIDI. */
  afinacao: z.array(z.number().int()).length(6),
  base: EstiloDaBase,
  timbre: TimbreDoSolo,
  /** Em ordem, uma por vez. */
  notas: z.array(NotaDoSolo).min(1),
  acordes: z.array(z.object({ nome: z.string(), em: z.number().min(0), dura: z.number().positive() })),
  partes: z.array(z.object({ nome: z.string(), de: z.number().min(0), ate: z.number().positive() })).min(1),
});
export type Solo = z.infer<typeof Solo>;

export const ListaSolos = z.object({ itens: z.array(ResumoDoSolo) });
export type ListaSolos = z.infer<typeof ListaSolos>;
