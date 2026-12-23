import { type AcordeLido, type Forma, formaNoViolao, formasNoTeclado, lerAcorde, notasNoBaixo } from '../musicas/acorde';
import type { Posicao } from './braco';

/** O acorde da vez no instrumento de quem toca com a banda. Sem React, para poder testar. */

export const ONDE_VER = ['nome', 'violao', 'baixo', 'teclado'] as const;
export type OndeVer = (typeof ONDE_VER)[number];
export const lerOndeVer = (guardado: string | null | undefined): OndeVer => ONDE_VER.find((o) => o === guardado) ?? 'nome';

export type NoInstrumentoDaPessoa = { instrumento: 'violao'; forma: Forma } | { instrumento: 'baixo'; posicoes: Posicao[]; baixo: number } | { instrumento: 'teclado'; teclas: number[] };

/** Nulo quando o app não sabe ler o acorde ou não acha uma posição. */
export function noInstrumentoDaPessoa(acorde: string, instrumento: Exclude<OndeVer, 'nome'>): NoInstrumentoDaPessoa | null {
  const lido: AcordeLido | null = lerAcorde(acorde);
  if (!lido) return null;
  if (instrumento === 'baixo') return { instrumento, posicoes: notasNoBaixo(lido), baixo: lido.baixo };
  if (instrumento === 'teclado') { const teclas = formasNoTeclado(lido)[0]; return teclas ? { instrumento, teclas } : null; }
  const forma = formaNoViolao(lido);
  return forma && { instrumento, forma };
}
