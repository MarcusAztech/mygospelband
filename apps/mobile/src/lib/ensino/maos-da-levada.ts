import { tr } from '@/lib/idioma';
import type { PecaBateria } from '@mgb/contratos';
import type { Mao } from './rudimentos';

/** Que mão dá cada toque na bateria, para quem toca destro: a direita conduz no chimbal e no prato. */

type Golpe = { tempo: number; peca: PecaBateria };

/** Terços de tempo não são exatos em ponto flutuante. */
const FOLGA = 0.01;
/** Até esta distância, em tempos, os toques só na caixa são uma virada. */
const MESMA_VIRADA = 1;
const COLCHEIA = 0.5, SEMICOLCHEIA = 0.25;

const menorDistancia = (tempos: number[]) => Math.min(...tempos.slice(1).map((t, i) => t - tempos[i]!));
/** Direita no número e esquerda no "e"; em quatro por tempo, direita também no "e". */
const alternada = (tempo: number, passo: number): Mao => (Math.round(tempo / passo) % 2 ? 'E' : 'D');

function viradas(tempos: number[]): number[][] {
  const todas: number[][] = [];
  for (const t of tempos) {
    const ultima = todas.at(-1);
    if (ultima && t - ultima.at(-1)! <= MESMA_VIRADA + FOLGA) ultima.push(t);
    else todas.push([t]);
  }
  return todas.filter((v) => menorDistancia(v) <= COLCHEIA + FOLGA);
}

/** Uma resposta por golpe, nula no pé. Nulo no todo quando só há pé ou quando há mais de um jeito comum. */
export function maosDaLevada(golpes: Golpe[]): (Mao | null)[] | null {
  const temposDe = (...pecas: PecaBateria[]) => golpes.filter((g) => pecas.includes(g.peca)).map((g) => g.tempo).sort((a, b) => a - b);
  const conducao = temposDe('chimbal', 'prato');
  if (!conducao.length && !temposDe('caixa').length) return null;

  const duasNoChimbal = menorDistancia(temposDe('chimbal')) <= SEMICOLCHEIA + FOLGA;
  const naCaixa = new Map<number, Mao>();
  if (!duasNoChimbal) {
    const soCaixa = temposDe('caixa').filter((t) => !conducao.some((c) => Math.abs(c - t) < FOLGA));
    for (const virada of viradas(soCaixa)) {
      const passo = menorDistancia(virada);
      const fim = virada.at(-1)!;
      const emendaNaDireita = conducao.some((c) => c > fim && c - fim <= passo + FOLGA);
      if (alternada(virada[0]!, passo) === 'E' || (emendaNaDireita && alternada(fim, passo) === 'D')) return null;
      for (const t of virada) naCaixa.set(t, alternada(t, passo));
    }
  }
  const maos = golpes.map(({ tempo, peca }): Mao | null => {
    if (peca === 'bumbo') return null;
    if (duasNoChimbal) return alternada(tempo, SEMICOLCHEIA);
    return peca === 'caixa' ? naCaixa.get(tempo) ?? 'E' : 'D';
  });
  const ocupada = golpes.some((g, i) => maos[i] && golpes.some((x, j) => j > i && maos[j] === maos[i] && Math.abs(x.tempo - g.tempo) < FOLGA));
  return ocupada ? null : maos;
}

/** O que escrever em cada toque da grade e a legenda; sem as mãos, só bolinhas. */
export function marcasDaLevada(golpes: Golpe[]): { marcas: string[]; legenda: string | null } {
  const maos = maosDaLevada(golpes);
  const pe = golpes.some((g) => g.peca === 'bumbo');
  return {
    marcas: golpes.map((_, i) => maos?.[i] ?? '●'),
    legenda: maos && tr('D é a mão direita{0}, para quem toca destro.', pe ? tr(', E é a esquerda e ● é o pé') : tr(' e E é a esquerda')),
  };
}
