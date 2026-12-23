import { z } from 'zod';

/** AAAA-MM, no calendário de São Paulo. */
export const Mes = z.string().regex(/^20\d\d-(0[1-9]|1[0-2])$/, 'Escreva o mês como 2026-12.');

/** O que a pessoa praticou num mês. Só ela vê. */
export const MesDePratica = z.object({
  mes: Mes,
  /** Só os dias com prática, do primeiro ao último. */
  dias: z.array(z.object({ dia: z.string(), minutos: z.number().int() })),
  minutos: z.object({ aulas: z.number().int(), musicas: z.number().int(), rapidos: z.number().int() }),
  /** O mês anterior, para comparar. No mês em curso, só até o mesmo dia. */
  antes: z.object({ dias: z.number().int(), minutos: z.number().int() }),
  /** O mês da primeira prática; nulo para quem ainda não praticou. */
  primeiroMes: Mes.nullable(),
});
export type MesDePratica = z.infer<typeof MesDePratica>;
