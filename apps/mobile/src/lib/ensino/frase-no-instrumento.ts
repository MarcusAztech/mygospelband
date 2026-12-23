import { AFINACAO_BAIXO, AFINACAO_VIOLAO } from '../musicas/acorde';
import { noBraco, type Quadro, umaPorVez } from './aula-no-instrumento';
import { notaDaCorda } from './avaliacao';
import type { Posicao } from './braco';
import { dedosDaMao } from './dedo-da-nota';
import { dedosDasNotas, fraseDaMao } from './dedos-das-notas';
import type { EntradaDaFrase } from './repetir';

/** A frase que se achou de ouvido, no instrumento. Sem React, para poder testar. */

const ATE_A_CASA = 12;
/** Um dedo por casa, e o mindinho estica uma. */
const ABRE_A_MAO = 4;
/** Da mais perto da altura certa para a mais longe. */
const OITAVAS = [0, -1, 1, -2, -3];

/** Cada jeito de tocar todas as notas com a mão parada, da ponta do braço para cima. As cordas soltas só entram na primeira posição. */
export function posicoesDaMao(notas: number[], afinacao: number[], ateACasa = ATE_A_CASA): { primeira: number; lugares: Posicao[] }[] {
  return Array.from({ length: ateACasa - ABRE_A_MAO + 1 }, (_, i) => i + 1).flatMap((primeira) => {
    const lugares = notas.map((nota) => afinacao.map((solta, i) => ({ corda: afinacao.length - i, casa: nota - solta }))
      .filter(({ casa }) => (casa === 0 && primeira === 1) || (casa >= primeira && casa <= Math.min(primeira + ABRE_A_MAO, ateACasa))).sort((a, b) => a.casa - b.casa)[0]);
    return lugares.every((l) => l !== undefined) ? [{ primeira, lugares }] : [];
  });
}

/** O mais perto da ponta do braço que der. */
export const comAMaoParada = (notas: number[], afinacao: number[]) => posicoesDaMao(notas, afinacao)[0] ?? null;

/** Um lugar do braço de cada vez, com o dedo de cada um quando a mão fica parada. */
export function umLugarPorVez(rotulo: string, afinacao: number[], lugares: Posicao[]): Quadro {
  const quadro = noBraco(rotulo, afinacao, lugares, umaPorVez(lugares.map((l) => notaDaCorda(afinacao, l.corda, l.casa))));
  const dedos = dedosDaMao(lugares);
  const semRepetir = lugares.filter((l, i) => lugares.findIndex((x) => x.corda === l.corda && x.casa === l.casa) === i);
  return { ...quadro, ...(dedos && { dedosNoBraco: semRepetir.flatMap((l) => { const dedo = dedos[lugares.indexOf(l)]; return dedo ? [{ ...l, dedo }] : []; }) }) };
}

/** As próprias teclas, uma de cada vez, com o dedo de cada uma quando há um jeito único. */
export function umaTeclaPorVez(rotulo: string, notas: number[]): Quadro {
  const naMao = dedosDasNotas(notas);
  return { rotulo, desenho: { tipo: 'teclas', notas: [...new Set(notas)].sort((a, b) => a - b) }, sons: umaPorVez(notas), ...(naMao && { maos: { ...naMao, explica: fraseDaMao(naMao) } }) };
}

/** Nulo quando a frase não cabe na mão. No braço, o que não cabe na altura certa muda de oitava inteira. */
export function quadroDaFrase(frase: { midi: number }[], entrada: EntradaDaFrase): Quadro | null {
  const notas = frase.map((n) => n.midi);
  if (entrada === 'teclado') return umaTeclaPorVez('A frase', notas);
  const afinacao = entrada === 'baixo' ? AFINACAO_BAIXO : AFINACAO_VIOLAO;
  const cabem = OITAVAS.flatMap((o) => comAMaoParada(notas.map((n) => n + o * 12), afinacao) ?? []);
  // No violão fica a altura que soou. O contrabaixo sempre muda de oitava, então fica a mais fácil de alcançar.
  const melhor = entrada === 'baixo' ? cabem.sort((x, y) => x.primeira - y.primeira)[0] : cabem[0];
  if (!melhor) return null;
  return umLugarPorVez('A frase', afinacao, melhor.lugares);
}
