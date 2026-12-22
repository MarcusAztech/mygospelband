import type { Exercicio } from '@mgb/contratos';

/** Tempo para a voz firmar depois que a nota muda. Esse trecho não conta na nota. */
export const FIRMAR = 0.25;

const VOLUME_DO_CORO = 0.1;
/** As três notas da casa somam o volume de uma. */
const VOLUME_DA_CASA = 0.2;

export interface Roteiro {
  /** Notas que o app toca, em segundos a partir do início. */
  sons: { nota: number; em: number; dura: number; volume?: number }[];
  /** Quando a voz é avaliada, e contra qual nota do exercício. */
  janelas: { indice: number; de: number; ate: number }[];
  fim: number;
}

/**
 * Linha do tempo do exercício de canto. `referencia`:
 * - nota (padrão): ouve cada nota antes de cantar;
 * - frase: ouve a frase inteira e canta de memória;
 * - nenhuma: só a melodia soa, e a pessoa acha a própria nota.
 * Com `melodia` (segunda voz), a nota da melodia soa enquanto a pessoa canta a dela.
 * `outras` (coro): as notas das outras vozes em cada passo, que soam baixo junto com a pessoa.
 * `casa` (cantar pelo número): soa só o acorde do tom, e a pessoa canta a frase inteira em silêncio, sem ouvir nenhuma nota dela antes.
 */
export function roteiroCanto(ex: Extract<Exercicio, { tipo: 'cantar' }>, transpor = 0, outras?: number[][], casa?: number[]): Roteiro {
  const { notas, melodia, segundosPorNota, referencia = 'nota' } = ex;
  const sons: Roteiro['sons'] = [];
  const janelas: Roteiro['janelas'] = [];
  const tocar = (nota: number, em: number, dura: number) => sons.push({ nota: nota + transpor, em, dura });
  let t = 0;

  if (casa) {
    // O 1 sozinho, as três em ordem e o acorde: o ouvido se acomoda no tom.
    tocar(casa[0]!, t, 0.9);
    t += 0.9;
    for (const n of casa) { tocar(n, t, 0.45); t += 0.45; }
    for (const n of casa) sons.push({ nota: n + transpor, em: t, dura: 1.2, volume: VOLUME_DA_CASA });
    t += 1.2 + 0.6;
  } else if (referencia === 'frase') {
    const dura = Math.min(segundosPorNota, 0.8);
    for (const n of notas) { tocar(n, t, dura); t += dura; }
    t += 0.6;
  }
  notas.forEach((nota, indice) => {
    const daMelodia = melodia?.[indice];
    let comecaMelodia = t;
    if (referencia === 'nota' && !casa) { tocar(nota, t, 1); t += 1.2; comecaMelodia = t; }
    // Um segundo só de melodia, para a pessoa imaginar a nota dela.
    if (referencia === 'nenhuma') t += 1;
    const de = t + FIRMAR;
    const ate = de + segundosPorNota;
    if (daMelodia !== undefined) tocar(daMelodia, comecaMelodia, ate - comecaMelodia);
    for (const n of outras?.[indice] ?? []) sons.push({ nota: n, em: comecaMelodia, dura: ate - comecaMelodia, volume: VOLUME_DO_CORO });
    janelas.push({ indice, de, ate });
    t = ate;
  });
  return { sons, janelas, fim: t };
}
