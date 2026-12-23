import { AFINACAO_BAIXO, AFINACAO_VIOLAO } from '../musicas/acorde';
import type { Quadro } from './aula-no-instrumento';
import { quadroDaFrase, umLugarPorVez } from './frase-no-instrumento';
import { maisPertoDaPonta } from './leitura-no-instrumento';
import type { Ponto } from './linha-da-voz';
import type { OndeVer } from './onde-ver';
import { notaParada } from './voz-no-instrumento';

/** A melodia que se canta, anotada nota por nota para tocar depois. Só as notas: o som não é guardado. */

/** `solta`: a voz calou, e a mesma nota pode vir de novo. */
export interface Melodia { notas: number[]; solta: boolean }
export const MELODIA_VAZIA: Melodia = { notas: [], solta: true };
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
  if (nota === null || m.notas.length >= CABEM || (!m.solta && nota === m.notas.at(-1))) return m;
  return { notas: [...m.notas, nota], solta: false };
}

export const tirarUltima = ({ notas }: Melodia): Melodia => ({ notas: notas.slice(0, -1), solta: true });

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
