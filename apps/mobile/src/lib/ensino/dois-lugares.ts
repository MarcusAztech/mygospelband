import { tr } from '@/lib/idioma';
import type { Posicao } from './braco';

/** Duas notas no braço, perto uma da outra, para ver a distância que se ouviu. Sem React, para poder testar. */

export type DoisLugares = [Posicao, Posicao];
const ATE_A_CASA = 12;
const ABRE_A_MAO = 4;
/** Um dedo por casa cobre quatro casas. */
const SEM_ANDAR = 3;

const lugaresDaNota = (nota: number, afinacao: number[]): Posicao[] =>
  afinacao.flatMap((solta, i) => (nota >= solta && nota - solta <= ATE_A_CASA ? [{ corda: afinacao.length - i, casa: nota - solta }] : []));

/** Até quatro casas ficam na mesma corda, onde dá para contar. `juntas` pede cordas diferentes. O que não cabe na altura certa desce ou sobe oitavas, as duas notas juntas. */
export function doisLugares(base: number, outra: number, afinacao: number[], juntas = false): DoisLugares | null {
  const curta = !juntas && Math.abs(outra - base) <= ABRE_A_MAO;
  for (const oitavas of [0, -1, 1, -2, 2, -3]) {
    const pares = lugaresDaNota(base + oitavas * 12, afinacao).flatMap((a) => lugaresDaNota(outra + oitavas * 12, afinacao).map((b): DoisLugares => [a, b]))
      .filter(([a, b]) => (a.corda === b.corda ? !juntas && curta : !a.casa || !b.casa ? Math.max(a.casa, b.casa) <= ABRE_A_MAO : Math.abs(a.casa - b.casa) <= ABRE_A_MAO));
    const custo = ([a, b]: DoisLugares) => (curta && a.corda !== b.corda ? 100 : 0) + Math.max(a.casa, b.casa) + Math.abs(a.corda - b.corda) / 10;
    const melhor = pares.sort((x, y) => custo(x) - custo(y))[0];
    if (melhor) return melhor;
  }
  return null;
}

/** Um dedo por casa. Indefinido quando a mão precisa andar para chegar na outra nota. */
export function dedosDosLugares(lugares: DoisLugares): (Posicao & { dedo: number })[] | undefined {
  const presos = lugares.filter((p) => p.casa > 0);
  const [a, b] = presos;
  if (!a) return undefined;
  if (!b) return [{ ...a, dedo: Math.min(4, a.casa) }];
  if (Math.abs(a.casa - b.casa) > SEM_ANDAR) return undefined;
  const primeira = Math.min(a.casa, b.casa);
  // Na mesma casa, a corda mais grossa fica com o indicador.
  return presos.map((p) => ({ ...p, dedo: a.casa === b.casa ? (p.corda === Math.max(a.corda, b.corda) ? 1 : 2) : p.casa - primeira + 1 }));
}

const casas = (n: number) => `${n} ${n === 1 ? 'casa' : 'casas'}`;

export function dizerNosLugares([a, b]: DoisLugares, juntas: boolean): string {
  if (a.corda === b.corda) {
    const onde = (p: Posicao) => (p.casa ? tr('casa {0}', p.casa) : tr('corda solta'));
    return tr('Na corda {0}, da {1} para a {2}: {3}.', a.corda, onde(a), onde(b), casas(Math.abs(a.casa - b.casa)));
  }
  const na = (p: Posicao) => (p.casa ? tr('corda {0}, casa {1}', p.corda, p.casa) : tr('corda {0} solta', p.corda));
  const virgula = a.casa ? ',' : '';
  return juntas ? tr('C{0}{1} junto com a {2}.', na(a).slice(1), virgula, na(b)) : tr('Da {0}{1} para a {2}.', na(a), virgula, na(b));
}

export const dizerNoTeclado = (semitons: number) => tr('{0} {1} {2}, contando as pretas.', semitons < 0 ? tr('Desce') : tr('Sobe'), Math.abs(semitons), Math.abs(semitons) === 1 ? 'tecla' : 'teclas');
