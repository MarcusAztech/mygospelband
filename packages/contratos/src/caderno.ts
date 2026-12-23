import { z } from 'zod';
import { InstrumentoEnsino } from './instrumento-ensino.js';

/** O que a pessoa escreveu para si numa aula. */
export const AnotacaoAula = z.object({ aulaId: z.string(), texto: z.string() });
export type AnotacaoAula = z.infer<typeof AnotacaoAula>;

/** Todas as anotações da pessoa nas aulas, a mexida por último primeiro. */
export const Caderno = z.object({
  itens: z.array(AnotacaoAula.extend({ titulo: z.string(), instrumento: InstrumentoEnsino })),
});
export type Caderno = z.infer<typeof Caderno>;
