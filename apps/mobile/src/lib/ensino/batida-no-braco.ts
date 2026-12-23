import type { Batida } from '@mgb/contratos';
import type { Forma } from '../musicas/acorde';
import { ACORDE, cordasDoGolpe, exercicioDaBatida } from './batidas';
import { medidaDoExercicio } from './compasso';

/** A batida da biblioteca no braço: que cordas soam em cada golpe. Sem React, para poder testar. */

export const SOL_NO_VIOLAO: { forma: Forma; notas: number[] } = { forma: [3, 2, 0, 0, 0, 3], notas: ACORDE };
export const SOL_NO_BAIXO = { corda: 4, casa: 3 };

export const toquesDaBatida = (b: Batida) => b.golpes.map(({ sentido = 'baixo' }) => ({ sentido, notas: cordasDoGolpe(sentido) }));

/** Qual golpe soa neste passo, contado no desenho inteiro; nulo antes do primeiro. */
export function golpeDoPasso(b: Batida, compasso: number, passo: number): number | null {
  const { passosPorTempo, passosPorCompasso } = medidaDoExercicio(exercicioDaBatida(b, b.bpmDe, 1));
  const qual = b.golpes.findLastIndex((g) => Math.round(g.tempo * passosPorTempo) <= compasso * passosPorCompasso + passo);
  return qual < 0 ? null : qual;
}
