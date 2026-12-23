import type { SomDaBatida } from './batidas';
import { acordesDoCompasso, type CompassoDaBanda, entradasDosAcordes, TEMPOS } from './improviso';

/** Onde cada acorde da sequência cai, quando mais de um divide o compasso. Sem som nem tela. */

/** `de` e `dura` em pulsos do compasso. */
export interface Trecho { compasso: number; de: number; dura: number }

const FOLGA = 0.01;

/** Um por acorde, na ordem da sequência. */
export function trechosDe(compassos: string[], compasso: CompassoDaBanda): Trecho[] {
  const tempos = TEMPOS[compasso];
  return compassos.flatMap((c, n) => {
    const entradas = entradasDosAcordes(acordesDoCompasso(c).length, tempos);
    return entradas.map((de, i) => ({ compasso: n, de, dura: (entradas[i + 1] ?? tempos) - de }));
  });
}

const naVolta = (trechos: Trecho[], n: number) => n % (trechos.at(-1)!.compasso + 1);

/** Qual acorde soa neste pulso do compasso `n`, contado do começo. */
export function trechoNoTempo(trechos: Trecho[], n: number, tempo: number): number {
  const c = naVolta(trechos, n);
  return trechos.findLastIndex((t) => t.compasso === c && t.de <= tempo + FOLGA);
}

/** Os toques de um compasso inteiro, levados para o pedaço em que o acorde dura. */
export const noTrecho = <T extends { tempo: number; dura: number }>(toques: T[], { de, dura }: Trecho): T[] =>
  toques.filter((t) => t.tempo < dura - FOLGA).map((t) => ({ ...t, tempo: t.tempo + de, dura: Math.min(t.dura, dura - t.tempo) }));

/** O compasso `n` da banda. `doAcorde` monta um compasso inteiro só com aquele acorde. */
export function sonsDosTrechos(trechos: Trecho[], n: number, bpm: number, doAcorde: (acorde: number) => SomDaBatida[]): SomDaBatida[] {
  const c = naVolta(trechos, n);
  const daqui = trechos.flatMap((t, i) => (t.compasso === c ? [{ ...t, i }] : []));
  if (daqui.length === 1) return doAcorde(daqui[0]!.i);
  const tempo = 60 / bpm;
  return daqui.flatMap(({ i, de, dura }, vez) => doAcorde(i).flatMap((s): SomDaBatida[] => {
    // A bateria não troca com o acorde: vale a do primeiro.
    if ('peca' in s) return vez ? [] : [s];
    return s.em < (dura - FOLGA) * tempo ? [{ ...s, em: s.em + de * tempo, dura: Math.min(s.dura, dura * tempo - s.em) }] : [];
  }));
}
