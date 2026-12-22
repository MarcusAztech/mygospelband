import { acordesPorParte, transporAcorde, type Letra } from '@mgb/contratos';
import { semitons } from '../tom';

/** Cada acorde da música uma vez, na ordem em que aparece, já no tom pedido. */
export function acordesDaLetra(letra: Pick<Letra, 'conteudo' | 'tom'>, tom: string | null): string[] {
  const mover = semitons(letra.tom, tom);
  const chegada = mover === null ? letra.tom : tom;
  return [...new Set(acordesPorParte(letra.conteudo ?? '').flatMap((p) => p.acordes).map((a) => transporAcorde(a, mover ?? 0, chegada)))];
}
