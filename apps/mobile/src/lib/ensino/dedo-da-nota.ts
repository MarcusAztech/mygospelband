import { tr } from '@/lib/idioma';
/** Que dedo aperta cada casa, em um trecho de cordas. Um dedo por casa, sem a mão sair do lugar. */

const DEDOS = 4;
const NOMES = ['indicador', tr('médio'), 'anelar', 'mindinho'];

type Nota = { corda: number; casa: number };

/** Notas de acorde: a mesma casa em cordas diferentes, uma logo depois da outra ou saltando corda. Um dedo só não dá conta. */
const pareceAcorde = (notas: Nota[]) => notas.some(({ corda, casa }, i) => casa > 0 && (
  (notas[i + 1]?.casa === casa && notas[i + 1]!.corda !== corda) || (notas[i + 2]?.casa === casa && Math.abs(notas[i + 2]!.corda - corda) > 1)));

/** O dedo de cada nota (nulo na corda solta), ou nulo quando a mão precisa andar ou o trecho é de acorde: melhor não dizer do que dizer errado. */
export function dedosDaMao(notas: Nota[]): (number | null)[] | null {
  const apertadas = notas.map((n) => n.casa).filter((c) => c > 0);
  if (!apertadas.length || pareceAcorde(notas)) return null;
  const maior = Math.max(...apertadas);
  // No começo do braço a mão fica na 1ª casa, mesmo que o trecho não use essa casa.
  const primeira = maior <= DEDOS ? 1 : Math.min(...apertadas);
  return maior - primeira < DEDOS ? notas.map(({ casa }) => (casa > 0 ? casa - primeira + 1 : null)) : null;
}

export const fraseDoDedo = (dedo: number | null) => (dedo === null ? tr('corda solta') : `dedo ${dedo}, ${NOMES[dedo - 1]}`);
