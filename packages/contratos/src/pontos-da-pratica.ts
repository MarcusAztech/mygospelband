import { z } from 'zod';
import { InstrumentoEnsino } from './instrumento-ensino.js';
import { PraticaLivre } from './ouvido.js';

/** O que cada exercício treina: tocar no tempo, acertar as notas, formar os acordes ou cantar afinado. */
export const AreaDaPratica = z.enum(['tempo', 'notas', 'acordes', 'canto']);
export type AreaDaPratica = z.infer<typeof AreaDaPratica>;

/** Como a pessoa anda em cada área, nos últimos 30 dias. Só ela vê. */
export const PontosDaPratica = z.object({
  /** A área mais fraca primeiro. Só entra a que tem exercícios suficientes para dizer algo. */
  itens: z.array(z.object({
    instrumento: InstrumentoEnsino, area: AreaDaPratica,
    nota: z.number().int(), exercicios: z.number().int(),
    /** A nota dos 30 dias anteriores; nula quando houve poucos exercícios. */
    antes: z.number().int().nullable(),
    /** O treino rápido que ajuda; nulo quando a área já está firme ou não há um para o instrumento. */
    treino: PraticaLivre.nullable(),
  })),
});
export type PontosDaPratica = z.infer<typeof PontosDaPratica>;
