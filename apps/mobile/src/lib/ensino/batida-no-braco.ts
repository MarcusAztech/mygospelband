import type { CompassoExercicio } from '@mgb/contratos';
import type { Forma } from '../musicas/acorde';
import { ACORDE, cordasDoGolpe } from './batidas';
import { medidaDoExercicio } from './compasso';

/** A batida no braço: que cordas soam em cada golpe. Sem React, para poder testar. */

export const SOL_NO_VIOLAO: { forma: Forma; notas: number[] } = { forma: [3, 2, 0, 0, 0, 3], notas: ACORDE };
export const SOL_NO_BAIXO = { corda: 4, casa: 3 };

/** Uma batida da biblioteca ou o exercício de uma aula. */
export interface EscritoEmGolpes { compasso?: CompassoExercicio; tempos: number; golpes: { tempo: number; sentido?: 'baixo' | 'cima' }[] }

export function compassosDe({ compasso, tempos, golpes }: EscritoEmGolpes): number {
  const m = medidaDoExercicio({ compasso, golpes });
  return Math.ceil((tempos * m.passosPorTempo) / m.passosPorCompasso);
}
export const toquesDaBatida = (b: EscritoEmGolpes) => b.golpes.map(({ sentido = 'baixo' }) => ({ sentido, notas: cordasDoGolpe(sentido) }));

/** Qual golpe soa neste passo, contado no desenho inteiro; nulo antes do primeiro. */
export function golpeDoPasso(b: EscritoEmGolpes, compasso: number, passo: number): number | null {
  const { passosPorTempo, passosPorCompasso } = medidaDoExercicio(b);
  const qual = b.golpes.findLastIndex((g) => Math.round(g.tempo * passosPorTempo) <= compasso * passosPorCompasso + passo);
  return qual < 0 ? null : qual;
}
