import { nomeNota, notaDaCorda } from './avaliacao';

/*
 * Pelo captador do módulo o app sabe qual corda soou, coisa que o microfone não diz.
 * Assim ele aponta a corda que faltou ou saiu errada, em vez de só dizer que o acorde não bateu.
 */

/** Tempo para a batida passar por todas as cordas. */
export const JANELA_DA_BATIDA_MS = 250;
/** Cordas da mesma batida chegam mais juntas que isto; depois é outra batida. */
export const MESMA_BATIDA_MS = 60;

export interface Conferido {
  /** O que dizer. Nulo quando está certo. */
  aviso: string | null;
  /** Nota que saiu errada e desconta. Corda muda ou a mais só pede para tocar de novo. */
  errada: number | null;
}

const CERTO: Conferido = { aviso: null, errada: null };

export function conferirCorda(afinacao: number[], alvo: { corda: number; casa: number }, corda: number, nota: number): Conferido {
  const certa = notaDaCorda(afinacao, alvo.corda, alvo.casa);
  if (nota !== certa) return { aviso: null, errada: nota };
  return corda === alvo.corda ? CERTO : { aviso: `A nota é essa, mas toque na ${alvo.corda}ª corda. Você tocou na ${corda}ª.`, errada: null };
}

/** `casas` vai da corda mais grossa para a mais fina; `soaram` tem a nota de cada corda tocada. */
export function conferirForma(afinacao: number[], casas: (number | null)[], soaram: Map<number, number>): Conferido {
  const forma = casas.map((casa, i) => ({ corda: casas.length - i, certa: casa === null ? null : afinacao[i]! + casa }));
  const errada = forma.find((f) => f.certa !== null && soaram.has(f.corda) && soaram.get(f.corda) !== f.certa);
  if (errada) {
    const nota = soaram.get(errada.corda)!;
    return { aviso: `A ${errada.corda}ª corda soou ${nomeNota(nota)}. Aqui ela é ${nomeNota(errada.certa!)}.`, errada: nota };
  }
  const mudas = forma.filter((f) => f.certa !== null && !soaram.has(f.corda)).map((f) => `${f.corda}ª`);
  if (mudas.length) return { aviso: mudas.length === 1 ? `A ${mudas[0]} corda não soou. Confira o dedo e toque de novo.` : `Não soaram: ${mudas.join(', ')} cordas. Confira os dedos e toque de novo.`, errada: null };
  const sobra = forma.find((f) => f.certa === null && soaram.has(f.corda));
  return sobra ? { aviso: `A ${sobra.corda}ª corda não entra neste acorde. Toque de novo sem ela.`, errada: null } : CERTO;
}
