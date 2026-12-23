import { AFINACAO_BAIXO, AFINACAO_VIOLAO } from '../musicas/acorde';
import type { Quadro } from './aula-no-instrumento';
import { quadroDaFrase, umLugarPorVez } from './frase-no-instrumento';
import { maisPertoDaPonta } from './leitura-no-instrumento';
import type { Ponto } from './linha-da-voz';
import type { OndeVer } from './onde-ver';
import { notaParada, PAROU_MS } from './voz-no-instrumento';

/** A melodia que se canta, anotada nota por nota para tocar depois. Só as notas: o som não é guardado. */

/** Começo e fim de uma nota, em milésimos de segundo. */
export interface NoTempo { em: number; ate: number }
/** `ritmo` acompanha `notas`, uma a uma. `solta`: a voz calou, e a mesma nota pode vir de novo. */
export interface Melodia { notas: number[]; ritmo: NoTempo[]; solta: boolean }
export const MELODIA_VAZIA: Melodia = { notas: [], ritmo: [], solta: true };
/** Um pedaço de cada vez: é assim que se tira uma melodia. */
export const CABEM = 16;
/** Falha de leitura menor que isto não é respiração. */
const CALOU_MS = 150;

export function anotar(m: Melodia, pontos: Ponto[]): Melodia {
  const fim = pontos.at(-1);
  if (!fim) return m;
  if (fim.midi === null) {
    const canta = pontos.findLast((p) => p.midi !== null);
    return !m.solta && fim.t - (canta?.t ?? -Infinity) > CALOU_MS ? { ...m, solta: true } : m;
  }
  const nota = notaParada(pontos);
  if (nota === null) return m;
  if (!m.solta && nota === m.notas.at(-1)) return { ...m, ritmo: [...m.ritmo.slice(0, -1), { ...m.ritmo.at(-1)!, ate: fim.t }] };
  if (m.notas.length >= CABEM) return m;
  return { notas: [...m.notas, nota], ritmo: [...m.ritmo, { em: fim.t - PAROU_MS, ate: fim.t }], solta: false };
}

export const tirarUltima = ({ notas, ritmo }: Melodia): Melodia => ({ notas: notas.slice(0, -1), ritmo: ritmo.slice(0, -1), solta: true });

/** Do começo de uma nota ao da outra. Mais do que isto é quem parou para lembrar. */
export const PAUSA_MAXIMA = 3000;
/** Entre uma volta e outra, em segundos. */
const RESPIRO = 0.4;

/** O mesmo desenho, com cada nota no tempo em que foi cantada. */
export function comORitmo(quadro: Quadro, ritmo: NoTempo[], pausaMaxima = PAUSA_MAXIMA): Quadro {
  let em = 0, volta = 0;
  const sons = quadro.sons.map((som, i) => {
    const { em: comeca, ate } = ritmo[i]!;
    if (i) em += Math.min(comeca - ritmo[i - 1]!.em, pausaMaxima) / 1000;
    const dura = Math.min(ate - comeca, pausaMaxima) / 1000;
    volta = em + dura + RESPIRO;
    return 'nota' in som ? { ...som, em, dura } : { ...som, em };
  });
  return { ...quadro, sons, volta };
}

const OITAVAS = [0, -12, 12, -24, 24, -36];
const ATE_A_CASA = 12;

/** Com a mão parada quando cabe. Senão, cada nota no lugar mais perto da ponta do braço. Nulo só quando nem assim cabe. */
export function quadroDaMelodia(notas: number[], onde: Exclude<OndeVer, 'nome'>): Quadro | null {
  const quadro = quadroDaFrase(notas.map((midi) => ({ midi })), onde === 'violao' ? 'cordas' : onde);
  if (quadro || onde === 'teclado') return quadro;
  const afinacao = onde === 'baixo' ? AFINACAO_BAIXO : AFINACAO_VIOLAO;
  const anda = OITAVAS.find((o) => notas.every((n) => n + o >= afinacao[0]! && n + o <= afinacao.at(-1)! + ATE_A_CASA));
  return anda === undefined ? null : umLugarPorVez('A melodia', afinacao, notas.map((n) => maisPertoDaPonta(n + anda, afinacao)));
}
