import { QUEM_TOCA, type ItemEscala, type ParteMapa, type QuemToca } from '@mgb/contratos';
import { INSTRUMENTO_DA_FUNCAO } from '../ministerio/cores';

/** O que a pessoa toca neste culto, pela escala. Função que não é instrumento ("Som", "Ministro") não entra. */
export function meusInstrumentos(escala: Pick<ItemEscala, 'usuarioId' | 'funcao' | 'confirmacao'>[], usuarioId: string | undefined): QuemToca[] {
  if (!usuarioId) return [];
  const meus = escala.filter((e) => e.usuarioId === usuarioId && e.confirmacao !== 'recusado').map((e) => INSTRUMENTO_DA_FUNCAO[e.funcao]);
  return QUEM_TOCA.filter((q) => meus.includes(q));
}

/** A parte tem quem toca marcado, e nenhum dos instrumentos da pessoa está nela. */
export const espera = (p: Pick<ParteMapa, 'tocam'>, meus: QuemToca[]): boolean => !!p.tocam && meus.length > 0 && !p.tocam.some((q) => meus.includes(q));
