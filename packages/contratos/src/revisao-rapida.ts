import { z } from 'zod';
import { InstrumentoEnsino } from './instrumento-ensino.js';

/** Uma aula vencida, pronta para rever com um exercício só. O exercício inteiro vem junto, para a tela não pedir aula por aula. */
export const montarRevisaoRapida = <T extends z.ZodType>(Exercicio: T) => z.object({
  /** Um instrumento por vez; nulo quando não há o que rever. */
  instrumento: InstrumentoEnsino.nullable(),
  minutos: z.number().int(),
  /** A que venceu há mais tempo primeiro. Vazia com menos de três aulas vencidas. */
  itens: z.array(z.object({ aulaId: z.string(), titulo: z.string(), exercicio: Exercicio })),
});
