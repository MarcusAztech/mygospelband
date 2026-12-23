import { AFINACAO_BAIXO, AFINACAO_VIOLAO } from '../musicas/acorde';
import type { Posicao } from './braco';
import type { Ponto } from './linha-da-voz';

/** A nota que se canta, no instrumento. Sem React, para poder testar. */

/** Também é o quanto a nota já soava quando se confirma. */
export const PAROU_MS = 180;
/** A partir daqui, a voz está entre duas notas. */
const NO_MEIO = 0.4;
export const CASAS_DA_VOZ = [0, 1, 2, 3, 4];
const OITAVA = 12;

/** A nota em que a voz está agora, só depois de parar nela um instante. Quem passa por uma nota não a acende. */
export function notaParada(pontos: Ponto[]): number | null {
  const fim = pontos.at(-1);
  if (!fim || fim.midi === null || fim.t - pontos[0]!.t < PAROU_MS) return null;
  const nota = Math.round(fim.midi);
  return pontos.filter((p) => p.t >= fim.t - PAROU_MS).every((p) => p.midi !== null && Math.abs(p.midi - nota) < NO_MEIO) ? nota : null;
}

/** Nas primeiras casas do braço. `oitavas` diz quanto a nota precisou subir ou descer para caber. */
export function vozNoBraco(nota: number, onde: 'violao' | 'baixo'): { lugar: Posicao; oitavas: number } {
  const afinacao = onde === 'baixo' ? AFINACAO_BAIXO : AFINACAO_VIOLAO;
  const ultima = CASAS_DA_VOZ.at(-1)!;
  let oitavas = 0;
  while (nota + oitavas * OITAVA > afinacao.at(-1)! + ultima) oitavas--;
  while (nota + oitavas * OITAVA < afinacao[0]!) oitavas++;
  const [lugar] = afinacao.map((solta, i) => ({ corda: afinacao.length - i, casa: nota + oitavas * OITAVA - solta })).filter((p) => p.casa >= 0).sort((a, b) => a.casa - b.casa);
  return { lugar: lugar!, oitavas };
}
