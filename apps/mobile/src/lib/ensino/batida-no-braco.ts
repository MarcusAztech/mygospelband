import { tr } from '@/lib/idioma';
import type { CompassoExercicio } from '@mgb/contratos';
import type { Posicao } from './braco';
import { type AcordeNaBatida, acordeNoGolpe, cordasDoGolpe, notasDasCasas } from './batidas';
import { medidaDoExercicio } from './compasso';
import { AFINACAO_BAIXO } from '../musicas/acorde';

/** A batida no braço: que cordas soam em cada golpe. Sem React, para poder testar. */

/** Uma batida da biblioteca ou o exercício de uma aula. */
export interface EscritoEmGolpes { compasso?: CompassoExercicio; tempos: number; golpes: { tempo: number; sentido?: 'baixo' | 'cima' }[]; acordes?: AcordeNaBatida[] }

export function compassosDe({ compasso, tempos, golpes }: EscritoEmGolpes): number {
  const m = medidaDoExercicio({ compasso, golpes });
  return Math.ceil((tempos * m.passosPorTempo) / m.passosPorCompasso);
}
export const toquesDaBatida = (b: EscritoEmGolpes) => b.golpes.map(({ tempo, sentido = 'baixo' }) => {
  const acorde = acordeNoGolpe(b.acordes, tempo);
  return { acorde, sentido, notas: cordasDoGolpe(notasDasCasas(acorde), sentido) };
});

/** A nota do contrabaixo neste tempo e onde ela fica. */
export function notaDoBaixo(b: EscritoEmGolpes, tempo: number): { nome: string; lugar: Posicao } {
  const { nome, casas } = acordeNoGolpe(b.acordes, tempo, 'baixo');
  const i = casas.findIndex((c) => c !== null);
  return { nome, lugar: { corda: casas.length - i, casa: casas[i]! } };
}

/** O acorde seguinte que é outro, dando a volta no fim. Nulo quando não troca. */
export function acordeDepois(acordes: AcordeNaBatida[] | undefined, tempo: number): string | null {
  if (!acordes?.length) return null;
  const aqui = Math.max(0, acordes.findLastIndex((a) => a.tempo <= tempo + 0.01));
  return [...acordes.slice(aqui + 1), ...acordes.slice(0, aqui)].find((a) => a.nome !== acordes[aqui]!.nome)?.nome ?? null;
}

/** O que o app toca, em palavras. */
export function dizerAcordes({ acordes }: EscritoEmGolpes): string {
  if (!acordes) return tr('O app toca o acorde de Sol (G). A batida é a mesma em qualquer acorde.');
  const nomes = [...new Set(acordes.map((a) => a.nome))];
  if (nomes.length > 1) return tr('O app troca de {0}: {1}.', acordes[0]!.casas.length === AFINACAO_BAIXO.length ? 'nota' : 'acorde', nomes.join(', '));
  const { nome, casas } = acordes[0]!;
  return casas.filter((c) => c !== null).length > 1 ? tr('O app toca o {0}.', nome) : tr('O app toca a {0}.', nome);
}

/** Qual golpe soa neste passo, contado no desenho inteiro; nulo antes do primeiro. */
export function golpeDoPasso(b: EscritoEmGolpes, compasso: number, passo: number): number | null {
  const { passosPorTempo, passosPorCompasso } = medidaDoExercicio(b);
  const qual = b.golpes.findLastIndex((g) => Math.round(g.tempo * passosPorTempo) <= compasso * passosPorCompasso + passo);
  return qual < 0 ? null : qual;
}
