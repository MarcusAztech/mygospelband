import { tr } from '@/lib/idioma';
import type { Forma } from '../../musicas/acorde';

/** A mão que bate com a palheta: por que cordas passa e para que lado. Sem desenho, para poder testar. */

export interface Golpe {
  sentido: 'baixo' | 'cima';
  /** Da mais grossa à mais fina que soa. */
  cordas: [number, number];
}
export interface Batida {
  jeito: 'batida';
  /** Nulo com o som parado. */
  vez: Golpe | null;
  /** Onde a mão precisa estar para o golpe seguinte. */
  proxima: Golpe;
}

/** `notas` é o acorde inteiro, da corda mais grossa para a mais fina; `qual`, o toque de agora. */
export function batidaDaVez(forma: Forma, notas: number[], toques: { notas: number[]; sentido?: 'baixo' | 'cima' }[], qual: number | null): Batida | null {
  if (!toques.length) return null;
  const cordas = forma.flatMap((casa, i) => (casa === null ? [] : [forma.length - i]));
  const golpe = ({ notas: destas, sentido = 'baixo' }: (typeof toques)[number]): Golpe => {
    const suas = destas.map((n) => cordas[notas.indexOf(n)] ?? cordas[0]!);
    return { sentido, cordas: [Math.max(...suas), Math.min(...suas)] };
  };
  return { jeito: 'batida', vez: qual === null ? null : golpe(toques[qual]!), proxima: golpe(toques[((qual ?? -1) + 1) % toques.length]!) };
}

export const dizerBatida = ([grossa, fina]: [number, number]) => tr('Na mão que toca: a palheta, {0}.', grossa === fina ? tr('na {0}ª corda', grossa) : tr('da {0}ª à {1}ª corda', grossa, fina));
