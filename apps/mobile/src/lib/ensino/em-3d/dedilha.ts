import { tr } from '@/lib/idioma';
import type { DedoDaMaoDireita } from '@mgb/contratos';
import type { Forma } from '../../musicas/acorde';
import { juntar } from '../../prontidao-dados';

/** A mão que dedilha: em que corda fica cada dedo. Sem desenho, para poder testar. */

export type CordasDaMao = Partial<Record<DedoDaMaoDireita, number>>;
export interface Dedilha {
  jeito: 'dedilha';
  cordas: CordasDaMao;
  /** O dedo que toca agora; nulo com o som parado. */
  vez: DedoDaMaoDireita | null;
}

export const NOME_DO_DEDO: Record<DedoDaMaoDireita, string> = { P: 'polegar', I: 'indicador', M: tr('médio'), A: 'anelar' };
const FINAS = { I: 3, M: 2, A: 1 };

export function cordasDaMao(forma: Forma): CordasDaMao {
  const grave = forma.length - forma.findIndex((c) => c !== null);
  return grave > FINAS.I ? { P: grave, ...FINAS } : FINAS;
}

export const dizerDedilha = (cordas: CordasDaMao) =>
  tr('Na mão que toca: {0}.', juntar((Object.keys(NOME_DO_DEDO) as DedoDaMaoDireita[]).filter((d) => cordas[d]).map((d, i) => `${NOME_DO_DEDO[d]} na ${cordas[d]}ª${i ? '' : ' corda'}`)));
