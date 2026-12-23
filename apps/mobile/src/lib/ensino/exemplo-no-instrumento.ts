import { AFINACAO_VIOLAO, type Forma, formaNoViolao, lerAcorde } from '../musicas/acorde';
import { formaDaMao, nomesDasNotas } from '../musicas/nome-do-acorde';
import { nomeNota, notaDaCorda } from './avaliacao';
import type { Posicao } from './braco';
import { doisLugares } from './dois-lugares';

/** Os exemplos do dicionário no instrumento, um passo de cada vez. Sem React, para poder testar. */

const OITAVA = 12;

/** Sem acorde nenhum: vale o desenho de uma frase. */
export const soUmaPorVez = (passos: number[][]) => passos.every((p) => p.length === 1);

export const exemploNasTeclas = (passos: number[][]) => passos.map((p) => [...p].sort((a, b) => a - b));

/** Como chamar cada passo: "C", "G"... */
export function nomesDoExemplo(legenda: string, passos: number[][]): string[] {
  const escritos = legenda.split(/, | e /);
  if (escritos.length === passos.length && escritos.every((e) => lerAcorde(e))) return escritos;
  return passos.map((p) => (p.length > 2 && nomesDasNotas(p)[0]) || p.map(nomeNota).join(' e '));
}

const lugaresDa = (forma: Forma): Posicao[] => forma.flatMap((casa, i) => (casa === null ? [] : [{ corda: forma.length - i, casa }]));

/** Duas notas, em duas cordas. Três ou mais, a forma de sempre do acorde que elas formam. */
function formaDasJuntas(notas: number[], escrito?: string): Forma | null {
  if (notas.length === 2) { const par = doisLugares(notas[0]!, notas[1]!, AFINACAO_VIOLAO, true); return par && formaDaMao(par); }
  for (const nome of escrito ? [escrito] : nomesDasNotas(notas)) { const lido = lerAcorde(nome); const forma = lido && formaNoViolao(lido); if (forma) return forma; }
  return null;
}

/** Nulo quando algum passo não tem lugar no braço. A nota sozinha fica onde está no acorde do mesmo exemplo. */
export function exemploNoViolao(passos: number[][], nomes?: string[]): Forma[] | null {
  const juntas = passos.map((p, i) => (p.length > 1 ? formaDasJuntas(p, nomes?.[i]) : null));
  if (passos.some((p, i) => p.length > 1 && !juntas[i])) return null;
  const nosAcordes = juntas.flatMap((f) => (f ? lugaresDa(f) : []));
  const onde = (nota: number) => nosAcordes.find((l) => notaDaCorda(AFINACAO_VIOLAO, l.corda, l.casa) === nota);
  for (const desce of [0, OITAVA]) {
    const formas = passos.map((p, i) => { if (juntas[i]) return juntas[i]; const l = onde(p[0]! - desce); return l ? formaDaMao([l]) : null; });
    if (formas.every((f) => f !== null)) return formas;
  }
  return null;
}
