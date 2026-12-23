import { z } from 'zod';
import { InstrumentoEnsino } from './instrumento-ensino.js';
import { NivelOuvido, PraticaLivre } from './ouvido.js';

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

const feito = { instrumento: InstrumentoEnsino, nota: z.number().int(), minutos: z.number().int() };
/** Uma coisa praticada: aula, música ou treino rápido. */
export const PraticaDoDia = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('aula'), aulaId: z.string(), titulo: z.string(), ...feito }),
  /** Título nulo quando a pessoa já não enxerga a música, por exemplo ao sair da igreja. */
  z.object({ tipo: z.literal('musica'), titulo: z.string().nullable(), inteira: z.boolean(), ...feito }),
  z.object({ tipo: z.literal('rapido'), treino: PraticaLivre, nivel: NivelOuvido.nullable(), nota: feito.nota, minutos: feito.minutos }),
]);
export type PraticaDoDia = z.infer<typeof PraticaDoDia>;

/** O que a pessoa praticou num dia, na ordem em que fez. Só ela vê. */
export const DiaDePratica = z.object({ dia: z.string(), itens: z.array(PraticaDoDia) });
export type DiaDePratica = z.infer<typeof DiaDePratica>;
